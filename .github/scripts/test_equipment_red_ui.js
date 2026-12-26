#!/usr/bin/env node
'use strict';
// Local UI fixture only: never load Firebase SDK or any external endpoint.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const PAGE_URL='http://localhost:'+(process.env.LAYOUT_PORT||'8080')+'/index.html?nocache=equipment-red';
const origin=new URL(PAGE_URL).origin;
(async()=>{
 const browser=await chromium.launch({args:['--proxy-server=http://127.0.0.1:9','--proxy-bypass-list=localhost;127.0.0.1']});
 try{
  for(const [name,file,mode] of [
   ['Uginanie nóg w leżeniu na maszynie','EQ015.webp','simple'],
   ['Uginanie ramion ze sztangą EZ (stojąc)','EX-EZ-CURL-pair.webp','simple'],
   ['Face pull na wyciągu (linka z uchwytami)','EX-FACE-PULL-pair.webp','simple'],
   ['Face pull na wyciągu (linka z uchwytami)','EX-FACE-PULL-pair.webp','full']
  ]){
   const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'});
   await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
   const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(PAGE_URL,{waitUntil:'domcontentloaded'});
   await page.waitForTimeout(300);
   await page.evaluate(({name,mode})=>{
    localStorage.clear();sessionStorage.clear();
    window._uid='red-client';window._trainerId='red-trainer';window._clientId='c1';window._clientAppMode=true;
    window.tenantSessionGeneration=1;window._tenantDataReady=true;window._db={fixture:'red-visuals'};
    window.notify=()=>{};window._doc=(_db,col,id)=>({col,id});window._getDoc=async()=>({exists:()=>false,data:()=>null});
    window.persistById=async(_col,obj)=>obj;
    window._setDoc=async()=>{};window._query=()=>{};window._getDocs=async()=>({docs:[]});
    const today=todayYmd();
    window.CL=[{id:'c1',trainerId:'red-trainer',name:'TEST Klient',gender:'F',status:'active',level:'poczatkujacy',guideMode:'guide',appMode:mode,appModeAt:'2026-12-26T00:00:00.000Z',preferredWeekdays:[new Date().getDay()]}];
    window.PL=[{id:'p1',clientId:'c1',trainerId:'red-trainer',name:'TEST RED',weekKeys:['w1'],currentWeek:'w1',startDate:today,days:[{day:'Dzień testowy',muscles:'TEST',exercises:[{name,sets:'2',reps:'12',kg:'10',rest:'60s'}]}]}];
    window.SE=[];window.TASKS=[];window.PACKAGES=[];window.MSGS={c1:[]};window.METRIC_ENTRIES=[];window.EX_CUES=[];window.EX_GUIDES=[];
    window.SETTINGS={profile:{name:'TEST Trener'},brand:{},clientApp:{visibleSections:{}},contact:{}};
    // Simulate the missing media on Piotr's screenshots; new local asset must be the actual visible fallback.
    window.exThumbUrl=()=>'';window.csInlineVideoKind=()=>'';window._pgNoBuiltin=true;
    enterClientLiveShell();csStart('p1',0);
   },{name,mode});
   await page.waitForTimeout(300);
   await page.evaluate(()=>{if(window._cw&&window._cw.phase!=='exercise')cwBegin();const w=window._cw;if(w){w.cgPrep=w.cgPrep||{};w.cgPrep[w.exIdx]=true;w.pg=w.pg||{};w.pg[w.exIdx]='done';cwRender();}});
   await page.waitForSelector('[data-pg-series-image]');
   const img=page.locator('[data-pg-series-image]').first();
   await img.scrollIntoViewIfNeeded();
   await page.waitForFunction(()=>{const e=document.querySelector('[data-pg-series-image]');return e&&e.complete&&e.naturalWidth>0;});
   assert.ok((await img.getAttribute('src')).endsWith(file),name);
   assert.equal(await img.evaluate(e=>getComputedStyle(e).objectFit),'contain',name+' bez przycinania');
   assert.ok(await page.locator('[data-cs-primary="save"]').count(),name+' save');
   assert.ok(await page.locator('[data-cs-field="kg"]').count(),name+' kg');
   assert.ok(await page.locator('[data-cs-field="reps"]').count(),name+' reps');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' horizontal overflow');
   assert.equal(errors.length,0,errors.join(' | '));
   if(process.env.RED_SHOTS)await page.screenshot({path:require('node:path').join(process.env.RED_SHOTS,mode+'-'+file.replace('.webp','.png'))});
   console.log('PASS UI '+name+' / '+mode+' / '+file);
   await context.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
