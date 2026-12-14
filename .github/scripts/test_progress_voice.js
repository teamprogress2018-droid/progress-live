#!/usr/bin/env node
'use strict';
/**
 * TEST: Progress Strength AI — etap 9 (progress-voice.js): komunikaty głosowe o progresji przez Progress Voice.
 * DANE SYNTETYCZNE — klienci „syn-*”. Sprawdza, KIEDY który komunikat pada (bez odtwarzania dźwięku).
 */
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const root = path.join(__dirname, '../..');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const document = { querySelectorAll: () => [], querySelector: () => null, getElementById: () => null, addEventListener() {}, readyState: 'complete', visibilityState: 'visible', body: { classList: { contains: () => false } } };
const W = { addEventListener() {}, CL: [], PL: [], SE: [], EX: [], DEF_EX: [], WO: [], METRIC_ENTRIES: [], document };
W.window = W;
const ctx = { window: W, document, console, Date, Math, parseInt, parseFloat, Number, String, Array, Object, JSON, Map, Set, setTimeout, clearTimeout, isNaN, Infinity, undefined };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, '01-core.js'), 'utf8'), ctx);
['progress-strength.js', 'express.js'].forEach((f) => vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx));
const queue = [];
let painActive = false;
ctx.pvEnqueue = (it) => { queue.push(it); return true; };
ctx.pvSettings = () => ({ enabled: true, info: true, freq: 'standard' });
ctx.pvPainActive = () => painActive;
let emitted = [];
W.pvEmit = (ev, d) => { emitted.push(ev); }; ctx.pvEmit = W.pvEmit;
vm.runInContext(fs.readFileSync(path.join(root, 'progress-voice.js'), 'utf8'), ctx);
['progressSafety', 'exerciseLoadHistory'].forEach((k) => { if (W[k]) ctx[k] = W[k]; });
const P = W.PV_PROGRESS;

const NOW = Date.parse('2026-12-16T12:00:00'); W.PS_NOW = NOW;
const DAY = 864e5;
const ymd = (d) => { const t = new Date(NOW - d * DAY); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };
const B = 'Wyciskanie sztangi';
let sid = 0;
function prev(cid, daysAgo, kg, reps, snapReps, extra) {
  const date = ymd(daysAgo);
  return Object.assign({ id: 'syn-s' + (++sid), clientId: cid, date, source: 'client', status: 'completed', createdAt: date + 'T10:00:00', planId: 'p-' + cid,
    planSnapshot: { exercises: [{ name: B, sets: String(reps.length), reps: snapReps || '8-10' }] },
    exercises: [ctx.serializeLoggedExercise({ name: B, sets: reps.map((r, i) => ({ kind: 'work', setNo: i + 1, done: true, kg, reps: r })) }, { onlyDone: true })] }, extra || {});
}
function cwFor(cid, kgToday, extra) {
  return Object.assign({ sessionId: 'syn-today', planId: 'p-' + cid, dayIdx: 0, issues: [], exercises: [{ name: B, sets: [{ kind: 'warmup', kg: '20', reps: '10' }, ...[1, 2, 3].map(() => ({ kind: 'work', kg: String(kgToday), reps: '8' }))] }] }, extra || {});
}
function setup(cid, sessions, client, planEx) {
  W.CL = W.CL.filter((c) => c.id !== cid).concat([Object.assign({ id: cid, psaPilot: true }, client || {})]);
  W.SE = W.SE.filter((s) => s.clientId !== cid).concat(sessions);
  W.PL = W.PL.filter((p) => p.clientId !== cid).concat([{ id: 'p-' + cid, clientId: cid, days: [{ exercises: [planEx || { name: B, sets: '3', reps: '8-10', kg: '60' }] }] }]);
  W._clientId = cid;
}
const lines = (cw) => W.progressVoiceLines(cw, 0);

