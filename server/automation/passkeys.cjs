'use strict';
// Logowanie kluczem dostępu (passkey: Face ID / Touch ID / odcisk palca / PIN telefonu) — Mobile Experience 3.0.
//
// Firebase Auth nie ma własnych passkeys, więc:
//  1) zalogowany użytkownik zapisuje klucz telefonu (registerOptions → telefon tworzy klucz → registerVerify),
//     serwer trzyma tylko KLUCZ PUBLICZNY w `passkeys/{pk_…}` (prywatny nigdy nie opuszcza telefonu);
//  2) przy logowaniu telefon podpisuje jednorazowe wyzwanie (loginOptions → Face ID → loginVerify),
//     serwer sprawdza podpis i zwraca token Firebase (createCustomToken) dla właściciela klucza.
// Wyzwania: `passkeyChallenges/{id}` — jednorazowe, ważne 5 minut (pole `expireAt` pod politykę TTL Firestore).
// Obie kolekcje zapisuje wyłącznie serwer; użytkownik czyta i usuwa tylko swoje klucze (firestore.rules).
const crypto = require('node:crypto');

const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const MAX_KEYS_PER_USER = 10;
const RP_NAME = 'Progress Live';

class PasskeyError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}
const fail = (code, msg) => { throw new PasskeyError(code, msg); };

const b64u = buf => Buffer.from(buf).toString('base64url');
const fromB64u = s => new Uint8Array(Buffer.from(String(s || ''), 'base64url'));
function keyDocId(credentialId) { return 'pk_' + crypto.createHash('sha256').update(String(credentialId)).digest('hex').slice(0, 40); }
function deviceLabel(s) { return String(s || '').replace(/[^\p{L}\p{N} ._()-]/gu, '').slice(0, 60) || 'Telefon'; }

async function saveChallenge(db, {challenge, kind, uid = null, nowMs}) {
  const id = 'ch_' + crypto.randomBytes(18).toString('hex');
  await db.collection('passkeyChallenges').doc(id).set({challenge, kind, uid, createdAt: nowMs, expiresAtMs: nowMs + CHALLENGE_TTL_MS,
    expireAt: new Date(nowMs + CHALLENGE_TTL_MS)});
  return id;
}
/** Jednorazowe wyzwanie: odczyt i usunięcie; po czasie albo innego rodzaju — błąd. */
async function takeChallenge(db, id, kind, uid, nowMs) {
  if (typeof id !== 'string' || !/^ch_[a-f0-9]{36}$/.test(id)) fail('invalid-argument', 'Logowanie przerwane. Spróbuj ponownie.');
  const ref = db.collection('passkeyChallenges').doc(id);
  const snap = await ref.get();
  if (!snap.exists) fail('deadline-exceeded', 'Minął czas na potwierdzenie. Spróbuj ponownie.');
  const c = snap.data();
  await ref.delete();
  if (c.kind !== kind || (uid && c.uid !== uid) || !(c.expiresAtMs > nowMs)) fail('deadline-exceeded', 'Minął czas na potwierdzenie. Spróbuj ponownie.');
  return c.challenge;
}
async function keysOf(db, uid) {
  const q = await db.collection('passkeys').where('uid', '==', uid).get();
  return q.docs.map(d => d.data());
}

/** 1a. Opcje zapisu klucza dla zalogowanego użytkownika. */
async function registerOptions({db, webauthn, rp, uid, email = '', name = '', nowMs = Date.now()}) {
  if (!uid) fail('unauthenticated', 'Zaloguj się, żeby włączyć logowanie Face ID lub odciskiem palca.');
  const mine = await keysOf(db, uid);
  if (mine.length >= MAX_KEYS_PER_USER) fail('resource-exhausted', 'Masz już ' + MAX_KEYS_PER_USER + ' zapisanych urządzeń. Usuń któreś, żeby dodać nowe.');
  const options = await webauthn.generateRegistrationOptions({
    rpName: RP_NAME, rpID: rp.id, userID: new TextEncoder().encode(uid),
    userName: String(email || name || 'Progress Live').slice(0, 64), userDisplayName: String(name || email || '').slice(0, 64),
    attestationType: 'none', timeout: 120000,
    excludeCredentials: mine.map(k => ({id: k.credentialId, transports: k.transports || undefined})),
    authenticatorSelection: {residentKey: 'required', userVerification: 'required'}
  });
  const challengeId = await saveChallenge(db, {challenge: options.challenge, kind: 'reg', uid, nowMs});
  return {options, challengeId};
}

/** 1b. Zapis klucza publicznego po potwierdzeniu na telefonie. */
async function registerVerify({db, webauthn, rp, uid, challengeId, response, device, nowMs = Date.now()}) {
  if (!uid) fail('unauthenticated', 'Zaloguj się ponownie.');
  if (!response || typeof response !== 'object') fail('invalid-argument', 'Brak odpowiedzi z telefonu.');
  const expectedChallenge = await takeChallenge(db, challengeId, 'reg', uid, nowMs);
  let v;
  try {
    v = await webauthn.verifyRegistrationResponse({response, expectedChallenge, expectedOrigin: rp.origins, expectedRPID: rp.id, requireUserVerification: true});
  } catch (e) { fail('permission-denied', 'Telefon nie potwierdził klucza. Spróbuj ponownie.'); }
  if (!v || !v.verified || !v.registrationInfo) fail('permission-denied', 'Telefon nie potwierdził klucza. Spróbuj ponownie.');
  const cred = v.registrationInfo.credential;
  const id = keyDocId(cred.id);
  const ref = db.collection('passkeys').doc(id);
  const prev = await ref.get();
  if (prev.exists && prev.data().uid !== uid) fail('already-exists', 'Ten klucz należy do innego konta.');
  const doc = {id, uid, credentialId: cred.id, publicKey: b64u(cred.publicKey), counter: Number(cred.counter) || 0,
    transports: Array.isArray(cred.transports) ? cred.transports.slice(0, 6) : [],
    deviceType: v.registrationInfo.credentialDeviceType || '', backedUp: !!v.registrationInfo.credentialBackedUp,
    device: deviceLabel(device), createdAt: new Date(nowMs).toISOString(), lastUsedAt: null};
  await ref.set(doc);
  return {ok: true, id, device: doc.device};
}

