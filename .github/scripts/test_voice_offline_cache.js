#!/usr/bin/env node
'use strict';
/**
 * TEST: nagrania lektora offline (audyt 20.12.2026, B5).
 *  - service-worker.js: osobna pamięć progress-live-voice-v1, nie kasowana przy aktualizacji powłoki,
 *    cache-first dla assets/voice/pv/<skrót>.mp3, Range z pamięci → 206.
 *  - client-voice.js: pvPackWarm pobiera paczkę raz na wersję, tylko w aplikacji klienta z głosem trenera,
 *    nie przy oszczędzaniu danych / połączeniu komórkowym.
 */
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const root = path.join(__dirname, '../..');
let failed = 0;
const ok = (n, c, x) => { if (!c) { console.error('FAIL ' + n + (x ? ' — ' + x : '')); failed++; } else console.log('OK   ' + n); };

// ---------- service worker ----------
const sw = fs.readFileSync(path.join(root, 'service-worker.js'), 'utf8');
const scope = 'https://teamprogress2018-droid.github.io/progress-live/';
const origin = 'https://teamprogress2018-droid.github.io';
function makeSW(netBytes) {
  const stores = new Map();
  const listeners = {};
  let netCalls = 0;
  const store = (name) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const m = stores.get(name);
    return { match: async (k) => { const v = m.get(typeof k === 'string' ? k : k.url); return v ? v.clone() : undefined; },
      put: async (k, r) => { m.set(typeof k === 'string' ? k : k.url, r); }, addAll: async () => {} };
  };
  const sandbox = {
    URL, Set, Promise, console, Response, Headers,
    self: { registration: { scope }, location: { origin }, navigator: { onLine: true }, addEventListener: (t, fn) => { listeners[t] = fn; }, skipWaiting() {}, clients: { claim: async () => {} } },
    caches: { open: async (n) => store(n), match: async () => undefined, keys: async () => [...stores.keys()], delete: async (k) => stores.delete(k) },
    fetch: async () => { netCalls++; if (!netBytes) throw new TypeError('offline'); const r = new Response(netBytes, { status: 200, headers: { 'Content-Type': 'audio/mpeg' } }); Object.defineProperty(r, 'type', { value: 'basic' }); return r; },
    setTimeout, clearTimeout
  };
  sandbox.addEventListener = sandbox.self.addEventListener;
  vm.runInNewContext(sw, sandbox);
  const fire = async (url, headers) => {
    let resp = null;
    const req = { url, method: 'GET', mode: 'no-cors', headers: new Headers(headers || {}) };
    listeners.fetch({ request: req, respondWith: (p) => { resp = p; } });
    return resp ? await resp : null;
  };
  return { sandbox, stores, listeners, fire, net: () => netCalls };
}

