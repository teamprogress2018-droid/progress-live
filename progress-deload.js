/* Progress Strength AI — etap 8 (ładowany po progress-decisions.js, przed express.js): lżejszy tydzień (deload) — sugestia dla trenera, wdrożenie tylko przyciskiem trenera.
   - Sugestia, gdy co najmniej 3 NIEZALEŻNE sygnały zmęczenia z etapu 7 (progressFatigueSignals) występują naraz.
   - Trener wybiera: ciężar −%, limit serii, większy zapas (RIR), termin; dodatkowo informacja dla klienta
     (dodatkowy dzień odpoczynku / mniej treningów w tym tygodniu). Zapis: client.deload {from,to,load,sets,rir,rest,freq,note,reasons,by,at}
     przez persistById('clients') — bez zmian reguł. Odwołanie: client.deload = null (wpis w client.deloadHistory, ostatnie 5).
   - Aplikacja klienta w terminie stosuje ten sam lżejszy wariant co „Mam dziś mniej energii” (express.js xpApplyEasy,
     wariant kind 'easy' — NIE jest bazą progresji ani regresem). Plan trenera i historia treningów się nie zmieniają.
   - Trening Live z trenerem nie jest zmieniany automatycznie (trener widzi lżejszy tydzień w panelu). */
(function(){
  'use strict';
  const DAY=864e5,MIN_SIGNALS=3;
  const DL_LOAD=[0,5,10,15,20],DL_SETS=[0,2,3],DL_RIR=[0,1,2],DL_DAYS=[7,10,14];
  const esc=x=>typeof escHtml==='function'?escHtml(x):String(x==null?'':x).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const nowOf=()=>Number(window.PS_NOW)||Date.now();
  const ymd=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
  const addDays=(s,n)=>ymd(Date.parse(s+'T12:00:00')+n*DAY);
  const fmtD=d=>{const m=String(d||'').match(/^\d{4}-(\d\d)-(\d\d)/);return m?m[2]+'.'+m[1]:String(d||'');};
  const clientOf=cid=>(window.CL||[]).find(c=>c&&c.id===cid)||null;
  const isYmd=s=>/^\d{4}-\d\d-\d\d$/.test(String(s||''))&&!isNaN(Date.parse(s+'T12:00:00'));

  /** Poprawny zapis lżejszego tygodnia albo null (stare/błędne dane nie zmieniają treningu). */
  function deloadOf(c){
    const d=c&&c.deload;
    if(!d||typeof d!=='object'||!isYmd(d.from)||!isYmd(d.to)||d.to<d.from)return null;
    const load=DL_LOAD.includes(Number(d.load))?Number(d.load):0,sets=DL_SETS.includes(Number(d.sets))?Number(d.sets):0,rir=DL_RIR.includes(Number(d.rir))?Number(d.rir):0;
    if(!load&&!sets&&!rir&&!d.rest&&!d.freq)return null;
    return {from:d.from,to:d.to,load,sets,rir,rest:!!d.rest,freq:!!d.freq,note:String(d.note||'').slice(0,200),reasons:Array.isArray(d.reasons)?d.reasons.slice(0,8):[],at:d.at||''};
  }
  /** 'planned' | 'active' | 'ended' | '' dla dnia (YYYY-MM-DD). */
  function deloadState(c,day){
    const d=deloadOf(c);if(!d)return '';
    const t=day||ymd(nowOf());
    return t<d.from?'planned':t>d.to?'ended':'active';
  }
  function paramsText(d){
    const p=[];
    if(d.load)p.push('ciężar −'+d.load+'%');
    if(d.sets)p.push('maks. '+d.sets+' '+(d.sets<5?'serie':'serii')+' na ćwiczenie');
    if(d.rir)p.push('o '+d.rir+' powt. więcej w zapasie');
    if(d.rest)p.push('dodatkowy dzień odpoczynku');
    if(d.freq)p.push('mniej treningów w tym tygodniu');
    return p.join(', ');
  }
  const SIG_LABEL={reps:'mniej powtórzeń przy tym samym ciężarze',effort:'ćwiczenia częściej bardzo ciężkie',partial:'nieukończone serie',readiness:'gorsze samopoczucie w ankietach',volume:'nagły wzrost liczby serii',pain:'zgłoszenia bólu'};

  /** Czy zasugerować lżejszy tydzień: ≥3 sygnały, brak zaplanowanego/trwającego, brak zakończonego w ostatnich 14 dniach, nie odrzucone dla tego zestawu sygnałów. */
  function deloadSuggestion(clientId){
    const c=clientOf(clientId);
    const f=typeof progressFatigueSignals==='function'?progressFatigueSignals(clientId):{enough:false,signals:[]};
    const ids=(f.signals||[]).map(s=>s.id).sort();
    const out={suggest:false,ids,signals:f.signals||[],key:ids.join(',')};
    if(!f.enough||ids.length<MIN_SIGNALS)return out;
    const st=deloadState(c);if(st==='planned'||st==='active')return out;
    const today=ymd(nowOf());
    const last=(c&&Array.isArray(c.deloadHistory)?c.deloadHistory:[]).filter(h=>h&&isYmd(h.to)&&!h.cancelled).map(h=>h.to).sort().pop();
    if(st==='ended'||last){const end=st==='ended'?deloadOf(c).to:last;if(Date.parse(today+'T12:00:00')-Date.parse(end+'T12:00:00')<14*DAY)return out;}
    if(c&&c.deloadDismiss&&c.deloadDismiss.key===out.key)return out;
    out.suggest=true;return out;
  }

  /* ---------- Trener: blok w „Progres ćwiczeń — decyzje” ---------- */
  function sel(name,val,opts,label){
    return `<label class="dl-field"><span>${esc(label)}</span><select data-dl-f="${name}">${opts.map(([v,t])=>`<option value="${v}"${String(v)===String(val)?' selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
  }
  function formHTML(clientId,sug){
    const st=window._dlEdit;
    const v=st&&st.clientId===clientId&&st.v?st.v:{from:addDays(ymd(nowOf()),1),days:7,load:10,sets:2,rir:1,rest:false,freq:false,note:''};
    return `<div class="dl-form" data-dl-form>
      <p class="dl-sub">Ustawiasz lżejszy tydzień w aplikacji klienta. Plan i historia zostają bez zmian; w tym terminie każdy trening klienta w aplikacji startuje w lżejszej wersji (jak „Mam dziś mniej energii”) i nie jest liczony do progresji.</p>
      <div class="dl-grid">
        <label class="dl-field"><span>Od</span><input type="date" data-dl-f="from" value="${esc(v.from)}"></label>
        ${sel('days',v.days,DL_DAYS.map(d=>[d,d+' dni']),'Długość')}
        ${sel('load',v.load,DL_LOAD.map(x=>[x,x?'−'+x+'%':'bez zmiany']),'Ciężar')}
        ${sel('sets',v.sets,[[0,'bez zmiany'],[3,'maks. 3'],[2,'maks. 2']],'Serie na ćwiczenie')}
        ${sel('rir',v.rir,DL_RIR.map(x=>[x,x?'+'+x+' powt.':'bez zmiany']),'Zapas powtórzeń')}
      </div>
      <label class="dl-check"><input type="checkbox" data-dl-f="rest"${v.rest?' checked':''}> Dodatkowy dzień odpoczynku (informacja dla klienta)</label>
      <label class="dl-check"><input type="checkbox" data-dl-f="freq"${v.freq?' checked':''}> Mniej treningów w tym tygodniu (informacja dla klienta; zmień kalendarz sam)</label>
      <label class="dl-field dl-wide"><span>Zdanie dla klienta (opcjonalnie)</span><input type="text" maxlength="200" data-dl-f="note" value="${esc(v.note)}" placeholder="np. Ten tydzień lżej — wracamy mocniej."></label>
      <button type="button" class="btn btn-primary btn-sm" data-act="dl-save" data-act-stop-prop data-cid="${esc(clientId)}" data-key="${esc(sug.key)}">Ustaw lżejszy tydzień</button>
      <button type="button" class="btn btn-ghost btn-sm" data-act="dl-cancel-edit" data-act-stop-prop data-cid="${esc(clientId)}">Anuluj</button>
    </div>`;
  }
  function deloadHTML(clientId){
    const c=clientOf(clientId);if(!c)return '';
    const editing=window._dlEdit&&window._dlEdit.clientId===clientId;
    const st=deloadState(c),d=deloadOf(c);
    const sug=deloadSuggestion(clientId);
    if((st==='planned'||st==='active')&&!editing){
      return `<div class="cp-dl is-set" data-dl-panel data-dl-state="${st}">
        <b>${st==='active'?'Trwa lżejszy tydzień':'Zaplanowany lżejszy tydzień'}</b> <span class="dl-sub">${fmtD(d.from)}–${fmtD(d.to)}</span>
        <div class="dl-sub">${esc(paramsText(d))}${d.note?' · „'+esc(d.note)+'”':''}</div>
        <div class="dl-sub">Klient widzi to na „Dzisiaj”; treningi w aplikacji startują w lżejszej wersji. Trening Live z Tobą — bez automatycznych zmian.</div>
        <button type="button" class="btn btn-ghost btn-sm" data-act="dl-stop" data-act-stop-prop data-cid="${esc(clientId)}">${st==='active'?'Zakończ wcześniej':'Odwołaj'}</button>
      </div>`;
    }
    if(editing)return `<div class="cp-dl" data-dl-panel data-dl-state="edit"><b>Lżejszy tydzień</b>${sug.ids.length?`<div class="dl-sub">Sygnały: ${esc(sug.ids.map(i=>SIG_LABEL[i]||i).join('; '))}</div>`:''}${formHTML(clientId,sug)}</div>`;
    if(sug.suggest){
      return `<div class="cp-dl is-suggest" data-dl-panel data-dl-state="suggest">
        <b>Rozważ lżejszy tydzień</b>
        <div class="dl-sub">${sug.ids.length} niezależne sygnały naraz: ${esc(sug.ids.map(i=>SIG_LABEL[i]||i).join('; '))}.</div>
        <div class="dl-sub">Możliwości: mniej serii, mniejszy ciężar, większy zapas powtórzeń, rzadsze treningi albo dodatkowy odpoczynek. To propozycja — nic nie zmienia się bez Twojej decyzji.${sug.ids.includes('pain')?' Przy zgłoszeniach bólu najpierw porozmawiaj z klientem.':''}</div>
        <button type="button" class="btn btn-primary btn-sm" data-act="dl-new" data-act-stop-prop data-cid="${esc(clientId)}">Zaplanuj lżejszy tydzień</button>
        <button type="button" class="btn btn-ghost btn-sm" data-act="dl-dismiss" data-act-stop-prop data-cid="${esc(clientId)}" data-key="${esc(sug.key)}">Nie teraz</button>
      </div>`;
    }
    return `<div class="cp-dl is-quiet" data-dl-panel data-dl-state="none"><button type="button" class="btn btn-ghost btn-sm" data-act="dl-new" data-act-stop-prop data-cid="${esc(clientId)}">Zaplanuj lżejszy tydzień</button></div>`;
  }

  function rerender(cid){
    const panel=document.querySelector('.cp-pd-panel');
    if(panel&&typeof window.cpProgressDecisionsHtml==='function'){const t=document.createElement('div');t.innerHTML=window.cpProgressDecisionsHtml(cid);if(t.firstElementChild)panel.replaceWith(t.firstElementChild);}
  }
  async function saveClient(c,mut,okMsg){
    const keep={deload:c.deload,deloadHistory:c.deloadHistory,deloadDismiss:c.deloadDismiss};
    mut(c);
    let ok=false;try{ok=typeof persistById==='function'?!!(await persistById('clients',c)):false;}catch(e){ok=false;}
    if(!ok){Object.assign(c,keep);if(typeof notify==='function')notify('Nie udało się zapisać — sprawdź połączenie');return false;}
    if(okMsg&&typeof notify==='function')notify(okMsg);
    return true;
  }
  function readForm(){
    const v={};
    document.querySelectorAll('[data-dl-form] [data-dl-f]').forEach(el=>{const k=el.getAttribute('data-dl-f');v[k]=el.type==='checkbox'?el.checked:el.value;});
    return {from:String(v.from||''),days:Number(v.days)||7,load:Number(v.load)||0,sets:Number(v.sets)||0,rir:Number(v.rir)||0,rest:!!v.rest,freq:!!v.freq,note:String(v.note||'').trim().slice(0,200)};
  }
  async function deloadSave(cid,key){
    const c=clientOf(cid);if(!c)return;
    const v=readForm();
    const today=ymd(nowOf());
    if(!isYmd(v.from)||v.from<today){if(typeof notify==='function')notify('Wybierz datę od dziś');return;}
    if(!DL_DAYS.includes(v.days)||!DL_LOAD.includes(v.load)||!DL_SETS.includes(v.sets)||!DL_RIR.includes(v.rir)){if(typeof notify==='function')notify('Sprawdź ustawienia');return;}
    if(!v.load&&!v.sets&&!v.rir&&!v.rest&&!v.freq){if(typeof notify==='function')notify('Wybierz co najmniej jedną zmianę');return;}
    const ids=String(key||'').split(',').filter(Boolean);
    const rec={from:v.from,to:addDays(v.from,v.days-1),load:v.load,sets:v.sets,rir:v.rir,rest:v.rest,freq:v.freq,note:v.note,reasons:ids,by:window._uid||'',at:new Date().toISOString()};
    const ok=await saveClient(c,x=>{x.deload=rec;},'Ustawiono lżejszy tydzień '+fmtD(rec.from)+'–'+fmtD(rec.to));
    if(ok){window._dlEdit=null;rerender(cid);}
  }
  async function deloadStop(cid){
    const c=clientOf(cid);if(!c)return;
    const d=deloadOf(c);if(!d)return;
    const today=ymd(nowOf());
    const st=deloadState(c);
    const entry=Object.assign({},d,st==='active'?{to:addDays(today,-1)<d.from?d.from:addDays(today,-1),endedEarly:true}:{cancelled:true},{stoppedAt:new Date().toISOString()});
    const ok=await saveClient(c,x=>{x.deload=null;x.deloadHistory=[entry].concat(Array.isArray(x.deloadHistory)?x.deloadHistory:[]).slice(0,5);},st==='active'?'Lżejszy tydzień zakończony':'Odwołano lżejszy tydzień');
    if(ok)rerender(cid);
  }
  if(typeof uiAction==='function'){
    uiAction('dl-new',d=>{window._dlEdit={clientId:d.cid,v:{from:addDays(ymd(nowOf()),1),days:7,load:10,sets:2,rir:1,rest:false,freq:false,note:''}};rerender(d.cid);});
    uiAction('dl-cancel-edit',d=>{window._dlEdit=null;rerender(d.cid);});
    uiAction('dl-save',d=>deloadSave(d.cid,d.key));
    uiAction('dl-stop',d=>deloadStop(d.cid));
    uiAction('dl-dismiss',async d=>{const c=clientOf(d.cid);if(!c)return;if(await saveClient(c,x=>{x.deloadDismiss={key:String(d.key||''),at:new Date().toISOString()};},'Ukryto propozycję — wróci, gdy zmienią się sygnały'))rerender(d.cid);});
  }

  /* ---------- Klient: lżejsza wersja treningu w terminie (ten sam mechanizm co „Mam dziś mniej energii”) ---------- */
  function applyToWorkout(cw){
    if(!cw||cw.variant||cw.began)return false;
    const c=typeof clientById==='function'?clientById(window._clientId):clientOf(window._clientId);
    if(deloadState(c)!=='active')return false;
    const d=deloadOf(c);
    if(!d.load&&!d.sets&&!d.rir)return false;
    if(typeof window.xpApplyEasy!=='function')return false;
    return window.xpApplyEasy(cw,{load:d.load,sets:d.sets,rir:d.rir},{label:'Lżejszy tydzień od trenera',note:'Lżejszy tydzień',deload:{from:d.from,to:d.to}});
  }
  function wrapClient(){
    const orig=window.xpApplyPending;
    if(typeof orig==='function'&&!orig._dl){
      const w=function(cw){const r=orig.apply(this,arguments);if(cw&&!cw.variant)return applyToWorkout(cw)||r;return r;};
      w._dl=true;window.xpApplyPending=w;
    }
    const origToday=window.xpTodayHTML;
    if(typeof origToday==='function'&&!origToday._dl){
      const w=function(c){
        const base=origToday.apply(this,arguments)||'';
        if(!window._clientAppMode&&!document.body.classList.contains('client-app-mode'))return base;
        const st=deloadState(c);if(st!=='active')return base;
        const d=deloadOf(c);
        return `<div class="cs-dl-today" data-dl-today role="note"><b>Ten tydzień lżej — ustalił trener</b><span>${esc(paramsText(d))} · do ${fmtD(d.to)}${d.note?'<br>„'+esc(d.note)+'”':''}</span></div>`+base;
      };
      w._dl=true;window.xpTodayHTML=w;
    }
  }
  // Ładowany przed express.js (kolejność skryptów) — owijamy po wczytaniu całej strony; wrapClient jest idempotentny.
  wrapClient();
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',wrapClient);

  Object.assign(window,{progressDeloadHTML:deloadHTML,progressDeloadSuggestion:deloadSuggestion,progressDeloadOf:deloadOf,progressDeloadState:deloadState,progressDeloadApply:applyToWorkout});
})();
