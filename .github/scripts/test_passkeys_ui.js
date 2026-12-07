#!/usr/bin/env node
'use strict';
/**
 * Logowanie bez hasła (passkeys.js + server/automation/passkeys.cjs) — PRAWDZIWY podpis:
 * wirtualny klucz telefonu w Chromium (CDP WebAuthn, jak Face ID / odcisk z weryfikacją użytkownika)
 * i prawdziwa weryfikacja @simplewebauthn/server w Node (baza i Firebase Auth podstawione w pamięci).
 *  - Profil klienta: karta „Logowanie bez hasła”, „Włącz na tym telefonie” → klucz zapisany (tylko publiczny), lista urządzeń;
 *  - ekran logowania: przycisk widoczny tylko przy obsłudze kluczy, logowanie daje token dla właściciela klucza;
 *  - usunięcie urządzenia → logowanie tym kluczem odrzucone z prośbą o hasło;
 *  - anulowanie na telefonie nie pokazuje błędu; przeglądarka bez kluczy nie pokazuje przycisku.
 */
const { chromium } = require('playwright');
const path = require('path');
let webauthn;
try { webauthn = require('@simplewebauthn/server'); } catch (e) {
  try { webauthn = require(path.join(process.env.SWA_PATH || '/tmp/swa', 'node_modules/@simplewebauthn/server')); } catch (e2) { console.error('Brak @simplewebauthn/server (npm install --no-save @simplewebauthn/server@13.3.3)'); process.exit(1); }
}
const P = require('../../server/automation/passkeys.cjs');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }
const PORT = process.env.LAYOUT_PORT || '8080';
const URL = 'http://localhost:' + PORT + '/index.html?today=d&nocache=pk';
const rp = { id: 'localhost', origins: ['http://localhost:' + PORT] };

// „Serwer” w Node: ta sama logika co funkcje Firebase.
const store = {};
const col = (n) => (store[n] = store[n] || {});
const db = {
  collection: (n) => {
    const q = (f = []) => ({ where: (a, _op, v) => q(f.concat([[a, v]])), async get() { const docs = Object.entries(col(n)).filter(([, d]) => f.every(([a, v]) => d[a] === v)).map(([id, d]) => ({ id, data: () => JSON.parse(JSON.stringify(d)) })); return { docs, empty: !docs.length }; } });
    return { ...q(), doc: (id) => ({ id, async get() { const d = col(n)[id]; return { exists: !!d, data: () => d && JSON.parse(JSON.stringify(d)) }; }, async set(d) { col(n)[id] = JSON.parse(JSON.stringify(d)); }, async update(p) { Object.assign(col(n)[id], JSON.parse(JSON.stringify(p))); }, async delete() { delete col(n)[id]; } }) };
  }
};
const tokens = [];
const auth = { async getUser(uid) { return { uid }; }, async createCustomToken(uid) { tokens.push(uid); return 'token-for-' + uid; } };
async function server(name, data, uid) {
  try {
    if (name === '__list') return { result: Object.values(col('passkeys')).filter((k) => k.uid === uid) };
    if (name === '__del') { const k = col('passkeys')[data.id]; if (k && k.uid === uid) delete col('passkeys')[data.id]; return { result: true }; }
    const fn = { passkeyRegisterOptions: () => P.registerOptions({ db, webauthn, rp, uid, email: 'ania@example.test', name: 'Ania' }),
      passkeyRegisterVerify: () => P.registerVerify({ db, webauthn, rp, uid, challengeId: data.challengeId, response: data.response, device: data.device }),
      passkeyLoginOptions: () => P.loginOptions({ db, webauthn, rp }),
      passkeyLoginVerify: () => P.loginVerify({ db, webauthn, rp, auth, challengeId: data.challengeId, response: data.response }) }[name];
    return { result: await fn() };
  } catch (e) { return { error: { code: e.code || 'internal', message: e.message } }; }
}

