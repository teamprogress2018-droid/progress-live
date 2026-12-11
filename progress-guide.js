/* Progress Guide 1.0 — przewodnik po siłowni dla początkujących (tryb Prosty = GUIDED).
 *
 * NIE jest nowym systemem: rozszerza istniejące moduły.
 *  - Dane: pole `guide` w istniejącym dokumencie `exerciseCues` (katalog trenera, te same reguły; klient czyta
 *    katalog swojego trenera). Klient widzi przewodnik WYŁĄCZNIE ze statusem `published`.
 *  - Głos: kolejka Progress Voice (`pvEnqueue`, `pvStop`, `pvDropStale`) — nagrania, synteza telefonu, wyciszenie.
 *  - Przerwa, zapis serii, „Sprzęt zajęty”, „Zgłoś ból”, zamiana, pominięcie, „Technika” — istniejące funkcje.
 *  - Zdjęcie sprzętu ze studia: Storage `exercise-media/{uid}/guide/…` (istniejąca ścieżka mediów ćwiczeń).
 *
 * Kroki przy pierwszej serii ćwiczenia (Prosty): 1. Znajdź sprzęt → 2. Przygotuj stanowisko → 3. Technika i gotowość
 * → zwykły ekran serii. Kolejne serie: bez kroków. Skrócone prowadzenie (wybór klienta): bez „Znajdź sprzęt” dla
 * ćwiczeń już robionych. Pełny wygląd (PRO): przewodnik na jednym ekranie z „Pomoc i opcje”.
 * Aplikacja nie ocenia techniki i nie podaje lokalizacji maszyny, której trener nie wpisał.
 */
