'use strict';
// Logowanie kluczem dostępu — logika serwera bez Firebase i bez sieci (weryfikator podpisu podstawiony).
// Prawdziwy podpis telefonu (wirtualny klucz w Chromium + @simplewebauthn/server) sprawdza .github/scripts/test_passkeys_ui.js.
const assert = require('node:assert/strict');
const P = require('./passkeys.cjs');

let count = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); count++; };
async function rejects(p, code, msg) {
  try { await p; } catch (e) { assert.ok(e instanceof P.PasskeyError, msg + ' (zły typ błędu: ' + e.message + ')'); assert.equal(e.code, code, msg + ' — ' + e.message); count++; return e; }
  assert.fail(msg + ' — brak błędu');
}

function fakeDb() {
  const store = {};
  const col = n => (store[n] = store[n] || {});
  const ref = (n, id) => ({
    id,
    async get() { const d = col(n)[id]; return {exists: !!d, id, data: () => d && JSON.parse(JSON.stringify(d))}; },
    async set(d) { col(n)[id] = JSON.parse(JSON.stringify(d)); },
    async update(p) { if (!col(n)[id]) throw new Error('NOT_FOUND'); Object.assign(col(n)[id], JSON.parse(JSON.stringify(p))); },
    async delete() { delete col(n)[id]; }
  });
  const query = (n, f = []) => ({
    where(a, op, v) { return query(n, f.concat([[a, v]])); },
    async get() { const docs = Object.entries(col(n)).filter(([, d]) => f.every(([a, v]) => d[a] === v)).map(([id, d]) => ({id, data: () => JSON.parse(JSON.stringify(d))})); return {docs, empty: !docs.length}; }
  });
  return {_store: store, collection: n => ({...query(n), doc: id => ref(n, id)})};
}

// Atrapa @simplewebauthn/server: podpis „ważny”, gdy odpowiedź zawiera właściwe wyzwanie i domenę.
const webauthn = {
  async generateRegistrationOptions(o) { return {challenge: 'reg-' + Math.random().toString(36).slice(2), rp: {id: o.rpID, name: o.rpName}, user: {id: Buffer.from(o.userID).toString('base64url'), name: o.userName}, excludeCredentials: o.excludeCredentials, authenticatorSelection: o.authenticatorSelection}; },
  async verifyRegistrationResponse(o) {
    const r = o.response;
    if (r.challenge !== o.expectedChallenge || !o.expectedOrigin.includes(r.origin) || o.expectedRPID !== r.rpId || o.requireUserVerification !== true) throw new Error('bad');
    return {verified: true, registrationInfo: {credential: {id: r.id, publicKey: new Uint8Array([1, 2, 3, r.id.length]), counter: 0, transports: ['internal', 'hybrid']}, credentialDeviceType: 'multiDevice', credentialBackedUp: true}};
  },
  async generateAuthenticationOptions(o) { return {challenge: 'auth-' + Math.random().toString(36).slice(2), rpId: o.rpID, userVerification: o.userVerification}; },
  async verifyAuthenticationResponse(o) {
    const r = o.response;
    if (r.challenge !== o.expectedChallenge || !o.expectedOrigin.includes(r.origin) || o.credential.id !== r.id || r.sig !== 'ok') throw new Error('bad signature');
    if (Buffer.from(o.credential.publicKey).toString('base64url') !== Buffer.from([1, 2, 3, r.id.length]).toString('base64url')) throw new Error('wrong key');
    return {verified: true, authenticationInfo: {newCounter: (o.credential.counter || 0) + 1}};
  }
};
const rp = {id: 'teamprogress2018-droid.github.io', origins: ['https://teamprogress2018-droid.github.io']};
const origin = rp.origins[0];
function fakeAuth(users) {
  return {
    tokens: [],
    async getUser(uid) { if (!users[uid]) throw new Error('auth/user-not-found'); return users[uid]; },
    async createCustomToken(uid, claims) { this.tokens.push({uid, claims}); return 'token-for-' + uid; }
  };
}

