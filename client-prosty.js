/* Tryb prosty aplikacji klienta (gałąź feature/tryb-prosty, makiety Piotra 8.12) — dla osób początkujących.
 * Pełna aplikacja (obecna) zostaje dla bardziej zaawansowanych. Tryb wybiera trener dla każdego klienta:
 * profil klienta → Plan → „Wygląd aplikacji klienta” (pole client.appMode = 'simple' | 'full'; brak = pełna).
 * Podgląd dla trenera i testów: ?widok=prosty / ?widok=pelny.
 *
 *  Pasek: Dzisiaj · Plan · Postępy · Trener.
 *  Dzisiaj: „Cześć, [imię]” → karta „Trening na dziś” (N min · K ćwiczeń, „Zacznij trening”) → „Napisz do [trenera]”.
 *  Ćwiczenie: „‹ Ćwiczenie k z n” → film → nazwa → „Seria k z n” → „Plan trenera: 6 kg × 10” → pola Ciężar (kg) | Powtórzenia
 *     (już wpisane wartości z planu, ołówek = można zmienić) → „Zapisz serię”.
 *  Przerwa: „Przerwa” → „✓ Zapisano serię · 7,5 kg × 8” → kółko z czasem → „Wstrzymaj” / „+15 s” → „Następna seria …”
 *     → „Jestem gotowa/gotowy”; dotknięcie „Zapisano serię” otwiera poprawkę (Piotr 27.12: bez osobnego linku na dole). Sygnał na końcu — jak dotąd (dźwięk / wibracja / głos).
 *  Plan: „Mój plan”, nazwa programu, „Tydzień k z N”, lista treningów tygodnia (Zrobione / Następny), „Zobacz trening”.
 *  Postępy: „k z n treningów w tym tygodniu” + drzewo; „Historia treningów” i „Pomiary” otwierają pełne Postępy.
 *  Trener: spotkanie, „Napisz do [trenera]”, „Pakiet i płatności”, a pod „Więcej opcji” cała dotychczasowa lista.
 *  Koniec treningu: „Świetna robota, [imię]!” (czas, serie, rekordy, zdanie od trenera client.finishMsg).
 * Dane, sesje, kolejka offline i reguły bez zmian — plik tylko owija istniejące funkcje i działa wyłącznie w trybie prostym.
 */
