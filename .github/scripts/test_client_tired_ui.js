#!/usr/bin/env node
'use strict';
/**
 * TEST: „Jestem bardzo zmęczona” (client-help.js, chTired). Wspólne przygotowanie skopiowane z test_client_help_ui.js.
 * Dawny opis: „Mam problem” w trakcie treningu (client-help.js), iPhone 390 × 844 i 360 × 640, atrapa Firebase:
 * wejście z „Pomoc i opcje”, 9 sytuacji; jaki ciężar (fakty + „Zacznij lżej”), za trudne (zmniejsz ciężar dla
 * pozostałych serii), sprzęt zajęty (zamiana / później / pomiń z powodem), pomyłka (cofnij / popraw serię),
 * ból → panel „Zgłoś ból”, przerwa → zapis do wznowienia, pytanie do trenera (kolejka telefonu, także bez sieci),
 * przyciski ≥ 44 px, bez błędów JS.
 */
const { chromium } = require('playwright');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const URL = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080') + '/index.html?nocache=client-tired';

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
    window.CL = [{ id: 'c1', trainerId: 'cs-trainer', name: 'Anna Nowak', status: 'active', workoutMenu: { help: true, voice: true, repeat: true, skip: true, awake: true }, preferredWeekdays: [wd], injuries: 'Ból barku przy unoszeniu ręki',
      warmup: o.warmup ? { items: [{ name: 'Krążenia ramion', dose: '2 × 10' }, { name: 'Mobilizacja bioder', dose: '30 s' }], note: 'Spokojnie, bez bólu' } : null }];
    const ex = (n, s, r, kg) => ({ name: n, sets: String(s), reps: String(r), kg: String(kg), rest: '90s', rir: '2-3' });
    window.PL = [{ id: 'p1', clientId: 'c1', trainerId: 'cs-trainer', name: 'Full Body', weekKeys: ['w1'], currentWeek: 'w1', startDate: today,
      days: [{ day: 'Dzień 1', muscles: 'Full Body', exercises: [ex('Wyciskanie hantli', 3, 10, 20), ex('Wiosłowanie', 2, 12, 18), ex('Przysiad goblet', 2, 10, 16), ex('Plank', 1, 30, 0)] }] }];
    window.SE = []; window.TASKS = []; window.PACKAGES = []; window.MSGS = { c1: [] }; window.METRIC_ENTRIES = [];
    window.SETTINGS = { profile: { name: 'Trener' }, brand: {}, clientApp: { visibleSections: {} }, contact: {} };
    enterClientLiveShell();
  }, opts);
  await page.waitForSelector('.cs-today');
}
const inner = (page) => page.evaluate(() => document.getElementById('clive-player-inner').innerText);
async function saveSet(page) {
  await page.evaluate(() => { if (window._cw.phase === 'rest') cwSkipRest(); });
  await page.waitForTimeout(720);
  await page.click('.cs-ex-foot [data-cs-primary="save"]');
  await page.waitForTimeout(80);
  await page.evaluate(() => { if (window._cwRestTimer) { clearInterval(window._cwRestTimer); window._cwRestTimer = null; } if (window._cw.phase === 'rest') cwSkipRest(); });
}



const sheetText = (page) => page.evaluate(() => { const s = document.querySelector('.cs-sheet'); return s ? s.innerText : ''; });
const sheetKind = (page) => page.evaluate(() => { const s = document.querySelector('[data-cs-sheet]'); return s ? s.getAttribute('data-cs-sheet') : ''; });
async function openHelp(page) {
  await page.evaluate(() => cwMenu());
  await page.waitForSelector('[data-cs-menu-help]');
  await page.tap('[data-cs-menu-help]');
  await page.waitForSelector('[data-cs-sheet="help"]');
}
async function pick(page, k) { await openHelp(page); await page.tap(`.cs-sheet [data-ch="${k}"]`); await page.waitForTimeout(60); }


