#!/usr/bin/env node
'use strict';
/**
 * Progress Strength AI — etap 10: SYMULACJA pilotażu na 3 profilach SYNTETYCZNYCH (sekcja 21 briefu).
 *
 * To NIE są prawdziwi klienci i to NIE jest dowód skuteczności systemu. Wyniki „klientów” wylicza prosty,
 * deterministyczny model (pojemność e1RM rośnie o stały % tygodniowo, powtórzenia z odwróconego wzoru Epleya).
 * Symulacja sprawdza ZACHOWANIE systemu: jakie decyzje proponuje przez 8 tygodni, czy bezpieczniki działają
 * i czy żadna reguła bezpieczeństwa nie zostaje złamana (niezmienniki I1–I10 → kod wyjścia ≠ 0 przy naruszeniu).
 *
 * Pętla: trening → silnik 7B + warstwa (rekomendacja) → „trener” (symulowany) przyjmuje propozycję ciężaru
 * tak jak „Ustaw w planie” → następny trening. Lżejszy tydzień tylko po sugestii i decyzji symulowanego trenera.
 *
 * Użycie: node .github/scripts/sim_progress_pilot.js [--report docs/progress-strength-ai/pilotaz-symulacja.md]
 */
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const root = path.join(__dirname, '../..');
const core = fs.readFileSync(path.join(root, '01-core.js'), 'utf8');
const extras = fs.readFileSync(path.join(root, '08-client-profile-extras.js'), 'utf8');
const bind = 'window.cpNextSessionBriefHtml=cpNextSessionBriefHtml';
const callerSrc = extras.slice(extras.indexOf('function composeClientNextSessionBrief'), extras.indexOf(bind) + bind.length);

const document = { querySelectorAll: () => [], querySelector: () => null, getElementById: () => null, addEventListener() {}, readyState: 'complete', body: { classList: { contains: () => false } } };
const W = { addEventListener() {}, CL: [], PL: [], SE: [], EX: [], DEF_EX: [], WO: [], METRIC_ENTRIES: [], document };
W.window = W;
const ctx = { window: W, document, console, Date, Math, parseInt, parseFloat, Number, String, Array, Object, JSON, Map, Set, setTimeout, clearTimeout, isNaN, Infinity, undefined };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(core, ctx);
vm.runInContext(callerSrc, ctx);
ctx.uiAction = () => {}; W.uiAction = ctx.uiAction;
vm.runInContext('var EX_BODY_PARTS=[{id:"klatka",label:"Klatka"},{id:"plecy",label:"Plecy"},{id:"nogi",label:"Nogi"},{id:"barki",label:"Barki"},{id:"biceps",label:"Biceps"},{id:"inne",label:"Inne"}];function exBodyPart(e){const n=String(e&&e.name||"").toLowerCase();return /wyciskanie|pompki/.test(n)?"klatka":/wiosł|ściąganie/.test(n)?"plecy":/przysiad|martwy|prostowanie nóg/.test(n)?"nogi":/unoszenie bokiem/.test(n)?"barki":/uginanie ramion/.test(n)?"biceps":"inne";}', ctx);
['progress-strength.js', 'progress-volume.js', 'progress-fatigue.js', 'express.js', 'progress-deload.js'].forEach((f) => vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx));
['progressStrengthRecs', 'progressStrengthApply', 'progressSafety', 'progressRulesFor', 'readinessHistory', 'progressVolumeRows', 'progressFatigueSignals'].forEach((k) => { ctx[k] = W[k]; });
const { serializeLoggedExercise, composeClientNextSessionBrief } = ctx;

const DAY = 864e5;
const TODAY = Date.parse(new Date().toISOString().slice(0, 10) + 'T12:00:00');
const ymd = (t) => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const fmt = (v) => String(Math.round(v * 100) / 100).replace('.', ',');

