#!/usr/bin/env node
'use strict';
/** TEST: lista tygodnia w „Mój plan” (Piotr 28.12, iPhone, W02). Chromium, ATRAPA danych, stały zegar: poniedziałek 28.12.2026.
 *  Po zrobieniu Dnia 1 środa = Dzień 2, piątek = Dzień 3; dwa treningi jednego dnia = dwa wiersze; bez sieci „Zrobione” od razu;
 *  trening wysłany po otwarciu z kopii trafia do kopii w telefonie. */
const { chromium } = require('playwright');
let failed = 0;
function ok(n, c, x) { if (!c) { failed++; console.error('FAIL ' + n + (x ? ' — ' + x : '')); } else console.log('OK   ' + n); }
const PORT = process.env.LAYOUT_PORT || '8080';
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'pl-PL', timezoneId: 'Europe/Warsaw', serviceWorkers: 'block' });
  const p = await c.newPage(); p.setDefaultTimeout(15000); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.clock.install({ time: new Date('2026-12-28T10:00:00+01:00') });
  await p.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
  await p.route(/^https?:\/\/(?!localhost)/, (r) => r.fulfill({ body: '', contentType: 'text/plain' }));
  await p.goto('http://localhost:' + PORT + '/index.html?nocache=planweek', { waitUntil: 'domcontentloaded' }); await p.clock.runFor(500);
  const boot = (o) => p.evaluate((o) => {
    localStorage.clear(); window._uid = 'u1'; window._db = { fixture: 'x' }; window.tenantSessionGeneration = 1; window._trainerId = 't1'; window._clientId = 'c1'; window._clientAppMode = true; window._tenantDataReady = true; window._clientOffline = null; window._cw = null; window._cwDone = null; window._csPlanOpen = null;
    window._clientAccount = { id: 'u1', uid: 'u1', clientId: 'c1', trainerId: 't1' };
    window.CL = [{ id: 'c1', trainerId: 't1', name: 'Natalia', status: 'active', appMode: 'simple', preferredWeekdays: [1, 3, 5], consents: { privacy: { version: PRIVACY_VERSION, granted: true } } }];
    const ex = [{ name: 'Przysiad', sets: '3', reps: '10' }];
    window.PL = [{ id: 'p1', clientId: 'c1', trainerId: 't1', name: 'Plan', createdAt: '2026-12-20T10:00:00.000Z', weekKeys: ['w1'], currentWeek: 'w1', days: [1, 2, 3].map((n, i) => Object.assign({ day: 'Dzień ' + n, exercises: ex }, o.wd ? { weekday: [1, 3, 5][i] } : {})) }];
    window.SE = (o.cal ? [['2026-12-28', 0], ['2026-12-30', 1], ['2027-01-01', 2]].map(([d, i]) => ({ id: 'k' + i, clientId: 'c1', planId: 'p1', dayIdx: i, date: d, source: 'planned' })) : [])
      .concat((o.done || []).map((i, n) => ({ id: 's' + n, clientId: 'c1', trainerId: 't1', planId: 'p1', dayIdx: i, type: 'Dzień ' + (i + 1), date: '2026-12-28', source: 'client', status: 'completed', createdAt: '2026-12-28T0' + (7 + n) + ':00:00.000Z', updatedAt: '2026-12-28T0' + (7 + n) + ':30:00.000Z', exercises: [{ name: 'Przysiad', sets: [{ setNo: 1, kg: '10', reps: '6' }] }] })));
    window.TASKS = []; window.PACKAGES = []; window.METRIC_ENTRIES = []; window.SETTINGS = { profile: { name: 'Piotr' }, brand: {}, clientApp: { visibleSections: {} }, contact: {} };
  }, o);
  const rows = () => p.evaluate(() => csPlanRows(CL[0], PL[0]).map((r) => (r.when.split(',')[0]) + '=' + r.title + (r.status === 'done' ? '✓' : '')).join(' | '));
  const eq = async (n, want) => { const g = await rows(); ok(n, g === want, g); };
  for (const [tag, o] of [['kalendarz', { cal: 1, wd: 1 }], ['dni tygodnia w planie', { wd: 1 }], ['bez dni w planie', {}]]) {
    await boot(o); await eq(tag + ': przed treningiem 1-2-3', 'Dzisiaj=Dzień 1 | Środa=Dzień 2 | Piątek=Dzień 3');
    await boot({ ...o, done: [0] }); await eq(tag + ': po Dniu 1 środa = 2, piątek = 3', 'Dzisiaj=Dzień 1✓ | Środa=Dzień 2 | Piątek=Dzień 3');
  }
  await boot({ cal: 1, wd: 1, done: [0, 1] }); await eq('dwa treningi dziś: oba „Zrobione”', 'Dzisiaj=Dzień 1✓ | Dzisiaj=Dzień 2✓ | Środa=Dzień 2 | Piątek=Dzień 3');
  await boot({ cal: 1, wd: 1, done: [1, 1] }); await eq('ten sam trening dwa razy = jeden wiersz', 'Dzisiaj=Dzień 2✓ | Środa=Dzień 2 | Piątek=Dzień 3');
  // Środa pokazuje to samo, co „Dzisiaj” pokaże w środę.
  ok('Plan i „Dzisiaj” z jednego źródła', await p.evaluate(() => planDayIdxForDate('c1', PL[0], '2026-12-30') === 1 && suggestedPlanDayIdx('c1', PL[0]) === 0));

  // Bez sieci: dwa zakończone treningi czekają w telefonie (bieżący + odłożony).
  await boot({ cal: 1, wd: 1 }); await c.setOffline(true);
  await p.evaluate(() => {
    const st = (id, i) => ({ version: 2, state: { sessionId: id, planId: 'p1', dayIdx: i, dayName: 'Dzień ' + (i + 1), status: 'completed', completedAt: '2026-12-28T0' + (8 + i) + ':10:00.000Z', syncState: 'local', clientId: 'c1', exercises: [{ name: 'Przysiad', sets: [{ done: true, kg: '10', reps: '6' }] }] } });
    window.__rl = window.cwReadLocal; window.cwReadLocal = cwReadLocal = () => st('off2', 1);
    localStorage.setItem('progress-live-client-workout-parked-v1:u1:c1:off1', JSON.stringify(st('off1', 0)));
  });
  await eq('bez sieci: oba treningi „Zrobione” przed wysłaniem', 'Dzisiaj=Dzień 1✓ | Dzisiaj=Dzień 2✓ | Środa=Dzień 2 | Piątek=Dzień 3');
  ok('Postępy: dwa treningi jednego dnia = 1 dzień', await p.evaluate(() => csWeekDone(CL[0])) === 1);
  await p.evaluate(() => { enterClientLiveShell(); setClientLiveScreen('plan'); }); await p.clock.runFor(300);
  ok('ekran: dwa „Zrobione” i „Następny” przy środzie', await p.evaluate(() => { const r = [...document.querySelectorAll('.cs-s-rows .cs-s-row')].map((x) => x.innerText.replace(/\s+/g, ' ')); return r.length === 4 && /Dzień 1 Zrobione/.test(r[0]) && /Dzień 2 Zrobione/.test(r[1]) && /Środa.*Dzień 2 Następny/.test(r[2]); }), await p.evaluate(() => document.querySelector('.cs-s-rows') && document.querySelector('.cs-s-rows').innerText));
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/plan-offline.png' });
  await p.evaluate(() => csOpenPlanRow(0)); await p.clock.runFor(200);
  ok('dotknięcie zrobionego offline: szczegóły bez „Rozpocznij”', await p.evaluate(() => /wykonany/.test(document.body.innerText) && !/Rozpocznij ten trening|Rozpocznij trening/.test((document.querySelector('.cs-screen') || {}).innerText || '')));
  await p.evaluate(() => { cwReadLocal = window.cwReadLocal = window.__rl; localStorage.clear(); });

  // Otwarcie z kopii → trening wysłany → kopia ma go od razu, a jej data („dane z…”) się nie zmienia.
  await c.setOffline(false); await boot({ cal: 1, wd: 1 });
  const res = await p.evaluate(async () => {
    await coSave(); const a = await coGet('u1'); window._clientOffline = { since: a.savedAt };
    const none = await coSave();
    SE.push({ id: 's9', clientId: 'c1', trainerId: 't1', planId: 'p1', dayIdx: 0, date: '2026-12-28', source: 'client', status: 'in_progress', updatedAt: '2026-12-28T08:00:00.000Z' }); await coSave();
    Object.assign(SE[SE.length - 1], { status: 'completed', updatedAt: '2026-12-28T08:30:00.000Z' }); SE.push({ id: 'obcy', clientId: 'c2', source: 'client', updatedAt: 'z' }); const put = await coSave();
    const z = await coGet('u1'); window._clientOffline = null; SE = window.SE = z.data.SE;
    return { none, put, n: z.data.SE.filter((s) => s.id === 's9').length, st: (z.data.SE.find((s) => s.id === 's9') || {}).status, obcy: z.data.SE.some((s) => s.id === 'obcy'), same: a.savedAt === z.savedAt, pl: z.data.PL.length };
  });
  ok('kopia offline: wysłany trening dopisany raz, bez cudzych, data kopii bez zmian', !res.none && res.put && res.n === 1 && res.st === 'completed' && !res.obcy && res.same && res.pl === 1, JSON.stringify(res));
  await eq('kolejne otwarcie z kopii: Dzień 1 „Zrobione”', 'Dzisiaj=Dzień 1✓ | Środa=Dzień 2 | Piątek=Dzień 3');
  // „W toku” i pytanie przed powtórką.
  const list = () => p.evaluate(() => { window._csPlanOpen = null; enterClientLiveShell(); setClientLiveScreen('plan'); return [...document.querySelectorAll('.cs-s-rows .cs-s-row')].map((x) => x.innerText.replace(/\s+/g, ' ').trim()); });
  const asks = () => p.evaluate(() => (document.querySelector('#cs-repeat') || { innerText: '' }).innerText.replace(/\s+/g, ' '));
  const spy = () => p.evaluate(() => { window.__o = window.__o || window.cwOpen; window.__n = []; window.cwOpen = cwOpen = (a, i) => { window.__n.push(i); }; });
  const opened = () => p.evaluate(() => window.__n.splice(0).join(','));
  await boot({ cal: 1, wd: 1, done: [0] }); await spy();
  const going = { id: 'g1', clientId: 'c1', trainerId: 't1', planId: 'p1', dayIdx: 2, type: 'Dzień 3', date: '2026-12-28', source: 'client', status: 'in_progress', updatedAt: '2026-12-28T08:50:00.000Z', confirmedSets: 2, exercises: [{ name: 'Przysiad', sets: [{ setNo: 1 }, { setNo: 2 }] }] };
  await p.evaluate((g) => SE.push(g), going); let l = await list();
  ok('zaczęty trening: „W toku” przy piątku, „Następny” przy środzie', /Piątek.*Dzień 3 W toku/.test(l[2]) && /Środa.*Dzień 2 Następny/.test(l[1]) && /Zrobione/.test(l[0]), l.join(' | '));
  if (process.env.SHOTS) { await p.evaluate(() => csThemeSet('dark')); await p.clock.runFor(200); await p.screenshot({ path: process.env.SHOTS + '/plan-w-toku.png' }); }
  await p.click('[data-cs-s-plan-open]'); ok('„Wróć do treningu” prowadzi do „Kontynuuj trening”', await p.evaluate(() => /w toku/.test(document.querySelector('.cs-hello').innerText) && !![...document.querySelectorAll('.cs-screen .cs-btn')].find((b) => /Kontynuuj trening/.test(b.innerText))));
  await p.click('.cs-screen .cs-btn-primary'); ok('kontynuacja bez pytania', (await opened()) === '2' && !(await asks()));
  await p.evaluate(() => { SE[SE.length - 1].confirmedSets = 0; SE[SE.length - 1].exercises = []; }); l = await list(); ok('pusty szkic to nie „W toku”', !/W toku/.test(l.join()), l.join(' | '));

  await boot({ cal: 1, wd: 1, done: [2] }); await spy(); l = await list(); const fri = l.findIndex((x) => /Piątek/.test(x));
  await p.evaluate((i) => csOpenPlanRow(i), fri); await p.click('.cs-screen .cs-btn-secondary'); let q = await asks();
  ok('piątek po Dniu 3 zrobionym dzisiaj: pytanie zamiast startu', /już zrobiony/.test(q) && /Dzień 3 · dzisiaj/.test(q) && (await opened()) === '', q);
  if (process.env.SHOTS) { await p.evaluate(() => csThemeSet('dark')); await p.clock.runFor(200); await p.screenshot({ path: process.env.SHOTS + '/plan-powtorka.png' }); }
  await p.keyboard.press('Tab'); await p.keyboard.press('Tab'); ok('klawiatura zostaje w oknie', await p.evaluate(() => !!document.activeElement.closest('#cs-repeat')));
  await p.click('[data-cs-repeat-no]'); ok('„Wróć”: nic nie powstaje', !(await asks()) && (await opened()) === '');
  await p.evaluate(() => csStart('p1', 2)); await p.keyboard.press('Escape'); ok('Escape zamyka', !(await asks()) && (await opened()) === '');
  await p.evaluate(() => csStart('p1', 2)); await p.click('[data-cs-repeat-ok]'); ok('„Zrób jeszcze raz” zaczyna trening', !(await asks()) && (await opened()) === '2');
  await p.evaluate(() => csStart('p1', 1)); ok('niezrobiony trening startuje od razu', !(await asks()) && (await opened()) === '1');
  await p.evaluate(() => { SE.find((s) => s.id === 's0').date = '2026-12-23'; csStart('p1', 2); }); ok('zrobiony w zeszłym tygodniu: bez pytania', !(await asks()) && (await opened()) === '2');
  // Plan z jednym treningiem na trzy dni w tygodniu: powtórka w innym dniu jest normalna.
  await boot({ done: [0] }); await spy(); await p.evaluate(() => { PL[0].days = PL[0].days.slice(0, 1); csStart('p1', 0); }); ok('jeden trening w planie: dziś pyta', /już zrobiony/.test(await asks()) && (await opened()) === '');
  await p.evaluate(() => { document.querySelector('[data-cs-repeat-no]').click(); }); await p.clock.setFixedTime(new Date('2026-12-30T10:00:00+01:00')); await p.evaluate(() => csStart('p1', 0)); ok('jeden trening w planie: w środę nie pyta', !(await asks()) && (await opened()) === '0');
  ok('bez błędów JS', !errs.length, errs.join(' | '));
  await b.close(); if (failed) process.exit(1); console.log('OK test_plan_week_order_ui');
})().catch((e) => { console.error(e); process.exit(1); });
