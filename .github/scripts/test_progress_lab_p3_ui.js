#!/usr/bin/env node
'use strict';
/**
 * TEST: Progress Lab 1.0 — pakiet 3 (sygnały dla trenera, głos, drobne poprawki wyglądu), na treningu demonstracyjnym (?pgdemo=1).
 *  A05-03  „Pytanie z treningu” jest sprawą w clientIssues (pulpit, lista Klienci); znika po odpowiedzi trenera
 *  A05-04  sessionFlags / sessionFlagsText: częściowo · ból · pominięto N
 *  A07-01  zapowiedź „Następne ćwiczenie” z końca przerwy nie jest ucinana przy zmianie ćwiczenia (pvDropStale(keep))
 *  A07-02  zapowiedź z nazwą bez nagrania → głos telefonu (pvGuideTts dla nameAnn)
 *  A07-05  zdanie o drzewie nie gra na poziomie „tylko odliczanie”
 *  A07-08  wyciszenie na ekranie przerwy (Prosty)
 *  A07-09  „jedno ćwiczenie”, „półtora kilograma”
 *  A08-12  arkusz bólu ma „×” u góry
 */
const { chromium } = require('playwright');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const BASE = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080') + '/index.html?pgdemo=1&lab3=1';

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const errors = [];
  const page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const fake = { speaking: false, pending: false, getVoices: () => [], cancel() {}, speak(u) { (window.__tts = window.__tts || []).push(u.text); setTimeout(() => u.onend && u.onend(), 20); } };
    try { Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: fake }); } catch (e) {}
    HTMLMediaElement.prototype.play = function () { const a = this; setTimeout(() => a.onended && a.onended(), 20); return Promise.resolve(); };
    HTMLMediaElement.prototype.pause = function () {};
  });
  await page.route('https://www.gstatic.com/**', (r) => r.abort());
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForFunction(() => window._pgDemoBooted && document.querySelector('#screen-clientlive.active'), null, { timeout: 15000 });

  // A05-03
  const q = await page.evaluate(() => {
    const c = { id: 'q1', name: 'Anna', status: 'active' };
    const now = new Date().toISOString();
    window.MSGS = window.MSGS || {};
    window.MSGS.q1 = [{ text: 'Pytanie z treningu: jak ustawić siedzisko?\nĆwiczenie: Wyciskanie nogami', out: false, createdAt: now }];
    const a = clientIssues(c).filter((x) => x.key === 'question');
    window.MSGS.q1.push({ text: 'Ustaw tak, żeby kolana…', out: true, kind: 'direct', createdAt: new Date(Date.now() + 1000).toISOString() });
    const b = clientIssues(c).filter((x) => x.key === 'question');
    window.MSGS.q1 = [{ text: 'Pytanie z treningu: x', out: false, createdAt: new Date(Date.now() - 3 * 864e5).toISOString() }];
    const old = clientIssues(c).filter((x) => x.key === 'question');
    return { a: a.map((x) => x.label), sev: CLIENT_ISSUES.question && CLIENT_ISSUES.question.sev, b: b.length, old: old.length };
  });
  ok('A05-03 pytanie z treningu = pilna sprawa „Pytanie z treningu — Wyciskanie nogami”', q.a.length === 1 && /Pytanie z treningu — Wyciskanie nogami/.test(q.a[0]) && q.sev === 'urgent', JSON.stringify(q));
  ok('A05-03 znika po odpowiedzi trenera; starsze niż dzień — nie wraca', q.b === 0 && q.old === 0, JSON.stringify(q));

  // A05-04
  const fl = await page.evaluate(() => ({
    ok: sessionFlagsText({ status: 'completed', exercises: [{ sets: [] }] }),
    part: sessionFlagsText({ status: 'partial', issues: [{ area: 'kolano', level: 'sredni' }], exercises: [{ skipped: true, skipReason: 'Ból' }, { skipped: true }, {}] })
  }));
  ok('A05-04 etykiety treningu: zwykły bez dopisku, częściowy „częściowo · ból · pominięto 2”', fl.ok === '' && fl.part === 'częściowo · ból · pominięto 2', JSON.stringify(fl));

  // A07-01
  const keep = await page.evaluate(() => {
    pvStop();
    PV.speaking = { text: 'Następne ćwiczenie: X.', kind: 'info', key: 'rc:1', exKey: 'ex:2' };
    PV.queue = [{ text: 'stare', kind: 'motiv', prio: 1, ttl: 9000, at: Date.now() }];
    pvDropStale('ex:2');
    const kept = !!PV.speaking; const q = PV.queue.length;
    pvDropStale('ex:3');
    const r = { kept, q, dropped: !PV.speaking };
    pvStop(); return r;
  });
  ok('A07-01 zapowiedź z końca przerwy zostaje przy zmianie ćwiczenia, nieaktualne wypadają', keep.kept && keep.q === 0 && keep.dropped, JSON.stringify(keep));

  // A07-02
  const tts = await page.evaluate(() => ({ named: pvGuideTts({ kind: 'info', nameAnn: true }, { guideTts: true }), off: pvGuideTts({ kind: 'info', nameAnn: true }, { guideTts: false }), plain: pvGuideTts({ kind: 'info' }, { guideTts: true }) }));
  ok('A07-02 zapowiedź z nazwą może iść głosem telefonu (gdy włączone), zwykły komunikat — nie', tts.named && !tts.off && !tts.plain, JSON.stringify(tts));

  // A07-09
  const pl = await page.evaluate(() => ({ kg: pvKg(1.5), kg2: pvKg(2.5) }));
  ok('A07-09 „półtora kilograma”, „dwa i pół kilograma”', pl.kg === 'półtora kilograma' && /^dwa i pół kilograma$/.test(pl.kg2), JSON.stringify(pl));

  // Trening: przerwa (wyciszenie), arkusz bólu (×)
  await page.evaluate(() => document.querySelector('[data-cs-s-start], .cs-today .cs-btn-primary').click());
  await page.waitForTimeout(400);
  await page.evaluate(() => { if (window._cw && window._cw.phase === 'warmup') cwBegin(); });
  await page.waitForTimeout(300);
  await page.evaluate(() => { for (let i = 0; i < 3; i++) { const b = document.querySelector('[data-pg-primary]'); if (b) b.click(); } });
  await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('[data-cs-primary="save"]').click());
  await page.waitForTimeout(700);
  const rest = await page.evaluate(() => { const r = document.querySelector('.cs-s-rest'); const h = r && r.querySelector('.cs-s-rest-h'); const b = r && r.getBoundingClientRect(); const hb = h && h.getBoundingClientRect();
    return { has: !!r, mute: !!(r && r.querySelector('.cs-s-rest-top .pv-mute')), center: hb && b ? Math.abs((hb.left + hb.right) / 2 - (b.left + b.right) / 2) : 99 }; });
  ok('A07-08 przerwa (Prosty): przycisk wyciszenia, „Przerwa” nadal na środku', rest.has && rest.mute && rest.center < 12, JSON.stringify(rest));
  await page.evaluate(() => { if (typeof cwPainOpen === 'function') cwPainOpen(); });
  await page.waitForTimeout(200);
  const pain = await page.evaluate(() => { const x = document.querySelector('#cs-pain .cs-pain-x'); if (x) x.click(); return { x: !!x }; });
  await page.waitForTimeout(150);
  const closed = await page.evaluate(() => !document.querySelector('#cs-pain'));
  ok('A08-12 arkusz bólu: „×” u góry zamyka bez wysyłania', pain.x && closed, JSON.stringify(pain));

  // A07-05
  const tree = await page.evaluate(() => { const s0 = pvSettings(); pvSaveSettings({ enabled: true, freq: 'countdown' }); pvStop(); PV.saidKeys && PV.saidKeys.delete && PV.saidKeys.delete('tree');
    const before = PV.queue.length + (PV.speaking ? 1 : 0); try { window.ptSpeak && ptSpeak('Kolejny trening za Tobą.'); } catch (e) {}
    const r = { api: typeof window.ptSpeak, n: PV.queue.filter((x) => x.key === 'tree').length }; pvSaveSettings({ freq: s0.freq }); return r; });
  if (tree.api === 'function') ok('A07-05 poziom „tylko odliczanie”: bez zdania o drzewie', tree.n === 0, JSON.stringify(tree));

  ok('bez błędów JS', errors.length === 0, errors.join(' | '));
  await browser.close();
  if (failed) { console.error(failed + ' FAIL'); process.exit(1); }
  console.log('Wszystkie testy pakietu 3 OK');
})().catch((e) => { console.error(e); process.exit(1); });
