#!/usr/bin/env node
'use strict';
/**
 * Ekran „Dzisiaj” — wariant B „Personalny” (client-today.js), 10 scenariuszy na telefonach iOS i Android:
 *  1 nowy klient (iPhone SE)            — krótkie powitanie + data, trening pierwszy, „Na start”, bez pustych sekcji
 *  2 trening + 5 zadań (Android 360)     — kolejność kart, maks. 3 zadania, „Pokaż wszystkie (5)”, pasek 0 z 5
 *  3 odhaczanie (iPhone 14)              — zadanie i nawyk jednym dotknięciem, zapis persistById, licznik i kolejność
 *  4 wiadomość osobista (Pixel 7)        — „Od trenera”, odpowiedź z ekranu → pushClientMsg, oznaczona jako przeczytana
 *  5 wiadomość automatyczna (iPhone SE)  — bez „Odpowiedz”, „Przeczytane” chowa kartę
 *  6 wiadomość grupowa + brak sieci (Android 360×640) — błąd, tekst zostaje, ponowienie się udaje
 *  7 trener tworzy zadanie „odpowiedź tekstem” → klient odpowiada (iPhone 15 Pro Max) — zapis pola need, wiadomość, odhaczenie
 *  8 zadanie z pomiarem (Android 412×915) — „Dodaj pomiar” otwiera formularz w Postępach, zapis odhacza zadanie
 *  9 dzień odpoczynku / cel tygodnia (iPhone 14) — bez kar, „Dziś odpoczynek zgodnie z planem”, „Cel tygodnia osiągnięty”
 * 10 synchronizacja i pakiet (Android 360×800) — zadanie od trenera pojawia się po odświeżeniu danych, pakiet na dole ekranu,
 *    zwykły klient bez „Panelu trenera”, cele dotykowe ≥ 44 px
 * Wszystko na atrapie (bez Firebase i bez prawdziwych danych klientów).
 */
const { chromium } = require('playwright');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const BASE = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080') + '/index.html?today=d&nocache=today-b&today=b';
const SHOTS = process.env.TODAY_B_SHOTS || '';

