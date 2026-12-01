/* Progress Clean 2.0 — ekran „Dzisiaj”, wariant B „Personalny” (gałąź dzisiaj-wariant-b).
 * Osobiste centrum dnia klienta, złożone z istniejących modułów:
 *   powitanie + data → karta treningu (csTodayCardHTML, ekspres, gotowość) → wiadomość od trenera (MSGS)
 *   → zadania na dziś (TASKS: nawyki, wyzwania, zadania, treningi domowe) → spotkanie (comms)
 *   → regularność w jednej linii → pierwsze kroki (nowy klient) → plan żywienia → pakiet na dole.
 * Puste sekcje się nie pokazują. Dzień odpoczynku z planu nie jest pokazywany jako zaległość.
 * Zapisy idą istniejącymi ścieżkami: clientToggleTask (tasks), pushClientMsg (messages), cpgMeasureSave (metricEntries),
 * ppSave (progressPhotos), cvSend (film) — bez zmian reguł Firestore. */
(function(){
  'use strict';
  const esc=s=>typeof csEsc==='function'?csEsc(s):String(s==null?'':s).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const ico=(n,s)=>typeof csIcon==='function'?csIcon(n,s):'';
  const capClient=()=>{const id=window._clientId||window.capClientId;return (window.CL||[]).find(x=>x&&x.id===id)||null;};
  const ymd=()=>typeof csToday==='function'?csToday():(typeof todayYmd==='function'?todayYmd():new Date().toISOString().slice(0,10));
  const NEED_BTN={measure:'Dodaj pomiar',photo:'Dodaj zdjęcie',video:'Wyślij film',answer:'Odpowiedz'};
  const NEED_SUB={measure:'Wpisz pomiar',photo:'Dodaj zdjęcie sylwetki',video:'Nagraj krótki film',answer:'Odpowiedz trenerowi'};

  function csTodayDateLabel(d){
    const x=new Date((d||ymd())+'T12:00:00');
    return x.toLocaleDateString('pl-PL',{weekday:'long',day:'numeric',month:'long'});
  }

  /* ── Wiadomość od trenera (Progress Coach Message) ── */
  function trainerName(){
    const S=window.SETTINGS||{};
    return (typeof getTrainerName==='function'?getTrainerName(''):'')||(S.contact&&S.contact.name)||(S.profile&&S.profile.name)||'Twój trener';
  }
  function coachKind(m){
    const k=typeof normalizeMsgKind==='function'?normalizeMsgKind(m):String(m&&m.kind||'direct');
    return k==='broadcast'?'group':k==='system'?'auto':'personal';
  }
  /** Nieprzeczytane wiadomości od trenera (najstarsza → najnowsza). */
  function csCoachUnread(c){
    if(!c)return [];
    const all=((window.MSGS||(typeof MSGS!=='undefined'?MSGS:{}))[c.id]||[]).filter(m=>m&&m.out===true);
    const last=typeof clientGetTrainerLastRead==='function'?clientGetTrainerLastRead(c.id):'';
    return all.filter(m=>!last||String(m.createdAt||'')>last).sort((a,b)=>String(a.createdAt||'').localeCompare(String(b.createdAt||'')));
  }
  function csCoachMsgHTML(c){
    if(typeof csChatVisible==='function'&&!csChatVisible())return '';
    const st=window._csCoach||{};
    const unread=csCoachUnread(c);
    if(st.sentAt&&Date.now()-st.sentAt<120000&&!unread.length){
      return `<section class="cs-card cs-coach is-sent" data-cs-coach role="status"><p class="cs-coach-sent">${ico('check',20)} Odpowiedź wysłana — ${esc(trainerName())} zobaczy ją w czacie.</p></section>`;
    }
    if(!unread.length)return '';
    // Najważniejsza: najnowsza osobista, potem grupowa, na końcu automatyczna.
    const pick=['personal','group','auto'].map(k=>unread.filter(m=>coachKind(m)===k).pop()).find(Boolean)||unread[unread.length-1];
    // Pochwała po treningu ma własną kartę (praise.js) — nie dublujemy jej.
    if(pick.praiseFor&&typeof praiseTodayCardHTML==='function'&&praiseTodayCardHTML(c))return '';
    const kind=coachKind(pick);
    const txt=typeof msgDisplayText==='function'?msgDisplayText(pick):String(pick.text||'');
    const film=/\[film:/.test(String(pick.text||''));
    const label=kind==='personal'?'Od trenera':kind==='group'?'Do Twojej grupy':'Wiadomość automatyczna';
    const when=pick.createdAt?new Date(pick.createdAt).toLocaleString('pl-PL',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'';
    const more=unread.length-1;
    const canReply=kind!=='auto';
    const reply=st.open?`<div class="cs-coach-reply"><label class="sr-only" for="cs-coach-reply">Twoja odpowiedź</label>
        <textarea id="cs-coach-reply" rows="2" maxlength="2000" placeholder="Napisz odpowiedź…">${esc(st.draft||'')}</textarea>
        ${st.error?`<p class="cs-field-err" role="alert">${esc(st.error)}</p>`:''}
        <div class="cs-coach-acts"><button type="button" class="cs-btn cs-btn-secondary" data-cs-coach-cancel>Anuluj</button><button type="button" class="cs-btn cs-btn-primary" data-cs-coach-send${st.sending?' disabled':''}>${st.sending?'Wysyłanie…':'Wyślij'}</button></div></div>`
      :`<div class="cs-coach-acts">${canReply?`<button type="button" class="cs-btn cs-btn-secondary" data-cs-coach-open>${ico('chat',18)}Odpowiedz</button>`:''}
        <button type="button" class="cs-btn cs-btn-ghost" data-cs-coach-chat>${more>0?'Czat (+'+more+')':'Czat'}</button></div>`;
    return `<section class="cs-card cs-coach" data-cs-coach data-kind="${kind}" aria-labelledby="cs-coach-h">
      <div class="cs-coach-head"><span class="cs-coach-av" aria-hidden="true">${esc(trainerName().charAt(0).toUpperCase())}</span>
        <div class="cs-coach-meta"><h2 class="cs-coach-h" id="cs-coach-h"><span class="cs-coach-new">Nowa</span> ${esc(label)}</h2><p class="cs-coach-from">${esc(kind==='auto'?'Progress Live':trainerName())}${when?' · '+esc(when):''}</p></div>
        <button type="button" class="cs-icon-btn cs-coach-x" data-cs-coach-read aria-label="Oznacz jako przeczytane">${ico('check',20)}</button></div>
      <p class="cs-coach-text">${esc(txt)}</p>
      ${film?`<p class="cs-coach-att">${ico('play',16)} Film w wiadomości — obejrzysz w czacie</p>`:''}
      ${reply}
    </section>`;
  }
  async function csCoachSend(){
    const c=capClient();
    const st=window._csCoach||(window._csCoach={});
    const el=document.getElementById('cs-coach-reply');
    const text=String(el?el.value:st.draft||'').trim();
    st.draft=el?el.value:st.draft;
    if(!text){st.error='Wpisz odpowiedź.';rerender();return;}
    if(st.sending)return;
    st.sending=true;st.error='';rerender();
    let ok=false;
    try{ok=typeof pushClientMsg==='function'?!!(await pushClientMsg(text)):false;}catch(e){ok=false;}
    st.sending=false;
    if(!ok){st.error='Nie udało się wysłać. Tekst został — spróbuj ponownie.';rerender();return;}
    const cid=(c&&c.id)||window._clientId;
    if(typeof clientMarkTrainerMsgsRead==='function')clientMarkTrainerMsgsRead(cid);
    window._csCoach={sentAt:Date.now()};
    rerender();
  }

  /* ── Zadania na dziś (Progress Daily Tasks) ── */
  function doneToday(t,today){
    if(typeof isHabit==='function'&&(isHabit(t)||(typeof isChallenge==='function'&&isChallenge(t))))return typeof habitDoneOn==='function'&&habitDoneOn(t,today);
    return t.status==='done';
  }
  /** Zadania klienta na dziś: nawyki, aktywne wyzwania, zadania (zaległe, na dziś i na 7 dni), treningi domowe.
   *  Zrobione dziś zostają na liście (pasek realizacji), wcześniej zrobione znikają. */
  function csDayTasks(c,today){
    today=today||ymd();
    const soon=typeof ymdAdd==='function'?ymdAdd(today,7):today;
    const out=[];
    (window.TASKS||[]).filter(t=>t&&c&&t.clientId===c.id).forEach(t=>{
      if(typeof isChallenge==='function'&&isChallenge(t)){
        if(typeof challengeVisible==='function'&&!challengeVisible(t,today))return;
        const p=typeof challengeProgress==='function'?challengeProgress(t,today):null;
        if(p&&(!p.active||p.won)&&!habitDoneOn(t,today))return;
        out.push({t,kind:'challenge',done:doneToday(t,today),sub:p?p.done+' z '+p.target+' dni':''});
      }else if(typeof isHabit==='function'&&isHabit(t)){
        const streak=typeof habitStreak==='function'?habitStreak(t,today):0;
        out.push({t,kind:'habit',done:doneToday(t,today),sub:'Codziennie'+(streak>1?' · seria '+streak+' dni':'')});
      }else if(typeof isHomework==='function'&&isHomework(t)){
        if(t.status==='done'||(t.due&&t.due>soon))return;
        out.push({t,kind:'homework',done:false,sub:t.due&&t.due<today?'Termin minął':'Trening domowy'});
      }else{
        const doneDay=String(t.doneAt||t.updatedAt||'').slice(0,10);
        if(t.status==='done'&&doneDay!==today)return;
        if(t.status!=='done'&&t.due&&t.due>soon)return;
        const sub=t.status==='done'?'':(t.due&&t.due<today?'Termin minął — zrób, kiedy możesz':t.due===today?'Na dziś':t.due?'Do '+new Date(t.due+'T12:00:00').toLocaleDateString('pl-PL',{weekday:'long'}):'');
        out.push({t,kind:'task',done:t.status==='done',sub});
      }
    });
    const pr={high:0,medium:1,low:2};
    return out.sort((a,b)=>(a.done-b.done)||((pr[a.t.priority]??1)-(pr[b.t.priority]??1))||String(a.t.due||'9999').localeCompare(String(b.t.due||'9999')));
  }
  function taskRowHTML(x){
    const t=x.t;const need=NEED_BTN[t.need]&&!x.done?t.need:'';
    const st=window._csTaskUi||{};
    const answering=st.answer===t.id;
    const left=x.kind==='homework'?`<span class="cs-task-ico" aria-hidden="true">${ico('home',20)}</span>`
      :need?`<span class="cs-task-ico" aria-hidden="true">${ico(need==='measure'?'ruler':need==='photo'?'image':need==='video'?'play':'chat',20)}</span>`
      :`<button type="button" class="cs-task-check${x.done?' is-done':''}" data-cs-task-check="${esc(t.id)}" aria-pressed="${x.done?'true':'false'}" aria-label="${x.done?'Zrobione: ':'Odhacz: '}${esc(t.title)}">${x.done?ico('check',20):''}</button>`;
    const right=x.kind==='homework'?`<button type="button" class="cs-task-act" data-cs-task-hw="${esc(t.id)}">Zacznij</button>`
      :need&&!answering?`<button type="button" class="cs-task-act" data-cs-task-need="${esc(t.id)}">${esc(NEED_BTN[need])}</button>`:'';
    const sub=need?(x.sub?x.sub+' · ':'')+NEED_SUB[need]:x.sub;
    return `<li class="cs-task${x.done?' is-done':''}" data-cs-task="${esc(t.id)}">
      ${left}<span class="cs-task-main"><span class="cs-task-t">${esc(t.title)}</span>${sub?`<span class="cs-task-sub">${esc(sub)}</span>`:''}</span>${right}
      ${answering?`<div class="cs-task-answer"><label class="sr-only" for="cs-task-ans">Odpowiedź: ${esc(t.title)}</label><textarea id="cs-task-ans" rows="2" maxlength="1500" placeholder="Twoja odpowiedź…">${esc(st.draft||'')}</textarea>
        ${st.error?`<p class="cs-field-err" role="alert">${esc(st.error)}</p>`:''}
        <div class="cs-coach-acts"><button type="button" class="cs-btn cs-btn-secondary" data-cs-task-ans-cancel>Anuluj</button><button type="button" class="cs-btn cs-btn-primary" data-cs-task-ans-send="${esc(t.id)}"${st.sending?' disabled':''}>${st.sending?'Wysyłanie…':'Wyślij i odhacz'}</button></div></div>`:''}
    </li>`;
  }
  function csDailyTasksHTML(c){
    // Film wysłany ponownie (cvRetry / powrót sieci) omija owinięte cvSend — domknij zadanie przy następnym rysowaniu.
    const pend=window._csTaskPending;
    if(pend&&pend.need==='video'&&window._cvSend&&window._cvSend.status==='sent')setTimeout(()=>csTaskResolvePending('video'),0);
    const items=csDayTasks(c);
    if(!items.length)return '';
    const done=items.filter(x=>x.done).length,n=items.length;
    const vis=items.slice(0,3),rest=items.slice(3);
    const pct=Math.round(done/n*100);
    return `<section class="cs-card cs-tasks" data-cs-tasks aria-labelledby="cs-tasks-h">
      <div class="cs-tasks-head"><h2 class="cs-tasks-h" id="cs-tasks-h">Na dziś</h2><span class="cs-tasks-count" data-cs-tasks-count>${done===n?'Wszystko zrobione ✓':done+' z '+n+' zrobione'}</span></div>
      <div class="cs-tasks-bar" role="progressbar" aria-label="Zadania na dziś" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${done}"><span style="width:${pct}%"></span></div>
      <ul class="cs-task-list">${vis.map(taskRowHTML).join('')}</ul>
      ${rest.length?`<details class="cs-tasks-more" data-cs-tasks-more${window._csTasksMore?' open':''}><summary>Pokaż wszystkie (${n})</summary><ul class="cs-task-list">${rest.map(taskRowHTML).join('')}</ul></details>`:''}
    </section>`;
  }
  /** Zadanie wymagające pomiaru / zdjęcia / filmu: po udanym zapisie zostaje odhaczone samo. */
  function csTaskNeed(id){
    const t=(window.TASKS||[]).find(x=>x&&x.id===id);if(!t)return;
    const today=ymd();
    if(t.need==='answer'){window._csTaskUi={answer:id,draft:''};rerender();setTimeout(()=>{const a=document.getElementById('cs-task-ans');if(a)a.focus();},30);return;}
    window._csTaskPending={id,need:t.need,at:Date.now()};
    if(t.need==='measure'){window._cpgMeasure={open:true,values:{}};setClientLiveScreen('progress');setTimeout(()=>{const f=document.querySelector('[data-cpg-mf]');if(f)f.focus();},30);return;}
    if(t.need==='photo'){setClientLiveScreen('progress');if(typeof ppOpenDraft==='function')ppOpenDraft();return;}
    if(t.need==='video'&&typeof cvOpen==='function'){cvOpen({exName:String(t.title||'Zadanie od trenera').slice(0,120),dayName:'Zadanie od trenera',date:today,sessionId:''});return;}
  }
  function csTaskResolvePending(need){
    const p=window._csTaskPending;
    if(!p||p.need!==need)return;
    window._csTaskPending=null;
    const t=(window.TASKS||[]).find(x=>x&&x.id===p.id);
    if(t&&!doneToday(t,ymd())&&typeof clientToggleTask==='function')clientToggleTask(t.id);
  }
  async function csTaskAnswerSend(id){
    const t=(window.TASKS||[]).find(x=>x&&x.id===id);if(!t)return;
    const st=window._csTaskUi||(window._csTaskUi={answer:id});
    const el=document.getElementById('cs-task-ans');
    const text=String(el?el.value:'').trim();st.draft=el?el.value:'';
    if(!text){st.error='Wpisz odpowiedź.';rerender();return;}
    if(st.sending)return;
    st.sending=true;st.error='';rerender();
    let ok=false;
    try{ok=typeof pushClientMsg==='function'?!!(await pushClientMsg('Zadanie „'+String(t.title||'').slice(0,120)+'”: '+text)):false;}catch(e){ok=false;}
    st.sending=false;
    if(!ok){st.error='Nie udało się wysłać. Odpowiedź została w polu.';rerender();return;}
    window._csTaskUi=null;
    if(!doneToday(t,ymd())&&typeof clientToggleTask==='function')clientToggleTask(id);else rerender();
  }
  // Udane zapisy istniejących modułów odhaczają czekające zadanie.
  function wrapAfter(name,need,okFn){
    const orig=window[name];if(typeof orig!=='function'||orig.__csTask)return;
    const w=async function(){const before=okFn.before?okFn.before():null;const r=await orig.apply(this,arguments);try{if(okFn(r,before))csTaskResolvePending(need);}catch(e){}return r;};
    w.__csTask=true;window[name]=w;
  }
  function installHooks(){
    const me=()=>(window.METRIC_ENTRIES||[]).length;
    const mOk=(r,b)=>me()>b;mOk.before=me;
    wrapAfter('cpgMeasureSave','measure',mOk);
    wrapAfter('ppSave','photo',r=>r===true);
    wrapAfter('cvSend','video',()=>window._cvSend&&window._cvSend.status==='sent');
    const close=window.cvClose;
    if(typeof close==='function'&&!close.__csTask){const w=function(){const sent=window._cvSend&&window._cvSend.status==='sent';const r=close.apply(this,arguments);if(sent)csTaskResolvePending('video');return r;};w.__csTask=true;window.cvClose=w;}
  }

  /* ── Regularność w jednej linii (bez kar za dzień odpoczynku) ── */
  function csRegLineHTML(c,st){
    const plan=st&&st.slot&&st.slot.plan;
    const target=typeof csWeekTarget==='function'?csWeekTarget(c,plan):0;
    if(!target)return '';
    const done=typeof csWeekDone==='function'?csWeekDone(c):0;
    const goal=done>=target;
    const rest=st&&st.slot&&st.slot.kind==='rest';
    const dots=Array.from({length:target},(_,i)=>`<span class="${i<Math.min(done,target)?'is-on':''}"></span>`).join('');
    const tail=goal?'Cel tygodnia osiągnięty — brawo!':rest?'Dziś odpoczynek zgodnie z planem':'';
    return `<button type="button" class="cs-reg cs-week${goal?' is-goal':''}" data-cs-reg onclick="setClientLiveScreen('progress')" aria-label="W tym tygodniu ${done} z ${target} treningów${tail?'. '+tail:''}. Zobacz postępy">
      <span class="cs-reg-dots" aria-hidden="true">${dots}</span><span class="cs-reg-t">W tym tygodniu: <b>${done} z ${target}</b>${tail?` · <span class="cs-reg-tail">${esc(tail)}</span>`:''}</span>${ico('chevron',18)}</button>`;
  }

  /* ── Nowy klient: pierwsze kroki ── */
  function csIsNewClient(c){
    const done=typeof csDoneSessions==='function'?csDoneSessions(c).length:(window.SE||[]).filter(s=>s&&s.clientId===c.id&&s.status==='completed').length;
    return !done;
  }
  function csFirstStepsHTML(c){
    if(!csIsNewClient(c)||window._csStepsHidden)return '';
    const chat=typeof csChatVisible!=='function'||csChatVisible();
    return `<section class="cs-card cs-steps" data-cs-steps aria-labelledby="cs-steps-h"><h2 class="cs-steps-h" id="cs-steps-h">Na start</h2>
      <ul class="cs-rows">
        <li><button type="button" class="cs-row" onclick="setClientLiveScreen('notify')"><span class="cs-hub-ico">${ico('bell',20)}</span><span class="cs-row-main"><span class="cs-row-title">Włącz powiadomienia</span><span class="cs-row-sub">Przypomnienia o treningu i wiadomości</span></span>${ico('chevron',18)}</button></li>
        ${chat?`<li><button type="button" class="cs-row" onclick="setClientLiveScreen('messages')"><span class="cs-hub-ico">${ico('chat',20)}</span><span class="cs-row-main"><span class="cs-row-title">Przywitaj się z trenerem</span><span class="cs-row-sub">Napisz, jeśli masz pytanie</span></span>${ico('chevron',18)}</button></li>`:''}
      </ul></section>`;
  }


  /* ══ Wzór A (zaakceptowana wizualizacja, gałąź dzisiaj-wzor-a) ══════════════════════════════
     Jeden ekran telefonu: powitanie → ciemna karta treningu → wiadomość od trenera (jeden wiersz)
     → 4 kafelki → „Na dziś” (trening, samopoczucie, zadania) → regularność tygodnia → płatności.
     Pozostałe moduły (spotkanie > 48 h, Academy, żywienie, ekspres, pochwała, „Na start”) są niżej. */
  const ICO_EXTRA={
    target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><path d="M15.5 8.5 20 4M17 4h3v3"/>',
    flame:'<path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.3 2.2-5.3 3.6-7.1.4 1.6 1.3 2.7 2.4 3.2C11.6 7.6 12.6 5 15 3c-.2 2.7.9 4.4 2 6 1 1.4 1.5 2.7 1.5 4.6C18.5 18.1 15.9 21 12 21Z"/><path d="M12 21c-1.6 0-2.8-1.1-2.8-2.7 0-1.7 1.4-2.7 2.3-4 .4 1 .9 1.5 1.5 1.8.4-.9.7-1.6.6-2.6 1.1.9 1.6 2.3 1.6 3.4 0 2.4-1.4 4.1-3.2 4.1Z"/>',
    bars:'<path d="M5 20v-6M10 20V9M15 20v-8M20 20V4"/>',
    tape:'<rect x="3" y="6" width="18" height="11" rx="5.5"/><circle cx="8.5" cy="11.5" r="2.5"/><path d="M14 17h7v-3M13 9.5h5M16 6v2.5M19 6v2.5"/>'
  };
  if(typeof CS_ICONS==='object')Object.keys(ICO_EXTRA).forEach(k=>{if(!CS_ICONS[k])CS_ICONS[k]=ICO_EXTRA[k];});
  const initials=n=>String(n||'').trim().split(/\s+/).slice(0,2).map(w=>w.charAt(0).toUpperCase()).join('')||'•';
  const safeImg=u=>/^(https:\/\/|data:image\/(png|jpe?g|webp);)/i.test(String(u||''))?String(u):'';

  /** Grafika talerzy na ciemnej karcie (własna, SVG; bez zdjęć z sieci). */
  function ctPlatesSVG(){
    const plate=(cx,rx,ry,dark)=>`<g transform="translate(${cx} 100)">
      <ellipse rx="${rx}" ry="${ry}" fill="url(#ctpg)" stroke="#7a7d85" stroke-width="1.5"/>
      <ellipse rx="${rx*.8}" ry="${ry*.8}" fill="none" stroke="${dark?'#3a3c41':'#6a6d74'}" stroke-width="3"/>
      <ellipse rx="${rx*.55}" ry="${ry*.55}" fill="#1b1c1f" stroke="#3b3d42" stroke-width="2"/>
      <ellipse rx="${rx*.16}" ry="${ry*.16}" fill="#0d0d0f" stroke="#6b6e75" stroke-width="2"/></g>`;
    return `<svg class="ct-plates" viewBox="0 0 200 200" aria-hidden="true" focusable="false"><defs>
      <radialGradient id="ctpg" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#5d6067"/><stop offset=".55" stop-color="#2a2b2f"/><stop offset="1" stop-color="#0f1012"/></radialGradient>
      <linearGradient id="ctbar" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#8d9097"/><stop offset="1" stop-color="#3a3c41"/></linearGradient></defs>
      <rect x="96" y="94" width="104" height="12" rx="3" fill="url(#ctbar)"/>
      ${plate(165,40,92,true)}${plate(137,38,88)}${plate(111,34,80)}</svg>`;
  }
  function ctHeroHTML(c,st){
    const {slot,inProgress}=st;
    if(slot.kind==='workout'&&!inProgress){
      const label=typeof capDayLabel==='function'?capDayLabel(slot.day,slot.dayIdx||0):((slot.day&&slot.day.day)||('Dzień '+((slot.dayIdx||0)+1)));
      const muscles=String((slot.day&&(slot.day.muscles||slot.day.focus))||'').trim();
      const title=/^dzie[ńn]\s*\d+$/i.test(String(label).trim())&&muscles?label+' – '+muscles:label;
      const n=typeof csExerciseCount==='function'?csExerciseCount(slot.day):((slot.day&&slot.day.exercises)||[]).length;
      const min=typeof csDurationMin==='function'?csDurationMin(slot.day):0;
      const start=slot.plan?`csStart('${esc(slot.plan.id)}',${Number(slot.dayIdx)||0})`:'';
      return `<section class="ct-hero" data-cap-swipe-plan data-ct-hero="workout" aria-labelledby="ct-hero-h">${ctPlatesSVG()}
        <p class="ct-hero-eyebrow">${ico('calendar',18)}Twój trening</p>
        <h2 class="ct-hero-title" id="ct-hero-h">${esc(String(title).replace(/\s+-\s+/,' – '))}</h2>
        <p class="ct-hero-meta">${min?`<span>${ico('clock',17)}~ ${min} min</span><span class="ct-sep" aria-hidden="true"></span>`:''}<span>${ico('train',17)}${n} ${typeof csPlural==='function'?csPlural(n,'ćwiczenie','ćwiczenia','ćwiczeń'):'ćwiczeń'}</span></p>
        <button type="button" class="cs-btn cs-btn-primary ct-start" data-ct-start onclick="${start}">${typeof CS_PLAY_ICON==='string'?CS_PLAY_ICON:''}Rozpocznij trening</button></section>`;
    }
    // Pozostałe stany (w toku, zrobiony, regeneracja, brak planu, zaległy) — ta sama logika i akcje, ciemna karta.
    return String(csTodayCardHTML(c,st)||'').replace(/class="cs-card( is-done)?"/,(m,d)=>`class="cs-card ct-hero ct-hero-alt${d||''}" data-ct-hero="other"`);
  }

  function ctTrainerAvatar(){
    const S=window.SETTINGS||{};const url=safeImg(S.profile&&S.profile.avatarUrl);
    return url?`<img class="ct-msg-av" src="${esc(url)}" alt="" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'ct-msg-av is-init',textContent:'${esc(initials(trainerName()))}'}))">`
      :`<span class="ct-msg-av is-init" aria-hidden="true">${esc(initials(trainerName()))}</span>`;
  }
  /** Ostatnia wiadomość trenera z 14 dni; kropka = nieprzeczytana. Dotknięcie otwiera czat. */
  function ctMsgHTML(c){
    if(typeof csChatVisible==='function'&&!csChatVisible())return '';
    const all=((window.MSGS||(typeof MSGS!=='undefined'?MSGS:{}))[c.id]||[]).filter(m=>m&&m.out===true)
      .sort((a,b)=>String(a.createdAt||'').localeCompare(String(b.createdAt||'')));
    const unread=csCoachUnread(c);
    const since=new Date(Date.now()-14*864e5).toISOString();
    const pick=unread.length?(['personal','group','auto'].map(k=>unread.filter(m=>coachKind(m)===k).pop()).find(Boolean)||unread[unread.length-1]):all.filter(m=>String(m.createdAt||'')>=since).pop();
    if(!pick)return '';
    const kind=coachKind(pick);
    const head=kind==='personal'?'Wiadomość od trenera':kind==='group'?'Wiadomość do grupy':'Wiadomość automatyczna';
    const txt=(typeof msgDisplayText==='function'?msgDisplayText(pick):String(pick.text||'')).trim()||(/\[film:/.test(String(pick.text||''))?'Film w wiadomości':'');
    const isNew=unread.includes(pick);
    return `<button type="button" class="ct-card ct-msg${isNew?' is-new':''}" data-ct-msg data-kind="${kind}" onclick="setClientLiveScreen('messages')" aria-label="${esc(head)}${isNew?', nowa':''}: ${esc(txt.slice(0,140))}. Otwórz czat">
      ${kind==='personal'?ctTrainerAvatar():`<span class="ct-msg-av is-init" aria-hidden="true">${ico(kind==='group'?'users':'bell',22)}</span>`}
      <span class="ct-msg-main"><span class="ct-msg-h">${esc(head)}</span><span class="ct-msg-t">${esc(txt)}</span></span>
      ${isNew?'<span class="ct-dot" aria-hidden="true"></span>':''}<span class="ct-chev" aria-hidden="true">${ico('chevron',20)}</span></button>`;
  }

  /* Kafelki: Cel (% realizacji planu z 4 tygodni) · Plan (tydzień) · Postępy (największy wzrost) · Pomiary (ostatnia waga). */
  function ctTilesData(c,st){
    const plan=st&&st.slot&&st.slot.plan||null;
    let pct=null;try{const d=typeof ptData==='function'?ptData(c):null;pct=d&&Number.isFinite(d.regularity)?d.regularity:null;}catch(e){}
    let week='';
    if(plan){
      const keys=Array.isArray(plan.weekKeys)?plan.weekKeys:[];
      if(keys.length>1){const i=typeof planDefaultWeekIndex==='function'?planDefaultWeekIndex(plan):Math.max(0,keys.indexOf(plan.currentWeek));week='Tydz. '+(i+1)+'/'+keys.length;}
      else week=keys.length===1?'1 tydz.':'Aktywny';
    }
    let gain=null;
    try{const l=typeof cpgStrengthList==='function'?cpgStrengthList(c):[];const best=l.find(x=>x.d>0);if(best)gain=best.d;}catch(e){}
    let weight=null;
    try{if(typeof csBodyWeightOn==='function'&&csBodyWeightOn()&&typeof cpgMetricSeries==='function'){const w=cpgMetricSeries(c,'mg1','m1','');if(w.length)weight=w[w.length-1].v;}}catch(e){}
    return {pct,week,gain,weight,hasPlan:!!plan};
  }
  function ctTilesHTML(c,st){
    const d=ctTilesData(c,st);
    const num=v=>typeof cpgNum==='function'?cpgNum(v):String(v).replace('.',',');
    const kg=v=>typeof cpgKg==='function'?cpgKg(v):String(v).replace('.',',');
    const ring=d.pct==null?'':`<svg class="ct-ring" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.5"/><circle cx="10" cy="10" r="7.5" class="is-val" stroke-dasharray="${(47.12*Math.min(100,d.pct)/100).toFixed(2)} 47.12"/></svg>`;
    const tile=(key,icon,red,lbl,val,act,aria)=>`<button type="button" class="ct-tile" data-ct-tile="${key}" onclick="${act}" aria-label="${esc(aria)}"><span class="ct-tile-ico${red?' is-red':''}">${ico(icon,26)}</span><span class="ct-tile-lbl">${lbl}</span>${val?`<span class="ct-tile-val">${val}</span>`:''}</button>`;
    return `<div class="ct-tiles" data-ct-tiles>
      ${tile('goal','target',true,'Cel',d.pct==null?'<span class="ct-muted">—</span>':ring+esc(d.pct+'%'),"setClientLiveScreen('progress')",d.pct==null?'Cel: za mało danych. Zobacz postępy':'Cel: '+d.pct+'% realizacji planu z ostatnich tygodni. Zobacz postępy')}
      ${tile('plan','calendar',true,'Plan',d.week?`<span class="ct-muted">${esc(d.week)}</span>`:'<span class="ct-muted">—</span>',"setClientLiveScreen('train')",d.week?'Plan: '+d.week+'. Otwórz trening':'Plan w przygotowaniu')}
      ${tile('progress','bars',false,'Postępy',d.gain!=null?`<span class="ct-up" aria-hidden="true">↑</span>+${esc(kg(d.gain))} kg`:'<span class="ct-muted">—</span>',"setClientLiveScreen('progress')",d.gain!=null?'Postępy: plus '+kg(d.gain)+' kilograma. Zobacz postępy':'Postępy. Zobacz postępy')}
      ${tile('measure','tape',false,'Pomiary',d.weight!=null?`<span class="ct-muted">${esc(num(d.weight))} kg</span>`:'',"csCtMeasure()",d.weight!=null?'Pomiary: ostatnia masa '+num(d.weight)+' kg. Dodaj pomiar':'Pomiary. Dodaj pomiar')}
    </div>`;
  }
  function csCtMeasure(){window._cpgMeasure={open:true,values:{}};setClientLiveScreen('progress');setTimeout(()=>{const f=document.querySelector('[data-cpg-mf]');if(f)f.focus();},40);}

  /* „Na dziś”: dzisiejszy trening, krótka ankieta samopoczucia (gdy jest trening) i zadania od trenera. */
  function ctDayItems(c,st){
    const out=[];const slot=st.slot||{};
    if(slot.kind==='workout'||slot.kind==='done'||st.inProgress){
      const done=slot.kind==='done'||!!(st.inProgress&&st.inProgress.completeLocal);
      const start=slot.plan?`csStart('${esc(slot.plan.id)}',${Number(slot.dayIdx)||0})`:"setClientLiveScreen('train')";
      out.push({key:'workout',title:'Wykonaj trening',done,act:done?'':start,auto:true});
    }
    if(typeof readyEnabled==='function'&&readyEnabled()&&(slot.kind==='workout'||st.inProgress)){
      const r=typeof readyGet==='function'?readyGet():null;
      out.push({key:'ready',title:'Samopoczucie (krótka ankieta)',done:!!r,act:'csReadyOpen()',sub:r&&typeof READY_LEVELS!=='undefined'&&READY_LEVELS[r.level]?READY_LEVELS[r.level].short:'',auto:true});
    }
    csDayTasks(c).forEach(x=>out.push({key:'t:'+x.t.id,task:x,title:x.t.title,done:x.done}));
    return out;
  }
  function ctTaskRowHTML(it){
    const st=window._csTaskUi||{};
    if(it.auto){
      const tag=it.act?'button':'div';
      return `<li class="ct-task${it.done?' is-done':''}" data-ct-task="${it.key}"><${tag} ${it.act?`type="button" onclick="${it.act}"`:''}${it.key==='ready'?' data-cs-ready-open':''} class="ct-task-row" aria-label="${esc(it.title)}${it.done?' — zrobione':''}">
        <span class="ct-circle" aria-hidden="true">${it.done?ico('check',16):''}</span><span class="ct-task-t">${esc(it.title)}${it.sub?` <span class="ct-task-sub">· ${esc(it.sub)}</span>`:''}</span>${it.act?`<span class="ct-chev" aria-hidden="true">${ico('chevron',18)}</span>`:''}</${tag}></li>`;
    }
    const x=it.task,t=x.t,id=esc(t.id),need=NEED_BTN[t.need]&&!x.done?t.need:'';
    if(x.kind==='homework')return `<li class="ct-task" data-ct-task="${id}"><button type="button" class="ct-task-row" data-cs-task-hw="${id}"><span class="ct-circle" aria-hidden="true"></span><span class="ct-task-t">${esc(t.title)} <span class="ct-task-sub">· trening domowy</span></span><span class="ct-chev" aria-hidden="true">${ico('chevron',18)}</span></button></li>`;
    if(need){
      const answering=st.answer===t.id;
      return `<li class="ct-task" data-ct-task="${id}"><button type="button" class="ct-task-row" data-cs-task-need="${id}" aria-expanded="${answering?'true':'false'}"><span class="ct-circle" aria-hidden="true"></span><span class="ct-task-t">${esc(t.title)} <span class="ct-task-sub">· ${esc(NEED_SUB[need])}</span></span><span class="ct-chev" aria-hidden="true">${ico('chevron',18)}</span></button>
        ${answering?`<div class="cs-task-answer ct-answer"><label class="sr-only" for="cs-task-ans">Odpowiedź: ${esc(t.title)}</label><textarea id="cs-task-ans" rows="2" maxlength="1500" placeholder="Twoja odpowiedź…">${esc(st.draft||'')}</textarea>${st.error?`<p class="cs-field-err" role="alert">${esc(st.error)}</p>`:''}<div class="cs-coach-acts"><button type="button" class="cs-btn cs-btn-secondary" data-cs-task-ans-cancel>Anuluj</button><button type="button" class="cs-btn cs-btn-primary" data-cs-task-ans-send="${id}"${st.sending?' disabled':''}>${st.sending?'Wysyłanie…':'Wyślij i odhacz'}</button></div></div>`:''}</li>`;
    }
    return `<li class="ct-task${x.done?' is-done':''}" data-ct-task="${id}"><button type="button" class="ct-task-row" data-cs-task-check="${id}" aria-pressed="${x.done?'true':'false'}" aria-label="${x.done?'Zrobione: ':'Odhacz: '}${esc(t.title)}"><span class="ct-circle" aria-hidden="true">${x.done?ico('check',16):''}</span><span class="ct-task-t">${esc(t.title)}</span></button></li>`;
  }
  function ctTasksHTML(c,st){
    const items=ctDayItems(c,st);
    if(!items.length)return '';
    const order=items.map((x,i)=>({x,i})).sort((a,b)=>(a.x.done-b.x.done)||a.i-b.i).map(o=>o.x);
    const done=items.filter(x=>x.done).length,n=items.length;
    const vis=order.slice(0,3),rest=order.slice(3);
    return `<section class="ct-card ct-tasks" data-ct-tasks aria-labelledby="ct-tasks-h">
      <div class="ct-tasks-head"><h2 class="ct-tasks-h" id="ct-tasks-h">Na dziś</h2><span class="ct-tasks-count" data-ct-tasks-count aria-label="${done} z ${n} zrobione">${done} z ${n}</span></div>
      <ul class="ct-task-list">${vis.map(ctTaskRowHTML).join('')}</ul>
      ${rest.length?`<details class="ct-tasks-more" data-cs-tasks-more${window._csTasksMore?' open':''}><summary>Pokaż wszystkie (${n})</summary><ul class="ct-task-list">${rest.map(ctTaskRowHTML).join('')}</ul></details>`:''}
    </section>`;
  }

  /* Regularność: tydzień pn–nd, ✓ = dzień z treningiem; „W tym tygodniu: k z n”. */
  function ctRegHTML(c,st){
    const plan=st&&st.slot&&st.slot.plan;
    const target=typeof csWeekTarget==='function'?csWeekTarget(c,plan):0;
    if(!target)return '';
    const done=typeof csWeekDone==='function'?csWeekDone(c):0;
    const t=ymd(),d=new Date(t+'T12:00:00'),dow=(d.getDay()+6)%7;
    const days=new Set(typeof csDoneDays==='function'?csDoneDays(c):[]);
    const L=['Pn','Wt','Śr','Cz','Pt','So','Nd'];
    const cells=L.map((l,i)=>{const x=new Date(d);x.setDate(d.getDate()-dow+i);const y=x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');const on=days.has(y);
      return `<span class="ct-day${on?' is-on':''}${i===dow?' is-today':''}"><span class="ct-day-l">${l}</span><span class="ct-day-c">${on?ico('check',13):''}</span></span>`;}).join('');
    const goal=done>=target;
    return `<button type="button" class="ct-card ct-reg cs-week${goal?' is-goal':''}" data-ct-reg data-cs-reg onclick="setClientLiveScreen('progress')" aria-label="Regularność. W tym tygodniu ${done} z ${target} treningów${goal?', cel osiągnięty':''}. Zobacz postępy">
      <span class="ct-reg-ico" aria-hidden="true">${ico('flame',26)}</span>
      <span class="ct-reg-main"><span class="ct-reg-h">Regularność</span><span class="ct-reg-s">W tym tygodniu: <b>${done} z ${target}</b></span></span>
      <span class="ct-week" aria-hidden="true">${cells}</span></button>`;
  }

  /* Spotkanie (tylko w ciągu 48 h) i płatności — jeden wiersz, szczegóły po dotknięciu. */
  function ctMeetRowHTML(c){
    const s=(typeof csNextMeeting==='function'?csNextMeeting(c):null)||(typeof csCancelledMeeting==='function'?csCancelledMeeting(c):null);
    if(!s)return '';
    const cancelled=/^cancel/.test(String(s.status||''));
    const at=new Date(String(s.date).slice(0,10)+'T'+(/^\d{1,2}:\d{2}/.test(String(s.time||''))?String(s.time).slice(0,5).padStart(5,'0'):'12:00')+':00');
    if(at-Date.now()>48*3600e3)return '';
    const w=typeof csMeetingWhen==='function'?csMeetingWhen(s):{day:'',time:''};
    const open=!!window._ctMeetOpen;
    return `<button type="button" class="ct-card ct-row" data-ct-meet aria-expanded="${open}"><span class="ct-row-ico" aria-hidden="true">${ico('users',24)}</span><span class="ct-row-t">Spotkanie: <b>${esc(w.day)}${w.time?' · '+esc(w.time):''}</b>${cancelled?' · odwołane':''}</span><span class="ct-chev" aria-hidden="true">${ico(open?'down':'chevron',20)}</span></button>
      ${open&&typeof csMeetingCardHTML==='function'?`<div class="ct-expand">${csMeetingCardHTML(c)}</div>`:''}`;
  }
  function ctPayRowHTML(c){
    const full=typeof csPayCardHTML==='function'?csPayCardHTML(c):'';
    if(!full)return '';
    const unpaid=typeof clientUnpaidPackages==='function'?clientUnpaidPackages(c.id).length:0;
    const open=!!window._ctPayOpen;
    const label=unpaid?`Pakiety do opłacenia: <b class="ct-red">${unpaid}</b>`:'Twój pakiet';
    return `<div class="ct-card ct-row ct-pay" data-ct-pay><span class="ct-row-ico is-red" aria-hidden="true">${ico('card',24)}</span><span class="ct-row-t"><b>${label}</b></span>
      <button type="button" class="ct-pill" data-ct-pay-open aria-expanded="${open}">${unpaid?'Opłać':'Szczegóły'}${ico(open?'down':'chevron',16)}</button></div>
      ${open?`<div class="ct-expand" data-ct-pay-detail>${full}</div>`:''}`;
  }

  function csTodayHTMLW(c){
    const st=csTodayState(c);
    const first=String(c.name||'').trim().split(/\s+/)[0]||'';
    const praise=typeof praiseTodayCardHTML==='function'?praiseTodayCardHTML(c):'';
    const more=[praise,typeof xpTodayHTML==='function'?xpTodayHTML(c,st):'',typeof acTodayHTML==='function'?acTodayHTML(c):'',csFirstStepsHTML(c),typeof pkcTodayCardHTML==='function'?pkcTodayCardHTML(c):'',typeof commsFeelLinkHTML==='function'?commsFeelLinkHTML():''].join('');
    return `<div class="cs-screen cs-today ct" data-ct>
      <header class="ct-hello"><span class="ct-av" aria-hidden="true">${esc(initials(c.name))}</span><div class="ct-hello-t"><h1 class="cs-h1 ct-h1">Cześć${first?', '+esc(first):''}! <span class="ct-wave" aria-hidden="true">👊</span></h1><p class="ct-date">${esc(csTodayDateLabel())}${st.slot&&st.slot.kind==='rest'&&!st.slot.weekComplete&&typeof csMissedRecent==='function'&&csMissedRecent(c)?' · możesz nadrobić trening':''}</p></div></header>
      ${ctHeroHTML(c,st)}
      ${ctMsgHTML(c)}
      ${ctTilesHTML(c,st)}
      ${ctTasksHTML(c,st)}
      ${ctRegHTML(c,st)}
      ${ctMeetRowHTML(c)}
      ${ctPayRowHTML(c)}
      ${more?`<div class="ct-more" data-ct-more>${more}</div>`:''}
    </div>`;
  }

  /* ── Ekran (wariant B, ?today=b) ── */
  function csTodayHTMLB(c){
    const st=csTodayState(c);
    const first=String(c.name||'').trim().split(/\s+/)[0]||'';
    const coach=csCoachMsgHTML(c);
    const praise=(!coach||!csCoachUnread(c).some(m=>!m.praiseFor))&&typeof praiseTodayCardHTML==='function'?praiseTodayCardHTML(c):'';
    return `<div class="cs-screen cs-today cs-today-b">
      <header class="cs-hello cs-hello-b"><h1 class="cs-h1">Cześć${first?', '+esc(first):''}!</h1><p class="cs-today-date">${esc(csTodayDateLabel())}${st.slot&&st.slot.kind==='rest'&&!st.slot.weekComplete&&typeof csMissedRecent==='function'&&csMissedRecent(c)?' · możesz nadrobić trening, jeśli masz ochotę':''}</p></header>
      ${csTodayCardHTML(c,st)}
      ${typeof readyTodayHTML==='function'?readyTodayHTML(c,st):''}
      ${typeof xpTodayHTML==='function'?xpTodayHTML(c,st):''}
      ${coach}
      ${csDailyTasksHTML(c)}
      ${typeof csMeetingCardHTML==='function'?csMeetingCardHTML(c):''}
      ${praise}
      ${typeof acTodayHTML==='function'?acTodayHTML(c):''}
      ${csRegLineHTML(c,st)}
      ${csFirstStepsHTML(c)}
      ${typeof pkcTodayCardHTML==='function'?pkcTodayCardHTML(c):''}
      ${typeof csPayCardHTML==='function'?csPayCardHTML(c):''}
      ${typeof commsFeelLinkHTML==='function'?commsFeelLinkHTML():''}
    </div>`;
  }
  function rerender(){
    if(typeof renderClientLive==='function'&&window._clientLiveScreen!=='messages')renderClientLive();
  }

  // Kliknięcia przez data-* (id z bazy nie trafia do onclick).
  document.addEventListener('click',e=>{
    const row=e.target&&e.target.closest&&e.target.closest('[data-ct-meet],[data-ct-pay-open]');
    if(row){if(row.hasAttribute('data-ct-meet'))window._ctMeetOpen=!window._ctMeetOpen;else window._ctPayOpen=!window._ctPayOpen;rerender();return;}
    const el=e.target&&e.target.closest&&e.target.closest('[data-cs-coach-open],[data-cs-coach-cancel],[data-cs-coach-send],[data-cs-coach-chat],[data-cs-coach-read],[data-cs-task-check],[data-cs-task-need],[data-cs-task-hw],[data-cs-task-ans-send],[data-cs-task-ans-cancel],[data-cs-tasks-more] > summary');
    if(!el)return;
    const c=capClient();
    if(el.hasAttribute('data-cs-coach-open')){window._csCoach={open:true,draft:''};rerender();setTimeout(()=>{const a=document.getElementById('cs-coach-reply');if(a)a.focus();},30);}
    else if(el.hasAttribute('data-cs-coach-cancel')){window._csCoach=null;rerender();}
    else if(el.hasAttribute('data-cs-coach-send'))csCoachSend();
    else if(el.hasAttribute('data-cs-coach-chat')){window._csCoach=null;setClientLiveScreen('messages');}
    else if(el.hasAttribute('data-cs-coach-read')){if(c&&typeof clientMarkTrainerMsgsRead==='function')clientMarkTrainerMsgsRead(c.id);window._csCoach=null;rerender();}
    else if(el.hasAttribute('data-cs-task-check')){if(typeof clientToggleTask==='function')clientToggleTask(el.getAttribute('data-cs-task-check'));}
    else if(el.hasAttribute('data-cs-task-need'))csTaskNeed(el.getAttribute('data-cs-task-need'));
    else if(el.hasAttribute('data-cs-task-hw')){if(typeof clientStartHomework==='function')clientStartHomework(el.getAttribute('data-cs-task-hw'));}
    else if(el.hasAttribute('data-cs-task-ans-send'))csTaskAnswerSend(el.getAttribute('data-cs-task-ans-send'));
    else if(el.hasAttribute('data-cs-task-ans-cancel')){window._csTaskUi=null;rerender();}
    else if(el.tagName==='SUMMARY'){window._csTasksMore=!el.parentElement.open;}
  });
  // Szkic odpowiedzi przetrwa odświeżenie ekranu.
  document.addEventListener('input',e=>{
    if(e.target&&e.target.id==='cs-coach-reply'&&window._csCoach)window._csCoach.draft=e.target.value;
    if(e.target&&e.target.id==='cs-task-ans'&&window._csTaskUi)window._csTaskUi.draft=e.target.value;
  });
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',installHooks);else installHooks();
  setTimeout(installHooks,0);

  Object.assign(window,{csTodayHTMLW,csCtMeasure,ctTilesData,ctDayItems,ctPlatesSVG,csTodayHTMLB,csCoachMsgHTML,csCoachUnread,csCoachSend,csDayTasks,csDailyTasksHTML,csTaskNeed,csTaskAnswerSend,csTaskResolvePending,csRegLineHTML,csFirstStepsHTML,csTodayDateLabel,csTodayInstallHooks:installHooks});
})();
