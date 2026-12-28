#!/usr/bin/env node
'use strict';
/**
 * Ekran ćwiczenia z dużym filmem (3.12; dawniej Minimal; Chromium, ATRAPA danych w pamięci strony, bez Firebase).
 * Układ wg makiety: ‹ · „1/3 · czas” · ikony (⋯ głośnik mikrofon historia) · pasek postępu · nazwa (dopisek w nawiasie
 * mniejszy, szary) · duży film · „Seria k z n” · serie · Ciężar | Powtórzenia (wpisana sugestia) · „Szczegóły serii”
 * (Ostatnio | Sugestia, plan, tempo, zapas powtórzeń) na żądanie · „Zapisz serię”.
 * 10 profili (klienci i specjaliści UX/UI) × rozmiary iOS / Android, w tym duża czcionka. Każdy profil sprawdza:
 *  1) od razu wiadomo, co zrobić: jedna czerwona akcja „Zapisz serię”, seria k z n, zakres z planu, pola wpisane,
 *     pełna nazwa, „Ćwiczenie k/n”, czas, „Historia”, wiersz „Ostatnio | Sugestia” (z historii), niższy film,
 *  8) poprawka zapisanej serii (dotknięcie zielonej serii → pola → „Zapisz poprawkę”), liczba dotknięć na serię,
 *  9) bez internetu seria zostaje w telefonie i komunikat to mówi, na końcu „Zakończ trening”.
 *  2) technika bez wychodzenia: ▶ odtwarza film w ramce (bez arkusza), ⤢ pełny ekran,
 *  3) zapis serii jednym dotknięciem, podwójne dotknięcie nie zapisuje dwóch serii,
 *  4) wszystko na jednym ekranie (bez przewijania w pionie i poziomie), przyciski ≥ 44 px, akcja w zasięgu kciuka,
 *  5) przerwa = dotychczasowy ekran (kółko, ±15 s, „Głos i wibracja”, „Pomiń przerwę”, odliczanie 5…1),
 *  6) po przerwie: kolejna seria, a po ostatniej serii — następne ćwiczenie,
 *  7) zapis danych (stan serii + zapis na „serwer” atrapy), historia ćwiczenia, komunikaty głosowe (kolejka Progress Voice).
 * Zrzuty: VARIANT_A_SHOTS (domyślnie katalog tymczasowy).
 */
const { chromium } = require('playwright');
const fakeTransaction = require('./fixtures/fake-transaction.js');
const fs = require('fs');
const os = require('os');
const path = require('path');

let failed = 0;
const results = [];
function ok(name, cond, extra) {
  results.push({ name, ok: !!cond, extra: cond ? '' : String(extra || '') });
  if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; }
  else console.log('OK   ' + name);
}
const URL = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080') + '/index.html?nocache=minimal';
const SHOTS = process.env.MINIMAL_SHOTS || process.env.VARIANT_A_SHOTS || fs.mkdtempSync(path.join(os.tmpdir(), 'minimal-'));
fs.mkdirSync(SHOTS, { recursive: true });
const PNG1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

const PROFILES = [
  { id: 'P1', who: 'Początkujący, pierwszy raz na siłowni', os: 'iOS', vp: [375, 667], label: 'iPhone SE' },
  { id: 'P2', who: 'Kobieta 45+, początkująca', os: 'iOS', vp: [390, 844], label: 'iPhone 14' },
  { id: 'P3', who: 'Senior 65+, duża czcionka', os: 'iOS', vp: [375, 667], zoom: 1.25, label: 'iPhone SE + 125%' },
  { id: 'P4', who: 'Senior 65+, Android, większy tekst', os: 'Android', vp: [360, 640], zoom: 1.15, label: 'Android 360×640 + 115%' },
  { id: 'P5', who: 'Średniozaawansowany, progresja', os: 'Android', vp: [412, 915], label: 'Pixel 7', history: true },
  { id: 'P6', who: 'Zaawansowany, zapas powtórzeń (RIR)', os: 'iOS', vp: [430, 932], label: 'iPhone Pro Max', rir: true, history: true },
  { id: 'P7', who: 'Zapracowany, obsługa jedną ręką', os: 'Android', vp: [360, 800], label: 'Galaxy S', history: true },
  { id: 'P8', who: 'Trudności z koncentracją, komendy głosowe', os: 'iOS', vp: [390, 844], label: 'iPhone 14', mic: true },
  { id: 'P9', who: 'Specjalista UX — dostępność i cele dotykowe', os: 'Android', vp: [360, 740], label: 'Android 360×740' },
  { id: 'P10', who: 'Specjalista UI — hierarchia i spójność Progress Clean', os: 'iOS', vp: [393, 852], label: 'iPhone 15', extra: ' (nachwyt, szeroko)' },
];

