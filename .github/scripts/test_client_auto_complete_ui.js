#!/usr/bin/env node
'use strict';
/** Trening zapisuje się jako zakończony OD RAZU po ostatniej serii — zamknięcie aplikacji na „Świetna robota!” niczego nie gubi.
 *  Atrapa Firestore w localStorage strony, dane syntetyczne. */
const { chromium } = require('playwright');
const fakeTransaction = require('./fixtures/fake-transaction.js');
const URL = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080') + '/index.html?nocache=autodone';
let failed = 0;
const ok = (n, c, x) => { console.log((c ? 'OK   ' : 'FAIL ') + n + (c || !x ? '' : ' — ' + x)); if (!c) failed++; };

async function boot(page, { keepStorage, server, days } = {}) {
  await page.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
  await page.route('https://drive.google.com/**', (r) => r.abort());
  await page.addInitScript(fakeTransaction);
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(400);
  await page.evaluate(({ keep, server, days }) => {
    if (!keep) { try { localStorage.clear(); } catch (e) {} }
    if (server) localStorage.setItem('__fakeFs', JSON.stringify(server));
    window._uid = 'p0-client'; window._trainerId = 'p0-trainer'; window._clientId = 'c1'; window._clientAppMode = true;
    window.tenantSessionGeneration = 1; window._tenantDataReady = true; window._db = { fixture: 'p0' };
    window._notes = []; window.notify = (m) => window._notes.push(m);
    const KEY = '__fakeFs';
    const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };
    const save = (s) => localStorage.setItem(KEY, JSON.stringify(s));
    window.__fail = null; window.__writes = 0;
    window._doc = (_db, col, id) => ({ col, id });
    window._getDoc = async (ref) => {
      if (window.__fail === 'network') { const e = new Error('unavailable'); e.code = 'unavailable'; throw e; }
      const d = load()[ref.col + '/' + ref.id];
      return { exists: () => !!d, data: () => d && JSON.parse(JSON.stringify(d)) };
    };
    window.persistById = async (col, o) => {
      window.__writes++;
      if (window.__delay) await new Promise((r) => setTimeout(r, window.__delay));
      if (window.__delayOnce) { const d = window.__delayOnce; window.__delayOnce = 0; await new Promise((r) => setTimeout(r, d)); }
      if (window.__fail === 'denied') { const e = new Error('permission-denied'); e.code = 'permission-denied'; throw e; }
      if (window.__fail) return null;
      const s = load(); const copy = JSON.parse(JSON.stringify(o)); delete copy._fbId; s[col + '/' + o.id] = copy; save(s); return o;
    };
    window.__server = () => load();
    const today = todayYmd(); const wd = new Date().getDay();
    window.CL = [{ id: 'c1', trainerId: 'p0-trainer', name: 'Testowa Klientka', status: 'active', preferredWeekdays: [wd] }];
    const ex = (n, s, r, kg) => ({ name: n, sets: String(s), reps: String(r), kg: String(kg), rest: '60s', rir: '2-3' });
    const mk = (k) => k === 'long'
      ? { day: 'Dzień długi', muscles: 'Full Body', exercises: Array.from({ length: 8 }, (_, i) => ex('Ćwiczenie ' + (i + 1), 5, 10, 10)) }
      : { day: 'Dzień ' + k, muscles: 'Full Body', exercises: [ex('Przysiad', 3, 10, 20), ex('Wiosłowanie', 3, 12, 18)] };
    window.PL = [{ id: 'p1', clientId: 'c1', trainerId: 'p0-trainer', name: 'Plan testowy', weekKeys: ['w1'], currentWeek: 'w1', startDate: today,
      days: (days || ['1', '2']).map(mk) }];
    const fs = load();
    window.SE = Object.entries(fs).filter(([k]) => k.startsWith('sessions/')).map(([, v]) => v);
    window.TASKS = []; window.PACKAGES = []; window.MSGS = { c1: [] }; window.METRIC_ENTRIES = [];
    window.SETTINGS = { profile: { name: 'Trener' }, brand: {}, clientApp: { visibleSections: {} }, contact: {} };
    enterClientLiveShell();
  }, { keep: !!keepStorage, server: server || null, days: days || null });
  await page.waitForSelector('.cs-today');
}

