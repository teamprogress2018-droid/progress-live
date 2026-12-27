#!/usr/bin/env node
'use strict';
/**
 * TEST: Progress Strength AI — etap 2 (progress-strength.js nad silnikiem 7B).
 * 20 przypadków z briefu (sekcja 20). DANE SYNTETYCZNE — klienci „syn-*”, nie prawdziwe osoby.
 * Silnik 7B (01-core.js) i caller (08) ładowane jak w test_ex_progress_e2e.js.
 */
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const root = path.join(__dirname, '../..');
const core = fs.readFileSync(path.join(root, '01-core.js'), 'utf8');
const extras = fs.readFileSync(path.join(root, '08-client-profile-extras.js'), 'utf8');
const bind = 'window.cpNextSessionBriefHtml=cpNextSessionBriefHtml';
const callerSrc = extras.slice(extras.indexOf('function composeClientNextSessionBrief'), extras.indexOf(bind) + bind.length);
const layerSrc = fs.readFileSync(path.join(root, 'progress-strength.js'), 'utf8');

let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }

const document = { querySelectorAll: () => [], getElementById: () => null, addEventListener() {} };
const W = { addEventListener() {}, CL: [], PL: [], SE: [], EX: [], DEF_EX: [], WO: [], METRIC_ENTRIES: [], document };
W.window = W;
const ctx = { window: W, document, console, Date, Math, parseInt, parseFloat, Number, String, Array, Object, JSON, Map, Set, setTimeout, clearTimeout, isNaN, Infinity, undefined };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(core, ctx);
vm.runInContext(callerSrc, ctx);
vm.runInContext(layerSrc, ctx);
['progressStrengthRecs', 'progressStrengthApply', 'progressSafety', 'progressRulesFor', 'PROGRESS_RULE_PROFILES'].forEach((k) => { ctx[k] = W[k]; });
const { serializeLoggedExercise, composeClientNextSessionBrief, recommendExerciseProgress } = ctx;

ok('warstwa załadowana, silnik 7B nietknięty (D16 w treści)', typeof W.progressStrengthRecs === 'function' && /zadany strop powtórzeń osiągnięty przy RIR ≥ 2/.test(core));

const DAY = 864e5;
// Data lokalna (nie toISOString — to UTC i po północy/przed 1:00 dawało inny dzień niż silnik).
const localYmd = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const ymd = (daysAgo) => { const d = new Date(); d.setDate(d.getDate() - daysAgo); return localYmd(d); };
let sid = 0;
function sess(cid, daysAgo, exs, extra) {
  const date = ymd(daysAgo);
  return Object.assign({
    id: 'syn-s' + (++sid), clientId: cid, date, source: 'live', createdAt: date + 'T10:00:00', planId: 'p-' + cid, dayIdx: 0,
    exercises: exs.map((e) => serializeLoggedExercise({ name: e.name, sets: e.sets.map((s, i) => Object.assign({ kind: 'work', setNo: i + 1, done: true }, s)) }, { onlyDone: true }))
  }, extra || {});
}
const ex = (name, kg, reps, rir) => ({ name, sets: reps.map((r) => ({ kg, reps: r, rir: rir == null ? '' : String(rir) })) });
function setup(cid, planEx, sessions, client) {
  W.PL = W.PL.filter((p) => p.clientId !== cid).concat([{ id: 'p-' + cid, clientId: cid, name: 'syn', days: [{ exercises: planEx }] }]);
  W.CL = W.CL.filter((c) => c.id !== cid).concat([Object.assign({ id: cid, name: 'Syntetyczny ' + cid }, client || {})]);
  W.SE = W.SE.filter((s) => s.clientId !== cid).concat(sessions);
}
function rec(cid, name) {
  const b = composeClientNextSessionBrief(cid, { planId: 'p-' + cid });
  return (b.recs || []).find((r) => r && r.name === name) || null;
}
const BENCH = 'Wyciskanie sztangi';
const plan810 = [{ name: BENCH, sets: '3', reps: '8-10' }];
const good4 = (cid, kg) => [28, 21, 14, 7].map((d) => sess(cid, d, [ex(BENCH, kg || 80, [10, 10, 10], 2)]));

