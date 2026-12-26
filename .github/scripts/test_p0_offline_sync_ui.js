#!/usr/bin/env node
'use strict';
/**
 * P0 — niezawodny zapis serii (20 scenariuszy syntetycznych).
 * Chromium 390 × 844 + ATRAPA Firestore w localStorage strony (jak test_client_sync_ui.js).
 * To nie jest test na fizycznym telefonie ani na produkcyjnym Firebase — sprawdza logikę aplikacji.
 * Każdy scenariusz: PASS / FAIL / NOT_RUN (z powodem). Wynik końcowy: kod 1, gdy jest FAIL.
 * Scenariusze oznaczone KNOWN_LIMIT dokumentują znane ograniczenie (nie zmieniają kodu wyjścia, gdy P0_STRICT nie jest ustawione).
 */
const { chromium } = require('playwright');

const URL = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080') + '/index.html?nocache=p0-sync';
const results = [];
const selected=id=>!process.env.P0_ONLY||process.env.P0_ONLY.split(',').includes(id);
function rec(id, name, status, detail) {
  results.push({ id, name, status, detail: detail || '' });
  console.log((status === 'PASS' ? 'PASS ' : status === 'FAIL' ? 'FAIL ' : status === 'KNOWN_LIMIT' ? 'LIMIT' : 'SKIP ') + ' ' + id + ' ' + name + (detail ? ' — ' + detail : ''));
}
function verdict(id, name, cond, detail) { rec(id, name, cond ? 'PASS' : 'FAIL', detail); }

