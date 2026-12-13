/* „Mam problem” w trakcie treningu (aplikacja klienta, Progress Guided Training — obsługa sytuacji problemowych).
 * Jedno wejście w „Pomoc i opcje” prowadzi do prostych odpowiedzi na typowe kłopoty początkującego:
 * nie wiem jak, nie wiem jaki ciężar, sprzęt zajęty, za trudne, ból, pomyłka w zapisie, muszę przerwać, brak internetu,
 * potrzebuję trenera. Każda odpowiedź korzysta z istniejących funkcji treningu (technika, zamiana, pominięcie, poprawka serii,
 * „Zgłoś ból”, zapis do wznowienia) — bez nowej logiki zapisu. Pytanie do trenera idzie jak zgłoszenie bólu: kolejka telefonu
 * (csOutboxQueue), bez sieci wyśle się samo. Aplikacja nie diagnozuje; przy bólu zawsze kieruje do „Zgłoś ból”, nie zachęca do
 * kontynuowania. Kliknięcia przez data-ch-* (nazwy ćwiczeń nie trafiają do onclick). */
'use strict';

// UX 3.0 (Progress Safe): ból na górze listy; „Potrzebuję dłuższej przerwy” = +1 min do trwającej przerwy albo 1 min odpoczynku teraz.
const CH_ITEMS=[
  ['pain','Ćwiczenie powoduje ból'],
  ['tired','Jestem bardzo zmęczona / zmęczony'],
  ['how','Nie wiem, jak wykonać ćwiczenie'],
  ['weight','Nie wiem, jakiego ciężaru użyć'],
  ['hard','Ćwiczenie jest za trudne'],
  ['busy','Sprzęt jest zajęty'],
  ['rest','Potrzebuję dłuższej przerwy'],
  ['fix','Pomyliłem się przy zapisie serii'],
  ['pause','Muszę przerwać trening'],
  ['offline','Nie mam internetu'],
  ['ask','Potrzebuję pomocy trenera']
];
const CH_ASK_QUICK=['Nie wiem, jak to wykonać','Jaki ciężar mam wziąć?','Sprzęt jest zajęty — co zamiast?','To ćwiczenie jest dla mnie za trudne'];

function chEsc(s){return typeof csEsc==='function'?csEsc(s):String(s==null?'':s).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));}
function chCw(){return window._cw||null;}
function chEx(cw){return cw&&cw.exercises?cw.exercises[cw.exIdx]||{}:{};}
function chSetIdx(ex){const s=(ex&&ex.sets)||[];const i=s.findIndex(x=>!x.done);return i;}
function chUnit(ex){return typeof exLoadUnit==='function'?exLoadUnit(ex):'kg';}
function chIsWeight(ex){const u=chUnit(ex);return typeof isWeightLoadUnit==='function'?isWeightLoadUnit(u):u==='kg';}
function chNum(v){return typeof csNum==='function'?csNum(v):String(v);}
function chKg(v){const n=Number.parseFloat(String(v==null?'':v).replace(',','.'));return Number.isFinite(n)?n:0;}
function chSwapCount(cw,ex){try{return typeof csSwapOptions==='function'?csSwapOptions(cw,ex).list.length:0;}catch(e){return 0;}}
function chGender(){
  try{const c=(window.CL||[]).find(x=>x&&x.id===window._clientId)||{};const g=String(c.gender||c.sex||'').toLowerCase();
    if(/^(k|f|female|kobieta|w)/.test(g))return 'f';if(/^(m|male|mężczyzna|mezczyzna)/.test(g))return 'm';}catch(e){}
  return '';
}
/** Ile niezrobionych serii z ciężarem zostało od bieżącego ćwiczenia do końca (dla „Lżej do końca treningu”). */
function chTiredLabel(){const g=chGender();return g==='f'?'Jestem bardzo zmęczona':g==='m'?'Jestem bardzo zmęczony':'Jestem bardzo zmęczona / zmęczony';}
function chTiredLighterCount(cw){
  let n=0;(cw&&cw.exercises||[]).forEach((ex,i)=>{if(i<cw.exIdx||!ex||ex.skipped||!chIsWeight(ex))return;
    (ex.sets||[]).forEach(s=>{if(!s.done&&chKg(s.kg)>0)n++;});});
  return n;
}
function chOnline(){return typeof navigator==='undefined'||navigator.onLine!==false;}

