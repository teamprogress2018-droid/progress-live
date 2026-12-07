#!/usr/bin/env node
'use strict';
/**
 * Film techniki w małym okienku (client-pip.js), Chromium z prawdziwym Picture-in-Picture:
 *  - przycisk „okienko” tylko przy własnym pliku wideo (nie przy YouTube), ≥ 44 px;
 *  - po dotknięciu film gra w okienku (osobny element #cs-pip-host), ramka pokazuje „Film gra w małym okienku”;
 *  - zapis serii (przerysowanie ekranu) nie przerywa filmu — gra dalej od tego samego miejsca;
 *  - kolejne ćwiczenie z plikiem → okienko przełącza się na jego film; bez pliku → okienko się zamyka;
 *  - „Wróć do ramki” zamyka okienko i odtwarza film w ramce; wyjście z treningu zamyka okienko;
 *  - przeglądarka bez Picture-in-Picture: przycisku nie ma.
 * Pliki testowe: .github/scripts/fixtures/pip-a.webm / pip-b.webm (6 s, 160×90).
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const PORT = process.env.LAYOUT_PORT || '8080';
const URL = 'http://localhost:' + PORT + '/index.html?today=d&nocache=pip';
const FIX = path.join(__dirname, 'fixtures');
const VID_A = 'http://localhost:' + PORT + '/__pip/a.webm', VID_B = 'http://localhost:' + PORT + '/__pip/b.webm';

async function setup(browser, noPip) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'pl-PL', serviceWorkers: 'block' });
  const page = await ctx.newPage(); page.setDefaultTimeout(15000);
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => d.dismiss().catch(() => {}));
  await page.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
  await page.route(/^https?:\/\/(?!localhost)/, (r) => r.fulfill({ body: '', contentType: 'text/plain' }));
  await page.route('**/__pip/*.webm', (r) => r.fulfill({ body: fs.readFileSync(path.join(FIX, 'pip-' + path.basename(new global.URL(r.request().url()).pathname))), contentType: 'video/webm' }));
  await page.addInitScript((noPip) => {
    try { localStorage.setItem('pl_swipe_hint_v1', '1'); } catch (e) {}
    try { Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak() {}, cancel() {}, getVoices: () => [], addEventListener() {} } }); } catch (e) {}
    if (noPip) { try { Object.defineProperty(Document.prototype, 'pictureInPictureEnabled', { configurable: true, get: () => false }); } catch (e) {} }
  }, !!noPip);
  return { ctx, page, errors };
}
async function boot(page) {
  await page.goto(URL, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(400);
  await page.evaluate(() => {
    window._uid = 'pip-client'; window._trainerId = 'pip-trainer'; window._clientId = 'c1'; window._clientAppMode = true;
    window.tenantSessionGeneration = 1; window._tenantDataReady = true; window._db = { fixture: 'pip' };
    window._notes = []; window.notify = (m) => window._notes.push(String(m));
    window._doc = (_db, col, id) => ({ col, id });
    window._getDoc = async () => ({ exists: () => false, data: () => null });
    window.persistById = async (_c, o) => o;
    const today = todayYmd();
    window.CL = [{ id: 'c1', trainerId: 'pip-trainer', name: 'Ania', status: 'active', preferredWeekdays: [new Date().getDay()] }];
    window.PL = [{ id: 'p1', clientId: 'c1', trainerId: 'pip-trainer', name: 'Plan', weekKeys: ['w1'], currentWeek: 'w1', startDate: today,
      days: [{ day: 'Dzień A', exercises: [
        { name: 'Przysiad Goblet', sets: '3', reps: '10', kg: '12', rest: '60s' },
        { name: 'Wiosłowanie hantlą', sets: '2', reps: '10', kg: '14', rest: '60s' },
        { name: 'Pompki', sets: '2', reps: '10', kg: '', rest: '60s' }] }] }];
    window.SE = []; window.TASKS = []; window.PACKAGES = []; window.METRIC_ENTRIES = [];
    window.SETTINGS = { profile: { name: 'Piotr' }, brand: {}, clientApp: { visibleSections: {} }, contact: {} };
    enterClientLiveShell();
  });
  await page.waitForSelector('.cs-today');
  await page.tap('.cs-today .cs-btn-primary'); await page.waitForTimeout(400);
  await page.evaluate(() => { if (window._cw && window._cw.phase === 'warmup') cwBegin(); });
  await page.waitForSelector('.cs-ex-a [data-cs-field="kg"]');
  await page.evaluate(([a, b]) => {
    const ex = window._cw.exercises;
    ex[0].video = a; ex[1].video = b; ex[2].videoEmbed = 'https://www.youtube-nocookie.com/embed/abc';
    cwRender();
  }, [VID_A, VID_B]);
}
const st = (page) => page.evaluate(() => {
  const h = document.getElementById('cs-pip-host');
  return { pipEl: document.pictureInPictureElement && document.pictureInPictureElement.id, active: csPipActive(), exIdx: window._csPipState.exIdx,
    src: h && h.getAttribute('src'), t: h ? h.currentTime : -1, paused: h ? h.paused : null,
    note: !!document.querySelector('#clive-player-inner [data-cs-pip-note]'), inline: !!document.querySelector('#clive-player-inner video[data-cs-inline-player]'),
    btn: !!document.querySelector('#clive-player-inner [data-cs-pip]'), cwIdx: window._cw && window._cw.exIdx };
});

(async () => {
  const browser = await chromium.launch();
  try {
    let { ctx, page, errors } = await setup(browser, false);
    await boot(page);
    await page.tap('#clive-player-inner [data-cs-play]'); await page.waitForTimeout(600);
    const btn = await page.$('#clive-player-inner [data-cs-pip]');
    ok('przycisk okienka przy własnym pliku wideo', !!btn && await btn.isVisible());
    const bb = btn && await btn.boundingBox();
    ok('przycisk okienka ≥ 44 px i z opisem', bb && bb.width >= 44 && bb.height >= 44 && /małym okienku/.test(await btn.getAttribute('aria-label')));
    ok('przycisk nie zasłania ⤢ pełnego ekranu', await page.evaluate(() => { const a = document.querySelector('[data-cs-pip]').getBoundingClientRect(), b = document.querySelector('[data-cs-full]').getBoundingClientRect(); return a.right <= b.left || b.right <= a.left; }));
    // ▶ w ramce, potem okienko: film przechodzi do okienka
    await page.tap('#clive-player-inner [data-cs-pip]');
    await page.waitForFunction(() => document.pictureInPictureElement && document.pictureInPictureElement.id === 'cs-pip-host', null, { timeout: 8000 }).catch(() => {});
    let s = await st(page);
    ok('okienko otwarte z filmem tego ćwiczenia', s.pipEl === 'cs-pip-host' && s.active && s.exIdx === 0 && s.src === VID_A, JSON.stringify(s));
    ok('ramka: „Film gra w małym okienku” zamiast odtwarzacza', s.note && !s.inline && !s.btn, JSON.stringify(s));
    ok('ramka: „Wróć do ramki” ≥ 44 px', await page.evaluate(() => document.querySelector('[data-cs-pip-back]').getBoundingClientRect().height >= 44));
    await page.waitForTimeout(900);
    const t1 = (await st(page)).t;
    // zapis serii = przerysowanie ekranu
    await page.tap('[data-cs-primary="save"]'); await page.waitForTimeout(700);
    s = await st(page);
    ok('zapis serii nie przerywa filmu w okienku (gra dalej, nie od zera)', s.pipEl === 'cs-pip-host' && !s.paused && s.t >= t1, JSON.stringify({ t1, s }));
    // kolejne ćwiczenie z plikiem → okienko przełącza film
    await page.evaluate(() => { window._cw.exIdx = 1; window._cw.phase = 'exercise'; cwRender(); }); await page.waitForTimeout(500);
    s = await st(page);
    ok('następne ćwiczenie z plikiem: okienko gra jego film', s.pipEl === 'cs-pip-host' && s.exIdx === 1 && s.src === VID_B && s.note, JSON.stringify(s));
    // ćwiczenie tylko z YouTube → okienko się zamyka, brak przycisku
    await page.evaluate(() => { window._cw.exIdx = 2; cwRender(); });
    await page.waitForFunction(() => !document.pictureInPictureElement, null, { timeout: 5000 }).catch(() => {});
    s = await st(page);
    ok('ćwiczenie bez pliku (YouTube): okienko zamknięte, bez przycisku', !s.pipEl && !s.active && !s.btn && s.paused !== false, JSON.stringify(s));
    // „Wróć do ramki”
    await page.evaluate(() => { window._cw.exIdx = 0; cwRender(); });
    await page.tap('#clive-player-inner [data-cs-play]'); await page.waitForTimeout(400);
    await page.tap('#clive-player-inner [data-cs-pip]');
    await page.waitForFunction(() => document.pictureInPictureElement, null, { timeout: 8000 }).catch(() => {});
    await page.tap('[data-cs-pip-back]');
    await page.waitForFunction(() => !document.pictureInPictureElement, null, { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(300);
    s = await st(page);
    ok('„Wróć do ramki”: okienko zamknięte, film gra w ramce', !s.pipEl && !s.active && s.inline && !s.note, JSON.stringify(s));
    // zamknięcie okienka krzyżykiem (system) → zwykła ramka
    await page.tap('#clive-player-inner [data-cs-pip]');
    await page.waitForFunction(() => document.pictureInPictureElement, null, { timeout: 8000 }).catch(() => {});
    await page.evaluate(() => document.exitPictureInPicture());
    await page.waitForTimeout(400);
    s = await st(page);
    ok('zamknięte przez system: stan wyczyszczony, przycisk wraca', !s.active && !s.note && s.btn, JSON.stringify(s));
    // wyjście z treningu zamyka okienko
    await page.tap('#clive-player-inner [data-cs-play]'); await page.waitForTimeout(400);
    await page.tap('#clive-player-inner [data-cs-pip]');
    await page.waitForFunction(() => document.pictureInPictureElement, null, { timeout: 8000 }).catch(() => {});
    await page.evaluate(() => cwClose(true));
    await page.waitForFunction(() => !document.pictureInPictureElement, null, { timeout: 5000 }).catch(() => {});
    s = await st(page);
    ok('wyjście z treningu zamyka okienko', !s.pipEl && !s.active, JSON.stringify(s));
    ok('bez błędów JS', errors.length === 0, errors.join(' | '));
    await ctx.close();

    // Przeglądarka bez Picture-in-Picture
    ({ ctx, page, errors } = await setup(browser, true));
    await boot(page);
    ok('bez Picture-in-Picture: przycisku nie ma, ⤢ i ▶ zostają', !(await page.$('[data-cs-pip]')) && !!(await page.$('[data-cs-full]')) && !!(await page.$('[data-cs-play]')));
    ok('bez błędów JS (bez PiP)', errors.length === 0, errors.join(' | '));
    await ctx.close();
  } finally { await browser.close(); }
  if (failed) { console.error('\n' + failed + ' FAILED'); process.exit(1); }
  console.log('\nAll PiP checks passed');
})().catch((e) => { console.error(e); process.exit(1); });