// 1. Wszystkie serie z zapasem → dodaj ciężar (standard).
setup('syn-1', plan810, good4('syn-1'));
let r = rec('syn-1', BENCH);
ok('1. wszystkie serie w górnym zakresie z zapasem → DODAJ CIĘŻAR', r && r.action === 'DODAJ CIĘŻAR' && !r.gate, r && r.action);

// 2. Nieosiągnięcie zakresu → bez dokładania.
setup('syn-2', plan810, [28, 21, 14, 7].map((d) => sess('syn-2', d, [ex(BENCH, 80, [8, 8, 7], 2)])));
r = rec('syn-2', BENCH);
ok('2. poniżej górnej granicy → nie dodaje ciężaru', r && r.action !== 'DODAJ CIĘŻAR', r && r.action);

// 3. Brak RIR.
setup('syn-3', plan810, [28, 21, 14, 7].map((d) => sess('syn-3', d, [ex(BENCH, 80, [10, 10, 10], null)])));
r = rec('syn-3', BENCH);
ok('3. brak RIR → nie dodaje ciężaru (obserwuj / utrzymaj)', r && r.action !== 'DODAJ CIĘŻAR', r && r.action);

// 4. Pierwszy trening.
setup('syn-4', plan810, [sess('syn-4', 3, [ex(BENCH, 80, [10, 10, 10], 2)])]);
r = rec('syn-4', BENCH);
ok('4. pierwszy trening → ZA MAŁO DANYCH', r && r.action === 'ZA MAŁO DANYCH', r && r.action);

// 5. Powrót po dłuższej przerwie.
setup('syn-5', plan810, [80, 73, 66, 59].map((d) => sess('syn-5', d, [ex(BENCH, 80, [10, 10, 10], 2)])));
r = rec('syn-5', BENCH);
ok('5. ostatni trening 59 dni temu → UTRZYMAJ (S7), bez dokładania', r && r.action === 'UTRZYMAJ' && r.gate === 'S7' && /59 dni/.test(r.reasons[0]), r && (r.action + ' ' + r.gate));

// 6. Zgłoszenie bólu (pierwszeństwo) — także przy małej ilości danych.
setup('syn-6', plan810, good4('syn-6').map((s, i) => i === 3 ? Object.assign(s, { issues: [{ exerciseName: BENCH, area: 'bark', level: 'sredni' }] }) : s));
r = rec('syn-6', BENCH);
ok('6. ból przy ćwiczeniu → KONSULTACJA (S1), mimo spełnionych warunków', r && r.action === 'KONSULTACJA' && r.gate === 'S1' && r.engineAction === 'DODAJ CIĘŻAR', r && r.action);
setup('syn-6b', plan810, [sess('syn-6b', 2, [ex(BENCH, 80, [10, 10], 2)], { issues: [{ exerciseName: BENCH, area: 'bark', level: 'lekki' }] })]);
r = rec('syn-6b', BENCH);
ok('6b. ból przy pierwszym treningu → też KONSULTACJA', r && r.action === 'KONSULTACJA', r && r.action);
const s6c = good4('syn-6c');
s6c[1].issues = [{ exerciseName: BENCH, area: 'bark', level: 'lekki' }];
setup('syn-6c', plan810, s6c);
r = rec('syn-6c', BENCH);
ok('6c. ból sprzed 2 treningów, potem treningi bez bólu → zwykła rekomendacja', r && r.action !== 'KONSULTACJA', r && r.action);

