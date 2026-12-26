#!/usr/bin/env node
'use strict';
/**
 * Start aplikacji klienta bez internetu (client-offline.js + service-worker.js), Chromium, ATRAPA danych:
 *  - po wczytaniu danych kopia trafia do IndexedDB (bez pól prywatnych trenera, wiadomości ≤ 200);
 *  - bez sieci (navigator.onLine=false) konto i dane biorą się z kopii, bez zapytań do serwera,
 *    ekran Dzisiaj działa, pasek „Bez internetu — dane z …”, trening da się zacząć;
 *  - błąd sieci przy włączonym internecie (code unavailable) → też kopia; błąd uprawnień → bez kopii (błąd idzie dalej);
 *  - powrót sieci w trakcie treningu nie przeładowuje danych;
 *  - wylogowanie kasuje kopię;
 *  - service worker trzyma SDK Firebase (gstatic) w osobnej pamięci, której aktualizacja nie kasuje.
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const PORT = process.env.LAYOUT_PORT || '8080';
const URL = 'http://localhost:' + PORT + '/index.html?nocache=offline';

async function setup(browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'pl-PL', serviceWorkers: 'block' });
  const page = await ctx.newPage(); page.setDefaultTimeout(15000);
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => d.dismiss().catch(() => {}));
  await page.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
  await page.route(/^https?:\/\/(?!localhost)/, (r) => r.fulfill({ body: '', contentType: 'text/plain' }));
  await page.addInitScript(() => { try { localStorage.setItem('pl_swipe_hint_v1', '1'); } catch (e) {} });
  return { ctx, page, errors };
}
/** Wspólne atrapy: sesja, konto w „Firestore”, licznik zapytań. */
async function stubs(page, mode) {
  await page.evaluate((mode) => {
    window._uid = 'off-client'; window.tenantSessionGeneration = 1; window._db = { fixture: 'offline' };
    window.__reads = 0;
    window._doc = (_db, col, id) => ({ col, id });
    window._getDoc = async (ref) => {
      window.__reads++;
      if (mode === 'unavailable') { const e = new Error('Failed to get document because the client is offline.'); e.code = 'unavailable'; throw e; }
      if (mode === 'denied') { const e = new Error('Missing or insufficient permissions.'); e.code = 'permission-denied'; throw e; }
      return { exists: () => true, id: ref.id, data: () => ({ clientId: 'c1', trainerId: 'off-trainer', status: 'active' }) };
    };
  }, mode);
}
const session = () => ({ uid: 'off-client', generation: 1 });

