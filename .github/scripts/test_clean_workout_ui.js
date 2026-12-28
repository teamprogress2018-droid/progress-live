#!/usr/bin/env node
'use strict';
/** TEST: czysty ekran treningu (Piotr 27.12) — nasze zdjęcia zamiast pustych plików i zdjęć z baz, bez dopisków, przerwa bez linku na dole. */
const { chromium } = require('playwright');
let failed = 0;
const ok = (n, c, x) => { if (c) console.log('OK   ' + n); else { failed++; console.error('FAIL ' + n + (x ? ' — ' + x : '')); } };
const URL = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080') + '/index.html?nocache=guide-unknown';
const FP = 'Face pull na wyciągu (linka z rozgałęzieniem)';
async function start(p, name, o = {}) {
  await p.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
  await p.goto(URL, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(500);
  await p.evaluate(({ name, o }) => {
    try { localStorage.clear(); } catch (e) {}
    window._uid = 'cs-client'; window._trainerId = 'cs-trainer'; window._clientId = 'c1'; window._clientAppMode = true;
    window.tenantSessionGeneration = 1; window._tenantDataReady = true; window._db = { fixture: 'x' }; window.notify = () => {};
    window._doc = (_d, col, id) => ({ col, id }); window._getDoc = async () => ({ exists: () => false, data: () => null }); window.persistById = async (c, x) => x;
    window.CL = [{ id: 'c1', trainerId: 'cs-trainer', name: 'Anna Testowa', gender: 'K', status: 'active', preferredWeekdays: [new Date().getDay()], appMode: o.mode || 'simple', appModeAt: '2026-12-01T00:00:00.000Z' }];
    if (o.guideMode) CL[0].guideMode = o.guideMode;
    window.PL = [{ id: 'p1', clientId: 'c1', trainerId: 'cs-trainer', name: 'Test', weekKeys: ['w1'], currentWeek: 'w1', startDate: todayYmd(), days: [{ day: 'Dzień 1', exercises: [{ name, sets: '3', reps: '14-15', kg: '25', rest: '60s' }, { name: 'Hack squat (maszyna) — wąski rozstaw', sets: '4', reps: '8–10', kg: '80', rest: '150s' }] }] }];
    window.SE = []; window.TASKS = []; window.PACKAGES = []; window.MSGS = { c1: [] }; window.METRIC_ENTRIES = [];
    window.SETTINGS = { profile: { name: 'Trener' }, brand: {}, clientApp: { visibleSections: {} }, contact: {} };
    if (window.pvSaveSettings) pvSaveSettings({ enabled: false });
    document.documentElement.style.setProperty('--cs-sat', '47px'); document.documentElement.style.setProperty('--cs-sab', '0px');
    window.EX_GIF_REMOTE = o.gif || {}; window.EX_PREVIEW_REMOTE = {};
    enterClientLiveShell(); csStart('p1', 0);
  }, { name, o });
  await p.waitForTimeout(300); await p.evaluate(() => { if (window._cw && _cw.phase === 'warmup') cwBegin(); }); await p.waitForTimeout(400);
}
const step = (p) => p.evaluate(() => (document.querySelector('[data-pg-step]') || { getAttribute: () => '' }).getAttribute('data-pg-step'));
const txt = (p) => p.evaluate(() => document.querySelector('#clive-player-inner').innerText);
const next = async (p) => { await p.click('[data-pg-primary]'); await p.waitForTimeout(250); };
(async () => {
  const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 390, height: 797 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  const p = await c.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  const shot = async (n) => { if (process.env.SHOTS) { await p.waitForTimeout(500); await p.screenshot({ path: process.env.SHOTS + '/' + n + '.png' }); } };

  const HACK = 'Hack squat (maszyna) — wąski rozstaw'; const CALF = 'Wspięcia na palce na suwnicy Smitha (jednonóż)';
  const EMPTY = 'https://firebasestorage.googleapis.com/v0/b/x/o/puste.gif?alt=media';
  // Tak wygląda dziś 200 animacji w bibliotece: odpowiedź 200, zero bajtów.
  await c.route('https://firebasestorage.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'image/gif', body: '' }));
  const imgs = (sel) => p.evaluate((s) => [...document.querySelectorAll('#clive-player-inner ' + s + ' img')].map((i) => ({ s: i.getAttribute('src'), w: i.naturalWidth })), sel);
  const bg = () => p.evaluate(() => (document.querySelector('[data-pg-zooms]') || { getAttribute: () => '' }).getAttribute('style') || '');

  await start(p, HACK); await p.waitForTimeout(500); let m = await imgs('.pg-media');
  ok('hack: krok 1 z grafiką maszyny hack', (await step(p)) === 'find' && m.length === 1 && /EQ014/.test(m[0].s) && m[0].w > 0, JSON.stringify(m)); await shot('h1');
  await next(p); await p.waitForTimeout(300); let t = await txt(p);
  ok('hack: krok 2 z maszyną, bez zdania o bolcu i siedzisku', (/EQ014/.test(await bg()) || /EQ014/.test(JSON.stringify(await imgs('.pg-media')))) && /talerze/.test(t) && !/bolec|siedzisko/i.test(t), t); await shot('h2');
  await next(p); await p.waitForTimeout(400); m = await imgs('.pg-media'); t = await txt(p);
  ok('hack: krok 3 z naszym zdjęciem ruchu', (await step(p)) === 'technique' && m.length === 1 && /progress-photos\/.*hack/.test(m[0].s) && m[0].w > 0, JSON.stringify(m)); await shot('h3');
  ok('krok 3: bez dopisków o bólu i ocenie techniki', !/ból|nie ocenia|w razie wątpliwości/i.test(t), t);
  await next(p); await p.waitForTimeout(400); m = await imgs('.cs-s-media');
  ok('hack: seria z naszym zdjęciem, nie z obcej bazy', m.length === 1 && /progress-photos\/.*hack/.test(m[0].s) && m[0].w > 0, JSON.stringify(m)); await shot('h4');

  // Ostatnia seria pierwszego ćwiczenia → przerwa z długą nazwą następnego.
  await start(p, FP); await p.evaluate(() => { const cw = _cw; cw.pg = { 0: 'done' }; cw.exercises[0].sets.slice(0, -1).forEach((s) => { s.done = true; }); cwRender(); });
  await p.click('[data-cs-primary="save"]'); await p.waitForTimeout(600); await shot('h5');
  const rest = await p.evaluate(() => { const q = (s) => document.querySelector('.cs-s-rest ' + s); const r = (e) => e.getBoundingClientRect(); const foot = r(q('.cs-ex-foot')); const n = r(q('[data-cs-s-next]')); const b = r(q('[data-cs-s-ready]')); const h = r(q('.cs-s-rest-h'));
    return { t: q('.cs-s-rest-body').innerText + '|' + q('.cs-ex-foot').innerText, nextBottom: n.bottom, footTop: foot.top, btnBottom: b.bottom, H: innerHeight, hTop: h.top, inFoot: q('.cs-ex-foot').querySelectorAll('button').length }; });
  ok('przerwa: cały blok „Następne ćwiczenie” nad przyciskiem', /Następne ćwiczenie/.test(rest.t) && /wąski rozstaw/.test(rest.t) && rest.nextBottom <= rest.footTop, JSON.stringify(rest));
  ok('przerwa: bez „Edytuj ostatnią serię”, jeden przycisk na samym dole', !/Edytuj ostatni/.test(rest.t) && rest.inFoot === 1 && rest.H - rest.btnBottom <= 16, JSON.stringify(rest));
  ok('przerwa: nagłówek pod zegarem telefonu', rest.hTop >= 47, JSON.stringify(rest));
  // Równo rozłożone: odstępy między elementami i do przycisku podobne, na dużym i małym telefonie nic nie jest ucięte.
  const spread = () => p.evaluate(() => { const b = [...document.querySelectorAll('.cs-s-rest-body > *')].filter((e) => e.offsetParent && !e.classList.contains('sr-only')).map((e) => e.getBoundingClientRect()); const foot = document.querySelector('.cs-s-rest .cs-ex-foot').getBoundingClientRect().top; const sc = document.querySelector('.cs-s-rest .cs-ex-scroll'); const g = b.slice(1).map((r, i) => Math.round(r.top - b[i].bottom)); return { g, end: Math.round(foot - b[b.length - 1].bottom), over: sc.scrollHeight - sc.clientHeight, x: Math.max(...b.map((r) => Math.abs(r.left + r.width / 2 - innerWidth / 2))) }; });
  const vp = [];
  for (const [w, hh, tag] of [[390, 797, 'iPhone'], [390, 844, 'pelny'], [430, 932, 'duzy'], [375, 667, 'SE']]) {
    await p.setViewportSize({ width: w, height: hh }); await p.waitForTimeout(150); const r = await spread(); vp.push(tag + JSON.stringify(r)); await shot('przerwa-' + tag);
    ok('przerwa równo rozłożona i wyśrodkowana: ' + tag, r.x <= 1 && Math.min(...r.g) >= 8 && (tag === 'SE' ? r.over <= 60 : r.over <= 0 && Math.max(...r.g) - Math.min(...r.g) <= 2 && Math.abs(r.end - r.g[0]) <= 12), JSON.stringify(r));
  }
  await p.setViewportSize({ width: 390, height: 797 }); await p.waitForTimeout(150);
  await p.click('[data-cs-s-saved]'); await p.waitForTimeout(200); ok('dotknięcie „Zapisano serię” otwiera poprawkę', /Poprawiasz serię 3 z 3/.test(await txt(p)));
  await p.click('[data-cs-primary="edit"]'); await p.waitForTimeout(200); ok('po poprawce wraca przerwa', !!(await p.$('.cs-s-rest')));

  await start(p, CALF, { gif: { 'wspięcia na palce na suwnicy smitha': EMPTY } }); await p.waitForTimeout(500); m = await imgs('.pg-media');
  ok('wspięcia Smith: maszyna Smitha mimo pustego pliku', m.length === 1 && /EQ007/.test(m[0].s) && m[0].w > 0, JSON.stringify(m)); await shot('h6');
  await next(p); await p.waitForTimeout(300); ok('wspięcia Smith: krok 2 z maszyną', /EQ007/.test(JSON.stringify(await imgs('.pg-media')) + (await bg())));
  await next(p); await p.waitForTimeout(900); m = await imgs('.pg-media'); t = await txt(p);
  ok('wspięcia Smith: krok 3 bez komunikatu o błędzie', !/nie wczytało|Sprawdź internet/.test(t) && m.every((x) => x.w > 0) && m.length === 1, t + JSON.stringify(m)); await shot('h7');
  await next(p); await p.waitForTimeout(700); m = await imgs('.cs-s-media'); ok('wspięcia Smith: seria z działającym obrazem', m.length === 1 && m[0].w > 0, JSON.stringify(m)); await shot('h8');

  // Trener: własne zdjęcie z biblioteki zostaje.
  const own = await p.evaluate(() => pgSeriesVisual('Wyciskanie na maszynie Hammera (klatka, tor poziomy)', 'https://firebasestorage.googleapis.com/v0/b/x/o/moje.webp').src);
  ok('zdjęcie wgrane przez trenera ma pierwszeństwo', /moje\.webp/.test(own), own);
  ok('każda nazwa z tabeli ma istniejące zdjęcie i maszynę', await p.evaluate(async () => { const s = await (await fetch('progress-exercise-photos.js')).text(); const L = JSON.parse(s.match(/const LOOK=(\[[\s\S]*?\n\]);/)[1]); return L.length > 30 && L.every(([ph, eq, ns]) => ns.every((n) => { const l = progressLook(n); return (!ph || !!l.photo) && l.eq === eq && (!eq || pgEquipFor(n)); })); }));
  ok('bez błędów JS', !errs.length, errs.join(' | '));
  await b.close(); if (failed) process.exit(1); console.log('OK test_clean_workout_ui');
})().catch((e) => { console.error(e); process.exit(1); });
