#!/usr/bin/env node
'use strict';
/** TEST UI: Progress Strength AI etap 8 — lżejszy tydzień w aplikacji klienta (Prosty, trening demonstracyjny ?pgdemo=1). */
const { chromium } = require('playwright');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const BASE = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080') + '/index.html?pgdemo=1&psa=8';
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const fake = { speaking: false, pending: false, getVoices: () => [], cancel() {}, speak(u) { setTimeout(() => u.onend && u.onend(), 20); } };
    try { Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: fake }); } catch (e) {}
    HTMLMediaElement.prototype.play = function () { const a = this; setTimeout(() => a.onended && a.onended(), 20); return Promise.resolve(); };
    HTMLMediaElement.prototype.pause = function () {};
  });
  await page.route('https://www.gstatic.com/**', (r) => r.abort());
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForFunction(() => window._pgDemoBooted && document.querySelector('#screen-clientlive.active'), null, { timeout: 15000 });
  // Bez lżejszego tygodnia: brak informacji na „Dzisiaj”.
  const none = await page.evaluate(() => !!document.querySelector('[data-dl-today]'));
  ok('bez lżejszego tygodnia: „Dzisiaj” bez zmian', !none);
  // Plan trenera (kg z planu przed startem) i ustawienie trwającego lżejszego tygodnia (dane testowe w pamięci).
  const planKg = await page.evaluate(() => {
    const c = (window.CL || []).find((x) => x.id === window._clientId);
    const d = new Date(); const y = (n) => { const t = new Date(d.getTime() + n * 864e5); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };
    c.deload = { from: y(-1), to: y(5), load: 10, sets: 2, rir: 1, rest: false, freq: false, note: 'Lżej — wracamy mocniej.' };
    if (typeof setClientLiveScreen === 'function') setClientLiveScreen('today'); else if (typeof renderClientLive === 'function') renderClientLive();
    return true;
  });
  await page.waitForTimeout(300);
  const today = await page.evaluate(() => { const el = document.querySelector('[data-dl-today]'); return el ? el.textContent.replace(/\s+/g, ' ') : ''; });
  ok('trwający lżejszy tydzień: „Dzisiaj” mówi „Ten tydzień lżej — ustalił trener” z parametrami i zdaniem trenera', /Ten tydzień lżej — ustalił trener/.test(today) && /ciężar −10%/.test(today) && /Lżej — wracamy mocniej/.test(today), today);
  if (process.env.PSA_SHOT) await page.screenshot({ path: process.env.PSA_SHOT });
  await page.evaluate(() => document.querySelector('[data-cs-s-start], .cs-today .cs-btn-primary').click());
  await page.waitForTimeout(500);
  await page.evaluate(() => { if (window._cw && window._cw.phase === 'warmup') cwBegin(); });
  await page.waitForTimeout(300);
  const cw = await page.evaluate(() => { const w = window._cw; return { label: w.variant && w.variant.label, kind: w.variant && w.variant.kind, deload: !!(w.variant && w.variant.deload), work: w.exercises.map((e) => (e.sets || []).filter((s) => s.kind !== 'warmup').length), snapKind: (cwLoggedExercises && true) }; });
  ok('trening startuje w lżejszej wersji (wariant „easy”, „Lżejszy tydzień od trenera”, maks. 2 serie)', cw.kind === 'easy' && cw.label === 'Lżejszy tydzień od trenera' && cw.deload && cw.work.every((n) => n <= 2), JSON.stringify(cw));
  ok('bez błędów JS', errors.length === 0, errors.join(' | '));
  await browser.close();
  console.log(failed ? failed + ' FAIL' : 'Progress Strength AI etap 8 UI: OK');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
