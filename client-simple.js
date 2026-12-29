/* Progress Live — prosty widok klienta (aplikacja klienta, tryb live).
 * Zasada: na ekranie „Dzisiaj” jedna główna akcja. Rozpiska, ciężary i statystyki
 * dopiero po wejściu w trening, plan albo „Więcej statystyk”.
 * Ekrany: Dzisiaj (csTodayHTML), Trening (csTrainScreenHTML + cwSimpleExerciseHTML),
 * Plan (csPlanHTML), Postępy (csProgressHTML), Kontakt (csContactHTML).
 * Dane: te same co dotąd (PL, SE, METRIC_ENTRIES, SETTINGS z publicznego profilu trenera). */

const CS_ICONS={
  chart:'<path d="M3 3v18h18"></path><path d="m7 15 4-4 3 3 6-6"></path>',
  help:'<circle cx="12" cy="12" r="10"></circle><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"></path><path d="M12 17h.01"></path>',
  lock:'<rect x="4" y="11" width="16" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path>',
  camera:'<path d="M23 7l-7 5 7 5V7z"></path><rect x="1" y="5" width="15" height="14" rx="2"></rect>',
  'bell-off':'<path d="M8.7 3A6 6 0 0 1 18 8a21.3 21.3 0 0 0 .6 5"></path><path d="M17 17H3s3-2 3-9a4.67 4.67 0 0 1 .3-1.7"></path><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"></path><path d="m2 2 20 20"></path>',
  bell:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  card:'<rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/>',
  wifiOff:'<line x1="2" y1="2" x2="22" y2="22"/><path d="M8.5 16.5a5 5 0 0 1 7 0"/><path d="M5 12.9a10 10 0 0 1 5.2-2.8"/><path d="M19 12.9a10 10 0 0 0-2.3-1.7"/><line x1="12" y1="20" x2="12.01" y2="20"/>',
  home:'<path d="M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z"></path>',
  train:'<path d="M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11"></path>',
  plan:'<rect x="4" y="5" width="16" height="16" rx="2"></rect><path d="M16 3v4M8 3v4M4 10h16"></path>',
  progress:'<path d="M4 19h16M7 15l4-4 3 3 5-6"></path>',
  more:'<circle cx="5" cy="12" r="1.3"></circle><circle cx="12" cy="12" r="1.3"></circle><circle cx="19" cy="12" r="1.3"></circle>',
  contact:'<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"></path>',
  chat:'<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-5A8 8 0 1 1 21 12z"></path>',
  clock:'<circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path>',
  list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"></path>',
  check:'<path d="M5 12.5l4.5 4.5L19 7.5"></path>',
  chevron:'<path d="M9 6l6 6-6 6"></path>',
  back:'<path d="M15 6l-6 6 6 6"></path>',
  down:'<path d="M6 9l6 6 6-6"></path>',
  up:'<path d="M18 15l-6-6-6 6"></path>',
  close:'<path d="M6 6l12 12M18 6L6 18"></path>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"></rect><path d="M16 3v4M8 3v4M3 10h18"></path>',
  pin:'<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"></path><circle cx="12" cy="9.5" r="2.5"></circle>',
  globe:'<circle cx="12" cy="12" r="9"></circle><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"></path>',
  checkin:'<path d="M9 11l3 3 8-8"></path><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"></path>',
  homework:'<path d="M4 11l8-7 8 7"></path><path d="M6 10v10h12V10"></path>',
  expand:'<path d="M15 3h6v6"></path><path d="M9 21H3v-6"></path><path d="M21 3l-7 7"></path><path d="M3 21l7-7"></path>',
  play:'<rect x="3" y="4" width="18" height="16" rx="3"></rect><path d="M10 9v6l5-3z"></path>',
  food:'<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10"></path><path d="M17 21V3c-2.2 1.2-3.5 3.6-3.5 6.5V14H17"></path>',
  book:'<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"></path><path d="M4 19V5"></path>',
  users:'<circle cx="9" cy="8" r="3.5"></circle><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"></path>',
  user:'<circle cx="12" cy="8" r="4"></circle><path d="M4 21a8 8 0 0 1 16 0"></path>',
  alert:'<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"></path><path d="M12 9v4M12 17h.01"></path>',
  logout:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/>'
};
function csIcon(name,size){
  const s=size||22;
  return `<svg class="cs-ico" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${CS_ICONS[name]||''}</svg>`;
}
const CS_PLAY_ICON='<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M7 4.5v15l13-7.5z"></path></svg>';
window.csIcon=csIcon;

function csEsc(s){return typeof escHtml==='function'?escHtml(s):String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function csToday(){return typeof todayYmd==='function'?todayYmd():new Date().toISOString().slice(0,10);}
function csYmd(d){const p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());}
function csAddDays(ymd,n){const d=new Date(String(ymd).slice(0,10)+'T12:00:00');d.setDate(d.getDate()+n);return csYmd(d);}
function csMonday(ymd){const d=new Date(String(ymd).slice(0,10)+'T12:00:00');const dow=d.getDay();d.setDate(d.getDate()+(dow===0?-6:1-dow));return csYmd(d);}
function csDow(ymd){return new Date(String(ymd).slice(0,10)+'T12:00:00').getDay();}
const CS_WEEKDAYS=['Niedziela','Poniedziałek','Wtorek','Środa','Czwartek','Piątek','Sobota'];
const CS_MONTHS_GEN=['stycznia','lutego','marca','kwietnia','maja','czerwca','lipca','sierpnia','września','października','listopada','grudnia'];
const CS_MONTHS_LOC=['styczniu','lutym','marcu','kwietniu','maju','czerwcu','lipcu','sierpniu','wrześniu','październiku','listopadzie','grudniu'];
const CS_ORD=['pierwszy','drugi','trzeci','czwarty','piąty','szósty','siódmy','ósmy','dziewiąty','dziesiąty'];
function csDateLabel(ymd){const d=new Date(String(ymd).slice(0,10)+'T12:00:00');return CS_WEEKDAYS[d.getDay()]+', '+d.getDate()+' '+CS_MONTHS_GEN[d.getMonth()];}
function csPlural(n,one,few,many){const a=Math.abs(n)%100,b=a%10;if(n===1)return one;if(b>=2&&b<=4&&(a<12||a>14))return few;return many;}

/** Treningi klienta wykonane w aplikacji lub z trenerem na żywo (bez wpisów „zaplanowany”). */
/** Wykonane treningi klienta — to samo źródło co historia u trenera (`isLoggedWorkout`): trening z aplikacji, Trening Live,
 * zapis z sali i trening wpisany ręcznie z ćwiczeniami. Bez zadań domowych, planów, Garmina i treningów w toku. Jeden dzień z dwoma
 * zapisami tego samego treningu (np. ponowne wysłanie) liczy się raz w celach tygodnia (`csWeekDone` liczy dni). */
function csDoneSessions(c){
  const done=s=>typeof isLoggedWorkout==='function'?isLoggedWorkout(s):(['client','live','sala'].includes(s.source)&&s.status!=='in_progress');
  return (window.SE||[]).filter(s=>s&&c&&s.clientId===c.id&&s.date&&s.source!=='homework'&&done(s));
}
/** Trening zakończony bez sieci: szkic w telefonie (completed/partial), którego jeszcze nie ma w SE. */
function csPendingDoneList(c){
  try{
    if(!c||c.id!==window._clientId||typeof cwReadLocal!=='function')return [];
    // Bieżący szkic i treningi odłożone (kilka treningów bez sieci) — wszystkie są zrobione, choć czekają na wysłanie.
    const states=[(cwReadLocal()||{}).state].concat(typeof cwParkedList==='function'?cwParkedList().map(p=>p.state):[]);
    const seen=new Set();
    return states.filter(st=>{
      if(!st||!['completed','partial'].includes(st.status)||!st.sessionId||seen.has(st.sessionId))return false;
      seen.add(st.sessionId);
      // Progress Lab A06-03: w SE może już być wersja „w toku” tego treningu (zaczętego z siecią) — wtedy szkic zakończony offline
      // nadal się liczy; pomijamy go tylko, gdy w SE jest wersja zakończona.
      return !(window.SE||[]).some(s=>s&&s.id===st.sessionId&&s.status!=='in_progress');
    }).map(st=>({id:st.sessionId,date:String(st.completedAt||'').slice(0,10)||csToday(),planId:st.planId,dayIdx:st.dayIdx,type:st.dayName||'',createdAt:st.completedAt||'',pending:true}));
  }catch(e){return [];}
}
function csPendingDone(c){return csPendingDoneList(c)[0]||null;}
/** JEDNO źródło liczników „ile treningów”: dni z ukończonym treningiem (rosnąco, bez powtórzeń).
 * Dwa zapisy tego samego dnia (ponowne wysłanie, Live + aplikacja) = 1. Liczy też trening zakończony offline.
 * extra = trening właśnie zakończony, gdy jeszcze go nie ma w danych; excludeId = pomiń ten trening (stan „przed”). */
function csDoneDays(c,extra,excludeId){
  const list=csDoneSessions(c).map(s=>({id:s.id,date:String(s.date||'').slice(0,10)}));
  csPendingDoneList(c).forEach(p=>list.push(p));
  if(extra&&extra.id&&!list.some(s=>s.id===extra.id))list.push({id:extra.id,date:String(extra.date||csToday()).slice(0,10)});
  const t=csToday();
  return [...new Set(list.filter(s=>!excludeId||s.id!==excludeId).map(s=>s.date).filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&d<=t))].sort();
}
/** Przerwy ustawione przez trenera (urlop, choroba, regeneracja): [{from,to,reason}]. */
function csBreaks(c){
  return (Array.isArray(c&&c.breaks)?c.breaks:[]).filter(b=>b&&/^\d{4}-\d{2}-\d{2}$/.test(b.from||'')&&/^\d{4}-\d{2}-\d{2}$/.test(b.to||'')&&b.to>=b.from)
    .sort((a,b)=>a.from.localeCompare(b.from));
}
/** Cały tydzień (pn–nd) jest przerwą — w seriach „tygodnie z rzędu” nie przerywa serii i się nie liczy. */
function csBreakWeek(c,mon){
  const br=csBreaks(c);if(!br.length)return false;
  for(let i=0;i<7;i++){const d=csAddDays(mon,i);if(!br.some(b=>d>=b.from&&d<=b.to))return false;}
  return true;
}
window.csDoneDays=csDoneDays;window.csPendingDone=csPendingDone;window.csPendingDoneList=csPendingDoneList;window.csBreaks=csBreaks;window.csBreakWeek=csBreakWeek;
function csWeekDone(c,ymd){
  const mon=csMonday(ymd||csToday()),sun=csAddDays(mon,6);
  return csDoneDays(c).filter(d=>d>=mon&&d<=sun).length;
}
/** Ile treningów w tygodniu: dni z harmonogramu klienta, a bez niego dni treningowe planu. */
/** Cel tygodnia = liczba dni treningowych w planie klienta (tyle treningów przewiduje trener).
 * Bez planu: dni z harmonogramu klienta. */
function csWeekTarget(c,plan){
  if(plan){
    const n=typeof planTrainingDayIdxs==='function'?planTrainingDayIdxs(plan).length:(plan.days||[]).filter(d=>d&&!d.rest&&(d.exercises||[]).length).length;
    if(n)return Math.min(7,n);
  }
  const wds=typeof clientPreferredWeekdays==='function'?clientPreferredWeekdays(c):null;
  return wds&&wds.length?Math.min(7,wds.length):0;
}
/** Szacowany czas: rozgrzewka 8 min + każda seria ok. 40 s pracy + przerwa z planu; w górę do 5 min. */
function csDurationMin(day){
  const list=(day&&day.exercises)||[];
  if(!list.length)return 0;
  let sec=8*60;
  list.forEach(raw=>{
    const p=typeof parsePlanExercise==='function'?parsePlanExercise(raw):raw||{};
    const sets=parseInt(p.sets,10)||3;
    const rest=typeof parseRestSeconds==='function'?(parseRestSeconds(p.rest)||90):90;
    sec+=sets*(40+rest);
  });
  return Math.max(10,Math.ceil(sec/60/5)*5);
}
/** Nazwa dnia do pokazania klientowi: „Full Body” zamiast „Dzień 1”, opis pod spodem. */
function csDayTitle(day,idx){
  const label=typeof capDayLabel==='function'?capDayLabel(day,idx||0):((day&&(day.day||day.dayName))||('Dzień '+((idx||0)+1)));
  const stripped=String(label).replace(/^dzie[ńn]\s*\d+\s*[—–:\-]?\s*/i,'').trim();
  const muscles=String((day&&(day.muscles||day.focus))||'').trim();
  if(stripped)return {title:stripped,sub:muscles&&muscles.toLowerCase()!==stripped.toLowerCase()?muscles:''};
  if(muscles)return {title:muscles,sub:label};
  return {title:label,sub:''};
}
function csExerciseCount(day){return ((day&&day.exercises)||[]).length;}
function csMetaLine(day){
  const n=csExerciseCount(day),min=csDurationMin(day);
  return `<div class="cs-meta">${min?`<span>${csIcon('clock',18)}ok. ${min} min</span>`:''}<span>${csIcon('list',18)}${n} ${csPlural(n,'ćwiczenie','ćwiczenia','ćwiczeń')}</span></div>`;
}
function csWeekBar(c,plan){
  const target=csWeekTarget(c,plan);
  if(!target)return '';
  const done=csWeekDone(c);
  const segs=Array.from({length:target},(_,i)=>`<span class="${i<Math.min(done,target)?'is-on':''}"></span>`).join('');
  return `<div class="cs-week" aria-label="W tym tygodniu: ${done} z ${target} treningów">
    <div class="cs-week-row"><span>W tym tygodniu</span><b>${done} z ${target} ${csPlural(target,'treningu','treningów','treningów')}</b></div>
    <div class="cs-week-bar" style="grid-template-columns:repeat(${target},minmax(0,1fr))" aria-hidden="true">${segs}</div>
  </div>`;
}
function csChatVisible(){return typeof capClientSectionVisible!=='function'||capClientSectionVisible('messages');}
function csTrainerAction(){return csChatVisible()?"setClientLiveScreen('messages')":"setClientLiveScreen('contact')";}

/** Start z jednego dotknięcia: bez ekranu z listą ćwiczeń, od razu pierwsze ćwiczenie. */
/** Rozpoczęty, niedokończony trening z tego dnia planu z co najmniej jedną zapisaną serią (telefon, odłożony albo z bazy).
 * Pusty szkic (otwarty i zamknięty) to nie „W toku”. */
function csInProgress(planId,dayIdx){
  const f=typeof cwFindResumable==='function'?cwFindResumable(planId,dayIdx):null;
  if(f&&!f.completeLocal){
    // Zapis z bazy da się wznowić tylko z seriami (cwRemoteResumable); starsze zapisy nie mają pola confirmedSets.
    const r=f.local?null:(window.SE||[]).find(x=>x&&x.id===f.sessionId);
    const n=Number(f.confirmedSets)||(r?(r.exercises||[]).reduce((k,e)=>k+(e&&Array.isArray(e.sets)?e.sets.length:0),0):0);
    if(n>0)return {sets:n};
  }
  const p=typeof cwParkedList==='function'?cwParkedList().map(x=>x.state).find(st=>st.planId===planId&&Number(st.dayIdx)===Number(dayIdx)&&!['completed','partial'].includes(st.status)):null;
  const n=p&&typeof cwConfirmedSets==='function'?cwConfirmedSets(p):0;
  return n>0?{sets:n}:null;
}
/** Kiedy ten trening z planu był już zrobiony w tym tygodniu ('' = nie był). Gdy plan ma mniej treningów niż klient dni
 * w tygodniu, powtórki są normalne — wtedy liczy się tylko dzisiaj. */
function csRepeatDate(c,plan,dayIdx){
  if(!c||!plan)return '';
  const today=csToday(),mon=csMonday(today);
  const n=typeof planTrainingDayIdxs==='function'?planTrainingDayIdxs(plan).length:0;
  const wds=typeof clientPreferredWeekdays==='function'?clientPreferredWeekdays(c):null;
  const from=n>1&&n>=((wds&&wds.length)||0)?mon:today;
  return csDoneSessions(c).concat(csPendingDoneList(c)).filter(s=>s.planId===plan.id&&s.dayIdx!=null&&Number(s.dayIdx)===Number(dayIdx)&&s.date>=from&&s.date<=today)
    .map(s=>s.date).sort().pop()||'';
}
/** Pytanie przed powtórką (Piotr 28.12, test W02): piątek nadal proponował trening zrobiony w poniedziałek. */
function csAskRepeat(planId,dayIdx,date,title){
  csAskRepeatClose();
  const when=date===csToday()?'dzisiaj':csDateLabel(date).toLowerCase();
  window._csRepeat={planId,dayIdx,back:document.activeElement};
  document.body.insertAdjacentHTML('beforeend',`<div class="pv-gate" id="cs-repeat" role="alertdialog" aria-modal="true" aria-labelledby="cs-repeat-h" aria-describedby="cs-repeat-d">
    <div class="pv-gate-card">
      <h2 id="cs-repeat-h">Ten trening jest już zrobiony</h2>
      <p id="cs-repeat-d"><b>${csEsc(title)}</b> · ${csEsc(when)}. Zrobić go jeszcze raz?</p>
      <button type="button" class="cs-btn cs-btn-primary" data-cs-repeat-no>Wróć</button>
      <button type="button" class="cs-btn cs-btn-secondary" data-cs-repeat-ok>Zrób jeszcze raz</button>
    </div></div>`);
  const b=document.querySelector('#cs-repeat [data-cs-repeat-no]');if(b)b.focus();
}
function csAskRepeatClose(){const el=document.getElementById('cs-repeat');if(el)el.remove();const p=window._csRepeat;window._csRepeat=null;return p;}
document.addEventListener('click',e=>{
  const t=e.target&&e.target.closest?e.target.closest('[data-cs-repeat-ok],[data-cs-repeat-no]'):null;if(!t)return;
  const p=csAskRepeatClose();if(!p)return;
  if(t.hasAttribute('data-cs-repeat-ok'))csStart(p.planId,p.dayIdx,true);
  else if(p.back&&p.back.isConnected&&p.back.focus)p.back.focus();
});
document.addEventListener('keydown',e=>{
  const box=document.getElementById('cs-repeat');if(!box)return;
  if(e.key==='Escape'){const p=csAskRepeatClose();if(p&&p.back&&p.back.isConnected&&p.back.focus)p.back.focus();return;}
  if(e.key!=='Tab')return;
  const b=[...box.querySelectorAll('button')],i=b.indexOf(document.activeElement);
  e.preventDefault();b[(i+(e.shiftKey?-1:1)+b.length)%b.length].focus();
});
window.csInProgress=csInProgress;window.csRepeatDate=csRepeatDate;
function csStart(planId,dayIdx,again){
  if(typeof cwOpen!=='function')return;
  if(!again){
    const c=(window.CL||[]).find(x=>x&&x.id===window._clientId);
    const plan=(window.PL||[]).find(p=>p&&p.id===planId);
    const date=plan&&!csInProgress(planId,dayIdx)?csRepeatDate(c,plan,dayIdx):'';
    if(date){csAskRepeat(planId,dayIdx,date,csDayTitle(plan.days[dayIdx],dayIdx).title);return;}
  }
  cwOpen(planId,dayIdx);
  if(window._cw&&window._cw.phase==='overview')cwStartFlow();
}
window.csStart=csStart;

function csTodayState(c){
  let slot=typeof capTodaySlot==='function'?capTodaySlot(c):{kind:'noplan'};
  let inProgress=typeof cwFindResumable==='function'&&slot.plan?cwFindResumable(slot.plan.id,slot.dayIdx):null;
  // Rozpoczęty DZIŚ trening z innego dnia planu (np. rotacja przesunęła się po zapisie sesji w toku albo po
  // treningu Live): „Wznów” zostaje, a karta i przycisk dotyczą dnia, który klient faktycznie zaczął.
  if(!inProgress&&slot.plan&&typeof cwFindResumable==='function'){
    // (tylko zapisy, które naprawdę da się wznowić — cwRemoteResumable)
    const days=slot.plan.days||[];const today=typeof todayYmd==='function'?todayYmd():'';
    const draft=typeof cwReadLocal==='function'?cwReadLocal():null;const ds=draft&&draft.state;
    let idx=null;
    if(ds&&ds.planId===slot.plan.id&&ds.sessionId&&!['completed','partial'].includes(ds.status))idx=Number(ds.dayIdx);
    else{const r=(window.SE||[]).find(x=>x&&x.clientId===c.id&&x.source==='client'&&x.status==='in_progress'&&(typeof cwRemoteResumable!=='function'||cwRemoteResumable(x))&&x.planId===slot.plan.id&&x.date===today);if(r)idx=Number(r.dayIdx);}
    if(idx!=null&&idx!==Number(slot.dayIdx)&&days[idx]){
      const found=cwFindResumable(slot.plan.id,idx);
      if(found){inProgress=found;slot=Object.assign({},slot,{dayIdx:idx,day:days[idx]});}
    }
  }
  // Pusty szkic (otwarty i zamknięty trening bez serii) nie zasłania treningu zrobionego dziś.
  if(inProgress&&!inProgress.completeLocal&&!Number(inProgress.confirmedSets)&&csDoneSessions(c).some(s=>String(s.date).slice(0,10)===csToday()))inProgress=null;
  return {slot,inProgress};
}

/** Karta „Dzisiejszy plan” — wspólna dla ekranu Dzisiaj i Trening. */
function csTodayCardHTML(c,st){
  const {slot,inProgress}=st;
  const startCall=slot.plan?`csStart('${csEsc(slot.plan.id)}',${Number(slot.dayIdx)||0})`:'';
  if(inProgress&&inProgress.completeLocal){
    return `<section class="cs-card is-done"><div class="cs-check" aria-hidden="true">${csIcon('check',26)}</div><h2 class="cs-card-title">Trening zapisany</h2><p class="cs-card-text">Zapisano ${Number(inProgress.confirmedSets||0)} ${csPlural(Number(inProgress.confirmedSets||0),'serię','serie','serii')} na telefonie. Wyślemy je, gdy wróci internet.</p></section>`;
  }
  if(inProgress){
    const t=csDayTitle(slot.day,slot.dayIdx);
    return `<section class="cs-card" data-cap-swipe-plan><div class="cs-eyebrow">TRENING W TOKU</div><h2 class="cs-card-title">${csEsc(inProgress.dayName&&!/^dzie[ńn]\s*\d+$/i.test(inProgress.dayName)?inProgress.dayName:t.title)}</h2><p class="cs-card-text">Zapisano ${Number(inProgress.confirmedSets||0)} ${csPlural(Number(inProgress.confirmedSets||0),'serię','serie','serii')}${inProgress.syncState==='local'?' · na telefonie':''}.</p><button type="button" class="cs-btn cs-btn-primary" onclick="${startCall}">${CS_PLAY_ICON}Kontynuuj trening</button></section>`;
  }
  if(slot.kind==='workout'){
    const t=csDayTitle(slot.day,slot.dayIdx);
    return `<section class="cs-card" data-cap-swipe-plan><div class="cs-eyebrow">DZISIEJSZY PLAN</div><h2 class="cs-card-title">${csEsc(t.title)}</h2>${t.sub?`<p class="cs-card-sub">${csEsc(t.sub)}</p>`:''}${csMetaLine(slot.day)}<button type="button" class="cs-btn cs-btn-primary" onclick="${startCall}">${CS_PLAY_ICON}Rozpocznij trening</button></section>`;
  }
  if(slot.kind==='done'){
    return `<section class="cs-card is-done"><div class="cs-check" aria-hidden="true">${csIcon('check',26)}</div><h2 class="cs-card-title">Trening zrobiony</h2><p class="cs-card-text">Dobra robota. Teraz czas na odpoczynek.</p><button type="button" class="cs-btn cs-btn-secondary" onclick="setClientLiveScreen('progress')">Zobacz postępy</button></section>`;
  }
  if(slot.kind==='rest'&&!slot.weekComplete){
    const missed=csMissedRecent(c);
    if(missed)return csMissedCardHTML(missed);
  }
  if(slot.kind==='rest'){
    const next=slot.nextTrainingYmd?`<p class="cs-card-text cs-card-next">Następny trening: ${csEsc(csDateLabel(slot.nextTrainingYmd))}.</p>`:'';
    const lead=slot.weekComplete?'Plan na ten tydzień wykonany — świetna robota.':'Mięśnie rosną w czasie odpoczynku.';
    return `<section class="cs-card"><div class="cs-eyebrow">DZISIEJSZY PLAN</div><h2 class="cs-card-title">Dziś regeneracja</h2><p class="cs-card-text">${lead} Jeśli masz ochotę, wybierz się na 20–30 minut spaceru albo zrób 10 minut mobilności.</p>${next}<button type="button" class="cs-btn cs-btn-secondary" onclick="${csTrainerAction()}">Napisz do trenera</button></section>`;
  }
  return `<section class="cs-card"><div class="cs-eyebrow">DZISIEJSZY PLAN</div><h2 class="cs-card-title">Plan w przygotowaniu</h2><p class="cs-card-text">Gdy trener przypisze Ci plan, trening pojawi się tutaj.</p><button type="button" class="cs-btn cs-btn-secondary" onclick="${csTrainerAction()}">Napisz do trenera</button></section>`;
}

/** Najbliższe spotkanie z trenerem z kalendarza (dziś albo później). Pomija treningi klienta,
 *  odwołane terminy i dzisiejsze spotkanie, które już się skończyło. */
function csNextMeeting(c){
  if(!c)return null;
  const today=csToday();
  const now=new Date(),nowMin=now.getHours()*60+now.getMinutes();
  const toMin=t=>{const m=/^(\d{1,2}):(\d{2})/.exec(String(t||''));return m?Number(m[1])*60+Number(m[2]):null;};
  return (window.SE||[]).filter(s=>{
    if(!s||s.clientId!==c.id||s.source==='client'||s.source==='live'||s.archived)return false;
    if(['cancelled','canceled','completed','partial','finished','missed'].includes(String(s.status||'')))return false;
    const d=String(s.date||'').slice(0,10);
    if(!d||d<today)return false;
    if(d===today){const st=toMin(s.time);if(st!=null&&st+(Number(s.duration)||60)<=nowMin)return false;}
    return true;
  }).sort((a,b)=>(String(a.date).slice(0,10)+(a.time||'99:99')).localeCompare(String(b.date).slice(0,10)+(b.time||'99:99')))[0]||null;
}
window.csNextMeeting=csNextMeeting;
/** „Dzisiaj · 18:00”, „Jutro · 7:30”, „Czwartek, 19 listopada · 18:00”. */
function csMeetingWhen(s){
  const d=String(s.date||'').slice(0,10),today=csToday();
  const day=d===today?'Dzisiaj':d===csAddDays(today,1)?'Jutro':csDateLabel(d);
  const t=String(s.time||'').trim();
  return {day,time:/^\d{1,2}:\d{2}/.test(t)?t.slice(0,5).replace(/^0(\d)/,'$1'):''};
}
/** Kafelek „Spotkanie z trenerem”: termin, status i proste działania (potwierdź / poproś o zmianę / napisz).
    Bez ćwiczeń i partii — plan treningu zostaje w zakładce Trening. Odwołane spotkanie zostaje widoczne do jego terminu. */
function csMeetingCardHTML(c){
  const s=csNextMeeting(c)||csCancelledMeeting(c);
  if(!s)return '';
  const w=csMeetingWhen(s);
  const status=typeof commsMeetingActionsHTML==='function'?commsMeetingActionsHTML(s,'status'):'';
  const acts=typeof commsMeetingActionsHTML==='function'?commsMeetingActionsHTML(s,'buttons'):'';
  return `<section class="cs-card cs-meet" aria-labelledby="cs-meet-title">
    <div class="cs-meet-ico" aria-hidden="true">${csIcon('calendar',22)}</div>
    <div class="cs-meet-body"><h2 class="cs-meet-title" id="cs-meet-title">Spotkanie z trenerem</h2>
    <p class="cs-meet-when"><span>${csEsc(w.day)}</span>${w.time?`<span class="cs-meet-sep"> · </span><b>${csEsc(w.time)}</b>`:''}</p>${status}</div>${acts}
  </section>`;
}
/** Najbliższe odwołane spotkanie (dziś lub później), gdy nie ma innego — żeby klient zobaczył odwołanie. */
function csCancelledMeeting(c){
  if(!c)return null;const today=csToday();
  return (window.SE||[]).filter(s=>s&&s.clientId===c.id&&['cancelled','canceled'].includes(String(s.status||''))&&String(s.date||'').slice(0,10)>=today&&!['client','live'].includes(s.source))
    .sort((a,b)=>String(a.date).localeCompare(String(b.date)))[0]||null;
}
window.csMeetingCardHTML=csMeetingCardHTML;