const DEVICES = {
  iphoneSE: { viewport: { width: 375, height: 667 }, ua: 'iphone' },
  iphone14: { viewport: { width: 390, height: 844 }, ua: 'iphone' },
  iphoneMax: { viewport: { width: 430, height: 932 }, ua: 'iphone' },
  android360: { viewport: { width: 360, height: 740 }, ua: 'android' },
  android640: { viewport: { width: 360, height: 640 }, ua: 'android' },
  android800: { viewport: { width: 360, height: 800 }, ua: 'android' },
  pixel7: { viewport: { width: 412, height: 915 }, ua: 'android' },
};
const UA = {
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  android: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36',
};

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  async function open(dev) {
    const d = DEVICES[dev];
    const ctx = await browser.newContext({ viewport: d.viewport, isMobile: true, hasTouch: true, userAgent: UA[d.ua], deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    // Stały dzień (środa w południe): scenariusze zależą od dnia tygodnia — w sobotę cel tygodnia bywał już „osiągnięty”
    // i karta liczyła bieżący tydzień, a dzień wolny zmieniał kolejność kart. Zegary (setTimeout) działają normalnie.
    await page.clock.setFixedTime(new Date(process.env.TEST_NOW || '2026-12-09T12:00:00'));
    await page.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
    page.on('pageerror', (e) => errors.push(dev + ': ' + e.message));
    page.on('dialog', (dl) => dl.dismiss());
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(500);
    return { ctx, page };
  }
  /** Atrapa sesji klienta. o = { training, done, tasks, msgs, packages, sessions, metric, pushFail } */
  const boot = (page, o) => page.evaluate((o) => {
    window._uid = 'cs-client'; window._trainerId = 'cs-trainer'; window._clientId = 'c1'; window._clientAppMode = true;
    window.tenantSessionGeneration = 1; window._tenantDataReady = true; window._db = { fixture: 'today-b' }; window.notify = () => {};
    window._persisted = []; window.persistById = async (col, obj) => { window._persisted.push({ col, obj: JSON.parse(JSON.stringify(obj)) }); return obj; };
    window._sent = []; window._pushFail = !!o.pushFail;
    window.pushClientMsg = async (m) => { if (window._pushFail) return false; window._sent.push(m); return true; };
    window.clientConfirmWrite = async (col, obj) => { window._persisted.push({ col, obj }); return obj; };
    window.captureClientTenantSession = () => ({ gen: 1 });
    window.addNotification = () => {};
    window._csCoach = null; window._csTaskUi = null; window._csTaskPending = null; window._csTasksMore = false; window._cpgMeasure = null;
    try { localStorage.clear(); } catch (e) {}
    const today = todayYmd(); const wd = new Date().getDay();
    const add = (y, n) => { const d = new Date(y + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
    window._add = add;
    window.CL = [{ id: 'c1', trainerId: 'cs-trainer', name: 'Anna Testowa', status: 'active', preferredWeekdays: o.training === false ? [(wd + 1) % 7, (wd + 3) % 7] : [wd, (wd + 2) % 7] }];
    const ex = (n) => ({ name: n, sets: '3', reps: '10', kg: '20', rest: '90s' });
    window.PL = [{ id: 'p1', clientId: 'c1', trainerId: 'cs-trainer', name: 'Full Body', weekKeys: ['w1'], currentWeek: 'w1', startDate: add(today, -30),
      days: [{ day: 'Dzień 1', muscles: 'Full Body', exercises: [ex('Przysiad goblet'), ex('Wiosłowanie hantlem jednorącz')] }, { day: 'Dzień 2', muscles: 'Full Body', exercises: [ex('Martwy ciąg rumuński'), ex('Plank')] }] }];
    const ses = [];
    (o.sessions || []).forEach((n, i) => ses.push({ id: 's' + i, clientId: 'c1', trainerId: 'cs-trainer', planId: 'p1', dayIdx: 0, date: add(today, n), source: 'client', status: 'completed', exercises: [] }));
    if (o.done) ses.push({ id: 's-today', clientId: 'c1', trainerId: 'cs-trainer', planId: 'p1', dayIdx: 0, date: today, source: 'client', status: 'completed', exercises: [] });
    window.SE = ses;
    window.TASKS = (o.tasks || []).map((t) => Object.assign({ clientId: 'c1', trainerId: 'cs-trainer', status: 'open', priority: 'medium' }, t));
    window.MSGS = { c1: (o.msgs || []).map((m, i) => Object.assign({ id: 'm' + i, clientId: 'c1', trainerId: 'cs-trainer', out: true, kind: 'direct', time: '10:00', createdAt: new Date(Date.now() - (10 - i) * 60000).toISOString() }, m)) };
    window.PACKAGES = o.packages || [];
    window.METRIC_ENTRIES = o.metric || [];
    window.SETTINGS = { profile: { name: 'Piotr' }, brand: {}, clientApp: { visibleSections: { bodyWeight: true } }, contact: { name: 'Piotr' } };
    enterClientLiveShell(); setClientLiveScreen('home');
  }, o);
  const today = (page) => page.evaluate(() => {
    const r = document.querySelector('.cs-today-b'); if (!r) return null;
    const kids = [...r.children].filter((el) => !el.classList.contains('cs-ready-link')).map((el) => el.getAttribute('data-cs-coach') !== null ? 'coach' : el.hasAttribute('data-cs-tasks') ? 'tasks' : el.hasAttribute('data-cs-steps') ? 'steps' : el.hasAttribute('data-cs-reg') ? 'reg' : el.classList.contains('cs-hello') ? 'hello' : el.classList.contains('cs-pay') ? 'pay' : el.matches('[data-cap-swipe-plan],.cs-card.is-done') ? 'workout' : (el.className || el.tagName).toString().split(' ')[0]);
    return { kids, text: r.innerText, h1: getComputedStyle(r.querySelector('.cs-h1')).fontSize };
  });
  const shot = async (page, n) => { if (SHOTS) await page.screenshot({ path: SHOTS + '/today-b-' + n + '.png', fullPage: true }); };
  const T = (id, o) => Object.assign({ id, title: 'Zadanie ' + id }, o);

  // 1 ─ Nowy klient, iPhone SE
  {
    const { ctx, page } = await open('iphoneSE');
    await boot(page, {});
    const s = await today(page);
    ok('1 nowy klient: kolejność powitanie → trening → „Na start”', s && s.kids[0] === 'hello' && s.kids[1] === 'workout' && s.kids.includes('steps'), JSON.stringify(s && s.kids));
    ok('1 powitanie mniejsze (24 px) i data dnia po polsku', s && s.h1 === '24px' && /Cześć, Anna!/.test(s.text) && /(poniedziałek|wtorek|środa|czwartek|piątek|sobota|niedziela)/i.test(s.text), s && s.h1);
    ok('1 puste sekcje schowane: bez zadań, wiadomości i pakietu', s && !s.kids.includes('tasks') && !s.kids.includes('coach') && !s.kids.includes('pay'), JSON.stringify(s && s.kids));
    ok('1 zwykły klient nie widzi „Panelu trenera”', !(await page.$('#clive-trainer-switch')));
    await shot(page, '1-nowy');
    await ctx.close();
  }

  // 2 ─ Trening + 5 zadań, Android 360
  {
    const { ctx, page } = await open('android360');
    await boot(page, { sessions: [-2, -5], tasks: [T('t1', { title: 'Wypij 2 l wody', repeat: 'daily', doneDates: [] }), T('t2', { title: 'Spacer 20 minut', due: '' }), T('t3', { title: 'Rozciąganie bioder', priority: 'high' }), T('t4', { title: 'Przeczytaj o śnie' }), T('t5', { title: 'Zaplanuj posiłki na weekend', priority: 'low' })] });
    const s = await today(page);
    ok('2 kolejność: powitanie → trening → zadania', s && s.kids.indexOf('workout') === 1 && s.kids.indexOf('tasks') === 2, JSON.stringify(s && s.kids));
    const t = await page.evaluate(() => ({ vis: document.querySelectorAll('[data-cs-tasks] > .cs-task-list > .cs-task').length, more: (document.querySelector('[data-cs-tasks-more] summary') || {}).innerText, open: document.querySelector('[data-cs-tasks-more]').open, count: document.querySelector('[data-cs-tasks-count]').innerText, bar: document.querySelector('.cs-tasks-bar').getAttribute('aria-valuenow'), first: document.querySelector('.cs-task-t').innerText }));
    ok('2 maks. 3 zadania widoczne, reszta pod „Pokaż wszystkie (5)”', t.vis === 3 && /Pokaż wszystkie \(5\)/.test(t.more) && !t.open, JSON.stringify(t));
    ok('2 pasek realizacji „0 z 5”, najważniejsze zadanie pierwsze', /0 z 5/.test(t.count) && t.bar === '0' && t.first === 'Rozciąganie bioder', JSON.stringify(t));
    await page.tap('[data-cs-tasks-more] summary');
    ok('2 rozwinięcie pokazuje pozostałe zadania', await page.evaluate(() => document.querySelector('[data-cs-tasks-more]').open && document.querySelectorAll('[data-cs-tasks-more] .cs-task').length === 2));
    await shot(page, '2-zadania');
    await ctx.close();
  }

  // 3 ─ Odhaczanie jednym dotknięciem, iPhone 14
  {
    const { ctx, page } = await open('iphone14');
    await boot(page, { sessions: [-2], tasks: [T('h1', { title: 'Wypij 2 l wody', repeat: 'daily', doneDates: [] }), T('t2', { title: 'Spacer 20 minut', priority: 'high' })] });
    await page.tap('[data-cs-task-check="t2"]');
    await page.waitForTimeout(80);
    let r = await page.evaluate(() => ({ st: TASKS.find((x) => x.id === 't2').status, saved: window._persisted.some((p) => p.col === 'tasks' && p.obj.id === 't2' && p.obj.status === 'done'), count: document.querySelector('[data-cs-tasks-count]').innerText, last: [...document.querySelectorAll('.cs-task')].pop().getAttribute('data-cs-task'), pressed: document.querySelector('[data-cs-task-check="t2"]').getAttribute('aria-pressed') }));
    ok('3 zadanie odhaczone i zapisane (tasks), licznik „1 z 2”, zrobione na dół', r.st === 'done' && r.saved && /1 z 2/.test(r.count) && r.last === 't2' && r.pressed === 'true', JSON.stringify(r));
    await page.tap('[data-cs-task-check="h1"]');
    await page.waitForTimeout(80);
    r = await page.evaluate(() => ({ dd: TASKS.find((x) => x.id === 'h1').doneDates, today: todayYmd(), count: document.querySelector('[data-cs-tasks-count]').innerText }));
    ok('3 nawyk: dzisiejszy dzień w doneDates, „Wszystko zrobione ✓”', (r.dd || []).includes(r.today) && /Wszystko zrobione/.test(r.count), JSON.stringify(r));
    await page.tap('[data-cs-task-check="t2"]');
    ok('3 ponowne dotknięcie cofa odhaczenie', await page.evaluate(() => TASKS.find((x) => x.id === 't2').status === 'open'));
    await shot(page, '3-odhaczanie');
    await ctx.close();
  }

  // 4 ─ Wiadomość osobista i odpowiedź z ekranu, Pixel 7
  {
    const { ctx, page } = await open('pixel7');
    await boot(page, { sessions: [-2], msgs: [{ text: 'Cześć Anna! Dziś skup się na technice przysiadu, ciężar bez zmian.' }] });
    let s = await today(page);
    ok('4 karta wiadomości pod treningiem: „Od trenera”, treść', s.kids.indexOf('coach') === 2 && /Od trenera/.test(s.text) && /technice przysiadu/.test(s.text), JSON.stringify(s.kids));
    await page.tap('[data-cs-coach-open]');
    await page.fill('#cs-coach-reply', 'Jasne, dzięki!');
    await page.tap('[data-cs-coach-send]');
    await page.waitForTimeout(100);
    const r = await page.evaluate(() => ({ sent: window._sent, read: localStorage.getItem('cmsg_last_read_c1'), t: document.querySelector('[data-cs-coach]') && document.querySelector('[data-cs-coach]').innerText }));
    ok('4 odpowiedź idzie do czatu (pushClientMsg), wiadomość przeczytana, potwierdzenie', r.sent.length === 1 && r.sent[0] === 'Jasne, dzięki!' && !!r.read && /Odpowiedź wysłana/.test(r.t || ''), JSON.stringify(r));
    await shot(page, '4-wiadomosc');
    await ctx.close();
  }

  // 5 ─ Wiadomość automatyczna, iPhone SE
  {
    const { ctx, page } = await open('iphoneSE');
    await boot(page, { sessions: [-2], msgs: [{ kind: 'system', text: 'Przypomnienie: jutro trening o 18:00.' }] });
    const s = await today(page);
    ok('5 automatyczna: oznaczona „Wiadomość automatyczna”, bez „Odpowiedz”', /Wiadomość automatyczna/.test(s.text) && !(await page.$('[data-cs-coach-open]')), s.text.slice(0, 200));
    await page.tap('[data-cs-coach-read]');
    ok('5 „Przeczytane” chowa kartę', !(await page.$('[data-cs-coach]')));
    await ctx.close();
  }

  // 6 ─ Wiadomość grupowa + błąd wysyłania, Android 360×640
  {
    const { ctx, page } = await open('android640');
    await boot(page, { sessions: [-2], pushFail: true, msgs: [{ kind: 'broadcast', text: 'W sobotę studio otwarte do 14:00.' }] });
    ok('6 grupowa: „Do Twojej grupy”, odpowiedź możliwa', /Do Twojej grupy/.test((await today(page)).text) && !!(await page.$('[data-cs-coach-open]')));
    await page.tap('[data-cs-coach-open]');
    await page.fill('#cs-coach-reply', 'Będę o 10!');
    await page.tap('[data-cs-coach-send]');
    await page.waitForTimeout(100);
    let r = await page.evaluate(() => ({ err: (document.querySelector('[data-cs-coach] .cs-field-err') || {}).innerText, val: (document.getElementById('cs-coach-reply') || {}).value, read: localStorage.getItem('cmsg_last_read_c1') }));
    ok('6 bez sieci: komunikat, tekst zostaje, wiadomość dalej nieprzeczytana', /Nie udało się wysłać/.test(r.err || '') && r.val === 'Będę o 10!' && !r.read, JSON.stringify(r));
    await page.evaluate(() => { window._pushFail = false; });
    await page.tap('[data-cs-coach-send]');
    await page.waitForTimeout(100);
    r = await page.evaluate(() => window._sent);
    ok('6 ponowienie wysyła ten sam tekst', r.length === 1 && r[0] === 'Będę o 10!', JSON.stringify(r));
    await ctx.close();
  }

  // 7 ─ Trener tworzy zadanie „Odpowiedź tekstem”, klient odpowiada, iPhone 15 Pro Max
  {
    const { ctx, page } = await open('iphoneMax');
    const saved = await page.evaluate(async () => {
      window._clientAppMode = false; window._trainerId = 'cs-trainer'; window._uid = 'cs-trainer'; window.notify = () => {};
      window.persistById = async (c, o) => o; window.tenantSessionGeneration = 1; window._tenantDataReady = true;
      window.CL = [{ id: 'c1', trainerId: 'cs-trainer', name: 'Anna Testowa', status: 'active' }]; window.TASKS = [];
      openM('m-task');
      const reset = document.getElementById('task-need').value;
      document.getElementById('task-title').value = 'Jak spałaś w tym tygodniu?';
      taskSetClientField('c1', 'Anna Testowa');
      document.getElementById('task-need').value = 'answer';
      await saveTask();
      const t = TASKS.find((x) => x.title === 'Jak spałaś w tym tygodniu?');
      return { reset, t: t && { need: t.need, clientId: t.clientId, status: t.status } };
    });
    ok('7 trener: pole „Klient ma dołączyć” startuje od „Nic”, zadanie zapisane z need=answer', saved.reset === '' && saved.t && saved.t.need === 'answer' && saved.t.clientId === 'c1', JSON.stringify(saved));
    await boot(page, { sessions: [-2], tasks: [T('ta', { title: 'Jak spałaś w tym tygodniu?', need: 'answer' })] });
    ok('7 klient: zamiast kółka przycisk „Odpowiedz” z opisem', await page.evaluate(() => !document.querySelector('[data-cs-task-check="ta"]') && /Odpowiedz/.test(document.querySelector('[data-cs-task-need="ta"]').innerText) && /Odpowiedz trenerowi/.test(document.querySelector('[data-cs-task="ta"]').innerText)));
    await page.tap('[data-cs-task-need="ta"]');
    await page.fill('#cs-task-ans', 'Średnio, ok. 6 godzin.');
    await page.tap('[data-cs-task-ans-send="ta"]');
    await page.waitForTimeout(100);
    const r = await page.evaluate(() => ({ sent: window._sent, st: TASKS.find((x) => x.id === 'ta').status }));
    ok('7 odpowiedź trafia do czatu z tytułem zadania, zadanie odhaczone', r.sent.length === 1 && /Zadanie „Jak spałaś w tym tygodniu\?”: Średnio, ok\. 6 godzin\./.test(r.sent[0]) && r.st === 'done', JSON.stringify(r));
    await shot(page, '7-odpowiedz');
    await ctx.close();
  }

  // 8 ─ Zadanie z pomiarem, Android 412×915
  {
    const { ctx, page } = await open('pixel7');
    await boot(page, { sessions: [-2], tasks: [T('tm', { title: 'Zważ się rano na czczo', need: 'measure' })] });
    await page.tap('[data-cs-task-need="tm"]');
    await page.waitForTimeout(150);
    const f = await page.evaluate(() => ({ scr: window._clientLiveScreen, field: !!document.querySelector('[data-cpg-mf="mg1:m1"]') }));
    ok('8 „Dodaj pomiar” otwiera formularz pomiaru w Postępach', f.scr === 'progress' && f.field, JSON.stringify(f));
    await page.fill('[data-cpg-mf="mg1:m1"]', '64,5');
    await page.evaluate(() => cpgMeasureSave());
    await page.waitForTimeout(150);
    const r = await page.evaluate(() => ({ st: TASKS.find((x) => x.id === 'tm').status, me: (window.METRIC_ENTRIES || []).filter((e) => e.source === 'client').map((e) => e.values) }));
    ok('8 zapis pomiaru (metricEntries) odhacza zadanie', r.st === 'done' && r.me.length === 1 && r.me[0].m1 === 64.5, JSON.stringify(r));
    await boot(page, { sessions: [-2], tasks: [T('tm2', { title: 'Zważ się', need: 'measure' })] });
    await page.tap('[data-cs-task-need="tm2"]');
    await page.evaluate(() => { window._cpgMeasure = null; setClientLiveScreen('home'); });
    ok('8 wyjście bez zapisu nie odhacza zadania', await page.evaluate(() => TASKS.find((x) => x.id === 'tm2').status === 'open'));
    await ctx.close();
  }

  // 9 ─ Dzień odpoczynku i cel tygodnia, iPhone 14
  {
    const { ctx, page } = await open('iphone14');
    await boot(page, { training: false, sessions: [-3, -9] });
    let s = await today(page);
    ok('9 dzień odpoczynku: neutralna linia, bez słów o zaległościach', s.kids.includes('reg') && /Dziś odpoczynek zgodnie z planem/.test(s.text) && !/zaległ|nie udało|spóźni/i.test(s.text), s.text.slice(0, 300));
    await boot(page, { done: true, sessions: [-1] });
    s = await today(page);
    const target = await page.evaluate(() => csWeekTarget(CL[0], PL[0]));
    ok('9 trening zrobiony: karta „Trening zrobiony” na górze', s.kids[1] === 'workout' && /Trening zrobiony/.test(s.text), JSON.stringify(s.kids));
    if (target <= 2) ok('9 cel tygodnia osiągnięty: zielona linia', /Cel tygodnia osiągnięty/.test(s.text) || !(await page.evaluate(() => csWeekDone(CL[0]) >= csWeekTarget(CL[0], PL[0]))), s.text.slice(0, 300));
    await shot(page, '9-cel');
    await ctx.close();
  }

  // 10 ─ Synchronizacja, pakiet tylko gdy jest sprawa, cele dotykowe, Android 360×800
  {
    const { ctx, page } = await open('android800');
    const pk = (o) => Object.assign({ id: 'pk1', clientId: 'c1', title: 'Pakiet 12', sessions: 12, sessionsUsed: 3, price: 900, status: 'active', payStatus: 'paid' }, o);
    await boot(page, { sessions: [-2], packages: [pk({})] });
    let k10 = (await today(page)).kids;
    ok('10 pakiet niżej: pod regularnością, nie nad treningiem', k10.indexOf('pay') > k10.indexOf('reg') && k10.indexOf('pay') > k10.indexOf('workout'), JSON.stringify(k10));
    await page.evaluate(() => { TASKS.push({ id: 'new1', clientId: 'c1', trainerId: 'cs-trainer', title: 'Nowe od trenera: 10 min mobilności', status: 'open', due: todayYmd() }); renderClientLive(); });
    ok('10 zadanie dodane przez trenera pojawia się po synchronizacji', /Nowe od trenera/.test((await today(page)).text));
    await boot(page, { sessions: [-2], packages: [pk({ payStatus: 'pending' })] });
    k10 = (await today(page)).kids;
    ok('10 nieopłacony pakiet: karta na dole z „Zapłaciłem”', k10.includes('pay') && !!(await page.$('.cs-pay [data-cs-paid]')), JSON.stringify(k10));
    await boot(page, { sessions: [-2], tasks: [T('a', {}), T('b', { need: 'photo' })], msgs: [{ text: 'Hej!' }] });
    const small = await page.evaluate(() => [...document.querySelectorAll('.cs-today-b button, .cs-today-b summary')].filter((b) => b.offsetParent).map((b) => { const r = b.getBoundingClientRect(); return { t: (b.getAttribute('aria-label') || b.innerText).slice(0, 30), h: Math.round(r.height), w: Math.round(r.width) }; }).filter((x) => x.h < 44 || x.w < 44));
    ok('10 cele dotykowe ≥ 44 px', !small.length, JSON.stringify(small));
    const overflow = await page.evaluate(() => document.querySelector('.cs-today-b').scrollWidth > document.querySelector('.cs-today-b').clientWidth + 1);
    ok('10 bez poziomego przewijania na 360 px', !overflow);
    await shot(page, '10-android');
    await ctx.close();
  }

  ok('bez błędów JS', !errors.length, errors.join(' | '));
  await browser.close();
  if (failed) { console.error(failed + ' failed'); process.exit(1); }
  console.log('Dzisiaj — wariant B „Personalny” — OK');
})();
