#!/usr/bin/env node
'use strict';
/**
 * TEST: Progress Guide 1.0 (progress-guide.js): przewodnik w wyglądzie Prostym, arkusze, PRO, Guide Studio.
 * Wspólne przygotowanie skopiowane z test_client_help_ui.js. Dawny opis: „Mam problem” w trakcie treningu (client-help.js), iPhone 390 × 844 i 360 × 640, atrapa Firebase:
 * wejście z „Pomoc i opcje”, 9 sytuacji; jaki ciężar (fakty + „Zacznij lżej”), za trudne (zmniejsz ciężar dla
 * pozostałych serii), sprzęt zajęty (zamiana / później / pomiń z powodem), pomyłka (cofnij / popraw serię),
 * ból → panel „Zgłoś ból”, przerwa → zapis do wznowienia, pytanie do trenera (kolejka telefonu, także bez sieci),
 * przyciski ≥ 44 px, bez błędów JS.
 */
const { chromium } = require('playwright');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const URL = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080') + '/index.html?nocache=progress-guide';

async function boot(page, opts = {}) {
  await page.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  await page.evaluate((o) => {
    try { localStorage.clear(); } catch (e) {}
    window._uid = 'cs-client'; window._trainerId = 'cs-trainer'; window._clientId = 'c1'; window._clientAppMode = true;
    window.tenantSessionGeneration = 1; window._tenantDataReady = true; window._db = { fixture: 'client-flow' };
    window._notes = []; window.notify = (m) => window._notes.push(m);
    window._vib = []; try { Object.defineProperty(navigator, 'vibrate', { configurable: true, value: (p) => { window._vib.push(p); return true; } }); } catch (e) {}
    const fs = {};
    window.__fs = fs; window.__offline = false;
    window._doc = (_db, col, id) => ({ col, id });
    window._getDoc = async (ref) => {
      if (window.__offline) { const e = new Error('unavailable'); e.code = 'unavailable'; throw e; }
      const d = fs[ref.col + '/' + ref.id];
      return { exists: () => !!d, data: () => d && JSON.parse(JSON.stringify(d)) };
    };
    window.persistById = async (col, obj) => {
      if (window.__offline) return null;
      const c = JSON.parse(JSON.stringify(obj)); delete c._fbId; fs[col + '/' + obj.id] = c; return obj;
    };
    const today = todayYmd(); const wd = new Date().getDay();
    window.CL = [{ id: 'c1', trainerId: 'cs-trainer', name: 'Anna Nowak', status: 'active', preferredWeekdays: [wd], injuries: 'Ból barku przy unoszeniu ręki',
      warmup: o.warmup ? { items: [{ name: 'Krążenia ramion', dose: '2 × 10' }, { name: 'Mobilizacja bioder', dose: '30 s' }], note: 'Spokojnie, bez bólu' } : null }];
    const ex = (n, s, r, kg) => ({ name: n, sets: String(s), reps: String(r), kg: String(kg), rest: '90s', rir: '2-3' });
    window.PL = [{ id: 'p1', clientId: 'c1', trainerId: 'cs-trainer', name: 'Full Body', weekKeys: ['w1'], currentWeek: 'w1', startDate: today,
      days: [{ day: 'Dzień 1', muscles: 'Full Body', exercises: [ex('Wyciskanie hantli', 3, 10, 20), ex('Wiosłowanie', 2, 12, 18), ex('Przysiad goblet', 2, 10, 16), ex('Plank', 1, 30, 0)] }] }];
    window.SE = []; window.TASKS = []; window.PACKAGES = []; window.MSGS = { c1: [] }; window.METRIC_ENTRIES = [];
    window.SETTINGS = { profile: { name: 'Trener' }, brand: {}, clientApp: { visibleSections: {} }, contact: {} };
    enterClientLiveShell();
  }, opts);
  await page.waitForTimeout(200);
}