/** Ostatni wynik tego ćwiczenia (ta sama seria, a bez niej pierwsza) — fakt z historii, bez zgadywania. */
function chLastResult(cw,ex,setIdx){
  const h=typeof csExHistory==='function'?csExHistory(cw,ex):[];
  const sets=(h[0]&&h[0].sets)||[];
  const s=sets[Math.max(0,setIdx)]||sets[0];
  if(s&&(s.kg!=null||s.reps!=null))return {kg:s.kg,reps:s.reps,date:h[0].date||''};
  if(ex.lastKg!=null||ex.lastReps!=null)return {kg:ex.lastKg,reps:ex.lastReps,date:ex.lastDate||''};
  return null;
}

/** Treść paneli. Zwraca {title, body} albo null (nie nasz panel). */
function csHelpSheet(sh,cw,ex){
  if(!sh||!/^help/.test(sh.kind))return null;
  const name=typeof csShortName==='function'?csShortName(ex.name||''):(ex.name||'');
  const btn=(attr,label,cls,first)=>`<button type="button" class="cs-btn ${cls||'cs-btn-ghost'}" ${attr}${first?' data-cs-sheet-first':''}>${label}</button>`;
  const back=btn('data-ch="list"','‹ Inny problem','cs-btn-ghost ch-back');
  const ask=topic=>btn(`data-ch="ask" data-ch-topic="${chEsc(topic||'')}"`,'Zapytaj trenera');
  if(sh.kind==='help'){
    return {title:'Mam problem',body:`<p class="cs-sheet-text">Wybierz, co się dzieje. Pomożemy krok po kroku.</p>
      <div class="ch-list" role="list">${CH_ITEMS.map(([k,l],i)=>(k==='tired'?[k,chTiredLabel()]:[k,l])).map(([k,l],i)=>`<button type="button" role="listitem" class="cs-btn cs-btn-ghost ch-item${k==='pain'?' cs-warn':''}" data-ch="${k}"${i===0?' data-cs-sheet-first':''}>${chEsc(l)}<span aria-hidden="true">›</span></button>`).join('')}</div>`};
  }
  if(sh.kind==='help-tired'){
    const g=chGender();const zm=g==='f'?'zmęczona':g==='m'?'zmęczony':'zmęczona / zmęczony';
    const left=chTiredLighterCount(cw);
    return {title:'Bardzo '+zm+'?',body:`<p class="cs-sheet-text">Zatrzymaliśmy lektora${cw.phase==='rest'?' i przerwę':''}. Zmęczenie to ważny sygnał — wybierz, co dziś zrobić. Trener zobaczy to w podsumowaniu treningu.</p>
      <p class="cs-sheet-text ch-note cs-warn" data-ch-tired-safety role="note">Zawroty głowy, duszność, ból w klatce piersiowej albo kołatanie serca? Przerwij trening i odpocznij. W nagłym przypadku dzwoń pod 112.</p>
      ${left?btn('data-ch-act="tired-lighter"','Lżej do końca treningu','cs-btn-primary',true):''}
      ${btn('data-ch-act="tired-rest"','Dłuższa przerwa (+1 min)',left?'cs-btn-ghost':'cs-btn-primary',!left)}
      ${btn('data-ch-act="tired-finish"','Zakończ trening na dziś','cs-btn-ghost cs-warn')}
      ${btn('data-ch-act="tired-on"','Dam radę — trenuję dalej','cs-btn-ghost')}
      ${back}`};
  }
  if(sh.kind==='help-weight'){
    const si=chSetIdx(ex);const st=(ex.sets||[])[si]||{};
    if(!chIsWeight(ex)){
      return {title:'Jaki ciężar?',body:`<p class="cs-sheet-text">W tym ćwiczeniu nie potrzebujesz ciężaru — pracujesz masą własnego ciała lub na czas. Skup się na spokojnym, kontrolowanym ruchu.</p>${ask('Jaki ciężar / jaka wersja ćwiczenia: '+name)}${back}`};
    }
    const last=chLastResult(cw,ex,si);
    const cur=chKg(st.kg);
    const lower=cur>0&&typeof csKgNext==='function'?csKgNext(ex,cur,-1):0;
    const reps=String(st.reps||ex.planReps||'').trim();
    const facts=[
      last&&last.kg!=null&&String(last.kg)!==''?`<li data-ch-last>Ostatnio: <b>${chNum(last.kg)} kg × ${chNum(last.reps||'')}</b></li>`:'',
      cur>0?`<li data-ch-plan>Trener proponuje dziś: <b>${chNum(cur)} kg</b>${reps?' × '+chEsc(typeof csRange==='function'?csRange(reps):reps):''}</li>`:''
    ].filter(Boolean).join('');
    return {title:'Jaki ciężar wziąć?',body:`${facts?`<ul class="ch-facts">${facts}</ul>`:''}
      <ol class="ch-steps">
        <li>Weź ciężar, z którym zrobisz <b>wszystkie powtórzenia spokojnie</b> i czujesz, że <b>2–3 zostałyby w zapasie</b>.</li>
        <li>Pierwsza seria jest próbą. Nie wiesz? <b>Zacznij lżej.</b></li>
        <li>Po serii: było łatwo — <b>zostań przy ciężarze z planu</b>, a trener zdecyduje o zwiększeniu. Technika się psuła albo ${chGender()==='f'?'nie zrobiłaś':chGender()==='m'?'nie zrobiłeś':'nie udało się zrobić'} wszystkich powtórzeń — odejmij.</li>
      </ol>
      ${lower>0&&lower<cur?btn(`data-ch-act="lighter"`,`Zacznij lżej: ${chNum(lower)} kg`,'cs-btn-primary',true):''}
      ${cur>0?'':`<p class="cs-sheet-text ch-note">Trener nie wpisał ciężaru. Wybierz lekki i wpisz go w pole „Ciężar”.</p>`}
      ${ask('Jaki ciężar mam wziąć do: '+name+'?')}${back}`};
  }
  if(sh.kind==='help-busy'){
    const n=chSwapCount(cw,ex);
    const lastEx=cw.exIdx>=cw.exercises.length-1;
    return {title:'Sprzęt jest zajęty',body:`<p class="cs-sheet-text">Bez stresu — masz kilka możliwości.</p>
      ${n?btn('data-ch-act="swap"','Zamień na podobne ćwiczenie','cs-btn-primary',true):''}
      ${!lastEx?btn('data-ch-act="later"','Zrób najpierw następne, wróć później',n?'cs-btn-secondary':'cs-btn-primary',!n):''}
      ${btn('data-ch-act="skip-busy"','Pomiń to ćwiczenie')}
      ${ask('Sprzęt zajęty — co zamiast: '+name+'?')}${back}`};
  }
  if(sh.kind==='help-hard'){
    const n=chSwapCount(cw,ex);
    const si=chSetIdx(ex);const st=(ex.sets||[])[si]||{};
    const cur=chKg(st.kg);
    const lower=chIsWeight(ex)&&cur>0&&typeof csKgNext==='function'?csKgNext(ex,cur,-1):0;
    return {title:'Za trudne?',body:`<p class="cs-sheet-text">To normalne na początku. Lepiej lżej i dobrze niż ciężko i źle.</p>
      ${lower>0&&lower<cur?btn('data-ch-act="lighter-all"',`Zmniejsz ciężar do ${chNum(lower)} kg`,'cs-btn-primary',true):''}
      ${btn('data-ch-act="fewer"','Zrób mniej powtórzeń — wpisz, ile dasz radę',lower>0&&lower<cur?'cs-btn-secondary':'cs-btn-primary',!(lower>0&&lower<cur))}
      ${n?btn('data-ch-act="swap"','Zamień na łatwiejsze ćwiczenie'):''}
      ${btn('data-ch-act="skip-hard"','Pomiń to ćwiczenie')}
      <p class="cs-sheet-text ch-note">Jeśli coś boli — nie kontynuuj. ${'<button type="button" class="cs-link cs-warn" data-ch="pain">Zgłoś ból</button>'}</p>
      ${ask('To ćwiczenie jest dla mnie za trudne: '+name)}${back}`};
  }
  if(sh.kind==='help-fix'){
    const done=(ex.sets||[]).map((s,i)=>s.done?i:-1).filter(i=>i>=0);
    const ls=cw.lastSaved;
    return {title:'Pomyłka w zapisie',body:`<p class="cs-sheet-text">Każdą zapisaną serię możesz poprawić. Na ekranie ćwiczenia dotknij zielonej serii ✓ albo wybierz ją tutaj.</p>
      ${ls?btn('data-ch-act="undo"','Cofnij ostatnio zapisaną serię','cs-btn-primary',true):''}
      ${done.length?`<div class="cs-sheet-grid">${done.map((i,k)=>btn(`data-ch-act="edit" data-ch-set="${i}"`,'Popraw serię '+(i+1),'cs-btn-ghost',!ls&&k===0)).join('')}</div>`:`<p class="cs-sheet-text ch-note">W tym ćwiczeniu nie ma jeszcze zapisanych serii.</p>`}
      ${back}`};
  }
  if(sh.kind==='help-pause'){
    return {title:'Musisz przerwać?',body:`<p class="cs-sheet-text">Nic nie przepadnie. Zapisane serie zostają w telefonie. Gdy wrócisz, na ekranie „Dzisiaj” dotknij <b>„Kontynuuj trening”</b> — zaczniesz tam, gdzie skończyłeś.</p>
      ${btn('data-ch-act="pause"','Zapisz i wróć później','cs-btn-primary',true)}
      ${btn('data-ch-act="finish"','Zakończ trening na dziś','cs-btn-ghost cs-warn')}
      ${back}`};
  }
  if(sh.kind==='help-offline'){
    const on=chOnline();
    const pending=typeof csOutboxRead==='function'?csOutboxRead().length:0;
    return {title:'Trening bez internetu',body:`<p class="cs-sheet-text" data-ch-net="${on?'on':'off'}">${on?'Teraz masz połączenie.':'Teraz nie masz połączenia.'} Możesz trenować dalej — każda seria zapisuje się w telefonie i wyśle się sama, gdy wróci internet.</p>
      ${pending?`<p class="cs-sheet-text ch-note" data-ch-pending>Czeka na wysłanie: ${pending} ${pending===1?'wiadomość':'wiadomości'} do trenera.</p>`:''}
      <p class="cs-sheet-text ch-note">Nie zamykaj treningu przyciskiem „Wyjdź bez zapisu”. Zamknięcie aplikacji nic nie skasuje.</p>
      ${btn('data-ch-act="close"','Rozumiem, trenuję dalej','cs-btn-primary',true)}${back}`};
  }
  if(sh.kind==='help-ask'){
    const st=window._chAsk||{};
    if(st.sent)return {title:'Pytanie wysłane',body:`<p class="cs-sheet-text" role="status" data-ch-sent="${chEsc(st.sent)}">${st.sent==='sent'?'Trener dostał Twoje pytanie w czacie.':'Brak internetu — pytanie wyśle się samo, gdy wróci połączenie.'} Odpowiedź zobaczysz w czacie. W tym czasie możesz trenować dalej.</p>
      ${btn('data-ch-act="close"','Wróć do treningu','cs-btn-primary',true)}`};
    return {title:'Zapytaj trenera',body:`<p class="cs-sheet-text">Trener odpowie w czacie. Ćwiczenie: <b>${chEsc(name)}</b>.</p>
      <div class="ch-chips">${CH_ASK_QUICK.map((q,i)=>`<button type="button" class="cpg-chip" data-ch-quick="${i}">${chEsc(q)}</button>`).join('')}</div>
      <label class="cs-sheet-field"><span>Twoje pytanie</span><textarea id="ch-ask-text" rows="3" maxlength="400">${chEsc(st.text||sh.topic||'')}</textarea></label>
      <p class="pv-err" id="ch-ask-err" role="alert"${st.err?'':' hidden'}>${chEsc(st.err||'')}</p>
      ${btn('data-ch-act="send"','Wyślij do trenera','cs-btn-primary',true)}${back}`};
  }
  return null;
}