function csTodayHTML(c){
  // Wariant C (makieta Piotra, client-today.js) jest domyślny. Porównanie: ?today=b (wariant B „Personalny”), ?today=a (stary układ).
  // Wariant D (makieta 4.12, client-today.js) jest domyślny; C pod ?today=c.
  if(typeof csTodayHTMLD==='function'&&!/[?&]today=[abc]\b/.test(location.search))return csTodayHTMLD(c);
  if(typeof csTodayHTMLC==='function'&&!/[?&]today=[ab]\b/.test(location.search))return csTodayHTMLC(c);
  if(typeof csTodayHTMLB==='function'&&!/[?&]today=a\b/.test(location.search))return csTodayHTMLB(c);
  const st=csTodayState(c);
  const {slot,inProgress}=st;
  const first=String(c.name||'').trim().split(/\s+/)[0]||'';
  const sub=inProgress?'Wróć do treningu, gdy będziesz gotowy.':
    slot.kind==='workout'?'Masz dziś zaplanowany trening.':
    slot.kind==='done'?'Dzisiejszy trening masz już za sobą.':
    slot.kind==='rest'?(!slot.weekComplete&&csMissedRecent(c)?'Masz dziś wolne — możesz nadrobić trening, jeśli masz ochotę.':'Dziś bez treningu — czas na regenerację.'):'Witaj w aplikacji.';
  return `<div class="cs-screen cs-today">
    <header class="cs-hello"><h1 class="cs-h1">Cześć${first?', '+csEsc(first):''}!</h1><p class="cs-lead">${sub}</p></header>
    ${csTodayCardHTML(c,st)}
    ${typeof readyTodayHTML==='function'?readyTodayHTML(c,st):''}
    ${typeof xpTodayHTML==='function'?xpTodayHTML(c,st):''}
    ${typeof acTodayHTML==='function'?acTodayHTML(c):''}
    ${typeof praiseTodayCardHTML==='function'?praiseTodayCardHTML(c):''}
    ${csMeetingCardHTML(c)}
    ${csPayCardHTML(c)}
    ${typeof commsFeelLinkHTML==='function'?commsFeelLinkHTML():''}
    ${csWeekBar(c,slot.plan)}
    ${typeof pkcTodayCardHTML==='function'?pkcTodayCardHTML(c):''}
  </div>`;
}
window.csTodayHTML=csTodayHTML;

/** Pakiet, który się skończył (minęła data albo wykorzystano wszystkie treningi), gdy nie ma nowego. */
function csEndedPackage(c){
  if(!c)return null;
  const all=typeof packagesForClient==='function'?packagesForClient(c.id):(window.PACKAGES||[]).filter(p=>p&&p.clientId===c.id);
  if(!all.length)return null;
  const today=csToday();
  const ended=p=>(typeof clientPackageExpired==='function'?clientPackageExpired(p,today):p.status==='expired')||
    (Number(p.sessions)>0&&Number(p.sessionsUsed||0)>=Number(p.sessions));
  if(all.some(p=>!ended(p)))return null;
  return all.slice().sort((a,b)=>String(b.expiresDate||b.createdAt||'').localeCompare(String(a.expiresDate||a.createdAt||'')))[0];
}
window.csEndedPackage=csEndedPackage;
/** Ile treningów zostało w pakiecie: {left,total,used} albo null, gdy pakiet nie ma liczby treningów. */
function csPackageLeft(p){
  const total=Number(p&&p.sessions)||0;
  if(!total)return null;
  const used=Math.min(total,Math.max(0,Number(p.sessionsUsed)||0));
  return {left:total-used,total,used};
}
window.csPackageLeft=csPackageLeft;
/** Pakiet się kończy: zostały ≤ 2 treningi albo ≤ 5 dni ważności. Zwraca zdanie albo ''. */
function csPackageEnding(p,today){
  if(!p)return '';
  const l=csPackageLeft(p);
  const ymd=today||(typeof todayYmd==='function'?todayYmd():new Date().toISOString().slice(0,10));
  const exp=p.expiresDate?String(p.expiresDate).slice(0,10):'';
  const days=exp?Math.round((Date.parse(exp+'T12:00:00Z')-Date.parse(ymd+'T12:00:00Z'))/864e5):null;
  if(l&&l.left>0&&l.left<=2)return l.left===1?'Został Ci ostatni trening w pakiecie.':'Zostały Ci '+l.left+' treningi w pakiecie.';
  if(days!=null&&days>=0&&days<=5)return days===0?'Pakiet jest ważny do dziś.':days===1?'Pakiet jest ważny jeszcze 1 dzień.':'Pakiet jest ważny jeszcze '+days+' dni.';
  return '';
}
window.csPackageEnding=csPackageEnding;
/** „Zostało 5 z 8 treningów” + pasek do końca pakietu (wykorzystane = pełne kreski). */
function csPackageLeftHTML(p){
  const n=csPackageLeft(p);
  if(!n)return '';
  const segs=n.total<=20?Array.from({length:n.total},(_,i)=>`<span class="${i<n.left?'is-on':''}"></span>`).join(''):'';
  const bar=segs?`<div class="cs-week-bar cs-pkg-bar" style="grid-template-columns:repeat(${n.total},minmax(0,1fr))" aria-hidden="true">${segs}</div>`:
    `<div class="cs-pkg-meter" aria-hidden="true"><span style="width:${Math.round(n.left/n.total*100)}%"></span></div>`;
  return `<div class="cs-pkg-left" aria-label="Zostało ${n.left} z ${n.total} treningów">
    <div class="cs-week-row"><span>Zostało</span><b>${n.left} z ${n.total} ${csPlural(n.total,'treningu','treningów','treningów')}</b></div>${bar}
  </div>`;
}
/** Karta pakietu na ekranie Dzisiaj: do opłacenia / aktywny (ile zostało do końca) / skończony.
 *  Bez numeru konta — szczegóły płatności klient ustala z trenerem. Przyciski drugorzędne: czerwony zostaje przy treningu. */
function csPayCardHTML(c){
  const unpaid=c&&typeof clientUnpaidPackages==='function'?clientUnpaidPackages(c.id):[];
  if(!unpaid.length){
    const act=c&&typeof clientPaidPackageForSession==='function'?clientPaidPackageForSession(c.id):null;
    if(act&&csPackageLeft(act)){
      const exp=act.expiresDate?String(act.expiresDate).slice(0,10):'';
      const end=csPackageEnding(act);
      return `<section class="cs-card cs-pay is-active${end?' is-ending':''}" aria-labelledby="cs-pay-title"${end?' data-cs-pay-ending':''}>
    <div class="cs-pay-head">${csIcon('card',22)}<h2 class="cs-card-title" id="cs-pay-title">${end?'Pakiet wkrótce się kończy':'Twój pakiet'}</h2></div>
    <p class="cs-pay-what"><b>${csEsc(act.title||'Pakiet treningów')}</b>${exp?` · ważny do ${csEsc(csDateLabel(exp).replace(/^[^,]+, /,''))}`:''}</p>
    ${csPackageLeftHTML(act)}
    ${end?`<p class="cs-card-text">${csEsc(end)} Napisz do trenera, żeby przedłużyć pakiet bez przerwy w treningach.</p>
    <div class="cs-pay-btns"><button type="button" class="cs-btn cs-btn-secondary" onclick="setClientLiveScreen('messages')">Napisz do trenera</button></div>`:''}
  </section>`;
    }
    const p=csEndedPackage(c);
    if(!p)return '';
    const used=Number(p.sessions)>0&&Number(p.sessionsUsed||0)>=Number(p.sessions);
    const why=used?'Wszystkie treningi z tego pakietu są już wykorzystane.':(p.expiresDate?'Pakiet był ważny do '+csDateLabel(String(p.expiresDate).slice(0,10))+'.':'Ten pakiet już się skończył.');
    return `<section class="cs-card cs-pay is-ended" aria-labelledby="cs-pay-title">
    <div class="cs-pay-head">${csIcon('card',22)}<h2 class="cs-card-title" id="cs-pay-title">Pakiet do opłacenia</h2></div>
    <p class="cs-pay-what"><b>${csEsc(p.title||'Pakiet treningów')}</b> się skończył.</p>
    <p class="cs-card-text">${csEsc(why)} Napisz do trenera, żeby ustalić kolejny pakiet.</p>
    <div class="cs-pay-btns"><button type="button" class="cs-btn cs-btn-secondary" onclick="setClientLiveScreen('messages')">Napisz do trenera</button></div>
  </section>`;
  }
  // Opłacony pakiet w użyciu i pakiety czekające na wpłatę to dwie różne rzeczy — pokazujemy je osobno.
  const seller=typeof paySeller==='function'?(paySeller()||{}):{};
  const cur=!seller.currency||/^pln$/i.test(seller.currency)?'zł':seller.currency;
  const money=v=>{const n=Number(v||0);return n?n.toLocaleString('pl-PL')+' '+cur:'';};
  const act=typeof clientPaidPackageForSession==='function'?clientPaidPackageForSession(c.id):null;
  const actHTML=act&&csPackageLeft(act)?`<div class="cs-pay-part" data-cs-pay-active>
      <p class="cs-pay-label">Opłacony pakiet w użyciu</p>
      <p class="cs-pay-what"><b>${csEsc(act.title||'Pakiet treningów')}</b></p>
      ${csPackageLeftHTML(act)}
    </div>`:'';
  const list=unpaid.slice().sort((a,b)=>(b.paymentRequestedAt?1:0)-(a.paymentRequestedAt?1:0));
  const total=list.reduce((t,p)=>t+Number(p.price||0),0);
  const sessions=p=>Number(p.sessions)>0?Number(p.sessions)+' '+csPlural(Number(p.sessions),'trening','treningi','treningów'):'';
  const rows=list.map(p=>`<li class="cs-pay-row" data-cs-pay-unpaid="${csEsc(p.id)}">
      <span class="cs-pay-row-main"><b>${csEsc(p.title||'Pakiet treningów')}</b><span>${csEsc([sessions(p),money(p.price),'nieopłacony'].filter(Boolean).join(' · '))}</span></span>
      ${typeof clientNotifyPaid==='function'?`<button type="button" class="cs-btn cs-btn-secondary cs-pay-paid" data-cs-paid="${csEsc(p.id)}">Zapłaciłem</button>`:''}
    </li>`).join('');
  const head=list.length>1?`Do opłacenia: ${list.length} ${csPlural(list.length,'pakiet','pakiety','pakietów')}${total?' · razem '+money(total):''}`:'Pakiet czeka na opłacenie';
  return `<section class="cs-card cs-pay" aria-labelledby="cs-pay-title">
    <div class="cs-pay-head">${csIcon('card',22)}<h2 class="cs-card-title" id="cs-pay-title">${act?'Twoje pakiety':'Pakiet do opłacenia'}</h2></div>
    ${actHTML}
    <div class="cs-pay-part is-due" data-cs-pay-due>
      <p class="cs-pay-label">${csEsc(head)}</p>
      <ul class="cs-pay-list">${rows}</ul>
      <p class="cs-pay-note">Po wpłacie kliknij „Zapłaciłem” — trener oznaczy pakiet jako opłacony po sprawdzeniu.</p>
    </div>
  </section>`;
}
/** Potwierdzenie przed zgłoszeniem wpłaty (żeby nie kliknąć przypadkiem w trakcie treningu). */
function csConfirmPaid(pkgId){
  const p=(typeof allPackages==='function'?allPackages():(window.PACKAGES||[])).find(x=>x&&x.id===pkgId);
  if(!p||document.getElementById('cs-paid-confirm'))return;
  const price=Number(p.price||0);
  document.body.insertAdjacentHTML('beforeend',`<div class="pv-gate" id="cs-paid-confirm" role="alertdialog" aria-modal="true" aria-labelledby="cs-paid-h" aria-describedby="cs-paid-d">
    <div class="pv-gate-card">
      <h2 id="cs-paid-h">Czy na pewno chcesz zgłosić opłacenie pakietu?</h2>
      <p id="cs-paid-d"><b>${csEsc(p.title||'Pakiet treningów')}</b>${price?' · '+csEsc(price.toLocaleString('pl-PL'))+' zł':''}. Trener dostanie wiadomość i oznaczy pakiet jako opłacony po sprawdzeniu wpłaty.</p>
      <button type="button" class="cs-btn cs-btn-primary" data-cs-paid-ok="${csEsc(p.id)}">Potwierdź</button>
      <button type="button" class="cs-btn cs-btn-secondary" data-cs-paid-cancel>Anuluj</button>
    </div></div>`);
  setTimeout(()=>{const b=document.querySelector('#cs-paid-confirm [data-cs-paid-cancel]');if(b)b.focus();},0);
}
function csConfirmPaidClose(){const el=document.getElementById('cs-paid-confirm');if(el)el.remove();}
document.addEventListener('click',e=>{
  const t=e.target&&e.target.closest?e.target.closest('[data-cs-paid],[data-cs-paid-ok],[data-cs-paid-cancel]'):null;if(!t)return;
  if(t.hasAttribute('data-cs-paid'))csConfirmPaid(t.getAttribute('data-cs-paid'));
  else if(t.hasAttribute('data-cs-paid-ok')){const id=t.getAttribute('data-cs-paid-ok');csConfirmPaidClose();if(typeof clientNotifyPaid==='function')clientNotifyPaid(id);}
  else csConfirmPaidClose();
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.getElementById('cs-paid-confirm'))csConfirmPaidClose();});
window.csConfirmPaid=csConfirmPaid;
window.csPayCardHTML=csPayCardHTML;

/** Pasek „Brak internetu”: klient wie, że wyniki czekają na telefonie i nie są stracone. */
function csSyncOfflineBar(){
  const bar=document.getElementById('clive-offline');if(!bar)return;
  const off=typeof navigator!=='undefined'&&navigator.onLine===false;
  bar.hidden=!off;
  document.body&&document.body.classList.toggle('cs-is-offline',off);
}
if(typeof window!=='undefined'&&window.addEventListener){
  window.addEventListener('online',csSyncOfflineBar);
  window.addEventListener('offline',csSyncOfflineBar);
  if(typeof document!=='undefined'&&document.readyState!=='loading')csSyncOfflineBar();
  else if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',csSyncOfflineBar);
}
window.csSyncOfflineBar=csSyncOfflineBar;

/** Zakładka „Trening”: gdy jest trening na dziś, przycisk w pasku od razu go otwiera. */
function csTrainEntry(){
  const c=(window.CL||[]).find(x=>x&&x.id===window._clientId)||(window.CL||[])[0];
  if(!c)return false;
  const st=csTodayState(c);
  if(st.inProgress&&st.inProgress.completeLocal)return false;
  if(st.slot.plan&&(st.inProgress||st.slot.kind==='workout')){csStart(st.slot.plan.id,st.slot.dayIdx);return true;}
  return false;
}
window.csTrainEntry=csTrainEntry;
function csTrainScreenHTML(c){
  const st=csTodayState(c);
  return `<div class="cs-screen"><h1 class="cs-h1 cs-h1-page">Trening</h1>${csTodayCardHTML(c,st)}
    ${st.slot.plan?`<button type="button" class="cs-link" onclick="setClientLiveScreen('plan')">Zobacz plan na ten tydzień ${csIcon('chevron',18)}</button>`:''}</div>`;
}
window.csTrainScreenHTML=csTrainScreenHTML;

/* ---------------- Plan ---------------- */
function csPlanRows(c,plan){
  const rows=csPlanRowsBase(c,plan);
  // Zaczęty trening: „W toku” przy pierwszym zaplanowanym wierszu z tym dniem planu.
  const seen=new Set();
  rows.forEach(r=>{
    if(r.status!=='planned'||r.dayIdx==null||seen.has(r.dayIdx))return;
    seen.add(r.dayIdx);const ip=csInProgress(plan.id,r.dayIdx);if(ip)r.inProgress=ip;
  });
  return rows;
}
function csPlanRowsBase(c,plan){
  const today=csToday(),mon=csMonday(today);
  // Trening zrobiony bez sieci jest „Zrobiony” od razu, zanim wyśle się do trenera (Piotr 28.12).
  const done=csDoneSessions(c).concat(csPendingDoneList(c));
  const train=typeof planTrainingDayIdxs==='function'?planTrainingDayIdxs(plan):[];
  const slot=typeof capTodaySlot==='function'?capTodaySlot(c):{};
  const startIdx=typeof suggestedPlanDayIdx==='function'?suggestedPlanDayIdx(c.id,plan):(train[0]||0);
  let pos=Math.max(0,train.indexOf(slot.kind==='workout'?slot.dayIdx:startIdx));
  // Dzisiejszy trening zrobiony: rotacja idzie dalej OD NIEGO, a nie od dnia przypisanego do dzisiaj (inaczej w dniu treningu
  // środa pokazywała znów Dzień 1).
  const last=done.filter(s=>s.date===today&&s.planId===plan.id&&s.dayIdx!=null&&train.includes(Number(s.dayIdx)))
    .sort((a,b)=>(b.createdAt||'').localeCompare(a.createdAt||''))[0];
  if(last)pos=train.indexOf(Number(last.dayIdx))+1;
  // Kolejne dni: najpierw to, co „Dzisiaj” pokaże w danym dniu (kalendarz / dzień tygodnia z planu), dopiero potem rotacja.
  const takeNext=d=>{
    if(!train.length)return null;
    const fixed=typeof planDayIdxForDate==='function'?planDayIdxForDate(c.id,plan,d):null;
    if(fixed!=null&&train.includes(fixed)){pos=train.indexOf(fixed)+1;return fixed;}
    const idx=train[pos%train.length];pos++;return idx;
  };
  const wds=typeof clientPreferredWeekdays==='function'?clientPreferredWeekdays(c):null;
  const rows=[];
  if(wds&&wds.length){
    const dates=new Set();
    for(let i=0;i<7;i++){const d=csAddDays(mon,i);if(wds.includes(csDow(d)))dates.add(d);}
    done.filter(s=>s.date>=mon&&s.date<=csAddDays(mon,6)).forEach(s=>dates.add(s.date));
    const planStart=String(plan.startDate||plan.createdAt||'').slice(0,10);
    [...dates].sort().forEach(d=>{
      const ofDay=done.filter(s=>s.date===d).sort((a,b)=>(b.createdAt||'').localeCompare(a.createdAt||''));
      const when=d===today?'Dzisiaj':csDateLabel(d);
      if(ofDay.length){
        // Dwa RÓŻNE treningi jednego dnia = dwa wiersze; ten sam zapisany dwa razy (ponowne wysłanie, Live + aplikacja) = jeden.
        const byIdx=new Map();
        ofDay.forEach(s=>{if(s.planId===plan.id&&s.dayIdx!=null&&plan.days[Number(s.dayIdx)]&&!byIdx.has(Number(s.dayIdx)))byIdx.set(Number(s.dayIdx),s);});
        (byIdx.size?[...byIdx.values()].reverse():[ofDay[0]]).forEach(sess=>{
          const idx=sess.dayIdx!=null?Number(sess.dayIdx):null;
          const day=idx!=null&&sess.planId===plan.id?plan.days[idx]:null;
          rows.push({date:d,when,status:'done',dayIdx:idx,sessionId:sess.pending?undefined:sess.id,title:day?csDayTitle(day,idx).title:(sess.dayName||sess.type||'Trening')});
        });
      }else if(d<today){
        if(planStart&&d<planStart)return;
        rows.push({date:d,when,status:'skipped',dayIdx:null,title:'Trening'});
      }else{
        const idx=d===today&&slot.kind==='workout'?slot.dayIdx:takeNext(d);
        if(d===today&&slot.kind==='workout')pos=Math.max(0,train.indexOf(idx))+1;
        rows.push({date:d,when,status:'planned',today:d===today,dayIdx:idx,title:idx!=null?csDayTitle(plan.days[idx],idx).title:'Trening'});
      }
    });
    return rows;
  }
  train.forEach(idx=>{
    const sess=done.filter(s=>s.planId===plan.id&&Number(s.dayIdx)===idx&&s.date>=mon&&s.date<=today)[0];
    const isNext=!sess&&slot.kind==='workout'&&slot.dayIdx===idx;
    rows.push({date:null,when:sess?csDateLabel(sess.date):(isNext?'Dzisiaj':'Do zrobienia w tym tygodniu'),status:sess?'done':'planned',today:isNext,dayIdx:idx,sessionId:sess&&!sess.pending?sess.id:undefined,title:csDayTitle(plan.days[idx],idx).title});
  });
  return rows;
}
const CS_IN_PROGRESS=['w toku','is-planned'];
const CS_STATUS={done:['wykonany','is-done'],planned:['zaplanowany','is-planned'],skipped:['nie udało się','is-skipped']};
function csOpenPlanRow(i){
  const c=(window.CL||[]).find(x=>x&&x.id===window._clientId)||(window.CL||[])[0];
  const plan=c&&typeof capClientPlan==='function'?capClientPlan(c):null;
  const row=plan?csPlanRows(c,plan)[i]:null;
  if(!row)return;
  if(row.status==='done'&&row.sessionId&&typeof clientOpenSession==='function'){clientOpenSession(row.sessionId);return;}
  window._csPlanOpen={planId:plan.id,dayIdx:row.dayIdx,status:row.status,when:row.when,today:!!row.today};
  setClientLiveScreen('plan');
}
function csClosePlanRow(){window._csPlanOpen=null;setClientLiveScreen('plan');}
window.csOpenPlanRow=csOpenPlanRow;window.csClosePlanRow=csClosePlanRow;

function csExerciseMeta(raw){
  const p=typeof parsePlanExercise==='function'?parsePlanExercise(raw):raw||{};
  const unit=typeof exLoadUnit==='function'?exLoadUnit(p):'kg';
  const suf=typeof loadUnitSuffix==='function'?loadUnitSuffix(unit):'kg';
  const parts=[];
  if(p.sets&&p.reps)parts.push(p.sets+' × '+p.reps);
  else if(p.sets)parts.push(p.sets+' serie');
  if(p.kg)parts.push(p.kg+' '+suf);
  return {name:p.name||'Ćwiczenie',meta:parts.join(' · ')};
}
function csPlanDetailHTML(c,plan,open){
  const day=open.dayIdx!=null?(plan.days||[])[open.dayIdx]:null;
  const back=`<button type="button" class="cs-back" onclick="csClosePlanRow()">${csIcon('back',18)}Mój plan</button>`;
  if(!day)return `<div class="cs-screen">${back}<h1 class="cs-h1 cs-h1-page">Trening</h1><p class="cs-lead">Ten trening nie jest już w planie.</p></div>`;
  const t=csDayTitle(day,open.dayIdx);
  const ip=open.status==='planned'?csInProgress(plan.id,open.dayIdx):null;
  const st=ip?CS_IN_PROGRESS:CS_STATUS[open.status]||CS_STATUS.planned;
  const rows=(day.exercises||[]).map((raw,i)=>{const e=csExerciseMeta(raw);return `<li class="cs-ex-row"><span class="cs-ex-n">${i+1}</span><span class="cs-li-name">${csEsc(e.name)}</span><span class="cs-ex-meta">${csEsc(e.meta)}</span></li>`;}).join('');
  const start=open.status==='planned'?`<button type="button" class="cs-btn ${open.today||ip?'cs-btn-primary':'cs-btn-secondary'}" onclick="csStart('${csEsc(plan.id)}',${Number(open.dayIdx)})">${ip?CS_PLAY_ICON+'Kontynuuj trening':open.today?CS_PLAY_ICON+'Rozpocznij trening':'Rozpocznij ten trening'}</button>`:'';
  return `<div class="cs-screen">${back}
    <header class="cs-hello"><h1 class="cs-h1 cs-h1-page">${csEsc(t.title)}</h1><p class="cs-lead">${csEsc(open.when||'')} · ${st[0]} · ok. ${csDurationMin(day)} min</p></header>
    <ol class="cs-list">${rows}</ol>${start}</div>`;
}
function csPlanHTML(c){
  const plan=typeof capClientPlan==='function'?capClientPlan(c):null;
  if(!plan)return `<div class="cs-screen"><h1 class="cs-h1 cs-h1-page">Mój plan</h1><section class="cs-card"><h2 class="cs-card-title">Plan w przygotowaniu</h2><p class="cs-card-text">Gdy trener przypisze Ci plan, zobaczysz tu treningi na ten tydzień.</p><button type="button" class="cs-btn cs-btn-secondary" onclick="${csTrainerAction()}">Napisz do trenera</button></section></div>`;
  const open=window._csPlanOpen;
  if(open&&open.planId===plan.id)return csPlanDetailHTML(c,plan,open);
  const rows=csPlanRows(c,plan);
  const list=rows.map((r,i)=>{
    const st=r.inProgress?CS_IN_PROGRESS:CS_STATUS[r.status]||CS_STATUS.planned;
    const inner=`<span class="cs-row-main"><span class="cs-row-title">${csEsc(r.title)}</span><span class="cs-row-sub">${csEsc(r.when)}</span></span><span class="cs-pill ${st[1]}">${r.today&&r.status==='planned'&&!r.inProgress?'dzisiaj':st[0]}</span>`;
    return r.status==='skipped'
      ?`<li><div class="cs-row is-static">${inner}<span class="cs-row-chev"></span></div></li>`
      :`<li><button type="button" class="cs-row${r.today?' is-today':''}" onclick="csOpenPlanRow(${i})">${inner}<span class="cs-row-chev">${csIcon('chevron',18)}</span></button></li>`;
  }).join('');
  return `<div class="cs-screen"><h1 class="cs-h1 cs-h1-page">Mój plan</h1>
    <div class="cs-eyebrow">TEN TYDZIEŃ</div>
    <ul class="cs-rows">${list||'<li class="cs-lead">Brak treningów w tym tygodniu.</li>'}</ul>
    ${csMissedPlanHTML(c)}
    <p class="cs-foot">${csEsc(plan.name||'Plan treningowy')}</p></div>`;
}
window.csPlanHTML=csPlanHTML;

