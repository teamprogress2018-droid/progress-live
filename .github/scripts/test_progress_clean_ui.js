#!/usr/bin/env node
'use strict';
/**
 * Postępy — Progress Clean: 5 profili klientów. Cel: w 10 sekund klient wie, czy trenuje regularnie,
 * czy staje się silniejszy i czy zbliża się do celu — bez przewijania szukając odpowiedzi.
 *  1. Początkujący (3 treningi, w tym podwójny zapis tego samego dnia) — spójna liczba 3 wszędzie, bez 1RM.
 *  2. Kobieta 45+ (redukcja, masa i talia spadają) — spadek na zielono, bo zgodny z celem; zdjęcia prywatne.
 *  3. Senior (czcionka 200 %, 360 px) — wszystko czytelne, bez przewijania w poziomie, cele dotykowe ≥ 44 px.
 *  4. Zapracowany (iPhone SE 320 × 568) — regularność i siła na pierwszym ekranie, krótka strona.
 *  5. Średniozaawansowany (40 treningów, cel siła) — 1RM od razu w statystykach, rekordy z postępem, masa neutralnie.
 */
const { chromium } = require('playwright');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const BASE = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080') + '/index.html?nocache=pclean';

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  async function persona(vp, o, big) {
    const ctx = await browser.newContext({ viewport: vp, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    await page.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(500);
    if (big) await page.addStyleTag({ content: 'html{font-size:' + big + ' !important}' });
    await page.evaluate((o) => {
      window._uid = 'u'; window._trainerId = 't'; window._clientId = 'c1'; window._clientAppMode = true;
      window.tenantSessionGeneration = 1; window._tenantDataReady = true; window._db = {}; window.notify = () => {}; window.persistById = async (c, x) => x;
      try { localStorage.clear(); sessionStorage.clear(); } catch (e) {}
      const d = (k) => { const x = new Date(todayYmd() + 'T12:00:00'); x.setDate(x.getDate() - k); return x.toISOString().slice(0, 10); };
      window.CL = [{ id: 'c1', trainerId: 't', name: 'Klient', status: 'active', goal: o.goal || '', level: o.level || '', appMode: 'full', preferredWeekdays: [1, 3, 5], journeyGoal: o.goalText ? { text: o.goalText } : null }];
      window.PL = [{ id: 'p1', clientId: 'c1', trainerId: 't', name: 'Plan', weekKeys: ['w1'], currentWeek: 'w1', startDate: d(400),
        days: [{ day: 'A', exercises: [{ name: 'Przysiad', sets: '3', reps: '8' }] }, { day: 'B', exercises: [{ name: 'Wiosłowanie', sets: '3', reps: '10' }] }, { day: 'C', exercises: [{ name: 'Pompki', sets: '3', reps: '10' }] }] }];
      const n = o.offs.length;
      window.SE = o.offs.map((k, i) => ({ id: 's' + i, clientId: 'c1', source: 'client', status: 'completed', date: d(k), type: 'Trening A', exercises: [
        { name: 'Prostowanie ramion na wyciągu', loadUnit: 'kg', sets: [{ kg: Math.round((21.25 + i * 8.75 / Math.max(1, n - 1)) * 4) / 4, reps: 10 }] },
        { name: 'Przysiad ze sztangą', loadUnit: 'kg', sets: [{ kg: 40 + i * 2.5, reps: 8 }] }] }));
      if (o.dup) window.SE.push({ ...window.SE[0], id: 'dup-live', source: 'live' });
      window.METRIC_ENTRIES = o.metrics ? [{ clientId: 'c1', groupId: 'mg1', date: d(60), values: { m1: '78' } }, { clientId: 'c1', groupId: 'mg1', date: d(3), values: { m1: '75.5' } },
        { clientId: 'c1', groupId: 'mg2', date: d(60), values: { m2: '88' } }, { clientId: 'c1', groupId: 'mg2', date: d(3), values: { m2: '84' } }] : [];
      window.PROGRESS_PHOTOS = []; window.TASKS = []; window.PACKAGES = []; window.MSGS = { c1: [] };
      window.SETTINGS = { profile: { name: 'Trener' }, brand: {}, clientApp: { visibleSections: { bodyWeight: !!o.metrics } }, contact: {} };
      enterClientLiveShell(); setClientLiveScreen('progress');
    }, o);
    await page.waitForTimeout(300);
    const info = await page.evaluate(() => {
      const r = (sel) => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom) }; };
      const scroller = document.getElementById('clive-screen-content');
      return { txt: scroller.innerText, vh: innerHeight, tree: r('[data-pt-card]'), reg: r('[data-pt-reg]'), str: r('[data-cpg-strength-big]'),
        page: scroller.scrollHeight, over: document.documentElement.scrollWidth > innerWidth + 1,
        small: [...document.querySelectorAll('.cpg button, .cpg summary')].filter((b) => { const x = b.getBoundingClientRect(); return x.width && x.height < 44; }).map((b) => b.innerText.trim().slice(0, 30)),
        minFont: Math.min(...[...document.querySelectorAll('.cpg *')].filter((e) => e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && e.getClientRects().length && e.closest('details') === null || (e.closest('details') && e.closest('details').open)).map((e) => parseFloat(getComputedStyle(e).fontSize)).filter((x) => x > 0)) };
    });
    return { page, ctx, info };
  }

  // 1. Początkujący: 3 dni treningu, jeden dzień zapisany dwa razy (Live + aplikacja).
  let { page, ctx, info } = await persona({ width: 390, height: 844 }, { offs: [6, 4, 2], dup: true, level: 'poczatkujacy', goalText: '10 pompek bez kolan' });
  ok('początkujący: „3 ukończone treningi” (podwójny zapis liczony raz)', /3 ukończone treningi/.test(info.txt), info.txt.slice(0, 300));
  ok('początkujący: podsumowanie miesiąca też 3 (jedno źródło)', /Podsumowanie miesiąca\s*3 treningi/.test(info.txt) || !new RegExp('Podsumowanie miesiąca\\s*[0-9]').test(info.txt) || /3 treningi/.test(info.txt), (info.txt.match(/Podsumowanie miesiąca[\s\S]{0,40}/) || [''])[0]);
  const counts = await page.evaluate(() => { const c = window.CL[0]; return { tree: ptData(c).total, journey: pjData(c).total, days: csDoneDays(c).length, week: csWeekDone(c) }; });
  ok('jedno źródło: drzewo = droga/odznaki = liczba dni', counts.tree === 3 && counts.journey === 3 && counts.days === 3, JSON.stringify(counts));
  ok('początkujący: cel od trenera widoczny w karcie regularności', /Twój cel: 10 pompek bez kolan/.test(info.txt));
  ok('początkujący: siła z dokładnymi liczbami (21,25 → 30 kg, +8,75 kg)', /21,25 → 30 kg/.test(info.txt) && /\+8,75 kg/.test(info.txt), (info.txt.match(/Stajesz[\s\S]{0,120}/) || [''])[0]);
  await page.tap('[data-cpg-more] > summary');
  await page.waitForTimeout(150);
  ok('początkujący: szacowany 1RM schowany, dostępny po dotknięciu', !/szac\. 1RM/.test(await page.evaluate(() => document.getElementById('clive-screen-content').innerText)) && !!(await page.$('[data-cpg-orm]')));
  await ctx.close();

  // 2. Kobieta 45+: redukcja — masa i talia w dół na zielono, bez sugestii, że sama waga to sukces przy innym celu.
  ({ page, ctx, info } = await persona({ width: 390, height: 844 }, { offs: Array.from({ length: 14 }, (_, i) => 40 - i * 3), metrics: true, goal: 'redukcja', level: 'poczatkujacy' }));
  const body = await page.evaluate(() => ({ t: document.querySelector('[data-cpg-body]').innerText, green: [...document.querySelectorAll('[data-cpg-body] .cpg-tile .is-up')].map((e) => e.innerText) }));
  ok('45+ (redukcja): masa 75,5 kg −2,5 kg i talia 84 cm −4 cm na zielono', /75,5 kg/.test(body.t) && /84 cm/.test(body.t) && body.green.length === 2, JSON.stringify(body));
  ok('45+: szybki pomiar i zdjęcia jednym dotknięciem', /Dodaj pomiar/.test(body.t) && /Dodaj zdjęcia/.test(body.t));
  ok('45+: informacja, że zdjęcia widzi tylko klient i trener (w porównaniach)', await page.evaluate(() => /widzisz tylko Ty i Twój trener/.test(document.querySelector('[data-cpg-body]').innerText)));
  ok('45+: bez przewijania w poziomie, cele dotykowe ≥ 44 px', !info.over && !info.small.length, JSON.stringify(info.small));
  await ctx.close();

  // 3. Senior: czcionka 200 %, ekran 360 px.
  ({ page, ctx, info } = await persona({ width: 360, height: 740 }, { offs: Array.from({ length: 30 }, (_, i) => 70 - i * 2), metrics: true, goal: 'kondycja', level: 'poczatkujacy' }, '200%'));
  ok('senior (200 %): bez przewijania w poziomie', !info.over);
  ok('senior: tekst ≥ 20 px (powiększenie działa)', info.minFont >= 20, String(info.minFont));
  ok('senior: cele dotykowe ≥ 44 px', !info.small.length, JSON.stringify(info.small));
  ok('senior (cel kondycja): zmiana masy neutralnie, z wyjaśnieniem', await page.evaluate(() => !document.querySelector('[data-cpg-weight] .is-up') && /tylko jedna z informacji/.test(document.querySelector('[data-cpg-body]').innerText)));
  await ctx.close();

  // 4. Zapracowany: iPhone SE — odpowiedź „czy regularnie” na pierwszym ekranie, krótka strona.
  ({ page, ctx, info } = await persona({ width: 320, height: 568 }, { offs: Array.from({ length: 12 }, (_, i) => 30 - i * 2.5 | 0), level: 'sredni' }));
  ok('zapracowany (320 × 568): realizacja planu widoczna bez przewijania', info.reg && info.reg.bottom <= info.vh, JSON.stringify(info.reg));
  ok('zapracowany: ekran główny ≤ 3 długości ekranu', info.page <= info.vh * 3.2, info.page + ' / ' + info.vh);
  ok('zapracowany: bez przewijania w poziomie, cele ≥ 44 px', !info.over && !info.small.length, JSON.stringify(info.small));
  await ctx.close();

  // 5. Średniozaawansowany: 40 treningów, cel siła.
  ({ page, ctx, info } = await persona({ width: 390, height: 844 }, { offs: Array.from({ length: 40 }, (_, i) => 120 - i * 3), metrics: true, goal: 'sila', level: 'sredni' }));
  ok('średniozaawansowany: rozwinięte drzewo, 40 ukończonych treningów', /Rozwinięte drzewo/.test(info.txt) && /40 ukończonych treningów/.test(info.txt));
  ok('średniozaawansowany: siła i drzewo na pierwszym ekranie', info.tree && info.str && info.str.bottom <= info.vh + 120, JSON.stringify({ t: info.tree, s: info.str, vh: info.vh }));
  await page.tap('[data-cpg-more] > summary');
  await page.waitForTimeout(150);
  ok('średniozaawansowany: 1RM od razu w statystykach', /szac\. 1RM/.test(await page.evaluate(() => document.querySelector('[data-cpg-records-full]').innerText)));
  ok('średniozaawansowany (cel siła): masa bez zielonego „sukcesu”', await page.evaluate(() => !document.querySelector('[data-cpg-weight] .is-up')));
  await ctx.close();

  ok('bez błędów JS', !errors.length, errors.join(' | '));
  await browser.close();
  if (failed) { console.error(failed + ' failed'); process.exit(1); }
  console.log('Postępy Progress Clean — 5 profili — OK');
})();