/* Zapis jednej serii przez tę samą ścieżkę co przycisk (cwSaveSet). */
async function saveSet(page, reps, kg) {
  return page.evaluate(async ({ reps, kg }) => {
    const cw = window._cw;
    if (cw.phase !== 'exercise') { try { cwSkipRest(); } catch (e) {} cw.phase = 'exercise'; }
    let ex = cw.exercises[cw.exIdx];
    let i = (ex.sets || []).findIndex((s) => !s.done);
    if (i < 0) { const n = cw.exercises.findIndex((e) => (e.sets || []).some((s) => !s.done)); if (n < 0) return false; cw.exIdx = n; ex = cw.exercises[n]; i = ex.sets.findIndex((s) => !s.done); }
    ex.sets[i].reps = String(reps); if (kg != null) ex.sets[i].kg = String(kg);
    cw._tapLockUntil = 0; try { window._cwTapLockUntil = 0; } catch (e) {}
    cwSaveSet(i);
    try { clearInterval(window._cwRestTimer); window._cwRestTimer = null; } catch (e) {}
    try { await Promise.race([cw.syncQueue, new Promise((r) => setTimeout(r, 1500))]); } catch (e) {}
    return ex.sets[i].done;
  }, { reps, kg: kg == null ? null : kg });
}
const unlock = (page) => page.evaluate(() => { if (window._cw) window._cw._tapLockUntil = 0; });
const draft = (page) => page.evaluate(() => { try { return JSON.parse(localStorage.getItem(cwDraftKey()) || 'null'); } catch (e) { return null; } });
const sessions = (page) => page.evaluate(() => Object.entries(window.__server()).filter(([k, v]) => k.startsWith('sessions/') && v.source === 'client').map(([, v]) => v));
const doneCount = (rec) => (rec.exercises || []).reduce((a, e) => a + (e.sets || []).length, 0);
const localDone = (page) => page.evaluate(() => (window._cw ? window._cw.exercises.reduce((a, e) => a + e.sets.filter((s) => s.done).length, 0) : -1));
async function goOffline(ctx, page, off) {
  await ctx.setOffline(off);
  if (!off) await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await page.waitForTimeout(200);
}
async function settle(page) {
  await page.evaluate(async () => { try { if (window._cw) await Promise.race([window._cw.syncQueue, new Promise((r) => setTimeout(r, 2000))]); } catch (e) {} });
  await page.waitForTimeout(250);
}
async function start(page, dayIdx) {
  await page.evaluate((d) => { csStart('p1', d); if (window._cw && window._cw.phase === 'overview') cwStartFlow(); if (window._cw && window._cw.phase !== 'exercise') { window._cw.phase = 'exercise'; cwRender(); } }, dayIdx || 0);
}
async function finish(page) { await page.evaluate(async () => { window.CW_FINISH_WAIT_MS = 1500; await cwFinish(true); }); await page.waitForTimeout(300); }
async function newPage(ctx, errors) {
  const p = await ctx.newPage(); p.setDefaultTimeout(20000);
  p.on('pageerror', (e) => errors.push(e.message)); p.on('dialog', (d) => d.dismiss());
  return p;
}