async function boot(page, { keepStorage, server, days } = {}) {
  await page.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
  await page.route('https://drive.google.com/**', (r) => r.abort());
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
    // Atrapa transakcji: odczyt, odroczony commit, sprawdzenie wersji i ponowienie callbacku jak w Firestore.
    window._runTransaction = async (_db, fn) => {
      for(let attempt=0;attempt<5;attempt++){
        const reads=new Map(),writes=[];
        const tx={get:async ref=>{const snap=await window._getDoc(ref);reads.set(ref.col+'/'+ref.id,JSON.stringify(snap.exists()?snap.data():null));return snap;},set:(ref,obj,opts)=>{writes.push({key:ref.col+'/'+ref.id,obj:JSON.parse(JSON.stringify(obj)),merge:!!(opts&&opts.merge)});return tx;}};
        const result=await fn(tx);if(!writes.length)return result;
        if(window.__delay)await new Promise(r=>setTimeout(r,window.__delay));
        if(window.__delayOnce){const d=window.__delayOnce;window.__delayOnce=0;await new Promise(r=>setTimeout(r,d));}
        if(window.__fail==='denied'){const e=new Error('permission-denied');e.code='permission-denied';throw e;}
        if(window.__fail){const e=new Error('unavailable');e.code='unavailable';throw e;}
        const now=load();if([...reads].some(([key,v])=>JSON.stringify(now[key]||null)!==v))continue;
        for(const w of writes){window.__writes++;now[w.key]=w.merge?{...(now[w.key]||{}),...w.obj}:w.obj;}
        save(now);return result;
      }
      throw new Error('transaction-retry-limit');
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
  const browser = await chromium.launch();
  const errors = [];
  const fresh = async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await newPage(ctx, errors);
    return { ctx, page };
  };
  const run = async (id, name, fn) => {
    if(!selected(id))return;
    let ctx;
    try { const f = await fresh(); ctx = f.ctx; await fn(f.ctx, f.page); }
    catch (e) { rec(id, name, 'FAIL', 'wyjątek testu: ' + (e && e.message || e).toString().slice(0, 200)); }
    finally { if (ctx) await ctx.close().catch(() => {}); }
  };

  /* ---------- A. Brak sieci ---------- */
  await run('A1', 'tryb samolotowy przed treningiem', async (ctx, page) => {
    await boot(page); await goOffline(ctx, page, true); await start(page, 0);
    for (const r of [10, 9, 8]) await saveSet(page, r);
    const local = await localDone(page); const w = await page.evaluate(() => window.__writes);
    await goOffline(ctx, page, false); await settle(page);
    const s = await sessions(page);
    verdict('A1', 'tryb samolotowy przed treningiem', local === 3 && w === 0 && s.length === 1 && doneCount(s[0]) === 3, JSON.stringify({ local, writesOffline: w, server: s.map(doneCount) }));
  });
  await run('A2', 'utrata sieci w trakcie treningu', async (ctx, page) => {
    await boot(page); await start(page, 0);
    await saveSet(page, 10); await saveSet(page, 10); await settle(page);
    await goOffline(ctx, page, true); await saveSet(page, 9); await saveSet(page, 12);
    await goOffline(ctx, page, false); await settle(page);
    const s = await sessions(page);
    verdict('A2', 'utrata sieci w trakcie treningu', s.length === 1 && doneCount(s[0]) === 4, JSON.stringify(s.map(doneCount)));
  });
  await run('A3', 'brak sieci przed ostatnią serią i zakończenie offline', async (ctx, page) => {
    await boot(page, { days: ['1'] }); await start(page, 0);
    for (let i = 0; i < 5; i++) await saveSet(page, 10);
    await goOffline(ctx, page, true); await saveSet(page, 10); await finish(page);
    const d = await draft(page); const notes = await page.evaluate(() => window._notes.join(' | '));
    await goOffline(ctx, page, false); await page.evaluate(() => cwFlushLocal()); await page.waitForTimeout(400);
    const s = await sessions(page); const d2 = await draft(page);
    verdict('A3', 'brak sieci przed ostatnią serią i zakończenie offline', d && d.state.status === 'completed' && /urządzeniu/.test(notes) && s.length === 1 && s[0].status === 'completed' && doneCount(s[0]) === 6 && !d2,
      JSON.stringify({ draftStatus: d && d.state.status, server: s.map((x) => [x.status, doneCount(x)]), draftAfter: !!d2 }));
  });
  await run('A4', 'dwa treningi z rzędu bez sieci (drugi start przy niewysłanym pierwszym)', async (ctx, page) => {
    await boot(page); await goOffline(ctx, page, true);
    await start(page, 0); for (const r of [10, 10, 10]) await saveSet(page, r); await finish(page);
    await start(page, 1); await saveSet(page, 8);
    await goOffline(ctx, page, false); await page.evaluate(() => { if (window._cw) cwQueuePersist(window._cw, 'in_progress'); return cwFlushLocal(); }); await settle(page);
    const s = await sessions(page);
    const d1 = s.find((x) => Number(x.dayIdx) === 0); const d2 = s.find((x) => Number(x.dayIdx) === 1);
    verdict('A4', 'dwa treningi z rzędu bez sieci (drugi start przy niewysłanym pierwszym)', !!d1 && ['completed', 'partial'].includes(d1.status) && doneCount(d1) === 3 && !!d2 && doneCount(d2) === 1,
      JSON.stringify(s.map((x) => ['dzień ' + x.dayIdx, x.status, doneCount(x)])));
  });
  await run('A6', 'powrót do odłożonego treningu bez sieci (ta sama sesja, bez duplikatu)', async (ctx, page) => {
    await boot(page); await goOffline(ctx, page, true);
    await start(page, 0); await saveSet(page, 10); await saveSet(page, 9);
    const id1 = await page.evaluate(() => window._cw.sessionId);
    await page.evaluate(() => cwClose(true)); await start(page, 1); await saveSet(page, 8);
    await page.evaluate(() => cwClose(true)); await start(page, 0);
    const back = await page.evaluate(() => ({ id: window._cw.sessionId, done: window._cw.exercises[0].sets.filter((s) => s.done).length }));
    await saveSet(page, 7);
    await goOffline(ctx, page, false); await page.evaluate(() => cwFlushLocal()); await settle(page);
    const s = await sessions(page);
    const d1 = s.filter((x) => Number(x.dayIdx) === 0); const d2 = s.filter((x) => Number(x.dayIdx) === 1);
    verdict('A6', 'powrót do odłożonego treningu bez sieci (ta sama sesja, bez duplikatu)', back.id === id1 && back.done === 2 && d1.length === 1 && doneCount(d1[0]) === 3 && d2.length === 1 && doneCount(d2[0]) === 1,
      JSON.stringify({ sameSession: back.id === id1, restored: back.done, day1: d1.map(doneCount), day2: d2.map(doneCount) }));
  });
  await run('A5', 'sieć niestabilna (naprzemienne awarie zapisu)', async (ctx, page) => {
    await boot(page); await start(page, 0);
    for (let i = 0; i < 6; i++) { await page.evaluate((f) => { window.__fail = f ? 'network' : null; }, i % 2 === 0); await saveSet(page, 10 - i); }
    await page.evaluate(() => { window.__fail = null; cwQueuePersist(window._cw, 'in_progress'); }); await settle(page);
    const s = await sessions(page); const sync = await page.evaluate(() => window._cw.syncState);
    verdict('A5', 'sieć niestabilna (naprzemienne awarie zapisu)', s.length === 1 && doneCount(s[0]) === 6 && sync === 'synced', JSON.stringify({ server: s.map(doneCount), sync }));
  });

  /* ---------- B. Przerwania ---------- */
  await run('B1', 'ponowne otwarcie bez sieci w trakcie treningu (cel przywrócenia ≤ 3 s)', async (ctx, page) => {
    await boot(page); await page.waitForTimeout(1500); // service worker zapisuje powłokę aplikacji
    await goOffline(ctx, page, true); await start(page, 0);
    await saveSet(page, 10); await saveSet(page, 11);
    await page.close();
    const p2 = await newPage(ctx, errors);
    const t0 = Date.now();
    await boot(p2, { keepStorage: true });                // strona z pamięci service workera, sieć dalej odcięta
    const t1 = Date.now(); await start(p2, 0);
    const st = await p2.evaluate(() => ({ done: window._cw.exercises[0].sets.filter((s) => s.done).map((s) => s.reps), sync: window._cw.syncState }));
    const t2 = Date.now();
    const srv = await sessions(p2); const onSrv = srv.length ? doneCount(srv[0]) : 0;
    const online = await p2.evaluate(() => navigator.onLine);
    // Status ma odpowiadać rzeczywistości: „synced” tylko gdy atrapa serwera naprawdę ma obie serie.
    const truthful = st.sync === 'synced' ? onSrv === 2 : onSrv < 2;
    verdict('B1', 'ponowne otwarcie bez sieci w trakcie treningu (cel przywrócenia ≤ 3 s)', st.done.join(',') === '10,11' && truthful && (t2 - t1) <= 3000,
      JSON.stringify({ restored: st.done, sync: st.sync, serverSets: onSrv, navigatorOnLine: online, restoreMs: t2 - t1, openPlusRestoreMs: t2 - t0 }));
  });
  await run('B2', 'zamknięcie karty i ponowne otwarcie', async (ctx, page) => {
    await boot(page); await goOffline(ctx, page, true); await start(page, 0); await saveSet(page, 10); await saveSet(page, 9); await saveSet(page, 8);
    await page.close(); const p2 = await newPage(ctx, errors);
    await boot(p2, { keepStorage: true }); await goOffline(ctx, p2, false);
    await p2.evaluate(() => cwFlushLocal()); await p2.waitForTimeout(300); await start(p2, 0);
    const st = await localDone(p2); const s = await sessions(p2);
    verdict('B2', 'zamknięcie karty i ponowne otwarcie', st === 3 && s.length === 1 && doneCount(s[0]) === 3, JSON.stringify({ local: st, server: s.map(doneCount) }));
  });
  await run('B3', 'blokada telefonu (strona ukryta) i powrót', async (ctx, page) => {
    await boot(page); await start(page, 0); await goOffline(ctx, page, true); await saveSet(page, 10);
    await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
    const d = await draft(page);
    await ctx.setOffline(false);
    await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); });
    await settle(page); const s = await sessions(page);
    verdict('B3', 'blokada telefonu (strona ukryta) i powrót — zdarzenie symulowane', d && d.state.exercises[0].sets[0].done && s.length === 1 && doneCount(s[0]) === 1, JSON.stringify({ draft: !!d, server: s.map(doneCount) }));
  });
  await run('B4', 'przejście do innej aplikacji (pagehide) bez sieci i powrót z siecią', async (ctx, page) => {
    await boot(page); await start(page, 0); await goOffline(ctx, page, true); await saveSet(page, 10); await saveSet(page, 9);
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    const d = await draft(page);
    await goOffline(ctx, page, false); await settle(page); const s = await sessions(page);
    verdict('B4', 'przejście do innej aplikacji (pagehide) bez sieci i powrót z siecią', d && d.state.exercises[0].sets.filter((x) => x.done).length === 2 && s.length === 1 && doneCount(s[0]) === 2, JSON.stringify(s.map(doneCount)));
  });
  rec('B5', 'niski poziom baterii / ubicie przez system', 'NOT_RUN', 'brak takiego zdarzenia w Chromium bez telefonu; ubicie procesu pokrywa B1/B2 (zapis lokalny przed każdą próbą sieci)');

  /* ---------- C. Podwójne akcje ---------- */
  await run('C1', 'podwójne dotknięcie „Zapisz serię”', async (ctx, page) => {
    await boot(page); await start(page, 0);
    await page.evaluate(() => { window._cw._tapLockUntil = 0; cwRender(); });
    const btn = '.cs-ex-foot [data-cs-primary="save"]';
    await page.waitForSelector(btn);
    await page.fill('input[aria-label^="Seria"][aria-label$="powtórzenia"]:not([disabled])', '10');
    await page.dblclick(btn); await settle(page);
    const local = await localDone(page); const s = await sessions(page);
    verdict('C1', 'podwójne dotknięcie „Zapisz serię”', local === 1 && s.length === 1 && doneCount(s[0]) === 1, JSON.stringify({ local, server: s.map(doneCount) }));
  });
  await run('C2', 'ponowna wysyłka po powrocie sieci (online ×3 + flush)', async (ctx, page) => {
    await boot(page); await goOffline(ctx, page, true); await start(page, 0); await saveSet(page, 10); await saveSet(page, 9);
    await ctx.setOffline(false);
    await page.evaluate(() => { for (let i = 0; i < 3; i++) window.dispatchEvent(new Event('online')); cwFlushLocal(); });
    await settle(page); await page.waitForTimeout(300);
    const s = await sessions(page);
    verdict('C2', 'ponowna wysyłka po powrocie sieci (online ×3 + flush)', s.length === 1 && doneCount(s[0]) === 2, JSON.stringify(s.map(doneCount)));
  });
  await run('C3', 'cofnięcie i ponowny zapis serii', async (ctx, page) => {
    await boot(page); await start(page, 0); await saveSet(page, 10); await saveSet(page, 9);
    await page.evaluate(() => cwUndoLastSet()); await settle(page);
    const mid = await sessions(page);
    await unlock(page); await saveSet(page, 7); await settle(page);
    const s = await sessions(page); const reps = s[0] && s[0].exercises[0].sets.map((x) => x.reps);
    verdict('C3', 'cofnięcie i ponowny zapis serii', doneCount(mid[0]) === 1 && s.length === 1 && doneCount(s[0]) === 2 && String(reps) === '10,7', JSON.stringify({ afterUndo: doneCount(mid[0]), reps }));
  });
  await run('C4', 'poprawka zapisanej serii', async (ctx, page) => {
    await boot(page); await start(page, 0); await saveSet(page, 10, 20); await settle(page);
    await page.evaluate(() => { const cw = window._cw; cw.exIdx = 0; cw.phase = 'exercise'; cwPickSet(0); cw.exercises[0].sets[0].reps = '11'; cwEditSave(); });
    await settle(page); const s = await sessions(page);
    verdict('C4', 'poprawka zapisanej serii', s.length === 1 && doneCount(s[0]) === 1 && String(s[0].exercises[0].sets[0].reps) === '11', JSON.stringify(s.map((x) => x.exercises[0].sets)));
  });

  /* ---------- D. Dwa urządzenia ---------- */
  rec('D1', 'klientka i trener zapisują tę samą sesję', 'NOT_RUN', 'Trening Live trenera zapisuje własny dokument sesji (source trener/sala), nie dokument klientki — brak wspólnego zapisu do porównania w tym środowisku');
  async function twoDevices(id, name, staleOnly) {
    if(!selected(id))return;
    let A, B;
    try {
      A = await fresh(); B = await fresh();
      await boot(A.page); await start(A.page, 0); await saveSet(A.page, 10); await settle(A.page);     // serwer: 1 seria
      if (!staleOnly) { await goOffline(A.ctx, A.page, true); await saveSet(A.page, 9); }                 // A offline: seria 2
      const srv1 = await A.page.evaluate(() => window.__server());
      await boot(B.page, { server: srv1 }); await start(B.page, 0);                                     // B wznawia z bazy
      const bRestored = await localDone(B.page);
      await saveSet(B.page, 8); await saveSet(B.page, 8); await saveSet(B.page, 8); await settle(B.page);
      const srvB = await B.page.evaluate(() => window.__server());
      // wspólna „baza”: A widzi dokument zapisany przez B
      await A.page.evaluate((s) => localStorage.setItem('__fakeFs', JSON.stringify(s)), srvB);
      if (!staleOnly) await goOffline(A.ctx, A.page, false); else await A.page.evaluate(() => cwQueuePersist(window._cw, 'in_progress'));
      await settle(A.page);
      const s = await A.page.evaluate(() => Object.values(window.__server()).filter((x) => x.source === 'client'));
      const bSets = doneCount(Object.values(srvB).find((x) => x.source === 'client'));
      const final = s.length ? doneCount(s[0]) : 0;
      const local=await A.page.evaluate(()=>({done:window._cw.exercises.reduce((n,e)=>n+e.sets.filter(s=>s.done).length,0),conflict:!!window._cw.syncConflict,txt:cwSyncStateText(window._cw),draft:JSON.parse(localStorage.getItem(cwDraftKey())||'null')}));
      const sameServer=s.length===1&&JSON.stringify(s[0].exercises)===JSON.stringify(Object.values(srvB).find(x=>x.source==='client').exercises);
      // D2: różne wyniki tej samej serii wymagają decyzji człowieka; obie wersje zostają nietknięte.
      // D3: samo odświeżenie starego stanu nie może cofnąć bazy; stary telefon wczytuje nowe serie.
      const panel=staleOnly?'':await A.page.evaluate(()=>{const e=document.querySelector('[data-cw-w03-conflict]');return e?e.textContent:'';});
      const preserved=staleOnly?local.done===bSets&&!local.conflict:local.conflict&&local.done===2&&local.draft?.state?.exercises[0].sets[1].reps==='9'&&/Inne urządzenie/.test(local.txt)&&panel.includes('20 kg × 9')&&panel.includes(String(Object.values(srvB).find(x=>x.source==='client').exercises[0].sets[1].kg)+' kg × 8');
      verdict(id,name,sameServer&&final===bSets&&preserved,JSON.stringify({bRestored,serwerPoB:bSets,serwerPoA:final,localDone:local.done,conflict:local.conflict,txt:local.txt}));
      if(!staleOnly&&process.env.W03_SHOT_DIR){await A.page.evaluate(()=>{const d=document.querySelector('[data-cw-w03-conflict] details');if(d)d.open=true;});await A.page.screenshot({path:require('node:path').join(process.env.W03_SHOT_DIR,'W03-konflikt.png')});}
    } catch (e) { rec(id, name, 'FAIL', 'wyjątek testu: ' + String(e.message || e).slice(0, 200)); }
    finally { if (A) await A.ctx.close().catch(() => {}); if (B) await B.ctx.close().catch(() => {}); }
  }
  await twoDevices('D2', 'dwa telefony klientki: A offline, B dopisuje serie, A wysyła później', false);
  await twoDevices('D3', 'stara sesja na drugim urządzeniu wysyła starszy stan', true);
  if(selected('D4')){
    let A,B;try{
      A=await fresh();B=await fresh();await boot(A.page);await start(A.page,0);await saveSet(A.page,10,20);await settle(A.page);
      await goOffline(A.ctx,A.page,true);await saveSet(A.page,9,20);
      const base=await A.page.evaluate(()=>window.__server());await boot(B.page,{server:base});await start(B.page,0);
      await B.page.evaluate(()=>{window._cw.exIdx=1;window._cw.phase='exercise';cwRender();});await saveSet(B.page,7,18);await settle(B.page);
      const fromB=await B.page.evaluate(()=>window.__server());await A.page.evaluate(s=>localStorage.setItem('__fakeFs',JSON.stringify(s)),fromB);
      await goOffline(A.ctx,A.page,false);await settle(A.page);
      const sr=await sessions(A.page),local=await localDone(A.page),conflict=await A.page.evaluate(()=>!!window._cw.syncConflict);
      const values=sr[0]?.exercises.map(e=>e.sets.map(s=>s.reps));
      verdict('D4','różne serie z dwóch telefonów są scalone bez duplikatów',sr.length===1&&JSON.stringify(values)===JSON.stringify([['10','9'],['7']])&&local===3&&!conflict,JSON.stringify({values,local,conflict}));
    }catch(e){rec('D4','różne serie','FAIL',String(e));}finally{if(A)await A.ctx.close();if(B)await B.ctx.close();}
  }
  await run('D5','starszy zapis nie cofa zakończonego treningu',async(ctx,page)=>{
    await boot(page);await start(page,0);await saveSet(page,10,20);await settle(page);
    await page.evaluate(()=>{const s=window.__server();const k=Object.keys(s).find(k=>k.startsWith('sessions/'));s[k].status='completed';s[k].completedAt=new Date().toISOString();localStorage.setItem('__fakeFs',JSON.stringify(s));});
    await page.evaluate(()=>cwQueuePersist(window._cw,'in_progress'));await settle(page);
    const sr=await sessions(page);const local=await page.evaluate(()=>({status:window._cw.status,conflict:!!window._cw.syncConflict}));
    verdict('D5','zakończony rekord pozostaje zakończony',sr.length===1&&sr[0].status==='completed'&&local.status==='completed'&&!local.conflict,JSON.stringify({remote:sr[0]?.status,local}));
  });


  /* ---------- E. Długie i nietypowe ---------- */
  await run('E1', 'trening 40 serii z przerwami sieci co 10 serii', async (ctx, page) => {
    await boot(page, { days: ['long'] }); await start(page, 0);
    for (let i = 0; i < 40; i++) { if (i % 10 === 5) await goOffline(ctx, page, true); if (i % 10 === 9) await goOffline(ctx, page, false); await saveSet(page, 10); }
    await goOffline(ctx, page, false); await settle(page); await finish(page); await page.evaluate(() => cwFlushLocal()); await page.waitForTimeout(400);
    const s = await sessions(page);
    verdict('E1', 'trening 40 serii z przerwami sieci co 10 serii', s.length === 1 && doneCount(s[0]) === 40 && s[0].status === 'completed', JSON.stringify(s.map((x) => [x.status, doneCount(x)])));
  });
  await run('E2', 'pominięcie ćwiczenia w trakcie i powrót do niego', async (ctx, page) => {
    await boot(page); await start(page, 0); await saveSet(page, 10);
    await page.evaluate(() => { window._cw.exIdx = 0; if (typeof cwSkipEx === 'function') cwSkipEx('Sprzęt zajęty'); });
    await settle(page);
    await page.evaluate(() => { if (typeof cwUnskipEx === 'function') cwUnskipEx(0); window._cw.exIdx = 0; window._cw.phase = 'exercise'; });
    await unlock(page); await saveSet(page, 9); await settle(page);
    const s = await sessions(page);
    verdict('E2', 'pominięcie ćwiczenia w trakcie i powrót do niego', s.length === 1 && doneCount(s[0]) === 2, JSON.stringify(s.map((x) => x.exercises.map((e) => [e.skipped, e.sets.length]))));
  });
  rec('E3', 'aktualizacja aplikacji (service worker) w trakcie treningu', 'NOT_RUN', 'atrapa nie rejestruje service workera; zapis serii nie zależy od SW (localStorage + Firestore) — wymaga testu na urządzeniu');

  /* ---------- F. W02: brak miejsca, wyścig wysyłki z wznowieniem, trwała odmowa (dane syntetyczne) ---------- */
  const PARKED = 'progress-live-client-workout-parked-v1:';
  await run('F1', 'brak miejsca w telefonie: start innego dnia nie nadpisuje niewysłanego treningu', async (ctx, page) => {
    await boot(page); await goOffline(ctx, page, true);
    await start(page, 0); await saveSet(page, 10); await saveSet(page, 9);
    const id1 = await page.evaluate(() => window._cw.sessionId);
    await page.evaluate((pre) => { const orig = Storage.prototype.setItem; window.__origSet = orig;
      Storage.prototype.setItem = function (k, v) { if (String(k).indexOf(pre) === 0) { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } return orig.call(this, k, v); }; }, PARKED);
    await page.evaluate(() => cwClose(true)); await start(page, 1);
    const after = await page.evaluate(() => { const d = cwReadLocal(); return { cur: window._cw && window._cw.sessionId, draftId: d && d.state && d.state.sessionId,
      draftDone: d && d.state ? d.state.exercises.reduce((a, e) => a + e.sets.filter((x) => x.done).length, 0) : -1, note: window._notes.join(' | ') }; });
    await page.evaluate(() => { Storage.prototype.setItem = window.__origSet; });
    await goOffline(ctx, page, false); await page.evaluate(() => cwFlushLocal()); await settle(page);
    const s = await sessions(page); const d1 = s.filter((x) => Number(x.dayIdx) === 0); const d2 = s.filter((x) => Number(x.dayIdx) === 1);
    verdict('F1', 'brak miejsca w telefonie: start innego dnia nie nadpisuje niewysłanego treningu',
      after.draftId === id1 && after.draftDone === 2 && /brakuje miejsca/.test(after.note) && d1.length === 1 && doneCount(d1[0]) === 2 && d2.length === 0,
      JSON.stringify({ draftJestDzien1: after.draftId === id1, draftDone: after.draftDone, komunikat: /brakuje miejsca/.test(after.note), day1: d1.map(doneCount), day2: d2.length }));
  });
  await run('F2', 'wznowienie odłożonego treningu w trakcie jego wysyłki (spóźniony zapis nie nadpisuje nowszych serii)', async (ctx, page) => {
    await boot(page); await goOffline(ctx, page, true);
    await start(page, 0); await saveSet(page, 10); await saveSet(page, 9);
    await page.evaluate(() => cwClose(true)); await start(page, 1); await saveSet(page, 8); await page.evaluate(() => cwClose(true));
    await page.evaluate(() => { window.__delay = 900; });
    await ctx.setOffline(false);
    await page.evaluate(() => { window.dispatchEvent(new Event('online')); cwFlushLocal(); });
    await page.waitForTimeout(150);
    await start(page, 0); await saveSet(page, 7);
    await page.waitForTimeout(3500); await settle(page); await page.evaluate(() => { window.__delay = 0; }); await page.waitForTimeout(500);
    const s = await sessions(page); const d1 = s.filter((x) => Number(x.dayIdx) === 0); const d2 = s.filter((x) => Number(x.dayIdx) === 1);
    const local = await localDone(page);
    verdict('F2', 'wznowienie odłożonego treningu w trakcie jego wysyłki (spóźniony zapis nie nadpisuje nowszych serii)',
      local === 3 && d1.length === 1 && doneCount(d1[0]) === 3 && d2.length === 1 && doneCount(d2[0]) === 1,
      JSON.stringify({ local, day1: d1.map(doneCount), day2: d2.map(doneCount) }));
  });
  await run('F2b', 'wolny pierwszy zapis odłożonego treningu + wznowienie: serwer kończy z nowszym stanem', async (ctx, page) => {
    await boot(page); await goOffline(ctx, page, true);
    await start(page, 0); await saveSet(page, 10); await saveSet(page, 9);
    await page.evaluate(() => cwClose(true)); await start(page, 1); await saveSet(page, 8); await page.evaluate(() => cwClose(true));
    await page.evaluate(() => { window.__delayOnce = 1500; });
    await ctx.setOffline(false);
    await page.evaluate(() => { cwFlushParked(); });
    await page.waitForTimeout(100);
    await start(page, 0); await saveSet(page, 7);
    await page.waitForTimeout(2500); await settle(page);
    const s = await sessions(page); const d1 = s.filter((x) => Number(x.dayIdx) === 0);
    verdict('F2b', 'wolny pierwszy zapis odłożonego treningu + wznowienie: serwer kończy z nowszym stanem',
      d1.length === 1 && doneCount(d1[0]) === 3, JSON.stringify({ day1: d1.map(doneCount), local: await localDone(page) }));
  });
  await run('F3', 'trwała odmowa zapisu: uczciwy status, dane w telefonie, po naprawie wysyłka', async (ctx, page) => {
    await boot(page); await start(page, 0);
    await page.evaluate(() => { window.__fail = 'denied'; }); await saveSet(page, 10); await settle(page);
    const a = await page.evaluate(() => { const d = cwReadLocal(); return { denied: !!window._cw.syncDenied, txt: cwSyncStateText(window._cw),
      localDone: d && d.state ? d.state.exercises.reduce((x, e) => x + e.sets.filter((q) => q.done).length, 0) : -1 }; });
    await page.evaluate(() => { window.__fail = null; }); await saveSet(page, 9); await settle(page);
    const b = await page.evaluate(() => ({ denied: !!window._cw.syncDenied, sync: window._cw.syncState }));
    const s = await sessions(page);
    verdict('F3', 'trwała odmowa zapisu: uczciwy status, dane w telefonie, po naprawie wysyłka',
      a.denied && /Serwer nie przyjął/.test(a.txt) && !/wyśle się samo|dostał/.test(a.txt) && a.localDone === 1 && !b.denied && b.sync === 'synced' && s.length === 1 && doneCount(s[0]) === 2,
      JSON.stringify({ a, b, server: s.map(doneCount) }));
  });
  await run('F4', 'odmowa serwera + brak miejsca w telefonie: pierwszeństwo ma „Nie potwierdzono zapisu”', async (ctx, page) => {
    await boot(page); await start(page, 0); await saveSet(page, 10); await settle(page);
    const r = await page.evaluate(() => { const orig = Storage.prototype.setItem; Storage.prototype.setItem = function () { throw new Error('QuotaExceededError'); };
      const cw = { ...window._cw, syncDenied: true }; const ok = cwWriteLocal(cw); Storage.prototype.setItem = orig; return { ok, sync: cw.syncState, txt: cwSyncStateText(cw) }; });
    verdict('F4', 'odmowa serwera + brak miejsca w telefonie: pierwszeństwo ma „Nie potwierdzono zapisu”', r.ok === false && r.sync === 'error' && /Nie potwierdzono zapisu/.test(r.txt), JSON.stringify(r));
  });
  await run('F5', 'trwała odmowa dla odłożonego treningu: zostaje odłożony, wysyła się po naprawie', async (ctx, page) => {
    await boot(page); await goOffline(ctx, page, true);
    await start(page, 0); await saveSet(page, 10); await saveSet(page, 9);
    await page.evaluate(() => cwClose(true)); await start(page, 1); await saveSet(page, 8);
    await page.evaluate(() => { window.__fail = 'denied'; });
    await goOffline(ctx, page, false); await page.evaluate(() => cwFlushParked()); await settle(page);
    const parkedAfterDeny = await page.evaluate(() => cwParkedList().length);
    await page.evaluate(() => { window.__fail = null; }); await page.evaluate(() => cwFlushParked()); await settle(page);
    const parkedAfterFix = await page.evaluate(() => cwParkedList().length);
    const s = await sessions(page); const d1 = s.filter((x) => Number(x.dayIdx) === 0);
    verdict('F5', 'trwała odmowa dla odłożonego treningu: zostaje odłożony, wysyła się po naprawie',
      parkedAfterDeny === 1 && parkedAfterFix === 0 && d1.length === 1 && doneCount(d1[0]) === 2, JSON.stringify({ parkedAfterDeny, parkedAfterFix, day1: d1.map(doneCount) }));
  });
  await run('F6', 'ekran po treningu przy odmowie: bez obietnicy wysyłki i bez „trener dostał”', async (ctx, page) => {
    await boot(page); await start(page, 0);
    await page.evaluate(() => { window.__fail = 'denied'; }); await saveSet(page, 10); await finish(page);
    const r = await page.evaluate(() => { const el = document.querySelector('[data-cs-done-sync]'); return { denied: !!(window._cwDone && window._cwDone.denied),
      sync: el ? el.textContent : '', notes: window._notes.join(' | ') }; });
    verdict('F6', 'ekran po treningu przy odmowie: bez obietnicy wysyłki i bez „trener dostał”',
      r.denied && /Serwer nie przyjął/.test(r.sync) && !/Wyślemy go sami/.test(r.sync) && !/Trener dostał/.test(r.notes), JSON.stringify(r));
  });

  await run('F7', 'odłożony trening zakończony sam po ostatniej serii: trener dostaje jedną informację', async (ctx, page) => {
    await boot(page); await page.evaluate(() => { window.__tn = []; window.csTrainerNotice = async (t, id) => { window.__tn.push(id); return 'sent'; }; });
    await goOffline(ctx, page, true); await start(page, 0);
    for (let i = 0; i < 6; i++) await saveSet(page, 10);
    await page.evaluate(() => { if (window._cw.status === 'in_progress') cwAutoComplete(window._cw); }); await settle(page);
    const a = await page.evaluate(() => ({ id: window._cw.sessionId, auto: !!window._cw.autoDone, st: window._cw.status }));
    await page.evaluate(() => cwClose(true)); await start(page, 1); await saveSet(page, 8);
    const parked = await page.evaluate(() => cwParkedList().length);
    await goOffline(ctx, page, false); await settle(page); await page.evaluate(() => cwFlushParked()); await settle(page);
    const s = await sessions(page); const n = await page.evaluate((id) => window.__tn.filter((x) => x === id).length, a.id);
    const d1 = s.find((x) => x.id === a.id);
    verdict('F7', 'odłożony trening zakończony sam po ostatniej serii: trener dostaje jedną informację', a.auto && a.st === 'completed' && parked === 1 && !!d1 && d1.status === 'completed' && doneCount(d1) === 6 && n === 1, JSON.stringify({ a, parked, server: s.map((x) => [x.status, doneCount(x)]), n }));
  });

  /* ---------- Status zawsze zgodny z prawdą ---------- */
  await run('S1', 'status: offline / błąd zapisu / po synchronizacji', async (ctx, page) => {
    await boot(page); await start(page, 0);
    await goOffline(ctx, page, true); await saveSet(page, 10);
    const t1 = await page.evaluate(() => cwSyncStateText(window._cw));
    await goOffline(ctx, page, false); await settle(page);
    const t2 = await page.evaluate(() => cwSyncStateText(window._cw));
    await page.evaluate(() => { window.__fail = 'write'; }); await saveSet(page, 9); await settle(page);
    const t3 = await page.evaluate(() => cwSyncStateText(window._cw));
    verdict('S1', 'status: offline / błąd zapisu / po synchronizacji', /oczekuje/.test(t1) && /Zsynchronizowano/.test(t2) && !/Zsynchronizowano/.test(t3), JSON.stringify([t1, t2, t3]));
  });

  await browser.close();
  const real = errors.filter((e) => !/firebase|gstatic|Failed to fetch|NetworkError|ERR_INTERNET_DISCONNECTED/i.test(e));
  rec('JS', 'brak błędów JavaScript na stronie', real.length ? 'FAIL' : 'PASS', real.slice(0, 3).join(' | '));
  const count = (st) => results.filter((r) => r.status === st).length;
  console.log('\nPODSUMOWANIE: PASS ' + count('PASS') + ' · FAIL ' + count('FAIL') + ' · KNOWN_LIMIT ' + count('KNOWN_LIMIT') + ' · NOT_RUN ' + count('NOT_RUN'));
  if (process.env.P0_JSON) require('fs').writeFileSync(process.env.P0_JSON, JSON.stringify(results, null, 1));
  const strict = !!process.env.P0_STRICT;
  if (count('FAIL') || (strict && count('KNOWN_LIMIT'))) process.exit(1);
})();