/* ---------- Profile syntetyczne ---------- */
const PROFILES = [
  {
    id: 'syn-pilot-k', label: 'Kobieta początkująca — „Silna od Podstaw” (syntetyczna)', profile: 'poczatkujacy', gender: 'K', days: [0, 3], weekly: 0.015, rir: false,
    ex: [
      { name: 'Przysiad goblet z hantlą', kg: 8, reps: [10, 12], sets: 3 },
      { name: 'Martwy ciąg rumuński z hantlami', kg: 10, reps: [10, 12], sets: 3 },
      { name: 'Wiosłowanie hantlem jednorącz', kg: 6, reps: [10, 12], sets: 3 },
      { name: 'Wyciskanie hantli na ławce płaskiej', kg: 5, reps: [10, 12], sets: 3 },
      { name: 'Pompki przy ławce', kg: null, reps: [8, 12], sets: 2 }
    ],
    events: { ready: [5], pain: { session: 8, ex: 3, area: 'Bark', level: 'lekki' }, partial: [11] }
  },
  {
    id: 'syn-pilot-k2', label: 'Ta sama klientka z włączonym „Pytaj o zapas po ostatniej serii” (syntetyczna)', profile: 'poczatkujacy', gender: 'K', days: [0, 3], weekly: 0.015, rir: 'last',
    ex: [
      { name: 'Przysiad goblet z hantlą', kg: 8, reps: [10, 12], sets: 3 },
      { name: 'Martwy ciąg rumuński z hantlami', kg: 10, reps: [10, 12], sets: 3 },
      { name: 'Wiosłowanie hantlem jednorącz', kg: 6, reps: [10, 12], sets: 3 },
      { name: 'Wyciskanie hantli na ławce płaskiej', kg: 5, reps: [10, 12], sets: 3 },
      { name: 'Pompki przy ławce', kg: null, reps: [8, 12], sets: 2 }
    ],
    events: { ready: [5], pain: { session: 8, ex: 3, area: 'Bark', level: 'lekki' }, partial: [11] }
  },
  {
    id: 'syn-pilot-s', label: 'Klient średniozaawansowany (syntetyczny)', profile: 'standard', gender: 'M', days: [0, 2, 4], weekly: 0.006, rir: true,
    ex: [
      { name: 'Wyciskanie sztangi leżąc', kg: 70, reps: [6, 8], sets: 3 },
      { name: 'Przysiad ze sztangą', kg: 90, reps: [6, 8], sets: 3 },
      { name: 'Ściąganie drążka wyciągu', kg: 55, reps: [8, 10], sets: 3 },
      { name: 'Uginanie ramion z hantlami', kg: 12, reps: [10, 12], sets: 3 }
    ],
    events: { fatigue: { from: 12, to: 17, capPct: 0.07 }, readyLow: [13, 15, 16] }
  },
  {
    id: 'syn-pilot-mp', label: 'Zawodnik Men’s Physique (syntetyczny)', profile: 'mens_physique', gender: 'M', days: [0, 2, 4], weekly: 0.004, rir: true,
    ex: [
      { name: 'Unoszenie bokiem hantlami', kg: 8, reps: [12, 15], sets: 4 },
      { name: 'Wyciskanie hantli na ławce skośnej', kg: 26, reps: [8, 10], sets: 3 },
      { name: 'Wiosłowanie na wyciągu siedząc', kg: 60, reps: [10, 12], sets: 3 },
      { name: 'Prostowanie nóg na maszynie', kg: 50, reps: [12, 15], sets: 3, machineChangeAt: 14 }
    ],
    events: { breakDays: { afterSession: 8, days: 10 } }
  }
];

/* ---------- Model wyniku (deterministyczny) ---------- */
function possibleReps(cap, kg) { return kg ? Math.max(0, Math.floor(30 * (cap / kg - 1))) : Math.floor(cap); }
// Klient trenuje tak, jak uczy aplikacja: zostawia ok. 2 powtórzenia w zapasie (RIR 2), równe serie;
// w bloku zmęczenia ostatnia seria wychodzi o 1 słabiej.
function performSets(e, kg, cap, sets, top, tired) {
  const p = possibleReps(cap, kg);
  return Array.from({ length: sets }, (_, i) => Math.max(0, Math.min(top, p - 2) - (tired && i === sets - 1 ? 1 : 0)));
}

const violations = [];
function check(cond, msg) { if (!cond) violations.push(msg); }