(async () => {
  const browser = await chromium.launch(); const errors = [];
  const ctxNew = () => browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const mode = (p, m) => p.evaluate((m) => { CL[0].appMode = m; renderClientLive(); }, m);
  const reopen = async (ctx, p, m) => { await p.close(); const q = await newPage(ctx, errors); await boot(q, { keepStorage: true, days: ['1', '2'] }); await mode(q, m); await q.evaluate(() => cwFlushLocal()); await q.waitForTimeout(500); return q; };
  const notices = (p) => p.evaluate(() => Object.entries(window.__server()).filter(([k, v]) => k.startsWith('messages/') && /Zrobiłem trening/.test(v.text || '')).length);
  const all = async (p, n) => { for (let i = 0; i < n; i++) await saveSet(p, 10); await settle(p); };
  const st = (s) => JSON.stringify(s.map((x) => [x.dayIdx, x.status, doneCount(x)]));
  try {
    for (const m of ['simple', 'full']) {
      const ctx = await ctxNew(); let p = await newPage(ctx, errors); await boot(p); await mode(p, m); await start(p, 0);
      await all(p, 5); let s = await sessions(p);
      ok(m + ': przed ostatnią serią trening jest w toku', s.length === 1 && s[0].status === 'in_progress', st(s));
      await all(p, 1); s = await sessions(p);
      ok(m + ': po ostatniej serii zakończony, bez dotykania „Zakończ”', s.length === 1 && s[0].status === 'completed' && doneCount(s[0]) === 6, st(s));
      await p.evaluate(() => { _cw.phase = 'finish'; cwRender(); cwSetFeel(4); }); await settle(p);
      p = await reopen(ctx, p, m); s = await sessions(p);
      ok(m + ': zamknięcie aplikacji na ekranie końca — trening w historii, z samopoczuciem', s.length === 1 && s[0].status === 'completed' && s[0].feedback === 4 && await p.evaluate(() => csDoneSessions(CL[0]).length) === 1 && !(await draft(p)), st(s) + ' ' + (s[0] || {}).feedback);
      ok(m + ': trener dostaje jedną informację', await notices(p) === 1, String(await notices(p)));
      p = await reopen(ctx, p, m); ok(m + ': kolejne otwarcie nie wysyła drugiej', await notices(p) === 1);
      await ctx.close();
    }
    { const ctx = await ctxNew(); let p = await newPage(ctx, errors); await boot(p); await mode(p, 'simple'); await start(p, 0); await goOffline(ctx, p, true); await all(p, 6);
      const d = await draft(p); ok('bez internetu: szkic w telefonie jest zakończony', d && d.state.status === 'completed', d && d.state.status);
      await p.evaluate(() => cwClose(true)); await goOffline(ctx, p, false); await p.waitForTimeout(600); const s = await sessions(p);
      ok('bez internetu → powrót sieci: jeden zakończony trening i jedna informacja', s.length === 1 && s[0].status === 'completed' && doneCount(s[0]) === 6 && await notices(p) === 1, st(s) + ' ' + await notices(p)); await ctx.close(); }
    { const ctx = await ctxNew(); const p = await newPage(ctx, errors); await boot(p); await mode(p, 'simple'); await start(p, 0); await all(p, 6);
      await p.evaluate(() => { _cw._tapLockUntil = 0; cwPickSet(0); const e = _cw.editSet; _cw.exercises[e.exIdx].sets[e.setIdx].reps = '7'; cwEditSave(); }); await settle(p); let s = await sessions(p);
      ok('poprawka serii po zakończeniu: nowy wynik, dalej zakończony, bez duplikatu', s.length === 1 && s[0].status === 'completed' && s[0].exercises.some((e) => (e.sets || []).some((x) => String(x.reps) === '7')), st(s));
      await p.evaluate(() => { _cw.phase = 'finish'; _cw._tapLockUntil = 0; cwRender(); }); await p.click('[data-cs-primary="finish"]'); await p.waitForTimeout(900); s = await sessions(p);
      ok('zwykłe zakończenie przyciskiem: jeden trening, jedna informacja', s.length === 1 && s[0].status === 'completed' && await notices(p) === 1, st(s) + ' ' + await notices(p));
      await start(p, 1); await all(p, 1); s = await sessions(p); ok('następny trening to osobna sesja', s.length === 2 && s.filter((x) => x.status === 'completed').length === 1, st(s)); await ctx.close(); }
    { const ctx = await ctxNew(); const p = await newPage(ctx, errors); await boot(p); await mode(p, 'simple'); await start(p, 0); await all(p, 3);
      await p.evaluate(() => { _cw.phase = 'exercise'; _cw.exIdx = 1; cwSkipEx('Brak czasu'); }); await settle(p); const s = await sessions(p);
      ok('pominięte ostatnie ćwiczenie: zapis jako częściowy', s.length === 1 && s[0].status === 'partial' && doneCount(s[0]) === 3, st(s)); await ctx.close(); }
    { const ctx = await ctxNew(); let p = await newPage(ctx, errors); await boot(p); await mode(p, 'simple'); await start(p, 0); await all(p, 2);
      p = await reopen(ctx, p, 'simple'); const s = await sessions(p); ok('przerwany w połowie dalej czeka na „Kontynuuj trening”', s.length === 1 && s[0].status === 'in_progress' && await p.evaluate(() => /Kontynuuj trening/.test(document.querySelector('.cs-today').innerText)) && await notices(p) === 0, st(s)); await ctx.close(); }
    { // „Trening w toku · 0 z 8” tuż po zakończeniu: stare, puste i zastąpione zapisy nie udają trwającego treningu.
      const ago = (n) => { const d = new Date(Date.now() - n * 864e5); return d.toISOString().slice(0, 10); };
      const S = (id, dayIdx, status, date, at, sets) => ({ id, trainerId: 'p0-trainer', clientId: 'c1', source: 'client', planId: 'p1', dayIdx, status, date, type: 'Dzień', duration: 1, volume: 0, createdAt: at, updatedAt: at, confirmedSets: sets,
        exercises: ['Przysiad', 'Wiosłowanie'].map((name, i) => ({ name, plannedSets: [{}, {}, {}], sets: Array.from({ length: Math.max(0, Math.min(3, sets - i * 3)) }, () => ({ kg: '20', reps: '10', kind: 'work' })) })) });
      const view = async (list) => { const ctx = await ctxNew(); const p = await newPage(ctx, errors); const server = {}; const today = await (async () => { await p.goto(URL); return p.evaluate(() => todayYmd()); })(); list(today).forEach((x) => { server['sessions/' + x.id] = x; });
        await p.close(); const q = await newPage(ctx, errors); await boot(q, { server, days: ['1', '2'] }); await mode(q, 'simple'); const t = await q.evaluate(() => document.querySelector('.cs-today').innerText.replace(/\n+/g, ' | ')); await ctx.close(); return t; };
      const T = (d, h) => d + 'T' + h + ':00.000Z';
      let t = await view((d) => [S('a', 0, 'in_progress', ago(9), T(ago(9), '10:00'), 2), S('b', 0, 'completed', d, T(d, '01:00'), 6)]);
      ok('stary niedokończony trening z tego samego dnia planu nie zasłania dzisiejszego', /Trening zrobiony/.test(t) && !/w toku/.test(t), t);
      t = await view((d) => [S('a', 1, 'in_progress', d, T(d, '00:10'), 1), S('b', 0, 'completed', d, T(d, '01:00'), 6)]);
      ok('dzisiejszy porzucony trening innego dnia nie zasłania zakończonego później', /Trening zrobiony/.test(t) && !/w toku/.test(t), t);
      t = await view((d) => [S('b', 0, 'completed', d, T(d, '00:10'), 6), S('a', 0, 'in_progress', d, T(d, '01:00'), 0)]);
      ok('pusty zapis po zakończeniu nie pokazuje „w toku”', /Trening zrobiony/.test(t) && !/w toku/.test(t), t);
      t = await view((d) => [S('a', 0, 'in_progress', d, T(d, '00:10'), 0)]);
      ok('sam pusty zapis: zwykły „Trening na dziś”, nie „zrobiony”', /Zacznij trening/.test(t), t);
      t = await view((d) => [S('b', 0, 'completed', d, T(d, '00:10'), 6), S('a', 1, 'in_progress', d, T(d, '01:00'), 3)]);
      ok('nowy trening zaczęty po zakończonym dalej da się kontynuować, z prawdziwym postępem', /Kontynuuj trening/.test(t) && /1 z 2/.test(t), t);
    }
    {
    const ctx26 = await browser.newContext({ viewport: { width: 390, height: 844 } }); const page = await ctx26.newPage(); page.on('pageerror', (e) => errors.push(e.message));
    // 26.12: spóźnione potwierdzenie wcześniejszej serii cofało zakończony trening na „w toku” (serie klikane jedna po drugiej).
    for (const delay of [30, 500]) {
      await boot(page); await page.evaluate((d) => { window.__delay = d; csStart('p1', 0); cwStartFlow(); }, delay);
      const r = await page.evaluate(async (d) => {
        const w = (ms) => new Promise((x) => setTimeout(x, ms)); if (window._cw.phase === 'warmup') cwBegin(); const cw = window._cw;
        for (let e = 0; e < cw.exercises.length; e++) for (let i = 0; i < cw.exercises[e].sets.length; i++) { cw.exIdx = e; cw.phase = 'exercise'; if (cw.pg) cw.pg[e] = 'done'; Object.assign(cw.exercises[e].sets[i], { kg: '20', reps: '10' }); cw._tapLockUntil = 0; try { window._cwTapLockUntil = 0; } catch (x) {} cwSaveSet(i); await w(20); }
        cwRender(); const local = cw.status; cwClose(true); await w(d * 9 + 700); return { local, server: Object.values(window.__server()).filter((x) => x.source === 'client').map((x) => x.status + '/' + x.confirmedSets) };
      }, delay);
      ok('szybkie serie, potwierdzenie po ' + delay + ' ms: na serwerze „ukończony” z kompletem serii', r.local === 'completed' && r.server.join() === 'completed/6', JSON.stringify(r));
    }
    {
      await boot(page);
      const r = await page.evaluate(async () => {
        const d = todayYmd(); const set = { kg: '20', reps: '10', confirmed: true }; const mk = (id, n, x) => Object.assign({ id, clientId: 'c1', trainerId: 'p0-trainer', source: 'client', planId: 'p1', dayIdx: 0, date: d, status: 'in_progress', updatedAt: d + 'T08:00:00.000Z', confirmedSets: n, exercises: [{ name: 'Przysiad', plannedSets: [1, 2, 3], sets: Array(n).fill(set) }] }, x || {});
        const rows = [mk('pelny', 3), mk('czesc', 2), mk('obcy', 3, { clientId: 'c2' }), mk('stary', 3, { date: '2020-01-01' })];
        const fs = {}; rows.forEach((x) => { fs['sessions/' + x.id] = x; }); localStorage.setItem('__fakeFs', JSON.stringify(fs)); window.SE = rows; localStorage.removeItem(cwDraftKey());
        await cwHealStuck(); const s = window.__server(); return { st: rows.map((x) => s['sessions/' + x.id].status).join(), at: s['sessions/pelny'].completedAt, sets: s['sessions/pelny'].exercises[0].sets.length };
      });
      ok('utknięty trening z kompletem serii domyka się sam; niepełny, cudzy i stary — bez zmian', r.st === 'completed,in_progress,in_progress,in_progress' && /T08:00/.test(r.at) && r.sets === 3, JSON.stringify(r));
    }
    await ctx26.close();
    }
    ok('bez błędów JS', !errors.length, errors.join(' | '));
  } finally { await browser.close(); }
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
