/* Panel klienta „Prowadzony” (gałąź feature/panel-klienta-prowadzony, wizualizacja Piotra 7.12):
 * maksymalna prostota dla początkującego — aplikacja prowadzi krok po kroku.
 *
 *  1) Dzisiaj (`cgdTodayHTML`): „Dzień dobry, [imię]” → JEDNA karta dzisiejszego treningu (nazwa, partie, czas,
 *     postęp „0/6”, czerwony „Rozpocznij trening”) → tylko dwa małe wiersze: „Wiadomość od trenera” i „Seria treningów”.
 *     Bez płatności, kafelków i statystyk — zadania, spotkanie, płatności, dieta i Academy są w „Więcej” (sekcja „Na dziś”).
 *  2) Trening (`cgdExerciseHTML`): nazwa treningu, „Ćwiczenie k z n”, pasek postępu, wyciszenie głosu → film/zdjęcie,
 *     nazwa, jedna krótka wskazówka → „Seria k z n”, „Poprzednio: …”, duże pola Ciężar | Powtórzenia → jeden czerwony
 *     „Zatwierdź serię” → pod nim przerwa liczona automatycznie z pauzą / wznowieniem → link „Historia” (i „Pomoc”).
 *     Przerwa jest na tym samym ekranie (cwStartRest → restOnEx), dawny ekran przerwy z kółkiem zostaje pod ?today=d.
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
  function cgdWorkoutName(cw){
    const plan=(window.PL||[]).find(p=>p&&p.id===cw.planId);
    const day=plan&&(plan.days||[])[Number(cw.dayIdx)];
    if(day&&typeof csDayTitle==='function'){const t=csDayTitle(day,Number(cw.dayIdx)||0).title;if(t)return t;}
    return String(cw.dayName||'Trening');
  }
  /** Jedna krótka wskazówka: notatka trenera z planu → zatwierdzona wskazówka trenera → pierwsze zdanie opisu z biblioteki.
   *  Tryb „Samodzielnie” = bez wskazówki. Szkice AI nigdy nie trafiają do klienta (ccFind approvedOnly). */
  function cgdTip(cw,ex){
    const s=typeof cgSettings==='function'?cgSettings():null;
    if(s&&s.mode==='self')return '';
    // Krótko: zdania z początku, razem do ok. 90 znaków (jedno dłuższe zdanie zostaje, ucięte na 150).
    const short=t=>{
      t=String(t||'').replace(/\s+/g,' ').trim();
      const parts=t.split(/(?<=[.!?])\s+/).filter(Boolean);
      let out='';for(const p of parts){if(out&&(out+' '+p).length>90)break;out=out?out+' '+p:p;}
      out=out||t;return out.length>150?out.slice(0,147).trim()+'…':out;
    };
    const note=typeof csNoteInfo==='function'?csNoteInfo(ex):null;
    if(note&&note.full&&!note.key&&ex&&ex.note)return short(note.body||note.full);
    const cue=typeof ccFind==='function'?ccFind(ex&&ex.name,{approvedOnly:true}):null;
    if(cue&&Array.isArray(cue.move)&&cue.move.length){
      const setIdx=Math.max(0,((ex&&ex.sets)||[]).findIndex(x=>!x.done));
      const line=typeof cgMoveLine==='function'?cgMoveLine(cue,setIdx,s&&s.mode):cue.move[0];
      if(line)return short(line);
    }
    const lib=typeof csTechHowTip==='function'?csTechHowTip(ex):'';
    return lib?short(lib):'';
  }
  /** „Poprzednio: 20 kg × 10” — ta sama seria z ostatniego treningu z tym ćwiczeniem (bez trwającej sesji). */
  function cgdPrev(cw,ex,fi,fmt){
    let h=null;try{h=typeof csExHistory==='function'?csExHistory(cw,ex)[0]:null;}catch(e){h=null;}
    const hs=h&&h.sets?(h.sets[fi]||h.sets[h.sets.length-1]):null;
    if(hs)return fmt(hs.kg,hs.reps);
    if((ex.lastKg!=null&&ex.lastKg!=='')||(ex.lastReps!=null&&ex.lastReps!==''))return fmt(ex.lastKg,ex.lastReps);
    return '';
  }
  function cgdRestRow(cw,ex,s,fi,allDone){
    const running=cw.restOnEx&&(window._cwRestTimer||cw.restPaused);
    if(running){
      const fin=!cw.restPaused&&cw.restLeft>0&&cw.restLeft<=5;
      return `<div class="cs-g-rest${cw.restPaused?' is-paused':''}${fin?' is-final':''}" data-cs-g-rest role="group" aria-label="Przerwa">
        <span class="cs-g-rest-l">${ico('g_timer',22)}<span>${cw.restPaused?'Pauza':'Przerwa'}</span></span>
        <b class="cs-g-rest-num" id="cw-rest-num" role="timer" aria-label="Pozostały czas przerwy">${typeof csRestClock==='function'?csRestClock(cw.restLeft):cw.restLeft}</b>
        <button type="button" class="cs-g-rest-btn" data-cs-g-pause aria-pressed="${cw.restPaused?'true':'false'}" aria-label="${cw.restPaused?'Wznów przerwę':'Wstrzymaj przerwę'}" onclick="${cw.restPaused?'cgdRestResume()':'cgdRestPause()'}">${ico(cw.restPaused?'g_play':'g_pause',22)}</button>
        <button type="button" class="cs-g-rest-btn is-skip" data-cs-g-skip aria-label="Zakończ przerwę i przejdź do serii" onclick="cgdRestSkip()">${ico('g_skip',22)}</button>
      </div><div class="sr-only" id="cw-rest-live" aria-live="polite"></div>`;
    }
    if(allDone||!s)return '';
    const sets=ex.sets||[];
    const next=sets[fi+1]||null;
    const lastOfAll=!next&&!(cw.exercises||[]).some((e,i)=>i!==cw.exIdx&&e&&!e.skipped&&(e.sets||[]).some(x=>!x.done));
    if(lastOfAll)return '';
    let sec=0;try{sec=typeof restSecAfterSet==='function'?restSecAfterSet(ex,s,next):0;}catch(e){sec=0;}
    sec=sec||Number(ex.restSec)||0;
    if(!(sec>0))return '';
    return `<p class="cs-g-rest is-idle" data-cs-g-rest-plan>${ico('g_timer',20)}<span>Po zatwierdzeniu: przerwa <b>${esc(typeof csRestClock==='function'?csRestClock(sec):sec+' s')}</b></span></p>`;
  }
  function cgdExerciseHTML(cw,ex,cgNote){
    const n=cw.exercises.length,idx=cw.exIdx;
    const sets=ex.sets||[];
    const cur=sets.findIndex(x=>!x.done);
    const allDone=cur<0||!!ex.skipped;
    const isLast=!(cw.exercises||[]).some((e,i)=>i>idx&&e&&!e.skipped&&(e.sets||[]).some(x=>!x.done))&&idx===n-1;
    if(cw.editSet&&cw.editSet.exIdx!==idx)cw.editSet=null;
    const ed=cw.editSet&&cw.editSet.exIdx===idx&&sets[cw.editSet.setIdx]&&sets[cw.editSet.setIdx].done?cw.editSet.setIdx:-1;
    const editing=ed>=0;
    const fi=editing?ed:cur;
    const unit=typeof exLoadUnit==='function'?exLoadUnit(ex):'kg';
    const loadLbl=typeof loadUnitShortLabel==='function'?loadUnitShortLabel(unit):'kg';
    const weightUnit=typeof isWeightLoadUnit!=='function'||isWeightLoadUnit(unit);
    const timed=unit==='sec';
    const showFields=editing||!allDone;
    const s=showFields?sets[fi]:(sets[sets.length-1]||{});
    const setNo=s&&s.setNo!=null?s.setNo:(fi+1);
    const kindTag=s&&s.kind&&s.kind!=='work'?((typeof setKindBadge==='function'&&setKindBadge(s.kind))||s.kind):'';
    const fmt=(kg,reps)=>{
      const r=reps!=null&&reps!==''?num(reps):'';
      if(timed)return r?r+' s':'';
      const k=kg!=null&&kg!==''&&Number.parseFloat(String(kg).replace(',','.'))>0?num(kg)+' '+(weightUnit?'kg':loadLbl):'';
      return k&&r?k+' × '+r:(k||(r?r+' powt.':''));
    };
    // Pasek postępu całego treningu: zapisane serie / wszystkie serie (pominięte ćwiczenie = zrobione).
    const allSets=(cw.exercises||[]).reduce((a,e)=>a+((e&&e.sets)||[]).length,0);
    const doneSets=(cw.exercises||[]).reduce((a,e)=>a+(e&&e.skipped?((e.sets||[]).length):((e&&e.sets)||[]).filter(x=>x.done).length),0);
    const pct=allSets?Math.round(doneSets/allSets*100):0;
    const name=String(ex.name||'');const nm=name.match(/^(.*?\S)\s*(\([^()]*\))\s*$/);
    const tip=showFields&&!editing?cgdTip(cw,ex):'';
    const note=typeof csNoteInfo==='function'?csNoteInfo(ex):{};
    const others=(()=>{const g=typeof ssGroupIdxs==='function'?ssGroupIdxs(cw.exercises,idx):[];return g.filter(i=>i!==idx).map(i=>cw.exercises[i]).filter(Boolean);})();
    const prev=showFields&&!editing?cgdPrev(cw,ex,fi,fmt):'';
    // Film / zdjęcie: ta sama ramka co dotąd (▶ gra w ramce, ⤢ pełny ekran, małe okienko PiP), żeby działały csPlayInline / csVideoFull.
    const media=(()=>{try{return typeof exThumbUrl==='function'?String(exThumbUrl(ex.name)||''):'';}catch(e){return '';}})();
    const vidKind=typeof csInlineVideoKind==='function'?csInlineVideoKind(ex):'';
    const playing=vidKind&&cw.inlineVid===idx;
    const inPip=typeof csPipActiveFor==='function'&&csPipActiveFor(idx);
    const pipBtn=!inPip&&typeof csPipBtnHTML==='function'?csPipBtnHTML(ex):'';
    const frameInner=inPip&&typeof csPipNoteHTML==='function'?csPipNoteHTML(ex):playing&&typeof csInlineVideoHTML==='function'?csInlineVideoHTML(ex):(media?`<img src="${esc(media)}" alt="" loading="lazy" onerror="this.closest('.cs-a-video').classList.add('no-media');this.remove()">`:'');
    const video=(media||vidKind)?`<div class="cs-a-video cs-g-media${media||playing||inPip?'':' no-media'}${playing?' is-playing':''}${inPip?' is-pip':''}" data-cs-vframe data-cs-video>
        <div class="cs-video-frame" data-cs-media>${frameInner}</div>
        ${playing||inPip?'':`<button type="button" class="cs-a-play${vidKind?'':' cs-tech-btn'}" data-cs-play aria-label="${vidKind?'Odtwórz film techniki':'Jak wykonać ćwiczenie?'}" onclick="${vidKind?'csPlayInline()':"cwOpenSheet('tech')"}">${vidKind?`<span class="cs-video-play" aria-hidden="true">${typeof CS_PLAY_ICON!=='undefined'?CS_PLAY_ICON:'▶'}</span>`:`<span class="cs-a-tech">Jak wykonać ćwiczenie?</span>`}</button>`}
        ${vidKind&&!inPip?`<button type="button" class="cs-a-full" data-cs-full aria-label="Film na pełnym ekranie" onclick="csVideoFull()">${ico('expand',20)}</button>`:''}
        ${pipBtn}
      </div>`:'';
    const kgStep=weightUnit&&typeof csKgStep==='function'?csKgStep(ex,s&&s.kg):1;
    const repStep=timed?5:1;
    const err=cw.setError&&cw.setError.exIdx===idx&&cw.setError.setIdx===fi?cw.setError:null;
    const errAttr=f=>err&&err.field===f?' aria-invalid="true" aria-describedby="cs-set-err"':'';
    const plan=(s&&s._orig)||s||{};
    const range=ex.planReps&&/[-–]/.test(String(ex.planReps))&&!timed&&s&&s.kind!=='amrap'&&typeof csRange==='function'?csRange(ex.planReps):'';
    const planReps=timed?'':(s&&s.kind==='amrap'?'max':range);
    const hasRir=ex.rir!=null&&String(ex.rir)!=='';
    const rirPicked=s&&s.rirReported?String(s.rir||''):'';
    const showRir=showFields&&!editing&&(!!ex.rirRequired||(hasRir&&(cw.showRirQ||rirPicked)));
    const rirGoal=hasRir&&typeof csRirFriendly==='function'?csRirFriendly(ex.rir):'';
    const RIR=window.CS_RIR_OPTS||[['0','0'],['1','1'],['2','2'],['3','3'],['4+','4+']];
    const rirHTML=showRir?`<div class="cs-rir-q cs-g-rir" role="group" aria-label="Ile powtórzeń zostało w zapasie?${ex.rirRequired?' (wymagane)':' (opcjonalnie)'}">
        <p class="cs-g-rir-h">Ile powtórzeń dałbyś radę jeszcze zrobić?${rirGoal?` <b>Zalecane: ${esc(rirGoal)}</b>`:''}</p>
        <div class="cs-rir-opts">${RIR.map(([v,l])=>`<button type="button" data-rir="${v}" class="${rirPicked===v?'is-on':''}" aria-pressed="${rirPicked===v?'true':'false'}" aria-label="Zapas: ${esc(l)}" onclick="cwSetRir(${fi},'${v}')">${esc(l)}</button>`).join('')}</div></div>`
      :(showFields&&!editing&&hasRir?`<button type="button" class="cs-link cs-g-rir-link" data-cs-rir-toggle aria-expanded="false" onclick="cwToggleRirQ()">Ile zostało w zapasie? <span>(opcjonalnie)</span></button>`:'');
    const dots=sets.length>1?`<span class="cs-g-dots" role="group" aria-label="Serie: ${sets.length}">${sets.map((x,i)=>{
      const now=editing?i===ed:i===cur;
      const lbl='Seria '+(i+1)+(x.done?': zrobiona'+(editing&&i===ed?' (poprawiasz)':' — dotknij, aby poprawić'):now?': teraz':': do zrobienia');
      return `<button type="button" class="${(x.done?'is-done':'')+(now?' is-now':'')}" data-cs-set-pick="${i}" aria-label="${esc(lbl)}"${now?' aria-current="step"':''} onclick="cwPickSet(${i})"><span aria-hidden="true">${x.done&&!(editing&&i===ed)?'✓':i+1}</span></button>`;
    }).join('')}</span>`:'';
    const field=(kind)=>{
      if(kind==='kg'){
        const v=s?num(s.kg):'';
        return `<div class="cs-num cs-box cs-g-box" data-cs-box="kg"><span class="cs-g-box-l" id="cs-kg-lbl">${weightUnit?'Ciężar':esc(loadLbl)}</span>
          <div class="cs-g-box-in"><button type="button" class="cs-step" aria-label="Ciężar mniej o ${esc(num(kgStep))}" onclick="cwStepKg(${fi},-${kgStep})">−</button>
          <span class="cs-g-val"><input type="text" inputmode="decimal" enterkeyhint="next" autocomplete="off" data-cs-field="kg" aria-labelledby="cs-kg-lbl" aria-label="Seria ${esc(setNo)}: ciężar"${errAttr('kg')} value="${esc(v)}" placeholder="${weightUnit?'0':'—'}" onfocus="cwFieldFocus(this)" oninput="cwPatchSet(${fi},'kg',this.value)" onkeydown="cwFieldKey(event,0)"><small aria-hidden="true">${esc(weightUnit?'kg':loadLbl)}</small></span>
          <button type="button" class="cs-step" aria-label="Ciężar więcej o ${esc(num(kgStep))}" onclick="cwStepKg(${fi},${kgStep})">+</button></div></div>`;
      }
      const lbl=timed?'Czas':s&&s.kind==='amrap'?'Powtórzenia (max)':'Powtórzenia';
      return `<div class="cs-num cs-box cs-g-box" data-cs-box="reps"><span class="cs-g-box-l" id="cs-reps-lbl">${esc(lbl)}${planReps?` <em>plan ${esc(planReps)}</em>`:''}</span>
        <div class="cs-g-box-in"><button type="button" class="cs-step" aria-label="${timed?'Sekundy':'Powtórzenia'} mniej o ${repStep}" onclick="cwStepReps(${fi},-${repStep})">−</button>
        <span class="cs-g-val"><input type="text"${timed?'':' class="is-bare"'} inputmode="numeric" enterkeyhint="done" autocomplete="off" data-cs-field="reps" aria-label="Seria ${esc(setNo)}: ${timed?'sekundy':'powtórzenia'}"${errAttr('reps')} value="${esc(s?s.reps:'')}" placeholder="${s&&s.kind==='amrap'?'max':'0'}" onfocus="cwFieldFocus(this)" oninput="cwPatchSet(${fi},'reps',this.value)" onkeydown="cwFieldKey(event,1)">${timed?'<small aria-hidden="true">s</small>':''}</span>
        <button type="button" class="cs-step" aria-label="${timed?'Sekundy':'Powtórzenia'} więcej o ${repStep}" onclick="cwStepReps(${fi},${repStep})">+</button></div></div>`;
    };
    // Ciężar tylko gdy ma sens (sekundy / masa ciała bez obciążenia — samo pole czasu / powtórzeń).
    const needKg=!timed&&(weightUnit||loadLbl);
    const setBody=!showFields
      ?`<div class="cs-set-done cs-g-exdone" data-cs-ex-done>${ex.skipped?'Ćwiczenie pominięte':'Ćwiczenie ukończone '+ico('check',22)}</div>
        ${ex.skipped?'':`<p class="cs-done-sum">${sets.filter(x=>x.done).map(x=>esc(fmt(x.kg,x.reps)||'—')).join(' · ')}</p>`}`
      :`${ex.kgNeeded&&weightUnit&&!editing&&!String(s.kg||'').trim()?`<p class="cs-kg-new" data-cs-kg-new role="note">${ico('help',16)} Nowe ćwiczenie: wpisz ciężar na próbę — tak, żeby 2–3 powtórzenia zostały w zapasie.</p>`:''}
        <div class="cs-set-grid cs-g-grid${needKg?'':' is-one'}" role="group" aria-label="${editing?'Poprawiasz zapisaną serię':'Twój wynik w tej serii'}">${needKg?field('kg'):''}${field('reps')}</div>
        ${err?`<p class="cs-field-err" id="cs-set-err" role="alert">${esc(err.msg)}</p>`:''}
        ${rirHTML}`;
    const primary=editing
      ?`<button type="button" class="cs-btn cs-btn-primary cs-g-cta" data-cs-primary="edit" onclick="cwEditSave()">Zapisz poprawkę serii ${esc(setNo)}</button>`
      :allDone
      ?`<button type="button" class="cs-btn cs-btn-primary cs-g-cta" data-cs-primary="next" onclick="cwPrimaryNext()">${isLast?'Zakończ trening':'Następne ćwiczenie'}</button>`
      :`<button type="button" class="cs-btn cs-btn-primary cs-g-cta" data-cs-primary="save" onclick="cwSaveSet(${cur})">Zatwierdź serię</button>`;
    const mute=typeof pvMuteBtnHTML==='function'?pvMuteBtnHTML():'';
    const mic=typeof vcMicHTML==='function'?vcMicHTML():'';
    const setLbl=editing?'Poprawiasz serię '+setNo+' z '+sets.length:allDone?(ex.skipped?'Pominięte':'Wszystkie serie zrobione'):'Seria '+setNo+' z '+sets.length;
    const sync=cw.syncState==='error'||(cw.syncState==='local'&&typeof csAnySetDone==='function'&&csAnySetDone(cw))
      ?`<div class="cw-sync-state cs-g-sync${cw.syncState==='error'?' is-error':' is-local'}" role="status" aria-live="polite" data-cw-sync-visible>${esc(typeof cwSyncStateText==='function'?cwSyncStateText(cw):'')}</div>`:'';
    return `<div class="cs-ex cs-g-ex" data-cs-guided>
    <div class="cs-ex-top cs-g-top">
      <button type="button" class="cs-back-btn cs-g-back" aria-label="Wróć do listy ćwiczeń" onclick="cwBack()">${ico('back',24)}</button>
      <div class="cs-g-head"><p class="cs-g-wname">${esc(cgdWorkoutName(cw))}</p><p class="cs-g-pos cs-ex-sub" data-cs-g-pos>Ćwiczenie ${idx+1} z ${n}</p></div>
      <span class="cs-g-tools">${mic}${mute}</span>
    </div>
    <div class="cs-g-bar" role="progressbar" aria-label="Postęp treningu" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-valuetext="${doneSets} z ${allSets} serii"><span style="width:${pct}%"></span></div>
    <div class="cs-ex-scroll" data-cs-swipe>
      <div class="cs-ex-body cs-g-body">
        ${video}
        <h2 class="cs-ex-name cs-g-name">${ex.ssLabel?`<span class="cw-ss-badge">${esc(ex.ssLabel)}</span> `:''}<span class="cs-ex-main">${esc(nm?nm[1]:name)}</span>${nm?` <span class="cs-ex-extra">${esc(nm[2])}</span>`:''}</h2>
        ${tip?`<p class="cs-g-tip" data-cs-g-tip>${esc(tip)}</p>`:''}
        ${note&&note.key&&note.full?`<p class="cs-key-note" role="note"><b>Uwaga trenera:</b> ${esc(note.full)}</p>`:''}
        ${others.length?`<p class="cs-ex-ss">Bez przerwy z: ${others.map(o=>esc((o.ssLabel?o.ssLabel+' ':'')+(typeof csShortName==='function'?csShortName(o.name):o.name))).join(', ')}</p>`:''}
        ${cgNote?`<p class="cg-note" role="status">${esc(cgNote)}</p>`:''}
        <section class="cs-set cs-g-set" aria-label="Seria do zapisania">
          <div class="cs-g-set-head"><p class="cs-g-setno" data-cs-g-setno>${esc(setLbl)}${kindTag&&showFields?` · ${esc(kindTag)}`:''}</p>${dots}</div>
          ${prev?`<p class="cs-g-prev" data-cs-g-prev>Poprzednio: <b>${esc(prev)}</b></p>`:''}
          ${setBody}
        </section>
        ${sync}
      </div>
    </div>
    <div class="cs-swipe-hint" aria-hidden="true"></div>
    <div class="cs-ex-foot cs-g-foot">
      ${typeof cwSavedBannerHTML==='function'?cwSavedBannerHTML(cw):''}
      ${primary}
      ${cgdRestRow(cw,ex,s,fi,allDone)}
      <div class="cs-g-links"><button type="button" class="cs-link cs-g-link" data-cs-history onclick="cwOpenSheet('history')">${ico('chart',18)}<span>Historia</span></button><button type="button" class="cs-link cs-g-link" data-cs-help aria-haspopup="dialog" onclick="cwMenu()">${ico('help',18)}<span>Pomoc</span></button></div>
    </div>
  </div>`;
  }

  /* ── Przerwa na ekranie ćwiczenia: automatyczna, z pauzą i wznowieniem ── */
  function cgdRestLoop(){
    let last=null;
    const tick=()=>{
      const c=window._cw;
      if(!c||c.restPaused){window._cwRestTimer=null;return;}
      const me=window._cwRestTimer;
      const left=Math.max(0,Math.ceil(((c.restEndsAt||0)-Date.now())/1000));
      if(left!==last){
        last=left;c.restLeft=left;
        const n=document.getElementById('cw-rest-num');if(n)n.textContent=typeof csRestClock==='function'?csRestClock(left):left;
        const row=document.querySelector('[data-cs-g-rest]');if(row)row.classList.toggle('is-final',left>0&&left<=5);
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
  function cgdRestPause(){
    const cw=window._cw;if(!cw||!cw.restOnEx||!window._cwRestTimer||cw.restPaused)return;
    cw.restPausedMs=Math.max(1000,(cw.restEndsAt||Date.now())-Date.now());
    clearTimeout(window._cwRestTimer);window._cwRestTimer=null;
    cw.restPaused=true;cw.restEndsAt=0;
    cw.restLeft=Math.ceil(cw.restPausedMs/1000);
    if(typeof cwWriteLocal==='function')cwWriteLocal(cw);
    if(typeof cwRender==='function')cwRender();
    cgdFocus('[data-cs-g-pause]');
  }
  function cgdRestResume(){
    const cw=window._cw;if(!cw||!cw.restPaused)return;
    cw.restPaused=false;
    cw.restEndsAt=Date.now()+Math.max(1000,cw.restPausedMs||cw.restLeft*1000||1000);
    cw.restPausedMs=0;
    if(window._cwRestTimer){clearTimeout(window._cwRestTimer);window._cwRestTimer=null;}
    cgdRestLoop();
    if(typeof cwWriteLocal==='function')cwWriteLocal(cw);
    if(typeof cwRender==='function')cwRender();
    cgdFocus('[data-cs-g-pause]');
  }
  function cgdRestSkip(){
    const cw=window._cw;if(!cw)return;
    if(cw.restPaused){cw.restPaused=false;cw.restPausedMs=0;}
    if(typeof cwSkipRestTap==='function')cwSkipRestTap();else if(typeof cwSkipRest==='function')cwSkipRest();
  }
  function cgdFocus(sel){setTimeout(()=>{const b=document.querySelector('#clive-player-inner '+sel);if(b)try{b.focus({preventScroll:true});}catch(e){}},0);}
  /** Pola wyniku i „Zatwierdź serię” bez przewijania: najpierw niższy film (min. 120 px), potem przewinięcie do pól. */
  function cgdFit(){
    const el=document.getElementById('clive-player-inner');if(!el)return;
    const scroll=el.querySelector('.cs-ex-scroll'),vf=el.querySelector('.cs-g-media');
    const box=el.querySelector('.cs-g-grid');
    if(vf)vf.style.height='';
    if(!scroll||!box)return;
    const over=()=>scroll.scrollHeight-scroll.clientHeight;
    if(vf&&!vf.classList.contains('is-playing')&&over()>0){
      const nh=Math.max(120,Math.floor(vf.offsetHeight-over()-1));
      if(nh<vf.offsetHeight)vf.style.height=nh+'px';
    }
    const b=box.getBoundingClientRect(),sc=scroll.getBoundingClientRect();
    if(b.bottom>sc.bottom)scroll.scrollTop+=b.bottom-sc.bottom+8;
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
    // Ekran ćwiczenia: dotychczasowy (z „Prowadź mnie”) liczy się pierwszy — krok „Przygotuj się” zostaje bez zmian.
    w('cwSimpleExerciseHTML',o=>function(cw,ex){
      if(!cgdOn()||!cw||!ex)return o.apply(this,arguments);
      const cgNote=cw.cgNote||'';
      const html=o.apply(this,arguments);
      if(html&&html.includes('data-cg-prep'))return html;
      try{return cgdExerciseHTML(cw,ex,cgNote);}catch(e){return html;}
    });
    w('csExFit',o=>function(){
      if(cgdOn()&&document.querySelector('#clive-player-inner .cs-g-ex'))return cgdFit();
      return o.apply(this,arguments);
    });
    // Przerwa zawsze na ekranie ćwiczenia (pod „Zatwierdź serię”). Przełączenie po bieżącym wywołaniu — cwSaveSet
    // sprawdza fazę zaraz po zapisie i bez tego zatrzymałby świeżo rozpoczętą przerwę.
    w('cwStartRest',o=>function(){
      const cw=window._cw;if(cw){cw.restPaused=false;cw.restPausedMs=0;}
      const r=o.apply(this,arguments);
      if(cgdOn()){
        const id=window._cw&&window._cw.restId;
        Promise.resolve().then(()=>{
          const c=window._cw;
          if(!c||c.phase!=='rest'||c.restId!==id||!window._cwRestTimer)return;
          c.restOnEx=true;c.phase='exercise';
          if(typeof cwWriteLocal==='function')cwWriteLocal(c);
          if(typeof cwRender==='function')cwRender();
        });
      }
      return r;
    });
    w('cwSkipRest',o=>function(){const cw=window._cw;if(cw){cw.restPaused=false;cw.restPausedMs=0;}return o.apply(this,arguments);});
    // Zapis serii w trakcie wstrzymanej przerwy = przerwa skończona.
    w('cwSaveSet',o=>function(){
      const cw=window._cw;
      if(cgdOn()&&cw&&cw.restPaused&&!(typeof cwTapLocked==='function'&&cwTapLocked())){cw.restPaused=false;cw.restPausedMs=0;cw.restOnEx=false;}
      return o.apply(this,arguments);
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

  Object.assign(window,{cgdOn,cgdTodayHTML,cgdExerciseHTML,cgdFinishHTML,cgdFinish,cgdRestPause,cgdRestResume,cgdRestSkip,cgdRecords,cgdTip,cgdDayParts,cgdFinishCardHTML,cgdFinishMsgSave,cgdInstall:install});
})();
