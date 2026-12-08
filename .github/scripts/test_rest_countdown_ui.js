#!/usr/bin/env node
'use strict';
/**
 * Płynne odliczanie przerwy (10-client-app.js cwStartRest + client-voice.js pvCountdown), Chromium:
 *  - każda liczba pojawia się dokładnie raz, po kolei, co ok. 1 s (bez stania 2 s i przeskoku);
 *  - +15 s w trakcie przerwy: odliczanie liczy dalej od nowego końca, bez zdublowanych tyknięć;
 *  - odliczanie głosem 5…1 przy nagraniach trenera gra z pamięci (Web Audio), od pierwszego dźwięku (bez ciszy z pliku);
 *  - bez nagrań — głos telefonu, a speechSynthesis.cancel() tylko wtedy, gdy coś mówi.
 */
const { chromium } = require('playwright');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const PORT = process.env.LAYOUT_PORT || '8080';
const URL = 'http://localhost:' + PORT + '/index.html?nocache=restcd';

/** WAV 16-bit mono 8 kHz: `silence` s ciszy, potem 0,2 s tonu. */
function wav(silence) {
  const sr = 8000, n = Math.round(sr * (silence + 0.2)), b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVE', 8); b.write('fmt ', 12); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) { const t = i / sr; b.writeInt16LE(t < silence ? 0 : Math.round(12000 * Math.sin(2 * Math.PI * 440 * t)), 44 + i * 2); }
  return b;
}

