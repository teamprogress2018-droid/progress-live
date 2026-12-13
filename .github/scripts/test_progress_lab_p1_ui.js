#!/usr/bin/env node
'use strict';
/**
 * TEST: Progress Lab 1.0 — pakiet 1 napraw (regresje znalezione przez agentów testowych).
 *  A09-01/02  pola klienta (goal, level, weight, trainingFreq) nie wykonują skryptu w panelu trenera (czat, raport, „Edytuj dane”)
 *  A05-01     plan zarchiwizowany nie wraca do klienta (capClientPlan)
 *  A05-02     zgłoszenie bólu nie znika z Pulpitu po automatycznym check-inie ani pochwale; znika po ręcznej odpowiedzi
 *  A04-02     „mięsień naramienny” rysuje bark, nie biceps
 *  A04-01     koniec treningu po zgłoszeniu bólu: bez gratulacji („Trening zakończony”)
 *  A04-05     „Jaki ciężar”: bez „dodaj trochę” — zostań przy planie, trener zdecyduje
 *  A01-05     ekran przerwy (Prosty) na całą szerokość
 *  A07-01     przewodnik nie ucina zapowiedzi ćwiczenia (nazwa + plan słychać przed instrukcją)
 * Uruchamiane na treningu demonstracyjnym (?pgdemo=1) — bez logowania, zapisy są atrapami.
 */
const { chromium } = require('playwright');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const BASE = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080') + '/index.html?pgdemo=1&lab=1';
const XSS = '"\'><img src=x data-lab-xss=1 onerror="window.__xss=(window.__xss||0)+1">';

