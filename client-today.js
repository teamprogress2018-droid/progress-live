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

  /* ══ Wariant C „Makieta Piotra” (Progress Clean, domyślny): powitanie z awatarem → ciemna karta treningu
   *   → wiadomość od trenera (jeden wiersz) → 4 kafelki (Cel · Plan · Postępy · Pomiary) → „Na dziś” (trening, samopoczucie,
   *   zadania) → regularność z dniami tygodnia → pakiety do opłacenia. Starsze układy: ?today=b, ?today=a. ══ */
  if(typeof CS_ICONS==='object')Object.assign(CS_ICONS,{
    target:'<circle cx="12" cy="12" r="9"></circle><circle cx="12" cy="12" r="5"></circle><circle cx="12" cy="12" r="1.5"></circle>',
    flame:'<path d="M12 2c1.2 3.6 5 5.4 5 10a5 5 0 0 1-10 0c0-2.2 1.1-3.8 2.2-4.8.1 2.1 1 3.3 2.3 3.6-.4-3.1.1-5.9.5-8.8Z"></path>',
    tape:'<rect x="3" y="7" width="15" height="10" rx="5"></rect><circle cx="10.5" cy="12" r="2"></circle><path d="M18 12h3v5h-7"></path>',
    smile:'<circle cx="12" cy="12" r="9"></circle><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0"></path><path d="M9 9.5h.01"></path><path d="M15 9.5h.01"></path>',
    sun:'<circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"></path>',
    moon:'<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"></path>',
    bars:'<path d="M6 20V12"></path><path d="M12 20V6"></path><path d="M18 20v-9"></path>'
  });
  const initials=n=>String(n||'').trim().split(/\s+/).slice(0,2).map(w=>w.charAt(0).toUpperCase()).join('')||'?';
  function trainerAvatar(){
    const p=(window.SETTINGS||{}).profile||{};
    return p.avatarUrl?`<img src="${esc(p.avatarUrl)}" alt="" loading="lazy">`:`<span>${esc(initials(trainerName()))}</span>`;
  }
  function clientAvatar(c){
    const u=c&&(c.avatarUrl||c.photoUrl);
    return u?`<img src="${esc(u)}" alt="" loading="lazy">`:`<span>${esc(initials(c&&c.name))}</span>`;
  }
  /** Ciemna karta treningu ze zdjęciem (dzień treningowy i trening w toku; inne stany = karta z csTodayCardHTML). */
  function csTrainCardC(c,st){
    const slot=st.slot||{};
    const ip=st.inProgress&&!st.inProgress.completeLocal?st.inProgress:null;
    if(!(ip||slot.kind==='workout')||!slot.plan||typeof csDayTitle!=='function')return `<div class="cs-train-wrap">${csTodayCardHTML(c,st)}</div>`;
    const t=csDayTitle(slot.day,slot.dayIdx);
    const raw=String(slot.day&&(slot.day.day||slot.day.name)||'');
    const dayNo=Number(slot.dayIdx)+1;
    // „Dzień 2 – Pull + Legs (B)”: numer dnia + nazwa (bez powtórzeń, gdy nazwa w planie ma już numer).
    const title=/^dzie[ńn]\s*\d+\s*[–—-]\s*\S/i.test(raw)?raw.replace(/\s*[—-]\s*/,' – '):(t.title&&!/^dzie[ńn]\s*\d+$/i.test(t.title)?`Dzień ${dayNo} – ${t.title}`:(raw||`Dzień ${dayNo}`));
    const start=`csStart('${esc(slot.plan.id)}',${Number(slot.dayIdx)||0})`;
    const sets=ip?Number(ip.confirmedSets||0):0;
    const meta=ip?`<p class="cs-train-meta">Zapisano ${sets} ${typeof csPlural==='function'?csPlural(sets,'serię','serie','serii'):'serie'}${ip.syncState==='local'?' · na telefonie':''}</p>`:(typeof csMetaLine==='function'?csMetaLine(slot.day):'');
    return `<section class="cs-card cs-train-c${ip?' is-progress':''}" data-cap-swipe-plan data-cs-train-card>
      <div class="cs-train-kicker">${ico('calendar',16)}${ip?'Trening w toku':'Twój trening'}</div>
      <h2 class="cs-card-title cs-train-title">${esc(title)}</h2>
      ${meta}
      <button type="button" class="cs-btn cs-btn-primary cs-train-go" onclick="${start}">${typeof CS_PLAY_ICON!=='undefined'?CS_PLAY_ICON:''}${ip?'Kontynuuj trening':'Rozpocznij trening'}</button>
    </section>`;
  }
  /** Wiadomość od trenera w jednym wierszu: dotknięcie otwiera czat (tam odpowiedź i „przeczytane”). */
  function csCoachRowC(c){
    if(typeof csChatVisible==='function'&&!csChatVisible())return '';
    const unread=csCoachUnread(c);
    if(!unread.length)return '';
    const pick=['personal','group','auto'].map(k=>unread.filter(m=>coachKind(m)===k).pop()).find(Boolean)||unread[unread.length-1];
    if(pick.praiseFor&&typeof praiseTodayCardHTML==='function'&&praiseTodayCardHTML(c))return '';
    const kind=coachKind(pick);
    const txt=typeof msgDisplayText==='function'?msgDisplayText(pick):String(pick.text||'');
    const title=kind==='personal'?'Wiadomość od trenera':kind==='group'?'Wiadomość do Twojej grupy':'Wiadomość automatyczna';
    return `<button type="button" class="cs-card cs-coach-c" data-cs-coach data-cs-coach-chat data-cs-coach-kind="${kind}" aria-label="${esc(title)}: ${esc(txt.slice(0,140))}. Otwórz czat">
      <span class="cs-coach-av" aria-hidden="true">${trainerAvatar()}</span>
      <span class="cs-coach-c-main"><b>${esc(title)}</b><span class="cs-coach-c-txt">${esc(txt)}</span></span>
      <span class="cs-coach-c-side" aria-hidden="true"><span class="cs-coach-dot"></span>${ico('chevron',18)}</span>
      <span class="sr-only">${unread.length>1?unread.length+' nowe wiadomości':'Nowa wiadomość'}</span>
    </button>`;
  }
  /** 4 kafelki: Cel (realizacja planu z 4 tygodni — to samo co w Postępach), Plan (długość), Postępy (siła), Pomiary. */
  function csTilesC(c,st){
    const days=typeof csDoneDays==='function'?csDoneDays(c):[];
    const reg=typeof ptRegularityInfo==='function'?ptRegularityInfo(c,days):null;
    const pct=reg?reg.pct:null;
    const R=15,L=2*Math.PI*R,off=pct==null?L:L*(1-Math.min(100,pct)/100);
    const ring=`<svg class="cs-tile-ring" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="${R}" class="bg"/><circle cx="18" cy="18" r="${R}" class="fg" stroke-dasharray="${L.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" transform="rotate(-90 18 18)"/></svg>`;
    const plan=st&&st.slot&&st.slot.plan||(typeof capClientPlan==='function'?capClientPlan(c):null);
    const weeks=plan&&Array.isArray(plan.weekKeys)?plan.weekKeys.length:0;
    const str=typeof cpgStrengthList==='function'?(cpgStrengthList(c)[0]||null):null;
    const gain=str&&str.d>0?str.d:0;
    const kg=v=>typeof cpgKg==='function'?cpgKg(v):String(v).replace('.',',');
    const bmOn=!(typeof bmFeatureOn==='function'&&!bmFeatureOn(c))&&!(typeof privacyHealthAllowed==='function'&&!privacyHealthAllowed(c));
    const planOk=typeof capClientSectionVisible!=='function'||capClientSectionVisible('plan');
    const tiles=[
      `<button type="button" class="cs-tile" data-cs-tile="goal" onclick="setClientLiveScreen('progress')" aria-label="Cel: realizacja planu ${pct==null?'jeszcze bez wyniku':pct+' procent'}${reg?', ostatnie '+reg.weeks+' tyg.':''}. Zobacz postępy"><span class="cs-tile-ico">${ico('target',24)}</span><b class="cs-tile-lbl">Cel</b><span class="cs-tile-val">${ring}${pct==null?'—':pct+'%'}</span></button>`,
      planOk?`<button type="button" class="cs-tile" data-cs-tile="plan" onclick="setClientLiveScreen('plan')" aria-label="Plan${weeks?': '+weeks+' tygodnie':''}. Otwórz plan"><span class="cs-tile-ico">${ico('calendar',24)}</span><b class="cs-tile-lbl">Plan</b><span class="cs-tile-sub">${weeks?weeks+' tyg.':plan?'Twój plan':'—'}</span></button>`:'',
      `<button type="button" class="cs-tile" data-cs-tile="progress" onclick="setClientLiveScreen('progress')" aria-label="Postępy${gain?': plus '+kg(gain)+' kilograma w ćwiczeniu '+esc(str.name):''}"><span class="cs-tile-ico">${ico('bars',24)}</span><b class="cs-tile-lbl">Postępy</b><span class="cs-tile-sub${gain?' is-up':''}">${gain?'↑ +'+esc(kg(gain))+' kg':'Zobacz'}</span></button>`,
      bmOn?`<button type="button" class="cs-tile" data-cs-tile="measure" data-cs-tile-measure aria-label="Pomiary: dodaj pomiar"><span class="cs-tile-ico">${ico('tape',24)}</span><b class="cs-tile-lbl">Pomiary</b><span class="cs-tile-sub">Dodaj</span></button>`:''
    ].filter(Boolean);
    return `<nav class="cs-tiles cs-tiles-${tiles.length}" aria-label="Skróty">${tiles.join('')}</nav>`;
  }
  /** „Na dziś”: trening (gdy dzień treningowy), krótka ankieta samopoczucia, potem zadania i nawyki od trenera. */
  function csTodayListC(c,st){
    const slot=st.slot||{};
    const today=ymd();
    const ip=st.inProgress&&!st.inProgress.completeLocal?st.inProgress:null;
    // „Wykonaj trening” jest zrobione tylko po ZAKOŃCZONYM treningu z dzisiaj (aplikacja, Trening Live, sala).
    // Trening w toku (także zapisany w telefonie) i zaplanowane spotkania z kalendarza tego nie odhaczają.
    const finished=(typeof csDoneSessions==='function'?csDoneSessions(c):[]).some(s=>String(s.date||'').slice(0,10)===today&&['client','live','sala'].includes(s.source)&&(!ip||s.id!==ip.sessionId))
      ||!!(st.inProgress&&st.inProgress.completeLocal);
    const auto=[];
    if(slot.kind==='workout'||slot.kind==='done'||ip||finished){
      const start=slot.plan?`csStart('${esc(slot.plan.id)}',${Number(slot.dayIdx)||0})`:`setClientLiveScreen('train')`;
      const done=!ip&&finished;
      auto.push({key:'workout',done,title:ip?'Dokończ trening':'Wykonaj trening',act:done?"setClientLiveScreen('progress')":start});
    }
    if(typeof readyEnabled==='function'&&readyEnabled()&&(slot.kind==='workout'||ip)){
      const r=typeof readyGet==='function'?readyGet():null;
      auto.push({key:'ready',done:!!r,title:'Samopoczucie (krótka ankieta)',act:'csReadyOpen()'});
    }
    const tasks=csDayTasks(c,today);
    const n=auto.length+tasks.length;
    if(!n)return '';
    const done=auto.filter(x=>x.done).length+tasks.filter(x=>x.done).length;
    const check=d=>`<span class="cs-tc-dot${d?' is-done':''}" aria-hidden="true">${d?ico('check',14):''}</span>`;
    const autoRow=x=>`<li class="cs-tc${x.done?' is-done':''}" data-cs-today-item="${x.key}"><button type="button" class="cs-tc-row" onclick="${x.act}">
      ${check(x.done)}<span class="cs-tc-t">${esc(x.title)}</span>${ico('chevron',16)}<span class="sr-only">${x.done?', zrobione':', do zrobienia'}</span></button></li>`;
    // Zadanie od trenera: kółko odhacza (zwykłe zadanie / nawyk), tytuł otwiera szczegóły (opis, termin, załącznik).
    const taskRow=x=>{
      const t=x.t,open=window._csTaskOpen===t.id||(window._csTaskUi&&window._csTaskUi.answer===t.id);
      if(open)return `<li class="cs-tc cs-tc-open" data-cs-tc-open="${esc(t.id)}"><ul class="cs-task-list">${taskRowHTML(x)}</ul><button type="button" class="cs-link cs-tc-close" data-cs-tc-toggle="${esc(t.id)}">Zwiń</button></li>`;
      const toggle=!(t.need&&!x.done)&&x.kind!=='homework';
      return `<li class="cs-tc${x.done?' is-done':''}" data-cs-task="${esc(t.id)}">
        ${toggle?`<button type="button" class="cs-tc-check" data-cs-task-check="${esc(t.id)}" aria-pressed="${x.done?'true':'false'}" aria-label="${x.done?'Zrobione: ':'Odhacz: '}${esc(t.title)}">${check(x.done)}</button>`:`<span class="cs-tc-check">${check(x.done)}</span>`}
        <button type="button" class="cs-tc-row cs-tc-more" data-cs-tc-toggle="${esc(t.id)}" aria-expanded="false"><span class="cs-tc-t">${esc(t.title)}</span>${ico('chevron',16)}<span class="sr-only">, szczegóły</span></button></li>`;
    };
    const rows=auto.map(autoRow).concat(tasks.map(taskRow));
    const vis=rows.slice(0,3),rest=rows.slice(3);
    return `<section class="cs-card cs-tasks cs-tasks-c" data-cs-tasks aria-labelledby="cs-tasks-h">
      <div class="cs-tasks-head"><h2 class="cs-tasks-h" id="cs-tasks-h">Na dziś</h2>${rest.length
        // Więcej niż 3 pozycje: licznik w nagłówku jest przyciskiem „Wszystkie” (bez dodatkowej linii pod listą).
        ?`<button type="button" class="cs-tasks-count cs-tc-all${done===n?' is-all':''}" data-cs-tasks-count data-cs-tc-all aria-expanded="${window._csTasksMore?'true':'false'}" aria-label="${done} z ${n} zrobione. ${window._csTasksMore?'Pokaż mniej':'Pokaż wszystkie'}">${done} z ${n} · ${window._csTasksMore?'mniej':'wszystkie'}${ico(window._csTasksMore?'down':'chevron',14)}</button>`
        :`<span class="cs-tasks-count${done===n?' is-all':''}" data-cs-tasks-count aria-label="${done} z ${n} zrobione">${done} z ${n}</span>`}</div>
      <ul class="cs-tc-list">${vis.join('')}${window._csTasksMore?rest.join(''):''}</ul>
    </section>`;
  }
  /** Regularność: „W tym tygodniu: k z n” i 7 kółek Pn–Nd (zielone = dzień z treningiem, obramowane = dziś). */
  function csWeekRowC(c,st){
    const plan=st&&st.slot&&st.slot.plan;
    const target=typeof csWeekTarget==='function'?csWeekTarget(c,plan):0;
    const today=ymd();
    const mon=typeof csMonday==='function'?csMonday(today):today;
    const set=new Set(typeof csDoneDays==='function'?csDoneDays(c):[]);
    const names=['Pn','Wt','Śr','Cz','Pt','So','Nd'];
    const add=(d,k)=>typeof csAddDays==='function'?csAddDays(d,k):d;
    const done=names.filter((_,i)=>set.has(add(mon,i))).length;
    const days=names.map((nm,i)=>{const d=add(mon,i),on=set.has(d),isT=d===today;
      return `<span class="cs-wd${on?' is-on':''}${isT?' is-today':''}"><span class="cs-wd-n">${nm}</span><span class="cs-wd-c">${on?ico('check',14):''}</span></span>`;}).join('');
    const met=target&&done>=target;
    return `<button type="button" class="cs-card cs-week-c${met?' is-goal':''}" data-cs-reg onclick="setClientLiveScreen('progress')" aria-label="Regularność: w tym tygodniu ${Math.min(done,target||done)} z ${target||done} treningów. Zobacz postępy">
      <span class="cs-week-ico" aria-hidden="true">${ico('flame',24)}</span>
      <span class="cs-week-txt"><b>Regularność</b><span>${target?`W tym tygodniu: <b>${Math.min(done,target)} z ${target}</b>`:`W tym tygodniu: <b>${done}</b>`}</span></span>
      <span class="cs-week-days" aria-hidden="true">${days}</span>
    </button>`;
  }
  /** Pakiety: przy nieopłaconych krótki wiersz „Pakiety do opłacenia: N” + „Opłać” (rozwija kartę z „Zapłaciłem”). */
  function csPayRowC(c){
    const unpaid=c&&typeof clientUnpaidPackages==='function'?clientUnpaidPackages(c.id):[];
    const card=typeof csPayCardHTML==='function'?csPayCardHTML(c):'';
    if(!unpaid.length)return card;
    if(window._csPayOpen)return `<div class="cs-pay-open" data-cs-pay-open>${card}<button type="button" class="cs-link cs-pay-hide" data-cs-pay-toggle>Zwiń</button></div>`;
    // Cały wiersz jest przyciskiem (duży cel dotykowy), „Opłać ›” to tylko etykieta po prawej.
    return `<button type="button" class="cs-card cs-pay-row" data-cs-pay-row data-cs-pay-toggle aria-expanded="false" aria-label="${unpaid.length===1?'Pakiet do opłacenia':'Pakiety do opłacenia'}: ${unpaid.length}. Opłać">
      <span class="cs-pay-row-ico" aria-hidden="true">${ico('card',22)}</span>
      <span class="cs-pay-row-t">${unpaid.length===1?'Pakiet do opłacenia':'Pakiety do opłacenia'}: <b>${unpaid.length}</b></span>
      <span class="cs-pay-row-btn" aria-hidden="true">Opłać${ico('chevron',14)}</span></button>`;
  }
  function csTodayHTMLC(c){
    const st=csTodayState(c);
    const first=String(c.name||'').trim().split(/\s+/)[0]||'';
    const coach=csCoachRowC(c);
    const praise=(!coach||!csCoachUnread(c).some(m=>!m.praiseFor))&&typeof praiseTodayCardHTML==='function'?praiseTodayCardHTML(c):'';
    const date=csTodayDateLabel();
    return `<div class="cs-screen cs-today cs-today-c">
      <header class="cs-hello cs-hello-c"><span class="cs-hello-av" aria-hidden="true">${clientAvatar(c)}</span><span><h1 class="cs-h1">Cześć${first?', '+esc(first):''}!</h1><p class="cs-today-date">${esc(date.charAt(0).toUpperCase()+date.slice(1))}${st.slot&&st.slot.kind==='rest'&&!st.slot.weekComplete&&typeof csMissedRecent==='function'&&csMissedRecent(c)?' · możesz nadrobić trening, jeśli masz ochotę':''}</p></span></header>
      ${csTrainCardC(c,st)}
      ${typeof xpTodayHTML==='function'?xpTodayHTML(c,st):''}
      ${coach}
      ${csTilesC(c,st)}
      ${csTodayListC(c,st)}
      ${typeof csMeetingCardHTML==='function'?csMeetingCardHTML(c):''}
      ${praise}
      ${csWeekRowC(c,st)}
      ${typeof acTodayHTML==='function'?acTodayHTML(c):''}
      ${csFirstStepsHTML(c)}
      ${typeof pkcTodayCardHTML==='function'?pkcTodayCardHTML(c):''}
      ${csPayRowC(c)}
      ${typeof commsFeelLinkHTML==='function'?commsFeelLinkHTML():''}
    </div>`;
  }
  document.addEventListener('click',e=>{
    const el=e.target&&e.target.closest&&e.target.closest('[data-cs-pay-toggle],[data-cs-tile-measure],[data-cs-tc-toggle],[data-cs-tc-all]');
    if(!el)return;
    if(el.hasAttribute('data-cs-tc-toggle')){const id=el.getAttribute('data-cs-tc-toggle');window._csTaskOpen=window._csTaskOpen===id?null:id;if(window._csTaskUi&&window._csTaskUi.answer===id&&!window._csTaskOpen)window._csTaskUi=null;rerender();return;}
    if(el.hasAttribute('data-cs-tc-all')){window._csTasksMore=!window._csTasksMore;rerender();return;}
    if(el.hasAttribute('data-cs-pay-toggle')){window._csPayOpen=!window._csPayOpen;rerender();if(window._csPayOpen){const b=document.querySelector('[data-cs-pay-open] [data-cs-paid]');if(b)b.focus();}}
    else if(el.hasAttribute('data-cs-tile-measure')){window._cpgMeasure={open:true,values:{}};setClientLiveScreen('progress');setTimeout(()=>{const f=document.querySelector('[data-cpg-mf]');if(f){f.scrollIntoView&&f.scrollIntoView({block:'center'});f.focus();}},60);}
  });

  /* ══ Wariant D „Dzisiaj — makieta 4.12” (domyślny; C pod ?today=c): jedna karta treningu z jednym czerwonym przyciskiem
   *   → 2 kafelki (Postęp planu z paskiem · Progres siłowy) → „Na dziś” (Samopoczucie, Pomiary ciała, zadania trenera — bez
   *   powtórek treningu) → spotkanie / wiadomość tylko gdy są → niski pasek płatności „Sprawdź” tylko przy nieopłaconych.
   *   Liczby wyłącznie z istniejących danych (ptRegularityInfo, cpgStrengthList); brak danych = opis, nie zero. ══ */
  function csPlanTileD(c){
    const days=typeof csDoneDays==='function'?csDoneDays(c):[];
    const reg=typeof ptRegularityInfo==='function'?ptRegularityInfo(c,days):null;
    if(!reg)return `<button type="button" class="cs-card cs-dt cs-dt-plan is-empty" data-cs-dt="plan" data-cs-dt-empty onclick="setClientLiveScreen('progress')" aria-label="Postęp planu: jeszcze za mało danych. Zobacz postępy">
      <span class="cs-dt-h">${ico('target',20)}<b>Postęp planu</b></span>
      <span class="cs-dt-none">Zobaczysz po pierwszym tygodniu treningów</span></button>`;
    const pct=Math.max(0,Math.min(100,reg.pct));
    return `<button type="button" class="cs-card cs-dt cs-dt-plan" data-cs-dt="plan" onclick="setClientLiveScreen('progress')" aria-label="Postęp planu: ${pct} procent, ${reg.done} z ${reg.plan} treningów z ostatnich ${reg.weeks} tygodni. Zobacz postępy">
      <span class="cs-dt-h">${ico('target',20)}<b>Postęp planu</b></span>
      <span class="cs-dt-val" data-cs-dt-val>${pct}%</span>
      <span class="cs-dt-bar" aria-hidden="true"><span style="width:${pct}%"></span></span>
      <span class="cs-dt-note">${reg.done} z ${reg.plan} · ost. ${reg.weeks} tyg.</span></button>`;
  }
  function csStrengthTileD(c){
    const top=typeof cpgStrengthList==='function'?(cpgStrengthList(c)[0]||null):null;
    const kg=v=>typeof cpgKg==='function'?cpgKg(v):String(v).replace('.',',');
    const head=`<span class="cs-dt-h">${ico('bars',20)}<b>Progres siłowy</b></span>`;
    if(!top)return `<button type="button" class="cs-card cs-dt cs-dt-str is-empty" data-cs-dt="strength" data-cs-dt-empty onclick="setClientLiveScreen('progress')" aria-label="Progres siłowy: jeszcze brak porównania. Zobacz postępy">${head}<span class="cs-dt-none">Po 2 treningach z tym samym ćwiczeniem</span></button>`;
    const {a,z,d}=top;
    const val=d>0?'+'+kg(d)+' kg':(d===0&&z.reps>a.reps?'+'+(z.reps-a.reps)+' powt.':'Stabilnie');
    const up=d>0||(d===0&&z.reps>a.reps);
    return `<button type="button" class="cs-card cs-dt cs-dt-str" data-cs-dt="strength" onclick="setClientLiveScreen('progress')" aria-label="Progres siłowy: ${esc(val)} w ćwiczeniu ${esc(top.name)}. Zobacz postępy">
      ${head}<span class="cs-dt-val${up?' is-up':''}" data-cs-dt-val>${esc(val)}</span><span class="cs-dt-note">${esc(top.name)}</span></button>`;
  }
  /** „Na dziś”: Samopoczucie (jedno miejsce: ankieta przed treningiem albo zgłoszenie w dzień bez treningu), Pomiary ciała
   *  (zadanie trenera „dołącz pomiar” scala się z tym wierszem), potem zadania trenera. Bez wiersza treningu — karta wyżej. */
  function csTodayListD(c,st){
    const slot=st.slot||{};const today=ymd();
    const ip=st.inProgress&&!st.inProgress.completeLocal?st.inProgress:null;
    const rows=[];
    if(typeof readyEnabled==='function'&&readyEnabled()&&(slot.kind==='workout'||ip)){
      const r=typeof readyGet==='function'?readyGet():null;
      rows.push({key:'feel',ico:'smile',title:'Samopoczucie',done:!!r,act:'Wypełnij',attr:'onclick="csReadyOpen()"'});
    }else if(typeof commsFeelLinkHTML==='function'){
      rows.push({key:'feel',ico:'smile',title:'Samopoczucie',done:false,act:'Zgłoś',attr:'data-act="comms-feel"'});
    }
    let tasks=csDayTasks(c,today);
    const bmOn=!(typeof bmFeatureOn==='function'&&!bmFeatureOn(c))&&!(typeof privacyHealthAllowed==='function'&&!privacyHealthAllowed(c));
    if(bmOn){
      const mt=tasks.find(x=>x.t.need==='measure');
      const measured=(window.METRIC_ENTRIES||[]).some(e=>e&&e.clientId===c.id&&String(e.date||'').slice(0,10)===today);
      if(mt)tasks=tasks.filter(x=>x!==mt);
      const done=mt?mt.done:measured;
      rows.push({key:'measure',ico:'tape',title:'Pomiary ciała',sub:mt?'Prośba trenera':'',done,act:'Dodaj',attr:mt&&!mt.done?`data-cs-task-need="${esc(mt.t.id)}"`:'data-cs-tile-measure'});
    }
    // Progress Recovery (recovery.js): wiersz tylko przy rezerwacji na dziś/jutro albo poleceniu trenera.
    const rc=typeof rcTodayRow==='function'?rcTodayRow(c):null;if(rc)rows.push(rc);
    const own=rows.map(x=>`<li class="cs-dl${x.done?' is-done':''}" data-cs-today-item="${x.key}"><button type="button" class="cs-dl-row" ${x.attr}>
        <span class="cs-dl-ico" aria-hidden="true">${ico(x.done?'check':x.ico,20)}</span>
        <span class="cs-dl-t"><b>${esc(x.title)}</b>${x.sub?`<small>${esc(x.sub)}</small>`:''}</span>
        <span class="cs-dl-act">${x.done?'Zrobione':esc(x.act)}${x.done?'':ico('chevron',16)}</span>
        <span class="sr-only">${x.done?', zrobione':''}</span></button></li>`);
    const taskRow=x=>{
      const t=x.t,open=window._csTaskOpen===t.id||(window._csTaskUi&&window._csTaskUi.answer===t.id);
      if(open)return `<li class="cs-dl cs-tc-open" data-cs-tc-open="${esc(t.id)}"><ul class="cs-task-list">${taskRowHTML(x)}</ul><button type="button" class="cs-link cs-tc-close" data-cs-tc-toggle="${esc(t.id)}">Zwiń</button></li>`;
      const toggle=!(t.need&&!x.done)&&x.kind!=='homework';
      return `<li class="cs-dl${x.done?' is-done':''}" data-cs-task="${esc(t.id)}">
        ${toggle?`<button type="button" class="cs-dl-check" data-cs-task-check="${esc(t.id)}" aria-pressed="${x.done?'true':'false'}" aria-label="${x.done?'Zrobione: ':'Odhacz: '}${esc(t.title)}"><span class="cs-tc-dot${x.done?' is-done':''}" aria-hidden="true">${x.done?ico('check',14):''}</span></button>`:`<span class="cs-dl-check"><span class="cs-tc-dot" aria-hidden="true"></span></span>`}
        <button type="button" class="cs-dl-row" data-cs-tc-toggle="${esc(t.id)}" aria-expanded="false"><span class="cs-dl-t"><b>${esc(t.title)}</b></span><span class="cs-dl-act">${x.done?'Zrobione':'Szczegóły'}${x.done?'':ico('chevron',16)}</span></button></li>`;
    };
    const all=own.concat(tasks.map(taskRow));
    if(!all.length)return '';
    const vis=all.slice(0,3),rest=all.slice(3);
    return `<section class="cs-card cs-dlist" data-cs-tasks aria-labelledby="cs-dl-h">
      <div class="cs-dl-head"><h2 class="cs-dl-h" id="cs-dl-h">Na dziś</h2>${rest.length?`<button type="button" class="cs-link cs-dl-all" data-cs-tc-all aria-expanded="${window._csTasksMore?'true':'false'}">${window._csTasksMore?'Mniej':'Wszystkie ('+all.length+')'}</button>`:''}</div>
      <ul class="cs-dl-list">${vis.join('')}${window._csTasksMore?rest.join(''):''}</ul>
    </section>`;
  }
  /** Płatności: niski pasek tylko przy nieopłaconych pakietach; „Sprawdź” rozwija kartę z „Zapłaciłem”. */
  function csPayRowD(c){
    const unpaid=c&&typeof clientUnpaidPackages==='function'?clientUnpaidPackages(c.id):[];
    if(!unpaid.length)return '';
    const card=typeof csPayCardHTML==='function'?csPayCardHTML(c):'';
    if(window._csPayOpen)return `<div class="cs-pay-open" data-cs-pay-open>${card}<button type="button" class="cs-link cs-pay-hide" data-cs-pay-toggle>Zwiń</button></div>`;
    return `<button type="button" class="cs-card cs-pay-d" data-cs-pay-row data-cs-pay-toggle aria-expanded="false" aria-label="${unpaid.length===1?'Pakiet do opłacenia':'Pakiety do opłacenia'}: ${unpaid.length}. Sprawdź">
      <span class="cs-pay-d-ico" aria-hidden="true">${ico('card',20)}</span>
      <span class="cs-pay-d-t">${unpaid.length===1?'Pakiet do opłacenia':'Pakiety do opłacenia'}: <b>${unpaid.length}</b></span>
      <span class="cs-pay-d-btn" aria-hidden="true">Sprawdź${ico('chevron',14)}</span></button>`;
  }
  /* UX 3.0 (P1 #16, Progress Journey): karta programu wielotygodniowego — gdzie klientka jest („Tydzień 3 z 12 · Fundament”)
   * i co ją czeka (etapy z faz planu). Tydzień = ten sam licznik co trening klientki i Trening Live trenera (cwPlanWeek).
   * Plan 1-tygodniowy albo bez faz: brak karty. */
  function csProgramStages(plan){
    const keys=plan.weekKeys||[];const out=[];
    keys.forEach((k,i)=>{
      const st=String((plan.phases||{})[k]||'').split(/\s+[—–-]\s+/)[0].trim();
      if(!st||/^tydzie/i.test(st)||/deload/i.test(st))return;
      const last=out[out.length-1];
      if(last&&last.name===st)last.to=i;else out.push({name:st,from:i,to:i});
    });
    // Ten sam etap może wrócić (deload w środku) — łączymy sąsiednie, a powtórki etapu traktujemy jako brak podziału.
    return out.length>=2&&out.length<=4&&new Set(out.map(x=>x.name)).size===out.length?out:[];
  }
  function csProgramCardD(c,st){
    const plan=st&&st.slot&&st.slot.plan||(typeof capClientPlan==='function'?capClientPlan(c):null);
    const pw=plan&&typeof cwPlanWeek==='function'?cwPlanWeek(plan):null;
    if(!pw)return '';
    const stages=csProgramStages(plan);
    const cur=stages.find(x=>pw.idx>=x.from&&pw.idx<=x.to);
    const stageNo=cur?stages.indexOf(cur)+1:0;
    const pct=Math.round((pw.idx+1)/pw.n*100);
    const planOk=typeof capClientSectionVisible!=='function'||capClientSectionVisible('plan');
    const sub=cur?`Etap ${stageNo} z ${stages.length}: ${cur.name}`:(pw.phase&&!/^tydzie/i.test(pw.phase)?pw.phase:'');
    const segs=Array.from({length:pw.n},(_,i)=>`<i class="${i<pw.idx?'is-done':i===pw.idx?'is-cur':''}"></i>`).join('');
    const chips=stages.length?`<ol class="cs-prg-stages" aria-label="Etapy programu">${stages.map((x,i)=>`<li class="${x===cur?'is-cur':i<stageNo-1?'is-done':''}"${x===cur?' aria-current="step"':''}><b>${esc(x.name)}</b><span>tyg. ${x.from+1}–${x.to+1}</span></li>`).join('')}</ol>`:'';
    return `<button type="button" class="cs-card cs-prg" data-cs-program onclick="setClientLiveScreen('${planOk?'plan':'progress'}')" aria-label="Twój program ${esc(plan.name||'')}: tydzień ${pw.idx+1} z ${pw.n}${sub?', '+esc(sub):''}. Otwórz plan">
      <span class="cs-prg-k">${ico('calendar',18)}<span>Twój program</span></span>
      <span class="cs-prg-name">${esc(plan.name||'Plan treningowy')}</span>
      <span class="cs-prg-week"><b data-cs-program-week>Tydzień ${pw.idx+1} z ${pw.n}</b>${sub?`<span> · ${esc(sub)}</span>`:''}</span>
      <span class="cs-prg-bar" style="grid-template-columns:repeat(${pw.n},minmax(0,1fr))" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="Postęp programu">${segs}</span>
      ${chips}
    </button>`;
  }
  window.csProgramCardD=csProgramCardD;
  /** Kafelki statystyk: tylko te z danymi (początkująca nie widzi pustych „Zobaczysz po…”). */
  function csTilesD(c){
    const tiles=[csPlanTileD(c),csStrengthTileD(c)].filter(t=>t&&!/data-cs-dt-empty/.test(t));
    return tiles.length?`<div class="cs-dtiles${tiles.length===1?' cs-dtiles-1':''}">${tiles.join('')}</div>`:'';
  }
  function csTodayHTMLD(c){
    const st=csTodayState(c);
    const first=String(c.name||'').trim().split(/\s+/)[0]||'';
    const coach=csCoachRowC(c);
    const praise=(!coach||!csCoachUnread(c).some(m=>!m.praiseFor))&&typeof praiseTodayCardHTML==='function'?praiseTodayCardHTML(c):'';
    const date=csTodayDateLabel();
    return `<div class="cs-screen cs-today cs-today-c cs-today-d">
      <header class="cs-hello cs-hello-c"><span class="cs-hello-av" aria-hidden="true">${clientAvatar(c)}</span><span><h1 class="cs-h1">Cześć${first?', '+esc(first):''}!</h1><p class="cs-today-date">${esc(date.charAt(0).toUpperCase()+date.slice(1))}${st.slot&&st.slot.kind==='rest'&&!st.slot.weekComplete&&typeof csMissedRecent==='function'&&csMissedRecent(c)?' · możesz nadrobić trening, jeśli masz ochotę':''}</p></span></header>
      ${csProgramCardD(c,st)}
      ${csTrainCardC(c,st)}
      ${typeof xpTodayHTML==='function'?xpTodayHTML(c,st):''}
      ${csTilesD(c)}
      ${coach}
      ${csTodayListD(c,st)}
      ${typeof csMeetingCardHTML==='function'?csMeetingCardHTML(c):''}
      ${praise}
      ${typeof acTodayHTML==='function'?acTodayHTML(c):''}
      ${csFirstStepsHTML(c)}
      ${typeof pkcTodayCardHTML==='function'?pkcTodayCardHTML(c):''}
      ${csPayRowD(c)}
    </div>`;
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

  Object.assign(window,{csTodayHTMLB,csTodayHTMLC,csTodayHTMLD,csTodayListD,csPlanTileD,csStrengthTileD,csPayRowD,csTilesC,csTodayListC,csWeekRowC,csCoachRowC,csPayRowC,csCoachMsgHTML,csCoachUnread,csCoachSend,csDayTasks,csDailyTasksHTML,csTaskNeed,csTaskAnswerSend,csTaskResolvePending,csRegLineHTML,csFirstStepsHTML,csTodayDateLabel,csTodayInstallHooks:installHooks});
})();