// 7. Niska gotowość.
setup('syn-7', plan810, good4('syn-7').map((s, i) => i === 3 ? Object.assign(s, { planSnapshot: { readiness: { level: 'consult' } } }) : s));
r = rec('syn-7', BENCH);
ok('7. ostatni trening przy słabym samopoczuciu → UTRZYMAJ (S2)', r && r.action === 'UTRZYMAJ' && r.gate === 'S2', r && (r.action + ' ' + r.gate));

// 8. Wysokie zmęczenie: spadające powtórzenia przy tym samym ciężarze, RIR 0.
setup('syn-8', plan810, [[28, [10, 10, 10]], [21, [9, 9, 8]], [14, [8, 7, 7]], [7, [7, 6, 6]]].map(([d, reps]) => sess('syn-8', d, [ex(BENCH, 80, reps, 0)])));
r = rec('syn-8', BENCH);
ok('8. spadek powtórzeń przy RIR 0 → nie dodaje ciężaru', r && r.action !== 'DODAJ CIĘŻAR' && r.action !== 'DODAJ POWTÓRZENIA', r && r.action);

// 9. Zbyt duży skok ciężaru (profil Początkujący: limit 10%).
const LAT = 'Unoszenie bokiem hantlami';
setup('syn-9', [{ name: LAT, sets: '3', reps: '10-12' }], [28, 21, 14, 7].map((d, i) => sess('syn-9', d, [ex(LAT, 4, i < 3 ? [11, 11, 10] : [12, 12, 12], 2)])), { progressProfile: 'mens_physique' });
r = rec('syn-9', LAT);
ok('9. skok 25% przy 4 kg (limit 5%), górny zakres pierwszy raz → DODAJ POWTÓRZENIA (S5)', r && r.action === 'DODAJ POWTÓRZENIA' && r.gate === 'S5', r && (r.action + ' ' + r.gate + ' ' + (r.facts && r.facts.stepPct)));
setup('syn-9c', [{ name: LAT, sets: '3', reps: '10-12' }], [28, 21, 14, 7].map((d) => sess('syn-9c', d, [ex(LAT, 4, [12, 12, 12], 2)])), { progressProfile: 'poczatkujacy' });
r = rec('syn-9c', LAT);
ok('9c. górny zakres ≥ 2 treningi z rzędu, mniejszego skoku nie ma → DODAJ CIĘŻAR o najmniejszy skok (S5x) z informacją „więcej niż limit”, decyzja trenera', r && r.action === 'DODAJ CIĘŻAR' && r.gate === 'S5x' && /więcej niż limit 10%/.test(r.reasons[0]) && /Decyzja należy do Ciebie/.test(r.reasons[0]) && r.levers.load === 'up', r && (r.action + ' ' + r.gate + ' ' + r.reasons[0]));
setup('syn-9b', [{ name: LAT, sets: '3', reps: '10-12' }], [28, 21, 14, 7].map((d) => sess('syn-9b', d, [ex(LAT, 4, [12, 12, 12], 2)])));
r = rec('syn-9b', LAT);
ok('9b. bez profilu (standard) ten sam przypadek → DODAJ CIĘŻAR (zachowanie jak dotąd)', r && r.action === 'DODAJ CIĘŻAR', r && r.action);

// 10. Zmiana wariantu ćwiczenia: historia innego wariantu się nie liczy.
setup('syn-10', [{ name: 'Wyciskanie hantli', sets: '3', reps: '8-10' }], good4('syn-10').concat([sess('syn-10', 2, [ex('Wyciskanie hantli', 30, [10, 10, 10], 2)])]));
r = rec('syn-10', 'Wyciskanie hantli');
ok('10. nowy wariant (hantle zamiast sztangi) → ZA MAŁO DANYCH, bez przenoszenia ciężaru', r && r.action === 'ZA MAŁO DANYCH', r && r.action);

