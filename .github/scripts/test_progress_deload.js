#!/usr/bin/env node
'use strict';
/**
 * TEST: Progress Strength AI — etap 8 (progress-deload.js): sugestia lżejszego tygodnia i jego zastosowanie.
 * DANE SYNTETYCZNE — klienci „syn-*”. Zastosowanie przez ten sam mechanizm co „Mam dziś mniej energii” (express.js).
 */
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const root = path.join(__dirname, '../..');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const actions = {};
const document = { querySelectorAll: () => [], querySelector: () => null, getElementById: () => null, addEventListener() {}, readyState: 'complete', body: { classList: { contains: () => false } } };
const W = { addEventListener() {}, CL: [], PL: [], SE: [], EX: [], DEF_EX: [], WO: [], METRIC_ENTRIES: [], document };
W.window = W;
const ctx = { window: W, document, console, Date, Math, parseInt, parseFloat, Number, String, Array, Object, JSON, Map, Set, setTimeout, clearTimeout, isNaN, Infinity, undefined };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, '01-core.js'), 'utf8'), ctx);
ctx.uiAction = (n, fn) => { actions[n] = fn; }; W.uiAction = ctx.uiAction;
vm.runInContext('var EX_BODY_PARTS=[{id:"klatka",label:"Klatka"},{id:"inne",label:"Inne"}];function exBodyPart(e){return /wyciskanie/i.test(String(e&&e.name||""))?"klatka":"inne";}', ctx);
['progress-strength.js', 'progress-volume.js', 'progress-fatigue.js', 'express.js', 'progress-deload.js'].forEach((f) => vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx));
['readinessHistory', 'progressVolumeRows', 'progressFatigueSignals', 'xpApplyEasy'].forEach((k) => { ctx[k] = W[k]; });
const { serializeLoggedExercise } = ctx;
let saved = [];
W.persistById = async (col, doc) => { saved.push([col, JSON.parse(JSON.stringify(doc))]); return true; };
ctx.persistById = W.persistById;
W.notify = () => {}; ctx.notify = W.notify;

const NOW = Date.parse('2026-12-16T12:00:00');
W.PS_NOW = NOW;
const DAY = 864e5;
const ymd = (d) => { const t = new Date(NOW - d * DAY); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };
let sid = 0;
const B = 'Wyciskanie sztangi';
function sess(cid, daysAgo, reps, extra, exExtra) {
  const date = ymd(daysAgo);
  return Object.assign({ id: 'syn-s' + (++sid), clientId: cid, date, source: 'live', status: 'completed', createdAt: date + 'T10:00:00',
    exercises: [Object.assign(serializeLoggedExercise({ name: B, sets: reps.map((r, i) => ({ kind: 'work', setNo: i + 1, done: true, kg: 60, reps: r, rir: '' })) }, { onlyDone: true }), exExtra || {})] }, extra || {});
}
const snap = { exercises: [{ name: B, sets: '3' }] };
const pain = { issues: [{ exerciseName: B, area: 'Bark', level: 'mid' }] };
// 3 niezależne sygnały: effort, partial, pain (w 2 ostatnich treningach)
const tired = (cid) => [20, 12, 9, 3].map((d, i) => sess(cid, d, i >= 2 ? [10] : [10, 10, 10], Object.assign({ planSnapshot: snap }, i >= 2 ? pain : {}), i >= 2 ? { effort: 'hard' } : {}));
function setup(cid, sessions, client) {
  W.CL = W.CL.filter((c) => c.id !== cid).concat([Object.assign({ id: cid }, client || {})]);
  W.SE = W.SE.filter((s) => s.clientId !== cid).concat(sessions);
}

// D1 — 3 sygnały → sugestia; nic nie zmienia się samo
setup('syn-d1', tired('syn-d1'));
const sug1 = W.progressDeloadSuggestion('syn-d1');
ok('D1. 3 niezależne sygnały → sugestia lżejszego tygodnia', sug1.suggest === true && sug1.ids.length >= 3, JSON.stringify(sug1.ids));
const h1 = W.progressDeloadHTML('syn-d1');
ok('D1b. panel: „Rozważ lżejszy tydzień”, możliwości, „nic nie zmienia się bez Twojej decyzji”, uwaga o bólu', /Rozważ lżejszy tydzień/.test(h1) && /mniej serii, mniejszy ciężar, większy zapas powtórzeń, rzadsze treningi albo dodatkowy odpoczynek/.test(h1) && /bez Twojej decyzji/.test(h1) && /porozmawiaj z klientem/.test(h1));
ok('D1c. sugestia nie zapisuje niczego (brak automatycznego deloadu)', saved.length === 0 && !W.CL.find((c) => c.id === 'syn-d1').deload);

