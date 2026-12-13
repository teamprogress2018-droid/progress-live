/* Progress Strength AI — etap 9: komunikaty głosowe o progresji (przez ISTNIEJĄCY Progress Voice: pvEmit/pvEnqueue).
   Zasady z briefu:
   - Tylko fakty z danych: plan trenera na dziś vs rzeczywisty wynik ostatniego treningu tego ćwiczenia.
   - „Trener zatwierdził zwiększenie ciężaru.” WYŁĄCZNIE, gdy trener naprawdę zatwierdził zmianę w panelu
     („Ustaw w planie” / „Zmień” → cpApplyPlanKg zapisuje w ćwiczeniu planu kgOk {to, from, at}) i dzisiejszy plan to ten ciężar.
   - Żadnej oceny techniki. Po zgłoszeniu bólu (w tym treningu albo przy tym ćwiczeniu w 14 dniach — progressSafety) nic o progresji.
   - Nowe zdania są w PV_PROGRESS — nagrania głosem trenera powstają dopiero po akceptacji kosztów (build_voice_pack.js je zbiera);
     do tego czasu głos trenera je pomija (Progress Voice nie czyta krótkich komunikatów syntezą), a głos telefonu je czyta.
   - Działa tylko u klientów w pilotażu (client.psaPilot === true, etap 10); trener wyłącza: client.progressVoice = 'off'. */