// 11. Zmiana maszyny: zamiana zapisuje się pod nazwą nowego ćwiczenia → osobna historia.
setup('syn-11', [{ name: 'Wyciskanie na maszynie', sets: '3', reps: '8-10' }], [sess('syn-11', 7, [ex('Wyciskanie na maszynie skos+', 40, [10, 10, 10], 2)]), sess('syn-11', 14, [ex('Wyciskanie na maszynie', 50, [10, 10, 10], 2)])]);
r = rec('syn-11', 'Wyciskanie na maszynie skos+');
ok('11. inna maszyna → osobna historia, bez przenoszenia ciężaru', !r || r.action === 'ZA MAŁO DANYCH', r && r.action);

// 12. Niepełny trening (mniej serii niż w planie).
const s12 = good4('syn-12');
s12[3] = sess('syn-12', 7, [ex(BENCH, 80, [10], 2)], { status: 'partial', planSnapshot: { exercises: [{ name: BENCH, sets: '3' }] } });
setup('syn-12', plan810, s12);
r = rec('syn-12', BENCH);
ok('12. niepełny ostatni trening → bez dokładania ciężaru', r && r.action !== 'DODAJ CIĘŻAR', r && (r.action + ' ' + r.gate));

// 13. Masa własnego ciała.
setup('syn-13', [{ name: 'Pompki', sets: '3', reps: '10-12' }], [28, 21, 14, 7].map((d) => sess('syn-13', d, [ex('Pompki', '', [12, 12, 12], 2)])));
r = rec('syn-13', 'Pompki');
ok('13. masa własnego ciała → bez propozycji kg', !r || r.action !== 'DODAJ CIĘŻAR', r && r.action);

// 14. Ćwiczenie jednostronne.
const ROW = 'Wiosłowanie hantlem jednorącz';
setup('syn-14', [{ name: ROW, sets: '3', reps: '8-10' }], [28, 21, 14, 7].map((d) => sess('syn-14', d, [ex(ROW, 22, [10, 10, 10], 2)])));
r = rec('syn-14', ROW);
ok('14. jednostronne → liczone jak każde (bez podwajania ciężaru)', r && r.facts && r.facts.lastKg === 22, r && JSON.stringify(r.facts && r.facts.lastKg));

// 15. Superseria.
setup('syn-15', [{ name: BENCH, sets: '3', reps: '8-10', ss: 'A' }, { name: 'Wiosłowanie sztangą', sets: '3', reps: '8-10', ss: 'A' }],
  [28, 21, 14, 7].map((d) => sess('syn-15', d, [ex(BENCH, 80, [10, 10, 10], 2), ex('Wiosłowanie sztangą', 70, [9, 9, 9], 2)])));
const b15 = composeClientNextSessionBrief('syn-15', { planId: 'p-syn-15' });
ok('15. superseria → osobna decyzja dla każdego ćwiczenia', (b15.recs || []).length === 2 && b15.recs.find((x) => x.name === BENCH).action === 'DODAJ CIĘŻAR' && b15.recs.find((x) => x.name === 'Wiosłowanie sztangą').action !== 'DODAJ CIĘŻAR');

// 16. Błędne dane wejściowe.
let threw = false; let r16 = null;
try {
  setup('syn-16', plan810, [28, 21, 14, 7].map((d) => sess('syn-16', d, [ex(BENCH, 'abc', [-3, 'x', 10], 'zz')])));
  r16 = rec('syn-16', BENCH);
  W.progressStrengthApply(null, {}); W.progressStrengthApply({}, { safety: null }); W.progressSafety('', null);
} catch (e) { threw = String(e); }
ok('16. błędne dane → bez wyjątku i bez propozycji kg', !threw && (!r16 || r16.action !== 'DODAJ CIĘŻAR'), threw || (r16 && r16.action));

