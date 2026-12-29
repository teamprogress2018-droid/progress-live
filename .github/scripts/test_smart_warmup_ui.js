/* Progress Smart Warm-up (Piotr 27–29.12): propozycja z biblioteki do dnia planu, ograniczenia, zatwierdzanie przez trenera,
 * widok klienta (lista, „Jak?”, „Coś boli” z wiadomością do trenera także bez sieci), brak ograniczeń w karcie klienta. */
const { chromium } = require('playwright');
const fakeTransaction = require('./fixtures/fake-transaction.js');

let failed = 0;
function ok(name, cond, extra) {
  if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; }
  else console.log('OK   ' + name);
}
const URL = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080') + '/index.html?nocache=smart-warmup';

async function boot(page, opts = {}) {
  await page.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
  await page.addInitScript(fakeTransaction);
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  await page.evaluate((o) => {
    try { localStorage.clear(); } catch (e) {}
    window._uid = 'cs-client'; window._trainerId = 'cs-trainer'; window._clientId = 'c1'; window._clientAppMode = true;
    window.tenantSessionGeneration = 1; window._tenantDataReady = true; window._db = { fixture: 'smart-warmup' };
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
    window.CL = [{ id: 'c1', trainerId: 'cs-trainer', name: 'Anna Nowak', status: 'active', preferredWeekdays: [wd], injuries: o.injuries || '', level: o.level || 'poczatkujacy',
      warmup: o.warmup ? { items: [{ name: 'Krążenia ramion', dose: '2 × 10' }, { name: 'Mobilizacja bioder', dose: '30 s' }], note: 'Spokojnie, bez bólu' } : null }];
    const ex = (n, s, r, kg) => ({ name: n, sets: String(s), reps: String(r), kg: String(kg), rest: '90s', rir: '2-3' });
    window.PL = [{ id: 'p1', clientId: 'c1', trainerId: 'cs-trainer', name: 'Full Body', weekKeys: ['w1'], currentWeek: 'w1', startDate: today,
      days: [{ day: 'Dzień 1', muscles: 'Full Body', exercises: [ex('Przysiad goblet', 2, 10, 16), ex('Ściąganie drążka wyciąg', 2, 12, 30)] }, { day: 'Dzień 2', muscles: 'Góra', exercises: [ex('Wyciskanie hantli', 3, 10, 12), ex('Wiosłowanie', 2, 12, 18)] }] }];
    window.SE = []; window.TASKS = []; window.PACKAGES = []; window.MSGS = { c1: [] }; window.METRIC_ENTRIES = [];
    window.SETTINGS = { profile: { name: 'Trener' }, brand: {}, clientApp: { visibleSections: {} }, contact: {} };
    enterClientLiveShell();
  }, opts);
  await page.waitForSelector('.cs-today');
}
const inner = (page) => page.evaluate(() => document.getElementById('clive-player-inner').innerText);

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); page.setDefaultTimeout(20000);
  const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('dialog', (d) => d.accept());
  const shot = async (n) => { if (process.env.SHOTS) { await page.waitForTimeout(250); await page.screenshot({ path: process.env.SHOTS + '/' + n + '.png' }); } };

  // ---------- Propozycja ----------
  await boot(page);
  const prop = (c, day, o) => page.evaluate(([c, d, o]) => { const p = swPropose(Object.assign({}, CL[0], c), PL[0].days[d], Object.assign({ time: 6, eq: { mata: true } }, o)); return { n: p.items.map((x) => x.name), s: p.skipped.map((x) => x.name + ':' + x.area), u: p.limits.unknown, a: p.limits.areas }; }, [c, day, o || {}]);
  ok('każde ćwiczenie z tabeli jest w bibliotece', await page.evaluate(() => swLibraryNames().every((n) => { const l = libExerciseByName(n); return l && l.name.toLowerCase() === n.toLowerCase(); })), await page.evaluate(() => swLibraryNames().filter((n) => { const l = libExerciseByName(n); return !l || l.name.toLowerCase() !== n.toLowerCase(); }).join()));
  ok('każde ćwiczenie ma 3 kroki dla klienta', await page.evaluate(() => swLibraryNames().every((n) => swHowFor(n).length === 3)));
  let a = await prop({}, 0);
  ok('dół + góra, 6 min: marsz i po dwa ćwiczenia', a.n.length === 5 && a.n[0] === 'Marsz' && a.n[1] === 'Kółka biodrami' && a.n.includes('Kółka ramionami'), a.n.join());
  ok('4 min = 3 ćwiczenia', (await prop({}, 0, { time: 4 })).n.length === 3);
  a = await prop({}, 1); ok('dzień góry: bez ćwiczeń nóg', !a.n.some((n) => /biodr|nog|skokowy|Donkey/i.test(n)), a.n.join());
  a = await prop({ injuries: 'Kolano prawe: dyskomfort przy głębokim zgięciu' }, 0, { eq: { mata: true } });
  ok('kolano: nic na kolanach ani w głębokim zgięciu, pominięte z powodem', !a.n.some((n) => /Donkey|Fire|Cat-cow|kucnięcie|Wykrok|Nitka/.test(n)) && a.s.some((x) => /Donkey kick:kolano/.test(x)), JSON.stringify(a));
  a = await prop({ injuries: 'ból barku' }, 1); ok('bark: bez kółek ramionami i open book', !a.n.some((n) => /ramionami|Open book|więzienna|Nitka/.test(n)) && a.n.length >= 3, a.n.join());
  a = await prop({ injuries: '12 tydzień ciąży' }, 0); ok('ciąża: bez leżenia na plecach', !a.n.some((n) => /Mostek/.test(n)), a.n.join());
  a = await prop({}, 0, { eq: {} }); ok('bez maty: nic na macie', !a.n.some((n) => /Mostek|Donkey|Fire|Open|Cat/.test(n)) && a.n.length === 5, a.n.join());
  a = await prop({}, 0, { eq: { rower: true } }); ok('rower dostępny: rower zamiast marszu', a.n[0] === 'Rower stacjonarny', a.n.join());
  ok('początkujący nie dostaje trudniejszych', !(await prop({}, 0)).n.some((n) => /Wykrok|kucnięcie|Nitka/.test(n)));
  ok('nieznane ograniczenie = ostrzeżenie', (await prop({ injuries: 'po operacji przepukliny pępkowej w maju' }, 0)).a.length + ((await prop({ injuries: 'zespół Ehlersa' }, 0)).u ? 10 : 0) >= 10);
  ok('„brak” to brak ograniczeń', !(await prop({ injuries: 'Brak' }, 0)).u);

  // ---------- Klient bez zatwierdzonej rozgrzewki ----------
  await page.click('.cs-today .cs-btn-primary'); await page.waitForSelector('.cs-set-head, .pg-step, .cs-ex, [data-pg]');
  ok('bez zatwierdzenia: klient nie widzi rozgrzewki', await page.evaluate(() => window._cw.phase !== 'warmup'));
  await page.evaluate(() => { cwClose(true); window._cw = null; });

  // ---------- Trener ----------
  await boot(page, { warmup: true, injuries: 'Kolano prawe: dyskomfort przy głębokim zgięciu' });
  await page.setViewportSize({ width: 1180, height: 1000 });
  await page.evaluate(() => { window._clientAppMode = false; window._uid = 'cs-trainer';
    document.body.insertAdjacentHTML('beforeend', '<div id="sw-host" style="position:fixed;inset:0;overflow:auto;z-index:99999;background:var(--bg-page,#fff);padding:16px"></div>');
    document.getElementById('sw-host').innerHTML = swCardHTML(CL[0]); });
  const txt = () => page.evaluate(() => document.getElementById('sw-card').innerText);
  let t = await txt(); ok('lista dni: dwa dni bez rozgrzewki', (t.match(/Zaproponuj/g) || []).length === 2, t);
  await page.click('[data-act="sw-open"][data-i="0"]'); t = await txt();
  ok('edytor: trening, ograniczenie, poziom, status i pominięte', /Przysiad goblet/.test(t) && /Kolano prawe/.test(t) && /Początkujący/.test(t) && /klient jej nie widzi/.test(t) && /Pominięte/.test(t) && /nie diagnoza/.test(t), t.slice(0, 500));
  await shot('sw-trener');
  ok('sama propozycja nic nie zapisuje', await page.evaluate(() => !window.__fs['clients/c1'] && !CL[0].warmup.days));
  const n0 = await page.evaluate(() => _swEdit.items.map((x) => x.name));
  await page.click('[data-act="sw-swap"][data-i="1"]'); ok('„Zamień” daje inne dozwolone ćwiczenie', await page.evaluate((n) => _swEdit.items[1].name !== n[1] && !n.includes(_swEdit.items[1].name), n0));
  await page.click('[data-act="sw-add"][data-anyway]'); ok('„Dodaj mimo to”: dodane z uwagą', /dodane mimo uwagi/.test(await txt()));
  await page.click('[data-act="sw-del"][data-i="5"]'); await page.click('[data-act="sw-reset"]');
  ok('„Przywróć propozycję”', JSON.stringify(await page.evaluate(() => _swEdit.items.map((x) => x.name))) === JSON.stringify(n0));
  await page.fill('#sw-q', 'nadgarst'); await page.click('#sw-card .wu-results [data-act="sw-add"]:not([disabled])'); await page.click('[data-act="sw-del"][data-i="5"]');
  await page.fill('[data-sw-dose="1"]', '10 / stronę');
  // Błąd zapisu: nic nie udaje zatwierdzenia.
  await page.evaluate(() => { window.__offline = true; }); await page.click('[data-act="sw-save"]'); await page.waitForSelector('#sw-card .wu-err');
  ok('błąd zapisu: komunikat i brak zatwierdzenia', await page.evaluate(() => !CL[0].warmup.days && !!window._swEdit && _swEdit.items[1].dose === '10 / stronę'));
  await page.evaluate(() => { window.__offline = false; }); await page.click('[data-act="sw-save"]'); await page.waitForTimeout(150);
  const w = await page.evaluate(() => window.__fs['clients/c1'].warmup);
  ok('zatwierdzone: dzień zapisany, ogólna rozgrzewka zostaje', w.days.length === 1 && w.days[0].dayIdx === 0 && w.days[0].items.length === 5 && w.days[0].items[1].dose === '10 / stronę' && w.items.length === 2, JSON.stringify(w));
  ok('do karty klienta nie trafiają powody ani ograniczenia', !/kolan|reason|why|dyskomfort/i.test(JSON.stringify(w)), JSON.stringify(w));
  ok('lista dni: „Zatwierdzona”', /Zatwierdzona/.test(await txt()));
  await page.evaluate(() => { PL[0].days[0].exercises.push({ name: 'Martwy ciąg', sets: '3', reps: '8' }); document.getElementById('sw-card').outerHTML = swCardHTML(CL[0]); });
  ok('zmiana planu po zatwierdzeniu: trener widzi, że trzeba sprawdzić', /Plan się zmienił/.test(await txt())); await page.evaluate(() => { PL[0].days[0].exercises.pop(); });
  // Zapis rozgrzewki ogólnej nie kasuje dni.
  await page.evaluate(async () => { document.getElementById('sw-host').innerHTML = wuCardHTML(CL[0]); }); await page.click('[data-act="wu-edit"]'); await page.click('[data-act="wu-save"]'); await page.waitForTimeout(150);
  ok('zapis ogólnej nie kasuje rozgrzewki dnia', await page.evaluate(() => window.__fs['clients/c1'].warmup.days.length === 1));

  // ---------- Klient ----------
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => { document.getElementById('sw-host').remove(); window._clientAppMode = true; window._uid = 'cs-client'; if (window.csThemeSet) csThemeSet('dark'); enterClientLiveShell(); csStart('p1', 0); });
  await page.waitForSelector('.cs-wu'); t = await inner(page);
  ok('klient: rozgrzewka dnia (nie ogólna), czas, notatka', /Marsz/.test(t) && !/Krążenia ramion/.test(t) && /ok\. 6 min/.test(t) && /Zrobione: 0 z 5/.test(t), t.slice(0, 400));
  ok('klient nie widzi ograniczeń ani powodów', !/kolan(o|a) prawe|dyskomfort|pominięte/i.test(t)); await shot('sw-lista');
  ok('pola dotykowe ≥ 44 px', await page.evaluate(() => [...document.querySelectorAll('.cs-wu button')].every((b) => b.getBoundingClientRect().height >= 43.5)), await page.evaluate(() => [...document.querySelectorAll('.cs-wu button')].map((b) => b.innerText.slice(0, 12) + b.getBoundingClientRect().height).join()));
  ok('klient widzi proste polskie nazwy', /Kółka łopatkami/.test(t) && !/CARs|aktywacja/.test(t), t);
  ok('przycisk „Wyjdź” nie jest ucięty', await page.evaluate(() => { const b = document.querySelector('.cs-back-btn'), r = b.getBoundingClientRect(); return r.left >= 0 && b.scrollWidth <= Math.ceil(r.width) + 1 && b.querySelector('svg').getBoundingClientRect().left >= 0; }));
  await page.click('[data-cs-wu-how="1"]'); t = await inner(page); ok('„Jak?”: trzy kroki i ilość', /2 z 5/.test(t) && /Kółka biodrami/.test(t) && /10 \/ stronę/.test(t) && await page.locator('.cs-wu-steps li').count() === 3, t);
  ok('bez obcych zdjęć z bazy', await page.evaluate(() => ![...document.querySelectorAll('.cs-wu img, .cs-wu video')].some((e) => /free-exercise-db|assets\/ex\/|ytimg/.test(e.src)))); await shot('sw-jak');
  await page.click('[data-cs-wu-howdone]'); ok('„Zrobione” odhacza', /Zrobione: 1 z 5/.test(await inner(page)));
  await page.evaluate(() => { window.__offline = true; }); await page.click('text=Coś boli'); await page.click('[data-cs-wu-pain="2"]'); await shot('sw-bol'); await page.click('[data-cs-wu-painsend]'); await page.waitForTimeout(150);
  ok('ból offline: w kolejce, trening nie jest blokowany', await page.evaluate(() => csOutboxRead().length === 1) && /Zgłoszono ból/.test(await inner(page)) && await page.isVisible('[data-cs-primary="warmup"]'));
  await page.evaluate(async () => { window.__offline = false; await csOutboxFlush(); });
  const msg = await page.evaluate(() => Object.entries(window.__fs).filter(([k]) => k.startsWith('messages/')).map(([, v]) => v.text)); ok('po powrocie sieci trener dostaje jedną wiadomość', msg.length === 1 && /Ból w rozgrzewce/.test(msg[0]), JSON.stringify(msg));
  await page.click('[data-cs-primary="warmup"]'); await page.waitForTimeout(200);
  const log = await page.evaluate(() => window._cw.warmupLog); ok('wynik: zrobione i zgłoszony ból', log.done.filter(Boolean).length === 1 && log.pain.length === 1, JSON.stringify(log));
  ok('trener widzi ból w podsumowaniu', await page.evaluate(() => /zrobione 1 z 5 · ból: /.test(csWarmupSummary(window._cw.warmupLog))));
  await page.evaluate(() => { cwClose(true); window._cw = null; localStorage.clear(); csStart('p1', 1); }); await page.waitForSelector('.cs-wu');
  ok('dzień bez zatwierdzonej: rozgrzewka ogólna', /Krążenia ramion/.test(await inner(page)));
  ok('bez błędów JS', !errors.length, errors.join(' | '));
  await browser.close(); if (failed) { console.error(failed + ' failed'); process.exit(1); } console.log('OK test_smart_warmup_ui');
})().catch((e) => { console.error(e); process.exit(1); });
