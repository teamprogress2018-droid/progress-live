#!/usr/bin/env node
'use strict';
/**
 * TEST: Progress Lab 1.0 — pakiet 2 napraw (niezawodność treningu), na treningu demonstracyjnym (?pgdemo=1).
 *  A06-02  „Kontynuuj” na drugim telefonie wznawia trening z zapisu w bazie (ta sama sesja, zrobione serie)
 *  A06-03  trening zaczęty z siecią i skończony offline liczy się (csPendingDone przy wersji „w toku” w SE)
 *  A06-04  „Zakończ” przy wiszącym zapisie kończy się po limicie czasu ścieżką „zapisano na urządzeniu”
 *  A06-05  service worker: limit czasu sieci, potem kopia z pamięci
 *  A02-01  poprawiony ciężar przechodzi na kolejne serie; „Plan trenera” zostaje planem; ostrzeżenie przy 10× planu
 *  A02-02  „Jednak zrobię to ćwiczenie” cofa pominięcie
 *  A03-04  „Mam mniej czasu — skróć resztę” w trakcie (zostają ćwiczenia obowiązkowe i pierwsze N)
 *  A04-06  ból „średnio”: bez „kontynuuj ostrożnie”
 *  A04-07  po bólu koniec ćwiczenia bez „Dobra praca!”
 *  A07-06  „Powtórz” instrukcji przewodnika bez nagrania czyta głos telefonu
 */
const { chromium } = require('playwright');
const fs = require('fs');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const BASE = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080') + '/index.html?pgdemo=1&lab2=1';

