#!/usr/bin/env node
'use strict';
/** IC 3.0 etap 3 — czyste funkcje w vm: uwagi do filmu (vision-compare.js) i „Zjedzone” (meal-log.js). */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
function load(file) {
  const ctx = { console, document: { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, navigator: {}, CSS: { escape: (s) => s } };
  ctx.window = ctx; ctx.addEventListener = () => {};
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../../' + file), 'utf8'), ctx);
  return ctx;
}

const V = load('vision-compare.js');
ok('czas uwagi m:ss,d', V.vcTime(4.24) === '0:04,2' && V.vcTime(75.5) === '1:15,5' && V.vcTime(-2) === '0:00,0', V.vcTime(4.24));
const notes = V.vcCleanNotes([
  { t: 7.04, text: '  plecy proste ', shapes: [{ k: 'arrow', p: [0.1, 0.2, 1.4, -0.3] }, { k: 'zly', p: [0, 0, 1, 1] }] },
  { t: 2, text: '', shapes: [] },
  { t: 1.27, text: 'x'.repeat(400), shapes: [] },
]);
ok('uwagi: sortowane, puste odrzucone, tekst przycięty do 300', notes.length === 2 && notes[0].t === 1.3 && notes[0].text.length === 300 && notes[1].text === 'plecy proste', JSON.stringify(notes.map((n) => [n.t, n.text.length])));
ok('kształty: tylko znane, współrzędne 0–1', notes[1].shapes.length === 1 && JSON.stringify(notes[1].shapes[0].p) === '[0.1,0.2,1,0]', JSON.stringify(notes[1].shapes));
ok('maks. 30 uwag', V.vcCleanNotes(Array.from({ length: 40 }, (_, i) => ({ t: i, text: 'a' }))).length === 30);
const msg = V.vcMsgText('Przysiad goblet', [{ t: 4.2, text: 'kolana na zewnątrz', shapes: [] }, { t: 9, text: '', shapes: [{ k: 'line', p: [0, 0, 1, 1] }] }], 'v_123_ab.mp4');
ok('wiadomość: ćwiczenie, uwagi z czasem, znacznik pliku', /^📝 Uwagi do filmu techniki: Przysiad goblet\n0:04,2 — kolana na zewnątrz\n0:09,0 — \(zaznaczenie na filmie\)/.test(msg) && /\[uwagi:v_123_ab\.mp4\]$/.test(msg), msg);
ok('wiadomość bez procentów i ocen', !/%|ocena|wynik/i.test(msg));
const list = [{ t: 2, text: 'a', shapes: [] }, { t: 5, text: 'b', shapes: [] }];
ok('zatrzymanie przy uwadze w trakcie odtwarzania', V.vcStopAt(list, 1.8, 2.05, new Set()) === list[0]);
ok('uwaga już pokazana — bez drugiego zatrzymania', V.vcStopAt(list, 1.8, 2.05, new Set([0])) === null);
ok('przewinięcie (skok > 1,5 s) nie zatrzymuje', V.vcStopAt(list, 0, 4.9, new Set()) === null);
ok('wyciągnięcie ćwiczenia z wiadomości', V.vcExercise('🎥 Film techniki: Martwy ciąg\nTrening: Nogi\n[film:v_1.mp4]') === 'Martwy ciąg');

const M = load('meal-log.js');
const thu = new Date('2026-12-10T10:00:00'); // czwartek = indeks 3
const week = { form: 'week', days: [0, 1, 2, 3, 4, 5, 6].map((i) => ({ n: 'D' + i, m: [{ n: 'Śniadanie' }, { n: 'Obiad ' + i }, { n: 'Kolacja' }] })) };
ok('plan tygodniowy: posiłki z dzisiejszego dnia', JSON.stringify(M.mlMealsFor(week, null, thu)) === '["Śniadanie","Obiad 3","Kolacja"]', JSON.stringify(M.mlMealsFor(week, null, thu)));
ok('plan krótszy niż tydzień: ostatni dzień', M.mlMealsFor({ form: 'week', days: [week.days[0]] }, null, thu)[1] === 'Obiad 0');
ok('propozycje do wyboru: pory posiłków', JSON.stringify(M.mlMealsFor({ form: 'flex', flex: [{ s: 'Śniadanie' }, { s: 'Obiad' }] }, null, thu)) === '["Śniadanie","Obiad"]');
ok('same nawyki: brak „Zjedzone”', M.mlMealsFor({ form: 'habits', habits: ['woda'] }, null, thu).length === 0);
ok('jadłospis z kalkulatora: pory wg liczby posiłków', M.mlMealsFor(null, { text: 'x', prefs: { meals: 5 } }, thu).length === 5 && M.mlMealsFor(null, { text: 'x' }, thu).length === 4);
const meals = ['Śniadanie', 'Obiad', 'Kolacja'];
let log = M.mlToggle(null, 'Obiad', 'eaten', meals);
ok('odhaczenie posiłku', JSON.stringify(log.eaten) === '["Obiad"]' && M.mlState(log, 'Obiad') === 'eaten');
log = M.mlToggle(log, 'Obiad', 'swapped', meals);
ok('zmiana na „Inaczej” zdejmuje „Zjedzone”', log.eaten.length === 0 && JSON.stringify(log.swapped) === '["Obiad"]');
log = M.mlToggle(log, 'Obiad', 'swapped', meals);
ok('drugie dotknięcie cofa', M.mlState(log, 'Obiad') === '' && log.swapped.length === 0);
log = M.mlToggle({ eaten: ['Stary posiłek', 'Kolacja'], swapped: [], skipped: [] }, 'Śniadanie', 'skipped', meals);
ok('posiłki spoza dzisiejszego planu wypadają', JSON.stringify(log) === JSON.stringify({ eaten: ['Kolacja'], swapped: [], skipped: ['Śniadanie'] }), JSON.stringify(log));
const sm = M.mlSummary({ eaten: ['a', 'b'], swapped: ['c'], skipped: [] }, 4);
ok('podsumowanie', sm.eaten === 2 && sm.swapped === 1 && sm.marked === 3 && sm.total === 4);
const wk = M.mlWeek([{ date: '2026-12-09', eaten: [] }], thu);
ok('7 dni od dziś wstecz', wk.length === 7 && wk[0].date === '2026-12-10' && wk[1].log && wk[6].date === '2026-12-04');

if (failed) { console.error(failed + ' failed'); process.exit(1); }
console.log('All IC3 stage 3 tests passed');
