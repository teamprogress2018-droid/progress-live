#!/usr/bin/env node
'use strict';
/**
 * TEST: bezpieczeństwo zapisu treningu klienta (audyt 20.12.2026).
 *  - Start innego dnia planu nie nadpisuje niewysłanego treningu (szkic odłożony i wysłany później).
 *  - Trwała odmowa zapisu (reguły / konflikt) nie udaje „czeka na sieć”: syncDenied, jedna wiadomość do trenera.
 * Funkcje wycinane z 10-client-app.js i uruchamiane w vm z atrapami (bez przeglądarki i Firebase).
 */
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../../10-client-app.js'), 'utf8');
const a = src.indexOf('const CW_DRAFT_PREFIX');
const b = src.indexOf('window.cwFlushLocal=cwFlushLocal;') + 'window.cwFlushLocal=cwFlushLocal;'.length;
const c = src.indexOf('function cwOpen(');
const d = src.indexOf('\n}\n', src.indexOf("if(remote){window._cw.sessionId=remote.id", c)) + 3;
if (a < 0 || b < a || c < 0 || d < c) { console.error('FAIL nie znaleziono funkcji w 10-client-app.js'); process.exit(1); }

let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }

function makeCtx(writeImpl) {
  const store = new Map();
  const localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k),
    key: (i) => [...store.keys()][i] || null, get length() { return store.size; }
  };
  const W = { _uid: 'u1', _clientId: 'c1', _trainerId: 't1', _clientAppMode: true, _db: { fixture: true }, _doc: () => ({}), SE: [], PL: [], addEventListener() {} };
  W.window = W; W.localStorage = localStorage;
  const sent = [], writes = [];
  const ctx = {
    window: W, localStorage, console, JSON, Date, Math, Number, String, Array, Object, Promise, setTimeout, clearTimeout, clearInterval,
    navigator: { onLine: true }, document: { getElementById: () => null, body: { classList: { add() {}, remove() {} } } }, cwResumeRest: () => false, cwRender: () => {},
    withTrainer: (x) => Object.assign({ trainerId: 't1' }, x), todayYmd: () => '2026-12-20', newId: (p) => p + '_' + Math.random().toString(36).slice(2, 8),
    captureClientTenantSession: () => ({}), requireClientTenantSession: () => {},
    clientConfirmWrite: async (col, rec) => { writes.push(rec); const r = await writeImpl(rec); return r === true ? Object.assign({}, rec) : r; },
    csOutboxQueue: async (id, text) => { sent.push({ id, text }); return 'sent'; },
    notify: () => {}, cwClearTimers: () => {}, cwPlanWeek: () => null, mapPlanExercisesForClient: (ex) => ex.map((e) => Object.assign({}, e)),
    cwDaysAgo: () => '2026-12-19', capDayLabel: (d, i) => 'Dzień ' + (i + 1), cwRestoreRemote: () => {}
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(src.slice(a, b) + '\n' + src.slice(c, d) + '\nthis.cwOpen=cwOpen;this.cwPersist=cwPersist;this.cwWriteLocal=cwWriteLocal;this.cwReadLocal=cwReadLocal;this.cwParkedKeys=cwParkedKeys;this.cwSyncStateText=cwSyncStateText;', ctx);
  return { ctx, W, store, sent, writes };
}
const plan = { id: 'p1', name: 'Plan', days: [{ exercises: [{ name: 'Przysiad', sets: [{ kg: 20, reps: 10 }] }] }, { exercises: [{ name: 'Wiosło', sets: [{ kg: 20, reps: 10 }] }] }] };
const doneDraft = (status) => ({ active: true, phase: 'finish', status, sessionId: 's_old', planId: 'p1', dayIdx: 0, dayName: 'Dzień 1', date: '2026-12-18',
  exercises: [{ name: 'Przysiad', sets: [{ kg: 20, reps: 10, done: true }, { kg: 20, reps: 10, done: true }] }], planSnapshot: [], syncState: 'local' });

