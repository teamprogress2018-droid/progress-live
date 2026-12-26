#!/usr/bin/env node
'use strict';
// Unit/contract checks on real Progress Guide source; no auth, browser, network or user data.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'../..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
let passed=0;
function check(name,fn){fn();passed++;console.log('PASS '+name);}
const sandbox={console,URL,URLSearchParams,Math,Date,JSON,Promise,localStorage:{getItem(){return null},setItem(){}},location:{search:''},navigator:{onLine:true},document:{querySelector(){return null},addEventListener(){}},_clientAppMode:true,_clientId:'c-test',CL:[{id:'c-test',guideMode:'guide'}],EX_CUES:[],EX_GUIDES:[],setInterval(){return 1},setTimeout(){},addEventListener(){}};
sandbox.window=sandbox; sandbox.globalThis=sandbox;
vm.createContext(sandbox);
vm.runInContext(read('ex-media-alias.js'),sandbox);
sandbox.libExerciseByName=n=>({name:n,eq:/gryfem łamanym|EZ/.test(n)?'Sztanga':/face pull/i.test(n)?'Wyciąg':'Maszyna'});
vm.runInContext(read('coach-guide.js'),sandbox);
sandbox.csTechHowTip=()=> 'Prowadź ruch kontrolowanie i zatrzymaj w bezbolesnym zakresie.';
vm.runInContext(read('progress-guide.js'),sandbox);
const v=sandbox;
const names={leg:'Uginanie nóg w leżeniu na maszynie',ez:'Uginanie ramion ze sztangą EZ (stojąc)',face:'Face pull na wyciągu (linka z uchwytami)'};
check('36 equipment IDs, one image per exact ID',()=>{assert.equal(v.PG_EQUIPMENT.length,36);assert.equal(new Set(v.PG_EQUIPMENT.map(x=>x.id)).size,36);for(const x of v.PG_EQUIPMENT){const f=path.join(root,v.pgEquipSrc(x));assert.ok(fs.existsSync(f),f);assert.equal(fs.readFileSync(f).subarray(8,12).toString(),'WEBP');}});
check('all 22 RED files are present, total under 1.8 MiB',()=>{const red=v.PG_EQUIPMENT.filter(x=>x.red);assert.equal(red.length,22);assert.ok(red.reduce((n,x)=>n+fs.statSync(path.join(root,v.pgEquipSrc(x))).size,0)<1800000);});
check('lying leg curl maps to EQ015, not seated EQ002',()=>{assert.equal(v.pgEquipFor(names.leg).id,'EQ015');assert.equal(v.cgPrepEquip({name:names.leg}).img,'assets/guide/equipment/EQ015.webp');assert.equal(v.exMediaAlias(names.leg),'Uginanie nóg leżąc');});
check('exact EZ uses movement, never equipment',()=>{assert.equal(v.pgEquipFor(names.ez),null);assert.equal(v.pgSeriesFallback(names.ez).kind,'technique');assert.ok(v.pgSeriesFallback(names.ez).src.endsWith('EX-EZ-CURL-pair.webp'));assert.equal(v.pgTechniqueArt('Uginanie ramion ze sztangą prostą'),null);});
check('face pull uses existing EQ006 and correct rope movement',()=>{assert.equal(v.cgPrepEquip({name:names.face}).img,'assets/guide/equipment/EQ006.webp');assert.ok(v.pgSeriesFallback(names.face).src.endsWith('EX-FACE-PULL-pair.webp'));assert.equal(v.pgTechniqueArt('Face pull z gumą oporową'),null);});
check('ambiguous and unchecked equipment not auto-selected',()=>{for(const n of ['Uginanie nóg maszyna','Uginanie nóg 2+1 maszyna','Uginanie nóg siedząc','Wspięcia na palce','Wypychanie bioder (hip thrust)','Wypychanie bioder na maszynie','Dipy triceps maszyna'])assert.equal(v.pgSeriesFallback(n),null,n);});
check('Pec Deck explicit alias restores both prep and series, no unlisted hardware lookups',()=>{for(const n of ['Rozpiętki na maszynie (Pec Deck)','Rozpiętki na maszynie (Butterfly / Pec Deck)']){assert.equal(v.pgEquipFor(n).id,'EQ008');assert.equal(v.cgPrepEquip({name:n}).img,'assets/guide/equipment/EQ008.webp');assert.match(v.pgSeriesFallback(n).src,/EQ008/);}assert.equal(v.pgEquipFor('Rozpiętki na maszynie (inna konstrukcja)'),null);assert.equal(v.exMediaAlias('Rozpiętki na maszynie (inna konstrukcja)'),'');assert.equal(v.pgEquipFor('Prostowanie ramion na wyciągu (linka, uchwyt V)').id,'EQ006');});
check('no fuzzy equipment assignment from library',()=>{const b=v.libExerciseByName;v.libExerciseByName=()=>({name:'Uginanie nóg leżąc',eq:'Maszyna'});assert.equal(v.cgPrepEquip({name:'Ćwiczenie zupełnie inne'}).img,'');v.libExerciseByName=b;});
check('seat/calf/rower/airbike/ergometer have distinguishable hardware',()=>{for(const [n,id] of [['Wspięcia na palce siedząc','EQ021'],['Wspięcia na palce stojąc','EQ022'],['Rower stacjonarny','EQ031'],['Rower poziomy','EQ032'],['Airbike','EQ033'],['Wioślarz','EQ034'],['Ergometr narciarski','EQ029']])assert.equal(v.pgEquipFor(n).id,id,n);});
check('normal series preserves existing image, fallback when empty or offline',()=>{const src='https://example.test/coach-image.webp';assert.equal(v.pgSeriesVisual(names.leg,src).src,src);assert.ok(v.pgSeriesVisual(names.leg,'').src.endsWith('EQ015.webp'));assert.ok(v.pgSeriesVisual(names.leg,src).fallback.endsWith('EQ015.webp'));v.navigator.onLine=false;assert.ok(v.pgSeriesVisual(names.ez,src).src.endsWith('EX-EZ-CURL-pair.webp'));v.navigator.onLine=true;});
check('fallback rendered with a descriptive label, no misleading exercise photo',()=>{const html=v.pgSeriesImgHTML(v.pgSeriesVisual(names.leg,''));assert.match(html,/Przykładowa maszyna — nie pokaz ruchu/);assert.match(html,/EQ015.webp/);assert.match(html,/data-pg-illustration/);assert.match(v.pgSeriesImgHTML(v.pgSeriesVisual(names.ez,'')),/START \/ KONIEC/);});
check('error switches to local image once; failed local image stops instead of looping',()=>{const label={textContent:'',hidden:true};const img={dataset:{pgFallback:'assets/guide/equipment/EQ015.webp',pgFallbackLabel:'Przykładowa maszyna'},src:'external.webp',getAttribute(){return this.src;},parentElement:{querySelector(){return label;}},closest(){return {classList:{add(){}}};},remove(){this.removed=true;}};v.pgSeriesImageError(img);assert.equal(img.src,'assets/guide/equipment/EQ015.webp');assert.equal(label.hidden,false);assert.equal(img.dataset.pgIllustration,'');v.pgSeriesImageError(img);assert.equal(img.removed,true);});
check('free weight technique is one step; machine still guided',()=>{const ez=v.pgBuiltin(names.ez);assert.equal(ez.kind,'barbell');assert.deepEqual(Array.from(v.pgStepsOf({exercises:[{name:names.ez}]},0,ez)),['technique']);const leg=v.pgBuiltin(names.leg);assert.equal(leg.kind,'machine');assert.deepEqual(Array.from(v.pgStepsOf({exercises:[{name:names.leg}]},0,leg)),['find','setup','technique']);});