(function(){
  'use strict';
  const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const ico=(n,s)=>typeof csIcon==='function'?csIcon(n,s):'';
  const plural=(n,a,b,c)=>typeof csPlural==='function'?csPlural(n,a,b,c):b;
  const num=v=>typeof csNum==='function'?csNum(v):String(v==null?'':v).replace('.',',');
  const client=()=>(window.CL||[]).find(x=>x&&x.id===window._clientId)||null;
  const firstName=c=>String(c&&c.name||'').trim().split(/\s+/)[0]||'';

  // ?widok=prosty|pelny — czytane raz przy starcie (linki ?cs=… czyszczą adres).
  const URL_MODE=(()=>{try{const m=/[?&]widok=(prosty|pelny)\b/.exec(location.search||'');return m?m[1]:'';}catch(e){return '';}})();
  /** Tryb prosty: wybór trenera na karcie klienta (client.appMode), w podglądzie można wymusić ?widok=. */
  function cgsOn(c){
    if(window.CS_SIMPLE_OFF)return false;
    if(URL_MODE)return URL_MODE==='prosty';
    c=c||client();
    return !!c&&cgsMode(c)==='simple';
  }
  /* UX 3.0 (GUIDED / PRO): klientka może sama przełączyć wygląd. Wygrywa NOWSZA decyzja: trenera (client.appMode +
   * appModeAt) albo klientki (appModePref z konta albo z telefonu). client.appModeLock = tylko wybór trenera.
   * Plan, historia, postępy i trwający trening są wspólne — zmienia się tylko wygląd. */
  const PREF_KEY=id=>'pl_app_mode_v1:'+id;
  function cgsPref(c){
    let loc=null;try{loc=JSON.parse(localStorage.getItem(PREF_KEY(c.id))||'null');}catch(e){loc=null;}
    const ok=p=>p&&typeof p==='object'&&(p.mode==='simple'||p.mode==='full')&&typeof p.at==='string';
    const acc=ok(c.appModePref)?c.appModePref:null;loc=ok(loc)?loc:null;
    if(acc&&loc)return acc.at>=loc.at?acc:loc;
    return acc||loc;
  }
  /* Początkująca (poziom na karcie albo program „Silna od Podstaw”) bez wyboru trenera dostaje domyślnie Prosty.
   * Gdy trener wybrał wygląd (client.appMode) albo klientka sama — liczy się ich wybór, jak dotąd. */
  const CGS_BEGINNER_PROGRAMS={dp31:1};
  function cgsBeginnerDefault(c){
    if(!c)return false;
    if(String(c.level||'')==='poczatkujacy')return true;
    try{const p=typeof capClientPlan==='function'?capClientPlan(c):null;if(p&&CGS_BEGINNER_PROGRAMS[p.programId])return true;}catch(e){}
    return false;
  }
  function cgsTrainerMode(c){
    if(c.appMode==='simple'||c.appMode==='full')return c.appMode;
    return cgsBeginnerDefault(c)?'simple':'full';
  }
  function cgsMode(c){
    const tr=cgsTrainerMode(c);
    if(c.appModeLock===true)return tr;
    const p=cgsPref(c);
    return p&&p.at>String(c.appModeAt||'')?p.mode:tr;
  }
  async function cgsSelfSet(mode){
    const c=client();if(!c||!window._clientAppMode)return;
    mode=mode==='simple'?'simple':'full';
    if(c.appModeLock===true){if(typeof notify==='function')notify('Wygląd aplikacji ustawił Twój trener.');return;}
    if(cgsMode(c)===mode)return;
    const rec={mode,at:new Date().toISOString()};
    try{localStorage.setItem(PREF_KEY(c.id),JSON.stringify(rec));}catch(e){}
    const prev=c.appModePref;c.appModePref=rec;
    window._cgsSub=null;
    document.documentElement.classList.toggle('cs-simple-on',mode==='simple');
    if(typeof setClientLiveScreen==='function')try{setClientLiveScreen('trainer');}catch(e){renderSame();}else renderSame();
    let saved=false;
    try{if(window._setDoc&&window._doc&&window._db){await window._setDoc(window._doc(window._db,'clients',c.id),{appModePref:rec},{merge:true});saved=true;}}catch(e){saved=false;}
    if(!saved&&prev&&prev.at>rec.at)c.appModePref=prev;
    if(typeof notify==='function')notify((mode==='simple'?'Prosty wygląd włączony':'Pełny wygląd włączony')+(saved?'':' na tym telefonie')+' — plan i postępy bez zmian.');
  }
  function selfCardHTML(c){
    if(!c||!window._clientAppMode||document.body.classList.contains('client-preview-mode'))return '';
    const m=cgsMode(c),lock=c.appModeLock===true;
    const btn=(k,t,d)=>`<button type="button" role="radio" aria-checked="${m===k?'true':'false'}" class="cgs-mode${m===k?' is-on':''}" data-cgs-self="${k}"${lock?' disabled':''}><b>${t}</b><small>${d}</small></button>`;
    return `<section class="cs-card cgs-self" data-cgs-self-card aria-labelledby="cgs-self-h">
      <h2 id="cgs-self-h" class="cs-hub-h">Wygląd aplikacji</h2>
      <div class="cgs-modes" role="radiogroup" aria-labelledby="cgs-self-h">${btn('simple','Prosty','Prowadzi krok po kroku: jeden trening na dziś, duże przyciski.')}${btn('full','Pełny','Wszystkie opcje, statystyki i szczegóły serii.')}</div>
      <p class="cgs-self-note">${lock?'Wygląd ustawił Twój trener. Jeśli chcesz inny — napisz do niego.':'Plan, historia treningów i postępy zostają bez zmian.'}</p>
    </section>`;
  }

  if(typeof CS_ICONS==='object')Object.assign(CS_ICONS,{
    s_pause:'<rect x="6.5" y="5" width="3.5" height="14" rx="1"></rect><rect x="14" y="5" width="3.5" height="14" rx="1"></rect>',
    s_play:'<path d="M8 5.5v13l10.5-6.5z"></path>',
    s_dumbbell:'<path d="M6.5 7v10M3.5 9.5v5M17.5 7v10M20.5 9.5v5M6.5 12h11"></path>',
    s_pencil:'<path d="M4 20h4L19 9l-4-4L4 16v4Z"></path><path d="m13.5 6.5 4 4"></path>',
    s_timer:'<circle cx="12" cy="13" r="8"></circle><path d="M12 9v4l2.5 2.5"></path><path d="M9.5 2.5h5"></path>',
    s_layers:'<path d="m12 3 9 5-9 5-9-5 9-5Z"></path><path d="m3 13 9 5 9-5"></path>',
    s_trophy:'<path d="M8 21h8M12 17v4M7 4h10v4a5 5 0 0 1-10 0V4Z"></path><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"></path>',
    s_ruler:'<path d="M3 17 17 3l4 4L7 21z"></path><path d="m7 13 2 2M10 10l2 2M13 7l2 2"></path>'
  });

  function trainerName(){
    const S=window.SETTINGS||{};
    return (typeof getTrainerName==='function'?getTrainerName(''):'')||(S.contact&&S.contact.name)||(S.profile&&S.profile.name)||'';
  }
  const trainerFirst=()=>String(trainerName()).trim().split(/\s+/)[0]||'';
  /** „Napisz do Piotra” — dopełniacz imienia: zwykłe polskie końcówki, inne imiona — „Napisz do trenera”. */
  function trainerGen(){
    const n=trainerFirst();if(!n||!/^[A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż]+$/.test(n))return 'trenera';
    if(/eł$/i.test(n))return n.slice(0,-2)+'ła';          // Paweł → Pawła
    if(/ek$/i.test(n))return n.slice(0,-2)+'ka';          // Marek → Marka
    if(/[sznc]ia$/i.test(n))return n.slice(0,-1);         // Kasia → Kasi, Ania → Ani
    if(/ia$/i.test(n))return n.slice(0,-1)+'i';           // Natalia → Natalii
    if(/[lj]a$/i.test(n))return n.slice(0,-1)+'i';        // Ola → Oli
    if(/[kg]a$/i.test(n))return n.slice(0,-1)+'i';        // Jadwiga → Jadwigi
    if(/a$/i.test(n))return n.slice(0,-1)+'y';            // Anna → Anny
    if(/[bcćdfghjklłmnprsśtwzźż]$/i.test(n))return n+'a'; // Piotr → Piotra, Tomasz → Tomasza
    return 'trenera';
  }
  function genderOf(c){
    const g=String(c&&(c.gender||c.sex)||'').toLowerCase();
    if(/^(k|f|female|kobieta|w)/.test(g))return 'f';
    if(/^(m|male|mężczyzna|mezczyzna)/.test(g))return 'm';
    const n=firstName(c);if(!n)return '';
    return /a$/i.test(n)&&!/^(kuba|barnaba|bonawentura)$/i.test(n)?'f':'m';
  }

  /* ══════════════════════════ DZISIAJ ══════════════════════════ */
  function dayProgress(slot,ip){
    const total=((slot.day&&slot.day.exercises)||[]).length;
    if(ip&&typeof cwReadLocal==='function'){
      try{
        const d=cwReadLocal();const s=d&&d.state;
        if(s&&s.planId===(slot.plan&&slot.plan.id)&&Number(s.dayIdx)===Number(slot.dayIdx)&&Array.isArray(s.exercises))
          return {done:s.exercises.filter(e=>e&&(e.skipped||((e.sets||[]).length&&(e.sets||[]).every(x=>x&&x.done)))).length,total:s.exercises.length||total};
        // Wznowienie z bazy (bez szkicu w telefonie): postęp z zapisanych serii, nie „0 z N”.
        const r=(window.SE||[]).find(x=>x&&x.id===ip.sessionId);
        if(r&&Array.isArray(r.exercises)&&r.exercises.length)
          return {done:r.exercises.filter(e=>e&&(e.skipped||((e.sets||[]).length&&(e.sets||[]).length>=((e.plannedSets||[]).length||1)))).length,total:r.exercises.length};
      }catch(e){}
    }
    return {done:0,total};
  }
  function unreadFromTrainer(c){return !!(typeof clientHasUnreadFromTrainer==='function'&&clientHasUnreadFromTrainer(c.id));}
  function writeBtn(c,primary){
    if(typeof csChatVisible==='function'&&!csChatVisible())return '';
    const unread=unreadFromTrainer(c);
    return `<button type="button" class="cs-btn ${primary?'cs-btn-primary':'cs-btn-secondary'} cs-s-write" data-cs-s-write onclick="setClientLiveScreen('messages')" aria-label="Napisz do ${esc(trainerGen())}${unread?' — masz nową wiadomość':''}">
      ${ico('chat',20)}<span>Napisz do ${esc(trainerGen())}</span>${unread?'<span class="cs-s-dot" aria-hidden="true"></span>':''}</button>`;
  }
  function todayHTML(c){
    const st=typeof csTodayState==='function'?csTodayState(c):{slot:{kind:'noplan'}};
    const slot=st.slot||{};
    const ip=st.inProgress&&!st.inProgress.completeLocal?st.inProgress:null;
    let card;
    if((ip||slot.kind==='workout')&&slot.plan&&slot.day){
      const min=typeof csDurationMin==='function'?csDurationMin(slot.day):0;
      const pr=dayProgress(slot,ip);
      const meta=[min?min+' min':'',pr.total?pr.total+' '+plural(pr.total,'ćwiczenie','ćwiczenia','ćwiczeń'):''].filter(Boolean).join(' · ');
      card=`<section class="cs-card cs-s-train" data-cap-swipe-plan data-cs-s-train aria-labelledby="cs-s-train-h">
        <div class="cs-s-train-top"><span class="cs-s-train-ico" aria-hidden="true">${ico('s_dumbbell',30)}</span>
          <div><h2 class="cs-s-train-h" id="cs-s-train-h">${ip?'Trening w toku':'Trening na dziś'}</h2>
          <p class="cs-s-train-meta">${esc(ip&&pr.total?`${pr.done} z ${pr.total} ${plural(pr.total,'ćwiczenia','ćwiczeń','ćwiczeń')} za Tobą`:meta)}</p></div></div>
        <button type="button" class="cs-btn cs-btn-primary cs-s-cta" data-cs-s-start onclick="csStart('${esc(slot.plan.id)}',${Number(slot.dayIdx)||0})">${ip?'Kontynuuj trening':'Zacznij trening'}</button>
      </section>`;
    }else card=`<div class="cs-s-train-other">${typeof csTodayCardHTML==='function'?csTodayCardHTML(c,st):''}</div>`;
    const first=firstName(c);
    return `<div class="cs-screen cs-today cs-s cs-s-today" data-cs-simple>
      <h1 class="cs-h1 cs-s-h1">Cześć${first?', '+esc(first):''}</h1>
      ${card}
      ${typeof xpTodayHTML==='function'?xpTodayHTML(c,st):''}
      ${/Napisz do trenera/.test(card)?'':writeBtn(c,false)}
    </div>`;
  }

  /* ══════════════════════════ PLAN ══════════════════════════ */
  function planHTML(c,orig){
    const plan=typeof capClientPlan==='function'?capClientPlan(c):null;
    const open=window._csPlanOpen;
    if(!plan||(open&&open.planId===plan.id)||typeof csPlanRows!=='function')return orig;
    const rows=csPlanRows(c,plan);
    const goI=rows.findIndex(r=>r.inProgress);
    const nextI=rows.findIndex(r=>r.status==='planned'&&!r.inProgress);
    const ctaI=goI>=0?goI:nextI;
    // UX 3.0: tydzień programu jak w treningu klienta i Treningu Live (od startu planu), nie stałe plan.currentWeek.
    const pw=typeof cwPlanWeek==='function'?cwPlanWeek(plan):null;
    const wk=pw?{k:pw.idx+1,n:pw.n}:Array.isArray(plan.weekKeys)&&plan.weekKeys.length?{k:Math.max(0,plan.weekKeys.indexOf(plan.currentWeek))+1,n:plan.weekKeys.length}:null;
    const list=rows.map((r,i)=>{
      const done=r.status==='done',skipped=r.status==='skipped',next=i===nextI;
      const chip=done?'<span class="cs-s-chip is-done">Zrobione</span>':skipped?'<span class="cs-s-chip is-skip">Pominięty</span>':r.inProgress?'<span class="cs-s-chip is-next" data-cs-s-going>W toku</span>':next?'<span class="cs-s-chip is-next">Następny</span>':`<span class="cs-s-chev" aria-hidden="true">${ico('chevron',18)}</span>`;
      const lead=done?`<span class="cs-s-lead is-done" aria-hidden="true">${ico('check',16)}</span>`:`<span class="cs-s-lead" aria-hidden="true">${ico('calendar',18)}</span>`;
      const body=`${lead}<span class="cs-s-row-t"><b>${esc(r.when)} · ${esc(r.title)}</b></span>${chip}`;
      return skipped?`<li><div class="cs-s-row is-static">${body}</div></li>`:`<li><button type="button" class="cs-s-row${i===ctaI?' is-next':''}" data-cs-s-plan-row="${i}" onclick="csOpenPlanRow(${i})">${body}</button></li>`;
    }).join('');
    return `<div class="cs-screen cs-s cs-s-plan" data-cs-simple>
      <h1 class="cs-h1 cs-s-h1 cs-s-accent">Mój plan</h1>
      <p class="cs-s-sub">${esc(plan.name||'Plan treningowy')}</p>
      ${wk?`<p class="cs-s-week" data-cs-s-week>Tydzień ${wk.k} z ${wk.n}</p>`:''}
      <ul class="cs-s-rows">${list||'<li class="cs-lead">Brak treningów w tym tygodniu.</li>'}</ul>
      ${ctaI>=0?`<button type="button" class="cs-btn cs-btn-secondary cs-s-cta2" data-cs-s-plan-open onclick="csOpenPlanRow(${ctaI})">${goI>=0?'Wróć do treningu':'Zobacz trening'}</button>`:''}
    </div>`;
  }

  /* ══════════════════════════ POSTĘPY ══════════════════════════ */
  function progressHTML(c){
    const d=typeof ptData==='function'?ptData(c):null;
    const plan=typeof capClientPlan==='function'?capClientPlan(c):null;
    const target=typeof csWeekTarget==='function'?csWeekTarget(c,plan):0;
    const done=typeof csWeekDone==='function'?csWeekDone(c):(d?d.weekDone:0);
    const big=target?`${done} z ${target}`:String(done);
    const tree=d&&typeof ptTreeSVG==='function'?ptTreeSVG(d.n,{label:'Twoje drzewo: '+d.total+' '+plural(d.total,'trening','treningi','treningów'),fit:true}):'';
    const row=(key,icon,label)=>`<li><button type="button" class="cs-s-row" data-cs-s-prog="${key}">${'<span class="cs-s-lead" aria-hidden="true">'+ico(icon,20)+'</span>'}<span class="cs-s-row-t"><b>${label}</b></span><span class="cs-s-chev" aria-hidden="true">${ico('chevron',18)}</span></button></li>`;
    const body=typeof bmFeatureOn!=='function'||bmFeatureOn(c);
    return `<div class="cs-screen cs-s cs-s-prog" data-cs-simple>
      <h1 class="cs-h1 cs-s-h1 cs-s-accent">Postępy</h1>
      <section class="cs-card cs-s-week-card" data-cs-s-weekcard aria-label="${esc(big)} ${plural(target||done,'trening','treningi','treningów')} w tym tygodniu">
        <div class="cs-s-week-num"><b>${esc(big)}</b><span>${plural(target||done,'treningu','treningów','treningów')} w tym tygodniu</span></div>
        ${tree?`<div class="cs-s-tree">${tree}</div>`:''}
      </section>
      <ul class="cs-s-rows">${row('history','s_dumbbell','Historia treningów')}${body?row('body','s_ruler','Pomiary'):''}</ul>
    </div>`;
  }
  /** „Historia treningów” / „Pomiary” — dotychczasowe Postępy z „‹ Postępy” na górze. */
  function progressSubHTML(c,orig,view){
    return `<div class="cs-s-subwrap" data-cs-simple-sub="${esc(view)}"><button type="button" class="cs-link cs-s-back" data-cs-s-back="progress">${ico('back',18)}<span>Postępy</span></button>${orig}</div>`;
  }

  /* ══════════════════════════ TRENER ══════════════════════════ */
  function trainerHTML(c,orig){
    const sub=window._cgsSub;
    if(sub&&sub.screen==='trainer'&&sub.view==='pay'){
      const pay=typeof csPayCardHTML==='function'?csPayCardHTML(c):'';
      return `<div class="cs-screen cs-s" data-cs-simple-sub="pay"><button type="button" class="cs-link cs-s-back" data-cs-s-back="trainer">${ico('back',18)}<span>Trener</span></button>
        <h1 class="cs-h1 cs-s-h1">Pakiet i płatności</h1>${pay||'<p class="cs-lead">Nie masz teraz żadnego pakietu.</p>'}</div>`;
    }
    if(sub&&sub.screen==='trainer'&&sub.view==='tasks'){
      let st=null;try{st=typeof csTodayState==='function'?csTodayState(c):null;}catch(e){st=null;}
      const list=st&&typeof csTodayListD==='function'?csTodayListD(c,st):'';
      return `<div class="cs-screen cs-s" data-cs-simple-sub="tasks"><button type="button" class="cs-link cs-s-back" data-cs-s-back="trainer">${ico('back',18)}<span>Trener</span></button>
        <h1 class="cs-h1 cs-s-h1">Na dziś</h1>${list||'<p class="cs-lead">Na dziś nie masz zadań od trenera.</p>'}</div>`;
    }
    const meet=typeof csMeetingCardHTML==='function'?csMeetingCardHTML(c):'';
    const unpaid=typeof clientUnpaidPackages==='function'?(clientUnpaidPackages(c.id)||[]).length:0;
    const more=String(orig||'').replace(/<header[\s\S]*?<\/header>/,'').replace(/<h1[^>]*>[\s\S]*?<\/h1>/,'');
    const tasks=(()=>{try{return typeof csDayTasks==='function'?(csDayTasks(c)||[]).filter(t=>!t.done).length:0;}catch(e){return 0;}})();
    return `<div class="cs-screen cs-s cs-s-trainer" data-cs-simple>
      <h1 class="cs-h1 cs-s-h1 cs-s-accent">Trener</h1>
      ${meet||`<section class="cs-card cs-s-nomeet"><span class="cs-s-lead" aria-hidden="true">${ico('calendar',20)}</span><p>Nie masz teraz zaplanowanego spotkania.</p></section>`}
      ${writeBtn(c,true)}
      <ul class="cs-s-rows">
        <li><button type="button" class="cs-s-row" data-cs-s-pay><span class="cs-s-lead" aria-hidden="true">${ico('card',20)}</span><span class="cs-s-row-t"><b>Pakiet i płatności</b>${unpaid?`<small>Do opłacenia: ${unpaid}</small>`:''}</span>${unpaid?'<span class="cs-s-dot" aria-hidden="true"></span>':''}<span class="cs-s-chev" aria-hidden="true">${ico('chevron',18)}</span></button></li>
        ${tasks?`<li><button type="button" class="cs-s-row" data-cs-s-tasks><span class="cs-s-lead" aria-hidden="true">${ico('list',20)}</span><span class="cs-s-row-t"><b>Na dziś od trenera</b><small>Do zrobienia: ${tasks}</small></span><span class="cs-s-chev" aria-hidden="true">${ico('chevron',18)}</span></button></li>`:''}
      </ul>
      <details class="cs-s-more" data-cs-s-more${window._cgsMoreOpen?' open':''}><summary>Więcej opcji</summary><div class="cs-s-more-in">${more}</div></details>
    </div>`;
  }

  /* ══════════════════════════ ĆWICZENIE ══════════════════════════ */
  /* Wskazówka „W ruchu” z prowadzenia (coach-guide.js, [data-cg-cue]) i notatka trenera z dotychczasowego ekranu
   * przechodzą do prostego ekranu nad „Seria k z n” — Prosty nie wyłącza prowadzenia krok po kroku. */
  function cgsCutBlock(html,startTag){
    const i=html.indexOf(startTag);if(i<0)return '';
    const re=/<\/?div\b[^>]*>/g;re.lastIndex=i;let depth=0,m;
    while((m=re.exec(html))){depth+=m[0][1]==='/'?-1:1;if(depth===0)return html.slice(i,re.lastIndex);}
    return '';
  }
  function cgsKeepCue(orig,html){
    if(!orig||!html||html.includes('data-cg-cue')||html.includes('data-cg-last'))return html;
    // „Duży podgląd filmu” wyłączony przez prowadzenie: ramka bez miniatury (film dalej po dotknięciu ▶ / w „Technice”).
    if(orig.includes('cg-novid')&&html.includes('cs-s-media')){
      html=html.replace(/(<div class="cs-a-video cs-s-media)([^"]*)"/,(m,a,b)=>a+(b.includes('no-media')?b:b+' no-media')+' cg-novid"');
      const k=html.indexOf('cs-s-media');const j=html.indexOf('<img ',k);const e=j>=0?html.indexOf('>',j):-1;
      if(j>=0&&e>j&&j-k<600)html=html.slice(0,j)+html.slice(e+1);
    }
    const cue=cgsCutBlock(orig,'<div class="cg-cue');
    const last=cgsCutBlock(orig,'<div class="cg-last"');
    const note=(orig.match(/<p class="cg-note"[^>]*>[\s\S]*?<\/p>/)||[''])[0];
    const mark='<p class="cs-s-setno"';
    if((!cue&&!note&&!last)||!html.includes(mark))return html;
    return html.replace(mark,note+last+cue+mark);
  }
  function exerciseHTML(cw,ex){
    const n=cw.exercises.length,idx=cw.exIdx;
    const sets=ex.sets||[];
    const cur=sets.findIndex(x=>!x.done);
    const allDone=cur<0||!!ex.skipped;
    const isLast=idx===n-1||!(cw.exercises||[]).some((e,i)=>i>idx&&e&&!e.skipped&&(e.sets||[]).some(x=>!x.done));
    if(cw.editSet&&cw.editSet.exIdx!==idx)cw.editSet=null;
    const ed=cw.editSet&&sets[cw.editSet.setIdx]&&sets[cw.editSet.setIdx].done?cw.editSet.setIdx:-1;
    const editing=ed>=0;
    const fi=editing?ed:cur;
    const unit=typeof exLoadUnit==='function'?exLoadUnit(ex):'kg';
    const weightUnit=typeof isWeightLoadUnit!=='function'||isWeightLoadUnit(unit);
    const loadLbl=typeof loadUnitShortLabel==='function'?loadUnitShortLabel(unit):'kg';
    const timed=unit==='sec';
    const showFields=editing||!allDone;
    const s=showFields?sets[fi]:null;
    const plan=s?(s._orig||s):{};
    const planTxt=(()=>{
      if(!s)return '';
      const r=ex.planReps&&/[-–]/.test(String(ex.planReps))&&typeof csRange==='function'?csRange(ex.planReps):(plan.reps!=null&&plan.reps!==''?num(plan.reps):'');
      const k=!timed&&plan.kg!=null&&String(plan.kg).trim()!==''&&Number.parseFloat(String(plan.kg).replace(',','.'))>0?num(plan.kg)+' '+(weightUnit?'kg':loadLbl):'';
      if(timed)return r?r+' s':'';
      if(s.kind==='amrap')return (k?k+' × ':'')+'max';
      return k&&r?k+' × '+r:(r?r+' '+plural(Number.parseFloat(r)||0,'powtórzenie','powtórzenia','powtórzeń'):k);
    })();
    // Film / zdjęcie: ta sama ramka co w pełnej aplikacji (▶ w ramce, ⤢ pełny ekran).
    const originalMedia=(()=>{try{return typeof exThumbUrl==='function'?String(exThumbUrl(ex.name)||''):'';}catch(e){return '';}})();
    const still=typeof pgSeriesVisual==='function'?pgSeriesVisual(ex.name,originalMedia):null;
    const media=still?still.src:originalMedia;
    // Animacja z ogólnej bazy pod ▶ znika, gdy mamy własne zdjęcie ruchu; film trenera zostaje.
    const stockGif=typeof pgIsStock==='function'&&typeof pgOwnMove==='function'&&!ex.video&&!ex.videoEmbed&&pgIsStock(ex.gif)&&!!pgOwnMove(ex.name);
    const verified=typeof csVerifiedTechniqueVideo==='function'&&!!csVerifiedTechniqueVideo(ex);
    const vidKind=(!stockGif||verified)&&typeof csInlineVideoKind==='function'?csInlineVideoKind(ex):'';
    const playing=vidKind&&cw.inlineVid===idx;
    const frameInner=playing&&typeof csInlineVideoHTML==='function'?csInlineVideoHTML(ex):(still&&typeof pgSeriesImgHTML==='function'?pgSeriesImgHTML(still):(media?`<img src="${esc(media)}" alt="" loading="lazy" onerror="this.closest('.cs-a-video').classList.add('no-media');this.remove()">`:''));
    const video=(media||vidKind)?`<div class="cs-a-video cs-s-media${media||playing?'':' no-media'}${playing?' is-playing':''}" data-cs-vframe data-cs-video>
        <div class="cs-video-frame" data-cs-media>${frameInner}</div>
        ${playing?'':`<button type="button" class="cs-a-play${vidKind?'':' cs-tech-btn'}" data-cs-play aria-label="${vidKind?'Odtwórz film techniki':'Jak wykonać ćwiczenie?'}" onclick="${vidKind?'csPlayInline()':"cwOpenSheet('tech')"}">${vidKind?`<span class="cs-video-play" aria-hidden="true">${typeof CS_PLAY_ICON!=='undefined'?CS_PLAY_ICON:'▶'}</span>`:'<span class="cs-a-tech">Jak wykonać ćwiczenie?</span>'}</button>`}
        ${playing&&typeof csInlineCloseHTML==='function'?csInlineCloseHTML():''}
        ${!playing&&typeof csInlineErrorHTML==='function'?csInlineErrorHTML(cw,ex):''}
        ${vidKind?`<button type="button" class="cs-a-full" data-cs-full aria-label="Film na pełnym ekranie" onclick="csVideoFull()">${ico('expand',20)}</button>`:''}
      </div>`:'';
    const err=cw.setError&&cw.setError.exIdx===idx&&cw.setError.setIdx===fi?cw.setError:null;
    const errAttr=f=>err&&err.field===f?' aria-invalid="true" aria-describedby="cs-set-err"':'';
    const field=kind=>{
      const isKg=kind==='kg';
      const lbl=isKg?(weightUnit?'Ciężar (kg)':esc(loadLbl)):(timed?'Czas (s)':'Powtórzenia');
      const v=isKg?num(s.kg):(s.reps==null?'':String(s.reps));
      return `<label class="cs-num cs-box cs-s-box" data-cs-box="${kind}"><span class="cs-s-box-l">${lbl}</span>
        <span class="cs-s-in"><input type="text" inputmode="${isKg?'decimal':'numeric'}" enterkeyhint="${isKg?'next':'done'}" autocomplete="off" data-cs-field="${kind}"
          aria-label="Seria ${fi+1}: ${isKg?'ciężar':(timed?'sekundy':'powtórzenia')}"${errAttr(kind)} value="${esc(v)}" placeholder="${isKg?'0':(s.kind==='amrap'?'max':'0')}"
          onfocus="cwFieldFocus(this);this.select&&this.select()" oninput="cwPatchSet(${fi},'${kind}',this.value)" onkeydown="cwFieldKey(event,${isKg?0:1})">
          <span class="cs-s-pen" aria-hidden="true">${ico('s_pencil',20)}</span></span></label>`;
    };
    const hasRir=ex.rir!=null&&String(ex.rir)!=='';
    const rirPicked=s&&s.rirReported?String(s.rir||''):'';
    const RIR=[['0','0'],['1','1'],['2','2'],['3','3'],['4+','4+']];
    const rir=showFields&&!editing&&ex.rirRequired?`<div class="cs-rir-q cs-s-rir" role="group" aria-label="Ile powtórzeń zostało w zapasie? (wymagane)">
        <p>Ile powtórzeń dał${genderOf(client())==='f'?'abyś':'byś'} radę jeszcze zrobić?</p>
        <div class="cs-rir-opts">${RIR.map(([v,l])=>`<button type="button" data-rir="${v}" class="${rirPicked===v?'is-on':''}" aria-pressed="${rirPicked===v?'true':'false'}" onclick="cwSetRir(${fi},'${v}')">${l}</button>`).join('')}</div></div>`:'';
    const ret=cw._cgsRestReturn&&cw.restOnEx&&(window._cwRestTimer||cw.restPaused);
    const body=!showFields
      ?`<div class="cs-set-done cs-s-exdone" data-cs-ex-done>${ex.skipped?'Ćwiczenie pominięte':'Ćwiczenie ukończone '+ico('check',22)}</div>${ex.skipped?`<button type="button" class="cs-link cs-unskip" data-cs-unskip onclick="cwUnskipEx()">Jednak zrobię to ćwiczenie</button>`:''}`
      :`<p class="cs-s-setno" data-cs-s-setno>${editing?'Poprawiasz serię '+(fi+1)+' z '+sets.length:'Seria '+(fi+1)+' z '+sets.length}</p>
        ${planTxt?`<p class="cs-s-plan" data-cs-s-plan>Plan trenera: <b>${esc(planTxt)}</b></p>`:''}
        ${ex.kgNeeded&&weightUnit&&!editing&&!String(s.kg||'').trim()?`<p class="cs-kg-new" data-cs-kg-new role="note">Nowe ćwiczenie: wpisz ciężar na próbę — tak, żeby 2–3 powtórzenia zostały w zapasie.</p>`:''}
        <div class="cs-set-grid cs-s-grid${timed?' is-one':''}" role="group" aria-label="Twój wynik w tej serii">${timed?'':field('kg')}${field('reps')}</div>
        ${err?`<p class="cs-field-err" id="cs-set-err" role="alert">${esc(err.msg)}</p>`:''}${rir}`;
    const primary=editing
      ?`<button type="button" class="cs-btn cs-btn-primary cs-s-cta" data-cs-primary="edit" onclick="cwEditSave()">Zapisz poprawkę</button>`
      :allDone
      ?`<button type="button" class="cs-btn cs-btn-primary cs-s-cta" data-cs-primary="next" onclick="cwPrimaryNext()">${isLast?'Zakończ trening':'Następne ćwiczenie'}</button>`
      :`<button type="button" class="cs-btn cs-btn-primary cs-s-cta" data-cs-primary="save" onclick="cwSaveSet(${cur})">Zapisz serię</button>`;
    const sync=cw.syncState==='error'?`<div class="cw-sync-state is-error" role="status" aria-live="polite">${esc(typeof cwSyncStateText==='function'?cwSyncStateText(cw):'')}</div>`:'';
    const mute=typeof pvMuteBtnHTML==='function'?pvMuteBtnHTML():'';
    return `<div class="cs-ex cs-s-ex" data-cs-simple>
      <div class="cs-ex-top cs-s-top">
        <button type="button" class="cs-back-btn cs-s-iconbtn" aria-label="Wróć do listy ćwiczeń" onclick="cwBack()">${ico('back',24)}</button>
        <p class="cs-s-pos cs-ex-sub" data-cs-s-pos>Ćwiczenie ${idx+1} z ${n}</p>
        <span class="cs-s-tools">${mute}<button type="button" class="cs-s-iconbtn" data-cs-help aria-haspopup="dialog" aria-label="Pomoc i opcje: ból, zamiana, pominięcie" onclick="cwMenu()">${ico('help',22)}</button></span>
      </div>
      <div class="cs-ex-scroll" data-cs-swipe><div class="cs-ex-body cs-s-body">
        ${video}
        <h2 class="cs-ex-name cs-s-name">${esc(ex.name||'')}</h2>
        <section class="cs-set cs-s-set" aria-label="Seria do zapisania">${body}</section>
        ${sync}
      </div></div>
      <div class="cs-swipe-hint" aria-hidden="true"></div>
      <div class="cs-ex-foot cs-s-foot">
        ${primary}
        ${ret?`<button type="button" class="cs-link cs-s-link" data-cs-s-backrest onclick="cgsBackToRest()">Wróć do przerwy</button>`:''}
      </div>
    </div>`;
  }

  /* ══════════════════════════ PRZERWA ══════════════════════════ */
  function setTxt(ex,st){
    if(!st)return '';
    const unit=typeof exLoadUnit==='function'?exLoadUnit(ex):'kg';
    const w=typeof isWeightLoadUnit!=='function'||isWeightLoadUnit(unit);
    if(unit==='sec')return st.reps?num(st.reps)+' s':'';
    const k=st.kg!=null&&String(st.kg).trim()!==''&&Number.parseFloat(String(st.kg).replace(',','.'))>0?num(st.kg)+(w?' kg':''):'';
    const r=st.reps!=null&&String(st.reps).trim()!==''?num(st.reps):'';
    return k&&r?k+' × '+r:(r?r+' powt.':k);
  }
  /** Zegar przerwy jak na makiecie: 00:45 / 01:30. */
  function mmss(sec){sec=Math.max(0,Math.round(Number(sec)||0));return String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');}
  /* iPhone, aplikacja z ekranu początkowego: okno bywa krótsze od ekranu o pasek zegara, więc dolny margines na pasek gestów
   * jest już poza oknem. Bez tego przycisk wisi za wysoko, a treść nad nim jest ucięta. */
  function shortWindow(){
    try{const sa=navigator.standalone===true||(window.matchMedia&&matchMedia('(display-mode: standalone)').matches&&/iPhone/.test(navigator.userAgent));
      const gap=screen.height-window.innerHeight;document.documentElement.classList.toggle('cs-short-win',!!(sa&&window.innerHeight>window.innerWidth&&gap>=20&&gap<=70));}catch(e){}
  }
  shortWindow();window.addEventListener('resize',shortWindow);window.addEventListener('pageshow',shortWindow);
  function restHTML(cw){
    if(cw.lastSaved&&cw.lastSaved.exIdx!=null)cw._cgsLast={exIdx:cw.lastSaved.exIdx,setIdx:cw.lastSaved.setIdx};
    const last=cw._cgsLast&&((cw.exercises[cw._cgsLast.exIdx]||{}).sets||[])[cw._cgsLast.setIdx];
    const lastEx=cw._cgsLast?cw.exercises[cw._cgsLast.exIdx]:null;
    const saved=last&&last.done?setTxt(lastEx,last):'';
    const nxt=cw.exercises[cw.exIdx]||{};
    const nSets=nxt.sets||[];const ni=nSets.findIndex(x=>!x.done);const ns=ni>=0?nSets[ni]:null;
    const change=lastEx&&lastEx!==nxt;
    const paused=!!cw.restPaused;
    const C=typeof CS_RING_C!=='undefined'?CS_RING_C:2*Math.PI*92;
    const off=typeof csRestRingOffset==='function'?csRestRingOffset(cw.restLeft,cw.restTotal||cw.restLeft):0;
    const g=genderOf(client());
    const ready=g==='f'?'Jestem gotowa':g==='m'?'Jestem gotowy':'Zaczynam serię';
    return `<div class="cs-ex cs-rest-scr cs-s-rest" data-cs-simple>
      <div class="cs-ex-scroll"><div class="cs-s-rest-body">
        <div class="cs-s-rest-top"><h2 class="cs-s-rest-h">Przerwa</h2><span class="cs-s-rest-tools">${typeof pvMuteBtnHTML==='function'?pvMuteBtnHTML():''}</span></div>
        ${saved?`<button type="button" class="cs-s-saved" data-cs-s-saved data-cs-s-editlast aria-label="Zapisano serię, ${esc(saved)}. Dotknij, aby poprawić" onclick="cgsEditLast()">${ico('check',18)}<span>Zapisano serię · ${esc(saved)}</span></button>`:''}
        ${change&&lastEx&&(lastEx.sets||[]).length&&(lastEx.sets||[]).every(x=>x.done)&&typeof cgsEffortHTML==='function'?cgsEffortHTML(cw,lastEx):''}
        <div class="cs-rest-ring cs-s-ring${paused?' is-paused':''}" data-cs-rest-ring>
          <svg viewBox="0 0 200 200" aria-hidden="true" focusable="false"><circle cx="100" cy="100" r="92" class="cs-ring-bg"/><circle cx="100" cy="100" r="92" class="cs-ring-arc" data-cs-rest-arc stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${off}" transform="rotate(-90 100 100)"/></svg>
          <div class="cs-rest-ring-in"><div class="cw-rest-num cs-rest-clock" id="cw-rest-num" role="timer" aria-label="Pozostały czas przerwy">${mmss(cw.restLeft)}</div>
          ${paused?'<span class="cs-s-paused">Wstrzymano</span>':''}</div>
        </div>
        <div class="cs-s-rest-adj">
          <button type="button" class="cs-btn cs-btn-secondary" data-cs-s-pause aria-pressed="${paused?'true':'false'}" onclick="${paused?'cgsRestResume()':'cgsRestPause()'}">${ico(paused?'s_play':'s_pause',18)}<span>${paused?'Wznów':'Wstrzymaj'}</span></button>
          <button type="button" class="cs-btn cs-btn-secondary" data-cs-s-sub aria-label="Przerwa krócej o 15 sekund" onclick="cgsRestAdd(-15)">−15 s</button>
          <button type="button" class="cs-btn cs-btn-secondary" data-cs-s-add aria-label="Przerwa dłużej o 15 sekund" onclick="cgsRestAdd(15)">+15 s</button>
        </div>
        <div class="sr-only" id="cw-rest-live" aria-live="polite"></div>
        ${ns?`<div class="cs-s-next" data-cs-s-next><span class="cs-s-next-ico" aria-hidden="true">${ico('s_dumbbell',22)}</span>
          <div><b>${change?'Następne ćwiczenie':'Następna seria'}</b><span>${change?esc(nxt.name||'')+' · ':''}Seria ${ni+1} z ${nSets.length}${setTxt(nxt,ns._orig||ns)?' · '+esc(setTxt(nxt,ns._orig||ns)):''}</span></div></div>`:''}
      </div></div>
      <div class="cs-ex-foot cs-s-foot">
        <button type="button" class="cs-btn cs-btn-primary cs-s-cta" data-cs-s-ready onclick="cgsReady()">${ready}</button>
      </div>
    </div>`;
  }
  function restLoop(){
    let last=null;
    const tick=()=>{
      const c=window._cw;
      if(!c||c.restPaused){window._cwRestTimer=null;return;}
      const me=window._cwRestTimer;
      const left=Math.max(0,Math.ceil(((c.restEndsAt||0)-Date.now())/1000));
      if(left!==last){
        last=left;c.restLeft=left;
        const n=document.getElementById('cw-rest-num');if(n)n.textContent=document.querySelector('.cs-s-rest')?mmss(left):(typeof csRestClock==='function'?csRestClock(left):left);
        if(typeof csRestRingUpdate==='function')csRestRingUpdate(left);
        if(typeof csRestFinalTick==='function')csRestFinalTick(left);
        if(typeof cwRestAnnounce==='function')cwRestAnnounce(left);
        if(typeof pvEmit==='function')pvEmit('REST_TICK',{left,total:c.restTotal,restKey:c.restId});
        if(left<=0){
          const rc=typeof pvRestCompleteData==='function'?pvRestCompleteData(c):null;
          if(typeof cwRestDoneSignal==='function')cwRestDoneSignal();
          if(typeof cwSkipRest==='function')cwSkipRest();
          if(rc&&typeof pvEmit==='function')pvEmit('REST_COMPLETE',rc);
          return;
        }
      }
      if(window._cwRestTimer!==me||!window._cw)return;
      window._cwRestTimer=setTimeout(tick,typeof cwRestNextDelay==='function'?cwRestNextDelay(window._cw):1000);
    };
    window._cwRestTimer=setTimeout(tick,typeof cwRestNextDelay==='function'?cwRestNextDelay(window._cw):1000);
  }
  function focusIn(sel){setTimeout(()=>{const b=document.querySelector('#clive-player-inner '+sel);if(b)try{b.focus({preventScroll:true});}catch(e){}},0);}
  function cgsRestPause(){
    const cw=window._cw;if(!cw||!window._cwRestTimer||cw.restPaused)return;
    cw.restPausedMs=Math.max(1000,(cw.restEndsAt||Date.now())-Date.now());
    clearTimeout(window._cwRestTimer);window._cwRestTimer=null;
    cw.restPaused=true;cw.restEndsAt=0;cw.restLeft=Math.ceil(cw.restPausedMs/1000);
    if(typeof cwWriteLocal==='function')cwWriteLocal(cw);
    if(typeof cwRender==='function')cwRender();
    focusIn('[data-cs-s-pause]');
  }
  function cgsRestResume(){
    const cw=window._cw;if(!cw||!cw.restPaused)return;
    cw.restPaused=false;
    cw.restEndsAt=Date.now()+Math.max(1000,cw.restPausedMs||cw.restLeft*1000||1000);cw.restPausedMs=0;
    if(window._cwRestTimer){clearTimeout(window._cwRestTimer);window._cwRestTimer=null;}
    restLoop();
    if(typeof cwWriteLocal==='function')cwWriteLocal(cw);
    if(typeof cwRender==='function')cwRender();
    focusIn('[data-cs-s-pause]');
  }
  function cgsRestAdd(d){
    const cw=window._cw;if(!cw)return;
    if(cw.restPaused){
      cw.restPausedMs=Math.max(5000,Math.min(900000,(cw.restPausedMs||0)+d*1000));cw.restLeft=Math.ceil(cw.restPausedMs/1000);
      cw.restTotal=Math.max(cw.restTotal|0,cw.restLeft);
      const n=document.getElementById('cw-rest-num');if(n)n.textContent=mmss(cw.restLeft);
      if(typeof csRestRingUpdate==='function')csRestRingUpdate(cw.restLeft);
      return;
    }
    if(typeof cwRestAdd==='function')cwRestAdd(d);
    const n=document.getElementById('cw-rest-num');if(n&&document.querySelector('.cs-s-rest'))n.textContent=mmss(cw.restLeft);
    if(typeof csRestRingUpdate==='function')csRestRingUpdate(cw.restLeft);
  }
  function cgsReady(){
    const cw=window._cw;if(!cw)return;
    if(cw.restPaused){cw.restPaused=false;cw.restPausedMs=0;}
    if(typeof cwSkipRestTap==='function')cwSkipRestTap();else if(typeof cwSkipRest==='function')cwSkipRest();
  }
  /** Dotknięcie „Zapisano serię” w przerwie: przerwa liczy się dalej, pola tej serii, „Zapisz poprawkę” wraca do przerwy. */
  function cgsEditLast(){
    const cw=window._cw;const l=cw&&cw._cgsLast;if(!l)return;
    const st=((cw.exercises[l.exIdx]||{}).sets||[])[l.setIdx];if(!st||!st.done)return;
    cw._cgsRestReturn={exIdx:cw.exIdx};
    cw.restOnEx=true;cw.phase='exercise';cw.exIdx=l.exIdx;cw.editSet={exIdx:l.exIdx,setIdx:l.setIdx,oldKg:st.kg==null?'':st.kg};cw.setError=null;
    if(typeof cwRender==='function')cwRender();
    focusIn('[data-cs-field="kg"],[data-cs-field="reps"]');
  }
  function backToRest(){
    const cw=window._cw;if(!cw)return;
    const r=cw._cgsRestReturn;cw._cgsRestReturn=null;cw.editSet=null;
    if(r)cw.exIdx=r.exIdx;
    if(window._cwRestTimer||cw.restPaused){cw.restOnEx=false;cw.phase='rest';}
    else{cw.restOnEx=false;cw.phase='exercise';}
    if(typeof cwRender==='function')cwRender();
  }

  /* ══════════════════════════ KONIEC TRENINGU ══════════════════════════ */
  function records(cw){
    if(!cw||typeof exercisePR!=='function'||typeof setBeatsPR!=='function')return 0;
    const pool=(window.SE||[]).filter(s=>s&&s.id!==cw.sessionId);
    const dot=v=>String(v==null?'':v).replace(',','.');
    let n=0;
    (cw.exercises||[]).forEach(ex=>{
      if(!ex||ex.skipped)return;
      const done=(ex.sets||[]).filter(x=>x&&x.done&&(typeof isWorkingSet!=='function'||isWorkingSet(x)));
      if(!done.length)return;
      let pr=null;try{pr=exercisePR(window._clientId,ex.name,pool);}catch(e){pr=null;}
      if(pr&&done.some(x=>setBeatsPR(pr,dot(x.kg),dot(x.reps))))n++;
    });
    return n;
  }
  function trainerAvatar(){
    const p=(window.SETTINGS||{}).profile||{};
    const ini=String(trainerName()||'T').trim().split(/\s+/).slice(0,2).map(w=>w.charAt(0).toUpperCase()).join('')||'T';
    return p.avatarUrl?`<img src="${esc(p.avatarUrl)}" alt="" loading="lazy">`:`<span>${esc(ini)}</span>`;
  }
  function finishHTML(cw){
    const c=client();
    const st=typeof csFinishStats==='function'?csFinishStats(cw):{setsDone:0,elapsed:cw.elapsed||0};
    const rec=records(cw);
    // Progress Lab A04-01 / A02-03: po zgłoszeniu bólu albo bez żadnej zrobionej serii — bez gratulacji i bez „plan tygodnia wykonany”.
    const hurt=typeof csFinishHurt==='function'?csFinishHurt(cw):false;
    const quiet=hurt||!st.setsDone;
    const own=String(c&&c.finishMsg&&c.finishMsg.text||'').trim();
    const msg=quiet?{text:hurt?csHurtFinishText():'Nie zapisano żadnej serii. Możesz wrócić do treningu albo spróbować innym razem.',trainer:false}
      :own?{text:own,trainer:true}:(c&&typeof csMotivation==='function'?{text:csMotivation(c,true),trainer:false}:null);
    const min=Math.max(1,Math.round((st.elapsed||0)/60));
    const R=window.SESSION_RATING||{1:{emoji:'😓',label:'Bardzo ciężko'},2:{emoji:'😐',label:'Ciężko'},3:{emoji:'🙂',label:'OK'},4:{emoji:'💪',label:'Dobre'},5:{emoji:'🔥',label:'Świetne'}};
    const stat=(icon,val,lbl,attr)=>`<div class="cs-s-stat"${attr||''}><span aria-hidden="true">${ico(icon,22)}</span><b>${esc(val)}</b><small>${esc(lbl)}</small></div>`;
    const first=firstName(c);
    return `<div class="cs-ex cs-sum cs-s-fin" data-cs-simple>
      <div class="cs-ex-top cs-s-top"><button type="button" class="cs-back-btn cs-s-iconbtn" aria-label="Wróć do listy ćwiczeń" onclick="cwToOverview()">${ico('back',24)}</button><span></span></div>
      <div class="cs-ex-scroll"><div class="cs-ex-body cs-s-fin-body">
        <div class="cs-s-fin-check" aria-hidden="true">${ico('check',44)}</div>
        <h2 class="cs-s-fin-h" tabindex="-1">${quiet?'Trening zakończony':`Świetna robota${first?', '+esc(first):''}!`}</h2>
        <div class="cs-s-stats" data-cs-sum-stats>
          ${stat('s_timer',min+' min','czas')}
          ${stat('s_layers',String(st.setsDone),plural(st.setsDone,'seria','serie','serii'))}
          ${stat('s_trophy',String(rec),plural(rec,'nowy rekord','nowe rekordy','nowych rekordów'),' data-cs-s-records="'+rec+'"')}
        </div>
        ${msg&&msg.text?`<div class="cs-card cs-s-msg${msg.trainer?' is-trainer':''}" data-cs-s-msg>${msg.trainer?`<span class="cs-s-av" aria-hidden="true">${trainerAvatar()}</span>`:''}<p>${msg.trainer?`<span class="sr-only">${esc(trainerName())}: </span>`:''}${esc(msg.text)}</p></div>`:''}
        <details class="cs-s-feel"${cw.feel||String(cw.note||'').trim()?' open':''}><summary>Napisz trenerowi, jak było <em>(opcjonalnie)</em></summary>
          <div class="cs-feel-opts" role="group" aria-label="Jak minął trening?">${[1,2,3,4,5].map(v=>`<button type="button" data-cs-feel="${v}" class="${cw.feel===v?'is-on':''}" aria-pressed="${cw.feel===v?'true':'false'}" onclick="cwSetFeel(${v})"><span aria-hidden="true">${esc(R[v].emoji)}</span>${esc(R[v].label)}</button>`).join('')}</div>
          <label class="cs-sum-note"><span>Komentarz</span><textarea rows="3" maxlength="1000" oninput="window._cw.note=this.value;if(typeof cwWriteLocal==='function')cwWriteLocal(window._cw)">${esc(cw.note||'')}</textarea></label>
        </details>
        ${cw.syncState==='local'||cw.syncState==='error'?`<div class="cw-sync-state${cw.syncState==='error'?' is-error':' is-local'}" role="status" aria-live="polite">${esc(typeof cwSyncStateText==='function'?cwSyncStateText(cw):'')}</div>`:''}
      </div></div>
      <div class="cs-ex-foot cs-s-foot">
        <button type="button" class="cs-btn cs-btn-primary cs-s-cta" data-cs-primary="finish" data-cs-s-progress onclick="cgsFinish('progress')">Zobacz postępy</button>
        <button type="button" class="cs-btn cs-btn-secondary cs-s-cta2" data-cs-s-home onclick="cgsFinish('home')">Wróć do Dzisiaj</button>
      </div>
    </div>`;
  }
  async function cgsFinish(dest){
    const cw=window._cw;if(!cw||cw.saving)return;
    window._cgsAfter=dest==='home'?'home':'progress';
    let ok=false;
    try{ok=typeof cwFinish==='function'?await cwFinish(cw.finishOk?true:undefined):false;}catch(e){ok=false;}
    if(!ok&&window._cw)window._cgsAfter=null;
  }
  function afterDone(d){
    const dest=window._cgsAfter;window._cgsAfter=null;
    window._cwDone=null;window._ptDone=null;
    const wrap=document.getElementById('clive-player');if(wrap)wrap.hidden=true;
    document.body.classList.remove('cw-playing');
    const el=document.getElementById('clive-player-inner');if(el){el.classList.remove('cw-ex-mode');el.innerHTML='';}
    window._csProgressFull=false;window._cgsSub=null;
    if(typeof setClientLiveScreen==='function')setClientLiveScreen(dest);
    // W02: o informacji dla trenera mówimy dopiero po potwierdzeniu jej zapisu (notice 'sent'); odmowa serwera — bez obietnic.
    if(typeof notify==='function')notify(d&&d.sync==='synced'?('Trening zapisany ✓'+(d.notice==='sent'?' Trener dostał informację.':''))
      :d&&d.denied?'Serwer nie przyjął zapisu. Trening zostaje w telefonie — daj znać trenerowi.'
      :'Trening zapisany w telefonie ✓ Wyślemy go, gdy wróci internet.');
  }

  /* ══════════════════════════ TRENER: wygląd aplikacji + zdanie po treningu ══════════════════════════ */
  const byId=id=>typeof clientById==='function'?clientById(id):(window.CL||[]).find(x=>x&&x.id===id);
  /** Opcje menu „Pomoc i opcje” w treningu klienta — domyślnie ukryte, trener włącza je pojedynczo. */
  function menuOptsHTML(c,busy){
    const opts=window.CS_MENU_OPTS||[];if(!opts.length)return '';
    return `<fieldset class="cgs-menu" data-cgs-menu><legend>Dodatkowe opcje w treningu klienta</legend>
      ${opts.map(([k,l])=>`<label class="cgs-lock"><input type="checkbox" data-act="cgs-menu" data-cid="${esc(c.id)}" data-key="${k}"${csMenuShows(k,c)?' checked':''}${busy?' disabled':''}> ${esc(l)}</label>`).join('')}
      <p class="wu-sub">Zaznaczone widzi klient w treningu: w „Pomoc i opcje” albo na ekranie ćwiczenia. Zmiana działa po ponownym otwarciu aplikacji.</p></fieldset>`;
  }
  function trainerCardHTML(c){
    const simple=cgsMode(c)==='simple';
    const pref=c.appModeLock!==true?cgsPref(c):null;const byClient=!!(pref&&pref.at>String(c.appModeAt||''));
    const ed=window._cgsMsgEdit&&window._cgsMsgEdit.clientId===c.id?window._cgsMsgEdit:null;
    const msg=String(c.finishMsg&&c.finishMsg.text||'');
    const busy=window._cgsSaving===c.id;
    return `<section class="wu-card cgs-tcard" id="cgs-card" aria-labelledby="cgs-h">
      <div class="wu-head"><h3 id="cgs-h" class="cp-section-title" style="margin:0;">WYGLĄD APLIKACJI KLIENTA</h3></div>
      <div class="cgs-modes" role="radiogroup" aria-label="Wygląd aplikacji klienta">
        <button type="button" role="radio" aria-checked="${simple?'true':'false'}" class="cgs-mode${simple?' is-on':''}" data-act="cgs-mode" data-cid="${esc(c.id)}" data-mode="simple"${busy?' disabled':''}><b>Prosty</b><small>Dla początkujących: jeden trening na dziś, duże przyciski, przerwa z pauzą.</small></button>
        <button type="button" role="radio" aria-checked="${simple?'false':'true'}" class="cgs-mode${simple?'':' is-on'}" data-act="cgs-mode" data-cid="${esc(c.id)}" data-mode="full"${busy?' disabled':''}><b>Pełny</b><small>Dla zaawansowanych: wszystkie kafelki, statystyki i opcje.</small></button>
      </div>
      ${!byClient&&c.appMode!=='simple'&&c.appMode!=='full'&&cgsBeginnerDefault(c)?`<p class="wu-sub" data-cgs-default>Domyślnie Prosty: klient początkujący${(()=>{try{const p=capClientPlan(c);return p&&CGS_BEGINNER_PROGRAMS[p.programId]?' (program Silna od Podstaw)':'';}catch(e){return '';}})()}. Twój wybór powyżej go zmieni.</p>`:''}
      ${byClient?`<p class="wu-sub" data-cgs-by-client>Klient sam wybrał ten wygląd${pref.at?' ('+esc(pref.at.slice(8,10)+'.'+pref.at.slice(5,7))+')':''}. Twój wybór powyżej go zmieni.</p>`:''}
      <label class="cgs-lock"><input type="checkbox" data-act="cgs-lock" data-cid="${esc(c.id)}"${c.appModeLock===true?'':' checked'}${busy?' disabled':''}> Klient może sam zmienić wygląd (Profil → Wygląd aplikacji)</label>
      ${simple?(ed?`<label class="wu-search"><span>Zdanie od Ciebie po treningu (maks. 160 znaków)</span>
          <input type="text" class="form-input" id="cgs-msg-in" maxlength="160" placeholder="np. Brawo za konsekwencję. Jutro regeneracja." value="${esc(ed.text)}"></label>
          ${ed.error?`<p class="wu-err" role="alert">${esc(ed.error)}</p>`:''}
          <div class="wu-actions"><button type="button" class="btn btn-ghost" data-act="cgs-msg-cancel">Anuluj</button><button type="button" class="btn btn-primary" data-act="cgs-msg-save"${ed.saving?' disabled':''}>${ed.saving?'Zapisuję…':'Zapisz'}</button></div>`
        :`<p class="wu-sub">Po treningu klient widzi „Świetna robota!”${msg?` i Twoje zdanie: „${esc(msg)}”`:' i zdanie aplikacji o realizacji tygodnia'}. <button type="button" class="btn btn-ghost btn-sm" data-act="cgs-msg-edit" data-cid="${esc(c.id)}">${msg?'Zmień zdanie':'Dodaj swoje zdanie'}</button></p>`):''}
      ${menuOptsHTML(c,busy)}
    </section>`;
  }
  function trainerCardRender(c){
    const host=document.getElementById('cgs-card');
    if(host)host.outerHTML=trainerCardHTML(c);
    else{const body=document.getElementById('cp-body');if(!body)return;body.insertAdjacentHTML('afterbegin',trainerCardHTML(c));}
    const inp=document.getElementById('cgs-msg-in');if(inp)inp.oninput=()=>{if(window._cgsMsgEdit)window._cgsMsgEdit.text=inp.value.slice(0,160);};
  }
  async function saveClient(c,apply,undo){
    apply();
    let ok=false;try{ok=typeof persistById==='function'?!!(await persistById('clients',c)):false;}catch(e){ok=false;}
    if(!ok)undo();
    return ok;
  }
  if(typeof uiAction==='function'){
    uiAction('cgs-mode',async d=>{
      const c=byId(d.cid);if(!c||window._cgsSaving)return;
      const mode=d.mode==='simple'?'simple':'full';if(cgsMode(c)===mode&&(c.appMode==='simple'?'simple':'full')===mode)return;
      const prev=c.appMode;window._cgsSaving=c.id;trainerCardRender(c);
      const prevAt=c.appModeAt;
      const ok=await saveClient(c,()=>{c.appMode=mode;c.appModeAt=new Date().toISOString();},()=>{c.appMode=prev;c.appModeAt=prevAt;});
      window._cgsSaving=null;trainerCardRender(c);
      if(typeof notify==='function')notify(ok?(mode==='simple'?'Klient zobaczy prostą aplikację':'Klient zobaczy pełną aplikację'):'Nie udało się zapisać. Sprawdź połączenie.');
    });
    uiAction('cgs-lock',async d=>{
      const c=byId(d.cid);if(!c||window._cgsSaving)return;
      const prev=c.appModeLock,prevAt=c.appModeAt,lock=prev!==true;
      window._cgsSaving=c.id;trainerCardRender(c);
      // Blokada = obowiązuje wygląd wybrany przez trenera; zapisujemy też, co klient widzi teraz, żeby nic mu nie „przeskoczyło”.
      const eff=cgsMode(c);
      const ok=await saveClient(c,()=>{c.appModeLock=lock;if(lock){c.appMode=eff;c.appModeAt=new Date().toISOString();}},()=>{c.appModeLock=prev;c.appModeAt=prevAt;});
      window._cgsSaving=null;trainerCardRender(c);
      if(typeof notify==='function')notify(ok?(lock?'Klient nie zmieni już wyglądu sam':'Klient może sam zmienić wygląd'):'Nie udało się zapisać. Sprawdź połączenie.');
    });
    uiAction('cgs-menu',async d=>{
      const c=byId(d.cid);const opt=(window.CS_MENU_OPTS||[]).find(o=>o[0]===d.key);if(!c||!opt||window._cgsSaving)return;
      const prev=c.workoutMenu,on=!csMenuShows(d.key,c);
      window._cgsSaving=c.id;trainerCardRender(c);
      const ok=await saveClient(c,()=>{c.workoutMenu={...(prev||{}),[d.key]:on};},()=>{c.workoutMenu=prev;});
      window._cgsSaving=null;trainerCardRender(c);
      if(typeof notify==='function')notify(ok?`„${opt[1]}” — ${on?'widoczne':'ukryte'} u klienta`:'Nie udało się zapisać. Sprawdź połączenie.');
    });
    uiAction('cgs-msg-edit',d=>{const c=byId(d.cid);if(!c)return;window._cgsMsgEdit={clientId:c.id,text:String(c.finishMsg&&c.finishMsg.text||'')};trainerCardRender(c);const i=document.getElementById('cgs-msg-in');if(i)i.focus();});
    uiAction('cgs-msg-cancel',()=>{const st=window._cgsMsgEdit;const c=st&&byId(st.clientId);window._cgsMsgEdit=null;if(c)trainerCardRender(c);});
    uiAction('cgs-msg-save',async()=>{
      const st=window._cgsMsgEdit;const c=st&&byId(st.clientId);if(!st||!c||st.saving)return;
      const text=String(st.text||'').replace(/\s+/g,' ').trim().slice(0,160);
      const prev=c.finishMsg;st.saving=true;st.error='';trainerCardRender(c);
      const ok=await saveClient(c,()=>{c.finishMsg=text?{text,updatedAt:new Date().toISOString()}:null;},()=>{c.finishMsg=prev;});
      if(!ok){st.saving=false;st.error='Nie udało się zapisać. Sprawdź połączenie i spróbuj ponownie.';trainerCardRender(c);return;}
      window._cgsMsgEdit=null;trainerCardRender(c);
      if(typeof notify==='function')notify('Zapisano');
    });
  }

  document.addEventListener('click',ev=>{
    const t=ev.target&&ev.target.closest&&ev.target.closest('[data-cgs-self]');
    if(!t||t.disabled)return;ev.preventDefault();cgsSelfSet(t.getAttribute('data-cgs-self'));
  });
  /* ══════════════════════════ KLIKNIĘCIA W TRYBIE PROSTYM ══════════════════════════ */
  document.addEventListener('click',ev=>{
    const t=ev.target&&ev.target.closest&&ev.target.closest('[data-cs-s-prog],[data-cs-s-back],[data-cs-s-pay],[data-cs-s-tasks]');
    if(!t||!cgsOn())return;
    if(t.hasAttribute('data-cs-s-prog')){
      const v=t.getAttribute('data-cs-s-prog');
      if(v==='history')window._csProgressFull=true;
      if(v==='body'){window._cpgMeasure={open:true,values:{}};window._cpgBodyMore=true;}
      window._cgsSub={screen:'progress',view:v};
      renderSame();
      if(v==='body')setTimeout(()=>{const f=document.querySelector('[data-cpg-mf], [data-cpg-body]');if(f&&f.scrollIntoView)f.scrollIntoView({block:'start'});},40);
    }else if(t.hasAttribute('data-cs-s-back')){
      window._cgsSub=null;window._csProgressFull=false;window._cpgMeasure=null;renderSame();
    }else if(t.hasAttribute('data-cs-s-pay')){
      window._cgsSub={screen:'trainer',view:'pay'};renderSame();
    }else if(t.hasAttribute('data-cs-s-tasks')){
      window._cgsSub={screen:'trainer',view:'tasks'};renderSame();
    }
    ev.preventDefault();
  },true);
  document.addEventListener('toggle',ev=>{const d=ev.target;if(d&&d.matches&&d.matches('[data-cs-s-more]'))window._cgsMoreOpen=d.open;},true);
  function renderSame(){if(typeof renderClientLive==='function')renderClientLive();const h=document.querySelector('#clive-screen-content h1, #clive-screen-content .cs-s-back');if(h){if(h.tagName==='H1')h.setAttribute('tabindex','-1');try{h.focus({preventScroll:false});}catch(e){}}}

  /* ══════════════════════════ PODPIĘCIE ══════════════════════════ */
  function install(){
    const w=(name,make)=>{const o=window[name];if(typeof o!=='function'||o._cgs)return;const f=make(o);f._cgs=true;window[name]=f;};
    w('csTodayHTML',o=>function(c){return c&&cgsOn(c)?todayHTML(c):o.apply(this,arguments);});
    w('csPlanHTML',o=>function(c){const h=o.apply(this,arguments);return c&&cgsOn(c)?planHTML(c,h):h;});
    w('csProgressHTML',o=>function(c){
      if(!c||!cgsOn(c))return o.apply(this,arguments);
      const sub=window._cgsSub;
      if(sub&&sub.screen==='progress')return progressSubHTML(c,o.apply(this,arguments),sub.view);
      return progressHTML(c);
    });
    // Karta wyboru wyglądu: w pełnym przed sekcją „Konto” (nad „Wyloguj się”), w prostym na dole zakładki Trener.
    w('csTrainerHubHTML',o=>function(c){const h=o.apply(this,arguments);const card=c?selfCardHTML(c):'';if(c&&cgsOn(c))return trainerHTML(c,h)+card;
      const at=h.indexOf('<h2 class="cs-hub-h">Konto</h2>');return card&&at>=0?h.slice(0,at)+card+h.slice(at):h+card;});
    w('capLiveNavScreens',o=>function(){
      if(!cgsOn())return o.apply(this,arguments);
      const vis=id=>typeof capClientSectionVisible!=='function'||capClientSectionVisible(id);
      return [{id:'home',label:'Dzisiaj',icon:ico('home')},{id:'plan',label:'Plan',icon:ico('plan'),section:'plan'},
        {id:'progress',label:'Postępy',icon:ico('progress')},{id:'trainer',label:'Trener',icon:ico('user'),always:true}]
        .filter(s=>s.always||vis(s.section||s.id));
    });
    w('capLiveMoreScreens',o=>function(){const r=o.apply(this,arguments);return cgsOn()?r.filter(s=>s.id!=='plan'):r;});
    w('capTrainerGroupScreens',o=>function(){
      const r=o.apply(this,arguments);if(!cgsOn())return r;
      const know=typeof capKnowledgeScreens==='function'?capKnowledgeScreens():[];
      return [...new Set(r.filter(id=>id!=='plan').concat(['knowledge'],know))];
    });
    w('setClientLiveScreen',o=>function(scr){
      // Zmiana zakładki zamyka podwidoki trybu prostego („Historia treningów”, „Pakiet i płatności”).
      window._cgsSub=null;
      return o.apply(this,arguments);
    });
    w('renderClientLive',o=>function(){
      const r=o.apply(this,arguments);
      if(cgsOn())document.querySelectorAll('#clive-screen-content [data-cs-back-trainer]').forEach(b=>{const t=[...b.childNodes].reverse().find(n=>n.nodeType===3);if(t)t.textContent='Trener';});
      document.documentElement.classList.toggle('cs-simple-on',cgsOn());
      return r;
    });
    // Ekran ćwiczenia: najpierw liczy się dotychczasowy (krok „Przygotuj się” z prowadzenia zostaje bez zmian).
    w('cwSimpleExerciseHTML',o=>function(cw,ex){
      if(!cw||!ex||!cgsOn())return o.apply(this,arguments);
      const html=o.apply(this,arguments);
      if(html&&(html.includes('data-cg-prep')||html.includes('data-pg-step')))return html;
      try{return cgsKeepCue(html,exerciseHTML(cw,ex));}catch(e){return html;}
    });
    // Zegar przerwy (tyknięcia z cwStartRest, cwRestAdd) na ekranie przerwy trybu prostego: 00:45 zamiast „45 s”.
    w('csRestClock',o=>function(sec){return cgsOn()&&document.querySelector('#clive-player-inner .cs-s-rest')?mmss(sec):o.apply(this,arguments);});
    w('csRestHTML',o=>function(cw){if(!cw||!cgsOn())return o.apply(this,arguments);try{return restHTML(cw);}catch(e){return o.apply(this,arguments);}});
    w('csExFit',o=>function(){
      if(!document.querySelector('#clive-player-inner .cs-s-ex'))return o.apply(this,arguments);
      const el=document.getElementById('clive-player-inner');const scroll=el&&el.querySelector('.cs-ex-scroll');const grid=el&&el.querySelector('.cs-s-grid');const vf=el&&el.querySelector('.cs-s-media');
      if(vf)vf.style.height='';
      if(!scroll||!grid)return;
      const over=scroll.scrollHeight-scroll.clientHeight;
      if(vf&&!vf.classList.contains('is-playing')&&over>0){const nh=Math.max(120,Math.floor(vf.offsetHeight-over-1));if(nh<vf.offsetHeight)vf.style.height=nh+'px';}
      // Wolne miejsce nad przyciskiem dostaje film — najwyżej do kwadratu (YouTube / Dysk w ramce zostają w proporcji 16:9).
      else if(vf&&over<=0&&!vf.classList.contains('no-media')&&!vf.querySelector('iframe')){
        const last=scroll.querySelector('.cs-ex-body').lastElementChild,z=vf.getBoundingClientRect().height/(vf.offsetHeight||1)||1;
        const free=Math.floor((scroll.getBoundingClientRect().bottom-last.getBoundingClientRect().bottom)/z)-16;
        if(free>8)vf.style.height=Math.max(vf.offsetHeight,Math.min(vf.offsetWidth,vf.offsetHeight+free))+'px';
        const o2=scroll.scrollHeight-scroll.clientHeight;if(o2>0)vf.style.height=Math.max(120,vf.offsetHeight-o2)+'px';
      }
      const b=grid.getBoundingClientRect(),sc=scroll.getBoundingClientRect();if(b.bottom>sc.bottom)scroll.scrollTop+=b.bottom-sc.bottom+8;
    });
    w('cwSaveSet',o=>function(setIdx){
      const cw=window._cw;
      if(cw&&cgsOn()){
        if(cw.restPaused){cw.restPaused=false;cw.restPausedMs=0;cw.restOnEx=false;}
        const ex=cw.exIdx,before=((cw.exercises[ex]||{}).sets||[])[setIdx];const was=!!(before&&before.done);
        const r=o.apply(this,arguments);
        if(before&&before.done&&!was)cw._cgsLast={exIdx:ex,setIdx};
        return r;
      }
      return o.apply(this,arguments);
    });
    w('cwStartRest',o=>function(){const cw=window._cw;if(cw){cw.restPaused=false;cw.restPausedMs=0;}return o.apply(this,arguments);});
    w('cwSkipRest',o=>function(){const cw=window._cw;if(cw){cw.restPaused=false;cw.restPausedMs=0;if(cw._cgsRestReturn&&cw.phase==='exercise'){/* przerwa skończyła się w trakcie poprawki — wracamy po zapisie */}}return o.apply(this,arguments);});
    w('cwEditSave',o=>function(){
      const cw=window._cw;const r=o.apply(this,arguments);
      if(cw&&cgsOn()&&cw._cgsRestReturn&&!cw.editSet)backToRest();
      return r;
    });
    w('csFinishHTML',o=>function(cw){return cw&&cgsOn()?finishHTML(cw):o.apply(this,arguments);});
    w('csDoneOpen',o=>function(){
      const r=o.apply(this,arguments);
      if(cgsOn()&&window._cgsAfter){try{afterDone(window._cwDone);}catch(e){}}
      return r;
    });
    w('renderCPPlan',o=>function(c){const r=o.apply(this,arguments);try{if(c&&c.id)trainerCardRender(c);}catch(e){}return r;});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install);
  install();

  Object.assign(window,{cgsBeginnerDefault,cgsOn,cgsTodayHTML:todayHTML,cgsExerciseHTML:exerciseHTML,cgsRestHTML:restHTML,cgsFinishHTML:finishHTML,cgsFinish,
    cgsRestPause,cgsRestResume,cgsRestAdd,cgsMode,cgsPref,cgsSelfSet,cgsSelfCardHTML:selfCardHTML,cgsReady,cgsEditLast,cgsBackToRest:backToRest,cgsRecords:records,cgsTrainerCardHTML:trainerCardHTML,cgsTrainerGen:trainerGen});
})();

/* Progress Strength AI — etap 3: prosta ocena wysiłku po ukończonym ćwiczeniu (wygląd Prosty).
 * Raz na ćwiczenie, na ekranie przerwy, opcjonalnie (bez blokowania przerwy). Trener wyłącza: client.effortAsk==='off'.
 * Odpowiedź zapisuje się w ćwiczeniu sesji jako `effort` (easy|ok|hard) — nie jest pomiarem RIR. */
(function(){
  'use strict';
  const EFFORT=[['easy','Za lekko'],['ok','Odpowiednio'],['hard','Bardzo ciężko']];
  const RIRS=[['0','0'],['1','1'],['2','2'],['3','3'],['4','4+']];
  const curClient=()=>(window.CL||[]).find(x=>x&&x.id===window._clientId)||null;
  // Etap 10: pytanie „Jak było?” tylko u klientów w pilotażu Strength AI (client.psaPilot, decyzja trenera).
  function effortOn(){
    const c=curClient();
    return !!(c&&c.psaPilot===true&&c.effortAsk!=='off');
  }
  // Etap 10: „Pytaj o zapas po ostatniej serii” (client.askRir) — odpowiedź trafia do RIR ostatniej zrobionej serii roboczej.
  function askRirOn(){const c=curClient();return !!(c&&c.askRir===true);}
  function lastWorkSet(ex){const w=(ex&&ex.sets||[]).filter(x=>x&&x.done&&x.kind!=='warmup');return w.length?w[w.length-1]:null;}
  function cgsEffortHTML(cw,ex){
    if(!ex)return '';
    const idx=(cw.exercises||[]).indexOf(ex);
    const esc=s=>typeof csEsc==='function'?csEsc(s):String(s==null?'':s);
    const last=lastWorkSet(ex);
    const rirPart=askRirOn()&&last?(()=>{const v=last.rirReported===true&&last.rir!=null?String(last.rir):'';return `<div class="cs-s-effort cs-s-rirlast" data-cs-rirlast-box role="group" aria-label="Zapas powtórzeń w ostatniej serii ${esc(ex.name||'')}">
      <p class="cs-s-effort-q">Ile powtórzeń dał${typeof chGender==='function'&&chGender()==='f'?'abyś':'byś'} radę jeszcze zrobić w ostatniej serii?</p>
      <div class="cs-s-effort-btns">${RIRS.map(([k,l])=>`<button type="button" class="cs-btn cs-btn-secondary${v===k?' is-on':''}" data-cs-rirlast="${k}" data-cs-effort-ex="${idx}" aria-pressed="${v===k}">${l}</button>`).join('')}</div>
    </div>`;})():'';
    const effPart=effortOn()?`<div class="cs-s-effort" data-cs-effort-box role="group" aria-label="Jak było ćwiczenie ${esc(ex.name||'')}?">
      <p class="cs-s-effort-q">Jak było? <span>${esc(ex.name||'')}</span></p>
      <div class="cs-s-effort-btns">${EFFORT.map(([k,l])=>`<button type="button" class="cs-btn cs-btn-secondary${ex.effort===k?' is-on':''}" data-cs-effort="${k}" data-cs-effort-ex="${idx}" aria-pressed="${ex.effort===k}">${l}</button>`).join('')}</div>
    </div>`:'';
    return rirPart+effPart;
  }
  function cgsSetRirLast(idx,val){
    const cw=window._cw;const ex=cw&&(cw.exercises||[])[idx];const s=lastWorkSet(ex);if(!s||!RIRS.some(r=>r[0]===val))return;
    const off=s.rirReported===true&&String(s.rir==null?'':s.rir)===val;
    s.rir=off?(s._orig&&s._orig.rir!=null?s._orig.rir:''):val;s.rirReported=!off;
    try{if(typeof cwWriteLocal==='function')cwWriteLocal(cw);}catch(e){}
    try{if(typeof cwQueuePersist==='function')cwQueuePersist(cw,'in_progress');}catch(e){}
    document.querySelectorAll('[data-cs-rirlast]').forEach(b=>{const on=s.rirReported===true&&b.getAttribute('data-cs-rirlast')===String(s.rir);b.classList.toggle('is-on',on);b.setAttribute('aria-pressed',on?'true':'false');});
  }
  function cgsSetEffort(idx,val){
    const cw=window._cw;const ex=cw&&(cw.exercises||[])[idx];if(!ex||!EFFORT.some(e=>e[0]===val))return;
    ex.effort=ex.effort===val?'':val;
    try{if(typeof cwWriteLocal==='function')cwWriteLocal(cw);}catch(e){}
    try{if(typeof cwQueuePersist==='function')cwQueuePersist(cw,'in_progress');}catch(e){}
    document.querySelectorAll('[data-cs-effort]').forEach(b=>{const on=b.getAttribute('data-cs-effort')===ex.effort;b.classList.toggle('is-on',on);b.setAttribute('aria-pressed',on?'true':'false');});
  }
  document.addEventListener('click',e=>{
    const r=e.target&&e.target.closest?e.target.closest('[data-cs-rirlast]'):null;
    if(r){cgsSetRirLast(Number(r.getAttribute('data-cs-effort-ex')),r.getAttribute('data-cs-rirlast'));return;}
    const b=e.target&&e.target.closest?e.target.closest('[data-cs-effort]'):null;
    if(!b)return;
    cgsSetEffort(Number(b.getAttribute('data-cs-effort-ex')),b.getAttribute('data-cs-effort'));
  });
  Object.assign(window,{cgsEffortHTML,cgsSetEffort,cgsSetRirLast});
})();