(function(){
  'use strict';
  const DAY=864e5,MAX_AGE_DAYS=28;
  const PV_PROGRESS={
    same:'Dzisiaj pozostajemy przy ostatnim obciążeniu.',
    approved:'Trener zatwierdził zwiększenie ciężaru.',
    planUp:'Dzisiaj ciężar jest wyższy niż ostatnio, zgodnie z planem trenera.',
    control:'Dzisiaj skupimy się na kontrolowanym ruchu.',
    allRepsF:'W ostatnim treningu wykonałaś wszystkie zaplanowane powtórzenia.',
    allRepsM:'W ostatnim treningu wykonałeś wszystkie zaplanowane powtórzenia.',
    allRepsN:'W ostatnim treningu wszystkie zaplanowane powtórzenia zostały wykonane.',
    canLower:'Możesz zmniejszyć ciężar, jeżeli obecny jest zbyt wymagający.',
    deload:'W tym tygodniu trenujemy lżej, zgodnie z ustaleniem trenera.'
  };
  const num=v=>{const x=parseFloat(String(v==null?'':v).replace(',','.'));return Number.isFinite(x)?x:null;};
  const key=n=>typeof exerciseNameKey==='function'?exerciseNameKey(n):String(n||'').trim().toLowerCase();
  const nowOf=()=>Number(window.PS_NOW)||Date.now();
  const clientOf=()=>(window.CL||[]).find(c=>c&&c.id===window._clientId)||null;
  function gender(c){
    if(typeof chGender==='function'){try{return chGender();}catch(e){}}
    const g=String(c&&(c.gender||c.sex)||'').toLowerCase();
    return /^(k|f|female|kobieta|w)/.test(g)?'f':/^(m|male|mężczyzna|mezczyzna)/.test(g)?'m':'';
  }
  function enabled(c){
    if(!c||c.psaPilot!==true||c.progressVoice==='off')return false;
    const s=typeof pvSettings==='function'?pvSettings():{};
    return s.enabled!==false&&s.info!==false&&!['minimal','countdown'].includes(s.freq);
  }
  function painNow(cw,ex){
    if(typeof pvPainActive==='function'&&pvPainActive())return true;
    if((cw.issues||[]).some(x=>x&&(x.area||x.level||x.pain)))return true;
    try{if(typeof progressSafety==='function'&&progressSafety(window._clientId,{name:ex.plannedName||ex.name,exerciseId:ex.exerciseId||''}).pain)return true;}catch(e){}
    return false;
  }
  /** Dzisiejszy ciężar z planu trenera (pierwsza niezrobiona seria robocza; wartość planu, nie wpisana poprawka). */
  function plannedKg(ex){
    const s=(ex.sets||[]).find(x=>x&&x.kind!=='warmup'&&!x.done)||(ex.sets||[]).find(x=>x&&x.kind!=='warmup');
    if(!s)return null;
    return num(s._orig&&s._orig.kg!=null?s._orig.kg:s.kg);
  }
  /** Ostatni zapisany trening tego ćwiczenia (bez bieżącej sesji, bez lżejszych dni — owinięty exerciseLoadHistory). */
  function lastEntry(cw,ex){
    if(typeof exerciseLoadHistory!=='function')return null;
    const list=exerciseLoadHistory(window._clientId,ex.plannedName||ex.name,[],{limit:4,exerciseId:ex.exerciseId||''})||[];
    const h=list.find(x=>x&&x.sessionId!==cw.sessionId&&(x.workSets||[]).length);
    if(!h)return null;
    const age=(nowOf()-Date.parse(String(h.date).slice(0,10)+'T12:00:00'))/DAY;
    return age>=0&&age<=MAX_AGE_DAYS?h:null;
  }
  /** Wszystkie zaplanowane serie i powtórzenia z planu TAMTEGO treningu (planSnapshot) wykonane. */
  function allPlannedDone(h){
    const s=(window.SE||[]).find(x=>x&&x.id===h.sessionId);
    const p=s&&s.planSnapshot&&(s.planSnapshot.exercises||[]).find(e=>e&&key(e.name)===key(h.plannedName||h.name));
    if(!p)return false;
    const sets=Array.isArray(p.sets)?p.sets.filter(x=>x&&x.kind!=='warmup').length:num(p.sets);
    const repsRaw=Array.isArray(p.sets)?(p.sets.find(x=>x&&x.kind!=='warmup')||{}).reps:p.reps;
    const m=String(repsRaw==null?'':repsRaw).match(/\d+/);const min=m?Number(m[0]):null;
    if(!sets||!min)return false;
    const work=(h.workSets||[]).filter(x=>x&&x.done!==false);
    return work.length>=sets&&work.slice(0,sets).every(x=>(num(x.reps)||0)>=min);
  }
  /** Prawdziwe zatwierdzenie trenera: kgOk w ćwiczeniu planu, ten sam ciężar co dziś, zatwierdzone po ostatnim treningu. */
  function approvedUp(cw,ex,kg,lastDate){
    const plan=(window.PL||[]).find(p=>p&&p.id===cw.planId);
    const day=plan&&(plan.days||[])[cw.dayIdx];
    const raw=day&&(day.exercises||[]).find(e=>e&&typeof e==='object'&&key(e.name)===key(ex.plannedName||ex.name));
    const ok=raw&&raw.kgOk;
    if(!ok||num(ok.to)==null||Math.abs(num(ok.to)-kg)>0.001)return false;
    return !lastDate||String(ok.at||'')>=String(lastDate).slice(0,10);
  }
  /** Zdania o progresji dla ćwiczenia (maks. 2) — sama logika, bez mówienia (testowalna). */
  function progressLines(cw,idx){
    const c=clientOf();const ex=cw&&(cw.exercises||[])[idx];
    if(!c||!ex||!enabled(c)||ex.skipped||ex.swappedFrom||ex.swapSource)return [];
    if(painNow(cw,ex))return [];
    if(typeof exLoadUnit==='function'&&typeof isWeightLoadUnit==='function'&&!isWeightLoadUnit(exLoadUnit(ex)))return [];
    const h=lastEntry(cw,ex);if(!h)return [];
    const out=[];
    if(allPlannedDone(h)){const g=gender(c);out.push(g==='f'?PV_PROGRESS.allRepsF:g==='m'?PV_PROGRESS.allRepsM:PV_PROGRESS.allRepsN);}
    const kg=plannedKg(ex);
    const lastKg=Math.max(...(h.workSets||[]).map(x=>num(x.kg)).filter(x=>x!=null),-Infinity);
    if(kg!=null&&kg>0&&Number.isFinite(lastKg)&&lastKg>0){
      if(Math.abs(kg-lastKg)<=0.001)out.push(PV_PROGRESS.same);
      else if(kg>lastKg)out.push(approvedUp(cw,ex,kg,h.date)?PV_PROGRESS.approved:PV_PROGRESS.planUp);
      else out.push(PV_PROGRESS.control);
    }
    return out.slice(0,2);
  }
  function sayLines(cw,idx){
    const lines=progressLines(cw,idx);
    if(lines.length&&typeof pvEnqueue==='function')pvEnqueue({text:lines.join(' '),prio:58,ttl:12000,kind:'progress',key:'prog:'+idx});
  }
  function onWorkoutStart(){
    const cw=window._cw,c=clientOf();if(!cw||!enabled(c)||typeof pvEnqueue!=='function')return;
    const v=cw.variant;
    if(v&&v.kind==='easy'&&v.deload)pvEnqueue({text:PV_PROGRESS.deload,prio:59,ttl:12000,kind:'progress',key:'prog:deload'});
    else if(v&&v.kind==='easy')pvEnqueue({text:PV_PROGRESS.control,prio:59,ttl:12000,kind:'progress',key:'prog:easy'});
  }
  /** „Bardzo ciężko” po ćwiczeniu (etap 3) → jedno zdanie o możliwości zmniejszenia ciężaru (raz w treningu). */
  function onEffort(val){
    const c=clientOf(),cw=window._cw;if(val!=='hard'||!cw||!enabled(c)||typeof pvEnqueue!=='function')return;
    if(typeof pvPainActive==='function'&&pvPainActive())return;
    pvEnqueue({text:PV_PROGRESS.canLower,prio:57,ttl:8000,kind:'progress',key:'prog:lower'});
  }
  function wrap(){
    const orig=window.pvEmit;
    if(typeof orig==='function'&&!orig._psv){
      const w=function(ev,data){
        const r=orig.apply(this,arguments);
        try{
          if(ev==='EXERCISE_START'&&data&&data.exIdx!=null&&window._cw)sayLines(window._cw,data.exIdx);
          else if(ev==='WORKOUT_START')onWorkoutStart();
        }catch(e){}
        return r;
      };
      w._psv=true;Object.keys(orig).forEach(k=>{if(!(k in w))w[k]=orig[k];});window.pvEmit=w;
    }
    const origEff=window.cgsSetEffort;
    if(typeof origEff==='function'&&!origEff._psv){
      const w=function(idx,val){const r=origEff.apply(this,arguments);try{const ex=window._cw&&window._cw.exercises[idx];if(ex&&ex.effort==='hard')onEffort('hard');}catch(e){}return r;};
      w._psv=true;window.cgsSetEffort=w;
    }
  }
  /* ---------- Trener: pilotaż Strength AI w „Progres ćwiczeń — decyzje” (etap 10) ----------
     client.psaPilot === true  → u klienta działa pytanie „Jak było?” (wygląd Prosty) i głos o progresji;
     client.askRir === true    → wygląd Prosty: po ostatniej serii ćwiczenia pytanie o zapas powtórzeń (0–4+);
     client.progressVoice==='off' → głos o progresji wyłączony także w pilotażu. Panele trenera działają u wszystkich. */
  function toggleHTML(clientId){
    const c=(window.CL||[]).find(x=>x&&x.id===clientId);if(!c)return '';
    const esc=x=>typeof escHtml==='function'?escHtml(x):String(x==null?'':x);
    const pilot=c.psaPilot===true,ask=c.askRir===true,voice=c.progressVoice!=='off';
    const btn=(act,on,label)=>`<button type="button" class="btn btn-sm ${on?'btn-primary':'btn-ghost'}" data-act="${act}" data-act-stop-prop data-cid="${esc(clientId)}" aria-pressed="${on}">${label}: ${on?'włączony':'wyłączony'}</button>`;
    return `<div class="cp-pvx" data-pvx-panel data-psa-pilot="${pilot}">
      ${btn('psa-pilot',pilot,'Pilotaż Strength AI u tego klienta')}
      <span class="cp-ps-desc">W pilotażu klient dostaje pytanie „Jak było?” po ćwiczeniu (wygląd Prosty) i głos o progresji. Twoje panele (decyzje, objętość, zmęczenie, lżejszy tydzień) działają u wszystkich klientów.</span>
      ${btn('psa-askrir',ask,'Pytaj o zapas po ostatniej serii')}
      <span class="cp-ps-desc">Wygląd Prosty: po ostatniej serii ćwiczenia klient wybiera, ile powtórzeń mógł jeszcze zrobić (0–4+). Bez tego u początkujących silnik mówi tylko „Obserwuj” i nie proponuje ciężaru.</span>
      ${pilot?btn('pvx-toggle',voice,'Głos o progresji w treningu')+`<span class="cp-ps-desc">Na początku ćwiczenia asystent mówi krótko, co się zmieniło względem ostatniego treningu. „Trener zatwierdził zwiększenie ciężaru” pada tylko po Twoim „Ustaw w planie” / „Zmień”. Po zgłoszeniu bólu — nic o progresji.</span>`:''}
    </div>`;
  }
  async function toggle(cid,field,onVal){
    const c=(window.CL||[]).find(x=>x&&x.id===cid);if(!c)return;
    const had=Object.prototype.hasOwnProperty.call(c,field),prev=c[field];
    const isOn=field==='progressVoice'?c.progressVoice!=='off':c[field]===true;
    if(field==='progressVoice'){if(isOn)c.progressVoice='off';else delete c.progressVoice;}
    else{if(isOn)delete c[field];else c[field]=onVal;}
    let ok=false;try{ok=typeof persistById==='function'?!!(await persistById('clients',c)):false;}catch(e){ok=false;}
    if(!ok){if(had)c[field]=prev;else delete c[field];if(typeof notify==='function')notify('Nie udało się zapisać — sprawdź połączenie');return;}
    const panel=document.querySelector('.cp-pd-panel');
    if(panel&&typeof window.cpProgressDecisionsHtml==='function'){const t=document.createElement('div');t.innerHTML=window.cpProgressDecisionsHtml(cid);if(t.firstElementChild)panel.replaceWith(t.firstElementChild);}
  }
  if(typeof uiAction==='function'){
    uiAction('pvx-toggle',d=>toggle(d.cid,'progressVoice'));
    uiAction('psa-pilot',d=>toggle(d.cid,'psaPilot',true));
    uiAction('psa-askrir',d=>toggle(d.cid,'askRir',true));
  }
  wrap();
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',wrap);
  Object.assign(window,{PV_PROGRESS,progressVoiceLines:progressLines,progressVoiceToggleHTML:toggleHTML});
})();
