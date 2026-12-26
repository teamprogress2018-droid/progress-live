/**
 * Prowadzenie treningu krok po kroku — strona klienta (aplikacja klienta i podgląd trenera).
 *
 * Trzy ustawienia (CC_MODES w coach-cues.js), zapis w telefonie localStorage `pl_guide_v1:<clientId>` = {mode, over:{…}}:
 *  - „Prowadź mnie” (guide): krok „Przygotuj się” przed ćwiczeniem (pierwsze 3 treningi z tym ćwiczeniem, potem raz w tygodniu),
 *    wskazówka „W ruchu” przy każdej serii (kolejne zdania), głos, szybki przycisk „Czuję ból”.
 *  - „Tylko najważniejsze” (key): jedna wskazówka (pierwsze zdanie „W ruchu”), głos raz na ćwiczenie.
 *  - „Samodzielnie” (self): bez podpowiedzi w trakcie — wskazówki zostają w „Jak wykonać ćwiczenie?”.
 * Bez wyboru klienta: client.guideMode od trenera, a bez niego poziom klienta (początkujący → guide, reszta → key).
 * Pojedyncze opcje (krok, wskazówka, głos) są schowane w „Więcej ustawień”.
 *
 * Wskazówki: tylko zatwierdzone przez trenera (exerciseCues, status approved), czytane osobno przez cgLoad — bez blokowania startu.
 * Głos: nagrania trenera z cueVoice/{trainerId} + Storage coach-voice/{trainerId}/c_<hash>.mp3 (getBlob → blob:),
 * pobierane dla ćwiczeń bieżącego treningu. Bez nagrania: głos telefonu tylko, gdy klient wybrał go zamiast głosu trenera.
 * Aplikacja nie ocenia ruchu — komunikat o tym jest przy każdej wskazówce.
 */
