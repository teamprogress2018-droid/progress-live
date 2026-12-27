#!/usr/bin/env node
'use strict';
/**
 * „Mam problem” w trakcie treningu (client-help.js), iPhone 390 × 844 i 360 × 640, atrapa Firebase:
 * wejście z „Pomoc i opcje”, 9 sytuacji; jaki ciężar (fakty + „Zacznij lżej”), za trudne (zmniejsz ciężar dla
 * pozostałych serii), sprzęt zajęty (zamiana / później / pomiń z powodem), pomyłka (cofnij / popraw serię),
 * ból → panel „Zgłoś ból”, przerwa → zapis do wznowienia, pytanie do trenera (kolejka telefonu, także bez sieci),
 * przyciski ≥ 44 px, bez błędów JS.
 */
const { chromium } = require('playwright');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const URL = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080') + '/index.html?nocache=client-help';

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
    await page.click('.cs-today .cs-btn-primary');
    await page.waitForSelector('.cs-ex');

    // UX 3.0: „Zgłoś problem” widoczne na ekranie ćwiczenia (bez szukania w „⋯”), ≥ 44 px, otwiera „Mam problem”.
    // Podpowiedź „przesuń palcem” (pierwszy trening) zajmuje miejsce — po „Rozumiem” link musi się mieścić.
    if (await page.$('[data-cs-swipe-tip]')) { await page.evaluate(() => csSwipeHintDone()); await page.waitForTimeout(150); }
    const pl = await page.evaluate(() => { const b = document.querySelector('[data-cs-problem]'); if (!b || !b.offsetParent) return null; const r = b.getBoundingClientRect(); return { h: r.height, w: r.width, t: b.innerText.trim(), label: b.getAttribute('title') }; });
    ok(tag + '„Zgłoś problem” w pasku u góry, ≥ 44 px', pl && pl.h >= 44 && pl.w >= 44 && pl.t === '' && pl.label === 'Zgłoś problem', JSON.stringify(pl));
    await page.tap('[data-cs-problem]');
    ok(tag + '„Zgłoś problem” → arkusz Mam problem', (await sheetKind(page)) === 'help');
    await page.evaluate(() => cwSheetClose());

    await openHelp(page);
    const list = await sheetText(page);
    ok(tag + 'lista 11 sytuacji (ból pierwszy, zmęczenie, dłuższa przerwa)', (await page.$$('.cs-sheet [data-ch]')).length === 11 && (await page.$eval('.cs-sheet [data-ch]', (b) => b.getAttribute('data-ch'))) === 'pain' && /dłuższej przerwy/.test(list) && /jakiego ciężaru/.test(list) && /pomocy trenera/.test(list) && /bez internetu|internetu/.test(list), list);
    const small = await page.evaluate(() => [...document.querySelectorAll('.cs-sheet button')].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 44).map((b) => b.innerText));
    ok(tag + 'przyciski ≥ 44 px', !small.length, JSON.stringify(small));

    // Jak wykonać → arkusz techniki.
    // „Potrzebuję dłuższej przerwy”: na ekranie ćwiczenia = 1 min odpoczynku, seria nadal niezrobiona.
    await page.tap('.cs-sheet [data-ch="rest"]');
    await page.waitForTimeout(150);
    const mr = await page.evaluate(() => ({ phase: window._cw.phase, left: window._cw.restLeft, done: window._cw.exercises[window._cw.exIdx].sets.filter((x) => x.done).length, log: (window._cw.helpLog || []).some((x) => x.kind === 'rest') }));
    ok(tag + '„dłuższa przerwa” → minuta odpoczynku bez zapisu serii', mr.phase === 'rest' && mr.left >= 58 && mr.left <= 60 && mr.done === 0 && mr.log, JSON.stringify(mr));
    await page.evaluate(() => { const l = window._cw.restLeft; chMoreRest(); window.__mr = [l, window._cw.restLeft]; });
    const mr2 = await page.evaluate(() => window.__mr);
    ok(tag + '„dłuższa przerwa” w trakcie przerwy → +1 min', mr2[1] - mr2[0] === 60, JSON.stringify(mr2));
    await page.evaluate(() => (typeof cwSkipRestTap === 'function' ? cwSkipRestTap() : cwSkipRest()));
    await page.waitForSelector('.cs-ex');
    await openHelp(page);
    await page.tap('.cs-sheet [data-ch="how"]');
    ok(tag + '„nie wiem jak” → Technika', (await sheetKind(page)) === 'tech');

    // Jaki ciężar.
    await pick(page, 'weight');
    const w = await sheetText(page);
    ok(tag + 'jaki ciężar: propozycja trenera i zasada zapasu', /proponuje dziś: 20 kg/.test(w) && /2–3 zostałyby w zapasie/.test(w) && /Zacznij lżej/.test(w), w);
    await page.tap('.cs-sheet [data-ch-act="lighter"]');
    const lw = await page.evaluate(() => ({ kg: window._cw.exercises[0].sets.map((s) => String(s.kg)), open: !!document.querySelector('.cs-sheet') }));
    ok(tag + '„Zacznij lżej” zmienia tylko bieżącą serię', lw.kg[0] !== '20' && Number(lw.kg[0]) < 20 && lw.kg[1] === '20' && !lw.open, JSON.stringify(lw));

    // Za trudne → zmniejsz ciężar pozostałych serii.
    await page.evaluate(() => cwPatchSet(0, 'kg', '20'));
    await pick(page, 'hard');
    ok(tag + 'za trudne: bez zachęty do kontynuacji przy bólu', /nie kontynuuj/.test(await sheetText(page)));
    await page.tap('.cs-sheet [data-ch-act="lighter-all"]');
    const ha = await page.evaluate(() => ({ kg: window._cw.exercises[0].sets.map((s) => String(s.kg)), log: (window._cw.helpLog || []).map((x) => x.kind) }));
    ok(tag + 'za trudne: wszystkie niezrobione serie lżej, zapis w helpLog', ha.kg.every((k) => Number(k) < 20) && ha.log.includes('hard-lighter'), JSON.stringify(ha));

    // Ból → panel „Zgłoś ból”.
    await pick(page, 'pain');
    ok(tag + 'ból → panel Zgłoś ból', !!(await page.$('#cs-pain')));
    await page.keyboard.press('Escape');

    // Pomyłka w zapisie: zapisz serię, potem cofnij.
    await saveSet(page);
    await pick(page, 'fix');
    ok(tag + 'pomyłka: „Popraw serię 1” po zapisie', /Popraw serię 1/.test(await sheetText(page)));
    await page.tap('.cs-sheet [data-ch-act="edit"]');
    ok(tag + 'popraw serię → tryb poprawki', await page.evaluate(() => !!(window._cw.editSet && window._cw.editSet.setIdx === 0)));
    await page.evaluate(() => { window._cw.editSet = null; cwRender(); });

    // Sprzęt zajęty → „Zrób najpierw następne” / pomiń z powodem.
    await pick(page, 'busy');
    const b = await sheetText(page);
    ok(tag + 'sprzęt zajęty: później lub pomiń', /wróć później/.test(b) && /Pomiń/.test(b), b);
    await page.tap('.cs-sheet [data-ch-act="later"]');
    await page.waitForTimeout(80);
    if (await page.$('[data-cs-sheet="next"]')) await page.click('[data-cs-sheet="next"] .cs-btn-secondary');
    ok(tag + '„później” → następne ćwiczenie', await page.evaluate(() => window._cw.exIdx === 1));
    await pick(page, 'busy');
    await page.tap('.cs-sheet [data-ch-act="skip-busy"]');
    const sk = await page.evaluate(() => ({ s: window._cw.exercises[1].skipped, r: window._cw.exercises[1].skipReason }));
    ok(tag + 'pomiń z powodem „Sprzęt zajęty”', sk.s === true && sk.r === 'Sprzęt zajęty', JSON.stringify(sk));

    // Bez internetu: informacja + pytanie do trenera czeka w kolejce.
    await page.evaluate(() => { window.__offline = true; try { Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false }); } catch (e) {} });
    await pick(page, 'offline');
    ok(tag + 'bez internetu: trenuj dalej, zapis w telefonie', /nie masz połączenia/.test(await sheetText(page)) && /zapisuje się w telefonie/.test(await sheetText(page)));
    await pick(page, 'ask');
    await page.tap('.cs-sheet [data-ch-act="send"]');
    ok(tag + 'puste pytanie: komunikat, nic nie wysłane', /Napisz krótko/.test(await sheetText(page)) && await page.evaluate(() => csOutboxRead().length === 0));
    await page.tap('.cs-sheet [data-ch-quick="1"]');
    await page.tap('.cs-sheet [data-ch-act="send"]');
    await page.waitForTimeout(300);
    const q = await page.evaluate(() => ({ out: csOutboxRead().map((x) => x.id + '|' + x.text), st: (document.querySelector('[data-ch-sent]') || {}).getAttribute && document.querySelector('[data-ch-sent]').getAttribute('data-ch-sent') }));
    ok(tag + 'bez sieci: pytanie w kolejce telefonu', q.out.length === 1 && /^msg_help_/.test(q.out[0]) && /Pytanie z treningu: Jaki ciężar mam wziąć\?/.test(q.out[0]) && /Ćwiczenie: /.test(q.out[0]) && q.st === 'pending', JSON.stringify(q));
    await page.evaluate(async () => { window.__offline = false; try { Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => true }); } catch (e) {} await csOutboxFlush(); });
    const sent = await page.evaluate(() => Object.entries(window.__fs).filter(([k]) => k.startsWith('messages/msg_help_')).map(([, v]) => v));
    ok(tag + 'po powrocie sieci: wiadomość klienta w czacie', sent.length === 1 && sent[0].out === false, JSON.stringify(sent));
    await page.tap('.cs-sheet [data-ch-act="close"]');

    // Podsumowanie dla trenera: zmiana ciężaru, pytanie, pominięcie z powodem.
    const nt = await page.evaluate(() => csTrainerNoticeText(window._cw));
    ok(tag + 'podsumowanie dla trenera: Lżej / Pytanie w trakcie / Pominięte', /Lżej: Wyciskanie hantli 20 → \d+(,\d+)? kg/.test(nt) && /Pytanie w trakcie: /.test(nt) && /Pominięte: Wiosłowanie \(Sprzęt zajęty\)/.test(nt), nt);

    // Muszę przerwać → zapis do wznowienia (trening zamknięty, nie zakończony).
    await pick(page, 'pause');
    ok(tag + 'przerwa: „Kontynuuj trening” w opisie', /Kontynuuj trening/.test(await sheetText(page)));
    await page.tap('.cs-sheet [data-ch-act="pause"]');
    await page.waitForTimeout(200);
    if (await page.$('[data-cs-sheet="exit"]')) await page.click('[data-cs-sheet="exit"] .cs-btn-primary');
    await page.waitForTimeout(200);
    const pz = await page.evaluate(() => ({ playing: document.body.classList.contains('cw-playing'), notes: window._notes.slice(-2) }));
    ok(tag + 'przerwa: trening zapisany do wznowienia', !pz.playing || pz.notes.some((n) => /wznowienia/.test(n)), JSON.stringify(pz));
    ok(tag + 'bez błędów JS', !errors.length, errors.join(' | '));
    await ctx.close();
  }
  // Podpowiedź „Potrzebujesz pomocy?” — osobny kontekst z krótkim czasem (CH_STUCK_MS_TEST).
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await ctx.addInitScript(() => { window.CH_STUCK_MS_TEST = 1200; window.CH_NUDGE_TICK_TEST = 200; });
    const page = await ctx.newPage();
    const errors = []; page.on('pageerror', (e) => errors.push(e.message));
    await boot(page);
    await page.click('.cs-today .cs-btn-primary');
    await page.waitForSelector('.cs-ex');
    await page.waitForSelector('#ch-nudge', { timeout: 5000 }).catch(() => null);
    const n1 = await page.evaluate(() => { const el = document.getElementById('ch-nudge'); const f = document.querySelector('[data-cs-primary]'); if (!el) return null; const a = el.getBoundingClientRect(), b = f ? f.getBoundingClientRect() : { top: 9e9 }; return { reason: el.getAttribute('data-ch-nudge'), text: el.innerText, overlap: a.bottom > b.top }; });
    ok('nudge: po bezczynności „Potrzebujesz pomocy…”', n1 && n1.reason === 'stuck' && /Potrzebujesz pomocy/.test(n1.text), JSON.stringify(n1));
    ok('nudge: nie zasłania przycisku zapisu', n1 && !n1.overlap, JSON.stringify(n1));
    await page.tap('[data-ch-nudge-yes]');
    ok('nudge: „Tak, pomóż” otwiera Mam problem', !!(await page.$('[data-cs-sheet="help"]')) && !(await page.$('#ch-nudge')));
    await page.evaluate(() => cwSheetClose());
    await page.waitForTimeout(2000);
    ok('nudge: raz na ćwiczenie', !(await page.$('#ch-nudge')));
    // Dwa cofnięcia na kolejnym ćwiczeniu → podpowiedź „undo”.
    await page.evaluate(() => { window.CH_STUCK_MS_TEST = 1e9; cwGoEx(1); });
    await page.waitForTimeout(100);
    for (let i = 0; i < 2; i++) { await saveSet(page); await page.evaluate(() => cwUndoLastSet()); await page.waitForTimeout(150); }
    await page.waitForSelector('#ch-nudge', { timeout: 3000 }).catch(() => null);
    ok('nudge: 2 cofnięcia → „Coś nie tak z zapisem?”', await page.evaluate(() => { const el = document.getElementById('ch-nudge'); return !!el && el.getAttribute('data-ch-nudge') === 'undo'; }));
    await page.tap('[data-ch-nudge-no]');
    ok('nudge: „Nie, dzięki” zamyka', !(await page.$('#ch-nudge')));
    // Limit 2 na trening + tryb „Samodzielnie” bez podpowiedzi.
    await page.evaluate(() => { window.CH_STUCK_MS_TEST = 1200; cwGoEx(2); });
    await page.waitForTimeout(2000);
    ok('nudge: maks. 2 w treningu', !(await page.$('#ch-nudge')));
    await page.evaluate(() => { window._cw._chNudge = { count: 0, ex: {} }; window.cgSettings = () => ({ mode: 'self' }); window._cw._chStuck = null; });
    await page.waitForTimeout(2000);
    ok('nudge: tryb Samodzielnie — bez podpowiedzi', !(await page.$('#ch-nudge')));
    ok('nudge: bez błędów JS', !errors.length, errors.join(' | '));
    await ctx.close();
  }
  await browser.close();
  if (failed) { console.error(failed + ' failed'); process.exit(1); }
  console.log('Mam problem — OK');
})();