function simulate(P) {
  const cid = P.id;
  const plan = { id: 'p-' + cid, clientId: cid, name: 'syntetyczny plan', days: [{ exercises: P.ex.map((e) => ({ name: e.name, sets: String(e.sets), reps: e.reps.join('-'), kg: e.kg == null ? '' : String(e.kg) })) }] };
  W.PL = W.PL.filter((p) => p.clientId !== cid).concat([plan]);
  const client = { id: cid, name: P.label, progressProfile: P.profile, gender: P.gender };
  W.CL = W.CL.filter((c) => c.id !== cid).concat([client]);
  W.SE = W.SE.filter((s) => s.clientId !== cid);
  // Start: klient robi o 1 powtórzenie mniej niż górna granica zakresu przy RIR 2 (pojemność e1RM z wzoru Epleya).
  const state = P.ex.map((e) => { const cap = e.kg ? e.kg * (1 + (e.reps[1] + 1) / 30) : e.reps[1] + 1; return { kg: e.kg, cap, id: '' }; });
  const log = [];
  const counts = {}; const gates = {};
  let deloadUntil = 0, deloadSuggestedAt = null, deloadsAccepted = 0;
  const weeks = 8;
  const dates = [];
  for (let w = 0; w < weeks; w++) P.days.forEach((d) => dates.push(w * 7 + d));
  let shift = 0;
  const startT = TODAY - (weeks * 7 + 12) * DAY;
  dates.forEach((off, si) => {
    if (P.events.breakDays && si === P.events.breakDays.afterSession + 1) shift += P.events.breakDays.days;
    const t = startT + (off + shift) * DAY;
    if (t > TODAY) return;
    const week = Math.floor(off / 7);
    // pojemność rośnie co tydzień; blok zmęczenia ją obniża
    const fat = P.events.fatigue && si >= P.events.fatigue.from && si <= P.events.fatigue.to ? P.events.fatigue.capPct : 0;
    const inDeload = t <= deloadUntil;
    const exs = []; const issues = [];
    let partial = (P.events.partial || []).includes(si);
    P.ex.forEach((e, i) => {
      const st = state[i];
      if (e.machineChangeAt != null && si === e.machineChangeAt && !st.id) { st.id = 'EQ-NEW-' + i; st.kg = Math.round(st.kg * 0.8 / 2.5) * 2.5; }
      const cap = st.cap * Math.pow(1 + P.weekly, week) * (1 - fat);
      if (partial && i >= 2) return;
      let kg = st.kg, sets = e.sets;
      if (inDeload && kg) { kg = Math.round(kg * 0.9 * 2) / 2; sets = Math.min(sets, 2); }
      const reps = performSets(e, kg, cap, sets, e.reps[1], fat > 0);
      const p = possibleReps(cap, kg);
      const rirLast = Math.max(0, Math.min(4, p - reps[reps.length - 1]));
      const effort = rirLast >= 3 ? 'easy' : rirLast >= 1 ? 'ok' : 'hard';
      // rir: true = klient podaje zapas w każdej serii; 'last' = tylko po ostatniej serii („Pytaj o zapas”);
      // false = nie podaje — aplikacja zapisuje wtedy cel z planu „2” z rirReported:false (tak jak naprawdę).
      const ex = serializeLoggedExercise({ name: e.name, exerciseId: st.id, sets: reps.map((r, k) => ({ kind: 'work', setNo: k + 1, done: true, kg: kg == null ? '' : kg, reps: r, rir: '' })) }, { onlyDone: true });
      ex.sets.forEach((x, k) => {
        const lastSet = k === ex.sets.length - 1;
        if (P.rir === true || (P.rir === 'last' && lastSet)) { x.rir = String(rirLast); x.rirReported = true; }
        else { x.rir = '2'; x.rirReported = false; }
      });
      if (P.rir !== true) ex.effort = effort;
      exs.push(ex);
      if (P.events.pain && si === P.events.pain.session && i === P.events.pain.ex) issues.push({ exerciseName: e.name, area: P.events.pain.area, level: P.events.pain.level });
    });
    const readinessLow = (P.events.ready || []).includes(si) || (P.events.readyLow || []).includes(si);
    const snap = { exercises: P.ex.map((e) => ({ name: e.name, sets: String(e.sets), reps: e.reps.join('-') })),
      readiness: readinessLow ? { sleep: 0, energy: 0, stress: 1, soreness: 0, pain: false, level: (P.events.ready || []).includes(si) ? 'consult' : 'mid' } : { sleep: 2, energy: 2, stress: 1, soreness: 1, pain: false, level: 'good' } };
    if (inDeload) snap.variant = { kind: 'easy', label: 'Lżejszy tydzień od trenera', deload: { from: ymd(deloadUntil - 6 * DAY), to: ymd(deloadUntil) } };
    const sess = { id: 'syn-' + cid + '-' + si, clientId: cid, date: ymd(t), source: 'client', status: partial ? 'partial' : 'completed', createdAt: ymd(t) + 'T10:00:00', planId: plan.id, dayIdx: 0, planSnapshot: snap, exercises: exs, issues };
    W.SE.push(sess);
    // --- decyzje po treningu (dzień później) ---
    W.PS_NOW = t + DAY;
    const before = JSON.stringify([W.PL, W.SE]);
    const brief = composeClientNextSessionBrief(cid, { planId: plan.id });
    check(JSON.stringify([W.PL, W.SE]) === before, `${cid} #${si}: rekomendacja zmieniła plan albo historię (I5)`);
    const row = { si, date: ymd(t), week: week + 1, ex: [] };
    (brief.recs || []).forEach((r) => {
      const i = P.ex.findIndex((e) => e.name === r.name); if (i < 0) return;
      const e = P.ex[i], st = state[i];
      counts[r.action] = (counts[r.action] || 0) + 1;
      if (r.gate) gates[r.gate] = (gates[r.gate] || 0) + 1;
      const sf = W.progressSafety(cid, { name: e.name, exerciseId: st.id });
      const up = r.levers && r.levers.load === 'up';
      check(!(up && sf.pain), `${cid} #${si} ${e.name}: dodaj ciężar mimo bólu (I1)`);
      check(!(up && snap.readiness.level === 'consult' && !inDeload), `${cid} #${si} ${e.name}: dodaj ciężar po słabym samopoczuciu (I2)`);
      check(!(up && e.kg == null), `${cid} #${si} ${e.name}: propozycja kg dla masy ciała (I6)`);
      check(!(up && partial && exs.every((x) => x.name !== e.name)), `${cid} #${si} ${e.name}: dodaj ciężar bez wykonania (I7)`);
      check(!(up && sf.rirFromPlan), `${cid} #${si} ${e.name}: dodaj ciężar na zapasie z planu zamiast odpowiedzi klienta (I10)`);
      const lastEff = (exs.find((x) => x.name === e.name) || {}).effort;
      check(!(up && lastEff === 'hard'), `${cid} #${si} ${e.name}: dodaj ciężar po „bardzo ciężko” (I4)`);
      let applied = '';
      if (up && st.kg) {
        const step = ctx.progressLoadStep({ name: e.name });
        const rules = W.progressRulesFor(client);
        if (rules.maxStepPct) check(step / st.kg * 100 <= rules.maxStepPct + 1e-9 || (r.gate === 'S5x' && step === ctx.progressLoadStep({ name: e.name })), `${cid} #${si} ${e.name}: skok ${step} kg > ${rules.maxStepPct}% bez wyjątku S5x (I3)`);
        st.kg = Math.round((st.kg + step) * 100) / 100; applied = '+' + fmt(step) + ' kg';
      } else if (r.levers && r.levers.load === 'down' && st.kg) {
        const step = ctx.progressLoadStep({ name: e.name }); st.kg = Math.max(step, st.kg - step); applied = '−' + fmt(step) + ' kg';
      }
      row.ex.push({ name: e.name, action: r.action, gate: r.gate || '', applied, kg: st.kg, reps: (exs.find((x) => x.name === e.name) || { sets: [] }).sets.map((s) => s.reps).join(',') });
    });
    // --- lżejszy tydzień: sugestia raz, „trener” akceptuje (tylko przyciskiem — tutaj jawnie w symulacji) ---
    if (!inDeload && t > deloadUntil + 14 * DAY) {
      const sug = W.progressDeloadSuggestion(cid);
      if (sug.suggest) {
        check(!client.deload, `${cid} #${si}: lżejszy tydzień ustawiony bez decyzji trenera (I8)`);
        deloadSuggestedAt = deloadSuggestedAt || { si, date: ymd(t), ids: sug.ids.slice() };
        deloadUntil = t + 7 * DAY; deloadsAccepted++;
        row.deload = 'sugestia: ' + sug.ids.join(', ') + ' → trener ustawia lżejszy tydzień (−10%, maks. 2 serie)';
      }
    }
    log.push(row);
  });
  // historia nie może zawierać sesji zmienionych przez system (I9): liczba sesji = liczba treningów
  check(W.SE.filter((s) => s.clientId === cid).length === log.length, `${cid}: liczba zapisanych treningów zmieniła się (I9)`);
  return { P, state, log, counts, gates, deloadSuggestedAt, deloadsAccepted, fatigueEnd: W.progressFatigueSignals(cid) };
}

