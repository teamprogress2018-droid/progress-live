'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit,devices}=require('playwright');
const engine=process.env.BROWSER||'chromium';
const url='http://localhost:'+(process.env.LAYOUT_PORT||8080)+'/index.html?nocache=techplay';
const fixture=process.env.TECHPLAY_MP4||path.join(__dirname,'fixtures','pip-a.webm');
(async()=>{
 const browser=await ({chromium,webkit})[engine].launch(process.env.CHROMIUM_PATH&&engine==='chromium'?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{for(const simple of [false,true]){
  const options={...devices['iPhone 13'],serviceWorkers:'block'}; delete options.defaultBrowserType;
  const ctx=await browser.newContext(options); const page=await ctx.newPage();
  let bad=false; const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',d=>d.dismiss());
  await page.route('**/*',r=>{const u=r.request().url();if(u.startsWith('http://localhost:'))return r.continue();
    if(u.includes('Seated%20Dumbbell%20Shoulder%20Press'))return bad?r.abort():r.fulfill({path:fixture,contentType:fixture.endsWith('mp4')?'video/mp4':'video/webm'});
    return r.abort();});
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.evaluate(simple=>{
   window._uid='demo-client';window._trainerId='demo-trainer';window._clientId='demo1';window._clientAppMode=true;
   window.tenantSessionGeneration=1;window._tenantDataReady=true;window._db={fixture:'techplay'};
   window.persistById=async(_c,o)=>o;window._notes=[];window.notify=m=>window._notes.push(m);
   window._doc=(_d,col,id)=>({col,id});window._getDoc=async()=>({exists:()=>false,data:()=>null});
   const today=todayYmd();window.CL=[{id:'demo1',trainerId:'demo-trainer',name:'Klient TEST',status:'active',appMode:simple?'simple':undefined,preferredWeekdays:[new Date().getDay()]}];
   window.PL=[{id:'p1',clientId:'demo1',trainerId:'demo-trainer',name:'TEST',weekKeys:['w1'],currentWeek:'w1',startDate:today,days:[{day:'Dzień 1',exercises:[{name:'Wyciskanie hantli nad głowę siedząc (przód barku)',sets:'3',reps:'12',kg:'27',rest:'90s'}]}]}];
   window.SE=[];window.TASKS=[];window.PACKAGES=[];window.MSGS={demo1:[]};window.METRIC_ENTRIES=[];
   window.SETTINGS={profile:{name:'Trener TEST'},brand:{},clientApp:{visibleSections:{}},contact:{}};enterClientLiveShell();
  },simple);
  await page.locator(simple?'.cs-s-today .cs-btn-primary':'.cs-today .cs-btn-primary').first().click();
  await page.waitForSelector('[data-cs-vframe]');
  const frame=page.locator('[data-cs-vframe]'), play=frame.locator('[data-cs-play]');
  const set=()=>page.evaluate(()=>JSON.stringify(window._cw.exercises[0].sets));
  const before=await set();const poster=await frame.locator('[data-cs-media]').innerHTML();
  assert.ok(poster.includes('<img'),'poster exists');assert.equal(await frame.locator('video').count(),0,'no autoplay before click');
  await play.click(); await frame.locator('[data-cs-stop]').waitFor();
  const player=frame.locator('video[data-cs-inline-player]');await player.waitFor();
  assert.match(await player.getAttribute('src'),/Seated%20Dumbbell%20Shoulder%20Press/);
  await page.waitForFunction(()=>{const v=document.querySelector('[data-cs-inline-player]');return v&&v.readyState>=2;});
  assert.equal(await set(),before,'play does not modify result');
  const close=frame.locator('[data-cs-stop]');const rect=await close.boundingBox();assert.ok(rect.width>=44&&rect.height>=44);
  await close.click();await play.waitFor();assert.equal(await frame.locator('video').count(),0);
  assert.equal(await frame.locator('[data-cs-media]').innerHTML(),poster,'same poster restored');assert.equal(await set(),before);
  bad=true;await play.click();await play.waitFor();assert.equal(await frame.locator('video').count(),0);assert.equal(await set(),before);
  assert.ok(await page.evaluate(()=>window._notes.some(n=>n.includes('niedostępny'))));
  assert.equal(errors.length,0,errors.join('\n'));console.log('PASS '+engine+' '+(simple?'prosty':'pełny')+': ▶, media, ×, powrót zdjęcia, błąd sieci, wyniki bez zmian');
  await ctx.close();
 }}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
