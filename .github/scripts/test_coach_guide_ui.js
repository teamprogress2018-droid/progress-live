#!/usr/bin/env node
'use strict';
/**
 * Prowadzenie treningu krok po kroku (coach-cues.js + coach-guide.js) w prawdziwym ekranie treningu, iPhone 390 × 844, atrapy Firebase:
 *  klient-początkujący: krok „Przygotuj się” z zatwierdzonymi wskazówkami (głos), „Jestem gotowy”, wskazówka „W ruchu” + „↻ Powtórz” + „Czuję ból”,
 *  kolejne zdanie przy kolejnej serii, ćwiczenie bez zatwierdzonych wskazówek bez kroku, wskazówki w „Technice” z uczciwym komunikatem,
 *  „Pomoc i opcje” → Prowadzenie → „Samodzielnie” (bez podpowiedzi), komenda głosowa „powtórz”;
 *  trener: panel „Wskazówki do ćwiczeń” (szkice AI dla Bazy Progress, zatwierdzenie zapisuje exerciseCues, nagranie głosem), karta w profilu klienta.
 */
const { chromium } = require('playwright');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const URL = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080') + '/index.html?nocache=coach-guide';
const wait = (page, ms) => page.waitForTimeout(ms);

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  page.setDefaultTimeout(20000);
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => d.dismiss());
  await page.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await wait(page, 600);
  await page.evaluate(() => {
    try { localStorage.clear(); } catch (e) {}
    window.__spoken = [];
    try { Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak: (u) => { window.__spoken.push(u.text); setTimeout(() => { u.onend && u.onend(); }, 20); }, cancel: () => {}, getVoices: () => [] } }); } catch (e) {}
    window._uid = 'cg-client'; window._trainerId = 'cg-trainer'; window._clientId = 'c1'; window._clientAppMode = true; window._pgNoBuiltin = true;
    window.tenantSessionGeneration = 1; window._tenantDataReady = true; window._db = { fixture: 'coach-guide' };
    window.__fs = {}; window.persistById = async (col, o) => { window.__fs[col + '/' + o.id] = JSON.parse(JSON.stringify(o)); return o; }; window.notify = () => {};
    // Głos telefonu (żeby sprawdzić, co asystent mówi — głos trenera bez nagrań milczy).
    localStorage.setItem('pl_pv_v1:c1', JSON.stringify({ voice: 'system' }));
    const today = todayYmd();
    window.CL = [{ id: 'c1', trainerId: 'cg-trainer', name: 'Anna Nowak', status: 'active', workoutMenu: { cue: true }, level: 'poczatkujacy', preferredWeekdays: [new Date().getDay()] }];
    const ex = (n, s, r, kg, note) => ({ name: n, sets: String(s), reps: String(r), kg: String(kg), rest: '60s', note: note || '' });
    window.PL = [{ id: 'p1', clientId: 'c1', trainerId: 'cg-trainer', name: 'Start', weekKeys: ['w1'], currentWeek: 'w1', startDate: today,
      days: [{ day: 'Dzień 1', muscles: 'Full Body', exercises: [ex('Przysiad goblet', 2, 10, 12, 'Schodź wolniej, 3 sekundy w dół'), ex('Pompki', 2, 8, 0)] }] }];
    window.SE = []; window.TASKS = []; window.PACKAGES = []; window.MSGS = { c1: [] }; window.METRIC_ENTRIES = [];
    window.SETTINGS = { profile: { name: 'Trener' }, brand: {}, clientApp: { visibleSections: {} } };
    window.EX_CUES = [
      { id: 'cue_aaaa0001', trainerId: 'cg-trainer', name: 'Przysiad Goblet', status: 'approved', prep: ['Stopy trochę szerzej niż biodra', 'Ciężar przy klatce'], move: ['Siadaj między pięty', 'Wstawaj całą stopą'], care: 'Schodź tylko tak nisko, jak jest wygodnie' },
      { id: 'cue_aaaa0002', trainerId: 'cg-trainer', name: 'Pompki', status: 'draft', prep: ['Szkic'], move: ['Szkic'] }
    ];
    enterClientLiveShell();
  });
  await page.waitForSelector('.cs-today .cs-btn-primary');
  await page.click('.cs-today .cs-btn-primary');
  await page.waitForSelector('[data-cg-prep]');
  await wait(page, 700);
  const prep = await page.evaluate(() => {
    const el = document.querySelector('[data-cg-prep]');
    const ready = document.querySelector('[data-cg-ready]').getBoundingClientRect();
    return { text: el.innerText, steps: el.querySelectorAll('.cg-steps li').length, readyIn: ready.bottom <= innerHeight && ready.height >= 44, spoken: window.__spoken.join(' | ') };
  });
  ok('początkujący: krok „Przygotuj się” z 2 zdaniami trenera i „Uważaj”', prep.steps === 2 && /Przygotuj się/.test(prep.text) && /Uważaj: Schodź tylko tak nisko/.test(prep.text), prep.text);
  ok('uczciwy komunikat: aplikacja nie ocenia ruchu', /nie ocenia Twojego ruchu/.test(prep.text));
  ok('„Jestem gotowy” widoczny bez przewijania (≥ 44 px)', prep.readyIn);
  ok('głos czyta wskazówki „Przygotuj się”', /Stopy trochę szerzej niż biodra\. Ciężar przy klatce\./.test(prep.spoken), prep.spoken);

  await page.click('[data-cg-ready]');
  await page.waitForSelector('[data-cg-cue]');
  await wait(page, 300);
  const ex1 = await page.evaluate(() => {
    const cue = document.querySelector('[data-cg-cue]'); const save = document.querySelector('[data-cs-primary="save"]').getBoundingClientRect();
    const reps = document.querySelector('[data-cs-field="reps"]').getBoundingClientRect();
    const R = (e) => { const r = e && e.getBoundingClientRect(); return r ? [Math.round(r.top), Math.round(r.bottom)] : null; }; const dbg = { cue: R(cue), note: R(cue.querySelector('[data-cg-note]')), line: R(cue.querySelector('.cg-cue-line')), act: R(cue.querySelector('.cg-cue-act')), reps: R(document.querySelector('[data-cs-field="reps"]')), save: R(document.querySelector('[data-cs-primary="save"]')), foot: R(document.querySelector('.cs-ex-foot')), body: [...document.querySelectorAll('.cs-ex-body > *')].map((e) => e.className.split(' ')[0] + ':' + Math.round(e.getBoundingClientRect().height)).join(','), disp: getComputedStyle(cue).display };
    return { dbg, cue: cue.innerText, rep: !!cue.querySelector('[data-cg-repeat][aria-label="Powtórz wskazówkę"]'), pain: !!cue.querySelector('[data-cg-pain]'), saveIn: save.bottom <= innerHeight, repsAbove: reps.bottom <= save.top, spoken: window.__spoken.join(' | ') };
  });
  ok('seria: „W ruchu: Siadaj między pięty.” + „↻ Powtórz” + „Ból”', /W ruchu: Siadaj między pięty\./.test(ex1.cue) && ex1.rep && ex1.pain, ex1.cue);
  ok('Twoja notatka z planu nad wskazówką („Dla Ciebie:”)', /Dla Ciebie: Schodź wolniej, 3 sekundy w dół/.test(ex1.cue), ex1.cue);
  ok('pola wyniku i „Zapisz serię” nadal na ekranie', ex1.saveIn && ex1.repsAbove, JSON.stringify(ex1));
  ok('głos: wskazówka przy serii po „Jestem gotowy”', /Siadaj między pięty\./.test(ex1.spoken), ex1.spoken);
  await page.evaluate(() => { window.__spoken.length = 0; });
  await page.click('[data-cg-cue] [data-cg-repeat]');
  await wait(page, 300);
  ok('„↻ Powtórz” mówi wskazówkę jeszcze raz', await page.evaluate(() => /Siadaj między pięty/.test(window.__spoken.join(' '))));
  await page.evaluate(() => { window.__spoken.length = 0; const r = vcRun(vcParse('powtórz')); window.__vc = r; });
  await wait(page, 300);
  ok('komenda głosowa „powtórz”', await page.evaluate(() => window.__vc.ok && /Siadaj/.test(window.__spoken.join(' '))));

  await page.click('[data-cs-primary="save"]');
  await wait(page, 400);
  await page.evaluate(() => { if (window._cw.phase === 'rest' && typeof cwSkipRest === 'function') cwSkipRest(); });
  await page.waitForSelector('[data-cg-cue]');
  ok('druga seria: kolejne zdanie „Wstawaj całą stopą.”', /Wstawaj całą stopą\./.test(await page.innerText('[data-cg-cue]')));

  await page.click('[data-cs-video]');
  await page.waitForSelector('.cs-sheet-wrap[data-cs-sheet="tech"] [data-cg-tech]');
  const tech = await page.innerText('[data-cg-tech]');
  ok('„Technika”: Przygotuj się + W ruchu + Uważaj + komunikat', /Przygotuj się/.test(tech) && /W ruchu/.test(tech) && /Uważaj/.test(tech) && /nie ocenia/.test(tech), tech);
  await page.evaluate(() => cwSheetClose());

  await page.click('[data-cs-help]');
  await page.waitForSelector('[data-cg-open]');
  ok('„Pomoc i opcje” pokazuje bieżące prowadzenie', /Prowadzenie: Prowadź mnie/.test(await page.innerText('[data-cg-open]')));
  await page.click('[data-cg-open]');
  await page.waitForSelector('.cs-sheet-wrap[data-cs-sheet="guide"]');
  const sheet = await page.evaluate(() => ({ modes: document.querySelectorAll('[data-cg-mode]').length, moreOpen: document.querySelector('.cg-more').open, opts: document.querySelectorAll('[data-cg-opt]').length }));
  ok('ustawienia: 3 tryby, pojedyncze opcje schowane w „Więcej ustawień”', sheet.modes === 3 && !sheet.moreOpen && sheet.opts === 6, JSON.stringify(sheet));
  await page.click('[data-cg-mode="self"]');
  await page.evaluate(() => cwSheetClose());
  await wait(page, 200);
  ok('„Samodzielnie”: bez wskazówki przy serii, zapis w telefonie i na koncie', await page.evaluate(() => !document.querySelector('[data-cg-cue]') && JSON.parse(localStorage.getItem('pl_guide_v1:c1')).mode === 'self' && window.CL[0].guidePrefs && window.CL[0].guidePrefs.mode === 'self'));
  const adv = await page.evaluate(() => {
    window._cw.exercises[0].lastHistory = [{ date: '2026-11-20', sets: [{ reps: 10, kg: 12 }, { reps: 9, kg: 12, rir: 1 }] }];
    cwRender();
    const last = document.querySelector('[data-cg-last]');
    return { last: last ? last.innerText : '', rir: !!document.querySelector('[data-cs-rir-toggle][aria-expanded="true"], .cs-rir-opts, [data-cs-rir]') };
  });
  ok('widok zaawansowany („Samodzielnie”): ostatni trening nad serią', /Ostatnio.*10 × 12 kg · 9 × 12 kg · RIR 1/.test(adv.last), adv.last);
  await page.evaluate(() => cgToggle('video'));
  await wait(page, 150);
  ok('„Duży podgląd filmu” wyłączony: zostaje sam przycisk „Jak wykonać ćwiczenie?”', await page.evaluate(() => { const b = document.querySelector('[data-cs-video]'); return !!b && b.classList.contains('no-media') && !b.querySelector('img'); }));
  await page.evaluate(() => { cgSetMode('guide'); cwGoEx(1); });
  await page.waitForSelector('[data-cg-prep], [data-cs-primary="save"]');
  const lib = await page.evaluate(() => ({ prep: (document.querySelector('[data-cg-prep]') || {}).innerText || '', tip: csTechHowTip({ name: 'Pompki' }) }));
  ok('szkic trenera nigdy nie trafia do klienta', !/Szkic/.test(lib.prep), lib.prep);
  ok('bez zatwierdzonych wskazówek: „Prowadź mnie” prowadzi z opisu ćwiczenia w bibliotece', !lib.tip ? !lib.prep : (lib.prep.includes(lib.tip.split(/(?<=[.!?])\s+/)[0]) && /Przygotuj się/.test(lib.prep)), JSON.stringify(lib));
  if (lib.prep) { await page.click('[data-cg-ready]'); await page.waitForSelector('[data-cs-primary="save"]'); }
  ok('po „Jestem gotowy”: wskazówka przy serii z opisu ćwiczenia (oznaczona, nie jako trenera)', !lib.tip || await page.evaluate(() => { const c = document.querySelector('[data-cg-cue]'); return !!c && c.hasAttribute('data-cg-lib') && /opisu ćwiczenia/.test(c.getAttribute('aria-label')); }));
  await page.evaluate(() => cwClose(true));
  await page.evaluate(() => { cgSetMode('key'); setClientLiveScreen('profile'); });
  await page.waitForSelector('[data-cg-profile]');
  const prof = await page.evaluate(() => ({ on: (document.querySelector('[data-cg-profile] .cg-mode.is-on') || {}).innerText || '', opts: document.querySelectorAll('[data-cg-profile] [data-cg-opt]').length, voice: document.querySelector('[data-cg-profile] [data-cg-opt="voice"]').checked }));
  ok('Profil: karta „Prowadzenie w treningu”, „Tylko najważniejsze” bez głosu', /Tylko najważniejsze/.test(prof.on) && prof.opts === 6 && prof.voice === false, JSON.stringify(prof));
  await page.click('[data-cg-profile] [data-cg-mode="guide"]');
  await wait(page, 150);
  ok('Profil: zmiana trybu odświeża kartę', await page.evaluate(() => /Prowadź mnie/.test((document.querySelector('[data-cg-profile] .cg-mode.is-on') || {}).innerText || '')));
  // Progress Adaptive: blokada trenera — obowiązuje tryb trenera, przyciski wyłączone, wybór klienta pominięty
  const lk = await page.evaluate(() => {
    const c = (window.CL || []).find((x) => x.id === window._clientId) || window.CL[0];
    c.guideMode = 'self'; c.guideLock = true; setClientLiveScreen('profile');
    const card = document.querySelector('[data-cg-profile]');
    const before = cgSettings().mode; cgSetMode('guide'); const after = cgSettings().mode;
    const r = { before, after, note: !!card.querySelector('[data-cg-locked]'), disabled: [...card.querySelectorAll('[data-cg-mode]')].every((b) => b.disabled), more: !!card.querySelector('details.cg-more') };
    c.guideLock = false; c.guideMode = ''; setClientLiveScreen('profile');
    r.unlocked = cgSettings().mode === 'guide';
    return r;
  });
  ok('blokada trenera: tryb trenera, przyciski wyłączone, informacja, klient nie zmieni; po odblokowaniu wraca wybór klienta', lk.before === 'self' && lk.after === 'self' && lk.note && lk.disabled && !lk.more && lk.unlocked, JSON.stringify(lk));

  // ---------- trener ----------
  const tr = await page.evaluate(async () => {
    window._clientAppMode = false; window._uid = 'cg-trainer';
    window.EX_CUES = [];
    window.__calls = []; window._voiceCuesCall = async (d) => { window.__calls.push(d); return { data: { items: { 'Stopy trochę szerzej niż biodra.': 'c_0000000000000001.mp3' } } }; };
    ccOpen();
    await new Promise((r) => setTimeout(r, 50));
    const body = () => document.getElementById('cc-body');
    const out = { open: document.getElementById('m-cc').classList.contains('show'), list: body().innerText, rows: body().querySelectorAll('.cc-row').length };
    body().querySelector('.cc-row').click();
    await new Promise((r) => setTimeout(r, 50));
    out.editor = body().innerText;
    out.prep = body().querySelector('[data-cc-field="prep"]').value;
    const ta = body().querySelector('[data-cc-field="move"]'); ta.value = ''; ta.dispatchEvent(new Event('input'));
    body().querySelector('[data-act="cc-save"][data-status="approved"]').click();
    await new Promise((r) => setTimeout(r, 80));
    out.blocked = (body().querySelector('.cc-err') || {}).innerText || ''; out.savedBlocked = Object.keys(window.__fs).filter((k) => k.startsWith('exerciseCues/')).length;
    const ta2 = body().querySelector('[data-cc-field="move"]'); ta2.value = 'Siadaj między pięty\nWstawaj całą stopą'; ta2.dispatchEvent(new Event('input'));
    body().querySelector('[data-act="cc-save"][data-status="approved"]').click();
    await new Promise((r) => setTimeout(r, 120));
    const saved = Object.entries(window.__fs).find(([k]) => k.startsWith('exerciseCues/'));
    out.saved = saved && saved[1];
    out.after = body().innerText;
    body().querySelector('[data-act="cc-record"]').click();
    await new Promise((r) => setTimeout(r, 120));
    out.calls = JSON.stringify(window.__calls);
    body().querySelector('[data-act="cc-back"]').click();
    await new Promise((r) => setTimeout(r, 30));
    body().querySelector('[data-act="cc-filter"][data-f="approved"]').click();
    await new Promise((r) => setTimeout(r, 30));
    out.approvedList = body().innerText;
    closeM('m-cc');
    const host = document.createElement('div'); host.id = 'cp-body'; host.innerHTML = '<div id="wu-card"></div>'; document.body.appendChild(host);
    window.renderCPPlan(window.CL[0]);
    await new Promise((r) => setTimeout(r, 50));
    out.card = (document.getElementById('cc-card') || {}).innerText || ''; out.autoOpt = (document.querySelector('[data-cc-mode] option') || {}).textContent || '';
    const sel = document.querySelector('[data-cc-mode]'); sel.value = 'self'; sel.dispatchEvent(new Event('change'));
    await new Promise((r) => setTimeout(r, 80));
    out.mode = window.__fs['clients/c1'] && window.__fs['clients/c1'].guideMode;
    return out;
  });
  ok('panel trenera: 40+ ćwiczeń, szkice AI do sprawdzenia', tr.open && tr.rows >= 40 && /Szkic AI — do sprawdzenia/.test(tr.list) && /Klient widzi tylko wskazówki, które sprawdzisz/.test(tr.list), tr.list.slice(0, 300));
  ok('edytor: szkic AI wypełniony, informacja o braku oceny techniki', tr.prep.split('\n').length >= 2 && /przygotowany przez AI/.test(tr.editor) && /nie ocenia techniki/.test(tr.editor), tr.editor.slice(0, 400));
  ok('nie da się zatwierdzić bez „W ruchu” (nic nie zapisane)', /W ruchu/.test(tr.blocked) && tr.savedBlocked === 0, tr.blocked);
  ok('„Zatwierdź” zapisuje exerciseCues ze statusem approved', tr.saved && tr.saved.status === 'approved' && /^cue_[a-f0-9]{8}$/.test(tr.saved.id) && tr.saved.move.length === 2 && !!tr.saved.approvedAt, JSON.stringify(tr.saved));
  ok('„Nagraj moim głosem” woła voiceCueClips({cueId})', tr.saved && tr.calls === JSON.stringify([{ cueId: tr.saved.id }]), tr.calls);
  ok('lista „Zatwierdzone” pokazuje ćwiczenie', tr.saved && tr.approvedList.includes(tr.saved.name), tr.approvedList.slice(0, 200));
  ok('karta w profilu klienta: prowadzenie na start, zapis client.guideMode', /PROWADZENIE W TRENINGU/i.test(tr.card) && /Automatycznie wg poziomu — Prowadź mnie/.test(tr.autoOpt) && tr.mode === 'self', tr.card + ' / ' + tr.mode);
  ok('bez błędów JS', !errors.length, errors.join(' | '));
  await browser.close();
  if (failed) { console.error(failed + ' failed'); process.exit(1); }
  console.log('Prowadzenie treningu (UI) — OK');
})();
