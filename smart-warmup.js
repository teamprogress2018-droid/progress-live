/* Progress Smart Warm-up — propozycja rozgrzewki do konkretnego dnia planu (projekt: Piotr 27.12, wdrożenie 29.12).
 * Aplikacja PROPONUJE ćwiczenia z istniejącej biblioteki na podstawie treningu dnia, zapisanych ograniczeń, poziomu, sprzętu i czasu.
 * Trener zmienia i zatwierdza. Klient widzi wyłącznie zatwierdzoną wersję; bez niej — rozgrzewkę ogólną (warmup.js) albo od razu trening.
 * Dobór jest deterministyczny (tabela niżej, bez AI). To podpowiedź, nie diagnoza.
 * Zapis: client.warmup.days=[{planId,dayIdx,items:[{name,dose}],note,minutes,sig,updatedAt}]. Do karty, którą czyta klient,
 * NIE trafiają ograniczenia ani powody pominięcia. */
(function(){
  'use strict';
  const MAX=12;
  const esc=s=>typeof escHtml==='function'?escHtml(s):String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const low=s=>String(s||'').trim().toLowerCase();
  const NOTE='Spokojnie i bez bólu. To ma Cię rozruszać, nie zmęczyć.';
  const K='kolano',B='biodro',S='bark',N='nadgarstek',P='kręgosłup',A='staw skokowy/ścięgno Achillesa',C='ciąża/połóg',L='łokieć';
  /* n = dokładna nazwa z biblioteki; k = prosta nazwa dla klienta; r = ogolna|dol|gora; eq = sprzęt; adv = od poziomu średniego;
     avoid = obszar z ograniczeń → powód pominięcia; how = kroki dla klienta. Kolejność = pierwszeństwo wyboru. */
  const LIB=[
    {n:'Marsz',r:'ogolna',d:'2 min',w:'Spokojne rozgrzanie całego ciała, bez skoków.',how:['Maszeruj w miejscu albo po sali.','Pracuj swobodnie rękami.','Oddychaj spokojnie, tak żeby dało się rozmawiać.']},
    {n:'Rower stacjonarny',r:'ogolna',eq:'rower',d:'2 min',w:'Spokojne rozgrzanie całego ciała na siedząco.',how:['Ustaw siodełko tak, żeby na dole kolano było lekko ugięte.','Kręć lekko i równo.','Oddychaj spokojnie, tak żeby dało się rozmawiać.']},
    {n:'Orbitrek',r:'ogolna',eq:'orbitrek',d:'2 min',w:'Spokojne rozgrzanie całego ciała, bez uderzeń o podłoże.',how:['Stań stabilnie i złap uchwyty.','Ruszaj się płynnie, na małym oporze.','Oddychaj spokojnie, tak żeby dało się rozmawiać.']},
    {n:'Kółka biodrami',r:'dol',d:'8 / stronę',w:'Ruch w biodrach na stojąco.',how:['Stań na szerokość bioder, ręce na biodrach.','Rób spokojne kółka biodrami.','Potem zmień kierunek.']},
    {n:'Mostek biodrowy — aktywacja',k:'Mostek biodrowy',r:'dol',eq:'mata',d:'12 razy',w:'Pośladki przed ćwiczeniami nóg.',avoid:{[C]:'leżenie na plecach'},how:['Połóż się na plecach i zegnij kolana.','Napnij pośladki i unieś biodra.','Zatrzymaj się na górze na 2 sekundy i wróć.']},
    {n:'Kółka stawem skokowym',k:'Kółka stopą',r:'dol',d:'8 / nogę',w:'Kostki przed ćwiczeniami nóg.',how:['Stań przy ścianie i oprzyj o nią dłoń.','Unieś jedną stopę i rób nią spokojne kółka.','Zmień kierunek, potem nogę.']},
    {n:'Machy nogą przód-tył',r:'dol',d:'10 / nogę',w:'Biodra i tył uda, z podparciem.',avoid:{[B]:'duży ruch w biodrze'},how:['Stań bokiem do ściany i oprzyj się dłonią.','Wymachuj nogą w przód i w tył, bez szarpania.','Trzymaj tułów prosto. Zmień nogę.']},
    {n:'Machy nogą bokiem',r:'dol',d:'10 / nogę',w:'Wewnętrzna i boczna część uda, z podparciem.',avoid:{[B]:'duży ruch w biodrze'},how:['Stań przodem do ściany i oprzyj dłonie.','Prowadź nogę w bok i z powrotem, bez szarpania.','Trzymaj tułów prosto. Zmień nogę.']},
    {n:'Zgięcie grzbietowe stawu skokowego stojąc',k:'Kolano do ściany',r:'dol',d:'8 / nogę',w:'Kostki przed przysiadem i wyciskaniem nogami.',avoid:{[A]:'nacisk na staw skokowy',[K]:'zgięcie kolana pod obciążeniem'},how:['Stań przodem do ściany, jedna stopa bliżej.','Przesuń kolano w stronę ściany, pięta zostaje na podłodze.','Wróć spokojnie. Zmień nogę.']},
    {n:'Donkey kick',k:'Unoszenie nogi w tył',r:'dol',eq:'mata',d:'10 / nogę',w:'Pośladki, w klęku podpartym.',avoid:{[K]:'pozycja na kolanach',[N]:'podparcie na dłoniach'},how:['Stań na czworakach, dłonie pod barkami.','Unieś ugiętą nogę w górę, bez wyginania pleców.','Opuść powoli. Zmień nogę.']},
    {n:'Fire hydrant',k:'Unoszenie nogi w bok',r:'dol',eq:'mata',d:'10 / nogę',w:'Bok pośladków, w klęku podpartym.',avoid:{[K]:'pozycja na kolanach',[N]:'podparcie na dłoniach',[B]:'odwodzenie biodra'},how:['Stań na czworakach, dłonie pod barkami.','Unieś ugiętą nogę w bok, tułów nieruchomo.','Opuść powoli. Zmień nogę.']},
    {n:'Wykrok boczny',r:'dol',adv:1,d:'6 / stronę',w:'Nogi i biodra w ruchu na boki.',avoid:{[K]:'duże obciążenie zgiętego kolana',[B]:'szeroki rozkrok'},how:['Stań szeroko, stopy skierowane w przód.','Przenieś ciężar na jedną nogę i ugnij ją.','Odepchnij się i wróć. Zmień stronę.']},
    {n:'Głębokie kucnięcie (hang)',k:'Głębokie kucnięcie',r:'dol',adv:1,d:'20 s',w:'Biodra i kostki przed przysiadem.',avoid:{[K]:'głębokie zgięcie kolana',[B]:'głębokie zgięcie biodra',[A]:'mocne zgięcie kostki'},how:['Stań trochę szerzej niż biodra.','Zejdź nisko, pięty zostają na podłodze.','Zostań na dole i spokojnie oddychaj.']},
    {n:'Kółka ramionami',r:'gora',d:'10 / kierunek',w:'Barki przed ćwiczeniami góry ciała.',avoid:{[S]:'pełny ruch ramienia'},how:['Stań prosto, ręce luźno wzdłuż ciała.','Rób ramionami spokojne kółka w przód.','Potem zmień kierunek.']},
    {n:'CARs łopatek stojąc',k:'Kółka łopatkami',r:'gora',d:'6 / kierunek',w:'Ruch łopatek przed przyciąganiem i wyciskaniem.',how:['Stań prosto, ręce luźno wzdłuż ciała.','Unieś barki, cofnij je, opuść i wysuń w przód.','Rób to powoli. Potem zmień kierunek.']},
    {n:'Rotacja piersiowa więzienna siedząc',k:'Skręty tułowia na siedząco',r:'gora',d:'8 / stronę',w:'Górna część pleców, na siedząco.',avoid:{[P]:'skręt tułowia',[S]:'dłonie za głową'},how:['Usiądź prosto, dłonie oprzyj za głową.','Obróć górną część pleców w bok, biodra zostają.','Wróć na środek i zmień stronę.']},
    {n:'Open book',k:'Otwieranie ramienia na boku',r:'gora',eq:'mata',d:'8 / stronę',w:'Górna część pleców i klatka, leżąc na boku.',avoid:{[S]:'odwodzenie ramienia',[P]:'skręt tułowia'},how:['Połóż się na boku, kolana zegnij przed sobą.','Otwórz górną rękę szeroko za siebie, patrz za dłonią.','Wróć spokojnie. Potem zmień bok.']},
    {n:'Cat-cow (kot-krowa)',k:'Koci grzbiet',r:'gora',eq:'mata',d:'8 razy',w:'Kręgosłup w spokojnym ruchu.',avoid:{[K]:'pozycja na kolanach',[N]:'podparcie na dłoniach',[P]:'zginanie kręgosłupa'},how:['Stań na czworakach, dłonie pod barkami.','Zaokrąglij plecy i schowaj głowę.','Opuść brzuch i unieś klatkę. Rób to płynnie.']},
    {n:'Mobilność nadgarstków',k:'Kółka nadgarstkami',r:'gora',d:'8 / kierunek',w:'Nadgarstki przed trzymaniem ciężaru.',avoid:{[N]:'ruch w nadgarstku'},how:['Spleć dłonie przed sobą.','Rób nadgarstkami spokojne kółka.','Potem zmień kierunek.']},
    {n:'Nitka w igłę',r:'gora',eq:'mata',adv:1,d:'6 / stronę',w:'Górna część pleców i tył barku.',avoid:{[K]:'pozycja na kolanach',[S]:'podparcie na barku',[N]:'podparcie na dłoniach',[P]:'skręt tułowia'},how:['Stań na czworakach.','Wsuń jedną rękę pod drugą i opuść bark w stronę maty.','Wróć spokojnie. Zmień stronę.']}
  ];
  const EQ=[['mata','Mata'],['rower','Rower'],['orbitrek','Orbitrek']];
  const byName=new Map(LIB.map(x=>[low(x.n),x]));
  const clientById=id=>(window.CL||[]).find(c=>c&&c.id===id)||null;

  /* ---------- Dane dnia ---------- */
  function dayNames(day){
    return ((day&&day.exercises)||[]).map(e=>{const p=typeof parsePlanExercise==='function'?parsePlanExercise(e):e;return String(p&&(p.name||p.n)||'').trim();}).filter(Boolean);
  }
  const daySig=day=>dayNames(day).map(low).join('|').slice(0,1500);
  function exRegion(name){
    const lib=typeof libExerciseByName==='function'?libExerciseByName(name):null;
    const cat=String(lib&&lib.cat||'');
    if(/Nogi|Pośladki/.test(cat))return 'dol';
    if(/Klatka|Plecy|Barki|Biceps|Triceps/.test(cat))return 'gora';
    const n=low(name);
    if(/przysiad|squat|nog|nóg|wykrok|martwy|biodr|pośladk|posladk|łydk|lydk|leg|suwnic|hack|odwodz|przywodz/.test(n))return 'dol';
    if(/wycisk|wiosł|wiosl|ściąg|sciag|podciąg|podciag|unoszen|uginan|prostowan|rozpięt|rozpiet|pomp|barki|face pull|triceps|biceps/.test(n))return 'gora';
    return '';
  }
  const plLimits=c=>{
    const own=String(c&&c.injuries||'').trim();
    if(own)return /^\s*(brak|nie\s*ma|bez\s+ogranicze|żadn|zadn|zdrow|-|—)/i.test(own)&&own.length<40?'':own;
    return '';
  };
  /** Obszary z zapisanych ograniczeń (te same reguły co w planie). `unknown` = jest tekst, którego nie rozpoznajemy. */
  function limits(c){
    const text=plLimits(c);
    if(!text)return {text:'',areas:[],unknown:false};
    const rules=typeof CP_LIMIT_RULES!=='undefined'?CP_LIMIT_RULES:[];
    const areas=rules.filter(r=>r.match.test(text)).map(r=>r.area);
    return {text,areas,unknown:!areas.length};
  }
  const blocked=(x,areas)=>{const a=areas.find(k=>x.avoid&&x.avoid[k]);return a?{area:a,reason:x.avoid[a]}:null;};
  const inLibrary=x=>typeof libExerciseByName!=='function'||!!libExerciseByName(x.n);
  const toItem=x=>({name:x.n,dose:x.d,why:x.w});

  /** Propozycja: 1 ćwiczenie ogólne + partie z treningu dnia, na zmianę dół/góra. 4 min = 3 ćwiczenia, 6 min = 5. */
  function propose(c,day,opts){
    const o=Object.assign({time:6,eq:{mata:true}},opts||{});
    const lim=limits(c);
    const adv=/sredni|zaawans/.test(String(c&&c.level||''));
    const regs=dayNames(day).map(exRegion).filter(Boolean);
    const main=regs[0]||'';const has=r=>regs.includes(r);
    const order=has('dol')&&has('gora')?[main,main==='dol'?'gora':'dol']:main?[main]:['dol','gora'];
    const usable=x=>inLibrary(x)&&(!x.eq||o.eq[x.eq])&&(!x.adv||adv);
    const ok=x=>usable(x)&&!blocked(x,lim.areas);
    const out=[];
    const gen=LIB.filter(x=>x.r==='ogolna'&&ok(x));
    const g=gen.find(x=>x.eq)||gen[0];if(g)out.push(g);
    const want=o.time===4?3:5;
    const pools=order.map(r=>LIB.filter(x=>x.r===r&&ok(x)));
    for(let i=0;out.length<want&&pools.some(p=>p.length);i++){const x=pools[i%pools.length].shift();if(x)out.push(x);}
    // Ćwiczenia góry i dołu razem, żeby klient nie przechodził ciągle z maty na nogi.
    const rank=x=>x.r==='ogolna'?0:1+order.indexOf(x.r);
    out.sort((a,b)=>rank(a)-rank(b));
    const skipped=LIB.filter(x=>order.includes(x.r)&&inLibrary(x)&&(!x.eq||o.eq[x.eq])&&blocked(x,lim.areas)).slice(0,6).map(x=>({...toItem(x),...blocked(x,lim.areas)}));
    return {items:out.map(toItem),skipped,limits:lim};
  }
  function swapFor(c,st,i){
    const cur=st.items[i];const me=byName.get(low(cur&&cur.name));if(!me)return null;
    const lim=limits(c);const adv=/sredni|zaawans/.test(String(c&&c.level||''));
    const used=new Set(st.items.map(x=>low(x.name)));
    const pool=LIB.filter(x=>x.r===me.r&&inLibrary(x)&&(!x.eq||x.r==='ogolna'||st.eq[x.eq])&&(!x.adv||adv)&&!blocked(x,lim.areas));
    const at=pool.indexOf(me);
    for(let k=1;k<=pool.length;k++){const x=pool[(at+k+pool.length)%pool.length];if(x&&!used.has(low(x.n)))return toItem(x);}
    return null;
  }

  /* ---------- Odczyt zatwierdzonej rozgrzewki ---------- */
  const days=c=>(c&&c.warmup&&Array.isArray(c.warmup.days)?c.warmup.days:[]).filter(d=>d&&Array.isArray(d.items)&&d.items.length);
  const dayEntry=(c,planId,dayIdx)=>days(c).find(d=>d.planId===planId&&Number(d.dayIdx)===Number(dayIdx))||null;
  /** Prosta nazwa po polsku na telefonie klienta; w zapisie i u trenera zostaje nazwa z biblioteki. */
  const labelFor=name=>{const x=byName.get(low(name));return x&&x.k||String(name||'');};
  const howFor=name=>{const x=byName.get(low(name));return x?x.how:[];};

  /* ---------- Panel trenera ---------- */
  const title=(day,i)=>{const t=typeof csDayTitle==='function'?csDayTitle(day,i):{title:'Dzień '+(i+1),sub:''};return 'Dzień '+(i+1)+(t.title&&!/^dzie[ńn]\s*\d+$/i.test(t.title)?' · '+t.title:'');};
  const planOf=c=>typeof capClientPlan==='function'?capClientPlan(c):null;
  const trainDays=p=>typeof planTrainingDayIdxs==='function'?planTrainingDayIdxs(p):((p&&p.days)||[]).map((d,i)=>i);
  function cardHTML(c){
    const plan=planOf(c);if(!plan)return '';
    const st=window._swEdit&&window._swEdit.clientId===c.id&&window._swEdit.planId===plan.id?window._swEdit:null;
    if(st&&plan.days[st.dayIdx])return editHTML(c,plan,st);
    const rows=trainDays(plan).map(i=>{
      const e=dayEntry(c,plan.id,i);const stale=e&&e.sig!==daySig(plan.days[i]);
      return `<li><div class="sw-day"><b>${esc(title(plan.days[i],i))}</b><span class="sw-sub">${e?esc(e.items.map(x=>x.name).join(', ')):'Klient widzi rozgrzewkę ogólną albo zaczyna od pierwszego ćwiczenia.'}</span></div>
        <span class="sw-pill ${stale?'is-warn':e?'is-ok':''}">${stale?'Plan się zmienił, sprawdź':e?'Zatwierdzona':'Brak'}</span>
        <button type="button" class="btn btn-ghost btn-sm" data-act="sw-open" data-cid="${esc(c.id)}" data-i="${i}">${e?'Zmień':'Zaproponuj'}</button></li>`;}).join('');
    return `<section class="wu-card sw-card" id="sw-card" aria-labelledby="sw-title"><div class="wu-head"><h3 id="sw-title" class="cp-section-title" style="margin:0;">ROZGRZEWKA DO TRENINGU DNIA</h3></div>
      <p class="wu-sub">Aplikacja proponuje, Ty zmieniasz i zatwierdzasz. Bez zatwierdzenia klient nie zobaczy propozycji.</p>
      <ul class="sw-days">${rows}</ul></section>`;
  }
  const cnt=n=>n+' '+(n===1?'ćwiczenie':n%10>1&&n%10<5&&(n%100<12||n%100>14)?'ćwiczenia':'ćwiczeń');
  function editHTML(c,plan,st){
    const day=plan.days[st.dayIdx];const p=propose(c,day,st);const lim=p.limits;
    const lvl={poczatkujacy:'Początkujący',sredni:'Średni',zaawansowany:'Zaawansowany'}[c.level]||'Nie wpisano (traktuję jak początkujący)';
    const areas=lim.areas;const saved=!!dayEntry(c,plan.id,st.dayIdx);
    const has=new Set(st.items.map(x=>low(x.name)));
    const skipped=p.skipped.filter(x=>!has.has(low(x.name)));
    const special=areas.some(a=>a===C||a==='nadciśnienie/serce');
    const res=st.q&&typeof wuSearch==='function'?wuSearch(st.q).slice(0,6):[];
    return `<section class="wu-card sw-card is-editing" id="sw-card" aria-labelledby="sw-title">
      <div class="wu-head"><h3 id="sw-title" class="cp-section-title" style="margin:0;">ROZGRZEWKA: ${esc(title(day,st.dayIdx)).toUpperCase()}</h3>
        <span class="sw-pill ${st.dirty?'is-warn':'is-ok'}" data-sw-status>${st.dirty?'Propozycja: klient jej nie widzi':'Zatwierdzona: klient ją zobaczy'}</span></div>
      <div class="sw-grid"><div class="sw-basis">
        <h4>Na czym oparta</h4>
        <p><span>Trening</span>${esc(dayNames(day).slice(0,8).join(', ')||'—')}</p>
        <p class="${lim.text?'sw-limit':''}"><span>Ograniczenie z karty</span>${lim.text?esc(lim.text.slice(0,300)):'Brak zapisanych ograniczeń'}</p>
        ${lim.unknown?'<p class="sw-warn" role="note"><b>Nie rozpoznaję tego ograniczenia.</b> Nic nie zostało pominięte. Sprawdź każde ćwiczenie.</p>':''}
        ${special?'<p class="sw-warn" role="note"><b>Sprawdź zalecenia lekarza</b>, zanim zatwierdzisz. Tabela nie zna indywidualnych przeciwwskazań.</p>':''}
        <p><span>Poziom</span>${esc(lvl)}</p>
        <div class="sw-opt"><span>Czas rozgrzewki</span><div>${[4,6].map(t=>`<button type="button" class="sw-chip" data-act="sw-time" data-t="${t}" aria-pressed="${st.time===t}">${t} min</button>`).join('')}</div></div>
        <div class="sw-opt"><span>Dostępny sprzęt</span><div>${EQ.map(([k,l])=>`<button type="button" class="sw-chip" data-act="sw-eq" data-k="${k}" aria-pressed="${!!st.eq[k]}">${l}</button>`).join('')}</div></div>
      </div><div class="sw-list">
        <div class="wu-head"><h4>Ćwiczenia</h4><span class="sw-sub">${cnt(st.items.length)}, ok. ${st.time} min</span></div>
        <ol>${st.items.length?st.items.map((x,i)=>`<li><div class="sw-day"><b>${esc(x.name)}</b>${labelFor(x.name)!==x.name?`<span class="sw-sub">Klient widzi: ${esc(labelFor(x.name))}</span>`:''}${x.why?`<span class="sw-sub">${esc(x.why)}</span>`:''}${x.reason?`<span class="wu-flag">⚠ dodane mimo uwagi: ${esc(x.reason)}</span>`:''}</div>
          <input type="text" class="form-input wu-dose-in" maxlength="40" aria-label="Ilość: ${esc(x.name)}" value="${esc(x.dose)}" data-sw-dose="${i}">
          <button type="button" class="btn btn-ghost btn-sm" data-act="sw-up" data-i="${i}" aria-label="Przesuń wyżej: ${esc(x.name)}"${i?'':' disabled'}>↑</button>
          <button type="button" class="btn btn-ghost btn-sm" data-act="sw-swap" data-i="${i}" aria-label="Zamień: ${esc(x.name)}"${swapFor(c,st,i)?'':' disabled'}>Zamień</button>
          <button type="button" class="btn btn-ghost btn-sm" data-act="sw-del" data-i="${i}" aria-label="Usuń: ${esc(x.name)}">Usuń</button></li>`).join(''):'<li class="wu-empty">Dodaj co najmniej jedno ćwiczenie.</li>'}</ol>
        <label class="wu-search"><span>Dodaj inne ćwiczenie z biblioteki</span><input type="search" class="form-input" id="sw-q" autocomplete="off" placeholder="np. mobilność bioder" value="${esc(st.q||'')}"></label>
        ${res.length?`<ul class="wu-results">${res.map(x=>`<li><span><b>${esc(x.name)}</b> <span class="wu-cat">${esc(x.cat||'')}</span></span><button type="button" class="btn btn-ghost btn-sm" data-act="sw-add" data-name="${esc(x.name)}"${has.has(low(x.name))||st.items.length>=MAX?' disabled':''}>+ Dodaj</button></li>`).join('')}</ul>`:''}
        <label class="wu-search"><span>Notatka dla klienta</span><input type="text" class="form-input" id="sw-note" maxlength="300" value="${esc(st.note)}"></label>
      </div></div>
      ${skipped.length?`<div class="sw-skipped"><h4>Pominięte ze względu na ograniczenie</h4><p class="wu-sub">To podpowiedź z opisu ćwiczenia, nie diagnoza. Możesz dodać każde z nich.</p><ul>${skipped.map(x=>`<li><div class="sw-day"><b>${esc(x.name)}</b><span class="sw-sub">${esc(x.area)}: ${esc(x.reason)}</span></div><button type="button" class="btn btn-ghost btn-sm" data-act="sw-add" data-name="${esc(x.name)}" data-anyway="1"${st.items.length>=MAX?' disabled':''}>Dodaj mimo to</button></li>`).join('')}</ul></div>`:''}
      ${st.error?`<p class="wu-err" role="alert">${esc(st.error)}</p>`:''}
      <p class="wu-sub">${st.dirty&&saved?'Klient nadal widzi poprzednią zatwierdzoną wersję. Nową zobaczy po zatwierdzeniu.':'Klient zobaczy listę dopiero po zatwierdzeniu.'}</p>
      <div class="wu-actions">${saved?'<button type="button" class="btn btn-ghost" data-act="sw-remove">Usuń z tego dnia</button>':''}
        <button type="button" class="btn btn-ghost" data-act="sw-reset">Przywróć propozycję</button>
        <button type="button" class="btn btn-ghost" data-act="sw-cancel">Zamknij</button>
        <button type="button" class="btn btn-primary" data-act="sw-save"${st.saving||!st.items.length?' disabled':''}>${st.saving?'Zapisuję…':'Zatwierdź dla dnia '+(st.dayIdx+1)}</button></div>
    </section>`;
  }
  function render(c){
    const html=cardHTML(c);const host=document.getElementById('sw-card');
    const f=document.activeElement;const key=f&&host&&host.contains(f)&&f.dataset?[f.dataset.act,f.dataset.i,f.dataset.t,f.dataset.k,f.dataset.name]:null;
    if(host)host.outerHTML=html;
    else{const wu=document.getElementById('wu-card');if(wu)wu.insertAdjacentHTML('beforebegin',html);else{const b=document.getElementById('cp-body');if(b)b.insertAdjacentHTML('afterbegin',html);}}
    bind(c);
    if(key&&key[0]){const n=[...document.querySelectorAll('#sw-card [data-act]')].find(e=>[e.dataset.act,e.dataset.i,e.dataset.t,e.dataset.k,e.dataset.name].join()===key.join());if(n&&!n.disabled)n.focus();}
  }
  function bind(c){
    const st=window._swEdit;if(!st)return;
    const q=document.getElementById('sw-q');if(q)q.oninput=()=>{st.q=q.value;const p=q.selectionStart;render(c);const n=document.getElementById('sw-q');if(n){n.focus();try{n.setSelectionRange(p,p);}catch(e){}}};
    const mark=()=>{st.dirty=true;const s=document.querySelector('[data-sw-status]');if(s){s.textContent='Propozycja: klient jej nie widzi';s.className='sw-pill is-warn';}};
    const note=document.getElementById('sw-note');if(note)note.oninput=()=>{st.note=note.value;mark();};
    document.querySelectorAll('[data-sw-dose]').forEach(i=>{i.oninput=()=>{const x=st.items[Number(i.dataset.swDose)];if(x){x.dose=i.value.slice(0,40);mark();}};});
  }
  const cur=()=>{const st=window._swEdit;const c=st&&clientById(st.clientId);const plan=c&&planOf(c);return c&&plan&&plan.id===st.planId&&plan.days[st.dayIdx]?{st,c,plan,day:plan.days[st.dayIdx]}:null;};
  async function commit(entry){
    const x=cur();if(!x||x.st.saving)return;const {st,c,plan}=x;
    const prev=c.warmup;const w=prev&&typeof prev==='object'?prev:{};
    const rest=days(c).filter(d=>!(d.planId===plan.id&&Number(d.dayIdx)===st.dayIdx)).filter(d=>(window.PL||[]).some(p=>p&&p.id===d.planId));
    const list=entry?rest.concat(entry):rest;
    c.warmup=list.length||(w.items||[]).length?{items:w.items||[],note:w.note||'',updatedAt:new Date().toISOString(),days:list}:null;
    st.saving=true;st.error='';render(c);
    let ok=false;try{ok=!!(await persistById('clients',c));}catch(e){ok=false;}
    if(window._swEdit!==st&&ok)return;
    st.saving=false;
    if(!ok){c.warmup=prev;st.error='Nie udało się zapisać. Sprawdź połączenie i spróbuj ponownie.';render(c);return;}
    window._swEdit=null;render(c);
    if(typeof notify==='function')notify(entry?'Rozgrzewka zatwierdzona: klient zobaczy ją przed tym treningiem':'Rozgrzewka usunięta z tego dnia');
  }
  if(typeof uiAction==='function'){
    const edit=(name,fn)=>uiAction(name,d=>{const x=cur();if(!x||x.st.saving)return;if(fn(x,d)!==false)x.st.dirty=true;render(x.c);});
    uiAction('sw-open',d=>{const c=clientById(d.cid);const plan=c&&planOf(c);const i=Number(d.i);if(!plan||!plan.days[i])return;
      const e=dayEntry(c,plan.id,i);const st={clientId:c.id,planId:plan.id,dayIdx:i,time:e&&e.minutes===4?4:6,eq:{mata:true},q:'',dirty:!e};
      st.items=e?e.items.map(x=>({name:x.name,dose:x.dose||'',why:(byName.get(low(x.name))||{}).w||''})):propose(c,plan.days[i],st).items;
      st.note=e?String(e.note||''):NOTE;window._swEdit=st;render(c);});
    uiAction('sw-cancel',()=>{const x=cur();window._swEdit=null;if(x)render(x.c);});
    edit('sw-time',({st,c,day},d)=>{st.time=Number(d.t)===4?4:6;st.items=propose(c,day,st).items;});
    edit('sw-eq',({st,c,day},d)=>{st.eq={...st.eq,[d.k]:!st.eq[d.k]};st.items=propose(c,day,st).items;});
    edit('sw-reset',({st,c,day})=>{st.items=propose(c,day,st).items;st.note=NOTE;});
    edit('sw-swap',({st,c},d)=>{const n=swapFor(c,st,Number(d.i));if(!n)return false;st.items[Number(d.i)]=n;});
    edit('sw-del',({st},d)=>{st.items.splice(Number(d.i),1);});
    edit('sw-up',({st},d)=>{const i=Number(d.i);if(i<1)return false;[st.items[i-1],st.items[i]]=[st.items[i],st.items[i-1]];});
    edit('sw-add',({st,c},d)=>{const n=String(d.name||'').trim().slice(0,120);if(!n||st.items.length>=MAX||st.items.some(x=>low(x.name)===low(n)))return false;
      const x=byName.get(low(n));const b=x?blocked(x,limits(c).areas):null;st.items.push({name:n,dose:x?x.d:'',why:x?x.w:'',...(b?{reason:b.reason}:{})});st.q='';});
    uiAction('sw-save',()=>{const x=cur();if(!x||!x.st.items.length)return;const {st,plan,day}=x;
      commit({planId:plan.id,dayIdx:st.dayIdx,items:st.items.slice(0,MAX).map(i=>({name:String(i.name).slice(0,120),dose:String(i.dose||'').trim().slice(0,40)})),note:String(st.note||'').trim().slice(0,300),minutes:st.time,sig:daySig(day),updatedAt:new Date().toISOString()});});
    uiAction('sw-remove',()=>{commit(null);});
  }
  const orig=window.renderCPPlan;
  if(typeof orig==='function'&&!orig._sw){
    const wrapped=function(c){const r=orig.apply(this,arguments);try{if(c&&c.id)render(c);}catch(e){}return r;};
    Object.assign(wrapped,orig);wrapped._sw=true;window.renderCPPlan=wrapped;
  }
  Object.assign(window,{swPropose:propose,swDayEntry:dayEntry,swHowFor:howFor,swLabel:labelFor,swCardHTML:cardHTML,swLibraryNames:()=>LIB.map(x=>x.n)});
})();
