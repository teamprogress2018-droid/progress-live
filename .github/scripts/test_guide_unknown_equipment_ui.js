#!/usr/bin/env node
'use strict';
/** TEST: maszyna przed serią 1 przy face pullu (linka z rozgałęzieniem), krok „Znajdź sprzęt” przy nieznanej nazwie i lista braków dla trenera. */
const { chromium } = require('playwright');
let failed = 0;
const ok = (n, c, x) => { if (c) console.log('OK   ' + n); else { failed++; console.error('FAIL ' + n + (x ? ' — ' + x : '')); } };
const URL = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080') + '/index.html?nocache=guide-unknown';
const FP = 'Face pull na wyciągu (linka z rozgałęzieniem)';
async function start(p, name, o = {}) {
  await p.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
  await p.goto(URL, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(500);
  await p.evaluate(({ name, o }) => {
    try { localStorage.clear(); } catch (e) {}
    window._uid = 'cs-client'; window._trainerId = 'cs-trainer'; window._clientId = 'c1'; window._clientAppMode = true;
    window.tenantSessionGeneration = 1; window._tenantDataReady = true; window._db = { fixture: 'x' }; window.notify = () => {};
    window._doc = (_d, col, id) => ({ col, id }); window._getDoc = async () => ({ exists: () => false, data: () => null }); window.persistById = async (c, x) => x;
    window.CL = [{ id: 'c1', trainerId: 'cs-trainer', name: 'Anna Testowa', gender: 'K', status: 'active', preferredWeekdays: [new Date().getDay()], appMode: o.mode || 'simple', appModeAt: '2026-12-01T00:00:00.000Z' }];
    if (o.guideMode) CL[0].guideMode = o.guideMode;
    window.PL = [{ id: 'p1', clientId: 'c1', trainerId: 'cs-trainer', name: 'Test', weekKeys: ['w1'], currentWeek: 'w1', startDate: todayYmd(), days: [{ day: 'Dzień 1', exercises: [{ name, sets: '3', reps: '14-15', kg: '25', rest: '60s' }] }] }];
    window.SE = []; window.TASKS = []; window.PACKAGES = []; window.MSGS = { c1: [] }; window.METRIC_ENTRIES = [];
    window.SETTINGS = { profile: { name: 'Trener' }, brand: {}, clientApp: { visibleSections: {} }, contact: {} };
    if (window.pvSaveSettings) pvSaveSettings({ enabled: false });
    enterClientLiveShell(); csStart('p1', 0);
  }, { name, o });
  await p.waitForTimeout(300); await p.evaluate(() => { if (window._cw && _cw.phase === 'warmup') cwBegin(); }); await p.waitForTimeout(400);
}
const step = (p) => p.evaluate(() => (document.querySelector('[data-pg-step]') || { getAttribute: () => '' }).getAttribute('data-pg-step'));
const txt = (p) => p.evaluate(() => document.querySelector('#clive-player-inner').innerText);
const next = async (p) => { await p.click('[data-pg-primary]'); await p.waitForTimeout(250); };
(async () => {
  const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  const p = await c.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  const shot = async (n) => { if (process.env.SHOTS) { await p.waitForTimeout(500); await p.screenshot({ path: process.env.SHOTS + '/' + n + '.png' }); } };

  await start(p, FP);
  ok('face pull: przed serią 1 krok „Znajdź tę maszynę” z grafiką bramy', (await step(p)) === 'find' && /Znajdź tę maszynę/.test(await txt(p)) && !!(await p.$('.pg-media img[src*="EQ006"]')), await txt(p)); await shot('1-maszyna');
  await next(p); ok('face pull: ustawienie maszyny', (await step(p)) === 'setup'); await shot('2-ustawienie');
  await next(p); ok('face pull: ruch', (await step(p)) === 'technique'); await shot('3-ruch');
  await next(p);
  // Zdjęcie z sieci albo zapisana grafika START / KONIEC — zależnie od połączenia; ważne, że miejsce na obraz nie jest puste.
  const pic = await p.waitForFunction(() => [...document.querySelectorAll('#clive-player-inner .cs-s-media img')].some((i) => i.naturalWidth > 0), null, { timeout: 15000 }).then(() => true, () => false);
  ok('face pull: potem zwykły ekran serii z obrazem ruchu', (await step(p)) === '' && /Seria 1 z 3/.test(await txt(p)) && pic, await txt(p)); await shot('4-seria');

  // Trening ciemny od kroków po serie i przerwę; po wyjściu wraca jasny motyw; własny wybór „jasny” zostaje.
  const theme = () => p.evaluate(() => document.documentElement.getAttribute('data-theme'));
  ok('seria: ciemny ekran', (await theme()) === 'dark');
  await p.click('[data-cs-primary="save"]'); await p.waitForTimeout(500); ok('przerwa: ciemny ekran', (await theme()) === 'dark'); await shot('6-przerwa');
  await p.evaluate(() => applyBrandTheme()); ok('odświeżenie marki w trakcie treningu nie rozjaśnia ekranu', (await theme()) === 'dark');
  await p.evaluate(() => cwClose(true)); await p.waitForTimeout(200); ok('po wyjściu wraca jasny motyw i nic nie zapisano jako wybór klienta', (await theme()) === 'light' && !(await p.evaluate(() => csThemeChoice()))); await shot('7-po-wyjsciu');
  await p.evaluate(() => { csThemeSet('light'); csStart('p1', 0); }); await p.waitForTimeout(300); ok('klient, który sam wybrał jasny, ma jasny trening', (await theme()) === 'light');
  await p.evaluate(() => { cwClose(true); csThemeSet('dark'); csStart('p1', 0); }); await p.waitForTimeout(200); await p.evaluate(() => cwClose(true)); await p.waitForTimeout(200); ok('wybór „ciemny” zostaje po treningu', (await theme()) === 'dark');

  // Biblioteka trenera ma przy face pullu animację z hantlami: nigdzie jej nie pokazujemy, a właściwe materiały działają.
  const bad = await (async () => { await p.evaluate(() => {
    const f = 'https://firebasestorage.googleapis.com/v0/b/x/o/'; const k = 'ściąganie do twarzy (face pull)';
    window.EX_GIF_REMOTE = { [k]: f + '0a9e95d9c8fb2aedd0f59dcde70df6a98de2d3a9ca9998e3f486648f576c8997.gif?alt=media' };
    window.EX_PREVIEW_REMOTE = { [k]: f + 'card-previews%2Fsciaganie-do-twarzy-face-pull-mvjhirjl-100-card.webp?alt=media' };
    csStart('p1', 0); const cw = window._cw; if (cw && cw.phase === 'warmup') cwBegin(); cw.pg = { 0: 'done' }; cw.exercises[0].sets.forEach((s) => { s.done = false; }); cw.phase = 'exercise'; cwRender(); });
    await p.waitForTimeout(400);
    return p.evaluate((FP) => { const lib = 'Ściąganie do twarzy (face pull)'; const im = document.querySelector('#clive-player-inner .cs-s-media img');
      const mapped = mapPlanExercisesForClient([{ name: FP, sets: '3', reps: '14' }], 'c1', PL[0], PL[0].days[0])[0] || {};
      const photo = exThumbUrl(lib);
      const good = 'https://firebasestorage.googleapis.com/v0/b/x/o/nowy-face-pull.webp?alt=media'; const urls = [FP, lib].flatMap((n) => [exThumbUrl(n), exGifUrl(n), assignedExVideoUrl(n), exGifMapLookup(n)]).concat(mapped.gif, mapped.video).map((x) => String(x || ''));
      window.EX_PREVIEW_REMOTE = { 'ściąganie do twarzy (face pull)': good }; const swapped = exThumbUrl(lib) === good;
      return { im: im ? im.getAttribute('src') : '', urls, swapped, photo }; }, FP); })();
  ok('face pull: w serii nasza grafika START / KONIEC', /EX-FACE-PULL-pair/.test(bad.im), bad.im);
  ok('face pull: animacja z hantlami nigdzie nie wraca', !bad.urls.some((u) => /0a9e95d9|mvjhirjl/.test(u)) && bad.urls.some((u) => /Cable%20Face%20Pull/.test(u)), JSON.stringify(bad.urls));
  ok('face pull: nowe zdjęcie z zestawu 92 nie jest zasłonięte', /progress-photos\/face-pull-rope/.test(bad.photo), bad.photo);
  ok('face pull: nowy plik wgrany w bibliotece działa', bad.swapped); await shot('8-face-pull');
  await p.evaluate(() => cwClose(true));

  const U = 'Przyciąganie Zupełnie Nowe na wyciągu';
  await start(p, U); let t = await txt(p);
  ok('nieznany wyciąg: krok „Znajdź sprzęt” bez cudzej grafiki', (await step(p)) === 'find' && /Znajdź sprzęt/.test(t) && /Poszukaj wyciągu/.test(t) && !(await p.$('.pg-media img')), t); await shot('5-nieznane');
  await next(p); ok('nieznany wyciąg: ustawienie', (await step(p)) === 'setup');
  await next(p); ok('nieznany wyciąg: bez pustego kroku techniki, od razu seria 1', (await step(p)) === '' && /Seria 1 z 3/.test(await txt(p)));

  for (const n of ['Zupełnie Nowe Uginanie hantlami', 'Nowe Wyciskanie sztangi', 'Nowe ćwiczenie', 'Wyciąganie nogi leżąc']) { await start(p, n); ok('bez dodatkowego kroku: ' + n, (await step(p)) === '', await txt(p)); }
  await start(p, U, { guideMode: 'self' }); ok('prowadzenie „Samodzielnie”: bez kroków', (await step(p)) === '');
  await start(p, U, { mode: 'full' }); ok('wygląd Pełny: bez nowego kroku', (await step(p)) === ''); ok('wygląd Pełny: motyw bez zmian', (await theme()) === 'light');

  const gaps = await p.evaluate(({ FP, U }) => pgPlanGaps({ days: [{ exercises: [FP, U, U, 'Wyciskanie hantli', 'Wyciskanie nogami', 'Nowe na maszynie'].map((name) => ({ name, sets: '3', reps: '10' })) }] }), { FP, U });
  ok('lista dla trenera: tylko ćwiczenia bez grafiki maszyny, bez powtórzeń', JSON.stringify(gaps) === JSON.stringify([U, 'Nowe na maszynie']), JSON.stringify(gaps));
  const card = await p.evaluate((U) => { window._clientAppMode = false; PL[0].days[0].exercises = [{ name: U, sets: '3', reps: '10' }]; let h = document.getElementById('cp-body'); if (!h) { h = document.createElement('div'); h.id = 'cp-body'; document.body.appendChild(h); } renderCPPlan(CL[0]); renderCPPlan(CL[0]); return { n: document.querySelectorAll('#pg-gaps').length, t: (document.getElementById('pg-gaps') || {}).textContent || '' }; }, U);
  ok('karta w profilu klienta → Plan (raz)', card.n === 1 && card.t.includes(U), JSON.stringify(card));
  ok('bez błędów JS', !errs.length, errs.join(' | '));
  await b.close(); if (failed) { console.error('Razem błędów: ' + failed); process.exit(1); } console.log('OK test_guide_unknown_equipment_ui');
})().catch((e) => { console.error(e); process.exit(1); });