// V1 — ten sam ciężar
setup('syn-v1', [prev('syn-v1', 4, 60, [8, 8, 7])]);
ok('V1. dziś ten sam ciężar co ostatnio → „Dzisiaj pozostajemy przy ostatnim obciążeniu.”', JSON.stringify(lines(cwFor('syn-v1', 60))) === JSON.stringify([P.same]), JSON.stringify(lines(cwFor('syn-v1', 60))));
// V2 — wszystkie powtórzenia (płeć)
setup('syn-v2', [prev('syn-v2', 4, 60, [10, 10, 10])], { gender: 'K' });
ok('V2. wszystkie zaplanowane powtórzenia (klientka) → „wykonałaś…” + ten sam ciężar', JSON.stringify(lines(cwFor('syn-v2', 60))) === JSON.stringify([P.allRepsF, P.same]));
setup('syn-v2m', [prev('syn-v2m', 4, 60, [10, 10, 10])], { gender: 'M' });
ok('V2b. klient → „wykonałeś…”', lines(cwFor('syn-v2m', 60))[0] === P.allRepsM);
setup('syn-v2n', [prev('syn-v2n', 4, 60, [10, 10, 10])]);
ok('V2c. bez płci → forma neutralna', lines(cwFor('syn-v2n', 60))[0] === P.allRepsN);
setup('syn-v2x', [prev('syn-v2x', 4, 60, [10, 7, 10])]);
ok('V2d. jedna seria poniżej planu → bez „wszystkie powtórzenia”', !lines(cwFor('syn-v2x', 60)).includes(P.allRepsN));
// V3 — wzrost ciężaru: bez zatwierdzenia trenera → „zgodnie z planem”, nigdy „trener zatwierdził”
setup('syn-v3', [prev('syn-v3', 4, 60, [10, 10, 10])], {}, { name: B, sets: '3', reps: '8-10', kg: '62.5' });
const l3 = lines(cwFor('syn-v3', 62.5));
ok('V3. wyższy ciężar w planie bez zatwierdzenia w panelu → „zgodnie z planem trenera”, bez „Trener zatwierdził”', l3.includes(P.planUp) && !l3.includes(P.approved), JSON.stringify(l3));
// V4 — prawdziwe zatwierdzenie (kgOk po ostatnim treningu, ten sam ciężar)
setup('syn-v4', [prev('syn-v4', 4, 60, [10, 10, 10])], {}, { name: B, sets: '3', reps: '8-10', kg: '62.5', kgOk: { to: '62.5', from: '60', at: ymd(2) } });
ok('V4. „Ustaw w planie” po ostatnim treningu i ten sam ciężar dziś → „Trener zatwierdził zwiększenie ciężaru.”', lines(cwFor('syn-v4', 62.5)).includes(P.approved));
setup('syn-v4b', [prev('syn-v4b', 4, 60, [10, 10, 10])], {}, { name: B, sets: '3', reps: '8-10', kg: '65', kgOk: { to: '62.5', from: '60', at: ymd(2) } });
ok('V4b. trener potem zmienił ciężar ręcznie (65 ≠ 62,5) → bez „zatwierdził”', !lines(cwFor('syn-v4b', 65)).includes(P.approved));
setup('syn-v4c', [prev('syn-v4c', 4, 60, [10, 10, 10])], {}, { name: B, sets: '3', reps: '8-10', kg: '62.5', kgOk: { to: '62.5', from: '60', at: ymd(10) } });
ok('V4c. zatwierdzenie starsze niż ostatni trening → bez „zatwierdził”', !lines(cwFor('syn-v4c', 62.5)).includes(P.approved));
// V5 — niższy ciężar
setup('syn-v5', [prev('syn-v5', 4, 60, [8, 8, 7])]);
ok('V5. niższy ciężar w planie → „Dzisiaj skupimy się na kontrolowanym ruchu.” (bez oceny techniki)', JSON.stringify(lines(cwFor('syn-v5', 55))) === JSON.stringify([P.control]));
// V6 — wpisana przez klienta poprawka nie zmienia „planu” (_orig)
setup('syn-v6', [prev('syn-v6', 4, 60, [8, 8, 8])]);
const cw6 = cwFor('syn-v6', 60); cw6.exercises[0].sets[1] = { kind: 'work', kg: '70', reps: '8', _orig: { kg: '60', reps: '8' } };
ok('V6. porównanie z planem trenera (_orig), nie z poprawką klienta', lines(cw6).includes(P.same));
// V7 — ból: w tym treningu, aktywny dla ćwiczenia, z ostatnich 14 dni przy ćwiczeniu → cisza
setup('syn-v7', [prev('syn-v7', 4, 60, [10, 10, 10])]);
ok('V7. zgłoszony ból w tym treningu → żadnego komunikatu o progresji', lines(cwFor('syn-v7', 60, { issues: [{ exerciseName: B, area: 'Bark', level: 'mid' }] })).length === 0);
painActive = true;
ok('V7b. ból aktywny w Progress Voice → cisza', lines(cwFor('syn-v7', 60)).length === 0);
painActive = false;
setup('syn-v7c', [prev('syn-v7c', 4, 60, [10, 10, 10], null, { issues: [{ exerciseName: B, area: 'Bark', level: 'mid' }] })]);
ok('V7c. ból przy tym ćwiczeniu w ostatnich 14 dniach (bez treningu bez bólu) → cisza', lines(cwFor('syn-v7c', 60)).length === 0);
// V8 — brak danych / stare dane / pierwszy raz
setup('syn-v8', []);
ok('V8. pierwszy raz (brak historii) → cisza', lines(cwFor('syn-v8', 60)).length === 0);
setup('syn-v8b', [prev('syn-v8b', 40, 60, [10, 10, 10])]);
ok('V8b. ostatni trening > 28 dni temu → cisza', lines(cwFor('syn-v8b', 60)).length === 0);
// V9 — zamiana ćwiczenia, pominięte → cisza
setup('syn-v9', [prev('syn-v9', 4, 60, [10, 10, 10])]);
ok('V9. zamienione ćwiczenie → cisza', lines(Object.assign(cwFor('syn-v9', 60), {})).length > 0 && (() => { const c = cwFor('syn-v9', 60); c.exercises[0].swapSource = 'base'; return lines(c).length === 0; })());
// V10 — trener wyłączył / klient na poziomie „tylko odliczanie”
setup('syn-v10', [prev('syn-v10', 4, 60, [10, 10, 10])], { progressVoice: 'off' });
ok('V10. trener wyłączył głos o progresji → cisza', lines(cwFor('syn-v10', 60)).length === 0);
setup('syn-v10b', [prev('syn-v10b', 4, 60, [10, 10, 10])]);
ctx.pvSettings = () => ({ enabled: true, info: true, freq: 'countdown' });
ok('V10b. poziom „tylko odliczanie” → cisza', lines(cwFor('syn-v10b', 60)).length === 0);
ctx.pvSettings = () => ({ enabled: true, info: true, freq: 'standard' });
// V10c — klient poza pilotażem Strength AI → cisza
setup('syn-v10c', [prev('syn-v10c', 4, 60, [10, 10, 10])], { psaPilot: false });
ok('V10c. klient poza pilotażem (psaPilot ≠ true) → cisza', lines(cwFor('syn-v10c', 60)).length === 0);
// V11 — zdarzenia: EXERCISE_START dokłada komunikat raz (klucz), WORKOUT_START w lżejszym tygodniu
queue.length = 0;
W._cw = cwFor('syn-v1', 60); W._clientId = 'syn-v1';
W.pvEmit('EXERCISE_START', { exIdx: 0, name: B, first: true });
ok('V11. EXERCISE_START → jeden komunikat „progress” z kluczem prog:0, po zapowiedzi (prio niższe niż 65)', queue.length === 1 && queue[0].kind === 'progress' && queue[0].key === 'prog:0' && queue[0].prio < 65 && emitted.includes('EXERCISE_START'));
queue.length = 0;
W._cw = Object.assign(cwFor('syn-v1', 54), { variant: { kind: 'easy', deload: { from: ymd(1), to: ymd(-5) } } });
W.pvEmit('WORKOUT_START', {});
ok('V11b. lżejszy tydzień → „W tym tygodniu trenujemy lżej, zgodnie z ustaleniem trenera.”', queue.length === 1 && queue[0].text === P.deload);
queue.length = 0;
W._cw = Object.assign(cwFor('syn-v1', 54), { variant: { kind: 'easy' } });
W.pvEmit('WORKOUT_START', {});
ok('V11c. „Mam dziś mniej energii” → „Dzisiaj skupimy się na kontrolowanym ruchu.” (bez „ustalenia trenera”)', queue.length === 1 && queue[0].text === P.control);
// V12 — teksty: bez oceny techniki, bez nacisku na ciężar, długość
const all = Object.values(P).join(' ');
ok('V12. 9 komunikatów, każdy ≤ 80 znaków, bez oceny techniki („prawidłow”, „technika”) i bez zachęty do dokładania', Object.keys(P).length === 9 && Object.values(P).every((t) => t.length <= 80) && !/prawidłow|technik|dołóż|zwiększ ciężar/i.test(all), String(all.length));
console.log('Znaki do nagrania:', Object.values(P).reduce((a, t) => a + t.length, 0));
console.log(failed ? failed + ' FAIL' : 'Progress Strength AI etap 9 (głos o progresji): OK');
process.exit(failed ? 1 : 0);
