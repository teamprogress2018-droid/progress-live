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
  const CG_DEFAULTS={guide:{prep:true,cue:true,voice:true,pain:true},key:{prep:false,cue:true,voice:true,pain:false},self:{prep:false,cue:false,voice:false,pain:false}};
  const CG_OPTS=[['prep','Krok „Przygotuj się” przed nowym ćwiczeniem'],['cue','Wskazówka w trakcie serii'],['voice','Wskazówki czytane na głos'],['pain','Przycisk „Czuję ból” przy serii']];
  const CG_HONEST='Wskazówki przygotował Twój trener. Aplikacja nie ocenia Twojego ruchu — jeśli coś boli, przerwij.';
  const WEEK=7*864e5;
  const CG={loading:null,loadedFor:null,voice:null,urls:{},fetching:{}};
  window.CG=CG;

  function cgClient(){const id=window._clientId;return (window.CL||[]).find(c=>c&&c.id===id)||(window._clientAppMode?(window.CL||[])[0]:null)||null;}
  function cgKeyLs(){return 'pl_guide_v1:'+(window._clientId||'guest');}
  function cgRaw(){try{const r=JSON.parse(localStorage.getItem(cgKeyLs())||'null');return r&&typeof r==='object'?r:{};}catch(e){return {};}}
  function cgSettings(){
    const raw=cgRaw();const c=cgClient();
    const chosen=!!CG_DEFAULTS[raw.mode];
    const mode=chosen?raw.mode:(c&&CG_DEFAULTS[c.guideMode]?c.guideMode:(typeof ccClientAuto==='function'?ccClientAuto(c):'guide'));
    const over=chosen&&raw.over&&typeof raw.over==='object'?raw.over:{};
    const out={...CG_DEFAULTS[mode],mode,chosen};
    Object.keys(CG_DEFAULTS.guide).forEach(k=>{if(typeof over[k]==='boolean')out[k]=over[k];});
    return out;
  }
  function cgSave(raw){try{localStorage.setItem(cgKeyLs(),JSON.stringify(raw));}catch(e){}}
  function cgSetMode(m){if(!CG_DEFAULTS[m])return;cgSave({mode:m,over:{}});cgRerender();}
  function cgToggle(k){
    if(!(k in CG_DEFAULTS.guide))return;
    const s=cgSettings();const raw=cgRaw();
    const over=CG_DEFAULTS[raw.mode]&&raw.over?{...raw.over}:{};
    over[k]=!s[k];cgSave({mode:s.mode,over});cgRerender();
  }
  function cgRerender(){if(window._cw&&typeof cwRender==='function')cwRender();}

  /* ---------- dane ---------- */
  function cgTrainerId(){return window._clientAppMode?window._trainerId:window._uid;}
  function cgCue(name){return typeof ccFind==='function'?ccFind(name,{approvedOnly:true}):null;}
  function cgLoad(){
    if(!window._clientAppMode){if(!CG.voice&&window.CC&&window.CC.voice)CG.voice=window.CC.voice;cgLoadVoice();return null;}
    const tid=window._trainerId;
    if(!tid||CG.loadedFor===tid)return CG.loading;
    if(typeof window.queryByTrainerId!=='function')return null;
    CG.loadedFor=tid;
    CG.loading=(async()=>{
      try{const rows=await window.queryByTrainerId('exerciseCues',tid);window.EX_CUES=(rows||[]).filter(x=>x&&x.status==='approved');}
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
    if(!s.voice||!pv.enabled||!pv.info)return false;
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
    const cw=window._cw;if(cw){cw.cgPrep=cw.cgPrep||{};cw.cgPrep[cw.exIdx]=1;cw.cgNote='Krok „Przygotuj się” wyłączony. Włączysz go w „Pomoc i opcje” → Prowadzenie.';}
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
    return `<div class="cg-cue${flash?' is-flash':''}" data-cg-cue role="note" aria-label="Wskazówka trenera">
      <p><span class="cg-cue-lbl">W ruchu:</span> ${esc(cgDot(line))}</p>
      <button type="button" class="cg-rep" data-cg-repeat aria-label="Powtórz wskazówkę" onclick="cgRepeat()">↻ Powtórz</button>
      ${s.pain?`<button type="button" class="cg-pain" data-cg-pain onclick="cwReportProblem()">Czuję ból</button>`:''}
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
          let html=origEx.apply(this,arguments);
          const s=cgSettings();
          const note=cw.cgNote?`<p class="cg-note" role="status">${esc(cw.cgNote)}</p>`:'';
          if(cw.cgNote)cw.cgNote='';
          const mark='<section class="cs-set" aria-label="Bieżąca seria">';
          if(cue&&s.cue&&s.mode!=='self'&&html.includes('data-cs-primary="save"')&&html.includes(mark))html=html.replace(mark,cgCueHTML(cw,ex,cue,s)+mark);
          if(note&&html.includes(mark))html=html.replace(mark,note+mark);
          return html;
        }
      }catch(e){}
      return origEx.apply(this,arguments);
    };
    wrapped._cg=true;window.cwSimpleExerciseHTML=wrapped;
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
    const modeBtn=id=>`<button type="button" class="cg-mode${s.mode===id?' is-on':''}" data-cg-mode="${id}" aria-pressed="${s.mode===id}" onclick="cgSetMode('${id}')"><b>${esc(M[id].label)}</b><span>${esc(M[id].hint||'')}</span></button>`;
    return `<p class="cs-sheet-text">Ile podpowiedzi chcesz w trakcie treningu? Zawsze możesz to zmienić.</p>
      <div class="cg-modes" role="group" aria-label="Prowadzenie">${modeBtn('guide')}${modeBtn('key')}${modeBtn('self')}</div>
      <details class="cg-more"${s.chosen&&s.mode!=='guide'?' open':''}><summary>Więcej ustawień</summary>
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
          if(cue&&at>=0){const p=at+'<div class="cs-tech">'.length;html=html.slice(0,p)+cgTechBlock(cue)+html.slice(p);}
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

  Object.assign(window,{cgSettings,cgSetMode,cgToggle,cgLoad,cgPrefetch,cgPrepDue,cgPrepNeeded,cgTimesDone,cgReady,cgSkipPrepStep,cgRepeat,cgRepeatVoiceCmd,cgVoiceSource,cgMoveLine,CG_DEFAULTS,CG_HONEST});
})();
