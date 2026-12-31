#!/usr/bin/env node
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const root=path.join(__dirname,'../..');
const read=n=>fs.readFileSync(path.join(root,n),'utf8');
const lib=read('06-inbox-exercises-ai-programs.js'),photos=read('progress-exercise-photos.js');
const manifest=JSON.parse(photos.match(/const rows=(\[[\s\S]*?\]);/)[1]);
const aliases=JSON.parse(photos.match(/const LIBRARY_ALIASES=(\{[\s\S]*?\});/)[1]);
const w={EX:[],EX_PREVIEW_REMOTE:{},EX_CUES:[],mediaMapGet:(m,n)=>m[n]||''};
const c={window:w,console,exLibMeta:()=>({pat:'Test'}),CAT_COLORS_EX:{},exSelId:'',exTab:'own',EX_EQ_ICON:{},exUsageLabel:()=>'',escHtml:s=>String(s),exJsArg:s=>JSON.stringify(s),exFavBtnHtml:()=>'',isSafeMediaUrl:()=>true,exPhotoMapLookup:()=> 'https://example.invalid/legacy.webp',exGifUrl:()=> 'https://example.invalid/film.mp4',assignedExVideoUrl:()=> 'https://example.invalid/film.mp4',exerciseSearchTokens:()=>[],coachMediaHtml:()=>'',exTechniqueGuideHtml:()=>'<section>Poradnik trenera</section>'};
vm.createContext(c);vm.runInContext(photos,c);
w.DEF_EX=vm.runInContext(lib.match(/const DEF_EX=(\[[\s\S]*?\]);\s*window\.DEF_EX/)[1],c);
vm.runInContext(lib.slice(lib.indexOf('function exCardFallbackDatabasePhoto'),lib.indexOf('function exCardDatabasePhotoHtml')),c);
vm.runInContext(lib.slice(lib.indexOf('function exCardHtml'),lib.indexOf('let _exLibraryMediaFacts')),c);
vm.runInContext(lib.slice(lib.indexOf('function exdPreviewMediaHtml'),lib.indexOf('function exdPreviewHtml')),c);
let checks=0;
function ok(t,f){assert(f,t);checks++;console.log('PASS '+t);}
for(const row of manifest){
 const def=w.DEF_EX.find(d=>d.name===row.name);assert(def,row.name);
 // Stary własny rekord, zdalny podgląd i własny poradnik nie powinny zmieniać
 // miniatury biblioteki ani kasować istniejących danych.
 w.EX.push({...def,previewUrl:'https://example.invalid/legacy.webp'});
 w.EX_PREVIEW_REMOTE[def.name]='https://example.invalid/legacy.webp';
 w.EX_CUES.push({name:def.name,guide:{status:'published',startImg:'assets/custom.webp'}})
 const card=c.exCardHtml(def,0);
 const detail=c.exdPreviewMediaHtml(def);
 ok(row.name,card.includes(row.thumb)&&card.includes('loading="lazy"')&&!card.includes('legacy.webp')&&detail.includes(row.pair)&&detail.includes('film.mp4')&&detail.includes('Poradnik trenera')&&fs.existsSync(path.join(root,row.thumb))&&fs.existsSync(path.join(root,row.pair)));
}
for(const [canonical,names] of Object.entries(aliases)){
 const def=w.DEF_EX.find(d=>d.name===canonical);
 const row=manifest.find(r=>r.name===canonical);
 for(const name of names)ok('alias: '+name,c.exCardHtml({...def,name},0).includes(row.thumb));
}
const unsafe=['Podciąganie na drążku','Podciąganie neutralnym chwytem','Podciąganie na maszynie','Wiosłowanie na maszynie Hammer Strength (siedząc)','Wiosłowanie na maszynie','Wiosłowanie odwrócone podchwytem','Wiosłowanie z gumą','Szrugsy','Szrugsy z hantlami','Szrugsy ze sztangą','Krzyżowanie wyciągów dół–góra','Wypychanie nóg na suwnicy (pośladki, szerszy stance)','Prostowanie ramion na wyciągu (linka, uchwyt V)','Pompki na kolanach','Pompki TRX','Pompki na rączkach','Wspięcia na palce na suwnicy 45°','Ściąganie na maszynie','Wyprost tułowia z obciążeniem'];
for(const name of unsafe)ok('inny ruch bez fałszywej miniatury Progress: '+name,!w.progressLibraryPhotoFor(name));
ok('to samo imię, inny sprzęt ⇒ bez podmiany',!w.progressLibraryPhotoFor({name:'Wiosłowanie hantlem',eq:'Maszyna'}));
ok('zostawiono stare dane i własny poradnik',w.EX.length===92&&w.EX.every(e=>e.previewUrl==='https://example.invalid/legacy.webp')&&w.EX_CUES.length===92);
ok('dotychczasowe zachowanie klienta niezależne',!w.progressPhotoFor('Pompki')&&w.progressLook('Pompki').photo.id==='floor-pushups');
const additional=JSON.parse(photos.match(/const additionalRows=(\[[\s\S]*?\]);/)[1]);
for(const r of additional){
 const def=r.canonical?w.DEF_EX.find(d=>d.name===r.name):null;
 if(r.canonical)assert(def&&def.eq===r.eq,r.name);
 const fixture=def||{name:r.name,eq:r.eq,cat:'Nogi'};
 // actual cards/detail with old custom stock photo, not altering stored media
 w.EX.push({...fixture,previewUrl:'https://example.invalid/legacy.webp'});
 ok('new photo: '+r.name,c.exCardHtml(fixture,0).includes(r.thumb)&&c.exdPreviewMediaHtml(fixture).includes(r.pair)&&c.exdPreviewMediaHtml(fixture).includes('film.mp4'));
 for(const name of r.aliases)ok('new explicit alias: '+name,w.progressLibraryPhotoFor({name,eq:r.eq})?.id===r.id);
 ok('new equipment mismatch: '+r.name,!w.progressLibraryPhotoFor({name:r.name,eq:r.eq==='Sztanga'?'Hantle':'Sztanga'}));
 if(!r.canonical)ok('custom name without equipment: '+r.name,!w.progressLibraryPhotoFor(r.name)&&!w.progressPhotoFor(r.name));
 else {
  w.EX=w.EX.filter(e=>e.name!==r.name);
  ok('client exact: '+r.name,w.progressPhotoFor(r.name)?.id===r.id&&w.progressLook(r.name).photo?.id===r.id);
  w.EX_CUES.push({name:r.name,guide:{status:'published',startImg:'assets/custom.webp'}});
  ok('client owned guide first: '+r.name,!w.progressPhotoFor(r.name)&&!w.progressLook(r.name).photo);
 }
 for(const f of [r.thumb,r.pair]){const b=fs.readFileSync(path.join(root,f));assert(b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP');}
}
console.log('WYNIK: '+checks+' PASS, 0 FAIL');