async function open(page, init) {
  await page.addInitScript((initSrc) => {
    window.__notes = [];
    const fake = { speaking: false, pending: false, getVoices: () => [], cancel() {}, speak(u) { setTimeout(() => u.onend && u.onend(), 20); } };
    try { Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: fake }); } catch (e) {}
    HTMLMediaElement.prototype.play = function () { const a = this; setTimeout(() => a.onended && a.onended(), 20); return Promise.resolve(); };
    HTMLMediaElement.prototype.pause = function () {};
    if (initSrc) (0, eval)(initSrc);
  }, init || '');
  await page.route('https://www.gstatic.com/**', (r) => r.abort());
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForFunction(() => window._pgDemoBooted && document.querySelector('#screen-clientlive.active'), null, { timeout: 15000 });
  await page.evaluate(() => { const n = window.notify; window.notify = (t) => { window.__notes.push(String(t)); try { n && n(t); } catch (e) {} }; });
}
const startEx = async (p) => {
  await p.evaluate(() => document.querySelector('[data-cs-s-start], .cs-today .cs-btn-primary').click());
  await p.waitForTimeout(400);
  await p.evaluate(() => { if (window._cw && window._cw.phase === 'warmup') cwBegin(); });
  await p.waitForTimeout(300);
  await p.evaluate(() => { for (let i = 0; i < 3; i++) { const b = document.querySelector('[data-pg-primary]'); if (b) b.click(); } });
  await p.waitForTimeout(300);
};

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const errors = [];

  // 1. Ciężar, cofnięcie pominięcia, ból, skracanie.
  let page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.message));
  await open(page);
  await startEx(page);
  const kg = await page.evaluate(async () => {
    const cw = window._cw; const ex = cw.exercises[0];
    const plan = String(ex.sets[1].kg);
    cwPatchSet(0, 'kg', '120');
    document.querySelector('[data-cs-primary="save"]').click();
    await new Promise((r) => setTimeout(r, 900));
    const after = { s2: String(ex.sets[1].kg), s2plan: ex.sets[1]._orig && String(ex.sets[1]._orig.kg), warn: window.__notes.some((t) => /plan to/.test(t)) };
    cwSkipRest && cw.phase === 'rest' && cwSkipRest();
    await new Promise((r) => setTimeout(r, 300));
    cw.editSet = { exIdx: 0, setIdx: 0, oldKg: '120' }; cw.exIdx = 0; cw.phase = 'exercise';
    ex.sets[0].kg = plan; cwEditSave();
    after.s2fixed = String(ex.sets[1].kg); after.plan = plan;
    return after;
  });
  ok('A02-01 błędne 120 kg przechodzi na serię 2, ale „Plan trenera” zostaje planem; ostrzeżenie przy 10× planu', kg.s2 === '120' && kg.s2plan === kg.plan && kg.warn, JSON.stringify(kg));
  ok('A02-01 poprawka serii 1 (120 → plan) poprawia też niezrobioną serię 2', kg.s2fixed === kg.plan, JSON.stringify(kg));

  const unskip = await page.evaluate(async () => {
    const cw = window._cw; cw.exIdx = 1; cw.phase = 'exercise'; cwRender();
    cwSkipEx('Sprzęt zajęty');
    await new Promise((r) => setTimeout(r, 200));
    cw.exIdx = 1; cwRender();
    await new Promise((r) => setTimeout(r, 200));
    const btn = !!document.querySelector('[data-cs-unskip]');
    document.querySelector('[data-cs-unskip]') && document.querySelector('[data-cs-unskip]').click();
    await new Promise((r) => setTimeout(r, 200));
    return { btn, skipped: cw.exercises[1].skipped, idx: cw.exIdx };
  });
  ok('A02-02 pominięte ćwiczenie: „Jednak zrobię to ćwiczenie” cofa pominięcie', unskip.btn && unskip.skipped === false && unskip.idx === 1, JSON.stringify(unskip));

  const pain = await page.evaluate(async () => {
    cwPainOpen(); await new Promise((r) => setTimeout(r, 150));
    document.querySelector('[data-pain-level="sredni"]').click(); await new Promise((r) => setTimeout(r, 150));
    const t = document.getElementById('cs-pain').innerText;
    const r = { cont: /kontynuuj ostrożnie/.test(t), finish: /zakończ trening/.test(t) };
    document.querySelector('[data-pain-level="lekki"]').click(); await new Promise((r2) => setTimeout(r2, 150));
    r.lightCont = /kontynuuj ostrożnie/.test(document.getElementById('cs-pain').innerText);
    document.querySelector('[data-pain-close]').click();
    return r;
  });
  ok('A04-06 ból „Średnio”: tylko pomiń / zakończ, „kontynuuj ostrożnie” tylko przy „Lekko”', !pain.cont && pain.finish && pain.lightCont, JSON.stringify(pain));

  const v = await page.evaluate(async () => {
    const cw = window._cw; PV.log.length = 0; PV.painEx = cw.exIdx; PV.painOf = cw;
    pvEmit('EXERCISE_COMPLETE', { exIdx: cw.exIdx + 50, left: 0, total: 6, done: 6 });
    await new Promise((r) => setTimeout(r, 400));
    const after = PV.log.map((x) => x.t);
    PV.painEx = null;
    return { after, rep: pvGuideTts({ kind: 'repeat', repeatOf: 'guide' }, { guideTts: true }), repInfo: pvGuideTts({ kind: 'repeat', repeatOf: 'info' }, { guideTts: true }) };
  });
  ok('A04-07 po bólu: „Ćwiczenie zakończone.” zamiast pochwały', v.after.includes('Ćwiczenie zakończone.') && !v.after.some((t) => /Dobra|Brawo|Świetn/.test(t)), v.after.join(' | '));
  ok('A07-06 „Powtórz” instrukcji przewodnika może użyć głosu telefonu (inne komunikaty nie)', v.rep === true && v.repInfo === false);

  const sh = await page.evaluate(async () => {
    const c = CL.find((x) => x.id === window._clientId);
    c.express = { on: true, short: { ex: 3, sets: 0 }, express: { ex: 2, sets: 2 }, must: ['Wyciskanie Pallofa'] };
    const cw = window._cw; cw.exIdx = 1; cw.phase = 'exercise'; cwRender();
    cwMenu(); await new Promise((r) => setTimeout(r, 200));
    const btn = !!document.querySelector('[data-xp-shorten-open]');
    document.querySelector('[data-xp-shorten-open]').click(); await new Promise((r) => setTimeout(r, 200));
    const list = [...document.querySelectorAll('[data-xp-shorten-list] li')].map((x) => x.textContent);
    document.querySelector('[data-xp-shorten-go]').click(); await new Promise((r) => setTimeout(r, 200));
    return { btn, list, skipped: cw.exercises.map((e) => e.skipped ? e.skipReason : '') };
  });
  ok('A03-04 „Mam mniej czasu — skróć resztę”: pomija niezaczęte poza pierwszymi 3 i obowiązkowym (Pallof)', sh.btn && sh.list.join('|') === 'Martwy ciąg RDL|Mostek biodrowy'
    && sh.skipped[3] === 'Brak czasu' && sh.skipped[4] === 'Brak czasu' && !sh.skipped[5] && !sh.skipped[2], JSON.stringify(sh));

  // A06-04: zapis wisi → „Zakończ” kończy się po limicie.
  const fin = await page.evaluate(async () => {
    window.CW_FINISH_WAIT_MS = 600;
    window.clientConfirmWrite = () => new Promise(() => {});
    window._clientAppMode = true;
    const t0 = Date.now();
    const r = await Promise.race([cwFinish(true), new Promise((res) => setTimeout(() => res('HANG'), 5000))]);
    return { r, ms: Date.now() - t0, draft: !!(cwReadLocal() || {}).state };
  });
  ok('A06-04 „Zakończ” przy wiszącym zapisie: koniec po limicie, szkic zostaje w telefonie', fin.r === true && fin.ms < 3000 && fin.draft, JSON.stringify(fin));
  const pend = await page.evaluate(() => {
    const st = (cwReadLocal() || {}).state; window.SE.push({ id: st.sessionId, clientId: window._clientId, status: 'in_progress', source: 'client' });
    const r = csPendingDone(CL.find((x) => x.id === window._clientId));
    window.SE = window.SE.filter((s) => s.id !== st.sessionId);
    return r && r.id === st.sessionId;
  });
  ok('A06-03 trening skończony offline liczy się, choć w SE jest jego wersja „w toku”', pend === true);
  await page.close();

  // 2. Drugi telefon: rekord „w toku” w bazie, brak szkicu.
  page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.message));
  await open(page);
  await page.evaluate(() => { try { Object.keys(localStorage).filter((k) => /draft|cw/i.test(k)).forEach((k) => localStorage.removeItem(k)); } catch (e) {} });
  const rr = await page.evaluate(async () => {
    const plan = PL[0]; const today = todayYmd();
    window.SE.push({ id: 's_remote1', clientId: window._clientId, source: 'client', status: 'in_progress', planId: plan.id, dayIdx: 0, date: today,
      exercises: [{ name: 'Przysiad Goblet', sets: [{ setNo: 1, kg: '14', reps: '10', kind: 'work', confirmed: true }] }],
      planSnapshot: { planId: plan.id, exercises: [{ name: 'Przysiad Goblet', sets: [] }] } });
    document.querySelector('[data-cs-s-start], .cs-today .cs-btn-primary').click();
    await new Promise((r) => setTimeout(r, 600));
    const cw = window._cw;
    return { id: cw && cw.sessionId, done: cw && cw.exercises[0].sets.filter((s) => s.done).length, kg: cw && String(cw.exercises[0].sets[0].kg), snap: cw && cw.planSnapshot.length };
  });
  ok('A06-02 drugi telefon: „Kontynuuj” = ta sama sesja z bazy, zrobiona seria wraca (14 kg), planSnapshot z bazy', rr.id === 's_remote1' && rr.done === 1 && rr.kg === '14' && rr.snap === 1, JSON.stringify(rr));
  await page.close();

  // A06-05 service worker (kod).
  const sw = fs.readFileSync('service-worker.js', 'utf8');
  ok('A06-05 service worker: limit czasu sieci (NET_WAIT_MS) i kopia z pamięci dla nawigacji i plików', /const NET_WAIT_MS=\d+/.test(sw) && /respondWith\(netFirst\(request,'\.\/index\.html'/.test(sw) && /respondWith\(netFirst\(request\)\)/.test(sw));
  ok('bez błędów JS', errors.length === 0, errors.join(' | '));
  await browser.close();
  console.log(failed ? `\n${failed} FAIL` : '\nWszystko OK');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
