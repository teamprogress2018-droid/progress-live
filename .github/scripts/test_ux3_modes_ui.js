#!/usr/bin/env node
'use strict';
/**
 * UX 3.0 — sprint 5 (GUIDED / PRO): klientka sama przełącza wygląd aplikacji (prosty ↔ pełny), trener może zablokować.
 *  - Profil (pełny) i Trener (prosty) mają kartę „Wygląd aplikacji”; wybór zmienia pasek i ekrany od razu,
 *    zapisuje się w telefonie i na koncie (appModePref), trwający trening i historia zostają.
 *  - Nowsza decyzja trenera (appMode + appModeAt) wygrywa; blokada (appModeLock) wyłącza wybór klientki.
 *  - Karta trenera: przełącznik „Klient może sam zmienić wygląd” i informacja, że klient wybrał sam.
 */
const { chromium } = require('playwright');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const URL = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080') + '/index.html?nocache=ux3-modes';

async function boot(page, o) {
  o = o || {};
  await page.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  await page.evaluate((o) => {
    if (!o.keep) { try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} }
    window._uid = 'u1'; window._trainerId = 't1'; window._clientId = 'c1'; window._clientAppMode = true;
    window.tenantSessionGeneration = 1; window._tenantDataReady = true; window._db = { fixture: 'modes' };
    window._notes = []; window.notify = (m) => window._notes.push(m);
    window.__writes = [];
    window._doc = (_db, col, id) => ({ col, id });
    window._getDoc = async () => ({ exists: () => false, data: () => null });
    window._setDoc = async (ref, data, opt) => { if (window.__denied) { const e = new Error('denied'); e.code = 'permission-denied'; throw e; } window.__writes.push({ ref: ref.col + '/' + ref.id, data: JSON.parse(JSON.stringify(data)), merge: !!(opt && opt.merge) }); };
    window.persistById = async (c, obj) => obj;
    const wd = new Date().getDay();
    window.CL = [Object.assign({ id: 'c1', trainerId: 't1', name: 'Anna Nowak', status: 'active', preferredWeekdays: [wd] }, o.client || {})];
    const ex = (n, kg) => ({ name: n, sets: '3', reps: '10', kg: String(kg), rest: '45s' });
    window.PL = [{ id: 'p1', clientId: 'c1', trainerId: 't1', name: 'Full Body', weekKeys: ['w1'], currentWeek: 'w1', startDate: todayYmd(),
      days: [{ day: 'Trening A', exercises: [ex('Przysiad Goblet', 8), ex('Wiosłowanie hantlą', 8)] }] }];
    window.SE = []; window.MSGS = { c1: [] }; window.TASKS = []; window.PACKAGES = []; window.METRIC_ENTRIES = [];
    window.SETTINGS = { profile: { name: 'Piotr Kowalski' }, brand: {}, clientApp: { visibleSections: {} }, contact: {} };
    enterClientLiveShell(); setClientLiveScreen('home');
  }, o);
  await page.waitForTimeout(300);
}
const nav = (page) => page.evaluate(() => [...document.querySelectorAll('#clive-nav .clive-nav-btn')].map((b) => b.innerText.replace(/,\s*nowe/, '').trim()).join('|'));

