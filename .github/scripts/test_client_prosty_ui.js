#!/usr/bin/env node
'use strict';
/**
 * Tryb prosty aplikacji klienta (client-prosty.js / client-prosty.css) — makiety Piotra 8.12, dla początkujących.
 * Tylko klient z client.appMode = 'simple'; klient bez tego pola widzi pełną (dotychczasową) aplikację.
 *  Dzisiaj: „Cześć, Natalia”, karta „Trening na dziś” (N min · K ćwiczeń), „Zacznij trening”, „Napisz do Piotra”.
 *  Ćwiczenie: „Ćwiczenie 1 z 5”, nazwa, „Seria 1 z 3”, „Plan trenera: 6 kg × 10”, wpisane pola z ołówkiem, „Zapisz serię”.
 *  Przerwa: „Przerwa”, „Zapisano serię · 7,5 kg × 8”, kółko, „Wstrzymaj” (czas stoi) / „Wznów”, „+15 s”,
 *    „Następna seria · Seria 2 z 3 · 6 kg × 10”, „Jestem gotowa”, dotknięcie „Zapisano serię” (poprawka i powrót do przerwy).
 *  Plan: „Mój plan”, „Silna od podstaw”, „Tydzień 2 z 12”, „Zrobione” / „Następny”, „Zobacz trening”.
 *  Postępy: „k z n treningów w tym tygodniu” + drzewo; „Historia treningów” i „Pomiary” → pełne Postępy z „‹ Postępy”.
 *  Trener: spotkanie, „Napisz do Piotra”, „Pakiet i płatności”, „Więcej opcji”.
 *  Koniec: „Świetna robota, Natalia!”, „Zobacz postępy” / „Wróć do Dzisiaj” (także bez internetu).
 *  Trener: karta „Wygląd aplikacji klienta” w profilu → Plan zapisuje client.appMode.
 * Ekrany 390 × 844 i 360 × 640 z tekstem 125% i ciemnym motywem. Zrzuty: PROSTY_SHOTS (domyślnie /tmp/prosty-shots).
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const URL = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080') + '/index.html?nocache=prosty';
const SHOTS = process.env.PROSTY_SHOTS || '/tmp/prosty-shots';
fs.mkdirSync(SHOTS, { recursive: true });

async function boot(page, o) {
  o = o || {};
  await page.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  await page.evaluate((o) => {
    try { localStorage.clear(); sessionStorage.clear(); } catch (e) {}
    if (o.theme) localStorage.setItem('pl_client_theme_v1:c1', o.theme);
    if (o.fontScale) document.documentElement.style.fontSize = (16 * o.fontScale) + 'px';
    window._uid = 'u1'; window._trainerId = 't1'; window._clientId = 'c1'; window._clientAppMode = true;
    window.tenantSessionGeneration = 1; window._tenantDataReady = true; window._db = { fixture: 'prosty' };
    window._notes = []; window.notify = (m) => window._notes.push(m);
    const fsx = {}; window.__fs = fsx; window.__offline = false;
    window._doc = (_db, col, id) => ({ col, id });
    window._getDoc = async (ref) => {
      if (window.__offline) { const e = new Error('unavailable'); e.code = 'unavailable'; throw e; }
      const d = fsx[ref.col + '/' + ref.id];
      return { exists: () => !!d, data: () => d && JSON.parse(JSON.stringify(d)) };
    };
    window.persistById = async (col, obj) => {
      if (window.__offline) return null;
      const c = JSON.parse(JSON.stringify(obj)); delete c._fbId; fsx[col + '/' + obj.id] = c; return obj;
    };
    const t = todayYmd();
    const back = (k) => { const x = new Date(t + 'T12:00:00'); x.setDate(x.getDate() - k); return x.toISOString().slice(0, 10); };
    const wd = new Date().getDay();
    window.CL = [{ id: 'c1', trainerId: 't1', name: 'Natalia Nowak', status: 'active', preferredWeekdays: [wd],
      appMode: o.full ? undefined : 'simple', finishMsg: { text: 'Brawo za konsekwencję. Jutro regeneracja.' } }];
    const ex = (n, kg) => ({ name: n, sets: '3', reps: '10', kg: String(kg), rest: '45s' });
    window.PL = [{ id: 'p1', clientId: 'c1', trainerId: 't1', name: 'Silna od podstaw', weekKeys: Array.from({ length: 12 }, (_, i) => 'w' + (i + 1)), currentWeek: 'w2', startDate: back(30),
      days: [{ day: 'Trening A', exercises: [ex('Przysiad do ławki', 6), ex('Wiosłowanie hantlą', 8), ex('Wyciskanie hantli leżąc', 6), ex('Most biodrowy', 10), ex('Deska', 0)] }] }];
    window.SE = [1, 2].map((k) => ({ id: 'h' + k, clientId: 'c1', trainerId: 't1', source: 'client', status: 'completed', date: back(7 * k + 1), planId: 'p1', dayIdx: 0,
      exercises: [{ name: 'Przysiad do ławki', loadUnit: 'kg', sets: [{ kg: 6, reps: 10, done: true }, { kg: 6, reps: 10, done: true }, { kg: 6, reps: 10, done: true }] }] }));
    window.MSGS = { c1: [] };
    window.TASKS = [{ id: 'k1', clientId: 'c1', trainerId: 't1', title: 'Spacer 20 minut', type: 'habit', status: 'open', createdAt: back(3) }];
    window.PACKAGES = [{ id: 'pk1', clientId: 'c1', trainerId: 't1', title: '8 treningów', price: 800, sessions: 8, sessionsUsed: 0, payStatus: 'pending', status: 'active', paymentRequestedAt: new Date().toISOString() }];
    window.METRIC_ENTRIES = [];
    window.SETTINGS = { profile: { name: 'Piotr Kowalski' }, brand: {}, clientApp: { visibleSections: {} }, contact: {} };
    if (typeof applyBrandTheme === 'function') applyBrandTheme(window.SETTINGS);
    enterClientLiveShell(); setClientLiveScreen('home');
  }, o);
  await page.waitForTimeout(300);
}
const small = (page, sel) => page.evaluate((sel) => [...document.querySelectorAll(sel)].filter((b) => b.offsetParent && (b.getBoundingClientRect().height < 44 || b.getBoundingClientRect().width < 44))
  .map((b) => (b.getAttribute('aria-label') || b.className || b.tagName) + ':' + Math.round(b.getBoundingClientRect().width) + 'x' + Math.round(b.getBoundingClientRect().height)), sel);
const shot = async (page, name) => { await page.screenshot({ path: path.join(SHOTS, name + '.png') }); const b = await page.screenshot({ type: 'jpeg', quality: 70 }); console.log('SHOT64 ' + name + ' ' + b.toString('base64')); };
const txt = (page, sel) => page.evaluate((sel) => { const e = document.querySelector(sel); return e ? e.innerText : ''; }, sel);
const navLabels = (page) => page.evaluate(() => [...document.querySelectorAll('#clive-nav .clive-nav-btn')].map((b) => b.innerText.replace(/,\s*nowe/, '').trim()).join('|'));
const noOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const ctxFor = (vp) => browser.newContext({ viewport: vp, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });

  /* ═════════ Pełna aplikacja bez zmian, gdy trener nie wybrał trybu prostego ═════════ */
  let ctx = await ctxFor({ width: 390, height: 844 });
  let page = await ctx.newPage(); page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => errors.push(e.message)); page.on('dialog', (d) => d.dismiss());
  await boot(page, { full: true });
  ok('pełna: brak ekranów trybu prostego', !(await page.$('[data-cs-simple]')));
  ok('pełna: dotychczasowy pasek (bez „Trener” jako 4. pozycji prostej)', (await navLabels(page)) !== 'Dzisiaj|Plan|Postępy|Trener', await navLabels(page));
  await ctx.close();

  /* ═════════ Tryb prosty — 390 × 844 ═════════ */
  ctx = await ctxFor({ width: 390, height: 844 });
  page = await ctx.newPage(); page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => errors.push(e.message)); page.on('dialog', (d) => d.dismiss());
  await boot(page);
  let t = await txt(page, '.cs-s-today');
  ok('Dzisiaj: „Cześć, Natalia”', /Cześć, Natalia/.test(t), t.slice(0, 80));
  ok('Dzisiaj: „Trening na dziś” · min · 5 ćwiczeń', /Trening na dziś/.test(t) && /\d+ min · 5 ćwiczeń/.test(t), t);
  ok('Dzisiaj: „Zacznij trening” i „Napisz do Piotra”', /Zacznij trening/.test(t) && /Napisz do Piotra/.test(t));
  ok('Dzisiaj: bez płatności, kafelków i zadań', !/opłac|Pakiet|Spacer/.test(t) && !(await page.$('.cs-s-today .cs-dtiles, .cs-s-today [data-cs-pay-row]')));
  ok('pasek: Dzisiaj · Plan · Postępy · Trener', (await navLabels(page)) === 'Dzisiaj|Plan|Postępy|Trener', await navLabels(page));
  ok('Dzisiaj: cele ≥ 44 px, bez przewijania w poziomie', !(await small(page, '.cs-s-today button, #clive-nav .clive-nav-btn')).length && await noOverflow(page), JSON.stringify(await small(page, '.cs-s-today button')));
  await shot(page, 'prosty_1_dzisiaj');

  // Plan
  await page.click('#clive-bn-plan'); await page.waitForTimeout(200);
  t = await txt(page, '.cs-s-plan');
  ok('Plan: „Mój plan”, „Silna od podstaw”, „Tydzień 2 z 12”', /Mój plan/.test(t) && /Silna od podstaw/.test(t) && /Tydzień 2 z 12/.test(t), t);
  ok('Plan: „Następny” / „Dzisiaj” i „Zobacz trening”', /(Następny|Dzisiaj)/.test(t) && /Zobacz trening/.test(t), t);
  ok('Plan: podświetlony tylko „Plan”', await page.evaluate(() => [...document.querySelectorAll('#clive-nav .clive-nav-btn.active')].map((b) => b.innerText.trim()).join() === 'Plan'));
  await shot(page, 'prosty_2_plan');
  await page.click('[data-cs-s-plan-open]'); await page.waitForTimeout(200);
  ok('Plan → „Zobacz trening”: lista ćwiczeń dnia', /Przysiad do ławki/.test(await txt(page, '#clive-screen-content')));

  // Postępy
  await page.click('#clive-bn-progress'); await page.waitForTimeout(200);
  t = await txt(page, '.cs-s-prog');
  ok('Postępy: „0 z 1 … w tym tygodniu” + drzewo', /\d+ z \d+/.test(t) && /w tym tygodniu/.test(t) && !!(await page.$('.cs-s-tree svg')), t);
  ok('Postępy: „Historia treningów” i „Pomiary”', /Historia treningów/.test(t) && /Pomiary/.test(t), t);
  await shot(page, 'prosty_3_postepy');
  await page.click('[data-cs-s-prog="history"]'); await page.waitForTimeout(250);
  ok('Historia: pełne Postępy z „‹ Postępy”', !!(await page.$('[data-cs-simple-sub="history"] [data-cs-s-back]')) && !!(await page.$('[data-cs-simple-sub="history"] .cpg-clean, [data-cs-simple-sub="history"] [data-cpg-more]')));
  await page.click('[data-cs-s-back]'); await page.waitForTimeout(200);
  ok('„‹ Postępy” wraca do prostych Postępów', !!(await page.$('.cs-s-prog')));

  // Trener
  await page.click('#clive-bn-trainer'); await page.waitForTimeout(200);
  t = await txt(page, '.cs-s-trainer');
  ok('Trener: „Napisz do Piotra” (główny), „Pakiet i płatności”, „Więcej opcji”', /Napisz do Piotra/.test(t) && /Pakiet i płatności/.test(t) && /Do opłacenia: 1/.test(t) && /Więcej opcji/.test(t), t);
  ok('Trener: „Na dziś od trenera” (zadanie)', /Na dziś od trenera/.test(t));
  await shot(page, 'prosty_4_trener');
  await page.click('[data-cs-s-pay]'); await page.waitForTimeout(200);
  ok('Pakiet i płatności: karta pakietu z „Zapłaciłem”', /Zapłaciłem/.test(await txt(page, '#clive-screen-content')));
  await page.click('[data-cs-s-back]'); await page.waitForTimeout(150);
  await page.click('[data-cs-s-tasks]'); await page.waitForTimeout(200);
  ok('Na dziś: zadanie trenera „Spacer 20 minut”', /Spacer 20 minut/.test(await txt(page, '#clive-screen-content')));
  await page.click('#clive-bn-home'); await page.waitForTimeout(200);

  /* ═════════ Ćwiczenie ═════════ */
  await page.click('[data-cs-s-start]');
  await page.waitForSelector('#clive-player-inner .cs-s-ex');
  await page.waitForTimeout(300);
  t = await txt(page, '#clive-player-inner');
  ok('ćwiczenie: „Ćwiczenie 1 z 5”, „Przysiad do ławki”, „Seria 1 z 3”', /Ćwiczenie 1 z 5/.test(t) && /Przysiad do ławki/.test(t) && /Seria 1 z 3/.test(t), t.slice(0, 200));
  const planM = t.match(/Plan trenera:\s*([\d,]+) kg × (\d+)/);
  ok('ćwiczenie: „Plan trenera: X kg × Y”', !!planM, t);
  let f = await page.evaluate(() => ({ kg: document.querySelector('[data-cs-field="kg"]').value, reps: document.querySelector('[data-cs-field="reps"]').value, pen: document.querySelectorAll('.cs-s-pen').length }));
  ok('ćwiczenie: pola wpisane z planu z ołówkiem', !!planM && f.kg === planM[1] && f.reps === planM[2] && f.pen === 2, JSON.stringify([f, planM && planM.slice(1)]));
  ok('ćwiczenie: jeden przycisk „Zapisz serię”', await page.evaluate(() => [...document.querySelectorAll('#clive-player-inner .cs-btn-primary')].filter((b) => b.offsetParent).map((b) => b.innerText.trim()).join('|') === 'Zapisz serię'));
  const fit = await page.evaluate(() => { const g = document.querySelector('.cs-s-grid').getBoundingClientRect(); const ft = document.querySelector('.cs-s-ex .cs-ex-foot').getBoundingClientRect(); return { g: g.bottom, f: ft.top, b: ft.bottom, vh: innerHeight }; });
  ok('ćwiczenie 390: pola i „Zapisz serię” bez przewijania', fit.g <= fit.f + 1 && fit.b <= fit.vh + 1, JSON.stringify(fit));
  ok('ćwiczenie: cele ≥ 44 px', !(await small(page, '.cs-s-ex button')).length, JSON.stringify(await small(page, '.cs-s-ex button')));
  await shot(page, 'prosty_5_cwiczenie');
  await page.fill('[data-cs-field="kg"]', '7,5');
  await page.fill('[data-cs-field="reps"]', '8');
  await page.click('[data-cs-primary="save"]');
  await page.waitForSelector('.cs-s-rest');
  await page.waitForTimeout(300);

  /* ═════════ Przerwa ═════════ */
  t = await txt(page, '.cs-s-rest');
  ok('przerwa: „Przerwa” i „Zapisano serię · 7,5 kg × 8”', /Przerwa/.test(t) && /Zapisano serię · 7,5 kg × 8/.test(t), t);
  ok('przerwa: „Następna seria · Seria 2 z 3 · X kg × Y”', /Następna seria/.test(t) && /Seria 2 z 3 · [\d,]+ kg × \d+/.test(t), t);
  ok('przerwa: „Wstrzymaj”, „+15 s”, „Jestem gotowa”, bez linku na dole', /Wstrzymaj/.test(t) && /\+15 s/.test(t) && /Jestem gotowa/.test(t) && !/Edytuj ostatnią serię/.test(t), t);
  ok('przerwa: cele ≥ 44 px', !(await small(page, '.cs-s-rest button')).length, JSON.stringify(await small(page, '.cs-s-rest button')));
  await shot(page, 'prosty_6_przerwa');
  await page.click('[data-cs-s-pause]'); await page.waitForTimeout(150);
  const p1 = await page.evaluate(() => ({ t: document.getElementById('cw-rest-num').textContent, pressed: document.querySelector('[data-cs-s-pause]').getAttribute('aria-pressed'), lbl: document.querySelector('[data-cs-s-pause]').innerText.trim() }));
  await page.waitForTimeout(2200);
  const p2 = await page.evaluate(() => document.getElementById('cw-rest-num').textContent);
  ok('„Wstrzymaj”: czas stoi, przycisk „Wznów”', p1.t === p2 && p1.pressed === 'true' && p1.lbl === 'Wznów', JSON.stringify([p1, p2]));
  await page.click('[data-cs-s-add]'); await page.waitForTimeout(100);
  const p3 = await page.evaluate(() => window._cw.restLeft);
  await page.click('[data-cs-s-pause]'); await page.waitForTimeout(2300);
  const p4 = await page.evaluate(() => ({ left: window._cw.restLeft, paused: !!window._cw.restPaused }));
  ok('„+15 s” w pauzie i „Wznów”: czas rośnie, potem znów leci', p3 > 0 && !p4.paused && p4.left < p3, JSON.stringify([p3, p4]));
  // Dotknięcie „Zapisano serię” → pola tej serii → „Zapisz poprawkę” → z powrotem przerwa.
  await page.click('[data-cs-s-editlast]'); await page.waitForTimeout(200);
  ok('dotknięcie „Zapisano serię”: „Poprawiasz serię 1 z 3” z wartościami 7,5 | 8', await page.evaluate(() => /Poprawiasz serię 1 z 3/.test(document.getElementById('clive-player-inner').innerText) && document.querySelector('[data-cs-field="kg"]').value === '7,5' && document.querySelector('[data-cs-field="reps"]').value === '8'));
  await page.fill('[data-cs-field="reps"]', '9');
  await page.click('[data-cs-primary="edit"]'); await page.waitForTimeout(250);
  ok('„Zapisz poprawkę”: wraca przerwa z „7,5 kg × 9”', /Zapisano serię · 7,5 kg × 9/.test(await txt(page, '.cs-s-rest')), await txt(page, '#clive-player-inner'));
  await page.click('[data-cs-s-ready]'); await page.waitForTimeout(500);
  t = await txt(page, '#clive-player-inner');
  ok('„Jestem gotowa”: seria 2 z 3', /Seria 2 z 3/.test(t) && !!(await page.$('.cs-s-ex')), t.slice(0, 200));
  ok('seria zapisana w telefonie (szkic)', await page.evaluate(() => { const d = cwReadLocal(); return !!(d && d.state && d.state.exercises[0].sets[0].done && String(d.state.exercises[0].sets[0].reps) === '9'); }));

  /* ═════════ Koniec treningu (bez internetu) ═════════ */
  await page.evaluate(() => {
    window.__offline = true;
    const cw = window._cw;
    if (window._cwRestTimer) { clearTimeout(window._cwRestTimer); window._cwRestTimer = null; }
    cw.restOnEx = false; cw.phase = 'exercise';
    cw.exercises.forEach((e, i) => e.sets.forEach((x, j) => { if (!(i === cw.exercises.length - 1 && j === e.sets.length - 1)) { x.done = true; if (!x.reps) x.reps = '10'; } }));
    cw.exIdx = cw.exercises.length - 1; cw._tapLockUntil = 0; cwRender();
  });
  await page.waitForTimeout(200);
  await page.click('[data-cs-primary="save"]'); await page.waitForTimeout(800);
  await page.evaluate(() => { window._cw._tapLockUntil = 0; });
  await page.click('[data-cs-primary="next"]');
  await page.waitForSelector('.cs-s-fin');
  t = await txt(page, '.cs-s-fin');
  ok('koniec: „Świetna robota, Natalia!”, czas, serie, rekordy, zdanie trenera', /Świetna robota, Natalia!/.test(t) && /min/.test(t) && /15\s*\n?\s*serii/.test(t) && /rekord/.test(t) && /Brawo za konsekwencję/.test(t), t);
  ok('koniec: rekord z porównania z historią (7,5 kg > 6 kg)', await page.evaluate(() => Number(document.querySelector('[data-cs-s-records]').getAttribute('data-cs-s-records')) >= 1));
  await shot(page, 'prosty_7_koniec');
  await page.click('[data-cs-s-home]'); await page.waitForTimeout(700);
  const after = await page.evaluate(() => ({ cw: !!window._cw, scr: window._clientLiveScreen, note: (window._notes || []).slice(-1)[0] || '' }));
  ok('„Wróć do Dzisiaj” bez internetu: zapisane w telefonie, ekran Dzisiaj', !after.cw && after.scr === 'home' && /zapisany/i.test(after.note), JSON.stringify(after));
  await ctx.close();

  /* ═════════ 360 × 640, tekst 125%, ciemny motyw ═════════ */
  ctx = await ctxFor({ width: 360, height: 640 });
  page = await ctx.newPage(); page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => errors.push(e.message)); page.on('dialog', (d) => d.dismiss());
  await boot(page, { fontScale: 1.25, theme: 'dark' });
  ok('360 / 125% / ciemny: Dzisiaj bez przewijania w poziomie', await noOverflow(page));
  await shot(page, 'prosty_8_dzisiaj_360_ciemny');
  await page.click('[data-cs-s-start]');
  await page.waitForSelector('#clive-player-inner .cs-s-ex');
  await page.waitForTimeout(400);
  const fit2 = await page.evaluate(() => { const ft = document.querySelector('.cs-s-ex .cs-ex-foot').getBoundingClientRect(); return { b: ft.bottom, vh: innerHeight }; });
  ok('360 / 125%: „Zapisz serię” w zasięgu i bez przewijania w poziomie', fit2.b <= fit2.vh + 1 && await noOverflow(page), JSON.stringify(fit2));
  await shot(page, 'prosty_9_cwiczenie_360_ciemny');
  await page.click('[data-cs-primary="save"]'); await page.waitForSelector('.cs-s-rest'); await page.waitForTimeout(200);
  ok('360 / 125%: przerwa bez przewijania w poziomie, „Jestem gotowa” w zasięgu', await noOverflow(page) && await page.evaluate(() => document.querySelector('[data-cs-s-ready]').getBoundingClientRect().bottom <= innerHeight + 1));
  await shot(page, 'prosty_10_przerwa_360_ciemny');
  await ctx.close();

  /* ═════════ Trener: wybór wyglądu w profilu klienta ═════════ */
  ctx = await ctxFor({ width: 1280, height: 900 });
  page = await ctx.newPage(); page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => errors.push(e.message));
  await boot(page, { full: true });
  const tr = await page.evaluate(async () => {
    const c = window.CL[0];
    const host = document.createElement('div'); host.id = 'cp-body'; document.body.appendChild(host);
    host.innerHTML = cgsTrainerCardHTML(c);
    const btn = host.querySelector('[data-act="cgs-mode"][data-mode="simple"]'); btn.click();
    await new Promise((r) => setTimeout(r, 300));
    return { mode: c.appMode, saved: (window.__fs['clients/c1'] || {}).appMode, checked: document.querySelector('[data-mode="simple"]').getAttribute('aria-checked') };
  });
  ok('trener: „Prosty” zapisuje client.appMode = simple', tr.mode === 'simple' && tr.saved === 'simple' && tr.checked === 'true', JSON.stringify(tr));
  await ctx.close();

  ok('bez błędów JS', !errors.length, errors.slice(0, 3).join(' | '));
  await browser.close();
  if (failed) { console.error(failed + ' failed'); process.exit(1); }
  console.log('All simple-mode client tests passed');
})().catch((e) => { console.error(e); process.exit(1); });
