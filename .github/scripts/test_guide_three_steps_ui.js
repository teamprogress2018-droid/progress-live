#!/usr/bin/env node
'use strict';
/**
 * TEST: przewodnik 3 kroków wg makiety Piotra (25.12) — gotowe teksty z aplikacji, gdy trener nie opublikował własnych.
 */
const { chromium } = require('playwright');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const URL = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080') + '/index.html?nocache=progress-guide';

async function boot(page, opts = {}) {
  await page.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  await page.evaluate((o) => {
    try { localStorage.clear(); } catch (e) {}
    window._uid = 'cs-client'; window._trainerId = 'cs-trainer'; window._clientId = 'c1'; window._clientAppMode = true;
    window.tenantSessionGeneration = 1; window._tenantDataReady = true; window._db = { fixture: 'client-flow' };
    window._notes = []; window.notify = (m) => window._notes.push(m);
    window._vib = []; try { Object.defineProperty(navigator, 'vibrate', { configurable: true, value: (p) => { window._vib.push(p); return true; } }); } catch (e) {}
    const fs = {};
    window.__fs = fs; window.__offline = false;
    window._doc = (_db, col, id) => ({ col, id });
    window._getDoc = async (ref) => {
      if (window.__offline) { const e = new Error('unavailable'); e.code = 'unavailable'; throw e; }
      const d = fs[ref.col + '/' + ref.id];
      return { exists: () => !!d, data: () => d && JSON.parse(JSON.stringify(d)) };
    };
    window.persistById = async (col, obj) => {
      if (window.__offline) return null;
      const c = JSON.parse(JSON.stringify(obj)); delete c._fbId; fs[col + '/' + obj.id] = c; return obj;
    };
    const today = todayYmd(); const wd = new Date().getDay();
    window.CL = [{ id: 'c1', trainerId: 'cs-trainer', name: 'Anna Nowak', status: 'active', preferredWeekdays: [wd], injuries: 'Ból barku przy unoszeniu ręki',
      warmup: o.warmup ? { items: [{ name: 'Krążenia ramion', dose: '2 × 10' }, { name: 'Mobilizacja bioder', dose: '30 s' }], note: 'Spokojnie, bez bólu' } : null }];
    const ex = (n, s, r, kg) => ({ name: n, sets: String(s), reps: String(r), kg: String(kg), rest: '90s', rir: '2-3' });
    window.PL = [{ id: 'p1', clientId: 'c1', trainerId: 'cs-trainer', name: 'Full Body', weekKeys: ['w1'], currentWeek: 'w1', startDate: today,
      days: [{ day: 'Dzień 1', muscles: 'Full Body', exercises: [ex('Wyciskanie hantli', 3, 10, 20), ex('Wiosłowanie', 2, 12, 18), ex('Przysiad goblet', 2, 10, 16), ex('Plank', 1, 30, 0)] }] }];
    window.SE = []; window.TASKS = []; window.PACKAGES = []; window.MSGS = { c1: [] }; window.METRIC_ENTRIES = [];
    window.SETTINGS = { profile: { name: 'Trener' }, brand: {}, clientApp: { visibleSections: {} }, contact: {} };
    enterClientLiveShell();
  }, opts);
  await page.waitForTimeout(200);
}


