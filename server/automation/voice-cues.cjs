'use strict';
/**
 * Prowadzenie treningu — zatwierdzone wskazówki techniczne głosem trenera (ElevenLabs), wywoływane przez trenera
 * z panelu „Wskazówki do ćwiczeń” (coach-cues.js).
 *
 * - Wejście: {cueId} = lokalne id wskazówek (cue_<hash>). Dokument exerciseCues/{trainerId}__{cueId}.
 * - Tylko trener z rolą (trainerRoles/{uid}), tylko własne wskazówki i tylko ZATWIERDZONE (status approved).
 * - Nagrywa każde zdanie (Przygotuj się, W ruchu, Uważaj — te same teksty co ccSpeakLines w coach-cues.js)
 *   do Storage coach-voice/{trainerId}/c_<hash>.mp3 (odczyt: trener i jego klienci; zapis tylko serwer)
 *   i dopisuje spis {tekst: plik} w Firestore cueVoice/{trainerId}. Zdania już nagrane nie kosztują drugi raz.
 * - Limit: 80 wywołań na trenera na dobę, najwyżej 7 zdań na wywołanie (ok. 40 ćwiczeń × 7 zdań ≈ 11 tys. znaków).
 * - Klucz ElevenLabs wyłącznie w sekrecie Firebase ELEVENLABS_API_KEY.
 */
const crypto = require('node:crypto');
const {VoiceError} = require('./voice-names.cjs');

const VOICE_ID = 'ktn1ayYhp3s7pvGT1Y3H';
const MODEL = 'eleven_v4';
// Wskazówki techniczne: spokojniej niż motywacja (jeden głos trenera, inny ton).
const TONE = '[calm, clear coach voice] ';
const MAX_DAILY = 80;
const MAX_LINES = 7;
const MAX_LEN = 80;
const CUE_ID_RE = /^cue_[a-f0-9]{8}$/;

function dot(t) { t = String(t || '').replace(/\s+/g, ' ').trim(); return t && !/[.!?]$/.test(t) ? t + '.' : t; }
function lines(v) { return (Array.isArray(v) ? v : []).map(dot).filter(Boolean); }
/** Te same zdania co ccSpeakLines (coach-cues.js): prep, move, care. */
function cueLines(cue) {
  const out = lines(cue.prep).slice(0, 3).concat(lines(cue.move).slice(0, 3));
  const care = dot(cue.care); if (care) out.push(care);
  return out;
}
function fileFor(text) { return 'c_' + crypto.createHash('sha1').update(VOICE_ID + '|' + MODEL + '|' + TONE + '|' + text).digest('hex').slice(0, 16) + '.mp3'; }
function storagePath(trainerId, file) { return 'coach-voice/' + trainerId + '/' + file; }

async function elevenTts(apiKey, text, fetchImpl) {
  const url = 'https://api.elevenlabs.io/v1/text-to-speech/' + VOICE_ID + '?output_format=mp3_44100_64';
  const r = await (fetchImpl || fetch)(url, {method: 'POST', headers: {'xi-api-key': apiKey, 'Content-Type': 'application/json', Accept: 'audio/mpeg'},
    body: JSON.stringify({text: TONE + text, model_id: MODEL})});
  if (!r.ok) throw new VoiceError('unavailable', 'ElevenLabs nie nagrał wskazówki (' + r.status + ').');
  return Buffer.from(await r.arrayBuffer());
}