// D2 — 2 sygnały → brak sugestii
setup('syn-d2', [20, 12, 9, 3].map((d, i) => sess('syn-d2', d, i >= 2 ? [10] : [10, 10, 10], { planSnapshot: snap }, i >= 2 ? { effort: 'hard' } : {})));
ok('D2. 2 sygnały → brak sugestii (tylko przycisk ręczny)', W.progressDeloadSuggestion('syn-d2').suggest === false && /data-dl-state="none"/.test(W.progressDeloadHTML('syn-d2')));

// D3 — „Nie teraz” dla tego samego zestawu sygnałów chowa sugestię
setup('syn-d3', tired('syn-d3'), { deloadDismiss: { key: W.progressDeloadSuggestion('syn-d1').key } });
ok('D3. „Nie teraz” → sugestia ukryta dla tego samego zestawu sygnałów', W.progressDeloadSuggestion('syn-d3').suggest === false);

// D4 — zaplanowany / trwający / zakończony
const today = ymd(0);
setup('syn-d4', tired('syn-d4'), { deload: { from: ymd(-2), to: ymd(-8), load: 10, sets: 2, rir: 1 } });
ok('D4. zaplanowany od pojutrza → stan „planned”, brak drugiej sugestii', W.progressDeloadState(W.CL.find((c) => c.id === 'syn-d4')) === 'planned' && W.progressDeloadSuggestion('syn-d4').suggest === false && /Zaplanowany lżejszy tydzień/.test(W.progressDeloadHTML('syn-d4')));
setup('syn-d5', tired('syn-d5'), { deload: { from: ymd(2), to: ymd(-4), load: 10, sets: 2, rir: 1 } });
ok('D5. trwający → „Trwa lżejszy tydzień” + „Zakończ wcześniej”', W.progressDeloadState(W.CL.find((c) => c.id === 'syn-d5')) === 'active' && /Trwa lżejszy tydzień/.test(W.progressDeloadHTML('syn-d5')) && /Zakończ wcześniej/.test(W.progressDeloadHTML('syn-d5')));
setup('syn-d6', tired('syn-d6'), { deload: { from: ymd(12), to: ymd(6), load: 10 } });
ok('D6. lżejszy tydzień zakończony < 14 dni temu → bez nowej sugestii', W.progressDeloadSuggestion('syn-d6').suggest === false);
setup('syn-d7', [], { deload: { from: 'zła', to: ymd(-3), load: 10 } });
ok('D7. błędne dane w karcie → ignorowane (nic się nie stosuje)', W.progressDeloadOf(W.CL.find((c) => c.id === 'syn-d7')) === null);

// D8 — zastosowanie w aplikacji klienta: ten sam lżejszy wariant co „Mam dziś mniej energii”
const mk = () => ({ planId: 'p1', dayIdx: 0, exIdx: 0, exercises: [{ name: B, restSec: 90, sets: [{ kind: 'warmup', setNo: 0, kg: '30', reps: '10' }, ...[1, 2, 3, 4].map((n) => ({ kind: 'work', setNo: n, kg: '60', reps: '8', rir: '2' }))] }] });
W._clientId = 'syn-d5'; ctx.clientById = (id) => W.CL.find((c) => c.id === id); W.clientById = ctx.clientById;
let cw = mk();
ok('D8. trwający lżejszy tydzień → trening startuje lżej (−10%, maks. 2 serie, +1 RIR), wariant „easy” poza progresją', W.progressDeloadApply(cw) === true && cw.variant.kind === 'easy' && cw.variant.label === 'Lżejszy tydzień od trenera' && cw.variant.deload && cw.exercises[0].sets.filter((s) => s.kind !== 'warmup').length === 2 && Number(cw.exercises[0].sets[1].kg) < 60 && cw.exercises[0].sets[1].rir === '3', JSON.stringify(cw.exercises[0].sets));
ok('D8b. rozgrzewka bez zmian', cw.exercises[0].sets[0].kind === 'warmup' && cw.exercises[0].sets[0].kg === '30');
cw = mk(); cw.began = true;
ok('D9. rozpoczęty trening nie jest zmieniany', W.progressDeloadApply(cw) === false && cw.exercises[0].sets.length === 5);
cw = mk(); cw.variant = { kind: 'short' };
ok('D10. klient wybrał już inny wariant → bez nakładania', W.progressDeloadApply(cw) === false);
W._clientId = 'syn-d4'; cw = mk();
ok('D11. zaplanowany (jeszcze nie trwa) → trening bez zmian', W.progressDeloadApply(cw) === false && !cw.variant);
W._clientId = 'syn-d6'; cw = mk();
ok('D12. po terminie → trening bez zmian', W.progressDeloadApply(cw) === false);

