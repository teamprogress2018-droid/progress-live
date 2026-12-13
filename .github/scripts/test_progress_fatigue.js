#!/usr/bin/env node
'use strict';
/**
 * TEST: Progress Strength AI — etap 7 (progress-fatigue.js): sygnały zmęczenia i możliwa stagnacja.
 * DANE SYNTETYCZNE — klienci „syn-*”. Historia ćwiczeń przez prawdziwe exerciseLoadHistory z 01-core.js.
 */
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const root = path.join(__dirname, '../..');
const core = fs.readFileSync(path.join(root, '01-core.js'), 'utf8');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const document = { querySelectorAll: () => [], querySelector: () => null, getElementById: () => null, addEventListener() {} };
const W = { addEventListener() {}, CL: [], PL: [], SE: [], EX: [], DEF_EX: [], WO: [], METRIC_ENTRIES: [], document };
W.window = W;
const ctx = { window: W, document, console, Date, Math, parseInt, parseFloat, Number, String, Array, Object, JSON, Map, Set, setTimeout, clearTimeout, isNaN, Infinity, undefined };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(core, ctx);
vm.runInContext('var EX_BODY_PARTS=[{id:"klatka",label:"Klatka"},{id:"plecy",label:"Plecy"},{id:"nogi",label:"Nogi"},{id:"inne",label:"Inne"}];function exBodyPart(e){const n=String(e&&e.name||"").toLowerCase();return /wyciskanie/.test(n)?"klatka":/wiosł/.test(n)?"plecy":/przysiad/.test(n)?"nogi":"inne";}', ctx);
['progress-strength.js', 'progress-volume.js', 'progress-fatigue.js'].forEach((f) => vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx));
['readinessHistory', 'progressVolumeRows'].forEach((k) => { ctx[k] = W[k]; });
const { serializeLoggedExercise } = ctx;

const NOW = Date.parse('2026-12-16T12:00:00');
W.PS_NOW = NOW;
const DAY = 864e5;
const ymd = (d) => { const t = new Date(NOW - d * DAY); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };
let sid = 0;
function sess(cid, daysAgo, exs, extra) {
  const date = ymd(daysAgo);
  return Object.assign({ id: 'syn-s' + (++sid), clientId: cid, date, source: 'live', status: 'completed', createdAt: date + 'T10:00:00', planId: 'p-' + cid,
    exercises: exs.map((e) => Object.assign(serializeLoggedExercise({ name: e.name, exerciseId: e.id || '', sets: e.sets.map((s, i) => Object.assign({ kind: 'work', setNo: i + 1, done: true }, s)) }, { onlyDone: true }), e.effort ? { effort: e.effort } : {}, e.skipped ? { skipped: true, skipReason: e.skipReason || '' } : {}))
  }, extra || {});
}
const ex = (name, kg, reps, more) => Object.assign({ name, sets: reps.map((r) => ({ kg, reps: r, rir: more && more.rir != null ? String(more.rir) : '' })) }, more || {});
function setup(cid, sessions, client, planEx) {
  W.PL = W.PL.filter((p) => p.clientId !== cid).concat(planEx ? [{ id: 'p-' + cid, clientId: cid, days: [{ exercises: planEx }] }] : []);
  W.CL = W.CL.filter((c) => c.id !== cid).concat([Object.assign({ id: cid }, client || {})]);
  W.SE = W.SE.filter((s) => s.clientId !== cid).concat(sessions);
}
const B = 'Wyciskanie sztangi';
const sig = (cid) => W.progressFatigueSignals(cid);
const ids = (cid) => sig(cid).signals.map((s) => s.id).sort().join(',');
const trend = (cid, n) => W.progressExerciseTrend(cid, n || B);

// F0: za mało treningów (2 w 28 dniach) → bez oceny
setup('syn-f0', [sess('syn-f0', 3, [ex(B, 60, [8, 8, 8])]), sess('syn-f0', 10, [ex(B, 60, [8, 8, 8])])]);
ok('F0. 2 treningi w 28 dniach → za mało danych, brak sygnałów', sig('syn-f0').enough === false && sig('syn-f0').signals.length === 0);

// F1: spadek powtórzeń przy tym samym ciężarze w 2 ostatnich treningach
setup('syn-f1', [26, 19, 12, 7, 2].map((d, i) => sess('syn-f1', d, [ex(B, 60, i < 3 ? [10, 10, 10] : [8, 8, 7])])));
ok('F1. 2 kolejne treningi z mniejszą liczbą powtórzeń przy 60 kg → sygnał „reps”', ids('syn-f1').includes('reps'), JSON.stringify(sig('syn-f1')));
// F1b: tylko JEDEN słabszy trening → brak sygnału
setup('syn-f1b', [26, 19, 12, 7, 2].map((d, i) => sess('syn-f1b', d, [ex(B, 60, i < 4 ? [10, 10, 10] : [8, 8, 7])])));
ok('F1b. pojedynczy słabszy trening → brak sygnału', !ids('syn-f1b').includes('reps'));