(async () => {
  // 1. Trening zakończony offline (dzień 1) + start dnia 2 → szkic odłożony, nie nadpisany, wysłany po sieci.
  {
    let online = false;
    const t = makeCtx(async () => (online ? true : null));
    t.W.PL = [plan];
    t.ctx.cwWriteLocal(doneDraft('completed'));
    t.ctx.navigator.onLine = false;
    t.ctx.cwOpen('p1', 1);
    t.ctx.cwWriteLocal(t.W._cw);
    const keys = t.ctx.cwParkedKeys();
    ok('1a. szkic z niewysłanym treningiem odłożony pod osobny klucz', keys.length === 1 && /:s_old$/.test(keys[0]), keys.join(','));
    ok('1b. bieżący szkic to nowy trening (dzień 2)', t.ctx.cwReadLocal().state.dayIdx === 1);
    const stashed = JSON.parse(t.store.get(keys[0])).state;
    ok('1c. odłożony trening ma obie serie', stashed.exercises[0].sets.filter((s) => s.done).length === 2);
    online = true; t.ctx.navigator.onLine = true;
    await t.W.cwFlushLocal();
    ok('1d. po powrocie sieci odłożony trening wysłany i klucz usunięty', t.writes.some((r) => r.id === 's_old' && r.status === 'completed') && t.ctx.cwParkedKeys().length === 0);
    ok('1e. bieżący szkic (dzień 2) dalej w telefonie', t.ctx.cwReadLocal().state.dayIdx === 1);
  }
  // 2. Szkic zsynchronizowany albo bez serii nie jest odkładany.
  {
    const t = makeCtx(async () => true);
    t.W.PL = [plan];
    t.ctx.cwWriteLocal(Object.assign(doneDraft('in_progress'), { exercises: [{ name: 'Przysiad', sets: [{ kg: 20, reps: 10 }] }] }));
    t.ctx.cwOpen('p1', 1);
    ok('2a. W02: każdy niepotwierdzony szkic jest odkładany, także bez serii (nic nie ginie)', t.ctx.cwParkedKeys().length === 1);
    const u = makeCtx(async () => true);
    u.W.PL = [plan];
    const syn = doneDraft('completed'); u.ctx.cwWriteLocal(syn, true);
    const raw = JSON.parse(u.store.get([...u.store.keys()][0])); raw.state.syncState = 'synced'; u.store.set([...u.store.keys()][0], JSON.stringify(raw));
    u.ctx.cwOpen('p1', 1);
    ok('2b. zsynchronizowany szkic nie jest odkładany', u.ctx.cwParkedKeys().length === 0);
  }
  // 3. Ten sam dzień, trening zakończony offline → dotychczasowe zachowanie (komunikat, bez nowej sesji).
  {
    const t = makeCtx(async () => null);
    t.W.PL = [plan];
    t.ctx.cwWriteLocal(doneDraft('completed'));
    t.ctx.cwOpen('p1', 0);
    ok('3. ten sam dzień: bez nowej sesji i bez odkładania', !t.W._cw && t.ctx.cwParkedKeys().length === 0);
  }
  // 4. Odmowa reguł → syncDenied, tekst inny niż „wyśle się samo”, jedna wiadomość do trenera.
  {
    const deny = () => { const e = new Error('permission-denied'); e.code = 'permission-denied'; throw e; };
    const t = makeCtx(async () => deny());
    const cw = doneDraft('completed');
    const r1 = await t.ctx.cwPersist(cw, 'completed');
    await t.ctx.cwPersist(cw, 'completed');
    const txt = t.ctx.cwSyncStateText(cw);
    ok('4a. odmowa: zapis false i syncDenied', r1 === false && cw.syncDenied === true);
    ok('4b. komunikat nie obiecuje „wyśle się samo”', !/wyśle się samo/.test(txt) && /Serwer nie przyjął/.test(txt), txt);
    ok('4c. trening nadal w telefonie', t.ctx.cwReadLocal().state.sessionId === 's_old' && t.ctx.cwReadLocal().state.syncDenied === true);
    ok('4d. jedna wiadomość do trenera (stałe id)', t.sent.length === 1 && t.sent[0].id === 'msg_syncfail_s_old' && /serii: 2/.test(t.sent[0].text), JSON.stringify(t.sent));
  }
  // 4e. Odmowa serwera + brak zapisu w telefonie → komunikat o błędzie, nie „bezpieczny w telefonie”.
  {
    const t = makeCtx(async () => true);
    const cw = Object.assign(doneDraft('completed'), { syncDenied: true, syncState: 'error' });
    ok('4e. błąd zapisu lokalnego ma pierwszeństwo przed odmową serwera', /Nie potwierdzono zapisu/.test(t.ctx.cwSyncStateText(cw)));
  }
  // 5. Konflikt zapisu też jest trwałą odmową; zwykły błąd sieci nie.
  {
    const t = makeCtx(async () => { const e = new Error('client-write-conflict'); e.code = 'client-write-conflict'; throw e; });
    const cw = doneDraft('completed'); await t.ctx.cwPersist(cw, 'completed');
    ok('5a. konflikt dokumentu → syncDenied', cw.syncDenied === true);
    const u = makeCtx(async () => { const e = new Error('unavailable'); e.code = 'unavailable'; throw e; });
    const cw2 = doneDraft('completed'); await u.ctx.cwPersist(cw2, 'completed');
    ok('5b. błąd sieci (unavailable) → bez syncDenied, bez wiadomości', !cw2.syncDenied && u.sent.length === 0 && /wyśle się samo/.test(u.ctx.cwSyncStateText(cw2)));
  }
  // 6. Udany zapis po odmowie czyści syncDenied.
  {
    let deny = true;
    const t = makeCtx(async () => { if (deny) { const e = new Error('permission-denied'); e.code = 'permission-denied'; throw e; } return true; });
    const cw = doneDraft('completed'); await t.ctx.cwPersist(cw, 'completed'); deny = false; await t.ctx.cwPersist(cw, 'completed');
    ok('6. po udanym zapisie syncDenied=false i syncState=synced', cw.syncDenied === false && cw.syncState === 'synced');
  }
  console.log(failed ? failed + ' FAIL' : 'Zapis treningu klienta (szkic, odmowa): OK');
  process.exit(failed ? 1 : 0);
})();