(async () => {
  const browser = await chromium.launch();
  try {
    // 1) Dane wczytane online → kopia w telefonie.
    let { ctx, page, errors } = await setup(browser);
    await page.goto(URL, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(400);
    ok('client-offline.js wczytany i owija loadery', await page.evaluate(() => typeof window.coSave === 'function' && /coGet/.test(String(window.fetchClientAccount)) && /coRestore/.test(String(window.loadClientApp))));
    await stubs(page, 'ok');
    await page.evaluate(() => {
      window._trainerId = 'off-trainer'; window._clientId = 'c1'; window._clientAppMode = true; window._tenantDataReady = true;
      window._clientAccount = { id: 'off-client', clientId: 'c1', trainerId: 'off-trainer', status: 'active' };
      window.__signedOut = 0; window.doSignOut = () => { window.__signedOut++; };
      const today = todayYmd();
      window.CL = [{ id: 'c1', trainerId: 'off-trainer', name: 'Ania Offline', status: 'active', consents: { privacy: { version: PRIVACY_VERSION, granted: true } }, notes: 'PRYWATNA notatka trenera', psycho: 'x', preferredWeekdays: [new Date().getDay()] }];
      window.PL = [{ id: 'p1', clientId: 'c1', trainerId: 'off-trainer', name: 'Plan offline', weekKeys: ['w1'], currentWeek: 'w1', startDate: today,
        days: [{ day: 'Dzień A', exercises: [{ name: 'Przysiad Goblet', sets: '2', reps: '10', kg: '12', rest: '60s' }, { name: 'Wiosłowanie hantlą', sets: '2', reps: '10', kg: '14', rest: '60s' }] }] }];
      window.SE = []; window.TASKS = []; window.PACKAGES = []; window.METRIC_ENTRIES = [];
      MSGS.c1 = Array.from({ length: 260 }, (_, i) => ({ id: 'm' + i, clientId: 'c1', text: 'wiadomość ' + i, ts: Date.now() - (260 - i) * 1000 }));
      window.SETTINGS = { profile: { name: 'Piotr' }, brand: {}, clientApp: { visibleSections: {} }, contact: {} };
    });
    ok('coSave zapisuje kopię', await page.evaluate(() => window.coSave()));
    const snap = await page.evaluate(() => window.coGet('off-client'));
    ok('kopia: plan i karta klienta', snap && snap.data.PL.length === 1 && snap.data.CL[0].name === 'Ania Offline');
    ok('kopia: bez pól prywatnych trenera', snap && !('notes' in snap.data.CL[0]) && !('psycho' in snap.data.CL[0]));
    ok('kopia: ostatnie 200 wiadomości', snap && snap.data.MSGS.length === 200 && snap.data.MSGS[199].id === 'm259', snap && snap.data.MSGS.length);
    ok('kopia: data zapisu', snap && !isNaN(Date.parse(snap.savedAt)));
    await page.evaluate(() => window.doSignOut());
    ok('wylogowanie kasuje kopię', (await page.evaluate(() => window.coGet('off-client'))) == null && (await page.evaluate(() => window.__signedOut)) === 1);
    ok('bez błędów JS (zapis)', errors.length === 0, errors.join(' | '));
    // ponowny zapis do kolejnych scenariuszy
    await page.evaluate(() => window.coSave());
    await page.waitForTimeout(100);
    // 2) Ponowne otwarcie bez sieci (ta sama przeglądarka = ta sama IndexedDB).
    await page.goto(URL, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(400);
    await ctx.setOffline(true);
    await stubs(page, 'ok');
    const off = await page.evaluate(async (s) => {
      const acc = await window.fetchClientAccount(s.uid, s);
      const ready = await window.loadClientApp(acc, s);
      return { acc: acc && { clientId: acc.clientId, off: acc._coOffline }, ready, reads: window.__reads, mode: window._clientAppMode, cid: window._clientId, cl: (window.CL || []).length, pl: (window.PL || []).length, msgs: (MSGS.c1 || []).length };
    }, session());
    ok('bez sieci: konto z kopii, bez zapytań do serwera', off.acc && off.acc.clientId === 'c1' && off.acc.off === true && off.reads === 0, JSON.stringify(off));
    ok('bez sieci: dane z kopii', off.ready === true && off.mode === true && off.cid === 'c1' && off.cl === 1 && off.pl === 1 && off.msgs === 200, JSON.stringify(off));
    await page.waitForSelector('.cs-today');
    ok('bez sieci: ekran Dzisiaj z planem', (await page.textContent('.cs-today')).length > 0);
    const bar = await page.evaluate(() => { const b = document.getElementById('clive-offline'); return { hidden: b.hidden, text: b.textContent }; });
    ok('pasek „Bez internetu — dane z …”', !bar.hidden && /Bez internetu — dane z dziś, \d\d:\d\d/.test(bar.text), JSON.stringify(bar));
    await page.tap('.cs-today .cs-btn-primary'); await page.waitForTimeout(400);
    await page.evaluate(() => { if (window._cw && window._cw.phase === 'warmup') cwBegin(); });
    ok('bez sieci: trening się otwiera', await page.waitForSelector('.cs-ex-a [data-cs-field="kg"]').then(() => true, () => false));
    // 3) Sieć wraca w trakcie treningu → bez przeładowania.
    await ctx.setOffline(false);
    await page.waitForTimeout(1500);
    ok('powrót sieci w trakcie treningu: dane nie są przeładowane', await page.evaluate(() => !!window._clientOffline && !!document.querySelector('.cs-ex-a')));
    ok('bez błędów JS (offline)', errors.length === 0, errors.join(' | '));
    await ctx.close();

    // 4) Internet „jest”, ale serwer nie odpowiada (code unavailable) → kopia.
    ({ ctx, page, errors } = await setup(browser));
    await page.goto(URL, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(400);
    await stubs(page, 'ok');
    await page.evaluate(() => {
      window._trainerId = 'off-trainer'; window._clientId = 'c1'; window._clientAppMode = true; window._tenantDataReady = true;
      window._clientAccount = { id: 'off-client', clientId: 'c1', trainerId: 'off-trainer', status: 'active' };
      window.CL = [{ id: 'c1', trainerId: 'off-trainer', name: 'Ania', status: 'active' }]; window.PL = []; window.SE = [];
      window.SETTINGS = { profile: { name: 'Piotr' }, brand: {}, clientApp: { visibleSections: {} }, contact: {} };
      return window.coSave();
    });
    await page.goto(URL, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(400);
    await stubs(page, 'unavailable');
    const unav = await page.evaluate(async (s) => { try { const a = await window.fetchClientAccount(s.uid, s); return { ok: !!a, off: a && a._coOffline }; } catch (e) { return { err: e.code || e.message }; } }, session());
    ok('serwer niedostępny (unavailable) → konto z kopii', unav.ok && unav.off === true, JSON.stringify(unav));
    await stubs(page, 'denied');
    const den = await page.evaluate(async (s) => { try { await window.fetchClientAccount(s.uid, s); return { ok: true }; } catch (e) { return { err: e.code || e.message }; } }, session());
    ok('brak uprawnień → bez kopii, błąd idzie dalej', den.err === 'permission-denied', JSON.stringify(den));
    ok('bez błędów JS (błędy serwera)', errors.length === 0, errors.join(' | '));
    await ctx.close();
  } finally { await browser.close(); }

  // 5) Service worker: SDK Firebase w osobnej, trwałej pamięci.
  const sw = fs.readFileSync(path.join(__dirname, '../../service-worker.js'), 'utf8');
  const idx = fs.readFileSync(path.join(__dirname, '../../index.html'), 'utf8');
  const sdkUrls = [...idx.matchAll(/https:\/\/www\.gstatic\.com\/firebasejs\/([\d.]+)\/(firebase-[a-z]+\.js)/g)];
  ok('SW: wersja SDK zgodna z index.html', sdkUrls.length >= 5 && sdkUrls.every((m) => sw.includes("firebasejs/" + m[1] + "/")), sdkUrls.map((m) => m[1]).join(','));
  ok('SW: wszystkie moduły SDK w precache', sdkUrls.every((m) => sw.includes("'" + m[2] + "'")));
  // Zachowanie, nie zapis kodu: uruchamiamy obsługę `fetch` service workera z podstawioną siecią i pamięcią.
  const swSdk = async (onLine, net) => {
    const L = {}; let netCalls = 0; const url = 'https://www.gstatic.com/firebasejs/' + sdkUrls[0][1] + '/firebase-app.js';
    const cache = { match: async () => 'z-pamięci', put: async () => {} };
    const ctx = { URL: globalThis.URL, Response: { error: () => 'błąd' }, setTimeout, clearTimeout, Promise, caches: { open: async () => cache, match: async () => 'z-pamięci' },
      fetch: async () => { netCalls++; if (!net) throw new TypeError('Failed to fetch'); return 'z-sieci'; },
      self: { navigator: { onLine }, location: new globalThis.URL('http://localhost/'), registration: { scope: 'http://localhost/' }, addEventListener: (n, h) => { L[n] = h; } } };
    require('vm').runInNewContext(sw, ctx); let out = null;
    L.fetch({ request: { method: 'GET', url, mode: 'cors', headers: { get: () => null } }, respondWith: (p) => { out = p; } });
    return { res: await out, netCalls };
  };
  const s1 = await swSdk(false, false), s2 = await swSdk(true, true), s3 = await swSdk(true, false);
  ok('SW: bez internetu SDK z pamięci, przy sieci zwykłą drogą', s1.res === 'z-pamięci' && s1.netCalls === 0 && s2.res === 'z-sieci', JSON.stringify([s1, s2]));
  ok('SW: telefon „online”, ale sieć nie działa → SDK z pamięci (nie ekran logowania)', s3.res === 'z-pamięci' && s3.netCalls === 1, JSON.stringify(s3));
  ok('SW: aktualizacja nie kasuje pamięci SDK', /key\.startsWith\('progress-live-sdk-'\)&&key!==SDK_CACHE/.test(sw));
  ok('index.html: client-offline.js po 10-client-app.js', idx.indexOf('client-offline.js') > idx.indexOf('src="10-client-app.js'));

  if (failed) { console.error('\n' + failed + ' FAILED'); process.exit(1); }
  console.log('\nAll offline-start checks passed');
})().catch((e) => { console.error(e); process.exit(1); });
