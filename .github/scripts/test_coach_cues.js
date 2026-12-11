// Prowadzenie treningu krok po kroku: szkice AI (40 ćwiczeń Bazy Progress), zasady wskazówek, dopasowanie nazw,
// tylko zatwierdzone u klienta, tryby i opcje klienta, kiedy krok „Przygotuj się”, zgodność zdań aplikacja ↔ serwer,
// logika funkcji voiceCueClips na atrapach, reguły i ładowanie bez blokowania startu.
const fs=require('fs'),path=require('path'),vm=require('vm');
const root=path.resolve(__dirname,'..','..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const V=require(path.join(root,'server/automation/voice-cues.cjs'));
let failed=0;const ok=(n,c,x)=>{console.log((c?'✓ ':'✗ ')+n+(c||!x?'':' — '+x));if(!c)failed++;};

const store={};
const ctx={localStorage:{getItem:k=>store[k]==null?null:store[k],setItem:(k,v)=>{store[k]=String(v);},removeItem:k=>{delete store[k];}},
  document:{addEventListener(){},getElementById:()=>null,querySelector:()=>null},console,Date,Math,JSON,setTimeout,clearTimeout};
ctx.window=ctx;ctx.addEventListener=()=>{};
vm.createContext(ctx);
['coach-cues-drafts.js','coach-cues.js','coach-guide.js'].forEach(f=>vm.runInContext(read(f),ctx,{filename:f}));
const W=ctx.window;

// Szkice AI
const base=[...read('06-inbox-exercises-ai-programs.js').match(/const PROGRESS_BASE=\[([\s\S]*?)\];/)[1].matchAll(/name:'([^']+)'/g)].map(m=>m[1]);
const D=W.COACH_CUE_DRAFTS;
ok('szkic dla każdego z 40 ćwiczeń Bazy Progress',base.length===40&&base.every(n=>D[n]),base.filter(n=>!D[n]).join(', '));
const badDraft=Object.entries(D).filter(([n,d])=>W.ccValidate(d).length||d.prep.length<2||d.move.length<2||!d.care);
ok('szkice spełniają zasady (2–3 + 2–3 zdania, „Uważaj”, do 60 znaków)',!badDraft.length,badDraft.map(x=>x[0]+': '+W.ccValidate(x[1]).join(';')).join(' | '));
const claims=Object.values(D).flatMap(d=>[...d.prep,...d.move,d.care]).filter(t=>/aplikacj|gwarant|idealn|spal|schudn|diagno/i.test(t));
ok('szkice bez obietnic efektu i bez oceny techniki przez aplikację',!claims.length,claims.join(' | '));
ok('szkic dla nazwy z inną wielkością liter („przysiad goblet”)',!!W.ccDraftFor('przysiad goblet')&&W.ccDraftFor('przysiad goblet').source==='ai');

// Zasady
ok('walidacja: brak „W ruchu”',W.ccValidate({prep:['A.'],move:[]}).some(e=>/W ruchu/.test(e)));
ok('walidacja: 4 zdania to za dużo',W.ccValidate({prep:['a','b','c','d'],move:['x']}).some(e=>/najwyżej 3/.test(e)));
ok('walidacja: zdanie > 60 znaków',W.ccValidate({prep:['x'.repeat(61)],move:['y']}).some(e=>/Za długie/.test(e)));
ok('id wskazówek stałe i zgodne z regułą serwera',/^cue_[a-f0-9]{8}$/.test(W.ccIdFor('Przysiad Goblet'))&&W.ccIdFor('Przysiad Goblet')===W.ccIdFor(' przysiad  goblet '));

// Dopasowanie i status
W.EX_CUES=[{id:'cue_1',name:'Przysiad Goblet',prep:['Stopy szeroko'],move:['Plecy proste','Kolana w stronę palców'],care:'Bez bólu',status:'approved'},
  {id:'cue_2',name:'Pompki',prep:['Dłonie'],move:['Ciało w linii'],status:'draft'}];
ok('dopasowanie bez wielkości liter i podwójnych spacji',W.ccFind('przysiad  goblet')&&W.ccFind('przysiad  goblet').id==='cue_1');
ok('klient: szkic trenera niewidoczny (approvedOnly)',!W.ccFind('Pompki',{approvedOnly:true})&&!!W.ccFind('Pompki'));
W.libExerciseByName=n=>/^goblet squat$/i.test(n)?{name:'Przysiad Goblet'}:null;
ok('dopasowanie przez nazwę z biblioteki (alias)',W.ccFind('Goblet squat',{approvedOnly:true})&&W.ccFind('Goblet squat',{approvedOnly:true}).id==='cue_1');

// Zdania do nagrania = zdania na serwerze
const cue={prep:['Stopy szeroko','Oddech.'],move:['Plecy  proste'],care:'Bez bólu'};
ok('te same zdania do nagrania w aplikacji i na serwerze',JSON.stringify(W.ccSpeakLines(cue))===JSON.stringify(V.cueLines(cue)),JSON.stringify([W.ccSpeakLines(cue),V.cueLines(cue)]));

// Tryby klienta
W._clientId='c1';W.CL=[{id:'c1',level:'poczatkujacy'}];
let s=W.cgSettings();
ok('początkujący bez wyboru → „Prowadź mnie” z krokiem, wskazówką, głosem i „Czuję ból”',s.mode==='guide'&&s.prep&&s.cue&&s.voice&&s.pain&&!s.chosen);
W.CL=[{id:'c1',level:'zaawansowany'}];
ok('zaawansowany → „Tylko najważniejsze” (bez kroku)',W.cgSettings().mode==='key'&&!W.cgSettings().prep&&W.cgSettings().cue);
W.CL=[{id:'c1',level:'zaawansowany',guideMode:'guide'}];
ok('ustawienie trenera (client.guideMode) ma pierwszeństwo przed poziomem',W.cgSettings().mode==='guide');
W.cgSetMode('self');
ok('wybór klienta „Samodzielnie” wyłącza podpowiedzi',W.cgSettings().mode==='self'&&!W.cgSettings().cue&&!W.cgSettings().prep&&W.cgSettings().chosen);
W.cgSetMode('guide');W.cgToggle('voice');
ok('pojedyncza opcja: głos wyłączony, reszta trybu bez zmian',W.cgSettings().mode==='guide'&&!W.cgSettings().voice&&W.cgSettings().prep);
W.cgSetMode('key');
ok('zmiana trybu czyści pojedyncze opcje; „Tylko najważniejsze” bez głosu (decyzja 29.11)',W.cgSettings().voice===false&&W.cgSettings().mode==='key'&&W.cgSettings().cue===true);
ok('opcje: film u góry domyślnie, widok zaawansowany tylko w „Samodzielnie”',W.CG_DEFAULTS.guide.video&&!W.CG_DEFAULTS.guide.adv&&W.CG_DEFAULTS.self.adv);
W.CL[0].guidePrefs={mode:'self',over:{video:false},at:'2999-01-01T00:00:00.000Z'};
ok('wybór zapisany na koncie (nowszy) działa na innym telefonie',W.cgSettings().mode==='self'&&W.cgSettings().video===false);
W.CL[0].guidePrefs={mode:'self',over:{},at:'2000-01-01T00:00:00.000Z'};
ok('nowszy wybór z telefonu wygrywa ze starszym z konta',W.cgSettings().mode==='key');
delete W.CL[0].guidePrefs;
ok('„Tylko najważniejsze” = pierwsze zdanie, „Prowadź mnie” = kolejne zdania przy seriach',W.cgMoveLine(W.EX_CUES[0],1,'key')==='Plecy proste'&&W.cgMoveLine(W.EX_CUES[0],1,'guide')==='Kolana w stronę palców'&&W.cgMoveLine(W.EX_CUES[0],2,'guide')==='Plecy proste');

// Kiedy „Przygotuj się”
W.cgSetMode('guide');
const done=n=>({clientId:'c1',status:'completed',date:'2026-11-0'+n,exercises:[{name:'Przysiad Goblet'}]});
W.SE=[done(1),done(2)];
ok('pierwsze 3 treningi z ćwiczeniem → krok zawsze',W.cgPrepDue('Przysiad Goblet'));
W.SE=[done(1),done(2),done(3)];
ok('po 3 treningach, nigdy nie widziany → krok',W.cgPrepDue('Przysiad Goblet'));
store['pl_guide_seen_v1:c1']=JSON.stringify({'przysiad goblet':Date.now()-2*864e5});
ok('widziany 2 dni temu → bez kroku',!W.cgPrepDue('Przysiad Goblet'));
store['pl_guide_seen_v1:c1']=JSON.stringify({'przysiad goblet':Date.now()-8*864e5});
ok('widziany ponad tydzień temu → krok raz w tygodniu',W.cgPrepDue('Przysiad Goblet'));
W.SE=[];
const cw={exIdx:0,exercises:[{name:'Przysiad Goblet',sets:[{done:false}]},{name:'Pompki',sets:[{done:false}]},{name:'Inne',sets:[{done:true},{done:false}]}]};
ok('krok przy ćwiczeniu z zatwierdzonymi wskazówkami',W.cgPrepNeeded(cw,0));
ok('bez kroku: tylko szkic trenera / po zapisanej serii',!W.cgPrepNeeded(cw,1)&&!W.cgPrepNeeded(cw,2));
cw.cgPrep={0:1};ok('po „Jestem gotowy” krok znika',!W.cgPrepNeeded(cw,0));
W.cgSetMode('key');cw.cgPrep={};cw.cgDue={};
ok('„Tylko najważniejsze” — bez kroku',!W.cgPrepNeeded(cw,0));

// Głos: źródło nagrań trenera
W.CG.urls={'Plecy proste.':'blob:a'};
ok('źródło głosu: nagranie trenera dla zdania wskazówki',JSON.stringify(W.cgVoiceSource({cgLines:['Plecy proste.']}))==='["blob:a"]'&&W.cgVoiceSource({text:'x'})===null);

// Serwer na atrapach
function fakeDb(docs){return {collection:c=>({doc:id=>({get:async()=>({exists:!!docs[c+'/'+id],data:()=>docs[c+'/'+id]}),set:async(d,o)=>{docs[c+'/'+id]=o&&o.merge?{...(docs[c+'/'+id]||{}),...d}:d;}})})};}
function fakeBucket(files){return {file:p=>({exists:async()=>[!!files[p]],save:async(b,o)=>{files[p]={len:b.length,type:o.contentType};}})};}
const calls=[];const fetchImpl=async(url,o)=>{calls.push(JSON.parse(o.body).text);return {ok:true,arrayBuffer:async()=>new ArrayBuffer(8)};};
(async()=>{
  const id='cue_0123abcd';
  const docs={'trainerRoles/t1':{uid:'t1',role:'trainer',enabled:true},['exerciseCues/t1__'+id]:{trainerId:'t1',name:'Przysiad Goblet',prep:['Stopy szeroko','Oddech'],move:['Plecy proste'],care:'Bez bólu',status:'approved'},
    'exerciseCues/t1__cue_00000002':{trainerId:'t1',name:'Pompki',prep:['A'],move:['B'],status:'draft'},'exerciseCues/t2__cue_00000003':{trainerId:'t2',prep:['A'],move:['B'],status:'approved'}};
  const files={};const db=fakeDb(docs),bucket=fakeBucket(files);
  const err=async p=>{try{await p;return '';}catch(e){return e.code;}};
  ok('bez logowania → unauthenticated',await err(V.recordCue({db,bucket,trainerId:'',cueId:id,apiKey:'k',fetchImpl}))==='unauthenticated');
  ok('konto bez roli trenera → permission-denied',await err(V.recordCue({db,bucket,trainerId:'x',cueId:id,apiKey:'k',fetchImpl}))==='permission-denied');
  ok('złe id → invalid-argument',await err(V.recordCue({db,bucket,trainerId:'t1',cueId:'../x',apiKey:'k',fetchImpl}))==='invalid-argument');
  ok('cudze wskazówki → not-found',await err(V.recordCue({db,bucket,trainerId:'t1',cueId:'cue_00000003',apiKey:'k',fetchImpl}))==='not-found');
  ok('niezatwierdzone → failed-precondition (bez nagrywania)',await err(V.recordCue({db,bucket,trainerId:'t1',cueId:'cue_00000002',apiKey:'k',fetchImpl}))==='failed-precondition'&&calls.length===0);
  ok('bez klucza → failed-precondition',await err(V.recordCue({db,bucket,trainerId:'t1',cueId:id,apiKey:'',fetchImpl}))==='failed-precondition');
  const r1=await V.recordCue({db,bucket,trainerId:'t1',cueId:id,apiKey:'k',fetchImpl});
  ok('nagrane 4 zdania, ton spokojny, pliki coach-voice/t1/c_<hash>.mp3',r1.generated===4&&calls.length===4&&calls.every(t=>t.startsWith(V.TONE))&&Object.keys(files).every(p=>/^coach-voice\/t1\/c_[a-f0-9]{16}\.mp3$/.test(p)),JSON.stringify({r1,files:Object.keys(files)}));
  ok('spis cueVoice/t1 z tekstami (te same co w aplikacji)',docs['cueVoice/t1']&&docs['cueVoice/t1'].trainerId==='t1'&&Object.keys(docs['cueVoice/t1'].items).join('|')===V.cueLines(docs['exerciseCues/t1__'+id]).join('|'));
  const r2=await V.recordCue({db,bucket,trainerId:'t1',cueId:id,apiKey:'k',fetchImpl});
  ok('drugie wywołanie nie nagrywa ponownie (bez kosztu)',r2.generated===0&&calls.length===4);
  docs['voiceCueQuota/t1_'+new Date().toISOString().slice(0,10)]={calls:V.MAX_DAILY};
  ok('dzienny limit → resource-exhausted',await err(V.recordCue({db,bucket,trainerId:'t1',cueId:id,apiKey:'k',fetchImpl}))==='resource-exhausted');

  // Reguły, ładowanie, wdrożenie
  const fr=read('firestore.rules'),sr=read('storage.rules'),idx=read('index.html'),app=read('10-client-app.js');
  ok('firestore.rules: exerciseCues trenera + odczyt klienta tego trenera',/ownedCollection[\s\S]*'exerciseCues'\]/.test(fr)&&/'metricGroups', 'exerciseCues'\] && sameTrainer\(resource\.data\)/.test(fr));
  ok('firestore.rules: cueVoice tylko odczyt (zapis serwer)',/match \/cueVoice\/\{trainerId\} \{\s*allow get: if owner\(\) \|\| sameTrainer\(resource\.data\);\s*allow list, create, update, delete: if false;/.test(fr));
  ok('storage.rules: coach-voice odczyt trener i jego klienci, zapis tylko serwer',/match \/coach-voice\/\{trainerId\}\/\{fileName\} \{\s*allow get: if isOwnTrainer\(trainerId\) \|\| isTrainersClient\(trainerId\);\s*allow list, create, update, delete: if false;/.test(sr));
  ok('trener: wskazówki wczytywane osobno (nie blokują startu)',!/'resources','exerciseCues'\];\s*\/\/ Stage every read/.test(idx)&&/ccTrainerLoad\(\(\)=>tenantReadOwnedCollection\('exerciseCues',session\)\)/.test(idx));
  ok('klient: exerciseCues poza blokującym startem',/CLIENT_SHARED_COLLECTIONS\.filter\(name=>name!=='exerciseCues'\)/.test(app));
  ok('funkcja voiceCueClips: eksport, wdrożenie pilot.sh voice, kopia przy wdrożeniu',/exports\.voiceCueClips/.test(read('server/automation/index.cjs'))&&/functions:autoflow-pending:voiceCueClips/.test(read('server/automation/pilot.sh'))&&/'voice-cues\.cjs'/.test(read('server/automation/prepare-deploy.cjs')));
  ok('aplikacja woła voiceCueClips przez httpsCallable',/window\._voiceCuesCall=httpsCallable\(functions,'voiceCueClips'/.test(idx));
  ok('klucz ElevenLabs tylko w sekrecie (brak klucza w kodzie)',!/sk_[a-z0-9]{20,}/i.test(read('server/automation/voice-cues.cjs')+read('coach-cues.js')+read('coach-guide.js')));
  ok('firestore.rules: klient zapisuje tylko guidePrefs z listy trybów i opcji',/'consents', 'guidePrefs'(?:, 'appModePref')?\]\)\s*&& consentsValid\(request\.resource\.data\) && guidePrefsValid\(request\.resource\.data\)/.test(fr)&&/\['guide', 'key', 'self'\]/.test(fr));
  ok('Biblioteka → „⋯” → Wskazówki do ćwiczeń',/id="lib-cues-btn"[^>]*ccOpen\(\)/.test(idx));
  if(failed){console.error(failed+' failed');process.exit(1);}
  console.log('Prowadzenie treningu — OK');
})();