(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'pl-PL', serviceWorkers: 'block' });
    const page = await ctx.newPage(); page.setDefaultTimeout(15000);
    const errors = []; page.on('pageerror', (e) => errors.push(e.message));
    page.on('dialog', (d) => d.dismiss().catch(() => {}));
    await page.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
    await page.route(/^https?:\/\/(?!localhost)/, (r) => r.fulfill({ body: '', contentType: 'text/plain' }));
    await page.route('**/__cd/*.wav', (r) => r.fulfill({ body: wav(0.25), contentType: 'audio/wav' }));
    await page.addInitScript(() => {
      try { localStorage.setItem('pl_swipe_hint_v1', '1'); } catch (e) {}
      window.__spoken = []; window.__cancels = 0;
      const syn = { speaking: false, pending: false, speak(u) { window.__spoken.push(u.text); this.speaking = true; setTimeout(() => { this.speaking = false; try { u.onend && u.onend(); } catch (e) {} }, 300); }, cancel() { window.__cancels++; this.speaking = false; }, getVoices: () => [], addEventListener() {} };
      try { Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: syn }); } catch (e) {}
    });
    await page.goto(URL, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(400);
    await page.evaluate(() => {
      window._uid = 'cd-client'; window._trainerId = 'cd-trainer'; window._clientId = 'c1'; window._clientAppMode = true;
      window.tenantSessionGeneration = 1; window._tenantDataReady = true; window._db = { fixture: 'cd' };
      window._doc = (_db, col, id) => ({ col, id }); window._setDoc = async () => {}; window._getDoc = async () => ({ exists: () => false, data: () => null });
      window.persistById = async (_c, o) => o;
      const today = todayYmd();
      window.CL = [{ id: 'c1', trainerId: 'cd-trainer', name: 'Ania', status: 'active', preferredWeekdays: [new Date().getDay()] }];
      window.PL = [{ id: 'p1', clientId: 'c1', trainerId: 'cd-trainer', name: 'Plan', weekKeys: ['w1'], currentWeek: 'w1', startDate: today,
        days: [{ day: 'Dzień A', exercises: [{ name: 'Przysiad Goblet', sets: '3', reps: '10', kg: '12', rest: '7s' }, { name: 'Pompki', sets: '2', reps: '10', kg: '', rest: '7s' }] }] }];
      window.SE = []; window.TASKS = []; window.PACKAGES = []; window.METRIC_ENTRIES = [];
      window.SETTINGS = { profile: { name: 'Piotr' }, brand: {}, clientApp: { visibleSections: {} }, contact: {} };
      enterClientLiveShell();
    });
    await page.waitForSelector('.cs-today');
    await page.tap('.cs-today .cs-btn-primary'); await page.waitForTimeout(400);
    await page.evaluate(() => { if (window._cw && window._cw.phase === 'warmup') cwBegin(); });
    await page.waitForSelector('.cs-ex-a [data-cs-field="kg"]');

    // 1) Rytm odliczania: przerwa 9 s, zapis zmian liczby z czasem
    await page.evaluate(() => {
      window.__ticks = [];
      const orig = window.csRestFinalTick;
      window.csRestFinalTick = function (left, silent) { if (!silent) window.__ticks.push([left, performance.now()]); return orig.apply(this, arguments); };
      cwStartRest(9);
    });
    // obciążenie wątku jak na słabym telefonie: krótkie blokady co ~300 ms
    await page.evaluate(() => { window.__busy = setInterval(() => { const t = performance.now(); while (performance.now() - t < 40) {} }, 290); });
    await page.waitForFunction(() => !window._cwRestTimer || (window._cw && window._cw.phase !== 'rest'), null, { timeout: 15000 }).catch(() => {});
    await page.evaluate(() => clearInterval(window.__busy));
    const ticks = await page.evaluate(() => window.__ticks);
    const vals = ticks.map((t) => t[0]);
    ok('każda liczba raz i po kolei (9…0)', JSON.stringify(vals) === JSON.stringify([8, 7, 6, 5, 4, 3, 2, 1, 0]) || JSON.stringify(vals) === JSON.stringify([9, 8, 7, 6, 5, 4, 3, 2, 1, 0]), JSON.stringify(vals));
    const gaps = ticks.slice(1).map((t, i) => Math.round(t[1] - ticks[i][1]));
    ok('odstępy ok. 1 s (900–1100 ms), mimo obciążenia', gaps.length >= 7 && gaps.every((g) => g >= 900 && g <= 1100), JSON.stringify(gaps));

    // 2) +15 s w trakcie przerwy
    await page.evaluate(() => { window.__ticks = []; cwStartRest(4); });
    await page.waitForTimeout(1200);
    await page.evaluate(() => cwRestAdd(5));
    await page.waitForFunction(() => !window._cwRestTimer || (window._cw && window._cw.phase !== 'rest'), null, { timeout: 15000 }).catch(() => {});
    const v2 = (await page.evaluate(() => window.__ticks)).map((t) => t[0]);
    const noDup = v2.every((x, i) => i === 0 || x !== v2[i - 1]);
    ok('dodanie czasu: odliczanie dalej od nowego końca, bez zdublowanych liczb', noDup && v2[v2.length - 1] === 0 && Math.max(...v2) >= 6, JSON.stringify(v2));

    // 3) Głos trenera z nagraniami: odliczanie z pamięci (Web Audio), od pierwszego dźwięku
    const r3 = await page.evaluate(async () => {
      const s = pvSettings(); pvSaveSettings ? pvSaveSettings(Object.assign({}, s, { enabled: true, countdown: true })) : null;
      const words = ['pięć', 'cztery', 'trzy', 'dwa', 'jeden'];
      window.PV.sources.unshift((item) => (item && item.kind === 'countdown' && words.includes(item.text)) ? location.origin + '/__cd/' + encodeURIComponent(item.text) + '.wav' : null);
      const ctx = liveRestAudioCtx(); try { await ctx.resume(); } catch (e) {}
      const started = [];
      const orig = AudioBufferSourceNode.prototype.start;
      window.__cdStarted = started;
      AudioBufferSourceNode.prototype.start = function (when, off, dur) { started.push({ off: Math.round((off || 0) * 1000), dur: Math.round((dur || 0) * 1000) }); return orig.apply(this, arguments); };
      pvCountdownPreload();
      const wavs = () => Object.keys(window.PV.cd).filter((k) => /__cd\//.test(k) && window.PV.cd[k] && window.PV.cd[k].buf).length;
      for (let i = 0; i < 50 && wavs() < 5; i++) await new Promise((r) => setTimeout(r, 100));
      const loaded = wavs();
      const pack = Object.keys(window.PV.cd).filter((k) => /assets\/voice\/pv\//.test(k) && window.PV.cd[k] && window.PV.cd[k].buf).length;
      window._cw.phase = 'rest';
      const before = window.__spoken.length;
      const packLead = Object.keys(window.PV.cd).filter((k) => /assets\/voice\/pv\//.test(k) && window.PV.cd[k].buf).map((k) => [Math.round(window.PV.cd[k].off * 1000), Math.round(window.PV.cd[k].dur * 1000)]);
      const dbg = pvCdPlay({ text: 'pięć', kind: 'countdown' }, pvSettings());
      const said = [5, 4, 3].map((n) => pvCountdown(n));
      return { pack, packLead, dbg, err: window.PV.cdErr, voice: pvSettings().voice, loaded, said, started, spokenByPhone: window.__spoken.length - before, state: ctx.state };
    });
    ok('nagrania 5…1 wczytane do pamięci zawczasu (także prawdziwa paczka głosu trenera z repo, przy starcie przerwy)', r3.loaded === 5 && r3.pack === 5, JSON.stringify(r3));
    console.log('INFO paczka trenera — [cisza na początku, długość słowa] ms:', JSON.stringify(r3.packLead));
    ok('paczka trenera: każda cyfra krótsza niż sekunda (bez nachodzenia na następną)', r3.packLead.length === 5 && r3.packLead.every(([o, d]) => d > 250 && d <= 950 && o + d < 1000), JSON.stringify(r3.packLead));
    ok('nagranie testowe: długość = słowo (~200 ms + zapas), nie cały plik', r3.started.every((x) => x.dur >= 180 && x.dur <= 300), JSON.stringify(r3.started));
    ok('odliczanie gra z pamięci (bez głosu telefonu)', r3.dbg === true && r3.said.every(Boolean) && r3.started.length === 4 && r3.spokenByPhone === 0, JSON.stringify(r3));
    ok('cisza z początku nagrania pominięta (start od ~230 ms)', r3.started.length === 4 && r3.started.every((x) => x.off >= 200 && x.off <= 260), JSON.stringify(r3.started));

    // 3b) iPhone uśpił dźwięk (AudioContext „suspended”): cyfra gra z pamięci po obudzeniu, bez <audio> (dawne „kaszlenie”)
    const r35 = await page.evaluate(async () => {
      const ctx = liveRestAudioCtx(); try { await ctx.suspend(); } catch (e) {}
      const st0 = ctx.state;
      // liveRestAudioCtx budzi kontekst sam — na chwilę wyłączamy to, żeby sprawdzić ścieżkę w pvCdPlay
      const realResume = ctx.resume.bind(ctx); let resumed = 0;
      ctx.resume = () => { resumed++; return realResume(); };
      const before = window.__cdStarted.length;
      const okPlay = pvCountdown(2);
      const audioEl = !!window.PV.audio;
      await new Promise((r) => setTimeout(r, 300));
      ctx.resume = realResume;
      return { st0, okPlay, audioEl, resumed, started: window.__cdStarted.length - before, state: ctx.state };
    });
    ok('uśpiony dźwięk (iPhone): cyfra gra z pamięci po obudzeniu, bez <audio>', r35.okPlay === true && !r35.audioEl && r35.started === 1 && r35.state === 'running', JSON.stringify(r35));

    // 4) Bez nagrań: głos telefonu, cancel tylko gdy mówi
    const r4 = await page.evaluate(async () => {
      window.PV.sources.shift(); window.PV.cd = {};
      pvSaveSettings({ enabled: false, voice: 'phone' }); // bez asystenta: odliczanie głosem telefonu (csRestSpeak)
      const c0 = window.__cancels, s0 = window.__spoken.length;
      csRestSpeak.call(null, 2); // przez pvCountdown (asystent włączony) albo bezpośrednio
      const c1 = window.__cancels;
      await new Promise((r) => setTimeout(r, 50));
      csRestSpeak(1); // pierwsza cyfra jeszcze „mówi” → wtedy cancel
      return { firstCancel: c1 - c0, secondCancel: window.__cancels - c1, spoken: window.__spoken.slice(s0) };
    });
    ok('głos telefonu: bez cancel „na pusto”, cancel tylko gdy poprzednia cyfra jeszcze mówi', r4.firstCancel === 0 && r4.secondCancel === 1 && r4.spoken.join(',') === 'dwa,jeden', JSON.stringify(r4));
    ok('bez błędów JS', errors.length === 0, errors.join(' | '));
    await ctx.close();
  } finally { await browser.close(); }
  if (failed) { console.error('\n' + failed + ' FAILED'); process.exit(1); }
  console.log('\nAll rest-countdown checks passed');
})().catch((e) => { console.error(e); process.exit(1); });