(function(){
  'use strict';
  const esc=s=>typeof csEsc==='function'?csEsc(s):String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const MODES=()=>window.CC_MODES||{guide:{label:'Prowadź mnie'},key:{label:'Tylko najważniejsze'},self:{label:'Samodzielnie'}};
  // Decyzje 29.11: początkujący — więcej (krok, wskazówka, głos); zaawansowani — bez kroku i bez wskazówek głosem.
  // video = duży podgląd filmu nad serią; adv = widok zaawansowany (ostatni trening nad serią, zapas powtórzeń zawsze otwarty).
  const CG_DEFAULTS={guide:{prep:true,cue:true,voice:true,pain:true,video:true,adv:false},key:{prep:false,cue:true,voice:false,pain:false,video:true,adv:false},self:{prep:false,cue:false,voice:false,pain:false,video:true,adv:true}};
  const CG_OPTS=[['prep','Krok „Przygotuj się” przed nowym ćwiczeniem'],['cue','Wskazówka w trakcie serii'],['voice','Wskazówki czytane na głos'],['pain','Przycisk „Czuję ból” przy serii'],['video','Duży podgląd filmu nad serią'],['adv','Widok zaawansowany: ostatni trening nad serią i zapas powtórzeń (RIR) zawsze widoczny']];
  const CG_HONEST='Wskazówki przygotował Twój trener. Aplikacja nie ocenia Twojego ruchu — jeśli coś boli, przerwij.';
  const WEEK=7*864e5;
  const CG={loading:null,loadedFor:null,voice:null,urls:{},fetching:{}};
  window.CG=CG;

  function cgClient(){const id=window._clientId;return (window.CL||[]).find(c=>c&&c.id===id)||(window._clientAppMode?(window.CL||[])[0]:null)||null;}
  function cgKeyLs(){return 'pl_guide_v1:'+(window._clientId||'guest');}
  /** Wybór klienta: nowszy z telefonu (localStorage) i z konta (client.guidePrefs — działa na innym telefonie). */
  function cgRaw(){
    let loc={};try{const r=JSON.parse(localStorage.getItem(cgKeyLs())||'null');if(r&&typeof r==='object')loc=r;}catch(e){}
    const c=cgClient();const acc=c&&c.guidePrefs&&typeof c.guidePrefs==='object'&&CG_DEFAULTS[c.guidePrefs.mode]?c.guidePrefs:null;
    if(acc&&(!CG_DEFAULTS[loc.mode]||String(acc.at||'')>String(loc.at||'')))return {mode:acc.mode,over:{...(acc.over||{})},at:acc.at||''};
    return loc;
  }
  /** Trener zablokował zmianę trybu (client.guideLock): obowiązuje jego ustawienie, wybór klienta jest pomijany. */
  function cgLocked(){const c=cgClient();return !!(c&&c.guideLock===true);}
  function cgSettings(){
    const c=cgClient();const raw=cgLocked()?{}:cgRaw();
    const chosen=!!CG_DEFAULTS[raw.mode];
    const mode=chosen?raw.mode:(c&&CG_DEFAULTS[c.guideMode]?c.guideMode:(typeof ccClientAuto==='function'?ccClientAuto(c):'guide'));
    const over=chosen&&raw.over&&typeof raw.over==='object'?raw.over:{};
    const out={...CG_DEFAULTS[mode],mode,chosen};
    Object.keys(CG_DEFAULTS.guide).forEach(k=>{if(typeof over[k]==='boolean')out[k]=over[k];});
    return out;
  }
  function cgSave(raw){
    const over={};Object.keys(raw.over||{}).forEach(k=>{if(k in CG_DEFAULTS.guide&&typeof raw.over[k]==='boolean')over[k]=raw.over[k];});
    const rec={mode:raw.mode,over,at:new Date().toISOString()};
    try{localStorage.setItem(cgKeyLs(),JSON.stringify(rec));}catch(e){}
    cgSaveAccount(rec);
  }
  /** Zapis na koncie klienta (pole guidePrefs, reguła guidePrefsValid). Bez sieci zostaje zapis w telefonie. */
  async function cgSaveAccount(rec){
    const c=cgClient();if(!c||!window._clientAppMode)return false;
    c.guidePrefs=rec;
    if(!window._setDoc||!window._doc||!window._db)return false;
    try{await window._setDoc(window._doc(window._db,'clients',c.id),{guidePrefs:rec},{merge:true});return true;}catch(e){return false;}
  }
  function cgSetMode(m){if(!CG_DEFAULTS[m]||cgLocked())return;cgSave({mode:m,over:{}});cgRerender();}
  function cgToggle(k){
    if(!(k in CG_DEFAULTS.guide)||cgLocked())return;
    const s=cgSettings();const raw=cgRaw();
    const over=CG_DEFAULTS[raw.mode]&&raw.over?{...raw.over}:{};
    over[k]=!s[k];cgSave({mode:s.mode,over});cgRerender();
  }
  function cgRerender(){
    if(window._cw&&typeof cwRender==='function')cwRender();
    if(document.querySelector('[data-cg-profile]')){const el=document.querySelector('[data-cg-profile]');el.outerHTML=cgProfileCardHTML();}
  }

  /* ---------- dane ---------- */
  function cgTrainerId(){return window._clientAppMode?window._trainerId:window._uid;}
  /** Wskazówki do prowadzenia: najpierw zatwierdzone przez trenera (exerciseCues), a gdy ich nie ma — z opisu
   *  ćwiczenia w bibliotece trenera („Jak wykonać”, ten sam tekst co w „Technice”). Bez tego „Prowadź mnie”
   *  przy niezatwierdzonych wskazówkach nic nie pokazywało. Szkice AI nadal nigdy nie trafiają do klienta. */
  function cgLibCue(name){
    if(typeof csTechHowTip!=='function')return null;
    const t=csTechHowTip({name});if(!t)return null;
    const parts=String(t).replace(/\s+/g,' ').split(/(?<=[.!?])\s+/).map(x=>x.trim()).filter(x=>x.length>2).slice(0,6);
    if(!parts.length)return null;
    const prep=parts.slice(0,Math.min(2,parts.length));
    const move=parts.length>2?parts.slice(2,5):prep.slice();
    return {name,prep,move,care:'',status:'approved',source:'library'};
  }
  /** Opis z biblioteki tylko przy ŚWIADOMYM wyborze prowadzenia (klient wybrał tryb albo trener ustawił go
   *  klientowi w profilu) — domyślny tryb „wg poziomu” nie dokłada nikomu dodatkowego kroku z samego opisu. */
  function cgExplicit(){const s=cgSettings();const c=cgClient();return s.mode!=='self'&&(s.chosen||!!(c&&CG_DEFAULTS[c.guideMode]));}
  function cgCue(name){
    const c=typeof ccFind==='function'?ccFind(name,{approvedOnly:true}):null;
    return c||(cgExplicit()?cgLibCue(name):null);
  }
  function cgLoad(){
    if(!window._clientAppMode){if(!CG.voice&&window.CC&&window.CC.voice)CG.voice=window.CC.voice;cgLoadVoice();return null;}
    const tid=window._trainerId;
    if(!tid||CG.loadedFor===tid)return CG.loading;
    if(typeof window.queryByTrainerId!=='function')return null;
    CG.loadedFor=tid;
    CG.loading=(async()=>{
      try{const rows=await window.queryByTrainerId('exerciseCues',tid);window.EX_CUES=(rows||[]).filter(x=>x&&x.status==='approved');
        // Progress Guide: tylko opublikowane przewodniki (status wskazówek bez znaczenia; szkice wskazówek nie trafiają do EX_CUES).
        window.EX_GUIDES=(rows||[]).filter(x=>x&&x.guide&&x.guide.status==='published').map(x=>({id:x.id,name:x.name,guide:x.guide}));}
      catch(e){if(!Array.isArray(window.EX_CUES))window.EX_CUES=[];}
      await cgLoadVoice();
      if(window._cw){cgPrefetch(window._cw);cgRerender();}
    })();
    return CG.loading;
  }
  async function cgLoadVoice(){
    const tid=cgTrainerId();
    if(!tid||CG.voiceFor===tid||typeof window._getDoc!=='function'||!window._db)return;
    CG.voiceFor=tid;
    try{const s=await window._getDoc(window._doc(window._db,'cueVoice',tid));const d=s&&s.exists&&s.exists()?s.data():null;CG.voice=d&&d.trainerId===tid?(d.items||{}):{};}
    catch(e){CG.voice={};}
  }
  /** Pobiera nagrania wskazówek dla ćwiczeń bieżącego treningu (kilkadziesiąt krótkich plików). */
  async function cgPrefetch(cw){
    const tid=cgTrainerId();
    if(!CG.voice||!tid||typeof window._getBlob!=='function'||typeof window._storageRef!=='function'||!window._storage)return;
    const texts=new Set();
    (cw&&cw.exercises||[]).forEach(ex=>{const cue=cgCue(ex&&ex.name);if(cue&&typeof ccSpeakLines==='function')ccSpeakLines(cue).forEach(t=>texts.add(t));});
    for(const t of texts){
      const f=CG.voice[t];
      if(!f||CG.urls[t]||CG.fetching[t]||!/^c_[a-f0-9]{16}\.mp3$/.test(String(f)))continue;
      CG.fetching[t]=true;
      try{const blob=await window._getBlob(window._storageRef(window._storage,'coach-voice/'+tid+'/'+f));CG.urls[t]=URL.createObjectURL(blob);}catch(e){}
      CG.fetching[t]=false;
    }
  }
  /** Źródło nagrań dla kolejki Progress Voice: pliki wskazówek trenera (pierwsze w kolejności). */
  function cgVoiceSource(item){
    if(!item||!Array.isArray(item.cgLines))return null;
    const urls=item.cgLines.map(t=>CG.urls[t]).filter(Boolean);
    return urls.length?urls:null;
  }
  if(window.PV&&Array.isArray(window.PV.sources))window.PV.sources.unshift(cgVoiceSource);

  /* ---------- kiedy pokazać „Przygotuj się” ---------- */
  function cgSeenKey(){return 'pl_guide_seen_v1:'+(window._clientId||'guest');}
  function cgSeen(){try{return JSON.parse(localStorage.getItem(cgSeenKey())||'{}')||{};}catch(e){return {};}}
  function cgMarkSeen(name){const m=cgSeen();m[typeof ccKey==='function'?ccKey(name):name]=Date.now();try{localStorage.setItem(cgSeenKey(),JSON.stringify(m));}catch(e){}}
  /** Ile zakończonych treningów klienta zawierało to ćwiczenie. */
  function cgTimesDone(name){
    const c=cgClient();if(!c||typeof ccKey!=='function')return 0;
    const k=ccKey(name);
    const done=typeof csDoneSessions==='function'?csDoneSessions(c):(window.SE||[]).filter(s=>s&&s.clientId===c.id&&s.status!=='in_progress');
    return done.filter(s=>(s.exercises||[]).some(e=>e&&ccKey(e.name)===k)).length;
  }
  /** Pierwsze 3 treningi z ćwiczeniem: zawsze; potem raz w tygodniu. */
  function cgPrepDue(name,now){
    if(cgTimesDone(name)<3)return true;
    const last=Number(cgSeen()[typeof ccKey==='function'?ccKey(name):name]||0);
    return !last||(now||Date.now())-last>=WEEK;
  }
  function cgPrepNeeded(cw,idx){
    const ex=cw&&cw.exercises&&cw.exercises[idx];if(!ex||ex.skipped)return false;
    if((ex.sets||[]).some(s=>s&&s.done))return false;
    if(cw.cgPrep&&cw.cgPrep[idx])return false;
    const s=cgSettings();if(!s.prep)return false;
    const cue=cgCue(ex.name);if(!cue||!(cue.prep||[]).length)return false;
    // Decyzja raz na ćwiczenie w tym treningu (żeby krok nie znikał po zapisaniu „widziane”).
    cw.cgDue=cw.cgDue||{};
    if(cw.cgDue[idx]==null)cw.cgDue[idx]=cgPrepDue(ex.name)?1:0;
    return !!cw.cgDue[idx];
  }
  function cgMoveLine(cue,setIdx,mode){
    const mv=(cue&&cue.move)||[];if(!mv.length)return '';
    return mode==='key'?mv[0]:mv[Math.max(0,setIdx|0)%mv.length];
  }
  function cgDot(t){t=String(t||'').trim();return t&&!/[.!?]$/.test(t)?t+'.':t;}

  /* ---------- głos ---------- */
  function cgSay(lines,key,prio){
    if(typeof pvEnqueue!=='function'||typeof pvSettings!=='function')return false;
    const s=cgSettings();const pv=pvSettings();
    if(!s.voice||!pv.enabled||!pv.info||pv.freq==='minimal')return false;
    const ls=(lines||[]).map(cgDot).filter(Boolean);if(!ls.length)return false;
    return pvEnqueue({text:ls.join(' '),cgLines:ls,prio:prio||40,ttl:12000,kind:'info',key});
  }
  function cgSayMove(cw,idx){
    const ex=cw&&cw.exercises&&cw.exercises[idx];if(!ex)return;
    const s=cgSettings();if(!s.cue||s.mode==='self')return;
    const cue=cgCue(ex.name);if(!cue)return;
    const setIdx=(ex.sets||[]).findIndex(x=>!x.done);if(setIdx<0)return;
    if(s.mode==='key'){cgSay([cgMoveLine(cue,0,'key')],'cgk:'+idx,40);return;}
    cgSay([cgMoveLine(cue,setIdx,'guide')],'cgm:'+idx+':'+setIdx,40);
  }
  function cgOnEvent(ev,d){
    const cw=window._cw;if(!cw||!d)return;
    if(ev==='WORKOUT_START'){cgLoad();cgPrefetch(cw);return;}
    if(ev!=='EXERCISE_START'&&ev!=='REST_COMPLETE')return;
    const idx=d.exIdx==null?cw.exIdx:d.exIdx;
    if(cgPrepNeeded(cw,idx)){const cue=cgCue(cw.exercises[idx].name);cgSay(cue.prep,'cgp:'+idx,45);return;}
    cgSayMove(cw,idx);
  }
  const origEmit=window.pvEmit;
  if(typeof origEmit==='function'&&!origEmit._cg){
    const wrapped=function(ev,data){const r=origEmit.apply(this,arguments);try{if(r)cgOnEvent(ev,data);}catch(e){}return r;};
    wrapped._cg=true;window.pvEmit=wrapped;
  }

  /* ---------- akcje ---------- */
  function cgReady(){
    const cw=window._cw;if(!cw)return;
    cw.cgPrep=cw.cgPrep||{};cw.cgPrep[cw.exIdx]=1;
    const ex=cw.exercises[cw.exIdx];if(ex)cgMarkSeen(ex.name);
    if(typeof pvStop==='function'&&window.PV&&window.PV.speaking&&Array.isArray(window.PV.speaking.cgLines))pvStop();
    if(typeof pvUnlockAudio==='function')try{pvUnlockAudio();}catch(e){}
    cgRerender();
    cgSayMove(cw,cw.exIdx);
  }
  function cgSkipPrepStep(){
    const s=cgSettings();const raw=cgRaw();const over=CG_DEFAULTS[raw.mode]&&raw.over?{...raw.over}:{};
    over.prep=false;cgSave({mode:s.mode,over});
    const cw=window._cw;if(cw){cw.cgPrep=cw.cgPrep||{};cw.cgPrep[cw.exIdx]=1;cw.cgNote='Kroki przed ćwiczeniem wyłączone. Włączysz je w „Pomoc i opcje” → Prowadzenie.';}
    cgRerender();
  }
  /** „↻ Powtórz”: wskazówka jeszcze raz (głosem, jeśli można), bez względu na to, czy już padła. */
  function cgRepeat(){
    const cw=window._cw;if(!cw)return;
    const ex=cw.exercises[cw.exIdx];const cue=ex&&cgCue(ex.name);if(!cue)return;
    if(typeof pvUnlockAudio==='function')try{pvUnlockAudio();}catch(e){}
    const prep=cgPrepNeeded(cw,cw.exIdx);
    const s=cgSettings();
    const setIdx=(ex.sets||[]).findIndex(x=>!x.done);
    const lines=prep?cue.prep:[cgMoveLine(cue,setIdx,s.mode)];
    const said=cgSay(lines,'',70);
    if(!said){cw.cgFlash=Date.now();cgRerender();}
  }
  function cgRepeatVoiceCmd(){cgRepeat();return true;}

  /* ---------- widoki ---------- */
  /** „Od czego zacząć” (Piotr 25.12): jak wygląda ćwiczenie, jakiego sprzętu szukać i co przygotować.
   *  Grafika maszyny tylko z listy PG_EQUIPMENT bez uwagi `check` (te trener musi najpierw sprawdzić). */
  const CG_EQ_TEXT={'Własna masa':'Bez maszyny — ćwiczysz z ciężarem własnego ciała.','Hantle':'Hantle','Sztanga':'Sztanga','Kettlebell':'Kettlebell','Wyciąg':'Wyciąg','Maszyna':'Maszyna','Taśmy':'Taśma oporowa','Guma oporowa':'Taśma oporowa'};
  function cgPrepEquip(ex){
    const canon=typeof exMediaExactAlias==='function'?exMediaExactAlias(ex.name):'';
    const lib=(canon&&typeof libExerciseByName==='function'?libExerciseByName(canon):null)||(typeof libExerciseByName==='function'?libExerciseByName(ex.name):null);
    const raw=String((lib&&(lib.eq||lib.equip))||'').trim();
    let eq=null;
    if(typeof pgEquipFor==='function'){const exact=lib&&String(lib.name||'').trim().toLowerCase()===String(ex.name||'').trim().toLowerCase()?lib.name:'';eq=[ex.name,canon,exact].filter(Boolean).map(n=>pgEquipFor(n)).find(Boolean)||null;}
    if(eq&&eq.check)eq=null;
    return {img:eq&&typeof pgEquipSrc==='function'?pgEquipSrc(eq):'',label:eq?eq.label:(CG_EQ_TEXT[raw]||raw)};
  }
  function cgPrepMediaHTML(ex){
    const eq=cgPrepEquip(ex);
    const photo=typeof exThumbUrl==='function'?exThumbUrl(ex.name)||'':'';
    const fig=(src,alt,cap,kind,open)=>src?`<figure class="cg-pm-fig" data-cg-pm="${kind}">${open?`<button type="button" class="cg-pm-btn" aria-label="${esc(alt)} — pokaż opis i film" onclick="cwOpenSheet('tech')">`:''}<img src="${esc(src)}" alt="${open?'':esc(alt)}" onerror="this.closest('figure').remove()">${open?'</button>':''}<figcaption>${esc(cap)}</figcaption></figure>`:'';
    const pics=fig(eq.img,'Przykładowy sprzęt: '+eq.label,'Szukaj takiego sprzętu','equip',false)+fig(photo,'Jak wygląda ćwiczenie: '+ex.name,'Tak wygląda ćwiczenie','photo',true);
    return (pics?`<div class="cg-pm">${pics}</div>`:'')+(eq.label?`<p class="cg-pm-eq" data-cg-equip><b>Sprzęt:</b> ${esc(eq.label)}</p>`:'');
  }
  function cgPrepHTML(cw,ex,cue){
    const n=cw.exercises.length,idx=cw.exIdx;
    const shortName=typeof csShortName==='function'?csShortName(ex.name):ex.name;
    const icon=(k,s)=>typeof csIcon==='function'?csIcon(k,s):'';
    return `<div class="cs-ex cg-prep" data-cg-prep>
      <div class="cs-ex-top">
        <button type="button" class="cs-back-btn" aria-label="Wróć do listy ćwiczeń" onclick="cwBack()">${icon('back',24)}</button>
        <h2 class="cs-ex-name" title="${esc(ex.name)}">${esc(shortName)}</h2>
        ${typeof pvMuteBtnHTML==='function'?pvMuteBtnHTML():''}
      </div>
      <div class="cs-ex-scroll"><div class="cs-ex-body">
        <p class="cs-ex-sub"><span class="cs-ex-pos">Ćwiczenie ${idx+1} z ${n}</span><span id="cw-clock" class="cs-ex-clock" role="timer" aria-label="Czas treningu">${typeof cwFmt==='function'?cwFmt(cw.elapsed):''}</span></p>
        ${cgPrepMediaHTML(ex)}
        <h3 class="cg-h">Przygotuj się</h3>
        <ol class="cg-steps">${(cue.prep||[]).map(t=>`<li>${esc(cgDot(t))}</li>`).join('')}</ol>
        ${cue.care?`<p class="cg-care" role="note"><b>Uważaj:</b> ${esc(cgDot(cue.care))}</p>`:''}
        <div class="cg-row">
          <button type="button" class="cs-btn cs-btn-ghost cg-tech" onclick="cwOpenSheet('tech')">${icon('play',20)}<span>Jak wykonać ćwiczenie?</span></button>
          <button type="button" class="cs-btn cs-btn-ghost cg-rep" data-cg-repeat aria-label="Powtórz wskazówki" onclick="cgRepeat()">↻ Powtórz</button>
        </div>
        <p class="cg-honest">${esc(CG_HONEST)}</p>
        <button type="button" class="cs-link cg-off" data-cg-prep-off onclick="cgSkipPrepStep()">Nie pokazuj tego kroku</button>
      </div></div>
      <div class="cs-ex-foot"><button type="button" class="cs-btn cs-btn-primary" data-cg-ready onclick="cgReady()">${icon('check',22)}<span>Jestem gotowy</span></button></div>
    </div>`;
  }
  function cgCueHTML(cw,ex,cue,s){
    const setIdx=(ex.sets||[]).findIndex(x=>!x.done);
    const line=cgMoveLine(cue,setIdx,s.mode);if(!line)return '';
    const flash=cw.cgFlash&&Date.now()-cw.cgFlash<1500;
    // Indywidualna uwaga z planu (notatka przy ćwiczeniu) nad wspólną wskazówką; ważna („WAŻNE:”) i tak jest wyżej.
    const note=typeof csNoteInfo==='function'?csNoteInfo(ex):null;
    const noteTxt=note&&note.full&&!note.key?(note.body||note.full):'';
    // Zwarty układ (iPhone 390 × 844: pola wyniku i „Zapisz serię” bez przewijania): tekst po lewej, przyciski po prawej,
    // notatka w jednej linii (pełna w „Technice” i w title).
    return `<div class="cg-cue${flash?' is-flash':''}" data-cg-cue${cue.source==='library'?' data-cg-lib':''} role="note" aria-label="${cue.source==='library'?'Wskazówka z opisu ćwiczenia':'Wskazówka trenera'}">
      <div class="cg-cue-txt">
        ${noteTxt?`<p class="cg-cue-note" data-cg-note title="${esc(noteTxt)}"><span class="cg-cue-lbl">Dla Ciebie:</span> ${esc(noteTxt)}</p>`:''}
        <p class="cg-cue-line"><span class="cg-cue-lbl">W ruchu:</span> ${esc(cgDot(line))}</p>
      </div>
      <div class="cg-cue-act">
        <button type="button" class="cg-rep" data-cg-repeat aria-label="Powtórz wskazówkę" title="Powtórz wskazówkę" onclick="cgRepeat()">↻</button>
        ${s.pain?`<button type="button" class="cg-pain" data-cg-pain aria-label="Czuję ból — zgłoś trenerowi" onclick="cwReportProblem()">Ból</button>`:''}
      </div>
    </div>`;
  }
  const origEx=window.cwSimpleExerciseHTML;
  if(typeof origEx==='function'&&!origEx._cg){
    const wrapped=function(cw,ex){
      try{
        cgLoad();
        if(cw&&ex){
          if(!cw.cgPrefetched){cw.cgPrefetched=1;cgPrefetch(cw);}
          const cue=cgCue(ex.name);
          if(cue&&cgPrepNeeded(cw,cw.exIdx))return cgPrepHTML(cw,ex,cue);
          const s=cgSettings();
          if(s.adv)cw.showRirQ=true;
          let html=origEx.apply(this,arguments);
          // Wariant A: bez dużego podglądu — pasek „▶ Film techniki” (film gra po dotknięciu), bez miniatury.
          if(!s.video&&html.includes('data-cs-vframe'))html=html.replace(/(<div class="cs-a-video)([^"]*)"/,'$1 no-media cg-novid"').replace(/(<div class="cs-video-frame" data-cs-media>)<img [^>]*>/,'$1');
          else if(!s.video)html=html.replace(/<button type="button" class="cs-tech-btn cs-video[\s\S]*?<\/button>/,`<button type="button" class="cs-tech-btn cs-video no-media" data-cs-video onclick="cwOpenSheet('tech')">Jak wykonać ćwiczenie?</button>`);
          const note=cw.cgNote?`<p class="cg-note" role="status">${esc(cw.cgNote)}</p>`:'';
          if(cw.cgNote)cw.cgNote='';
          const mark='<section class="cs-set" aria-label="Bieżąca seria">';
          if(cue&&s.cue&&(typeof csMenuShows!=='function'||csMenuShows('cue'))&&s.mode!=='self'&&html.includes('data-cs-primary="save"')&&html.includes(mark))html=html.replace(mark,cgCueHTML(cw,ex,cue,s)+mark);
          if(note&&html.includes(mark))html=html.replace(mark,note+mark);
          if(s.adv&&html.includes(mark)&&html.includes('data-cs-primary="save"'))html=html.replace(mark,cgLastHTML(cw,ex)+mark);
          return html;
        }
      }catch(e){}
      return origEx.apply(this,arguments);
    };
    wrapped._cg=true;window.cwSimpleExerciseHTML=wrapped;
  }
  /** Widok zaawansowany: serie z ostatniego treningu z tym ćwiczeniem, od razu nad bieżącą serią. */
  function cgLastHTML(cw,ex){
    const h=typeof csExHistory==='function'?(csExHistory(cw,ex)||[])[0]:null;
    if(!h||!Array.isArray(h.sets)||!h.sets.length)return '';
    const num=v=>typeof csNum==='function'?csNum(v):String(v);
    const sets=h.sets.filter(x=>x&&(x.reps!=null&&x.reps!==''||x.kg!=null&&x.kg!=='')).slice(0,8)
      .map(x=>(x.reps!=null&&x.reps!==''?num(x.reps):'–')+(x.kg!=null&&x.kg!==''&&Number(x.kg)>0?' × '+num(x.kg)+' kg':'')+(x.rir!=null&&x.rir!==''?' · RIR '+esc(x.rir):''));
    if(!sets.length)return '';
    const date=h.date&&typeof cpgDate==='function'?cpgDate(h.date):(h.date||'');
    return `<div class="cg-last" data-cg-last><span class="cg-cue-lbl">Ostatnio${date?' ('+esc(date)+')':''}:</span> ${sets.map(esc).join(' · ')}</div>`;
  }
  /** Karta w Profilu klienta: tryb + pojedyncze opcje (zapis w telefonie i na koncie). */
  function cgProfileCardHTML(){
    const s=cgSettings();const M=MODES();
    const lock=cgLocked();
    const modeBtn=id=>`<button type="button" class="cg-mode${s.mode===id?' is-on':''}" data-cg-mode="${id}" aria-pressed="${s.mode===id}"${lock?' disabled':''} onclick="cgSetMode('${id}')"><b>${esc(M[id].label)}</b><span>${esc(M[id].hint||'')}</span></button>`;
    const lockNote=lock?`<p class="pv-note" data-cg-locked>Tryb prowadzenia ustawia Twój trener. Chcesz inny? Napisz do niego.</p>`:'';
    return `<section class="cs-card cg-card" aria-labelledby="cg-card-h" data-cg-profile>
      <h2 id="cg-card-h" class="pv-h">Prowadzenie w treningu</h2>
      <p class="pv-lead">Ile podpowiedzi chcesz w trakcie treningu. Na start ustawił to Twój trener.</p>
      <div class="cg-modes" role="group" aria-label="Prowadzenie">${modeBtn('guide')}${modeBtn('key')}${modeBtn('self')}</div>
      ${lockNote}
      ${lock?'':`<details class="cg-more"><summary>Więcej ustawień</summary>
        ${CG_OPTS.map(([k,l])=>`<label class="cg-opt"><input type="checkbox" data-cg-opt="${k}"${s[k]?' checked':''} onchange="cgToggle('${k}')"><span>${esc(l)}</span></label>`).join('')}
      </details>
      <p class="pv-note">Ustawienia zapisują się na Twoim koncie — działają też na innym telefonie.</p>`}
    </section>`;
  }
  const origPvCard=window.pvSettingsCardHTML;
  if(typeof origPvCard==='function'&&!origPvCard._cg){
    const wrapped=function(){let h=origPvCard.apply(this,arguments);try{h=cgProfileCardHTML()+h;}catch(e){}return h;};
    wrapped._cg=true;window.pvSettingsCardHTML=wrapped;
  }
  function cgTechBlock(cue){
    const li=a=>(a||[]).map(t=>`<li>${esc(cgDot(t))}</li>`).join('');
    return `<section class="cg-techcues" data-cg-tech>
      <h4>Przygotuj się</h4><ul>${li(cue.prep)}</ul>
      <h4>W ruchu</h4><ul>${li(cue.move)}</ul>
      ${cue.care?`<p class="cg-care"><b>Uważaj:</b> ${esc(cgDot(cue.care))}</p>`:''}
      <p class="cg-honest">${esc(CG_HONEST)}</p>
    </section>`;
  }
  function cgGuideSheetBody(){
    const s=cgSettings();const M=MODES();
    const lock=cgLocked();
    const modeBtn=id=>`<button type="button" class="cg-mode${s.mode===id?' is-on':''}" data-cg-mode="${id}" aria-pressed="${s.mode===id}"${lock?' disabled':''} onclick="cgSetMode('${id}')"><b>${esc(M[id].label)}</b><span>${esc(M[id].hint||'')}</span></button>`;
    const lockNote=lock?`<p class="pv-note" data-cg-locked>Tryb prowadzenia ustawia Twój trener. Chcesz inny? Napisz do niego.</p>`:'';
    return `<p class="cs-sheet-text">${lock?'Tak prowadzi Cię aplikacja w treningu.':'Ile podpowiedzi chcesz w trakcie treningu? Zawsze możesz to zmienić.'}</p>
      <div class="cg-modes" role="group" aria-label="Prowadzenie">${modeBtn('guide')}${modeBtn('key')}${modeBtn('self')}</div>
      ${lockNote}
      <details${lock?' hidden':''} class="cg-more"${s.chosen&&s.mode!=='guide'?' open':''}><summary>Więcej ustawień</summary>
        ${CG_OPTS.map(([k,l])=>`<label class="cg-opt"><input type="checkbox" data-cg-opt="${k}"${s[k]?' checked':''} onchange="cgToggle('${k}')"><span>${esc(l)}</span></label>`).join('')}
      </details>
      <p class="cg-honest">${esc(CG_HONEST)}</p>
      <button type="button" class="cs-btn cs-btn-secondary" data-cs-sheet-first onclick="cwSheetClose()">Wróć do treningu</button>`;
  }
  const origSheet=window.csSheetHTML;
  if(typeof origSheet==='function'&&!origSheet._cg){
    const wrapped=function(cw){
      const sh=cw&&cw.sheet;
      try{
        if(sh&&sh.kind==='guide'){
          return `<div class="cs-sheet-wrap" data-cs-sheet="guide">
            <div class="cs-sheet-backdrop" onclick="cwSheetClose()"></div>
            <section class="cs-sheet" role="dialog" aria-modal="true" aria-labelledby="cs-sheet-title">
              <div class="cs-sheet-head"><h2 id="cs-sheet-title">Prowadzenie w treningu</h2><button type="button" class="cs-sheet-x" aria-label="Zamknij" onclick="cwSheetClose()">${typeof csIcon==='function'?csIcon('close',20):'×'}</button></div>
              ${cgGuideSheetBody()}
            </section></div>`;
        }
      }catch(e){}
      let html=origSheet.apply(this,arguments);
      try{
        if(sh&&sh.kind==='tech'&&html){
          const ex=cw.exercises[cw.exIdx];const cue=ex&&cgCue(ex.name);
          const at=html.indexOf('<div class="cs-tech">');
          if(cue&&cue.source!=='library'&&at>=0){const p=at+'<div class="cs-tech">'.length;html=html.slice(0,p)+cgTechBlock(cue)+html.slice(p);}
        }
        if(sh&&sh.kind==='menu'&&html){
          const head=html.indexOf('class="cs-sheet-head"');const end=head>=0?html.indexOf('</div>',head):-1;
          const M=MODES();const s=cgSettings();
          if(end>=0){const p=end+6;html=html.slice(0,p)+`<button type="button" class="cs-btn cs-btn-ghost cg-menu-btn" data-cg-open onclick="cwOpenSheet('guide')">Prowadzenie: ${esc(M[s.mode].label)}</button>`+html.slice(p);}
        }
      }catch(e){}
      return html;
    };
    wrapped._cg=true;window.csSheetHTML=wrapped;
  }
  if(typeof window.addEventListener==='function')window.addEventListener('load',()=>setTimeout(()=>{try{if(window._clientAppMode)cgLoad();}catch(e){}},4500));

  Object.assign(window,{cgPrepEquip,cgMarkSeen,cgLocked,cgCue,cgLibCue,cgProfileCardHTML,cgLastHTML,cgSaveAccount,cgSettings,cgSetMode,cgToggle,cgLoad,cgPrefetch,cgPrepDue,cgPrepNeeded,cgTimesDone,cgReady,cgSkipPrepStep,cgRepeat,cgRepeatVoiceCmd,cgVoiceSource,cgMoveLine,CG_DEFAULTS,CG_HONEST});
})();
