// UI: portal On-demand odtwarza YouTube (iframe), klient też.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const shotDir = process.env.OD_SHOT_DIR || (fs.existsSync('/opt/cursor/artifacts') ? '/opt/cursor/artifacts' : path.join(require('os').tmpdir(), 'pl-od'));
fs.mkdirSync(shotDir, { recursive: true });

let failed = 0;
function ok(name, cond, extra) {
  if (!cond) {
    console.error('FAIL ' + name + (extra ? ' — ' + extra : ''));
    failed++;
  } else console.log('OK   ' + name);
}

(async () => {
  const port = process.env.OD_PORT || '8080';
  const browser = await chromium.launch({ headless: process.env.OD_HEADED !== '1' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(20000);
  await page.route('https://www.gstatic.com/firebasejs/**', route => route.abort());
  await page.goto('http://localhost:' + port + '/index.html?today=d', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(700);

  await page.evaluate(() => {
    // Signed-in tenant fixture; no production Firebase connection.
    window._uid = 'ui-trainer';
    window._clientAppMode = false;
    window.tenantSessionGeneration = 1;
    window._tenantDataReady = true;
    window._db = { fixture: true };
    window.persistById = async (_c, o) => o;
    const auth = document.getElementById('auth-screen');
    const app = document.getElementById('app-root');
    if (auth) auth.style.display = 'none';
    if (app) app.style.display = '';
    const loading = document.getElementById('app-loading');
    if (loading) loading.style.display = 'none';
    window.CL = [{ id: 'c-anna', trainerId: window._uid, name: 'Anna Nowak' }];
    window.OD_WORKOUTS = [];
    if (typeof ensureODWorkouts === 'function') ensureODWorkouts();
    if (typeof ensureODPrograms === 'function') ensureODPrograms();
    if (typeof migrateODYoutubeWorkouts === 'function') migrateODYoutubeWorkouts();
    goTo('ondemand');
  });

  await page.waitForSelector('.od-prog-card');
  const browse = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.od-prog-card')];
    const text = (document.getElementById('screen-ondemand') || {}).innerText || '';
    return {
      count: cards.length,
      text,
      hasMobility: /Mobilność/i.test(text),
      hasHome: /Dom bez sprzętu/i.test(text),
      noWorkoutsTab: !document.getElementById('odtab-workouts')
    };
  });
  await page.screenshot({ path: path.join(shotDir, 'ondemand_youtube_browse.png') });
  ok('program cards rendered', browse.count >= 3, 'count=' + browse.count);
  ok('mobility program visible', browse.hasMobility);
  ok('home program visible', browse.hasHome);
  ok('workouts tab removed', browse.noWorkoutsTab);

  await page.evaluate(() => {
    if (typeof openODWorkout === 'function') openODWorkout('ow2');
  });
  await page.waitForSelector('#m-od-player.show, #m-od-player.modal-ov.show, #od-player-frame');
  await page.waitForTimeout(400);
  const player = await page.evaluate(() => {
    const modal = document.getElementById('m-od-player');
    const frame = document.getElementById('od-player-frame');
    return {
      shown: !!(modal && modal.classList.contains('show')),
      src: (frame && frame.getAttribute('src')) || '',
      title: (document.getElementById('od-player-title') || {}).textContent || ''
    };
  });
  await page.screenshot({ path: path.join(shotDir, 'ondemand_youtube_player.png') });
  ok('player modal shown', player.shown);
  ok('iframe youtube-nocookie', /youtube-nocookie\.com\/embed\//.test(player.src), player.src);
  ok('player has title', player.title.length > 3, player.title);

  await page.evaluate(() => {
    if (typeof closeODPlayer === 'function') closeODPlayer();
    window.USER_RESOURCES = (typeof DEMO_RESOURCES !== 'undefined' ? DEMO_RESOURCES : []).map((r) => Object.assign({}, r));
    goTo('clientapp');
    const sel = document.getElementById('cap-client-sel');
    if (sel) sel.value = 'c-anna';
    if (typeof setCapScreen === 'function') setCapScreen('ondemand');
  });
  await page.waitForSelector('#cap-screen-content');
  await page.waitForTimeout(300);
  const cap = await page.evaluate(() => {
    const root = document.getElementById('cap-screen-content');
    const html = (root && root.innerHTML) || '';
    const text = (root && root.innerText) || '';
    return { html, text, prog: /openODProgramClient/.test(html), yt: /YouTube/i.test(text) };
  });
  await page.screenshot({ path: path.join(shotDir, 'client_app_ondemand_youtube.png') });
  ok('client ondemand programs', cap.prog);
  ok('client ondemand youtube label', cap.yt);

  await page.evaluate(() => {
    if (typeof openODProgramClient === 'function') openODProgramClient('op4');
  });
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    const btn = document.querySelector('#cap-screen-content button[onclick*="openODWorkout"]');
    if (btn) btn.click();
  });
  await page.waitForTimeout(400);
  const capPlayer = await page.evaluate(() => {
    const frame = document.getElementById('od-player-frame');
    const modal = document.getElementById('m-od-player');
    return {
      shown: !!(modal && modal.classList.contains('show')),
      src: (frame && frame.getAttribute('src')) || ''
    };
  });
  await page.screenshot({ path: path.join(shotDir, 'client_app_ondemand_player.png') });
  ok('client player iframe', /youtube-nocookie\.com\/embed\//.test(capPlayer.src), capPlayer.src);

  await page.evaluate(() => {
    if (typeof closeODPlayer === 'function') closeODPlayer();
    window._uid = 'ui-client';
    window._trainerId = 'ui-trainer';
    window.tenantSessionGeneration++;
    window._clientAppMode = true;
    window._clientId = 'c-anna';
    window._clientLiveScreen = 'home';
    window.CL = [{ id: 'c-anna', trainerId: window._trainerId, name: 'Anna Nowak' }];
    window.SETTINGS = window.SETTINGS || {};
    window.SETTINGS.clientApp = { visibleSections: { ondemand: true } };
    if (typeof ensureODWorkouts === 'function') ensureODWorkouts();
    if (typeof ensureODPrograms === 'function') ensureODPrograms();
    document.body.classList.add('client-app-mode');
    document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
    document.getElementById('screen-clientlive').classList.add('active');
    window.capClientId = 'c-anna';
    if (typeof renderClientLive === 'function') renderClientLive();
  });
  await page.waitForSelector('#clive-bn-trainer');
  await page.waitForFunction(() => capLiveMoreScreens().some((s) => s.id === 'ondemand') && capLiveMoreScreens().some((s) => s.id === 'homework'));
  const liveNav = await page.evaluate(() => ({
    ondemandBtn: capLiveMoreScreens().some((s) => s.id === 'ondemand'),
    homeToday: /DZISIEJSZY PLAN|Twój trening/.test((document.getElementById('clive-screen-content') || {}).innerText || '')
  }));
  await page.screenshot({ path: path.join(shotDir, 'client_live_home_ondemand.png') });
  ok('live nav ondemand', liveNav.ondemandBtn);
  // Ekran startowy klienta w aplikacji to jedna decyzja (Dzisiaj); on-demand jest w zakładce Wiedza.
  ok('live home is simple today view', liveNav.homeToday);

  await page.evaluate(() => {
    window.OD_PROGRESS = [{
      id: 'odpr_c-anna_op2',
      clientId: 'c-anna',
      programId: 'op2',
      done: ['op2:0:0'],
      updatedAt: new Date().toISOString()
    }];
    if (typeof ensureODPrograms === 'function') ensureODPrograms();
    if (typeof renderClientLive === 'function') renderClientLive();
  });
  await page.waitForTimeout(250);
  const liveContinue = await page.evaluate(() => ({
    text: (document.getElementById('clive-screen-content') || {}).innerText || '',
    html: (document.getElementById('clive-screen-content') || {}).innerHTML || ''
  }));
  await page.screenshot({ path: path.join(shotDir, 'client_live_home_continue_program.png') });
  ok('live home keeps one decision', /DZISIEJSZY PLAN|Twój trening/.test(liveContinue.text) && !/KONTYNUUJ PROGRAM/i.test(liveContinue.text));

  // Makieta: treningi nagrane są w zakładce „Wiedza”.
  await page.click('#clive-bn-knowledge');
  await page.waitForSelector('[data-cs-know-row="ondemand"]');
  await page.click('[data-cs-know-row="ondemand"]');
  await page.waitForTimeout(300);
  const liveOd = await page.evaluate(() => {
    const html = (document.getElementById('clive-screen-content') || {}).innerHTML || '';
    return { html, prog: /openODProgramClient/.test(html) };
  });
  ok('live ondemand programs', liveOd.prog);

  await page.evaluate(() => {
    if (typeof openODProgramClient === 'function') openODProgramClient('op4');
  });
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    const btn = document.querySelector('#clive-screen-content button[onclick*="openODWorkout"]');
    if (btn) btn.click();
  });
  await page.waitForTimeout(400);
  const livePlayer = await page.evaluate(() => {
    const wrap = document.getElementById('clive-player');
    const frame = document.getElementById('od-player-frame');
    return {
      playerOpen: !!(wrap && !wrap.hidden),
      odPlaying: document.body.classList.contains('od-playing'),
      src: (frame && frame.getAttribute('src')) || ''
    };
  });
  await page.screenshot({ path: path.join(shotDir, 'client_live_ondemand_player.png') });
  ok('live clive player open', livePlayer.playerOpen && livePlayer.odPlaying);
  ok('live clive iframe', /youtube-nocookie\.com\/embed\//.test(livePlayer.src), livePlayer.src);

  await page.evaluate(() => {
    if (typeof closeODPlayer === 'function') closeODPlayer();
    if (typeof ensureODPrograms === 'function') ensureODPrograms();
    window._cliveOdProgId = 'op2';
    if (typeof openODProgramClient === 'function') openODProgramClient('op2');
  });
  await page.waitForTimeout(350);
  const liveProg = await page.evaluate(() => ({
    text: (document.getElementById('clive-screen-content') || {}).innerText || '',
    play: /openODWorkout/.test((document.getElementById('clive-screen-content') || {}).innerHTML || '')
  }));
  await page.screenshot({ path: path.join(shotDir, 'client_live_odprogram.png') });
  ok('live odprogram screen', /Full Body/i.test(liveProg.text));
  ok('live odprogram play', liveProg.play);
  ok('live odprogram toggle', /toggleODProgramDay/.test((await page.evaluate(() => (document.getElementById('clive-screen-content') || {}).innerHTML || ''))));

  await page.evaluate(() => {
    window.OD_PROGRESS = [];
    if (typeof openODProgramClient === 'function') openODProgramClient('op2');
    const btn = document.querySelector('#clive-screen-content button[onclick*="toggleODProgramDay"]');
    if (btn) btn.click();
  });
  await page.waitForTimeout(250);
  const liveProgDone = await page.evaluate(() => ({
    text: (document.getElementById('clive-screen-content') || {}).innerText || '',
    rec: (window.OD_PROGRESS || [])[0] || null
  }));
  await page.screenshot({ path: path.join(shotDir, 'client_live_odprogram_progress.png') });
  ok('live progress stored', !!(liveProgDone.rec && liveProgDone.rec.trainerId === 'ui-trainer' && liveProgDone.rec.clientId === 'c-anna' && (liveProgDone.rec.done || []).length), JSON.stringify(liveProgDone.rec));
  ok('live progress percent', /%/.test(liveProgDone.text));

  await page.evaluate(() => {
    if (typeof setClientLiveScreen === 'function') setClientLiveScreen('resources');
  });
  await page.waitForTimeout(250);
  const liveRes = await page.evaluate(() => ({
    nav: capLiveMoreScreens().some((s) => s.id === 'resources') && !!document.querySelector('[data-cs-back-knowledge]'),
    text: (document.getElementById('clive-screen-content') || {}).innerText || '',
    hrefs: [...document.querySelectorAll('#clive-screen-content a[href]')].map((a) => a.getAttribute('href') || '')
  }));
  await page.screenshot({ path: path.join(shotDir, 'client_live_resources.png') });
  ok('live resources nav', liveRes.nav);
  ok('live resources youtube', liveRes.hrefs.some((u) => /youtube\.com/i.test(u)));

  await page.evaluate(() => {
    if (typeof closeODPlayer === 'function') closeODPlayer();
    document.body.classList.remove('client-app-mode', 'od-playing', 'cw-playing');
    window._uid = 'ui-trainer';
    window._trainerId = null;
    window.tenantSessionGeneration++;
    window._clientAppMode = false;
    const clive = document.getElementById('clive-player');
    if (clive) clive.hidden = true;
    if (typeof goTo === 'function') goTo('ondemand');
    if (typeof ensureODWorkouts === 'function') ensureODWorkouts();
    if (typeof ensureODPrograms === 'function') ensureODPrograms();
    if (typeof setODTab === 'function') setODTab('programs');
  });
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('#od-all-programs-grid button')].find((b) => /Edytuj/.test(b.textContent || ''));
    if (btn) btn.click();
    else if (typeof openODProgramModal === 'function') openODProgramModal('op2');
  });
  await page.waitForSelector('#odp-weeks');
  await page.waitForTimeout(200);
  const editor = await page.evaluate(() => {
    const weeks = document.getElementById('odp-weeks');
    const selects = [...document.querySelectorAll('#odp-weeks .odp-day-wo')];
    return {
      shown: !!(document.getElementById('m-od-program') && document.getElementById('m-od-program').classList.contains('show')),
      days: document.querySelectorAll('#odp-weeks .odp-day').length,
      youtubeOpts: selects.some((s) => /ow1/.test(s.innerHTML) || [...s.options].some((o) => o.value === 'ow1')),
      html: (weeks && weeks.innerHTML) || ''
    };
  });
  await page.screenshot({ path: path.join(shotDir, 'trainer_od_program_editor.png') });
  ok('trainer program modal', editor.shown);
  ok('trainer program days', editor.days >= 5, 'days=' + editor.days);
  ok('trainer program youtube options', editor.youtubeOpts);

  await browser.close();
  if (failed) {
    console.error('\n' + failed + ' test(s) failed');
    process.exit(1);
  }
  console.log('\nUI on-demand YouTube: OK. Screenshoty: ' + shotDir);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
