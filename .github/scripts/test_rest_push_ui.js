#!/usr/bin/env node
'use strict';
/**
 * Koniec przerwy na zablokowanym telefonie (client-rest-push.js + service worker), Chromium, atrapa Firestore:
 *  - schowanie aplikacji w trakcie przerwy zapisuje restPushes/rp_<clientId> z końcem przerwy i nazwą ćwiczenia;
 *  - powrót do aplikacji usuwa dokument (powiadomienia nie będzie);
 *  - bez przerwy, bez włączonych powiadomień, bez działającego serwera albo po wyłączeniu opcji — nic się nie zapisuje;
 *  - przełącznik na ekranie Powiadomienia tylko wtedy, gdy push klienta działa;
 *  - service worker: dotknięcie „Koniec przerwy” tylko przywraca aplikację (bez przeładowania treningu).
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const PORT = process.env.LAYOUT_PORT || '8080';
const URL = 'http://localhost:' + PORT + '/index.html?today=d&nocache=restpush';

(async () => {
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'pl-PL', serviceWorkers: 'block' });
    const page = await ctx.newPage(); page.setDefaultTimeout(15000);
    const errors = []; page.on('pageerror', (e) => errors.push(e.message));
    page.on('dialog', (d) => d.dismiss().catch(() => {}));
    await page.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
    await page.route(/^https?:\/\/(?!localhost)/, (r) => r.fulfill({ body: '', contentType: 'text/plain' }));
    await page.addInitScript(() => {
      try { localStorage.setItem('pl_swipe_hint_v1', '1'); } catch (e) {}
      try { Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak() {}, cancel() {}, getVoices: () => [], addEventListener() {} } }); } catch (e) {}
      window.__vis = 'visible';
      Object.defineProperty(Document.prototype, 'visibilityState', { configurable: true, get: () => window.__vis });
      Object.defineProperty(Document.prototype, 'hidden', { configurable: true, get: () => window.__vis === 'hidden' });
      try { Object.defineProperty(Notification, 'permission', { configurable: true, get: () => 'granted' }); } catch (e) {}
    });
    await page.goto(URL, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(400);
    await page.evaluate(() => {
      window._uid = 'rp-client'; window._trainerId = 'rp-trainer'; window._clientId = 'c1'; window._clientAppMode = true;
      window.tenantSessionGeneration = 1; window._tenantDataReady = true; window._db = { fixture: 'rp' };
      window.__w = []; window.__d = [];
      window._doc = (_db, col, id) => ({ col, id });
      window._setDoc = async (ref, data) => { window.__w.push([ref.col, ref.id, JSON.parse(JSON.stringify(data))]); };
      window._del = async (ref) => { window.__d.push([ref.col, ref.id]); };
      window._getDoc = async () => ({ exists: () => false, data: () => null });
      window.persistById = async (_c, o) => o;
      const today = todayYmd();
      window.CL = [{ id: 'c1', trainerId: 'rp-trainer', name: 'Ania', status: 'active', preferredWeekdays: [new Date().getDay()] }];
      window.PL = [{ id: 'p1', clientId: 'c1', trainerId: 'rp-trainer', name: 'Plan', weekKeys: ['w1'], currentWeek: 'w1', startDate: today,
        days: [{ day: 'Dzień A', exercises: [{ name: 'Przysiad Goblet', sets: '3', reps: '10', kg: '12', rest: '90s' }, { name: 'Wiosłowanie hantlą', sets: '2', reps: '10', kg: '14', rest: '60s' }] }] }];
      window.SE = []; window.TASKS = []; window.PACKAGES = []; window.METRIC_ENTRIES = [];
      window.SETTINGS = { profile: { name: 'Piotr' }, brand: {}, clientApp: { visibleSections: {} }, contact: {} };
      window.COMMS.status = { lastRunAt: new Date().toISOString(), live: true, channels: { push: { mode: 'live' }, whatsapp: { mode: 'off' } } };
      window.COMMS.prefs.c1 = { channel: 'push', push: { subscribed: true, device: 'iPhone' } };
      enterClientLiveShell();
    });
    const hide = () => page.evaluate(() => { window.__vis = 'hidden'; document.dispatchEvent(new Event('visibilitychange')); });
    const show = () => page.evaluate(() => { window.__vis = 'visible'; document.dispatchEvent(new Event('visibilitychange')); });
    const writes = () => page.evaluate(() => window.__w.filter((x) => x[0] === 'restPushes'));
    const dels = () => page.evaluate(() => window.__d.filter((x) => x[0] === 'restPushes'));

    // Powiadomienia: przełącznik widoczny przy działającym push
    await page.evaluate(() => setClientLiveScreen('notify'));
    await page.waitForSelector('[data-crp-row]');
    ok('Powiadomienia: „Koniec przerwy, gdy telefon jest zablokowany” (domyślnie włączone)', await page.evaluate(() => { const i = document.querySelector('[data-crp-toggle]'); return !!i && i.checked && /Koniec przerwy/.test(document.querySelector('[data-crp-row]').textContent); }));
    ok('Powiadomienia: wiersz ≥ 44 px', await page.evaluate(() => document.querySelector('[data-crp-row]').getBoundingClientRect().height >= 44));

    // Trening → zapis serii → przerwa
    await page.evaluate(() => setClientLiveScreen('home'));
    await page.waitForSelector('.cs-today');
    await page.tap('.cs-today .cs-btn-primary'); await page.waitForTimeout(400);
    await page.evaluate(() => { if (window._cw && window._cw.phase === 'warmup') cwBegin(); });
    await page.waitForSelector('.cs-ex-a [data-cs-field="kg"]');
    await hide(); await page.waitForTimeout(100);
    ok('bez przerwy: schowanie aplikacji nic nie zapisuje', (await writes()).length === 0);
    await show();
    await page.tap('[data-cs-primary="save"]'); await page.waitForTimeout(500);
    const restEnds = await page.evaluate(() => window._cw.restEndsAt);
    ok('przerwa trwa', restEnds > Date.now() + 30000, String(restEnds));
    await hide(); await page.waitForTimeout(150);
    let w = await writes();
    ok('schowanie w przerwie: zapis restPushes/rp_c1', w.length === 1 && w[0][1] === 'rp_c1', JSON.stringify(w));
    ok('zapis: koniec przerwy, klient, trener, ćwiczenie; tylko dozwolone pola', w[0] && w[0][2].fireAt === new Date(restEnds).toISOString() && w[0][2].clientId === 'c1' && w[0][2].trainerId === 'rp-trainer' && w[0][2].id === 'rp_c1' && /Przysiad/.test(w[0][2].next) && Object.keys(w[0][2]).sort().join(',') === 'clientId,createdAt,fireAt,id,next,trainerId', JSON.stringify(w[0]));
    await hide(); await page.waitForTimeout(100);
    ok('drugie schowanie bez zmian: bez dodatkowego zapisu', (await writes()).length === 1);
    await show(); await page.waitForTimeout(150);
    let d = await dels();
    ok('powrót do aplikacji: dokument usunięty (bez powiadomienia)', d.length === 1 && d[0][1] === 'rp_c1', JSON.stringify(d));
    await show(); await page.waitForTimeout(100);
    ok('powrót bez zamówienia: nic do usunięcia', (await dels()).length === 1);

    // wyłączony przełącznik
    await page.evaluate(() => crpSetOn(false));
    await hide(); await page.waitForTimeout(100); await show();
    ok('opcja wyłączona: nic się nie zapisuje', (await writes()).length === 1);
    await page.evaluate(() => crpSetOn(true));
    // serwer nie działa
    await page.evaluate(() => { window.COMMS.status = null; });
    await hide(); await page.waitForTimeout(100); await show();
    ok('serwer powiadomień nie działa: nic się nie zapisuje', (await writes()).length === 1);
    // telefon niezapisany
    await page.evaluate(() => { window.COMMS.status = { lastRunAt: new Date().toISOString(), live: true, channels: { push: { mode: 'live' } } }; window.COMMS.prefs.c1.push.subscribed = false; });
    await hide(); await page.waitForTimeout(100); await show();
    ok('telefon bez powiadomień: nic się nie zapisuje', (await writes()).length === 1);
    ok('Powiadomienia bez działającego push: bez przełącznika', await page.evaluate(() => window.crpToggleHTML() === ''));
    // znowu działa → pagehide (zamknięcie karty) w przerwie też zamawia
    await page.evaluate(() => { window.COMMS.prefs.c1.push.subscribed = true; window.dispatchEvent(new Event('pagehide')); });
    await page.waitForTimeout(150);
    ok('pagehide w przerwie: zapis', (await writes()).length === 2);
    // wyjście z treningu: przerwa się kończy, nic nowego
    await show(); await page.waitForTimeout(100);
    await page.evaluate(() => cwClose(true));
    await hide(); await page.waitForTimeout(100); await show();
    ok('po wyjściu z treningu: brak zapisów', (await writes()).length === 2);
    ok('bez błędów JS', errors.length === 0, errors.join(' | '));
    await ctx.close();
  } finally { await browser.close(); }

  // Service worker: koniec przerwy tylko przywraca aplikację
  const sw = fs.readFileSync(path.join(__dirname, '../../service-worker.js'), 'utf8');
  ok('SW: powiadomienie przerwy z focusOnly', /focusOnly:d\.kind==='rest'/.test(sw));
  ok('SW: dotknięcie focusOnly = focus bez navigate', /if\(focusOnly\)return c\.focus\(\);\s*try\{await c\.navigate\(target\)/.test(sw));
  ok('SW: przerwa z wibracją i renotify', /d\.kind==='rest'\)\{options\.renotify=true/.test(sw));

  if (failed) { console.error('\n' + failed + ' FAILED'); process.exit(1); }
  console.log('\nAll rest-push checks passed');
})().catch((e) => { console.error(e); process.exit(1); });
