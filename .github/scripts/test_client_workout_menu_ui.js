#!/usr/bin/env node
'use strict';
/** Menu „Pomoc i opcje” w treningu: 5 opcji + pasek wskazówki ukryte u klienta, włączanych przez trenera na karcie klienta. */
const { chromium } = require('playwright');
const URL = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080') + '/index.html?nocache=wmenu';
let failed = 0;
const ok = (n, c, x) => { console.log((c ? 'OK   ' : 'FAIL ') + n + (c || !x ? '' : ' — ' + x)); if (!c) failed++; };
const SEL = { help: '[data-cs-menu-help]', voice: '[data-pv-level-open]', repeat: '[data-pv-repeat]', skip: '[data-cs-skip]', awake: '[data-cs-awake]' };
(async () => {
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  try {
    await page.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
    // Zdjęcia techniki z zewnątrz → obraz zastępczy (bez sieci).
    await page.route(/^https:\/\/(cdn\.jsdelivr\.net|raw\.githubusercontent\.com|drive\.google\.com|lh3\.googleusercontent\.com)\//, (r) => r.fulfill({ contentType: 'image/svg+xml', headers: { 'Access-Control-Allow-Origin': '*' }, body: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect width="600" height="600" fill="#fff"/><circle cx="300" cy="300" r="290" fill="none" stroke="#888" stroke-width="12"/></svg>' }));
    await page.goto(URL, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(500);
    await page.evaluate(() => {
      localStorage.clear(); localStorage.setItem('pl_cw_awake_v1', '0');
      try { Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => ({ addEventListener() {}, release: async () => {} }) } }); } catch (e) {}
      window._uid = 'u1'; window._trainerId = 't1'; window._clientId = 'c1'; window._clientAppMode = true; window._pgNoBuiltin = true; window.tenantSessionGeneration = 1; window._tenantDataReady = true; window._db = {};
      window._notes = []; window.notify = (m) => window._notes.push(m); window._doc = (_d, col, id) => ({ col, id }); window._getDoc = async () => ({ exists: () => false, data: () => null });
      window.__save = true; window.persistById = async (_c, o) => (window.__save ? o : null);
      window.CL = [{ id: 'c1', trainerId: 't1', name: 'Testowa Klientka', status: 'active', preferredWeekdays: [new Date().getDay()] }];
      const ex = (name) => ({ name, sets: '3', reps: '10', kg: '20', rest: '60s' });
      window.PL = [{ id: 'p1', clientId: 'c1', trainerId: 't1', name: 'Plan', weekKeys: ['w1'], currentWeek: 'w1', startDate: todayYmd(), days: [{ day: 'Dzień 1', exercises: [ex('Przysiad'), ex('Wiosłowanie')] }] }];
      window.SE = []; window.TASKS = []; window.PACKAGES = []; window.MSGS = { c1: [] }; window.METRIC_ENTRIES = [];
      window.SETTINGS = { profile: { name: 'Trener' }, brand: {}, clientApp: { visibleSections: {} }, contact: {} };
      enterClientLiveShell(); csStart('p1', 0); if (_cw.phase !== 'exercise') { _cw.phase = 'exercise'; cwRender(); }
    });
    const menu = () => page.evaluate((S) => { pvSaveSettings({ enabled: true }); PV.lastSpoken = { text: 'x' }; cwOpenSheet('menu'); const t = document.getElementById('clive-player').innerText;
      const r = Object.fromEntries(Object.entries(S).map(([k, s]) => [k, !!document.querySelector(s)])); r.pain = /Zgłoś ból lub problem/.test(t); r.end = /Zakończ trening/.test(t); r.list = /Lista ćwiczeń/.test(t); r.tech = !!document.querySelector('[data-cs-menu-tech]'); return r; }, SEL);
    let m = await menu();
    ok('domyślnie 5 opcji ukrytych', Object.keys(SEL).every((k) => !m[k]), JSON.stringify(m));
    ok('zostają: opis i film, lista ćwiczeń, ból, zakończ', m.tech && m.list && m.pain && m.end, JSON.stringify(m));
    if (process.env.MENU_SHOTS) await page.screenshot({ path: process.env.MENU_SHOTS + '/klient.png' });
    ok('ikona „Zgłoś problem” zostaje na ekranie ćwiczenia', await page.evaluate(() => { cwSheetClose(); return !!document.querySelector('[data-cs-problem]'); }));
    ok('stare „wyłączone” wygaszanie nie zostaje zablokowane', await page.evaluate(() => csAwakeOn()));
    await page.evaluate(() => { const h = document.createElement('div'); h.id = 'cp-body'; h.style.cssText = 'position:fixed;inset:0;z-index:99999;overflow:auto;padding:16px;background:var(--bg,#fff)'; document.body.appendChild(h); h.innerHTML = cgsTrainerCardHTML(CL[0]); });
    ok('trener widzi 7 przełączników (włączony najwyżej „Znajdź maszynę” — wg poziomu)', await page.evaluate(() => { const i = [...document.querySelectorAll('[data-act="cgs-menu"]')]; return i.length === 7 && i.every((x) => x.checked === (x.dataset.key === 'find' && !['sredni', 'zaawansowany'].includes(CL[0].level))); }));
    for (const k of Object.keys(SEL)) {
      await page.click(`[data-act="cgs-menu"][data-key="${k}"]`); await page.waitForTimeout(80);
      m = await menu(); ok('trener włącza „' + k + '” → klient widzi', m[k] === true, JSON.stringify(m)); await page.evaluate(() => cwSheetClose());
    }
    if (process.env.MENU_SHOTS) await page.screenshot({ path: process.env.MENU_SHOTS + '/trener.png' });
    await page.click('[data-act="cgs-menu"][data-key="skip"]'); await page.waitForTimeout(80);
    m = await menu(); ok('trener wyłącza „skip” → znika, reszta zostaje', !m.skip && m.help && m.voice && m.repeat && m.awake, JSON.stringify(m)); await page.evaluate(() => cwSheetClose());
    await page.evaluate(() => { window.__save = false; }); await page.click('[data-act="cgs-menu"][data-key="skip"]'); await page.waitForTimeout(80);
    ok('błąd zapisu cofa zmianę i pokazuje komunikat', await page.evaluate(() => CL[0].workoutMenu.skip === false && !document.querySelector('[data-key="skip"]').checked && /Nie udało się zapisać/.test(_notes.slice(-1)[0])));
    // Pasek wskazówki pod filmem: domyślnie ukryty, film w wyglądzie Prostym rośnie.
    for (const [w, h] of [[390, 844], [375, 667], [430, 932]]) {
      await page.setViewportSize({ width: w, height: h });
      const m2 = (on) => page.evaluate(async (on) => {
        { const p = document.getElementById('cp-body'); if (p) p.remove(); document.documentElement.setAttribute('data-theme', 'dark'); } CL[0].level = 'poczatkujacy'; CL[0].appMode = 'simple'; CL[0].appModeAt = new Date().toISOString(); CL[0].workoutMenu = { cue: on };
        window.EX_CUES = [{ id: 'cue_a', trainerId: 't1', name: 'Rozpiętki na maszynie (Pec Deck)', status: 'approved', prep: ['Usiądź prosto'], move: ['Kontroluj rozciągnięcie, bez szarpania'] }]; _cw.exercises[0].name = 'Rozpiętki na maszynie (Pec Deck)'; _cw.exercises[0].note = 'Priorytet: środek klatki'; _cw.sheet = null; _cw.cgPrep = { 0: 1 }; try { localStorage.removeItem('pl_guide_v1:c1'); } catch (e) {} cwRender(); await new Promise((r) => setTimeout(r, 500));
        const v = document.querySelector('.cs-s-media'), sc = document.querySelector('.cs-ex-scroll'), g = document.querySelector('.cs-s-grid').getBoundingClientRect(), f = document.querySelector('.cs-ex-foot').getBoundingClientRect();
        return { cue: !!document.querySelector('[data-cg-cue]'), v: v ? v.offsetHeight : 0, w: v ? v.offsetWidth : 0, fits: sc.scrollHeight <= sc.clientHeight + 1 && g.bottom <= f.top + 1 };
      }, on);
      const on = await m2(true), off = await m2(false);
      ok(w + 'x' + h + ': bez paska film większy, wszystko mieści się bez przewijania', on.cue && !off.cue && off.v > on.v && off.v <= off.w && off.fits, JSON.stringify({ on, off }));
      console.log('     film:', on.v, '→', off.v, 'px');
      if (process.env.MENU_SHOTS) await page.screenshot({ path: process.env.MENU_SHOTS + '/cwiczenie-' + w + '.png' });
    }
    ok('bez błędów JS', !errors.length, errors.join(' | '));
  } finally { await b.close(); }
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