const GUIDE = { equipment: 'Hantel lub kettlebell', find: 'Znajdź stojak z hantlami lub kettlebellami i wybierz ciężar wskazany przez trenera.',
  setup: 'Trzymaj ciężar przed klatką piersiową. Ustaw stopy stabilnie w wygodnym rozstawie.',
  technique: 'Zginaj biodra i kolana, schodząc do komfortowej głębokości. Następnie wróć do pozycji stojącej.',
  breath: 'Wykonaj wdech przed zejściem, ustabilizuj tułów i wykonaj wydech podczas wstawania.',
  errors: 'Nie odrywaj pięt od podłoża, nie trać kontroli nad kolanami i nie wymuszaj głębokości.',
  anatomy: { primary: 'czworogłowy uda, pośladkowy wielki', synergist: 'przywodziciel wielki', stabilizer: 'mięśnie brzucha', antagonist: '' }, status: 'published', version: 1 };

async function setup(page, o) {
  await boot(page);
  await page.evaluate(({ o, GUIDE }) => {
    CL[0].gender = 'K'; CL[0].appMode = o.mode || 'simple'; CL[0].appModeAt = '2026-12-01T00:00:00.000Z';
    // Pierwsze ćwiczenie z przewodnikiem: Przysiad Goblet; drugie bez.
    const d = PL[0].days[0].exercises; d.unshift({ name: 'Przysiad Goblet', sets: '2', reps: '10', kg: '16', rest: '60s', rir: '2-3' });
    const g = Object.assign({}, GUIDE, { status: o.status || 'published' });
    const rows = [{ id: 'cs-trainer__cue_x', trainerId: 'cs-trainer', name: 'Przysiad Goblet', prep: [], move: [], status: 'draft', guide: g }];
    window.queryByTrainerId = async (col) => col === 'exerciseCues' ? rows : [];
    window.EX_GUIDES = rows.filter((x) => x.guide.status === 'published');
    if (o.doneBefore) SE.push({ id: 'old1', clientId: 'c1', trainerId: 'cs-trainer', date: '2026-11-01', status: 'completed', source: 'client', exercises: [{ name: 'Przysiad Goblet', sets: [{ reps: 10, kg: 16, done: true }] }] });
    if (o.short) localStorage.setItem('pl_pg_mode_v1:c1', 'short');
    if (o.pref) localStorage.setItem('pl_pg_mode_v1:c1', o.pref);
    for (let i = 0; i < (o.doneN || 0); i++) SE.push({ id: 'old' + i, clientId: 'c1', trainerId: 'cs-trainer', date: '2026-11-0' + (i + 1), status: 'completed', source: 'client', exercises: [{ name: 'Przysiad Goblet', sets: [{ reps: 10, kg: 16, done: true }] }] });
    window.__said = [];
    if (window.speechSynthesis) { window.speechSynthesis.speak = (u) => { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 20); }; }
    if (typeof pvSaveSettings === 'function') pvSaveSettings({ enabled: true, voice: 'system' });
    window._pgNoBuiltin = true; enterClientLiveShell();
  }, { o: o || {}, GUIDE });
  await page.waitForTimeout(200);
  await page.evaluate(() => { const b = document.querySelector('[data-cs-s-start], .cs-today .cs-btn-primary'); if (b) b.click(); else csStart('p1', 0); });
  await page.waitForTimeout(400);
  await page.evaluate(() => { if (window._cw && window._cw.phase === 'warmup' && typeof cwBegin === 'function') cwBegin(); });
  await page.waitForTimeout(300);
}
const step = (page) => page.evaluate(() => { const s = document.querySelector('[data-pg-step]'); return s ? s.getAttribute('data-pg-step') : ''; });
const txt = (page) => page.evaluate(() => document.getElementById('clive-player-inner').innerText);

