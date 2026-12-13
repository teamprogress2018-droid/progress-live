#!/usr/bin/env node
'use strict';
/** TEST: Progress Strength AI etap 6 — objętość tygodniowa (progress-volume.js). Dane syntetyczne „syn-*”. */
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const root = path.join(__dirname, '../..');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const src = fs.readFileSync(path.join(root, 'progress-volume.js'), 'utf8');
const core = fs.readFileSync(path.join(root, '01-core.js'), 'utf8');
const isLogged = core.slice(core.indexOf('function isLoggedWorkout'), core.indexOf('window.isLoggedWorkout'));
const PARTS = { 'Wyciskanie sztangi': 'klatka', 'Rozpiętki': 'klatka', 'Wiosłowanie hantlem': 'plecy', 'Przysiad': 'nogi', 'Rozciąganie': 'mobilnosc' };
const W = { CL: [], PL: [], SE: [],
  EX_BODY_PARTS: [{ id: 'klatka', label: 'Klatka' }, { id: 'plecy', label: 'Plecy' }, { id: 'nogi', label: 'Nogi' }, { id: 'mobilnosc', label: 'Mobilność' }, { id: 'inne', label: 'Inne' }],
  exBodyPart: (e) => PARTS[e && e.name] || 'inne', libExerciseByName: () => null,
  parsePlanExercise: (r) => r, latestClientPlan: (cid) => W.PL.find((p) => p.clientId === cid) || null };
W.window = W;
const ctx = { window: W, document: { querySelectorAll: () => [], querySelector: () => null }, console, Date, Math, Number, String, Array, Object, JSON, Set, parseFloat, isNaN };
Object.assign(ctx, W); ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(isLogged + '\nwindow.isLoggedWorkout=isLoggedWorkout;', ctx);
vm.runInContext(src, ctx);
const today = '2026-12-16'; // środa; tydzień od pn 14.12
const sets = (n, kind) => Array.from({ length: n }, () => ({ kg: '50', reps: '10', kind: kind || 'work' }));
const sess = (date, exs, extra) => Object.assign({ id: 'syn-' + date + Math.random(), clientId: 'syn-v', date, source: 'client', status: 'completed', exercises: exs }, extra || {});
W.CL = [{ id: 'syn-v', volumeRanges: { klatka: { min: 10, max: 14 }, plecy: { min: 12 } } }];
W.PL = [{ id: 'p', clientId: 'syn-v', days: [{ exercises: [{ name: 'Wyciskanie sztangi', sets: '4' }, { name: 'Wiosłowanie hantlem', sets: '3' }] }, { exercises: [{ name: 'Rozpiętki', sets: '3' }, { name: 'Przysiad', sets: '4' }] }] }];
W.SE = [
  // ten tydzień: 15.12 klatka 4 robocze + 2 rozgrzewkowe, plecy 3
  sess('2026-12-15', [{ name: 'Wyciskanie sztangi', sets: sets(4).concat(sets(2, 'warmup')) }, { name: 'Wiosłowanie hantlem', sets: sets(3) }]),
  // poprzedni tydzień (7–13.12): klatka 4 + 3 = 7 w 2 dniach, plecy 3, przysiad 4, w toku się nie liczy
  sess('2026-12-08', [{ name: 'Wyciskanie sztangi', sets: sets(4) }, { name: 'Wiosłowanie hantlem', sets: sets(3) }]),
  sess('2026-12-11', [{ name: 'Rozpiętki', sets: sets(3) }, { name: 'Przysiad', sets: sets(4) }]),
  sess('2026-12-12', [{ name: 'Przysiad', sets: sets(5) }], { status: 'in_progress' }),
  // 2 tygodnie temu: klatka 4; 3 tygodnie: klatka 4
  sess('2026-12-01', [{ name: 'Wyciskanie sztangi', sets: sets(4) }]),
  sess('2026-11-24', [{ name: 'Wyciskanie sztangi', sets: sets(4) }, { name: 'Rozciąganie', sets: sets(2) }]),
  // inny klient
  { id: 'x', clientId: 'syn-other', date: '2026-12-15', source: 'client', status: 'completed', exercises: [{ name: 'Wyciskanie sztangi', sets: sets(9) }] }
];
const rows = W.progressVolumeRows('syn-v', { today });
const by = Object.fromEntries(rows.map((r) => [r.part, r]));
ok('V1. tydzień pn–nd: ten tydzień liczy tylko serie robocze (bez rozgrzewki)', by.klatka && by.klatka.sets === 4 && by.plecy.sets === 3, JSON.stringify(by.klatka));
ok('V2. poprzednie tygodnie: klatka 7, 4, 4 (od ostatniego), trening w toku pominięty', JSON.stringify(by.klatka.hist) === '[7,4,4]' && by.nogi.hist[0] === 4, JSON.stringify([by.klatka.hist, by.nogi.hist]));
ok('V3. plan na tydzień z aktywnego planu: klatka 7, plecy 3, nogi 4', by.klatka.planned === 7 && by.plecy.planned === 3 && by.nogi.planned === 4);
ok('V4. zakres trenera: klatka 7 w 10–14 → poniżej; plecy bez max: 3 < 12 → poniżej; nogi bez zakresu → bez oceny', by.klatka.status === 'below' && by.plecy.status === 'below' && by.nogi.status === '' && by.nogi.range === null);
ok('V5. mobilność i inny klient nie wchodzą do tabeli', !by.mobilnosc && rows.every((r) => r.sets < 9));
ok('V6. częstotliwość = liczba dni z partią w tym tygodniu', by.klatka.days === 1);
ok('V7. nagły wzrost: 7 serii po tygodniach 4 i 4 (> 1,5×) → oznaczony; plecy bez wcześniejszych tygodni → bez oceny', by.klatka.spike === true && !by.plecy.spike);
W.CL[0].volumeRanges.klatka = { min: 6, max: 8 };
const r2 = Object.fromEntries(W.progressVolumeRows('syn-v', { today }).map((r) => [r.part, r]));
ok('V8. ten sam wynik w zakresie 6–8 → „w zakresie”', r2.klatka.status === 'ok');
W.CL[0].volumeRanges.klatka = { min: 12, max: 8 };
ok('V9. błędny zakres (min > max) → ignorowany, bez oceny', Object.fromEntries(W.progressVolumeRows('syn-v', { today }).map((r) => [r.part, r])).klatka.status === '');
const html = W.progressVolumeHTML('syn-v', { today });
ok('V10. tabela trenera: jawne zasady (robocze, bezpośrednia praca, tonaż pomocniczo, bez uniwersalnej liczby)', /serie robocze bez rozgrzewki/.test(html) && /praca pośrednia nie jest wliczana/.test(html) && /nie jest miarą bodźca/.test(html) && /zakresy ustawiasz Ty/.test(html) && /data-act="pv-edit"/.test(html));
ok('V11. bez fikcyjnych procentów aktywacji mięśni', !/aktywac/i.test(html) && !/%/.test(html));
ok('V12. brak treningów i planu → brak panelu', W.progressVolumeHTML('syn-none', { today }) === '');
console.log(failed ? failed + ' FAIL' : 'Progress Strength AI etap 6 (objętość): OK');
process.exit(failed ? 1 : 0);