(async () => {
  const browser = await chromium.launch();
  for (const vp of [{ width: 390, height: 844 }, { width: 320, height: 640 }]) {
    const tag = vp.width + 'px: ';
    const ctx = await browser.newContext({ viewport: vp, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    page.setDefaultTimeout(20000);
    const errors = []; page.on('pageerror', (e) => errors.push(e.message));

    // 1. Pełny → Profil → „Wygląd aplikacji” → Prosty.
    await boot(page, {});
    const navFull = await nav(page);
    await page.evaluate(() => setClientLiveScreen('trainer'));
    await page.waitForSelector('[data-cgs-self-card]');
    const card = await page.evaluate(() => { const c = document.querySelector('[data-cgs-self-card]'); return { t: c.innerText, on: (c.querySelector('[aria-checked="true"]') || {}).getAttribute && c.querySelector('[aria-checked="true"]').getAttribute('data-cgs-self'), small: [...c.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().height < 44).length }; });
    ok(tag + 'pełny: karta „Wygląd aplikacji” w Profilu, zaznaczony Pełny, przyciski ≥ 44 px', /Wygląd aplikacji/i.test(card.t) && card.on === 'full' && /zostają bez zmian/.test(card.t) && !card.small, JSON.stringify(card));
    await page.tap('[data-cgs-self="simple"]');
    await page.waitForTimeout(300);
    const s1 = await page.evaluate(() => ({ simple: cgsOn(), loc: localStorage.getItem('pl_app_mode_v1:c1'), w: window.__writes.slice(-1)[0], on: document.documentElement.classList.contains('cs-simple-on'), cardOn: (document.querySelector('[data-cgs-self-card] [aria-checked="true"]') || {}).dataset }));
    const navSimple = await nav(page);
    ok(tag + 'wybór „Prosty”: pasek Dzisiaj · Plan · Postępy · Trener', s1.simple && s1.on && navSimple === 'Dzisiaj|Plan|Postępy|Trener' && navSimple !== navFull, navFull + ' → ' + navSimple);
    ok(tag + 'zapis w telefonie i na koncie (appModePref, merge)', /"mode":"simple"/.test(s1.loc || '') && s1.w && s1.w.ref === 'clients/c1' && s1.w.merge && s1.w.data.appModePref && s1.w.data.appModePref.mode === 'simple' && Object.keys(s1.w.data).join() === 'appModePref', JSON.stringify(s1));
    ok(tag + 'karta zostaje w zakładce Trener trybu prostego (można wrócić)', s1.cardOn && s1.cardOn.cgsSelf === 'simple');
    await page.tap('[data-cgs-self="full"]');
    await page.waitForTimeout(300);
    ok(tag + 'powrót do „Pełny”', !(await page.evaluate(() => cgsOn())) && (await nav(page)) === navFull);

    // 2. Trwający trening zostaje po zmianie wyglądu.
    await page.evaluate(() => setClientLiveScreen('home'));
    await page.click('.cs-today .cs-btn-primary');
    for (let i = 0; i < 4 && !(await page.$('.cs-ex-foot [data-cs-primary="save"]')); i++) { const b = await page.$('#clive-player-inner .cs-btn-primary'); if (!b) break; await b.click(); await page.waitForTimeout(300); }
    await page.click('.cs-ex-foot [data-cs-primary="save"]');
    await page.waitForTimeout(200);
    const sid = await page.evaluate(() => { const id = window._cw.sessionId; cwClose(true); return id; });
    await page.evaluate(() => cgsSelfSet('simple'));
    await page.waitForTimeout(300);
    await page.evaluate(() => setClientLiveScreen('home'));
    await page.waitForTimeout(200);
    const cont = await page.evaluate(() => (document.querySelector('[data-cs-s-train]') || document.querySelector('.cs-today') || {}).innerText || '');
    ok(tag + 'po zmianie na prosty: „Kontynuuj trening” tej samej sesji', /Kontynuuj trening|w toku/i.test(cont), cont.slice(0, 200));
    await page.evaluate(() => { const b = document.querySelector('[data-cs-s-train] .cs-btn-primary, [data-cs-s-train] button'); if (b) b.click(); else csStart(); });
    await page.waitForTimeout(500);
    const resumed = await page.evaluate(() => ({ id: window._cw && window._cw.sessionId, done: window._cw && window._cw.exercises[0].sets.filter((s) => s.done).length }));
    ok(tag + 'wznowienie w prostym: ta sama sesja i zapisana seria', resumed.id === sid && resumed.done === 1, JSON.stringify(resumed) + ' sid=' + sid);
    await page.evaluate(() => cwClose(true));

    // 3. Nowsza decyzja trenera wygrywa; starsza nie.
    const tr = await page.evaluate(() => {
      const c = window.CL[0]; const p = cgsPref(c);
      c.appMode = 'full'; c.appModeAt = new Date(Date.parse(p.at) - 60000).toISOString(); const older = cgsMode(c);
      c.appModeAt = new Date(Date.parse(p.at) + 60000).toISOString(); const newer = cgsMode(c);
      return { older, newer };
    });
    ok(tag + 'starsza decyzja trenera nie nadpisuje wyboru klientki, nowsza — tak', tr.older === 'simple' && tr.newer === 'full', JSON.stringify(tr));

    // 4. Blokada trenera.
    await boot(page, { client: { appMode: 'simple', appModeLock: true, appModeAt: '2026-01-01T00:00:00.000Z', appModePref: { mode: 'full', at: '2026-12-01T00:00:00.000Z' } } });
    await page.evaluate(() => setClientLiveScreen('trainer'));
    await page.waitForSelector('[data-cgs-self-card]');
    const lk = await page.evaluate(async () => { const n = window.__writes.length; await cgsSelfSet('full'); return { simple: cgsOn(), dis: [...document.querySelectorAll('[data-cgs-self]')].every((b) => b.disabled), t: document.querySelector('[data-cgs-self-card]').innerText, writes: window.__writes.length - n }; });
    ok(tag + 'blokada: tryb trenera mimo nowszego wyboru klientki, przyciski wyłączone, brak zapisu', lk.simple && lk.dis && /ustawił Twój trener/.test(lk.t) && lk.writes === 0, JSON.stringify(lk));

    // 5. Bez uprawnień na serwerze (stare reguły): wybór działa na tym telefonie.
    await boot(page, {});
    await page.evaluate(() => { window.__denied = true; });
    await page.evaluate(() => cgsSelfSet('simple'));
    await page.waitForTimeout(200);
    const den = await page.evaluate(() => ({ simple: cgsOn(), note: window._notes.slice(-1)[0] }));
    ok(tag + 'reguły jeszcze nie wdrożone: wybór zostaje na tym telefonie z komunikatem', den.simple && /na tym telefonie/.test(den.note || ''), JSON.stringify(den));

    // 6. Karta trenera.
    const tc = await page.evaluate(() => { const c = window.CL[0]; const h = cgsTrainerCardHTML(c); const d = document.createElement('div'); d.innerHTML = h; return { lock: !!d.querySelector('input[data-act="cgs-lock"]'), checked: d.querySelector('input[data-act="cgs-lock"]').checked, byClient: !!d.querySelector('[data-cgs-by-client]'), on: (d.querySelector('.cgs-mode.is-on') || {}).getAttribute && d.querySelector('.cgs-mode.is-on').getAttribute('data-mode') }; });
    ok(tag + 'karta trenera: zgoda na zmianę (domyślnie tak), „Klient sam wybrał”, zaznaczony wygląd klientki', tc.lock && tc.checked && tc.byClient && tc.on === 'simple', JSON.stringify(tc));
    ok(tag + 'bez przewijania w poziomie i bez błędów JS', (await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)) && !errors.length, errors.join(' | '));
    await ctx.close();
  }
  await browser.close();
  if (failed) { console.error(failed + ' failed'); process.exit(1); }
  console.log('\nAll UX 3.0 mode-switch tests passed');
})().catch((e) => { console.error(e); process.exit(1); });
