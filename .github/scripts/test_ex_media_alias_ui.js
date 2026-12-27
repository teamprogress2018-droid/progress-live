#!/usr/bin/env node
'use strict';
/** Ćwiczenie z planu o innej nazwie niż w bibliotece ma obraz i film; inne ruchy nie dostają cudzego materiału. */
const { chromium } = require('playwright');
const URL = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080') + '/index.html?nocache=media-alias';
let failed = 0;
const ok = (n, c, x) => { console.log((c ? 'OK   ' : 'FAIL ') + n + (c || !x ? '' : ' — ' + x)); if (!c) failed++; };
const NAME = 'Prostowanie ramion na wyciągu (linka, uchwyt V)';
(async () => {
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  try {
    await page.route(/^https:\/\//, (r) => (r.request().resourceType() === 'image'
      ? r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect width="600" height="600" fill="#fff"/></svg>' }) : r.abort()));
    await page.goto(URL, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(800);
    const r = await page.evaluate((N) => {
      const same = (a, lib) => !!exThumbUrl(lib) && exThumbUrl(a) === exThumbUrl(lib) && exGifUrl(a) === exGifUrl(lib);
      const pairs = [[N, 'Prostowanie tricepsa wyciąg'], ['Prostowanie nóg na maszynie', 'Wyprosty nóg maszyna'], ['Wypychanie nóg na suwnicy', 'Wyciskanie nogami'], ['Hack przysiad', 'Przysiad hack maszyna'],
        ['Ściąganie drążka do klatki', 'Ściąganie drążka wyciąg'], ['Wznosy bokiem na wyciągu', 'Unoszenie wyciągiem bokiem'], ['Wznosy bokiem z hantlami', 'Unoszenie bokiem'], ['Odwodzenie nóg na maszynie', 'Abdukcja biodra maszyna'],
        ['Przywodzenie nóg na maszynie', 'Przywodzenie biodra maszyna'], ['Hip thrust na maszynie', 'Wypychanie bioder na maszynie'], ['Allahy', 'Brzuszki na wyciągu'], ['Martwy ciąg', 'Martwy ciąg klasyczny'], ['OHP ze sztangą', 'Wyciskanie żołnierskie OHP'],
        ['Rozpiętki na bramie', 'Rozpiętki na wyciągu'], ['Przyciąganie liny do twarzy', 'Ściąganie do twarzy (face pull)'], ['Przyciąganie wyciągu dolnego do brzucha', 'Wiosłowanie wyciągiem siedząc']];
      // Z nową biblioteką zdjęcia dla dokładnych nazw mają pierwszeństwo.
      // Alias zachowuje poprzednie medium, bez automatycznego przypisywania nowej fotografii innego uchwytu/rozstawu.
      const photoFor=window.progressPhotoFor;
      window.progressPhotoFor=()=>null;
      const oldBad=pairs.filter(([a,l])=>!same(a,l)).map(x=>x.join(' ≠ '));
      const legacy=pairs.map(([a,l])=>[a,l,exThumbUrl(a),exGifUrl(a)]);
      window.progressPhotoFor=photoFor;
      const changed=legacy.filter(([a,l,thumb,film])=>exThumbUrl(a)!==thumb||exGifUrl(a)!==film);
      const wrongNew=legacy.filter(([a])=>/assets\/guide\/progress-photos\//.test(exThumbUrl(a)));
      return { bad:oldBad,changed,wrongNew,newExact:!!photoFor('Prostowanie tricepsa wyciąg')&&exThumbUrl('Prostowanie tricepsa wyciąg')===photoFor('Prostowanie tricepsa wyciąg').thumb,libNull: libExerciseByName(N),
        other: ['Prostowanie ramion na wyciągu (nad głową)', 'Prostowanie ramion na wyciągu (jednorącz)', 'Martwy ciąg (hantle)', 'Zupełnie nieznane ćwiczenie'].map((n) => exMediaAlias(n)).filter(Boolean) };
    }, NAME);
    ok('inne nazwy tych samych ćwiczeń mają obraz i film z biblioteki', !r.bad.length, r.bad.join(' | '));
    ok('alias zachowuje dotychczasowe medium i film',!r.changed.length,JSON.stringify(r.changed));
    ok('nowa fotografia tylko dla dokładnej nazwy, nie wariantu aliasu V',r.newExact&&!r.wrongNew.length,JSON.stringify(r.wrongNew));
    ok('inny wariant ruchu nie dostaje cudzego obrazu', !r.other.length, r.other.join());
    ok('dopasowanie do biblioteki (progresja, historia) bez zmian', r.libNull === null);
    ok('własny materiał trenera ma pierwszeństwo', await page.evaluate((N) => { window.EX_GIF_REMOTE = { [exerciseMediaKey(N)]: 'https://example.com/wlasny.gif' }; const u = exThumbUrl(N); window.EX_GIF_REMOTE = {}; return u === 'https://example.com/wlasny.gif'; }, NAME));
    const scr = await page.evaluate(async (N) => {
      localStorage.clear(); window._uid = 'u1'; window._trainerId = 't1'; window._clientId = 'c1'; window._clientAppMode = true; window.tenantSessionGeneration = 1; window._tenantDataReady = true; window._db = {};
      window.notify = () => {}; window._doc = (_d, col, id) => ({ col, id }); window._getDoc = async () => ({ exists: () => false, data: () => null }); window.persistById = async (_c, o) => o;
      window.CL = [{ id: 'c1', trainerId: 't1', name: 'Testowa Klientka', status: 'active', appMode: 'simple', preferredWeekdays: [new Date().getDay()] }];
      window.PL = [{ id: 'p1', clientId: 'c1', trainerId: 't1', name: 'Plan', weekKeys: ['w1'], currentWeek: 'w1', startDate: todayYmd(), days: [{ day: 'Dzień 1', exercises: [{ name: N, sets: '4', reps: '12-14', kg: '32.5', rest: '60s' }] }] }];
      window.SE = []; window.TASKS = []; window.PACKAGES = []; window.MSGS = { c1: [] }; window.METRIC_ENTRIES = []; window.SETTINGS = { profile: { name: 'Trener' }, brand: {}, clientApp: { visibleSections: {} }, contact: {} };
      document.documentElement.setAttribute('data-theme', 'dark'); enterClientLiveShell(); csStart('p1', 0); _cw.phase = 'exercise'; _cw.pg = { 0: 'done' }; /* kroki „Znajdź maszynę” (27.12) sprawdza test_guide_unknown_equipment_ui.js */ cwRender(); await new Promise((q) => setTimeout(q, 900));
      const m = document.querySelector('.cs-s-media'); const i = m && m.querySelector('img');
      return { img: !!i && i.naturalWidth > 0, h: m ? m.offsetHeight : 0, play: !!document.querySelector('[data-cs-play] .cs-video-play'), title: (document.querySelector('.cs-s-name') || {}).textContent };
    }, NAME);
    ok('ekran ćwiczenia (Prosty): duży obraz, ▶ filmu i nazwa z planu bez zmian', scr.img && scr.h > 200 && scr.play && scr.title === NAME, JSON.stringify(scr));
    if (process.env.ALIAS_SHOT) await page.screenshot({ path: process.env.ALIAS_SHOT });
    ok('bez błędów JS', !errors.length, errors.join(' | '));
  } finally { await b.close(); }
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
