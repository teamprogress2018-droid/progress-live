#!/usr/bin/env node
'use strict';
/**
 * Poprawki po audycie aplikacji klienta (30.11.2026), Chromium, ATRAPA danych w pamięci strony:
 * 1) duża czcionka / powiększenie: pola Ciężar | Powtórzenia nad „Zapisz serię” (podgląd filmu zwija się),
 * 2) krok ciężaru wg sprzętu (hantle 1 kg do 10 kg, potem 2 kg; sztanga 2,5 kg),
 * 3) propozycja ciężaru wyższa niż ostatnio jest nazwana wprost („Ostatnio … · dziś …”),
 * 4) „Zamień ćwiczenie” także bez zamienników trenera (Baza Progress, ten sam ruch) + informacja dla trenera,
 * 5) Technika: „Jak wykonać” na wierzchu, a przy braku opisu — uczciwy komunikat.
 */
const { chromium } = require('playwright');

let failed = 0;
function ok(name, cond, extra) {
  if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; }
  else console.log('OK   ' + name);
}
const URL = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080') + '/index.html?today=d&nocache=audit-fixes';

async function boot(page, o) {
  await page.goto(URL, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(400);
  await page.evaluate((o) => {
    try { localStorage.clear(); sessionStorage.clear(); } catch (e) {}
    window._uid = 'af-client'; window._trainerId = 'af-trainer'; window._clientId = 'c1'; window._clientAppMode = true;
    window.tenantSessionGeneration = 1; window._tenantDataReady = true; window._db = { fixture: 'audit-fixes' };
    window._notes = []; window.notify = (m) => window._notes.push(String(m));
    const fs = {}; window.__fs = fs;
    window._doc = (_db, col, id) => ({ col, id });
    window._getDoc = async (ref) => { const d = fs[ref.col + '/' + ref.id]; return { exists: () => !!d, data: () => d && JSON.parse(JSON.stringify(d)) }; };
    window.persistById = async (col, obj) => { const c = JSON.parse(JSON.stringify(obj)); delete c._fbId; fs[col + '/' + obj.id] = c; return obj; };
    const d = (n) => { const x = new Date(todayYmd() + 'T12:00:00'); x.setDate(x.getDate() - n); return x.toISOString().slice(0, 10); };
    window.CL = [{ id: 'c1', trainerId: 'af-trainer', name: 'Halina Test', status: 'active', preferredWeekdays: [new Date().getDay()] }];
    window.PL = [{ id: 'p1', clientId: 'c1', trainerId: 'af-trainer', name: 'Plan', weekKeys: ['w1'], currentWeek: 'w1', startDate: d(30),
      days: [{ day: 'Dzień A', exercises: o.exercises }] }];
    window.SE = (o.history || []).map((h, i) => ({ id: 'h' + i, clientId: 'c1', trainerId: 'af-trainer', planId: 'p1', dayIdx: 0, source: 'client', status: 'completed', date: d(8 + i * 3), type: 'Dzień A',
      exercises: h.map((e) => ({ name: e.name, loadUnit: 'kg', sets: [0, 1, 2].map(() => ({ kg: e.kg, reps: e.reps })) })) }));
    window.TASKS = []; window.PACKAGES = []; window.MSGS = { c1: [] }; window.METRIC_ENTRIES = [];
    window.SETTINGS = { profile: { name: 'Piotr' }, brand: {}, clientApp: { visibleSections: {} }, contact: {} };
    enterClientLiveShell();
  }, o);
  await page.waitForSelector('.cs-today');
  if (o.zoom) await page.evaluate((z) => { document.body.style.zoom = String(z); }, o.zoom);
  await page.tap('.cs-today .cs-btn-primary');
  await page.waitForTimeout(400);
  await page.evaluate(() => { if (window._cw && window._cw.phase === 'warmup') cwBegin(); });
  await page.waitForSelector('[data-cs-field="kg"]');
  await page.waitForTimeout(200);
}
const fieldsAboveSave = (page) => page.evaluate(() => {
  const box = document.querySelector('[data-cs-box="kg"]').getBoundingClientRect();
  const reps = document.querySelector('[data-cs-box="reps"]').getBoundingClientRect();
  const foot = document.querySelector('.cs-ex-foot').getBoundingClientRect();
  return { ok: box.bottom <= foot.top && reps.bottom <= foot.top && box.top >= 0, kgBottom: Math.round(box.bottom), footTop: Math.round(foot.top), tight: document.getElementById('clive-player-inner').classList.contains('cs-ex-tight') };
});
const sheetText = (page) => page.evaluate(() => { const s = document.querySelector('.cs-sheet-wrap'); return s ? s.innerText : ''; });

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const ex = (name, kg, extra) => Object.assign({ name, sets: '3', reps: '10', kg: String(kg), rest: '60s' }, extra || {});

  // ---------- 1. Duża czcionka / powiększenie ----------
  for (const [w, h, z] of [[360, 740, 1.25], [390, 844, 1.3], [375, 667, 1.15], [390, 844, 1]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage(); page.setDefaultTimeout(15000);
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
    await page.goto(URL, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(500);
    await boot(page, { exercises: [ex('Przysiad Goblet', 12), ex('Wyciskanie hantli leżąc', 10)], zoom: z });
    const f = await fieldsAboveSave(page);
    ok(`${w}×${h}, powiększenie ${z}: pola wyniku nad „Zapisz serię”`, f.ok, JSON.stringify(f));
    if (z === 1 && h >= 844) ok('zwykła czcionka 390×844: duży podgląd filmu zostaje', !f.tight, JSON.stringify(f));
    if (z === 1.3) {
      await page.tap('.cs-ex-foot [data-cs-primary="save"]'); await page.waitForTimeout(150);
      await page.evaluate(() => { if (window._cwRestTimer) { clearInterval(window._cwRestTimer); window._cwRestTimer = null; } cwSkipRest(); });
      await page.waitForTimeout(250);
      const f2 = await fieldsAboveSave(page);
      ok('po zapisie serii i przerwie pola dalej widoczne (powiększenie 1,3)', f2.ok, JSON.stringify(f2));
    }
    await ctx.close();
  }

  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
  await page.goto(URL, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(500);

  // ---------- 2. Krok ciężaru wg sprzętu ----------
  await boot(page, { exercises: [ex('Przysiad Goblet', 9), ex('Przysiad ze sztangą', 60), ex('Wyciskanie hantli leżąc', 12)] });
  const kgVal = () => page.$eval('[data-cs-field="kg"]', (e) => e.value);
  const plus = '[data-cs-box="kg"] .cs-step:last-child', minus = '[data-cs-box="kg"] .cs-step:first-child';
  const seq = [];
  for (let i = 0; i < 3; i++) { await page.tap(plus); seq.push(await kgVal()); }
  ok('hantle (goblet): 9 → 10 → 12 → 14 kg (nie 11,5 / 14,5)', seq.join('|') === '10|12|14', seq.join('|'));
  await page.tap(minus); await page.tap(minus); await page.tap(minus);
  ok('hantle w dół: 14 → 12 → 10 → 9 kg', await kgVal() === '9', await kgVal());
  await page.evaluate(() => { window._cw.exIdx = 1; window._cw.showRirQ = true; cwRender(); }); await page.waitForTimeout(100);
  await page.tap(plus);
  ok('sztanga: 60 → 62,5 kg', await kgVal() === '62,5', await kgVal());
  const lbl = await page.$eval(plus, (e) => e.getAttribute('aria-label'));
  ok('etykieta przycisku mówi o prawdziwym kroku', /Ciężar więcej o 2,5/.test(lbl), lbl);
  await page.evaluate(() => { window._cw.exIdx = 2; cwRender(); }); await page.waitForTimeout(100);
  await page.tap(plus);
  ok('hantle 12 kg → 14 kg', await kgVal() === '14', await kgVal());

  // ---------- 3. Propozycja ciężaru nazwana wprost ----------
  await boot(page, { exercises: [ex('Przysiad Goblet', 12), ex('Wyciskanie hantli leżąc', 10, { reps: '8-12' })],
    history: [[{ name: 'Przysiad Goblet', kg: 12, reps: 10 }, { name: 'Wyciskanie hantli leżąc', kg: 10, reps: 9 }]] });
  const st = await page.evaluate(() => { window._cw.showRirQ = true; cwRender(); return 0; }).then(() => page.evaluate(() => ({ kg: document.querySelector('[data-cs-field="kg"]').value, line: (document.querySelector('[data-cs-target]') || {}).textContent || '', label: document.getElementById('cs-result-h').textContent })));
  const num = parseFloat(String(st.kg).replace(',', '.'));
  if (num > 12) {
    ok('wyższy ciężar niż ostatnio: „Ostatnio: 12 kg × 10 | Sugestia: 14 kg …” na ekranie', /Ostatnio: 12 kg × 10/.test(st.line) && new RegExp('Sugestia: ' + st.kg + ' kg').test(st.line), JSON.stringify(st));
    ok('podpis nie mówi „wpisane jak w planie”', !/jak w planie/.test(st.label) && /sugestia na dziś/.test(st.label), st.label);
  } else {
    ok('bez progresji ciężaru linia nie udaje progresji', !/dziś \d/.test(st.line), JSON.stringify(st));
  }
  await page.evaluate(() => { window._cw.exIdx = 1; cwRender(); }); await page.waitForTimeout(100);
  const st2 = await page.evaluate(() => ({ kg: document.querySelector('[data-cs-field="kg"]').value, reps: document.querySelector('[data-cs-field="reps"]').value, line: (document.querySelector('[data-cs-target]') || {}).textContent || '' }));
  if (st2.kg === '10' && st2.reps === '10') ok('progresja powtórzeń: „Ostatnio: 10 kg × 9 | Sugestia: 10 kg × 10”', /Ostatnio: 10 kg × 9/.test(st2.line) && /Sugestia: 10 kg × 10/.test(st2.line), JSON.stringify(st2));
  else ok('progresja powtórzeń: linia zgodna z polami', !st2.line || st2.line.includes(st2.kg), JSON.stringify(st2));
  await boot(page, { exercises: [ex('Przysiad Goblet', 12)] });
  ok('bez historii: brak „Ostatnio”, tylko sugestia z planu (w „Szczegółach serii”)', await page.evaluate(() => { window._cw.showRirQ = true; cwRender(); return true; }) && await page.evaluate(() => !document.querySelector('[data-cs-last]') && /Sugestia: 12 kg/.test((document.querySelector('[data-cs-target]') || {}).textContent || '')));

  // ---------- 4. Zamiana ćwiczenia bez zamienników trenera ----------
  await boot(page, { exercises: [ex('Przysiad Goblet', 12), ex('Wyciskanie hantli leżąc', 10), ex('Ściąganie drążka wyciąg', 30)] });
  await page.evaluate(() => { window._cw.exIdx = 2; cwRender(); }); await page.waitForTimeout(100);
  await page.tap('[data-cs-help]'); await page.waitForTimeout(200);
  let t = await sheetText(page);
  ok('„Pomoc i opcje” ma „Zamień ćwiczenie” bez zamienników trenera', /Zamień ćwiczenie/.test(t), t.slice(0, 300));
  await page.locator('.cs-sheet-wrap button', { hasText: 'Zamień ćwiczenie' }).tap(); await page.waitForTimeout(200);
  t = await sheetText(page);
  const opts = await page.$$eval('.cs-swap-opt', (b) => b.map((x) => (x.querySelector('.cs-swap-t b') || x).textContent.replace('↻', '').trim()));
  ok('propozycje z Bazy Progress (1–3), z opisem źródła', opts.length >= 1 && opts.length <= 3 && /Bazy Progress/.test(t), JSON.stringify(opts) + ' ' + t.slice(0, 200));
  ok('propozycje bez ćwiczeń z dzisiejszego treningu', !opts.some((o) => /Przysiad Goblet|Wyciskanie hantli leżąc|Ściąganie drążka wyciąg$/.test(o)), JSON.stringify(opts));
  ok('propozycje to przyciąganie (plecy)', opts.every((o) => /wios|ściąg|podciąg|face pull|przyci/i.test(o)), JSON.stringify(opts));
  await page.locator('.cs-swap-opt').first().tap(); await page.waitForTimeout(250);
  const after = await page.evaluate(() => { const e = window._cw.exercises[2]; return { name: e.name, planned: e.plannedName, src: e.swapSource }; });
  ok('zamiana wykonana i oznaczona jako propozycja z Bazy', after.name === opts[0] && after.planned === 'Ściąganie drążka wyciąg' && after.src === 'base', JSON.stringify(after));
  // Progress Swap: zamiennik bez historii nie dostaje ciężaru z oryginału; zapis bez ciężaru jest wstrzymany.
  const sw = await page.evaluate(() => { const e = window._cw.exercises[2]; return { kg: e.sets.filter((x) => !x.done).map((x) => x.kg), need: !!e.kgNeeded, orig: (e._planSets || []).map((x) => x.kg) }; });
  ok('zamiennik bez historii: puste pole ciężaru, nic nie skopiowane z oryginału', sw.need && sw.kg.every((k) => !String(k || '').trim()) && sw.orig.some((k) => String(k || '').trim()), JSON.stringify(sw));
  await page.evaluate(() => { window._cw.exIdx = 2; cwRender(); }); await page.waitForTimeout(150);
  ok('ekran ćwiczenia prosi o dobranie ciężaru', await page.evaluate(() => !!document.querySelector('[data-cs-kg-new]')));
  await page.evaluate(() => { const i = window._cw.exercises[2].sets.findIndex((x) => !x.done); window._cw.exercises[2].sets[i].reps = '10'; window._cw._tapLockUntil = 0; cwCheckSet(i); });
  ok('zapis bez ciężaru wstrzymany z komunikatem', await page.evaluate(() => !window._cw.exercises[2].sets.some((x) => x.done) && /Wpisz ciężar/.test((document.getElementById('cs-set-err') || {}).textContent || '')));
  await page.tap('[data-cs-help]'); await page.waitForTimeout(150);
  await page.locator('.cs-sheet-wrap button', { hasText: 'Zamień ćwiczenie' }).tap(); await page.waitForTimeout(150);
  const back = await page.$$eval('.cs-swap-opt', (b) => b.map((x) => (x.querySelector('.cs-swap-t b') || x).textContent.replace('↻', '').trim()));
  ok('po zamianie można wrócić do ćwiczenia z planu', back[0] === 'Ściąganie drążka wyciąg', JSON.stringify(back));
  await page.locator('.cs-swap-opt').first().tap(); await page.waitForTimeout(150);
  ok('powrót do ćwiczenia z planu działa', await page.evaluate(() => window._cw.exercises[2].name === 'Ściąganie drążka wyciąg'));
  ok('powrót do planu przywraca ciężar z planu', await page.evaluate(() => { const e = window._cw.exercises[2]; return !e.kgNeeded && e.sets.filter((x) => !x.done).every((x, i) => String(x.kg) === String((e._planSets[e.sets.indexOf(x)] || {}).kg)); }));
  await page.evaluate((n) => cwSwapEx(n), opts[0]); await page.waitForTimeout(100);
  const notice = await page.evaluate(() => csTrainerNoticeText(window._cw));
  ok('trener dostaje „Zamiana: … → … (propozycja z Bazy Progress)”', new RegExp('Zamiana: Ściąganie drążka wyciąg → ' + opts[0].replace(/[()]/g, '.') + ' \\(propozycja z Bazy Progress\\)').test(notice), notice);
  ok('nie da się podstawić dowolnej nazwy', await page.evaluate(() => { const n = window._cw.exercises[2].name; cwSwapEx('Coś zmyślonego'); return window._cw.exercises[2].name === n; }));
  // Zamienniki trenera mają pierwszeństwo
  await boot(page, { exercises: [ex('Przysiad Goblet', 12), ex('Wyciskanie hantli leżąc', 10, { alt: 'Pompki, Wyciskanie sztangi leżąc' })] });
  await page.evaluate(() => { window._cw.exIdx = 1; cwOpenSheet('swap'); }); await page.waitForTimeout(150);
  t = await sheetText(page);
  const own = await page.$$eval('.cs-swap-opt', (b) => b.map((x) => (x.querySelector('.cs-swap-t b') || x).textContent.replace('↻', '').trim()));
  ok('z zamiennikami trenera: tylko jego lista i dawny opis', own.join('|') === 'Pompki|Wyciskanie sztangi leżąc' && /trener zatwierdził/.test(t), JSON.stringify(own));
  await page.evaluate(() => cwSheetClose());

  // ---------- 5. Technika ----------
  await boot(page, { exercises: [ex('Przysiad Goblet', 12), ex('Ćwiczenie spoza biblioteki XYZ', 10)] });
  await page.evaluate(() => cwOpenSheet('tech')); await page.waitForTimeout(200);
  let tech = await page.evaluate(() => { const h = document.querySelector('[data-cs-tech-how]'); const d = document.querySelector('[data-cs-mm-more], [data-cs-mm]'); return { how: h ? h.innerText : '', howOpen: !!(h && !h.closest('details')), mm: d ? d.innerText : '' }; });
  ok('Technika: „Jak wykonać” z biblioteki na wierzchu (nie w zwiniętych mięśniach)', /Jak wykonać/.test(tech.how) && /Hantel trzymaj przy klatce/.test(tech.how) && tech.howOpen, JSON.stringify(tech));
  ok('opis nie powtarza się w sekcji mięśni', !/Hantel trzymaj przy klatce/.test(tech.mm), tech.mm.slice(0, 200));
  await page.evaluate(() => { cwSheetClose(); window._cw.exIdx = 1; cwRender(); cwOpenSheet('tech'); }); await page.waitForTimeout(200);
  t = await sheetText(page);
  ok('ćwiczenie bez opisu: uczciwy komunikat o braku opisu albo materiału', /Trener nie dodał jeszcze opisu|Brak materiału instruktażowego/.test(t), t.slice(0, 300));
  await page.evaluate(() => cwSheetClose());

  ok('bez błędów JS', errors.length === 0, errors.join(' | '));
  await browser.close();
  if (failed) { console.error(failed + ' test(s) failed'); process.exit(1); }
  console.log('All audit-fix UI tests passed');
})().catch((e) => { console.error(e); process.exit(1); });
