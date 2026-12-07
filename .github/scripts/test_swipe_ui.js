#!/usr/bin/env node
'use strict';
/**
 * Swipe w Progress Live (swipe.js) — Chromium + prawdziwe zdarzenia dotyku przez CDP (Input.dispatchTouchEvent),
 * ATRAPA danych w pamięci strony, bez Firebase. 10 profili użytkowników (ich „opinie” to symulacja — tu są tylko
 * TECHNICZNE sprawdzenia tego, co dany profil robi):
 *  1. Pierwszy raz na siłowni (iPhone SE) — jednorazowa podpowiedź gestu, „Rozumiem”, po ponownym starcie jej nie ma.
 *  2. Kobieta 45, początkująca (390×844) — swipe z niedokończonego ćwiczenia pyta, nic nie zapisuje; powrót przywraca wpisy.
 *  3. Średniozaawansowany (Pixel 7) — przerwa liczy się dalej po zmianie ćwiczenia gestem.
 *  4. Zaawansowany (Pro Max) — bez przypadkowych gestów: pionowe przewijanie, pola / − +, krawędź ekranu, za krótki ruch.
 *  5. Senior (iPhone SE, tekst 125%) — gest zaczęty na serii nie otwiera poprawki, „Zapisz serię” nie reaguje na swipe.
 *  6. W pośpiechu (Galaxy) — szybkie machnięcie przechodzi dalej, animacja + wibracja.
 *  7. iPhone (393×852, „ogranicz ruch”) — bez animacji, przejście działa; Progress Body: zdjęcia + suwak PRZED/PO.
 *  8. Android (360×740) — Historia ćwiczenia: swipe / ‹ › / lista między treningami.
 *  9. Słaby internet (offline) — zapisane serie zostają w telefonie przy przechodzeniu gestem tam i z powrotem.
 * 10. Trener (tablet 820×1180) — kalendarz: tydzień gestem i przyciskami; profile klientów gestem z zachowaniem zakładki.
 */
const { chromium } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');

let failed = 0;
function ok(name, cond, extra) {
  if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; }
  else console.log('OK   ' + name);
}
const PORT = process.env.LAYOUT_PORT || '8080';
const URL = 'http://localhost:' + PORT + '/index.html?today=d&nocache=swipe';
const SHOTS = process.env.SWIPE_SHOTS || fs.mkdtempSync(path.join(os.tmpdir(), 'swipe-'));
fs.mkdirSync(SHOTS, { recursive: true });
const PNG1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

/** Gest palcem: start → kilka ruchów → koniec (prawdziwe touchstart/move/end w przeglądarce). */
async function swipe(page, cdp, x0, y0, x1, y1, ms) {
  const steps = 8, dur = ms || 240;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / steps, y: y0 + (y1 - y0) * i / steps }] });
    await page.waitForTimeout(dur / steps);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(250);
}
async function centerOf(page, sel) {
  return page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, top: r.top, bottom: r.bottom }; }, sel);
}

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
    window.__vib = [];
    try { Object.defineProperty(navigator, 'vibrate', { configurable: true, value: (x) => { window.__vib.push(x); return true; } }); } catch (e) {}
    try { Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak() {}, cancel() {}, getVoices: () => [], addEventListener() {} } }); } catch (e) {}
    if (!keepHint) try { localStorage.setItem('pl_swipe_hint_v1', '1'); } catch (e) {}
  }, !!o.hint);
  const cdp = await ctx.newCDPSession(page);
  return { ctx, page, errors, cdp };
}