/** Główna logika (testowalna bez Firebase). Zwraca {name, count, generated, items}. */
async function recordCue({db, bucket, trainerId, cueId, apiKey, fetchImpl, now}) {
  if (!trainerId) throw new VoiceError('unauthenticated', 'Zaloguj się jako trener.');
  if (!CUE_ID_RE.test(String(cueId || ''))) throw new VoiceError('invalid-argument', 'Nieprawidłowe wskazówki.');
  const role = await db.collection('trainerRoles').doc(trainerId).get();
  const r = role.exists ? role.data() : null;
  if (!r || r.role !== 'trainer' || r.enabled !== true) throw new VoiceError('permission-denied', 'Ta funkcja jest tylko dla trenera.');
  const snap = await db.collection('exerciseCues').doc(trainerId + '__' + cueId).get();
  const cue = snap.exists ? snap.data() : null;
  if (!cue || cue.trainerId !== trainerId) throw new VoiceError('not-found', 'Nie znaleziono tych wskazówek. Zapisz je ponownie.');
  if (cue.status !== 'approved') throw new VoiceError('failed-precondition', 'Najpierw zatwierdź wskazówki — nagrywamy tylko zatwierdzone.');
  const texts = cueLines(cue);
  if (!texts.length) throw new VoiceError('failed-precondition', 'Brak zdań do nagrania.');
  if (texts.length > MAX_LINES || texts.some(t => t.length > MAX_LEN)) throw new VoiceError('invalid-argument', 'Za dużo albo za długie zdania (maks. 7 zdań po 60 znaków).');
  if (!apiKey) throw new VoiceError('failed-precondition', 'Brak klucza ElevenLabs na serwerze (sekret ELEVENLABS_API_KEY).');

  const day = new Date(now || Date.now()).toISOString().slice(0, 10);
  const quotaRef = db.collection('voiceCueQuota').doc(trainerId + '_' + day);
  const q = await quotaRef.get();
  const used = Number(q.exists ? q.data().calls || 0 : 0);
  if (used >= MAX_DAILY) throw new VoiceError('resource-exhausted', 'Dzisiejszy limit nagrań wskazówek jest wykorzystany. Spróbuj jutro.');
  await quotaRef.set({trainerId, day, calls: used + 1}, {merge: true});

  const ref = db.collection('cueVoice').doc(trainerId);
  const old = await ref.get();
  const items = old.exists && old.data().trainerId === trainerId ? {...(old.data().items || {})} : {};
  const added = {};
  let generated = 0;
  for (const text of texts) {
    const file = fileFor(text);
    const f = bucket.file(storagePath(trainerId, file));
    let exists = false;
    if (items[text] === file) { try { [exists] = await f.exists(); } catch (e) { exists = false; } }
    if (!exists) {
      const buf = await elevenTts(apiKey, text, fetchImpl);
      await f.save(buf, {contentType: 'audio/mpeg', resumable: false, metadata: {cacheControl: 'private, max-age=31536000'}});
      generated++;
    }
    items[text] = file; added[text] = file;
  }
  await ref.set({trainerId, items, voiceId: VOICE_ID, model: MODEL, updatedAt: new Date(now || Date.now()).toISOString()});
  return {name: cue.name || '', count: texts.length, generated, items: added};
}

function voiceCueClipsFunction() {
  const {onCall, HttpsError} = require('firebase-functions/v2/https');
  const {defineSecret} = require('firebase-functions/params');
  const {getFirestore} = require('firebase-admin/firestore');
  const {getStorage} = require('firebase-admin/storage');
  const key = defineSecret('ELEVENLABS_API_KEY');
  return onCall({
    region: 'europe-west1', timeoutSeconds: 120, memory: '256MiB', maxInstances: 2,
    cors: ['https://teamprogress2018-droid.github.io', 'http://localhost:8080'], secrets: [key]
  }, async request => {
    try {
      let apiKey = ''; try { apiKey = key.value() || ''; } catch (e) { apiKey = ''; }
      return await recordCue({db: getFirestore(), bucket: getStorage().bucket(), trainerId: request.auth && request.auth.uid,
        cueId: request.data && request.data.cueId, apiKey});
    } catch (e) {
      if (e instanceof VoiceError) throw new HttpsError(e.code, e.message);
      throw new HttpsError('internal', 'Nie udało się nagrać wskazówek. Spróbuj ponownie.');
    }
  });
}

module.exports = {cueLines, fileFor, storagePath, recordCue, voiceCueClipsFunction, MAX_DAILY, MAX_LINES, TONE};