/* ---------- Akcje ---------- */
function chOpen(kind,extra){if(typeof cwOpenSheet==='function')cwOpenSheet(kind,extra);}
function chGo(k,topic){
  const cw=chCw();if(!cw)return;const ex=chEx(cw);
  if(k==='list')return chOpen('help');
  if(k==='how')return chOpen('tech');
  if(k==='pain'){if(typeof cwSheetClose==='function')cwSheetClose();if(typeof cwReportProblem==='function')cwReportProblem();return;}
  if(k==='ask'){window._chAsk={text:topic||''};return chOpen('help-ask',{topic:topic||''});}
  if(k==='rest')return chMoreRest();
  if(k==='tired')return chTired();
  if(k==='busy'&&typeof pvEmit==='function')pvEmit('EQUIPMENT_BUSY',{exIdx:cw.exIdx});
  if(k==='busy'&&!chSwapCount(cw,ex)&&cw.exIdx>=cw.exercises.length-1)return chOpen('help-busy');
  chOpen('help-'+k);
}
const CH_MORE_REST=60;
function chMoreRest(){
  const cw=chCw();if(!cw)return;
  if(typeof cwSheetClose==='function')try{cwSheetClose();}catch(e){}
  const resting=cw.phase==='rest'&&(window._cwRestTimer||cw.restPaused);
  if(resting&&typeof cwRestAdd==='function')cwRestAdd(CH_MORE_REST);
  else if(typeof cwStartRest==='function')cwStartRest(CH_MORE_REST,'extra');
  cw.helpLog=(cw.helpLog||[]).concat([{kind:'rest',exerciseName:(chEx(cw)||{}).name||'',sec:CH_MORE_REST,at:new Date().toISOString()}]);
  if(typeof cwWriteLocal==='function')try{cwWriteLocal(cw);}catch(e){}
  if(typeof notify==='function')notify(resting?'Przerwa dłuższa o 1 minutę':'Odpocznij minutę — potem wrócisz do tej samej serii');
}
window.chMoreRest=chMoreRest;
/* „Jestem bardzo zmęczona / zmęczony”: lektor milknie, trwająca przerwa staje (jak przy bólu), panel z wyborem.
 * Bez diagnoz. Wybór trafia do cw.helpLog → linia „Zmęczenie: …” w wiadomości dla trenera po treningu. */