/* ---------------- Postępy ---------------- */
function csWeeksInRow(c){
  const dates=new Set(csDoneDays(c));
  const has=mon=>{for(let i=0;i<7;i++)if(dates.has(csAddDays(mon,i)))return true;return false;};
  let mon=csMonday(csToday()),n=0,guard=0;
  if(!has(mon))mon=csAddDays(mon,-7);
  // Tydzień w całości na przerwie (urlop, choroba) nie przerywa serii — po prostu go pomijamy.
  while(guard++<156&&n<104){if(has(mon))n++;else if(!csBreakWeek(c,mon))break;mon=csAddDays(mon,-7);}
  return n;
}
function csMotivation(c,extraToday){
  const plan=typeof capClientPlan==='function'?capClientPlan(c):null;
  const target=csWeekTarget(c,plan);
  // Bieżący trening może być już zapisany (cwAutoComplete) — dzisiejszego dnia nie liczymy drugi raz.
  const n=csWeekDone(c)+(extraToday&&!csDoneDays(c).includes(csToday())?1:0);
  if(n<=0)return 'Nowy tydzień — zacznij od pierwszego treningu. Każdy się liczy.';
  const ord=CS_ORD[n-1];
  if(target&&n>=target)return `Świetnie — to Twój ${ord||n+'.'} trening w tym tygodniu. Plan tygodnia wykonany.`;
  if(extraToday)return `Świetnie — to Twój ${ord||n+'.'} trening w tym tygodniu.`+(target?` Jeszcze ${target-n} i tydzień zamknięty.`:'');
  return `Dobra robota — ${n} ${csPlural(n,'trening','treningi','treningów')} za Tobą w tym tygodniu.`+(target?` Jeszcze ${target-n} i tydzień zamknięty.`:'');
}
window.csMotivation=csMotivation;
function csBodyWeightOn(){const vs=(window.SETTINGS&&window.SETTINGS.clientApp&&window.SETTINGS.clientApp.visibleSections)||{};return vs.bodyWeight===true;}
function csBodyWeight(c){
  const list=(window.METRIC_ENTRIES||[]).filter(e=>e&&e.clientId===c.id&&e.groupId==='mg1'&&e.values&&e.values.m1!=null&&e.values.m1!=='')
    .map(e=>({date:e.date||'',v:parseFloat(String(e.values.m1).replace(',','.'))})).filter(e=>Number.isFinite(e.v)).sort((a,b)=>a.date.localeCompare(b.date));
  if(!list.length)return null;
  const last=list[list.length-1],first=list[0];
  return {value:last.v,delta:list.length>1?Math.round((last.v-first.v)*10)/10:null};
}
function csFmtNum(v){return String(v).replace('.',',');}
/* ── Etap 3 modernizacji: Postępy pokazują zmianę siły (prawdziwe dane z zapisanych treningów, bez przykładów). ── */
function csKgNum(v){const n=Number.parseFloat(String(v==null?'':v).replace(',','.'));return Number.isFinite(n)?n:0;}
/** Najcięższa seria ćwiczenia w każdym treningu: {nazwa: [{date,kg,reps}]} (rosnąco po dacie, tylko kg, bez rozgrzewki). */
function csStrengthSeries(c){
  const out={};
  csDoneSessions(c).slice().sort((a,b)=>String(a.date).localeCompare(String(b.date))).forEach(s=>{
    (s.exercises||[]).forEach(ex=>{
      if(!ex||ex.skipped||!ex.name)return;
      if(ex.loadUnit&&ex.loadUnit!=='kg')return;
      let best=null;
      (ex.sets||[]).forEach(x=>{if(!x||x.kind==='warmup')return;if(x.done===false)return;const kg=csKgNum(x.kg),reps=csKgNum(x.reps);if(kg<=0||reps<=0)return;if(!best||kg>best.kg||(kg===best.kg&&reps>best.reps))best={kg,reps};});
      if(!best)return;
      const name=csShortName(ex.name);
      (out[name]=out[name]||[]).push({date:String(s.date).slice(0,10),kg:best.kg,reps:best.reps});
    });
  });
  return out;
}
/** Ćwiczenie do wykresu: najczęściej robione (min. 2 treningi), przy remisie to z największym wzrostem. */
function csStrengthPick(series){
  const list=Object.keys(series).map(n=>({name:n,pts:series[n]})).filter(x=>x.pts.length>=2);
  list.sort((a,b)=>b.pts.length-a.pts.length||((b.pts[b.pts.length-1].kg-b.pts[0].kg)-(a.pts[a.pts.length-1].kg-a.pts[0].kg)));
  return list[0]||null;
}
function csDateShort(ymd){const p=String(ymd).split('-');return p.length===3?(+p[2])+'.'+p[1]:ymd;}
function csStrengthChartSVG(pts){
  const P=pts.slice(-8),W=320,H=150,L=34,R=12,T=14,B=26;
  const vals=P.map(p=>p.kg);let lo=Math.min(...vals),hi=Math.max(...vals);
  if(hi===lo){lo=Math.max(0,lo-5);hi=hi+5;}
  const pad=(hi-lo)*0.15;lo=Math.max(0,lo-pad);hi=hi+pad;
  const x=i=>L+(P.length===1?0:i*(W-L-R)/(P.length-1)),y=v=>T+(H-T-B)*(1-(v-lo)/(hi-lo));
  const line=P.map((p,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(p.kg).toFixed(1)).join(' ');
  const area=line+` L${x(P.length-1).toFixed(1)} ${H-B} L${x(0).toFixed(1)} ${H-B} Z`;
  const ticks=[hi,(hi+lo)/2,lo].map(v=>`<line x1="${L}" x2="${W-R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="cs-ch-grid"/><text x="${L-6}" y="${(y(v)+4).toFixed(1)}" text-anchor="end" class="cs-ch-ax">${csEsc(csFmtNum(Math.round(v)))}</text>`).join('');
  const dots=P.map((p,i)=>`<circle cx="${x(i).toFixed(1)}" cy="${y(p.kg).toFixed(1)}" r="${i===P.length-1?5:3.5}" class="${i===P.length-1?'cs-ch-dot is-last':'cs-ch-dot'}"/>`).join('');
  const labels=P.map((p,i)=>(i===0||i===P.length-1||P.length<=5)?`<text x="${x(i).toFixed(1)}" y="${H-8}" text-anchor="${i===0?'start':i===P.length-1?'end':'middle'}" class="cs-ch-ax">${csEsc(csDateShort(p.date))}</text>`:'').join('');
  return `<svg class="cs-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${csEsc('Ciężar w kolejnych treningach: '+P.map(p=>csDateShort(p.date)+' '+csFmtNum(p.kg)+' kg').join(', '))}">${ticks}<path d="${area}" class="cs-ch-area"/><path d="${line}" class="cs-ch-line"/>${dots}${labels}</svg>`;
}
function csStrengthHTML(c){
  const series=csStrengthSeries(c);
  const pick=csStrengthPick(series);
  const names=Object.keys(series);
  if(!names.length)return `<section class="cs-stat" data-cs-strength><span class="cs-stat-label">Postęp siłowy</span><span class="cs-stat-sub">Po 2 treningach z tym samym ćwiczeniem zobaczysz tu, jak rośnie Twój ciężar.</span></section>`;
  let chart='';
  if(pick){
    const a=pick.pts[0],z=pick.pts[pick.pts.length-1],d=z.kg-a.kg;
    const msg=d>0?`+${csFmtNum(d)} kg od ${csDateShort(a.date)}`:d===0?(z.reps>a.reps?`+${z.reps-a.reps} powt. przy ${csFmtNum(z.kg)} kg`:'Ciężar stabilny — dobra baza do kolejnego kroku'):'Lżej niż na początku — trener dobierze ciężar';
    chart=`<section class="cs-stat cs-strength" data-cs-strength>
      <span class="cs-stat-label">Postęp siłowy</span>
      <b class="cs-strength-name">${csEsc(pick.name)}</b>
      <span class="cs-stat-value">${csEsc(csFmtNum(a.kg))} → ${csEsc(csFmtNum(z.kg))} kg</span>
      <span class="cs-stat-sub${d>0?' is-up':''}" data-cs-strength-delta>${csEsc(msg)}</span>
      ${csStrengthChartSVG(pick.pts)}
    </section>`;
  }
  // Rekordy: najcięższa seria w 3 najczęściej robionych ćwiczeniach.
  const recs=names.map(n=>{const pts=series[n];let b=pts[0];pts.forEach(p=>{if(p.kg>b.kg||(p.kg===b.kg&&p.reps>b.reps))b=p;});return{name:n,n:pts.length,best:b};}).sort((a,b)=>b.n-a.n||b.best.kg-a.best.kg).slice(0,3);
  const recHTML=`<section class="cs-stat cs-records" data-cs-records><span class="cs-stat-label">Twoje rekordy</span><ul>${recs.map(r=>`<li><span>${csEsc(r.name)}</span><b>${csEsc(csFmtNum(r.best.kg))} kg × ${csEsc(String(r.best.reps))}</b></li>`).join('')}</ul></section>`;
  return chart+recHTML;
}
window.csStrengthSeries=csStrengthSeries;window.csStrengthPick=csStrengthPick;window.csStrengthHTML=csStrengthHTML;
function csProgressHTML(c){
  if(typeof cpgProgressHTML==='function')return cpgProgressHTML(c); // Postępy 2.0 (client-progress.js)
  const now=new Date(),monthKey=csToday().slice(0,7);
  const monthN=csDoneDays(c).filter(d=>d.slice(0,7)===monthKey).length;
  const weeks=csWeeksInRow(c);
  let weight='';
  if(csBodyWeightOn()){
    const w=csBodyWeight(c);
    weight=w?`<section class="cs-stat"><span class="cs-stat-label">Masa ciała</span><span class="cs-stat-value">${csFmtNum(w.value)} kg</span>${w.delta!=null&&w.delta!==0?`<span class="cs-stat-sub">${w.delta<0?'−':'+'}${csFmtNum(Math.abs(w.delta))} kg od pierwszego pomiaru</span>`:''}</section>`
      :`<section class="cs-stat"><span class="cs-stat-label">Masa ciała</span><span class="cs-stat-value">—</span><span class="cs-stat-sub">Trener doda pomiar na treningu.</span></section>`;
  }
  return `<div class="cs-screen"><h1 class="cs-h1 cs-h1-page">Postępy</h1>
    <p class="cs-motivation">${csEsc(csMotivation(c))}</p>
    <div class="cs-stat-pair"><section class="cs-stat"><span class="cs-stat-label">Treningi w ${CS_MONTHS_LOC[now.getMonth()]}</span><span class="cs-stat-value">${monthN}</span></section>
    <section class="cs-stat"><span class="cs-stat-label">Regularność</span><span class="cs-stat-value">${weeks} ${csPlural(weeks,'tydzień','tygodnie','tygodni')}</span><span class="cs-stat-sub">${weeks?'z rzędu z treningiem':'Pierwszy trening zaczyna serię.'}</span></section></div>
    ${weight}
    ${csStrengthHTML(c)}
    <button type="button" class="cs-link" onclick="csProgressFull(true)">Więcej statystyk ${csIcon('chevron',18)}</button></div>`;
}
function csProgressFull(on){window._csProgressFull=!!on;setClientLiveScreen('progress');}
window.csProgressHTML=csProgressHTML;window.csProgressFull=csProgressFull;

/* ---------------- Kontakt ---------------- */
function csWebsiteHref(url){const u=String(url||'').trim();if(!u)return '';return /^https?:\/\//i.test(u)?u:'https://'+u;}
function csContactHTML(c){
  const S=window.SETTINGS||{};
  const k=S.contact||{};
  const name=k.name||(S.company&&S.company.name)||(S.profile&&S.profile.name)||'Twój trener';
  const phone=String(k.phone||'').trim();
  const tel=phone.replace(/[^\d+]/g,'');
  const address=String(k.address||'').trim();
  const web=csWebsiteHref(k.website);
  const chat=csChatVisible();
  const write=chat?`<button type="button" class="cs-btn cs-btn-primary" onclick="setClientLiveScreen('messages')">${csIcon('chat',20)}Napisz do trenera</button>`
    :(tel?`<a class="cs-btn cs-btn-primary" href="tel:${csEsc(tel)}">${csIcon('contact',20)}Zadzwoń do trenera</a>`:'');
  const book=chat?`<button type="button" class="cs-btn cs-btn-secondary" onclick="csBookTraining()">${csIcon('calendar',20)}Umów trening</button>`
    :(tel?`<a class="cs-btn cs-btn-secondary" href="tel:${csEsc(tel)}">${csIcon('calendar',20)}Umów trening</a>`:'');
  const row=(label,val)=>`<div class="cs-kv"><span>${label}</span>${val}</div>`;
  return `<div class="cs-screen"><h1 class="cs-h1 cs-h1-page">Kontakt</h1>
    <div class="cs-stack">${write}${book}</div>
    <section class="cs-card cs-card-flat"><h2 class="cs-card-title cs-card-title-sm">${csEsc(name)}</h2>
      ${address?row('Adres',`<b>${csEsc(address)}</b>`):''}
      ${phone?row('Telefon',`<a href="tel:${csEsc(tel)}">${csEsc(phone)}</a>`):''}
      ${web?row('Strona',`<a href="${csEsc(web)}" target="_blank" rel="noopener noreferrer">${csEsc(String(k.website).replace(/^https?:\/\//i,'').replace(/\/$/,''))}</a>`):''}
      ${!address&&!phone&&!web?'<p class="cs-card-text">Trener nie dodał jeszcze danych kontaktowych.</p>':''}
    </section>
    ${address?`<a class="cs-link" href="https://www.google.com/maps/dir/?api=1&amp;destination=${encodeURIComponent(address)}" target="_blank" rel="noopener noreferrer">${csIcon('pin',18)}Mapa i dojazd</a>`:''}
  </div>`;
}
/** Ekran „Trener” (dolny pasek): czat z ostatnią wiadomością trenera, kontakt i pozostałe obszary (dawne „Więcej”),
 *  na dole „Wyloguj”. Jedna główna akcja: otwarcie czatu (bez czatu: kontakt). */
function csTrainerHubHTML(c){
  const S=window.SETTINGS||{};
  const k=S.contact||{};
  const name=(typeof getTrainerName==='function'?getTrainerName(''):'')||k.name||(S.profile&&S.profile.name)||'Twój trener';
  const chat=csChatVisible();
  const msgs=(((typeof MSGS!=='undefined'?MSGS:window.MSGS)||{})[c&&c.id]||[]).filter(m=>m&&m.out===true).sort((a,b)=>String(a.createdAt||'').localeCompare(String(b.createdAt||'')));
  const last=msgs[msgs.length-1];
  const unread=!!(c&&typeof clientHasUnreadFromTrainer==='function'&&clientHasUnreadFromTrainer(c.id));
  const txt=last?(typeof msgDisplayText==='function'?msgDisplayText(last):String(last.text||'')):'';
  const short=txt.length>140?txt.slice(0,137).trim()+'…':txt;
  const when=last&&last.createdAt?new Date(last.createdAt).toLocaleDateString('pl-PL',{day:'numeric',month:'long'}):'';
  const chatCard=chat?`<section class="cs-card" data-cs-hub-chat>
      <div class="cs-eyebrow">${unread?'NOWA WIADOMOŚĆ':'WIADOMOŚCI'}</div>
      ${last?`<p class="cs-hub-msg">„${csEsc(short)}”</p><p class="cs-card-sub">${csEsc(name)}${when?' · '+csEsc(when):''}</p>`
        :`<p class="cs-card-text">Masz pytanie o trening, ból albo termin? Napisz — ${csEsc(name)} odpowie w aplikacji.</p>`}
      <button type="button" class="cs-btn cs-btn-primary" onclick="setClientLiveScreen('messages')">${csIcon('chat',20)}${last?'Otwórz czat':'Napisz do trenera'}</button>
    </section>`
    :`<section class="cs-card"><p class="cs-card-text">Kontakt z trenerem znajdziesz poniżej.</p></section>`;
  // Zakładka „Profil” (makieta Piotra): współpraca z trenerem + konto (dane, powiadomienia, wyloguj). Wiedza ma własną zakładkę.
  const know=window.CAP_KNOWLEDGE_SCREENS||['resources','ondemand','forum'];
  const more=(typeof capLiveMoreScreens==='function'?capLiveMoreScreens():[]).filter(x=>!know.includes(x.id));
  const byId={};more.forEach(x=>{byId[x.id]=x;});
  if(!byId.contact)byId.contact={id:'contact',label:'Kontakt'};
  const acct=CS_ACCOUNT_SCREENS.filter(id=>byId[id]);
  const coop=[...new Set(['contact'].concat(more.map(x=>x.id)))].filter(id=>!acct.includes(id));
  const sub={contact:'Telefon, adres, umówienie treningu',plan:'Wszystkie dni planu',notify:'Przypomnienia na telefon',checkin:'Krótko o samopoczuciu w tym tygodniu',profile:'Dane, pakiet i płatności',food:'Twój jadłospis od trenera'};
  const icon={contact:'contact',plan:'plan',notify:'bell',checkin:'checkin',homework:'homework',ondemand:'play',resources:'book',forum:'users',profile:'user',food:'food',shopping:'list'};
  const label={profile:'Moje dane'};
  const row=id=>{const x=byId[id];return `<li><button type="button" class="cs-row" data-cs-hub-row="${csEsc(id)}" onclick="setClientLiveScreen('${csEsc(id)}')">
      <span class="cs-hub-ico">${csIcon(icon[id]||'list',20)}</span><span class="cs-row-main"><span class="cs-row-title">${csEsc(label[id]||x.label)}</span>${sub[id]?`<span class="cs-row-sub">${csEsc(sub[id])}</span>`:''}</span><span class="cs-row-chev">${csIcon('chevron',18)}</span></button></li>`;};
  const cname=String(c&&c.name||'').trim();
  return `<div class="cs-screen cs-hub">
    <header class="cs-hello"><h1 class="cs-h1 cs-h1-page">Profil</h1><p class="cs-lead">${cname?csEsc(cname)+' · ':''}Twój trener: ${csEsc(name)}</p></header>
    ${chatCard}
    ${typeof acHubHTML==='function'?acHubHTML(c):''}
    <h2 class="cs-hub-h">Współpraca z trenerem</h2>
    <ul class="cs-rows cs-hub-rows" aria-label="Współpraca z trenerem">${coop.map(row).join('')}</ul>
    ${window._clientViewerIsTrainer?`<h2 class="cs-hub-h">Trener</h2><ul class="cs-rows cs-hub-rows" aria-label="Panel trenera"><li><button type="button" class="cs-row" id="clive-trainer-switch" onclick="switchClientAppToTrainer()"><span class="cs-hub-ico">${csIcon('expand',20)}</span><span class="cs-row-main"><span class="cs-row-title">Panel trenera</span><span class="cs-row-sub">Przejdź do zarządzania klientami</span></span><span class="cs-row-chev">${csIcon('chevron',18)}</span></button></li></ul>`:''}
    <h2 class="cs-hub-h">Konto</h2>
    <ul class="cs-rows cs-hub-rows" aria-label="Konto">${acct.map(row).join('')}
      <li><button type="button" class="cs-row cs-row-out" data-cs-logout onclick="csSignOut()"><span class="cs-hub-ico">${csIcon('logout',20)}</span><span class="cs-row-main"><span class="cs-row-title">Wyloguj się</span></span></button></li></ul>
  </div>`;
}
/** Zakładka „Wiedza”: materiały od trenera, treningi nagrane i forum (tylko te, których trener nie ukrył). */
function csKnowledgeHubHTML(c){
  const items={resources:['Materiały','Artykuły, filmy i porady od trenera','book'],ondemand:['Treningi nagrane','Programy wideo do zrobienia w domu','play'],forum:['Forum','Pytania i rozmowy z innymi klientami','users']};
  const ids=typeof capKnowledgeScreens==='function'?capKnowledgeScreens():Object.keys(items);
  return `<div class="cs-screen cs-hub cs-know">
    <header class="cs-hello"><h1 class="cs-h1 cs-h1-page">Wiedza</h1><p class="cs-lead">Wszystko, co pomaga trenować mądrzej — w jednym miejscu.</p></header>
    <ul class="cs-rows cs-hub-rows" aria-label="Wiedza">${ids.map(id=>{const x=items[id];return `<li><button type="button" class="cs-row" data-cs-know-row="${csEsc(id)}" onclick="setClientLiveScreen('${csEsc(id)}')">
      <span class="cs-hub-ico">${csIcon(x[2],20)}</span><span class="cs-row-main"><span class="cs-row-title">${csEsc(x[0])}</span><span class="cs-row-sub">${csEsc(x[1])}</span></span><span class="cs-row-chev">${csIcon('chevron',18)}</span></button></li>`;}).join('')}</ul>
  </div>`;
}
window.csKnowledgeHubHTML=csKnowledgeHubHTML;
window.csTrainerHubHTML=csTrainerHubHTML;

/* ---------- Konto w nagłówku: ikona profilu → Profil, Powiadomienia, Wyloguj się ---------- */
const CS_ACCOUNT_SCREENS=['profile','notify'];
window.CS_ACCOUNT_SCREENS=CS_ACCOUNT_SCREENS;
/** Dzwonek w nagłówku (makieta Piotra): czerwona kropka przy nowej wiadomości od trenera, dotknięcie otwiera czat. */
function csBellSync(){
  const btn=document.getElementById('clive-bell');if(!btn)return;
  const cid=window._clientId;
  const c=(window.CL||[]).find(x=>x&&x.id===cid);
  const unread=!!(c&&typeof csCoachUnread==='function'?csCoachUnread(c).length:(cid&&typeof clientHasUnreadFromTrainer==='function'&&clientHasUnreadFromTrainer(cid)));
  btn.classList.toggle('has-new',unread);
  btn.setAttribute('aria-label',unread?'Powiadomienia — nowa wiadomość od trenera':'Powiadomienia — wiadomości od trenera');
}
window.csBellSync=csBellSync;
function csAccountMenuEnsure(){
  const box=document.getElementById('clive-top-actions');
  if(box&&!document.getElementById('clive-bell')&&csChatVisible()){
    box.insertAdjacentHTML('beforeend',`<button type="button" class="cs-bell-btn" id="clive-bell" aria-label="Powiadomienia" onclick="setClientLiveScreen('messages')">${csIcon('bell',22)}<span class="cs-bell-dot" aria-hidden="true"></span></button>`);
  }
  csBellSync();
  if(!box||document.getElementById('clive-account-btn'))return;
  box.insertAdjacentHTML('beforeend',`<div class="cs-acct">
    <button type="button" class="cs-acct-btn" id="clive-account-btn" aria-label="Twoje konto" aria-haspopup="true" aria-expanded="false" aria-controls="clive-account-menu" onclick="csAccountToggle()">${csIcon('user',22)}</button>
    <div class="cs-acct-menu" id="clive-account-menu" role="menu" aria-label="Twoje konto" hidden>
      <button type="button" role="menuitem" data-cs-acct="profile">${csIcon('user',20)}<span>Profil</span></button>
      <button type="button" role="menuitem" data-cs-acct="notify">${csIcon('bell',20)}<span>Powiadomienia</span></button>
      <button type="button" role="menuitem" class="cs-acct-out" data-cs-acct="logout" data-cs-logout>${csIcon('logout',20)}<span>Wyloguj się</span></button>
    </div></div>`);
}
function csAccountToggle(open){
  const m=document.getElementById('clive-account-menu'),b=document.getElementById('clive-account-btn');if(!m||!b)return;
  const show=open==null?m.hidden:!!open;
  m.hidden=!show;b.setAttribute('aria-expanded',String(show));
  if(show){const f=m.querySelector('[role=menuitem]');if(f)f.focus();}
}
document.addEventListener('click',e=>{
  const item=e.target&&e.target.closest?e.target.closest('[data-cs-acct]'):null;
  if(item){const a=item.getAttribute('data-cs-acct');csAccountToggle(false);if(a==='logout')csSignOut();else setClientLiveScreen(a);return;}
  const m=document.getElementById('clive-account-menu');
  if(m&&!m.hidden&&!(e.target.closest&&e.target.closest('.cs-acct')))csAccountToggle(false);
});
document.addEventListener('keydown',e=>{
  const m=document.getElementById('clive-account-menu');if(!m||m.hidden)return;
  if(e.key==='Escape'){csAccountToggle(false);const b=document.getElementById('clive-account-btn');if(b)b.focus();}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){const it=[...m.querySelectorAll('[role=menuitem]')];const i=it.indexOf(document.activeElement);const n=it[(i+(e.key==='ArrowDown'?1:-1)+it.length)%it.length];if(n){n.focus();e.preventDefault();}}
});
window.csAccountMenuEnsure=csAccountMenuEnsure;window.csAccountToggle=csAccountToggle;
function csSignOut(){
  if(!confirm('Wylogować się z aplikacji? Treningi zapisane na telefonie zostaną wysłane po ponownym zalogowaniu.'))return;
  if(typeof doSignOut==='function')doSignOut();
}
window.csSignOut=csSignOut;

function csBookTraining(){
  setClientLiveScreen('messages');
  setTimeout(()=>{const el=document.getElementById('clive-chat-input');if(el&&!el.value){el.value='Cześć! Chcę umówić trening. Pasuje mi: ';el.focus();}},60);
}
window.csContactHTML=csContactHTML;window.csBookTraining=csBookTraining;

/* ---------------- Trening: jedno ćwiczenie ---------------- */
function csShortTip(text){
  const t=String(text||'').replace(/\s+/g,' ').trim();
  if(!t)return '';
  const m=t.match(/^(.{20,160}?[.!?])(\s|$)/);
  if(m)return m[1];
  return t.length>160?t.slice(0,157).replace(/\s+\S*$/,'')+'…':t;
}
/* Ekran ćwiczenia (iPhone): stały nagłówek „‹ Wróć do treningu” + „…”, przewijana treść, stały dół z jednym CTA
 * „Zapisz serię X z Y” i przyciskami „← Poprzednie / Następne →”. Swipe tylko jako skrót w pustej części ekranu.
 * Wszystkie akcje działają bez swipe; wpisane wartości zostają w stanie treningu (i w szkicu na telefonie). */
const CW_UNDO_MS=7000;
function csSetsLeft(ex){if(!ex||ex.skipped)return 0;return (ex.sets||[]).filter(x=>x&&!x.done).length;}
function csLeftText(n){return (n===1?'Została':(n%10>=2&&n%10<=4&&(n%100<12||n%100>14))?'Zostały':'Zostało')+' '+n+' '+csPlural(n,'seria','serie','serii');}
/** Pod „Seria k z n”: ile serii zostało razem z bieżącą; przy ostatniej — „Ostatnia seria”. */
function csSetsLeftLabel(n,cw){
  if(n!==1)return n>1?csLeftText(n):'';
  // Ostatnia seria: co dalej — przerwa i kolejne ćwiczenie albo koniec treningu.
  const c=cw||window._cw;
  if(c&&Array.isArray(c.exercises)){
    const open=c.exercises.filter((e,i)=>i!==c.exIdx&&e&&!e.skipped&&(e.sets||[]).some(s=>!s.done)).length;
    return open?'Ostatnia seria · po niej przerwa i kolejne ćwiczenie':'Ostatnia seria treningu';
  }
  return 'Ostatnia seria';
}
window.csSetsLeftLabel=csSetsLeftLabel;

/* Krótkie komunikaty motywujące: tylko w ważnych momentach i każdy najwyżej raz w treningu. */
function csCheer(cw,exIdx){
  if(!cw||!Array.isArray(cw.exercises))return '';
  const shown=cw.cheers=cw.cheers||{};
  cw._cheerKey='';
  const once=(key,text)=>{if(shown[key])return '';shown[key]=1;cw._cheerKey=key;return text;};
  const ex=cw.exercises[exIdx]||{};
  const total=(typeof cwConfirmedSets==='function')?cwConfirmedSets(cw):cw.exercises.flatMap(e=>e.sets||[]).filter(s=>s&&s.done).length;
  const exOpen=e=>e&&!e.skipped&&(e.sets||[]).some(s=>!s.done);
  if(!exOpen(ex)){
    const n=cw.exercises.length,left=cw.exercises.filter(exOpen).length,done=n-left;
    if(left===0)return once('all','Wszystkie ćwiczenia zrobione. Zakończ trening.');
    if(left===1)return once('ex1','Zostało ostatnie ćwiczenie. Dasz radę!');
    if(left===2)return once('ex2','Jeszcze 2 ćwiczenia do końca.');
    if(n>=4&&done*2>=n)return once('half','Połowa treningu za Tobą.');
    // Bez kamienia milowego: krótka informacja, co dalej (raz na ćwiczenie, bo to moment przejścia).
    return 'Zrobione — przejdź do kolejnego ćwiczenia.';
  }
  if(total===1)return once('first','Pierwsza seria za Tobą.');
  if(csSetsLeft(ex)===1&&(ex.sets||[]).length>=3)return once('lastset','Została ostatnia seria.');
  return '';
}
window.csCheer=csCheer;
function cwSetDirty(st){
  if(!st||st.done||!st._orig)return false;
  return ['reps','kg','rir'].some(k=>String(st[k]==null?'':st[k])!==String(st._orig[k]==null?'':st._orig[k]));
}
function cwDirtySets(cw){
  const out=[];
  ((cw&&cw.exercises)||[]).forEach((ex,ei)=>(ex.sets||[]).forEach((st,si)=>{if(cwSetDirty(st))out.push({ei,si,st});}));
  return out;
}
function cwStarted(cw){return !!(cw&&(cw.began||cw.elapsed>0||(typeof cwConfirmedSets==='function'&&cwConfirmedSets(cw)>0)));}
function cwOpenSheet(kind,extra){const cw=window._cw;if(!cw)return;cw.sheet=Object.assign({kind},extra||{});if(kind==='history')cw.histIdx=0;cwRender();
  setTimeout(()=>{const b=document.querySelector('.cs-sheet [data-cs-sheet-first]');if(b&&b.focus)try{b.focus();}catch(e){}},30);}
function cwSheetClose(){const cw=window._cw;if(!cw)return;cw.sheet=null;cwRender();}
/** Następne/poprzednie: zawsze bez swipe; przed wyjściem z niedokończonego ćwiczenia — pytanie. */
function cwNav(dir){
  const cw=window._cw;if(!cw)return;
  const ex=cw.exercises[cw.exIdx];
  if(dir<0){if(cw.exIdx>0)cwNavGo(-1);return;}
  const left=csSetsLeft(ex);
  if(left>0){cwOpenSheet('next',{left});return;}
  cwNavGo(1);
}
function cwNavGo(dir){
  const cw=window._cw;if(!cw)return;
  cw.sheet=null;cw.showTips=false;
  if(dir<0){if(typeof cwPrevEx==='function')cwPrevEx();return;}
  cwNextEx();
}
function cwNextEx(){
  const cw=window._cw;if(!cw)return;
  cw.showTips=false;cw.sheet=null;
  const ex=cw.exercises[cw.exIdx];
  // Super-seria ukończona w całości: dalej za grupą (nie do partnera, który też jest zrobiony).
  const grp=typeof ssGroupIdxs==='function'?ssGroupIdxs(cw.exercises,cw.exIdx):[];
  let next=cw.exIdx+1;
  if(grp.length>=2&&grp.every(i=>csSetsLeft(cw.exercises[i])===0)&&csSetsLeft(ex)===0&&typeof ssAdvanceIdx==='function')next=ssAdvanceIdx(cw.exercises,cw.exIdx);
  if(next>=0&&next<cw.exercises.length){if(typeof cwGoEx==='function')cwGoEx(next);return;}
  cw.phase='finish';
  if(typeof cwIncompleteSets==='function'&&cwIncompleteSets(cw)>0)cw.finishPrompt=true;
  if(typeof cwRender==='function')cwRender();
}
function cwToggleTips(){const cw=window._cw;if(!cw)return;cw.showTips=!cw.showTips;if(typeof cwRender==='function')cwRender();}
/** „‹ Wróć do treningu”: lista ćwiczeń treningu. Niezapisane wpisy → dolny panel z trzema wyborami. */
function cwBack(){
  const cw=window._cw;if(!cw)return;
  if(cwDirtySets(cw).length){cwOpenSheet('exit',{target:'overview'});return;}
  cwToOverview();
}
function cwToOverview(){
  const cw=window._cw;if(!cw)return;
  cw.sheet=null;cw.showTips=false;cw.showVideo=false;
  if(window._cwRestTimer){clearInterval(window._cwRestTimer);window._cwRestTimer=null;}
  cw.phase='overview';
  if(typeof cwWriteLocal==='function')cwWriteLocal(cw);
  cwRender();
}
function cwExitTarget(target){
  const cw=window._cw;if(!cw)return;
  cw.sheet=null;
  if(target==='close'){if(typeof cwClose==='function')cwClose(true);return;}
  cwToOverview();
}
/** „Zapisz i wyjdź”: wpisane serie (z liczbą powtórzeń) zapisują się jako wykonane, bez przerwy. */
function cwExitSave(){
  const cw=window._cw;if(!cw)return;
  const target=(cw.sheet&&cw.sheet.target)||'overview';
  let saved=0;
  cwDirtySets(cw).forEach(({st})=>{
    if(Number.parseFloat(String(st.reps||'').replace(',','.'))>0){st.done=true;saved++;}
  });
  if(saved&&typeof cwQueuePersist==='function')cwQueuePersist(cw,'in_progress');
  else if(typeof cwWriteLocal==='function')cwWriteLocal(cw);
  if(typeof notify==='function')notify(saved?('Zapisano '+saved+' '+csPlural(saved,'serię','serie','serii')):'Brak serii do zapisania');
  cwExitTarget(target);
}
/** „Wyjdź bez zapisu”: wpisane, niezapisane wartości wracają do planu. */
function cwExitDiscard(){
  const cw=window._cw;if(!cw)return;
  const target=(cw.sheet&&cw.sheet.target)||'overview';
  cwDirtySets(cw).forEach(({st})=>{['reps','kg','rir'].forEach(k=>{st[k]=st._orig[k];});delete st.rirUnknown;delete st.rirReported;});
  if(typeof cwWriteLocal==='function')cwWriteLocal(cw);
  cwExitTarget(target);
}
function cwMenu(){cwOpenSheet('menu');}
function cwEndWorkout(){
  const cw=window._cw;if(!cw)return;
  cw.sheet=null;cw.phase='finish';
  cw.finishPrompt=typeof cwIncompleteSets==='function'&&cwIncompleteSets(cw)>0;
  if(typeof cwWriteLocal==='function')cwWriteLocal(cw);
  cwRender();
}
const CS_SKIP_REASONS=['Brak czasu','Ból','Sprzęt zajęty','Inne'];
function cwSkipAsk(){cwOpenSheet('skip');}
function cwSkipPick(i){
  const cw=window._cw;if(!cw)return;
  const r=CS_SKIP_REASONS[i];if(!r)return;
  if(r==='Inne'){cw.sheet={kind:'skip',other:true};cwRender();setTimeout(()=>{const t=document.getElementById('cs-skip-other');if(t)t.focus();},30);return;}
  cw.sheet=null;
  if(typeof cwSkipEx==='function')cwSkipEx(r);
}
function cwSkipOther(){
  const cw=window._cw;if(!cw)return;
  const t=document.getElementById('cs-skip-other');
  const txt=String(t&&t.value||'').trim();
  cw.sheet=null;
  if(typeof cwSkipEx==='function')cwSkipEx(txt?'Inne: '+txt:'Inne');
}
/** Ocena zapasu (opcjonalna): ponowne dotknięcie tej samej odpowiedzi ją odznacza. Cel z planu zostaje w danych bez zmian. */
function cwSetRir(setIdx,val){
  const cw=window._cw;if(!cw)return;
  const st=(cw.exercises[cw.exIdx]||{}).sets?.[setIdx];if(!st)return;
  if(st.rirReported&&String(st.rir)===String(val)){
    if(typeof cwPatchSet==='function')cwPatchSet(setIdx,'rir',st._orig?st._orig.rir:'');
    st.rirReported=false;
  }else{
    if(typeof cwPatchSet==='function')cwPatchSet(setIdx,'rir',val);
    st.rirReported=true;
  }
  if(cw.setError&&cw.setError.field==='rir'){cw.setError=null;const e=document.getElementById('cs-set-err');if(e)e.remove();}
  const cur=st.rirReported?String(st.rir):'';
  document.querySelectorAll('.cs-rir-opts [data-rir]').forEach(b=>{const on=b.dataset.rir===cur;b.classList.toggle('is-on',on);b.setAttribute('aria-pressed',on?'true':'false');});
}
/** „Cofnij” po zapisie serii (7 s): seria znowu do zrobienia, przerwa anulowana. */
function cwUndoLastSet(){
  const cw=window._cw;if(!cw||!cw.lastSaved)return;
  const ls=cw.lastSaved;
  const st=((cw.exercises[ls.exIdx]||{}).sets||[])[ls.setIdx];
  cw.lastSaved=null;
  cw._tapLockUntil=0;cw._exStartPending=null;
  if(!st||!st.done)return;
  // Cofnięta seria: jej komunikat motywujący może pojawić się ponownie przy właściwym zapisie.
  if(ls.cheerKey&&cw.cheers)delete cw.cheers[ls.cheerKey];
  st.done=false;
  if(window._cwRestTimer){clearInterval(window._cwRestTimer);window._cwRestTimer=null;}
  cw.exIdx=ls.exIdx;cw.phase='exercise';cw.restLeft=0;
  if(typeof cwQueuePersist==='function')cwQueuePersist(cw,'in_progress');
  if(typeof notify==='function')notify('Cofnięto zapis serii');
  cwRender();
}
function cwSavedBannerHTML(cw){
  const ls=cw&&cw.lastSaved;
  if(!ls||Date.now()-ls.at>CW_UNDO_MS)return '';
  return `<div class="cs-saved" role="status" aria-live="polite" data-cs-saved="${ls.at}"><span>${csEsc(ls.label)} ${csIcon('check',18)}${ls.cheer?`<em class="cs-saved-cheer" data-cs-cheer>${csEsc(ls.cheer)}</em>`:''}</span><button type="button" class="cs-saved-undo" onclick="cwUndoLastSet()">Cofnij</button></div>`;
}
function cwScheduleSavedHide(cw){
  const ls=cw&&cw.lastSaved;if(!ls)return;
  clearTimeout(window._cwSavedTimer);
  const left=CW_UNDO_MS-(Date.now()-ls.at);
  window._cwSavedTimer=setTimeout(()=>{
    const c=window._cw;if(!c||!c.lastSaved||c.lastSaved.at!==ls.at)return;
    c.lastSaved=null;
    document.querySelectorAll('[data-cs-saved]').forEach(n=>n.remove());
  },Math.max(0,left));
}
window.cwNextEx=cwNextEx;window.cwToggleTips=cwToggleTips;window.cwNav=cwNav;window.cwNavGo=cwNavGo;window.cwBack=cwBack;
window.cwToOverview=cwToOverview;window.cwExitSave=cwExitSave;window.cwExitDiscard=cwExitDiscard;window.cwMenu=cwMenu;
window.cwEndWorkout=cwEndWorkout;window.cwSkipAsk=cwSkipAsk;window.cwSkipPick=cwSkipPick;window.cwSkipOther=cwSkipOther;
window.cwSetRir=cwSetRir;window.cwUndoLastSet=cwUndoLastSet;window.cwSheetClose=cwSheetClose;window.cwOpenSheet=cwOpenSheet;
window.cwSavedBannerHTML=cwSavedBannerHTML;window.cwScheduleSavedHide=cwScheduleSavedHide;window.cwDirtySets=cwDirtySets;window.cwStarted=cwStarted;

/* Menu „Pomoc i opcje” w treningu (Piotr 25.12): te pozycje domyślnie ukryte u klienta; włącza je trener na karcie klienta
   (client.workoutMenu = {help,voice,repeat,skip,awake,cue}; cue = pasek wskazówki na ekranie ćwiczenia; zapisuje tylko trener — pole spoza listy pól klienta w firestore.rules). */
const CS_MENU_OPTS=[['help','Mam problem — pomóż mi'],['voice','Prowadzenie głosowe'],['repeat','Powtórz, co powiedział asystent'],['skip','Pomiń ćwiczenie'],['awake','Nie wygaszaj ekranu'],['cue','Pasek pod filmem: wskazówka „W ruchu”, Powtórz, Ból'],['find','Krok „Znajdź maszynę” przed ćwiczeniem (bez wyboru: tylko początkujący)']];
function csMenuShows(key,c){
  c=c||(window.CL||[]).find(x=>x&&x.id===window._clientId)||(window.CL||[])[0];
  // „Znajdź maszynę”: dopóki trener nie wybierze sam, widzą go początkujący; średni i zaawansowani zaczynają od „Ustaw maszynę” (Piotr 26.12).
  if(key==='find'&&!(c&&c.workoutMenu&&typeof c.workoutMenu.find==='boolean'))return !(c&&['sredni','zaawansowany'].includes(String(c.level||'')));
  return !!(c&&c.workoutMenu&&c.workoutMenu[key]===true);
}
window.CS_MENU_OPTS=CS_MENU_OPTS;window.csMenuShows=csMenuShows;
/** Dolny panel (×/tło zamyka tylko panel; nic nie znika z danych). */
function csSheetHTML(cw){
  const sh=cw&&cw.sheet;if(!sh)return '';
  const ex=cw.exercises[cw.exIdx]||{};
  let title='',body='';
  if(sh.kind==='exit'){
    const n=cwDirtySets(cw).length;
    title='Masz niezapisane dane';
    body=`<p class="cs-sheet-text">${n===1?'Wpisana seria nie jest jeszcze zapisana.':'Wpisane serie ('+n+') nie są jeszcze zapisane.'}</p>
      <button type="button" class="cs-btn cs-btn-primary" data-cs-sheet-first onclick="cwExitSave()">Zapisz i wyjdź</button>
      <button type="button" class="cs-btn cs-btn-secondary" onclick="cwSheetClose()">Kontynuuj trening</button>
      <button type="button" class="cs-btn cs-btn-ghost cs-warn" onclick="cwExitDiscard()">Wyjdź bez zapisu</button>`;
  }else if(sh.kind==='next'){
    const left=sh.left||csSetsLeft(ex);
    const last=cw.exIdx>=cw.exercises.length-1;
    title=csLeftText(left)+'.';
    body=`<p class="cs-sheet-text">${last?'To ostatnie ćwiczenie. Zakończyć trening?':'Przejść do następnego ćwiczenia?'}</p>
      <button type="button" class="cs-btn cs-btn-primary" data-cs-sheet-first onclick="cwSheetClose()">Wróć do serii</button>
      <button type="button" class="cs-btn cs-btn-secondary" onclick="cwNavGo(1)">${last?'Zakończ trening':'Przejdź do następnego ćwiczenia'}</button>`;
  }else if(sh.kind==='menu'){
    title=cw.phase==='exercise'?'Pomoc i opcje':'Trening';
    const inEx=cw.phase==='exercise';
    const exDone=!ex.skipped&&(ex.sets||[]).length&&(ex.sets||[]).every(x=>x.done);
    body=`${csMenuShows('help')&&inEx&&typeof csHelpSheet==='function'?`<button type="button" class="cs-btn cs-btn-secondary" data-cs-menu-help onclick="cwOpenSheet('help')">Mam problem — pomóż mi</button>`:''}
      ${inEx?`<button type="button" class="cs-btn cs-btn-ghost" data-cs-sheet-first data-cs-menu-tech onclick="cwOpenSheet('tech')">Jak wykonać ćwiczenie — opis i film</button>`:''}
      ${typeof xpShortenAvail==='function'&&xpShortenAvail()?`<button type="button" class="cs-btn cs-btn-ghost" data-xp-shorten-open onclick="cwOpenSheet('xp-shorten')">Mam mniej czasu — skróć resztę</button>`:''}
      ${csMenuShows('voice')&&typeof pvLevelSheetBody==='function'?`<button type="button" class="cs-btn cs-btn-ghost" data-pv-level-open onclick="cwOpenSheet('pv-level')">Prowadzenie głosowe: ${csEsc(((window.PV_LEVELS||[]).find(x=>x[0]===pvLevel())||['','—'])[1])}</button>`:''}
      ${csMenuShows('repeat')&&typeof pvCanRepeat==='function'&&pvCanRepeat()?`<button type="button" class="cs-btn cs-btn-ghost" data-pv-repeat onclick="cwSheetClose();pvRepeatLast()">Powtórz, co powiedział asystent</button>`:''}
      ${inEx&&cw.exIdx>0?`<button type="button" class="cs-btn cs-btn-ghost" onclick="cwNavGo(-1)">← Poprzednie ćwiczenie</button>`:''}
      ${inEx&&csSwapOptions(cw,ex).list.length?`<button type="button" class="cs-btn cs-btn-ghost" onclick="cwOpenSheet('swap')">Zamień ćwiczenie (np. sprzęt zajęty)</button>`:''}
      ${csMenuShows('skip')&&inEx&&!exDone&&!ex.skipped?`<button type="button" class="cs-btn cs-btn-ghost" data-cs-skip onclick="cwSkipAsk()">Pomiń ćwiczenie…</button>`:''}
      ${typeof cvOpen==='function'?`<button type="button" class="cs-btn cs-btn-ghost" data-cv-open onclick="cvOpen()">🎥 Wyślij film trenerowi</button>`:''}
      ${csMenuShows('awake')&&csAwakeSupported()?`<button type="button" class="cs-btn cs-btn-ghost" data-cs-awake aria-pressed="${csAwakeOn()?'true':'false'}" onclick="csAwakeToggle()">${csAwakeLabel(csAwakeOn())}</button>`:''}
      <button type="button" class="cs-btn cs-btn-ghost" onclick="cwSheetClose();cwToOverview()">Lista ćwiczeń</button>
      <button type="button" class="cs-btn cs-btn-ghost cs-warn" onclick="cwSheetClose();cwReportProblem()">Zgłoś ból lub problem</button>
      <button type="button" class="cs-btn cs-btn-ghost cs-warn" onclick="cwEndWorkout()">Zakończ trening</button>`;
  }else if(sh.kind==='swap'){
    title='Zamień ćwiczenie';
    const so=csSwapOptions(cw,ex);
    body=`<p class="cs-sheet-text">${so.source==='base'?'Trener nie wpisał zamienników, więc proponujemy ćwiczenia z Bazy Progress z tym samym ruchem. Trener zobaczy zamianę w podsumowaniu. Ciężar zacznij lżej i popraw po pierwszej serii.':'Warianty, które trener zatwierdził dla tego ćwiczenia. Serie i ciężar dopasujemy do wybranego.'}</p>
      ${so.list.length?so.list.map((a,i)=>{
        // Każda propozycja: miniatura ćwiczenia + ciężar z WŁASNEJ historii zamiennika (bez przenoszenia ciężaru z oryginału).
        const th=typeof exThumbUrl==='function'?exThumbUrl({name:a}):'';
        const back=ex.plannedName&&a===ex.plannedName;
        const last=!back&&typeof lastLoadForExercise==='function'?lastLoadForExercise(window._clientId,a):null;
        const sub=back?'z planu':(last&&last.kg?'ostatnio '+csNum(last.kg)+' kg':'pierwszy raz — dobierzesz ciężar');
        return `<button type="button" class="cs-btn cs-btn-ghost cs-swap-opt" data-cs-swap-opt${i===0?' data-cs-sheet-first':''} onclick='cwSheetClose();cwSwapEx(${JSON.stringify(a).replace(/'/g,'&#39;')})'>${th?`<img class="cs-swap-th" src="${csEsc(th)}" alt="" loading="lazy" onerror="this.remove()">`:''}<span class="cs-swap-t"><b>${csEsc(a)}</b><small>${csEsc(sub)}</small></span></button>`;
      }).join(''):`<p class="cs-sheet-text" data-cs-swap-none>Trener nie ustawił zamiennika dla tego ćwiczenia. Napisz do trenera${csMenuShows('skip')?' albo pomiń ćwiczenie':''}.</p>`}
      <button type="button" class="cs-btn cs-btn-ghost" onclick="cwSheetClose()">Anuluj</button>`;
  }else if(sh.kind==='tech'){
    title='Technika';
    const note=csNoteInfo(ex);
    const decoImg=ex.img&&typeof isDecorativeExAsset==='function'&&isDecorativeExAsset(ex.img);
    const hasMedia=!!(ex.video||ex.videoEmbed||ex.gif||(ex.img&&!decoImg));
    const mm=typeof csMuscleMapBlock==='function'?csMuscleMapBlock(ex,hasMedia,note,{noTip:true}):'';
    // Opis wykonania zawsze na wierzchu: zatwierdzone wskazówki trenera (coach-guide.js) albo opis z biblioteki.
    const approvedCue=typeof ccFind==='function'?ccFind(ex.name,{approvedOnly:true}):null;
    const howTip=csTechHowTip(ex);
    const ownNote=note.body&&String(note.body).trim()!==howTip&&!(typeof csMmTipSame==='function'&&csMmTipSame(ex,note.body))?note.body:'';
    const h=typeof exerciseCoachHints==='function'?exerciseCoachHints(ex):{};
    const unit=typeof exLoadUnit==='function'?exLoadUnit(ex):'kg';
    const hasRir=ex.rir!=null&&String(ex.rir)!=='';
    const methods=typeof exerciseIntensificationMethods==='function'?exerciseIntensificationMethods(ex):[];
    const facts=[
      ex.tempo?['Tempo',csTempoText(ex.tempo)]:null,
      h.restLabel?['Przerwa',h.restLabel]:null,
      unit==='sec'&&h.workLabel?['Czas pracy',h.workLabel]:null,
      hasRir?['Zapas',csRirFriendly(ex.rir)]:(h.rpe?['Wysiłek',csNum(h.rpe)+' na 10']:null)
    ].filter(Boolean);
    body=`<div class="cs-tech">
      ${csShortName(ex.name)!==ex.name?`<p class="cs-tech-full">${csEsc(ex.name)}</p>`:''}
      ${hasMedia&&typeof coachMediaHtml==='function'?`<div class="cs-media">${coachMediaHtml(ex,{showVideo:true,caption:false,showNote:false})}</div>`:''}
      ${howTip&&!approvedCue?`<div class="cs-tech-how" data-cs-tech-how><h4>Jak wykonać</h4><p>${csEsc(howTip)}</p></div>`:''}
      ${ownNote?`<p class="cs-tech-note">${csEsc(ownNote.replace(/^./,c=>c.toUpperCase()))}</p>`:''}
      ${!howTip&&!approvedCue&&!ownNote&&(hasMedia||mm)?`<p class="cs-tech-none" data-cs-tech-none role="note">Trener nie dodał jeszcze opisu tego ćwiczenia${hasMedia?' — obejrzyj film lub zdjęcie powyżej':''}. Jeśli nie wiesz, jak je wykonać, zapytaj trenera przed serią.</p>`:''}
      ${mm}
      ${!hasMedia&&!mm&&!note.full?'<p class="cw-media-missing" role="note">Brak materiału instruktażowego. Jeśli nie znasz tego ćwiczenia, poproś trenera o wskazówkę przed rozpoczęciem.</p>':''}
      ${facts.length?`<dl class="cs-tech-facts">${facts.map(([k,v])=>`<dt>${csEsc(k)}</dt><dd>${csEsc(v)}</dd>`).join('')}</dl>`:''}
      ${methods.map(m=>{const def=(window.INTENSIFICATION_METHODS||{})[m.type]||{};const info=typeof intensificationInstruction==='function'?intensificationInstruction(m,ex):m.protocol;return `<div class="cs-method"><b>${csEsc(def.label||m.type)} · ${csEsc(def.when||'Wykonanie')}</b><span>${csEsc(info)}</span></div>`;}).join('')}
      ${note.priority?`<p class="cs-tip-line">Priorytet w planie: ${csEsc(note.priority)}</p>`:''}
      ${ex.plannedName&&ex.plannedName!==ex.name?`<p class="cs-tip-line">Z planu: ${csEsc(ex.plannedName)}</p>`:''}
      ${ex.kgHint?`<p class="cs-tip-line">${csEsc(ex.kgHint)}</p>`:''}
      ${ex.progHint?`<p class="cs-tip-line">${csEsc(ex.progHint)}</p>`:''}
      ${typeof isEmomExercise==='function'&&isEmomExercise(ex)?'<p class="cs-tip-line">EMOM: zrób serię i odpocznij do końca minuty.</p>':''}
    </div>
    ${typeof cvOpen==='function'?`<button type="button" class="cs-btn cs-btn-ghost" data-cv-open onclick="cvOpen()">🎥 Wyślij film z techniką trenerowi</button>`:''}
    <button type="button" class="cs-btn cs-btn-secondary" data-cs-sheet-first onclick="cwSheetClose()">Wróć do serii</button>`;
  }else if(sh.kind==='skip'){
    title='Dlaczego pomijasz?';
    body=sh.other?`<label class="cs-sheet-field"><span>Krótko dla trenera (opcjonalnie)</span><input type="text" id="cs-skip-other" maxlength="120" enterkeyhint="done" onkeydown="if(event.key==='Enter')cwSkipOther()"></label>
      <button type="button" class="cs-btn cs-btn-primary" onclick="cwSkipOther()">Pomiń ćwiczenie</button>`
      :`<div class="cs-sheet-grid">${CS_SKIP_REASONS.map((r,i)=>`<button type="button" class="cs-btn cs-btn-ghost"${i===0?' data-cs-sheet-first':''} onclick="cwSkipPick(${i})">${csEsc(r)}</button>`).join('')}</div>`;
  }else if(sh.kind==='history'){
    title='Historia: '+csShortName(ex.name);
    body=csHistorySheetBody(cw,ex);
  }else if(sh.kind==='xp-shorten'&&typeof xpShortenSheetBody==='function'){
    title='Mam mniej czasu';
    body=xpShortenSheetBody();
  }else if(sh.kind==='pv-level'&&typeof pvLevelSheetBody==='function'){
    title='Prowadzenie głosowe';
    body=pvLevelSheetBody();
  }else if(typeof csHelpSheet==='function'&&/^help/.test(sh.kind)){
    // „Mam problem” (client-help.js): pomoc w typowych sytuacjach w trakcie treningu.
    const r=csHelpSheet(sh,cw,ex);if(!r)return '';
    title=r.title;body=r.body;
  }else return '';
  return `<div class="cs-sheet-wrap" data-cs-sheet="${csEsc(sh.kind)}">
    <div class="cs-sheet-backdrop" onclick="cwSheetClose()"></div>
    <section class="cs-sheet" role="dialog" aria-modal="true" aria-labelledby="cs-sheet-title">
      <div class="cs-sheet-head"><h2 id="cs-sheet-title">${csEsc(title)}</h2>${sh.kind==='exit'||sh.kind==='next'?'':`<button type="button" class="cs-sheet-x" aria-label="Zamknij" onclick="cwSheetClose()">${csIcon('close',20)}</button>`}</div>
      ${body}
    </section>
  </div>`;
}
window.csSheetHTML=csSheetHTML;

/** Długość filmu z danych ćwiczenia (sekundy albo „1:20”) → „1:20 min”. Bez danych — pusto (nie zgadujemy). */
function csVideoDur(v){
  const raw=String(v==null?'':v).trim();if(!raw)return '';
  if(/^\d+:\d{2}$/.test(raw))return raw+' min';
  const s=Math.round(Number(raw));if(!Number.isFinite(s)||s<=0)return '';
  return s<60?s+' s':Math.floor(s/60)+':'+String(s%60).padStart(2,'0')+' min';
}
/** Najlepsza seria robocza treningu (najcięższa, przy remisie więcej powtórzeń). */
function csBestSet(sets){
  let best=null;
  (sets||[]).forEach(x=>{if(!x||x.kind==='warmup'||x.done===false)return;const kg=csKgNum(x.kg),reps=csKgNum(x.reps);if(reps<=0)return;if(!best||kg>best.kg||(kg===best.kg&&reps>best.reps))best={kg,reps};});
  return best;
}
/** Poprzednie treningi tego ćwiczenia (bez treningu w toku), najnowsze pierwsze. */
function csExHistory(cw,ex){
  const notNow=h=>h&&Array.isArray(h.sets)&&h.sets.length&&(!cw||!h.sessionId||h.sessionId!==cw.sessionId);
  // 1) historia wczytana przy starcie treningu, 2) pełna lista sesji klienta, 3) same ostatnie serie.
  let out=Array.isArray(ex&&ex.lastHistory)?ex.lastHistory.filter(notNow):[];
  if(!out.length&&typeof exerciseLoadHistory==='function'&&window._clientId){
    try{out=exerciseLoadHistory(window._clientId,ex.plannedName||ex.name,ex.alts,{limit:7,exerciseId:ex.exerciseId,includeEasy:true}).filter(notNow);}catch(e){out=[];}
  }
  if(!out.length&&Array.isArray(ex&&ex.lastSets)&&ex.lastSets.length)out=[{date:ex.lastDate||'',sets:ex.lastSets}];
  return out.slice(0,6);
}
/** Zmiana między dwoma treningami prostym językiem (tylko fakty z zapisanych serii). */
function csProgressLine(a,b,unit){
  if(!a||!b)return '';
  if(a.kg>b.kg)return 'Więcej o '+csNum(String(+(a.kg-b.kg).toFixed(2)))+' '+unit+' niż trening wcześniej.';
  if(a.kg===b.kg&&a.reps>b.reps){const d=a.reps-b.reps;return 'Ten sam ciężar, o '+d+' '+csRepWord(String(d))+' więcej.';}
  if(a.kg===b.kg&&a.reps===b.reps)return 'Tak samo jak trening wcześniej.';
  return '';
}
/** Panel „Historia”: najpierw ostatni trening (data + każda seria), potem dzisiejsze serie, starsze treningi, rekord, wykres.
    Zamknięcie panelu nie zmienia wpisanych wartości ani bieżącej serii (stan treningu jest poza panelem). */
function csHistorySheetBody(cw,ex){
  const unit=typeof exLoadUnit==='function'?exLoadUnit(ex):'kg';
  const weightUnit=typeof isWeightLoadUnit!=='function'||isWeightLoadUnit(unit);
  const u=weightUnit?'kg':(typeof loadUnitShortLabel==='function'?loadUnitShortLabel(unit):unit);
  const setTxt=x=>csNum(x.reps||'—')+' × '+csNum(x.kg||'—')+' '+u;
  const date=h=>(typeof formatHistorySessionDate==='function'?formatHistorySessionDate(h.date):h.date)||'';
  const hist=csExHistory(cw,ex);
  // Przeglądarka treningów: jeden trening na raz, swipe / ‹ › (w lewo = starszy, jak w historii u trenera).
  const hi=Math.max(0,Math.min(hist.length-1,cw.histIdx|0));
  const last=hist[hi];
  const lastSets=last?(last.sets||[]).filter(x=>x&&x.done!==false&&(x.reps||x.kg)):[];
  const prev=hist[hi+1];
  const prog=prev?csProgressLine(csBestSet(last.sets),csBestSet(prev.sets),u):'';
  const vol=weightUnit?lastSets.reduce((a,x)=>a+(Number.parseFloat(String(x.kg||0).replace(',','.'))||0)*(Number.parseFloat(String(x.reps||0).replace(',','.'))||0),0):0;
  const nav=hist.length>1?`<div class="cs-hs-nav">
        <button type="button" class="cs-hs-arrow" data-cs-hist-nav="-1" aria-label="Nowszy trening"${hi===0?' disabled':''} onclick="csHistGo(-1)">${csIcon('back',20)}</button>
        <span class="cs-hs-pos" aria-live="polite">Trening ${hi+1} z ${hist.length}${hi===0?' · ostatni':''}</span>
        <button type="button" class="cs-hs-arrow" data-cs-hist-nav="1" aria-label="Starszy trening"${hi>=hist.length-1?' disabled':''} onclick="csHistGo(1)">${csIcon('chevron',20)}</button>
      </div>`:'';
  const lastHTML=last?`<section class="cs-hs-sec cs-hs-view" data-cs-hist-last data-cs-hist-idx="${hi}">
      ${nav}
      <h3>${hi===0?'Ostatni trening':'Trening'}${date(last)?' · '+csEsc(date(last)):''}</h3>
      <ol class="cs-hs-sets">${lastSets.map((x,i)=>`<li><span>Seria ${i+1}</span><b>${csEsc(setTxt(x))}</b></li>`).join('')}</ol>
      ${vol>0?`<p class="cs-hs-vol">Razem: ${csEsc(csNum(String(Math.round(vol*10)/10)))} kg (serie × powtórzenia × ciężar)</p>`:''}
      ${prog?`<p class="cs-hs-prog" data-cs-hist-prog>${csEsc(prog)}</p>`:''}
      ${hist.length>1&&hi===0?'<p class="cs-hs-swipe-note">Przesuń w lewo, aby zobaczyć wcześniejsze treningi.</p>':''}
    </section>`
    :`<p class="cs-sheet-text" data-cs-hist-empty>To Twój pierwszy raz z tym ćwiczeniem — po treningu zobaczysz tu swoje wyniki.</p>`;
  const sets=ex.sets||[];
  const rirShow=x=>x.rirReported&&x.rir!=null&&x.rir!==''?'zapas '+String(x.rir):'';
  // „Dzisiaj” dopiero, gdy jest coś zapisane (z „Cofnij”) — cztery wiersze „do zrobienia” to tylko szum.
  const today=!sets.some(x=>x.done)?'':`<section class="cs-hs-sec cs-hist">
      <h3>Dzisiaj <span class="cs-hist-n">${sets.filter(x=>x.done).length} z ${sets.length}</span></h3>
      <ul class="cs-setlogs">${sets.map((x,i)=>`<li class="cs-setlog${x.done?' is-done':''}"><span>Seria ${csEsc(x.setNo!=null?x.setNo:i+1)}${x.kind&&x.kind!=='work'?' · '+csEsc((typeof setKindBadge==='function'&&setKindBadge(x.kind))||x.kind):''}</span><span>${x.done?csEsc(setTxt(x))+(rirShow(x)?' · '+csEsc(rirShow(x)):''):'do zrobienia'}</span>${x.done?`<button type="button" class="cs-mini" aria-label="Cofnij zapis serii ${csEsc(x.setNo!=null?x.setNo:i+1)}" onclick="cwUndoSet(${i})">Cofnij</button>`:'<span class="cs-mini-ph"></span>'}</li>`).join('')}</ul>
    </section>`;
  const older=hist.map((h,i)=>{const b=csBestSet(h.sets);return b?`<li${i===hi?' class="is-on"':''}><button type="button" class="cs-hs-row" data-cs-hist-pick="${i}" aria-current="${i===hi?'true':'false'}" onclick="csHistGo(0,${i})"><span>${csEsc(date(h))}</span><b>${csEsc(csNum(String(b.reps))+' × '+csNum(String(b.kg))+' '+u)}</b></button></li>`:'';}).filter(Boolean);
  const pr=typeof exercisePR==='function'&&weightUnit?exercisePR(window._clientId,ex.name):null;
  const pts=hist.slice().reverse().map(h=>{const b=csBestSet(h.sets);return b&&b.kg>0?{date:String(h.date).slice(0,10),kg:b.kg,reps:b.reps}:null;}).filter(Boolean);
  const chart=weightUnit&&pts.length>=3&&typeof csStrengthChartSVG==='function'?csStrengthChartSVG(pts):'';
  const sync=typeof cwSyncStateText==='function'?cwSyncStateText(cw):'';
  return `${lastHTML}
    ${today}
    ${older.length>1?`<section class="cs-hs-sec"><h3>Wszystkie treningi <span class="cs-hist-n">najlepsza seria</span></h3><ul class="cs-hs-sets cs-hs-list">${older.join('')}</ul></section>`:''}
    ${pr?`<p class="cs-tip-line">Rekord: ${csEsc(csNum(pr.kg))} kg × ${csEsc(String(pr.reps))}</p>`:''}
    ${chart?`<details class="cs-hs-chart"><summary>Pokaż wykres</summary>${chart}</details>`:''}
    ${sync&&csAnySetDone(cw)?`<div class="cw-sync-state${cw.syncState==='error'?' is-error':cw.syncState==='local'?' is-local':''}" role="status" aria-live="polite">${csEsc(sync)}</div>`:''}
    <button type="button" class="cs-btn cs-btn-secondary" data-cs-sheet-first onclick="cwSheetClose()">Wróć do serii</button>`;
}
/** ‹ › / swipe / wiersz z listy w panelu Historia: tylko zmiana widoku (nic się nie zapisuje). */
function csHistGo(d,abs){
  const cw=window._cw;if(!cw||!cw.sheet||cw.sheet.kind!=='history')return;
  const n=csExHistory(cw,cw.exercises[cw.exIdx]).length;if(!n)return;
  const cur=cw.histIdx|0;
  const nx=abs!=null?abs:cur+d;
  if(nx<0||nx>=n||nx===cur)return;
  cw.histIdx=nx;cwRender();
  const v=document.querySelector('[data-cs-hist-last]');
  if(v&&typeof plSwipeAnimate==='function')plSwipeAnimate(v,nx>cur?'next':'prev');
}
/** Swipe w panelu Historia — woła go cwRender po każdym wyrysowaniu arkusza. */
function csHistBindSwipe(root){
  const v=root&&root.querySelector('.cs-sheet [data-cs-hist-last]');
  if(!v||typeof plSwipe!=='function')return;
  const cw=window._cw;
  plSwipe(v,{
    ignore:'.cs-hs-chart,svg',
    canGo:dir=>{const n=csExHistory(cw,cw.exercises[cw.exIdx]).length;const i=cw.histIdx|0;return dir==='next'?i<n-1:i>0;},
    onMove:(dx,dir,ok)=>{if(typeof plSwipeFollow==='function')plSwipeFollow(v,ok?dx:dx*0.3);},
    onCancel:()=>{if(typeof plSwipeFollow==='function')plSwipeFollow(v,null);},
    onSwipe:dir=>csHistGo(dir==='next'?1:-1)
  });
}
window.csHistGo=csHistGo;window.csHistBindSwipe=csHistBindSwipe;
window.csHistorySheetBody=csHistorySheetBody;window.csExHistory=csExHistory;window.csVideoDur=csVideoDur;

/** Lista ćwiczeń rozpoczętego treningu („‹ Wróć do treningu”). */
function csOverviewHTML(cw){
  const cur=Math.min(cw.exIdx||0,cw.exercises.length-1);
  const rows=cw.exercises.map((ex,i)=>{
    const sets=ex.sets||[];const d=sets.filter(x=>x.done).length;
    const st=ex.skipped?'pominięte':d>=sets.length&&sets.length?'zrobione':d?(d+' z '+sets.length+' serii'):(sets.length+' '+csPlural(sets.length,'seria','serie','serii'));
    const cls=ex.skipped?'is-skipped':d>=sets.length&&sets.length?'is-done':i===cur?'is-now':'';
    return `<button type="button" class="cs-ov-row ${cls}" onclick="cwGoEx(${i})"><span class="cs-ex-n">${d>=sets.length&&sets.length&&!ex.skipped?csIcon('check',16):i+1}</span><span class="cs-ov-name">${csEsc(ex.name)}</span><span class="cs-ov-st">${csEsc(st)}</span></button>`;
  }).join('');
  return `<div class="cs-ex cs-ov">
    <div class="cs-ex-top">
      <button type="button" class="cs-back-btn" onclick="cwClose()">${csIcon('back',20)}<span>Wyjdź</span></button>
      <span id="cw-clock" class="cs-ex-clock" role="timer" aria-label="Czas treningu">${typeof cwFmt==='function'?cwFmt(cw.elapsed):''}</span>
      <button type="button" class="cs-more-btn" aria-label="Więcej opcji treningu" onclick="cwMenu()">${csIcon('more',22)}</button>
    </div>
    <div class="cs-ex-scroll">
      <div class="cs-eyebrow">TWÓJ TRENING</div>
      <h2 class="cs-ex-name">${csEsc(cw.dayName||'Trening')}</h2>
      <div class="cw-sync-state ${cw.syncState==='local'?'is-local':''}${cw.syncState==='error'?' is-error':''}" role="status" aria-live="polite">${csEsc(typeof cwSyncStateText==='function'?cwSyncStateText(cw):'')}</div>
      <div class="cs-ov-list">${rows}</div>
    </div>
    <div class="cs-ex-foot">
      <button type="button" class="cs-btn cs-btn-primary" onclick="cwGoEx(${cur})">Kontynuuj: ćwiczenie ${cur+1} z ${cw.exercises.length}</button>
    </div>
  </div>`;
}
window.csOverviewHTML=csOverviewHTML;

/** Swipe: opcjonalny skrót. Tylko w pustej części ekranu, nie na polach ani przyciskach, nie przy pionowym przewijaniu. */
function cwBindSwipe(root){
  const area=root&&root.querySelector('.cs-ex-scroll[data-cs-swipe]');
  if(!area||typeof plSwipe!=='function')return;
  const hint=()=>root.querySelector('.cs-swipe-hint');
  const body=()=>area.querySelector('.cs-ex-body');
  const hide=()=>{const h=hint();if(h)h.classList.remove('is-on');if(typeof plSwipeFollow==='function')plSwipeFollow(body(),null);};
  // Swipe = skrót do „‹ / ›”: ta sama ścieżka co przyciski (cwNav), więc niedokończone ćwiczenie pyta,
  // a gest nigdy nie zapisuje serii, nie kończy treningu i nie zmienia przerwy.
  plSwipe(area,{
    // Pola wyniku, − / +, zapas, odtwarzany film i panele — gest od nich nie startuje.
    ignore:'.cs-a-boxes,.cs-step,.cs-rir-opts,.cs-a-video.is-playing,[data-cs-media] iframe,.cs-sheet,.cs-tips',
    canGo:dir=>{const cw=window._cw;if(!cw||cw.phase!=='exercise'||cw.sheet||cw.editSet)return false;
      return dir==='prev'?cw.exIdx>0:cw.exIdx<cw.exercises.length-1;},
    onMove:(dx,dir,ok)=>{
      const cw=window._cw;const h=hint();
      if(typeof plSwipeFollow==='function')plSwipeFollow(body(),ok?dx:dx*0.3);
      if(!h||!cw)return;
      const tgt=cw.exercises[cw.exIdx+(dir==='next'?1:-1)];
      h.textContent=ok&&tgt?(dir==='next'?'Następne: '+tgt.name+' →':'← Poprzednie: '+tgt.name):(dir==='next'?'To ostatnie ćwiczenie':'To pierwsze ćwiczenie');
      h.classList.toggle('is-left',dir==='prev');
      h.classList.toggle('is-on',Math.abs(dx)>40);
    },
    onCancel:hide,
    onSwipe:dir=>{
      hide();
      const cw=window._cw;if(!cw)return;
      const from=cw.exIdx;
      csSwipeHintDone();
      cwNav(dir==='next'?1:-1);
      const w=window._cw;
      if(w&&w.exIdx!==from){const r=document.querySelector('#clive-player-inner .cs-ex-body');if(r&&typeof plSwipeAnimate==='function')plSwipeAnimate(r,dir);}
    }
  });
}
/** Jednorazowa podpowiedź gestu (pierwszy trening). Po „Rozumiem” albo pierwszym udanym swipe — nigdy więcej. */
const CS_SWIPE_HINT_KEY='pl_swipe_hint_v1';
function csSwipeHintSeen(){try{return localStorage.getItem(CS_SWIPE_HINT_KEY)==='1';}catch(e){return true;}}
function csSwipeHintDone(){try{localStorage.setItem(CS_SWIPE_HINT_KEY,'1');}catch(e){}const el=document.querySelector('[data-cs-swipe-tip]');if(el)el.remove();}
function csSwipeTipHTML(cw){
  if(!cw||cw.exercises.length<2||csSwipeHintSeen())return '';
  return `<div class="cs-swipe-tip" data-cs-swipe-tip role="status"><span class="cs-swipe-hand" aria-hidden="true">${csIcon('back',18)}<i></i>${csIcon('chevron',18)}</span><span class="cs-swipe-tip-t">Przesuń palcem w lewo lub w prawo, aby zmienić ćwiczenie</span><button type="button" class="cs-swipe-tip-ok" onclick="csSwipeHintDone()">Rozumiem</button></div>`;
}
window.csSwipeHintDone=csSwipeHintDone;window.csSwipeTipHTML=csSwipeTipHTML;
window.cwBindSwipe=cwBindSwipe;

/** „2-3” → „powtórzenia”, „1” → „powtórzenie”, „5” → „powtórzeń”. */
function csRepWord(v){
  const n=Math.max(...String(v||'').split(/[^0-9]+/).filter(Boolean).map(Number).concat(0));
  if(n===1)return 'powtórzenie';
  const x=n%100,y=n%10;
  return y>=2&&y<=4&&(x<10||x>=20)?'powtórzenia':'powtórzeń';
}
/** Liczba po polsku: 17.5 → „17,5”. */
function csNum(v){return String(v==null?'':v).trim().replace(/(\d)\.(\d)/g,'$1,$2');}
/** Krótka nazwa na główny ekran: bez dopisku w nawiasie i po myślniku („Unoszenie bokiem na maszynie”). */
function csShortName(name){
  const full=String(name||'').trim();
  const short=full.replace(/\s*\([^)]*\)\s*$/,'').split(/\s+[—–]\s+/)[0].trim();
  return short.length>=3?short:full;
}
/** Zakres powtórzeń z planu („10-12” → „10–12”). */
function csRange(v){return csNum(String(v==null?'':v).trim().replace(/\s*-\s*/,'–'));}
/** Cel zapasu (RIR z planu) prostym językiem. 2.5 → „około 2–3 powtórzeń w zapasie”. Wartość w danych bez zmian. */
function csRirFriendly(v){
  const raw=String(v==null?'':v).replace(/^\s*RIR\s*/i,'').trim();
  if(!raw)return '';
  const range=raw.match(/^(\d+(?:[.,]\d+)?)\s*[-–]\s*(\d+(?:[.,]\d+)?)$/);
  if(range)return csNum(range[1])+'–'+csNum(range[2])+' '+csRepWord(range[2])+' w zapasie';
  const n=Number.parseFloat(raw.replace(',','.'));
  if(!Number.isFinite(n))return raw+' w zapasie';
  if(n<=0)return 'seria do końca (0 w zapasie)';
  if(!Number.isInteger(n)){const lo=Math.floor(n),hi=Math.ceil(n);return 'około '+lo+'–'+hi+' powtórzeń w zapasie';}
  return n+' '+csRepWord(String(n))+' w zapasie';
}
/** Ocena zapasu po serii: pojedyncze liczby, więc cel „2–3” zawsze ma pasującą odpowiedź. */
const CS_RIR_OPTS=[['0','0'],['1','1'],['2','2'],['3','3'],['4+','4+']];
/** Notatka trenera: ważna (na ekranie serii) albo zwykła (w „Technice”). „WAŻNE:” lub „!” na początku = ważna. */
function csNoteInfo(ex){
  const full=typeof exerciseTodoNote==='function'?exerciseTodoNote(ex):String((ex&&(ex.note||ex.libTip))||'').trim();
  const m=full.match(/^\s*(?:!+|WAŻNE\s*:)\s*/i);
  const key=!!(ex&&ex.noteKey)||!!m;
  const text=m?full.slice(m[0].length).trim():full;
  // „PRIORYTET: boczny bark — uzasadnienie” → priorytet i uzasadnienie osobno (tylko w szczegółach).
  const pr=text.match(/^\s*PRIORYTET\s*:?\s*([^—–\-.]{1,48}?)\s*[—–-]\s*([\s\S]*)$/i);
  return{full:text,key,priority:pr?pr[1].trim():'',body:pr?pr[2].trim():text};
}
/** Tempo prostym językiem: „3-0-1-0” → opuszczanie 3 s, pauza 0 s, podnoszenie 1 s, pauza 0 s. */
function csTempoText(t){
  const p=String(t||'').trim().replace(/!$/,'').split(/[-–:/\s]+/).filter(Boolean);
  if(p.length!==4)return String(t||'').replace(/!$/,'');
  return 'opuszczanie '+p[0]+' s · pauza '+p[1]+' s · podnoszenie '+p[2]+' s · pauza '+p[3]+' s';
}
function csTempoKey(ex){return !!(ex&&(ex.tempoKey||/!\s*$/.test(String(ex.tempo||''))));}

/** Mapa mięśni w „Technice”: bez filmu/obrazu w miejscu mediów, z filmem zwinięta pod nim.
    „Jak wykonać” = pole tip z biblioteki (notatka trenera o tej samej treści nie powtarza się pod spodem). */
function csMuscleMapBlock(ex,hasMedia,note,opts){
  if(typeof muscleMapData!=='function'||typeof muscleMapHTML!=='function')return '';
  const lib=typeof libExerciseByName==='function'?libExerciseByName(ex&&ex.name):null;
  const d=muscleMapData(lib&&lib.muscle?lib:{name:ex&&ex.name,muscle:ex&&ex.muscle,tip:ex&&(ex.libTip||ex.tip)});
  if(!d)return '';
  // „Jak wykonać” w Technice jest osobno, na wierzchu (opts.noTip) — mapa mięśni zostaje zwinięta.
  const tip=d.tip&&!(opts&&opts.noTip)?`<div class="mm-how"><h4 class="mm-how-h">Jak wykonać</h4><p>${csEsc(d.tip)}</p></div>`:'';
  const map=muscleMapHTML(d.primary,d.secondary);
  if(!hasMedia)return `<div class="cs-mm" data-cs-mm>${map}${tip}</div>`;
  return `<details class="cs-mm-more" data-cs-mm-more><summary>Które mięśnie pracują<span class="cs-chev">${csIcon('down',18)}</span></summary>${map}${tip}</details>`;
}
window.csMuscleMapBlock=csMuscleMapBlock;
/** Krótki opis wykonania z biblioteki ćwiczeń (bez wpisów-zaślepek z importu). */
function csTechHowTip(ex){
  const lib=typeof libExerciseByName==='function'?libExerciseByName(ex&&ex.name):null;
  const t=String((lib&&(lib.tip||lib.desc))||(ex&&(ex.libTip||ex.tip))||'').trim();
  if(!t||(typeof isPlaceholderExTip==='function'&&isPlaceholderExTip(t)))return '';
  return t.charAt(0).toUpperCase()+t.slice(1);
}
window.csTechHowTip=csTechHowTip;
/** Zamienniki z Bazy Progress, gdy trener nie wpisał żadnych: najpierw „alt” z biblioteki, potem ćwiczenia z Bazy
 *  z tym samym wzorcem ruchu, a gdy ćwiczenia nie ma w Bazie — z tej samej partii. Bez ćwiczeń z dzisiejszego treningu. */
function csBaseSwapAlts(cw,ex){
  if(!ex||!ex.name)return [];
  const base=window.PROGRESS_BASE||[];
  const orig=ex.plannedName||ex.name;
  const inWorkout=new Set(((cw&&cw.exercises)||[]).flatMap(e=>[e.name,e.plannedName]).filter(Boolean).map(n=>String(n).toLowerCase()));
  const libOf=n=>typeof libExerciseByName==='function'?libExerciseByName(n):null;
  const part=n=>{const l=libOf(n);try{return typeof exBodyPart==='function'?exBodyPart(l||{name:n}):'';}catch(e){return '';}};
  const lower=String(orig).toLowerCase();
  const me=base.find(b=>b.name.toLowerCase()===lower)||base.find(b=>{const l=libOf(orig);return l&&l.name===b.name;});
  const out=[];
  const add=n=>{n=String(n||'').trim();if(n&&!inWorkout.has(n.toLowerCase())&&!out.includes(n)&&(libOf(n)||base.some(b=>b.name===n)))out.push(n);};
  const lib=libOf(orig);
  String((lib&&lib.alt)||'').split(/[,;/|]/).forEach(add);
  const patKey=p=>String(p||'').split(/[·(/]/)[0].trim().toLowerCase();
  if(me){
    base.filter(b=>b!==me&&b.g===me.g&&patKey(b.pat)===patKey(me.pat)).forEach(b=>add(b.name));
    base.filter(b=>b!==me&&b.g===me.g).forEach(b=>add(b.name));
  }else{
    const p=part(orig);
    if(p&&p!=='inne')base.filter(b=>part(b.name)===p).forEach(b=>add(b.name));
  }
  return out.slice(0,3);
}
window.csBaseSwapAlts=csBaseSwapAlts;
/** Lista do „Zamień ćwiczenie”: zatwierdzone przez trenera albo propozycje z Bazy Progress. */
function csSwapOptions(cw,ex){
  if(!ex)return {list:[],source:'trainer'};
  if((ex.approvedAlts||[]).length)return {list:(ex.alts||[]).slice(0,3),source:'trainer'};
  const swapped=ex.plannedName&&ex.plannedName!==ex.name;
  const list=(swapped?[ex.plannedName]:[]).concat(csBaseSwapAlts(cw,{...ex,name:ex.plannedName||ex.name})).filter((n,i,a)=>n&&n!==ex.name&&a.indexOf(n)===i).slice(0,3);
  return {list,source:'base'};
}
window.csSwapOptions=csSwapOptions;
/** Pola wyniku zawsze nad „Zapisz serię” — także przy dużej czcionce / powiększeniu i niskim ekranie.
 *  1) gdy pola chowają się pod dolnym przyciskiem, duży podgląd filmu zwija się do przycisku „Jak wykonać ćwiczenie?”,
 *  2) gdy to nie wystarczy, środek przewija się tak, by pola były widoczne (nagłówek i przycisk zostają). */
function csExFit(){
  csExFitCore();
  const vf=document.querySelector('#clive-player-inner [data-cs-vframe]');
  if(vf&&vf.closest('.cs-ex-film'))vf.classList.toggle('is-short',vf.offsetHeight>0&&vf.offsetHeight<170);
}
function csExFitCore(){
  const el=document.getElementById('clive-player-inner');
  if(!el||!el.classList.contains('cw-ex-mode'))return;
  const scroll=el.querySelector('.cs-ex-scroll'),foot=el.querySelector('.cs-ex-foot');
  const box=el.querySelector('[data-cs-box="kg"]')||el.querySelector('[data-cs-box="reps"]');
  const vf=el.querySelector('[data-cs-vframe]');
  el.classList.remove('cs-ex-tight','cs-ex-snug');
  if(vf){vf.style.height='';vf.classList.remove('is-short');}
  if(!scroll||!foot||!box)return;
  const hidden=()=>{const b=box.getBoundingClientRect(),f=foot.getBoundingClientRect();return b.height>0&&b.bottom>f.top-4;};
  const over=()=>scroll.scrollHeight-scroll.clientHeight;
  // Wariant A: najpierw film robi się niższy (nie mniej niż CS_VF_MIN), żeby całość zmieściła się bez przewijania.
  if(vf&&over()>0){
    const nh=Math.max(vf.closest('.cs-ex-film')?CS_VF_MIN_FILM:CS_VF_MIN,Math.floor(vf.offsetHeight-over()-1));
    if(nh<vf.offsetHeight)vf.style.height=nh+'px';
    // Ekran z filmem: gdy 150 px to za dużo (duża czcionka), film schodzi niżej — do CS_VF_MIN — zanim cokolwiek się zwinie.
    if(over()>0&&vf.closest('.cs-ex-film')&&vf.offsetHeight>CS_VF_MIN)vf.style.height=Math.max(CS_VF_MIN,Math.floor(vf.offsetHeight-over()-1))+'px';
    // …a jeśli dalej brakuje kilku pikseli — ciaśniejsze odstępy (klasa .cs-ex-snug), bez chowania czegokolwiek.
    if(over()>0&&vf.closest('.cs-ex-film'))el.classList.add('cs-ex-snug');
  }
  // Minimal: film ma stałą, niższą wysokość (ok. 60% dawnej ramki) — nie rośnie na wysokich telefonach.
  // Ekran z filmem (.cs-ex-film): film rośnie do wolnego miejsca, najwyżej do kwadratu (jak na makiecie).
  else if(vf&&!vf.classList.contains('no-media')&&(!vf.closest('.cs-ex-min')||vf.closest('.cs-ex-film'))){
    const body=scroll.querySelector('.cs-ex-body')||scroll;
    const kids=[...body.children].filter(k=>k.offsetParent!==null);
    const last=kids.length?Math.max(...kids.map(k=>k.getBoundingClientRect().bottom)):0;
    const z=vf.offsetHeight?vf.getBoundingClientRect().height/vf.offsetHeight:1;
    const free=Math.floor((scroll.getBoundingClientRect().bottom-last)/(z||1))-8;
    if(free>16){const nh=Math.min(Math.round(vf.offsetWidth),Math.floor(vf.offsetHeight+free-8));if(nh>vf.offsetHeight)vf.style.height=nh+'px';}
  }
  if(!hidden())return;
  // Ekran z filmem: zanim film zwinie się do paska, spróbuj jeszcze niższego filmu (do CS_VF_MIN).
  if(vf&&vf.closest('.cs-ex-film')&&!vf.classList.contains('no-media')&&vf.offsetHeight>CS_VF_MIN){
    const o=box.getBoundingClientRect().bottom-(foot.getBoundingClientRect().top-8);
    const z=vf.getBoundingClientRect().height/(vf.offsetHeight||1)||1;
    vf.style.height=Math.max(CS_VF_MIN,Math.floor(vf.offsetHeight-o/z-over()-1))+'px';
    if(!hidden())return;
    vf.style.height='';
  }
  el.classList.add('cs-ex-tight');
  if(vf)vf.style.height='';
  if(!hidden())return;
  const o=box.getBoundingClientRect().bottom-(foot.getBoundingClientRect().top-8);
  if(o>0)scroll.scrollTop+=o;
}
const CS_VF_MIN=96;
const CS_VF_MIN_FILM=150; // ekran z filmem: film najmniej 150 px wysokości (mały telefon / duża czcionka)
window.csExFit=csExFit;
if(typeof window!=='undefined'&&window.addEventListener){
  let t=null;const again=()=>{clearTimeout(t);t=setTimeout(()=>{if(window._cw&&window._cw.phase==='exercise')csExFit();},120);};
  window.addEventListener('resize',again);
  if(window.visualViewport)window.visualViewport.addEventListener('resize',again);
}
function csMmTipSame(ex,body){
  const lib=typeof libExerciseByName==='function'?libExerciseByName(ex&&ex.name):null;
  const tip=String((lib&&lib.tip)||(ex&&(ex.libTip||ex.tip))||'').trim();
  return !!tip&&String(body||'').trim()===tip;
}
/** Czy w tym treningu zapisano już jakąkolwiek serię (bez tego komunikat o synchronizacji tylko niepokoi). */
function csAnySetDone(cw){return !!(cw&&(cw.exercises||[]).some(e=>(e.sets||[]).some(x=>x&&x.done)));}
window.csAnySetDone=csAnySetDone;
function cwSimpleExerciseHTML(cw,ex){
  const n=cw.exercises.length,idx=cw.exIdx;
  const sets=ex.sets||[];
  const cur=sets.findIndex(s=>!s.done);
  const doneN=sets.filter(s=>s.done).length;
  const allDone=cur<0||!!ex.skipped;
  const isLast=idx===n-1;
  if(cw.editSet&&cw.editSet.exIdx!==idx)cw.editSet=null;
  // Poprawka zapisanej serii: dotknięcie zielonej serii na pasku otwiera ją w tych samych polach.
  const ed=cw.editSet&&cw.editSet.exIdx===idx&&sets[cw.editSet.setIdx]&&sets[cw.editSet.setIdx].done?cw.editSet.setIdx:-1;
  const editing=ed>=0;
  const fi=editing?ed:cur; // seria w polach
  const unit=typeof exLoadUnit==='function'?exLoadUnit(ex):'kg';
  const loadLbl=typeof loadUnitShortLabel==='function'?loadUnitShortLabel(unit):'kg';
  const weightUnit=typeof isWeightLoadUnit!=='function'||isWeightLoadUnit(unit);
  const timed=unit==='sec';
  const showFields=editing||!allDone;
  const s=showFields?sets[fi]:(sets[sets.length-1]||{});
  const setNo=s&&s.setNo!=null?s.setNo:(fi+1);
  const kindTag=s&&s.kind&&s.kind!=='work'?((typeof setKindBadge==='function'&&setKindBadge(s.kind))||s.kind):'';
  const note=csNoteInfo(ex);
  const segs=cw.exercises.map((_,i)=>`<span class="${i<idx?'is-past':i===idx?'is-now':''}"></span>`).join('');
  // Pasek serii: zielona = zrobiona (✓, dotknięcie = popraw), czerwona = bieżąca, szara = kolejne.
  const dots=sets.map((x,i)=>{
    const now=editing?i===ed:i===cur;
    const cls=(x.done?'is-done':'')+(now?' is-now':'')+(editing&&i===ed?' is-edit':'');
    const lbl='Seria '+(i+1)+(x.done?': zrobiona'+(editing&&i===ed?' (poprawiasz)':' — dotknij, aby poprawić'):now?': teraz':': do zrobienia');
    return `<button type="button" class="${cls.trim()}" data-cs-set-pick="${i}" aria-label="${csEsc(lbl)}"${now?' aria-current="step"':''} onclick="cwPickSet(${i})">${x.done&&!(editing&&i===ed)?'✓':i+1}</button>`;
  }).join('');
  const others=(()=>{const g=typeof ssGroupIdxs==='function'?ssGroupIdxs(cw.exercises,idx):[];return g.filter(i=>i!==idx).map(i=>cw.exercises[i]).filter(Boolean);})();
  const hasRir=ex.rir!=null&&String(ex.rir)!=='';
  const showRir=showFields&&!editing&&(hasRir||!!ex.rirRequired);
  const plan=(s&&s._orig)||s||{};
  const unitWord=timed?'s':'powt.';
  const repsPlan=plan.reps!=null&&plan.reps!==''?String(plan.reps):'';
  const range=ex.planReps&&/[-–]/.test(String(ex.planReps))&&!timed&&s&&s.kind!=='amrap'?csRange(ex.planReps):'';
  // Zakres z planu zawsze widoczny w podpisie pola powtórzeń („powt. · plan 6–8”).
  const planReps=timed?(repsPlan?csRange(repsPlan)+' s':''):(s&&s.kind==='amrap'?'max':(range||(repsPlan?csRange(repsPlan):'')));
  const rirPicked=s&&s.rirReported?String(s.rir||''):'';
  const err=cw.setError&&cw.setError.exIdx===idx&&cw.setError.setIdx===fi?cw.setError:null;
  const errAttr=f=>err&&err.field===f?' aria-invalid="true" aria-describedby="cs-set-err"':'';
  const tempoKey=csTempoKey(ex)&&ex.tempo;
  const kgStep=weightUnit?csKgStep(ex,s&&s.kg):1;
  const repStep=timed?5:1;
  const fmt=(kg,reps)=>{
    const r=reps!=null&&reps!==''?csNum(reps):'';
    if(timed)return r?r+' s':'';
    const k=kg!=null&&kg!==''&&Number.parseFloat(String(kg).replace(',','.'))>0?csNum(kg)+' '+(weightUnit?'kg':loadLbl):'';
    return k&&r?k+' × '+r:(k||(r?r+' powt.':''));
  };
  // Jeden wiersz: „Ostatnio: 60 kg × 6 | Sugestia: 60 kg × 7” — ostatni trening z historii klienta,
  // sugestia z mechanizmu progresji (wartości wpisane do serii przy starcie treningu).
  const infoRow=(()=>{
    if(!showFields||editing||!s)return '';
    const h=csExHistory(cw,ex)[0];
    const hs=h&&h.sets?(h.sets[fi]||h.sets[h.sets.length-1]):null;
    const last=hs?fmt(hs.kg,hs.reps):((ex.lastKg!=null&&ex.lastKg!=='')||(ex.lastReps!=null&&ex.lastReps!=='')?fmt(ex.lastKg,ex.lastReps):'');
    const sug=s.kind==='amrap'?'':fmt(plan.kg,plan.reps);
    if(!last&&!sug)return '';
    return `<p class="cs-plan-line cs-a-info" data-cs-target>${last?`<span data-cs-last>Ostatnio: <b>${csEsc(last)}</b></span>`:''}${last&&sug?'<i aria-hidden="true">|</i>':''}${sug?`<span data-cs-prog>Sugestia: <b>${csEsc(sug)}</b></span>`:''}</p>`;
  })();
  const originalMedia=(()=>{try{return typeof exThumbUrl==='function'?String(exThumbUrl(ex.name)||''):'';}catch(e){return '';}})();
    const still=typeof pgSeriesVisual==='function'?pgSeriesVisual(ex.name,originalMedia):null;
    const media=still?still.src:originalMedia;
  const rirOpen=!!(ex.rirRequired||rirPicked||cw.showRirQ);
  const rirGoal=hasRir?csRirFriendly(ex.rir):'';
  // „Szczegóły serii” na żądanie (ekran z filmem, 3.12): ostatni wynik i sugestia, zakres z planu, tempo i zapas (RIR).
  // Sugestia i tak jest wpisana w pola — tu tylko dla ciekawych. Zapas wymagany przez trenera = zawsze otwarte.
  const rangeLine=planReps&&s&&s.kind!=='amrap'?`<p class="cs-plan-line cs-a-plan" data-cs-range>Plan: <b>${csEsc(planReps)}${timed?'':' powt.'}</b></p>`:'';
  const tempoLine=tempoKey?`<p class="cs-key-line">Tempo: ${csEsc(csTempoText(ex.tempo))}</p>`:'';
  const detBody=infoRow+rangeLine+tempoLine;
  const detailsHTML=(()=>{
    if(!showFields||editing||(!detBody&&!showRir))return '';
    const lbl=showRir&&hasRir?`Zostaw ${csEsc(rirGoal)}`:'Szczegóły serii';
    if(!rirOpen)return `<button type="button" class="cs-a-more" data-cs-more data-cs-rir-toggle aria-expanded="false" onclick="cwToggleRirQ()"><span>${lbl}</span><em class="sr-only">plan, ostatni wynik${showRir?' i zapas powtórzeń (opcjonalnie)':''}</em>${csIcon('down',16)}</button>`;
    return `<div class="cs-a-det" data-cs-det role="group" aria-label="Szczegóły serii">
      ${ex.rirRequired?'':`<button type="button" class="cs-a-more is-open" data-cs-more data-cs-rir-toggle aria-expanded="true" onclick="cwToggleRirQ()"><span>Szczegóły serii</span>${csIcon('up',16)}</button>`}
      ${detBody}
      ${showRir?`<div class="cs-rir-q cs-a-rir-open" role="group" aria-label="Ile powtórzeń zostało w zapasie?${ex.rirRequired?' (wymagane)':' (opcjonalnie)'}">
        <p class="cs-a-rir-head"><span>Ile powtórzeń dałbyś radę jeszcze zrobić?${rirGoal?` <b>Zalecane: ${csEsc(rirGoal)}</b>`:''}</span><em>${ex.rirRequired?'wymagane':'opcjonalnie'}</em></p>
        <div class="cs-rir-opts">${CS_RIR_OPTS.map(([v,l])=>`<button type="button" data-rir="${v}" class="${rirPicked===v?'is-on':''}" aria-pressed="${rirPicked===v?'true':'false'}" aria-label="Zapas: ${csEsc(l)}" onclick="cwSetRir(${fi},'${v}')">${csEsc(l)}</button>`).join('')}</div></div>`:''}
    </div>`;
  })();
  const card=!showFields?`<div class="cs-set-done" data-cs-ex-done>${ex.skipped?'Ćwiczenie pominięte':'Ćwiczenie ukończone '+csIcon('check',20)}</div>${ex.skipped?`<button type="button" class="cs-link cs-unskip" data-cs-unskip onclick="cwUnskipEx()">Jednak zrobię to ćwiczenie</button>`:''}
      ${ex.skipped?'':`<p class="cs-done-sum">${sets.filter(x=>x.done).map(x=>csEsc(fmt(x.kg,x.reps)||'—')).join(' · ')}</p>`}`:`
      <p class="cs-result-h sr-only" id="cs-result-h">${editing?'Poprawiasz zapisaną serię':'Twój wynik — wpisana sugestia na dziś, popraw, jeśli było inaczej'}</p>
      ${ex.kgNeeded&&weightUnit&&!editing&&!String(s.kg||'').trim()?`<p class="cs-kg-new" data-cs-kg-new role="note">${csIcon('help',16)} Nowe ćwiczenie: wpisz ciężar na próbę — tak, żeby 2–3 powtórzenia zostały w zapasie.</p>`:''}
      <div class="cs-set-grid cs-set-boxes cs-a-boxes" role="group" aria-labelledby="cs-result-h">
        <div class="cs-num cs-box" data-cs-box="reps"><span class="cs-num-lbl sr-only">${timed?'Sekundy':s.kind==='amrap'?'Powtórzenia (max)':'Powtórzenia'}</span>${planReps?`<span class="sr-only" id="cs-reps-plan">Plan: ${csEsc(planReps)}${timed?'':' powtórzeń'}</span>`:''}<div class="cs-a-inner">
          <button type="button" class="cs-step" aria-label="${timed?'Sekundy':'Powtórzenia'} mniej o ${repStep}" onclick="cwStepReps(${fi},-${repStep})">−</button>
          <span class="cs-a-val"><input type="text" inputmode="numeric" enterkeyhint="next" autocomplete="off" data-cs-field="reps" aria-label="Seria ${csEsc(setNo)}: ${timed?'sekundy':'powtórzenia'}"${planReps&&!err?' aria-describedby="cs-reps-plan"':''}${errAttr('reps')} value="${csEsc(s.reps)}" data-len="${String(s.reps==null?'':s.reps).length}" placeholder="${s.kind==='amrap'?'max':'0'}" onfocus="cwFieldFocus(this)" oninput="this.dataset.len=this.value.length;cwPatchSet(${fi},'reps',this.value)" onkeydown="cwFieldKey(event,0)"><small aria-hidden="true">${timed?'s':'powt.'}</small></span>
          <button type="button" class="cs-step" aria-label="${timed?'Sekundy':'Powtórzenia'} więcej o ${repStep}" onclick="cwStepReps(${fi},${repStep})">+</button></div></div>
        <div class="cs-num cs-box cs-box-kg" data-cs-box="kg"><span class="cs-num-lbl sr-only" id="cs-kg-lbl">${weightUnit?'Ciężar (kg)':csEsc(loadLbl)}</span><div class="cs-a-inner">
          <button type="button" class="cs-step" aria-label="Ciężar mniej o ${csNum(kgStep)}" onclick="cwStepKg(${fi},-${kgStep})">−</button>
          <span class="cs-a-val cs-kg-row"><input type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" data-cs-field="kg" aria-labelledby="cs-kg-lbl" aria-label="Seria ${csEsc(setNo)}: ciężar" value="${csEsc(csNum(s.kg))}" data-len="${String(csNum(s.kg)==null?'':csNum(s.kg)).length}" placeholder="${weightUnit?'0':'—'}" onfocus="cwFieldFocus(this)" oninput="this.dataset.len=this.value.length;cwPatchSet(${fi},'kg',this.value)" onkeydown="cwFieldKey(event,1)"><small aria-hidden="true">${csEsc(weightUnit?'kg':loadLbl)}</small></span>
          <button type="button" class="cs-step" aria-label="Ciężar więcej o ${csNum(kgStep)}" onclick="cwStepKg(${fi},${kgStep})">+</button></div></div>
      </div>
      ${err?`<p class="cs-field-err" id="cs-set-err" role="alert">${csEsc(err.msg)}</p>`:''}
      ${detailsHTML}
`;
  const primary=editing
    ?`<button type="button" class="cs-btn cs-btn-primary" data-cs-primary="edit" onclick="cwEditSave()"><span>Zapisz poprawkę serii ${csEsc(setNo)}</span>${csIcon('check',22)}</button>`
    :allDone
    ?`<button type="button" class="cs-btn cs-btn-primary" data-cs-primary="next" onclick="cwPrimaryNext()"><span>${isLast?'Zakończ trening':'Następne ćwiczenie'}</span>${csIcon('chevron',22)}</button>`
    :`<button type="button" class="cs-btn cs-btn-primary" data-cs-primary="save" onclick="cwSaveSet(${cur})"><span>Zapisz serię</span>${csIcon('check',22)}</button>`;
  // Film: niższa ramka (ok. 60% dawnej wysokości). ▶ gra w ramce, ⤢ pełny ekran. Bez filmu i zdjęcia — krótka instrukcja.
  const vidKind=csInlineVideoKind(ex);
  const playing=vidKind&&cw.inlineVid===idx;
  // Film w małym okienku (client-pip.js): ramka pokazuje tylko informację + „Wróć do ramki”.
  const inPip=typeof csPipActiveFor==='function'&&csPipActiveFor(idx);
  const pipBtn=!inPip&&typeof csPipBtnHTML==='function'?csPipBtnHTML(ex):'';
  const frameInner=inPip?csPipNoteHTML(ex):playing?csInlineVideoHTML(ex):(still&&typeof pgSeriesImgHTML==='function'?pgSeriesImgHTML(still):(media?`<img src="${csEsc(media)}" alt="" loading="lazy" onerror="this.closest('.cs-a-video').classList.add('no-media');this.remove()">`:''));
  const video=(media||vidKind)?`<div class="cs-a-video${media||playing||inPip?'':' no-media'}${playing?' is-playing':''}${inPip?' is-pip':''}" data-cs-vframe data-cs-video>
        <div class="cs-video-frame" data-cs-media>${frameInner}</div>
        ${playing||inPip?'':`<button type="button" class="cs-a-play${vidKind?'':' cs-tech-btn'}" data-cs-play aria-label="${vidKind?'Odtwórz film techniki':'Jak wykonać ćwiczenie?'}" onclick="${vidKind?'csPlayInline()':"cwOpenSheet('tech')"}">${vidKind?`<span class="cs-video-play" aria-hidden="true">${CS_PLAY_ICON}</span>`:`<span class="cs-a-tech">Jak wykonać ćwiczenie?</span>`}</button>`}
        ${playing&&!inPip?csInlineCloseHTML():''}
        ${!playing&&!inPip?csInlineErrorHTML(cw,ex):''}
        ${vidKind&&!inPip?`<button type="button" class="cs-a-full" data-cs-full aria-label="Film na pełnym ekranie" onclick="csVideoFull()">${csIcon('expand',20)}</button>`:''}
        ${pipBtn}
      </div>`
    // Bez filmu i zdjęcia: nic (decyzja 3.12 — pole „Jak wykonać ćwiczenie?” usunięte z ekranu; opis jest w „⋯” → „Jak wykonać ćwiczenie — opis i film”).
    :'';
  const doneTxt=doneN?', zrobione: '+doneN:'';
  const mute=typeof pvMuteBtnHTML==='function'?pvMuteBtnHTML():'';
  // Nazwa: główna część pogrubiona, dopisek w nawiasie mniejszy i szary („(obunóż, wąski rozstaw)”).
  const nm=String(ex.name||'');const nmM=nm.match(/^(.*?\S)\s*(\([^()]*\))\s*$/);
  const nameMain=nmM?nmM[1]:nm,nameSub=nmM?nmM[2]:'';
  return `<div class="cs-ex cs-ex-a cs-ex-min cs-ex-film">
    <div class="cs-ex-top">
      <button type="button" class="cs-back-btn" aria-label="Wróć do listy ćwiczeń" onclick="cwBack()">${csIcon('back',24)}</button>
      <span class="cs-a-prog cs-ex-sub"><span class="cs-ex-pos" aria-hidden="true">${idx+1}/${n}</span><span class="sr-only">Ćwiczenie ${idx+1} z ${n}</span><span class="cs-a-dot" aria-hidden="true">·</span><span id="cw-clock" class="cs-ex-clock" role="timer" aria-label="Czas treningu">${typeof cwFmt==='function'?cwFmt(cw.elapsed):''}</span></span>
      <span class="cs-a-tools">${allDone?'':csProblemBtnHTML()}<button type="button" class="cs-icon-btn cs-help-btn" data-cs-help aria-label="Pomoc i opcje" aria-haspopup="dialog" onclick="cwMenu()">${csIcon('more',22)}</button>${mute}<button type="button" class="cs-hist-btn cs-a-hist" data-cs-history aria-label="Historia tego ćwiczenia" onclick="cwOpenSheet('history')">${csIcon('chart',22)}<span class="sr-only">Historia</span></button></span>
    </div>
    <div class="cs-ex-segs" style="grid-template-columns:repeat(${n},minmax(0,1fr))" aria-hidden="true">${segs}</div>
    <div class="cs-ex-scroll" data-cs-swipe>
      <div class="cs-ex-body">
        <h2 class="cs-ex-name">${ex.ssLabel?`<span class="cw-ss-badge">${csEsc(ex.ssLabel)}</span> `:''}<span class="cs-ex-main">${csEsc(nameMain)}</span>${nameSub?` <span class="cs-ex-extra">${csEsc(nameSub)}</span>`:''}</h2>
        ${video}
        ${note.key&&note.full?`<p class="cs-key-note" role="note"><b>Uwaga trenera:</b> ${csEsc(note.full)}</p>`:''}
        ${others.length?`<p class="cs-ex-ss">Bez przerwy z: ${others.map(o=>csEsc((o.ssLabel?o.ssLabel+' ':'')+csShortName(o.name))).join(', ')}</p>`:''}
        <section class="cs-set" aria-label="Bieżąca seria">
          <div class="cs-set-head"><b class="cs-set-no">${editing?'Poprawiasz serię '+csEsc(setNo)+' z '+sets.length:allDone?(ex.skipped?'Pominięte':'Wszystkie serie zrobione'):'Seria '+csEsc(setNo)+' z '+sets.length}${kindTag&&showFields?` · ${csEsc(kindTag)}`:''}</b>${allDone?'':`<span class="cs-set-left sr-only" data-cs-sets-left>${csEsc(csSetsLeftLabel(csSetsLeft(ex)))}</span>`}
            <span class="cs-dots" role="group" aria-label="Serie: ${sets.length}${csEsc(doneTxt)}">${dots}</span></div>
          ${card}
        </section>
        ${cw.syncState==='error'||(cw.syncState==='local'&&csAnySetDone(cw))?`<div class="cw-sync-state${cw.syncState==='error'?' is-error':' is-local'}" role="status" aria-live="polite" data-cw-sync-visible>${csEsc(typeof cwSyncStateText==='function'?cwSyncStateText(cw):'')}</div>`:''}
      </div>
    </div>
    <div class="cs-swipe-hint" aria-hidden="true"></div>
    ${csSwipeTipHTML(cw)}
    <div class="cs-ex-foot">
      ${cwSavedBannerHTML(cw)}
      ${cw.restOnEx&&window._cwRestTimer?`<div class="cs-restbar${cw.restLeft>0&&cw.restLeft<=5?' is-final':''}" role="timer" aria-label="Przerwa trwa"><span>Przerwa</span><b id="cw-rest-num">${csRestClock(cw.restLeft)}</b>
        <button type="button" class="cs-restbar-btn" aria-label="Przerwa krócej o 15 sekund" onclick="cwRestAdd(-15)">−15 s</button>
        <button type="button" class="cs-restbar-btn" aria-label="Przerwa dłużej o 15 sekund" onclick="cwRestAdd(15)">+15 s</button>
        <button type="button" class="cs-restbar-btn" onclick="cwSkipRestTap()">Koniec</button></div><div class="sr-only" id="cw-rest-live" aria-live="polite"></div>`:''}
      ${primary}
    </div>
  </div>`;
}
/** UX 3.0 (P0 #5): „Zgłoś problem” zawsze widoczne w pasku u góry ekranu ćwiczenia (stopka zostaje z jednym przyciskiem,
 *  film nie maleje). Otwiera arkusz „Mam problem” (ból, ciężar, nie umiem, sprzęt zajęty, muszę przerwać); bez niego panel bólu. */
function csProblemBtnHTML(){
  const act=typeof csHelpSheet==='function'?"cwOpenSheet('help')":'cwReportProblem()';
  return `<button type="button" class="cs-icon-btn cs-problem-btn" data-cs-problem aria-haspopup="dialog" aria-label="Zgłoś problem: ból, za ciężko, sprzęt zajęty" title="Zgłoś problem" onclick="${act}">${csIcon('alert',22)}</button>`;
}
/** Zalecany zapas krótko („2”, „2–3”) — do zwiniętego wiersza. */
function csRirShort(v){const r=String(v==null?'':v).replace(/^\s*RIR\s*/i,'').trim().replace(/\s*-\s*/,'–');return r?csNum(r)+' powt.':'';}
/** Dotknięcie serii na pasku: zrobiona → poprawka w polach; bieżąca → powrót do zapisu. */
function cwPickSet(i){
  const cw=window._cw;if(!cw)return;
  const ex=cw.exercises[cw.exIdx];const st=ex&&ex.sets&&ex.sets[i];if(!st)return;
  if(st.done&&!(cw.editSet&&cw.editSet.exIdx===cw.exIdx&&cw.editSet.setIdx===i))cw.editSet={exIdx:cw.exIdx,setIdx:i,oldKg:st.kg==null?"":st.kg};
  else cw.editSet=null;
  cw.setError=null;
  cwRender();
}
/** „Zapisz poprawkę”: wartości już są w serii (cwPatchSet), zapis jak przy serii — telefon + kolejka synchronizacji. */
function cwEditSave(){
  const cw=window._cw;if(!cw||!cw.editSet)return;
  const {exIdx,setIdx}=cw.editSet;
  const st=((cw.exercises[exIdx]||{}).sets||[])[setIdx];
  const oldKg=cw.editSet.oldKg;
  cw.editSet=null;
  if(st){
    const reps=Number.parseFloat(String(st.reps||'').replace(',','.'));
    // Progress Lab A02-01: poprawiony ciężar przechodzi na niezrobione serie, które przejęły błędny wpis.
    const nk=String(st.kg==null?'':st.kg);
    if(oldKg!=null&&nk!==''&&nk!==String(oldKg))((cw.exercises[exIdx]||{}).sets||[]).forEach((x,i)=>{if(i>setIdx&&!x.done&&String(x.kg==null?'':x.kg)===String(oldKg)&&(x.kind||'work')===(st.kind||'work'))x.kg=nk;});
    if(!(reps>0)){cw.editSet={exIdx,setIdx,oldKg};cw.setError={exIdx,setIdx,field:'reps',msg:'Wpisz liczbę powtórzeń.'};cwRender();return;}
    if(typeof cwWriteLocal==='function')cwWriteLocal(cw);
    if(typeof cwQueuePersist==='function')cwQueuePersist(cw,'in_progress');
    if(typeof notify==='function')notify('Seria '+(setIdx+1)+' poprawiona');
  }
  cwRender();
}
window.cwPickSet=cwPickSet;window.cwEditSave=cwEditSave;window.csRirShort=csRirShort;
/** Źródło zatwierdzone dla dokładnych nazw. Ten sam plik został rozpoznany w audycie klatek (#123),
 * SHA256 3981e8e78be07df8831953db0df98e6d4ff65ce874d47ec3344ce65111d951c9.
 * Nie używamy podobnych nazw dla innych wariantów. Bez zmian w danych planu.
 */
function csVerifiedTechniqueVideo(ex){
  const n=String(ex&&ex.name||'').trim().toLocaleLowerCase('pl-PL').replace(/\s+/g,' ');
  const names=['wyciskanie hantli siedząc','wyciskanie hantli nad głowę siedząc','wyciskanie hantli nad głowę siedząc z oparciem','wyciskanie hantli nad głowę siedząc (przód barku)','wyciskanie żołnierskie hantli siedząc','wyciskanie żołnierskie hantlami (siedząc)'];
  if(!names.includes(n))return '';
  return 'https://cdn.jsdelivr.net/gh/teamprogress2018-droid/progress-live-video-assets@d7dcf95c296ad18b00ec9dc076ba80a6b343ad1e/Wyciskanie%20hantli%20nad%20g%C5%82ow%C4%99%20siedz%C4%85c%20(Seated%20Dumbbell%20Shoulder%20Press).mp4';
}
// Stan prezentacji wideo jest ulotny (WeakMap), nigdy nie trafia do planu ani zapisu treningu.
const CS_INLINE_ATTEMPTS=new WeakMap();let csInlineAttemptId=0;
function csInlineState(cw,ex){
  const a=cw&&CS_INLINE_ATTEMPTS.get(cw),s=csInlineVideoSource(ex);
  return a&&a.idx===cw.exIdx&&s&&a.url===s.url?a:null;
}
function csInlineErrorHTML(cw,ex){const a=csInlineState(cw,ex);return a&&a.failed?'<div class="cs-a-video-error" data-cs-video-error role="status">Film chwilowo niedostępny. Spróbuj ponownie.</div>':'';}
function csInlineVideoSource(ex){
  if(!ex)return null;
  if(ex.videoEmbed)return {kind:'embed',url:String(ex.videoEmbed)};
  const v=String(ex.video||'');
  if(v&&((typeof coachVideoIsFile==='function'&&coachVideoIsFile(v))||ex.isFile||/\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(v)))return {kind:'file',url:v};
  const g=String(ex.gif||'');
  const verified=csVerifiedTechniqueVideo(ex);
  if(verified&&(!g||(typeof pgIsStock==='function'&&pgIsStock(g))))return {kind:'file',url:verified};
  return g?{kind:'gif',url:g}:null;
}
/** Jaki film da się odtworzyć na ekranie ćwiczenia. */
function csInlineVideoKind(ex){const s=csInlineVideoSource(ex);return s?s.kind:'';}
function csInlineVideoHTML(ex){
  const s=csInlineVideoSource(ex);if(!s)return '';
  const k=s.kind,attempt=csInlineState(window._cw,ex);
  if(k==='embed'){const u=s.url;const src=u+(u.includes('?')?'&':'?')+'autoplay=1&playsinline=1&rel=0';
    return `<iframe src="${csEsc(src)}" title="Film techniki: ${csEsc(ex.name)}" allow="autoplay;encrypted-media;picture-in-picture;fullscreen" allowfullscreen data-cs-inline-player></iframe>`;}
  if(k==='file'||/\.(mp4|webm|m4v)(\?|#|$)/i.test(s.url))
    return `<video src="${csEsc(s.url)}" controls autoplay${k==='gif'?' loop muted':''} playsinline preload="metadata" data-cs-inline-player data-cs-inline-token="${attempt?attempt.token:''}" onerror="csStopInline(true,this)"></video>`;
  if(k==='gif'){
    if(typeof exTechniqueMediaHtml==='function')return `<div class="cs-a-inline" data-cs-inline-player>${exTechniqueMediaHtml({gif:s.url,name:ex.name},{})}</div>`;
    return `<img src="${csEsc(s.url)}" alt="Technika: ${csEsc(ex.name)}" data-cs-inline-player>`;}
  return '';
}
function csInlineCloseHTML(){return '<button type="button" class="cs-a-close" data-cs-stop aria-label="Zamknij film i wróć do zdjęcia" onclick="csStopInline()">×</button>';}
function csInlinePlayHTML(){return `<button type="button" class="cs-a-play" data-cs-play aria-label="Odtwórz film techniki" onclick="csPlayInline()"><span class="cs-video-play" aria-hidden="true">${CS_PLAY_ICON}</span></button>`;}
/** ▶ gra w istniejącej ramce. Nie dotykamy danych treningu ani wpisanych pól. */
function csPlayInline(){
  const cw=window._cw;if(!cw)return;
  const ex=cw.exercises[cw.exIdx];if(!csInlineVideoKind(ex))return;
  const host=document.getElementById('clive-player-inner');
  if(host&&host.classList.contains('cs-ex-tight')){cwOpenSheet('tech');return;}
  const fr=document.querySelector('#clive-player-inner [data-cs-vframe]');
  if(fr&&fr.classList.contains('is-playing'))return;
  CS_INLINE_ATTEMPTS.set(cw,{idx:cw.exIdx,url:csInlineVideoSource(ex).url,token:++csInlineAttemptId,failed:false});
  cw.inlineVid=cw.exIdx;
  if(!fr){if(typeof cwRender==='function')cwRender();return;}
  const oldError=fr.querySelector('[data-cs-video-error]');if(oldError)oldError.remove();
  fr.classList.add('is-playing');fr.classList.remove('no-media');
  const media=fr.querySelector('[data-cs-media]');if(media){fr._csTechniquePoster=media.innerHTML;media.innerHTML=csInlineVideoHTML(ex);}
  const pb=fr.querySelector('[data-cs-play]');if(pb)pb.remove();
  if(!fr.querySelector('[data-cs-stop]'))fr.insertAdjacentHTML('beforeend',csInlineCloseHTML());
  const v=fr.querySelector('video[data-cs-inline-player]');
  if(v){try{const p=v.play();if(p&&p.catch)p.catch(()=>{});}catch(e){}}
}
function csStopInline(failed=false,source=null){
  const cw=window._cw;if(!cw||cw.inlineVid!==cw.exIdx)return;
  const fr=document.querySelector('#clive-player-inner [data-cs-vframe]');
  const ex=cw.exercises[cw.exIdx],attempt=csInlineState(cw,ex);
  // Re-render prostego ekranu może wymienić video; błąd z tej samej próby nadal jest ważny.
  if(source&&(!fr||fr.querySelector('video[data-cs-inline-player]')!==source)&&!(attempt&&source.getAttribute('data-cs-inline-token')===String(attempt.token)))return;
  if(failed&&attempt)attempt.failed=true;else if(!failed)CS_INLINE_ATTEMPTS.delete(cw);
  cw.inlineVid=-1;
  if(!fr){return;}
  const media=fr.querySelector('[data-cs-media]');
  const video=fr.querySelector('video[data-cs-inline-player]');if(video){try{video.pause();}catch(e){}}
  const close=fr.querySelector('[data-cs-stop]');if(close)close.remove();
  fr.classList.remove('is-playing');
  if(media){
    let poster=fr._csTechniquePoster;
    if(poster==null){
      const original=(()=>{try{return typeof exThumbUrl==='function'?String(exThumbUrl(ex.name)||''):'';}catch(e){return '';}})();
      const visual=typeof pgSeriesVisual==='function'?pgSeriesVisual(ex.name,original):null;
      poster=visual&&visual.src&&typeof pgSeriesImgHTML==='function'?pgSeriesImgHTML(visual):original?`<img src="${csEsc(original)}" alt="" loading="lazy">`:'';
    }
    media.innerHTML=poster;delete fr._csTechniquePoster;
    fr.classList.toggle('no-media',!poster);
  }
  if(!fr.querySelector('[data-cs-play]'))fr.insertAdjacentHTML('beforeend',csInlinePlayHTML());
  if(failed){
    if(!fr.querySelector('[data-cs-video-error]'))fr.insertAdjacentHTML('beforeend',csInlineErrorHTML(cw,ex));
    if(typeof notify==='function')notify('Film chwilowo niedostępny. Zdjęcie i trening pozostają bez zmian.');
  }
}
/** ⤢ pełny ekran: film (iPhone — systemowy odtwarzacz), inaczej cała ramka; bez wsparcia — arkusz „Technika”. */
function csVideoFull(){
  const cw=window._cw;if(!cw)return;
  if(cw.inlineVid!==cw.exIdx)csPlayInline();
  const fr=document.querySelector('#clive-player-inner [data-cs-vframe]');
  const v=fr&&fr.querySelector('video[data-cs-inline-player]');
  try{
    if(v&&typeof v.webkitEnterFullscreen==='function'&&!v.requestFullscreen){v.webkitEnterFullscreen();return;}
    const t=v||fr;
    if(t&&t.requestFullscreen){const p=t.requestFullscreen();if(p&&p.catch)p.catch(()=>cwOpenSheet('tech'));return;}
    if(t&&t.webkitRequestFullscreen){t.webkitRequestFullscreen();return;}
    if(v&&typeof v.webkitEnterFullscreen==='function'){v.webkitEnterFullscreen();return;}
  }catch(e){}
  cwOpenSheet('tech');
}
window.csVerifiedTechniqueVideo=csVerifiedTechniqueVideo;window.csInlineVideoSource=csInlineVideoSource;window.csInlineCloseHTML=csInlineCloseHTML;window.csInlineErrorHTML=csInlineErrorHTML;window.csStopInline=csStopInline;window.csInlineVideoKind=csInlineVideoKind;window.csInlineVideoHTML=csInlineVideoHTML;window.csPlayInline=csPlayInline;window.csVideoFull=csVideoFull;
window.cwSimpleExerciseHTML=cwSimpleExerciseHTML;
/** Przerwa: dłużej / krócej o 15 s (bez wychodzenia z ekranu). */
function cwRestAdd(d){
  const cw=window._cw;
  // Pauza (wspólna z trybem prostym, client-prosty.js): zmienia się tylko zapamiętany pozostały czas.
  if(cw&&cw.restPaused&&typeof cgsRestAdd==='function'){cgsRestAdd(d);if(!document.querySelector('.cs-s-rest')){const n=document.getElementById('cw-rest-num');if(n)n.textContent=csRestClock(cw.restLeft);}return;}
  if(!cw||!window._cwRestTimer)return;
  const before=cw.restLeft|0;
  cw.restLeft=Math.max(5,Math.min(900,before+d));
  cw.restTotal=Math.max(cw.restTotal|0,cw.restLeft);
  // Przesuwamy koniec o dodany czas (bez zaokrąglania do „teraz”) — tyknięcia zostają w tym samym rytmie.
  cw.restEndsAt=cw.restEndsAt?cw.restEndsAt+(cw.restLeft-before)*1000:Date.now()+cw.restLeft*1000;
  const n=document.getElementById('cw-rest-num');if(n)n.textContent=csRestClock(cw.restLeft);
  csRestFinalTick(cw.restLeft,true);
}
/* Dźwięk i wibracja przerwy — opcjonalne, zapamiętane na tym telefonie (domyślnie włączone). */
const CS_REST_SIGNAL_KEY='pl_cw_rest_signal_v1';
function csRestSignalOn(){try{return localStorage.getItem(CS_REST_SIGNAL_KEY)!=='0';}catch(e){return true;}}
function csRestSignalToggle(){
  const on=!csRestSignalOn();
  try{localStorage.setItem(CS_REST_SIGNAL_KEY,on?'1':'0');}catch(e){}
  // iPhone odtwarza dźwięk tylko po dotknięciu — włączenie przełącznika „odblokowuje” dźwięk.
  if(on&&typeof liveRestAudioCtx==='function')try{liveRestAudioCtx();}catch(e){}
  if(on)csRestUnlockVoice();else try{window.speechSynthesis&&window.speechSynthesis.cancel();}catch(e){}
  document.querySelectorAll('[data-cs-rest-signal]').forEach(b=>{b.setAttribute('aria-pressed',on?'true':'false');b.innerHTML=csRestSignalLabel(on);});
}
/* Haptyka (Mobile Experience 3.0): delikatne wibracje przy zapisie serii, końcu przerwy i ukończeniu treningu.
   Ten sam przełącznik co „Głos i wibracja”. Safari na iPhonie nie daje stronom wibracji — tam nic się nie dzieje. */
const CS_HAPTIC={save:15,tick:25,rest:[40,60,80],finish:[30,50,30,50,120]};
function csHaptic(kind){
  if(!csRestSignalOn())return false;
  try{if(typeof navigator!=='undefined'&&navigator.vibrate)return navigator.vibrate(CS_HAPTIC[kind]||10);}catch(e){}
  return false;
}
/* „Nie wygaszaj ekranu” w trakcie treningu (Wake Lock) — domyślnie włączone, można wyłączyć w Pomoc i opcje.
   Blokada i tak znika po zakończeniu / zamknięciu treningu (cwGuardSync w 10-client-app.js). */
const CS_AWAKE_KEY='pl_cw_awake_v1';
/* Bez przełącznika w menu ekran zawsze zostaje włączony — dawne „wyłączone” nie może utknąć bez możliwości zmiany. */
function csAwakeOn(){if(!csMenuShows('awake'))return true;try{return localStorage.getItem(CS_AWAKE_KEY)!=='0';}catch(e){return true;}}
function csAwakeSupported(){return typeof navigator!=='undefined'&&!!navigator.wakeLock;}
function csAwakeLabel(on){return 'Nie wygaszaj ekranu: '+(on?'włączone':'wyłączone');}
function csAwakeToggle(){
  const on=!csAwakeOn();
  try{localStorage.setItem(CS_AWAKE_KEY,on?'1':'0');}catch(e){}
  if(typeof cwGuardSync==='function')cwGuardSync();
  document.querySelectorAll('[data-cs-awake]').forEach(b=>{b.setAttribute('aria-pressed',on?'true':'false');b.textContent=csAwakeLabel(on);});
}
window.csHaptic=csHaptic;window.csAwakeOn=csAwakeOn;window.csAwakeToggle=csAwakeToggle;
function csRestSignalLabel(on){return (on?csIcon('bell',18):csIcon('bell-off',18))+'<span>Głos i wibracja: '+(on?'włączone':'wyłączone')+'</span>';}
/* Odliczanie głosem po polsku w ostatnich 5 s przerwy: „pięć… jeden, start”. Bez syntezy mowy — krótki sygnał jak dotąd. */
const CS_REST_WORDS={5:'pięć',4:'cztery',3:'trzy',2:'dwa',1:'jeden',0:'start'};
function csRestSpeak(left){
  // Progress Voice prowadzi odliczanie przez swoją kolejkę (przerywa inne komunikaty); bez niego — jak dotąd.
  if(typeof pvCountdown==='function'&&typeof pvSettings==='function'&&pvSettings().enabled)return pvCountdown(left);
  const text=CS_REST_WORDS[left];if(!text)return false;
  // Wybrany głos trenera: bez głosu telefonu (inny, np. kobiecy) — zostaje krótki sygnał.
  if(typeof pvSettings==='function'&&pvSettings().voice==='trainer')return false;
  try{
    const syn=window.speechSynthesis;
    if(!syn||typeof syn.speak!=='function'||typeof SpeechSynthesisUtterance==='undefined')return false;
    if(syn.speaking||syn.pending)syn.cancel();
    const u=new SpeechSynthesisUtterance(text);u.lang='pl-PL';u.rate=1.05;u.volume=1;
    try{const pl=(syn.getVoices?syn.getVoices():[]).find(v=>String(v.lang||'').toLowerCase().indexOf('pl')===0);if(pl)u.voice=pl;}catch(e){}
    syn.speak(u);return true;
  }catch(e){return false;}
}
/** iPhone mówi dopiero po dotknięciu: „odblokowujemy” głos przy zapisie serii (dotknięcie) i przy włączeniu przełącznika. */
function csRestUnlockVoice(){if(csRestSignalOn()&&typeof liveRestUnlockSpeech==='function')try{liveRestUnlockSpeech();}catch(e){}if(typeof pvUnlockAudio==='function')pvUnlockAudio();}
/** Kółko wokół zegara przerwy: pełne na starcie, znika do zera. */
const CS_RING_C=2*Math.PI*92;
function csRestRingOffset(left,total){const t=Math.max(1,total|0);return (CS_RING_C*(1-Math.max(0,Math.min(1,(left|0)/t)))).toFixed(1);}
function csRestRingUpdate(left){
  const cw=window._cw;const arc=document.querySelector('[data-cs-rest-arc]');
  if(arc&&cw)arc.setAttribute('stroke-dashoffset',csRestRingOffset(left,cw.restTotal||left));
}
window.csRestSpeak=csRestSpeak;window.csRestUnlockVoice=csRestUnlockVoice;window.csRestRingUpdate=csRestRingUpdate;
/** Ostatnie 5 sekund przerwy: duże odliczanie 5…1 i „Przygotuj się”; krótki sygnał przy 3, 2, 1 (jeśli włączony). */
function csRestFinalTick(left,silent){
  const fin=left>0&&left<=5;
  const num=document.getElementById('cw-rest-num');
  if(num)num.classList.toggle('is-final',fin);
  document.querySelectorAll('[data-cs-rest-final]').forEach(n=>{n.hidden=!fin;n.textContent=fin?String(left):'';});
  document.querySelectorAll('[data-cs-rest-ready]').forEach(n=>{n.hidden=!fin;});
  const bar=document.querySelector('.cs-restbar');if(bar)bar.classList.toggle('is-final',fin);
  csRestRingUpdate(left);
  if(silent||!csRestSignalOn())return;
  if(fin||left===0){
    const cw=window._cw;if(cw&&cw._spokenAt===left+'@'+cw.restEndsAt)return;if(cw)cw._spokenAt=left+'@'+cw.restEndsAt;
    const spoken=csRestSpeak(left);
    if(left>0&&left<=3){if(!spoken&&typeof liveRestBeep==='function')liveRestBeep('tick');csHaptic('tick');}
  }
}
window.csRestSignalOn=csRestSignalOn;window.csRestSignalToggle=csRestSignalToggle;window.csRestFinalTick=csRestFinalTick;
/** Z przerwy do ekranu ćwiczenia: można poprawić ciężar następnej serii, przerwa dalej liczy się na dole. */
function cwRestToEx(){
  const cw=window._cw;if(!cw||!window._cwRestTimer)return;
  cw.restOnEx=true;cw.phase='exercise';
  if(typeof cwRender==='function')cwRender();
}
window.cwRestAdd=cwRestAdd;window.cwRestToEx=cwRestToEx;
window.csShortName=csShortName;window.csRirFriendly=csRirFriendly;window.csNoteInfo=csNoteInfo;window.csTempoText=csTempoText;window.csNum=csNum;

/* Zapis serii: dokładnie raz. Po zapisie przycisk w tym samym miejscu zmienia znaczenie (przerwa / „Następne ćwiczenie”),
 * więc przez chwilę ignorujemy kolejne dotknięcia — szybkie podwójne dotknięcie nie przeskakuje dalej. */
const CW_TAP_LOCK_MS=700;
function cwTapLocked(){const cw=window._cw;return !!(cw&&cw._tapLockUntil&&Date.now()<cw._tapLockUntil);}
function cwLockTaps(){const cw=window._cw;if(cw)cw._tapLockUntil=Date.now()+CW_TAP_LOCK_MS;}
function cwSaveSet(setIdx){
  const cw=window._cw;if(!cw||cwTapLocked())return;
  const ex=cw.exercises[cw.exIdx];const st=ex&&ex.sets&&ex.sets[setIdx];
  if(!st||st.done)return;
  // Dotknięcie „Zapisz serię” odblokowuje dźwięk na iPhonie — sygnał końca przerwy zadziała bez ekranu.
  if(csRestSignalOn()&&typeof liveRestAudioCtx==='function')try{liveRestAudioCtx();}catch(e){}
  csRestUnlockVoice();
  const reps=Number.parseFloat(String(st.reps||'').replace(',','.'));
  if(reps>0&&ex.rirRequired&&!st.rirReported){
    cw.setError={exIdx:cw.exIdx,setIdx,field:'rir',msg:'Zaznacz, ile powtórzeń zostało w zapasie — trener o to prosi.'};
    cwRender();return;
  }
  // Zmieniony ciężar przechodzi na kolejne serie, które miały ten sam ciężar z planu (nie trzeba wpisywać 17,5 drugi raz).
  const origKg=st._orig?String(st._orig.kg==null?'':st._orig.kg):null;
  const newKg=String(st.kg==null?'':st.kg);
  // Zapis w trakcie przerwy (pasek na dole): stara przerwa się kończy — po ostatniej serii nie liczy się dalej.
  const restWas=!!(cw.restOnEx&&window._cwRestTimer);
  if(typeof cwCheckSet==='function')cwCheckSet(setIdx);
  if(!st.done)return;
  csHaptic('save');
  if(restWas&&cw.phase!=='rest'&&window._cwRestTimer){clearInterval(window._cwRestTimer);window._cwRestTimer=null;cw.restOnEx=false;if(typeof cwRender==='function')cwRender();}
  cwLockTaps();
  if(origKg!=null&&newKg!==''&&newKg!==origKg){
    let carried=false;
    // Progress Lab A02-01: plan trenera tej serii zostaje w _orig (inaczej „Plan trenera” pokazywałby wpis klientki).
    (ex.sets||[]).forEach((x,i)=>{if(i>setIdx&&!x.done&&!x._orig&&String(x.kg==null?'':x.kg)===origKg&&(x.kind||'work')===(st.kind||'work')){x._orig={reps:x.reps==null?'':x.reps,kg:x.kg==null?'':x.kg,rir:x.rir==null?'':x.rir};x.kg=newKg;carried=true;}});
    if(carried){if(typeof cwWriteLocal==='function')cwWriteLocal(cw);if(cw.phase==='rest')cwRender();}
    // Wpis dużo większy niż plan (np. 120 zamiast 12) — podpowiedź, że to mogła być pomyłka.
    const pk=Number(String(origKg).replace(',','.')),nk=Number(newKg.replace(',','.'));
    if(pk>0&&nk>=pk*3&&typeof notify==='function')notify('Zapisano '+newKg+' kg — plan to '+origKg+' kg. Jeśli to pomyłka, popraw serię (dotknij „Zapisano serię”).');
  }
}
/** Cofnięcie zapisanej serii z „Historii serii”. */
function cwUndoSet(setIdx){
  const cw=window._cw;if(!cw)return;
  const st=((cw.exercises[cw.exIdx]||{}).sets||[])[setIdx];
  if(!st||!st.done)return;
  if(cw.lastSaved&&cw.lastSaved.exIdx===cw.exIdx&&cw.lastSaved.setIdx===setIdx){cwUndoLastSet();return;}
  if(typeof cwCheckSet==='function')cwCheckSet(setIdx);
  if(typeof notify==='function')notify('Cofnięto zapis serii '+(setIdx+1));
}
function cwPrimaryNext(){if(cwTapLocked())return;cwLockTaps();cwNextEx();}
function cwSkipRestTap(){if(cwTapLocked())return;cwLockTaps();if(typeof cwSkipRest==='function')cwSkipRest();}
/** Krok ciężaru wg sprzętu (te same skoki co w generatorze — aplLoadStep): hantle 1 kg do 10 kg, potem 2 kg;
 *  kettlebell 4 kg; sztanga 2,5 kg; maszyny i wyciągi 2,5 kg (5 kg od 80 kg). Goblet bez „kettlebell” w nazwie = hantla. */
function csKgStep(ex,kg,down){
  const lib=typeof libExerciseByName==='function'?libExerciseByName(ex&&ex.name):null;
  const eq=String((ex&&(ex.equipment||ex.eq))||(lib&&lib.eq)||'');
  let n=String((ex&&ex.name)||'');
  if(/goblet/i.test(n)&&!/kettl|odważnik/i.test(n+' '+eq))n+=' hantle';
  const k=Math.max(0,(Number.parseFloat(String(kg==null?0:kg).replace(',','.'))||0)-(down?0.01:0));
  const st=typeof aplLoadStep==='function'?aplLoadStep({name:n,equipment:eq},k):2.5;
  return st>0?st:2.5;
}
window.csKgStep=csKgStep;
/** Następny ciężar w górę / w dół po siatce sprzętu (11 kg hantle → 12, 12 → 14, 10 w dół → 9). */
function csKgNext(ex,cur,dir){
  const step=csKgStep(ex,cur,dir<0);
  const q=cur/step;
  const next=dir>0?(Math.floor(q+1e-9)+1)*step:(Math.ceil(q-1e-9)-1)*step;
  return Math.max(0,Math.round(next*100)/100);
}
window.csKgNext=csKgNext;
function cwStepKg(setIdx,delta){
  const cw=window._cw;if(!cw)return;
  const ex=cw.exercises[cw.exIdx]||{};
  const st=(ex.sets||[])[setIdx];if(!st)return;
  const cur=Number.parseFloat(String(st.kg||'0').replace(',','.'))||0;
  const unit=typeof exLoadUnit==='function'?exLoadUnit(ex):'kg';
  const weight=typeof isWeightLoadUnit==='function'?isWeightLoadUnit(unit):unit==='kg';
  const next=weight?csKgNext(ex,cur,delta<0?-1:1):Math.max(0,Math.round((cur+delta)*100)/100);
  if(typeof cwPatchSet==='function')cwPatchSet(setIdx,'kg',String(next));
  const inp=document.querySelector('#clive-player-inner [data-cs-field="kg"]');
  if(inp)inp.value=csNum(next);
  if(weight&&next!==cur&&typeof pvEmit==='function')pvEmit('LOAD_CHANGED',{kg:next,unit});
}
function cwStepReps(setIdx,delta){
  const cw=window._cw;if(!cw)return;
  const st=((cw.exercises[cw.exIdx]||{}).sets||[])[setIdx];if(!st)return;
  const cur=Number.parseInt(String(st.reps||'0'),10)||0;
  const next=Math.max(0,cur+delta);
  if(typeof cwPatchSet==='function')cwPatchSet(setIdx,'reps',String(next));
  const inp=document.querySelector('#clive-player-inner [data-cs-field="reps"]');
  if(inp)inp.value=String(next);
}
function cwToggleRirQ(){const cw=window._cw;if(!cw)return;cw.showRirQ=!cw.showRirQ;cwRender();}
window.cwStepReps=cwStepReps;window.cwToggleRirQ=cwToggleRirQ;
/** Pole wyniku: całe zaznaczone (wpisanie nadpisuje), widoczne nad klawiaturą. */
function cwFieldFocus(inp){
  try{inp.select();}catch(e){}
  setTimeout(()=>{try{inp.scrollIntoView({block:'center',behavior:'smooth'});}catch(e){}},250);
}
function cwFieldKey(e,pos){
  if(e.key!=='Enter')return;
  e.preventDefault();
  const inputs=[...document.querySelectorAll('#clive-player-inner .cs-set-grid input')];
  if(pos===0&&inputs[1])inputs[1].focus();else e.target.blur();
}
function cwToggleRirHelp(){const cw=window._cw;if(!cw)return;cw.showRirHelp=!cw.showRirHelp;cwRender();}
function cwHistToggle(open){const cw=window._cw;if(cw)cw.showHist=!!open;}
window.cwSaveSet=cwSaveSet;window.cwUndoSet=cwUndoSet;window.cwPrimaryNext=cwPrimaryNext;window.cwSkipRestTap=cwSkipRestTap;
window.cwStepKg=cwStepKg;window.cwFieldFocus=cwFieldFocus;window.cwFieldKey=cwFieldKey;window.cwToggleRirHelp=cwToggleRirHelp;window.cwHistToggle=cwHistToggle;
window.cwTapLocked=cwTapLocked;window.CW_TAP_LOCK_MS=CW_TAP_LOCK_MS;

/** Przerwa: duży licznik, parametry następnej serii, „Cofnij” i „Pomiń przerwę” w zasięgu kciuka. */
function csRestClock(sec){const v=Math.max(0,sec|0);return v>=60?Math.floor(v/60)+':'+String(v%60).padStart(2,'0'):v+' s';}
function csRestHTML(cw){
  const nxt=cw.exercises[cw.exIdx]||{};
  const emom=cw.restKind==='emom';
  const nSets=nxt.sets||[];
  const ni=nSets.findIndex(s=>!s.done);
  const ns=ni>=0?nSets[ni]:null;
  const unit=typeof exLoadUnit==='function'?exLoadUnit(nxt):'kg';
  const weightUnit=typeof isWeightLoadUnit!=='function'||isWeightLoadUnit(unit);
  const range=nxt.planReps&&/[-–]/.test(String(nxt.planReps))&&unit!=='sec'?csRange(nxt.planReps):'';
  const reps=ns?(range||csRange(ns.reps)):'';
  const params=ns?[reps?reps+(unit==='sec'?' s':' powt.'):'',ns.kg!=null&&String(ns.kg).trim()!==''?csNum(ns.kg)+(weightUnit?' kg':''):''].filter(Boolean).join(' · '):'';
  const prevEx=cw.lastSaved?cw.exercises[cw.lastSaved.exIdx]:null;
  const change=prevEx&&prevEx!==nxt;
  const fin=cw.restLeft>0&&cw.restLeft<=5;
  return `<div class="cs-ex cs-rest-scr${cw.restPaused?' is-paused':''}">
    <div class="cs-ex-top"><span class="cs-ex-pos">${emom?'EMOM: czekaj na pełną minutę':(nxt.ssLabel?'Przerwa · super-seria':'Przerwa')}</span><span id="cw-clock" class="cs-ex-clock" role="timer" aria-label="Czas treningu">${typeof cwFmt==='function'?cwFmt(cw.elapsed):''}</span>${typeof pvMuteBtnHTML==='function'?pvMuteBtnHTML():''}</div>
    <div class="cs-ex-scroll"><div class="cw-rest cs-rest">
      <span class="cs-rest-lbl">Do końca przerwy</span>
      <div class="cs-rest-ring" data-cs-rest-ring>
        <svg viewBox="0 0 200 200" aria-hidden="true" focusable="false"><circle cx="100" cy="100" r="92" class="cs-ring-bg"/><circle cx="100" cy="100" r="92" class="cs-ring-arc" data-cs-rest-arc stroke-dasharray="${CS_RING_C.toFixed(1)}" stroke-dashoffset="${csRestRingOffset(cw.restLeft,cw.restTotal||cw.restLeft)}" transform="rotate(-90 100 100)"/></svg>
        <div class="cs-rest-ring-in">
          <div class="cw-rest-num cs-rest-clock${fin?' is-final':''}" id="cw-rest-num" role="timer" aria-label="Pozostały czas przerwy">${csRestClock(cw.restLeft)}</div>
          <div class="cs-rest-final" data-cs-rest-final aria-hidden="true"${fin?'':' hidden'}>${fin?cw.restLeft:''}</div>
          <span class="cs-rest-ring-lbl" aria-hidden="true">${cw.restPaused?'PAUZA':'PRZERWA'}</span>
        </div>
      </div>
      <p class="cs-rest-ready" data-cs-rest-ready${fin?'':' hidden'}>Przygotuj się do serii</p>
      <div class="cs-rest-adj" role="group" aria-label="Zmień czas przerwy"><button type="button" class="cs-btn cs-btn-ghost" aria-label="Przerwa krócej o 15 sekund" onclick="cwRestAdd(-15)">−15 s</button>${typeof cgsRestPause==='function'?`<button type="button" class="cs-btn cs-btn-ghost cs-rest-pause" data-cs-rest-pause aria-pressed="${cw.restPaused?'true':'false'}" onclick="${cw.restPaused?'cgsRestResume()':'cgsRestPause()'}">${cw.restPaused?'Wznów':'Pauza'}</button>`:''}<button type="button" class="cs-btn cs-btn-ghost" aria-label="Przerwa dłużej o 15 sekund" onclick="cwRestAdd(15)">+15 s</button></div>
      <button type="button" class="cs-rest-signal" data-cs-rest-signal aria-pressed="${csRestSignalOn()?'true':'false'}" onclick="csRestSignalToggle()">${csRestSignalLabel(csRestSignalOn())}</button>
      <div class="sr-only" id="cw-rest-live" aria-live="polite"></div>
      ${ns?`<div class="cs-rest-next">
        <span class="cs-eyebrow">${change?'NASTĘPNE ĆWICZENIE':(emom?'NASTĘPNA RUNDA':'NASTĘPNA SERIA')}</span>
        <b>${nxt.ssLabel?csEsc(nxt.ssLabel)+' ':''}${csEsc(csShortName(nxt.name))}</b>
        <span>Seria ${ni+1} z ${nSets.length}${params?' · '+csEsc(params):''}</span>
      </div>`:''}
    </div></div>
    <div class="cs-ex-foot">
      ${cwSavedBannerHTML(cw)}
      ${ns?`<button type="button" class="cs-link cs-rest-edit" onclick="cwRestToEx()">Popraw ciężar następnej serii</button>`:''}
      <button type="button" class="cs-btn cs-btn-secondary cs-rest-skip" onclick="cwSkipRestTap()">Pomiń przerwę</button>
    </div>
  </div>`;
}
window.csRestHTML=csRestHTML;window.csRestClock=csRestClock;

/* Otwarta klawiatura na iPhonie: odtwarzacz mieści się w widocznej części ekranu (visualViewport), CTA nad klawiaturą. */
(function cwKeyboardFit(){
  const vv=typeof window!=='undefined'&&window.visualViewport;
  if(!vv||window._cwKbBound)return;
  window._cwKbBound=true;
  const typingNow=()=>{const a=document.activeElement;return !!a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA'||a.isContentEditable);};
  const fit=()=>{
    const p=document.getElementById('clive-player');if(!p)return;
    const typing=typingNow();
    const on=typing&&document.body.classList.contains('cw-playing')&&(window.innerHeight-vv.height)>120;
    p.classList.toggle('cw-kb',on);
    if(on){p.style.setProperty('--cw-vvh',Math.round(vv.height)+'px');p.style.top=Math.round(vv.offsetTop)+'px';}
    else{p.style.removeProperty('--cw-vvh');p.style.top='';}
  };
  vv.addEventListener('resize',fit);vv.addEventListener('scroll',fit);
  /* Po zapisie serii pole znika z ekranu, a iOS nie zawsze wysyła resize — bez tego odtwarzacz zostawał w wysokości „z klawiaturą” (ucięta przerwa). */
  const fitIfIdle=()=>{if(!typingNow())fit();};/* fokus przeszedł do innego pola = klawiatura dalej otwarta, nic nie zmieniamy */
  document.addEventListener('focusout',()=>{setTimeout(fitIfIdle,0);setTimeout(fitIfIdle,350);},true);
  window.addEventListener('orientationchange',()=>setTimeout(fit,350));
  window.cwKeyboardFitNow=fit;
})();

/* ---------- Rozgrzewka przypisana przez trenera (client.warmup) ----------
 * Najpierw rozgrzewka zatwierdzona do tego dnia planu (smart-warmup.js), potem ogólna (warmup.js). Klient odhacza, pomija
 * albo zgłasza ból; widzi wyłącznie to, co trener zapisał. Wynik trafia do planSnapshot.warmup przy pierwszym zapisie sesji. */
function csClientWarmup(planId,dayIdx){
  const c=(window.CL||[]).find(x=>x&&x.id===window._clientId);
  const day=planId&&typeof swDayEntry==='function'?swDayEntry(c,planId,dayIdx):null;
  const w=day||(c&&c.warmup);
  const items=(w&&Array.isArray(w.items)?w.items:[]).filter(i=>i&&String(i.name||'').trim()).slice(0,12);
  return items.length?{items,note:String(w.note||'').slice(0,300),minutes:day?Number(day.minutes)||0:0}:null;
}
function cwStartFlow(){
  const cw=window._cw;if(!cw)return;
  const fresh=!cw.began&&!(typeof cwConfirmedSets==='function'&&cwConfirmedSets(cw)>0)&&!cw.warmupLog;
  // Progress Readiness (client-readiness.js): dzisiejszy check-in z „Dzisiaj” trafia do pierwszego zapisu sesji.
  // Progress Express (express.js): wariant wybrany na „Dzisiaj” — przed pierwszym zapisem sesji.
  if(fresh&&typeof xpApplyPending==='function')xpApplyPending(cw);
  if(fresh&&typeof cwReadyAttach==='function')cwReadyAttach(cw);
  // Progress Voice (client-voice.js): powitanie raz na trening (klucz w cw.pvSaid).
  if(fresh&&typeof pvEmit==='function')pvEmit('WORKOUT_START',{returning:typeof pvReturning==='function'&&pvReturning()});
  const wu=fresh?csClientWarmup(cw.planId,cw.dayIdx):null;
  if(wu){
    cw.warmup={items:wu.items.map(i=>({name:String(i.name).trim().slice(0,120),dose:String(i.dose||'').trim().slice(0,40)})),note:wu.note,minutes:wu.minutes,done:wu.items.map(()=>false),pain:[]};
    cw.phase='warmup';cwRender();if(typeof pvEmit==='function')pvEmit('WARMUP_START');return;
  }
  if(typeof cwBegin==='function')cwBegin();
}
function cwWarmupToggle(i){
  const cw=window._cw;if(!cw||!cw.warmup||cw.warmup.done[i]==null)return;
  cw.warmup.done[i]=!cw.warmup.done[i];
  if(cw.warmup.done[i])cw.warmup.pain=(cw.warmup.pain||[]).filter(k=>k!==i);
  const row=document.querySelector(`[data-cs-wu="${i}"]`);
  if(row){row.classList.toggle('is-done',cw.warmup.done[i]);row.setAttribute('aria-checked',cw.warmup.done[i]?'true':'false');}
  const n=cw.warmup.done.filter(Boolean).length;
  const cnt=document.querySelector('[data-cs-wu-count]');if(cnt)cnt.textContent='Zrobione: '+n+' z '+cw.warmup.items.length;
}
function cwWarmupFinish(skip){
  const cw=window._cw;if(!cw||!cw.warmup)return;
  const done=skip?cw.warmup.done.map(()=>false):cw.warmup.done.slice();
  cw.warmupLog={items:cw.warmup.items.map(i=>i.name),done,skipped:!done.some(Boolean),...((cw.warmup.pain||[]).length?{pain:cw.warmup.pain.map(i=>cw.warmup.items[i]&&cw.warmup.items[i].name).filter(Boolean)}:{})};
  if(!cw.warmupLog.skipped&&typeof pvEmit==='function')pvEmit('WARMUP_COMPLETE');
  if(typeof cwBegin==='function')cwBegin();
}
/** Widoki rozgrzewki: '' = lista, 'how' = jak zrobić ćwiczenie, 'pain' = „Coś boli”. */
function cwWarmupView(view,i){
  const cw=window._cw;if(!cw||!cw.warmup)return;
  cw.warmup.view=view||'';if(i!=null)cw.warmup.at=Number(i);
  cwRender();
  setTimeout(()=>{const h=document.querySelector('.cs-wu .cs-ex-name');if(h){h.tabIndex=-1;h.focus({preventScroll:true});}},0);
}
function cwWarmupHowDone(){
  const cw=window._cw;if(!cw||!cw.warmup)return;const w=cw.warmup;
  w.done[w.at]=true;w.pain=(w.pain||[]).filter(k=>k!==w.at);cwWarmupView('');
}
/** „Coś boli”: ćwiczenie zostaje niezrobione, trener dostaje wiadomość (kolejka telefonu, także bez sieci). Trening NIE jest blokowany (Piotr 27.12). */
async function cwWarmupPain(){
  const cw=window._cw;if(!cw||!cw.warmup)return;const w=cw.warmup,i=w.at,it=w.items[i];if(!it)return;
  w.pain=w.pain||[];w.done[i]=false;const again=w.pain.includes(i);if(!again)w.pain.push(i);
  cwWarmupView('');
  if(again)return;
  const id='msg_wupain_'+String(cw.sessionId||'s'+Date.now()).replace(/[^A-Za-z0-9_-]/g,'_').slice(0,120)+'_'+i;
  const text='Ból w rozgrzewce'+(cw.dayName?' ('+cw.dayName+')':'')+': '+it.name+'. Pomijam to ćwiczenie.';
  let res='pending';
  try{res=typeof csOutboxQueue==='function'?await csOutboxQueue(id,text,cw.sessionId):'error';}catch(e){res='pending';}
  if(typeof notify==='function')notify(res==='sent'?'Trener dostał wiadomość':res==='error'?'Nie udało się zapisać. Napisz do trenera w czacie':'Zapisane. Wyślemy, gdy wróci internet');
}
const csWuName=name=>typeof swLabel==='function'?swLabel(name):String(name||'');
const csWuHow=name=>{
  const steps=typeof swHowFor==='function'?swHowFor(name):[];const tip=steps.length?'':csTechHowTip({name});
  const m=typeof resolveCoachMedia==='function'?resolveCoachMedia({name}):null;
  // Bez obcych zdjęć z bazy (Piotr 27.12): tylko film albo grafika trenera; inaczej same kroki.
  const url=[m&&m.gif,m&&m.isFile&&m.video,m&&m.img].find(u=>u&&!/free-exercise-db|^(\.\/)?assets\/ex\/|i\.ytimg\.com/.test(String(u)))||'';
  return {steps:steps.length?steps:tip?[tip]:[],url};
};
function csWarmupTop(label,back){
  return `<div class="cs-ex-top"><button type="button" class="cs-back-btn" onclick="${back?"cwWarmupView('')":'cwClose()'}">${csIcon('back',20)}<span>${back?'Wróć':'Wyjdź'}</span></button><span class="cs-ex-pos">${label}</span><span class="cs-ex-clock" aria-hidden="true"></span></div>`;
}
function csWarmupHowHTML(w){
  const it=w.items[w.at],h=csWuHow(it.name);
  const media=h.url&&typeof exTechniqueMediaHtml==='function'?exTechniqueMediaHtml({gif:h.url,name:csWuName(it.name)},{caption:false}):'';
  return `<div class="cs-ex cs-wu">${csWarmupTop((w.at+1)+' z '+w.items.length,true)}
    <div class="cs-ex-scroll"><div class="cs-ex-body">
      ${media?`<div class="cs-wu-media">${media}</div>`:''}
      <div class="cs-wu-howhead"><h2 class="cs-ex-name">${csEsc(csWuName(it.name))}</h2>${it.dose?`<b>${csEsc(it.dose)}</b>`:''}</div>
      ${h.steps.length?`<ol class="cs-wu-steps">${h.steps.map(s=>`<li>${csEsc(s)}</li>`).join('')}</ol>`:''}
    </div></div>
    <div class="cs-ex-foot"><button type="button" class="cs-btn cs-btn-primary" data-cs-wu-howdone onclick="cwWarmupHowDone()">Zrobione</button>
      <button type="button" class="cs-link cs-wu-skip" onclick="cwWarmupView('pain',${w.at})">Coś boli</button></div></div>`;
}
function csWarmupPainHTML(w){
  const at=w.items[w.at]?w.at:0;w.at=at;
  return `<div class="cs-ex cs-wu">${csWarmupTop('Coś boli',true)}
    <div class="cs-ex-scroll"><div class="cs-ex-body">
      <h2 class="cs-ex-name">Przerwij to ćwiczenie</h2>
      <p class="cs-wu-hint">Zaznacz, przy czym boli. Trener to zobaczy.</p>
      <div class="cs-wu-list" role="radiogroup" aria-label="Przy czym boli">${w.items.map((x,i)=>`<button type="button" role="radio" aria-checked="${i===at}" class="cs-wu-row is-pick${i===at?' is-on':''}" data-cs-wu-pain="${i}" onclick="cwWarmupView('pain',${i})"><span class="cs-wu-name">${csEsc(csWuName(x.name))}</span></button>`).join('')}</div>
      <p class="cs-wu-hint">Ból jest ostry albo narasta? Nie zaczynaj treningu i skontaktuj się z lekarzem lub fizjoterapeutą.</p>
    </div></div>
    <div class="cs-ex-foot"><button type="button" class="cs-btn cs-btn-primary" data-cs-wu-painsend onclick="cwWarmupPain()">Pomiń je i powiadom trenera</button></div></div>`;
}
function csWarmupHTML(cw){
  const w=cw.warmup||{items:[],done:[]};
  if(w.view==='how'&&w.items[w.at])return csWarmupHowHTML(w);
  if(w.view==='pain'&&w.items.length)return csWarmupPainHTML(w);
  const n=w.done.filter(Boolean).length;
  const rows=w.items.map((it,i)=>{const h=csWuHow(it.name),pain=(w.pain||[]).includes(i);return `<div class="cs-wu-item"><button type="button" role="checkbox" aria-checked="${w.done[i]?'true':'false'}" class="cs-wu-row${w.done[i]?' is-done':''}" data-cs-wu="${i}" onclick="cwWarmupToggle(${i})"><span class="cs-wu-box" aria-hidden="true">${csIcon('check',18)}</span><span class="cs-wu-name">${csEsc(csWuName(it.name))}</span>${pain?'<span class="cs-wu-dose is-pain">Zgłoszono ból</span>':it.dose?`<span class="cs-wu-dose">${csEsc(it.dose)}</span>`:''}</button>${h.steps.length||h.url?`<button type="button" class="cs-wu-how" data-cs-wu-how="${i}" aria-label="Jak zrobić: ${csEsc(csWuName(it.name))}" onclick="cwWarmupView('how',${i})">Jak?</button>`:''}</div>`;}).join('');
  return `<div class="cs-ex cs-wu">
    <div class="cs-ex-top">
      <button type="button" class="cs-back-btn" onclick="cwClose()">${csIcon('back',20)}<span>Wyjdź</span></button>
      <span class="cs-ex-pos">Rozgrzewka</span>
      <span class="cs-ex-clock" aria-hidden="true"></span>
    </div>
    <div class="cs-ex-scroll"><div class="cs-ex-body">
      <div class="cs-eyebrow">OD TWOJEGO TRENERA</div>
      <h2 class="cs-ex-name">Najpierw rozgrzewka</h2>
      ${w.note?`<p class="cs-key-note" role="note"><b>Trener:</b> ${csEsc(w.note)}</p>`:''}
      <p class="cs-wu-hint">Zaznacz, co już zrobione.${w.minutes?' Zajmie to ok. '+Number(w.minutes)+' min.':''}</p>
      <div class="cs-wu-list" role="group" aria-label="Ćwiczenia rozgrzewki">${rows}</div>
      <p class="cs-wu-count" data-cs-wu-count aria-live="polite">Zrobione: ${n} z ${w.items.length}</p>
    </div></div>
    <div class="cs-ex-foot">
      <button type="button" class="cs-link cs-wu-skip" onclick="cwWarmupView('pain',Math.max(0,window._cw.warmup.done.indexOf(false)))">Coś boli</button>
      <button type="button" class="cs-btn cs-btn-primary" data-cs-primary="warmup" onclick="cwWarmupFinish(false)">Zacznij trening</button>
      <button type="button" class="cs-link cs-wu-skip" onclick="cwWarmupFinish(true)">Pomiń rozgrzewkę</button>
    </div>
  </div>`;
}
window.csClientWarmup=csClientWarmup;window.cwStartFlow=cwStartFlow;window.cwWarmupToggle=cwWarmupToggle;window.cwWarmupFinish=cwWarmupFinish;window.csWarmupHTML=csWarmupHTML;window.cwWarmupView=cwWarmupView;window.cwWarmupHowDone=cwWarmupHowDone;window.cwWarmupPain=cwWarmupPain;

/* ---------- Podsumowanie po treningu ---------- */
function csFinishStats(cw){
  const exs=(cw&&cw.exercises)||[];
  const rows=exs.map(ex=>{const sets=ex.sets||[];const d=sets.filter(s=>s&&s.done).length;return {name:ex.name||'',done:d,total:sets.length,skipped:!!ex.skipped};});
  return {rows,exDone:rows.filter(r=>r.done>0).length,exTotal:rows.length,setsDone:rows.reduce((a,r)=>a+r.done,0),setsTotal:rows.reduce((a,r)=>a+r.total,0),elapsed:(cw&&cw.elapsed)||0};
}
function csWarmupSummary(log){
  if(!log||!Array.isArray(log.items)||!log.items.length)return '';
  const n=(log.done||[]).filter(Boolean).length;
  return (log.skipped?'pominięta':n===log.items.length?'zrobiona':('zrobione '+n+' z '+log.items.length))+(Array.isArray(log.pain)&&log.pain.length?' · ból: '+log.pain.join(', '):'');
}
function cwSetFeel(v){
  const cw=window._cw;if(!cw)return;
  cw.feel=cw.feel===v?0:v;
  if(typeof cwWriteLocal==='function')cwWriteLocal(cw);
  document.querySelectorAll('[data-cs-feel]').forEach(b=>{const on=Number(b.dataset.csFeel)===cw.feel;b.classList.toggle('is-on',on);b.setAttribute('aria-pressed',on?'true':'false');});
}
function cwFinishConfirm(){const cw=window._cw;if(!cw)return;cw.finishPrompt=false;cw.finishOk=true;if(typeof cwWriteLocal==='function')cwWriteLocal(cw);cwRender();}
/** Progress Lab A04-01: czy w tym treningu zgłoszono ból (cw.issues z client-pain.js) — wtedy koniec bez gratulacji. */
function csFinishHurt(cw){
  try{return !!(cw&&((cw.issues||[]).some(x=>x&&(x.area||x.level||x.type==='pain'||x.pain))||(cw.exercises||[]).some(e=>e&&(e.pain||/ból/i.test(String(e.skipReason||''))))));}catch(e){return false;}
}
window.csFinishHurt=csFinishHurt;
function csHurtFinishText(){
  const g=typeof chGender==='function'?chGender():'';
  return 'Dobrze, że '+(g==='m'?'przerwałeś':g==='f'?'przerwałaś':'przerwano ćwiczenie')+'. Trener dostał zgłoszenie i odezwie się do Ciebie.';
}
window.csHurtFinishText=csHurtFinishText;
function csFinishHTML(cw){
  const st=csFinishStats(cw);
  const cl=(window.CL||[]).find(x=>x&&x.id===window._clientId);
  const hurt=csFinishHurt(cw),quiet=hurt||!(typeof csFinishStats==='function'?csFinishStats(cw).setsDone:1);
  const motiv=quiet?(hurt?csHurtFinishText():'Nie zapisano żadnej serii.'):(cl&&typeof csMotivation==='function'?csMotivation(cl,true):'');
  const wu=csWarmupSummary(cw.warmupLog);
  const R=window.SESSION_RATING||{1:{emoji:'😓',label:'Bardzo ciężko'},2:{emoji:'😐',label:'Ciężko'},3:{emoji:'🙂',label:'OK'},4:{emoji:'💪',label:'Dobre'},5:{emoji:'🔥',label:'Świetne'}};
  const rows=st.rows.map(r=>`<li class="cs-sum-row${r.skipped?' is-skipped':r.done>=r.total&&r.total?' is-done':''}"><span class="cs-sum-name">${csEsc(csShortName(r.name))}</span><span class="cs-sum-st">${r.skipped?'pominięte':r.done?r.done+' z '+r.total+' '+csPlural(r.total,'serii','serii','serii'):'nie wykonano'}</span></li>`).join('');
  return `<div class="cs-ex cs-sum">
    <div class="cs-ex-top">
      <button type="button" class="cs-back-btn" aria-label="Wróć do listy ćwiczeń" onclick="cwToOverview()">${csIcon('back',20)}<span>Trening</span></button>
      <span class="cs-ex-pos">Podsumowanie</span>
      <span class="cs-ex-clock" aria-hidden="true"></span>
    </div>
    <div class="cs-ex-scroll"><div class="cs-ex-body">
      <div class="cs-sum-head"><div class="cs-finish-check" aria-hidden="true">${csIcon('check',40)}</div>
        <h2 class="cs-finish-title">${quiet?'Trening zakończony':'Trening zrobiony!'}</h2>${motiv?`<p class="cs-finish-msg">${csEsc(motiv)}</p>`:''}</div>
      <div class="cs-sum-stats" data-cs-sum-stats>
        <div><b>${st.exDone} z ${st.exTotal}</b><span>ćwiczeń</span></div>
        <div><b>${st.setsDone}</b><span>${csPlural(st.setsDone,'seria','serie','serii')}</span></div>
        <div><b>${typeof cwFmt==='function'?cwFmt(st.elapsed):''}</b><span>czas</span></div>
      </div>
      ${(()=>{const pf=csProgressFacts(cw);return pf.length?`<section class="cs-sum-prog" data-cs-progress aria-label="Twój postęp"><h3>Twój postęp</h3><ul>${pf.map(x=>`<li>${csEsc(x)}</li>`).join('')}</ul></section>`:'';})()}
      <ul class="cs-sum-list" aria-label="Wykonane ćwiczenia">${rows}</ul>
      ${wu?`<p class="cs-sum-wu">Rozgrzewka: ${csEsc(wu)}</p>`:''}
      <div class="cs-sum-feel" role="group" aria-label="Jak się czułeś na treningu? (opcjonalnie)">
        <p class="cs-sum-q">Jak się czułeś na treningu? <em>opcjonalnie</em></p>
        <div class="cs-feel-opts">${[1,2,3,4,5].map(v=>`<button type="button" data-cs-feel="${v}" class="${cw.feel===v?'is-on':''}" aria-pressed="${cw.feel===v?'true':'false'}" onclick="cwSetFeel(${v})"><span aria-hidden="true">${csEsc(R[v].emoji)}</span>${csEsc(R[v].label)}</button>`).join('')}</div>
      </div>
      <details class="cs-sum-more"${cw.rating?' open':''}><summary>Jak ciężki był trening? (1–10, opcjonalnie)</summary>
        <div class="cs-rate-opts">${[1,2,3,4,5,6,7,8,9,10].map(n=>`<button type="button" class="${cw.rating===n?'is-on':''}" aria-label="Trudność treningu: ${n} na 10" aria-pressed="${cw.rating===n?'true':'false'}" onclick="cwRate(${n})">${n}</button>`).join('')}</div>
      </details>
      <label class="cs-sum-note"><span>Komentarz dla trenera <em>opcjonalnie</em></span>
        <textarea rows="3" maxlength="1000" aria-label="Komentarz dla trenera, opcjonalnie" placeholder="Np. ciężar był w sam raz, bark bez bólu" oninput="window._cw.note=this.value;if(typeof cwWriteLocal==='function')cwWriteLocal(window._cw)">${csEsc(cw.note||'')}</textarea></label>
      <div class="cw-sync-state${cw.syncState==='local'?' is-local':''}${cw.syncState==='error'?' is-error':''}" role="status" aria-live="polite">${csEsc(typeof cwSyncStateText==='function'?cwSyncStateText(cw):'')}</div>
    </div></div>
    <div class="cs-ex-foot">
      <button type="button" class="cs-btn cs-btn-primary" data-cs-primary="finish" onclick="cwFinish(${cw.finishOk?'true':''})">Zapisz i wyślij do trenera</button>
    </div>
  </div>`;
}
window.csFinishStats=csFinishStats;window.csFinishHTML=csFinishHTML;window.cwSetFeel=cwSetFeel;window.cwFinishConfirm=cwFinishConfirm;window.csWarmupSummary=csWarmupSummary;

/* ---------- Informacja dla trenera: wiadomość w czacie aplikacji z kolejką na telefonie ----------
 * Bez sieci wiadomość czeka w localStorage i wysyła się po powrocie połączenia (stałe id = bez duplikatów).
 * To jedyny kanał do trenera: nie ma tu powiadomień push ani WhatsApp i ekran mówi to wprost. */
const CS_OUTBOX_PREFIX='progress-live-client-outbox-v1:';
function csOutboxKey(){return CS_OUTBOX_PREFIX+(window._uid||'guest')+':'+(window._clientId||'');}
function csOutboxRead(){try{const v=JSON.parse(localStorage.getItem(csOutboxKey())||'[]');return Array.isArray(v)?v:[];}catch(e){return [];}}
function csOutboxSave(list){try{localStorage.setItem(csOutboxKey(),JSON.stringify(list.slice(-20)));return true;}catch(e){return false;}}
function csTrainerNoticeText(cw){
  const st=csFinishStats(cw);
  const R=window.SESSION_RATING||{};
  const wu=csWarmupSummary(cw.warmupLog);
  return ['Zrobiłem trening: '+(cw.dayName||'Trening'),
    'Serie: '+st.setsDone+' z '+st.setsTotal+' · ćwiczenia: '+st.exDone+' z '+st.exTotal+' · czas '+Math.max(1,Math.round(st.elapsed/60))+' min',
    wu?'Rozgrzewka: '+wu:'',
    cw.readiness&&typeof readySummary==='function'?'Przed treningiem: '+readySummary(cw.readiness):'',
    cw.variant&&typeof xpSummary==='function'&&xpSummary(cw.variant)?'Wariant: '+xpSummary(cw.variant):'',
    ...(cw.exercises||[]).filter(e=>e.plannedName&&e.plannedName!==e.name).map(e=>'Zamiana: '+e.plannedName+' → '+e.name+(e.swapSource==='base'?' (propozycja z Bazy Progress)':'')),
    ...csProgressFacts(cw).filter(x=>!/trening w tym miesiącu/.test(x)).map(x=>'Postęp: '+x),
    ...(typeof csHelpNoticeLines==='function'?csHelpNoticeLines(cw):[]),
    cw.feel&&R[cw.feel]?'Samopoczucie: '+R[cw.feel].emoji+' '+R[cw.feel].label:'',
    cw.rating?'Trudność: '+cw.rating+'/10':'',
    String(cw.note||'').trim()].filter(Boolean).join('\n').slice(0,2000);
}
async function csOutboxFlush(){
  const list=csOutboxRead();if(!list.length)return {};
  const out={};
  if(typeof navigator!=='undefined'&&navigator.onLine===false){list.forEach(m=>{out[m.id]='pending';});return out;}
  const keep=[];
  for(const m of list){
    let ok=false;
    try{
      if(typeof clientConfirmWrite==='function'&&typeof captureClientTenantSession==='function'&&typeof withTrainer==='function'){
        const msg=withTrainer({id:m.id,clientId:window._clientId,text:m.text,out:false,kind:'direct',time:m.time,createdAt:m.createdAt});
        ok=!!(await clientConfirmWrite('messages',msg,captureClientTenantSession()));
        if(ok){window.MSGS=window.MSGS||{};const arr=window.MSGS[window._clientId]=window.MSGS[window._clientId]||[];if(!arr.some(x=>x&&x.id===msg.id))arr.push(msg);}
      }
    }catch(e){ok=false;}
    out[m.id]=ok?'sent':'pending';
    if(!ok)keep.push({...m,tries:(m.tries||0)+1});
  }
  csOutboxSave(keep.concat(csOutboxRead().filter(m=>!list.some(x=>x.id===m.id))));
  return out;
}
/** Kolejkuje informację o treningu i od razu próbuje ją wysłać. Zwraca 'sent' | 'pending'. */
async function csTrainerNotice(text,sessionId){
  const id='msg_'+String(sessionId||Date.now()).replace(/[^A-Za-z0-9_.:@-]/g,'_').slice(0,190);
  return csOutboxQueue(id,text,sessionId);
}
/** Wiadomość do trenera przez kolejkę na telefonie (stałe id = bez duplikatów). Zwraca 'sent' | 'pending' | 'error'. */
async function csOutboxQueue(id,text,sessionId){
  const now=new Date();
  const list=csOutboxRead().filter(m=>m.id!==id);
  list.push({id,text,sessionId:sessionId||'',createdAt:now.toISOString(),time:now.toLocaleTimeString('pl',{hour:'2-digit',minute:'2-digit'})});
  if(!csOutboxSave(list))return 'error';
  const res=await csOutboxFlush();
  return res[id]||'pending';
}
window.csOutboxQueue=csOutboxQueue;
window.csTrainerNoticeText=csTrainerNoticeText;window.csOutboxFlush=csOutboxFlush;window.csTrainerNotice=csTrainerNotice;window.csOutboxRead=csOutboxRead;
if(typeof window.addEventListener==='function')window.addEventListener('online',()=>{csOutboxFlush().then(()=>{if(window._cwDone)csDoneRefresh();});});

/* ---------- Ekran po zapisie: co się zapisało i czy trener dostał informację ---------- */
function csDoneOpen(cw,noticePromise){
  const st=csFinishStats(cw);
  window._cwDone={dayName:cw.dayName||'Trening',stats:st,sync:cw.syncState,denied:!!cw.syncDenied,sessionId:cw.sessionId||'',notice:'sending',noticeId:'msg_'+String(cw.sessionId||'').replace(/[^A-Za-z0-9_.:@-]/g,'_').slice(0,190)};
  const wrap=document.getElementById('clive-player');if(wrap)wrap.hidden=false;
  document.body.classList.add('cw-playing');
  // Progress Tree: stan drzewa przed / po treningu (animacja wzrostu, głos tylko przy włączonym asystencie).
  if(typeof ptDoneAttach==='function')ptDoneAttach(cw);
  csDoneRender();
  // Progress Voice: podsumowanie; „zapisano” tylko po synchronizacji, „trener otrzymał” tylko po potwierdzeniu wysłania.
  if(typeof pvEmit==='function'){
    const ws=typeof pvWorkoutStats==='function'?pvWorkoutStats(cw):{};
    pvEmit('WORKOUT_COMPLETE',{exDone:st.exDone,minutes:Math.max(1,Math.round((st.elapsed||0)/60)),...ws});
    if(cw.syncState==='synced')pvEmit('WORKOUT_SAVED');
  }
  if(noticePromise&&typeof noticePromise.then==='function')noticePromise.then(r=>{if(window._cwDone){window._cwDone.notice=r||'pending';csDoneRender();if(r==='sent'&&typeof pvEmit==='function')pvEmit('COACH_NOTIFIED');}}).catch(()=>{if(window._cwDone){window._cwDone.notice='pending';csDoneRender();}});
}
function csDoneRefresh(){
  const d=window._cwDone;if(!d)return;
  if(d.notice==='pending'&&!csOutboxRead().some(m=>m.id===d.noticeId))d.notice='sent';
  // Trening wysłany po powrocie sieci: szkic tej sesji zniknął z telefonu.
  if(d.sync!=='synced'&&typeof cwReadLocal==='function'){const dr=cwReadLocal();if(!dr||!dr.state||dr.state.sessionId!==d.sessionId)d.sync='synced';}
  csDoneRender();
}
function csDoneStatusHTML(d){
  // W02: trwała odmowa serwera — nie obiecujemy wysyłki, która się nie uda.
  const sync=d.sync==='synced'?{cls:'is-ok',t:'Trening zapisany i zsynchronizowany.'}
    :d.denied?{cls:'is-error',t:'Serwer nie przyjął zapisu treningu. Wynik zostaje w telefonie — daj znać trenerowi.'}
    :{cls:'is-local',t:'Trening zapisany na telefonie. Wyślemy go sami, gdy wróci połączenie.'};
  const n=d.notice==='sent'?{cls:'is-ok',t:'Trener dostał informację w aplikacji (wiadomość w czacie).'}
    :d.notice==='sending'?{cls:'',t:'Wysyłamy informację do trenera…'}
    :d.notice==='error'?{cls:'is-error',t:'Nie udało się przygotować informacji dla trenera. Napisz do niego w czacie.'}
    :{cls:'is-local',t:'Informacja dla trenera czeka na połączenie. Wyślemy ją sami, gdy wrócisz do sieci.'};
  return `<ul class="cs-done-status" data-cs-done-status>
    <li class="${sync.cls}" data-cs-done-sync>${csEsc(sync.t)}</li>
    <li class="${n.cls}" data-cs-done-notice="${csEsc(d.notice)}">${csEsc(n.t)}</li>
    <li class="is-info">Trener zobaczy wiadomość w aplikacji. Powiadomienie na telefon dostanie tylko wtedy, gdy włączył je u siebie. WhatsApp do trenera nie jest używany.</li>
  </ul>`;
}
function csDoneRender(){
  const el=document.getElementById('clive-player-inner');const d=window._cwDone;
  if(!el||!d)return;
  el.classList.add('cw-ex-mode');
  el.innerHTML=`<div class="cs-ex cs-done">
    <div class="cs-ex-top"><span class="cs-ex-pos">${d.notice==='sent'&&d.sync==='synced'?'Wysłano':'Zapisano'}</span></div>
    <div class="cs-ex-scroll"><div class="cs-ex-body">
      <div class="cs-sum-head"><div class="cs-finish-check" aria-hidden="true">${csIcon('check',40)}</div>
        <h2 class="cs-finish-title">${csEsc(d.dayName)}</h2>
        <p class="cs-finish-msg">${d.stats.setsDone} ${csPlural(d.stats.setsDone,'seria','serie','serii')} · ${typeof cwFmt==='function'?cwFmt(d.stats.elapsed):''}</p></div>
      ${window._ptDone?'<div data-pt-done-slot></div>':''}
      ${csDoneStatusHTML(d)}
    </div></div>
    <div class="cs-ex-foot"><button type="button" class="cs-btn cs-btn-primary" data-cs-primary="done" onclick="csDoneClose()">Gotowe</button></div>
  </div>`;
  if(typeof ptDoneMount==='function')ptDoneMount(el);
}
function csDoneClose(){
  window._cwDone=null;
  if(typeof pvStop==='function')pvStop();
  window._ptDone=null;
  const wrap=document.getElementById('clive-player');if(wrap)wrap.hidden=true;
  document.body.classList.remove('cw-playing');
  const el=document.getElementById('clive-player-inner');if(el){el.classList.remove('cw-ex-mode');el.innerHTML='';}
  if(typeof renderClientLive==='function')renderClientLive();
}
window.csDoneOpen=csDoneOpen;window.csDoneClose=csDoneClose;window.csDoneRender=csDoneRender;window.csDoneRefresh=csDoneRefresh;


/* ---------- Postęp w podsumowaniu: tylko porównanie z poprzednim razem, bez zgadywania ---------- */
function csNumVal(v){const n=Number.parseFloat(String(v==null?'':v).replace(',','.'));return Number.isFinite(n)?n:0;}
function csBestSet(sets){
  let best=null;
  (sets||[]).forEach(x=>{if(!x)return;const kg=csNumVal(x.kg),r=csNumVal(x.reps);if(r<=0)return;if(!best||kg>best.kg||(kg===best.kg&&r>best.reps))best={kg,reps:r};});
  return best;
}
/** Najwyżej 2 poprawy względem poprzedniego razu (więcej kg albo więcej powtórzeń przy tym samym ciężarze) + liczba treningów w miesiącu. */
function csProgressFacts(cw){
  if(!cw||!Array.isArray(cw.exercises))return [];
  const work=x=>typeof isWorkingSet!=='function'||isWorkingSet(x);
  const found=[];
  cw.exercises.forEach(ex=>{
    if(!ex||ex.skipped)return;
    const now=csBestSet((ex.sets||[]).filter(x=>x&&x.done&&work(x)));
    const prev=csBestSet((ex.lastSets||[]).filter(work));
    if(!now||!prev)return;
    const unit=typeof exLoadUnit==='function'?exLoadUnit(ex):'kg';
    const weight=typeof isWeightLoadUnit!=='function'||isWeightLoadUnit(unit);
    const name=csShortName(ex.name);
    if(weight&&prev.kg>0&&now.kg>prev.kg){
      const d=Math.round((now.kg-prev.kg)*100)/100;
      found.push({score:100+d,text:name+': +'+csNum(d)+' kg ('+csNum(now.kg)+' kg × '+now.reps+')'});
    }else if(now.kg===prev.kg&&now.reps>prev.reps){
      const d=now.reps-prev.reps;
      found.push({score:d,text:unit==='sec'?name+': +'+d+' s':name+': +'+d+' '+csPlural(d,'powtórzenie','powtórzenia','powtórzeń')+(weight&&now.kg>0?' przy tym samym ciężarze':'')});
    }
  });
  found.sort((a,b)=>b.score-a.score);
  const lines=found.slice(0,2).map(x=>x.text);
  const c=(window.CL||[]).find(x=>x&&x.id===window._clientId);
  if(c){
    const month=csToday().slice(0,7);
    const n=csDoneDays(c,{id:cw.sessionId,date:csToday()}).filter(d=>d.slice(0,7)===month).length;
    lines.push('To Twój '+n+'. trening w tym miesiącu.');
  }
  return lines;
}
window.csProgressFacts=csProgressFacts;

/* ---------- Powrót bez wyrzutów: opuszczony trening z ostatnich 3 dni ---------- */
const CS_WD_IN=['w niedzielę','w poniedziałek','we wtorek','w środę','w czwartek','w piątek','w sobotę'];
function csMissedRecent(c){
  const plan=c&&typeof capClientPlan==='function'?capClientPlan(c):null;
  if(!plan)return null;
  // Tylko dni z harmonogramu klienta z ostatnich 3 dni (także z poprzedniego tygodnia), po starcie planu.
  const wds=typeof clientPreferredWeekdays==='function'?clientPreferredWeekdays(c):null;
  if(!wds||!wds.length)return null;
  const today=csToday(),planStart=String(plan.startDate||plan.createdAt||'').slice(0,10);
  // Każdy trening tego dnia się liczy (sam w aplikacji, z trenerem, na sali) — odwołane nie.
  const done=(window.SE||[]).filter(x=>x&&x.clientId===c.id&&x.date&&!['cancelled','canceled','in_progress'].includes(String(x.status||'')));
  let row=null;
  for(let i=1;i<=3&&!row;i++){
    const d=csAddDays(today,-i);
    if(planStart&&d<planStart)break;
    if(wds.includes(csDow(d))&&!done.some(x=>x.date===d))row={date:d};
  }
  if(!row)return null;
  if(done.some(x=>x.date>row.date))return null;
  const train=typeof planTrainingDayIdxs==='function'?planTrainingDayIdxs(plan):[];
  let idx=typeof suggestedPlanDayIdx==='function'?suggestedPlanDayIdx(c.id,plan):train[0];
  const ok=i=>{const d=(plan.days||[])[i];return d&&!d.rest&&(d.exercises||[]).length;};
  if(!ok(idx))idx=train.find(ok);
  if(idx==null||!ok(idx))return null;
  const when=row.date===csAddDays(today,-1)?'wczoraj':CS_WD_IN[csDow(row.date)];
  return {plan,dayIdx:idx,date:row.date,when,title:csDayTitle(plan.days[idx],idx).title};
}
function csMissedCardHTML(m){
  return `<section class="cs-card" data-cs-missed><div class="cs-eyebrow">BEZ PRESJI</div>
    <h2 class="cs-card-title">Nie udało się ${csEsc(m.when)}?</h2>
    <p class="cs-card-text">Nic straconego. Możesz zrobić ten trening dziś albo umówić z trenerem nowy termin.</p>
    <button type="button" class="cs-btn cs-btn-primary" onclick="csStart('${csEsc(m.plan.id)}',${Number(m.dayIdx)})">${CS_PLAY_ICON}Zrób trening dziś</button>
    <button type="button" class="cs-btn cs-btn-secondary" onclick="${csChatVisible()?'csBookTraining()':csTrainerAction()}">Wybierz nowy termin</button></section>`;
}
function csMissedPlanHTML(c){
  const st=csTodayState(c);
  if(st.inProgress||st.slot.kind==='done'||st.slot.kind==='workout')return '';
  const m=csMissedRecent(c);
  if(!m)return '';
  return `<div class="cs-missed-line" data-cs-missed-plan><p>Nie udało się ${csEsc(m.when)}? Możesz zrobić ten trening dziś.</p>
    <button type="button" class="cs-btn cs-btn-secondary" onclick="csStart('${csEsc(m.plan.id)}',${Number(m.dayIdx)})">Zrób trening dziś</button></div>`;
}
window.csMissedRecent=csMissedRecent;window.csMissedCardHTML=csMissedCardHTML;