(async () => {
  const bytes = new Uint8Array(1000).map((_, i) => i % 256);
  const url = scope + 'assets/voice/pv/f82725bb66d67571.mp3';
  {
    const t = makeSW(bytes);
    const r1 = await t.fire(url);
    ok('SW1. pierwszy odczyt nagrania z sieci (200)', r1 && r1.status === 200 && t.net() === 1);
    ok('SW2. nagranie zapisane w progress-live-voice-v1', t.stores.get('progress-live-voice-v1') && t.stores.get('progress-live-voice-v1').has(url));
    const r2 = await t.fire(url);
    ok('SW3. drugi odczyt z pamięci, bez sieci', r2 && r2.status === 200 && t.net() === 1);
    const r3 = await t.fire(url, { range: 'bytes=0-1' });
    const b3 = r3 ? new Uint8Array(await r3.arrayBuffer()) : null;
    ok('SW4. Range z pamięci → 206 z właściwym fragmentem', r3 && r3.status === 206 && b3.length === 2 && r3.headers.get('Content-Range') === 'bytes 0-1/1000', r3 && r3.status);
    const r4 = await t.fire(url, { range: 'bytes=990-' });
    ok('SW5. Range otwarty do końca pliku', r4 && r4.status === 206 && r4.headers.get('Content-Range') === 'bytes 990-999/1000');
    // Aktualizacja powłoki: activate kasuje stare progress-live-shell-*, pamięć głosu zostaje.
    t.stores.set('progress-live-shell-v1', new Map());
    let p = null; t.listeners.activate({ waitUntil: (x) => { p = x; } }); await p;
    ok('SW6. aktualizacja kasuje starą powłokę, a nagrania zostają', !t.stores.has('progress-live-shell-v1') && t.stores.has('progress-live-voice-v1') && t.stores.get('progress-live-voice-v1').has(url));
  }
  {
    const t = makeSW(null);
    const r = await t.fire(url).catch(() => 'err');
    ok('SW7. offline bez kopii: błąd sieci (aplikacja przechodzi na syntezę mowy)', r === 'err' || r === null);
    const other = await t.fire(scope + 'assets/voice/pv/manifest.json').catch(() => 'net');
    ok('SW8. manifest nie idzie przez pamięć nagrań', !t.stores.has('progress-live-voice-v1') || !t.stores.get('progress-live-voice-v1').has(scope + 'assets/voice/pv/manifest.json'));
  }

  // ---------- client-voice.js: pvPackWarm ----------
  const cv = fs.readFileSync(path.join(root, 'client-voice.js'), 'utf8');
  function makeClient(opts) {
    const fetched = [];
    const ls = new Map();
    const W = { _clientAppMode: opts.client !== false, addEventListener() {}, localStorage: { getItem: (k) => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => ls.set(k, String(v)), removeItem: (k) => ls.delete(k) } };
    W.window = W;
    W.requestIdleCallback = (f) => f();
    const ctx = {
      window: W, localStorage: W.localStorage, console, JSON, Date, Math, Number, String, Array, Object, Promise, Set, Map, setTimeout, clearTimeout,
      caches: {}, document: { addEventListener() {}, querySelectorAll: () => [], getElementById: () => null, visibilityState: 'visible' },
      navigator: { serviceWorker: { controller: {} }, connection: opts.conn || null },
      fetch: async (u) => { fetched.push(u); return { ok: true, json: async () => ({}) }; }
    };
    ctx.globalThis = ctx;
    vm.createContext(ctx);
    vm.runInContext(cv, ctx);
    if (opts.settings) W.localStorage.setItem(Object.keys(opts.settings)[0], JSON.stringify(opts.settings[Object.keys(opts.settings)[0]]));
    return { W, fetched, ls };
  }
  const items = { 'Pięć.': 'aaaaaaaaaaaaaaa1.mp3', 'Cztery.': 'aaaaaaaaaaaaaaa2.mp3', 'Dalej.': 'aaaaaaaaaaaaaaa1.mp3', 'zły': '../x.mp3' };
  const m = { items, generatedAt: '2026-12-01' };
  const wait = () => new Promise((r) => setTimeout(r, 20));
  {
    const t = makeClient({});
    const started = t.W.pvPackWarm(m); await wait();
    const mp3 = t.fetched.filter((u) => /\.mp3$/.test(u));
    ok('CV1. paczka pobierana w tle (unikalne pliki, bez złych nazw)', started && mp3.length === 2 && mp3.every((u) => /^assets\/voice\/pv\/[a-f0-9]{15}[12]\.mp3$/.test(u)), mp3.join(','));
    ok('CV2. wersja paczki zapamiętana po udanym pobraniu', t.ls.get('pl_pv_warm_v1') === '2026-12-01');
    const again = t.W.pvPackWarm(m);
    ok('CV3. ta sama wersja nie jest pobierana drugi raz', again === false);
  }
  ok('CV4. bez trybu klienta — nic', makeClient({ client: false }).W.pvPackWarm(m) === false);
  ok('CV5. oszczędzanie danych — nic', makeClient({ conn: { saveData: true } }).W.pvPackWarm(m) === false);
  ok('CV6. połączenie komórkowe — nic', makeClient({ conn: { type: 'cellular' } }).W.pvPackWarm(m) === false);
  ok('CV7. pvLoadPack woła pvPackWarm po wczytaniu manifestu', /if\(PV\.pack\)pvPackWarm\(m\);/.test(cv));

  console.log(failed ? failed + ' FAIL' : 'Nagrania lektora offline: OK');
  process.exit(failed ? 1 : 0);
})();