(async () => {
  const db = fakeDb();
  const auth = fakeAuth({u1: {uid: 'u1'}, u2: {uid: 'u2', disabled: true}});
  const t0 = Date.parse('2026-12-03T10:00:00Z');

  // ---------- zapis klucza ----------
  await rejects(P.registerOptions({db, webauthn, rp, uid: null}), 'unauthenticated', 'bez logowania nie da się zapisać klucza');
  let o = await P.registerOptions({db, webauthn, rp, uid: 'u1', email: 'ania@example.test', name: 'Ania', nowMs: t0});
  ok(/^ch_[a-f0-9]{36}$/.test(o.challengeId), 'wyzwanie ma losowe id');
  ok(o.options.authenticatorSelection.residentKey === 'required' && o.options.authenticatorSelection.userVerification === 'required', 'klucz wykrywalny i zawsze z Face ID / odciskiem / PIN-em');
  const ch = db._store.passkeyChallenges[o.challengeId];
  ok(ch && ch.kind === 'reg' && ch.uid === 'u1' && ch.expiresAtMs === t0 + P.CHALLENGE_TTL_MS && ch.expireAt, 'wyzwanie zapisane z uid i czasem ważności (TTL)');
  const regResp = (opt, id, extra = {}) => ({id, challenge: opt.options.challenge, origin, rpId: rp.id, ...extra});
  await rejects(P.registerVerify({db, webauthn, rp, uid: 'u2', challengeId: o.challengeId, response: regResp(o, 'cred-A'), nowMs: t0 + 1000}), 'deadline-exceeded', 'wyzwanie innego użytkownika nie przechodzi');
  ok(!db._store.passkeyChallenges[o.challengeId], 'wyzwanie jest jednorazowe (usunięte także po nieudanej próbie)');
  o = await P.registerOptions({db, webauthn, rp, uid: 'u1', nowMs: t0});
  await rejects(P.registerVerify({db, webauthn, rp, uid: 'u1', challengeId: o.challengeId, response: regResp(o, 'cred-A'), nowMs: t0 + P.CHALLENGE_TTL_MS + 1}), 'deadline-exceeded', 'po 5 minutach wyzwanie wygasa');
  o = await P.registerOptions({db, webauthn, rp, uid: 'u1', nowMs: t0});
  await rejects(P.registerVerify({db, webauthn, rp, uid: 'u1', challengeId: o.challengeId, response: regResp(o, 'cred-A', {origin: 'https://evil.example'}), nowMs: t0}), 'permission-denied', 'klucz z obcej strony odrzucony');
  o = await P.registerOptions({db, webauthn, rp, uid: 'u1', nowMs: t0});
  let r = await P.registerVerify({db, webauthn, rp, uid: 'u1', challengeId: o.challengeId, response: regResp(o, 'cred-A'), device: 'iPhone <script>', nowMs: t0});
  const keyA = db._store.passkeys[P.keyDocId('cred-A')];
  ok(r.ok && keyA && keyA.uid === 'u1' && keyA.credentialId === 'cred-A' && keyA.publicKey === Buffer.from([1, 2, 3, 6]).toString('base64url'), 'zapisany tylko klucz publiczny z właścicielem');
  ok(keyA.device === 'iPhone script' && keyA.counter === 0 && keyA.lastUsedAt === null && keyA.backedUp === true, 'nazwa urządzenia oczyszczona, licznik 0');
  ok(Object.keys(keyA).sort().join(',') === 'backedUp,counter,createdAt,credentialId,device,deviceType,id,lastUsedAt,publicKey,transports,uid', 'dokument bez nadmiarowych pól');
  o = await P.registerOptions({db, webauthn, rp, uid: 'u1', nowMs: t0});
  ok(o.options.excludeCredentials.length === 1 && o.options.excludeCredentials[0].id === 'cred-A', 'ten sam telefon nie zapisze się drugi raz (excludeCredentials)');
  o = await P.registerOptions({db, webauthn, rp, uid: 'u3', nowMs: t0});
  await rejects(P.registerVerify({db, webauthn, rp, uid: 'u3', challengeId: o.challengeId, response: regResp(o, 'cred-A'), nowMs: t0}), 'already-exists', 'klucz innego konta nie zostaje przejęty');
  ok(db._store.passkeys[P.keyDocId('cred-A')].uid === 'u1', 'właściciel klucza bez zmian');
  for (let i = 0; i < P.MAX_KEYS_PER_USER - 1; i++) {
    const oo = await P.registerOptions({db, webauthn, rp, uid: 'u1', nowMs: t0});
    await P.registerVerify({db, webauthn, rp, uid: 'u1', challengeId: oo.challengeId, response: regResp(oo, 'cred-X' + i), nowMs: t0});
  }
  await rejects(P.registerOptions({db, webauthn, rp, uid: 'u1', nowMs: t0}), 'resource-exhausted', 'najwyżej ' + P.MAX_KEYS_PER_USER + ' urządzeń na konto');

  // ---------- logowanie ----------
  let l = await P.loginOptions({db, webauthn, rp, nowMs: t0});
  ok(db._store.passkeyChallenges[l.challengeId].kind === 'login' && db._store.passkeyChallenges[l.challengeId].uid === null, 'wyzwanie logowania bez konta');
  const authResp = (opt, id, extra = {}) => ({id, challenge: opt.options.challenge, origin, sig: 'ok', ...extra});
  r = await P.loginVerify({db, webauthn, rp, auth, challengeId: l.challengeId, response: authResp(l, 'cred-A'), nowMs: t0 + 60000});
  ok(r.token === 'token-for-u1' && auth.tokens.length === 1 && auth.tokens[0].uid === 'u1', 'poprawny podpis → token Firebase dla właściciela klucza');
  const keyA2 = db._store.passkeys[P.keyDocId('cred-A')];
  ok(keyA2.counter === 1 && keyA2.lastUsedAt === new Date(t0 + 60000).toISOString(), 'licznik i ostatnie użycie zaktualizowane');
  await rejects(P.loginVerify({db, webauthn, rp, auth, challengeId: l.challengeId, response: authResp(l, 'cred-A'), nowMs: t0}), 'deadline-exceeded', 'tego samego wyzwania nie da się użyć drugi raz (powtórka)');
  l = await P.loginOptions({db, webauthn, rp, nowMs: t0});
  await rejects(P.loginVerify({db, webauthn, rp, auth, challengeId: l.challengeId, response: authResp(l, 'cred-A', {sig: 'forged'}), nowMs: t0}), 'permission-denied', 'zły podpis → brak tokenu');
  l = await P.loginOptions({db, webauthn, rp, nowMs: t0});
  await rejects(P.loginVerify({db, webauthn, rp, auth, challengeId: l.challengeId, response: authResp(l, 'cred-unknown'), nowMs: t0}), 'not-found', 'usunięty / nieznany klucz → zaloguj hasłem');
  l = await P.loginOptions({db, webauthn, rp, nowMs: t0});
  await rejects(P.loginVerify({db, webauthn, rp, auth, challengeId: 'ch_' + 'a'.repeat(36), response: authResp(l, 'cred-A'), nowMs: t0}), 'deadline-exceeded', 'wymyślone wyzwanie odrzucone');
  await rejects(P.loginVerify({db, webauthn, rp, auth, challengeId: '../x', response: authResp(l, 'cred-A'), nowMs: t0}), 'invalid-argument', 'niepoprawne id wyzwania odrzucone');
  // wyzwanie zapisu nie służy do logowania
  o = await P.registerOptions({db, webauthn, rp, uid: 'u2', nowMs: t0});
  await rejects(P.loginVerify({db, webauthn, rp, auth, challengeId: o.challengeId, response: {id: 'cred-A', challenge: o.options.challenge, origin, sig: 'ok'}, nowMs: t0}), 'deadline-exceeded', 'wyzwanie zapisu nie loguje');
  // konto wyłączone
  const oo = await P.registerOptions({db, webauthn, rp, uid: 'u2', nowMs: t0});
  await P.registerVerify({db, webauthn, rp, uid: 'u2', challengeId: oo.challengeId, response: regResp(oo, 'cred-B'), nowMs: t0});
  l = await P.loginOptions({db, webauthn, rp, nowMs: t0});
  await rejects(P.loginVerify({db, webauthn, rp, auth, challengeId: l.challengeId, response: authResp(l, 'cred-B'), nowMs: t0}), 'permission-denied', 'wyłączone konto nie dostaje tokenu');
  ok(auth.tokens.length === 1, 'żadnego tokenu poza jednym poprawnym logowaniem');
  ok(P.deviceLabel('') === 'Telefon' && P.deviceLabel('x'.repeat(100)).length === 60, 'nazwa urządzenia: domyślna i przycięta');

  console.log('passkeys: ' + count + ' checks passed');
})().catch(e => { console.error(e); process.exit(1); });