// F2: „bardzo ciężko” w 2 treningach z 14 dni → sygnał; 1 → brak
setup('syn-f2', [20, 12, 9, 3].map((d, i) => sess('syn-f2', d, [ex(B, 60, [10, 10, 10], i >= 2 ? { effort: 'hard' } : {})])));
ok('F2. „bardzo ciężko” w 2 treningach z 14 dni → sygnał „effort”', ids('syn-f2').includes('effort'));
setup('syn-f2b', [20, 12, 9, 3].map((d, i) => sess('syn-f2b', d, [ex(B, 60, [10, 10, 10], i === 3 ? { effort: 'hard' } : {})])));
ok('F2b. jeden trening „bardzo ciężko” → brak sygnału', !ids('syn-f2b').includes('effort'));

// F3: nieukończone serie w 2 z 4 ostatnich treningów
const snap = { exercises: [{ name: B, sets: '3' }] };
setup('syn-f3', [20, 12, 9, 3].map((d, i) => sess('syn-f3', d, [ex(B, 60, i >= 2 ? [10] : [10, 10, 10])], { planSnapshot: snap })));
ok('F3. 2 z 4 treningów niepełne → sygnał „partial”', ids('syn-f3').includes('partial'));

// F4: gorsze samopoczucie: 2 ostatnie ankiety < 40
const rd = (lvl) => ({ planSnapshot: { readiness: lvl === 'low' ? { sleep: 0, energy: 0, stress: 1, soreness: 0 } : { sleep: 2, energy: 2, stress: 2, soreness: 1 } } });
setup('syn-f4', [20, 12, 9, 3].map((d, i) => sess('syn-f4', d, [ex(B, 60, [10, 10, 10])], rd(i >= 2 ? 'low' : 'good'))));
ok('F4. 2 ostatnie ankiety < 40 → sygnał „readiness”', ids('syn-f4').includes('readiness'), JSON.stringify(sig('syn-f4').signals));
setup('syn-f4b', [20, 12, 9, 3].map((d, i) => sess('syn-f4b', d, [ex(B, 60, [10, 10, 10])], rd(i === 3 ? 'low' : 'good'))));
ok('F4b. jedna słaba ankieta → brak sygnału', !ids('syn-f4b').includes('readiness'));

// F6: ból w 2 treningach
const pain = { issues: [{ exerciseName: B, area: 'Bark', level: 'mid' }] };
setup('syn-f6', [20, 12, 9, 3].map((d, i) => sess('syn-f6', d, [ex(B, 60, [10, 10, 10])], i >= 2 ? pain : {})));
ok('F6. ból zgłoszony w 2 treningach → sygnał „pain”, bez diagnozy', ids('syn-f6').includes('pain') && !/przetren|diagnoz/i.test(JSON.stringify(sig('syn-f6').signals)));

// F7: wiele sygnałów naraz → nagłówek „warto porozmawiać”, nigdy „przetrenowanie”
setup('syn-f7', [20, 12, 9, 3].map((d, i) => sess('syn-f7', d, [ex(B, 60, i >= 2 ? [10] : [10, 10, 10], i >= 2 ? { effort: 'hard' } : {})], Object.assign({ planSnapshot: Object.assign({}, snap, rd(i >= 2 ? 'low' : 'good').planSnapshot) }, i >= 2 ? pain : {}))));
const h7 = W.progressFatigueHTML('syn-f7');
ok('F7. kilka sygnałów naraz → „warto porozmawiać z klientem”, z zastrzeżeniem „nie diagnoza przetrenowania”', /warto porozmawiać/.test(h7) && /nie diagnoza przetrenowania/.test(h7) && sig('syn-f7').signals.length >= 3, ids('syn-f7'));
ok('F8. czas odpoczynku oznaczony jako nieanalizowany (brak danych)', /czas odpoczynku/.test(h7));