/** 2a. Opcje logowania (bez konta — telefon sam pokaże zapisane klucze tej strony). */
async function loginOptions({db, webauthn, rp, nowMs = Date.now()}) {
  const options = await webauthn.generateAuthenticationOptions({rpID: rp.id, userVerification: 'required', timeout: 120000});
  const challengeId = await saveChallenge(db, {challenge: options.challenge, kind: 'login', nowMs});
  return {options, challengeId};
}

/** 2b. Sprawdzenie podpisu i token Firebase dla właściciela klucza. */
async function loginVerify({db, webauthn, rp, auth, challengeId, response, nowMs = Date.now()}) {
  if (!response || typeof response !== 'object' || typeof response.id !== 'string') fail('invalid-argument', 'Brak odpowiedzi z telefonu.');
  const expectedChallenge = await takeChallenge(db, challengeId, 'login', null, nowMs);
  const ref = db.collection('passkeys').doc(keyDocId(response.id));
  const snap = await ref.get();
  if (!snap.exists) fail('not-found', 'Ten klucz nie jest już zapisany w Progress Live. Zaloguj się hasłem i włącz Face ID / odcisk ponownie.');
  const k = snap.data();
  let v;
  try {
    v = await webauthn.verifyAuthenticationResponse({response, expectedChallenge, expectedOrigin: rp.origins, expectedRPID: rp.id, requireUserVerification: true,
      credential: {id: k.credentialId, publicKey: fromB64u(k.publicKey), counter: Number(k.counter) || 0, transports: k.transports || undefined}});
  } catch (e) { fail('permission-denied', 'Nie udało się potwierdzić logowania. Spróbuj ponownie albo zaloguj się hasłem.'); }
  if (!v || !v.verified) fail('permission-denied', 'Nie udało się potwierdzić logowania. Spróbuj ponownie albo zaloguj się hasłem.');
  let user;
  try { user = await auth.getUser(k.uid); } catch (e) { user = null; }
  if (!user || user.disabled) fail('permission-denied', 'To konto jest wyłączone. Skontaktuj się z trenerem.');
  await ref.update({counter: Number(v.authenticationInfo && v.authenticationInfo.newCounter) || 0, lastUsedAt: new Date(nowMs).toISOString()});
  const token = await auth.createCustomToken(k.uid, {pk: true});
  return {token};
}

/** Funkcje Firebase (onCall). Domena aplikacji = RP ID; dodatkowe adresy (np. podgląd) przez parametr PASSKEY_ORIGINS. */
function passkeyFunctions() {
  const {onCall, HttpsError} = require('firebase-functions/v2/https');
  const {defineString} = require('firebase-functions/params');
  const {getFirestore} = require('firebase-admin/firestore');
  const {getAuth} = require('firebase-admin/auth');
  const webauthn = require('@simplewebauthn/server');
  const RP_ID = defineString('PASSKEY_RP_ID', {default: 'teamprogress2018-droid.github.io'});
  const ORIGINS = defineString('PASSKEY_ORIGINS', {default: 'https://teamprogress2018-droid.github.io'});
  const rp = () => ({id: RP_ID.value(), origins: ORIGINS.value().split(',').map(s => s.trim()).filter(Boolean)});
  const opts = max => ({region: 'europe-west1', timeoutSeconds: 20, memory: '256MiB', maxInstances: max,
    cors: ['https://teamprogress2018-droid.github.io', 'http://localhost:8080']});
  const wrap = fn => async request => {
    try { return await fn(request); } catch (e) {
      if (e instanceof PasskeyError) throw new HttpsError(e.code, e.message);
      throw new HttpsError('internal', 'Coś poszło nie tak. Zaloguj się hasłem.');
    }
  };
  const uidOf = r => r.auth && r.auth.uid;
  const tok = r => (r.auth && r.auth.token) || {};
  const data = r => r.data || {};
  return {
    passkeyRegisterOptions: onCall(opts(3), wrap(r => registerOptions({db: getFirestore(), webauthn, rp: rp(), uid: uidOf(r), email: tok(r).email, name: tok(r).name}))),
    passkeyRegisterVerify: onCall(opts(3), wrap(r => registerVerify({db: getFirestore(), webauthn, rp: rp(), uid: uidOf(r),
      challengeId: data(r).challengeId, response: data(r).response, device: data(r).device}))),
    passkeyLoginOptions: onCall(opts(3), wrap(() => loginOptions({db: getFirestore(), webauthn, rp: rp()}))),
    passkeyLoginVerify: onCall(opts(3), wrap(r => loginVerify({db: getFirestore(), webauthn, rp: rp(), auth: getAuth(),
      challengeId: data(r).challengeId, response: data(r).response})))
  };
}

module.exports = {CHALLENGE_TTL_MS, MAX_KEYS_PER_USER, PasskeyError, keyDocId, deviceLabel, registerOptions, registerVerify, loginOptions, loginVerify, passkeyFunctions};
