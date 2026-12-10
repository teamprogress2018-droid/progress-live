#!/usr/bin/env node
'use strict';
/**
 * Dzisiaj — wariant D (makieta 4.12, client-today.js: csTodayHTMLD) + motyw klienta (client-theme.js).
 * Sprawdza: kolejność (powitanie → karta treningu → 2 kafelki → Na dziś → płatności), jeden czerwony przycisk,
 * liczby kafelków z danych (bez wymyślania), stany bez danych, „Na dziś” bez powtórek treningu i bez atrapy regeneracji,
 * pasek płatności tylko przy nieopłaconych, dzień wolny bez „Rozpocznij”, trening w toku → „Kontynuuj trening” wznawia
 * TĘ SAMĄ sesję, przełącznik jasny/ciemny (zapamiętany, nie rusza podglądu trenera, nie psuje Trening/Postępy/Profil),
 * 390 × 844 i Android 360 × 640, powiększony tekst. Zrzuty: TODAY_D_SHOTS (domyślnie /tmp/today-d-shots).
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const BASE = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080') + '/index.html?nocache=today-d';
const SHOTS = process.env.TODAY_D_SHOTS || '/tmp/today-d-shots';
fs.mkdirSync(SHOTS, { recursive: true });
// Zrzuty porównawcze także w logu (base64 JPEG) — do odtworzenia poza CI, gdy artefakt jest niedostępny.
async function logShot(page, name) { const b = await page.screenshot({ type: 'jpeg', quality: 72 }); console.log('SHOT64 ' + name + ' ' + b.toString('base64')); }

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  async function open(vp, o) {
    o = o || {};
    const ctx = await browser.newContext({ viewport: vp, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await page.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(500);
    await page.evaluate((o) => {
      window._uid = 'u'; window._trainerId = 't'; window._clientId = 'c1'; window._clientAppMode = !o.preview;
      window.tenantSessionGeneration = 1; window._tenantDataReady = true; window._db = {}; window.notify = () => {};
      window.persistById = async (c, x) => x;
      try { if (!o.keepStorage) { localStorage.clear(); sessionStorage.clear(); } } catch (e) {}
      if (o.theme) localStorage.setItem('pl_client_theme_v1:c1', o.theme);
      if (o.fontScale) document.documentElement.style.fontSize = (16 * o.fontScale) + 'px';
      const t = todayYmd();
      const d = (k) => { const x = new Date(t + 'T12:00:00'); x.setDate(x.getDate() - k); return x.toISOString().slice(0, 10); };
      const dow = (new Date(t + 'T12:00:00').getDay() + 6) % 7;
      const js = (x) => (x + 1) % 7; // 0 = poniedziałek → getDay
      const wd = o.rest ? [js((dow + 1) % 7), js((dow + 3) % 7), js((dow + 5) % 7)] : [...new Set([dow, (dow + 5) % 7, (dow + 3) % 7].map(js))];
      window.CL = [{ id: 'c1', trainerId: 't', name: 'Piotr Nowak', status: 'active', goal: 'redukcja', preferredWeekdays: wd }];
      const ex = (n) => Array.from({ length: n }, (_, i) => ({ name: 'Ćwiczenie ' + (i + 1), sets: '3', reps: '10', kg: '20' }));
      window.PL = o.noPlan ? [] : [{ id: 'p1', clientId: 'c1', trainerId: 't', name: 'Plan', weekKeys: ['w1', 'w2', 'w3', 'w4'], currentWeek: 'w1', startDate: d(60),
        days: [{ day: 'Push (A)', exercises: ex(6) }, { day: 'Push + Legs (B)', exercises: ex(7) }, { day: 'Full body', exercises: ex(5) }] }];
      window.SE = o.noData ? [] : Array.from({ length: 10 }, (_, i) => ({ id: 's' + i, clientId: 'c1', source: 'client', status: 'completed', date: d(40 - i * 4), planId: 'p1', dayIdx: i % 3,
        exercises: [{ name: 'Wiosłowanie', loadUnit: 'kg', sets: [{ kg: 40 + i * 1.25, reps: 10 }] }] }));
      // Dzień wolny: treningi w ostatnich 3 dniach z harmonogramu, żeby nie pokazała się karta „Nie udało się…?” (osobny scenariusz).
      if (o.rest) [1, 2, 3].forEach((k) => window.SE.push({ id: 'r' + k, clientId: 'c1', source: 'client', status: 'completed', date: d(k), planId: 'p1', dayIdx: 0, exercises: [] }));
      window.MSGS = { c1: [] };
      window.TASKS = [{ id: 'h1', clientId: 'c1', trainerId: 't', title: 'Nawodnienie min. 2,5 l', type: 'habit', status: 'open', createdAt: d(5) }];
      window.PACKAGES = o.unpaid ? [1, 2, 3].map((k) => ({ id: 'pk' + k, clientId: 'c1', trainerId: 't', title: k * 4 + ' treningów', price: 400 * k, sessions: 4 * k, sessionsUsed: 0, payStatus: 'pending', status: 'active', paymentRequestedAt: new Date().toISOString() })) : [];
      window.METRIC_ENTRIES = o.measured ? [{ id: 'me1', clientId: 'c1', groupId: 'mg1', date: t, values: { m1: 80 }, source: 'client' }] : [];
      window.SETTINGS = { profile: { name: 'Trener Piotr' }, brand: {}, clientApp: { visibleSections: { bodyWeight: true } }, contact: {} };
      if (typeof applyBrandTheme === 'function') applyBrandTheme(window.SETTINGS);
      if (o.preview) document.body.classList.add('client-app-mode');
      enterClientLiveShell(); setClientLiveScreen('home');
    }, o);
    await page.waitForTimeout(350);
    return { ctx, page };
  }
  const state = (page) => page.evaluate(() => {
    const root = document.querySelector('.cs-today-d');
    if (!root) return null;
    const tag = (e) => e.matches('.cs-hello-c') ? 'hello' : e.matches('.cs-train-c, .cs-train-wrap') ? 'train' : e.matches('.cs-dtiles') ? 'tiles' : e.matches('[data-cs-coach]') ? 'coach'
      : e.matches('[data-cs-tasks]') ? 'tasks' : e.matches('[data-cs-pay-row]') ? 'pay' : null;
    const big = [...root.querySelectorAll('.cs-btn-primary')].filter((b) => b.offsetParent);
    return { order: [...root.children].map(tag).filter(Boolean), txt: root.innerText, primaries: big.map((b) => b.innerText.trim()),
      items: [...root.querySelectorAll('[data-cs-tasks] .cs-dl')].map((li) => li.innerText.replace(/\s+/g, ' ').trim()),
      plan: (root.querySelector('[data-cs-dt="plan"]') || {}).innerText || '', str: (root.querySelector('[data-cs-dt="strength"]') || {}).innerText || '',
      theme: document.documentElement.getAttribute('data-theme'), toggle: !!document.getElementById('clive-theme'),
      over: document.documentElement.scrollWidth > innerWidth + 1 };
  });
  const small = (page, sel) => page.evaluate((sel) => [...document.querySelectorAll(sel)].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 44).map((b) => (b.className || b.tagName) + ':' + Math.round(b.getBoundingClientRect().height)), sel);

  // 1. Dzień treningowy, nieopłacone pakiety, jasny motyw (390 × 844).
  let { ctx, page } = await open({ width: 390, height: 844 }, { unpaid: true });
  let v = await state(page);
  ok('kolejność: powitanie → trening → kafelki → Na dziś → płatności', v && v.order.join() === 'hello,train,tiles,tasks,pay', v && v.order.join());
  ok('jeden czerwony przycisk: „Rozpocznij trening”', v.primaries.length === 1 && /Rozpocznij trening/.test(v.primaries[0]), JSON.stringify(v.primaries));
  const real = await page.evaluate(() => { const c = CL[0]; const r = ptRegularityInfo(c, csDoneDays(c)); const s = cpgStrengthList(c)[0]; return { pct: r && r.pct, d: s && s.d, name: s && s.name }; });
  ok('Postęp planu = realizacja z danych (ptRegularityInfo), nie liczba z makiety', real.pct != null && v.plan.includes(real.pct + '%'), v.plan + ' vs ' + real.pct);
  ok('Progres siłowy = wzrost z historii (cpgStrengthList)', real.d > 0 && v.str.includes('+' + String(real.d).replace('.', ',') + ' kg') && v.str.includes(real.name), v.str + ' vs ' + JSON.stringify(real));
  ok('Na dziś: Samopoczucie, Pomiary ciała, zadanie trenera — bez wiersza treningu i bez „Regeneracji”', v.items.length === 3 && /^Samopoczucie Wypełnij/.test(v.items[0]) && /^Pomiary ciała Dodaj/.test(v.items[1]) && /Nawodnienie/.test(v.items[2])
    && !/Wykonaj trening|Dokończ trening|Regeneracja|Zarezerwuj/.test(v.txt), JSON.stringify(v.items));
  ok('płatności: niski pasek „Pakiety do opłacenia: 3 · Sprawdź”', /Pakiety do opłacenia:\s*3/.test(v.txt) && /Sprawdź/.test(v.txt) && await page.evaluate(() => document.querySelector('[data-cs-pay-row]').getBoundingClientRect().height <= 52));
  ok('bez dawnych sekcji (4 kafelki, regularność, link „Zgłoś samopoczucie”)', await page.evaluate(() => !document.querySelector('.cs-today-d .cs-tiles, .cs-today-d [data-cs-reg], .cs-today-d .comms-feel-link')));
  ok('390: bez przewijania w poziomie', !v.over);
  ok('390: cele dotykowe ≥ 44 px (wiersze, kafelki, płatności, przełącznik)', !(await small(page, '.cs-today-d .cs-dl-row, .cs-today-d .cs-dt, .cs-today-d [data-cs-pay-row], .cs-today-d .cs-train-go, #clive-theme')).length, JSON.stringify(await small(page, '.cs-today-d .cs-dl-row, .cs-today-d .cs-dt, #clive-theme')));
  const fit = await page.evaluate(() => ({ pay: document.querySelector('[data-cs-pay-row]').getBoundingClientRect().bottom, nav: document.getElementById('clive-nav').getBoundingClientRect().top }));
  ok('390 × 844: wszystko do płatności widać bez przewijania', fit.pay <= fit.nav, JSON.stringify(fit));
  ok('przełącznik słońce/księżyc w nagłówku, start w jasnym (brak zapisanego wyboru)', v.toggle && v.theme === 'light');
  await page.screenshot({ path: path.join(SHOTS, 'today_d_jasny_390.png') });

  // Odhaczenie zadania: zostaje jako „Zrobione”, nie jako zaległe.
  await page.click('[data-cs-task-check="h1"]');
  await page.waitForTimeout(250);
  v = await state(page);
  ok('odhaczone zadanie: „Zrobione”, nie wraca jako do zrobienia', v.items.some((x) => /Nawodnienie.*Zrobione/.test(x)), JSON.stringify(v.items));
  // Sprawdź → karta z „Zapłaciłem”, bez drugiego dużego czerwonego przycisku na ekranie przed rozwinięciem.
  await page.click('[data-cs-pay-row]');
  await page.waitForTimeout(150);
  ok('„Sprawdź” rozwija pakiety z „Zapłaciłem”', await page.evaluate(() => document.querySelectorAll('[data-cs-pay-open] [data-cs-paid]').length === 3));
  await page.evaluate(() => { window._csPayOpen = false; setClientLiveScreen('home'); });

  // 2. Motyw ciemny: przełącznik, zapamiętanie, odporność na applyBrandTheme, inne ekrany.
  await page.click('#clive-theme');
  await page.waitForTimeout(150);
  let th = await page.evaluate(() => ({ t: document.documentElement.getAttribute('data-theme'), saved: localStorage.getItem('pl_client_theme_v1:c1'), pressed: document.getElementById('clive-theme').getAttribute('aria-pressed'),
    bg: getComputedStyle(document.body).backgroundColor, card: getComputedStyle(document.querySelector('.cs-dt')).backgroundColor }));
  ok('ciemny: data-theme=dark, zapisany wybór, aria-pressed', th.t === 'dark' && th.saved === 'dark' && th.pressed === 'true', JSON.stringify(th));
  ok('ciemny: czarne tło i grafitowe karty', th.bg === 'rgb(11, 11, 12)' && th.card === 'rgb(28, 28, 31)', JSON.stringify(th));
  await page.evaluate(() => applyBrandTheme(window.SETTINGS));
  ok('ponowne applyBrandTheme zostawia wybór klienta', await page.evaluate(() => document.documentElement.getAttribute('data-theme') === 'dark'));
  await page.screenshot({ path: path.join(SHOTS, 'today_d_ciemny_390.png') });
  for (const [scr, name] of [['plan', 'plan'], ['progress', 'postepy'], ['trainer', 'profil']]) {
    await page.evaluate((s) => setClientLiveScreen(s), scr);
    await page.waitForTimeout(250);
    const r = await page.evaluate(() => {
      const lum = (c) => { const m = c.match(/\d+(\.\d+)?/g); if (!m) return 1; const [r, g, b] = m.map(Number).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const bgOf = (el) => { while (el) { const c = getComputedStyle(el).backgroundColor; const a = /rgba\([^)]*,\s*([\d.]+)\)/.exec(c); if (c && c !== 'transparent' && (!a || Number(a[1]) >= 0.5)) return c; el = el.parentElement; } return 'rgb(11,11,12)'; };
      const bad = [...document.querySelectorAll('#screen-clientlive .clive-content *')].filter((e) => e.offsetParent && e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1)).map((e) => {
        const a = lum(getComputedStyle(e).color), b = lum(bgOf(e)); const cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); return { t: e.textContent.trim().slice(0, 30), cr: Math.round(cr * 10) / 10 };
      }).filter((x) => x.cr < 3);
      return { bad: bad.slice(0, 6), n: bad.length, over: document.documentElement.scrollWidth > innerWidth + 1 };
    });
    ok('ciemny: ekran „' + name + '” czytelny (kontrast tekstu ≥ 3:1) i bez przewijania w poziomie', r.n === 0 && !r.over, JSON.stringify(r));
    await page.screenshot({ path: path.join(SHOTS, 'ciemny_' + name + '_390.png') });
    await logShot(page, 'ciemny_' + name + '_390');
  }
  await page.evaluate(() => setClientLiveScreen('home'));
  await page.click('#clive-theme');
  ok('powrót do jasnego zapisuje „light”', await page.evaluate(() => document.documentElement.getAttribute('data-theme') === 'light' && localStorage.getItem('pl_client_theme_v1:c1') === 'light'));
  await ctx.close();

  // 2b. Zapisany ciemny wybór działa po starcie; podgląd trenera nie ma przełącznika i nie zmienia motywu.
  ({ ctx, page } = await open({ width: 390, height: 844 }, { unpaid: true, theme: 'dark' }));
  v = await state(page);
  ok('zapisany wybór „dark” stosuje się przy wejściu do aplikacji', v.theme === 'dark', v.theme);
  await page.screenshot({ path: path.join(SHOTS, 'today_d_ciemny_start_390.png') });
  await ctx.close();
  ({ ctx, page } = await open({ width: 390, height: 844 }, { preview: true, theme: 'dark' }));
  const pv = await page.evaluate(() => ({ toggle: !!document.getElementById('clive-theme'), theme: document.documentElement.getAttribute('data-theme') }));
  ok('podgląd trenera: bez przełącznika, motyw trenera bez zmian', !pv.toggle && pv.theme === 'light', JSON.stringify(pv));
  await ctx.close();

  // 3. Brak danych i brak płatności: czytelny stan zamiast liczb.
  ({ ctx, page } = await open({ width: 390, height: 844 }, { noData: true }));
  v = await state(page);
  // UX 3.0 (P2 #20): bez danych kafelki statystyk się nie pokazują (dawniej opis „Zobaczysz po…” / „Po 2 treningach…”).
  ok('bez historii: bez pustych kafelków „Postęp planu” / „Progres siłowy”', !v.plan && !v.str && !(await page.$('.cs-dtiles')), v.plan + ' | ' + v.str);
  ok('bez nieopłaconych: brak paska płatności', !v.order.includes('pay') && !/do opłacenia/i.test(v.txt), v.order.join());
  await page.screenshot({ path: path.join(SHOTS, 'today_d_bez_danych_390.png') });
  await logShot(page, 'bez_danych_390');
  await ctx.close();

  // 4. Dzień wolny: stan odpoczynku bez przycisku do treningu.
  ({ ctx, page } = await open({ width: 390, height: 844 }, { rest: true }));
  v = await state(page);
  ok('dzień wolny: „Dziś regeneracja”, bez „Rozpocznij trening”', /regeneracj/i.test(v.txt) && !/Rozpocznij trening|Kontynuuj trening/.test(v.txt) && !v.primaries.length, v.txt.slice(0, 160));
  await page.screenshot({ path: path.join(SHOTS, 'today_d_dzien_wolny_390.png') });
  await logShot(page, 'dzien_wolny_390');
  await ctx.close();

  // 5. Trening w toku: start z karty → seria → wyjście → „Kontynuuj trening” → ta sama sesja.
  ({ ctx, page } = await open({ width: 390, height: 844 }, { measured: true }));
  v = await state(page);
  ok('pomiar z dziś: „Pomiary ciała — Zrobione”', v.items.some((x) => /^Pomiary ciała Zrobione/.test(x)), JSON.stringify(v.items));
  await page.click('.cs-today-d .cs-train-go');
  await page.waitForSelector('.cs-ex', { timeout: 8000 });
  const sid = await page.evaluate(() => window._cw && window._cw.sessionId);
  await page.waitForTimeout(750);
  await page.click('.cs-ex-foot [data-cs-primary="save"]');
  await page.waitForTimeout(200);
  await page.evaluate(() => { if (window._cwRestTimer) { clearTimeout(window._cwRestTimer); window._cwRestTimer = null; } cwClose(true); setClientLiveScreen('home'); });
  await page.waitForTimeout(300);
  v = await state(page);
  ok('w toku: „Trening w toku” i jeden przycisk „Kontynuuj trening”', /Trening w toku/.test(v.txt) && v.primaries.length === 1 && /Kontynuuj trening/.test(v.primaries[0]), JSON.stringify(v.primaries));
  ok('w toku: „Na dziś” bez „Dokończ trening” / „Wykonaj trening”', !v.items.some((x) => /trening/i.test(x) && /Dokończ|Wykonaj/.test(x)), JSON.stringify(v.items));
  for (const th2 of ['light', 'dark']) {
    await page.evaluate((m) => csThemeSet(m), th2);
    await page.waitForTimeout(120);
    await page.screenshot({ path: path.join(SHOTS, 'POROWNANIE_w_toku_' + (th2 === 'light' ? 'jasny' : 'ciemny') + '_390.png') });
    await logShot(page, 'w_toku_' + (th2 === 'light' ? 'jasny' : 'ciemny') + '_390');
  }
  await page.click('.cs-today-d .cs-train-go');
  await page.waitForSelector('.cs-ex', { timeout: 8000 });
  const resumed = await page.evaluate(() => ({ id: window._cw && window._cw.sessionId, done: window._cw.exercises[0].sets.filter((s) => s.done).length }));
  ok('„Kontynuuj trening” wznawia tę samą sesję z zapisaną serią', resumed.id === sid && resumed.done === 1, JSON.stringify({ sid, resumed }));
  await ctx.close();

  // 6. Android 360 × 640 w obu motywach + powiększony tekst (125%).
  for (const th2 of ['light', 'dark']) {
    ({ ctx, page } = await open({ width: 360, height: 640 }, { unpaid: true, theme: th2, fontScale: 1.25 }));
    v = await state(page);
    ok('360 × 640 ' + th2 + ' + tekst 125%: bez przewijania w poziomie, kolejność bez zmian', !v.over && v.order.join() === 'hello,train,tiles,tasks,pay', v.order.join());
    const hdr = await page.evaluate(() => [...document.querySelectorAll('#clive-theme, #clive-bell, #clive-account-btn')].map((b) => Math.round(b.getBoundingClientRect().right)).filter((r) => r > innerWidth));
    ok('360 ' + th2 + ': przełącznik, dzwonek i konto mieszczą się w nagłówku', !hdr.length, JSON.stringify(hdr));
    const sm = await small(page, '.cs-today-d .cs-dl-row, .cs-today-d .cs-dt, .cs-today-d [data-cs-pay-row], #clive-theme, #clive-bell, #clive-account-btn');
    ok('360 ' + th2 + ': cele dotykowe ≥ 44 px', !sm.length, JSON.stringify(sm));
    const clip = await page.evaluate(() => [...document.querySelectorAll('.cs-dt-val, .cs-dt-h b, .cs-dl-t b, .cs-pay-d-t')].filter((e) => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > e.closest('.cs-card, .cs-dt').getBoundingClientRect().right + 1).map((e) => e.textContent));
    ok('360 ' + th2 + ': liczby i etykiety nie są ucięte', !clip.length, JSON.stringify(clip));
    await page.screenshot({ path: path.join(SHOTS, 'today_d_' + (th2 === 'light' ? 'jasny' : 'ciemny') + '_360_tekst125.png'), fullPage: true });
    await logShot(page, 'nieoplacone_' + (th2 === 'light' ? 'jasny' : 'ciemny') + '_360_tekst125');
    await ctx.close();
  }

  await browser.close();
  ok('bez błędów JS', !errors.length, errors.slice(0, 5).join(' | '));
  console.log('Zrzuty: ' + SHOTS);
  if (failed) { console.error(failed + ' failed'); process.exit(1); }
  console.log('Dzisiaj D — OK');
})();