async function open(page) {
  await page.addInitScript(() => {
    const fake = { speaking: false, pending: false, getVoices: () => [], cancel() {}, speak(u) { setTimeout(() => u.onend && u.onend(), 20); } };
    try { Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: fake }); } catch (e) {}
    HTMLMediaElement.prototype.play = function () { const a = this; setTimeout(() => a.onended && a.onended(), 30); return Promise.resolve(); };
    HTMLMediaElement.prototype.pause = function () {};
  });
  await page.route('https://www.gstatic.com/**', (r) => r.abort());
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForFunction(() => window._pgDemoBooted && document.querySelector('#screen-clientlive.active'), null, { timeout: 15000 });
}
const start = async (p) => {
  await p.evaluate(() => document.querySelector('[data-cs-s-start], .cs-today .cs-btn-primary').click());
  await p.waitForTimeout(400);
  await p.evaluate(() => { if (window._cw && window._cw.phase === 'warmup') cwBegin(); });
  await p.waitForTimeout(300);
};

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); page.setDefaultTimeout(20000);
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await open(page);

  // A04-02 — mapa mięśni.
  const mm = await page.evaluate(() => ['przednia część mięśnia naramiennego', 'tylna część mięśnia naramiennego', 'środkowa część mięśnia naramiennego', 'mięsień dwugłowy ramienia', 'mięśnie naramienne']
    .map((t) => muscleRoleIds({ primary: t }).primary.join('+')));
  ok('A04-02 mapa mięśni: naramienny → bark (przód / tył / bok), dwugłowy ramienia → biceps', mm.join('|') === 'delt_front|delt_rear|delt_side|biceps|delt_front+delt_side', mm.join('|'));

  // A09-01/02 — XSS z pól klienta w panelu trenera.
  const x = await page.evaluate((X) => {
    const c = { id: 'xc', name: 'Xa ' + X, goal: X, level: X, weight: '1' + X, trainingFreq: X, age: X, height: X, status: 'active' };
    const box = document.createElement('div'); document.body.appendChild(box); const res = {};
    try { box.innerHTML = buildReportHTML(c, '2026-11-01', '2026-12-01', {}, 'default'); res.report = box.querySelectorAll('[data-lab-xss]').length; } catch (e) { res.report = 'ERR ' + e.message; }
    res.init = getInit(c.name);
    box.remove();
    return res;
  }, XSS);
  ok('A09 raport klienta: goal / level / imię bez wstrzykniętego HTML', x.report === 0, JSON.stringify(x));
  ok('A09 inicjały bez znaków HTML', !/[<>"']/.test(x.init), x.init);
  const src = require('fs');
  const chat = src.readFileSync('06-inbox-exercises-ai-programs.js', 'utf8');
  ok('A09-01 czat trenera: goal i level przez escHtml', /\$\{escHtml\(c\.goal\|\|'Brak celu'\)\} · \$\{escHtml\(c\.level\|\|''\)\}/.test(chat));
  const prof = src.readFileSync('08-client-profile-extras.js', 'utf8');
  ok('A09-02 „Edytuj dane”: trainingFreq, wiek, waga, wzrost przez escHtml', /escHtml\(c\.trainingFreq\)/.test(prof) && ['age', 'weight', 'height'].every((f) => prof.includes('value="${escHtml(c.' + f + "||'')}\"")));

  // A05-01 — plan zarchiwizowany.
  const pl = await page.evaluate(() => {
    const c = { id: 'ac1' };
    window.PL.push({ id: 'cur', clientId: 'ac1', name: 'Silna od Podstaw', updatedAt: '2026-12-01T10:00:00Z', days: [] },
      { id: 'old', clientId: 'ac1', name: 'Stary', archived: true, updatedAt: '2026-12-10T10:00:00Z', days: [] });
    const a = capClientPlan(c);
    const r = { withArchived: a && a.id };
    window.PL = window.PL.filter((p) => p.clientId !== 'ac1');
    window.PL.push({ id: 'only', clientId: 'ac1', archived: true, updatedAt: '2026-12-10T10:00:00Z', days: [] });
    r.onlyArchived = capClientPlan(c);
    window.PL = window.PL.filter((p) => p.clientId !== 'ac1');
    return r;
  });
  ok('A05-01 plan zarchiwizowany (nowszy updatedAt) nie wypiera bieżącego', pl.withArchived === 'cur', JSON.stringify(pl));
  ok('A05-01 sam plan zarchiwizowany nie trafia do klienta', pl.onlyArchived === null, JSON.stringify(pl));

  // A05-02 — sygnał bólu.
  const sig = await page.evaluate(() => {
    const t0 = Date.now() - 3600e3;
    const c = { id: 'pc1', name: 'Ewa Test' };
    const m = (o) => Object.assign({ clientId: 'pc1', id: 'm' + Math.random(), time: '' }, o);
    const pain = m({ out: false, text: 'Zgłoszenie bólu: Kolano · średnio', createdAt: new Date(t0).toISOString() });
    const has = () => coachSignals(c).some((s) => s.key === 'pain');
    window.MSGS = window.MSGS || {};
    window.MSGS.pc1 = [pain];
    const r = { base: has() };
    window.MSGS.pc1 = [pain, m({ out: true, auto: true, text: 'Hej Ewa! Czas na tygodniowy check-in 💪', createdAt: new Date(t0 + 60e3).toISOString() })];
    r.afterAuto = has();
    window.MSGS.pc1 = [pain, m({ out: true, praiseFor: 's1', text: '👏 Dobra robota!', createdAt: new Date(t0 + 60e3).toISOString() })];
    r.afterPraise = has();
    window.MSGS.pc1 = [pain, m({ out: true, text: 'Ewa, odpocznij dziś, zadzwonię.', createdAt: new Date(t0 + 60e3).toISOString() })];
    r.afterManual = has();
    delete window.MSGS.pc1;
    return r;
  });
  ok('A05-02 ból: widoczny, nie gaśnie po auto check-inie ani pochwale, gaśnie po ręcznej odpowiedzi', sig.base && sig.afterAuto && sig.afterPraise && !sig.afterManual, JSON.stringify(sig));

  // A04-05 — „Jaki ciężar”.
  await start(page);
  await page.evaluate(() => { for (let i = 0; i < 3; i++) { const b = document.querySelector('[data-pg-primary]'); if (b) b.click(); } });
  await page.waitForTimeout(400);
  const w = await page.evaluate(() => { const cw = window._cw; const h = csHelpSheet({ kind: 'help-weight' }, cw, cw.exercises[cw.exIdx]); return h && (typeof h === 'string' ? h : (h.body || '') + (h.title || '')); });
  ok('A04-05 „Jaki ciężar”: zostań przy planie, bez „dodaj trochę”', /zostań przy ciężarze z planu/.test(w) && !/dodaj trochę/.test(w), String(w).slice(0, 200));

  // A01-05 — przerwa na całą szerokość.
  await page.evaluate(() => document.querySelector('[data-cs-primary="save"]').click());
  await page.waitForTimeout(500);
  const rest = await page.evaluate(() => { const b = document.querySelector('.cs-s-rest-body'); if (!b) return null; const r = b.getBoundingClientRect(); return { l: Math.round(r.left), rgt: Math.round(innerWidth - r.right), w: Math.round(r.width) }; });
  ok('A01-05 przerwa (Prosty): blok wyśrodkowany, na szerokość ekranu', rest && Math.abs(rest.l - rest.rgt) <= 4 && rest.w >= 300, JSON.stringify(rest));

  // A07-01 — zapowiedź ćwiczenia nie ucinana przez przewodnik.
  await page.evaluate(() => { PV.log.length = 0; cwSkipRest(); });
  await page.waitForTimeout(300);
  await page.evaluate(() => { const s = document.querySelector('[data-cs-primary="save"]'); if (s) s.click(); });
  await page.waitForTimeout(500);
  await page.evaluate(() => { if (window._cw.phase === 'rest') cwSkipRest(); });
  await page.waitForTimeout(6000);
  const said = await page.evaluate(() => PV.log.map((x) => x.kind + ':' + x.t));
  const iEx = said.findIndex((t) => /^info:Następne ćwiczenie: Ściąganie drążka/.test(t));
  const iG = said.findIndex((t) => /^guide:Poszukaj maszyny/.test(t));
  ok('A07-01 2. ćwiczenie: zapowiedź z nazwą i planem, potem instrukcja przewodnika', iEx >= 0 && iG > iEx && /serie/.test(said[iEx]), said.join(' | ').slice(0, 400));

  // A04-01 — koniec po bólu bez gratulacji.
  await page.evaluate(() => {
    const cw = window._cw; cw.issues = [{ exerciseName: cw.exercises[cw.exIdx].name, area: 'Dół pleców', level: 'silny', decision: 'finish', reportedAt: new Date().toISOString() }];
    cw.phase = 'finish'; cwRender();
  });
  await page.waitForTimeout(400);
  const fin = await page.evaluate(() => (document.querySelector('#clive-player-inner') || document.body).innerText);
  ok('A04-01 koniec po zgłoszeniu bólu: „Trening zakończony”, bez „Świetna robota” i „Plan tygodnia wykonany”', /Trening zakończony/.test(fin) && !/Świetna robota|Plan tygodnia wykonany/.test(fin) && /Trener dostał zgłoszenie/.test(fin), fin.slice(0, 300));
  ok('bez błędów JS', errors.length === 0, errors.join(' | '));
  await browser.close();
  console.log(failed ? `\n${failed} FAIL` : '\nWszystko OK');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
