/* Panel klienta „Prowadzony” (gałąź feature/panel-klienta-prowadzony, wizualizacja Piotra 7.12):
 * maksymalna prostota dla początkującego — aplikacja prowadzi krok po kroku.
 *
 *  1) Dzisiaj (`cgdTodayHTML`): „Dzień dobry, [imię]” → JEDNA karta dzisiejszego treningu (nazwa, partie, czas,
 *     postęp „0/6”, czerwony „Rozpocznij trening”) → tylko dwa małe wiersze: „Wiadomość od trenera” i „Seria treningów”.
 *     Bez płatności, kafelków i statystyk — zadania, spotkanie, płatności, dieta i Academy są w „Więcej” (sekcja „Na dziś”).
 *  2) Trening: bez zmian — ekran ćwiczenia z dużym filmem i dotychczasowy ekran przerwy (decyzja Piotra 7.12).
 *  3) Ukończenie (`cgdFinishHTML`): „Świetna robota, [imię]!”, czas, serie, nowe rekordy, krótka wiadomość od trenera
 *     (`client.finishMsg`, ustawia trener w profilu klienta → Plan; bez niej zdanie aplikacji bez podpisu trenera),
 *     „Zobacz postępy” (główny) i „Wróć do Dzisiaj” — oba zapisują trening (cwFinish, offline = kolejka w telefonie).
 *  Pasek: Dzisiaj · Plan · Postępy · Więcej (Więcej = dawny „Profil” + Wiedza + „Na dziś”).
 *
 * Nic w danych i regułach się nie zmienia: te same sesje, serie, kolejka offline (cwWriteLocal / cwQueuePersist).
 * Porównanie ze starym układem: ?today=d (oraz ?today=a|b|c) albo ?klasyczny=1 — wtedy ten plik nic nie robi.
 */