function chTired(){
  const cw=chCw();if(!cw)return;
  if(typeof pvStop==='function')try{pvStop();}catch(e){}
  if(cw.phase==='rest'&&window._cwRestTimer&&!cw.restPaused&&typeof cgsRestPause==='function'){try{cgsRestPause();cw._chTiredPaused=true;}catch(e){}}
  chOpen('help-tired');
}
function chTiredLog(choice,extra){
  const cw=chCw();if(!cw)return;
  cw.helpLog=(cw.helpLog||[]).concat([Object.assign({kind:'tired',choice,exerciseName:(chEx(cw)||{}).name||'',at:new Date().toISOString()},extra||{})]);
  if(typeof cwWriteLocal==='function')try{cwWriteLocal(cw);}catch(e){}
}
function chTiredResume(){
  const cw=chCw();if(!cw)return;
  if(cw._chTiredPaused&&cw.restPaused&&typeof cgsRestResume==='function')try{cgsRestResume();}catch(e){}
  cw._chTiredPaused=false;
}
/** Lżej do końca treningu: każda niezrobiona seria z ciężarem (od bieżącego ćwiczenia) o jeden skok sprzętu w dół. */
function chTiredLighter(){
  const cw=chCw();if(!cw)return;let n=0;
  (cw.exercises||[]).forEach((ex,i)=>{
    if(i<cw.exIdx||!ex||ex.skipped||!chIsWeight(ex))return;
    (ex.sets||[]).forEach(s=>{if(s.done)return;const kg=chKg(s.kg);if(!(kg>0))return;
      const nv=typeof csKgNext==='function'?csKgNext(ex,kg,-1):Math.max(0,kg-2.5);
      if(!(nv<kg))return;
      if(!s._orig)s._orig={reps:s.reps==null?'':s.reps,kg:s.kg==null?'':s.kg,rir:s.rir==null?'':s.rir};
      s.kg=String(nv);n++;});
  });
  chTiredLog('lighter',{sets:n});
  if(typeof cwSheetClose==='function')cwSheetClose();
  chTiredResume();
  if(typeof cwRender==='function')cwRender();
  if(typeof notify==='function')notify(n?'Lżej do końca treningu — ciężar niższy w '+n+' '+(n===1?'serii':'seriach'):'Brak serii do odciążenia');
}
function chLighter(all){
  const cw=chCw();if(!cw)return;const ex=chEx(cw);
  const sets=ex.sets||[];const si=chSetIdx(ex);if(si<0)return;
  const cur=chKg(sets[si].kg);if(!(cur>0)||typeof csKgNext!=='function')return;
  const nv=csKgNext(ex,cur,-1);
  sets.forEach((s,i)=>{if(s.done||(!all&&i!==si))return;if(chKg(s.kg)!==cur&&i!==si)return;
    if(typeof cwPatchSet==='function')cwPatchSet(i,'kg',String(nv));else s.kg=String(nv);});
  cw.helpLog=(cw.helpLog||[]).concat([{kind:all?'hard-lighter':'lighter',exerciseName:ex.name||'',from:cur,to:nv,at:new Date().toISOString()}]);
  if(typeof cwWriteLocal==='function')cwWriteLocal(cw);
  if(typeof cwSheetClose==='function')cwSheetClose();
  if(typeof notify==='function')notify('Ciężar zmieniony na '+chNum(nv)+' kg');
}
async function chSend(){
  const cw=chCw();if(!cw)return;const ex=chEx(cw);
  const t=document.getElementById('ch-ask-text');const txt=String(t&&t.value||'').trim();
  const st=window._chAsk=Object.assign(window._chAsk||{},{text:txt,err:''});
  if(!txt){st.err='Napisz krótko, w czym pomóc.';chOpen('help-ask',{topic:''});return;}
  if(st.busy)return;st.busy=true;
  cw._chAskN=(cw._chAskN||0)+1;
  const id='msg_help_'+String(cw.sessionId||'s').replace(/[^A-Za-z0-9_.:@-]/g,'_').slice(0,150)+'_'+cw._chAskN;
  const text='Pytanie z treningu: '+txt+'\nĆwiczenie: '+(ex.name||'')+(cw.dayName?'\nTrening: '+cw.dayName:'');
  let res='pending';
  try{res=typeof csOutboxQueue==='function'?await csOutboxQueue(id,text,cw.sessionId):'error';}catch(e){res='pending';}
  st.busy=false;
  if(res==='error'){st.err='Nie udało się zapisać pytania. Spróbuj jeszcze raz.';chOpen('help-ask',{topic:''});return;}
  st.sent=res==='sent'?'sent':'pending';
  cw.helpLog=(cw.helpLog||[]).concat([{kind:'ask',exerciseName:ex.name||'',at:new Date().toISOString()}]);
  if(typeof cwWriteLocal==='function')cwWriteLocal(cw);
  chOpen('help-ask',{topic:''});
}
function chAct(a,el){
  const cw=chCw();if(!cw)return;const ex=chEx(cw);
  const close=()=>{if(typeof cwSheetClose==='function')cwSheetClose();};
  switch(a){
    case 'lighter':return chLighter(false);
    case 'lighter-all':return chLighter(true);
    case 'swap':return chOpen('swap');
    case 'later':close();if(typeof cwNavGo==='function')cwNavGo(1);return;
    case 'skip-busy':close();if(typeof cwSkipEx==='function')cwSkipEx('Sprzęt zajęty');return;
    case 'skip-hard':close();if(typeof cwSkipEx==='function')cwSkipEx('Za trudne');return;
    case 'fewer':{close();setTimeout(()=>{const f=document.querySelector('[data-cs-field="reps"] input, input[data-cs-field="reps"], [data-cs-box] input');if(f&&f.focus)try{f.focus();f.select&&f.select();}catch(e){}},60);return;}
    case 'undo':close();if(typeof cwUndoLastSet==='function')cwUndoLastSet();return;
    case 'edit':{const i=+el.getAttribute('data-ch-set');close();if(typeof cwPickSet==='function'&&Number.isInteger(i))cwPickSet(i);return;}
    case 'pause':close();if(typeof cwClose==='function')cwClose();return;
    case 'finish':if(typeof cwEndWorkout==='function')cwEndWorkout();return;
    case 'tired-lighter':return chTiredLighter();
    case 'tired-rest':chTiredLog('rest');chTiredResume();return chMoreRest();
    case 'tired-finish':chTiredLog('finish');cw._chTiredPaused=false;if(typeof cwEndWorkout==='function')cwEndWorkout();return;
    case 'tired-on':chTiredLog('continue');close();chTiredResume();return;
    case 'send':return chSend();
    case 'close':window._chAsk=null;return close();
  }
}
if(typeof document!=='undefined'&&!window._chBound){
  window._chBound=true;
  document.addEventListener('click',e=>{
    const t=e.target&&e.target.closest?e.target.closest('[data-ch],[data-ch-act],[data-ch-quick]'):null;
    if(!t||!t.closest('.cs-sheet'))return;
    e.preventDefault();
    if(t.hasAttribute('data-ch-quick')){
      const q=CH_ASK_QUICK[+t.getAttribute('data-ch-quick')]||'';const ta=document.getElementById('ch-ask-text');
      if(ta){ta.value=q;ta.focus();}if(window._chAsk)window._chAsk.text=q;return;
    }
    if(t.hasAttribute('data-ch-act'))return chAct(t.getAttribute('data-ch-act'),t);
    chGo(t.getAttribute('data-ch'),t.getAttribute('data-ch-topic')||'');
  });
}
/** Linie do wiadomości „Zrobiłem trening…” (csTrainerNoticeText): zmiany ciężaru z „Mam problem”, pytania w trakcie
 * i pominięte ćwiczenia z powodem. Kilka zmian ciężaru jednego ćwiczenia = jedna linia „pierwszy → ostatni”. */
