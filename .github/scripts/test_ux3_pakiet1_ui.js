#!/usr/bin/env node
'use strict';
/**
 * UX 3.0 — pakiet 1 po audycie 11.12:
 *  - Prosty wygląd domyślnie dla początkującej (client.level = poczatkujacy) i dla programu „Silna od Podstaw” (dp31),
 *    tylko gdy trener nie wybrał wyglądu (client.appMode) i klientka nie wybrała sama. Wybór trenera i klientki wygrywa.
 *  - Karta trenera pokazuje, że Prosty jest domyślny dla początkującej.
 *  - Przerwa w Prostym: „−15 s” obok „+15 s”, także przy wstrzymanej przerwie (nie mniej niż 5 s).
 *  - „Powtórz, co powiedział asystent” w menu „Pomoc i opcje”, gdy lektor coś powiedział.
 */
const { chromium } = require('playwright');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const URL = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080') + '/index.html?nocache=ux3-p1';

async function boot(page, o) {
  o = o || {};
  await page.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  await page.evaluate((o) => {
    try { localStorage.clear(); sessionStorage.clear(); } catch (e) {}
    window._uid = 'u1'; window._trainerId = 't1'; window._clientId = 'c1'; window._clientAppMode = true;
    window.tenantSessionGeneration = 1; window._tenantDataReady = true; window._db = { fixture: 'p1' };
    window._notes = []; window.notify = (m) => window._notes.push(m);
    window._doc = (_db, col, id) => ({ col, id });
    window._getDoc = async () => ({ exists: () => false, data: () => null });
    window._setDoc = async () => {};
    window.persistById = async (c, obj) => obj;
    const wd = new Date().getDay();
    window.CL = [Object.assign({ id: 'c1', trainerId: 't1', name: 'Anna Nowak', status: 'active', workoutMenu: { help: true, voice: true, repeat: true, skip: true, awake: true }, preferredWeekdays: [wd] }, o.client || {})];
    const ex = (n, kg) => ({ name: n, sets: '3', reps: '10', kg: String(kg), rest: '45s' });
    window.PL = [Object.assign({ id: 'p1', clientId: 'c1', trainerId: 't1', name: 'Full Body', weekKeys: ['w1'], currentWeek: 'w1', startDate: todayYmd(),
      days: [{ day: 'Trening A', exercises: [ex('Przysiad Goblet', 8), ex('Wiosłowanie hantlą', 8)] }] }, o.plan || {})];
    window.SE = []; window.MSGS = { c1: [] }; window.TASKS = []; window.PACKAGES = []; window.METRIC_ENTRIES = [];
    window.SETTINGS = { profile: { name: 'Piotr Kowalski' }, brand: {}, clientApp: { visibleSections: {} }, contact: {} };
    enterClientLiveShell(); setClientLiveScreen('home');
  }, o);
  await page.waitForTimeout(300);
}
const isSimple = (page) => page.evaluate(() => cgsOn());