(function(){
  'use strict';
  const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const ico=(n,s)=>typeof csIcon==='function'?csIcon(n,s):'';
  const plural=(n,a,b,c)=>typeof csPlural==='function'?csPlural(n,a,b,c):b;
  const num=v=>typeof csNum==='function'?csNum(v):String(v==null?'':v).replace('.',',');

  /** Nowy układ jest domyślny; stary zostaje do porównania pod ?today=a|b|c|d albo ?klasyczny=1. */
  // Odczyt raz, przy starcie: linki z ?cs=… czyszczą adres, a układ nie może się zmienić w trakcie.
  const CGD_URL_ON=(()=>{try{return !/[?&](today=[a-d]|klasyczny=1)\b/.test(location.search||'');}catch(e){return true;}})();
  function cgdOn(){return !window.CS_GUIDED_OFF&&CGD_URL_ON;}

  if(typeof CS_ICONS==='object')Object.assign(CS_ICONS,{
    g_pause:'<rect x="6.5" y="5" width="3.5" height="14" rx="1"></rect><rect x="14" y="5" width="3.5" height="14" rx="1"></rect>',
    g_play:'<path d="M8 5.5v13l10.5-6.5z"></path>',
    g_skip:'<path d="M5 5.5l9 6.5-9 6.5z"></path><path d="M18.5 5.5v13"></path>',
    g_dumbbell:'<path d="M6.5 7v10M3.5 9.5v5M17.5 7v10M20.5 9.5v5M6.5 12h11"></path>',
    g_flame:'<path d="M12 2c1.2 3.6 5 5.4 5 10a5 5 0 0 1-10 0c0-2.2 1.1-3.8 2.2-4.8.1 2.1 1 3.3 2.3 3.6-.4-3.1.1-5.9.5-8.8Z"></path>',
    g_timer:'<circle cx="12" cy="13" r="8"></circle><path d="M12 9v4l2.5 2.5"></path><path d="M9.5 2.5h5"></path>',
    g_trophy:'<path d="M8 21h8M12 17v4M7 4h10v4a5 5 0 0 1-10 0V4Z"></path><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"></path>',
    g_layers:'<path d="m12 3 9 5-9 5-9-5 9-5Z"></path><path d="m3 13 9 5 9-5"></path>'
  });

  const client=()=>(window.CL||[]).find(x=>x&&x.id===window._clientId)||null;
  const firstName=c=>String(c&&c.name||'').trim().split(/\s+/)[0]||'';
  function trainerName(){
    const S=window.SETTINGS||{};
    return (typeof getTrainerName==='function'?getTrainerName(''):'')||(S.contact&&S.contact.name)||(S.profile&&S.profile.name)||'Twój trener';
  }
  function trainerAvatar(){
    const p=(window.SETTINGS||{}).profile||{};
    const ini=String(trainerName()).trim().split(/\s+/).slice(0,2).map(w=>w.charAt(0).toUpperCase()).join('')||'T';
    return p.avatarUrl?`<img src="${esc(p.avatarUrl)}" alt="" loading="lazy">`:`<span>${esc(ini)}</span>`;
  }

  /* ══════════════════════════ 1. DZISIAJ ══════════════════════════ */
  const PART_LBL={klatka:'klatka',plecy:'plecy',barki:'barki',biceps:'biceps',triceps:'triceps',nogi:'nogi',posladki:'pośladki',core:'brzuch',kondycja:'kondycja',mobilnosc:'mobilność'};
  /** „Klatka · barki · triceps” — z opisu dnia w planie, a bez niego z partii ćwiczeń (najczęstsze 3). */
  function cgdDayParts(day){
    const own=String(day&&(day.muscles||day.focus)||'').trim();
    if(own)return own;
    const cnt={};
    ((day&&day.exercises)||[]).forEach(raw=>{
      const p=typeof parsePlanExercise==='function'?parsePlanExercise(raw):(raw||{});
      const name=p&&(p.name||p.exercise)||'';if(!name||typeof exBodyPart!=='function')return;
      const lib=typeof libExerciseByName==='function'?libExerciseByName(name):null;
      const part=exBodyPart(lib||{name});
      if(PART_LBL[part])cnt[part]=(cnt[part]||0)+1;
    });
    const top=Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a]).slice(0,3).map(k=>PART_LBL[k]);
    if(!top.length)return '';
    const s=top.join(' · ');
    return s.charAt(0).toUpperCase()+s.slice(1);
  }
  /** Ile ćwiczeń dzisiejszego treningu jest już skończonych (szkic w telefonie), z ilu. */
  function cgdDayProgress(slot,ip){
    const total=((slot.day&&slot.day.exercises)||[]).length;
    let done=0;
    if(ip&&typeof cwReadLocal==='function'){
      try{
        const d=cwReadLocal();const s=d&&d.state;
        if(s&&s.planId===(slot.plan&&slot.plan.id)&&Number(s.dayIdx)===Number(slot.dayIdx)&&Array.isArray(s.exercises)){
          done=s.exercises.filter(e=>e&&(e.skipped||((e.sets||[]).length&&(e.sets||[]).every(x=>x&&x.done)))).length;
          return {done,total:s.exercises.length||total};
        }
      }catch(e){}
    }
    return {done,total};
  }
  function cgdRing(done,total){
    const R=26,L=2*Math.PI*R,p=total?Math.min(1,done/total):0;
    return `<span class="cs-g-ring" role="img" aria-label="Postęp: ${done} z ${total} ${plural(total,'ćwiczenia','ćwiczeń','ćwiczeń')}">
      <svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="${R}" class="bg"/><circle cx="32" cy="32" r="${R}" class="fg" stroke-dasharray="${L.toFixed(1)}" stroke-dashoffset="${(L*(1-p)).toFixed(1)}" transform="rotate(-90 32 32)"/></svg>
      <b aria-hidden="true">${done}/${total}</b></span>`;
  }
  /** Jedna dominująca karta: dzień treningowy albo trening w toku. Inne stany (wolne, zrobione, brak planu) = karta z csTodayCardHTML. */
  function cgdTrainCard(c,st){
    const slot=st.slot||{};
    const ip=st.inProgress&&!st.inProgress.completeLocal?st.inProgress:null;
    if(!(ip||slot.kind==='workout')||!slot.plan||!slot.day)return `<div class="cs-g-train-other">${typeof csTodayCardHTML==='function'?csTodayCardHTML(c,st):''}</div>`;
    const t=typeof csDayTitle==='function'?csDayTitle(slot.day,slot.dayIdx):{title:String(slot.day.day||'Trening')};
    const title=ip&&ip.dayName&&!/^dzie[ńn]\s*\d+$/i.test(ip.dayName)?ip.dayName:t.title;
    const parts=cgdDayParts(slot.day);
    const min=typeof csDurationMin==='function'?csDurationMin(slot.day):0;
    const pr=cgdDayProgress(slot,ip);
    const start=`csStart('${esc(slot.plan.id)}',${Number(slot.dayIdx)||0})`;
    const xp=!ip&&typeof xpTodayHTML==='function'?xpTodayHTML(c,st):'';
    return `<section class="cs-card cs-g-train${ip?' is-progress':''}" data-cap-swipe-plan data-cs-g-train aria-labelledby="cs-g-train-h">
      <div class="cs-g-train-top">
        <div class="cs-g-train-main">
          <p class="cs-g-kicker">${ico('g_dumbbell',18)}<span>${ip?'Trening w toku':'Dzisiejszy trening'}</span></p>
          <h2 class="cs-g-train-h" id="cs-g-train-h">${esc(title)}</h2>
        </div>
        ${pr.total?cgdRing(pr.done,pr.total):''}
      </div>
      ${parts||min?`<p class="cs-g-train-meta">${parts?`<span>${esc(parts)}</span>`:''}${min?`<span class="cs-g-min">${parts?'<i aria-hidden="true">·</i> ':''}ok. ${min} min</span>`:''}</p>`:''}
      <button type="button" class="cs-btn cs-btn-primary cs-g-cta" data-cs-g-start onclick="${start}">${ip?'Kontynuuj trening':'Rozpocznij trening'}</button>
      ${xp?`<div class="cs-g-train-xp">${xp}</div>`:''}
    </section>`;
  }
  /** Mały wiersz „Wiadomość od trenera”: ostatnia wiadomość (nowa = kropka i słowo „Nowa”), bez wiadomości — zachęta do pytania. */
  function cgdCoachRow(c){
    if(typeof csChatVisible==='function'&&!csChatVisible())return '';
    // MSGS to const z 01-core.js; część kodu (i testy) trzyma wiadomości w window.MSGS — bierzemy oba źródła, bez powtórek.
    const pools=[typeof MSGS!=='undefined'?MSGS:null,window.MSGS].filter((x,i,a)=>x&&a.indexOf(x)===i);
    const seen=new Set();
    const msgs=pools.flatMap(p=>p[c.id]||[]).filter(m=>m&&m.out===true&&!seen.has(m.id||m.createdAt)&&seen.add(m.id||m.createdAt))
      .sort((a,b)=>String(a.createdAt||'').localeCompare(String(b.createdAt||'')));
    const last=msgs[msgs.length-1];
    const unread=!!(typeof clientHasUnreadFromTrainer==='function'&&clientHasUnreadFromTrainer(c.id));
    const txt=last?(typeof msgDisplayText==='function'?msgDisplayText(last):String(last.text||'')).replace(/\s+/g,' ').trim():'';
    const sub=last?txt:'Masz pytanie? Napisz do trenera';
    return `<button type="button" class="cs-card cs-g-row" data-cs-g-coach onclick="setClientLiveScreen('messages')" aria-label="Wiadomość od trenera${unread?', nowa':''}: ${esc(sub.slice(0,140))}. Otwórz czat">
      <span class="cs-g-av" aria-hidden="true">${trainerAvatar()}</span>
      <span class="cs-g-row-t"><b>Wiadomość od trenera${unread?' <em class="cs-g-new">Nowa</em>':''}</b><small>${esc(sub)}</small></span>
      <span class="cs-g-row-end" aria-hidden="true">${unread?'<span class="cs-g-dot"></span>':''}${ico('chevron',18)}</span>
    </button>`;
  }
  /** Mały wiersz „Seria treningów”: tygodnie z rzędu z treningiem (to samo źródło co Postępy), a na start — ten tydzień. */
  function cgdStreakRow(c,st){
    const weeks=typeof csWeeksInRow==='function'?csWeeksInRow(c):0;
    const plan=st&&st.slot&&st.slot.plan||(typeof capClientPlan==='function'?capClientPlan(c):null);
    const target=typeof csWeekTarget==='function'?csWeekTarget(c,plan):0;
    const done=typeof csWeekDone==='function'?csWeekDone(c):0;
    const val=weeks>=2?`${weeks} ${plural(weeks,'tydzień','tygodnie','tygodni')} z rzędu`:target?`${done} z ${target} w tym tygodniu`:done?`${done} ${plural(done,'trening','treningi','treningów')} w tym tygodniu`:'Zacznij dziś';
    return `<button type="button" class="cs-card cs-g-row" data-cs-g-streak onclick="setClientLiveScreen('progress')" aria-label="Seria treningów: ${esc(val)}. Zobacz postępy">
      <span class="cs-g-row-ico" aria-hidden="true">${ico('g_flame',22)}</span>
      <span class="cs-g-row-t"><b>Seria treningów</b><small>${esc(val)}</small></span>
      <span class="cs-g-row-end" aria-hidden="true">${ico('chevron',18)}</span>
    </button>`;
  }
  function cgdTodayHTML(c){
    const st=typeof csTodayState==='function'?csTodayState(c):{slot:{kind:'noplan'}};
    const first=firstName(c);
    const date=typeof csTodayDateLabel==='function'?csTodayDateLabel():new Date().toLocaleDateString('pl-PL',{weekday:'long',day:'numeric',month:'long'});
    return `<div class="cs-screen cs-today cs-g-today" data-cs-guided>
      <header class="cs-g-hello"><h1 class="cs-h1 cs-g-h1">Dzień dobry${first?', '+esc(first):''}</h1>
        <p class="cs-g-date">${ico('calendar',16)}<span>${esc(date.charAt(0).toUpperCase()+date.slice(1))}</span></p></header>
      ${cgdTrainCard(c,st)}
      <div class="cs-g-rows">${cgdCoachRow(c)}${cgdStreakRow(c,st)}</div>
    </div>`;
  }

  /* ══════════════════════════ 2. TRENING ══════════════════════════ */
  /* Ekran ćwiczenia i przerwy zostają takie jak dotąd (duży film, „Seria k z n”, − liczba +, „Zapisz serię”) — decyzja Piotra 7.12. */
  function cgdWorkoutName(cw){
    const plan=(window.PL||[]).find(p=>p&&p.id===cw.planId);
    const day=plan&&(plan.days||[])[Number(cw.dayIdx)];
    if(day&&typeof csDayTitle==='function'){const t=csDayTitle(day,Number(cw.dayIdx)||0).title;if(t)return t;}
    return String(cw.dayName||'Trening');
  }

  /* ══════════════════════════ 3. UKOŃCZENIE ══════════════════════════ */
  /** Nowe rekordy: ćwiczenia, w których dzisiejsza seria bije najlepszą dotąd (ta sama zasada co komunikat „🏆 Rekord”).
   *  Ćwiczenie robione pierwszy raz nie jest rekordem. */
  function cgdRecords(cw){
    if(!cw||typeof exercisePR!=='function'||typeof setBeatsPR!=='function')return 0;
    const pool=(window.SE||[]).filter(s=>s&&s.id!==cw.sessionId);
    let n=0;
    (cw.exercises||[]).forEach(ex=>{
      if(!ex||ex.skipped)return;
      const done=(ex.sets||[]).filter(x=>x&&x.done&&(typeof isWorkingSet!=='function'||isWorkingSet(x)));
      if(!done.length)return;
      let pr=null;try{pr=exercisePR(window._clientId,ex.name,pool);}catch(e){pr=null;}
      const dot=v=>String(v==null?'':v).replace(',','.');
      if(pr&&done.some(x=>setBeatsPR(pr,dot(x.kg),dot(x.reps))))n++;
    });
    return n;
  }
  function cgdCoachMsg(c,cw){
    const own=String(c&&c.finishMsg&&c.finishMsg.text||'').trim();
    if(own)return {text:own,trainer:true};
    const m=c&&typeof csMotivation==='function'?csMotivation(c,true):'';
    return m?{text:m,trainer:false}:null;
  }
  function cgdFinishHTML(cw){
    const c=client();
    const st=typeof csFinishStats==='function'?csFinishStats(cw):{setsDone:0,elapsed:cw.elapsed||0};
    const rec=cgdRecords(cw);
    const msg=cgdCoachMsg(c,cw);
    const first=firstName(c);
    const min=Math.max(1,Math.round((st.elapsed||0)/60));
    const R=window.SESSION_RATING||{1:{emoji:'😓',label:'Bardzo ciężko'},2:{emoji:'😐',label:'Ciężko'},3:{emoji:'🙂',label:'OK'},4:{emoji:'💪',label:'Dobre'},5:{emoji:'🔥',label:'Świetne'}};
    const busy=!!cw.saving;
    const stat=(icon,val,lbl,attr)=>`<div class="cs-g-stat"${attr||''}><span aria-hidden="true">${ico(icon,22)}</span><b>${esc(val)}</b><small>${esc(lbl)}</small></div>`;
    return `<div class="cs-ex cs-sum cs-g-fin" data-cs-guided>
    <div class="cs-ex-top cs-g-top"><button type="button" class="cs-back-btn cs-g-back" aria-label="Wróć do listy ćwiczeń" onclick="cwToOverview()">${ico('back',24)}</button><span class="cs-g-head"></span></div>
    <div class="cs-ex-scroll"><div class="cs-ex-body cs-g-fin-body">
      <div class="cs-g-fin-check" aria-hidden="true">${ico('check',44)}</div>
      <h2 class="cs-g-fin-h" tabindex="-1" data-cs-g-fin-h>Świetna robota${first?', '+esc(first):''}!</h2>
      <p class="cs-g-fin-sub">${esc(cgdWorkoutName(cw))} — ukończony</p>
      <div class="cs-g-stats" data-cs-sum-stats>
        ${stat('g_timer',min+' min','czas')}
        ${stat('g_layers',String(st.setsDone),plural(st.setsDone,'seria','serie','serii'))}
        ${stat('g_trophy',String(rec),plural(rec,'nowy rekord','nowe rekordy','nowych rekordów'),' data-cs-g-records="'+rec+'"')}
      </div>
      ${msg?`<div class="cs-card cs-g-msg${msg.trainer?' is-trainer':''}" data-cs-g-msg>${msg.trainer?`<span class="cs-g-av" aria-hidden="true">${trainerAvatar()}</span>`:''}<p>${msg.trainer?`<span class="sr-only">${esc(trainerName())}: </span>`:''}${esc(msg.text)}</p></div>`:''}
      <details class="cs-g-more"${cw.feel||cw.rating||String(cw.note||'').trim()?' open':''}><summary>Napisz trenerowi, jak było <em>opcjonalnie</em></summary>
        <div class="cs-feel-opts cs-g-feel" role="group" aria-label="Jak minął trening?">${[1,2,3,4,5].map(v=>`<button type="button" data-cs-feel="${v}" class="${cw.feel===v?'is-on':''}" aria-pressed="${cw.feel===v?'true':'false'}" onclick="cwSetFeel(${v})"><span aria-hidden="true">${esc(R[v].emoji)}</span>${esc(R[v].label)}</button>`).join('')}</div>
        <label class="cs-sum-note"><span>Komentarz dla trenera</span>
          <textarea rows="3" maxlength="1000" placeholder="Np. ciężar był w sam raz, bark bez bólu" oninput="window._cw.note=this.value;if(typeof cwWriteLocal==='function')cwWriteLocal(window._cw)">${esc(cw.note||'')}</textarea></label>
      </details>
      ${cw.syncState==='local'||cw.syncState==='error'?`<div class="cw-sync-state cs-g-sync${cw.syncState==='error'?' is-error':' is-local'}" role="status" aria-live="polite">${esc(typeof cwSyncStateText==='function'?cwSyncStateText(cw):'')}</div>`:''}
    </div></div>
    <div class="cs-ex-foot cs-g-foot">
      <button type="button" class="cs-btn cs-btn-primary cs-g-cta" data-cs-primary="finish" data-cs-g-progress${busy?' disabled':''} onclick="cgdFinish('progress')">Zobacz postępy</button>
      <button type="button" class="cs-btn cs-btn-secondary cs-g-cta2" data-cs-g-home${busy?' disabled':''} onclick="cgdFinish('home')">Wróć do Dzisiaj</button>
    </div>
  </div>`;
  }
  /** Oba przyciski zapisują trening (ten sam cwFinish: telefon + synchronizacja, bez sieci — kolejka) i prowadzą dalej. */
  async function cgdFinish(dest){
    const cw=window._cw;if(!cw||cw.saving)return;
    window._cgdAfter=dest==='home'?'home':'progress';
    let ok=false;
    try{ok=typeof cwFinish==='function'?await cwFinish(cw.finishOk?true:undefined):false;}catch(e){ok=false;}
    if(!ok&&window._cw)window._cgdAfter=null;
  }
  function cgdAfterDone(d){
    const dest=window._cgdAfter;window._cgdAfter=null;
    window._cwDone=null;window._ptDone=null;
    const wrap=document.getElementById('clive-player');if(wrap)wrap.hidden=true;
    document.body.classList.remove('cw-playing');
    const el=document.getElementById('clive-player-inner');if(el){el.classList.remove('cw-ex-mode');el.innerHTML='';}
    // Postępy otwierają się w prostym widoku (cwFinish rozwija pełną historię — tu niepotrzebne).
    window._csProgressFull=false;
    if(typeof setClientLiveScreen==='function')setClientLiveScreen(dest);
    const synced=d&&d.sync==='synced';
    if(typeof notify==='function')notify(synced?'Trening zapisany ✓ Trener dostanie informację.':'Trening zapisany w telefonie ✓ Wyślemy go, gdy wróci internet.');
    setTimeout(()=>{const h=document.querySelector('#clive-screen-content h1');if(h){h.setAttribute('tabindex','-1');try{h.focus({preventScroll:true});}catch(e){}}},30);
  }

  /* ══════════════════════════ WIĘCEJ (dawny „Profil”) ══════════════════════════ */
  function cgdMoreHTML(orig,c){
    let html=orig;
    html=html.replace('<h1 class="cs-h1 cs-h1-page">Profil</h1>','<h1 class="cs-h1 cs-h1-page">Więcej</h1>');
    // „Na dziś”: rzeczy, które były na ekranie Dzisiaj, a nie są treningiem — zadania i samopoczucie, spotkanie, płatności, dieta.
    let st=null;try{st=typeof csTodayState==='function'?csTodayState(c):null;}catch(e){st=null;}
    const blocks=[
      typeof csMeetingCardHTML==='function'?csMeetingCardHTML(c):'',
      st&&typeof csTodayListD==='function'?csTodayListD(c,st):'',
      typeof pkcTodayCardHTML==='function'?pkcTodayCardHTML(c):'',
      typeof acTodayHTML==='function'?acTodayHTML(c):'',
      typeof csFirstStepsHTML==='function'?csFirstStepsHTML(c):'',
      typeof csPayRowD==='function'?csPayRowD(c):''
    ].filter(x=>x&&String(x).trim());
    const today=blocks.length?`<section class="cs-g-more-today" data-cs-g-more-today aria-label="Na dziś">${blocks.join('')}</section>`:'';
    const head=html.indexOf('</header>');
    if(today&&head>0)html=html.slice(0,head+9)+today+html.slice(head+9);
    // Wiedza: materiały, treningi nagrane, forum (tylko te, których trener nie ukrył).
    const know=typeof capKnowledgeScreens==='function'?capKnowledgeScreens():[];
    if(know.length&&typeof csKnowledgeHubHTML==='function'){
      const m=csKnowledgeHubHTML(c).match(/<ul class="cs-rows cs-hub-rows"[\s\S]*<\/ul>/);
      const mark='<h2 class="cs-hub-h">Konto</h2>';
      if(m&&html.includes(mark))html=html.replace(mark,`<h2 class="cs-hub-h">Wiedza</h2>${m[0]}${mark}`);
    }
    return html.replace('class="cs-screen cs-hub"','class="cs-screen cs-hub cs-g-more" data-cs-guided');
  }

  /* ══════════════════════════ TRENER: wiadomość po treningu ══════════════════════════ */
  function cgdFinishCardHTML(c){
    const st=window._cgdMsgEdit&&window._cgdMsgEdit.clientId===c.id?window._cgdMsgEdit:null;
    const cur=String(c.finishMsg&&c.finishMsg.text||'');
    if(!st)return `<section class="wu-card" id="cgd-msg-card" aria-labelledby="cgd-msg-h">
      <div class="wu-head"><h3 id="cgd-msg-h" class="cp-section-title" style="margin:0;">WIADOMOŚĆ PO TRENINGU</h3>
        <button type="button" class="btn btn-ghost btn-sm" data-act="cgd-msg-edit" data-cid="${esc(c.id)}">${cur?'Zmień':'Ustaw'}</button></div>
      ${cur?`<p class="wu-note">„${esc(cur)}”</p>`:''}
      <p class="wu-sub">${cur?'Klient zobaczy to zdanie na ekranie „Świetna robota!” po każdym treningu.':'Krótka wiadomość od Ciebie na ekranie po treningu. Bez niej klient zobaczy zdanie aplikacji o realizacji tygodnia.'}</p>
    </section>`;
    return `<section class="wu-card is-editing" id="cgd-msg-card" aria-labelledby="cgd-msg-h">
      <div class="wu-head"><h3 id="cgd-msg-h" class="cp-section-title" style="margin:0;">WIADOMOŚĆ PO TRENINGU</h3></div>
      <label class="wu-search"><span>Jedno, dwa zdania (maks. 160 znaków)</span>
        <input type="text" class="form-input" id="cgd-msg-in" maxlength="160" placeholder="np. Brawo za konsekwencję. Jutro regeneracja." value="${esc(st.text)}"></label>
      ${st.error?`<p class="wu-err" role="alert">${esc(st.error)}</p>`:''}
      <div class="wu-actions"><button type="button" class="btn btn-ghost" data-act="cgd-msg-cancel">Anuluj</button>
        <button type="button" class="btn btn-primary" data-act="cgd-msg-save"${st.saving?' disabled':''}>${st.saving?'Zapisuję…':'Zapisz'}</button></div>
    </section>`;
  }
  function cgdFinishCardRender(c){
    const host=document.getElementById('cgd-msg-card');
    if(host)host.outerHTML=cgdFinishCardHTML(c);
    else{
      const wu=document.getElementById('wu-card');
      if(wu)wu.insertAdjacentHTML('afterend',cgdFinishCardHTML(c));
      else{const body=document.getElementById('cp-body');if(!body)return;body.insertAdjacentHTML('afterbegin',cgdFinishCardHTML(c));}
    }
    const inp=document.getElementById('cgd-msg-in');
    if(inp){inp.oninput=()=>{if(window._cgdMsgEdit)window._cgdMsgEdit.text=inp.value.slice(0,160);};}
  }
  const byId=id=>typeof clientById==='function'?clientById(id):(window.CL||[]).find(x=>x&&x.id===id);
  async function cgdFinishMsgSave(){
    const st=window._cgdMsgEdit;const c=st&&byId(st.clientId);if(!st||!c||st.saving)return;
    const text=String(st.text||'').replace(/\s+/g,' ').trim().slice(0,160);
    const prev=c.finishMsg;
    c.finishMsg=text?{text,updatedAt:new Date().toISOString()}:null;
    st.saving=true;st.error='';cgdFinishCardRender(c);
    let ok=false;
    try{ok=typeof persistById==='function'?!!(await persistById('clients',c)):false;}catch(e){ok=false;}
    if(!ok){c.finishMsg=prev;st.saving=false;st.error='Nie udało się zapisać. Sprawdź połączenie i spróbuj ponownie.';cgdFinishCardRender(c);return;}
    window._cgdMsgEdit=null;cgdFinishCardRender(c);
    if(typeof notify==='function')notify(text?'Zapisano — klient zobaczy to po treningu':'Wiadomość po treningu usunięta');
  }
  if(typeof uiAction==='function'){
    uiAction('cgd-msg-edit',d=>{const c=byId(d.cid);if(!c)return;window._cgdMsgEdit={clientId:c.id,text:String(c.finishMsg&&c.finishMsg.text||'')};cgdFinishCardRender(c);const i=document.getElementById('cgd-msg-in');if(i)i.focus();});
    uiAction('cgd-msg-cancel',()=>{const st=window._cgdMsgEdit;const c=st&&byId(st.clientId);window._cgdMsgEdit=null;if(c)cgdFinishCardRender(c);});
    uiAction('cgd-msg-save',()=>{cgdFinishMsgSave();});
  }

  /* ══════════════════════════ PODPIĘCIE ══════════════════════════ */
  function install(){
    const w=(name,make)=>{const o=window[name];if(typeof o!=='function'||o._cgd)return;const f=make(o);f._cgd=true;window[name]=f;};
    w('csTodayHTML',o=>function(c){return cgdOn()&&c?cgdTodayHTML(c):o.apply(this,arguments);});
    w('capLiveNavScreens',o=>function(){
      if(!cgdOn())return o.apply(this,arguments);
      const ic=n=>ico(n);
      const vis=id=>typeof capClientSectionVisible!=='function'||capClientSectionVisible(id);
      return [{id:'home',label:'Dzisiaj',icon:ic('home')},{id:'plan',label:'Plan',icon:ic('plan'),section:'plan'},
        {id:'progress',label:'Postępy',icon:ic('progress')},{id:'trainer',label:'Więcej',icon:ic('more'),always:true}]
        .filter(s=>s.always||vis(s.section||s.id));
    });
    // „Plan” jest na pasku — nie ma go już w „Więcej” i nie podświetla „Więcej”; Wiedza należy do „Więcej”.
    w('capLiveMoreScreens',o=>function(){const r=o.apply(this,arguments);return cgdOn()?r.filter(s=>s.id!=='plan'):r;});
    w('capTrainerGroupScreens',o=>function(){
      const r=o.apply(this,arguments);if(!cgdOn())return r;
      const know=typeof capKnowledgeScreens==='function'?capKnowledgeScreens():[];
      return [...new Set(r.filter(id=>id!=='plan').concat(['knowledge'],know))];
    });
    w('csTrainerHubHTML',o=>function(c){const h=o.apply(this,arguments);return cgdOn()&&c?cgdMoreHTML(h,c):h;});
    w('renderClientLive',o=>function(){
      const r=o.apply(this,arguments);
      if(cgdOn())document.querySelectorAll('#clive-screen-content [data-cs-back-trainer]').forEach(b=>{const t=[...b.childNodes].reverse().find(n=>n.nodeType===3);if(t)t.textContent='Więcej';});
      return r;
    });
    w('csFinishHTML',o=>function(cw){return cgdOn()&&cw?cgdFinishHTML(cw):o.apply(this,arguments);});
    w('csDoneOpen',o=>function(cw,notice){
      const r=o.apply(this,arguments);
      if(cgdOn()&&window._cgdAfter){const d=window._cwDone;try{cgdAfterDone(d);}catch(e){}}
      return r;
    });
    // Trener: karta „Wiadomość po treningu” w zakładce Plan profilu klienta (pod rozgrzewką).
    w('renderCPPlan',o=>function(c){const r=o.apply(this,arguments);try{if(c&&c.id)cgdFinishCardRender(c);}catch(e){}return r;});
    document.documentElement.classList.toggle('cs-guided-on',cgdOn());
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install);
  install();

  Object.assign(window,{cgdOn,cgdTodayHTML,cgdFinishHTML,cgdFinish,cgdRecords,cgdDayParts,cgdFinishCardHTML,cgdFinishMsgSave,cgdInstall:install});
})();