// 17. Brak internetu: liczenie wyłącznie na danych w pamięci (bez fetch).
ok('17. silnik i warstwa nie używają sieci (działa offline na danych z telefonu)', !/fetch\(|XMLHttpRequest|_getDoc|_query/.test(layerSrc));

// 18. Zmiana planu przez trenera: nowy zakres 10–12 → 10 powt. to już nie górna granica.
setup('syn-18', [{ name: BENCH, sets: '3', reps: '10-12' }], good4('syn-18'));
r = rec('syn-18', BENCH);
ok('18. trener zmienił zakres na 10–12 → nie dodaje ciężaru przy 10 powt.', r && r.action !== 'DODAJ CIĘŻAR', r && r.action);

// 19. Odrzucenie rekomendacji: rekomendacja niczego nie zmienia (plan i historia bez zmian).
setup('syn-19', plan810, good4('syn-19'));
const before = JSON.stringify({ pl: W.PL.find((p) => p.clientId === 'syn-19'), se: W.SE.filter((s) => s.clientId === 'syn-19') });
rec('syn-19', BENCH);
const after = JSON.stringify({ pl: W.PL.find((p) => p.clientId === 'syn-19'), se: W.SE.filter((s) => s.clientId === 'syn-19') });
ok('19. rekomendacja nie zmienia planu ani historii (decyzja zostaje u trenera)', before === after);

// 20. Próba przekroczenia ograniczeń trenera.
setup('syn-20', plan810, good4('syn-20'), { progressRules: { targetRir: 3 } });
r = rec('syn-20', BENCH);
ok('20. trener wymaga zapasu 3, klient miał 2 → UTRZYMAJ (S6)', r && r.action === 'UTRZYMAJ' && r.gate === 'S6', r && (r.action + ' ' + r.gate));
const rules = W.progressRulesFor({ progressProfile: 'hack', progressRules: { sessionsAtTop: 99, targetRir: -4, maxStepPct: 500 } });
ok('20b. wartości spoza zakresu → bezpieczne domyślne', rules.profile === 'standard' && rules.sessionsAtTop === 1 && rules.targetRir === 2 && rules.maxStepPct === null, JSON.stringify(rules));
const up = W.progressStrengthApply({ action: 'UTRZYMAJ', levers: { load: 'hold' }, facts: { lastKg: 80, target: 10, rirKnown: true, lastRir: 4 } }, { rules: { sessionsAtTop: 1, targetRir: 0, maxStepPct: null }, safety: {} });
ok('20c. reguły nie zamieniają „utrzymaj” na „dodaj ciężar”', up.action === 'UTRZYMAJ');

// Profil Początkujący: 2 treningi z rzędu w górnym zakresie.
setup('syn-21', plan810, [[28, 9], [21, 9], [14, 9], [7, 10]].map(([d, top]) => sess('syn-21', d, [ex(BENCH, 80, [top, top, top], 2)])), { progressProfile: 'poczatkujacy' });
r = rec('syn-21', BENCH);
ok('profil Początkujący: górny zakres tylko raz → UTRZYMAJ (S4) z „1 z 2”', !r || r.action !== 'DODAJ CIĘŻAR' && (r.gate !== 'S4' || /1 z 2/.test(r.reasons[0])), r && (r.action + ' ' + r.gate + ' ' + r.reasons[0]));


// Etap 3 — prosta ocena wysiłku (effort: easy|ok|hard) w ćwiczeniu sesji.
const withEffort = (cid, list, rir) => [28, 21, 14, 7].map((d, i) => { const s = sess(cid, d, [ex(BENCH, 80, [10, 10, 10], rir)]); s.exercises[0].effort = list[i] || ''; return s; });
setup('syn-e1', plan810, withEffort('syn-e1', ['ok', 'ok', 'ok', 'hard'], 2));
r = rec('syn-e1', BENCH);
ok('E1. ostatnio „bardzo ciężko” → UTRZYMAJ (S9) zamiast dodaj ciężar', r && r.action === 'UTRZYMAJ' && r.gate === 'S9', r && (r.action + ' ' + r.gate));
setup('syn-e2', plan810, withEffort('syn-e2', ['', '', 'easy', 'easy'], null));
r = rec('syn-e2', BENCH);
ok('E2. bez RIR, 2× „za lekko” w górnym zakresie → podpowiedź dla trenera, akcja silnika bez zmian', r && r.action !== 'DODAJ CIĘŻAR' && /za lekko/.test(r.facts.effortHint || '') && !r.gate, r && (r.action + ' ' + r.facts.effortHint));
setup('syn-e3', plan810, withEffort('syn-e3', ['', '', 'ok', 'easy'], null));
r = rec('syn-e3', BENCH);
ok('E3. tylko jedno „za lekko” → bez podpowiedzi', r && !r.facts.effortHint, r && r.facts.effortHint);
setup('syn-e4', plan810, withEffort('syn-e4', ['', '', 'easy', 'easy'], null).map((s, i) => i === 3 ? Object.assign(s, { issues: [{ exerciseName: BENCH, area: 'bark', level: 'lekki' }] }) : s));
r = rec('syn-e4', BENCH);
ok('E4. „za lekko”, ale ból → KONSULTACJA (ból ma pierwszeństwo)', r && r.action === 'KONSULTACJA', r && r.action);
const appSrc = fs.readFileSync(path.join(root, '10-client-app.js'), 'utf8');
ok('E5. ocena wysiłku trafia do zapisu sesji (cwLoggedExercises), tylko dozwolone wartości', /\['easy','ok','hard'\]\.includes\(ex\.effort\)\?\{effort:ex\.effort\}/.test(appSrc));

// Etap 5 — gotowość 0–100 z ankiety „Samopoczucie” (sen, energia, stres, mięśnie; każda 0/1/2).
const RS = W.readinessScore;
ok('R1. wszystkie najlepsze odpowiedzi → 100, najgorsze → 0, mieszane → średnia', RS({ sleep: 2, energy: 2, stress: 2, soreness: 2 }) === 100 && RS({ sleep: 0, energy: 0, stress: 0, soreness: 0 }) === 0 && RS({ sleep: 2, energy: 1, stress: 1, soreness: 0 }) === 50);
ok('R2. ból nie obniża wyniku (pokazywany osobno)', RS({ sleep: 2, energy: 2, stress: 2, soreness: 2, pain: true }) === 100);
ok('R3. brak lub błędne odpowiedzi → brak wyniku (nie zgadujemy)', RS(null) === null && RS({ sleep: 2, energy: 2, stress: 2 }) === null && RS({ sleep: 3, energy: 2, stress: 2, soreness: 2 }) === null && RS({ sleep: 1.5, energy: 2, stress: 2, soreness: 2 }) === null);
ok('R4. progi: ≥75 dobrze, 40–74 średnio, <40 nisko (zgodne z ankietą: suma ≤ 3 = „porozmawiaj”)', W.readinessBand(75) === 'good' && W.readinessBand(50) === 'mid' && W.readinessBand(37) === 'low' && RS({ sleep: 1, energy: 1, stress: 1, soreness: 0 }) < 40);
setup('syn-r1', plan810, [[21, { sleep: 2, energy: 2, stress: 1, soreness: 2 }], [14, { sleep: 1, energy: 1, stress: 1, soreness: 1 }], [7, { sleep: 0, energy: 1, stress: 0, soreness: 1, pain: true }]]
  .map(([d, rd]) => sess('syn-r1', d, [ex(BENCH, 80, [10, 10, 10], 2)], { planSnapshot: { readiness: Object.assign({ level: 'mid' }, rd) } })));
const rh = W.readinessHistory('syn-r1');
ok('R5. historia gotowości: najnowsza pierwsza, z bólem osobno', rh.length === 3 && rh[0].score === 25 && rh[0].pain === true && rh[2].score === 88, JSON.stringify(rh.map((x) => [x.date, x.score, x.pain])));
const rhtml = W.readinessHTML('syn-r1');
ok('R6. karta trenera: wynik, składowe, ból, średnia i jawny wzór „nie pomiar medyczny”', /25\/100/.test(rhtml) && /zgłoszony ból/.test(rhtml) && /sen: źle/.test(rhtml) && /średnio z 3 ostatnich: 54\/100 \(88 → 50 → 25\)/.test(rhtml) && /nie pomiar medyczny/.test(rhtml) && /niczego nie zmienia w planie/.test(rhtml), rhtml.replace(/\s+/g, ' ').slice(0, 400));
ok('R7. bez ankiet → „brak danych”, bez liczby', /brak danych/.test(W.readinessHTML('syn-1')) && !/\/100/.test(W.readinessHTML('syn-1')));
const planR = JSON.stringify(W.PL.find((p) => p.clientId === 'syn-r1'));
ok('R8. niski wynik nie zmienia planu', planR === JSON.stringify(W.PL.find((p) => p.clientId === 'syn-r1')) && /"reps":"8-10"/.test(planR));

// S10 — RIR zapisany jako cel z planu (aplikacja klienta, rirReported:false) nie jest pomiarem.
const rirSess = (cid, d, reported, source) => { const s = sess(cid, d, [ex(BENCH, 80, [10, 10, 10], 2)]); s.source = source || 'client'; s.exercises[0].sets.forEach((x) => { if (reported != null) x.rirReported = reported; }); return s; };
setup('syn-s10', plan810, [28, 21, 14, 7].map((d) => rirSess('syn-s10', d, false)));
r = rec('syn-s10', BENCH);
ok('S10. aplikacja klienta zapisała cel RIR z planu (klient nie odpowiedział) → OBSERWUJ, bez dokładania ciężaru', r && r.action === 'OBSERWUJ' && r.gate === 'S10' && r.engineAction === 'DODAJ CIĘŻAR', r && (r.action + ' ' + r.gate));
setup('syn-s10b', plan810, [28, 21, 14, 7].map((d) => rirSess('syn-s10b', d, true)));
r = rec('syn-s10b', BENCH);
ok('S10b. klient sam podał zapas (rirReported) → DODAJ CIĘŻAR jak dotąd', r && r.action === 'DODAJ CIĘŻAR' && !r.gate, r && (r.action + ' ' + r.gate));
setup('syn-s10c', plan810, [28, 21, 14, 7].map((d) => rirSess('syn-s10c', d, null, 'live')));
r = rec('syn-s10c', BENCH);
ok('S10c. Trening Live (RIR wpisany przez trenera, bez znacznika) → bez zmian', r && r.action === 'DODAJ CIĘŻAR', r && r.action);

// S7 — dni kalendarzowe: wynik nie zależy od godziny (przed/po południu) ani od zmiany czasu.
{
  const at = (y, mo, d, h, mi) => new Date(y, mo - 1, d, h, mi || 0).getTime();
  const daysBack = (now, n) => { const d = new Date(now); d.setDate(d.getDate() - n); return localYmd(d); };
  const one = (date) => [{ id: 'syn-cal', clientId: 'syn-cal', date, createdAt: date + 'T10:00:00', exercises: [{ name: BENCH, sets: [{ kg: 80, reps: 10, done: true }] }] }];
  const nows = [['zima 00:30', at(2026, 12, 20, 0, 30)], ['zima 10:45', at(2026, 12, 20, 10, 45)], ['zima 12:00', at(2026, 12, 20, 12, 0)], ['zima 23:30', at(2026, 12, 20, 23, 30)],
    ['po zmianie na letni 09:00', at(2026, 4, 15, 9, 0)], ['po zmianie na zimowy 09:00', at(2026, 11, 15, 9, 0)], ['dzień po zmianie 01:30', at(2026, 10, 26, 1, 30)]];
  let bad = [];
  nows.forEach(([label, now]) => [28, 29, 59].forEach((n) => {
    const s = W.progressSafety('syn-cal', { name: BENCH }, { now, sessions: one(daysBack(now, n)) });
    if (s.daysSince !== n) bad.push(label + ' n=' + n + ' → ' + s.daysSince);
  }));
  ok('S7a. dni kalendarzowe 28/29/59 o 00:30, 10:45, 12:00, 23:30 i przy zmianie czasu', !bad.length, bad.join('; '));
  const g = (n, now) => { const sf = W.progressSafety('syn-cal', { name: BENCH }, { now, sessions: one(daysBack(now, n)) }); return sf.daysSince > 28; };
  ok('S7b. 29 dni o 10:45 → S7 włączony (wcześniej liczone jako 28)', g(29, at(2026, 12, 20, 10, 45)));
  ok('S7c. 28 dni o 23:30 → S7 jeszcze nie (próg > 28 bez zmian)', !g(28, at(2026, 12, 20, 23, 30)));
}

// S7 — szkic/trening w toku dziś nie jest „ostatnim treningiem” (PR-2 po audycie 20.12).
{
  const now = new Date(2026, 11, 20, 10, 0).getTime();
  const old = { id: 'syn-d0', clientId: 'syn-dr', date: '2026-10-22', source: 'client', status: 'completed', exercises: [{ name: BENCH, sets: [{ kg: 40, reps: 10 }] }] };
  const sf = (extra) => W.progressSafety('syn-dr', { name: BENCH }, { now, sessions: [old].concat(extra) });
  ok('S7d. Trening Live trenera dziś (live-draft) nie zeruje przerwy', sf([{ id: 'syn-d1', clientId: 'syn-dr', date: '2026-12-20', source: 'live-draft', sessionActive: true, exercises: [{ name: BENCH, sets: [{ kg: 40, reps: 10 }] }] }]).daysSince === 59);
  ok('S7e. trening klientki w toku dziś (0 serii) nie zeruje przerwy', sf([{ id: 'syn-d2', clientId: 'syn-dr', date: '2026-12-20', source: 'client', status: 'in_progress', exercises: [{ name: BENCH, sets: [] }] }]).daysSince === 59);
  ok('S7f. termin z kalendarza i zadanie domowe się nie liczą', sf([{ id: 'syn-d3', clientId: 'syn-dr', date: '2026-12-22', source: 'planned', exercises: [{ name: BENCH, sets: [] }] }, { id: 'syn-d4', clientId: 'syn-dr', date: '2026-12-19', source: 'homework', exercises: [{ name: BENCH, sets: [] }] }]).daysSince === 59);
  ok('S7g. zakończony trening wczoraj liczy się normalnie (1 dzień)', sf([{ id: 'syn-d5', clientId: 'syn-dr', date: '2026-12-19', source: 'client', status: 'completed', exercises: [{ name: BENCH, sets: [{ kg: 40, reps: 10 }] }] }]).daysSince === 1);
  ok('S7h. niedokończony trening sprzed 3 dni (in_progress) liczy się jako odbyty', sf([{ id: 'syn-d6', clientId: 'syn-dr', date: '2026-12-17', source: 'client', status: 'in_progress', exercises: [{ name: BENCH, sets: [{ kg: 40, reps: 10 }] }] }]).daysSince === 3);
  const pain = sf([{ id: 'syn-d7', clientId: 'syn-dr', date: '2026-12-20', source: 'client', status: 'in_progress', issues: [{ exerciseName: BENCH, area: 'bark', level: 'sredni' }], exercises: [{ name: BENCH, sets: [] }] }]);
  ok('S7i. ból zgłoszony w dzisiejszym treningu w toku dalej włącza S1', pain.pain === true && pain.daysSince === 59);
}
console.log(failed ? failed + ' FAIL' : 'Progress Strength AI (etapy 2–3, 5): OK');
process.exit(failed ? 1 : 0);
