#!/usr/bin/env node
'use strict';
/**
 * Mobile Experience 3.0 — krok „Od razu” (Chromium, ATRAPA danych, bez Firebase; wibracje i Wake Lock podstawione):
 *  - haptyka: krótka wibracja przy zapisie serii, łagodny wzór na koniec przerwy, wzór przy ukończeniu treningu;
 *    wyłączona razem z „Głos i wibracja”;
 *  - „Nie wygaszaj ekranu”: blokada w trakcie treningu, przełącznik w Pomoc i opcje ją zwalnia i przywraca,
 *    po zamknięciu treningu blokada znika;
 *  - skróty z ikony (manifest.json) i link ?cs=train od razu otwierają trening.
 * Prawdziwe wibracje i blokada ekranu zależą od telefonu — tu sprawdzamy, że aplikacja woła je we właściwych chwilach.
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const PORT = process.env.LAYOUT_PORT || '8080';
const URL = 'http://localhost:' + PORT + '/index.html?nocache=mx3';
const PNG1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
async function setup(browser, vp, opts) {
  const o = opts || {};
  const ctx = await browser.newContext({ viewport: { width: vp[0], height: vp[1] }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, locale: 'pl-PL', reducedMotion: o.reduced ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage(); page.setDefaultTimeout(15000);
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => d.dismiss().catch(() => {}));
  await page.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
  await page.route(/^https?:\/\/(?!localhost)/, (r) => {
    const t = r.request().resourceType();
    if (t === 'image') return r.fulfill({ body: PNG1, contentType: 'image/png' });
    return r.fulfill({ body: '', contentType: 'text/plain' });
  });
  await page.addInitScript((keepHint) => {
    window.__vib = []; window.__wl = { req: 0, rel: 0 };
    try { Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => { window.__wl.req++; const l = { released: false, addEventListener() {}, release: async () => { if (!l.released) { l.released = true; window.__wl.rel++; } } }; return l; } } }); } catch (e) {}
    try { Object.defineProperty(navigator, 'vibrate', { configurable: true, value: (x) => { window.__vib.push(x); return true; } }); } catch (e) {}
    try { Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak() {}, cancel() {}, getVoices: () => [], addEventListener() {} } }); } catch (e) {}
    if (!keepHint) try { localStorage.setItem('pl_swipe_hint_v1', '1'); } catch (e) {}
  }, !!o.hint);
  const cdp = await ctx.newCDPSession(page);
  return { ctx, page, errors, cdp };
}

async function bootClient(page, P) {
  await page.goto(P.url || URL, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(400);
  await page.evaluate((P) => {
    window._uid = 'sw-client'; window._trainerId = 'sw-trainer'; window._clientId = 'c1'; window._clientAppMode = true;
    window.tenantSessionGeneration = 1; window._tenantDataReady = true; window._db = { fixture: 'swipe' };
    window._notes = []; window.notify = (m) => window._notes.push(String(m));
    const fs = {}; window.__fs = fs;
    window._doc = (_db, col, id) => ({ col, id });
    window._getDoc = async (ref) => { const d = fs[ref.col + '/' + ref.id]; return { exists: () => !!d, data: () => d && JSON.parse(JSON.stringify(d)) }; };
    window.persistById = async (col, obj) => { if (window.__offline) throw new Error('offline'); const c = JSON.parse(JSON.stringify(obj)); delete c._fbId; fs[col + '/' + obj.id] = c; return obj; };
    const d = (n) => { const x = new Date(todayYmd() + 'T12:00:00'); x.setDate(x.getDate() - n); return x.toISOString().slice(0, 10); };
    window.CL = [{ id: 'c1', trainerId: 'sw-trainer', name: 'Klient', status: 'active', workoutMenu: { help: true, voice: true, repeat: true, skip: true, awake: true }, goal: 'redukcja', preferredWeekdays: [new Date().getDay()] }];
    window.PL = [{ id: 'p1', clientId: 'c1', trainerId: 'sw-trainer', name: 'Plan', weekKeys: ['w1'], currentWeek: 'w1', startDate: d(30),
      days: [{ day: 'Dzień A', exercises: [
        { name: 'Ściąganie drążka wyciąg', sets: '2', reps: '10-12', kg: '30', rest: '60s' },
        { name: 'Wyciskanie hantli leżąc', sets: '2', reps: '8-12', kg: '12', rest: '60s' },
        { name: 'Przysiad Goblet', sets: '2', reps: '10', kg: '12', rest: '60s' }] }] }];
    const s = (id, n, kg) => ({ id, clientId: 'c1', trainerId: 'sw-trainer', planId: 'p1', dayIdx: 0, source: 'client', status: 'completed', date: d(n), type: 'Dzień A',
      exercises: [{ name: 'Ściąganie drążka wyciąg', loadUnit: 'kg', sets: [{ kg, reps: 12, done: true }, { kg, reps: 11, done: true }] }] });
    window.SE = P.history ? [s('h3', 3, 27.5), s('h2', 10, 25), s('h1', 17, 22.5)] : [];
    window.TASKS = []; window.PACKAGES = []; window.MSGS = { c1: [] }; window.METRIC_ENTRIES = [];
    window.SETTINGS = { profile: { name: 'Piotr' }, brand: {}, clientApp: { visibleSections: {} }, contact: {} };
    enterClientLiveShell();
  }, P);
  await page.waitForSelector('.cs-today');
  if (P.font) await page.evaluate((f) => { document.documentElement.style.fontSize = f; }, P.font);
}
async function startWorkout(page) {
  await page.tap('.cs-today .cs-btn-primary');
  await page.waitForTimeout(400);
  await page.evaluate(() => { if (window._cw && window._cw.phase === 'warmup') cwBegin(); });
  await page.waitForSelector('.cs-ex-a [data-cs-field="kg"]');
  await page.waitForTimeout(250);
}

const vib = (page) => page.evaluate(() => window.__vib.slice());
const wl = (page) => page.evaluate(() => Object.assign({}, window.__wl));

(async () => {
  const browser = await chromium.launch({ headless: process.env.LAYOUT_HEADED !== '1' });
  // ── manifest: skróty ──
  const man = JSON.parse(fs.readFileSync(path.join(__dirname, '../../manifest.json'), 'utf8'));
  const sc = (man.shortcuts || []).map((s) => s.url);
  ok('manifest: 3 skróty z ikony — trening, wiadomości, plan', sc.length === 3 && sc.includes('./?cs=train') && sc.includes('./?cs=chat') && sc.includes('./?cs=plan') && man.shortcuts.every((s) => s.name && s.short_name && s.icons && s.icons.length), JSON.stringify(sc));

  // ── haptyka + ekran ──
  {
    const { ctx, page, errors } = await setup(browser, [390, 844]);
    await bootClient(page, {});
    await page.tap('.cs-today .cs-btn-primary'); await page.waitForTimeout(400);
    await page.evaluate(() => { if (window._cw && window._cw.phase === 'warmup') cwBegin(); });
    await page.waitForSelector('[data-cs-field="kg"]'); await page.waitForTimeout(300);
    let w = await wl(page);
    ok('ekran: w trakcie treningu aplikacja prosi o „nie wygaszaj”', w.req >= 1 && w.rel === 0, JSON.stringify(w));
    await page.evaluate(() => { window.__vib = []; });
    await page.tap('[data-cs-primary="save"]'); await page.waitForTimeout(300);
    let v = await vib(page);
    ok('haptyka: zapis serii = jedna krótka wibracja (15 ms)', v.length >= 1 && v[0] === 15, JSON.stringify(v));
    await page.evaluate(() => { window.__vib = []; cwRestDoneSignal(); });
    v = await vib(page);
    ok('haptyka: koniec przerwy = łagodny wzór [40,60,80] (ostatni zastępuje mocny z Treningu Live)', JSON.stringify(v[v.length - 1]) === '[40,60,80]', JSON.stringify(v));
    // wyłączenie „Głos i wibracja”
    await page.evaluate(() => { localStorage.setItem('pl_cw_rest_signal_v1', '0'); window.__vib = []; csHaptic('save'); csHaptic('finish'); });
    ok('haptyka: przy wyłączonym „Głos i wibracja” brak wibracji', (await vib(page)).length === 0);
    await page.evaluate(() => { localStorage.setItem('pl_cw_rest_signal_v1', '1'); });
    // przełącznik ekranu w Pomoc i opcje
    await page.evaluate(() => { if (window._cw.phase === 'rest') cwSkipRest(); });
    await page.waitForTimeout(200);
    await page.tap('[data-cs-help]'); await page.waitForSelector('[data-cs-awake]');
    const b0 = await page.evaluate(() => { const b = document.querySelector('[data-cs-awake]'); const r = b.getBoundingClientRect(); return { t: b.textContent, p: b.getAttribute('aria-pressed'), h: r.height }; });
    ok('Pomoc i opcje: „Nie wygaszaj ekranu: włączone” (przełącznik, ≥ 44 px)', /Nie wygaszaj ekranu: włączone/.test(b0.t) && b0.p === 'true' && b0.h >= 44, JSON.stringify(b0));
    await page.tap('[data-cs-awake]'); await page.waitForTimeout(200);
    w = await wl(page);
    const b1 = await page.evaluate(() => { const b = document.querySelector('[data-cs-awake]'); return { t: b.textContent, p: b.getAttribute('aria-pressed'), ls: localStorage.getItem('pl_cw_awake_v1') }; });
    ok('wyłączenie: blokada zwolniona, zapamiętane w telefonie', w.rel >= 1 && b1.p === 'false' && /wyłączone/.test(b1.t) && b1.ls === '0', JSON.stringify({ w, b1 }));
    const req1 = w.req;
    await page.evaluate(() => cwGuardSync()); await page.waitForTimeout(100);
    ok('wyłączone: aplikacja nie prosi ponownie (np. po powrocie do aplikacji)', (await wl(page)).req === req1);
    await page.tap('[data-cs-awake]'); await page.waitForTimeout(200);
    ok('ponowne włączenie: blokada wraca od razu', (await wl(page)).req === req1 + 1);
    await page.evaluate(() => cwSheetClose());
    // koniec treningu: wibracja „ukończone” i zwolnienie blokady
    await page.evaluate(() => { window.__vib = []; window._cw.exercises.forEach((e) => e.sets.forEach((s) => { s.done = true; if (!s.reps) s.reps = '10'; })); });
    await page.evaluate(() => cwFinish(true)); await page.waitForTimeout(800);
    v = await vib(page);
    ok('haptyka: ukończenie treningu = wzór [30,50,30,50,120]', v.some((x) => JSON.stringify(x) === '[30,50,30,50,120]'), JSON.stringify(v));
    await page.evaluate(() => { try { cwClose(true); } catch (e) {} });
    await page.waitForTimeout(300);
    w = await wl(page);
    ok('po zakończeniu treningu blokada ekranu zwolniona', w.rel >= 2 || w.req === w.rel, JSON.stringify(w));
    ok('bez błędów JS', errors.length === 0, errors.join(' | '));
    await ctx.close();
  }

  // ── skrót ?cs=train ──
  {
    const { ctx, page, errors } = await setup(browser, [360, 740]);
    await bootClient(page, { url: 'http://localhost:' + PORT + '/index.html?nocache=mx3&cs=train' });
    await page.evaluate(() => commsClientLoad({ clientId: 'c1', trainerId: 'sw-trainer' }, {}).catch(() => {}));
    await page.waitForTimeout(800);
    const st = await page.evaluate(() => ({ cw: !!(window._cw && window._cw.active), phase: window._cw && window._cw.phase, url: location.search }));
    ok('skrót „Dzisiejszy trening” (?cs=train): trening otwarty od razu, adres wyczyszczony', st.cw && /exercise|warmup/.test(st.phase) && !/cs=/.test(st.url), JSON.stringify(st));
    ok('skrót: bez błędów JS', errors.length === 0, errors.join(' | '));
    await ctx.close();
  }
  await browser.close();
  if (failed) { console.error(failed + ' sprawdzeń nie przeszło'); process.exit(1); }
  console.log('Mobile Experience 3.0 (krok 1) — wszystko OK');
})().catch((e) => { console.error(e); process.exit(1); });
