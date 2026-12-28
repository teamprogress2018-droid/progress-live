'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit,devices}=require('playwright');
const engine=process.env.BROWSER||'chromium';
const url='http://localhost:'+(process.env.LAYOUT_PORT||8080)+'/index.html?nocache=techplay';
const fixture=process.env.TECHPLAY_MP4||path.join(__dirname,'fixtures','pip-a.webm');
(async()=>{
 const browser=await ({chromium,webkit})[engine].launch(process.env.CHROMIUM_PATH&&engine==='chromium'?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{for(const simple of [false,true])for(const scenario of ['play','fallback-error','trainer-error']){
  const bad=scenario!=='play',explicit=scenario==='trainer-error';
  const options={...devices['iPhone 13'],serviceWorkers:'block'}; delete options.defaultBrowserType;
  const ctx=await browser.newContext(options); const page=await ctx.newPage();
  let mediaRequests=0; const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',d=>d.dismiss());
  await page.route('**/*',r=>{const u=r.request().url();if(u.startsWith('http://localhost:'))return r.continue();
    if(u.includes('Seated%20Dumbbell%20Shoulder%20Press')||u==='https://example.invalid/coach-technique.mp4'){mediaRequests++;return bad?r.fulfill({status:503,body:'Unavailable',headers:{'cache-control':'no-store'}}):r.fulfill({path:fixture,contentType:fixture.endsWith('mp4')?'video/mp4':'video/webm',headers:{'cache-control':'no-store'}});}
    return r.abort();});
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.evaluate(({simple,explicit})=>{
   window._uid='demo-client';window._trainerId='demo-trainer';window._clientId='demo1';window._clientAppMode=true;
   window.tenantSessionGeneration=1;window._tenantDataReady=true;window._db={fixture:'techplay'};
   window.persistById=async(_c,o)=>o;window._notes=[];window.notify=m=>window._notes.push(m);
   window._doc=(_d,col,id)=>({col,id});window._getDoc=async()=>({exists:()=>false,data:()=>null});
   const today=todayYmd();window.CL=[{id:'demo1',trainerId:'demo-trainer',name:'Klient TEST',status:'active',appMode:simple?'simple':undefined,preferredWeekdays:[new Date().getDay()]}];
   window.PL=[{id:'p1',clientId:'demo1',trainerId:'demo-trainer',name:'TEST',weekKeys:['w1'],currentWeek:'w1',startDate:today,days:[{day:'Dzień 1',exercises:[{name:'Wyciskanie hantli nad głowę siedząc (przód barku)',sets:'3',reps:'12',kg:'27',rest:'90s',...(explicit?{video:'https://example.invalid/coach-technique.mp4'}:{})}]}]}];
   window.SE=[];window.TASKS=[];window.PACKAGES=[];window.MSGS={demo1:[]};window.METRIC_ENTRIES=[];
   window.SETTINGS={profile:{name:'Trener TEST'},brand:{},clientApp:{visibleSections:{}},contact:{}};enterClientLiveShell();
  },{simple,explicit});
  await page.locator(simple?'.cs-s-today .cs-btn-primary':'.cs-today .cs-btn-primary').first().click();
  await page.waitForSelector('[data-cs-vframe]');
  const frame=page.locator('[data-cs-vframe]'), play=frame.locator('[data-cs-play]');
  const set=()=>page.evaluate(()=>{const e=window._cw.exercises[0];return JSON.stringify({sets:e.sets,video:e.video,gif:e.gif,embed:e.videoEmbed})});
  const before=await set();if(explicit)assert.match(before,/coach-technique\.mp4/,'trainer video survives plan loading');const poster=await frame.locator('[data-cs-media]').innerHTML();
  assert.ok(poster.includes('<img'),'poster exists');assert.equal(await frame.locator('video').count(),0,'no autoplay before click');
  assert.equal(mediaRequests,0,'no media request before tap');
  await play.click();
  if(bad){
    const notice=frame.locator('[data-cs-video-error]');try{await notice.waitFor({timeout:8000});}catch(e){console.error('failure diagnostics',await page.evaluate(()=>({idx:window._cw&&window._cw.exIdx,inline:window._cw&&window._cw.inlineVid,notice:document.querySelector('[data-cs-video-error]')?.outerHTML,video:document.querySelector('[data-cs-inline-player]')?.outerHTML,notes:window._notes,frame:document.querySelector('[data-cs-vframe]')?.outerHTML.slice(0,1200)})),{mediaRequests});throw e;}
    assert.match(await notice.innerText(),/Film chwilowo niedostępny/);
    await play.waitFor();assert.equal(await frame.locator('video').count(),0);assert.equal(await set(),before);
    assert.equal(await frame.locator('[data-cs-media]').innerHTML(),poster,'poster restored on failure');
    assert.ok(mediaRequests>0,'failed media was requested');
    await page.evaluate(()=>cwRender());await notice.waitFor();assert.equal(await set(),before,'render keeps results and error');
    assert.equal(await frame.locator('video').count(),0,'render does not repeat failed playback');assert.equal(errors.length,0,errors.join('\n'));
    console.log('PASS '+engine+' '+(simple?'prosty':'pełny')+': '+scenario+' → komunikat, powrót zdjęcia, wyniki i źródło filmu bez zmian');
    await ctx.close();continue;
  }
  await frame.locator('[data-cs-stop]').waitFor();
  const player=frame.locator('video[data-cs-inline-player]');await player.waitFor();
  assert.match(await player.getAttribute('src'),/Seated%20Dumbbell%20Shoulder%20Press/);
  await page.waitForFunction(()=>{const v=document.querySelector('[data-cs-inline-player]');return v&&v.readyState>=2;});
  assert.equal(await set(),before,'play does not modify result');
  const close=frame.locator('[data-cs-stop]');const rect=await close.boundingBox();assert.ok(rect.width>=44&&rect.height>=44);
  await close.click();await play.waitFor();assert.equal(await frame.locator('video').count(),0);
  assert.equal(await frame.locator('[data-cs-media]').innerHTML(),poster,'same poster restored');assert.equal(await set(),before);
  assert.ok(mediaRequests>0,'media requested after tap');
  assert.equal(errors.length,0,errors.join('\n'));console.log('PASS '+engine+' '+(simple?'prosty':'pełny')+': ▶, media, ×, powrót zdjęcia, wyniki bez zmian');
  await ctx.close();
 }}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