(async () => {
  const browser = await chromium.launch();
  for (const vp of [{ width: 390, height: 844 }, { width: 320, height: 640 }]) {
    const tag = vp.width + 'px: ';
    const ctx = await browser.newContext({ viewport: vp, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    page.setDefaultTimeout(20000);
    const errors = []; page.on('pageerror', (e) => errors.push(e.message));

    // 1. Domyślny wygląd.
    await boot(page, {});
    ok(tag + 'bez poziomu i programu: domyślnie Pełny (bez zmian)', !(await isSimple(page)));
    await boot(page, { client: { level: 'poczatkujacy' } });
    ok(tag + 'początkująca bez wyboru trenera: domyślnie Prosty', await isSimple(page));
    await boot(page, { client: { level: 'sredni' }, plan: { programId: 'dp31', name: 'Silna od Podstaw — 12 tygodni' } });
    ok(tag + 'program Silna od Podstaw: domyślnie Prosty', await isSimple(page));
    await boot(page, { client: { level: 'poczatkujacy', appMode: 'full', appModeAt: '2026-12-01T10:00:00.000Z' } });
    ok(tag + 'wybór trenera „Pełny” wygrywa z domyślnym', !(await isSimple(page)));
    await boot(page, { client: { level: 'poczatkujacy', appModePref: { mode: 'full', at: '2026-12-02T10:00:00.000Z' } } });
    ok(tag + 'wybór klientki „Pełny” wygrywa z domyślnym', !(await isSimple(page)));
    await boot(page, { client: { level: 'poczatkujacy', appModeLock: true } });
    ok(tag + 'blokada trenera bez wyboru: domyślny Prosty zostaje', await isSimple(page));

    // 2. Karta trenera: informacja o domyślnym Prostym.
    await boot(page, { client: { level: 'sredni' }, plan: { programId: 'dp31' } });
    const tcard = await page.evaluate(() => { const d = document.createElement('div'); d.innerHTML = window.cgsTrainerCardHTML ? cgsTrainerCardHTML(CL[0]) : ''; return d.innerText; });
    const tcard2 = tcard || await page.evaluate(() => { const c = CL[0]; const host = document.createElement('div'); host.id = 'cp-body'; document.body.appendChild(host); try { (window.cgsTrainerCardRender || (() => {}))(c); } catch (e) {} return (document.getElementById('cgs-card') || {}).innerText || ''; });
    ok(tag + 'karta trenera: „Domyślnie Prosty … Silna od Podstaw”', /Domyślnie Prosty/.test(tcard2) && /Silna od Podstaw/.test(tcard2), tcard2.slice(0, 200));

    // 3. Przerwa w Prostym: −15 s / +15 s.
    await boot(page, { client: { level: 'poczatkujacy' } });
    await page.click('.cs-today .cs-btn-primary');
    for (let i = 0; i < 4 && !(await page.$('[data-cs-primary="save"]')); i++) { const b = await page.$('#clive-player-inner .cs-btn-primary'); if (!b) break; await b.click(); await page.waitForTimeout(300); }
    await page.click('[data-cs-primary="save"]');
    await page.waitForSelector('[data-cs-s-sub]');
    const btns = await page.evaluate(() => {
      const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { w: b.width, h: b.height, r: b.right, t: e.innerText.trim() }; };
      return { sub: r('[data-cs-s-sub]'), add: r('[data-cs-s-add]'), pause: r('[data-cs-s-pause]'), vw: innerWidth, left: window._cw.restLeft };
    });
    ok(tag + 'przerwa: „−15 s”, „+15 s” i „Wstrzymaj” ≥ 44 px, mieszczą się w ekranie', btns.sub && btns.add && btns.pause && btns.sub.h >= 44 && btns.add.h >= 44 && btns.sub.t === '−15 s' && Math.max(btns.sub.r, btns.add.r, btns.pause.r) <= btns.vw, JSON.stringify(btns));
    const before = await page.evaluate(() => Math.ceil((window._cw.restEndsAt - Date.now()) / 1000));
    await page.tap('[data-cs-s-sub]');
    await page.waitForTimeout(150);
    const after = await page.evaluate(() => Math.ceil((window._cw.restEndsAt - Date.now()) / 1000));
    ok(tag + '„−15 s” skraca trwającą przerwę', before - after >= 13 && before - after <= 16, before + ' → ' + after);
    await page.tap('[data-cs-s-pause]');
    await page.waitForTimeout(150);
    for (let i = 0; i < 6; i++) { await page.tap('[data-cs-s-sub]'); await page.waitForTimeout(60); }
    const paused = await page.evaluate(() => ({ p: window._cw.restPaused, ms: window._cw.restPausedMs, txt: (document.getElementById('cw-rest-num') || {}).textContent }));
    ok(tag + 'wstrzymana przerwa: „−15 s” nie schodzi poniżej 5 s', paused.p && paused.ms === 5000 && paused.txt === '00:05', JSON.stringify(paused));

    // 4. „Powtórz” w menu.
    const noRepeat = await page.evaluate(() => { pvStop(); window.PV.lastSpoken = null; cwOpenSheet('menu'); const has = !!document.querySelector('[data-pv-repeat]'); cwSheetClose(); return has; });
    ok(tag + 'menu bez „Powtórz”, gdy asystent nic nie powiedział', !noRepeat);
    const rep = await page.evaluate(async () => {
      const said = [];
      window.speechSynthesis && (window.speechSynthesis.speak = (u) => { said.push(u.text); setTimeout(() => u.onend && u.onend(), 30); });
      pvSaveSettings({ enabled: true, voice: 'system' });
      pvStop(); window.PV.lastSpoken = null;
      pvEnqueue({ text: 'Przysiad Goblet. Trzy serie.', kind: 'info', prio: 60 });
      await new Promise((r) => setTimeout(r, 400));
      cwOpenSheet('menu');
      const btn = document.querySelector('[data-pv-repeat]');
      const label = btn ? btn.innerText.trim() : '';
      if (btn) btn.click();
      await new Promise((r) => setTimeout(r, 400));
      return { label, said, sheet: !!document.querySelector('.cs-sheet[open], .cs-sheet.is-open') };
    });
    ok(tag + 'menu: „Powtórz, co powiedział asystent” mówi ostatni komunikat jeszcze raz', rep.label === 'Powtórz, co powiedział asystent' && rep.said.filter((t) => /Przysiad Goblet/.test(t)).length === 2, JSON.stringify(rep));
    const muted = await page.evaluate(() => { pvSaveSettings({ enabled: false }); cwOpenSheet('menu'); const has = !!document.querySelector('[data-pv-repeat]'); cwSheetClose(); pvSaveSettings({ enabled: true }); return has; });
    ok(tag + 'wyciszony asystent: brak „Powtórz” w menu', !muted);

    ok(tag + 'bez błędów JS', errors.length === 0, errors.join(' | '));
    await ctx.close();
  }
  await browser.close();
  if (failed) { console.error(failed + ' FAIL'); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