function csHelpNoticeLines(cw){
  if(!cw)return [];
  const out=[];const log=Array.isArray(cw.helpLog)?cw.helpLog:[];
  const load=new Map();
  log.filter(x=>x&&(x.kind==='lighter'||x.kind==='hard-lighter')).forEach(x=>{
    const k=x.exerciseName||'';const cur=load.get(k);
    if(!cur)load.set(k,{from:x.from,to:x.to,hard:x.kind==='hard-lighter'});
    else{cur.to=x.to;cur.hard=cur.hard||x.kind==='hard-lighter';}
  });
  load.forEach((v,k)=>out.push('Lżej: '+(k||'ćwiczenie')+' '+chNum(v.from)+' → '+chNum(v.to)+' kg'+(v.hard?' (za trudne)':' (niepewność co do ciężaru)')));
  const TIRED={lighter:'lżej do końca treningu',rest:'dłuższa przerwa',finish:'zakończenie treningu',continue:'trenuje dalej'};
  log.filter(x=>x&&x.kind==='tired').forEach(x=>out.push('Zmęczenie: bardzo duże przy „'+(x.exerciseName||'ćwiczenie')+'” — wybór: '+(TIRED[x.choice]||x.choice||'')));
  const asked=[...new Set(log.filter(x=>x&&x.kind==='ask').map(x=>x.exerciseName||'ćwiczenie'))];
  if(asked.length)out.push('Pytanie w trakcie: '+asked.join(', ')+' (osobna wiadomość)');
  (cw.exercises||[]).filter(e=>e&&e.skipped).forEach(e=>out.push('Pominięte: '+(e.name||'ćwiczenie')+(e.skipReason?' ('+e.skipReason+')':'')));
  return out;
}
window.csHelpNoticeLines=csHelpNoticeLines;
/* ---------- Podpowiedź „Potrzebujesz pomocy?” (gdy klient utknie) ----------
 * Bez nachalności: najwyżej raz na ćwiczenie i 2 razy w treningu, nigdy w trybie „Samodzielnie”, nie w przerwie,
 * nie przy otwartym panelu ani przy poprawce serii. Powody: CH_STUCK_MS bez zapisanej serii na tym samym ćwiczeniu
 * albo 2 cofnięte serie na jednym ćwiczeniu. Dymek #ch-nudge żyje w body (przerysowanie treningu go nie kasuje);
 * głos tylko, gdy asystent nie jest wyciszony. */
