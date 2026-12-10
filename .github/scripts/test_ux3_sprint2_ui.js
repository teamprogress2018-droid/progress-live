#!/usr/bin/env node
'use strict';
/**
 * UX 3.0 — sprint 2 (aplikacja klienta, atrapa Firebase, 390 × 844 i 320 × 568):
 *  1. Plan wielotygodniowy: trening klientki bierze serie/powtórzenia z BIEŻĄCEGO tygodnia (jak Trening Live trenera),
 *     a „Dzisiaj” pokazuje kartę „Twój program” (Tydzień k z n, etap, pasek, etapy programu).
 *  2. Nowa klientka bez danych: bez pustych kafelków „Postęp planu” / „Progres siłowy”.
 *  3. Przerwa: Pauza zatrzymuje zegar, +15 s w pauzie zmienia czas, Wznów liczy dalej.
 */
const { chromium } = require('playwright');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const URL = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080') + '/index.html?nocache=ux3-s2';

async function boot(page, o) {
  await page.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  await page.evaluate((o) => {
    try { localStorage.clear(); } catch (e) {}
    window._uid = 'u'; window._trainerId = 't'; window._clientId = 'c1'; window._clientAppMode = true;
    window.tenantSessionGeneration = 1; window._tenantDataReady = true; window._db = { fixture: 'ux3' };
    window._notes = []; window.notify = (m) => window._notes.push(m);
    window._doc = (_d, col, id) => ({ col, id });
    window._getDoc = async () => ({ exists: () => false, data: () => null });
    window.persistById = async (c, obj) => obj;
    const ymdAgo = (d) => { const x = new Date(Date.now() - d * 864e5); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
    window.CL = [{ id: 'c1', trainerId: 't', name: 'Natalia Kowalska', status: 'active', preferredWeekdays: [new Date().getDay()] }];
    let plan;
    if (o.program) {
      const keys = Array.from({ length: 12 }, (_, i) => 'w' + (i + 1));
      const st = (i) => (i < 4 ? 'Fundament — nauka' : i < 8 ? 'Progres — więcej pracy' : 'Transformacja — siła');
      const phases = {}; keys.forEach((k, i) => { phases[k] = st(i); });
      const ex = (name, kg) => { const e = { name, sets: '2', reps: '10', kg: String(kg), rest: '60s' }; keys.forEach((k, i) => { e[k] = { s: String(i < 4 ? 2 : i < 8 ? 3 : 4), r: i < 4 ? '10' : i < 8 ? '8-10' : '6-8', kg: '', rest: '60s', rpe: '' }; }); return e; };
      plan = { id: 'p1', clientId: 'c1', trainerId: 't', name: 'Silna od Podstaw — 12 tygodni', source: 'program', weekKeys: keys, phases, currentWeek: 'w1', startDate: ymdAgo(15),
        days: [{ day: 'Dzień 1', muscles: 'Trening A', exercises: [ex('Przysiad Goblet', 8), ex('Wyciskanie hantli leżąc', 6)] }] };
    } else {
      plan = { id: 'p1', clientId: 'c1', trainerId: 't', name: 'Full Body', weekKeys: ['w1'], currentWeek: 'w1', startDate: ymdAgo(0),
        days: [{ day: 'Dzień 1', muscles: 'FB', exercises: [{ name: 'Przysiad Goblet', sets: '3', reps: '12', kg: '8', rest: '60s' }, { name: 'Wiosłowanie', sets: '2', reps: '12', kg: '18', rest: '60s' }] }] };
    }
    window.PL = [plan];
    window.SE = []; window.TASKS = []; window.PACKAGES = []; window.MSGS = { c1: [] }; window.METRIC_ENTRIES = [];
    window.SETTINGS = { profile: { name: 'Piotr' }, brand: {}, clientApp: { visibleSections: {} }, contact: {} };
    enterClientLiveShell();
  }, o || {});
  await page.waitForSelector('.cs-today');
}

(async () => {
  const browser = await chromium.launch();
  for (const vp of [{ width: 390, height: 844 }, { width: 320, height: 568 }]) {
    const tag = vp.width + 'px: ';
    const ctx = await browser.newContext({ viewport: vp, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    page.setDefaultTimeout(20000);
    const errors = []; page.on('pageerror', (e) => errors.push(e.message));

    // 1. Program 12-tygodniowy, start 15 dni temu → tydzień 3, Fundament.
    await boot(page, { program: true });
    const card = await page.evaluate(() => { const c = document.querySelector('[data-cs-program]'); if (!c) return null; const r = c.getBoundingClientRect(); const t = document.querySelector('.cs-today .cs-btn-primary'); return { t: c.innerText, segs: c.querySelectorAll('.cs-prg-bar i').length, cur: [...c.querySelectorAll('.cs-prg-bar i')].findIndex((i) => i.classList.contains('is-cur')), stageCur: (c.querySelector('.cs-prg-stages li.is-cur b') || {}).textContent, w: r.width, vw: innerWidth, beforeStart: !!t && r.bottom <= t.getBoundingClientRect().top + 1, overX: document.documentElement.scrollWidth > innerWidth }; });
    ok(tag + 'karta „Twój program”: nazwa, Tydzień 3 z 12, Etap 1 z 3: Fundament', card && /Silna od Podstaw/.test(card.t) && /Tydzień 3 z 12/.test(card.t) && /Etap 1 z 3: Fundament/.test(card.t), JSON.stringify(card));
    ok(tag + 'karta: pasek 12 tygodni, bieżący = 3., etap Fundament wyróżniony, 3 etapy z tygodniami', card && card.segs === 12 && card.cur === 2 && card.stageCur === 'Fundament' && /tyg\. 5–8/.test(card.t) && /tyg\. 9–12/.test(card.t), JSON.stringify(card));
    ok(tag + 'karta nad przyciskiem „Rozpocznij trening”, bez przewijania w poziomie', card && card.beforeStart && !card.overX, JSON.stringify(card));
    await page.click('.cs-today .cs-btn-primary');
    await page.waitForSelector('.cs-ex, .cs-wu, [data-cs-warmup], #clive-player-inner');
    const wk = await page.evaluate(() => ({ pw: window._cw && window._cw.planWeek, sets: window._cw.exercises[0].sets.length, reps: window._cw.exercises[0].planReps }));
    ok(tag + 'trening klientki: tydzień 3 → 2 serie po 10 (Fundament), zapisany planWeek', wk.pw && wk.pw.idx === 2 && wk.pw.n === 12 && wk.sets === 2 && wk.reps === '10', JSON.stringify(wk));
    await page.evaluate(() => { cwClose(true); });
    // Tydzień 6 (Progres): start 36 dni temu.
    await page.evaluate(() => { const x = new Date(Date.now() - 36 * 864e5); window.PL[0].startDate = x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); try { localStorage.clear(); } catch (e) {} cwOpen('p1', 0); });
    const wk6 = await page.evaluate(() => ({ pw: window._cw.planWeek, sets: window._cw.exercises[0].sets.length, reps: window._cw.exercises[0].planReps }));
    ok(tag + 'tydzień 6 (Progres): 3 serie po 8–10 z planu programu', wk6.pw && wk6.pw.idx === 5 && wk6.sets === 3 && wk6.reps === '8-10', JSON.stringify(wk6));
    await page.evaluate(() => { cwClose(true); });

    // 2. Nowa klientka, plan 1-tygodniowy: bez karty programu i bez pustych kafelków.
    await boot(page, {});
    const nt = await page.evaluate(() => ({ prg: !!document.querySelector('[data-cs-program]'), empty: document.querySelectorAll('[data-cs-dt-empty]').length, txt: document.querySelector('.cs-today').innerText }));
    ok(tag + 'nowa klientka: bez karty programu (plan 1-tyg.) i bez pustych kafelków statystyk', !nt.prg && nt.empty === 0 && !/Zobaczysz po pierwszym tygodniu/.test(nt.txt) && !/Po 2 treningach/.test(nt.txt), JSON.stringify({ prg: nt.prg, empty: nt.empty }));

    // 3. Przerwa: Pauza / +15 s / Wznów.
    await page.click('.cs-today .cs-btn-primary');
    for (let i = 0; i < 4 && !(await page.$('.cs-ex-foot [data-cs-primary="save"]')); i++) { const b = await page.$('#clive-player-inner .cs-btn-primary'); if (!b) break; await b.click(); await page.waitForTimeout(300); }
    await page.waitForSelector('.cs-ex-foot [data-cs-primary="save"]');
    await page.click('.cs-ex-foot [data-cs-primary="save"]');
    await page.waitForSelector('[data-cs-rest-pause]');
    const pb = await page.evaluate(() => { const b = document.querySelector('[data-cs-rest-pause]'); const r = b.getBoundingClientRect(); return { t: b.innerText.trim(), h: r.height, w: r.width }; });
    ok(tag + 'przerwa: przycisk „Pauza” ≥ 44 px', pb.t === 'Pauza' && pb.h >= 44 && pb.w >= 44, JSON.stringify(pb));
    await page.tap('[data-cs-rest-pause]');
    const p1 = await page.evaluate(() => ({ paused: window._cw.restPaused, left: window._cw.restLeft, lbl: document.querySelector('[data-cs-rest-pause]').innerText.trim(), ring: (document.querySelector('.cs-rest-ring-lbl') || {}).textContent }));
    await page.waitForTimeout(2300);
    const p2 = await page.evaluate(() => ({ left: window._cw.restLeft, num: document.getElementById('cw-rest-num').textContent, phase: window._cw.phase }));
    ok(tag + 'pauza: zegar stoi 2 s, napis „Wznów”, „PAUZA” w kółku', p1.paused && p1.lbl === 'Wznów' && p1.ring === 'PAUZA' && p2.left === p1.left && p2.phase === 'rest', JSON.stringify([p1, p2]));
    await page.evaluate(() => cwRestAdd(15));
    const p3 = await page.evaluate(() => ({ left: window._cw.restLeft, num: document.getElementById('cw-rest-num').textContent }));
    ok(tag + 'pauza: +15 s zmienia pozostały czas (format zegara bez zmian)', p3.left === p1.left + 15 && /^\d+:\d\d$/.test(p3.num), JSON.stringify([p1.left, p3]));
    await page.tap('[data-cs-rest-pause]');
    await page.waitForTimeout(2300);
    const p4 = await page.evaluate(() => ({ paused: window._cw.restPaused, left: window._cw.restLeft, lbl: document.querySelector('[data-cs-rest-pause]').innerText.trim() }));
    ok(tag + 'wznów: zegar liczy dalej od zatrzymanego czasu', !p4.paused && p4.lbl === 'Pauza' && p4.left < p3.left && p4.left >= p3.left - 3, JSON.stringify([p3.left, p4]));
    await page.evaluate(() => cwSkipRestTap ? cwSkipRestTap() : cwSkipRest());
    await page.waitForTimeout(200);
    ok(tag + 'pominięcie przerwy czyści pauzę', await page.evaluate(() => window._cw.phase === 'exercise' && !window._cw.restPaused));
    ok(tag + 'bez błędów JS', !errors.length, errors.join(' | '));
    await ctx.close();
  }
  await browser.close();
  if (failed) { console.error(failed + ' failed'); process.exit(1); }
  console.log('\nAll UX 3.0 sprint 2 tests passed');
})().catch((e) => { console.error(e); process.exit(1); });