(async () => {
  const browser = await chromium.launch();
  for (const vp of [{ width: 390, height: 844 }, { width: 320, height: 640 }]) {
    const tag = vp.width + 'px: ';
    const ctx = await browser.newContext({ viewport: vp, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    page.setDefaultTimeout(20000);
    const errors = []; page.on('pageerror', (e) => errors.push(e.message));

    // 1. Początkująca (Prosty) — pełne prowadzenie.
    await setup(page, {});
    ok(tag + 'start ćwiczenia z przewodnikiem: krok „Znajdź sprzęt”', (await step(page)) === 'find', await step(page));
    let t = await txt(page);
    ok(tag + 'Znajdź sprzęt: Krok 1 z 3, tytuł, zdjęcie lub uczciwy brak, sprzęt, podpis z głośnikiem', /Krok 1 z 3/.test(t) && /Znajdź sprzęt/.test(t) && /Hantel lub kettlebell/.test(t) && /PROGRESS LIVE/.test(t) && /ćwiczenie 1 z 5/.test(await page.getAttribute('[data-pg-stepno]', 'aria-label')) && !!(await page.$('.pg-media')) && !!(await page.$('.pg-listen')), t.slice(0, 400));
    const sizes = await page.$$eval('[data-pg-primary], [data-pg-nofind], [data-pg-busy], .pg-listen', (bs) => bs.map((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), Math.round(r.right)]; }));
    ok(tag + '4 przyciski ≥ 44 px i w ekranie', sizes.length === 4 && sizes.every(([w, h, r]) => w >= 44 && h >= 44 && r <= vp.width + 1), JSON.stringify(sizes));
    ok(tag + 'jeden główny przycisk „Znalazłam sprzęt”', (await page.$$('#clive-player-inner .cs-btn-primary')).length === 1 && /Znalazłam sprzęt/.test(await page.$eval('[data-pg-primary]', (b) => b.innerText)));
    ok(tag + 'karta ciemna (makieta), pasek kroków', await page.evaluate(() => { const c = getComputedStyle(document.querySelector('.pg-card')).backgroundColor; return c === 'rgba(0, 0, 0, 0)' && getComputedStyle(document.querySelector('.pg-step')).backgroundColor === 'rgb(15, 15, 17)' && document.querySelectorAll('.pg-bars span').length === 3 && document.querySelectorAll('.pg-bars .is-on').length === 1; }));
    await page.waitForTimeout(600);
    ok(tag + 'głos: zapowiedź „Pierwsze ćwiczenie: Przysiad Goblet…”, potem „Znajdź stojak…” (Progress Voice)', await page.evaluate(() => { const i = window.__said.findIndex((s) => /^Pierwsze ćwiczenie: Przysiad goblet/i.test(s)); const j = window.__said.findIndex((s) => /^Znajdź stojak/.test(s)); return i >= 0 && j > i; }), JSON.stringify(await page.evaluate(() => window.__said)));
    // Powtórz instrukcję
    const n0 = await page.evaluate(() => window.__said.length);
    await page.tap('.pg-listen'); await page.waitForTimeout(500);
    ok(tag + '„Powtórz instrukcję” mówi jeszcze raz', await page.evaluate((n) => window.__said.length > n && /Znajdź stojak/.test(window.__said[window.__said.length - 1]), n0));
    // Nie mogę znaleźć
    await page.tap('[data-pg-nofind]'); await page.waitForTimeout(100);
    t = await page.evaluate(() => (document.querySelector('.cs-sheet') || {}).innerText || '');
    ok(tag + '„Nie mogę znaleźć”: opis, bez zmyślonej lokalizacji, zapytaj / zamiennik / pomiń', /Szukasz: Hantel/.test(t) && /nie zna rozkładu/.test(t) && /Zapytaj trenera/.test(t) && /zamiennik/.test(t) && /Pomiń/.test(t), t.slice(0, 300));
    await page.tap('.cs-sheet [data-pg-act="close"]'); await page.waitForTimeout(80);
    // Sprzęt zajęty → istniejący panel
    await page.tap('[data-pg-busy]'); await page.waitForTimeout(100);
    ok(tag + '„Sprzęt jest zajęty” → istniejący panel „Mam problem / sprzęt zajęty”', await page.evaluate(() => /^help-busy|^swap/.test(window._cw.sheet && window._cw.sheet.kind || '')), await page.evaluate(() => window._cw.sheet && window._cw.sheet.kind));
    await page.evaluate(() => cwSheetClose()); await page.waitForTimeout(60);
    ok(tag + 'stan przewodnika w szkicu treningu (wznowienie)', await page.evaluate(() => { const k = Object.keys(localStorage).find((x) => x.startsWith('progress-live-client-workout-v2:')); return !!k && /"pg":\{"0":"find"\}/.test(localStorage.getItem(k)) || window._cw.pg[0] === 'find'; }));
    // Swipe (prawdziwe zdarzenia dotyku): w lewo = dalej, w prawo = wstecz.
    {
      const cdp = await ctx.newCDPSession(page);
      const sw = async (x0, x1) => { const y = Math.round(vp.height * 0.45);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y }] });
        for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / 8, y }] }); await page.waitForTimeout(25); }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(350); };
      await sw(Math.round(vp.width * 0.8), Math.round(vp.width * 0.2));
      ok(tag + 'swipe w lewo: „Znajdź sprzęt” → „Przygotuj się”', (await step(page)) === 'setup', await step(page));
      await sw(Math.round(vp.width * 0.2), Math.round(vp.width * 0.8));
      ok(tag + 'swipe w prawo: z powrotem do „Znajdź sprzęt”', (await step(page)) === 'find', await step(page));
      await sw(Math.round(vp.width * 0.2), Math.round(vp.width * 0.8));
      ok(tag + 'swipe w prawo na pierwszym kroku: nic się nie dzieje', (await step(page)) === 'find');
    }
    // Znalazłam → stanowisko
    await page.tap('[data-pg-primary="found"]'); await page.waitForTimeout(150);
    t = await txt(page);
    ok(tag + 'Przygotuj się: Krok 2 z 3, tekst, ciężar z planu 16 kg, brak zdjęcia oznaczony, „Stanowisko gotowe”', (await step(page)) === 'setup' && /Przygotuj się/.test(t) && /Trzymaj ciężar przed klatką/.test(t) && /Ustaw ciężar zgodnie z planem \(16 kg\)|Twój ciężar \(wg planu\)\s*16 kg/.test(t) && /Stanowisko gotowe/.test(t) && /Krok 2 z 3/.test(t) && /Materiał w przygotowaniu/.test(t), t.slice(0, 300));
    await page.tap('[data-pg-primary="setup"]'); await page.waitForTimeout(150);
    t = await txt(page);
    ok(tag + 'Technika: opis, oddychanie, błędy, plan serii, film oznaczony jako w przygotowaniu', (await step(page)) === 'technique' && /Zginaj biodra/.test(t) && /Oddychanie:/.test(t) && /Nie odrywaj pięt/.test(t) && /Serie\s*2\s*Powtórzenia\s*10\s*Ciężar\s*16 kg/.test(t) && !/przerwij ćwiczenie/.test(t) && /Rozpocznij pierwszą serię/.test(t) && /Tak wykonaj ćwiczenie/.test(t) && /Materiał w przygotowaniu/.test(t) && !/nie ocenia Twojej techniki/.test(t), t.slice(0, 500));
    // Anatomia
    await page.tap('[data-pg-muscles]'); await page.waitForTimeout(100);
    const an = await page.evaluate(() => { const s = document.querySelector('.cs-sheet'); return { t: s ? s.innerText : '', red: s ? s.querySelectorAll('.mm-r-primary').length : 0, roles: s ? [...s.querySelectorAll('[data-mm-role]')].map((x) => x.getAttribute('data-mm-role')).join() : '' }; });
    ok(tag + '„Jakie mięśnie pracują?”: mapa w kolorach ról + legenda słowami (bez antagonistów, gdy ich nie ma)', an.red > 0 && an.roles === 'primary,synergist,stabilizer' && /Główne: czworogłowy uda/.test(an.t), JSON.stringify(an).slice(0, 300));
    await page.tap('.cs-sheet [data-pg-act="close"]'); await page.waitForTimeout(80);
    await page.tap('[data-pg-primary="ready"]'); await page.waitForTimeout(200);
    ok(tag + '„Jestem gotowa” → zwykły ekran serii (bez kroku „Przygotuj się” drugi raz)', !(await step(page)) && !!(await page.$('[data-cs-primary="save"]')) && !(await page.$('[data-cg-prep]')));
    // Seria i kolejna seria bez przewodnika
    await page.evaluate(() => { const ex = window._cw.exercises[0]; ex.sets[0].reps = '10'; ex.sets[0].kg = '16'; });
    await page.tap('[data-cs-primary="save"]'); await page.waitForTimeout(150);
    await page.evaluate(() => { if (window._cw.phase === 'rest') cwSkipRest(); }); await page.waitForTimeout(800);
    ok(tag + 'kolejna seria: bez kroków przewodnika, zapis bez duplikatów', !(await step(page)) && await page.evaluate(() => window._cw.exercises[0].sets.filter((s) => s.done).length === 1));
    // Drugie ćwiczenie bez przewodnika: od razu seria
    await page.evaluate(() => { cwGoEx ? cwGoEx(1) : cwNavGo(1); }); await page.waitForTimeout(200);
    ok(tag + 'ćwiczenie bez opublikowanego przewodnika: zwykły ekran', !(await step(page)) && await page.evaluate(() => window._cw.exIdx === 1));
    // Ból: lektor milknie
    const stops = await page.evaluate(() => { let n = 0; const o = window.pvStop; window.pvStop = function () { n++; return o.apply(this, arguments); }; cwReportProblem(); window.pvStop = o; return n; });
    ok(tag + 'zgłoszenie bólu zatrzymuje lektora (Progress Safe otwarty)', stops >= 1 && !!(await page.$('#cs-pain')));
    await page.evaluate(() => { const p = document.getElementById('cs-pain'); if (p) p.remove(); });
    // Wiadomość dla trenera
    ok(tag + 'raport dla trenera: „Z przewodnikiem: Przysiad Goblet”', await page.evaluate(() => csHelpNoticeLines(window._cw).includes('Z przewodnikiem: Przysiad Goblet')));
    ok(tag + 'bez błędów JS (Prosty)', errors.length === 0, errors.join(' | '));

    // 2. Dawne „skrócone” (= C) + ćwiczenie robione wcześniej → nadal pełne prowadzenie (wykonanie ≠ opanowanie techniki).
    await setup(page, { short: true, doneBefore: true });
    ok(tag + 'dawne „skrócone” i ćwiczenie robione wcześniej: nadal od „Znajdź sprzęt”', (await step(page)) === 'find', await step(page));

    // 2b. Wariant B — wszystko na jednym ekranie.
    await setup(page, { pref: 'one' });
    t = await txt(page);
    ok(tag + 'B: jeden ekran — zdjęcie/brak, znajdź, ustawienie, technika, oddychanie, błędy, plan, „Jestem gotowa”', (await step(page)) === 'one' && /JEDEN EKRAN/.test(t) && /Znajdź stojak/.test(t) && /Ustawienie/.test(t) && /Zginaj biodra/.test(t) && /Oddychanie:/.test(t) && /Unikaj:/.test(t) && /Plan: 2 serie/.test(t) && /Jestem gotowa/.test(t), t.slice(0, 500));
    const bw = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
    ok(tag + 'B: bez przewijania w poziomie', bw);
    await page.tap('[data-pg-primary="ready"]'); await page.waitForTimeout(200);
    ok(tag + 'B: „Jestem gotowa” → ekran serii', !(await step(page)) && !!(await page.$('[data-cs-primary="save"]')));
    // 2c. Wariant C — adaptacyjny: krok po kroku, dopóki klient sam nie zaznaczy „Znam to ćwiczenie” (liczba wykonań nie skraca).
    await setup(page, { pref: 'auto', doneN: 3 });
    ok(tag + 'C: ćwiczenie robione 3 razy → nadal od „Znajdź sprzęt”', (await step(page)) === 'find');
    await page.tap('[data-pg-known="1"]'); await page.waitForTimeout(200);
    ok(tag + 'C: „Znam to ćwiczenie” → jeden ekran', (await step(page)) === 'one');
    ok(tag + 'C: zapamiętane na telefonie', await page.evaluate(() => pgKnown('Przysiad Goblet')));
    await page.tap('[data-pg-known="0"]'); await page.waitForTimeout(200);
    ok(tag + 'C: „Pokaż krok po kroku” → od „Znajdź sprzęt”', (await step(page)) === 'find');
    // 3. Przewodnik nieopublikowany (zatwierdzony) → klient go nie widzi.
    await setup(page, { status: 'approved' });
    ok(tag + 'status „Zatwierdzony” (nieopublikowany): klient nie widzi przewodnika', !(await step(page)) && !(await page.evaluate(() => typeof pgPublished === 'function' && pgPublished('Przysiad Goblet'))));

    // 4. Pełny wygląd (PRO): bez kroków, przewodnik na żądanie w „Pomoc i opcje”.
    await setup(page, { mode: 'full' });
    ok(tag + 'PRO: bezpośrednio ćwiczenie (bez kroków)', !(await step(page)) && !!(await page.$('[data-cs-primary="save"]')));
    await page.evaluate(() => cwMenu()); await page.waitForTimeout(100);
    ok(tag + 'PRO: „Przewodnik po ćwiczeniu” w „Pomoc i opcje”', !!(await page.$('.cs-sheet [data-pg-menu]')));
    await page.tap('.cs-sheet [data-pg-menu]'); await page.waitForTimeout(100);
    t = await page.evaluate(() => (document.querySelector('.cs-sheet') || {}).innerText || '');
    ok(tag + 'PRO: przewodnik na jednym ekranie (5 części + wybór wariantu A / B / C)', ['Znajdź sprzęt', 'Przygotuj stanowisko', 'Technika', 'Oddychanie', 'Najczęstsze błędy'].every((h) => t.includes(h)) && /A — krok po kroku/.test(t) && /B — wszystko na jednym ekranie/.test(t) && /C — prowadzenie adaptacyjne/.test(t), t.slice(0, 600));
    await page.evaluate(() => { const r = document.querySelector('.cs-sheet input[value="auto"]'); r.click(); });
    ok(tag + 'wybór „C — adaptacyjne” zapisany na telefonie', await page.evaluate(() => localStorage.getItem('pl_pg_mode_v1:c1') === 'auto'));
    ok(tag + 'bez błędów JS (wszystko)', errors.length === 0, errors.join(' | '));
    await ctx.close();
  }

  // 5. Guide Studio (trener).
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    const errors = []; page.on('pageerror', (e) => errors.push(e.message));
    await page.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
    await page.goto(URL, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(600);
    await page.evaluate(() => {
      document.getElementById('auth-screen').style.display = 'none'; const ar = document.getElementById('app-root'); if (ar) ar.style.display = '';
      window._uid = 't1'; window._trainerId = 't1'; window.EX_CUES = []; window.__saved = [];
      window.persistById = async (col, obj) => { window.__saved.push([col, JSON.parse(JSON.stringify(obj))]); return obj; };
      window.notify = () => {};
      ccOpen('Przysiad Goblet');
    });
    await page.waitForSelector('[data-pg-studio]');
    let st = await page.evaluate(() => document.querySelector('[data-pg-studio]').innerText);
    ok('Studio: sekcja przewodnika, lista kompletności, przycisk pilotażu EX053', /Progress Guide/.test(st) && /Instrukcje: 0 z 5/.test(st) && /Wczytaj teksty pilotażu \(EX053\)/.test(st), st.slice(0, 300));
    ok('Studio: lista wskazówek pokazuje stan przewodnika (pilotaż)', await page.evaluate(() => typeof pgsChip === 'function' && /Brak materiału \(pilotaż\)/.test(pgsChip('Przysiad Goblet'))));
    await page.click('[data-act="pg-pilot"]'); await page.waitForTimeout(100);
    ok('Studio: teksty pilotażu wczytane do pól (5 + sprzęt + anatomia)', await page.evaluate(() => /Znajdź stojak/.test(document.querySelector('[data-pg-f="find"]').value) && /czworogłowy/.test(document.querySelector('[data-pg-a="primary"]').value) && !!document.querySelector('.pg-anat-prev .mm-r-primary')));
    await page.click('[data-act="pg-save"][data-status="published"]'); await page.waitForTimeout(200);
    const sv = await page.evaluate(() => window.__saved.slice(-1)[0]);
    ok('Studio: „Opublikuj” zapisuje do exerciseCues (pole guide, status, wersja, recenzja, źródło); wskazówki zostają szkicem', sv && sv[0] === 'exerciseCues' && sv[1].guide.status === 'published' && sv[1].guide.version === 1 && sv[1].guide.reviewedBy === 't1' && /Brief/.test(sv[1].guide.source) && sv[1].status === 'draft' && sv[1].guide.breath.length > 10, JSON.stringify(sv).slice(0, 300));
    st = await page.evaluate(() => document.querySelector('[data-pg-studio]').innerText);
    ok('Studio: status „Opublikowany · wersja 1”, instrukcje 5 z 5', /Opublikowany · wersja 1/.test(st) && /Instrukcje: 5 z 5/.test(st), st.slice(0, 400));
    // Walidacja
    await page.evaluate(() => { document.querySelector('[data-pg-f="find"]').value = ''; pgsPatch('find', ''); });
    await page.click('[data-act="pg-save"][data-status="published"]'); await page.waitForTimeout(100);
    ok('Studio: publikacja bez „Znajdź sprzęt” odrzucona z komunikatem', /Wpisz, jak znaleźć sprzęt/.test(await page.evaluate(() => document.querySelector('[data-pg-studio]').innerText)));
    ok('Studio: ćwiczenie bez grafiki Progress Equipment — brak bloku', !(await page.$('[data-pg-eq]')));
    // Progress Equipment: Wyprosty nóg maszyna → EQ001
    await page.evaluate(() => { ccOpen('Wyprosty nóg maszyna'); });
    await page.waitForSelector('[data-pg-eq="EQ001"]');
    ok('Equipment: blok EQ001 z grafiką i „Użyj jako przykładowy sprzęt”', await page.evaluate(() => /Progress Equipment EQ001/.test(document.querySelector('[data-pg-eq]').innerText) && !!document.querySelector('[data-act="pg-eq-use"]')));
    await page.click('[data-act="pg-pilot"]'); await page.waitForTimeout(100);
    ok('Equipment: teksty pilotażu ustawiają grafikę EQ001 jako przykładowy sprzęt', !!(await page.$('[data-pg-eq-on]')));
    await page.click('[data-act="pg-save"][data-status="published"]'); await page.waitForTimeout(200);
    const sv2 = await page.evaluate(() => window.__saved.slice(-1)[0]);
    ok('Equipment: zapis guide.img = assets/guide/equipment/EQ001.webp, equipmentRef EQ001', sv2 && sv2[1].guide.img === 'assets/guide/equipment/EQ001.webp' && sv2[1].guide.equipmentRef === 'EQ001', JSON.stringify(sv2 && sv2[1].guide).slice(0, 200));
    const loaded = await page.evaluate(async () => { const all = PG_EQUIPMENT.map((e) => new Promise((r) => { const i = new Image(); i.onload = () => r(i.naturalWidth > 500); i.onerror = () => r(false); i.src = pgEquipSrc(e); })); return (await Promise.all(all)).filter(Boolean).length; });
    ok('Equipment: wszystkie 36 grafik się wczytują (bez braków)', loaded === 36 && await page.evaluate(() => PG_EQUIPMENT.length === 36 && new Set(PG_EQUIPMENT.map(e=>e.id)).size === 36), String(loaded));
    ok('Equipment: każde przypisane ćwiczenie istnieje w bibliotece', await page.evaluate(() => PG_EQUIPMENT.every((e) => e.ex.every((n) => (typeof DEF_EX !== 'undefined' ? DEF_EX : []).concat(typeof PROGRESS_BASE !== 'undefined' ? PROGRESS_BASE : []).some((x) => x && x.name === n)))));
    ok('Pilotaż: 10 ćwiczeń na maszynach ma teksty (5 części) i grafikę maszyny', await page.evaluate(() => PG_PILOT_MACHINES.length === 10 && PG_PILOT_MACHINES.every((n) => { const p = pgPilotFor(n); return p && ['find', 'setup', 'technique', 'breath', 'errors'].every((f) => p[f]) && pgEquipFor(n); })));
    ok('Studio: bez błędów JS', errors.length === 0, errors.join(' | '));
    await ctx.close();
  }
  await browser.close();
  if (failed) { console.error(failed + ' FAIL'); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
