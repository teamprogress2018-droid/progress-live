#!/usr/bin/env node
'use strict';
/**
 * Progress Tree & Forest (progress-tree.js) — telefon, atrapa danych:
 * - Postępy: karta „Twoja regularność” na górze (drzewo, treningi, regularność %, pasek do etapu, cel tygodnia), bez osobnej
 *   karty celu (bez dublowania), kalendarz nazwany „Kalendarz treningów”;
 * - 4 profile klientów: początkujący (1 trening), średniozaawansowany (18), senior (duża czcionka 200%), powrót po przerwie
 *   (stare treningi + przerwa ustawiona przez trenera) — czytelność, brak przewijania w poziomie, cele ≥ 44 px;
 * - po treningu: ekran „Zapisano” z rosnącym drzewem, animacja tylko bez ograniczenia ruchu, węzeł przeżywa odświeżenie;
 * - szybkość: wyrenderowanie karty 100× < 1,5 s (starsze telefony), drzewo w SVG bez obrazków.
 */
const { chromium } = require('playwright');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const BASE = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080') + '/index.html?today=d&nocache=ptree';

(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const errors = [];
  const open = async (vp, opts) => {
    const ctx = await browser.newContext({ viewport: vp, isMobile: true, hasTouch: true, reducedMotion: opts && opts.reduced ? 'reduce' : 'no-preference' });
    const page = await ctx.newPage();
    // Stały dzień (środa w południe): scenariusze zależą od dnia tygodnia — w sobotę cel tygodnia bywał już „osiągnięty”
    // i karta liczyła bieżący tydzień, a dzień wolny zmieniał kolejność kart. Zegary (setTimeout) działają normalnie.
    await page.clock.setFixedTime(new Date(process.env.TEST_NOW || '2026-12-09T12:00:00'));
    await page.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(500);
    return page;
  };
  const boot = (page, opts) => page.evaluate((opts) => {
    window._uid = 'cs-client'; window._trainerId = 'cs-trainer'; window._clientId = 'c1'; window._clientAppMode = true;
    window.tenantSessionGeneration = 1; window._tenantDataReady = true; window._db = {}; window.notify = () => {};
    window.persistById = async (c, o) => o; try { sessionStorage.clear(); localStorage.clear(); } catch (e) {}
    const d = (n) => { const x = new Date(todayYmd() + 'T12:00:00'); x.setDate(x.getDate() - n); return x.toISOString().slice(0, 10); };
    window.CL = [{ id: 'c1', trainerId: 'cs-trainer', name: 'Anna Nowak', status: 'active', preferredWeekdays: [1, 3, 5], breaks: opts.breaks ? [{ from: d(2), to: d(-5), reason: 'choroba' }] : [] }];
    window.PL = [{ id: 'p1', clientId: 'c1', trainerId: 'cs-trainer', name: 'Plan', weekKeys: ['w1'], currentWeek: 'w1', startDate: d(400),
      days: [{ day: 'A', exercises: [{ name: 'Przysiad', sets: '3', reps: '8' }] }, { day: 'B', exercises: [{ name: 'Wiosłowanie', sets: '3', reps: '10' }] }, { day: 'C', exercises: [{ name: 'Pompki', sets: '3', reps: '10' }] }] }];
    const offs = opts.offsets || [];
    window.SE = offs.map((n, i) => ({ id: 's' + i, clientId: 'c1', source: 'client', status: 'completed', date: d(n), type: 'Trening A', exercises: [{ name: 'Przysiad', loadUnit: 'kg', sets: [{ kg: 40, reps: 8 }] }] }));
    window.METRIC_ENTRIES = []; window.TASKS = []; window.PACKAGES = []; window.MSGS = { c1: [] };
    window.SETTINGS = { profile: { name: 'Trener' }, brand: {}, clientApp: { visibleSections: {} }, contact: {} };
    enterClientLiveShell(); setClientLiveScreen('progress');
  }, opts);
  const card = (page) => page.evaluate(() => {
    const el = document.querySelector('[data-pt-card]');
    const small = [...document.querySelectorAll('.cpg button, .cpg summary')].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 44).map((b) => b.innerText.trim());
    return el ? { txt: el.innerText, stage: el.dataset.ptStage, top: el.getBoundingClientRect().top, svg: !!el.querySelector('svg.pt-svg[role="img"]'), img: el.querySelectorAll('img').length,
      goalCards: document.querySelectorAll('.cpg-goal').length, cal: (document.querySelector('[data-cpg-calendar] .cpg-h') || {}).textContent || '', h: Math.round(el.getBoundingClientRect().height),
      over: document.documentElement.scrollWidth > innerWidth, small, fontPx: parseFloat(getComputedStyle(el.querySelector('.pt-next-txt')).fontSize) } : null;
  });
  const days = (n, start) => Array.from({ length: n }, (_, i) => (start || 1) + i * 2);

  // 1. Początkujący: 1 trening wczoraj — kiełek.
  let page = await open({ width: 390, height: 844 });
  await boot(page, { offsets: [1] });
  await page.waitForTimeout(200);
  let c = await card(page);
  ok('początkujący: karta na górze Postępów, kiełek, „Jeszcze 4 treningi…”', c && c.stage === 'sprout' && /Kiełek/.test(c.txt) && /Jeszcze 4 treningi do kolejnego etapu!/.test(c.txt) && /1 ukończony trening/.test(c.txt) && c.top < 260, c && c.txt.slice(0, 300));
  ok('początkujący: realizacja planu „—” w pierwszym tygodniu (bez 0%)', /Realizacja planu: —/.test(c.txt) && !/\b0%/.test(c.txt), c.txt);
  ok('kompaktowa karta: ≤ 460 px wysokości (bez pustego nieba)', c.h <= 460, String(c.h));
  ok('bez dublowania: bez starej karty celu, kalendarz w statystykach', c.goalCards === 0 && /Kalendarz treningów/.test(c.cal), JSON.stringify({ g: c.goalCards, cal: c.cal }));
  ok('grafika SVG z opisem dla czytnika, bez obrazków', c.svg && c.img === 0);

  // 2. Średniozaawansowany: 18 treningów — młode drzewko, 18/25.
  await boot(page, { offsets: days(18) });
  await page.waitForTimeout(200);
  c = await card(page);
  ok('średniozaawansowany: młode drzewko, 18/25, „Jeszcze 7 treningów…”', c.stage === 'young' && /18\/25/.test(c.txt) && /Jeszcze 7 treningów do kolejnego etapu/.test(c.txt) && /18 ukończonych treningów/.test(c.txt), c.txt);
  ok('realizacja planu w % z okresem', /\d+% realizacji planu/.test(c.txt) && /ostatni(e)?[^\n]*tydz|ostatnie \d tygodnie/.test(c.txt), c.txt);
  ok('cele dotykowe ≥ 44 px, bez przewijania w poziomie', !c.small.length && !c.over, JSON.stringify(c));
  await page.tap('[data-pt-more] summary');
  await page.waitForTimeout(150);
  const hist = await page.evaluate(() => document.querySelector('[data-pt-more]').innerText);
  ok('Twoja droga: etapy drzewa z datami, następny z postępem, dalsze „przed Tobą”', /Kiełek/.test(hist) && /Młode drzewko/.test(hist) && /18 z 25/.test(hist) && /przed Tobą/.test(hist), hist);

  // Szybkość renderu (starsze telefony): 100 kart < 1,5 s.
  const ms = await page.evaluate(() => { const c = window.CL[0]; const t = performance.now(); for (let i = 0; i < 100; i++) ptCardHTML(c); return performance.now() - t; });
  ok('wydajność: 100× karta < 1500 ms', ms < 1500, ms.toFixed(0) + ' ms');

  // 3. Senior: duża czcionka (200%), wąski ekran 320 px.
  await page.close();
  page = await open({ width: 320, height: 640 });
  await page.addStyleTag({ content: 'html{font-size:200% !important}' }).catch(() => {});
  await boot(page, { offsets: days(52) });
  await page.waitForTimeout(200);
  c = await card(page);
  ok('senior: dojrzałe drzewo, duży tekst, bez przewijania w poziomie', c.stage === 'mature' && c.fontPx >= 28 && !c.over, JSON.stringify({ s: c.stage, f: c.fontPx, o: c.over }));

  // 4. Powrót po przerwie: 30 starych treningów sprzed pół roku + przerwa teraz.
  await page.close();
  page = await open({ width: 390, height: 844 });
  await boot(page, { offsets: days(30, 180), breaks: true });
  await page.waitForTimeout(200);
  c = await card(page);
  ok('powrót po przerwie: drzewo zostaje (30 → rozwinięte), „odpoczywa”, bez powodu przerwy', c.stage === 'grown' && /odpoczywa/.test(c.txt) && /Nic nie tracisz/.test(c.txt) && !/choroba/i.test(c.txt), c.txt);

  // 5. Po treningu: ekran „Zapisano” z drzewem; 25. trening = nowy etap.
  await boot(page, { offsets: days(24, 2) });
  const done = await page.evaluate(async () => {
    const d = new Date(todayYmd() + 'T12:00:00').toISOString().slice(0, 10);
    window.SE.push({ id: 'now', clientId: 'c1', source: 'client', status: 'completed', date: d, exercises: [] });
    csDoneOpen({ sessionId: 'now', dayName: 'Trening A', exercises: [], syncState: 'synced', elapsed: 1800 }, new Promise((r) => setTimeout(() => r('sent'), 300)));
    const first = document.querySelector('[data-pt-done]');
    const anim = !!document.querySelector('[data-pt-done] .pt-svg.is-anim .pt-new');
    const flash = !!document.querySelector('[data-pt-done] .pt-flash');
    await new Promise((r) => setTimeout(r, 500));
    const after = document.querySelector('[data-pt-done]');
    return { txt: after ? after.innerText : '', anim, flash, same: first === after, status: document.querySelector('[data-cs-done-notice]').dataset.csDoneNotice };
  });
  ok('po treningu: „Nowy etap: Rozwinięte drzewo!”', /Nowy etap: Rozwinięte drzewo!/.test(done.txt), done.txt);
  ok('animacja wzrostu z nowymi elementami i błyskiem etapu', done.anim && done.flash, JSON.stringify(done));
  ok('animacja nie urywa się przy odświeżeniu ekranu (ten sam węzeł)', done.same && done.status === 'sent', JSON.stringify(done));
  await page.evaluate(() => csDoneClose());
  await page.close();

  // 6. Ograniczenie ruchu: bez animacji.
  page = await open({ width: 390, height: 844 }, { reduced: true });
  await boot(page, { offsets: days(5, 2) });
  const red = await page.evaluate(() => {
    window.SE.push({ id: 'now', clientId: 'c1', source: 'client', status: 'completed', date: todayYmd(), exercises: [] });
    csDoneOpen({ sessionId: 'now', dayName: 'Trening A', exercises: [], syncState: 'synced', elapsed: 600 }, Promise.resolve('sent'));
    const el = document.querySelector('[data-pt-done]');
    return { anim: !!el.querySelector('.pt-svg.is-anim'), txt: el.innerText };
  });
  ok('prefers-reduced-motion: drzewo bez animacji, komunikat zostaje', !red.anim && /drzewo|krok|systematyczność|lata/i.test(red.txt), JSON.stringify(red));
  await page.close();

  ok('bez błędów JS', !errors.length, errors.join(' | '));
  await browser.close();
  if (failed) { console.error(failed + ' failed'); process.exit(1); }
  console.log('Progress Tree UI — OK');
})();
