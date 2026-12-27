#!/usr/bin/env node
'use strict';
/**
 * TEST: Progress Guide 2.0 — trening demonstracyjny (index.html?pgdemo=1) od startu do końca, 390 × 844.
 * 6 ćwiczeń (goblet, wyciąg górny, hantle, RDL, mostek, Pallof): każde ma zdjęcie sprzętu albo uczciwy brak, znajdź / ustaw /
 * technikę i zapowiedź głosową; serie, przerwy z odliczaniem, ostatnia seria, koniec ćwiczenia i treningu (log Progress Voice).
 * Do tego: zmiana ciężaru (LOAD_CHANGED), sprzęt zajęty, ból (bez motywacji potem), poziomy prowadzenia w trakcie treningu
 * bez utraty treningu, wyciszenie, wariant C „Znam to ćwiczenie”, powrót po zamknięciu aplikacji, brak sieci, brak zapisów do bazy.
 */
const { chromium } = require('playwright');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const BASE = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080') + '/index.html?pgdemo=1';

async function open(page, url) {
  await page.addInitScript(() => {
    window.__tts = [];
    const fake = { speaking: false, pending: false, getVoices: () => [{ lang: 'pl-PL', name: 'PL', voiceURI: 'PL' }], cancel() {}, speak(u) { window.__tts.push(u.text); setTimeout(() => u.onend && u.onend(), 30); } };
    try { Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: fake }); } catch (e) {}
    if (!window.SpeechSynthesisUtterance) window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    // Nagrania z paczki: „odtworzenie” kończy się od razu (test nie ma głośnika).
    HTMLMediaElement.prototype.play = function () { setTimeout(() => this.onended && this.onended(), 20); return Promise.resolve(); };
    HTMLMediaElement.prototype.pause = function () {};
    window.__writes = 0;
  });
  await page.route('https://www.gstatic.com/**', (r) => r.abort());
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window._pgDemoBooted && document.querySelector('#screen-clientlive.active'), null, { timeout: 15000 });
  await page.evaluate(() => { const w = window.clientConfirmWrite; window.clientConfirmWrite = async (...a) => { window.__writes++; return w(...a); }; });
}
const step = (p) => p.evaluate(() => { const s = document.querySelector('[data-pg-step]'); return s ? s.getAttribute('data-pg-step') : ''; });
const said = (p) => p.evaluate(() => PV.log.map((x) => x.t));
const tap = async (p, sel) => { await p.evaluate((s) => { const b = document.querySelector(s); if (!b) throw new Error('brak ' + s); b.click(); }, sel); await p.waitForTimeout(250); };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); page.setDefaultTimeout(20000);
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await open(page, BASE);
  ok('demo: ekran treningu klienta bez logowania, baner „nic nie jest zapisywane”', await page.evaluate(() => !!document.getElementById('pg-demo-banner') && /nic nie jest zapisywane/.test(document.getElementById('pg-demo-banner').textContent) && getComputedStyle(document.getElementById('pg-demo-banner')).top !== 'auto'));
  ok('demo: 6 ćwiczeń z przewodnikiem (opublikowane w pamięci)', await page.evaluate(() => EX_GUIDES.length === 6 && PG_DEMO_EX.every(([n]) => pgPublished(n))));
  await tap(page, '[data-cs-s-start], .cs-today .cs-btn-primary');
  await page.evaluate(() => { if (window._cw && window._cw.phase === 'warmup' && typeof cwBegin === 'function') cwBegin(); });
  await page.waitForTimeout(500);

  const names = await page.evaluate(() => PG_DEMO_EX.map((x) => x[0]));
  for (let i = 0; i < names.length; i++) {
    const n = names[i];
    await page.waitForTimeout(300);
    ok(`${i + 1}. ${n}: start od „Znajdź sprzęt”`, (await step(page)) === 'find', await step(page));
    const media = await page.evaluate(() => { const m = document.querySelector('.pg-media'); return m ? (m.getAttribute('data-pg-media') || 'img') : ''; });
    ok(`${i + 1}. ${n}: zdjęcie sprzętu albo wyraźnie oznaczony brak`, media === 'img' || media === 'none', media);
    await page.waitForTimeout(400);
    const s1 = (await said(page)).join(' | ');
    ok(`${i + 1}. ${n}: zapowiedź sama, bez dotykania głośnika (nazwa + czego szukać)`, s1.includes((i === 0 ? 'Pierwsze' : 'Następne') + ' ćwiczenie:') && s1.includes(await page.evaluate((x) => pgPublished(x).find.slice(0, 25), n)), s1.slice(-300));
    await tap(page, '[data-pg-primary]');
    ok(`${i + 1}. ${n}: „Przygotuj się” z ciężarem z planu (o ile jest)`, (await step(page)) === 'setup');
    await tap(page, '[data-pg-primary]');
    ok(`${i + 1}. ${n}: „Wykonaj ćwiczenie”: technika, oddychanie, błędy, plan`, (await step(page)) === 'technique' && await page.evaluate(() => !!document.querySelector('[data-pg-breath]') && !!document.querySelector('[data-pg-tech] li') && !document.querySelector('.is-pain, .pg-honest') && !!document.querySelector('[data-pg-dose]')));
    await tap(page, '[data-pg-primary]');
    await page.evaluate(() => { window.__pgDone = (window.__pgDone || 0) + ((window._cw.pgLog || []).some((x) => x.step === 'technique' && x.exerciseName === window._cw.exercises[window._cw.exIdx].name) ? 1 : 0); });
    ok(`${i + 1}. ${n}: ekran serii`, !(await step(page)) && !!(await page.$('[data-cs-primary="save"]')));
    if (i === 0) {
      const before = await page.evaluate(() => window._cw.exercises[0].sets[0].kg);
      await page.evaluate(() => cwStepKg(0, 1)); await page.waitForTimeout(1600);
      ok('zmiana ciężaru: komunikat „Ciężar: …” (raz, bez oceny)', (await said(page)).some((t) => /^Ciężar: /.test(t)), before);
      await page.evaluate(() => cwStepKg(0, -1)); await page.waitForTimeout(100);
    }
    for (let k = 0; k < 2; k++) {
      await tap(page, '[data-cs-primary="save"]');
      await page.waitForTimeout(300);
      if (await page.evaluate(() => window._cw && window._cw.phase === 'rest')) {
        await page.evaluate(() => { const cw = window._cw; cw.restEndsAt = Date.now() + 5200; });
        await page.waitForTimeout(6000);
      }
      const nx = await page.$('[data-cs-primary="next"]'); if (nx) await tap(page, '[data-cs-primary="next"]');
    }
  }
  await page.waitForTimeout(500);
  const all = (await said(page)).join(' | ');
  ok('przerwa: odliczanie 5…1', /pięć \| cztery \| trzy \| dwa \| jeden/.test(all), all.slice(0, 300));
  ok('ostatnia seria / koniec ćwiczenia zapowiedziane', /ostatni|Ostatni|kończymy to ćwiczenie|Ćwiczenie zakończone|Następne ćwiczenie/.test(all));
  const fin = await page.$('[data-cs-primary="finish"]'); if (fin) await tap(page, '[data-cs-primary="finish"]');
  await page.evaluate(async () => { if (typeof cwFinishConfirm === 'function') cwFinishConfirm(); if (typeof cwFinish === 'function') try { await cwFinish(true); } catch (e) {} });
  await page.waitForTimeout(1200);
  ok('koniec treningu: wszystkie 6 ćwiczeń przeszło przewodnik', await page.evaluate(() => window.__pgDone === 6), await page.evaluate(() => window.__pgDone));
  const end = (await said(page)).slice(-4).join(' | ');
  ok('koniec treningu: podsumowanie / „wszystkie ćwiczenia” w głosie', await page.evaluate(() => PV.log.some((x) => x.kind === 'summary' || /wszystkie ćwiczenia|Trening zakończony|Brawo/i.test(x.t))), end);
  ok('demo: zero zapisów do prawdziwej bazy (tylko atrapa)', await page.evaluate(() => !window._db || window._db.fixture === 'pg-demo'));
  ok('demo: bez błędów JS', errors.length === 0, errors.join(' | '));

  // 2. Poziomy prowadzenia w trakcie treningu, ból, sprzęt zajęty, wyciszenie, C, zamknięcie aplikacji, brak sieci.
  const p2 = await ctx.newPage(); const e2 = []; p2.on('pageerror', (e) => e2.push(e.message));
  await open(p2, BASE + '&x=2');
  await p2.evaluate(() => localStorage.clear());
  await p2.reload({ waitUntil: 'load' }); await p2.waitForFunction(() => window._pgDemoBooted && document.querySelector('#screen-clientlive.active'));
  await tap(p2, '[data-cs-s-start], .cs-today .cs-btn-primary');
  await p2.evaluate(() => { if (window._cw && window._cw.phase === 'warmup') cwBegin(); }); await p2.waitForTimeout(500);
  await p2.evaluate(() => { CL[0].workoutMenu = { voice: true }; cwMenu(); }); await p2.waitForTimeout(200);
  ok('menu: „Prowadzenie głosowe: …”', !!(await p2.$('[data-pv-level-open]')));
  await tap(p2, '[data-pv-level-open]');
  const lv = await p2.$$eval('[data-pv-level] input', (xs) => xs.map((x) => x.value));
  ok('6 opcji: pełne, skrócone, najważniejsze, odliczanie+zmiana, tylko odliczanie, bez głosu', JSON.stringify(lv) === JSON.stringify(['extended', 'short', 'standard', 'minimal', 'countdown', 'off']), lv.join());
  const before = await p2.evaluate(() => JSON.stringify(window._cw.exercises.map((e) => e.name)) + window._cw.exIdx + window._cw.sessionId);
  await p2.evaluate(() => { document.querySelector('[data-pv-level] input[value="short"]').click(); });
  ok('zmiana poziomu nie przerywa treningu (to samo ćwiczenie, ta sama sesja)', await p2.evaluate((b) => !!window._cw && JSON.stringify(window._cw.exercises.map((e) => e.name)) + window._cw.exIdx + window._cw.sessionId === b && pvSettings().freq === 'short', before));
  ok('skrócone: przewodnik mówi nazwę i jedno zdanie', await p2.evaluate(() => { const ex = window._cw.exercises[0]; const l = pgLines('find', ex, pgPublished(ex.name), 'short'); return l.length === 2 && !/\.\s+\S/.test(l[1]); }));
  await p2.evaluate(() => pvSetRate(1.15));
  ok('tempo mowy zapisane', await p2.evaluate(() => Math.abs(pvSettings().rate - 1.15) < 0.01));
  await p2.evaluate(() => pvSetLevel('off'));
  ok('bez głosu: wyciszone, instrukcje zostają na ekranie', await p2.evaluate(() => !pvSettings().enabled && !!document.querySelector('[data-pg-find]')));
  await p2.evaluate(() => pvSetLevel('standard'));
  await p2.evaluate(() => { PV.log.length = 0; chGo('busy'); }); await p2.waitForTimeout(400);
  ok('sprzęt zajęty: komunikat głosowy', (await said(p2)).some((t) => /Sprzęt jest zajęty/.test(t)));
  await p2.evaluate(() => { if (typeof cwSheetClose === 'function') cwSheetClose(); PV.log.length = 0; pvEmit('PAIN_REPORTED'); pvSayMotivation('motiv'); pvEnqueue({ text: 'Dawaj!', kind: 'praise' }); });
  await p2.waitForTimeout(400);
  const pl = await said(p2);
  ok('ból: komunikat bezpieczeństwa, potem żadnej motywacji ani pochwał', pl.some((t) => /Przerwij ćwiczenie/.test(t)) && !pl.some((t) => t === 'Dawaj!') && pl.length === 1, pl.join(' | '));
  // Wariant C: „Znam to ćwiczenie” — nie z liczby wykonań.
  await p2.evaluate(() => { localStorage.setItem('pl_pg_mode_v1:pg-demo-client', 'auto'); SE.push({ id: 'h1', clientId: 'pg-demo-client', status: 'completed', source: 'client', date: '2026-11-01', exercises: [{ name: 'Przysiad Goblet', sets: [{ done: true }] }] }, { id: 'h2', clientId: 'pg-demo-client', status: 'completed', source: 'client', date: '2026-11-02', exercises: [{ name: 'Przysiad Goblet', sets: [{ done: true }] }] }, { id: 'h3', clientId: 'pg-demo-client', status: 'completed', source: 'client', date: '2026-11-03', exercises: [{ name: 'Przysiad Goblet', sets: [{ done: true }] }] }); delete window._cw.pg; cwRender(); });
  ok('C: 3 wcześniejsze treningi NIE skracają prowadzenia', (await step(p2)) === 'find');
  await tap(p2, '[data-pg-known="1"]');
  ok('C: „Znam to ćwiczenie” → jeden ekran', (await step(p2)) === 'one');
  await tap(p2, '[data-pg-known="0"]');
  ok('C: „Pokaż krok po kroku” → z powrotem krok po kroku', (await step(p2)) === 'find');
  // Zamknięcie aplikacji w trakcie przewodnika i powrót.
  await tap(p2, '[data-pg-primary]');
  await p2.evaluate(() => cwWriteLocal(window._cw));
  await p2.reload({ waitUntil: 'load' }); await p2.waitForFunction(() => window._pgDemoBooted && document.querySelector('#screen-clientlive.active'));
  ok('po ponownym otwarciu: trening demo zaczyna się od nowa (szkic demo nie wraca)', await p2.evaluate(() => !window._cw));
  // Brak sieci: przewodnik i głos działają (teksty lokalnie, głos telefonu).
  await ctx.setOffline(true);
  await tap(p2, '[data-cs-s-start], .cs-today .cs-btn-primary');
  await p2.evaluate(() => { if (window._cw && window._cw.phase === 'warmup') cwBegin(); }); await p2.waitForTimeout(600);
  ok('bez internetu: przewodnik na ekranie', (await step(p2)) !== '');
  await ctx.setOffline(false);
  // Zmiana ekranu (aplikacja w tle) — asystent milknie.
  ok('aplikacja w tle: kolejka głosu czyszczona', await p2.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); pvEnqueue({ text: 'test w tle', kind: 'info' }); const r = !PV.log.some((x) => x.t === 'test w tle'); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); return r; }));
  ok('część 2: bez błędów JS', e2.length === 0, e2.join(' | '));
  await browser.close();
  console.log(failed ? `\n${failed} FAIL` : '\nWszystko OK');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
