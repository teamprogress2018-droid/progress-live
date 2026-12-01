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

  /* ── Ekran ── */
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

  Object.assign(window,{csTodayHTMLB,csCoachMsgHTML,csCoachUnread,csCoachSend,csDayTasks,csDailyTasksHTML,csTaskNeed,csTaskAnswerSend,csTaskResolvePending,csRegLineHTML,csFirstStepsHTML,csTodayDateLabel,csTodayInstallHooks:installHooks});
})();