async function bootClient(page, P) {
  await page.goto(URL, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(400);
  await page.evaluate((P) => {
    window._uid = 'sw-client'; window._trainerId = 'sw-trainer'; window._clientId = 'c1'; window._clientAppMode = true;
    window.tenantSessionGeneration = 1; window._tenantDataReady = true; window._db = { fixture: 'swipe' };
    window._notes = []; window.notify = (m) => window._notes.push(String(m));
    const fs = {}; window.__fs = fs;
    window._doc = (_db, col, id) => ({ col, id });
    window._getDoc = async (ref) => { const d = fs[ref.col + '/' + ref.id]; return { exists: () => !!d, data: () => d && JSON.parse(JSON.stringify(d)) }; };
    window.persistById = async (col, obj) => { if (window.__offline) throw new Error('offline'); const c = JSON.parse(JSON.stringify(obj)); delete c._fbId; fs[col + '/' + obj.id] = c; return obj; };
    const d = (n) => { const x = new Date(todayYmd() + 'T12:00:00'); x.setDate(x.getDate() - n); return x.toISOString().slice(0, 10); };
    window.CL = [{ id: 'c1', trainerId: 'sw-trainer', name: 'Klient', status: 'active', goal: 'redukcja', preferredWeekdays: [new Date().getDay()] }];
    window.PL = [{ id: 'p1', clientId: 'c1', trainerId: 'sw-trainer', name: 'Plan', weekKeys: ['w1'], currentWeek: 'w1', startDate: d(30),
      days: [{ day: 'Dzień A', exercises: [
        { name: 'Ściąganie drążka wyciąg', sets: '2', reps: '10-12', kg: '30', rest: '60s' },
        { name: 'Wyciskanie hantli leżąc', sets: '2', reps: '8-12', kg: '12', rest: '60s' },
        { name: 'Przysiad Goblet', sets: '2', reps: '10', kg: '12', rest: '60s' }] }] }];
    const s = (id, n, kg) => ({ id, clientId: 'c1', trainerId: 'sw-trainer', planId: 'p1', dayIdx: 0, source: 'client', status: 'completed', date: d(n), type: 'Dzień A',
      exercises: [{ name: 'Ściąganie drążka wyciąg', loadUnit: 'kg', sets: [{ kg, reps: 12, done: true }, { kg, reps: 11, done: true }] }] });
    window.SE = P.history ? [s('h3', 8, 27.5), s('h2', 15, 25), s('h1', 22, 22.5)] : [];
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
const exState = (page) => page.evaluate(() => { const c = window._cw; return { idx: c.exIdx, phase: c.phase, sheet: c.sheet && c.sheet.kind, done: c.exercises.map((e) => e.sets.filter((x) => x.done).length), edit: !!c.editSet, kg0: String(c.exercises[0].sets[0].kg), rest: !!window._cwRestTimer, restOnEx: !!c.restOnEx }; });
/** Punkt startu gestu na ekranie ćwiczenia: nagłówek serii (pusta, niebędąca polem część ekranu). */
async function exSwipePoint(page) { const p = await centerOf(page, '.cs-set-head .cs-set-no'); return p; }

(async () => {
  const browser = await chromium.launch({ headless: process.env.LAYOUT_HEADED !== '1' });
  const summary = [];

  // ── 1. Pierwszy raz na siłowni: jednorazowa podpowiedź ──
  {
    const { ctx, page, errors, cdp } = await setup(browser, [375, 667], { hint: true });
    await bootClient(page, {}); await startWorkout(page);
    const tip = await page.evaluate(() => { const t = document.querySelector('[data-cs-swipe-tip]'); return t ? t.innerText : ''; });
    ok('P1 iPhone SE: przy pierwszym treningu podpowiedź „Przesuń palcem w lewo lub w prawo, aby zmienić ćwiczenie”', /Przesuń palcem w lewo lub w prawo, aby zmienić ćwiczenie/.test(tip), tip);
    await page.screenshot({ path: path.join(SHOTS, 'p1_hint.png') });
    const fit = await page.evaluate(() => { const b = document.querySelector('[data-cs-box="kg"]').getBoundingClientRect(); const f = document.querySelector('.cs-ex-foot').getBoundingClientRect(); return { b: Math.round(b.bottom), f: Math.round(f.top) }; });
    ok('P1: z podpowiedzią pola wyniku i „Zapisz serię” dalej widoczne na iPhonie SE', fit.b <= fit.f, JSON.stringify(fit));
    const btn = await page.evaluate(() => { const b = document.querySelector('.cs-swipe-tip-ok'); const r = b.getBoundingClientRect(); return Math.min(r.width, r.height); });
    ok('P1: „Rozumiem” ≥ 44 px', btn >= 44, btn);
    await page.tap('.cs-swipe-tip-ok'); await page.waitForTimeout(150);
    ok('P1: po „Rozumiem” podpowiedź znika i jest zapamiętana', await page.evaluate(() => !document.querySelector('[data-cs-swipe-tip]') && localStorage.getItem('pl_swipe_hint_v1') === '1'));
    await page.evaluate(() => cwRender());
    ok('P1: po ponownym wyrysowaniu ekranu podpowiedzi już nie ma', await page.evaluate(() => !document.querySelector('[data-cs-swipe-tip]')));
    ok('P1: bez błędów JS', errors.length === 0, errors.join(' | '));
    summary.push('P1 podpowiedź OK'); await ctx.close();
  }

  // ── 2. Kobieta 45: niedokończone ćwiczenie → pytanie; powrót przywraca wpisy ──
  {
    const { ctx, page, errors, cdp } = await setup(browser, [390, 844]);
    await bootClient(page, {}); await startWorkout(page);
    await page.fill('[data-cs-field="kg"]', '32,5');
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    const p = await exSwipePoint(page);
    await swipe(page, cdp, 300, p.y, 90, p.y + 4);
    let st = await exState(page);
    ok('P2: swipe w lewo przy niedokończonych seriach — pytanie, ćwiczenie się nie zmienia, nic nie zapisane', st.idx === 0 && st.sheet === 'next' && st.done[0] === 0, JSON.stringify(st));
    await page.screenshot({ path: path.join(SHOTS, 'p2_confirm.png') });
    const goBtn = await page.evaluate(() => { const b = [...document.querySelectorAll('.cs-sheet button')].find((x) => /Przejdź dalej|Przejdź/.test(x.textContent)); if (b) { b.click(); return b.textContent.trim(); } return ''; });
    await page.waitForTimeout(200);
    st = await exState(page);
    ok('P2: „Przejdź dalej” → ćwiczenie 2', st.idx === 1 && !st.sheet, JSON.stringify(st) + ' ' + goBtn);
    const p2 = await exSwipePoint(page);
    await swipe(page, cdp, 90, p2.y, 310, p2.y + 3);
    st = await exState(page);
    const kgField = await page.inputValue('[data-cs-field="kg"]');
    ok('P2: swipe w prawo → powrót do ćwiczenia 1, wpisany ciężar 32,5 zachowany', st.idx === 0 && /^32[.,]5$/.test(st.kg0) && /32,5/.test(kgField), JSON.stringify(st) + ' field=' + kgField);
    const cut = await page.evaluate(() => { const i = document.querySelector('[data-cs-field="kg"]'); return { sw: i.scrollWidth, cw: i.clientWidth, v: i.value }; });
    ok('P2: „32,5” w polu ciężaru mieści się w całości (bez ucinania)', cut.sw <= cut.cw + 1, JSON.stringify(cut));
    ok('P2: swipe w prawo na pierwszym ćwiczeniu nic nie robi', await (async () => { const q = await exSwipePoint(page); await swipe(page, cdp, 90, q.y, 310, q.y); const s2 = await exState(page); return s2.idx === 0 && !s2.sheet; })());
    ok('P2: bez błędów JS', errors.length === 0, errors.join(' | '));
    summary.push('P2 potwierdzenie + przywracanie OK'); await ctx.close();
  }

  // ── 3. Średniozaawansowany: przerwa liczy się dalej ──
  {
    const { ctx, page, errors, cdp } = await setup(browser, [412, 915]);
    await bootClient(page, {}); await startWorkout(page);
    await page.tap('[data-cs-primary="save"]'); await page.waitForTimeout(400);
    await page.evaluate(() => { if (typeof cwRestToEx === 'function') cwRestToEx(); });
    await page.waitForSelector('.cs-restbar');
    const left0 = await page.evaluate(() => window._cw.restLeft);
    // ćwiczenie 1 ma 1 z 2 serii — swipe pyta, potwierdzamy
    const p = await exSwipePoint(page);
    await swipe(page, cdp, 330, p.y, 100, p.y);
    await page.evaluate(() => { const b = [...document.querySelectorAll('.cs-sheet button')].find((x) => /Przejdź/.test(x.textContent)); if (b) b.click(); });
    await page.waitForTimeout(1300);
    const st = await exState(page);
    const left1 = await page.evaluate(() => window._cw.restLeft);
    const bar = await page.evaluate(() => !!document.querySelector('.cs-restbar'));
    ok('P3: po zmianie ćwiczenia gestem przerwa dalej trwa i odlicza (pasek przerwy widoczny)', st.idx === 1 && st.rest && st.restOnEx && bar && left1 < left0, JSON.stringify({ st, left0, left1, bar }));
    ok('P3: zapisana seria ćwiczenia 1 została', st.done[0] === 1, JSON.stringify(st.done));
    await page.screenshot({ path: path.join(SHOTS, 'p3_rest_kept.png') });
    ok('P3: bez błędów JS', errors.length === 0, errors.join(' | '));
    summary.push('P3 przerwa zachowana OK'); await ctx.close();
  }

  // ── 4. Zaawansowany: brak przypadkowych gestów ──
  {
    const { ctx, page, errors, cdp } = await setup(browser, [430, 932]);
    await bootClient(page, {}); await startWorkout(page);
    await page.evaluate(() => { const c = window._cw; c.exercises[0].sets.forEach((x) => { x.done = true; x.reps = '10'; }); cwRender(); });
    const p = await exSwipePoint(page);
    await swipe(page, cdp, 215, p.y + 60, 225, p.y - 200);
    ok('P4: ruch pionowy (przewijanie) nie zmienia ćwiczenia', (await exState(page)).idx === 0);
    await page.evaluate(() => { const c = window._cw; c.exercises[0].sets[1].done = false; cwRender(); });
    const box = await centerOf(page, '[data-cs-box="kg"] .cs-a-val');
    const kgBefore = await page.inputValue('[data-cs-field="kg"]');
    await swipe(page, cdp, box.x + 40, box.y, box.x - 140, box.y);
    const st4 = await exState(page);
    ok('P4: gest zaczęty na polu ciężaru nie przełącza ćwiczenia i nie zmienia ciężaru', st4.idx === 0 && !st4.sheet && (await page.inputValue('[data-cs-field="kg"]')) === kgBefore, JSON.stringify(st4));
    const stp = await centerOf(page, '[data-cs-box="kg"] .cs-step');
    await swipe(page, cdp, stp.x + 10, stp.y, stp.x + 200, stp.y);
    ok('P4: gest zaczęty na „−” nie zmienia ciężaru i nie przełącza', (await exState(page)).idx === 0 && (await page.inputValue('[data-cs-field="kg"]')) === kgBefore);
    const q = await exSwipePoint(page);
    await swipe(page, cdp, 8, q.y, 260, q.y);
    ok('P4: gest od lewej krawędzi (systemowe „wstecz”) jest ignorowany', (await exState(page)).idx === 0 && !(await exState(page)).sheet);
    await swipe(page, cdp, 300, q.y, 250, q.y, 500);
    ok('P4: za krótki i wolny ruch (50 px) nic nie robi', (await exState(page)).idx === 0 && !(await exState(page)).sheet);
    ok('P4: bez błędów JS', errors.length === 0, errors.join(' | '));
    summary.push('P4 brak przypadkowych gestów OK'); await ctx.close();
  }

  // ── 5. Senior: gest nie naciska przycisków ──
  {
    const { ctx, page, errors, cdp } = await setup(browser, [375, 667]);
    await bootClient(page, { font: '125%' }); await startWorkout(page);
    await page.tap('[data-cs-primary="save"]'); await page.waitForTimeout(300);
    await page.evaluate(() => { if (window._cw.phase === 'rest') cwSkipRest(); }); await page.waitForTimeout(200);
    const dot = await centerOf(page, '[data-cs-set-pick="0"]');
    await swipe(page, cdp, dot.x + 120, dot.y, dot.x - 20 > 30 ? dot.x - 20 : 40, dot.y);
    await swipe(page, cdp, Math.max(40, dot.x), dot.y, Math.max(40, dot.x) + 200 > 330 ? 330 : Math.max(40, dot.x) + 200, dot.y);
    const st = await exState(page);
    ok('P5: gest zaczęty na pasku serii nie otwiera poprawki serii i nic nie zapisuje (najwyżej pyta o przejście dalej)', !st.edit && st.done[0] === 1 && (!st.sheet || st.sheet === 'next'), JSON.stringify(st));
    await page.evaluate(() => cwSheetClose()); await page.waitForTimeout(150);
    const foot = await centerOf(page, '[data-cs-primary="save"]');
    await swipe(page, cdp, foot.x + 100, foot.y, foot.x - 120, foot.y);
    const st2 = await exState(page);
    ok('P5: swipe po przycisku „Zapisz serię” nie zapisuje serii', st2.done[0] === 1 && st2.idx === 0, JSON.stringify(st2));
    await page.tap('[data-cs-primary="save"]'); await page.waitForTimeout(300);
    ok('P5: zwykłe dotknięcie „Zapisz serię” dalej działa', (await exState(page)).done[0] === 2);
    ok('P5: bez błędów JS', errors.length === 0, errors.join(' | '));
    summary.push('P5 gest nie naciska przycisków OK'); await ctx.close();
  }

  // ── 6. W pośpiechu: machnięcie, animacja, wibracja ──
  {
    const { ctx, page, errors, cdp } = await setup(browser, [360, 800]);
    await bootClient(page, {}); await startWorkout(page);
    await page.evaluate(() => { const c = window._cw; c.exercises[0].sets.forEach((x) => { x.done = true; x.reps = '10'; }); cwRender(); window.__vib = []; });
    const p = await exSwipePoint(page);
    await swipe(page, cdp, 260, p.y, 170, p.y, 80);
    const anim = await page.evaluate(() => { const b = document.querySelector('.cs-ex-body'); return !!(b && (b.classList.contains('pl-sw-next') || b.getAnimations().length)); });
    const st = await exState(page);
    const vib = await page.evaluate(() => window.__vib.slice());
    ok('P6: szybkie machnięcie (90 px w 80 ms) przy ukończonym ćwiczeniu → od razu następne', st.idx === 1 && !st.sheet, JSON.stringify(st));
    ok('P6: krótka animacja wjazdu i delikatna wibracja', anim && vib.length >= 1 && vib[0] <= 15, JSON.stringify({ anim, vib }));
    // ostatnie ćwiczenie: swipe w lewo nie kończy treningu
    await page.evaluate(() => { const c = window._cw; c.exercises.forEach((e) => e.sets.forEach((x) => { x.done = true; x.reps = '10'; })); cwGoEx(2); });
    const q = await exSwipePoint(page);
    await swipe(page, cdp, 300, q.y, 60, q.y);
    const st3 = await exState(page);
    ok('P6: swipe w lewo na ostatnim ćwiczeniu NIE kończy treningu', st3.idx === 2 && st3.phase === 'exercise', JSON.stringify(st3));
    ok('P6: bez błędów JS', errors.length === 0, errors.join(' | '));
    summary.push('P6 szybkie machnięcie OK'); await ctx.close();
  }

  // ── 7. iPhone + „ogranicz ruch”; Progress Body ──
  {
    const { ctx, page, errors, cdp } = await setup(browser, [393, 852], { reduced: true });
    await bootClient(page, {}); await startWorkout(page);
    await page.evaluate(() => { const c = window._cw; c.exercises[0].sets.forEach((x) => { x.done = true; x.reps = '10'; }); cwRender(); });
    const p = await exSwipePoint(page);
    await swipe(page, cdp, 320, p.y, 80, p.y);
    const st = await exState(page);
    const anim = await page.evaluate(() => { const b = document.querySelector('.cs-ex-body'); return b.classList.contains('pl-sw-next') || b.getAnimations().length > 0; });
    ok('P7: przy „ogranicz ruch” przejście działa bez animacji', st.idx === 1 && !anim, JSON.stringify({ st, anim }));
    // Progress Body
    await page.evaluate(() => {
      cwClose && cwClose(true);
      const ph = (id, n, w) => { const x = new Date(todayYmd() + 'T12:00:00'); x.setDate(x.getDate() - n); return { id, clientId: 'c1', trainerId: 'sw-trainer', date: x.toISOString().slice(0, 10), weight: w, photos: { front: 'https://img.test/' + id + '.jpg' } }; };
      window.PROGRESS_PHOTOS = [ph('ph1', 90, 82), ph('ph2', 45, 80), ph('ph3', 5, 78)];
      if (typeof ppListFor === 'function') { const orig = ppListFor; window.ppListFor = (cid) => { const r = orig(cid); return r && r.length ? r : window.PROGRESS_PHOTOS; }; }
      window._cpgBodyMore = true;
      setClientLiveScreen('progress');
    });
    await page.waitForTimeout(300);
    const pb = await page.evaluate(() => {
      const strip = document.querySelector('[data-cpg-ph-strip]');
      const ba = document.querySelector('[data-cpg-ba]');
      return { slides: strip ? strip.children.length : 0, caps: strip ? [...strip.querySelectorAll('figcaption')].map((f) => f.innerText) : [], ba: !!ba,
        tags: ba ? [ba.querySelector('[data-cpg-ba-a]').innerText, ba.querySelector('[data-cpg-ba-b]').innerText] : [], selects: document.querySelectorAll('[data-cpg-ph-a] option').length };
    });
    ok('P7 Progress Body: pasek zdjęć z datami (3 zestawy)', pb.slides === 3 && pb.caps.every((c) => /\d/.test(c)) && /78 kg/.test(pb.caps[2]), JSON.stringify(pb));
    ok('P7 Progress Body: suwak PRZED / PO z datami, wybór okresów', pb.ba && /^PRZED/.test(pb.tags[0]) && /^PO/.test(pb.tags[1]) && pb.selects === 3, JSON.stringify(pb));
    if (pb.ba) {
      await page.evaluate(() => document.querySelector('[data-cpg-ba]').scrollIntoView({ block: 'center' }));
      const b = await centerOf(page, '[data-cpg-ba]');
      await swipe(page, cdp, b.x, b.y, b.x - 120, b.y + 2);
      const pos = await page.evaluate(() => document.querySelector('[data-cpg-ba]').style.getPropertyValue('--pos'));
      ok('P7 Progress Body: przeciągnięcie palcem przesuwa suwak', parseInt(pos, 10) < 30, pos);
      await page.screenshot({ path: path.join(SHOTS, 'p7_body_slider.png') });
      await page.selectOption('[data-cpg-ph-a]', '1'); await page.waitForTimeout(200);
      const tagA = await page.evaluate(() => document.querySelector('[data-cpg-ba-a]').innerText);
      ok('P7 Progress Body: zmiana okresu „Przed” zmienia porównanie', /PRZED/.test(tagA) && tagA !== pb.tags[0], tagA + ' vs ' + pb.tags[0]);
      const st2 = await page.evaluate(() => { const s = document.querySelector('[data-cpg-ph-strip]'); s.scrollLeft = s.scrollWidth; s.dispatchEvent(new Event('scroll')); return document.querySelector('[data-cpg-ph-count]').innerText; });
      ok('P7 Progress Body: przesunięcie paska zdjęć aktualizuje „Zdjęcie k z n”', /Zdjęcie 3 z 3/.test(st2), st2);
    }
    ok('P7: bez błędów JS', errors.length === 0, errors.join(' | '));
    summary.push('P7 ogranicz ruch + Progress Body OK'); await ctx.close();
  }

  // ── 8. Android: Historia ćwiczenia ──
  {
    const { ctx, page, errors, cdp } = await setup(browser, [360, 740]);
    await bootClient(page, { history: true }); await startWorkout(page);
    await page.tap('[data-cs-history]'); await page.waitForSelector('[data-cs-hist-last]');
    const hs = () => page.evaluate(() => ({ idx: document.querySelector('[data-cs-hist-last]').getAttribute('data-cs-hist-idx'), pos: (document.querySelector('.cs-hs-pos') || {}).innerText || '', txt: document.querySelector('[data-cs-hist-last]').innerText, sets: window._cw.exercises[0].sets.filter((x) => x.done).length }));
    let h = await hs();
    ok('P8 Historia: najpierw ostatni trening, „Trening 1 z 3”, wszystkie serie', h.idx === '0' && /Trening 1 z 3/.test(h.pos) && /27,5 kg/.test(h.txt) && /Seria 2/.test(h.txt), JSON.stringify(h));
    const v = await centerOf(page, '[data-cs-hist-last] h3');
    await swipe(page, cdp, 290, v.y, 70, v.y);
    h = await hs();
    ok('P8 Historia: swipe w lewo → starszy trening (25 kg) z progresem', h.idx === '1' && /25 kg/.test(h.txt) && /Trening 2 z 3/.test(h.pos), JSON.stringify(h));
    await page.screenshot({ path: path.join(SHOTS, 'p8_history.png') });
    await page.tap('[data-cs-hist-nav="1"]'); await page.waitForTimeout(150);
    h = await hs();
    ok('P8 Historia: strzałka › → najstarszy (22,5 kg)', h.idx === '2' && /22,5 kg/.test(h.txt), JSON.stringify(h));
    const v2 = await centerOf(page, '[data-cs-hist-last] h3');
    await swipe(page, cdp, 290, v2.y, 70, v2.y);
    ok('P8 Historia: dalej w lewo na najstarszym — bez zmian', (await hs()).idx === '2');
    await page.tap('[data-cs-hist-pick="0"]'); await page.waitForTimeout(150);
    h = await hs();
    ok('P8 Historia: wiersz z listy wraca do ostatniego treningu; panel nie zmienia serii', h.idx === '0' && h.sets === 0, JSON.stringify(h));
    ok('P8: bez błędów JS', errors.length === 0, errors.join(' | '));
    summary.push('P8 historia OK'); await ctx.close();
  }

  // ── 9. Słaby internet: dane zostają w telefonie ──
  {
    const { ctx, page, errors, cdp } = await setup(browser, [390, 844]);
    await bootClient(page, {}); await startWorkout(page);
    await page.evaluate(() => { window.__offline = true; });
    await ctx.setOffline(true);
    await page.tap('[data-cs-primary="save"]'); await page.waitForTimeout(400);
    await page.evaluate(() => { if (window._cw.phase === 'rest') cwSkipRest(); }); await page.waitForTimeout(800);
    await page.tap('[data-cs-primary="save"]'); await page.waitForTimeout(400);
    await page.evaluate(() => { if (window._cw.phase === 'rest') cwSkipRest(); }); await page.waitForTimeout(200);
    let st = await exState(page); // po ostatniej serii aplikacja sama przygotowała ćwiczenie 2
    const p = await exSwipePoint(page);
    await swipe(page, cdp, 80, p.y, 300, p.y);
    await page.waitForTimeout(150);
    const mid = await exState(page);
    const q = await exSwipePoint(page);
    await swipe(page, cdp, 300, q.y, 80, q.y);
    const st2 = await exState(page);
    const local = await page.evaluate(() => { try { const l = cwReadLocal(); const st = l && (l.state || l); return st && st.exercises ? st.exercises[0].sets.filter((x) => x.done).length : -1; } catch (e) { return -2; } });
    const msg = await page.evaluate(() => (document.querySelector('[data-cw-sync-visible]') || {}).innerText || '');
    ok('P9 offline: obie serie zapisane, po nich następne ćwiczenie; swipe wstecz i dalej ich nie gubi', st.idx === 1 && mid.idx === 0 && mid.done[0] === 2 && st2.idx === 1 && !st2.sheet && st2.done[0] === 2, JSON.stringify({ st, mid, st2 }));
    ok('P9 offline: serie są w pamięci telefonu (szkic lokalny)', local === 2, String(local));
    ok('P9 offline: komunikat „Zapisano w telefonie”', /telefonie/.test(msg), msg);
    ok('P9: bez błędów JS', errors.length === 0, errors.join(' | '));
    summary.push('P9 offline OK'); await ctx.close();
  }

  // ── 10. Trener: kalendarz i profile klientów ──
  {
    const { ctx, page, errors, cdp } = await setup(browser, [820, 1180]);
    await page.goto(URL, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(500);
    await page.evaluate(() => {
      window.persistById = async (_c, o) => o; window.notify = () => {};
      const auth = document.getElementById('auth-screen'); const app = document.getElementById('app-root');
      if (auth) auth.style.display = 'none'; if (app) app.style.display = '';
      const l = document.getElementById('app-loading'); if (l) l.style.display = 'none';
      window.CL = [{ id: 'a1', name: 'Anna Adamska', status: 'active' }, { id: 'b2', name: 'Bartek Bąk', status: 'active' }, { id: 'c3', name: 'Celina Cicha', status: 'active' }];
      window.SE = []; window.TASKS = []; window.PL = [];
      goTo('calendar');
    });
    await page.waitForSelector('#cal-week-view');
    await page.waitForTimeout(200);
    const title = () => page.evaluate(() => document.getElementById('cal-title').textContent);
    const t0 = await title();
    const wv = await centerOf(page, '#cal-week-view');
    await swipe(page, cdp, wv.x + 200, wv.y, wv.x - 200, wv.y);
    const t1 = await title();
    ok('P10 kalendarz: swipe w lewo → następny tydzień (bez przeładowania strony)', t1 !== t0 && await page.evaluate(() => !!window.CL), t0 + ' → ' + t1);
    await swipe(page, cdp, wv.x - 200, wv.y, wv.x + 200, wv.y);
    ok('P10 kalendarz: swipe w prawo → z powrotem', (await title()) === t0, await title());
    await page.click('#screen-calendar .topbar-actions button:has-text("Dalej")');
    ok('P10 kalendarz: przyciski „Wstecz / Dalej” działają jak wcześniej', (await title()) === t1);
    await page.screenshot({ path: path.join(SHOTS, 'p10_calendar.png') });
    const t2 = await title();
    await swipe(page, cdp, wv.x + 200, wv.y, wv.x + 160, wv.y + 250);
    ok('P10 kalendarz: ruch pionowy nie zmienia tygodnia', (await title()) === t2);
    // profile klientów
    await page.evaluate(() => { openClientProfile('b2'); setCPTab('plan'); });
    await page.waitForTimeout(300);
    const cp = () => page.evaluate(() => ({ id: cpClientId, tab: cpTab, name: document.getElementById('cp-name').textContent, prev: document.getElementById('cp-prev-client').disabled, next: document.getElementById('cp-next-client').disabled, prevT: document.getElementById('cp-prev-client').title }));
    let c = await cp();
    ok('P10 profil: przyciski ‹ › z nazwą sąsiedniego klienta', !c.prev && !c.next && /Anna Adamska/.test(c.prevT), JSON.stringify(c));
    const hdr = await centerOf(page, '#cp-name');
    await swipe(page, cdp, 600, hdr.y + 300, 200, hdr.y + 300);
    c = await cp();
    ok('P10 profil: swipe w lewo → następny klient, zakładka „Plan” zostaje', c.id === 'c3' && c.tab === 'plan' && /Celina/.test(c.name), JSON.stringify(c));
    await page.screenshot({ path: path.join(SHOTS, 'p10_profile.png') });
    await swipe(page, cdp, 600, hdr.y + 300, 200, hdr.y + 300);
    ok('P10 profil: ostatni klient — dalej w lewo bez zmian', (await cp()).id === 'c3');
    await page.click('#cp-prev-client'); await page.waitForTimeout(200);
    c = await cp();
    ok('P10 profil: przycisk ‹ → poprzedni klient, zakładka zostaje', c.id === 'b2' && c.tab === 'plan', JSON.stringify(c));
    ok('P10: bez błędów JS', errors.length === 0, errors.join(' | '));
    summary.push('P10 kalendarz + profile OK'); await ctx.close();
  }

  await browser.close();
  fs.writeFileSync(path.join(SHOTS, 'summary.json'), JSON.stringify(summary, null, 2));
  console.log('Zrzuty: ' + SHOTS);
  if (failed) { console.error(failed + ' sprawdzeń nie przeszło'); process.exit(1); }
  console.log('Swipe — wszystkie profile OK');
})().catch((e) => { console.error(e); process.exit(1); });