// D13 — sesja w lżejszym tygodniu nie jest bazą progresji (owinięty exerciseLoadHistory z express.js)
setup('syn-d13', [sess('syn-d13', 10, [8, 8, 8]), Object.assign(sess('syn-d13', 2, [8, 8]), { planSnapshot: { variant: { kind: 'easy', deload: { from: ymd(3), to: ymd(-3) } } } })]);
const hist = W.exerciseLoadHistory('syn-d13', B, [], {});
ok('D13. trening z lżejszego tygodnia pomijany w progresji (historia pełna tylko na życzenie)', hist.length === 1 && W.exerciseLoadHistory('syn-d13', B, [], { includeEasy: true }).length === 2);

// D14 — zapis trenera: walidacja i odwołanie z historią
(async () => {
  W.CL = W.CL.filter((c) => c.id !== 'syn-d14').concat([{ id: 'syn-d14' }]);
  const form = { from: ymd(-1), days: '7', load: '10', sets: '2', rir: '1', rest: false, freq: true, note: 'Lżej — wracamy mocniej.' };
  document.querySelectorAll = (sel) => sel === '[data-dl-form] [data-dl-f]' ? Object.entries(form).map(([k, v]) => ({ getAttribute: () => k, type: typeof v === 'boolean' ? 'checkbox' : 'text', checked: v === true, value: v })) : [];
  saved = [];
  await actions['dl-save']({ cid: 'syn-d14', key: 'effort,pain,partial' });
  const c14 = W.CL.find((c) => c.id === 'syn-d14');
  ok('D14. „Ustaw lżejszy tydzień” zapisuje kartę klienta (od jutra, 7 dni, parametry, powody)', saved.length === 1 && saved[0][0] === 'clients' && c14.deload && c14.deload.from === ymd(-1) && c14.deload.to === ymd(-7) && c14.deload.load === 10 && c14.deload.freq === true && c14.deload.reasons.join(',') === 'effort,pain,partial', JSON.stringify(c14.deload));
  form.from = ymd(3); saved = [];
  W.CL = W.CL.filter((c) => c.id !== 'syn-d15').concat([{ id: 'syn-d15' }]);
  await actions['dl-save']({ cid: 'syn-d15', key: '' });
  ok('D15. data w przeszłości → brak zapisu', saved.length === 0 && !W.CL.find((c) => c.id === 'syn-d15').deload);
  form.from = ymd(-1); form.load = '0'; form.sets = '0'; form.rir = '0'; form.freq = false;
  await actions['dl-save']({ cid: 'syn-d15', key: '' });
  ok('D16. brak jakiejkolwiek zmiany → brak zapisu', saved.length === 0);
  await actions['dl-stop']({ cid: 'syn-d14' });
  ok('D17. „Odwołaj” → deload usunięty, wpis w historii (cancelled), plan i treningi nietknięte', !c14.deload && c14.deloadHistory && c14.deloadHistory[0].cancelled === true && saved.length === 1);
  W.persistById = async () => false; ctx.persistById = W.persistById;
  W.CL = W.CL.filter((c) => c.id !== 'syn-d18').concat([{ id: 'syn-d18' }]);
  form.load = '10';
  await actions['dl-save']({ cid: 'syn-d18', key: '' });

  ok('D18. błąd zapisu → karta wraca do poprzedniego stanu', !W.CL.find((c) => c.id === 'syn-d18').deload);
  console.log(failed ? failed + ' FAIL' : 'Progress Strength AI etap 8 (lżejszy tydzień): OK');
  process.exit(failed ? 1 : 0);
})();
