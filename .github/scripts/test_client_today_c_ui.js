#!/usr/bin/env node
'use strict';
/**
 * Dzisiaj — wariant C (makieta Piotra, client-today.js: csTodayHTMLC) + dolny pasek z 5 pozycjami.
 * Kolejność: powitanie (awatar, data) → ciemna karta „Twój trening” → wiadomość od trenera (wiersz) → 4 kafelki
 * (Cel · Plan · Postępy · Pomiary) → „Na dziś” (trening, samopoczucie, zadania) → regularność Pn–Nd → pakiety do opłacenia.
 * Telefony 320 / 390 / 430 px, bez przewijania w poziomie, cele dotykowe ≥ 44 px.
 */
const { chromium } = require('playwright');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const BASE = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080') + '/index.html?today=d&today=c&nocache=today-c';

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  async function open(vp, o) {
    o = o || {};
    const ctx = await browser.newContext({ viewport: vp, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    await page.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(500);
    await page.evaluate((o) => {
      window._uid = 'u'; window._trainerId = 't'; window._clientId = 'c1'; window._clientAppMode = true;
      window.tenantSessionGeneration = 1; window._tenantDataReady = true; window._db = {}; window.notify = () => {};
      window.persistById = async (c, x) => x;
      try { localStorage.clear(); sessionStorage.clear(); } catch (e) {}
      const t = todayYmd();
      const d = (k) => { const x = new Date(t + 'T12:00:00'); x.setDate(x.getDate() - k); return x.toISOString().slice(0, 10); };
      const dow = (new Date(t + 'T12:00:00').getDay() + 6) % 7; // 0 = poniedziałek
      // Dzień treningowy dziś: harmonogram = dziś + dwa dni wcześniej w tym tygodniu (jeśli są).
      const wd = [...new Set([dow, (dow + 5) % 7, (dow + 3) % 7].map((x) => (x + 1) % 7))];
      window.CL = [{ id: 'c1', trainerId: 't', name: 'Piotr Nowak', status: 'active', goal: 'redukcja', preferredWeekdays: wd }];
      const ex = (n) => Array.from({ length: n }, (_, i) => ({ name: 'Ćwiczenie ' + (i + 1), sets: '3', reps: '10' }));
      window.PL = [{ id: 'p1', clientId: 'c1', trainerId: 't', name: 'Plan', weekKeys: ['w1', 'w2', 'w3', 'w4'], currentWeek: 'w1', startDate: d(60),
        days: [{ day: 'Push (A)', exercises: ex(6) }, { day: 'Pull + Legs (B)', exercises: ex(7) }, { day: 'Full body', exercises: ex(5) }] }];
      window.SE = Array.from({ length: 10 }, (_, i) => ({ id: 's' + i, clientId: 'c1', source: 'client', status: 'completed', date: d(40 - i * 4), planId: 'p1', dayIdx: i % 3,
        exercises: [{ name: 'Wiosłowanie', loadUnit: 'kg', sets: [{ kg: 40 + i * 0.5, reps: 10 }] }] }));
      if (dow > 0) window.SE.push({ id: 'mon', clientId: 'c1', source: 'client', status: 'completed', date: d(dow), planId: 'p1', dayIdx: 0, exercises: [] });
      window.MSGS = { c1: o.noMsg ? [] : [{ id: 'm1', out: true, kind: 'direct', text: 'Dobra robota! Dziś skup się na technice w pierwszych 2 ćwiczeniach.', createdAt: new Date().toISOString() }] };
      window.TASKS = [{ id: 'h1', clientId: 'c1', trainerId: 't', title: 'Nawodnienie min. 2,5 l', type: 'habit', status: 'open', createdAt: d(5) }];
      window.PACKAGES = o.unpaid ? [{ id: 'pk1', clientId: 'c1', trainerId: 't', title: '8 treningów', price: 960, sessions: 8, sessionsUsed: 0, payStatus: 'pending', status: 'active', paymentRequestedAt: new Date().toISOString() },
        { id: 'pk2', clientId: 'c1', trainerId: 't', title: '4 treningi', price: 500, sessions: 4, sessionsUsed: 0, payStatus: 'pending', status: 'active', paymentRequestedAt: new Date().toISOString() }] : [];
      window.METRIC_ENTRIES = [];
      window.SETTINGS = { profile: { name: 'Trener Piotr' }, brand: {}, clientApp: { visibleSections: { bodyWeight: true } }, contact: {} };
      enterClientLiveShell(); setClientLiveScreen('home');
    }, o);
    await page.waitForTimeout(300);
    return { ctx, page };
  }

  let { ctx, page } = await open({ width: 390, height: 844 }, { unpaid: true });
  const v = await page.evaluate(() => {
    const root = document.querySelector('.cs-today-c');
    const tag = (e) => e.matches('.cs-hello-c') ? 'hello' : e.matches('.cs-train-c, .cs-train-wrap') ? 'train' : e.matches('[data-cs-coach]') ? 'coach' : e.matches('.cs-tiles') ? 'tiles'
      : e.matches('[data-cs-tasks]') ? 'tasks' : e.matches('[data-cs-reg]') ? 'week' : e.matches('[data-cs-pay-row]') ? 'pay' : null;
    return { order: [...root.children].map(tag).filter(Boolean), txt: root.innerText, nav: [...document.querySelectorAll('#clive-nav .clive-nav-btn')].map((b) => b.innerText.trim().split('\n')[0].replace(/, nowe$/, '')),
      bell: document.getElementById('clive-bell') && document.getElementById('clive-bell').classList.contains('has-new'),
      train: getComputedStyle(document.querySelector('.cs-train-c')).backgroundImage, primaries: root.querySelectorAll('.cs-btn-primary').length,
      tiles: [...document.querySelectorAll('[data-cs-tile]')].map((t) => t.dataset.csTile + ':' + t.innerText.replace(/\s+/g, ' ').trim()),
      items: [...document.querySelectorAll('[data-cs-tasks] .cs-tc')].map((li) => li.innerText.split('\n')[0].trim()), count: (document.querySelector('[data-cs-tasks-count]') || {}).innerText,
      days: [...document.querySelectorAll('.cs-wd')].map((x) => x.innerText.trim() + (x.classList.contains('is-on') ? '✓' : '')),
      over: document.documentElement.scrollWidth > innerWidth + 1 };
  });
  ok('kolejność z makiety: powitanie → trening → wiadomość → kafelki → Na dziś → regularność → pakiety', v.order.join() === 'hello,train,coach,tiles,tasks,week,pay', v.order.join());
  ok('pasek: Dzisiaj, Trening, Postępy, Wiedza, Profil', v.nav.join() === 'Dzisiaj,Trening,Postępy,Wiedza,Profil', v.nav.join());
  ok('powitanie z imieniem i datą po polsku', /Cześć, Piotr!/.test(v.txt) && /(Poniedziałek|Wtorek|Środa|Czwartek|Piątek|Sobota|Niedziela), \d+ [a-ząćęłńóśźż]+/.test(v.txt));
  ok('ciemna karta „Twój trening”: „Dzień N – nazwa”, czas, liczba ćwiczeń, jedna czerwona akcja', /Twój trening/.test(v.txt) && /Dzień \d – /.test(v.txt) && /ok\. \d+ min/.test(v.txt) && /ćwicze/.test(v.txt) && /gradient/.test(v.train) && v.primaries === 1, v.txt.slice(0, 200));
  ok('wiadomość od trenera w jednym wierszu + kropka na dzwonku', /Wiadomość od trenera/.test(v.txt) && /Dobra robota/.test(v.txt) && v.bell);
  ok('kafelki: Cel %, Plan 4 tyg., Postępy ↑ +kg, Pomiary', v.tiles.length === 4 && /^goal:Cel (\d+%|—)/.test(v.tiles[0]) && v.tiles[1] === 'plan:Plan 4 tyg.' && /^progress:Postępy ↑ \+4,5 kg/.test(v.tiles[2]) && /^measure:Pomiary/.test(v.tiles[3]), JSON.stringify(v.tiles));
  ok('Na dziś: trening, samopoczucie, nawodnienie — 0 z 3', v.items.join('|') === 'Wykonaj trening|Samopoczucie (krótka ankieta)|Nawodnienie min. 2,5 l' && v.count === '0 z 3', JSON.stringify(v.items) + v.count);
  ok('regularność: 7 dni Pn–Nd, zielone dni z treningiem', v.days.length === 7 && v.days[0].startsWith('Pn') && /W tym tygodniu:/.test(v.txt), JSON.stringify(v.days));
  ok('pakiety: „Pakiety do opłacenia: 2” + „Opłać”', /Pakiety do opłacenia:\s*2/.test(v.txt) && /Opłać/.test(v.txt));
  ok('390 px: bez przewijania w poziomie', !v.over);
  const geo = await page.evaluate(() => { const h = (sel) => Math.round(document.querySelector(sel).getBoundingClientRect().height); const b = (sel) => document.querySelector(sel).getBoundingClientRect().bottom;
    return { top: h('.clive-top'), hello: h('.cs-hello-c'), train: h('.cs-train-c'), coach: h('[data-cs-coach]'), tiles: h('.cs-tiles'), tasks: h('[data-cs-tasks]'), week: h('[data-cs-reg]'), pay: h('[data-cs-pay-row]'),
      payBottom: b('[data-cs-pay-row]'), navTop: document.getElementById('clive-nav').getBoundingClientRect().top,
      payOneLine: (() => { const t = document.querySelector('.cs-pay-row-t'); return t.getBoundingClientRect().height < 24; })() }; });
  ok('wymiary jak na makiecie (390 px): nagłówek ≤ 52, powitanie ≤ 56, trening 130–145, wiadomość ≤ 68, kafelki ≤ 76, Na dziś ≤ 120, regularność ≤ 50, pakiety ≤ 48',
    geo.top <= 52 && geo.hello <= 56 && geo.train >= 130 && geo.train <= 145 && geo.coach <= 68 && geo.tiles <= 76 && geo.tasks <= 120 && geo.week <= 50 && geo.pay <= 48, JSON.stringify(geo));
  ok('wszystkie sekcje widoczne bez przewijania (390 × 844), pakiety w jednej linii', geo.payBottom <= geo.navTop && geo.payOneLine, JSON.stringify(geo));

  // Odhaczenie nawyku zmienia licznik.
  await page.click('[data-cs-task-check="h1"]');
  await page.waitForTimeout(250);
  ok('odhaczenie nawyku: 1 z 3', (await page.textContent('[data-cs-tasks-count]')).trim() === '1 z 3');
  // Opłać → karta z „Zapłaciłem”.
  await page.click('[data-cs-pay-row]');
  await page.waitForTimeout(150);
  ok('„Opłać” rozwija karty pakietów z „Zapłaciłem”', await page.evaluate(() => document.querySelectorAll('[data-cs-pay-open] [data-cs-paid]').length === 2));
  // Pomiary → Postępy z otwartym formularzem pomiaru.
  await page.click('[data-cs-tile="measure"]');
  await page.waitForTimeout(250);
  ok('kafelek Pomiary otwiera formularz pomiaru w Postępach', await page.evaluate(() => window._clientLiveScreen === 'progress' && !!document.querySelector('[data-cpg-measure-form]')));
  // Wiadomość → czat.
  await page.click('#clive-bn-home');
  await page.click('[data-cs-coach]');
  await page.waitForTimeout(200);
  ok('wiadomość od trenera otwiera czat', await page.evaluate(() => window._clientLiveScreen === 'messages'));
  // Więcej zadań: maks. 3 wiersze bez opisów, „k z n · wszystkie” w nagłówku, szczegóły po dotknięciu tytułu.
  await page.click('#clive-bn-home');
  await page.evaluate(() => { const d = (k) => { const x = new Date(todayYmd() + 'T12:00:00'); x.setDate(x.getDate() - k); return x.toISOString().slice(0, 10); };
    window.TASKS.push({ id: 't2', clientId: 'c1', trainerId: 't', title: 'Wykonaj trening startowy', type: 'task', status: 'open', due: d(3) }, { id: 't3', clientId: 'c1', trainerId: 't', title: 'Skontaktuj się z trenerem', type: 'task', status: 'open', due: d(2) });
    setClientLiveScreen('home'); });
  const many = await page.evaluate(() => ({ rows: document.querySelectorAll('[data-cs-tasks] .cs-tc').length, head: document.querySelector('[data-cs-tasks-count]').innerText, txt: document.querySelector('[data-cs-tasks]').innerText, h: Math.round(document.querySelector('[data-cs-tasks]').getBoundingClientRect().height) }));
  ok('5 pozycji: widać 3 wiersze, nagłówek „1 z 5 · wszystkie”, bez opisów, wysokość ≤ 120 px', many.rows === 3 && /1 z 5 · wszystkie/.test(many.head) && !/Termin minął|4 pytania/.test(many.txt) && many.h <= 120, JSON.stringify(many));
  await page.click('[data-cs-tasks] [data-cs-tc-all]');
  ok('„wszystkie” pokazuje 5 pozycji', await page.evaluate(() => document.querySelectorAll('[data-cs-tasks] .cs-tc').length === 5));
  await page.click('[data-cs-tc-toggle="t2"]');
  ok('dotknięcie tytułu zadania pokazuje szczegóły (termin)', await page.evaluate(() => /Termin minął/.test(document.querySelector('[data-cs-tc-open="t2"]').innerText)));
  await page.evaluate(() => { window.TASKS = window.TASKS.filter((t) => t.id === 'h1'); window._csTasksMore = false; window._csTaskOpen = null; setClientLiveScreen('home'); });

  // Trening w toku (+ wcześniejszy zakończony trening z dzisiaj, np. Live): ciemna karta „Wznów”, „Dokończ trening” NIE jest odhaczone.
  await page.click('#clive-bn-home');
  const ip = await page.evaluate(() => {
    const c = window.CL[0]; const st = csTodayState(c); const t = todayYmd();
    window.SE.push({ id: 'live-today', clientId: 'c1', source: 'live', status: 'completed', date: t, exercises: [{ name: 'X', sets: [{ kg: 10, reps: 10 }] }] });
    window.SE.push({ id: 'ip1', clientId: 'c1', source: 'client', status: 'in_progress', date: t, planId: st.slot.plan.id, dayIdx: st.slot.dayIdx, type: 'Pull + Legs (B)', confirmedSets: 2 });
    setClientLiveScreen('home');
    const w = document.querySelector('[data-cs-today-item="workout"]');
    return { card: document.querySelector('.cs-train-c') ? document.querySelector('.cs-train-c').innerText : '', item: w ? w.innerText : '', done: w ? w.classList.contains('is-done') : null };
  });
  ok('trening w toku: ciemna karta „Trening w toku” + „Kontynuuj trening”', /Trening w toku/.test(ip.card) && /Kontynuuj trening/.test(ip.card) && /Zapisano 2 serie/.test(ip.card), ip.card);
  ok('trening w toku: „Dokończ trening” nie jest odhaczone (mimo innego treningu z dziś)', /Dokończ trening/.test(ip.item) && ip.done === false, JSON.stringify(ip));
  await ctx.close();

  // Bez wiadomości i bez nieopłaconych: tych sekcji nie ma; 320 px i 430 px mieszczą się, cele ≥ 44 px.
  for (const w of [320, 430]) {
    ({ ctx, page } = await open({ width: w, height: 800 }, { noMsg: true }));
    const r = await page.evaluate(() => ({ coach: !!document.querySelector('[data-cs-coach]'), payRow: !!document.querySelector('[data-cs-pay-row]'), bell: document.getElementById('clive-bell').classList.contains('has-new'),
      over: document.documentElement.scrollWidth > innerWidth + 1,
      // Wiersze listy „Na dziś” są niskie jak na makiecie (≥ 28 px, na całą szerokość); pozostałe przyciski ≥ 44 px.
      small: [...document.querySelectorAll('.cs-today-c button, #clive-nav button, #clive-bell')].filter((b) => { const x = b.getBoundingClientRect(); const row = !!b.closest('.cs-tc-list'); return x.width && (row ? x.height < 28 : (x.height < 44 || x.width < 40)); }).map((b) => b.innerText.trim().slice(0, 20) || b.id) }));
    ok(w + ' px: bez pustych sekcji (wiadomość, pakiety), dzwonek bez kropki', !r.coach && !r.payRow && !r.bell, JSON.stringify(r));
    ok(w + ' px: bez przewijania w poziomie, cele ≥ 44 px (wiersze listy ≥ 28 px)', !r.over && !r.small.length, JSON.stringify(r.small));
    await ctx.close();
  }

  ok('bez błędów JS', !errors.length, errors.join(' | '));
  await browser.close();
  if (failed) { console.error(failed + ' failed'); process.exit(1); }
  console.log('Dzisiaj — wariant C (makieta) — OK');
})();