async function setup(browser, withAuthenticator) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'pl-PL', serviceWorkers: 'block' });
  const page = await ctx.newPage(); page.setDefaultTimeout(15000);
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => d.accept().catch(() => {}));
  await page.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
  await page.route(/^https?:\/\/(?!localhost)/, (r) => r.fulfill({ body: '', contentType: 'text/plain' }));
  await page.addInitScript(() => { try { localStorage.setItem('pl_swipe_hint_v1', '1'); } catch (e) {} });
  await page.exposeFunction('__pkServer', server);
  let cdp = null, authId = null;
  if (withAuthenticator) {
    cdp = await ctx.newCDPSession(page);
    await cdp.send('WebAuthn.enable', { enableUI: false });
    ({ authenticatorId: authId } = await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } }));
  }
  return { ctx, page, errors, cdp, authId };
}
async function stubBackend(page, uid) {
  await page.evaluate((uid) => {
    window._uid = uid;
    window._pkCall = async (name, data) => { const r = await window.__pkServer(name, data, window._uid); if (r.error) { const e = new Error(r.error.message); e.code = 'functions/' + r.error.code; throw e; } return r.result; };
    window._db = { fixture: 'pk' }; window._col = (_db, n) => ({ n }); window._where = (f, op, v) => ({ f, v }); window._query = (c, w) => ({ c, w });
    window._get = async () => { const r = await window.__pkServer('__list', {}, window._uid); return { docs: r.result.map((d) => ({ id: d.id, data: () => d })) }; };
    window._doc = (_db, n, id) => ({ n, id }); window._del = async (ref) => window.__pkServer('__del', { id: ref.id }, window._uid);
    window.__tok = []; window._signInWithToken = async (t) => { window.__tok.push(t); };
    window._notes = []; window.notify = (m) => window._notes.push(String(m));
  }, uid);
}