const EX = 'Rozpiętki na maszynie (Butterfly / Pec Deck)';
async function start(p, o = {}) {
  await boot(p);
  await p.evaluate(({ EX, o }) => {
    CL[0].gender = 'M'; CL[0].appMode = 'simple'; CL[0].appModeAt = '2026-12-01T00:00:00.000Z'; if (o.guideMode) CL[0].guideMode = o.guideMode;
    PL[0].days[0].exercises.unshift({ name: o.name || EX, sets: '3', reps: '12', kg: '10', rest: '60s', rir: '2-3' });
    window.__said = []; if (window.speechSynthesis) window.speechSynthesis.speak = (u) => { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 20); };
    // Nagrania trenera z paczki: zapisujemy, które pliki naprawdę trafiły do odtwarzacza, i zamieniamy je z powrotem na tekst.
    window.__files = []; const src = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src');
    Object.defineProperty(HTMLMediaElement.prototype, 'src', { configurable: true, get() { return src.get.call(this); }, set(v) { const m = /pv\/([0-9a-f]+\.mp3)/.exec(String(v)); if (m) window.__files.push(m[1]); src.set.call(this, v); } });
    HTMLMediaElement.prototype.play = function () { setTimeout(() => { this.dispatchEvent(new Event('ended')); }, 15); return Promise.resolve(); };
    window.__heard = () => { const by = {}; Object.keys(PV.pack || {}).forEach((k) => { by[PV.pack[k]] = k; }); return window.__files.map((x) => by[x] || x).join(' '); };
    pvSaveSettings({ enabled: true, voice: 'trainer' }); enterClientLiveShell(); csStart('p1', 0);
  }, { EX, o });
  await p.waitForTimeout(300);
  await p.evaluate(() => { if (window._cw && window._cw.phase === 'warmup') cwBegin(); }); await p.waitForTimeout(700);
}
const step = (p) => p.evaluate(() => (document.querySelector('[data-pg-step]') || { getAttribute: () => '' }).getAttribute('data-pg-step'));
const txt = (p) => p.evaluate(() => document.querySelector('#clive-player-inner').innerText);
const fits = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.pg-step button')].every((b) => { const r = b.getBoundingClientRect(); return r.height >= 44 && r.right <= innerWidth + 1; }));
(async () => {
  const b = await chromium.launch();
  for (const [w, h] of [[390, 844], [360, 640]]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }); const p = await c.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message)); const tag = w + 'px: ';
    await start(p);
    let t = await txt(p);
    ok(tag + 'krok 1: „Znajdź tę maszynę”, grafika maszyny, nazwa z planu', (await step(p)) === 'find' && /Krok 1 z 3/.test(t) && /Znajdź tę maszynę/.test(t) && t.includes(EX) && /Znalazłem maszynę/.test(t) && /Nie mogę znaleźć tej maszyny/.test(t) && !!(await p.$('.pg-media img[src*="EQ008"]')), t);
    ok(tag + 'krok 1: opis widoczny bez przewijania', await p.evaluate(() => document.querySelector('[data-pg-find]').getBoundingClientRect().bottom <= document.querySelector('.cs-ex-foot').getBoundingClientRect().top + 1));
    ok(tag + 'krok 1: jasny podtytuł na ciemnym tle', await p.evaluate(() => getComputedStyle(document.querySelector('.pg-subt')).color === 'rgb(213, 213, 220)'), await p.evaluate(() => getComputedStyle(document.querySelector('.pg-subt')).color));
    ok(tag + 'krok 1: przyciski ≥ 44 px, nic nie wystaje', await fits(p));
    ok(tag + 'nagranie trenera samo mówi, czego szukać (nie głos telefonu)', await p.evaluate(() => /Znajdź maszynę z siedziskiem, oparciem i dwoma/.test(window.__heard()) && !window.__said.some((x) => /^Znajdź maszynę/.test(x))), await p.evaluate(() => window.__heard() + ' | telefon: ' + window.__said.join(' ')));
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '/g1-' + w + '.png' });
    await p.tap('[data-pg-primary]'); await p.waitForTimeout(500); t = await txt(p);
    ok(tag + 'krok 2: lista, ciężar i serie z planu, lupa i dwie strzałki', (await step(p)) === 'setup' && /Ustaw maszynę/.test(t) && /zgodnie z planem \(10 kg\)/.test(t) && /3 × 12/.test(t) && !!(await p.$('.pg-lens')) && (await p.$$('.pg-arrow')).length === 2 && (await p.$$('[role="checkbox"]')).length === 3 && await fits(p), t);
    await p.tap('[role="checkbox"]'); await p.evaluate(() => cwRender()); await p.waitForTimeout(100);
    ok(tag + 'krok 2: odhaczenie zostaje po odświeżeniu ekranu', (await p.getAttribute('[role="checkbox"]', 'aria-checked')) === 'true');
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '/g2-' + w + '.png' });
    await p.tap('[data-pg-primary]'); await p.waitForTimeout(500); t = await txt(p);
    ok(tag + 'krok 3: serie / powtórzenia / ciężar, wskazówki, bez dopisku o bólu', (await step(p)) === 'technique' && /Tak wykonaj ćwiczenie/.test(t) && /Serie\s*3\s*Powtórzenia\s*12\s*Ciężar\s*10 kg/.test(t) && /Nie odrywaj pleców/.test(t) && !/ból — przerwij/.test(t) && await fits(p), t);
    await p.evaluate(() => { window.__said = []; window.__files = []; }); await p.tap('.pg-listen'); await p.waitForTimeout(700);
    ok(tag + '„Posłuchaj wskazówek” czyta technikę, oddech i błąd', await p.evaluate(() => { const s = window.__heard(); return /Złącz ramiona/.test(s) && /wydech/.test(s) && /Nie odrywaj pleców/.test(s) && !window.__said.length; }), await p.evaluate(() => window.__heard() + ' | telefon: ' + window.__said.join(' ')));
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '/g3-' + w + '.png' });
    await p.tap('[data-pg-primary]'); await p.waitForTimeout(300);
    ok(tag + '„Rozpocznij pierwszą serię” → zapis serii', !(await step(p)) && !!(await p.$('[data-cs-primary="save"]')));
    ok(tag + 'bez błędów JS', !errs.length, errs.join());
    await c.close();
  }
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); const p = await c.newPage();
  await start(p);
  const st = await p.evaluate((EX) => { const now = Date.now(); const fresh = () => { const cw = JSON.parse(JSON.stringify(window._cw)); delete cw.pg; return pgStage(cw, 0); };
    const before = fresh();
    for (let i = 0; i < 3; i++) SE.push({ id: 'o' + i, clientId: 'c1', trainerId: 'cs-trainer', date: new Date(now - (i + 1) * 864e5).toISOString().slice(0, 10), status: 'completed', source: 'client', exercises: [{ name: EX, sets: [{ reps: 12, kg: 10, done: true }] }] });
    cgMarkSeen(EX); const oldSeen = fresh(); localStorage.setItem('pl_pg_seen_v2:' + window._clientId, JSON.stringify({ [EX.toLowerCase()]: now })); return { before, oldSeen, after: fresh(), n: cgTimesDone(EX) }; }, EX);
  ok('po 3 treningach i świeżym „widziane”: od razu seria, bez kroków', st.before === 'find' && st.oldSeen === 'find' && st.after === '', JSON.stringify(st));
  const m = await p.evaluate(() => { const f = (n) => (pgBuiltin(n) || {}).ref || ''; return { v: f('Prostowanie ramion na wyciągu (linka, uchwyt V)'), rope: f('Prostowanie ramion na wyciągu'), hollow: f('Hollow body hold'), kb: f('Martwy ciąg kettlebell'), latNarrow: f('Ściąganie drążka wąskim chwytem'), latUnder: f('Ściąganie wyciągu górnego podchwytem'), lat: f('Ściąganie wyciągu górnego szerokim nachwytem'), abd: f('Abdukcja biodra maszyna'), rev: f('Odwrotne rozpiętki maszyna'), rdl1: f('Martwy ciąg RDL jednonóż') }; });
  ok('instrukcja tylko dla tego samego ćwiczenia (uchwyt V, hollow hold, kettlebell, odwrotne rozpiętki — bez cudzego opisu)', !m.v && m.rope === 'EX045' && !m.hollow && !m.kb && !m.latNarrow && !m.latUnder && m.lat === 'EX013' && !m.abd && !m.rev && !m.rdl1, JSON.stringify(m));
  const rec = await p.evaluate(() => PG_PILOT.filter((g) => g.find && g.setup && g.technique).filter((g) => ['find', 'setup', 'technique'].some((st) => pgLines(st, { name: g.name, sets: [] }, g, 'extended').slice(st === 'find' ? 1 : 0).filter(Boolean).join(' ').split(/(?<=[.!?])\s+/).some((x) => !(PV.pack || {})[x]))).map((g) => g.name));
  ok('wszystkie gotowe przewodniki mają komplet nagrań trenera', rec.length === 0, rec.join());
  // Każde ćwiczenie z ekranem „Przygotuj się” ma teraz trzy kroki — w obu wyglądach, bez powtórki starego ekranu na końcu.
  for (const [mode, name, title, first] of [['pro', 'Ściąganie wyciągu górnego szerokim nachwytem', 'Znajdź tę maszynę', 'EQ004'], ['pro', 'Hollow body hold', 'Tak wykonaj ćwiczenie', ''], ['simple', 'Martwy ciąg kettlebell', 'Tak wykonaj ćwiczenie', ''], ['simple', 'Wyciskanie hantli nad głowę siedząc (przód barku)', 'Tak wykonaj ćwiczenie', ''], ['simple', 'Wyciskanie sztangi leżąc', 'Tak wykonaj ćwiczenie', '']]) {
    await start(p, { name, guideMode: 'guide' });
    await p.evaluate((m) => { CL[0].appMode = m; CL[0].appModeAt = '2026-12-20T00:00:00.000Z'; Object.assign(window._cw, { pg: {}, cgPrep: {}, cgDue: {} }); cwRender(); }, mode); await p.waitForTimeout(200);
    const t1 = await txt(p); const img = await p.evaluate(() => (document.querySelector('.pg-media img') || { getAttribute: () => '' }).getAttribute('src'));
    const want = first ? 'find,setup,technique' : 'technique'; const seen = []; for (let k = 0; k < (first ? 3 : 1); k++) { seen.push(await step(p)); await p.tap('[data-pg-primary]'); await p.waitForTimeout(200); }
    const after = await p.evaluate(() => ({ prep: !!document.querySelector('[data-cg-prep]'), save: !!document.querySelector('[data-cs-primary="save"]') }));
    ok('kroki „' + name + '” (' + mode + ')', t1.includes(title) && String(img || '').includes(first) && seen.join() === want && (!!first || (!/Krok \d/.test(t1) && !/Znajdź|Ustaw maszynę/.test(t1))) && !after.prep && after.save, JSON.stringify({ seen, img, after }));
  }
  await start(p, { name: 'Ściąganie wyciągu górnego szerokim chwytem (maszyna)', guideMode: 'guide' });
  ok('dokładna nazwa z planu Piotra → maszyna EQ004', !!(await p.$('.pg-media img[src*="EQ004"]')) && (await step(p)) === 'find');
  await p.tap('[data-pg-primary]'); await p.waitForTimeout(200); await c.setOffline(true); await p.tap('[data-pg-primary]'); await p.waitForTimeout(300);
  ok('bez internetu krok 3 ma grafikę zamiast czarnego filmu', /Film zobaczysz, gdy wróci internet/.test(await txt(p)) && !(await p.$('.pg-video'))); await c.setOffline(false);
  const run2 = async (level, find) => { await start(p, { guideMode: 'guide' }); return p.evaluate(({ level, find }) => { CL[0].level = level; if (find != null) CL[0].workoutMenu = { find }; Object.assign(window._cw, { pg: {}, cgPrep: {} }); cwRender(); return { step: (document.querySelector('[data-pg-step]') || { dataset: {} }).dataset.pgStep, of: (document.querySelector('[data-pg-stepno]') || {}).textContent }; }, { level, find }); };
  const lv = { beg: await run2('poczatkujacy'), adv: await run2('zaawansowany'), advOn: await run2('zaawansowany', true), begOff: await run2('poczatkujacy', false) };
  ok('zaawansowany bez „Znajdź maszynę” (2 kroki), trener może włączyć lub wyłączyć', lv.beg.step === 'find' && lv.adv.step === 'setup' && /1 z 2/.test(lv.adv.of) && lv.advOn.step === 'find' && lv.begOff.step === 'setup', JSON.stringify(lv));
  await start(p, { name: 'Hollow body hold', guideMode: 'guide' }); const hb = await txt(p);
  ok('ćwiczenie bez sprzętu: nic o maszynie', !/maszyn[ęy]/i.test(hb.replace(/Nie potrzebujesz maszyny/, '')), hb);
  await p.tap('[data-pg-off]'); await p.waitForTimeout(300);
  ok('„Nie pokazuj tych kroków” wyłącza kroki od razu', !(await step(p)) && !(await p.$('[data-cg-prep]')));
  const own = await p.evaluate((EX) => { window.EX_GUIDES = [{ name: EX, guide: { status: 'published', find: 'Własny tekst trenera.', technique: 'T.' } }]; return pgPublished(EX).find; }, EX);
  ok('przewodnik opublikowany przez trenera ma pierwszeństwo', own === 'Własny tekst trenera.', own);
  await b.close(); process.exit(failed ? 1 : 0);
})();
