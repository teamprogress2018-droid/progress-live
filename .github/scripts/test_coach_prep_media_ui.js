#!/usr/bin/env node
'use strict';
/** Krok „Przygotuj się”: zdjęcie ćwiczenia, grafika maszyny i nazwa sprzętu; główny przycisk zawsze widoczny. */
const { chromium } = require('playwright');
const URL = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080') + '/index.html?nocache=prepmedia';
let failed = 0; const ok = (n, c, x) => { console.log((c ? 'OK   ' : 'FAIL ') + n + (c || !x ? '' : ' — ' + x)); if (!c) failed++; };
(async () => {
  const b = await chromium.launch(); const errors = []; let broken = false;
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); const page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/^https:\/\//, (r) => (r.request().resourceType() === 'image' && !broken ? r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect width="600" height="600" fill="#fff"/><circle cx="300" cy="300" r="280" fill="none" stroke="#888" stroke-width="12"/></svg>' }) : r.abort()));
  await page.route('**/assets/guide/progress-photos/**', r => broken ? r.abort() : r.continue());
  try {
    await page.goto(URL, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(700);
    const show = (name, mode) => page.evaluate(async ({ name, mode }) => {
      window._uid = 'u1'; window._trainerId = 't1'; window._clientId = 'c1'; window._clientAppMode = true; window._pgNoBuiltin = true; window.tenantSessionGeneration = 1; window._tenantDataReady = true; window._db = {}; localStorage.clear();
      window.notify = () => {}; window._doc = (_d, col, id) => ({ col, id }); window._getDoc = async () => ({ exists: () => false, data: () => null }); window.persistById = async (_c, o) => o;
      window.CL = [{ id: 'c1', trainerId: 't1', name: 'Testowa Klientka', status: 'active', level: 'poczatkujacy', guideMode: 'guide', appMode: mode, preferredWeekdays: [new Date().getDay()] }];
      window.PL = [{ id: 'p1', clientId: 'c1', trainerId: 't1', name: 'Plan', weekKeys: ['w1'], currentWeek: 'w1', startDate: todayYmd(), days: [{ day: 'Dzień 1', exercises: [{ name, sets: '3', reps: '10', kg: '', rest: '60s' }] }] }];
      window.SE = []; window.TASKS = []; window.PACKAGES = []; window.MSGS = { c1: [] }; window.METRIC_ENTRIES = []; window.SETTINGS = { profile: { name: 'Trener' }, brand: {}, clientApp: { visibleSections: {} }, contact: {} };
      window.EX_CUES = [{ id: 'cue_a', trainerId: 't1', name, status: 'approved', prep: ['Ustaw się wygodnie'], move: ['Ruch spokojny'] }];
      document.documentElement.setAttribute('data-theme', 'dark'); window._cw = null; enterClientLiveShell(); csStart('p1', 0); _cw.phase = 'exercise'; cwRender(); await new Promise((q) => setTimeout(q, 500));
      const root = document.querySelector('[data-cg-prep]'); if (!root) return { prep: false };
      const pic = (k) => { const i = root.querySelector('[data-cg-pm="' + k + '"] img'); return i ? { ok: i.naturalWidth > 0, src: i.getAttribute('src'), h: i.offsetHeight } : null; };
      const f = root.querySelector('[data-cg-ready]').getBoundingClientRect(); const st = root.querySelector('.cg-steps').getBoundingClientRect(); const foot = root.querySelector('.cs-ex-foot').getBoundingClientRect();
      return { prep: true, photo: pic('photo'), equip: pic('equip'), eq: (root.querySelector('[data-cg-equip]') || {}).textContent || '', cta: f.bottom <= innerHeight, steps: st.bottom <= foot.top, wide: root.scrollWidth <= innerWidth };
    }, { name, mode });
    for (const mode of ['simple', 'full']) {
      let r = await show('Hollow body hold', mode);
      ok(mode + ': ćwiczenie bez maszyny — zdjęcie i „Bez maszyny”', r.prep && r.photo && r.photo.ok && /hollow-hold/.test(r.photo.src) && r.photo.h > 150 && !r.equip && /Bez maszyny/.test(r.eq) && r.cta && r.steps, JSON.stringify(r));
      if (process.env.PREP_SHOTS && mode === 'simple') await page.screenshot({ path: process.env.PREP_SHOTS + '/prep-hollow.png' });
      r = await show('Rozpiętki na maszynie (Pec Deck)', mode);
      ok(mode + ': ćwiczenie na maszynie — grafika maszyny i zdjęcie', r.prep && r.equip && r.equip.ok && /EQ008/.test(r.equip.src) && r.photo && r.photo.ok && /pec deck/i.test(r.eq) && r.cta && r.steps && r.wide, JSON.stringify(r));
      if (process.env.PREP_SHOTS && mode === 'simple') await page.screenshot({ path: process.env.PREP_SHOTS + '/prep-maszyna.png' });
    }
    let r = await show('Prostowanie ramion na wyciągu (linka, uchwyt V)', 'simple');
    ok('inna nazwa w planie: grafika wyciągu i zdjęcie', r.equip && /EQ006/.test(r.equip.src) && r.photo && r.photo.ok, JSON.stringify(r));
    r = await show('Abdukcja biodra maszyna', 'simple');
    ok('grafika z uwagą „sprawdź” nie trafia do klientki', r.prep && !r.equip && r.photo, JSON.stringify(r));
    await page.setViewportSize({ width: 375, height: 667 }); r = await show('Rozpiętki na maszynie (Pec Deck)', 'simple');
    ok('mały iPhone: wskazówka i „Jestem gotowy” widoczne', r.cta && r.steps && r.wide, JSON.stringify(r));
    broken = true; r = await show('Przysiad Goblet', 'simple');
    ok('zdjęcie się nie wczytało: ramka znika, krok działa', r.prep && !r.photo && r.cta, JSON.stringify(r));
    const wrong = await page.evaluate(() => [['Brzuszki rowerowe'], ['Uginanie ud na ślizgach'], ['Przysiad przy ścianie'], ['RDL jednonóż'], ['Burpees'], ['Hollow rock'], ['Martwy ciąg kettlebell'], ['Wysokie kolana']].map(([n]) => [n, exThumbUrl(n)]).filter(([, u]) => u && /Rowing_Stationary|Barbell_Curl|Linear_Accel|Cable_Kickback|Spider_Crawl|Hanging_Pike|One-Legged_Deadlift|Running_Treadmill/.test(u)).map((x) => x.join(' → ')));
    ok('mylące zdjęcia z zewnętrznej bazy nie są pokazywane', !wrong.length, wrong.join(' | '));
    const kept = await page.evaluate(() => ['Wioślarz', 'Uginanie biceps sztangą', 'Przysiad Goblet', 'Palce do drążka', 'Brzuszki klasyczne', 'Wyprosty nóg maszyna', 'Wejścia na skrzynię', 'Prostowanie tricepsa wyciąg'].filter((n) => !exThumbUrl(n)));
    ok('poprawne zdjęcia zostają', !kept.length, kept.join());
    ok('nieznane ćwiczenie: krok bez obrazu i bez zgadywania sprzętu', await show('Zupełnie własne ćwiczenie', 'simple').then((x) => x.prep && !x.photo && !x.equip && !x.eq));
    ok('bez błędów JS', !errors.length, errors.join(' | '));
  } finally { await b.close(); }
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