check('trainer-published guide is not replaced',()=>{const g={status:'published',studioImg:'https://example.test/studio.webp',find:'Opis trenera',technique:'Własna technika'};v.EX_GUIDES=[{name:names.leg,guide:g}];assert.equal(v.pgPublished(names.leg),g);assert.equal(v.pgEquipImage({name:names.leg},g).src,g.studioImg);v.EX_GUIDES=[];});
check('each pair has START and KONIEC local WebP',()=>{for(const n of [names.ez,names.face])for(const src of Object.values(v.pgTechniqueArt(n)))assert.ok(fs.existsSync(path.join(root,src)),src);});
(async()=>{
 const scope='https://local-test.invalid/progress-live/';
 const writes=[];let failOne=true;
 const sw={URL,Set,Promise,console,self:{registration:{scope},location:{origin:'https://local-test.invalid'},addEventListener(){},skipWaiting(){},clients:{claim(){}}},caches:{open:async()=>({put:async u=>writes.push(u)})},fetch:async u=>{if(failOne&&u.endsWith('EQ019.webp'))throw Error('offline one image');return {ok:true};}};
 vm.createContext(sw);vm.runInContext(read('service-worker.js'),sw);
 await sw.cacheGuideVisuals();check('optional cache failure does not block other 41 visuals',()=>{assert.equal(writes.length,41);assert.ok(writes.some(u=>u.endsWith('EX-FACE-PULL-end.webp')));});
 failOne=false;writes.length=0;await sw.cacheGuideVisuals();check('all 42 guide visuals cached, relative scope correct',()=>{assert.equal(writes.length,42);assert.equal(new Set(writes).size,42);for(const u of writes){assert.ok(u.startsWith(scope));assert.ok(fs.existsSync(path.join(root,u.slice(scope.length))),u);}});
 console.log('PASS total: '+passed);
})().catch(e=>{console.error(e);process.exitCode=1;});
