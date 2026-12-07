#!/usr/bin/env node
'use strict';
/**
 * Panel klienta „Prowadzony” (client-guided.js / client-guided.css) — wizualizacja Piotra 7.12.
 *  1) Dzisiaj: „Dzień dobry, [imię]”, JEDNA karta treningu (nazwa, partie, czas, „0/6”, „Rozpocznij trening”),
 *     tylko dwa małe wiersze (Wiadomość od trenera, Seria treningów), bez płatności i kafelków; pasek Dzisiaj · Plan · Postępy · Więcej.
 *  2) Trening: nazwa treningu, „Ćwiczenie k z n”, pasek postępu, wyciszenie; „Seria k z n”, „Poprzednio: …”, pola Ciężar | Powtórzenia,
 *     jeden „Zatwierdź serię”, przerwa pod przyciskiem z pauzą / wznowieniem / pominięciem, link „Historia” (bez „⋯”).
 *  3) Ukończenie: „Świetna robota, [imię]!”, czas / serie / rekordy, wiadomość trenera, „Zobacz postępy” + „Wróć do Dzisiaj”.
 *  Offline: serie zapisują się w telefonie, trening kończy się bez sieci. Więcej: płatności i zadania w „Na dziś”.
 *  Ekrany: 390 × 844, 360 × 640, tekst 125%, ciemny motyw. Zrzuty: GUIDED_SHOTS (domyślnie /tmp/guided-shots).
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const URL = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080') + '/index.html?nocache=guided';
const SHOTS = process.env.GUIDED_SHOTS || '/tmp/guided-shots';
fs.mkdirSync(SHOTS, { recursive: true });

async function boot(page, o) {
  o = o || {};
  await page.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  await page.evaluate((o) => {
    try { localStorage.clear(); sessionStorage.clear(); } catch (e) {}
    if (o.theme) localStorage.setItem('pl_client_theme_v1:c1', o.theme);
    if (o.fontScale) document.documentElement.style.fontSize = (16 * o.fontScale) + 'px';
    window._uid = 'u1'; window._trainerId = 't1'; window._clientId = 'c1'; window._clientAppMode = true;
    window.tenantSessionGeneration = 1; window._tenantDataReady = true; window._db = { fixture: 'guided' };
    window._notes = []; window.notify = (m) => window._notes.push(m);
    const fsx = {}; window.__fs = fsx; window.__offline = false;
    window._doc = (_db, col, id) => ({ col, id });
    window._getDoc = async (ref) => {
      if (window.__offline) { const e = new Error('unavailable'); e.code = 'unavailable'; throw e; }
      const d = fsx[ref.col + '/' + ref.id];
      return { exists: () => !!d, data: () => d && JSON.parse(JSON.stringify(d)) };
    };
    window.persistById = async (col, obj) => {
      if (window.__offline) return null;
      const c = JSON.parse(JSON.stringify(obj)); delete c._fbId; fsx[col + '/' + obj.id] = c; return obj;
    };
    const t = todayYmd();
    const back = (k) => { const x = new Date(t + 'T12:00:00'); x.setDate(x.getDate() - k); return x.toISOString().slice(0, 10); };
    const wd = new Date().getDay();
    window.CL = [{ id: 'c1', trainerId: 't1', name: 'Ania Kowalska', status: 'active', preferredWeekdays: [wd],
      finishMsg: o.noMsg ? null : { text: 'Brawo za konsekwencję. Jutro regeneracja.' } }];
    const ex = (n, kg, note) => ({ name: n, sets: '3', reps: '10', kg: String(kg), rest: '90s', note: note || '' });
    window.PL = [{ id: 'p1', clientId: 'c1', trainerId: 't1', name: 'Plan', weekKeys: ['w1', 'w2'], currentWeek: 'w1', startDate: back(30),
      days: [{ day: 'Trening PUSH', muscles: 'Klatka · barki · triceps', exercises: [
        ex('Wyciskanie hantli na ławce skośnej', 20, 'Łopatki ściągnięte. Ruch kontrolowany.'), ex('Wyciskanie żołnierskie', 15), ex('Rozpiętki', 8),
        ex('Unoszenie bokiem', 6), ex('Prostowanie ramion na wyciągu', 15), ex('Pompki', 0)] }] }];
    // Historia: poprzedni trening z tym samym ćwiczeniem (20 kg × 10) — źródło „Poprzednio” i porównania rekordów.
    window.SE = o.noData ? [] : [1, 2].map((k) => ({ id: 'h' + k, clientId: 'c1', trainerId: 't1', source: 'client', status: 'completed', date: back(7 * k), planId: 'p1', dayIdx: 0,
      exercises: [{ name: 'Wyciskanie hantli na ławce skośnej', loadUnit: 'kg', sets: [{ kg: 20, reps: 10, done: true }, { kg: 20, reps: 10, done: true }, { kg: 20, reps: 9, done: true }] }] }));
    window.MSGS = { c1: o.noData ? [] : [{ id: 'm1', clientId: 'c1', out: true, kind: 'direct', text: 'Dziś skup się na technice, nie na ciężarze.', createdAt: new Date().toISOString() }] };
    window.TASKS = [{ id: 'k1', clientId: 'c1', trainerId: 't1', title: 'Nawodnienie min. 2 l', type: 'habit', status: 'open', createdAt: back(3) }];
    window.PACKAGES = [{ id: 'pk1', clientId: 'c1', trainerId: 't1', title: '8 treningów', price: 800, sessions: 8, sessionsUsed: 0, payStatus: 'pending', status: 'active', paymentRequestedAt: new Date().toISOString() }];
    window.METRIC_ENTRIES = [];
    window.SETTINGS = { profile: { name: 'Piotr' }, brand: {}, clientApp: { visibleSections: {} }, contact: {} };
    if (typeof applyBrandTheme === 'function') applyBrandTheme(window.SETTINGS);
    enterClientLiveShell(); setClientLiveScreen('home');
  }, o);
  await page.waitForTimeout(300);
}
const small = (page, sel) => page.evaluate((sel) => [...document.querySelectorAll(sel)].filter((b) => b.offsetParent && (b.getBoundingClientRect().height < 44 || b.getBoundingClientRect().width < 44))
  .map((b) => (b.getAttribute('aria-label') || b.className || b.tagName) + ':' + Math.round(b.getBoundingClientRect().width) + 'x' + Math.round(b.getBoundingClientRect().height)), sel);
const shot = async (page, name) => { await page.screenshot({ path: path.join(SHOTS, name + '.png') }); const b = await page.screenshot({ type: 'jpeg', quality: 70 }); console.log('SHOT64 ' + name + ' ' + b.toString('base64')); };
const inner = (page) => page.evaluate(() => (document.getElementById('clive-player-inner') || {}).innerText || '');
const exState = (page) => page.evaluate(() => {
  const r = document.querySelector('#clive-player-inner .cs-g-ex'); if (!r) return null;
  const foot = r.querySelector('.cs-ex-foot').getBoundingClientRect(), grid = r.querySelector('.cs-g-grid'), cta = r.querySelector('[data-cs-primary]').getBoundingClientRect();
  return { txt: r.innerText, primaries: [...r.querySelectorAll('.cs-btn-primary')].filter((b) => b.offsetParent).map((b) => b.innerText.trim()),
    gridBottom: grid ? grid.getBoundingClientRect().bottom : 0, footTop: foot.top, ctaBottom: cta.bottom, vh: innerHeight, dots: !!r.querySelector('.cs-help-btn'),
    over: document.documentElement.scrollWidth > innerWidth + 1, rest: !!r.querySelector('[data-cs-g-rest]:not(.is-idle)') };
});

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const ctxFor = (vp) => browser.newContext({ viewport: vp, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });

  /* ═════════ 1. Dzisiaj (390 × 844) ═════════ */
  let ctx = await ctxFor({ width: 390, height: 844 });
  let page = await ctx.newPage(); page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => errors.push(e.message)); page.on('dialog', (d) => d.dismiss());
  await boot(page);
  let v = await page.evaluate(() => {
    const r = document.querySelector('.cs-g-today'); if (!r) return null;
    return { txt: r.innerText, kids: [...r.children].map((e) => e.className), rows: r.querySelectorAll('.cs-g-row').length,
      primaries: [...r.querySelectorAll('.cs-btn-primary')].filter((b) => b.offsetParent).map((b) => b.innerText.trim()),
      nav: [...document.querySelectorAll('#clive-nav .clive-nav-btn')].map((b) => b.innerText.replace(/,\s*nowe/, '').trim()),
      pay: !!r.querySelector('[data-cs-pay-row], [data-cs-pay-open], .cs-pay-d'), tiles: !!r.querySelector('.cs-dtiles, .cs-tiles, [data-cs-tasks]'),
      ring: (r.querySelector('.cs-g-ring b') || {}).textContent, over: document.documentElement.scrollWidth > innerWidth + 1,
      rowsBottom: Math.max(...[...r.querySelectorAll('.cs-g-row')].map((x) => x.getBoundingClientRect().bottom)), navTop: document.getElementById('clive-nav').getBoundingClientRect().top };
  });
  ok('Dzisiaj: nowy układ (cs-g-today)', !!v);
  ok('Dzisiaj: „Dzień dobry, Ania” + data', /Dzień dobry, Ania/.test(v.txt), v.txt.slice(0, 80));
  ok('Dzisiaj: karta treningu — nazwa, partie, czas', /Trening PUSH/.test(v.txt) && /Klatka · barki · triceps/.test(v.txt) && /ok\. \d+ min/.test(v.txt), v.txt);
  ok('Dzisiaj: postęp „0/6”', v.ring === '0/6', v.ring);
  ok('Dzisiaj: jeden czerwony przycisk „Rozpocznij trening”', v.primaries.length === 1 && /rozpocznij trening/i.test(v.primaries[0]), JSON.stringify(v.primaries));
  ok('Dzisiaj: tylko dwa małe elementy — Wiadomość od trenera i Seria treningów', v.rows === 2 && /Wiadomość od trenera/.test(v.txt) && /Seria treningów/.test(v.txt) && /skup się na technice/.test(v.txt));
  ok('Dzisiaj: bez płatności, kafelków i listy zadań', !v.pay && !v.tiles && !/opłacenia|Zapłaciłem/.test(v.txt));
  ok('pasek: Dzisiaj · Plan · Postępy · Więcej', v.nav.join('|') === 'Dzisiaj|Plan|Postępy|Więcej', v.nav.join('|'));
  ok('Dzisiaj 390: bez przewijania w poziomie i wszystko nad paskiem', !v.over && v.rowsBottom <= v.navTop, JSON.stringify({ b: v.rowsBottom, n: v.navTop }));
  ok('Dzisiaj 390: cele dotykowe ≥ 44 px', !(await small(page, '.cs-g-today button, #clive-nav .clive-nav-btn')).length, JSON.stringify(await small(page, '.cs-g-today button')));
  await shot(page, 'guided_dzisiaj_390');

  /* Więcej: płatności i zadania przeniesione do „Na dziś”, Wiedza, bez „Plan” (jest na pasku). */
  await page.click('#clive-bn-trainer');
  await page.waitForTimeout(250);
  v = await page.evaluate(() => { const r = document.querySelector('.cs-g-more'); return r && { txt: r.innerText, pay: !!r.querySelector('[data-cs-pay-row]'), task: !!r.querySelector('[data-cs-task="k1"]'), plan: !!r.querySelector('[data-cs-hub-row="plan"]'),
    active: [...document.querySelectorAll('#clive-nav .clive-nav-btn.active')].map((b) => b.innerText.replace(/,\s*nowe/, '').trim()) }; });
  ok('Więcej: nagłówek „Więcej”, płatności i zadanie trenera w „Na dziś”', v && /^Więcej/.test(v.txt.trim()) && v.pay && v.task, v && v.txt.slice(0, 200));
  ok('Więcej: bez wiersza „Plan” (jest na pasku), podświetlona tylko „Więcej”', v && !v.plan && v.active.join() === 'Więcej', v && JSON.stringify(v.active));
  await page.click('#clive-bn-plan');
  await page.waitForTimeout(200);
  ok('Plan: podświetlony tylko „Plan”, bez „‹ Profil”', await page.evaluate(() => [...document.querySelectorAll('#clive-nav .clive-nav-btn.active')].map((b) => b.innerText.replace(/,\s*nowe/, '').trim()).join() === 'Plan' && !document.querySelector('[data-cs-back-trainer]')));
  await page.click('#clive-bn-home');
  await page.waitForTimeout(200);

  /* ═════════ 2. Trening ═════════ */
  await page.click('[data-cs-g-start]');
  await page.waitForSelector('#clive-player-inner .cs-g-ex');
  await page.waitForTimeout(300);
  let s = await exState(page);
  ok('trening: nazwa treningu i „Ćwiczenie 1 z 6”', /Trening PUSH/.test(s.txt) && /Ćwiczenie 1 z 6/.test(s.txt), s.txt.slice(0, 120));
  ok('trening: pasek postępu i przycisk wyciszenia głosu', await page.evaluate(() => !!document.querySelector('.cs-g-ex [role="progressbar"]') && !!document.querySelector('.cs-g-ex [data-pv-mute]')));
  ok('trening: nazwa ćwiczenia i jedna wskazówka trenera', /Wyciskanie hantli na ławce skośnej/.test(s.txt) && await page.evaluate(() => /Łopatki ściągnięte/.test((document.querySelector('[data-cs-g-tip]') || {}).textContent || '')));
  ok('trening: „Seria 1 z 3” i „Poprzednio: 20 kg × 10”', await page.evaluate(() => /Seria 1 z 3/i.test(document.querySelector('[data-cs-g-setno]').textContent)) && /Poprzednio:\s*20 kg × 10/.test(s.txt), s.txt);
  ok('trening: pola Ciężar | Powtórzenia', await page.evaluate(() => !!document.querySelector('.cs-g-ex [data-cs-field="kg"]') && !!document.querySelector('.cs-g-ex [data-cs-field="reps"]')));
  ok('trening: jeden czerwony „Zatwierdź serię”', s.primaries.length === 1 && /zatwierdź serię/i.test(s.primaries[0]), JSON.stringify(s.primaries));
  ok('trening: link „Historia” zamiast menu „⋯”', /Historia/.test(s.txt) && !s.dots);
  ok('trening 390: pola i przycisk widoczne bez przewijania', s.gridBottom <= s.footTop + 1 && s.ctaBottom <= s.vh, JSON.stringify(s));
  ok('trening 390: bez przewijania w poziomie, cele ≥ 44 px', !s.over && !(await small(page, '.cs-g-ex button')).length, JSON.stringify(await small(page, '.cs-g-ex button')));
  await shot(page, 'guided_trening_390');

  // Zapis serii → przerwa pod przyciskiem (ten sam ekran), pauza / wznowienie / pominięcie.
  await page.fill('.cs-g-ex [data-cs-field="kg"]', '22,5');
  await page.click('[data-cs-primary="save"]');
  await page.waitForTimeout(300);
  s = await exState(page);
  ok('po zapisie: przerwa na ekranie ćwiczenia, „Seria 2 z 3”', s && s.rest && /Seria 2 z 3/i.test(s.txt), s && s.txt.slice(0, 300));
  ok('po zapisie: zmieniony ciężar przechodzi na kolejną serię', await page.evaluate(() => document.querySelector('[data-cs-field="kg"]').value === '22,5'));
  ok('seria zapisana w telefonie (szkic)', await page.evaluate(() => { const d = cwReadLocal(); return !!(d && d.state && d.state.exercises[0].sets[0].done); }));
  await shot(page, 'guided_przerwa_390');
  await page.click('[data-cs-g-pause]');
  await page.waitForTimeout(150);
  const p1 = await page.evaluate(() => ({ t: document.getElementById('cw-rest-num').textContent, pressed: document.querySelector('[data-cs-g-pause]').getAttribute('aria-pressed'), paused: !!window._cw.restPaused }));
  await page.waitForTimeout(2200);
  const p2 = await page.evaluate(() => document.getElementById('cw-rest-num').textContent);
  ok('pauza: czas stoi, przycisk „Wznów” (aria-pressed=true)', p1.paused && p1.pressed === 'true' && p1.t === p2, JSON.stringify([p1, p2]));
  await page.click('[data-cs-g-pause]');
  await page.waitForTimeout(2300);
  const p3 = await page.evaluate(() => ({ t: document.getElementById('cw-rest-num').textContent, paused: !!window._cw.restPaused }));
  ok('wznowienie: czas znów leci', !p3.paused && p3.t !== p2, JSON.stringify([p2, p3]));
  await page.click('[data-cs-g-skip]');
  await page.waitForTimeout(800);
  s = await exState(page);
  ok('pominięcie przerwy: pasek przerwy znika, zostaje „Zatwierdź serię”', !s.rest && /zatwierdź serię/i.test(s.primaries[0] || ''), JSON.stringify(s.primaries));

  // Bez sieci: seria zapisuje się w telefonie.
  await page.evaluate(() => { window.__offline = true; });
  await page.waitForTimeout(750);
  await page.click('[data-cs-primary="save"]');
  await page.waitForTimeout(300);
  ok('bez sieci: seria 2 zapisana w telefonie', await page.evaluate(() => { const d = cwReadLocal(); return !!(d && d.state && d.state.exercises[0].sets[1].done); }));

  // Do końca treningu: wszystkie serie poza ostatnią „zrobione”, ostatnia przez przycisk.
  await page.evaluate(() => {
    const cw = window._cw;
    if (window._cwRestTimer) { clearTimeout(window._cwRestTimer); window._cwRestTimer = null; }
    cw.restOnEx = false; cw.phase = 'exercise';
    cw.exercises.forEach((e, i) => e.sets.forEach((x, j) => { if (!(i === cw.exercises.length - 1 && j === e.sets.length - 1)) { x.done = true; if (!x.reps) x.reps = '10'; } }));
    cw.exercises[0].sets.forEach((x) => { x.kg = '22,5'; x.reps = '10'; });
    cw.exIdx = cw.exercises.length - 1; cw._tapLockUntil = 0; cwRender();
  });
  await page.waitForTimeout(200);
  await page.fill('.cs-g-ex [data-cs-field="reps"]', '12');
  await page.click('[data-cs-primary="save"]');
  await page.waitForTimeout(800);
  await page.evaluate(() => { const c = window._cw; c._tapLockUntil = 0; });
  await page.click('[data-cs-primary="next"]');
  await page.waitForSelector('.cs-g-fin');
  await page.waitForTimeout(200);
  /* ═════════ 3. Ukończenie ═════════ */
  const f = await page.evaluate(() => { const r = document.querySelector('.cs-g-fin'); return { txt: r.innerText, rec: Number(r.querySelector('[data-cs-g-records]').getAttribute('data-cs-g-records')), calc: cgdRecords(window._cw),
    primaries: [...r.querySelectorAll('.cs-btn-primary')].filter((b) => b.offsetParent).map((b) => b.innerText.trim()), sec: !!r.querySelector('[data-cs-g-home]') }; });
  ok('ukończenie: „Świetna robota, Ania!”', /Świetna robota, Ania!/.test(f.txt), f.txt.slice(0, 100));
  ok('ukończenie: czas, liczba serii, nowe rekordy', /min/.test(f.txt) && /18\s*\n?\s*serii/.test(f.txt) && /rekord/.test(f.txt), f.txt);
  ok('ukończenie: rekord z porównania z historią (22,5 kg > 20 kg)', f.rec >= 1 && f.rec === f.calc, JSON.stringify([f.rec, f.calc]));
  ok('ukończenie: wiadomość od trenera', /Brawo za konsekwencję/.test(f.txt));
  ok('ukończenie: „Zobacz postępy” główny, „Wróć do Dzisiaj” drugi', f.primaries.length === 1 && /zobacz postępy/i.test(f.primaries[0]) && f.sec && /wróć do dzisiaj/i.test(f.txt), JSON.stringify(f.primaries));
  ok('ukończenie: cele ≥ 44 px', !(await small(page, '.cs-g-fin .cs-ex-foot button')).length);
  await shot(page, 'guided_koniec_390');
  await page.click('[data-cs-g-home]');
  await page.waitForTimeout(700);
  const after = await page.evaluate(() => ({ cw: !!window._cw, scr: window._clientLiveScreen, player: document.getElementById('clive-player').hidden, note: (window._notes || []).slice(-1)[0] || '',
    draft: (() => { const d = cwReadLocal(); return d && d.state && d.state.status; })() }));
  ok('„Wróć do Dzisiaj” bez sieci: trening zapisany w telefonie, ekran Dzisiaj', !after.cw && after.scr === 'home' && after.player && /zapisany/i.test(after.note), JSON.stringify(after));
  await ctx.close();

  /* ═════════ 4. Android 360 × 640 + tekst 125% + ciemny motyw ═════════ */
  ctx = await ctxFor({ width: 360, height: 640 });
  page = await ctx.newPage(); page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => errors.push(e.message)); page.on('dialog', (d) => d.dismiss());
  await boot(page, { fontScale: 1.25, theme: 'dark', noMsg: true });
  ok('360 / 125% / ciemny: Dzisiaj bez przewijania w poziomie', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && document.documentElement.getAttribute('data-theme') === 'dark'));
  await shot(page, 'guided_dzisiaj_360_ciemny');
  await page.click('[data-cs-g-start]');
  await page.waitForSelector('#clive-player-inner .cs-g-ex');
  await page.waitForTimeout(400);
  s = await exState(page);
  ok('360 / 125%: pola wyniku i „Zatwierdź serię” osiągalne', s.ctaBottom <= s.vh + 1 && s.gridBottom <= s.footTop + 1, JSON.stringify(s));
  ok('360 / 125%: bez przewijania w poziomie', !s.over);
  await shot(page, 'guided_trening_360_ciemny');
  await ctx.close();

  /* ═════════ 5. Stary układ do porównania (?today=d) ═════════ */
  ctx = await ctxFor({ width: 390, height: 844 });
  page = await ctx.newPage();
  await page.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
  await page.goto(URL.replace('?nocache=guided', '?today=d&nocache=guided-off'), { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(400);
  ok('?today=d: nowy układ wyłączony', await page.evaluate(() => typeof cgdOn === 'function' && cgdOn() === false));
  await ctx.close();

  ok('bez błędów JS', !errors.length, errors.slice(0, 3).join(' | '));
  await browser.close();
  if (failed) { console.error(failed + ' failed'); process.exit(1); }
  console.log('All guided client tests passed');
})().catch((e) => { console.error(e); process.exit(1); });