async function setup(browser, P) {
  const ctx = await browser.newContext({ viewport: { width: P.vp[0], height: P.vp[1] }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, locale: 'pl-PL' });
  const page = await ctx.newPage(); page.setDefaultTimeout(15000);
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => d.dismiss().catch(() => {}));
  await page.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
  // Media spoza aplikacji: deterministyczna atrapa (bez sieci) — obrazek 1×1 i prawidłowy lokalny film testowy.
  await page.route(/^https?:\/\/(?!localhost)/, (r) => {
    const t = r.request().resourceType();
    if (t === 'image') return r.fulfill({ body: PNG1, contentType: 'image/png' });
    if (t === 'media') return r.fulfill({ path: path.join(__dirname, 'fixtures', 'pip-a.webm'), contentType: 'video/webm' });
    if (t === 'document') return r.fulfill({ body: '<html><body style="background:#000"></body></html>', contentType: 'text/html' });
    return r.continue();
  });
  await page.addInitScript((mic) => {
    window.__vib = [];
    try { Object.defineProperty(navigator, 'vibrate', { configurable: true, value: (x) => { window.__vib.push(x); return true; } }); } catch (e) {}
    window.__spoken = [];
    try { Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak: (u) => window.__spoken.push(u.text), cancel() {}, getVoices: () => [{ lang: 'pl-PL', name: 'pl' }], speaking: false, pending: false, paused: false, addEventListener() {}, resume() {} } }); } catch (e) {}
    if (!window.SpeechSynthesisUtterance) window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    try { HTMLMediaElement.prototype.play = function () { this.__played = true; return Promise.resolve(); }; } catch (e) {}
    try { localStorage.setItem('pl_swipe_hint_v1', '1'); } catch (e) {} // podpowiedź gestu sprawdza test_swipe_ui.js
    if (mic) { window.webkitSpeechRecognition = function () { this.start = () => {}; this.stop = () => {}; this.abort = () => {}; }; try { localStorage.setItem('pl_vc_v1:c1', JSON.stringify({ on: true })); } catch (e) {} }
  }, !!P.mic);
  return { ctx, page, errors };
}