const CH_STUCK_MS=180000, CH_NUDGE_MAX=2, CH_NUDGE_HIDE_MS=20000;
function chNudgeMode(){try{return typeof cgSettings==='function'?cgSettings().mode:'';}catch(e){return '';}}
function chNudgeAllowed(cw){
  if(!cw||cw.phase!=='exercise'||cw.editSet)return false;
  if(!document.body.classList.contains('cw-playing'))return false;
  if(document.visibilityState==='hidden')return false;
  if(cw.sheet||document.querySelector('.cs-sheet,#cs-pain'))return false;
  if(chNudgeMode()==='self')return false;
  const n=cw._chNudge=cw._chNudge||{count:0,ex:{}};
  return n.count<CH_NUDGE_MAX&&!n.ex[cw.exIdx];
}
function chNudgeHide(){const el=document.getElementById('ch-nudge');if(el)el.remove();clearTimeout(window._chNudgeHideT);}
function chNudgeShow(reason){
  const cw=chCw();if(!chNudgeAllowed(cw))return false;
  const n=cw._chNudge;n.count++;n.ex[cw.exIdx]=reason;
  cw.helpLog=(cw.helpLog||[]).concat([{kind:'nudge',reason,exerciseName:chEx(cw).name||'',at:new Date().toISOString()}]);
  chNudgeHide();
  const el=document.createElement('div');
  el.id='ch-nudge';el.className='ch-nudge';el.setAttribute('role','status');el.setAttribute('data-ch-nudge',reason);
  el.innerHTML=`<p>${reason==='undo'?'Coś nie tak z zapisem? Pomogę.':'Potrzebujesz pomocy z tym ćwiczeniem?'}</p>
    <div class="ch-nudge-btns"><button type="button" class="cs-btn cs-btn-primary" data-ch-nudge-yes>Tak, pomóż</button>
    <button type="button" class="cs-btn cs-btn-ghost" data-ch-nudge-no>Nie, dzięki</button></div>`;
  document.body.appendChild(el);
  window._chNudgeHideT=setTimeout(chNudgeHide,CH_NUDGE_HIDE_MS);
  try{
    if(typeof pvSettings==='function'&&pvSettings().enabled&&typeof pvEnqueue==='function')
      pvEnqueue({text:reason==='undo'?'Jeśli coś się nie zgadza, dotknij: pomóż.':'Potrzebujesz pomocy? Dotknij: tak, pomóż.',key:'ch-nudge-'+(cw.sessionId||'')+'-'+cw.exIdx,kind:'info',prio:30,ttl:6000});
  }catch(e){}
  return true;
}
function chNudgeTick(){
  const cw=chCw();
  if(!cw||cw.phase!=='exercise'){chNudgeHide();if(cw)cw._chStuck=null;return;}
  const ex=chEx(cw);const done=(ex.sets||[]).filter(x=>x.done).length;
  const key=cw.exIdx+':'+done+':'+(cw.sessionId||'');
  const now=Date.now();
  if(!cw._chStuck||cw._chStuck.key!==key){cw._chStuck={key,since:now};chNudgeHide();return;}
  if(document.visibilityState==='hidden'||cw.sheet){cw._chStuck.since=now;return;}
  const lim=Number(window.CH_STUCK_MS_TEST)||CH_STUCK_MS;
  if(now-cw._chStuck.since>=lim)chNudgeShow('stuck');
}
if(typeof window!=='undefined'&&!window._chNudgeBound){
  window._chNudgeBound=true;
  setInterval(chNudgeTick,Number(window.CH_NUDGE_TICK_TEST)||5000);
  const origUndo=window.cwUndoLastSet;
  if(typeof origUndo==='function'){
    window.cwUndoLastSet=function(){
      const cw=chCw();const idx=cw&&cw.lastSaved?cw.lastSaved.exIdx:-1;
      const r=origUndo.apply(this,arguments);
      if(cw&&idx>=0){const u=cw._chUndo=cw._chUndo||{};u[idx]=(u[idx]||0)+1;if(u[idx]>=2)setTimeout(()=>chNudgeShow('undo'),400);}
      return r;
    };
  }
  document.addEventListener('click',e=>{
    const t=e.target&&e.target.closest?e.target.closest('[data-ch-nudge-yes],[data-ch-nudge-no]'):null;if(!t)return;
    e.preventDefault();chNudgeHide();
    if(t.hasAttribute('data-ch-nudge-yes'))chOpen('help');
  });
}
window.csHelpSheet=csHelpSheet;window.chTired=chTired;window.chNudgeShow=chNudgeShow;window.chNudgeTick=chNudgeTick;window.chGo=chGo;window.chAct=chAct;window.CH_ITEMS=CH_ITEMS;