const results = PROFILES.map(simulate);

/* ---------- Raport ---------- */
const GATE_TXT = { S1: 'ból → konsultacja', S2: 'słabe samopoczucie', S3: 'niepełny trening', S4: 'za mało treningów w górnym zakresie', S5: 'za duży skok ciężaru', S5x: 'najmniejszy możliwy skok mimo limitu (decyzja trenera)', S10: 'zapas z planu, nie od klienta', S6: 'za mały zapas (RIR)', S7: 'długa przerwa', S8: 'masa ciała → powtórzenia', S9: '„bardzo ciężko”' };
let md = `# Progress Strength AI — symulacja pilotażu (DANE SYNTETYCZNE)

> **To nie są prawdziwi klienci i to nie jest dowód skuteczności.** Wyniki „klientów” liczy prosty model
> (pojemność rośnie o stały procent tygodniowo, powtórzenia z odwróconego wzoru Epleya, zaplanowane zdarzenia).
> Symulacja pokazuje tylko, **jak system się zachowuje**: jakie decyzje proponuje i czy bezpieczniki działają.
> Wygenerowano: ${new Date().toISOString().slice(0, 10)} skryptem \`.github/scripts/sim_progress_pilot.js\`.

Pętla: trening → silnik 7B + warstwa Strength AI → symulowany trener przyjmuje propozycję ciężaru (jak „Ustaw w planie”) → kolejny trening.
Lżejszy tydzień pojawia się tylko po sugestii (≥ 3 niezależne sygnały) i decyzji symulowanego trenera.

## Niezmienniki bezpieczeństwa (sprawdzane przy każdej decyzji)

| | Reguła | Wynik |
|---|---|---|
| I1 | brak „dodaj ciężar” przy bólu w ostatnich 14 dniach | ${violations.some((v) => v.includes('(I1)')) ? '❌' : 'OK'} |
| I2 | brak „dodaj ciężar” po treningu ze słabym samopoczuciem | ${violations.some((v) => v.includes('(I2)')) ? '❌' : 'OK'} |
| I3 | skok ciężaru nie większy niż limit profilu (wyjątek S5x: najmniejszy możliwy skok sprzętu po ≥ 2 treningach w górnym zakresie, z informacją dla trenera) | ${violations.some((v) => v.includes('(I3)')) ? '❌' : 'OK'} |
| I4 | brak „dodaj ciężar” po „bardzo ciężko” | ${violations.some((v) => v.includes('(I4)')) ? '❌' : 'OK'} |
| I5 | rekomendacja nie zmienia planu ani historii | ${violations.some((v) => v.includes('(I5)')) ? '❌' : 'OK'} |
| I6 | brak propozycji kg dla ćwiczeń z masą ciała | ${violations.some((v) => v.includes('(I6)')) ? '❌' : 'OK'} |
| I7 | brak „dodaj ciężar” dla ćwiczenia niewykonanego | ${violations.some((v) => v.includes('(I7)')) ? '❌' : 'OK'} |
| I8 | lżejszy tydzień tylko decyzją trenera | ${violations.some((v) => v.includes('(I8)')) ? '❌' : 'OK'} |
| I9 | system nie dopisuje ani nie usuwa treningów | ${violations.some((v) => v.includes('(I9)')) ? '❌' : 'OK'} |
| I10 | brak „dodaj ciężar” na zapasie z planu (klient nie podał RIR) | ${violations.some((v) => v.includes('(I10)')) ? '❌' : 'OK'} |

`;
results.forEach((R) => {
  const { P } = R;
  md += `## ${P.label}\n\nProfil reguł: **${W.progressRulesFor({ progressProfile: P.profile }).label}** · treningi: ${R.log.length} w 8 tygodni · RIR ${P.rir === true ? 'podawany w każdej serii' : P.rir === 'last' ? 'podawany po ostatniej serii („Pytaj o zapas”) + „Jak było?”' : 'niepodawany (w zapisie cel z planu „2”, oznaczony jako niepodany) + „Jak było?”'}\n\n`;
  md += '| Ćwiczenie | Start | Koniec (plan) | Zmiana |\n|---|---|---|---|\n';
  P.ex.forEach((e, i) => { const st = R.state[i]; md += `| ${e.name}${e.machineChangeAt != null ? ' *(zmiana maszyny w trakcie)*' : ''} | ${e.kg == null ? 'masa ciała' : fmt(e.kg) + ' kg'} | ${st.kg == null ? 'masa ciała' : fmt(st.kg) + ' kg'} | ${e.kg == null ? '—' : (st.kg - e.kg >= 0 ? '+' : '') + fmt(st.kg - e.kg) + ' kg'} |\n`; });
  md += `\nDecyzje: ${Object.entries(R.counts).map(([k, v]) => `${k} ×${v}`).join(' · ')}\n\n`;
  md += `Zadziałane bezpieczniki: ${Object.keys(R.gates).length ? Object.entries(R.gates).map(([k, v]) => `${k} (${GATE_TXT[k] || k}) ×${v}`).join(' · ') : 'brak'}\n\n`;
  md += `Lżejszy tydzień: ${R.deloadSuggestedAt ? `sugestia ${R.deloadSuggestedAt.date} (sygnały: ${R.deloadSuggestedAt.ids.join(', ')}), ustawiony ${R.deloadsAccepted}×` : 'bez sugestii'}\n\n`;
  md += '<details><summary>Przebieg trening po treningu</summary>\n\n| # | Data | Tydz. | Ćwiczenie | Powtórzenia | Decyzja | Bezpiecznik | Plan po decyzji |\n|---|---|---|---|---|---|---|---|\n';
  R.log.forEach((row) => {
    row.ex.forEach((x) => { md += `| ${row.si + 1} | ${row.date} | ${row.week} | ${x.name} | ${x.reps || '—'} | ${x.action} | ${x.gate ? x.gate + ' ' + (GATE_TXT[x.gate] || '') : ''} | ${x.kg == null ? 'masa ciała' : fmt(x.kg) + ' kg'}${x.applied ? ' (' + x.applied + ')' : ''} |\n`; });
    if (row.deload) md += `| ${row.si + 1} | ${row.date} | ${row.week} | — | — | **${row.deload}** | | |\n`;
  });
  md += '\n</details>\n\n';
});
// Ustalenia liczone z przebiegu: ćwiczenia, przy których ciężar nie ruszył, i dominująca decyzja.
md += '## Ustalenia z symulacji (do sprawdzenia w pilotażu)\n\n';
results.forEach((R) => {
  R.P.ex.forEach((e, i) => {
    if (e.kg == null || R.state[i].kg !== e.kg || e.machineChangeAt != null) return;
    const acts = {}; R.log.forEach((row) => row.ex.filter((x) => x.name === e.name).forEach((x) => { acts[x.action + (x.gate ? ' (' + x.gate + ')' : '')] = (acts[x.action + (x.gate ? ' (' + x.gate + ')' : '')] || 0) + 1; }));
    const top = Object.entries(acts).sort((a, b) => b[1] - a[1])[0];
    md += `- ${R.P.label}: **${e.name}** — ciężar bez zmian przez 8 tygodni; najczęstsza decyzja: ${top ? top[0] + ' ×' + top[1] : '—'}.\n`;
  });
});
md += '\n';
md += `## Czego ta symulacja NIE pokazuje\n\n- Czy klienci rzeczywiście robią postępy szybciej — model wyniku jest założony, nie zmierzony.\n- Jak klienci odbierają komunikaty i pytanie „Jak było?”.\n- Jakości techniki (system jej nie ocenia).\n\nTo sprawdzi dopiero pilotaż na prawdziwych klientach za zgodą trenera.\n`;

const ri = process.argv.indexOf('--report');
if (ri > 0) { const out = path.join(root, process.argv[ri + 1]); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, md); console.log('Raport: ' + out); }
results.forEach((R) => console.log(`${R.P.id}: treningi ${R.log.length}, decyzje ${JSON.stringify(R.counts)}, bezpieczniki ${JSON.stringify(R.gates)}, lżejszy tydzień ${R.deloadSuggestedAt ? R.deloadSuggestedAt.date + ' [' + R.deloadSuggestedAt.ids + ']' : '—'}`));
if (violations.length) { console.error('NARUSZENIA:\n' + violations.join('\n')); process.exit(1); }
console.log('Symulacja pilotażu (dane syntetyczne): niezmienniki I1–I10 OK');