// P1: stagnacja — ten sam ciężar i powtórzenia przez 5 treningów w 4 tygodniach
setup('syn-p1', [27, 20, 13, 7, 2].map((d) => sess('syn-p1', d, [ex(B, 60, [8, 8, 8])])));
ok('P1. 5 porównywalnych treningów bez poprawy → możliwa stagnacja', trend('syn-p1').status === 'plateau', trend('syn-p1').status);
const h1 = W.progressFatigueHTML('syn-p1');
ok('P1b. panel pokazuje ćwiczenie, możliwe przyczyny i propozycje sprawdzenia (bez automatycznej zmiany)', /data-pf-plateau="Wyciskanie sztangi"/.test(h1) && /Do sprawdzenia/.test(h1) && /Twoja decyzja/.test(h1));
// P2: ten sam ciężar, więcej powtórzeń → postęp
setup('syn-p2', [27, 20, 13, 7, 2].map((d, i) => sess('syn-p2', d, [ex(B, 60, i < 3 ? [8, 8, 8] : [9, 9, 8])])));
ok('P2. więcej powtórzeń przy tym samym ciężarze = postęp (brak wzrostu kg ≠ brak postępu)', trend('syn-p2').status === 'progress' && trend('syn-p2').kind === 'powtórzenia', JSON.stringify([trend('syn-p2').status, trend('syn-p2').kind]));
// P3: ten sam kg i powtórzenia, większy zapas (RIR) → postęp
setup('syn-p3', [27, 20, 13, 7, 2].map((d, i) => sess('syn-p3', d, [ex(B, 60, [8, 8, 8], { rir: i < 3 ? 1 : 3 })])));
ok('P3. większy zapas RIR przy tym samym obciążeniu = postęp', trend('syn-p3').status === 'progress' && trend('syn-p3').kind === 'zapas (RIR)', trend('syn-p3').kind);
// P4: lżejszy odbiór („bardzo ciężko” → „odpowiednio”) → postęp
setup('syn-p4', [27, 20, 13, 7, 2].map((d, i) => sess('syn-p4', d, [ex(B, 60, [8, 8, 8], { effort: i < 3 ? 'hard' : 'ok' })])));
ok('P4. lżejszy odbiór przy tym samym obciążeniu = postęp', trend('syn-p4').status === 'progress' && trend('syn-p4').kind === 'lżejszy odbiór');
// P5: zmiana wariantu/maszyny przerywa porównanie
setup('syn-p5', [27, 20, 13, 7, 2].map((d, i) => sess('syn-p5', d, [ex(B, 60, [8, 8, 8], { id: i < 3 ? 'EX-A' : 'EX-B' })])));
ok('P5. zmiana wariantu/maszyny → za mało porównywalnych treningów, bez oceny', trend('syn-p5').status === 'insufficient' && trend('syn-p5').broken === 'wariant lub sprzęt', JSON.stringify([trend('syn-p5').status, trend('syn-p5').broken]));
// P6: inny zakres powtórzeń (5 → 12) przerywa porównanie
setup('syn-p6', [27, 20, 13, 7, 2].map((d, i) => sess('syn-p6', d, [ex(B, i < 3 ? 80 : 50, i < 3 ? [5, 5, 5] : [12, 12, 12])])));
ok('P6. inny zakres powtórzeń → nie porównuję', trend('syn-p6').status === 'insufficient' && trend('syn-p6').broken === 'zakres powtórzeń');
// P7: za krótki okres (4 treningi w 10 dni) → bez oceny
setup('syn-p7', [10, 7, 4, 1].map((d) => sess('syn-p7', d, [ex(B, 60, [8, 8, 8])])));
ok('P7. 4 treningi w 10 dni → za krótko na ocenę stagnacji', trend('syn-p7').status === 'insufficient');
// P8: obniżony ciężar → nie oceniam stagnacji
setup('syn-p8', [27, 20, 13, 7, 2].map((d, i) => sess('syn-p8', d, [ex(B, i < 3 ? 60 : 55, [8, 8, 8])])));
ok('P8. trener obniżył ciężar → status „lower”, nie stagnacja', trend('syn-p8').status === 'lower');
// P9: masa ciała — więcej powtórzeń = postęp
setup('syn-p9', [27, 20, 13, 7, 2].map((d, i) => sess('syn-p9', d, [ex('Pompki', '', i < 3 ? [10, 10] : [12, 10])])));
ok('P9. ćwiczenie z masą ciała: więcej powtórzeń = postęp', trend('syn-p9', 'Pompki').status === 'progress', trend('syn-p9', 'Pompki').status);
// P10: panel niczego nie zmienia w planie i historii
const before = JSON.stringify([W.PL, W.SE]);
W.progressFatigueHTML('syn-p1'); W.progressFatigueHTML('syn-f7');
ok('P10. analiza nie zmienia planu ani historii treningów', JSON.stringify([W.PL, W.SE]) === before);
ok('P11. brak fikcyjnych procentów aktywacji i słowa „przetrenowanie” jako wniosku', !/aktywac/i.test(h1 + h7) && !/(masz|jest) przetren/i.test(h1 + h7));
console.log(failed ? failed + ' FAIL' : 'Progress Strength AI etap 7 (zmęczenie i stagnacja): OK');
process.exit(failed ? 1 : 0);