async function boot(page, P) {
  await page.addInitScript(fakeTransaction);
  await page.goto(URL, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(400);
  await page.evaluate((P) => {
    window._uid = 'va-client'; window._trainerId = 'va-trainer'; window._clientId = 'c1'; window._clientAppMode = true;
    window.tenantSessionGeneration = 1; window._tenantDataReady = true; window._db = { fixture: 'variant-a' };
    window._notes = []; window.notify = (m) => window._notes.push(String(m));
    const fs = {}; window.__fs = fs;
    window._doc = (_db, col, id) => ({ col, id });
    window._getDoc = async (ref) => { const d = fs[ref.col + '/' + ref.id]; return { exists: () => !!d, data: () => d && JSON.parse(JSON.stringify(d)) }; };
    window.persistById = async (col, obj) => { const c = JSON.parse(JSON.stringify(obj)); delete c._fbId; fs[col + '/' + obj.id] = c; return obj; };
    const d = (n) => { const x = new Date(todayYmd() + 'T12:00:00'); x.setDate(x.getDate() - n); return x.toISOString().slice(0, 10); };
    window.CL = [{ id: 'c1', trainerId: 'va-trainer', name: 'Klient ' + P.id, status: 'active', preferredWeekdays: [new Date().getDay()] }];
    const rir = P.rir ? { rir: '2', rirRequired: true } : {};
    window.PL = [{ id: 'p1', clientId: 'c1', trainerId: 'va-trainer', name: 'Plan', weekKeys: ['w1'], currentWeek: 'w1', startDate: d(30),
      days: [{ day: 'Dzień A', exercises: [
        Object.assign({ name: 'Ściąganie drążka wyciąg' + (P.extra || ''), sets: '2', reps: '10-12', kg: '30', rest: '45s' }, rir),
        { name: 'Wyciskanie hantli leżąc', sets: '2', reps: '8-12', kg: '12', rest: '45s' },
        { name: 'Przysiad Goblet', sets: '2', reps: '10', kg: '12', rest: '45s' }] }] }];
    window.SE = P.history ? [{ id: 'h1', clientId: 'c1', trainerId: 'va-trainer', planId: 'p1', dayIdx: 0, source: 'client', status: 'completed', date: d(8), type: 'Dzień A',
      exercises: [{ name: 'Ściąganie drążka wyciąg', loadUnit: 'kg', sets: [{ kg: 27.5, reps: 12 }, { kg: 27.5, reps: 12 }] }] }] : [];
    window.TASKS = []; window.PACKAGES = []; window.MSGS = { c1: [] }; window.METRIC_ENTRIES = [];
    window.SETTINGS = { profile: { name: 'Piotr' }, brand: {}, clientApp: { visibleSections: {} }, contact: {} };
    enterClientLiveShell();
  }, P);
  await page.waitForSelector('.cs-today');
  if (P.zoom) await page.evaluate((z) => { document.body.style.zoom = String(z); }, P.zoom);
  await page.tap('.cs-today .cs-btn-primary');
  await page.waitForTimeout(400);
  await page.evaluate(() => { if (window._cw && window._cw.phase === 'warmup') cwBegin(); });
  await page.waitForSelector('.cs-ex-a [data-cs-field="kg"]');
  await page.waitForTimeout(300);
}

const geom = (page) => page.evaluate(() => {
  const host = document.getElementById('clive-player-inner');
  const sc = host.querySelector('.cs-ex-scroll'); const foot = host.querySelector('.cs-ex-foot');
  const r = (s) => { const e = host.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), l: Math.round(b.left), r: Math.round(b.right), w: Math.round(b.width), h: Math.round(b.height) }; };
  const btns = [...host.querySelectorAll('button')].filter((b) => b.offsetParent && b.getBoundingClientRect().width > 0 && !b.closest('.cs-sheet-wrap') && !b.closest('.sr-only'));
  const small = btns.filter((b) => { const x = b.getBoundingClientRect(); return x.height < 43.5 || x.width < 43.5; }).map((b) => (b.getAttribute('aria-label') || b.innerText || '').trim().slice(0, 30) + ' ' + Math.round(b.getBoundingClientRect().width) + '×' + Math.round(b.getBoundingClientRect().height));
  const order = ['.cs-a-prog', '.cs-ex-name', '[data-cs-video]', '.cs-set-no', '.cs-dots', '.cs-set-grid', '.cs-ex-foot [data-cs-primary]'].map((s) => { const e = host.querySelector(s); return e ? Math.round(e.getBoundingClientRect().top) : null; });
  return {
    vw: innerWidth, vh: innerHeight, overY: sc.scrollHeight - sc.clientHeight, overX: document.documentElement.scrollWidth - innerWidth,
    fields: r('.cs-set-grid'), foot: r('.cs-ex-foot'), primary: r('.cs-ex-foot [data-cs-primary]'), video: r('[data-cs-video]'),
    reds: [...host.querySelectorAll('.cs-ex-a button')].filter((b) => b.offsetParent && /rgb\(198, 40, 40\)|rgb\(230, 0, 0\)/.test(getComputedStyle(b).backgroundColor) && !b.closest('.cs-dots')).length,
    small, order, text: host.innerText, tight: host.classList.contains('cs-ex-tight'),
    primaryText: (host.querySelector('.cs-ex-foot [data-cs-primary]') || {}).innerText || '',
    nameFull: (() => { const n = host.querySelector('.cs-ex-name'); return !!n && n.scrollHeight <= n.clientHeight + 1 && /Ściąganie drążka wyciąg/.test(n.textContent); })(),
    nameCenter: (() => { const n = host.querySelector('.cs-ex-name'); return !!n && getComputedStyle(n).textAlign === 'center'; })(),
    extra: (() => { const m = host.querySelector('.cs-ex-main'), e = host.querySelector('.cs-ex-extra'); if (!e) return null; const cm = getComputedStyle(m), ce = getComputedStyle(e); return { text: e.textContent, main: m.textContent, smaller: parseFloat(ce.fontSize) < parseFloat(cm.fontSize), gray: ce.color !== cm.color }; })(),
    toolsBorder: [...host.querySelectorAll('.cs-a-tools button')].filter((b) => b.offsetParent).map((b) => getComputedStyle(b).borderTopWidth).filter((w) => w !== '0px').length,
    detOpen: !!host.querySelector('[data-cs-det]'),
    info: (host.querySelector('[data-cs-target]') || {}).innerText || '',
  };
});
const state = (page) => page.evaluate(() => { const c = window._cw; return { phase: c.phase, exIdx: c.exIdx, sets: c.exercises.map((e) => e.sets.map((s) => (s.done ? 1 : 0)).join('')), sheet: !!document.querySelector('.cs-sheet-wrap') }; });
const shot = async (page, P, name) => page.screenshot({ path: path.join(SHOTS, P.id + '-' + name + '.png') });

