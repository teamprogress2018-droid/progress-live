'use strict';
// Wiadomości automatyczne — praca serwera na danych testowych w pamięci (bez Firebase, bez sieci, bez prawdziwych klientów).
// Scenariusze: wyłączone domyślnie, symulacja, przypomnienie raz (dwie instancje naraz), zmiana i odwołanie terminu,
// brak zgody, błąd dostawcy z ponowieniem i kanałem zapasowym, wygasła subskrypcja push, statusy i odpowiedzi z WhatsApp.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
// Worker importuje ./comms-core.js (kopiowany przy wdrożeniu) — w teście wskazujemy plik z repozytorium.
const Module = require('node:module');
const origResolve = Module._resolveFilename;
Module._resolveFilename = function (req, parent, ...rest) {
  if (req === './comms-core.js' && parent && /comms-worker\.cjs$/.test(parent.filename)) return path.join(__dirname, '../../comms-core.js');
  return origResolve.call(this, req, parent, ...rest);
};
const W = require('./comms-worker.cjs');
const Core = require('../../comms-core.js');

let count = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); count++; };

function getPath(o, k) { return k.split('.').reduce((a, p) => (a == null ? a : a[p]), o); }
function setPath(o, k, v) { const ps = k.split('.'); let a = o; ps.slice(0, -1).forEach(p => { a[p] = a[p] && typeof a[p] === 'object' ? a[p] : {}; a = a[p]; }); a[ps[ps.length - 1]] = v; }
function fakeDb() {
  const store = {};
  const col = name => (store[name] = store[name] || {});
  function ref(name, id) {
    return {
      id, path: name + '/' + id,
      async get() { const d = col(name)[id]; return {exists: !!d, id, data: () => d && JSON.parse(JSON.stringify(d)), ref: ref(name, id)}; },
      async set(data, opt) { col(name)[id] = opt && opt.merge ? {...(col(name)[id] || {}), ...data} : JSON.parse(JSON.stringify(data)); },
      async create(data) { if (col(name)[id]) throw new Error('6 ALREADY_EXISTS'); col(name)[id] = JSON.parse(JSON.stringify(data)); },
      async update(patch) { if (!col(name)[id]) throw new Error('NOT_FOUND'); Object.entries(patch).forEach(([k, v]) => setPath(col(name)[id], k, JSON.parse(JSON.stringify(v)))); },
      async delete() { delete col(name)[id]; }
    };
  }
  function query(name, filters = [], lim = 1e9) {
    return {
      where(f, op, v) { return query(name, filters.concat([[f, op, v]]), lim); },
      limit(n) { return query(name, filters, n); },
      async get() {
        const docs = Object.entries(col(name)).filter(([, d]) => filters.every(([f, op, v]) => {
          const x = getPath(d, f);
          return op === '==' ? x === v : op === '>=' ? x >= v : op === '<=' ? x <= v : false;
        })).slice(0, lim).map(([id, d]) => ({id, data: () => JSON.parse(JSON.stringify(d)), ref: ref(name, id)}));
        return {docs, empty: !docs.length};
      }
    };
  }
  return {
    _store: store,
    collection(name) {
      if (name.includes('/')) return {get: async () => { const docs = Object.entries(col(name)).map(([id, d]) => ({id, data: () => d, ref: ref(name, id)})); return {docs, empty: !docs.length}; }};
      return {...query(name), doc: id => ref(name, id)};
    },
    // Transakcje wykonują się jedna po drugiej (jak serializacja konfliktów w Firestore).
    _lock: Promise.resolve(),
    runTransaction(fn) {
      const run = async () => {
        const tx = {get: r => r.get(), update: (r, p) => { tx._w.push(() => r.update(p)); }, set: (r, d, o) => { tx._w.push(() => r.set(d, o)); }, _w: []};
        const out = await fn(tx);
        for (const w of tx._w) await w();
        return out;
      };
      const p = this._lock.then(run, run);
      this._lock = p.catch(() => {});
      return p;
    }
  };
}

const T = 'trainer-1', C = 'client-1';
const now = Core.warsawToMs('2026-11-22', '18:00'); // dzień przed spotkaniem 23.11 18:00
const iso = ms => new Date(ms).toISOString();
function seed(db, extra = {}) {
  const s = db._store;
  s['serverAutomation/private/trainers'] = {[T]: {comms: {enabled: true, enabledAt: '2026-11-01T00:00:00Z', live: extra.live === true, channels: ['push', 'whatsapp']}}};
  s.clients = {[C]: {id: C, trainerId: T, name: 'Anna', status: extra.status || 'active'}};
  s.sessions = {s1: {id: 's1', trainerId: T, clientId: C, date: '2026-11-23', time: '18:00', source: 'planned', ...(extra.session || {})}};
  s.plans = {};
  s.commsPrefs = extra.prefs === null ? {} : {[C]: {id: C, trainerId: T, clientId: C, channel: 'whatsapp',
    whatsapp: {optIn: true, phone: '48600100200'}, push: {subscribed: true}, ...(extra.prefs || {})}};
  s.pushSubscriptions = {sub1: {id: 'sub1', trainerId: T, clientId: C, endpoint: 'https://push.example.test/1', keys: {p256dh: 'k', auth: 'a'}}};
  s.settings = {};
  return db;
}
const jobs = db => Object.values(db._store.commsJobs || {});
const reminder = db => jobs(db).find(j => j.kind === 'meeting_reminder');

