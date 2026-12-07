#!/usr/bin/env node
'use strict';
/**
 * IC 3.0 etap 3 w przeglądarce (atrapa Firebase, prawdziwe pliki wideo z fixtures):
 * Vision — trener: „Porównaj i oznacz”, dwa filmy obok siebie, klatka po klatce, uwaga tekstowa i strzałka na klatce,
 * zapis videoNotes + wiadomość z [uwagi:…] (znacznik ukryty w czacie); klient: „Zobacz uwagi na filmie”, lista uwag,
 * zatrzymanie filmu przy uwadze, bez narzędzi trenera.
 * „Zjedzone” — klient: blok na Dzisiaj i w Diecie, odhaczanie / cofanie / „Inaczej”, zapis mealLogs, kolejka bez sieci;
 * trener: karta „Zjedzone — ostatnie 7 dni”. 390 × 844 i 360 × 640.
 */
const { chromium } = require('playwright');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const ORIGIN = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080');
const URL = ORIGIN + '/index.html?today=d&nocache=ic3e3';

async function boot(page) {
  await page.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  await page.evaluate((origin) => {
    try { localStorage.clear(); } catch (e) {}
    window._uid = 'cs-client'; window._trainerId = 'cs-trainer'; window._clientId = 'c1'; window._clientAppMode = true;
    window.tenantSessionGeneration = 1; window._tenantDataReady = true; window._db = { fixture: 'ic3e3' };
    window._notes = []; window.notify = (m) => window._notes.push(m);
    const fs = {}; window.__fs = fs;
    const clone = (x) => JSON.parse(JSON.stringify(x));
    window._doc = (_db, col, id) => ({ col, id });
    window._col = (_db, col) => ({ col });
    window._where = (k, op, v) => ({ k, v });
    window._query = (c, ...w) => ({ col: c.col, w });
    window._get = async (q) => { const docs = Object.keys(fs).filter((k) => k.startsWith(q.col + '/')).map((k) => fs[k]).filter((d) => q.w.every((f) => d[f.k] === f.v));
      return { forEach: (fn) => docs.forEach((d) => fn({ id: d.id, data: () => clone(d) })) }; };
    window._getDoc = async (ref) => { const d = fs[ref.col + '/' + ref.id]; return { exists: () => !!d, data: () => clone(d) }; };
    window.__failWrites = false;
    window._setDoc = async (ref, d) => { if (window.__failWrites) { const e = new Error('unavailable'); e.code = 'unavailable'; throw e; } fs[ref.col + '/' + ref.id] = clone(d); };
    window.persistById = async (col, obj) => { fs[col + '/' + obj.id] = clone(obj); return obj; };
    window._storage = {}; window._storageRef = (s, p) => ({ p }); window._uploadBytes = async () => ({}); window._deleteObject = async () => {};
    window.__blobs = 0;
    window._getBlob = async (ref) => { window.__blobs++; const f = /v_a/.test(ref.p) ? 'pip-a.webm' : 'pip-b.webm'; return (await fetch(origin + '/.github/scripts/fixtures/' + f)).blob(); };
    const today = new Date(); const p2 = (n) => String(n).padStart(2, '0');
    const day = (i) => ({ n: 'Dzień ' + (i + 1), m: [{ n: 'Śniadanie', k: 500, i: [] }, { n: 'Obiad', k: 700, i: [] }, { n: 'Kolacja', k: 500, i: [] }] });
    window.CL = [{ id: 'c1', trainerId: 'cs-trainer', name: 'Anna Nowak', status: 'active', goal: 'Redukcja',
      dietPlan: { status: 'zatwierdzony', source: 'plan-klienta', approvedAt: new Date(Date.now() - 864e5).toISOString(),
        plan: { form: 'week', kcal: 1700, p: 120, f: 55, c: 180, days: [0, 1, 2, 3, 4, 5, 6].map(day), shop: [], shopDays: 7, people: 1 } } }];
    window.PL = []; window.SE = []; window.TASKS = []; window.PACKAGES = []; window.METRIC_ENTRIES = [];
    const iso = (d) => new Date(Date.now() - d * 864e5).toISOString();
    window.MSGS.c1 = [
      { id: 'm1', clientId: 'c1', trainerId: 'cs-trainer', out: false, text: '🎥 Film techniki: Przysiad goblet\nTrening: Nogi\n[film:v_aaaaaa.webm]', time: '10:00', createdAt: iso(30) },
      { id: 'm2', clientId: 'c1', trainerId: 'cs-trainer', out: false, text: '🎥 Film techniki: Przysiad goblet\nTrening: Nogi\n[film:v_bbbbbb.webm]', time: '11:00', createdAt: iso(1) },
    ];
    window.SETTINGS = { profile: { name: 'Trener' }, brand: {}, clientApp: { visibleSections: {} }, contact: {} };
    window.__todayKey = today.getFullYear() + '-' + p2(today.getMonth() + 1) + '-' + p2(today.getDate());
    enterClientLiveShell();
  }, ORIGIN);
  await page.waitForSelector('.cs-today');
}
const sleep = (page, ms) => page.waitForTimeout(ms);

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await boot(page);

  /* ---------- „Zjedzone” u klienta ---------- */
  await page.waitForSelector('[data-ml="today"]');
  let t = await page.evaluate(() => document.querySelector('[data-ml="today"]').innerText.replace(/\s+/g, ' '));
  ok('Dzisiaj: blok „Zjedzone dziś” z posiłkami dnia i licznikiem', /Zjedzone dziś 0 z 3/.test(t) && /Śniadanie/.test(t) && /Obiad/.test(t) && /Kolacja/.test(t), t);
  await page.click('[data-ml="today"] [data-ml-meal="Śniadanie"][data-ml-st="eaten"]');
  await page.waitForFunction(() => { const d = window.__fs['mealLogs/ml_c1_' + window.__todayKey]; return d && d.eaten.length === 1; });
  const d1 = await page.evaluate(() => window.__fs['mealLogs/ml_c1_' + window.__todayKey]);
  ok('zapis mealLogs: id, pola i licznik', d1.id === 'ml_c1_' + d1.date && d1.trainerId === 'cs-trainer' && d1.total === 3 && JSON.stringify(d1.eaten) === '["Śniadanie"]' && Object.keys(d1).sort().join(',') === 'clientId,date,eaten,id,skipped,swapped,total,trainerId,updatedAt', JSON.stringify(d1));
  ok('licznik 1 z 3 i aria-pressed', await page.evaluate(() => /1 z 3/.test(document.querySelector('[data-ml="today"] [data-ml-count]').innerText) && document.querySelector('[data-ml="today"] [data-ml-meal="Śniadanie"][data-ml-st="eaten"]').getAttribute('aria-pressed') === 'true'));
  ok('fokus zostaje na przycisku po przerysowaniu', await page.evaluate(() => document.activeElement && document.activeElement.matches('[data-ml-meal="Śniadanie"][data-ml-st="eaten"]')));
  await page.click('[data-ml="today"] [data-ml-meal="Obiad"][data-ml-st="swapped"]');
  await page.click('[data-ml="today"] [data-ml-meal="Śniadanie"][data-ml-st="eaten"]');
  await page.waitForFunction(() => { const d = window.__fs['mealLogs/ml_c1_' + window.__todayKey]; return d && d.eaten.length === 0 && d.swapped.length === 1; });
  ok('cofnięcie i „Inaczej”', /„Inaczej” = zjadłeś coś innego/.test(await page.evaluate(() => document.querySelector('[data-ml="today"]').innerText)));
  // Bez sieci: wpis czeka w telefonie i idzie po „online”.
  await page.evaluate(() => { window.__failWrites = true; });
  await page.click('[data-ml="today"] [data-ml-meal="Kolacja"][data-ml-st="eaten"]');
  await page.waitForFunction(() => /wyślę, gdy wróci internet/.test(document.querySelector('[data-ml="today"]').innerText));
  ok('bez sieci: komunikat i kolejka w telefonie', await page.evaluate(() => !!localStorage.getItem('pl_ml_pending_v1:c1') && window.__fs['mealLogs/ml_c1_' + window.__todayKey].eaten.length === 0));
  await page.evaluate(() => { window.__failWrites = false; window.dispatchEvent(new Event('online')); });
  await page.waitForFunction(() => window.__fs['mealLogs/ml_c1_' + window.__todayKey].eaten.includes('Kolacja') && !localStorage.getItem('pl_ml_pending_v1:c1'));
  ok('po powrocie sieci wpis wysłany', true);
  await page.evaluate(() => setClientLiveScreen('food'));
  await page.waitForSelector('[data-ml="food"]');
  ok('Dieta: ten sam blok ze stanem', /1 z 3/.test(await page.evaluate(() => document.querySelector('[data-ml="food"] [data-ml-count]').innerText)));
  await page.setViewportSize({ width: 360, height: 640 });
  const fit = await page.evaluate(() => { const b = document.querySelector('[data-ml="food"]'); const small = [...b.querySelectorAll('button')].filter((x) => x.getBoundingClientRect().height < 44).length; return { small, over: b.scrollWidth > b.clientWidth + 1 }; });
  ok('360 px: przyciski ≥ 44 px, bez poziomego przewijania', fit.small === 0 && !fit.over, JSON.stringify(fit));
  await page.setViewportSize({ width: 390, height: 844 });

  /* ---------- Vision: trener ---------- */
  await page.evaluate(() => {
    window._clientAppMode = false; window._uid = 'cs-trainer';
    const box = document.createElement('div'); box.id = 'vc-test'; document.body.appendChild(box);
    box.innerHTML = cvChatCardHTML(window.MSGS.c1[1], { viewer: 'trainer', clientId: 'c1' }) + '<div id="vc-client-card">' + cvChatCardHTML(window.MSGS.c1[1], { viewer: 'client' }).replace(/vc-open/g, 'X') + '</div>';
  });
  ok('karta filmu trenera: „Porównaj i oznacz” obok „Odtwórz”', await page.evaluate(() => /Odtwórz/.test(document.getElementById('vc-test').innerText) && !!document.querySelector('#vc-test [data-act="vc-open"][data-file="v_bbbbbb.webm"]')));
  await page.click('#vc-test [data-act="vc-open"]');
  await page.waitForSelector('#vc-modal');
  await page.waitForFunction(() => { const v = document.querySelector('[data-vc-video="a"]'); return v && v.readyState >= 1; });
  ok('okno: tytuł z ćwiczeniem, lista do porównania bez tego samego filmu', await page.evaluate(() => /Porównaj i oznacz · Przysiad goblet/.test(document.getElementById('vc-h').innerText) && [...document.querySelectorAll('#vc-cmp option')].map((o) => o.value).join(',') === ',v_aaaaaa.webm'));
  await page.selectOption('#vc-cmp', 'v_aaaaaa.webm');
  await page.waitForFunction(() => { const v = document.querySelector('[data-vc-video="b"]'); return v && v.readyState >= 1; });
  ok('dwa filmy obok siebie (drugi z prywatnej ścieżki)', await page.evaluate(() => document.querySelectorAll('#vc-modal video').length === 2 && document.querySelector('.vc-panes').classList.contains('is-two')));
  for (let i = 0; i < 5; i++) await page.click('#vc-modal [data-vc="step"][data-d="0.1"]');
  await page.waitForFunction(() => /0:00,5/.test(document.querySelector('[data-vc-time]').textContent));
  ok('klatka po klatce: oba filmy przesunięte razem', await page.evaluate(() => Math.abs(document.querySelector('[data-vc-video="b"]').currentTime - 0.5) < 0.06));
  await page.fill('#vc-text', 'Kolana idą do środka — wypchnij je na zewnątrz');
  await page.click('#vc-modal [data-vc="add"]');
  for (let i = 0; i < 10; i++) await page.click('#vc-modal [data-vc="step"][data-d="0.1"]');
  await page.click('#vc-modal [data-vc="tool"][data-k="arrow"]');
  const box = await page.evaluate(() => { const r = document.querySelector('[data-vc-canvas="a"]').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  await page.mouse.move(box.x + box.w * 0.3, box.y + box.h * 0.3); await page.mouse.down();
  await page.mouse.move(box.x + box.w * 0.6, box.y + box.h * 0.7, { steps: 5 }); await page.mouse.up();
  ok('strzałka narysowana na klatce', await page.evaluate(() => window._vc.draft.length === 1 && window._vc.draft[0].k === 'arrow'));
  await page.click('#vc-modal [data-vc="add"]');
  t = await page.evaluate(() => document.querySelector('#vc-modal .vc-notes').innerText.replace(/\s+/g, ' '));
  ok('lista uwag z czasem i zaznaczeniem', /0:00,5 Kolana idą do środka/.test(t) && /0:01,5 \(zaznaczenie\) · 1 zazn\./.test(t), t);
  await page.click('#vc-modal [data-vc="send"]');
  await page.waitForFunction(() => !!window.__fs['videoNotes/vn_v_bbbbbb.webm']);
  const vn = await page.evaluate(() => ({ d: window.__fs['videoNotes/vn_v_bbbbbb.webm'], m: window.MSGS.c1[window.MSGS.c1.length - 1] }));
  ok('zapis videoNotes: plik, klient, 2 uwagi, strzałka w 0–1', vn.d.clientId === 'c1' && vn.d.trainerId === 'cs-trainer' && vn.d.notes.length === 2 && vn.d.notes[1].shapes[0].p.every((x) => x >= 0 && x <= 1), JSON.stringify(vn.d));
  ok('wiadomość do klienta ze znacznikiem', vn.m.out === true && /^📝 Uwagi do filmu techniki: Przysiad goblet/.test(vn.m.text) && /\[uwagi:v_bbbbbb\.webm\]$/.test(vn.m.text), vn.m.text);
  ok('znacznik ukryty w czacie', await page.evaluate((txt) => !/\[uwagi/.test(msgDisplayText(txt)) && !/\[uwagi/.test(capStripOdTags(txt)), vn.m.text));
  await page.keyboard.press('Escape');
  ok('Escape zamyka okno', await page.evaluate(() => !document.getElementById('vc-modal')));

  /* ---------- Vision: klient ---------- */
  await page.evaluate(() => {
    window._clientAppMode = true; window._uid = 'cs-client';
    const m = window.MSGS.c1[window.MSGS.c1.length - 1];
    document.getElementById('vc-test').innerHTML = cvChatCardHTML(m, { viewer: 'client' }) + cvChatCardHTML(window.MSGS.c1[1], { viewer: 'client' });
  });
  ok('klient: karta „Zobacz uwagi na filmie”, bez „Porównaj i oznacz”', await page.evaluate(() => !!document.querySelector('#vc-test [data-act="vc-view"]') && !document.querySelector('#vc-test [data-act="vc-open"]')));
  await page.click('#vc-test [data-act="vc-view"]');
  await page.waitForFunction(() => document.querySelectorAll('#vc-modal .vc-note-go').length === 2);
  ok('klient: uwagi trenera bez narzędzi edycji', await page.evaluate(() => /Uwagi trenera · Przysiad goblet/.test(document.getElementById('vc-h').innerText) && !document.querySelector('#vc-modal [data-vc-add], #vc-modal [data-vc="send"], #vc-modal [data-vc="del"], #vc-cmp')));
  await page.waitForFunction(() => { const v = document.querySelector('[data-vc-video="a"]'); return v && v.readyState >= 2; });
  await page.click('#vc-modal [data-vc="play"]');
  await page.waitForFunction(() => window._vc && !window._vc.playing && window._vc.cur === 0, null, { timeout: 8000 });
  t = await page.evaluate(() => document.querySelector('[data-vc-shown]').textContent);
  ok('film zatrzymuje się przy pierwszej uwadze i pokazuje tekst', /Uwaga 0:00,5: Kolana idą do środka/.test(t), t);
  await page.click('#vc-modal .vc-note-go[data-i="1"]');
  ok('klik w uwagę: skok do czasu i rysunek', await page.evaluate(() => Math.abs(document.querySelector('[data-vc-video="a"]').currentTime - 1.5) < 0.06 && /zaznaczenie na filmie/.test(document.querySelector('[data-vc-shown]').textContent)));
  await page.setViewportSize({ width: 360, height: 640 });
  const vfit = await page.evaluate(() => { const c = document.querySelector('.vc-card'); return { over: c.scrollWidth > c.clientWidth + 1, small: [...c.querySelectorAll('button')].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 44).map((b) => b.innerText) }; });
  ok('360 px: okno bez poziomego przewijania, przyciski ≥ 44 px', !vfit.over && vfit.small.length === 0, JSON.stringify(vfit));
  await page.click('#vc-modal [data-vc="close"]');

  /* ---------- „Zjedzone” u trenera ---------- */
  await page.setViewportSize({ width: 1280, height: 900 });
  const tc = await page.evaluate(async () => {
    window._clientAppMode = false; window._uid = 'cs-trainer';
    let host = document.getElementById('cp-body'); if (!host) { host = document.createElement('div'); host.id = 'cp-body'; document.body.appendChild(host); }
    window.renderCPPlan(window.CL[0]); await new Promise((r) => setTimeout(r, 200));
    const el = document.getElementById('ml-card'); return el ? el.innerText.replace(/\s+/g, ' ') : '';
  });
  ok('trener: karta „Zjedzone — ostatnie 7 dni” z dzisiejszym wpisem', /ZJEDZONE — OSTATNIE 7 DNI/.test(tc) && /zjedzone 1 z 3 · inaczej: Obiad/.test(tc) && /nic nie zaznaczono/.test(tc), tc);

  ok('brak błędów strony', errors.length === 0, errors.join(' | '));
  await browser.close();
  if (failed) { console.error(failed + ' failed'); process.exit(1); }
  console.log('All IC3 stage 3 UI tests passed');
})().catch((e) => { console.error(e); process.exit(1); });
