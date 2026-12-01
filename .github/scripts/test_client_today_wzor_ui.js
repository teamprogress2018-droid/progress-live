#!/usr/bin/env node
'use strict';
/**
 * Ekran „Dzisiaj” — wzór A (zaakceptowana wizualizacja, client-today.js csTodayHTMLW).
 * Kolejność: powitanie → ciemna karta treningu → wiadomość od trenera → 4 kafelki → „Na dziś” → regularność → płatności.
 * Sprawdza: jeden ekran (bez przewijania) na iPhone 13–16 / Pro Max i Androidach ≥ 800 px wysokości, działania
 * (start treningu, czat, dzwonek, kafelki, „Opłać”, spotkanie w ciągu 48 h, odhaczanie zadań), dzień odpoczynku,
 * nowego klienta bez danych, cele dotykowe ≥ 44 px i brak poziomego przewijania. Atrapa danych — bez Firebase.
 */
const { chromium } = require('playwright');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const BASE = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080') + '/index.html?nocache=today-wzor';
const SHOTS = process.env.TODAY_WZOR_SHOTS || '';

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  async function open(w, h) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await page.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
    page.on('pageerror', (e) => errors.push(w + 'x' + h + ': ' + e.message));
    page.on('dialog', (d) => d.dismiss());
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(450);
    return { ctx, page };
  }
  /** o = { rest, newClient, tasks, msgs, unpaid, paid, meetingInH, read } */
  const boot = (page, o) => page.evaluate((o) => {
    window._uid = 'cs-client'; window._trainerId = 'cs-trainer'; window._clientId = 'c1'; window._clientAppMode = true;
    window.tenantSessionGeneration = 1; window._tenantDataReady = true; window.notify = () => {};
    window._persisted = []; window.persistById = async (col, obj) => { window._persisted.push({ col, obj: JSON.parse(JSON.stringify(obj)) }); return obj; };
    window._csCoach = null; window._csTaskUi = null; window._ctPayOpen = false; window._ctMeetOpen = false;
    try { localStorage.clear(); } catch (e) {}
    const t = todayYmd(); const wd = new Date().getDay();
    const add = (n) => { const d = new Date(t + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
    window.CL = [{ id: 'c1', trainerId: 'cs-trainer', name: 'Anna Testowa', status: 'active', preferredWeekdays: o.rest ? [(wd + 1) % 7, (wd + 3) % 7] : [wd, (wd + 2) % 7, (wd + 4) % 7] }];
    const ex = (n, kg) => ({ name: n, sets: '3', reps: '10', kg: String(kg || 20) });
    window.PL = [{ id: 'p1', clientId: 'c1', trainerId: 'cs-trainer', name: 'Pull + Legs', weekKeys: ['w1', 'w2', 'w3', 'w4'], currentWeek: 'w2', startDate: add(-40),
      days: [{ day: 'Dzień 1 – Push', exercises: [ex('Wyciskanie'), ex('Pompki')] }, { day: 'Dzień 2 – Pull + Legs (B)', exercises: [1, 2, 3, 4, 5, 6, 7].map((i) => ex('Ćwiczenie ' + i)) }, { day: 'Dzień 3', exercises: [ex('Przysiad')] }] }];
    const set = (kg) => [{ kg: String(kg), reps: '10', done: true }];
    window.SE = o.newClient ? [] : [-9, -6, -2].map((n, i) => ({ id: 's' + i, clientId: 'c1', trainerId: 'cs-trainer', planId: 'p1', dayIdx: 0, date: add(n), source: 'client', status: 'completed', exercises: [{ name: 'Przysiad', sets: set(60 + i * 1.05) }] }));
    if (o.meetingInH != null) { const d = new Date(Date.now() + o.meetingInH * 3600e3); window.SE.push({ id: 'meet1', clientId: 'c1', trainerId: 'cs-trainer', date: d.toISOString().slice(0, 10), time: String(d.getHours()).padStart(2, '0') + ':00', duration: 60, status: 'planned', source: 'trainer' }); }
    window.TASKS = (o.tasks || []).map((x) => Object.assign({ clientId: 'c1', trainerId: 'cs-trainer', status: 'open', priority: 'medium' }, x));
    window.MSGS = window.MSGS || {}; window.MSGS.c1 = (o.msgs || []).map((m, i) => Object.assign({ id: 'm' + i, clientId: 'c1', trainerId: 'cs-trainer', out: true, kind: 'direct', time: '10:00', createdAt: new Date(Date.now() - (10 - i) * 60000).toISOString() }, m));
    if (o.read) localStorage.setItem('cmsg_last_read_c1', new Date().toISOString());
    const pk = (i, pay) => ({ id: 'pk' + i, clientId: 'c1', title: 'Pakiet ' + i, sessions: 8, sessionsUsed: 2, price: 600, currency: 'PLN', status: 'active', payStatus: pay });
    window.PACKAGES = [].concat(Array.from({ length: o.unpaid || 0 }, (_, i) => pk(i + 1, 'pending')), o.paid ? [pk(9, 'paid')] : []);
    window.METRIC_ENTRIES = o.newClient ? [] : [{ id: 'me1', clientId: 'c1', groupId: 'mg1', date: add(-3), values: { m1: '72.4' } }];
    window.SETTINGS = { profile: { name: 'Piotr Trener' }, brand: {}, clientApp: { visibleSections: { bodyWeight: true } }, contact: { name: 'Piotr' } };
    enterClientLiveShell(); setClientLiveScreen('home');
  }, o);
  const layout = (page) => page.evaluate(() => {
    const r = document.querySelector('.ct'); if (!r) return null;
    const kind = (el) => el.matches('.ct-hello') ? 'hello' : el.matches('[data-ct-hero]') ? 'hero' : el.matches('[data-ct-msg]') ? 'msg' : el.matches('[data-ct-tiles]') ? 'tiles' : el.matches('[data-ct-tasks]') ? 'tasks' : el.matches('[data-ct-reg]') ? 'reg' : el.matches('[data-ct-meet]') ? 'meet' : el.matches('[data-ct-pay]') ? 'pay' : el.matches('[data-ct-more]') ? 'more' : el.className.split(' ')[0];
    const nav = document.getElementById('clive-bn-home') ? document.getElementById('clive-bn-home').parentElement : null;
    const navTop = nav ? nav.getBoundingClientRect().top : innerHeight;
    const scroller = document.getElementById('clive-screen-content');
    const pay = r.querySelector('[data-ct-pay]') || r.querySelector('[data-ct-reg]');
    return { kids: [...r.children].map(kind), text: r.innerText, navTop: Math.round(navTop), lastBottom: pay ? Math.round(pay.getBoundingClientRect().bottom) : 0, scrollTop: scroller ? scroller.scrollTop : 0 };
  });
  const shot = async (page, n) => { if (SHOTS) await page.screenshot({ path: SHOTS + '/wzor-' + n + '.png' }); };
  const full = { tasks: [{ id: 'h1', title: 'Nawodnienie min. 2,5 l', repeat: 'daily', doneDates: [] }], msgs: [{ text: 'Dobra robota! Dziś skup się na technice w pierwszych 2 ćwiczeniach.' }], unpaid: 3 };

  // 1 ─ iPhone 14 (393×852): kolejność jak w projekcie, wszystko na jednym ekranie
  {
    const { ctx, page } = await open(393, 852);
    await boot(page, full);
    const L = await layout(page);
    ok('1 kolejność: powitanie → trening → wiadomość → kafelki → Na dziś → regularność → płatności',
      JSON.stringify(L.kids.filter((k) => k !== 'more')) === JSON.stringify(['hello', 'hero', 'msg', 'tiles', 'tasks', 'reg', 'pay']), JSON.stringify(L.kids));
    ok('1 jeden ekran: wiersz płatności nad dolnym paskiem bez przewijania', L.lastBottom <= L.navTop && L.scrollTop === 0, L.lastBottom + ' > ' + L.navTop);
    const t = await page.evaluate(() => ({
      hero: getComputedStyle(document.querySelector('[data-ct-hero]')).backgroundImage, title: document.querySelector('.ct-hero-title').innerText,
      meta: document.querySelector('.ct-hero-meta').innerText, start: getComputedStyle(document.querySelector('[data-ct-start]')).backgroundImage,
      av: document.querySelector('.ct-av').innerText, h1: document.querySelector('.ct-h1').innerText,
      tiles: [...document.querySelectorAll('[data-ct-tile]')].map((x) => x.innerText.replace(/\s+/g, ' ').trim()),
      tasks: [...document.querySelectorAll('[data-ct-tasks] .ct-task-t')].map((x) => x.innerText), count: document.querySelector('[data-ct-tasks-count]').innerText,
      days: document.querySelectorAll('.ct-day').length, pay: document.querySelector('[data-ct-pay]').innerText.replace(/\s+/g, ' '),
      bell: !!document.getElementById('clive-bell'), sw: !!document.getElementById('clive-trainer-switch'),
      tabs: [...document.getElementById('clive-bn-home').parentElement.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => b.innerText.trim()).filter(Boolean),
    }));
    ok('1 ciemna karta z gradientem i czerwonym przyciskiem', /gradient/.test(t.hero) && /gradient/.test(t.start), t.hero.slice(0, 40));
    ok('1 tytuł i czas jak w projekcie: „Dzień 2 – Pull + Legs (B)”, „~ N min | 7 ćwiczeń”', /Dzień \d – /.test(t.title) && /~ \d+ min/.test(t.meta) && /7 ćwiczeń/.test(t.meta), t.title + ' / ' + t.meta);
    ok('1 powitanie z inicjałami klienta i 👊', t.av === 'AT' && /Cześć, Anna!/.test(t.h1), t.av + ' ' + t.h1);
    ok('1 kafelki Cel % · Plan Tydz. 2/4 · Postępy +kg · Pomiary kg', /^Cel \d+%$/.test(t.tiles[0]) && t.tiles[1] === 'Plan Tydz. 2/4' && /^Postępy ↑ ?\+[\d,]+ kg$/.test(t.tiles[2]) && t.tiles[3] === 'Pomiary 72,4 kg', JSON.stringify(t.tiles));
    ok('1 Na dziś: trening, ankieta samopoczucia, zadanie trenera; „0 z 3”', t.tasks[0] === 'Wykonaj trening' && /^Samopoczucie \(krótka ankieta\)/.test(t.tasks[1]) && t.tasks[2] === 'Nawodnienie min. 2,5 l' && t.count === '0 z 3', JSON.stringify(t.tasks) + t.count);
    ok('1 regularność: 7 dni tygodnia', t.days === 7);
    ok('1 płatności: „Pakiety do opłacenia: 3” + „Opłać”', /Pakiety do opłacenia: 3/.test(t.pay) && /Opłać/.test(t.pay), t.pay);
    ok('1 nagłówek: dzwonek, bez „Panelu trenera”', t.bell && !t.sw);
    ok('1 dolny pasek bez zmian (4 pozycje)', t.tabs.length === 4 && /Dzisiaj/.test(t.tabs[0]) && /Trener/.test(t.tabs[3]), JSON.stringify(t.tabs));
    await shot(page, '1-iphone14');
    // dotykowe ≥ 44 px i bez poziomego przewijania
    const small = await page.evaluate(() => [...document.querySelectorAll('.ct button, .ct summary, #clive-bell')].filter((b) => b.offsetParent).map((b) => { const r = b.getBoundingClientRect(); return { t: (b.getAttribute('aria-label') || b.innerText).slice(0, 24), h: Math.round(r.height), w: Math.round(r.width) }; }).filter((x) => x.h < 44 || x.w < 44));
    ok('1 cele dotykowe ≥ 44 px', !small.length, JSON.stringify(small));
    ok('1 bez poziomego przewijania', await page.evaluate(() => document.querySelector('.ct').scrollWidth <= document.querySelector('.ct').clientWidth + 1));
    // akcje
    await page.tap('[data-ct-pay-open]');
    ok('1 „Opłać” rozwija pakiety z „Zapłaciłem”', await page.evaluate(() => !!document.querySelector('[data-ct-pay-detail] [data-cs-paid]')));
    await page.tap('[data-ct-task="h1"] button');
    ok('1 odhaczenie zadania zapisuje dzień (tasks) i liczy „1 z 3”', await page.evaluate(() => (TASKS[0].doneDates || []).includes(todayYmd()) && window._persisted.some((p) => p.col === 'tasks') && document.querySelector('[data-ct-tasks-count]').innerText === '1 z 3'));
    await page.tap('[data-ct-tile="plan"]');
    ok('1 kafelek Plan → Trening', await page.evaluate(() => window._clientLiveScreen === 'train' || !!document.querySelector('.cw-ex-mode, .clive-player')));
    await ctx.close();
  }

  // 2 ─ Inne telefony: jeden ekran na iPhone 15 Pro Max i Androidach 412×915 / 360×800; SE przewija tylko koniec
  for (const [w, h, name, fit] of [[430, 932, 'promax', true], [412, 915, 'pixel7', true], [360, 800, 'android360', true], [375, 667, 'iphoneSE', false]]) {
    const { ctx, page } = await open(w, h);
    await boot(page, full);
    const L = await layout(page);
    if (fit) ok('2 ' + name + ': wszystko na jednym ekranie', L.lastBottom <= L.navTop, L.lastBottom + ' > ' + L.navTop);
    else ok('2 ' + name + ': trening, wiadomość i kafelki widoczne bez przewijania', await page.evaluate(() => { const top = document.getElementById('clive-bn-home').parentElement.getBoundingClientRect().top; return document.querySelector('[data-ct-tiles]').getBoundingClientRect().bottom <= top; }));
    ok('2 ' + name + ': bez poziomego przewijania', await page.evaluate(() => document.querySelector('.ct').scrollWidth <= document.querySelector('.ct').clientWidth + 1));
    await shot(page, '2-' + name);
    await ctx.close();
  }

  // 3 ─ Wiadomość, dzwonek, przeczytane
  {
    const { ctx, page } = await open(393, 852);
    await boot(page, full);
    ok('3 nowa wiadomość: kropka i ostatnie słowa trenera', await page.evaluate(() => !!document.querySelector('[data-ct-msg].is-new .ct-dot') && /technice/.test(document.querySelector('[data-ct-msg]').innerText)));
    ok('3 kropka na dzwonku', await page.evaluate(() => { const d = document.querySelector('#clive-bell .clive-nav-badge'); return !!d && d.style.display !== 'none'; }));
    await page.tap('[data-ct-msg]');
    ok('3 dotknięcie wiadomości otwiera czat', await page.evaluate(() => window._clientLiveScreen === 'messages'));
    await boot(page, Object.assign({}, full, { read: true }));
    ok('3 przeczytana: karta bez kropki', await page.evaluate(() => !!document.querySelector('[data-ct-msg]') && !document.querySelector('[data-ct-msg] .ct-dot')));
    await page.tap('#clive-bell');
    ok('3 dzwonek otwiera zakładkę Trener', await page.evaluate(() => window._clientLiveScreen === 'trainer'));
    await boot(page, { msgs: [{ kind: 'system', text: 'Przypomnienie: jutro trening.' }] });
    ok('3 automatyczna: „Wiadomość automatyczna”', await page.evaluate(() => /Wiadomość automatyczna/.test(document.querySelector('[data-ct-msg]').innerText)));
    await ctx.close();
  }

  // 4 ─ Dzień odpoczynku, spotkanie w ciągu 48 h, pakiet opłacony
  {
    const { ctx, page } = await open(393, 852);
    await boot(page, { rest: true, meetingInH: 26, paid: true });
    const L = await layout(page);
    ok('4 odpoczynek: ciemna karta „Dziś regeneracja”, bez kar', /regeneracja|Nie udało się/.test(L.text) && !/zaległ/i.test(L.text), L.text.slice(0, 160));
    ok('4 odpoczynek: bez „Wykonaj trening” i ankiety', !/Wykonaj trening|Samopoczucie/.test(L.text));
    ok('4 spotkanie w ciągu 48 h: jeden wiersz nad płatnościami', L.kids.indexOf('meet') > -1 && L.kids.indexOf('meet') < L.kids.indexOf('pay'), JSON.stringify(L.kids));
    await page.tap('[data-ct-meet]');
    ok('4 wiersz spotkania rozwija kartę z akcjami', await page.evaluate(() => !!document.querySelector('.ct-expand .cs-meet, .ct-expand [data-cs-meet], .ct-expand section')));
    ok('4 opłacony pakiet: „Twój pakiet” + „Szczegóły”', /Twój pakiet/.test(L.text) && /Szczegóły/.test(L.text));
    await boot(page, { rest: true, meetingInH: 80 });
    ok('4 spotkanie za > 48 h: bez wiersza', !(await layout(page)).kids.includes('meet'));
    await shot(page, '4-odpoczynek');
    await ctx.close();
  }

  // 5 ─ Nowy klient bez danych: puste sekcje schowane, „Na start” pod spodem
  {
    const { ctx, page } = await open(393, 852);
    await boot(page, { newClient: true });
    const L = await layout(page);
    ok('5 nowy klient: bez wiadomości i płatności, „Na start” niżej', !L.kids.includes('msg') && !L.kids.includes('pay') && L.kids.includes('more') && /Na start/.test(L.text), JSON.stringify(L.kids));
    ok('5 kafelki bez danych pokazują „—”, nie zera', await page.evaluate(() => /—/.test(document.querySelector('[data-ct-tile="goal"]').innerText) && !/0%/.test(document.querySelector('[data-ct-tile="goal"]').innerText)));
    await page.tap('[data-ct-tile="measure"]');
    await page.waitForTimeout(120);
    ok('5 kafelek Pomiary otwiera formularz pomiaru', await page.evaluate(() => window._clientLiveScreen === 'progress' && !!document.querySelector('[data-cpg-mf]')));
    await ctx.close();
  }

  ok('bez błędów JS', !errors.length, errors.join(' | '));
  await browser.close();
  if (failed) { console.error(failed + ' failed'); process.exit(1); }
  console.log('Dzisiaj — wzór A — OK');
})();