(async () => {
  // 1. Domyślnie wyłączone: brak konfiguracji = nic się nie dzieje.
  let db = fakeDb(); seed(db); db._store['serverAutomation/private/trainers'][T].comms.enabled = false;
  let r = await W.runComms(db, {runId: 'r1', nowMs: now});
  ok(r.trainers === 0 && !jobs(db).length, 'disabled by default');

  // 2. Symulacja: zadanie tworzone i oznaczone „symulacja”, żaden dostawca nie jest wywołany.
  db = seed(fakeDb());
  let calls = 0;
  const spy = {send: async () => { calls++; return {ok: true, providerId: 'wamid.X'}; }};
  r = await W.runComms(db, {runId: 'r2', nowMs: now, providers: {whatsapp: spy, push: spy}});
  ok(reminder(db) && reminder(db).status === 'simulated' && calls === 0, 'simulation sends nothing');
  ok(/symulacji/.test(reminder(db).history.slice(-1)[0].note), 'simulation is labelled in history');

  // 3. Na żywo, dwie instancje naraz: jedno wysłanie, status „przekazano do dostawcy”.
  db = seed(fakeDb(), {live: true}); calls = 0;
  await Promise.all([W.runComms(db, {runId: 'a', nowMs: now, providers: {whatsapp: spy}}), W.runComms(db, {runId: 'b', nowMs: now, providers: {whatsapp: spy}})]);
  ok(calls === 1, 'no double send with concurrent runs (calls=' + calls + ')');
  ok(reminder(db).status === 'handed_over' && reminder(db).channel === 'whatsapp' && reminder(db).providerId === 'wamid.X', 'handed over to WhatsApp');
  await W.runComms(db, {runId: 'c', nowMs: now + 5 * 60000, providers: {whatsapp: spy}});
  ok(calls === 1, 'next run does not resend');

  // 4. Statusy z WhatsApp: dostarczono, odczytano; spóźnione „sent” nie cofa.
  const st = s => ({entry: [{changes: [{value: {statuses: [{id: 'wamid.X', status: s}]}}]}]});
  await W.handleWhatsAppWebhook(db, st('delivered'), now + 60000);
  await W.handleWhatsAppWebhook(db, st('read'), now + 120000);
  await W.handleWhatsAppWebhook(db, st('sent'), now + 130000);
  ok(reminder(db).status === 'read', 'delivery and read statuses from provider');

  // 5. Odpowiedź klienta przyciskiem „Potwierdzam” → sprawa zakończona; „STOP” → rezygnacja z WhatsApp.
  const msg = (id, extra) => ({entry: [{changes: [{value: {messages: [{id, from: '48600100200', ...extra}]}}]}]});
  await W.handleWhatsAppWebhook(db, msg('m1', {type: 'button', button: {text: 'Potwierdzam'}}), now);
  await W.handleWhatsAppWebhook(db, msg('m1', {type: 'button', button: {text: 'Potwierdzam'}}), now); // ponowiony webhook
  let cases = Object.values(db._store.commsCases || {});
  ok(cases.length === 1 && cases[0].type === 'meeting_confirm' && cases[0].status === 'done' && cases[0].source === 'whatsapp', 'button confirm creates one case');
  await W.handleWhatsAppWebhook(db, msg('m2', {type: 'text', text: {body: 'Czy możemy przełożyć na czwartek?'}}), now);
  cases = Object.values(db._store.commsCases);
  ok(cases.some(c => c.type === 'message' && c.status === 'new'), 'free text reply goes to „Do odpowiedzi”');
  await W.handleWhatsAppWebhook(db, msg('m3', {type: 'text', text: {body: 'STOP'}}), now);
  ok(db._store.commsPrefs[C].whatsapp.optIn === false && db._store.commsPrefs[C].whatsapp.optOutAt, 'STOP opts out');
  const unknown = await W.handleWhatsAppWebhook(db, {entry: [{changes: [{value: {messages: [{id: 'x', from: '48999', text: {body: 'hej'}}]}}]}]}, now);
  ok(unknown.unknown === 1, 'message from unknown number is not attached to any client');

  // 6. Zmiana terminu po zaplanowaniu: stare przypomnienie anulowane, nowe na nowy termin + informacja o zmianie.
  db = seed(fakeDb());
  await W.runComms(db, {runId: 'x', nowMs: now - 26 * 3600000}); // dzień wcześniej: przypomnienie jeszcze zaplanowane
  ok(reminder(db).status === 'scheduled', 'reminder scheduled in advance');
  db._store.sessions.s1 = {...db._store.sessions.s1, date: '2026-11-24', time: '07:30', changedAt: iso(now - 25 * 3600000)};
  await W.runComms(db, {runId: 'y', nowMs: now - 25 * 3600000 + 60000});
  const all = jobs(db);
  ok(all.some(j => j.kind === 'meeting_reminder' && j.status === 'cancelled' && j.key.endsWith('2026-11-23T18:00')), 'old reminder cancelled after move');
  ok(all.some(j => j.kind === 'meeting_reminder' && j.status === 'scheduled' && j.key.endsWith('2026-11-24T07:30')), 'new reminder for new time');
  ok(all.some(j => j.kind === 'meeting_change'), 'change notice created');

  // 7. Odwołanie: przypomnienie anulowane, informacja o odwołaniu.
  db = seed(fakeDb());
  await W.runComms(db, {runId: 'x', nowMs: now - 26 * 3600000});
  db._store.sessions.s1 = {...db._store.sessions.s1, status: 'cancelled', changedAt: iso(now - 25 * 3600000)};
  await W.runComms(db, {runId: 'y', nowMs: now - 25 * 3600000 + 60000});
  ok(jobs(db).some(j => j.kind === 'meeting_reminder' && j.status === 'cancelled') && jobs(db).some(j => j.kind === 'meeting_cancel'), 'cancel removes reminder and informs');

  // 8. Brak zgody: tylko w aplikacji, nic nie wychodzi na zewnątrz.
  db = seed(fakeDb(), {live: true, prefs: {whatsapp: {optIn: false, phone: '48600100200'}, push: {subscribed: false}}}); calls = 0;
  await W.runComms(db, {runId: 'z', nowMs: now, providers: {whatsapp: spy, push: spy}});
  ok(calls === 0 && reminder(db).status === 'inapp', 'no consent → in-app only');
  db = seed(fakeDb(), {live: true, prefs: null}); calls = 0;
  await W.runComms(db, {runId: 'z', nowMs: now, providers: {whatsapp: spy, push: spy}});
  ok(calls === 0 && reminder(db).status === 'inapp', 'no preferences → in-app only');

  // 9. Błąd dostawcy: ponowienie za 5 min, po 3 próbach kanał zapasowy (push), potem błąd.
  db = seed(fakeDb(), {live: true});
  const bad = {send: async () => ({ok: false, code: 'wa-500'})};
  let pushCalls = 0; const pushBad = {send: async () => { pushCalls++; return {ok: false, code: 'push-500'}; }};
  await W.runComms(db, {runId: 'e1', nowMs: now, providers: {whatsapp: bad, push: pushBad}});
  ok(reminder(db).status === 'retry' && reminder(db).channel === 'whatsapp' && reminder(db).dueAt === now + 5 * 60000, 'retry same channel after 5 min');
  await W.runComms(db, {runId: 'e2', nowMs: now + 5 * 60000, providers: {whatsapp: bad, push: pushBad}});
  await W.runComms(db, {runId: 'e3', nowMs: now + 30 * 60000, providers: {whatsapp: bad, push: pushBad}});
  ok(reminder(db).status === 'retry' && reminder(db).channel === 'push' && reminder(db).fallbackUsed, 'fallback to push after 3 WhatsApp attempts');
  for (let k = 0; k < 4; k++) await W.runComms(db, {runId: 'p' + k, nowMs: now + (2 + k) * 3600000, providers: {whatsapp: bad, push: pushBad}});
  ok(reminder(db).status === 'failed' && pushCalls === 3, 'after fallback attempts: failed (push calls=' + pushCalls + ')');
  ok(reminder(db).history.filter(h => h.status === 'failed').length >= 6, 'every attempt in history');

  // 10. Błąd trwały (numer bez WhatsApp): od razu kanał zapasowy.
  db = seed(fakeDb(), {live: true}); calls = 0;
  await W.runComms(db, {runId: 'q', nowMs: now, providers: {whatsapp: {send: async () => ({ok: false, permanent: true, code: 'wa-131026'})}, push: spy}});
  ok(reminder(db).channel === 'push' && reminder(db).status === 'retry', 'permanent error → fallback immediately');
  await W.runComms(db, {runId: 'q2', nowMs: now + 60000, providers: {push: spy}});
  ok(reminder(db).status === 'handed_over' && reminder(db).channel === 'push', 'fallback push handed over');

  // 11. Web Push: wygasła subskrypcja (410) jest usuwana.
  db = seed(fakeDb());
  const fakeWebPush = {setVapidDetails() {}, sendNotification: async () => { const e = new Error('gone'); e.statusCode = 410; throw e; }};
  const pushP = W.webPushProvider({publicKey: 'p', privateKey: 'k', subject: 'mailto:x@y.z'}, fakeWebPush);
  const res = await pushP.send({job: {clientId: C, kind: 'meeting_reminder', id: 'j'}, text: {title: 't', body: 'b', url: '/'}, db, trainerId: T});
  ok(!res.ok && res.permanent && !db._store.pushSubscriptions.sub1, 'expired push subscription removed');
  ok(db._store.commsPrefs[C].push.subscribed === false && !db._store.commsPrefs[C].push.off, 'all phones expired → prefs say push not subscribed (no off flag)');
  // Jeden z dwóch telefonów wygasł: drugi działa, stan „włączone” zostaje.
  db = seed(fakeDb());
  db._store.pushSubscriptions.sub2 = {...db._store.pushSubscriptions.sub1, id: 'sub2', endpoint: 'https://push.example/ok'};
  db._store.pushSubscriptions.sub1.endpoint = 'https://push.example/gone';
  const halfWp = {setVapidDetails() {}, sendNotification: async (sub) => { if (sub.endpoint.includes('gone')) { const e = new Error('gone'); e.statusCode = 410; throw e; } }};
  const res2 = await W.webPushProvider({publicKey: 'p', privateKey: 'k', subject: 'mailto:x@y.z'}, halfWp).send({job: {clientId: C, kind: 'meeting_reminder', id: 'j'}, text: {title: 't', body: 'b', url: '/'}, db, trainerId: T});
  ok(res2.ok && db._store.commsPrefs[C].push.subscribed === true, 'one phone left → still subscribed');

  // 12. Przerwa w treningach: brak wiadomości.
  db = seed(fakeDb(), {live: true, status: 'paused'}); calls = 0;
  await W.runComms(db, {runId: 'pp', nowMs: now, providers: {whatsapp: spy}});
  ok(calls === 0 && !reminder(db), 'paused client gets nothing');

  // 13. Podpis webhooka WhatsApp.
  const body = Buffer.from('{"x":1}');
  const sig = 'sha256=' + crypto.createHmac('sha256', 'secret').update(body).digest('hex');
  ok(W.verifyWhatsAppSignature(body, sig, 'secret') && !W.verifyWhatsAppSignature(body, sig, 'other') && !W.verifyWhatsAppSignature(body, '', 'secret'), 'webhook signature check');

  // 14. Treść wysyłana przez WhatsApp: szablon, bez danych zdrowotnych.
  let sent;
  const wa = W.whatsappProvider({token: 't', phoneNumberId: '123'}, async (url, o) => { sent = {url, body: JSON.parse(o.body)}; return {ok: true, status: 200, json: async () => ({messages: [{id: 'wamid.Y'}]})}; });
  const out = await wa.send({job: {id: 'j1', kind: 'meeting_reminder', meetingAt: Core.warsawToMs('2026-11-23', '18:00')}, pref: {whatsapp: {phone: '+48 600 100 200'}}, template: Core.whatsappTemplate({kind: 'meeting_reminder', meetingAt: Core.warsawToMs('2026-11-23', '18:00')})});
  ok(out.ok && sent.body.type === 'template' && sent.body.to === '48600100200' && sent.body.template.name === 'progress_przypomnienie_spotkanie', 'WhatsApp template request');
  ok(/graph\.facebook\.com\/v\d+\.\d+\/123\/messages/.test(sent.url), 'Cloud API endpoint');

  // 14b. Klient woli WhatsApp, ale serwer ma włączony tylko push — wiadomość idzie pushem, nie „symulacją”.
  db = seed(fakeDb(), {live: true}); calls = 0;
  db._store['serverAutomation/private/trainers'][T].comms.channels = ['push'];
  await W.runComms(db, {runId: 'pw', nowMs: now, providers: {push: spy}});
  ok(reminder(db).status === 'handed_over' && reminder(db).channel === 'push' && calls === 1, 'falls back to live push when WhatsApp is not enabled');
  db = seed(fakeDb(), {live: true, prefs: {push: {subscribed: false}}}); calls = 0;
  db._store['serverAutomation/private/trainers'][T].comms.channels = ['push'];
  await W.runComms(db, {runId: 'pw2', nowMs: now, providers: {push: spy}});
  ok(reminder(db).status === 'simulated' && calls === 0, 'no push subscription and WhatsApp off: nothing pretends to be sent');

  // 15. Stan dla panelu trenera (commsStatus): symulacja / wymaga konfiguracji / działa — bez treści i danych klientów.
  const stOf = db0 => db0._store.commsStatus && db0._store.commsStatus[T];
  db = seed(fakeDb());
  await W.runComms(db, {runId: 's1', nowMs: now, providers: {whatsapp: spy, push: spy}});
  ok(stOf(db) && stOf(db).channels.whatsapp.mode === 'simulation' && stOf(db).channels.push.mode === 'simulation' && stOf(db).lastRunAt === iso(now), 'status: simulation');
  db = seed(fakeDb(), {live: true});
  const cfgNone = W.commsConfigStatus({});
  await W.runComms(db, {runId: 's2', nowMs: now, providers: {}, config: cfgNone});
  ok(stOf(db).channels.whatsapp.mode === 'needs_config' && stOf(db).channels.push.mode === 'needs_config', 'status: needs configuration when keys are missing');
  ok(stOf(db).channels.whatsapp.missing.join() === 'WHATSAPP_TOKEN,WHATSAPP_PHONE_NUMBER_ID' && reminder(db).status === 'simulated', 'missing names listed; nothing pretends to be sent');
  db = seed(fakeDb(), {live: true});
  const cfgWa = W.commsConfigStatus({WHATSAPP_TOKEN: 'x', WHATSAPP_PHONE_NUMBER_ID: '1'});
  await W.runComms(db, {runId: 's3', nowMs: now, providers: {whatsapp: spy}, config: cfgWa});
  ok(stOf(db).channels.whatsapp.mode === 'live' && stOf(db).channels.push.mode === 'needs_config', 'status: WhatsApp live, push needs configuration');
  const raw = JSON.stringify(stOf(db));
  ok(!/Anna|48600100200|x"|spotkani/i.test(raw) && !raw.includes('"x"'), 'status has no client data, message text or secret values');
  ok(!/48600|token/i.test(JSON.stringify(W.commsConfigStatus({WHATSAPP_TOKEN: 'tajny-token-48600'}))), 'config status never contains values');

  // ---------- Push dla trenera o aktywności klienta ----------
  ok(W.trainerPushKind('🎥 Film techniki: Przysiad\nTrening: Nogi\n[film:v_abc123.mp4]') === 'video' && W.trainerPushKind('Zrobiłem trening: Dzień 1\nSerie: 3 z 4') === 'workout' && W.trainerPushKind('Cześć') === 'message', 'trainer push: kind from message text');
  const tp = W.trainerPushText({clientId: 'c1', text: '🎥 Film techniki: Przysiad goblet\nTrening: Nogi\nCzy kolana ok?\n[film:v_abc123.mp4]'}, 'Anna Nowak');
  ok(tp.title === 'Progress · Anna' && tp.body === '🎥 Wysłał(a) film techniki: Przysiad goblet' && tp.url === '?tchat=c1' && !/Nowak|kolana|film:/.test(JSON.stringify(tp)), 'trainer push: first name only, exercise name, no note or file tag');
  const tw = W.trainerPushText({clientId: 'c1', text: 'Zrobiłem trening: Dzień 1\nSerie: 3 z 4\nSamopoczucie: 😓 Bardzo ciężko\nBolał bark'}, 'Anna Nowak');
  ok(tw.body === '✅ Skończył(a) trening: Dzień 1' && !/bark|Samopoczucie/i.test(tw.body), 'trainer push: workout summary without wellbeing or comments');
  const pain = W.trainerPushText({clientId: 'c1', text: 'Zgłoszenie bólu: Kolano · mocno (7–10)\nĆwiczenie: Przysiad\nOpis: przy opuszczaniu'}, 'Anna Nowak');
  ok(pain.kind === 'message' && /Zgłosił\(a\) ból/.test(pain.body) && !/Kolano|Przysiad|opuszczaniu/.test(pain.body), 'pain push: generic text without health details on lock screen');
  const tq = W.trainerPushText({clientId: 'c1', text: 'Pytanie z treningu: Jaki ciężar mam wziąć?\nĆwiczenie: Wyciskanie hantli\nTrening: Dzień 1'}, 'Anna Nowak');
  ok(tq.kind === 'message' && tq.urgent === true && tq.title === 'Pytanie z treningu · Anna' && tq.body === '❓ Jaki ciężar mam wziąć? · Wyciskanie hantli' && /^tq-/.test(tq.tag), 'trainer push: question from workout is urgent with its own title');
  const long = W.trainerPushText({clientId: 'c1', text: 'a'.repeat(200)}, '');
  ok(long.body.length === 80 && long.title === 'Progress · Klient', 'trainer push: long message shortened');
  {
    const dbT = fakeDb(); const sent = [];
    const wp = {sendNotification: async (sub, payload) => { if (sub.endpoint.includes('gone')) { const e = new Error('gone'); e.statusCode = 410; throw e; } sent.push({sub, payload: JSON.parse(payload)}); }};
    dbT._store.clients = {c1: {id: 'c1', trainerId: T, name: 'Anna Nowak'}, cX: {id: 'cX', trainerId: 'other', name: 'Obcy'}};
    dbT._store.trainerPushSubscriptions = {
      a: {id: 'a', trainerId: T, endpoint: 'https://push.example.test/a', keys: {p256dh: 'k', auth: 'a'}},
      b: {id: 'b', trainerId: T, endpoint: 'https://push.example.test/b', keys: {p256dh: 'k', auth: 'a'}, kinds: ['video']},
      g: {id: 'g', trainerId: T, endpoint: 'https://push.example.test/gone', keys: {p256dh: 'k', auth: 'a'}},
      o: {id: 'o', trainerId: 'other', endpoint: 'https://push.example.test/o', keys: {p256dh: 'k', auth: 'a'}}
    };
    let r = await W.notifyTrainerOfMessage(dbT, {clientId: 'c1', trainerId: T, out: false, text: 'Cześć, mam pytanie'}, {webpush: wp});
    ok(r.sent === 1 && sent.length === 1 && sent[0].sub.endpoint.endsWith('/a') && sent[0].payload.title === 'Progress · Anna', 'trainer push: message goes only to this trainer, respecting chosen kinds');
    ok(r.removed === 1 && !dbT._store.trainerPushSubscriptions.g && dbT._store.trainerPushSubscriptions.o, 'trainer push: expired device removed, other trainer untouched');
    sent.length = 0;
    r = await W.notifyTrainerOfMessage(dbT, {clientId: 'c1', trainerId: T, out: false, text: '🎥 Film techniki: Przysiad\n[film:v_abc123.mp4]'}, {webpush: wp});
    ok(r.sent === 2 && sent.every(x => /film techniki/.test(x.payload.body)), 'trainer push: video goes to devices that chose videos');
    sent.length = 0;
    r = await W.notifyTrainerOfMessage(dbT, {clientId: 'c1', trainerId: T, out: true, text: 'Od trenera'}, {webpush: wp});
    ok(r.sent === 0 && sent.length === 0, 'trainer push: trainer’s own messages do not notify');
    r = await W.notifyTrainerOfMessage(dbT, {clientId: 'cX', trainerId: T, out: false, text: 'x'}, {webpush: wp});
    ok(sent.length === 1 && sent[0].payload.title === 'Progress · Klient', 'trainer push: client of another trainer never shows a name');
    sent.length = 0;
    r = await W.notifyTrainerOfMessage(dbT, {clientId: 'c1', trainerId: T, out: false, text: 'x'}, {});
    ok(r.sent === 0 && sent.length === 0, 'trainer push: without VAPID keys nothing is sent');
  }

  // 3.0 Etap 3b: rekord, pakiet, limit dzienny (symulacja).
  {
    const n3 = Core.warsawToMs('2026-11-24', '20:00');
    const sq = kg => [{name: 'Przysiad', sets: [{kg, reps: 5}]}];
    const db3 = seed(fakeDb());
    const s = db3._store;
    s.sessions = {
      h1: {id: 'h1', trainerId: T, clientId: C, date: '2026-09-01', source: 'client', status: 'done', completedAt: '2026-09-01T10:00:00Z', exercises: sq(70)},
      h2: {id: 'h2', trainerId: T, clientId: C, date: '2026-11-17', source: 'client', status: 'done', completedAt: '2026-11-17T10:00:00Z', exercises: sq(60)},
      h3: {id: 'h3', trainerId: T, clientId: C, date: '2026-11-24', source: 'client', status: 'done', completedAt: '2026-11-24T17:00:00Z', exercises: sq(72.5)}
    };
    s.packages = {p1: {id: 'p1', trainerId: T, clientId: C, expiresDate: '2026-11-27', sessions: 10, sessionsUsed: 5, status: 'active'}};
    const st = await W.loadState(db3, T, n3);
    ok(st.history[C] && st.history[C].length === 3, 'loadState: full history (beyond 35 days) for a client who just trained');
    ok(st.packages.length === 1, 'loadState: packages loaded');
    const planned = Core.planJobs({...st, enabledAt: '2026-11-01T00:00:00Z'}, n3);
    ok(planned.some(j => j.id === 'pr:h3'), 'record vs 70 kg from September (outside the 35-day window) is detected');
    s.settings = {st1: {id: 'st1', trainerId: T, comms: {maxPerDay: 1}}};
    r = await W.runComms(db3, {runId: 'r3', nowMs: n3});
    const auto = jobs(db3).filter(j => ['personal_record', 'package_ending'].includes(j.kind));
    ok(auto.length === 2, 'record and package jobs created (' + auto.map(j => j.kind) + ')');
    ok(auto.filter(j => j.status === 'simulated').length === 1, 'daily limit: only one automatic message per day');
    const moved = auto.find(j => j.status !== 'simulated');
    ok(moved && moved.dueAt === Core.warsawToMs('2026-11-25', '10:00') && /limit/.test(moved.history.slice(-1)[0].note), 'daily limit: the other one moved to tomorrow 10:00');
    r = await W.runComms(db3, {runId: 'r4', nowMs: n3 + 5 * 60000});
    ok(jobs(db3).filter(j => j.status === 'simulated').length === 1, 'daily limit holds on the next run');
    r = await W.runComms(db3, {runId: 'r5', nowMs: Core.warsawToMs('2026-11-25', '10:05')});
    ok(auto.every(j => db3._store.commsJobs[Object.keys(db3._store.commsJobs).find(k => db3._store.commsJobs[k].key === j.key)].status === 'simulated'), 'postponed message goes out next day');
  }

  // Próbne powiadomienie z serwera (pushTest): tylko telefony tego klienta, limit 3 dziennie, wygasła subskrypcja.
  {
    const dbP = fakeDb();
    const sentP = [];
    const wpP = {sendNotification: async (sub, payload) => { if (sub.endpoint.endsWith('/gone')) { const e = new Error('gone'); e.statusCode = 410; throw e; } sentP.push({sub, payload: JSON.parse(payload)}); }};
    dbP._store.pushSubscriptions = {
      a: {id: 'a', trainerId: T, clientId: 'c1', endpoint: 'https://push.example.test/a', keys: {p256dh: 'k', auth: 'a'}},
      x: {id: 'x', trainerId: 'other', clientId: 'c1', endpoint: 'https://push.example.test/x', keys: {p256dh: 'k', auth: 'a'}},
      b: {id: 'b', trainerId: T, clientId: 'c2', endpoint: 'https://push.example.test/b', keys: {p256dh: 'k', auth: 'a'}}
    };
    const nowP = Core.warsawToMs('2026-12-03', '10:00');
    const mk = async (id, clientId, wp, at = nowP) => {
      const data = {id, trainerId: T, clientId, createdAt: new Date(at).toISOString()};
      await dbP.collection('pushTests').doc(id).set(data);
      return W.handlePushTest(dbP, dbP.collection('pushTests').doc(id), data, {webpush: wp, nowMs: at});
    };
    let r = await mk('t1', 'c1', wpP);
    ok(r.status === 'sent' && r.sent === 1 && sentP.length === 1 && sentP[0].sub.endpoint.endsWith('/a') && /test z serwera/.test(sentP[0].payload.title), 'push test: sent only to this client’s phone of this trainer');
    ok(dbP._store.pushTests.t1.status === 'sent', 'push test: result written back for the app');
    r = await mk('t0', 'c1', null);
    ok(r.status === 'not-configured' && sentP.length === 1, 'push test: without VAPID keys nothing is sent');
    await mk('t2', 'c1', wpP); await mk('t3', 'c1', wpP);
    r = await mk('t4', 'c1', wpP);
    ok(r.status === 'limit' && sentP.length === 3, 'push test: max ' + W.PUSH_TEST_PER_DAY + ' per client per day');
    r = await mk('t5', 'c1', wpP, Core.warsawToMs('2026-12-04', '09:00'));
    ok(r.status === 'sent', 'push test: limit resets the next day (Warsaw)');
    r = await mk('t6', 'c9', wpP);
    ok(r.status === 'no-device', 'push test: client without a subscribed phone');
    dbP._store.pushSubscriptions.g = {id: 'g', trainerId: T, clientId: 'c3', endpoint: 'https://push.example.test/gone', keys: {p256dh: 'k', auth: 'a'}};
    r = await mk('t7', 'c3', wpP);
    ok(r.status === 'expired' && !dbP._store.pushSubscriptions.g, 'push test: expired subscription removed and reported');
    r = await W.handlePushTest(dbP, dbP.collection('pushTests').doc('t1'), dbP._store.pushTests.t1, {webpush: wpP, nowMs: nowP});
    ok(r.status === 'ignored', 'push test: an already answered test is never sent again');
  }

  // Koniec przerwy na zablokowanym telefonie (restEndPush): czeka do fireAt, nie wysyła po anulowaniu / zmianie.
  {
    const dbR = fakeDb();
    const sentR = [];
    const wpR = {sendNotification: async (sub, payload) => { if (sub.endpoint.endsWith('/gone')) { const e = new Error('gone'); e.statusCode = 410; throw e; } sentR.push({sub, payload: JSON.parse(payload)}); }};
    dbR._store.pushSubscriptions = {
      a: {id: 'a', trainerId: T, clientId: 'c1', endpoint: 'https://push.example.test/a', keys: {p256dh: 'k', auth: 'a'}},
      x: {id: 'x', trainerId: 'other', clientId: 'c1', endpoint: 'https://push.example.test/x', keys: {p256dh: 'k', auth: 'a'}}
    };
    const now0 = Date.parse('2026-12-03T10:00:00Z');
    const mkR = async (data) => { await dbR.collection('restPushes').doc('rp_' + data.clientId).set(data); return data; };
    let slept = [];
    const sleep = async ms => { slept.push(ms); };
    let d = await mkR({id: 'rp_c1', trainerId: T, clientId: 'c1', fireAt: new Date(now0 + 90000).toISOString(), next: 'Przysiad <b>Goblet</b>'});
    let r = await W.handleRestPush(dbR, 'rp_c1', d, {webpush: wpR, nowMs: now0, sleep});
    ok(r.status === 'sent' && sentR.length === 1 && sentR[0].sub.endpoint.endsWith('/a'), 'rest push: sent to this client’s phone of this trainer only');
    ok(slept[0] === 90000 - W.REST_PUSH_LEAD_MS, 'rest push: waits until the end of the rest (minus delivery lead)');
    ok(sentR[0].payload.title === 'Koniec przerwy' && sentR[0].payload.body === 'Czas na serię: Przysiad bGoblet/b' && sentR[0].payload.kind === 'rest' && sentR[0].payload.url === '', 'rest push: text without HTML, focus-only link');
    ok(!dbR._store.restPushes.rp_c1, 'rest push: document removed after sending');
    // anulowanie (klient wrócił do aplikacji) w trakcie czekania
    d = await mkR({id: 'rp_c1', trainerId: T, clientId: 'c1', fireAt: new Date(now0 + 60000).toISOString()});
    r = await W.handleRestPush(dbR, 'rp_c1', d, {webpush: wpR, nowMs: now0, sleep: async () => { delete dbR._store.restPushes.rp_c1; }});
    ok(r.status === 'cancelled' && sentR.length === 1, 'rest push: back in the app = nothing sent');
    // nowa przerwa zapisana w czasie czekania (inne fireAt) → stare wywołanie nic nie wysyła i nie kasuje nowej
    d = await mkR({id: 'rp_c1', trainerId: T, clientId: 'c1', fireAt: new Date(now0 + 60000).toISOString()});
    const newer = new Date(now0 + 120000).toISOString();
    r = await W.handleRestPush(dbR, 'rp_c1', d, {webpush: wpR, nowMs: now0, sleep: async () => { dbR._store.restPushes.rp_c1.fireAt = newer; }});
    ok(r.status === 'replaced' && sentR.length === 1 && dbR._store.restPushes.rp_c1.fireAt === newer, 'rest push: replaced rest is not sent and the new one stays');
    // za daleko (> limit czasu funkcji) i stare
    r = await W.handleRestPush(dbR, 'rp_c1', {id: 'rp_c1', trainerId: T, clientId: 'c1', fireAt: new Date(now0 + W.REST_PUSH_MAX_WAIT_MS + 60000).toISOString()}, {webpush: wpR, nowMs: now0, sleep});
    ok(r.status === 'too-far', 'rest push: rest longer than the function limit is ignored');
    r = await W.handleRestPush(dbR, 'rp_c1', {id: 'rp_c1', trainerId: T, clientId: 'c1', fireAt: new Date(now0 - 5 * 60000).toISOString()}, {webpush: wpR, nowMs: now0, sleep});
    ok(r.status === 'stale', 'rest push: old rest is ignored');
    r = await W.handleRestPush(dbR, 'rp_c1', {id: 'rp_c1', trainerId: T, clientId: 'c1', fireAt: 'nie-data'}, {webpush: wpR, nowMs: now0, sleep});
    ok(r.status === 'ignored', 'rest push: invalid date ignored');
    r = await W.handleRestPush(dbR, 'rp_c1', d, {webpush: null, nowMs: now0, sleep});
    ok(r.status === 'not-configured', 'rest push: without VAPID keys nothing happens');
    // wygasły telefon
    dbR._store.pushSubscriptions = {g: {id: 'g', trainerId: T, clientId: 'c2', endpoint: 'https://push.example.test/gone', keys: {p256dh: 'k', auth: 'a'}}};
    d = await mkR({id: 'rp_c2', trainerId: T, clientId: 'c2', fireAt: new Date(now0 + 30000).toISOString()});
    r = await W.handleRestPush(dbR, 'rp_c2', d, {webpush: wpR, nowMs: now0, sleep});
    ok(r.status === 'failed' && r.removed === 1 && !dbR._store.pushSubscriptions.g, 'rest push: expired phone removed');
  }

  console.log('comms worker: ' + count + ' checks passed');
})().catch(e => { console.error(e); process.exit(1); });
