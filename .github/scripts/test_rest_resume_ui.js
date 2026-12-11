#!/usr/bin/env node
'use strict';
/**
 * Przerwa po ponownym otwarciu aplikacji (Training Live 3.0, uzupełnienie): odświeżenie / zamknięcie w trakcie przerwy
 * → „Kontynuuj trening” wraca na ekran przerwy z pozostałym czasem (liczonym od jej końca), pauza zostaje pauzą,
 * przerwa, która już minęła, daje zwykły ekran serii; seria zapisana przed przerwą zostaje, bez nowej sesji.
 */
const { chromium } = require('playwright');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const URL = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080') + '/index.html?nocache=rest-resume';

async function boot(page, keep) {
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  await page.evaluate((keep) => {
    if (!keep) { try { localStorage.clear(); } catch (e) {} }
    window._uid = 'u1'; window._trainerId = 't1'; window._clientId = 'c1'; window._clientAppMode = true;
    window.tenantSessionGeneration = 1; window._tenantDataReady = true; window._db = { fixture: 'rest-resume' };
    window.notify = () => {};
    window._doc = (_d, c, i) => ({ c, i });
    window._getDoc = async () => ({ exists: () => false, data: () => null });
    window.persistById = async (c, o) => o;
    window.CL = [{ id: 'c1', trainerId: 't1', name: 'Anna Nowak', status: 'active', preferredWeekdays: [new Date().getDay()] }];
    window.PL = [{ id: 'p1', clientId: 'c1', trainerId: 't1', name: 'Full Body', weekKeys: ['w1'], currentWeek: 'w1', startDate: todayYmd(),
      days: [{ day: 'A', exercises: [{ name: 'Przysiad Goblet', sets: '3', reps: '10', kg: '8', rest: '90s' }, { name: 'Wiosłowanie hantlem', sets: '2', reps: '10', kg: '8', rest: '60s' }] }] }];
    window.SE = []; window.MSGS = { c1: [] }; window.TASKS = []; window.PACKAGES = []; window.METRIC_ENTRIES = [];
    window.SETTINGS = { profile: { name: 'Piotr' }, brand: {}, clientApp: { visibleSections: {} }, contact: {} };
    enterClientLiveShell();
  }, !!keep);
  await page.waitForSelector('.cs-today');
}
async function startAndSave(page) {
  await page.click('.cs-today .cs-btn-primary');
  for (let i = 0; i < 4 && !(await page.$('.cs-ex-foot [data-cs-primary="save"]')); i++) { const b = await page.$('#clive-player-inner .cs-btn-primary'); if (!b) break; await b.click(); await page.waitForTimeout(300); }
  await page.waitForSelector('.cs-ex-foot [data-cs-primary="save"]');
  await page.click('.cs-ex-foot [data-cs-primary="save"]');
  await page.waitForSelector('[data-cs-rest-pause]');
}
async function reopen(page) {
  await boot(page, true);
  await page.click('.cs-today .cs-btn-primary');
  await page.waitForTimeout(600);
  return page.evaluate(() => { const cw = window._cw; return cw && { phase: cw.phase, left: cw.restLeft, paused: !!cw.restPaused, sid: cw.sessionId, done: cw.exercises[0].sets.filter((s) => s.done).length, num: (document.getElementById('cw-rest-num') || {}).textContent || '' }; });
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());

  // 1. Odświeżenie w trakcie przerwy (30 s już minęło).
  await boot(page, false);
  await startAndSave(page);
  const before = await page.evaluate(() => { const cw = window._cw; cw.restEndsAt -= 30000; cwWriteLocal(cw, true); return { sid: cw.sessionId, left: Math.ceil((cw.restEndsAt - Date.now()) / 1000) }; });
  const r1 = await reopen(page);
  ok('odświeżenie w przerwie: wraca przerwa z pozostałym czasem', r1 && r1.phase === 'rest' && r1.left <= before.left && r1.left >= before.left - 3 && /^(\d+:\d\d|\d+ s)$/.test(r1.num), JSON.stringify([before, r1]));
  ok('ta sama sesja i zapisana seria', r1.sid === before.sid && r1.done === 1, JSON.stringify(r1));
  await page.waitForTimeout(1300);
  ok('licznik po wznowieniu liczy dalej', (await page.evaluate(() => window._cw.restLeft)) < r1.left);

  // 2. Pauza przed zamknięciem → po otwarciu nadal pauza z tym samym czasem.
  await page.evaluate(() => cgsRestPause());
  const pLeft = await page.evaluate(() => window._cw.restLeft);
  const r2 = await reopen(page);
  await page.waitForTimeout(1300);
  const r2b = await page.evaluate(() => ({ left: window._cw.restLeft, paused: !!window._cw.restPaused, lbl: (document.querySelector('[data-cs-rest-pause]') || {}).textContent }));
  ok('pauza po ponownym otwarciu: dalej pauza, czas stoi, przycisk „Wznów”', r2.phase === 'rest' && r2.paused && Math.abs(r2.left - pLeft) <= 1 && r2b.paused && r2b.left === r2.left && /Wznów/.test(r2b.lbl || ''), JSON.stringify([pLeft, r2, r2b]));

  // 3. Przerwa minęła, gdy aplikacja była zamknięta → zwykły ekran serii.
  await page.evaluate(() => { cgsRestResume(); const cw = window._cw; cw.restEndsAt = Date.now() + 2000; cwWriteLocal(cw, true); });
  await page.waitForTimeout(2500);
  await page.evaluate(() => { const d = JSON.parse(localStorage.getItem(cwDraftKey())); d.state.restResume = { endsAt: Date.now() - 5000, total: 90, kind: '', paused: false, pausedMs: 0 }; localStorage.setItem(cwDraftKey(), JSON.stringify(d)); });
  const r3 = await reopen(page);
  ok('przerwa minęła w tle: ekran serii (bez zegara przerwy)', r3.phase === 'exercise' && r3.done === 1, JSON.stringify(r3));
  ok('bez błędów JS', !errors.length, errors.join(' | '));
  await browser.close();
  if (failed) { console.error(failed + ' failed'); process.exit(1); }
  console.log('\nAll rest-resume tests passed');
})().catch((e) => { console.error(e); process.exit(1); });