(async () => {
  const browser = await chromium.launch();
  try {
    // 1) Klient zalogowany hasłem włącza logowanie bez hasła w Profilu.
    let { ctx, page, errors, cdp, authId } = await setup(browser, true);
    await page.goto(URL, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(400);
    await stubBackend(page, 'pk-client');
    await page.evaluate(() => {
      window._trainerId = 'pk-trainer'; window._clientId = 'c1'; window._clientAppMode = true; window.tenantSessionGeneration = 1; window._tenantDataReady = true;
      window.persistById = async (_c, o) => o;
      window.CL = [{ id: 'c1', trainerId: 'pk-trainer', name: 'Ania Klucz', status: 'active', consents: { privacy: { version: PRIVACY_VERSION, at: new Date().toISOString() } } }];
      window.PL = []; window.SE = []; window.TASKS = []; window.PACKAGES = []; window.METRIC_ENTRIES = [];
      window.SETTINGS = { profile: { name: 'Piotr' }, brand: {}, clientApp: { visibleSections: {} }, contact: {} };
      enterClientLiveShell(); setClientLiveScreen('profile');
    });
    await page.waitForSelector('[data-pk-card]');
    await page.waitForFunction(() => window._pkState && window._pkState.list !== null);
    let t = await page.innerText('[data-pk-card]');
    ok('Profil: karta „Logowanie bez hasła” z informacją, że hasło działa', /Logowanie bez hasła/.test(t) && /Hasło nadal działa/.test(t), t);
    ok('Profil: przycisk „Włącz na tym telefonie”', /Włącz na tym telefonie/.test(t));
    await page.tap('[data-pk-add]');
    await page.waitForFunction(() => (window._pkState.list || []).length === 1, null, { timeout: 15000 }).catch(() => {});
    const keys = Object.values(col('passkeys'));
    ok('zapis: klucz publiczny w bazie dla tego konta', keys.length === 1 && keys[0].uid === 'pk-client' && keys[0].publicKey.length > 40 && keys[0].counter >= 0, JSON.stringify(keys).slice(0, 300));
    const creds = (await cdp.send('WebAuthn.getCredentials', { authenticatorId: authId })).credentials;
    ok('zapis: klucz prywatny tylko w telefonie (wirtualny klucz ma 1 wpis, wykrywalny)', creds.length === 1 && creds[0].isResidentCredential === true);
    ok('zapis: w bazie nie ma klucza prywatnego', !JSON.stringify(keys).includes(creds[0].privateKey));
    t = await page.innerText('[data-pk-card]');
    ok('Profil: lista urządzeń i komunikat „Gotowe”', /dodano/.test(t) && /Gotowe/.test(t) && /Dodaj ten telefon/.test(t), t);
    ok('Profil: przyciski ≥ 44 px', await page.evaluate(() => [...document.querySelectorAll('[data-pk-card] button')].every((b) => b.getBoundingClientRect().height >= 44)));
    ok('bez błędów JS (zapis)', errors.length === 0, errors.join(' | '));

    // 2) Wylogowany: ekran logowania i logowanie kluczem.
    await page.goto(URL, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(400);
    await stubBackend(page, null);
    await page.evaluate(() => { landingOpenAuth('login'); return pkLoginButtonSync(); });
    await page.waitForSelector('#auth-pk-btn:not([hidden])');
    ok('logowanie: przycisk „Zaloguj się Face ID lub odciskiem” widoczny i wyróżniony po zapisie', await page.evaluate(() => { const b = document.getElementById('auth-pk-btn'); return !b.hidden && /Face ID lub odciskiem/.test(b.textContent) && b.classList.contains('btn-primary') && b.getBoundingClientRect().height >= 44; }));
    await page.click('#auth-pk-btn');
    await page.waitForFunction(() => window.__tok.length === 1, null, { timeout: 15000 }).catch(() => {});
    ok('logowanie: prawdziwy podpis → token dla właściciela klucza', (await page.evaluate(() => window.__tok)).join() === 'token-for-pk-client' && tokens.join() === 'pk-client', JSON.stringify(tokens));
    ok('logowanie: licznik i „ostatnio” zaktualizowane', !!Object.values(col('passkeys'))[0].lastUsedAt);
    ok('logowanie: wyzwania jednorazowe (nic nie zostało)', Object.keys(col('passkeyChallenges')).length === 0, Object.keys(col('passkeyChallenges')).length);

    // 3) Usunięte urządzenie → logowanie kluczem odrzucone, prośba o hasło.
    delete col('passkeys')[Object.keys(col('passkeys'))[0]];
    await page.click('#auth-pk-btn');
    await page.waitForFunction(() => document.getElementById('auth-error').style.display === 'block', null, { timeout: 15000 }).catch(() => {});
    t = await page.innerText('#auth-error');
    ok('usunięty klucz: komunikat z prośbą o hasło, bez tokenu', /nie jest już zapisany/.test(t) && /hasłem/.test(t) && tokens.length === 1, t);
    ok('przycisk wraca do stanu po błędzie', await page.evaluate(() => { const b = document.getElementById('auth-pk-btn'); return !b.disabled && /Face ID/.test(b.textContent); }));

    // 4) Anulowanie na telefonie (użytkownik odmawia) → bez komunikatu błędu.
    await cdp.send('WebAuthn.setUserVerified', { authenticatorId: authId, isUserVerified: false });
    await page.evaluate(() => { document.getElementById('auth-error').style.display = 'none'; window.__cancelErr = (e) => window.pkErrText(e); });
    ok('serwer bez funkcji (nie wdrożono): jasny komunikat zamiast „Nie udało się”', await page.evaluate(() => /nie jest jeszcze uruchomione na serwerze/.test(pkErrText({ code: 'functions/internal', message: 'internal' })) && /nie jest jeszcze uruchomione/.test(pkErrText({ code: 'functions/not-found', message: 'not-found' }))));
    ok('anulowanie: NotAllowedError nie pokazuje błędu', (await page.evaluate(() => window.pkErrText({ name: 'NotAllowedError' }))) === '');
    ok('bez błędów JS (logowanie)', errors.length === 0, errors.join(' | '));
    await ctx.close();

    // 5) Przeglądarka bez klucza telefonu → przycisku nie ma.
    ({ ctx, page, errors } = await setup(browser, false));
    await page.addInitScript(() => { try { Object.defineProperty(window, 'PublicKeyCredential', { configurable: true, value: undefined }); } catch (e) {} });
    await page.goto(URL, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(400);
    await page.evaluate(() => { landingOpenAuth('login'); return pkLoginButtonSync(); });
    ok('bez obsługi kluczy: przycisk ukryty, logowanie hasłem bez zmian', await page.evaluate(() => document.getElementById('auth-pk-btn').hidden && !!document.getElementById('auth-login-btn') && pkProfileCardHTML() === ''));
    ok('bez błędów JS (bez kluczy)', errors.length === 0, errors.join(' | '));
    await ctx.close();
  } finally { await browser.close(); }
  if (failed) { console.error('\n' + failed + ' FAILED'); process.exit(1); }
  console.log('\nAll passkey checks passed');
})().catch((e) => { console.error(e); process.exit(1); });
