#!/usr/bin/env node
'use strict';
/** TEST UI: Progress Strength AI etap 3 — ocena wysiłku po ukończonym ćwiczeniu (Prosty, trening demonstracyjny ?pgdemo=1). */
const { chromium } = require('playwright');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const BASE = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080') + '/index.html?pgdemo=1&psa=3';
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const fake = { speaking: false, pending: false, getVoices: () => [], cancel() {}, speak(u) { setTimeout(() => u.onend && u.onend(), 20); } };
    try { Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: fake }); } catch (e) {}
    HTMLMediaElement.prototype.play = function () { const a = this; setTimeout(() => a.onended && a.onended(), 20); return Promise.resolve(); };
    HTMLMediaElement.prototype.pause = function () {};
  });
  await page.route('https://www.gstatic.com/**', (r) => r.abort());
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForFunction(() => window._pgDemoBooted && document.querySelector('#screen-clientlive.active'), null, { timeout: 15000 });
  // Etap 10: pytanie „Jak było?” tylko w pilotażu Strength AI, a „Pytaj o zapas” osobnym przełącznikiem trenera.
  await page.evaluate(() => { const c = (window.CL || []).find((x) => x.id === window._clientId); if (c) { c.psaPilot = true; c.askRir = true; } });
  await page.evaluate(() => document.querySelector('[data-cs-s-start], .cs-today .cs-btn-primary').click());
  await page.waitForTimeout(400);
  await page.evaluate(() => { if (window._cw && window._cw.phase === 'warmup') cwBegin(); });
  await page.waitForTimeout(300);
  await page.evaluate(() => { for (let i = 0; i < 3; i++) { const b = document.querySelector('[data-pg-primary]'); if (b) b.click(); } });
  await page.waitForTimeout(300);
  // Seria 1 → przerwa bez pytania; seria 2 (ostatnia) → przerwa z pytaniem.
  await page.evaluate(() => document.querySelector('[data-cs-primary="save"]').click());
  await page.waitForTimeout(600);
  const mid = await page.evaluate(() => ({ rest: !!document.querySelector('.cs-s-rest'), box: !!document.querySelector('[data-cs-effort-box]') }));
  ok('po pierwszej serii: przerwa bez pytania o wysiłek', mid.rest && !mid.box, JSON.stringify(mid));
  await page.evaluate(() => { if (typeof cwSkipRest === 'function') cwSkipRest(); });
  await page.waitForTimeout(800);
  await page.evaluate(() => { for (let i = 0; i < 3; i++) { const b = document.querySelector('[data-pg-primary]'); if (b) b.click(); } });
  await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('[data-cs-primary="save"]').click());
  await page.waitForTimeout(700);
  const end = await page.evaluate(() => { const b = document.querySelector('[data-cs-effort-box]'); return { box: !!b, btns: b ? [...b.querySelectorAll('[data-cs-effort]')].map((x) => x.textContent.trim()) : [], h: b ? b.getBoundingClientRect().height : 0 }; });
  ok('po ostatniej serii ćwiczenia: „Jak było?” z 3 odpowiedziami', end.box && end.btns.join('|') === 'Za lekko|Odpowiednio|Bardzo ciężko', JSON.stringify(end));
  const fit = await page.evaluate(() => { const cta = document.querySelector('[data-cs-s-ready]'); const r = cta && cta.getBoundingClientRect(); return { ctaVisible: !!(r && r.bottom <= innerHeight && r.top >= 0) }; });
  ok('390×844: „Jestem gotowa/gotowy” dalej widoczne', fit.ctaVisible, JSON.stringify(fit));
  if (process.env.PSA_SHOT) await page.screenshot({ path: process.env.PSA_SHOT });
  await page.evaluate(() => document.querySelector('[data-cs-effort="hard"]').click());
  await page.waitForTimeout(200);
  const st = await page.evaluate(() => ({ eff: window._cw.exercises[0].effort, pressed: document.querySelector('[data-cs-effort="hard"]').getAttribute('aria-pressed'), log: cwLoggedExercises(window._cw)[0].effort, rest: !!document.querySelector('.cs-s-rest') }));
  ok('wybór zapisuje effort w ćwiczeniu i w zapisie sesji, przerwa trwa dalej', st.eff === 'hard' && st.pressed === 'true' && st.log === 'hard' && st.rest, JSON.stringify(st));
  await page.evaluate(() => document.querySelector('[data-cs-effort="hard"]').click());
  const un = await page.evaluate(() => window._cw.exercises[0].effort);
  ok('drugie dotknięcie cofa odpowiedź', un === '', un);
  // Etap 10: „Pytaj o zapas po ostatniej serii” — odpowiedź trafia do ostatniej serii jako zgłoszona przez klienta.
  const rq = await page.evaluate(() => { const b = document.querySelector('[data-cs-rirlast-box]'); return { box: !!b, btns: b ? [...b.querySelectorAll('[data-cs-rirlast]')].map((x) => x.textContent.trim()).join('|') : '' }; });
  ok('„Pytaj o zapas”: po ostatniej serii pytanie 0 / 1 / 2 / 3 / 4+', rq.box && rq.btns === '0|1|2|3|4+', JSON.stringify(rq));
  await page.evaluate(() => document.querySelector('[data-cs-rirlast="3"]').click());
  await page.waitForTimeout(200);
  const rs = await page.evaluate(() => { const w = window._cw; const sets = w.exercises[0].sets.filter((x) => x.kind !== 'warmup'); const last = sets[sets.length - 1]; const L = cwLoggedExercises(w)[0].sets; return { rir: last.rir, rep: last.rirReported, logged: L[L.length - 1], first: sets[0].rirReported, pressed: document.querySelector('[data-cs-rirlast="3"]').getAttribute('aria-pressed') }; });
  ok('odpowiedź 3 → RIR ostatniej serii = 3 (rirReported), wcześniejsze serie bez zmian, zapis sesji ma tę wartość', rs.rir === '3' && rs.rep === true && rs.logged.rir === '3' && rs.logged.rirReported === true && !rs.first && rs.pressed === 'true', JSON.stringify(rs));
  const noPilot = await page.evaluate(() => { const c = (window.CL || []).find((x) => x.id === window._clientId); c.psaPilot = false; c.askRir = false; const h = cgsEffortHTML(window._cw, window._cw.exercises[0]); c.psaPilot = true; return h; });
  ok('klient poza pilotażem i bez „Pytaj o zapas” → żadnego pytania', noPilot === '', noPilot.slice(0, 80));
  await page.evaluate(() => { const c = (window.CL || []).find((x) => x.id === window._clientId); c.askRir = false; });
  // Trener wyłączył: brak pytania.
  const off = await page.evaluate(() => { const c = (window.CL || []).find((x) => x.id === window._clientId); if (c) c.effortAsk = 'off'; return cgsEffortHTML(window._cw, window._cw.exercises[0]); });
  ok('trener wyłączył ocenę (effortAsk off) → brak pytania', off === '', off.slice(0, 80));
  ok('bez błędów JS', errors.length === 0, errors.join(' | '));
  await browser.close();
  console.log(failed ? failed + ' FAIL' : 'Progress Strength AI etap 3 UI: OK');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
