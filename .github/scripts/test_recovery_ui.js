#!/usr/bin/env node
'use strict';
/**
 * Progress Recovery (recovery.js), atrapa Firestore w przeglądarce, 390 × 844 i 360 × 640:
 * klient — wiersz „Regeneracja” w „Na dziś” tylko przy poleceniu trenera / rezerwacji, karta w Profilu, rezerwacja
 * (zabieg → dzień → termin → przeciwwskazania → slot + rezerwacja w jednej transakcji), zajęty termin znika,
 * przeciwwskazanie = „czeka na trenera”, odwołanie, zakwasy 0–10; wyłączona regeneracja = nic nie widać;
 * trener — „Dodaj domyślne zabiegi”, włączenie klientowi, polecenie, potwierdzenie rezerwacji.
 */
const { chromium } = require('playwright');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const URL = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080') + '/index.html?today=d&nocache=recovery';
const wait = (page, ms) => page.waitForTimeout(ms);

async function boot(page, opts = {}) {
  await page.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  await page.evaluate((o) => {
    try { localStorage.clear(); } catch (e) {}
    window._uid = 'cs-client'; window._trainerId = 'cs-trainer'; window._clientId = 'c1'; window._clientAppMode = true;
    window.tenantSessionGeneration = 1; window._tenantDataReady = true; window._db = { fixture: 'recovery' };
    window._notes = []; window.notify = (m) => window._notes.push(m);
    const fs = {}; window.__fs = fs; window.__outbox = [];
    const clone = (x) => { const c = {}; Object.keys(x).forEach((k) => { c[k] = x[k]; }); return c; };
    window._Timestamp = { fromDate: (d) => ({ seconds: Math.floor(d.getTime() / 1000), toDate: () => new Date(d.getTime()) }) };
    window._doc = (_db, col, id) => ({ col, id });
    window._col = (_db, col) => ({ col });
    window._where = (k, op, v) => ({ k, v });
    window._query = (c, ...w) => ({ col: c.col, w });
    window._get = async (q) => {
      if (/^recovery/.test(q.col)) window.__q = (window.__q || 0) + 1;
      const docs = Object.keys(fs).filter((key) => key.startsWith(q.col + '/')).map((key) => fs[key]).filter((d) => q.w.every((f) => d[f.k] === f.v));
      return { forEach: (fn) => docs.forEach((d) => fn({ id: d.id, data: () => clone(d) })) };
    };
    window._setDoc = async (ref, d) => { fs[ref.col + '/' + ref.id] = clone(d); };
    window._runTransaction = async (_db, fn) => {
      const ops = [];
      await fn({ set: (ref, d) => ops.push(['set', ref, d]), delete: (ref) => ops.push(['del', ref]) });
      for (const [k, ref] of ops) if (k === 'set' && ref.col === 'recoverySlots' && fs[ref.col + '/' + ref.id]) { const e = new Error('denied'); e.code = 'permission-denied'; throw e; }
      for (const [k, ref, d] of ops) { if (k === 'set') fs[ref.col + '/' + ref.id] = clone(d); else delete fs[ref.col + '/' + ref.id]; }
    };
    window.persistById = async (col, obj) => { const c = JSON.parse(JSON.stringify(obj)); delete c._fbId; fs[col + '/' + obj.id] = Object.assign(fs[col + '/' + obj.id] || {}, c); return obj; };
    window.csOutboxQueue = async (id, text) => { window.__outbox.push({ id, text }); return 'sent'; };
    const contraRed = ['Ciąża', 'Padaczka lub napady wywoływane światłem'];
    if (o.services !== false) {
      fs['recoveryServices/rcs_t_red'] = { id: 'rcs_t_red', trainerId: 'cs-trainer', name: 'Światło czerwone (fotobiomodulacja LED)', minutes: 20, devices: 1, open: '08:00', close: '21:00', cancelHours: 12, active: true, contra: contraRed, note: '' };
      fs['recoveryServices/rcs_t_lymph'] = { id: 'rcs_t_lymph', trainerId: 'cs-trainer', name: 'Presoterapia — rękawy do drenażu limfatycznego', minutes: 30, devices: 1, open: '08:00', close: '21:00', cancelHours: 12, active: true, contra: ['Zakrzepica lub jej podejrzenie'], note: '' };
      fs['recoveryServices/rcs_other'] = { id: 'rcs_other', trainerId: 'other-trainer', name: 'Obcy zabieg', minutes: 20, devices: 1, active: true, contra: [] };
    }
    const today = todayYmd(); const wd = new Date().getDay();
    window.CL = [{ id: 'c1', trainerId: 'cs-trainer', name: 'Anna Nowak', status: 'active', preferredWeekdays: [wd], goal: 'Siła',
      ...(o.on !== false ? { recoveryOn: true } : {}), ...(o.rec ? { recoveryRec: { serviceId: 'rcs_t_lymph', note: 'Po ciężkich nogach' } } : {}) }];
    const ex = (n, s, r, kg) => ({ name: n, sets: String(s), reps: String(r), kg: String(kg), rest: '90s', rir: '2-3' });
    window.PL = [{ id: 'p1', clientId: 'c1', trainerId: 'cs-trainer', name: 'Full Body', weekKeys: ['w1'], currentWeek: 'w1', startDate: today,
      days: [{ day: 'Dzień 1', muscles: 'Full Body', exercises: [ex('Wyciskanie hantli', 3, 10, 20), ex('Wiosłowanie', 2, 12, 18)] }] }];
    window.SE = []; window.TASKS = []; window.PACKAGES = []; window.MSGS = { c1: [] }; window.METRIC_ENTRIES = [];
    window.SETTINGS = { profile: { name: 'Trener' }, brand: {}, clientApp: { visibleSections: {} }, contact: {} };
    enterClientLiveShell();
  }, opts);
  await page.waitForSelector('.cs-today');
  await wait(page, 300);
}
const todayRows = (page) => page.evaluate(() => { window._csTasksMore = true; renderClientLive(); return [...document.querySelectorAll('[data-cs-today-item]')].map((x) => x.getAttribute('data-cs-today-item') + ':' + x.innerText.replace(/\s+/g, ' ').trim()); });
const sheetText = (page) => page.evaluate(() => { const s = document.getElementById('rc-sheet'); return s ? s.innerText.replace(/\s+/g, ' ') : ''; });

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));

  // 1. Wyłączona regeneracja: nic.
  await boot(page, { on: false });
  ok('wyłączona: brak wiersza w Na dziś', !(await todayRows(page)).some((x) => /^recovery/.test(x)));
  ok('wyłączona: brak karty w Profilu', await page.evaluate(() => { setClientLiveScreen('trainer'); return !document.querySelector('[data-rc-hub]'); }));

  // 2. Włączona, bez polecenia i rezerwacji: brak wiersza w Na dziś, karta w Profilu jest.
  await boot(page);
  ok('włączona bez polecenia: Na dziś bez Regeneracji', !(await todayRows(page)).some((x) => /^recovery/.test(x)), JSON.stringify(await todayRows(page)));
  ok('Profil: karta REGENERACJA z „Zarezerwuj zabieg”', await page.evaluate(async () => { setClientLiveScreen('trainer'); await new Promise((r) => setTimeout(r, 100)); const h = document.querySelector('[data-rc-hub]'); return !!h && /Zarezerwuj zabieg/.test(h.innerText); }));

  // 3. Polecenie trenera → wiersz w Na dziś.
  await boot(page, { rec: true });
  const rows = await todayRows(page);
  ok('polecenie trenera: wiersz Regeneracja w Na dziś', rows.some((x) => /^recovery:Regeneracja Trener poleca: Presoterapia/.test(x)), JSON.stringify(rows));
  await page.click('[data-cs-today-item="recovery"] button');
  await page.waitForSelector('#rc-sheet');
  let t = await sheetText(page);
  ok('okno: notatka od trenera i oba zabiegi studia, bez obcych', /Od trenera: Po ciężkich nogach/.test(t) && /Światło czerwone/.test(t) && /Presoterapia/.test(t) && !/Obcy zabieg/.test(t), t);
  ok('okno: polecony zabieg oznaczony', /30 min · poleca trener/.test(t), t);

  // 4. Rezerwacja na jutro: dzień → termin → przeciwwskazania.
  await page.click('#rc-sheet [data-rc="svc"][data-i="1"]'); // alfabetycznie: Presoterapia, Światło
  await page.waitForSelector('#rc-sheet [data-rc="day"]');
  await page.click('#rc-sheet [data-rc="day"]:nth-child(3)');
  await page.waitForSelector('#rc-sheet [data-rc="slot"]');
  t = await sheetText(page);
  const slots = await page.evaluate(() => [...document.querySelectorAll('#rc-sheet [data-rc="slot"]')].map((b) => b.innerText.trim()));
  ok('terminy: siatka 20 min od 08:00 do 20:40, godziny studia', /Światło czerwone.*20 min · czynne 08:00–21:00/.test(t) && slots.slice(0, 3).join(',') === '08:00,08:20,08:40' && slots[slots.length - 1] === '20:40' && slots.length === 39, slots.join(','));
  await page.click('#rc-sheet [data-rc="slot"][data-i="0"]');
  t = await sheetText(page);
  ok('przeciwwskazania: lista zabiegu, bez diagnozy, termin odwołania', /Czy coś z tego Cię dotyczy\?/.test(t) && /Ciąża/.test(t) && /To nie jest badanie/.test(t) && /najpóźniej 12 h przed/.test(t) && /nie jest zabiegiem medycznym/.test(t), t);
  await page.click('#rc-sheet [data-rc="book"]');
  t = await sheetText(page);
  ok('bez odpowiedzi o przeciwwskazaniach nie rezerwuje', /Zaznacz, co Cię dotyczy/.test(t) && !(await page.evaluate(() => Object.keys(window.__fs).some((k) => k.startsWith('recoveryBookings/')))), t);
  await page.check('#rc-sheet [data-rc-none]');
  await page.click('#rc-sheet [data-rc="book"]');
  await page.waitForFunction(() => /Zarezerwowane/.test((document.getElementById('rc-sheet') || {}).innerText || ''));
  const saved = await page.evaluate(() => {
    const fs = window.__fs; const bk = Object.keys(fs).filter((k) => k.startsWith('recoveryBookings/')).map((k) => fs[k]);
    const sl = Object.keys(fs).filter((k) => k.startsWith('recoverySlots/')).map((k) => fs[k]);
    return { bk: bk.map((b) => ({ id: b.id, status: b.status, flags: b.flags, start: b.start, clientId: b.clientId, minutes: b.minutes, ts: !!(b.startTs && b.startTs.toDate) })), sl: sl.map((s) => ({ id: s.id, keys: Object.keys(s).sort().join(','), clientId: s.clientId })), out: window.__outbox };
  });
  const tm = new Date(); tm.setDate(tm.getDate() + 2); /* pojutrze: zawsze dalej niż 12 h (odwołanie) */ const p2 = (n) => String(n).padStart(2, '0');
  const tmYmd = tm.getFullYear() + '-' + p2(tm.getMonth() + 1) + '-' + p2(tm.getDate());
  ok('slot i rezerwacja zapisane razem, ten sam id, pojutrze 08:00', saved.bk.length === 1 && saved.sl.length === 1 && saved.bk[0].id === saved.sl[0].id && saved.bk[0].id === 'cs-trainer_rcs_t_red-0_' + tmYmd.replace(/-/g, '') + '0800' && saved.bk[0].start === tmYmd + 'T08:00' && saved.bk[0].ts, JSON.stringify(saved));
  ok('rezerwacja bez przeciwwskazań = potwierdzona; slot bez danych klienta', saved.bk[0].status === 'booked' && saved.bk[0].flags.length === 0 && saved.bk[0].minutes === 20 && saved.sl[0].keys === 'day,device,id,serviceId,start,startTs,trainerId', JSON.stringify(saved));
  ok('wiadomość do trenera w kolejce telefonu', saved.out.length === 1 && /^Regeneracja: zarezerwowałem Światło czerwone/.test(saved.out[0].text) && /, 08:00\./.test(saved.out[0].text), JSON.stringify(saved.out));

  // 5. Zajęty termin znika; przeciwwskazanie → czeka na trenera.
  await page.click('#rc-sheet [data-rc="home"]');
  t = await sheetText(page);
  ok('Twoje rezerwacje: termin, status i „Odwołaj”', /Twoje rezerwacje/.test(t) && /, 08:00 · potwierdzone/.test(t) && /Odwołaj/.test(t), t);
  await page.click('#rc-sheet [data-rc="svc"][data-i="1"]');
  await page.click('#rc-sheet [data-rc="day"]:nth-child(3)');
  await page.waitForSelector('#rc-sheet [data-rc="slot"]');
  ok('zajęty termin nie jest do wyboru', await page.evaluate(() => [...document.querySelectorAll('#rc-sheet [data-rc="slot"]')][0].innerText === '08:20'));
  await page.click('#rc-sheet [data-rc="slot"][data-i="0"]');
  await page.check('#rc-sheet [data-rc-flag="0"]');
  await page.click('#rc-sheet [data-rc="book"]');
  await page.waitForFunction(() => /czeka na potwierdzenie trenera/.test((document.getElementById('rc-sheet') || {}).innerText || ''));
  const pend = await page.evaluate(() => Object.values(window.__fs).find((d) => d.status === 'pending'));
  ok('przeciwwskazanie: status pending z nazwą (zgoda na zdrowie)', pend && JSON.stringify(pend.flags) === '["Ciąża"]', JSON.stringify(pend));
  ok('wiadomość: prośba o potwierdzenie', await page.evaluate(() => /proszę o potwierdzenie/.test(window.__outbox[1].text)));

  // 6. Wyścig: ktoś zajął termin między listą a zapisem.
  await page.click('#rc-sheet [data-rc="home"]');
  await page.click('#rc-sheet [data-rc="svc"][data-i="0"]');
  await page.click('#rc-sheet [data-rc="day"]:nth-child(3)');
  await page.waitForSelector('#rc-sheet [data-rc="slot"]');
  await page.click('#rc-sheet [data-rc="slot"][data-i="0"]');
  await page.evaluate(() => { const fs = window.__fs; const d = new Date(); d.setDate(d.getDate() + 2); const p = (n) => String(n).padStart(2, '0');
    const id = 'cs-trainer_rcs_t_lymph-0_' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '0800'; fs['recoverySlots/' + id] = { id, trainerId: 'cs-trainer', serviceId: 'rcs_t_lymph', day: 'x' }; });
  await page.check('#rc-sheet [data-rc-none]');
  await page.click('#rc-sheet [data-rc="book"]');
  await page.waitForFunction(() => /Ktoś właśnie zajął ten termin/.test((document.getElementById('rc-sheet') || {}).innerText || ''));
  ok('zajęty w międzyczasie: komunikat i powrót do terminów', true);

  // 7. Odwołanie i zakwasy.
  await page.click('#rc-sheet [data-rc="home"]');
  await page.click('#rc-sheet [data-rc="cancel"]');
  await page.waitForFunction(() => Object.keys(window.__fs).filter((k) => k.startsWith('recoveryBookings/')).length === 1);
  ok('odwołanie usuwa slot i rezerwację', await page.evaluate(() => Object.keys(window.__fs).filter((k) => k.startsWith('recoverySlots/')).length === 2 && /odwołałem/.test(window.__outbox[window.__outbox.length - 1].text)));
  await page.click('#rc-sheet [data-rc="doms"][data-v="6"]');
  await page.waitForFunction(() => /Zapisane: 6\/10/.test((document.getElementById('rc-sheet') || {}).innerText || ''));
  ok('zakwasy 0–10 zapisane', await page.evaluate(() => { const d = Object.values(window.__fs).find((x) => x.id && x.id.startsWith('doms_c1_')); return d && d.value === 6 && d.trainerId === 'cs-trainer'; }));

  // 8. 360 × 640: okno bez poziomego przewijania, cele dotykowe.
  await page.setViewportSize({ width: 360, height: 640 });
  await page.click('#rc-sheet [data-rc="svc"][data-i="0"]');
  await page.click('#rc-sheet [data-rc="day"]:nth-child(3)');
  await page.waitForSelector('#rc-sheet [data-rc="slot"]');
  const fit = await page.evaluate(() => { const card = document.querySelector('#rc-sheet .pv-gate-card');
    const small = [...card.querySelectorAll('button')].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 44).map((b) => b.innerText);
    return { over: card.scrollWidth > card.clientWidth + 1, small }; });
  ok('360 px: bez poziomego przewijania, przyciski ≥ 44 px', !fit.over && fit.small.length === 0, JSON.stringify(fit));
  await page.keyboard.press('Escape');
  ok('Escape zamyka okno', await page.evaluate(() => !document.getElementById('rc-sheet')));

  // 9. Trener: domyślne zabiegi, włączenie klientowi, polecenie, potwierdzenie.
  await page.setViewportSize({ width: 1280, height: 900 });
  await boot(page, { services: false, on: false });
  const tr = await page.evaluate(async () => {
    window._clientAppMode = false; window._uid = 'cs-trainer';
    const host = document.createElement('div'); host.id = 'cp-body'; document.body.appendChild(host);
    const sl = (m) => new Promise((r) => setTimeout(r, m));
    window.__q = 0; window.renderCPPlan(window.CL[0]); await sl(100);
    const q0 = window.__q;
    const out = { first: document.getElementById('rc-card').innerText, q0 };
    const on0 = document.querySelector('#rc-card [data-rc-t="on"]'); on0.checked = true; on0.dispatchEvent(new Event('change', { bubbles: true })); await sl(150);
    out.noSvc = (document.querySelector('#rc-card [role="alert"]') || {}).innerText || ''; out.notOn = !(window.__fs['clients/c1'] || {}).recoveryOn;
    document.querySelector('#rc-card [data-act="rc-svc-edit"]').click(); await sl(50);
    out.empty = document.getElementById('rc-card').innerText;
    document.querySelector('#rc-card [data-act="rc-svc-defaults"]').click(); await sl(150);
    out.svcs = Object.values(window.__fs).filter((d) => /^rcs_cs-trainer_/.test(d.id || '')).map((d) => d.name + '|' + d.minutes + '|' + d.open + '-' + d.close + '|' + d.cancelHours + '|' + d.contra.length);
    const min = document.querySelector('#rc-card [data-rc-e="0.minutes"]'); min.value = '25'; min.dispatchEvent(new Event('input', { bubbles: true }));
    const close = document.querySelector('#rc-card [data-rc-e="0.close"]'); close.value = '07:00'; close.dispatchEvent(new Event('change', { bubbles: true }));
    document.querySelector('#rc-card [data-act="rc-svc-save"]').click(); await sl(100);
    out.err = (document.querySelector('#rc-card [role="alert"]') || {}).innerText || '';
    const close2 = document.querySelector('#rc-card [data-rc-e="0.close"]'); close2.value = '21:00'; close2.dispatchEvent(new Event('change', { bubbles: true }));
    document.querySelector('#rc-card [data-act="rc-svc-save"]').click(); await sl(150);
    out.saved = window.__fs['recoveryServices/rcs_cs-trainer_red'].minutes;
    const on = document.querySelector('#rc-card [data-rc-t="on"]'); on.checked = true; on.dispatchEvent(new Event('change', { bubbles: true })); await sl(150);
    out.on = window.__fs['clients/c1'] && window.__fs['clients/c1'].recoveryOn;
    document.getElementById('rc-rec-svc').value = 'rcs_cs-trainer_lymph'; document.getElementById('rc-rec-note').value = 'Po nogach';
    document.querySelector('#rc-card [data-act="rc-rec-save"]').click(); await sl(150);
    out.rec = window.__fs['clients/c1'].recoveryRec;
    const s = new Date(Date.now() + 2 * 86400000);
    window.__fs['recoveryBookings/b1'] = { id: 'b1', trainerId: 'cs-trainer', clientId: 'c1', serviceId: 'rcs_cs-trainer_lymph', serviceName: 'Presoterapia', start: 'x', startTs: window._Timestamp.fromDate(s), minutes: 30, status: 'pending', flags: ['Zakrzepica lub jej podejrzenie'] };
    window.__fs['recoveryDoms/doms_c1_2026-12-01'] = { id: 'doms_c1_2026-12-01', trainerId: 'cs-trainer', clientId: 'c1', date: '2026-12-01', value: 7 };
    window.renderCPPlan(window.CL[0]); await sl(200);
    out.list = document.getElementById('rc-card').innerText;
    document.querySelector('#rc-card [data-act="rc-approve"]').click(); await sl(150);
    out.approved = window.__fs['recoveryBookings/b1'].status;
    out.after = document.getElementById('rc-card').innerText;
    return out;
  });
  ok('trener: karta REGENERACJA, klient bez regeneracji — bez zapytań o regenerację', /REGENERACJA/.test(tr.first) && /Klient może rezerwować zabiegi/.test(tr.first) && tr.q0 === 0, tr.first + ' q=' + tr.q0);
  ok('trener: włączenie bez zabiegów — podpowiedź, nic nie zapisane', /Najpierw dodaj zabiegi studia/.test(tr.noSvc) && tr.notOn, tr.noSvc);
  ok('trener: opis domyślnych zabiegów przed dodaniem', /światło czerwone 20 min i presoterapia 30 min/.test(tr.empty) && /08:00–21:00/.test(tr.empty), tr.empty);
  ok('trener: domyślne zabiegi zapisane (20/30 min, 08–21, 12 h, przeciwwskazania)', tr.svcs.length === 2 && tr.svcs.some((x) => /^Światło czerwone.*\|20\|08:00-21:00\|12\|5$/.test(x)) && tr.svcs.some((x) => /^Presoterapia.*\|30\|08:00-21:00\|12\|7$/.test(x)), JSON.stringify(tr.svcs));
  ok('trener: walidacja godzin', /wcześniejsza niż „do”/.test(tr.err), tr.err);
  ok('trener: zmiana czasu zabiegu zapisana', tr.saved === 25, String(tr.saved));
  ok('trener: włączenie klientowi', tr.on === true);
  ok('trener: polecenie zabiegu z notatką', tr.rec && tr.rec.serviceId === 'rcs_cs-trainer_lymph' && tr.rec.note === 'Po nogach', JSON.stringify(tr.rec));
  ok('trener: rezerwacja do potwierdzenia z przeciwwskazaniem i zakwasy', /Do potwierdzenia: Zakrzepica/.test(tr.list) && /Potwierdź/.test(tr.list) && /Zakwasy \(0–10\): 12-01 — 7/.test(tr.list), tr.list);
  ok('trener: potwierdzenie zmienia status', tr.approved === 'booked' && !/Do potwierdzenia/.test(tr.after), tr.after);

  ok('brak błędów strony', errors.length === 0, errors.join(' | '));
  await browser.close();
  if (failed) { console.error(failed + ' failed'); process.exit(1); }
  console.log('All recovery UI tests passed');
})().catch((e) => { console.error(e); process.exit(1); });