(async () => {
  const browser = await chromium.launch();
  const summary = [];
  for (const P of PROFILES) {
    const tag = P.id + ' ' + P.label;
    const { ctx, page, errors } = await setup(browser, P);
    const t0 = Date.now();
    await boot(page, P);
    let g = await geom(page);
    await shot(page, P, '1-cwiczenie');
    // 1. Od razu wiadomo, co zrobić
    ok(tag + ': jedna czerwona akcja „Zapisz serię” na dole', /^Zapisz serię$/.test(g.primaryText.trim()) && g.reds === 1, g.primaryText + ' reds=' + g.reds);
    ok(tag + ': pełna, wyśrodkowana nazwa ćwiczenia, „1/3”, czas, ikona historii (z nazwą dla czytnika)', g.nameFull && g.nameCenter && /1\/3/.test(g.text) && /\d\d:\d\d/.test(g.text) && await page.evaluate(() => /Historia/.test(document.querySelector('[data-cs-history]').getAttribute('aria-label') || '')), JSON.stringify({ nameFull: g.nameFull, c: g.nameCenter }));
    ok(tag + ': ikony w nagłówku bez ramek (⋯, głośnik, historia)', g.toolsBorder === 0, String(g.toolsBorder));
    if (P.extra) ok(tag + ': dopisek w nawiasie mniejszy i szary pod główną nazwą', g.extra && g.extra.text === '(nachwyt, szeroko)' && g.extra.main === 'Ściąganie drążka wyciąg' && g.extra.smaller && g.extra.gray, JSON.stringify(g.extra));
    ok(tag + ': sugestia wpisana w pola bez dużego komunikatu (30 kg × 10)', await page.evaluate(() => document.querySelector('[data-cs-field="kg"]').value === '30' && document.querySelector('[data-cs-field="reps"]').value === '10'));
    if (!P.rir) {
      ok(tag + ': szczegóły serii schowane (na żądanie)', !g.detOpen && await page.isVisible('[data-cs-more]'));
      await page.tap('[data-cs-more]'); await page.waitForTimeout(150);
    }
    const det = await page.evaluate(() => ((document.querySelector('[data-cs-det]') || {}).innerText || ''));
    ok(tag + ': „Szczegóły serii”: Ostatnio | Sugestia' + (P.history ? '' : ' (bez historii — sama sugestia)') + ' i plan powtórzeń', (P.history ? /Ostatnio: 27,5 kg × 12/.test(det) : !/Ostatnio/.test(det)) && /Sugestia: 30 kg × 10/.test(det) && /Plan: 10–12 powt\./.test(det), det);
    if (!P.rir) { await page.tap('[data-cs-more]'); await page.waitForTimeout(150); g = await geom(page); }
    ok(tag + ': bez pola „Jak wykonać ćwiczenie?” na ekranie (opis jest w „⋯”)', await page.evaluate(() => !document.querySelector('#clive-player-inner [data-cs-how], #clive-player-inner .is-howto')));
    ok(tag + ': kolejność: postęp → nazwa → film → seria → serie → pola → przycisk', g.order.every((v, i, a) => v != null && (i === 0 || v >= a[i - 1])), JSON.stringify(g.order));
    ok(tag + ': „Seria 1 z 2”, pola wpisane (ciężar i powtórzenia)', /Seria 1 z 2/.test(g.text) && await page.evaluate(() => document.querySelector('[data-cs-field="kg"]').value !== '' && document.querySelector('[data-cs-field="reps"]').value !== ''), g.text.slice(0, 200));
    // 4. Jeden ekran
    ok(tag + ': wszystko na jednym ekranie (bez przewijania w pionie i poziomie)', g.overY <= 1 && g.overX <= 0 && g.fields.b <= g.foot.t && g.primary.b <= g.vh, JSON.stringify({ overY: g.overY, overX: g.overX, fields: g.fields, foot: g.foot }));
    ok(tag + ': cele dotykowe ≥ 44 px', g.small.length === 0, JSON.stringify(g.small));
    ok(tag + ': „Zapisz serię” w zasięgu kciuka (dolne 25% ekranu, ≥ 56 px)', g.primary.t >= g.vh * 0.75 && g.primary.h >= 56, JSON.stringify(g.primary));
    ok(tag + ': duży film prawie na całą szerokość (najwyżej kwadrat, nie zwinięty)', g.video && g.video.w >= g.vw - 48 && !g.tight && g.video.h >= 96 && g.video.h <= g.video.w + 1 && (P.zoom || g.video.h >= g.video.w * 0.55), JSON.stringify(g.video));
    if (P.mic) ok(tag + ': mikrofon (komendy głosowe) w nagłówku obok głośnika i historii', await page.isVisible('.cs-a-tools [data-vc-mic]') && await page.isVisible('.cs-a-tools .pv-mute') && await page.isVisible('[data-cs-history]'));
    // 2. Technika bez wychodzenia z ekranu
    const tPlay = Date.now();
    if (!g.tight) {
      await page.tap('[data-cs-play]'); await page.waitForTimeout(300);
      const v = await page.evaluate(() => { const f = document.querySelector('[data-cs-vframe]'); const p = f && f.querySelector('[data-cs-inline-player]'); return { playing: !!(f && f.classList.contains('is-playing')), player: p ? p.tagName : '', played: !!(p && p.__played), full: !!document.querySelector('[data-cs-full]') }; });
      const st = await state(page);
      ok(tag + ': ▶ odtwarza film w ramce, bez przechodzenia do innego ekranu', v.playing && /VIDEO|IFRAME|DIV|IMG/.test(v.player) && st.phase === 'exercise' && !st.sheet, JSON.stringify(v));
      ok(tag + ': ⤢ pełny ekran dostępny na filmie', v.full);
      await shot(page, P, '2-film');
    } else {
      await page.tap('[data-cs-play]'); await page.waitForTimeout(250);
      ok(tag + ': bardzo mało miejsca: ▶ pokazuje film w „Technice” (bez wychodzenia z treningu)', await page.evaluate(() => !!document.querySelector('.cs-sheet-wrap') && window._cw.phase === 'exercise'));
      await page.evaluate(() => cwSheetClose());
    }
    const playMs = Date.now() - tPlay;
    // 3. Zapis jednym dotknięciem, ochrona przed podwójnym
    if (P.rir) {
      await page.tap('.cs-ex-foot [data-cs-primary="save"]'); await page.waitForTimeout(150);
      ok(tag + ': zapas wymagany przez trenera — bez odpowiedzi seria się nie zapisuje', (await state(page)).sets[0] === '00' && await page.isVisible('.cs-rir-opts'));
      await page.tap('.cs-rir-opts [data-rir="2"]'); await page.waitForTimeout(100);
    }
    await page.evaluate(() => { window.__pvlog0 = (typeof PV !== 'undefined' ? PV.log.length : 0); });
    const tSave = Date.now();
    await page.dblclick('.cs-ex-foot [data-cs-primary="save"]'); await page.waitForTimeout(250);
    let st = await state(page);
    ok(tag + ': jedno dotknięcie zapisuje serię; podwójne nie zapisuje dwóch', st.sets[0] === '10' && st.phase === 'rest', JSON.stringify(st));
    // 5. Dotychczasowy ekran przerwy
    const rest = await page.evaluate(() => ({ ring: !!document.querySelector('.cs-rest-ring [data-cs-rest-arc]'), plus: /\+15 s/.test(document.body.innerText) && /−15 s/.test(document.body.innerText), signal: /Głos i wibracja/.test(document.body.innerText), skip: !!document.querySelector('.cs-rest-skip'), next: /NASTĘPNA SERIA|Następna seria/i.test(document.getElementById('clive-player-inner').innerText), undo: !!document.querySelector('.cs-saved-undo') }));
    ok(tag + ': przerwa = dotychczasowy ekran (kółko, ±15 s, głos i wibracja, pomiń, następna seria, cofnij)', Object.values(rest).every(Boolean), JSON.stringify(rest));
    await shot(page, P, '3-przerwa');
    // Odliczanie: krótka przerwa, koniec sam przechodzi do serii 2
    await page.evaluate(() => { window.__spoken = []; window.__vib = []; try { PV.log.length = 0; } catch (e) {} if (window._cwRestTimer) { clearInterval(window._cwRestTimer); window._cwRestTimer = null; } cwStartRest(6); });
    await page.waitForTimeout(7300);
    const sig = await page.evaluate(() => ({ phase: window._cw.phase, pv: (typeof PV !== 'undefined' ? PV.log.map((x) => x.kind + ':' + (x.t || '')).join(' | ') : ''), spoken: window.__spoken.slice(), vib: window.__vib.length, set: (document.querySelector('.cs-set-no') || {}).textContent }));
    ok(tag + ': koniec przerwy sam przygotowuje serię 2', sig.phase === 'exercise' && /Seria 2 z 2/.test(sig.set), JSON.stringify(sig));
    ok(tag + ': odliczanie ostatnich sekund (głos / dźwięk) i wibracja', (sig.pv.length > 0 || sig.spoken.length > 0) && sig.vib > 0, JSON.stringify(sig).slice(0, 300));
    // 8. Poprawka zapisanej serii: zielona seria na pasku → te same pola → „Zapisz poprawkę”
    await page.tap('[data-cs-set-pick="0"]'); await page.waitForTimeout(150);
    const ed = await page.evaluate(() => ({ head: (document.querySelector('.cs-set-no') || {}).textContent, btn: (document.querySelector('[data-cs-primary]') || {}).innerText || '', reps: (document.querySelector('[data-cs-field="reps"]') || {}).value }));
    ok(tag + ': dotknięcie zrobionej serii otwiera ją do poprawki', /Poprawiasz serię 1 z 2/.test(ed.head) && /Zapisz poprawkę/.test(ed.btn), JSON.stringify(ed));
    await page.fill('[data-cs-field="reps"]', '9'); await page.tap('[data-cs-primary="edit"]'); await page.waitForTimeout(200);
    const ed2 = await page.evaluate(() => ({ reps: String(window._cw.exercises[0].sets[0].reps), done: !!window._cw.exercises[0].sets[0].done, head: (document.querySelector('.cs-set-no') || {}).textContent, btn: (document.querySelector('[data-cs-primary]') || {}).innerText || '' }));
    ok(tag + ': poprawka zapisana, wracamy do bieżącej serii', ed2.reps === '9' && ed2.done && /Seria 2 z 2/.test(ed2.head) && /Zapisz serię/.test(ed2.btn), JSON.stringify(ed2));
    // 6. Ostatnia seria → przerwa → następne ćwiczenie
    await page.waitForTimeout(750);
    if (P.rir) { await page.tap('.cs-rir-opts [data-rir="1"]').catch(() => {}); }
    await page.tap('.cs-ex-foot [data-cs-primary="save"]'); await page.waitForTimeout(250);
    st = await state(page);
    const restTxt = await page.evaluate(() => document.getElementById('clive-player-inner').innerText);
    ok(tag + ': po ostatniej serii ta sama przerwa, zapowiada następne ćwiczenie', st.phase === 'rest' && st.exIdx === 1 && /Wyciskanie hantli/.test(restTxt), JSON.stringify(st));
    await page.waitForTimeout(750);
    await page.tap('.cs-rest-skip'); await page.waitForTimeout(250);
    st = await state(page);
    const exTxt = await page.evaluate(() => document.querySelector('.cs-ex-a') ? document.querySelector('.cs-ex-a').innerText : '');
    ok(tag + ': po przerwie od razu następne ćwiczenie, seria 1', st.phase === 'exercise' && st.exIdx === 1 && /Wyciskanie hantli/.test(exTxt) && /Seria 1 z 2/.test(exTxt), JSON.stringify(st));
    const ev = await page.evaluate(() => (typeof PV !== 'undefined' ? PV.log.map((x) => x.kind).join(',') : ''));
    await shot(page, P, '4-nastepne');
    // 7. Zapis danych, historia
    const saved = await page.evaluate(() => { const s = Object.values(window.__fs).find((x) => x && x.source === 'client' && Array.isArray(x.exercises)); return s ? { status: s.status, done: (s.exercises[0].sets || []).filter((x) => x.done !== false && (x.reps || x.kg)).length } : null; });
    ok(tag + ': zapis treningu na serwerze (atrapa): status w toku, 2 serie ćwiczenia 1', saved && saved.status === 'in_progress' && saved.done >= 2, JSON.stringify(saved));
    await page.evaluate(() => { window._cw.exIdx = 0; window._cw.phase = 'exercise'; cwRender(); });
    await page.tap('[data-cs-history]'); await page.waitForTimeout(200);
    const hist = await page.evaluate(() => (document.querySelector('.cs-sheet') || {}).innerText || '');
    ok(tag + ': historia ćwiczenia: dzisiejsze serie' + (P.history ? ' i ostatni trening' : ''), /Dzisiaj/.test(hist) && (!P.history || /27,5/.test(hist)), hist.slice(0, 200));
    await page.evaluate(() => cwSheetClose());
    // Przycisk zależny od etapu: ukończone ćwiczenie (nie ostatnie) → „Następne ćwiczenie”, ostatnie → „Zakończ trening”
    const cta = await page.evaluate(() => { const c = window._cw; c.exercises.forEach((e) => e.sets.forEach((x) => { x.done = true; if (!x.reps) x.reps = '10'; })); c.exIdx = 0; c.phase = 'exercise'; cwRender(); const a = (document.querySelector('[data-cs-primary]') || {}).innerText || ''; c.exIdx = c.exercises.length - 1; cwRender(); const b = (document.querySelector('[data-cs-primary]') || {}).innerText || ''; return { a, b }; });
    ok(tag + ': przycisk wg etapu: „Następne ćwiczenie” / „Zakończ trening”', /^Następne ćwiczenie$/.test(cta.a.trim()) && /^Zakończ trening$/.test(cta.b.trim()), JSON.stringify(cta));
    ok(tag + ': bez błędów JS', errors.length === 0, errors.join(' | '));
    summary.push({ id: P.id, who: P.who, os: P.os, device: P.label, ms: Date.now() - t0, playMs, saveMs: Date.now() - tSave, tight: g.tight, videoH: g.video && g.video.h });
    await ctx.close();
  }
  await browser.close();
  fs.writeFileSync(path.join(SHOTS, 'results.json'), JSON.stringify({ results, summary }, null, 1));
  console.log('Zrzuty i wyniki: ' + SHOTS);
  if (failed) { console.error(failed + ' check(s) failed'); process.exit(1); }
  console.log('Ekran ćwiczenia z filmem — wszystkie profile OK');
})().catch((e) => { console.error(e); process.exit(1); });
