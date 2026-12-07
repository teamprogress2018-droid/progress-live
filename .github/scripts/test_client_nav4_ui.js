#!/usr/bin/env node
'use strict';
/**
 * Dolny pasek klienta w 4 pozycjach (Progress Clean): Dzisiaj · Trening · Postępy · Trener, bez „Więcej”.
 * Ekran „Trener”: ostatnia wiadomość trenera + jedna główna akcja (czat), lista dawnych ekranów „Więcej”,
 * „Wyloguj się” z potwierdzeniem (nie w nagłówku). Podekrany mają „‹ Trener”, a na pasku świeci „Trener”.
 * Kropka nieprzeczytanej wiadomości / płatności jest na „Trener”. Atrapa danych, bez sieci.
 */
const { chromium } = require('playwright');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const BASE = 'http://localhost:' + (process.env.LAYOUT_PORT || '8080') + '/index.html?today=d&nocache=nav4';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await page.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  const dialogs = [];
  page.on('dialog', (d) => { dialogs.push(d.message()); d.type() === 'confirm' ? d.dismiss() : d.accept(); });
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    window._uid = 'cs-client'; window._trainerId = 'cs-trainer'; window._clientId = 'c1'; window._clientAppMode = true;
    window.tenantSessionGeneration = 1; window._tenantDataReady = true; window._db = {}; window.notify = () => {};
    window.persistById = async (c, o) => o; window._signedOut = 0; window.doSignOut = () => { window._signedOut++; };
    const wd = new Date().getDay();
    window.CL = [{ id: 'c1', trainerId: 'cs-trainer', name: 'Anna Nowak', status: 'active', preferredWeekdays: [wd] }];
    window.PL = []; window.SE = []; window.TASKS = []; window.PACKAGES = []; window.METRIC_ENTRIES = [];
    MSGS.c1 = [{ id: 'x1', clientId: 'c1', trainerId: 'cs-trainer', out: true, text: 'Cześć Aniu! Świetny trening [film:v_abcdefgh.mp4]', createdAt: new Date().toISOString() }];
    window.SETTINGS = { profile: { name: 'Piotr' }, brand: {}, clientApp: { visibleSections: {} }, contact: {} };
    enterClientLiveShell();
  });
  await page.waitForSelector('.cs-today');

  const nav = await page.evaluate(() => [...document.querySelectorAll('#clive-nav .clive-nav-btn')].map((b) => b.innerText.split('\n')[0].trim()));
  ok('pasek ma 5 pozycji (makieta): Dzisiaj, Trening, Postępy, Wiedza, Profil', JSON.stringify(nav) === JSON.stringify(['Dzisiaj', 'Trening', 'Postępy', 'Wiedza', 'Profil']), JSON.stringify(nav));
  ok('bez przycisku „Więcej” i bez arkusza', await page.evaluate(() => !document.getElementById('clive-bn-more') && document.getElementById('clive-more-sheet').hidden));
  ok('nagłówek bez „Wyloguj”', await page.evaluate(() => !/Wyloguj/.test(document.querySelector('.clive-top').innerText)));
  ok('kropka nowej wiadomości na „Profil”', await page.evaluate(() => { const d = document.querySelector('#clive-bn-trainer .clive-nav-badge'); return !!d && d.style.display !== 'none' && /nowe/.test(d.textContent); }));
  const h = await page.evaluate(() => Math.min(...[...document.querySelectorAll('#clive-nav .clive-nav-btn')].map((b) => b.getBoundingClientRect().height)));
  ok('przyciski paska ≥ 44 px', h >= 44, String(h));

  await page.click('#clive-bn-trainer');
  await page.waitForSelector('.cs-hub');
  const hub = await page.evaluate(() => ({
    text: document.querySelector('.cs-hub').innerText,
    primaries: document.querySelectorAll('.cs-hub .cs-btn-primary').length,
    rows: [...document.querySelectorAll('[data-cs-hub-row]')].map((b) => b.dataset.csHubRow),
    active: document.querySelector('#clive-bn-trainer').getAttribute('aria-current')
  }));
  ok('Profil: ostatnia wiadomość trenera bez znacznika filmu', /NOWA WIADOMOŚĆ/.test(hub.text) && /Świetny trening/.test(hub.text) && !/\[film:/.test(hub.text), hub.text);
  ok('Profil: jedna główna akcja (czat)', hub.primaries === 1 && /Otwórz czat/.test(hub.text));
  ok('Profil: współpraca z trenerem (Kontakt pierwszy), potem konto (Moje dane, Powiadomienia, Wyloguj), bez Wiedzy i bez powtórzeń', hub.rows[0] === 'contact' && hub.rows.includes('plan') && hub.rows.indexOf('profile') > hub.rows.indexOf('plan') && hub.rows.includes('notify') && !hub.rows.some((r) => ['resources', 'ondemand', 'forum'].includes(r)) && new Set(hub.rows).size === hub.rows.length && /Wyloguj się/.test(hub.text), JSON.stringify(hub.rows));
  ok('Profil podświetlony na pasku', hub.active === 'page');

  await page.click('[data-cs-hub-row="checkin"]');
  await page.waitForTimeout(150);
  const sub = await page.evaluate(() => ({ back: !!document.querySelector('[data-cs-back-trainer]'), active: document.querySelector('#clive-bn-trainer').getAttribute('aria-current') }));
  ok('podekran (Ankieta): „‹ Profil” i podświetlony Profil', sub.back && sub.active === 'page', JSON.stringify(sub));
  await page.click('[data-cs-back-trainer]');
  ok('„‹ Profil” wraca na ekran Profil', await page.isVisible('.cs-hub'));

  // Konto: ikona w nagłówku → Profil / Powiadomienia / Wyloguj się.
  await page.click('#clive-account-btn');
  const menu = await page.evaluate(() => ({ open: !document.getElementById('clive-account-menu').hidden, exp: document.getElementById('clive-account-btn').getAttribute('aria-expanded'), items: [...document.querySelectorAll('#clive-account-menu [role=menuitem]')].map((b) => b.innerText.trim()), h: Math.min(...[...document.querySelectorAll('#clive-account-menu button')].map((b) => b.getBoundingClientRect().height)), btn: document.getElementById('clive-account-btn').getBoundingClientRect().height }));
  ok('menu konta: Profil, Powiadomienia, Wyloguj się; ≥ 44 px', menu.open && menu.exp === 'true' && menu.items.join('|') === 'Profil|Powiadomienia|Wyloguj się' && menu.h >= 44 && menu.btn >= 44, JSON.stringify(menu));
  await page.keyboard.press('Escape');
  ok('Escape zamyka menu konta', await page.evaluate(() => document.getElementById('clive-account-menu').hidden));
  await page.click('#clive-account-btn');
  await page.click('[data-cs-acct="notify"]');
  await page.waitForTimeout(150);
  const acct = await page.evaluate(() => ({ notify: !!document.querySelector('.comms-notify'), back: !!document.querySelector('[data-cs-back-account]'), trainerBack: !!document.querySelector('[data-cs-back-trainer]') }));
  ok('Powiadomienia z menu konta otwarte w Profilu: „‹ Profil”', acct.notify && !acct.back && acct.trainerBack, JSON.stringify(acct));
  await page.click('[data-cs-back-trainer]');
  ok('„‹ Profil” wraca na ekran Profil', await page.isVisible('.cs-hub'));
  // Z Dzisiaj: menu konta → Powiadomienia ma „‹ Wróć” na poprzedni ekran.
  await page.click('#clive-bn-home');
  await page.click('#clive-account-btn');
  await page.click('[data-cs-acct="notify"]');
  await page.waitForTimeout(150);
  ok('Powiadomienia z menu konta spoza Profilu: „‹ Wróć”', await page.evaluate(() => !!document.querySelector('[data-cs-back-account]')));
  await page.click('[data-cs-back-account]');
  ok('„‹ Wróć” wraca na Dzisiaj', await page.isVisible('.cs-today'));
  await page.click('#clive-bn-trainer');

  await page.click('[data-cs-hub-chat] .cs-btn-primary');
  await page.waitForTimeout(150);
  ok('czat otwiera się z Profilu i ma powrót', await page.evaluate(() => !!document.querySelector('[data-cs-back-trainer]') && window._clientLiveScreen === 'messages'));
  ok('po otwarciu czatu kropka znika', await page.evaluate(() => { const d = document.querySelector('#clive-bn-trainer .clive-nav-badge'); return !d || d.style.display === 'none'; }));

  await page.click('[data-cs-back-trainer]');
  await page.click('#clive-account-btn');
  await page.click('#clive-account-menu [data-cs-logout]');
  ok('Wyloguj pyta o potwierdzenie; „Anuluj” nie wylogowuje', dialogs.some((m) => /Wylogować się/.test(m)) && (await page.evaluate(() => window._signedOut)) === 0);

  await page.click('#clive-bn-home');
  ok('Dzisiaj działa jak wcześniej', await page.isVisible('.cs-today'));
  // Wiedza: materiały, treningi nagrane, forum; podekran ma „‹ Wiedza” i podświetla Wiedzę.
  await page.click('#clive-bn-knowledge');
  await page.waitForTimeout(150);
  const know = await page.evaluate(() => ({ rows: [...document.querySelectorAll('[data-cs-know-row]')].map((b) => b.dataset.csKnowRow), active: document.querySelector('#clive-bn-knowledge').getAttribute('aria-current') }));
  ok('Wiedza: materiały, treningi nagrane, forum', know.rows.join() === 'resources,ondemand,forum' && know.active === 'page', JSON.stringify(know));
  await page.click('[data-cs-know-row="resources"]');
  await page.waitForTimeout(150);
  ok('podekran Wiedzy: „‹ Wiedza” i podświetlona Wiedza', await page.evaluate(() => !!document.querySelector('[data-cs-back-knowledge]') && document.querySelector('#clive-bn-knowledge').getAttribute('aria-current') === 'page'));
  ok('dzwonek w nagłówku (bez nowych wiadomości — bez kropki)', await page.evaluate(() => !!document.getElementById('clive-bell') && !document.getElementById('clive-bell').classList.contains('has-new')));

  ok('brak błędów strony', !errors.length, errors.join(' | '));
  await browser.close();
  if (failed) { console.error(failed + ' FAILED'); process.exit(1); }
  console.log('client nav 4: all OK');
})().catch((e) => { console.error(e); process.exit(1); });