(async () => {
  const browser = await chromium.launch();
  for (const vp of [{ width: 390, height: 844 }, { width: 360, height: 640 }]) {
    const tag = vp.width + 'px: ';
    const ctx = await browser.newContext({ viewport: vp, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    page.setDefaultTimeout(20000);
    const errors = []; page.on('pageerror', (e) => errors.push(e.message));
    await boot(page);
    await page.evaluate(() => { CL[0].gender = 'K'; });
    await page.click('.cs-today .cs-btn-primary');
    await page.waitForSelector('.cs-ex');
    if (await page.$('[data-cs-swipe-tip]')) { await page.evaluate(() => csSwipeHintDone()); await page.waitForTimeout(150); }

    await openHelp(page);
    const lbl = await page.$eval('.cs-sheet [data-ch="tired"]', (b) => b.innerText.trim());
    ok(tag + 'lista: „Jestem bardzo zmęczona” (kobieta) zaraz po bólu', /^Jestem bardzo zmęczona/.test(lbl) && await page.evaluate(() => [...document.querySelectorAll('.cs-sheet [data-ch]')].map((b) => b.getAttribute('data-ch')).slice(0, 2).join()) === 'pain,tired', lbl);
    await page.tap('.cs-sheet [data-ch="tired"]'); await page.waitForTimeout(60);
    const t = await sheetText(page);
    ok(tag + 'panel: tytuł, ostrzeżenie (112), 4 wybory', (await sheetKind(page)) === 'help-tired' && /Bardzo zmęczona\?/.test(t) && /112/.test(t) && (await page.$$('.cs-sheet [data-ch-act^="tired-"]')).length === 4, t.slice(0, 300));
    const sizes = await page.$$eval('.cs-sheet [data-ch-act^="tired-"]', (bs) => bs.map((b) => b.getBoundingClientRect().height));
    ok(tag + 'przyciski ≥ 44 px', sizes.every((h) => h >= 44), JSON.stringify(sizes));

    // Lżej do końca treningu: wszystkie niezrobione serie z ciężarem o skok w dół.
    const before = await page.evaluate(() => window._cw.exercises.map((e) => e.sets.map((s) => s.kg)));
    await page.tap('.cs-sheet [data-ch-act="tired-lighter"]'); await page.waitForTimeout(80);
    const after = await page.evaluate(() => window._cw.exercises.map((e) => e.sets.map((s) => s.kg)));
    const lowered = after.every((sets, i) => sets.every((kg, j) => !(parseFloat(before[i][j]) > 0) || parseFloat(kg) < parseFloat(before[i][j])));
    ok(tag + '„Lżej do końca treningu”: niższy ciężar w każdej serii z ciężarem', lowered && JSON.stringify(after) !== JSON.stringify(before), JSON.stringify(before) + ' → ' + JSON.stringify(after));
    ok(tag + 'panel zamknięty, komunikat', !(await page.$('.cs-sheet')) && await page.evaluate(() => window._notes.some((n) => /Lżej do końca treningu/.test(n))));

    // W przerwie: lektor milknie, przerwa staje; „Dam radę” ją wznawia.
    await saveSet(page);
    await page.evaluate(() => cwStartRest(60, 'set'));
    await page.waitForTimeout(150);
    const stopped = await page.evaluate(() => { window.__pvStops = 0; const o = window.pvStop; window.pvStop = function () { window.__pvStops++; return o.apply(this, arguments); }; chTired(); return { paused: window._cw.restPaused, stops: window.__pvStops, kind: (document.querySelector('[data-cs-sheet]') || {}).getAttribute && document.querySelector('[data-cs-sheet]').getAttribute('data-cs-sheet') }; });
    ok(tag + 'w przerwie: lektor zatrzymany, przerwa wstrzymana', stopped.paused === true && stopped.stops >= 1 && stopped.kind === 'help-tired', JSON.stringify(stopped));
    await page.tap('.cs-sheet [data-ch-act="tired-on"]'); await page.waitForTimeout(150);
    ok(tag + '„Dam radę — trenuję dalej”: przerwa liczy się dalej', await page.evaluate(() => window._cw.restPaused === false && !!window._cwRestTimer && window._cw.restEndsAt > Date.now()));

    // Dłuższa przerwa: wznawia i dokłada minutę.
    await page.evaluate(() => chTired()); await page.waitForTimeout(60);
    const endBefore = await page.evaluate(() => window._cw.restPausedMs);
    await page.tap('.cs-sheet [data-ch-act="tired-rest"]'); await page.waitForTimeout(150);
    const r = await page.evaluate(() => ({ paused: window._cw.restPaused, left: Math.round((window._cw.restEndsAt - Date.now()) / 1000) }));
    ok(tag + '„Dłuższa przerwa”: przerwa wznowiona i dłuższa o ok. minutę', r.paused === false && r.left >= Math.round(endBefore / 1000) + 55, JSON.stringify(r) + ' przed ' + endBefore);

    // Linie dla trenera.
    const lines = await page.evaluate(() => csHelpNoticeLines(window._cw).filter((l) => /^Zmęczenie/.test(l)));
    ok(tag + 'wiadomość dla trenera: 3 linie „Zmęczenie: … wybór: …”', lines.length === 3 && /lżej do końca treningu/.test(lines[0]) && /trenuje dalej/.test(lines[1]) && /dłuższa przerwa/.test(lines[2]), JSON.stringify(lines));

    // Zakończ trening.
    await page.evaluate(() => { if (window._cw.phase === 'rest') cwSkipRest(); chTired(); }); await page.waitForTimeout(60);
    await page.tap('.cs-sheet [data-ch-act="tired-finish"]'); await page.waitForTimeout(200);
    const fin = await page.evaluate(() => ({ phase: window._cw && window._cw.phase, confirm: !!document.querySelector('[data-cs-sheet="finish-confirm"], .cs-finish-confirm, [data-cs-finish-confirm]') , txt: document.getElementById('clive-player-inner').innerText.slice(0, 200) }));
    ok(tag + '„Zakończ trening na dziś”: koniec treningu albo potwierdzenie', fin.phase === 'finish' || fin.confirm || /Zakończ|Podsumowanie|Świetna robota/.test(fin.txt), JSON.stringify(fin));

    // Mężczyzna: „zmęczony”.
    await page.evaluate(() => { CL[0].gender = 'M'; cwSheetClose && cwSheetClose(); });
    ok(tag + 'mężczyzna: „Jestem bardzo zmęczony”', await page.evaluate(() => { cwOpenSheet('help'); const b = document.querySelector('.cs-sheet [data-ch="tired"]'); const t = b ? b.innerText.trim() : ''; cwSheetClose(); return /^Jestem bardzo zmęczony/.test(t); }));

    ok(tag + 'bez błędów JS', errors.length === 0, errors.join(' | '));
    await ctx.close();
  }
  await browser.close();
  if (failed) { console.error(failed + ' FAIL'); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