(function(){
  'use strict';
  const esc=s=>typeof csEsc==='function'?csEsc(s):String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const key=n=>typeof ccKey==='function'?ccKey(n):String(n||'').trim().toLowerCase();

  /* ---------- Pilotaż: 10 ćwiczeń Bazy Progress (teksty z briefu Piotra, do zatwierdzenia w Guide Studio) ---------- */
  const PG_PILOT=[
    {ref:'EX003',name:'Wyciskanie hantli na ławce skośnej',equipment:'Regulowana ławka i dwa hantle',
      find:'Znajdź regulowaną ławkę treningową oraz dwa hantle o ciężarze wskazanym w planie.',
      setup:'Ustaw oparcie zgodnie z zaleceniem trenera. Usiądź, oprzyj stopy stabilnie o podłogę i bezpiecznie przygotuj hantle.',
      technique:'Opuść hantle w kontrolowany sposób, a następnie wypchnij je w górę, zachowując stabilną pozycję.',
      breath:'Wykonaj wdech podczas opuszczania hantli i wydech podczas wyciskania.',
      errors:'Nie odbijaj ciężaru, nie unoś pośladków i nie opuszczaj hantli poza komfortowy zakres ruchu.',
      anatomy:{primary:'mięsień piersiowy większy, ze szczególnym udziałem części obojczykowej',synergist:'przednia część mięśnia naramiennego, triceps',stabilizer:'mięśnie stożka rotatorów i stabilizatory łopatki',antagonist:''}},
    {ref:'EX013',name:'Ściąganie drążka wyciąg',equipment:'Wyciąg górny, drążek, siedzisko i blokada ud',
      find:'Poszukaj maszyny z siedziskiem, blokadą na uda oraz długim drążkiem zawieszonym nad głową.',
      setup:'Ustaw blokadę ud, wybierz ciężar z planu i chwyć drążek.',
      technique:'Prowadź łokcie w dół, przyciągając drążek w kierunku górnej części klatki piersiowej. Powoli wróć do pozycji początkowej.',
      breath:'Wykonaj wydech podczas przyciągania drążka i wdech podczas powrotu.',
      errors:'Nie szarp drążkiem, nie odchylaj nadmiernie tułowia i nie przyciągaj drążka za kark.',
      anatomy:{primary:'mięsień najszerszy grzbietu',synergist:'obły większy, dwugłowy ramienia, ramienny',stabilizer:'mięśnie tułowia i obręczy barkowej',antagonist:''}},
    {ref:'EX015',name:'Wiosłowanie wyciągiem siedząc',equipment:'Wyciąg dolny z siedziskiem i podparciem stóp',
      find:'Znajdź wyciąg z uchwytem umieszczonym nisko, siedziskiem oraz platformą do oparcia stóp.',
      setup:'Usiądź, oprzyj stopy i chwyć uchwyt. Ustaw tułów stabilnie.',
      technique:'Przyciągnij uchwyt w kierunku tułowia, prowadząc łokcie do tyłu. Kontroluj ruch powrotny.',
      breath:'Wykonaj wydech podczas przyciągania i wdech podczas oddalania uchwytu.',
      errors:'Nie rozpędzaj ciężaru tułowiem i nie unoś barków w kierunku uszu.',
      anatomy:{primary:'najszerszy grzbietu, mięśnie równoległoboczne, środkowa część czworobocznego (zależnie od toru ruchu)',synergist:'tylna część naramiennego, zginacze łokcia',stabilizer:'mięśnie tułowia',antagonist:''}},
    {ref:'EX029',name:'Unoszenie bokiem',equipment:'Dwa hantle',
      find:'Podejdź do stojaka z hantlami i wybierz dwa hantle zgodnie z planem treningowym.',
      setup:'Stań stabilnie, trzymaj hantle przy bokach ciała i lekko ugnij łokcie.',
      technique:'Unoś ramiona na boki w kontrolowany sposób, do komfortowej wysokości, a następnie powoli je opuszczaj.',
      breath:'Wykonaj wydech podczas unoszenia i wdech podczas opuszczania.',
      errors:'Nie kołysz tułowiem i nie wymuszaj ruchu ponad komfortowy zakres.',
      anatomy:{primary:'część środkowa mięśnia naramiennego',synergist:'mięsień nadgrzebieniowy',stabilizer:'stożek rotatorów, zębaty przedni i czworoboczny',antagonist:''}},
    {ref:'EX039',name:'Uginanie młotkowe',equipment:'Dwa hantle',
      find:'Znajdź stojak z hantlami i wybierz odpowiednią parę.',
      setup:'Stań stabilnie. Trzymaj hantle tak, aby dłonie były skierowane do siebie.',
      technique:'Zginaj łokcie, unosząc hantle bez zmiany chwytu. Powoli opuszczaj ciężar.',
      breath:'Wykonaj wydech podczas unoszenia i wdech podczas opuszczania.',
      errors:'Nie kołysz tułowiem i nie wypychaj nadmiernie łokci do przodu.',
      anatomy:{primary:'ramienny, ramienno-promieniowy, dwugłowy ramienia',synergist:'',stabilizer:'mięśnie nadgarstka i obręczy barkowej',antagonist:''}},
    {ref:'EX045',name:'Prostowanie tricepsa wyciąg',equipment:'Wyciąg górny i uchwyt linowy',
      find:'Poszukaj wyciągu z regulowaną wysokością oraz uchwytu w postaci liny zakończonej dwoma ogranicznikami.',
      setup:'Ustaw wyciąg wysoko, zamocuj linę i wybierz ciężar. Trzymaj łokcie blisko tułowia.',
      technique:'Prostuj łokcie, kierując końce liny w dół. Powoli wróć do pozycji początkowej.',
      breath:'Wykonaj wydech podczas prostowania łokci i wdech podczas powrotu.',
      errors:'Nie rozpędzaj ciężaru całym ciałem i nie przesuwaj nadmiernie ramion.',
      anatomy:{primary:'mięsień trójgłowy ramienia',synergist:'mięsień łokciowy',stabilizer:'mięśnie tułowia i obręczy barkowej',antagonist:''}},
    {ref:'EX053',name:'Przysiad Goblet',equipment:'Hantel lub kettlebell',
      find:'Znajdź stojak z hantlami lub kettlebellami i wybierz ciężar wskazany przez trenera.',
      setup:'Trzymaj ciężar przed klatką piersiową. Ustaw stopy stabilnie w wygodnym rozstawie.',
      technique:'Zginaj biodra i kolana, schodząc do komfortowej głębokości. Następnie wróć do pozycji stojącej.',
      breath:'Wykonaj wdech przed zejściem, ustabilizuj tułów i wykonaj wydech podczas wstawania.',
      errors:'Nie odrywaj pięt od podłoża, nie trać kontroli nad kolanami i nie wymuszaj głębokości.',
      anatomy:{primary:'czworogłowy uda, pośladkowy wielki',synergist:'przywodziciel wielki i mięśnie wspomagające wyprost biodra',stabilizer:'mięśnie brzucha, grzbietu i bioder',antagonist:''}},
    {ref:'EX066',name:'Mostek biodrowy',equipment:'Mata treningowa (obciążenie opcjonalnie, zgodnie z planem)',
      find:'Znajdź matę treningową oraz wolne miejsce na podłodze.',
      setup:'Połóż się na plecach, zegnij kolana i oprzyj stopy na podłożu.',
      technique:'Unieś biodra, napinając pośladki. Następnie powoli wróć do pozycji początkowej.',
      breath:'Wykonaj wydech podczas unoszenia bioder i wdech podczas opuszczania.',
      errors:'Nie unoś bioder poprzez nadmierne wyginanie dolnej części pleców.',
      anatomy:{primary:'pośladkowy wielki',synergist:'mięśnie kulszowo-goleniowe, przywodziciel wielki',stabilizer:'mięśnie tułowia',antagonist:''}},
    {ref:'EX068',name:'Martwy ciąg RDL',equipment:'Dwa hantle',variantNote:'Teksty pilotażu opisują wariant z hantlami; w bibliotece to ćwiczenie ma sprzęt „Sztanga”. Potwierdź wariant przed zatwierdzeniem.',
      find:'Znajdź stojak z hantlami i przygotuj wolne miejsce do ćwiczenia.',
      setup:'Stań stabilnie, trzymaj hantle przed udami i lekko ugnij kolana.',
      technique:'Cofaj biodra, prowadząc hantle blisko nóg. Zatrzymaj ruch, zanim utracisz kontrolę nad ustawieniem tułowia, i wróć do pozycji stojącej.',
      breath:'Wykonaj wdech przed opuszczeniem hantli, ustabilizuj tułów i wykonaj wydech podczas powrotu.',
      errors:'Nie zamieniaj ruchu w przysiad, nie oddalaj hantli od nóg i nie wymuszaj zakresu.',
      anatomy:{primary:'mięśnie kulszowo-goleniowe, pośladkowy wielki',synergist:'przywodziciel wielki',stabilizer:'prostowniki grzbietu, mięśnie brzucha i chwytu',antagonist:''}},
    {ref:'EX085',name:'Wyciskanie Pallofa',equipment:'Regulowany wyciąg i pojedynczy uchwyt',
      find:'Znajdź wyciąg z regulowaną wysokością oraz pojedynczy uchwyt.',
      setup:'Ustaw uchwyt na wysokości klatki piersiowej. Stań bokiem do wyciągu i trzymaj uchwyt oburącz.',
      technique:'Wyprostuj ręce przed sobą, nie pozwalając, aby wyciąg obracał Twój tułów. Powoli przyciągnij uchwyt z powrotem.',
      breath:'Oddychaj spokojnie, utrzymując stabilną pozycję tułowia.',
      errors:'Nie obracaj tułowia i nie dobieraj ciężaru, który uniemożliwia zachowanie kontroli.',
      anatomy:{primary:'mięśnie skośne brzucha i pozostałe mięśnie stabilizujące tułów przeciwko rotacji',synergist:'',stabilizer:'mięsień poprzeczny brzucha, stabilizatory bioder i obręczy barkowej',antagonist:''},
      anatomyNote:'Główne zadanie to przeciwdziałanie rotacji — bez klasycznego podziału na agonistę i antagonistę.'}
  ];
  const PG_STATUSES=[['none','Brak materiału'],['prep','W przygotowaniu'],['review','Do weryfikacji'],['approved','Zatwierdzony'],['published','Opublikowany']];
  const PG_TEXTS=[['find','Znajdź sprzęt','Jak rozpoznać sprzęt (bez lokalizacji, chyba że ją znasz).'],['setup','Przygotuj stanowisko','Ustawienie i pozycja.'],
    ['technique','Technika','Jak wykonać ruch.'],['breath','Oddychanie','Kiedy wdech, kiedy wydech.'],['errors','Najczęstsze błędy','Czego unikać.']];
  const PG_PHOTO_MAX=1280;
  function pgPilotFor(name){const k=key(name);return PG_PILOT.find(p=>key(p.name)===k)||null;}

  /* ---------- Dane ---------- */
  // Trener: wszystkie dokumenty katalogu (EX_CUES). Klient: tylko opublikowane przewodniki (EX_GUIDES, cgLoad).
  function pgDocFor(name){
    const k=key(name);
    const list=window._clientAppMode?(Array.isArray(window.EX_GUIDES)?window.EX_GUIDES:[]):(Array.isArray(window.EX_CUES)?window.EX_CUES:[]);
    return list.find(c=>c&&key(c.name)===k)||null;
  }
  function pgGuide(name){const d=pgDocFor(name);return d&&d.guide&&typeof d.guide==='object'?d.guide:null;}
  /** Przewodnik widoczny dla klienta (tylko opublikowany i z co najmniej jednym tekstem). */
  function pgPublished(name){
    const g=pgGuide(name);if(!g||g.status!=='published')return null;
    return PG_TEXTS.some(([f])=>String(g[f]||'').trim())?g:null;
  }
  /** Zdjęcie sprzętu: 1. studio, 2. zatwierdzone uniwersalne, 3. ilustracja z biblioteki, 4. brak (sam opis). */
  function pgEquipImage(ex,g){
    if(g&&g.studioImg)return {src:g.studioImg,kind:'studio'};
    if(g&&g.img)return {src:g.img,kind:'universal'};
    const t=typeof exThumbUrl==='function'?exThumbUrl(ex):'';
    return t?{src:t,kind:'library'}:null;
  }

  /* ---------- Ustawienia klienta: pełne / skrócone prowadzenie ---------- */
  function pgPrefKey(){return 'pl_pg_mode_v1:'+(window._clientId||'guest');}
  function pgPref(){try{return localStorage.getItem(pgPrefKey())==='short'?'short':'full';}catch(e){return 'full';}}
  function pgSetPref(m){try{localStorage.setItem(pgPrefKey(),m==='short'?'short':'full');}catch(e){}const cw=window._cw;if(cw&&typeof cwRender==='function')cwRender();}
  function pgGuided(){try{return typeof cgsOn==='function'&&!!cgsOn();}catch(e){return false;}}
  function pgGender(){
    try{const c=(window.CL||[]).find(x=>x&&x.id===window._clientId)||{};const g=String(c.gender||c.sex||'').toLowerCase();
      if(/^(k|f|female|kobieta|w)/.test(g))return 'f';if(/^(m|male|mężczyzna|mezczyzna)/.test(g))return 'm';}catch(e){}
    return '';
  }
  const pgG=(f,m,n)=>{const g=pgGender();return g==='f'?f:g==='m'?m:n;};

  /** Etap przewodnika dla ćwiczenia: 'find' | 'setup' | 'technique' | '' (zwykły ekran serii). */
  function pgStage(cw,idx){
    if(!cw||cw.phase!=='exercise'||cw.editSet||!pgGuided())return '';
    const ex=cw.exercises&&cw.exercises[idx];if(!ex||ex.skipped)return '';
    if((ex.sets||[]).some(s=>s&&s.done))return '';
    const g=pgPublished(ex.name);if(!g)return '';
    cw.pg=cw.pg||{};
    let st=cw.pg[idx];
    if(st==null){
      const done=typeof cgTimesDone==='function'?cgTimesDone(ex.name):0;
      st=g.find&&!(pgPref()==='short'&&done>0)?'find':g.setup?'setup':'technique';
      cw.pg[idx]=st;
    }
    if(st==='done')return '';
    // Krok „Przygotuj się” z prowadzenia (coach-guide.js) jest tu zastąpiony stanowiskiem z przewodnika.
    cw.cgPrep=cw.cgPrep||{};cw.cgPrep[idx]=1;
    return st;
  }
  function pgNext(st,g){
    if(st==='find')return g.setup?'setup':'technique';
    if(st==='setup')return 'technique';
    return 'done';
  }

  /* ---------- Głos (Progress Voice) ---------- */
  function pgVoiceOn(){try{return typeof pvSettings==='function'&&pvSettings().enabled;}catch(e){return false;}}
  function pgLines(st,ex,g){
    const name=ex.name||'';
    if(st==='find')return ['Twoje kolejne ćwiczenie to '+name.toLowerCase()+'.',g.find];
    if(st==='setup')return [g.setup];
    if(st==='technique')return [g.technique,g.breath,pgDoseText(ex)];
    return [];
  }
  function pgSay(st,ex,g,force){
    const cw=window._cw;if(!cw||!pgVoiceOn()||typeof pvEnqueue!=='function')return false;
    const k='pg:'+cw.exIdx+':'+st;
    cw.pgSaid=cw.pgSaid||{};
    if(cw.pgSaid[k]&&!force)return false;
    cw.pgSaid[k]=1;
    const text=pgLines(st,ex,g).map(t=>String(t||'').trim()).filter(Boolean).join(' ');
    if(!text)return false;
    const first=cw.exIdx===0&&!(cw.exercises||[]).some(e=>(e.sets||[]).some(s=>s.done));
    if(!first&&typeof pvDropStale==='function')try{pvDropStale();}catch(e){}
    return pvEnqueue({text,kind:'info',prio:force?70:45,ttl:30000,key:force?'':k});
  }
  function pgDoseText(ex){
    const s=(ex.sets||[]).find(x=>!x.done)||(ex.sets||[])[0];if(!s)return '';
    const n=(ex.sets||[]).length;
    const kg=String(s.kg==null?'':s.kg).trim();const reps=String(s.reps==null?'':s.reps).trim();
    const unit=typeof exLoadUnit==='function'?exLoadUnit(ex):'kg';
    const w=kg&&kg!=='0'?(typeof csNum==='function'?csNum(kg):kg)+' '+(unit||'kg'):'';
    return 'Plan: '+n+' '+(n===1?'seria':n<5?'serie':'serii')+(reps?' po '+reps+' powtórzeń':'')+(w?', ciężar '+w:'')+'.';
  }

  /* ---------- Widoki ---------- */
  function icon(k,s){return typeof csIcon==='function'?csIcon(k,s):'';}
  function pgShell(cw,ex,stepNo,stepOf,title,inner,primary){
    const n=cw.exercises.length;
    return `<div class="cs-ex pg-step" data-pg-step="${esc(cw.pg[cw.exIdx])}">
      <div class="cs-ex-top">
        <button type="button" class="cs-back-btn" aria-label="Wróć do listy ćwiczeń" onclick="cwBack()">${icon('back',24)}</button>
        <h2 class="cs-ex-name" title="${esc(ex.name)}">${esc(ex.name)}</h2>
        ${typeof pvMuteBtnHTML==='function'?pvMuteBtnHTML():''}
        <button type="button" class="cs-help-btn" data-cs-help aria-label="Pomoc i opcje" onclick="cwMenu()">?</button>
      </div>
      <div class="cs-ex-scroll"><div class="cs-ex-body">
        <p class="cs-ex-sub pg-sub"><span>Ćwiczenie ${cw.exIdx+1} z ${n}</span><span class="pg-stepno" data-pg-stepno>Krok ${stepNo} z ${stepOf}</span></p>
        <h3 class="pg-h">${esc(title)}</h3>
        ${inner}
      </div></div>
      <div class="cs-ex-foot">${primary}</div>
    </div>`;
  }
  function pgPhotoHTML(ex,g){
    const im=pgEquipImage(ex,g);
    if(!im)return `<div class="pg-photo is-none" data-pg-photo="none" role="note"><p>Zdjęcie tego sprzętu jest w przygotowaniu. Szukaj po opisie poniżej albo zapytaj trenera.</p></div>`;
    const cap=im.kind==='studio'?'Sprzęt w Twoim studiu':im.kind==='universal'?'Przykładowy sprzęt':'Ilustracja ćwiczenia';
    return `<figure class="pg-photo" data-pg-photo="${im.kind}"><img src="${esc(im.src)}" alt="${esc(g.equipment||ex.name)}" loading="eager" onerror="this.closest('.pg-photo').classList.add('is-broken');this.remove()"><figcaption>${cap}</figcaption></figure>`;
  }
  function pgStepsOf(cw,idx,g){
    // Ile kroków ma to ćwiczenie dziś (do „Krok k z n”).
    const ex=cw.exercises[idx];const done=typeof cgTimesDone==='function'?cgTimesDone(ex.name):0;
    const list=[];if(g.find&&!(pgPref()==='short'&&done>0))list.push('find');if(g.setup)list.push('setup');list.push('technique');
    return list;
  }
  function pgStepHTML(cw,ex,st,g){
    const steps=pgStepsOf(cw,cw.exIdx,g);const no=Math.max(1,steps.indexOf(st)+1);const of=steps.length;
    const rep=`<button type="button" class="cs-btn cs-btn-ghost pg-rep" data-pg-repeat onclick="pgRepeat()">↻ Powtórz instrukcję</button>`;
    if(st==='find'){
      const found=pgG('Znalazłam sprzęt','Znalazłem sprzęt','Mam sprzęt');
      const inner=`${pgPhotoHTML(ex,g)}
        ${g.equipment?`<p class="pg-equip" data-pg-equip><b>Sprzęt:</b> ${esc(g.equipment)}</p>`:''}
        <p class="pg-text" data-pg-find>${esc(g.find)}</p>
        ${g.location?`<p class="pg-loc" data-pg-loc><b>W studiu:</b> ${esc(g.location)}</p>`:''}
        <div class="pg-row">
          <button type="button" class="cs-btn cs-btn-ghost" data-pg-nofind onclick="cwOpenSheet('help-pg-nofind')">${pgG('Nie mogę znaleźć','Nie mogę znaleźć','Nie mogę znaleźć')}</button>
          <button type="button" class="cs-btn cs-btn-ghost" data-pg-busy onclick="chGo&&chGo('busy')">Sprzęt jest zajęty</button>
        </div>${rep}`;
      return pgShell(cw,ex,no,of,'Znajdź sprzęt',inner,`<button type="button" class="cs-btn cs-btn-primary" data-pg-primary="found" onclick="pgAdvance()">${icon('check',22)}<span>${found}</span></button>`);
    }
    if(st==='setup'){
      const s=(ex.sets||[]).find(x=>!x.done)||{};const kg=String(s.kg==null?'':s.kg).trim();
      const unit=typeof exLoadUnit==='function'?exLoadUnit(ex):'kg';
      const inner=`${g.setupImg?`<figure class="pg-photo" data-pg-photo="setup"><img src="${esc(g.setupImg)}" alt="Przygotowane stanowisko" onerror="this.closest('.pg-photo').remove()"></figure>`:''}
        <p class="pg-text" data-pg-setup>${esc(g.setup)}</p>
        ${kg&&kg!=='0'?`<p class="pg-dose" data-pg-load><b>Ciężar z planu:</b> ${esc(typeof csNum==='function'?csNum(kg):kg)} ${esc(unit||'kg')}</p>`:''}
        ${rep}`;
      return pgShell(cw,ex,no,of,'Przygotuj stanowisko',inner,`<button type="button" class="cs-btn cs-btn-primary" data-pg-primary="setup" onclick="pgAdvance()">${icon('check',22)}<span>Stanowisko gotowe</span></button>`);
    }
    // technique
    const vk=typeof csInlineVideoKind==='function'?csInlineVideoKind(ex):'';
    const video=vk&&typeof csInlineVideoHTML==='function'
      ?`<div class="pg-video" data-pg-video="${vk}">${csInlineVideoHTML(ex).replace(/\scontrols autoplay/,' controls autoplay muted loop')}</div>`
      :`<div class="pg-video is-none" data-pg-video="none" role="note"><p>Film techniki jest w przygotowaniu. Poniżej masz opis ruchu.</p></div>`;
    const ready=pgG('Jestem gotowa','Jestem gotowy','Jestem gotowy/a');
    const inner=`${video}
      <p class="pg-text" data-pg-tech>${esc(g.technique)}</p>
      ${g.breath?`<p class="pg-text pg-breath" data-pg-breath><b>Oddychanie:</b> ${esc(g.breath)}</p>`:''}
      ${g.errors?`<p class="pg-text pg-errors" data-pg-errors><b>Unikaj:</b> ${esc(g.errors)}</p>`:''}
      <p class="pg-dose" data-pg-dose>${esc(pgDoseText(ex))}</p>
      <div class="pg-row">
        ${pgHasAnatomy(g)?`<button type="button" class="cs-btn cs-btn-ghost" data-pg-muscles onclick="cwOpenSheet('help-pg-muscles')">Jakie mięśnie pracują?</button>`:''}
        ${rep}
      </div>
      <p class="cg-honest pg-honest">Aplikacja nie ocenia Twojej techniki. Instrukcje są ogólne — w razie wątpliwości zapytaj trenera.</p>`;
    return pgShell(cw,ex,no,of,'Technika',inner,`<button type="button" class="cs-btn cs-btn-primary" data-pg-primary="ready" onclick="pgAdvance()">${icon('check',22)}<span>${ready}</span></button>`);
  }
  function pgHasAnatomy(g){const a=g&&g.anatomy;return !!(a&&['primary','synergist','stabilizer','antagonist'].some(k=>String(a[k]||'').trim()));}

  /* ---------- Akcje ---------- */
  function pgAdvance(){
    const cw=window._cw;if(!cw)return;
    const ex=cw.exercises[cw.exIdx];const g=ex&&pgPublished(ex.name);if(!g)return;
    const st=pgStage(cw,cw.exIdx);if(!st)return;
    if(typeof pvStop==='function'&&window.PV&&window.PV.speaking&&String(window.PV.speaking.key||'').startsWith('pg:'))try{pvStop();}catch(e){}
    if(typeof pvUnlockAudio==='function')try{pvUnlockAudio();}catch(e){}
    cw.pg[cw.exIdx]=pgNext(st,g);
    cw.pgLog=(cw.pgLog||[]).concat([{exerciseName:ex.name,step:st,at:new Date().toISOString()}]);
    if(cw.pg[cw.exIdx]==='done'&&typeof cgMarkSeen==='function')try{cgMarkSeen(ex.name);}catch(e){}
    if(typeof cwWriteLocal==='function')try{cwWriteLocal(cw);}catch(e){}
    if(typeof cwRender==='function')cwRender();
  }
  function pgRepeat(){
    const cw=window._cw;if(!cw)return;const ex=cw.exercises[cw.exIdx];const g=ex&&pgPublished(ex.name);if(!g)return;
    const st=pgStage(cw,cw.exIdx)||'technique';
    if(typeof pvUnlockAudio==='function')try{pvUnlockAudio();}catch(e){}
    if(!pgSay(st,ex,g,true)){cw.pgFlash=Date.now();const el=document.querySelector('[data-pg-find],[data-pg-setup],[data-pg-tech]');if(el){el.classList.add('is-flash');setTimeout(()=>el.classList.remove('is-flash'),1500);}}
  }
  /** PRO / na żądanie: cały przewodnik na jednym ekranie (arkusz). */
  function pgOpenSheet(){if(typeof cwOpenSheet==='function')cwOpenSheet('help-pg-all');}

  /* ---------- Arkusze (przez csHelpSheet: rodzaje „help-pg-…”) ---------- */
  function pgSheet(sh,cw,ex){
    const g=pgPublished(ex.name);
    const btn=(attr,label,cls,first)=>`<button type="button" class="cs-btn ${cls||'cs-btn-ghost'}" ${attr}${first?' data-cs-sheet-first':''}>${label}</button>`;
    if(sh.kind==='help-pg-nofind'){
      return {title:'Nie możesz znaleźć sprzętu?',body:`${g&&g.equipment?`<p class="cs-sheet-text"><b>Szukasz:</b> ${esc(g.equipment)}</p>`:''}
        ${g&&g.find?`<p class="cs-sheet-text">${esc(g.find)}</p>`:''}
        <p class="cs-sheet-text ch-note">Aplikacja nie zna rozkładu Twojej siłowni. Zapytaj obsługę albo trenera.</p>
        ${btn(`data-ch="ask" data-ch-topic="${esc('Nie mogę znaleźć sprzętu do ćwiczenia: '+(ex.name||''))}"`,'Zapytaj trenera','cs-btn-primary',true)}
        ${btn('data-pg-act="swap"','Zobacz zamiennik od trenera')}
        ${btn('data-pg-act="skip"','Pomiń to ćwiczenie','cs-btn-ghost cs-warn')}
        ${btn('data-pg-act="close"','Szukam dalej')}`};
    }
    if(sh.kind==='help-pg-muscles'){
      const a=g&&g.anatomy||{};
      const map=typeof muscleRolesHTML==='function'?muscleRolesHTML(a):'';
      return {title:'Jakie mięśnie pracują?',body:`${map||'<p class="cs-sheet-text">Opis mięśni jest w przygotowaniu.</p>'}
        ${g&&g.anatomyNote?`<p class="cs-sheet-text ch-note">${esc(g.anatomyNote)}</p>`:''}
        <p class="cs-sheet-text ch-note">Czerwony — główne, pomarańczowy — synergiści, niebieski — stabilizacja, fioletowy — antagoniści (tylko dla wiedzy, nie pracują w tym ruchu jako główne).</p>
        ${btn('data-pg-act="close"','Wróć','cs-btn-primary',true)}`};
    }
    if(sh.kind==='help-pg-all'){
      if(!g)return {title:'Przewodnik',body:`<p class="cs-sheet-text">Dla tego ćwiczenia trener nie opublikował jeszcze przewodnika.</p>${btn('data-pg-act="close"','Wróć','cs-btn-primary',true)}`};
      const row=(f,l)=>g[f]?`<h4 class="pg-sh-h">${esc(l)}</h4><p class="cs-sheet-text" data-pg-all="${f}">${esc(g[f])}</p>`:'';
      const pref=pgPref();
      return {title:'Przewodnik: '+(typeof csShortName==='function'?csShortName(ex.name):ex.name),body:`${pgPhotoHTML(ex,g)}
        ${g.equipment?`<p class="cs-sheet-text"><b>Sprzęt:</b> ${esc(g.equipment)}</p>`:''}
        ${row('find','Znajdź sprzęt')}${row('setup','Przygotuj stanowisko')}${row('technique','Technika')}${row('breath','Oddychanie')}${row('errors','Najczęstsze błędy')}
        <p class="cs-sheet-text pg-dose">${esc(pgDoseText(ex))}</p>
        ${pgHasAnatomy(g)?btn('data-pg-act="muscles"','Jakie mięśnie pracują?'):''}
        ${btn('data-pg-act="say"','↻ Odsłuchaj instrukcję')}
        <fieldset class="pg-pref" data-pg-pref><legend>Przy kolejnym treningu (wygląd Prosty)</legend>
          <label><input type="radio" name="pg-pref" value="full"${pref==='full'?' checked':''} onchange="pgSetPref('full')"> Pełne prowadzenie (znajdź sprzęt, stanowisko, technika)</label>
          <label><input type="radio" name="pg-pref" value="short"${pref==='short'?' checked':''} onchange="pgSetPref('short')"> Skrócone (bez „Znajdź sprzęt” dla ćwiczeń już robionych)</label>
        </fieldset>
        ${btn('data-pg-act="close"','Wróć do treningu','cs-btn-primary',true)}`};
    }
    return null;
  }
  function pgSheetAct(a){
    const cw=window._cw;if(!cw)return;const ex=cw.exercises[cw.exIdx];
    const close=()=>{if(typeof cwSheetClose==='function')cwSheetClose();};
    if(a==='close')return close();
    if(a==='swap')return typeof cwOpenSheet==='function'?cwOpenSheet('swap'):null;
    if(a==='skip'){close();if(typeof cwSkipEx==='function')cwSkipEx('Nie znalazłem sprzętu');return;}
    if(a==='muscles')return cwOpenSheet('help-pg-muscles');
    if(a==='say'){const g=ex&&pgPublished(ex.name);if(!g)return;
      if(!pgVoiceOn()){if(typeof notify==='function')notify('Asystent głosowy jest wyciszony — włącz głośnik u góry ekranu.');return;}
      if(typeof pvUnlockAudio==='function')try{pvUnlockAudio();}catch(e){}
      const t=['find','setup','technique'].map(s=>pgLines(s,ex,g).join(' ')).join(' ');
      if(typeof pvEnqueue==='function')pvEnqueue({text:t,kind:'info',prio:70,ttl:60000});return;}
  }
  if(typeof document!=='undefined'&&!window._pgBound){
    window._pgBound=true;
    document.addEventListener('click',e=>{const t=e.target&&e.target.closest?e.target.closest('[data-pg-act]'):null;if(!t||!t.closest('.cs-sheet'))return;e.preventDefault();pgSheetAct(t.getAttribute('data-pg-act'));});
  }

  /* ---------- Wpięcie w istniejący trening ---------- */
  function pgInstallClient(){
    // Ekran ćwiczenia: przed pierwszą serią kroki przewodnika (opakowanie zewnętrzne — po client-prosty.js).
    const oEx=window.cwSimpleExerciseHTML;
    if(typeof oEx==='function'&&!oEx._pg){
      const w=function(cw,ex){
        try{
          const st=cw&&ex?pgStage(cw,cw.exIdx):'';
          if(st){const g=pgPublished(ex.name);setTimeout(()=>{try{if(window._cw===cw&&pgStage(cw,cw.exIdx)===st)pgSay(st,ex,g);}catch(e){}},0);return pgStepHTML(cw,ex,st,g);}
        }catch(e){}
        return oEx.apply(this,arguments);
      };
      w._pg=true;window.cwSimpleExerciseHTML=w;
    }
    // Arkusze „help-pg-…” obok „Mam problem”.
    const oHelp=window.csHelpSheet;
    if(typeof oHelp==='function'&&!oHelp._pg){
      const w=function(sh,cw,ex){if(sh&&/^help-pg-/.test(sh.kind))return pgSheet(sh,cw,ex||{});return oHelp.apply(this,arguments);};
      w._pg=true;window.csHelpSheet=w;
    }
    // „Pomoc i opcje”: „Przewodnik po ćwiczeniu” (PRO i Prosty), gdy trener opublikował przewodnik.
    const oSheet=window.csSheetHTML;
    if(typeof oSheet==='function'&&!oSheet._pg){
      const w=function(cw){
        let html=oSheet.apply(this,arguments);
        try{
          const sh=cw&&cw.sheet;const ex=cw&&cw.exercises&&cw.exercises[cw.exIdx];
          if(sh&&sh.kind==='menu'&&html&&ex&&pgPublished(ex.name)){
            const at=html.indexOf('data-cs-menu-help');const s=at>=0?html.lastIndexOf('<button',at):-1;
            const b=`<button type="button" class="cs-btn cs-btn-secondary" data-pg-menu onclick="pgOpenSheet()">Przewodnik po ćwiczeniu</button>`;
            if(s>=0)html=html.slice(0,s)+b+html.slice(s);
          }
        }catch(e){}
        return html;
      };
      w._pg=true;window.csSheetHTML=w;
    }
    // Zgłoszenie bólu: przewodnik milknie (Progress Safe robi resztę).
    const oPain=window.cwReportProblem;
    if(typeof oPain==='function'&&!oPain._pg){
      const w=function(){try{if(typeof pvStop==='function')pvStop();}catch(e){}return oPain.apply(this,arguments);};
      w._pg=true;window.cwReportProblem=w;
    }
    // Linie dla trenera po treningu: które ćwiczenia klient przeszedł z przewodnikiem.
    const oNotice=window.csHelpNoticeLines;
    if(typeof oNotice==='function'&&!oNotice._pg){
      const w=function(cw){const out=oNotice.apply(this,arguments)||[];
        try{const names=[...new Set((cw&&cw.pgLog||[]).filter(x=>x.step==='find'||x.step==='setup'||x.step==='technique').map(x=>x.exerciseName))];
          if(names.length)out.push('Z przewodnikiem: '+names.join(', '));}catch(e){}
        return out;};
      w._pg=true;window.csHelpNoticeLines=w;
    }
  }

  /* ---------- Guide Studio (panel trenera, w „Wskazówkach do ćwiczeń”) ---------- */
  const PGS={edit:null,busy:false,err:'',msg:''};
  function pgsStatusLabel(s){const r=PG_STATUSES.find(x=>x[0]===s);return r?r[1]:'Brak materiału';}
  function pgsChip(name){const g=pgGuide(name);const p=pgPilotFor(name);
    if(!g&&!p)return '';
    const s=g?g.status||'prep':'none';
    return `<span class="cc-chip pg-chip is-${esc(s)}" data-pg-chip="${esc(s)}">Przewodnik: ${esc(pgsStatusLabel(s))}${!g&&p?' (pilotaż)':''}</span>`;}
  function pgsComplete(g){
    if(!g)return {texts:0,photo:false,video:false,anatomy:false};
    return {texts:PG_TEXTS.filter(([f])=>String(g[f]||'').trim()).length,photo:!!(g.studioImg||g.img),anatomy:pgHasAnatomy(g)};
  }
  function pgsStudioHTML(name){
    const cur=pgGuide(name);const pilot=pgPilotFor(name);
    if(!PGS.edit||key(PGS.edit._name)!==key(name))PGS.edit={...(cur||{}),anatomy:{...((cur&&cur.anatomy)||{})},_name:name};
    const e=PGS.edit;
    const lib=typeof libExerciseByName==='function'?libExerciseByName(name):null;
    const hasVideo=!!(lib&&(lib.video||lib.videoEmbed||lib.gif));
    const c=pgsComplete(cur);
    const field=(f,l,h)=>`<label class="cc-field"><span>${esc(l)}</span><small>${esc(h)}</small><textarea rows="2" data-pg-f="${f}" oninput="pgsPatch('${f}',this.value)">${esc(e[f]||'')}</textarea></label>`;
    const af=(k,l)=>`<label class="cc-field pg-af"><span><i class="mm-dot mm-dot-${k}" aria-hidden="true"></i>${esc(l)}</span><input type="text" data-pg-a="${k}" value="${esc(e.anatomy[k]||'')}" oninput="pgsPatchA('${k}',this.value)"></label>`;
    return `<section class="pg-studio" data-pg-studio aria-labelledby="pg-studio-h">
      <h4 id="pg-studio-h">Progress Guide — przewodnik po siłowni</h4>
      <p class="cc-intro">Klient w wyglądzie Prostym przejdzie: znajdź sprzęt → przygotuj stanowisko → technika. Widzi przewodnik dopiero po statusie „Opublikowany”.</p>
      <ul class="pg-check" data-pg-complete>
        <li class="${c.texts===5?'is-ok':''}">Instrukcje: ${c.texts} z 5</li>
        <li class="${c.photo?'is-ok':''}">Zdjęcie sprzętu: ${c.photo?'jest':'brak'}${!c.photo&&typeof exThumbUrl==='function'&&exThumbUrl(name)?' (pokażemy ilustrację z biblioteki)':''}</li>
        <li class="${hasVideo?'is-ok':''}">Film techniki: ${hasVideo?'jest w bibliotece':'brak — dodaj w Bibliotece'}</li>
        <li class="${c.anatomy?'is-ok':''}">Anatomia: ${c.anatomy?'opisana':'brak'}</li>
        <li>Nagrania głosem: synteza telefonu (nagrania ElevenLabs — po Twojej decyzji o kosztach)</li>
      </ul>
      ${pilot&&!cur?`<button type="button" class="btn btn-ghost btn-sm" data-act="pg-pilot" data-name="${esc(name)}">Wczytaj teksty pilotażu (${esc(pilot.ref)})</button>`:''}
      ${pilot&&pilot.variantNote?`<p class="cc-warn">${esc(pilot.variantNote)}</p>`:''}
      <label class="cc-field"><span>Sprzęt</span><input type="text" data-pg-f="equipment" value="${esc(e.equipment||'')}" oninput="pgsPatch('equipment',this.value)"></label>
      ${PG_TEXTS.map(([f,l,h])=>field(f,l,h)).join('')}
      <label class="cc-field"><span>Gdzie w studiu <em>opcjonalnie</em></span><small>Tylko gdy znasz miejsce (np. „przy oknie, druga maszyna”). Bez tego aplikacja nie podaje lokalizacji.</small><input type="text" data-pg-f="location" value="${esc(e.location||'')}" oninput="pgsPatch('location',this.value)"></label>
      <div class="pg-photo-edit">
        ${e.studioImg?`<img src="${esc(e.studioImg)}" alt="Zdjęcie sprzętu w studiu" class="pg-thumb">`:''}
        <label class="btn btn-ghost btn-sm pg-upload">${e.studioImg?'Zmień zdjęcie sprzętu (studio)':'Dodaj zdjęcie sprzętu ze studia'}<input type="file" accept="image/jpeg,image/png,image/webp" hidden onchange="pgsUpload(this.files&&this.files[0])"></label>
        ${e.studioImg?`<button type="button" class="btn btn-ghost btn-sm" data-act="pg-photo-del">Usuń zdjęcie</button>`:''}
      </div>
      <fieldset class="pg-anat"><legend>Anatomia (słowami, jak na treningu)</legend>
        ${af('primary','Główne')}${af('synergist','Synergiści')}${af('stabilizer','Stabilizacja')}${af('antagonist','Antagoniści — tylko edukacyjnie')}
        <div class="pg-anat-prev">${typeof muscleRolesHTML==='function'?muscleRolesHTML(e.anatomy,{compact:true}):''}</div>
      </fieldset>
      <div class="pg-meta">
        <label class="cc-field"><span>Źródło</span><input type="text" data-pg-f="source" value="${esc(e.source||'')}" placeholder="np. Team Progress, brief 11.12" oninput="pgsPatch('source',this.value)"></label>
        <label class="cc-field"><span>Prawa do materiałów</span><input type="text" data-pg-f="license" value="${esc(e.license||'')}" placeholder="np. własne zdjęcia studia" oninput="pgsPatch('license',this.value)"></label>
      </div>
      <p class="cc-status" data-pg-status>Status: <b>${esc(pgsStatusLabel(cur&&cur.status))}</b>${cur&&cur.version?' · wersja '+esc(cur.version):''}${cur&&cur.reviewedAt?' · sprawdzone '+esc(String(cur.reviewedAt).slice(0,10)):''}</p>
      ${PGS.err?`<p class="cc-err" role="alert">${esc(PGS.err)}</p>`:''}
      <div class="cc-actions">
        <button type="button" class="btn btn-ghost btn-sm" data-act="pg-save" data-status="prep"${PGS.busy?' disabled':''}>Zapisz szkic</button>
        <button type="button" class="btn btn-ghost btn-sm" data-act="pg-save" data-status="review"${PGS.busy?' disabled':''}>Do weryfikacji</button>
        <button type="button" class="btn btn-ghost btn-sm" data-act="pg-save" data-status="approved"${PGS.busy?' disabled':''}>Zatwierdź</button>
        <button type="button" class="btn btn-primary btn-sm" data-act="pg-save" data-status="published"${PGS.busy?' disabled':''}>${PGS.busy?'Zapisuję…':'Opublikuj klientom'}</button>
        ${cur&&cur.status==='published'?`<button type="button" class="btn btn-ghost btn-sm" data-act="pg-save" data-status="approved">Wycofaj publikację</button>`:''}
      </div>
    </section>`;
  }
  function pgsPatch(f,v){if(PGS.edit)PGS.edit[f]=String(v||'');}
  function pgsPatchA(k,v){if(!PGS.edit)return;PGS.edit.anatomy=PGS.edit.anatomy||{};PGS.edit.anatomy[k]=String(v||'');
    const prev=document.querySelector('.pg-anat-prev');if(prev&&typeof muscleRolesHTML==='function')prev.innerHTML=muscleRolesHTML(PGS.edit.anatomy,{compact:true});}
  function pgsValidate(e,status){
    const errs=[];
    if(status==='published'||status==='approved'){
      if(!String(e.find||'').trim())errs.push('Wpisz, jak znaleźć sprzęt.');
      if(!String(e.technique||'').trim())errs.push('Wpisz technikę.');
    }
    PG_TEXTS.forEach(([f,l])=>{if(String(e[f]||'').length>400)errs.push(l+': najwyżej 400 znaków.');});
    return errs;
  }
  async function pgsSave(status){
    const e=PGS.edit;if(!e||PGS.busy)return;
    const errs=pgsValidate(e,status);if(errs.length){PGS.err=errs.join(' ');pgsRerender();return;}
    PGS.busy=true;PGS.err='';pgsRerender();
    const name=e._name;const old=typeof ccFind==='function'?ccFind(name):null;
    const now=new Date().toISOString();
    const prev=old&&old.guide||{};
    const guide={equipment:String(e.equipment||'').trim(),location:String(e.location||'').trim(),
      find:String(e.find||'').trim(),setup:String(e.setup||'').trim(),technique:String(e.technique||'').trim(),breath:String(e.breath||'').trim(),errors:String(e.errors||'').trim(),
      anatomy:{primary:String(e.anatomy&&e.anatomy.primary||'').trim(),synergist:String(e.anatomy&&e.anatomy.synergist||'').trim(),stabilizer:String(e.anatomy&&e.anatomy.stabilizer||'').trim(),antagonist:String(e.anatomy&&e.anatomy.antagonist||'').trim()},
      anatomyNote:String(e.anatomyNote||'').trim(),studioImg:String(e.studioImg||''),img:String(e.img||''),setupImg:String(e.setupImg||''),
      source:String(e.source||'').trim(),license:String(e.license||'').trim(),ref:String(e.ref||prev.ref||''),
      status,version:(Number(prev.version)||0)+1,updatedAt:now,
      reviewedAt:status==='approved'||status==='published'?now:(prev.reviewedAt||''),reviewedBy:status==='approved'||status==='published'?(window._uid||''):(prev.reviewedBy||'')};
    const rec=old?{...old,guide,updatedAt:now}:{id:typeof ccIdFor==='function'?ccIdFor(name):'cue_'+key(name),name,prep:[],move:[],care:'',status:'draft',source:'trainer',updatedAt:now,guide};
    let ok=false;try{ok=typeof persistById==='function'?!!(await persistById('exerciseCues',rec)):false;}catch(err){ok=false;}
    PGS.busy=false;
    if(!ok){PGS.err='Nie udało się zapisać. Sprawdź połączenie.';pgsRerender();return;}
    const list=Array.isArray(window.EX_CUES)?window.EX_CUES:(window.EX_CUES=[]);
    const i=list.findIndex(c=>c.id===rec.id);if(i>=0)list[i]=rec;else list.push(rec);
    PGS.edit=null;
    if(typeof notify==='function')notify(status==='published'?'Przewodnik opublikowany — klienci w wyglądzie Prostym go zobaczą':'Zapisano: '+pgsStatusLabel(status));
    pgsRerender();
  }
  function pgsPilot(name){const p=pgPilotFor(name);if(!p)return;
    PGS.edit={...p,anatomy:{...p.anatomy},source:'Brief Progress Guide 1.0 (Piotr, 11.12.2026)',license:'Teksty własne Team Progress',_name:name};delete PGS.edit.name;
    pgsRerender();}
  /** Zdjęcie sprzętu ze studia: zmniejszone w telefonie/przeglądarce do 1280 px (WebP, gdy się da), do mediów ćwiczeń. */
  async function pgsShrink(file){
    try{
      const bmp=await createImageBitmap(file);const sc=Math.min(1,PG_PHOTO_MAX/Math.max(bmp.width,bmp.height));
      const cv=document.createElement('canvas');cv.width=Math.round(bmp.width*sc);cv.height=Math.round(bmp.height*sc);
      cv.getContext('2d').drawImage(bmp,0,0,cv.width,cv.height);
      const blob=await new Promise(r=>cv.toBlob(r,'image/webp',0.82));
      if(blob&&blob.type==='image/webp')return {blob,ext:'webp',type:'image/webp'};
      const jpg=await new Promise(r=>cv.toBlob(r,'image/jpeg',0.84));
      return jpg?{blob:jpg,ext:'jpg',type:'image/jpeg'}:null;
    }catch(e){return null;}
  }
  async function pgsUpload(file){
    if(!file||!PGS.edit)return;
    if(!/^image\/(jpeg|png|webp)$/.test(file.type)){PGS.err='Wybierz zdjęcie JPG, PNG albo WebP.';pgsRerender();return;}
    if(typeof window._uploadBytes!=='function'||typeof window._storageRef!=='function'||!window._storage||!window._uid){PGS.err='Wgrywanie zdjęć jest teraz niedostępne. Odśwież aplikację.';pgsRerender();return;}
    PGS.busy=true;PGS.err='';pgsRerender();
    try{
      const small=await pgsShrink(file)||{blob:file,ext:(file.type.split('/')[1]||'jpg').replace('jpeg','jpg'),type:file.type};
      const slug=typeof exerciseSlug==='function'?exerciseSlug(PGS.edit._name):key(PGS.edit._name).replace(/[^a-z0-9]+/g,'-');
      const path='exercise-media/'+window._uid+'/guide/'+slug+'-'+Date.now().toString(36)+'.'+small.ext;
      const ref=window._storageRef(window._storage,path);
      await window._uploadBytes(ref,small.blob,{contentType:small.type});
      PGS.edit.studioImg=await window._getDownloadURL(ref);
      if(!PGS.edit.license)PGS.edit.license='Własne zdjęcie studia';
    }catch(e){PGS.err='Nie udało się wgrać zdjęcia. Sprawdź połączenie i spróbuj ponownie.';}
    PGS.busy=false;pgsRerender();
  }
  function pgsRerender(){
    const box=document.querySelector('[data-pg-studio]');
    if(box&&PGS.edit){const tmp=document.createElement('div');tmp.innerHTML=pgsStudioHTML(PGS.edit._name);box.replaceWith(tmp.firstElementChild);return;}
    if(typeof ccRender==='function')ccRender();
  }
  if(typeof uiAction==='function'){
    uiAction('pg-save',d=>pgsSave(d.status));
    uiAction('pg-pilot',d=>pgsPilot(d.name));
    uiAction('pg-photo-del',()=>{if(PGS.edit){PGS.edit.studioImg='';pgsRerender();}});
  }

  Object.assign(window,{PG_PILOT,PG_STATUSES,pgPilotFor,pgGuide,pgPublished,pgEquipImage,pgStage,pgAdvance,pgRepeat,pgOpenSheet,pgPref,pgSetPref,pgSheet,pgDoseText,
    pgsStudioHTML,pgsChip,pgsPatch,pgsPatchA,pgsSave,pgsPilot,pgsUpload,pgsComplete,pgInstallClient});
  pgInstallClient();
})();
