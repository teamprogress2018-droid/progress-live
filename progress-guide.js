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
    {ref:'EX003',name:'Wyciskanie hantli na ławce skośnej',title:'Wyciskanie hantli na ławce pod skosem',equipment:'Regulowana ławka i dwa hantle',
      find:'Znajdź regulowaną ławkę treningową oraz dwa hantle o ciężarze wskazanym w planie.',
      setup:'Ustaw oparcie pod kątem od 30 do 45 stopni, chyba że trener zalecił inaczej. Usiądź z hantlami opartymi na udach. Kładąc się, podnieś je kolanami nad klatkę.',
      technique:'Opuść hantle w kontrolowany sposób, a następnie wypchnij je w górę, zachowując stabilną pozycję.',
      breath:'Wykonaj wdech podczas opuszczania hantli i wydech podczas wyciskania.',
      errors:'Nie odbijaj ciężaru, nie unoś pośladków i nie opuszczaj hantli poza komfortowy zakres ruchu.',
      anatomy:{primary:'mięsień piersiowy większy, ze szczególnym udziałem części obojczykowej',synergist:'przednia część mięśnia naramiennego, triceps',stabilizer:'mięśnie stożka rotatorów i stabilizatory łopatki',antagonist:''}},
    {ref:'EX013',name:'Ściąganie drążka wyciąg',title:'Ściąganie drążka do klatki',equipment:'Wyciąg górny, drążek, siedzisko i blokada ud',
      find:'Poszukaj maszyny z siedziskiem, blokadą na uda oraz długim drążkiem zawieszonym nad głową.',
      setup:'Ustaw blokadę ud, wybierz ciężar z planu i chwyć drążek.',checks:['Ustaw blokadę ud (kolana stabilnie pod wałkami).','{kg}','Usiądź i chwyć drążek.'],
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
    {ref:'EX039',name:'Uginanie młotkowe',title:'Uginanie ramion z hantlami chwytem młotkowym',equipment:'Dwa hantle',
      find:'Znajdź stojak z hantlami i wybierz odpowiednią parę.',
      setup:'Stań stabilnie. Trzymaj hantle tak, aby dłonie były skierowane do siebie.',
      technique:'Zginaj łokcie, unosząc hantle bez zmiany chwytu. Powoli opuszczaj ciężar.',
      breath:'Wykonaj wydech podczas unoszenia i wdech podczas opuszczania.',
      errors:'Nie kołysz tułowiem i nie wypychaj nadmiernie łokci do przodu.',
      anatomy:{primary:'ramienny, ramienno-promieniowy, dwugłowy ramienia',synergist:'',stabilizer:'mięśnie nadgarstka i obręczy barkowej',antagonist:''}},
    {ref:'EX045',name:'Prostowanie tricepsa wyciąg',title:'Prostowanie ramion na wyciągu',equipment:'Wyciąg górny i uchwyt linowy',
      find:'Poszukaj wyciągu z regulowaną wysokością oraz uchwytu w postaci liny zakończonej dwoma ogranicznikami.',
      setup:'Ustaw wyciąg wysoko, zamocuj linę i wybierz ciężar. Trzymaj łokcie blisko tułowia.',
      technique:'Prostuj łokcie, kierując końce liny w dół. Powoli wróć do pozycji początkowej.',
      breath:'Wykonaj wydech podczas prostowania łokci i wdech podczas powrotu.',
      errors:'Nie rozpędzaj ciężaru całym ciałem i nie przesuwaj nadmiernie ramion.',
      anatomy:{primary:'mięsień trójgłowy ramienia',synergist:'mięsień łokciowy',stabilizer:'mięśnie tułowia i obręczy barkowej',antagonist:''}},
    {ref:'EX053',name:'Przysiad Goblet',title:'Przysiad z hantlem przy klatce',equipment:'Hantel lub kettlebell',
      find:'Znajdź stojak z hantlami lub kettlebellami i wybierz ciężar wskazany przez trenera.',
      setup:'Trzymaj ciężar przed klatką piersiową. Ustaw stopy stabilnie w wygodnym rozstawie.',
      technique:'Zginaj biodra i kolana, schodząc w dół. Kolana prowadź w linii palców stóp, plecy trzymaj proste, a klatkę uniesioną. Zejdź tak nisko, jak dasz radę bez odrywania pięt, i wstań.',
      breath:'Wykonaj wdech przed zejściem, ustabilizuj tułów i wykonaj wydech podczas wstawania.',
      errors:'Nie odrywaj pięt, nie pozwalaj kolanom uciekać do środka i nie zaokrąglaj pleców.',
      anatomy:{primary:'czworogłowy uda, pośladkowy wielki',synergist:'przywodziciel wielki i mięśnie wspomagające wyprost biodra',stabilizer:'mięśnie brzucha, grzbietu i bioder',antagonist:''}},
    {ref:'EX066',name:'Mostek biodrowy',equipment:'Mata treningowa (obciążenie opcjonalnie, zgodnie z planem)',
      find:'Znajdź matę treningową oraz wolne miejsce na podłodze.',
      setup:'Połóż się na plecach, zegnij kolana i oprzyj stopy na podłożu.',
      technique:'Unieś biodra, napinając pośladki. Następnie powoli wróć do pozycji początkowej.',
      breath:'Wykonaj wydech podczas unoszenia bioder i wdech podczas opuszczania.',
      errors:'Nie unoś bioder poprzez nadmierne wyginanie dolnej części pleców.',
      anatomy:{primary:'pośladkowy wielki',synergist:'mięśnie kulszowo-goleniowe, przywodziciel wielki',stabilizer:'mięśnie tułowia',antagonist:''}},
    {ref:'EX068',name:'Martwy ciąg RDL',title:'Martwy ciąg na prostych nogach z hantlami',equipment:'Dwa hantle',variantNote:'Wariant z hantlami zatwierdzony przez trenera (13.12.2026). W bibliotece to ćwiczenie ma sprzęt „Sztanga” — wariant ze sztangą dawaj jako osobne ćwiczenie.',
      find:'Znajdź stojak z hantlami i przygotuj wolne miejsce do ćwiczenia.',
      setup:'Stań na szerokość bioder, trzymaj hantle przed udami. Lekko ugnij kolana i ściągnij łopatki.',
      technique:'Cofaj biodra do tyłu, plecy trzymaj proste, a hantle prowadź blisko nóg. Zejdź do połowy piszczeli albo do momentu, gdy poczujesz rozciąganie z tyłu ud. Wróć, wypychając biodra do przodu.',
      breath:'Wykonaj wdech przed opuszczeniem hantli, ustabilizuj tułów i wykonaj wydech podczas powrotu.',
      errors:'Nie zaokrąglaj pleców, nie zamieniaj ruchu w przysiad i nie oddalaj hantli od nóg. Jeśli poczujesz ból w dolnej części pleców, przerwij ćwiczenie.',
      anatomy:{primary:'mięśnie kulszowo-goleniowe, pośladkowy wielki',synergist:'przywodziciel wielki',stabilizer:'prostowniki grzbietu, mięśnie brzucha i chwytu',antagonist:''}},
    {ref:'EX085',name:'Wyciskanie Pallofa',title:'Wypychanie uchwytu przed siebie na wyciągu',equipment:'Regulowany wyciąg i pojedynczy uchwyt',
      find:'Znajdź wyciąg z regulowaną wysokością oraz pojedynczy uchwyt.',
      setup:'Ustaw uchwyt na wysokości klatki piersiowej. Stań bokiem do wyciągu i trzymaj uchwyt oburącz.',
      technique:'Wyprostuj ręce przed sobą, nie pozwalając, aby wyciąg obracał Twój tułów. Powoli przyciągnij uchwyt z powrotem.',
      breath:'Oddychaj spokojnie, utrzymując stabilną pozycję tułowia.',
      errors:'Nie obracaj tułowia i nie dobieraj ciężaru, który uniemożliwia zachowanie kontroli.',
      anatomy:{primary:'mięśnie skośne brzucha i pozostałe mięśnie stabilizujące tułów przeciwko rotacji',synergist:'',stabilizer:'mięsień poprzeczny brzucha, stabilizatory bioder i obręczy barkowej',antagonist:''},
      anatomyNote:'Główne zadanie to przeciwdziałanie rotacji — bez klasycznego podziału na agonistę i antagonistę.'}
  ];
  PG_PILOT.unshift({ref:'EX-LEG',name:'Wyprosty nóg maszyna',title:'Prostowanie nóg na maszynie',equipment:'Maszyna do prostowania nóg (siedzisko, oparcie, wałek przy podudziach)',
    find:'Znajdź maszynę z siedziskiem, oparciem i ruchomym wałkiem na wysokości dolnej części podudzi.',
    setup:'Usiądź, oprzyj plecy, ustaw kolana na wysokości osi obrotu maszyny i umieść wałek nad kostkami.',
    technique:'Powoli prostuj nogi, a następnie kontroluj ich opuszczanie. Nie szarp ciężarem.',
    breath:'Wykonaj wydech podczas prostowania nóg i wdech podczas opuszczania.',
    errors:'Nie odrywaj pośladków od siedziska, nie szarp ciężarem i nie prostuj kolan gwałtownie do końca.',
    anatomy:{primary:'czworogłowy uda',synergist:'',stabilizer:'mięśnie brzucha',antagonist:'dwugłowy uda (tył uda)'},
    anatomyNote:'Tył uda jest tu antagonistą — pokazany tylko dla wiedzy, nie pracuje jako główny mięsień.'});
  /* Pilotaż maszyn (Progress Equipment): szkice tekstów do zatwierdzenia przez trenera (status przy wczytaniu = szkic). */
  PG_PILOT.push(
    {ref:'EQ002',name:'Uginanie nóg siedząc',equipment:'Maszyna do uginania nóg siedząc',
      find:'Maszyna wygląda podobnie do tej do prostowania nóg. Różnica: tu wałek jest za łydkami, a nogi zginasz w dół, pod siedzisko.',
      setup:'Usiądź, oprzyj plecy, ustaw kolana na wysokości osi obrotu. Wałek ustaw za łydkami, tuż nad piętami. Górny wałek dociśnij do ud, tuż nad kolanami.',
      technique:'Zginaj kolana, przyciągając wałek pod siedzisko. Powoli wróć do wyprostu.',
      breath:'Wykonaj wydech podczas zginania kolan i wdech podczas powrotu.',
      errors:'Nie unoś bioder z siedziska i nie pozwalaj, aby ciężar gwałtownie wracał.',
      anatomy:{primary:'mięśnie kulszowo-goleniowe (tył uda)',synergist:'mięsień brzuchaty łydki',stabilizer:'mięśnie tułowia',antagonist:'czworogłowy uda'}},
    {ref:'EQ003',name:'Wyciskanie nogami',equipment:'Suwnica 45° (platforma na stopy, oparcie, obciążenie na prowadnicach)',
      find:'Znajdź suwnicę ustawioną pod kątem, z dużą platformą na stopy, oparciem i obciążeniem na prowadnicach.',
      setup:'Usiądź, oprzyj plecy i głowę, postaw stopy na platformie na szerokość bioder. Zwolnij blokady dopiero w stabilnej pozycji.',
      technique:'Uginaj kolana, opuszczając platformę w kontrolowany sposób, a następnie wypchnij ją, nie blokując kolan do końca.',
      breath:'Wykonaj wdech podczas opuszczania platformy i wydech podczas wypychania.',
      errors:'Nie odrywaj pośladków od oparcia, nie prostuj kolan gwałtownie do końca i nie schodź poza komfortowy zakres.',
      anatomy:{primary:'czworogłowy uda, pośladkowy wielki',synergist:'przywodziciel wielki',stabilizer:'mięśnie brzucha',antagonist:''}},
    {ref:'EQ009',name:'Wyciskanie na maszynie',equipment:'Maszyna do wyciskania na klatkę (chest press)',
      find:'Znajdź maszynę z siedziskiem, wysokim oparciem i dwoma uchwytami na wysokości klatki piersiowej.',
      setup:'Ustaw siedzisko tak, aby uchwyty były na wysokości środka klatki piersiowej. Oprzyj plecy i stopy.',
      technique:'Wypchnij uchwyty przed siebie, nie prostując łokci gwałtownie do końca, a następnie powoli wróć.',
      breath:'Wykonaj wydech podczas wypychania i wdech podczas powrotu.',
      errors:'Nie odrywaj pleców od oparcia i nie unoś barków w kierunku uszu.',
      anatomy:{primary:'mięsień piersiowy większy',synergist:'przednia część mięśnia naramiennego, triceps',stabilizer:'stabilizatory łopatki',antagonist:''}},
    {ref:'EQ010',name:'Wyciskanie barków maszyna',equipment:'Maszyna do wyciskania nad głowę (shoulder press)',
      find:'Znajdź maszynę z pionowym oparciem i uchwytami na wysokości barków, które wypycha się nad głowę.',
      setup:'Ustaw siedzisko tak, aby uchwyty były mniej więcej na wysokości barków. Oprzyj plecy i stopy.',
      technique:'Wypchnij uchwyty nad głowę, nie prostując łokci gwałtownie do końca. Powoli wróć do pozycji początkowej.',
      breath:'Wykonaj wydech podczas wypychania i wdech podczas opuszczania.',
      errors:'Nie wyginaj mocno dolnej części pleców i nie opuszczaj uchwytów poza komfortowy zakres.',
      anatomy:{primary:'przednia część mięśnia naramiennego, środkowa część mięśnia naramiennego',synergist:'triceps',stabilizer:'mięśnie tułowia i stabilizatory łopatki',antagonist:''}},
    {ref:'EQ008',name:'Butterfly (peck deck)',equipment:'Butterfly (pec deck) — siedzisko, oparcie i dwa ruchome ramiona',
      find:'Znajdź maszynę z siedziskiem, oparciem i dwoma ruchomymi ramionami z uchwytami po bokach.',
      setup:'Ustaw siedzisko tak, aby uchwyty były na wysokości klatki piersiowej. Oprzyj plecy i lekko ugnij łokcie.',
      technique:'Złącz ramiona przed sobą łukiem, a następnie powoli rozsuń je do komfortowego rozciągnięcia.',
      breath:'Wykonaj wydech podczas złączania ramion i wdech podczas rozsuwania.',
      errors:'Nie odrywaj pleców od oparcia i nie rozsuwaj ramion poza komfortowy zakres.',
      anatomy:{primary:'mięsień piersiowy większy',synergist:'przednia część mięśnia naramiennego',stabilizer:'stabilizatory łopatki',antagonist:''}}
  );
  PG_PILOT.push(
    {ref:'EQ011',name:'Abdukcja biodra maszyna',equipment:'Maszyna do odwodzenia nóg (abduktor)',
      find:'Poduszki są po zewnętrznej stronie kolan. Rozpychasz nogi na boki.',setup:'',technique:'',breath:'',errors:'',
      anatomy:{primary:'',synergist:'',stabilizer:'',antagonist:''}},
    {ref:'EQ012',name:'Przywodzenie biodra maszyna',equipment:'Maszyna do przywodzenia nóg (adduktor)',
      find:'Poduszki są po wewnętrznej stronie kolan. Ściskasz nogi do środka.',setup:'',technique:'',breath:'',errors:'',
      anatomy:{primary:'',synergist:'',stabilizer:'',antagonist:''}});
  /** 10 ćwiczeń pilotażowych z grafiką maszyny (start Progress Guide na maszynach). */
  const PG_PILOT_MACHINES=['Wyprosty nóg maszyna','Uginanie nóg siedząc','Wyciskanie nogami','Ściąganie drążka wyciąg','Wiosłowanie wyciągiem siedząc','Wyciskanie na maszynie','Wyciskanie barków maszyna','Butterfly (peck deck)','Prostowanie tricepsa wyciąg','Wyciskanie Pallofa'];
  /* Progress Equipment 1.0 — własne grafiki maszyn (AI, styl Progress), assets/guide/equipment/EQxxx.webp.
   * Każda wymaga weryfikacji trenera: trafia do klienta tylko jako `guide.img` opublikowanego przewodnika. */
  const PG_EQ_DIR='assets/guide/equipment/';
  const PG_EQUIPMENT=[
    {id:'EQ001',label:'Maszyna do prostowania nóg',ex:['Wyprosty nóg maszyna','Wyprosty nóg jednonóż']},
    {id:'EQ002',label:'Maszyna do uginania nóg siedząc',ex:['Uginanie nóg siedząc'],check:'Sprawdź ułożenie wałków: przy uginaniu nogi leżą na wałku, a drugi wałek jest za łydkami.'},
    {id:'EQ003',label:'Suwnica 45°',ex:["Wyciskanie nogami","Wyciskanie nogami jednonóż","Wspięcia na palce na suwnicy"]},
    {id:'EQ004',label:'Wyciąg górny (ściąganie drążka)',ex:["Ściąganie drążka wyciąg","Ściąganie drążka szerokim chwytem","Ściąganie drążka podchwytem","Ściąganie drążka wąskim chwytem","Ściąganie drążka jednorącz"]},
    {id:'EQ005',label:'Wyciąg dolny (wiosłowanie siedząc)',ex:["Wiosłowanie wyciągiem siedząc"]},
    {id:'EQ006',label:'Brama wielofunkcyjna (dwa wyciągi)',ex:["Prostowanie tricepsa wyciąg","Wyciskanie Pallofa","Ściąganie do twarzy (face pull)","Rozpiętki na wyciągu","Rozpiętki na wyciągu w poziomie","Odwodzenie biodra na wyciągu","Krzyżowanie wyciągów góra–dół","Krzyżowanie wyciągów dół–góra","Ściąganie prostymi rękami","Unoszenie wyciągiem bokiem","Unoszenie bokiem na wyciągu jednorącz","Uginanie na wyciągu","Uginanie Bayesian","Prostowanie za głowę wyciąg","Prostowanie linką","Prostowanie jednorącz wyciąg","Kickback pośladki","Pull-through wyciąg","Woodchop wyciąg","Rozpiętki na bramie na ławce skośnej","Rozpiętki jednorącz wyciąg","Wiosłowanie wyciągiem jednorącz","Unoszenie przodem na wyciągu","Odwrotne rozpiętki na wyciągu","Rotacja zewnętrzna na wyciągu","Rotacja wewnętrzna barku","Uginanie młotkowe na wyciągu","Uginanie z linką","Kickback na wyciągu","Brzuszki na wyciągu","Siekanie wyciągiem w rozkroku","Siekanie i unoszenie wyciągiem w rozkroku","Rotacja siekaniem wyciągiem w rozkroku","Uginanie na modlitewniku na wyciągu","Uginanie ramion bokiem na wyciągu","Uginanie ramion jednorącz na górnym wyciągu","Uginanie ramion na górnym wyciągu nad głową","Uginanie ramion na wyciągu na ławce skośnej","Uginanie ramion nachwytem na wyciągu"]},
    {id:'EQ007',label:'Maszyna Smitha',ex:["Przysiad w bramie Smith","Wyciskanie w bramie Smith","Wyciskanie wąskim chwytem w Smith"]},
    {id:'EQ008',label:'Butterfly (pec deck)',ex:["Butterfly (peck deck)","Odwrotne rozpiętki maszyna"]},
    {id:'EQ009',label:'Maszyna do wyciskania na klatkę (chest press)',ex:["Wyciskanie na maszynie","Wyciskanie na maszynie skos+"]},
    {id:'EQ010',label:'Maszyna do wyciskania nad głowę (shoulder press)',ex:["Wyciskanie barków maszyna"]},
    {id:'EQ011',label:'Maszyna do odwodzenia nóg (abduktor)',ex:['Abdukcja biodra maszyna'],check:'Abduktor i adduktor wyglądają podobnie — sprawdź, czy poduszki są po zewnętrznej stronie ud.'},
    {id:'EQ012',label:'Maszyna do przywodzenia nóg (adduktor)',ex:['Przywodzenie biodra maszyna'],check:'Sprawdź, czy poduszki są po wewnętrznej stronie ud.'},
    {id:'EQ013',label:'Maszyna do wypychania bioder (hip thrust)',ex:["Wypychanie bioder na maszynie"],check:'W bibliotece hip thrust jest ze sztangą — ta grafika pasuje tylko, jeśli robicie go na maszynie.'},
    {id:'EQ014',label:'Maszyna do przysiadu hack',ex:["Przysiad hack maszyna"]},
    {"id":"EQ015","label":"Maszyna do uginania nóg leżąc","ex":["Uginanie nóg leżąc"],"red":true},
    {"id":"EQ016","label":"Maszyna do wiosłowania z podparciem klatki","ex":["Wiosłowanie na maszynie"],"red":true},
    {"id":"EQ017","label":"Maszyna do dipów / tricepsa siedząc","ex":["Dipy triceps maszyna"],"red":true,"check":"Ustal, czy używana jest maszyna do dipów siedząc, czy maszyna wspomagająca podciąganie/dipy."},
    {"id":"EQ018","label":"Maszyna do uginania ramion","ex":["Uginanie na maszynie"],"red":true,"check":"Potwierdź wariant uginania ramion na maszynie i podparcie ramion."},
    {"id":"EQ019","label":"Maszyna do prostowania ramion","ex":["Prostowanie tricepsa na maszynie"],"red":true,"check":"Potwierdź wariant prostowania ramion; nie jest to dip press."},
    {"id":"EQ020","label":"Maszyna do unoszenia ramion bokiem","ex":["Unoszenie bokiem na maszynie"],"red":true},
    {"id":"EQ021","label":"Maszyna do wspięć na palce siedząc","ex":["Wspięcia na palce siedząc"],"red":true},
    {"id":"EQ022","label":"Maszyna do wspięć na palce stojąc","ex":["Wspięcia na palce stojąc"],"red":true},
    {"id":"EQ023","label":"Maszyna do przysiadu z pasem","ex":["Przysiad z pasem"],"red":true},
    {"id":"EQ024","label":"Maszyna reverse hyper","ex":["Odwrócone prostowanie tułowia"],"red":true,"check":"Potwierdź, czy używacie modelu reverse hyper z wahadłem."},
    {"id":"EQ025","label":"Maszyna do kickback pośladków","ex":["Kickback na maszynie"],"red":true},
    {"id":"EQ026","label":"Maszyna do spięć brzucha","ex":["Brzuszki na maszynie"],"red":true},
    {"id":"EQ027","label":"Maszyna / ławka GHD","ex":["GHD wyprost bioder","GHD wyprost bioder ze sztangą","GHD wyprost bioder z pauzą","GHD wyprost bioder z piłką","GHD Russian hip extension","GHD wyprost bioder jednonóż"],"red":true},
    {"id":"EQ028","label":"Maszyna do unoszenia barków","ex":["Unoszenie barków na maszynie"],"red":true,"check":"Potwierdź konstrukcję maszyny do unoszenia barków."},
    {"id":"EQ029","label":"Maszyna cardio — ergometr narciarski","ex":["Ergometr narciarski"],"red":true},
    {"id":"EQ030","label":"Maszyna cardio — schody","ex":["Schody"],"red":true},
    {"id":"EQ031","label":"Maszyna cardio — rower stacjonarny","ex":["Rower stacjonarny"],"red":true},
    {"id":"EQ032","label":"Maszyna cardio — rower poziomy","ex":["Rower poziomy"],"red":true},
    {"id":"EQ033","label":"Maszyna cardio — Airbike","ex":["Airbike"],"red":true},
    {"id":"EQ034","label":"Maszyna cardio — wioślarz","ex":["Wioślarz","Uginanie ud na wioślarzu"],"red":true},
    {"id":"EQ035","label":"Maszyna cardio — orbitrek","ex":["Orbitrek"],"red":true},
    {"id":"EQ036","label":"Maszyna cardio — bieżnia","ex":["Bieżnia"],"red":true}
  ];
  const PG_RATIO={EQ003:1024/683,EQ004:875/1024,EQ005:1024/683,EQ013:1024/683,EQ014:1024/683};
  /* Co ustawić na maszynie: [podpis, x, y] = środek zbliżenia na grafice (ułamek szerokości / wysokości). */
  const PG_SPOTS={EQ004:[['Blokada ud',.61,.61],['Ciężar',.342,.68]],EQ005:[['Oparcie stóp',.42,.67],['Ciężar',.265,.61]],EQ001:[['Wałek',.245,.635],['Ciężar',.483,.48]],EQ003:[['Oparcie',.908,.72],['Obciążenie',.29,.31]],EQ006:[['Wysokość wyciągu',.21,.333],['Ciężar',.302,.733]],
    EQ008:[['Siedzisko',.68,.765],['Ciężar',.28,.685]],EQ009:[['Siedzisko',.458,.77],['Ciężar',.325,.62]],EQ010:[['Siedzisko',.44,.767],['Ciężar',.304,.632]]};
  /** Zatwierdzone zdjęcie ruchu i maszyna dla nazwy z planu (progress-exercise-photos.js). */
  function pgLook(name){return typeof window.progressLook==='function'?window.progressLook(name):{photo:null,eq:''};}
  /** Zdjęcie z ogólnych baz (nie od trenera i nie nasze) — w treningu ustępuje naszym grafikom (Piotr 27.12). */
  function pgIsStock(u){return /free-exercise-db|^(\.\/)?assets\/ex\/|i\.ytimg\.com/.test(String(u||''));}
  function pgEquipFor(name){
    const k=key(name);const direct=PG_EQUIPMENT.find(e=>e.ex.some(n=>key(n)===k));if(direct)return direct;
    const look=pgLook(name).eq;if(look)return PG_EQUIPMENT.find(e=>e.id===look)||null;
    const alias=typeof exMediaExactAlias==='function'?exMediaExactAlias(name):'';
    return alias?PG_EQUIPMENT.find(e=>e.ex.some(n=>key(n)===key(alias)))||null:null;
  }
  function pgEquipSrc(eq){return eq?PG_EQ_DIR+eq.id+'.webp':'';}
  const PG_TECH_DIR='assets/guide/start/';
  const PG_RED_TECH=[
    {id:'EX-EZ-CURL',ex:['Uginanie gryfem łamanym','Uginanie ramion ze sztangą EZ (stojąc)','Uginanie ramion ze sztangą łamaną stojąc','Uginanie ramion ze sztangą łamaną','Uginanie EZ','EZ bar curl']},
    {id:'EX-FACE-PULL',first:true,ex:['Ściąganie do twarzy (face pull)','Face pull na wyciągu (linka z uchwytami)','Face pull na wyciągu (lina)','Face pull na wyciągu (linka z rozgałęzieniem)','Face pull na wyciągu (linka)','Face pull na wyciągu','Przyciąganie liny do twarzy','Przyciąganie linki do twarzy']}
  ];
  function pgTechniqueArt(name){
    const t=PG_RED_TECH.find(e=>e.ex.some(n=>key(n)===key(name)));
    return t?{pair:PG_TECH_DIR+t.id+'-pair.webp',startImg:PG_TECH_DIR+t.id+'-start.webp',endImg:PG_TECH_DIR+t.id+'-end.webp'}:null;
  }
  function pgSeriesFallback(name){
    const art=pgTechniqueArt(name);
    if(art)return {src:art.pair,kind:'technique',label:'Ilustracja ruchu: START / KONIEC',first:PG_RED_TECH.some(e=>e.first&&e.ex.some(n=>key(n)===key(name)))};
    const own=pgLook(name).photo;
    if(own)return {src:own.pair,kind:'technique',label:typeof window.progressPhotoLabel==='function'?window.progressPhotoLabel(own):'Ilustracja ruchu'};
    // Do sprzętu tylko jawna nazwa lub jawny alias; nie zgadujemy wariantu z fuzzy matching.
    const eq=pgEquipFor(name);
    if(eq&&!eq.check)return {src:pgEquipSrc(eq),kind:'equipment',label:'Przykładowa maszyna — nie pokaz ruchu'};
    return null;
  }
  function pgSeriesVisual(name,preferred){
    const photo=typeof window.progressPhotoFor==='function'?window.progressPhotoFor(name):null;
    if(photo){const backup=pgSeriesFallback(name);return {src:photo.pair,kind:'technique',label:window.progressPhotoLabel(photo),fallback:backup?backup.src:photo.thumb,fallbackLabel:backup?backup.label:'Ilustracja ćwiczenia'};}
    const asset=pgSeriesFallback(name);
    const offline=typeof navigator!=='undefined'&&navigator.onLine===false;
    // `first`: nasza grafika START / KONIEC przed obrazem z biblioteki (face pull, Piotr 27.12).
    const source=asset&&(!preferred||offline||asset.first||pgIsStock(preferred))?asset:{src:preferred||'',kind:'existing',label:''};
    return Object.assign({},source,{fallback:asset&&source.src!==asset.src?asset.src:'',fallbackLabel:asset?asset.label:''});
  }
  function pgSeriesImgHTML(v){
    if(!v||!v.src)return '';
    return `<img src="${esc(v.src)}" alt="${esc(v.label)}" loading="lazy" data-pg-series-image${v.kind==='equipment'||v.kind==='technique'?' data-pg-illustration':''} data-pg-fallback="${esc(v.fallback||'')}" data-pg-fallback-label="${esc(v.fallbackLabel||'')}" onerror="pgSeriesImageError(this)"><span class="pg-series-caption" data-pg-series-caption${v.label?'':' hidden'}>${esc(v.label)}</span>`;
  }
  function pgSeriesImageError(img){
    const next=img.dataset.pgFallback,label=img.dataset.pgFallbackLabel||'';
    if(next&&img.getAttribute('src')!==next){
      delete img.dataset.pgFallback;img.dataset.pgIllustration='';img.alt=label;
      const cap=img.parentElement.querySelector('[data-pg-series-caption]');if(cap){cap.textContent=label;cap.hidden=!label;}
      img.src=next;return;
    }
    const frame=img.closest('.cs-a-video');if(frame)frame.classList.add('no-media');
    img.remove();
  }

  const PG_STATUSES=[['none','Brak materiału'],['prep','W przygotowaniu'],['review','Do weryfikacji'],['approved','Zatwierdzony'],['published','Opublikowany']];
  const PG_TEXTS=[['find','Znajdź sprzęt','Jak rozpoznać sprzęt (bez lokalizacji, chyba że ją znasz).'],['setup','Przygotuj stanowisko','Ustawienie i pozycja.'],
    ['technique','Technika','Jak wykonać ruch.'],['breath','Oddychanie','Kiedy wdech, kiedy wydech.'],['errors','Najczęstsze błędy','Czego unikać.']];
  const PG_PHOTO_MAX=1280;
  const PG_IMG_SLOTS=[['studioImg','1. Maszyna / sprzęt (Twoje studio)'],['setupImg','2. Przygotowanie stanowiska'],['startImg','3. Pozycja START'],['endImg','3. Pozycja KONIEC']];
  function pgPilotFor(name){const k=key(name);return PG_PILOT.find(p=>key(p.name)===k)||null;}

  /* ---------- Dane ---------- */
  // Trener: wszystkie dokumenty katalogu (EX_CUES). Klient: tylko opublikowane przewodniki (EX_GUIDES, cgLoad).
  function pgDocFor(name){
    const k=key(name);
    const list=window._clientAppMode?(Array.isArray(window.EX_GUIDES)?window.EX_GUIDES:[]):(Array.isArray(window.EX_CUES)?window.EX_CUES:[]);
    return list.find(c=>c&&key(c.name)===k)||null;
  }
  function pgGuide(name){const d=pgDocFor(name);return d&&d.guide&&typeof d.guide==='object'?d.guide:null;}
  /** To samo ćwiczenie pod inną nazwą — tylko z jawnej listy (nigdy „podobne” z wyszukiwarki biblioteki: zła instrukcja jest gorsza niż żadna). */
  const PG_ALIAS={'Ściąganie drążka wyciąg':['Ściąganie drążka do klatki','Ściąganie drążka szerokim chwytem'],
    'Butterfly (peck deck)':['Butterfly','Pec deck','Peck deck','Rozpiętki na maszynie','Rozpiętki na maszynie (Butterfly / Pec Deck)','Rozpiętki na maszynie (Pec Deck)','Rozpiętki na maszynie (Butterfly)','Rozpiętki maszyna']};
  function pgNames(name){
    const k=key(name);const out=[name];
    Object.keys(PG_ALIAS).forEach(n=>{if(PG_ALIAS[n].some(x=>key(x)===k))out.push(n);});
    // Wyciąg górny nachwytem / szeroko — ta sama maszyna i ten sam ruch (nie: podchwyt, wąski, neutralny, jednorącz).
    if(/^ściąganie (drążka )?(z )?wyciągu górnego( do klatki)?( (szerok|nachwyt).*)?$/i.test(String(name||'').trim())&&!/jednor|wąsk|podchwyt|neutral|kark/i.test(name))out.push('Ściąganie drążka wyciąg');
    const m=typeof exMediaAlias==='function'?exMediaAlias(name):'';
    // Opis tricepsa mówi o linie — przy uchwycie V lub drążku byłby mylący.
    if(m&&!(m==='Prostowanie tricepsa wyciąg'&&/uchwyt|drąż|gryf/i.test(name)))out.push(m);
    return [...new Set(out.filter(Boolean))];
  }
  /* Maszyny na talerze: ogólne zdanie o bolcu ciężaru i siedzisku byłoby tu nieprawdziwe. */
  const PG_PLATES=['EQ003','EQ007','EQ014'];
  function pgWithMachine(name,g){
    if(!g)return g;
    const eq=pgLook(name).eq&&pgEquipFor(name);
    if(eq&&!eq.check&&(!g.img||g.equipmentRef!==eq.id))g=Object.assign({},g,{img:pgEquipSrc(eq),equipmentRef:eq.id,equipment:eq.label,kind:pgKind(eq.label)==='other'?'machine':pgKind(eq.label)});
    if(PG_PLATES.includes(g.equipmentRef)&&/bolec ciężaru/.test(g.setup||''))g=Object.assign({},g,{setup:PG_KIND.barbell[1]});
    return g;
  }
  /** Gotowy przewodnik z aplikacji (PG_PILOT, teksty zaakceptowane przez Piotra 26.12), gdy trener nie opublikował własnego w Guide Studio.
   *  Wyłączony przy prowadzeniu „Samodzielnie”. Grafika maszyny tylko bez uwagi `check`. */
  function pgBuiltin(name){
    if(!window._clientAppMode||window._pgNoBuiltin)return null;
    try{if(typeof cgSettings==='function'&&cgSettings().mode==='self')return null;}catch(e){}
    const names=pgNames(name);
    const p=names.map(pgPilotFor).find(x=>x&&x.find&&x.setup&&x.technique);if(!p)return pgWithMachine(name,pgAuto(name)||pgBasic(name));
    const eq=[p.name].concat(names).map(pgEquipFor).find(Boolean);
    return Object.assign({status:'published',builtin:true,title:name},p,{title:name,img:eq&&!eq.check?pgEquipSrc(eq):'',equipmentRef:eq&&!eq.check?eq.id:''},pgTechniqueArt(name)||{});
  }
  /* Kroki dla KAŻDEGO ćwiczenia, które miało ekran „Przygotuj się” (Piotr 26.12). Technika = wskazówki trenera (exerciseCues) albo opis
   * z biblioteki — nic nie dopisujemy o ruchu; znalezienie i ustawienie to ogólne zdania zależne od rodzaju sprzętu. */
  const PG_KIND={
    machine:['Poszukaj maszyny podobnej do tej na siłowni.','Dopasuj siedzisko i podpórki do swojego wzrostu. Sprawdź, czy bolec ciężaru jest wsunięty do końca.'],
    cable:['Poszukaj wyciągu: stos ciężarków, linka i uchwyt.','Załóż uchwyt z planu. Sprawdź, czy bolec ciężaru jest wsunięty do końca.'],
    dumbbell:['Podejdź do stojaka z hantlami.','Weź hantle z ciężarem z planu. Zrób sobie wolne miejsce wokół.'],
    barbell:['Znajdź sztangę i wolne stanowisko.','Załóż talerze i zabezpiecz je zaciskami. Zrób sobie wolne miejsce wokół.'],
    kettlebell:['Znajdź kettlebell z ciężarem z planu.','Postaw kettlebell na równym podłożu. Zrób sobie wolne miejsce wokół.'],
    band:['Znajdź taśmę oporową.','Sprawdź, czy taśma nie jest uszkodzona. Zrób sobie wolne miejsce wokół.'],
    body:['Nie potrzebujesz maszyny. Znajdź wolne miejsce i matę.','Zrób sobie wolne miejsce wokół. Zobacz, jak wygląda ćwiczenie, zanim zaczniesz.'],
    other:['Przygotuj sprzęt do tego ćwiczenia. Jeśli nie wiesz, czego szukać, zapytaj trenera.','Sprawdź sprzęt i zrób sobie wolne miejsce wokół.']};
  function pgKind(label){const t=String(label||'').toLowerCase();
    return /własna masa|własnego ciała|bez maszyny/.test(t)?'body':/maszyn|suwnic|butterfly|abduk|adduk|smith/.test(t)?'machine':/wyciąg|bram/.test(t)?'cable':/hant/.test(t)?'dumbbell':/kettlebell/.test(t)?'kettlebell':/sztang|gryf/.test(t)?'barbell':/taśm|gum/.test(t)?'band':'other';}
  function pgAuto(name){
    if(typeof cgCue!=='function'||typeof cgPrepEquip!=='function')return null;
    const cue=cgCue(name);if(!cue||!(cue.prep||[]).length)return null;
    const eq=cgPrepEquip({name});const kind=pgKind(eq.label);const lib=cue.source==='library';
    const dot=t=>{t=String(t||'').trim();return t&&!/[.!?]$/.test(t)?t+'.':t;};
    const tip=lib&&typeof csTechHowTip==='function'?String(csTechHowTip({name})||'').replace(/\s+/g,' ').trim():'';
    const move=lib?[dot(tip)]:(cue.move&&cue.move.length?cue.move:cue.prep).map(dot);
    const ref=(PG_EQUIPMENT.find(e=>eq.img&&pgEquipSrc(e)===eq.img)||{}).id||'';
    const device=PG_EQUIPMENT.find(e=>e.id===ref);
    const setup=lib&&device&&device.red?'Dopasuj ustawienie stanowiska zgodnie z zaleceniami trenera. Sprawdź stabilność sprzętu i elementów regulacyjnych.':lib?PG_KIND[kind][1]:cue.prep.map(dot).join(' ');
    return Object.assign({status:'published',builtin:true,auto:true,kind,name,title:name,equipment:kind==='body'?'':eq.label,find:PG_KIND[kind][0],
      setup,technique:move.join(' '),breath:'',errors:dot(cue.care),img:eq.img,equipmentRef:ref,
      cueLines:lib?{}:{setup:cue.prep.map(dot),technique:move}},pgTechniqueArt(name)||{});
  }
  /** Rodzaj sprzętu wprost z nazwy ćwiczenia — tylko wyciąg i maszyna (przy wolnym ciężarze nie ma czego szukać, Piotr 26.12). */
  function pgNameKind(name){
    const t=' '+String(name||'').toLowerCase()+' ';const end='(?![a-ząćęłńóśźż])';
    if(/bez maszyny/.test(t))return '';
    if(new RegExp('wyciąg(u|iem|i|ach|ami)?'+end+'|bram(a|ie|y|ą)'+end).test(t)&&!/smith/.test(t))return 'cable';
    return new RegExp('maszyn(a|ie|y|ą)'+end+'|suwnic|butterfly|pec deck|peck deck|smith').test(t)?'machine':'';
  }
  /** Maszyna przed serią 1 także wtedy, gdy ćwiczenie nie ma opisu ani wskazówek (Piotr 27.12). Grafika tylko przy dokładnie rozpoznanym
   *  sprzęcie; przy nieznanej nazwie sam krok „Znajdź sprzęt” — bez zgadywania maszyny i bez dopisywania techniki. */
  function pgBasic(name){
    const eq=pgNames(name).map(pgEquipFor).find(Boolean)||null;const known=eq&&!eq.check?eq:null;
    const kind=eq?pgKind(eq.label):pgNameKind(name);if(kind!=='machine'&&kind!=='cable')return null;
    return Object.assign({status:'published',builtin:true,auto:true,basic:true,kind,name,title:name,
      equipment:known?known.label:kind==='cable'?'Wyciąg':'Maszyna',find:kind==='machine'&&!known?PG_KIND.other[0]:PG_KIND[kind][0],
      setup:eq&&eq.red?'Dopasuj ustawienie stanowiska zgodnie z zaleceniami trenera. Sprawdź stabilność sprzętu i elementów regulacyjnych.':PG_KIND[kind][1],
      technique:'',breath:'',errors:'',img:known?pgEquipSrc(known):'',equipmentRef:known?known.id:'',cueLines:{}},pgTechniqueArt(name)||{});
  }
  /** Ćwiczenia z planu, przy których klient nie zobaczy grafiki maszyny (dla trenera). */
  function pgPlanGaps(plan){
    const out=[];const seen=new Set();
    ((plan&&plan.days)||[]).forEach(d=>((d&&d.exercises)||[]).forEach(e=>{
      const p=typeof parsePlanExercise==='function'?parsePlanExercise(e):e;const n=String(p&&(p.name||p.n)||'').trim();
      if(!n||seen.has(key(n)))return;seen.add(key(n));
      const doc=pgGuide(n);if(doc&&doc.status==='published'&&(doc.studioImg||doc.img))return;
      const eq=pgNames(n).map(pgEquipFor).find(Boolean);if(eq?eq.check:pgNameKind(n))out.push(n);
    }));
    return out;
  }
  function pgGapsHTML(c){
    const plan=typeof capClientPlan==='function'?capClientPlan(c):null;const gaps=pgPlanGaps(plan);if(!gaps.length)return '';
    return `<section class="wu-card" id="pg-gaps" role="note" aria-labelledby="pg-gaps-h"><h3 id="pg-gaps-h" class="cp-section-title" style="margin:0 0 6px;">BRAK GRAFIKI MASZYNY</h3>
      <ul class="wu-list">${gaps.map(n=>`<li><b>${esc(n)}</b></li>`).join('')}</ul>
      <p class="wu-sub">Klient zobaczy krok „Znajdź sprzęt” bez zdjęcia. Wybierz to ćwiczenie z biblioteki albo dodaj zdjęcie w przewodniku.</p></section>`;
  }
  /** Przewodnik widoczny dla klienta: opublikowany przez trenera, a bez niego gotowy z aplikacji. */
  function pgPublished(name){
    const g=pgNames(name).map(pgGuide).find(x=>x&&x.status==='published'&&PG_TEXTS.some(([f])=>String(x[f]||'').trim()));
    return g||pgBuiltin(name);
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
  /* Warianty: A „full” — krok po kroku; B „one” — wszystko na jednym ekranie; C „auto” — adaptacyjnie: krok po kroku,
   * dopóki klient sam nie zaznaczy „Znam to ćwiczenie” (wtedy jeden ekran). Liczba wykonań NIE oznacza opanowania techniki. Dawne „short” = C. */
  const PG_MODES={full:'A — krok po kroku',one:'B — wszystko na jednym ekranie',auto:'C — prowadzenie adaptacyjne'};
  function pgKnownKey(){return 'pl_pg_known_v1:'+(window._clientId||'guest');}
  function pgKnownMap(){try{return JSON.parse(localStorage.getItem(pgKnownKey())||'{}')||{};}catch(e){return {};}}
  function pgKnown(name){return !!pgKnownMap()[key(name)];}
  function pgSetKnown(on){
    const cw=window._cw;const ex=cw&&cw.exercises[cw.exIdx];if(!ex)return;
    const m=pgKnownMap();if(on)m[key(ex.name)]=new Date().toISOString().slice(0,10);else delete m[key(ex.name)];
    try{localStorage.setItem(pgKnownKey(),JSON.stringify(m));}catch(e){}
    if(cw.pg)delete cw.pg[cw.exIdx];if(cw.pgSaid)Object.keys(cw.pgSaid).forEach(k=>{if(k.indexOf('pg:'+cw.exIdx+':')===0)delete cw.pgSaid[k];});
    if(typeof cwRender==='function')cwRender();
  }
  function pgPref(){try{const v=localStorage.getItem(pgPrefKey())||new URLSearchParams(location.search).get('pg')||'';
    if(v==='short')return 'auto';return PG_MODES[v]?v:'full';}catch(e){return 'full';}}
  function pgSetPref(m){try{localStorage.setItem(pgPrefKey(),PG_MODES[m]?m:'full');}catch(e){}const cw=window._cw;if(cw&&typeof cwRender==='function')cwRender();}
  function pgGuided(){try{return typeof cgsOn==='function'&&!!cgsOn();}catch(e){return false;}}
  function pgGender(){
    try{const c=(window.CL||[]).find(x=>x&&x.id===window._clientId)||{};const g=String(c.gender||c.sex||'').toLowerCase();
      if(/^(k|f|female|kobieta|w)/.test(g))return 'f';if(/^(m|male|mężczyzna|mezczyzna)/.test(g))return 'm';}catch(e){}
    return '';
  }
  const pgG=(f,m,n)=>{const g=pgGender();return g==='f'?f:g==='m'?m:n;};

  /* Nowe kroki mają własne „widziane”: obejrzany wcześniej stary ekran „Przygotuj się” nie może ich ukryć (Piotr 26.12). */
  function pgSeenKey(){return 'pl_pg_seen_v2:'+(window._clientId||'guest');}
  function pgSeenMap(){try{return JSON.parse(localStorage.getItem(pgSeenKey())||'{}')||{};}catch(e){return {};}}
  function pgMarkSeen(name){const m=pgSeenMap();m[key(name)]=Date.now();try{localStorage.setItem(pgSeenKey(),JSON.stringify(m));}catch(e){}}
  /** Pierwsze 3 treningi z ćwiczeniem zawsze, potem raz w tygodniu. */
  function pgDue(name){const last=Number(pgSeenMap()[key(name)]||0);return (typeof cgTimesDone==='function'?cgTimesDone(name):0)<3||!last||Date.now()-last>=7*864e5;}
  /** Etap przewodnika dla ćwiczenia: 'find' | 'setup' | 'technique' | '' (zwykły ekran serii). */
  function pgStage(cw,idx){
    if(!cw||cw.phase!=='exercise'||cw.editSet)return '';
    const ex=cw.exercises&&cw.exercises[idx];if(!ex||ex.skipped)return '';
    if((ex.sets||[]).some(s=>s&&s.done))return '';
    const g=pgPublished(ex.name);if(!g)return '';
    // Wygląd Pełny i ćwiczenia bez własnego przewodnika: kroki dokładnie wtedy, gdy byłby ekran „Przygotuj się”.
    if(g.basic){if(!pgGuided())return '';}
    else if(!pgGuided()||g.auto){
      if(!g.builtin||typeof cgCue!=='function')return '';
      if(!cw.pg||cw.pg[idx]==null){const q=cgCue(ex.name);if(!q||!(q.prep||[]).length||(cw.cgPrep&&cw.cgPrep[idx]))return '';}
    }
    if(g.builtin&&typeof cgSettings==='function'&&!cgSettings().prep)return '';
    cw.pg=cw.pg||{};
    let st=cw.pg[idx];
    if(st==null){
      // Gotowy przewodnik: pierwsze 3 treningi z ćwiczeniem, potem przypomnienie raz w tygodniu (jak „Przygotuj się”).
      st=g.builtin&&!pgDue(ex.name)?'done':pgStepsOf(cw,idx,g)[0];
      cw.pg[idx]=st;
    }
    if(st==='done')return '';
    // Trening zaczęty przed zmianą kroków (aktualizacja, przełącznik trenera): krok, którego już nie ma → pierwszy dostępny.
    const have=pgStepsOf(cw,idx,g);if(have.indexOf(st)<0)st=cw.pg[idx]=have[0];
    // Krok „Przygotuj się” z prowadzenia (coach-guide.js) jest tu zastąpiony stanowiskiem z przewodnika.
    cw.cgPrep=cw.cgPrep||{};cw.cgPrep[idx]=1;
    return st;
  }
  function pgNext(st,g,cw,idx){
    const steps=cw?pgStepsOf(cw,idx,g):['find','setup','technique'];const i=steps.indexOf(st);
    return i>=0&&i<steps.length-1?steps[i+1]:'done';
  }

  /* ---------- Głos (Progress Voice) ---------- */
  function pgVoiceOn(){try{return typeof pvSettings==='function'&&pvSettings().enabled;}catch(e){return false;}}
  /* Co mówi przewodnik, zależnie od poziomu prowadzenia (Progress Voice → „Poziom prowadzenia”):
   *  extended — pełne: + oddychanie, najważniejszy błąd i plan serii; standard — sprzęt, ustawienie, technika;
   *  short — nazwa i po jednym, pierwszym zdaniu; minimal / countdown — przewodnik milczy (nazwę mówi zapowiedź ćwiczenia). */
  function pgFirst(t){const m=String(t||'').trim().match(/^.*?[.!?](\s|$)/);return m?m[0].trim():String(t||'').trim();}
  function pgIntro(cw,ex){
    const first=cw&&cw.exIdx===0;const nm=typeof pvExName==='function'?pvExName(ex.name):String(ex.name||'');
    return (first?'Pierwsze ćwiczenie: ':'Następne ćwiczenie: ')+nm+'.';
  }
  function pgLevel(force){
    let f='standard';try{f=pvSettings().freq||'standard';}catch(e){}
    if(force)return 'extended'; // „Posłuchaj wskazówek” na żądanie: całość, z oddychaniem i najważniejszym błędem
    return f;
  }
  function pgLines(st,ex,g,level){
    const cw=window._cw;const lv=level||'extended';
    if(lv==='minimal'||lv==='countdown')return [];
    let intro=pgIntro(cw,ex);
    // Zapowiedź ćwiczenia (EXERCISE_START) właśnie mówi / powiedziała nazwę — przewodnik jej nie powtarza.
    try{if(typeof PV!=='undefined'&&cw&&((PV.speaking&&(PV.speaking.key==='ex:'+cw.exIdx||PV.speaking.exKey==='ex:'+cw.exIdx))||PV.queue.some(x=>x.key==='ex:'+cw.exIdx||x.exKey==='ex:'+cw.exIdx)||PV.log.slice(-3).some(x=>String(x.t).indexOf(intro)===0&&Date.now()-x.at<20000)))intro='';}catch(e){}
    const one=t=>lv==='short'?pgFirst(t):t;
    // Plan serii mówi zapowiedź ćwiczenia (EXERCISE_START) i jest na ekranie — tu go nie powtarzamy (instrukcja gra wtedy w całości z nagrań).
    const tech=lv==='extended'?[g.technique,g.breath,g.errors?pgFirst(g.errors):'']:[one(g.technique)];
    if(st==='find')return [intro,one(g.find)];
    if(st==='setup')return [one(g.setup)];
    if(st==='technique')return tech;
    if(st==='one')return lv==='short'?[intro,pgFirst(g.find)]:[intro,g.find,g.setup].concat(tech);
    return [];
  }
  function pgSay(st,ex,g,force){
    const cw=window._cw;if(!cw||!pgVoiceOn()||typeof pvEnqueue!=='function')return false;
    const k='pg:'+cw.exIdx+':'+st;
    cw.pgSaid=cw.pgSaid||{};
    if(cw.pgSaid[k]&&!force)return false;
    cw.pgSaid[k]=1;
    const text=pgLines(st,ex,g,pgLevel(force)).map(t=>String(t||'').trim()).filter(Boolean).join(' ');
    if(!text)return false;
    const first=cw.exIdx===0&&!(cw.exercises||[]).some(e=>(e.sets||[]).some(s=>s.done));
    // Progress Lab A07-01: zapowiedź bieżącego ćwiczenia (EXERCISE_START: nazwa + serie, powtórzenia, kg) NIE jest ucinana ani
    // usuwana — przewodnik (prio 45) gra po niej (prio 65), a wstęp z nazwą w pgLines wtedy pomija. Nieaktualne komunikaty
    // z poprzedniego ćwiczenia nadal wypadają.
    if(!first&&typeof pvDropStale==='function')try{
      const exKey='ex:'+cw.exIdx;
      pvDropStale(exKey);
    }catch(e){}
    // Wskazówki trenera z jego nagraniami — tylko gdy każde zdanie ma nagranie (inaczej część by zniknęła).
    const cl=g.cueLines&&g.cueLines[st];const rec=cl&&cl.length&&window.CG&&cl.every(t=>window.CG.urls[t])?{cgLines:cl}:{};
    return pvEnqueue({...rec,text,kind:'guide',prio:force?70:45,ttl:30000,key:force?'':k});
  }
  /** Plan do czytania na głos: liczebniki słowami („dwie serie po dziesięć powtórzeń, dwanaście kilogramów”). */
  function pgDoseSpoken(ex){
    try{
      const s=(ex.sets||[]).find(x=>!x.done)||(ex.sets||[])[0];if(!s||typeof pvNumF!=='function')return pgDoseText(ex);
      const n=(ex.sets||[]).length;const reps=String(s.reps==null?'':s.reps).trim();
      const unit=typeof exLoadUnit==='function'?exLoadUnit(ex):'kg';const weight=typeof isWeightLoadUnit==='function'?isWeightLoadUnit(unit):unit==='kg';
      const r=/[-–]/.test(reps)?reps.replace(/\s*[-–]\s*/,' do ')+' powtórzeń':pvReps(reps);
      const kg=weight?pvKg(s.kg):'';
      return 'Plan: '+pvNumF(n)+' '+pvPlural(n,'seria','serie','serii')+(r?' po '+r:'')+(kg?', '+kg:'')+'.';
    }catch(e){return pgDoseText(ex);}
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
  /* Wygląd kroków (makieta Piotra 11.12): ciemna karta „KROK k/n”, duży tytuł, duże zdjęcie, podpis z głośnikiem.
   * Przesunięcie palcem w lewo = dalej (jak główny przycisk), w prawo = poprzedni krok. Ostatni krok → ekran serii. */
  function pgIsMachine(g){if(g.kind)return g.kind==='machine'||g.kind==='cable';return /maszyn|wyciąg|wyciag|suwnic|butterfly|brama/i.test(g.equipment||'');}
  function pgTitle(st,g){
    if(st==='find')return g.kind==='body'?'Znajdź miejsce':g.kind==='other'?'Przygotuj sprzęt':pgIsMachine(g)&&!(g.basic&&!g.img)?'Znajdź tę maszynę':'Znajdź sprzęt';
    if(st==='setup')return pgIsMachine(g)?'Ustaw maszynę':'Przygotuj się';
    return 'Tak wykonaj ćwiczenie';
  }
  const pgSentences=t=>(String(t||'').match(/[^.!?]+[.!?]+/g)||[String(t||'')]).map(x=>x.trim()).filter(Boolean);
  function pgPlan(ex){
    const x=(ex.sets||[]).find(q=>!q.done)||(ex.sets||[])[0]||{};const kg=String(x.kg==null?'':x.kg).trim();
    const unit=typeof exLoadUnit==='function'?exLoadUnit(ex):'kg';const src=x._orig||x;const reps=String(ex.repsLabel||src.reps==null?'':src.reps).trim();
    return {sets:(ex.sets||[]).length,reps,kg:kg&&kg!=='0'?(typeof csNum==='function'?csNum(kg):kg)+' '+(unit||'kg'):''};
  }
  /** Lista do odhaczenia przed serią: zdania z ustawienia + ciężar z planu. */
  function pgSetupItems(ex,g){
    const kg=pgPlan(ex).kg;const load=kg?'Ustaw ciężar zgodnie z planem ('+kg+').':'Ustaw ciężar zgodnie z planem.';
    // Lista ma własną, krótszą postać (g.checks) tylko przy gotowych tekstach — głos czyta pełne zdanie z `setup`.
    if(g.builtin&&Array.isArray(g.checks))return g.checks.map(t=>t==='{kg}'?load:t);
    const items=pgSentences(g.setup);
    if(kg&&/kg$/.test(kg)&&!items.some(t=>/ciężarem z planu|ciężar z planu/i.test(t)))items.splice(Math.min(1,items.length),0,load);
    return items;
  }
  function pgCheck(i,el){
    const cw=window._cw;if(!cw)return;cw.pgChk=cw.pgChk||{};const m=cw.pgChk[cw.exIdx]=cw.pgChk[cw.exIdx]||{};m[i]=!m[i];
    if(el){el.setAttribute('aria-checked',m[i]?'true':'false');}
    if(typeof cwWriteLocal==='function')try{cwWriteLocal(cw,true);}catch(e){}
  }
  /** Krok 2 wg makiety: szeroki kadr na regulację ze strzałką, a w lupie po prawej stos z ciężarem. Bez podpisów na obrazie (są w alt i na liście). */
  const PG_ARROW='<svg viewBox="0 0 64 44" width="64" height="44" aria-hidden="true"><path d="M4 40C16 34 28 26 38 18l-7-7 29-7-9 28-6-7C34 33 20 39 4 40Z" fill="#e53935" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/></svg>';
  function pgZoomHTML(g){
    const spots=PG_SPOTS[g.equipmentRef];if(!spots||!g.img||g.img!==PG_EQ_DIR+g.equipmentRef+'.webp')return '';
    const R=PG_RATIO[g.equipmentRef]||1024/936;const [m,l]=spots;
    // kadr: środek punktu m w (tx,ty) ramki o proporcjach A; Z = ile razy obraz szerszy od ramki
    const box=(x,y,Z,A,tx,ty)=>{const w=Z,h=Z/R*A;const px=Math.max(0,Math.min(1,(x*w-tx)/(w-1))),py=Math.max(0,Math.min(1,(y*h-ty)/(h-1)));return {css:`background-size:${Z*100}% auto;background-position:${(px*100).toFixed(1)}% ${(py*100).toFixed(1)}%`,x:(x*w-px*(w-1))*100,y:(y*h-py*(h-1))*100};};
    const A=1.5,p=box(m[1],m[2],1.7,A,.36,.46),q=box(l[1],l[2],4.6,1,.5,.5);const img=`background-image:url('${esc(g.img)}');`;
    return `<div class="pg-media pg-zooms" data-pg-zooms role="img" aria-label="Zbliżenie: ${esc(m[0])} i ${esc(l[0])}" style="${img}${p.css}">
      <span class="pg-arrow" style="left:${p.x.toFixed(1)}%;top:${p.y.toFixed(1)}%">${PG_ARROW}</span>
      <span class="pg-zoom pg-lens" style="${img}${q.css}"></span><span class="pg-zoom pg-arrow is-lens">${PG_ARROW}</span>
      <span class="pg-zcap">${esc(m[0])}</span><span class="pg-zcap is-lens">${esc(l[0])}</span></div>`;
  }
  /** Nasza grafika ruchu (START / KONIEC) — bez samej maszyny. */
  function pgOwnMove(name){const f=pgSeriesFallback(name);return f&&f.kind==='technique'?f:null;}
  /** Plik nie działa (np. pusty w bibliotece): nasza grafika zamiast komunikatu, a gdy jej nie ma — bez pustej ramki. */
  function pgMediaFailed(el){
    const cw=window._cw;const ex=cw&&cw.exercises&&cw.exercises[cw.exIdx];if(!ex)return;
    const box=el.closest('.pg-step .pg-media');
    // Natywny odtwarzacz serii ma własny bezpieczny fallback i komunikat.
    // Ten listener działa w fazie capture, więc musi przekazać obsługę PRZED wyzerowaniem inlineVid lub linków filmu.
    if(!box&&el.tagName==='VIDEO'&&el.matches('[data-cs-inline-player]')&&el.closest('.cs-a-video')&&typeof csStopInline==='function'){csStopInline(true,el);return;}
    const inline=!box&&pgGuided()&&el.closest('.cs-s-media')&&el.closest('[data-cs-inline-player]');
    if(!box&&!inline)return;
    if(typeof navigator==='undefined'||navigator.onLine!==false){if(ex.gif&&inlineSrc(el)===ex.gif)ex.gif='';else if(ex.video&&inlineSrc(el)===ex.video)ex.video='';}
    if(inline){cw.inlineVid=null;setTimeout(()=>{if(window._cw===cw&&typeof cwRender==='function')cwRender();},0);return;}
    const tried=(box.dataset.pgTried||'')+'|'+(el.getAttribute('src')||'');
    const next=[pgOwnMove(ex.name),pgSeriesFallback(ex.name)].find(f=>f&&!tried.includes(f.src));
    if(next){box.insertAdjacentHTML('afterend',pgImg(next.src,ex.name,box.closest('[data-pg-step="technique"]')?next.label:''));const n=box.nextElementSibling;if(n)n.dataset.pgTried=tried;}
    box.remove();
  }
  function inlineSrc(el){return String(el.getAttribute('src')||'');}
  if(typeof document!=='undefined'&&document.addEventListener)document.addEventListener('error',e=>{const el=e.target;if(el&&/^(IMG|VIDEO)$/.test(el.tagName||''))try{pgMediaFailed(el);}catch(x){}},true);
  function pgMissing(label){return `<div class="pg-media is-none" data-pg-media="none" role="note"><span>${esc(label)}</span><small>Materiał w przygotowaniu</small></div>`;}
  function pgImg(src,alt,cap){return `<figure class="pg-media" data-pg-media="img"><img src="${esc(src)}" alt="${esc(alt)}" onerror="this.closest('.pg-media').classList.add('is-broken');this.remove()">${cap?`<figcaption>${esc(cap)}</figcaption>`:''}</figure>`;}
  function pgMediaHTML(st,ex,g){
    if(st==='find'){
      const im=pgEquipImage(ex,g);
      if(!im)return g.auto?'':pgMissing('Zdjęcie sprzętu');
      return pgImg(im.src,g.equipment||ex.name,im.kind==='studio'?'Sprzęt w Twoim studiu':im.kind==='universal'?(g.builtin&&!PG_EQUIPMENT.some(e=>e.id===g.equipmentRef&&e.red)?'':'Przykładowy sprzęt'):'Ilustracja ćwiczenia');
    }
    if(st==='setup'){
      if(g.setupImg)return pgImg(g.setupImg,'Przygotowanie stanowiska','');
      const z=pgZoomHTML(g);if(z)return z;
      const im=g.builtin?pgEquipImage(ex,g):null;
      return im?pgImg(im.src,g.equipment||ex.name,''):g.auto?'':pgMissing('Zdjęcie przygotowania stanowiska');
    }
    // Bez internetu film (Dysk Google) byłby czarnym polem — pokazujemy zapisaną grafikę maszyny.
    const localArt=g.builtin?pgTechniqueArt(ex.name):null;
    const photo=g.builtin&&typeof window.progressPhotoFor==='function'?window.progressPhotoFor(ex.name):null;
    if(photo&&typeof navigator!=='undefined'&&navigator.onLine===false)return pgImg(photo.pair,ex.name,window.progressPhotoLabel(photo));
    if(g.builtin&&typeof navigator!=='undefined'&&navigator.onLine===false){
      if(localArt)return pgImg(localArt.pair,ex.name,'START / KONIEC · film po powrocie internetu');
      if(g.img)return pgImg(g.img,g.equipment||ex.name,'Film zobaczysz, gdy wróci internet');
    }
    const vk=typeof csInlineVideoKind==='function'?csInlineVideoKind(ex):'';
    // Animacja z ogólnej bazy ustępuje naszemu zdjęciu ruchu; film i animacja od trenera zostają.
    const mine=g.builtin&&!(g.startImg&&!localArt)?pgOwnMove(ex.name):null;
    if(mine&&(!vk||(vk==='gif'&&pgIsStock(ex.gif))))return pgImg(mine.src,ex.name,mine.label);
    if(vk&&typeof csInlineVideoHTML==='function')return `<div class="pg-media pg-video" data-pg-video="${vk}">${csInlineVideoHTML(ex).replace(/\scontrols autoplay/,' controls autoplay muted loop')}</div>`;
    if(photo)return pgImg(photo.pair,ex.name,window.progressPhotoLabel(photo));
    if(!g.startImg&&!g.endImg&&g.builtin){const t=typeof exThumbUrl==='function'?exThumbUrl(ex)||exThumbUrl(ex.name):'';if(t)return pgImg(t,'Jak wygląda ćwiczenie: '+ex.name,'');}
    if(g.startImg||g.endImg)return `<div class="pg-media pg-pair" data-pg-media="pair">${g.startImg?`<figure><img src="${esc(g.startImg)}" alt="Pozycja początkowa"><figcaption>START</figcaption></figure>`:''}${g.endImg?`<figure><img src="${esc(g.endImg)}" alt="Pozycja końcowa"><figcaption>KONIEC</figcaption></figure>`:''}</div>`;
    return g.auto?'':pgMissing('Film lub ilustracja START / KONIEC');
  }
  function pgStepHTML(cw,ex,st,g){
    const steps=pgStepsOf(cw,cw.exIdx,g);const no=Math.max(1,steps.indexOf(st)+1);const of=steps.length;
    const n=cw.exercises.length;
    const plan=pgPlan(ex);const machine=pgIsMachine(g);
    const say=`<button type="button" class="pg-listen" data-pg-repeat aria-label="Posłuchaj wskazówek trenera" onclick="pgRepeat()"><span class="pg-listen-ico">${pgSpeakerSVG()}</span><span>Posłuchaj wskazówek trenera</span><span class="pg-wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span></button>`;
    const TI={sets:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><path d="M12 12l7-7"/>',reps:'<path d="M4 11a8 8 0 0 1 14-4l2 2M20 5v4h-4M20 13a8 8 0 0 1-14 4l-2-2M4 19v-4h4"/>',load:'<path d="M7 9h10l2.5 11h-15z"/><circle cx="12" cy="6" r="3"/>',plan:'<path d="M3 12h18M6 8v8M18 8v8M9 6v12M15 6v12"/>',dose:'<path d="M12 4l8 4-8 4-8-4zM4 12l8 4 8-4M4 16l8 4 8-4"/>'};
    const ti=k=>`<svg class="pg-ti" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TI[k]||''}</svg>`;
    const mini=`<button type="button" class="pg-listen is-mini" data-pg-repeat aria-label="Posłuchaj wskazówek trenera" onclick="pgRepeat()"><span class="pg-listen-ico">${pgSpeakerSVG()}</span></button>`;
    const tile=(k,l,v,ic)=>v?`<div class="pg-tile" data-pg-tile="${k}">${ti(ic||k)}<small>${esc(l)}</small><b>${esc(v)}</b></div>`:'';
    let extra='',primary='',foot2='';
    if(st==='find'){
      extra=`<p class="pg-lead" data-pg-find>${esc(g.find)}</p>${g.equipment&&!(g.builtin&&g.img)?`<p class="pg-note" data-pg-equip><b>Sprzęt:</b> ${esc(g.equipment)}</p>`:''}${g.location?`<p class="pg-note" data-pg-loc><b>W studiu:</b> ${esc(g.location)}</p>`:''}
        ${g.kind==='body'?'':`<button type="button" class="pg-link-btn" data-pg-busy onclick="chGo&&chGo('busy')">Sprzęt jest zajęty</button>`}`;
      if(pgPref()==='auto')extra+=`<button type="button" class="pg-link-btn" data-pg-known="1" onclick="pgSetKnown(true)">Znam to ćwiczenie — pokaż wszystko na jednym ekranie</button>`;
      primary=g.kind==='body'?'Mam miejsce':g.kind==='other'?'Sprzęt gotowy':machine?pgG('Znalazłam maszynę','Znalazłem maszynę','Mam maszynę'):pgG('Znalazłam sprzęt','Znalazłem sprzęt','Mam sprzęt');
      foot2=g.kind==='body'?'':`<button type="button" class="cs-btn pg-second" data-pg-nofind onclick="cwOpenSheet('help-pg-nofind')"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/></svg> ${machine?'Nie mogę znaleźć tej maszyny':'Nie mogę znaleźć sprzętu'}</button>`;
    }else if(st==='setup'){
      const chk=(cw.pgChk||{})[cw.exIdx]||{};
      extra=`<ul class="pg-checks" data-pg-setup>${pgSetupItems(ex,g).map((t,i)=>`<li><button type="button" role="checkbox" aria-checked="${chk[i]?'true':'false'}" class="pg-check-btn" onclick="pgCheck(${i},this)"><span class="pg-box" aria-hidden="true">✓</span><span>${esc(t)}</span></button></li>`).join('')}</ul>
        <div class="pg-tiles is-joined">${tile('load','Twój ciężar (wg planu)',plan.kg,'plan')}${tile('dose','Serie × powtórzenia',plan.reps?plan.sets+' × '+plan.reps:String(plan.sets))}</div>`;
      primary=machine?'Maszyna przygotowana':'Stanowisko gotowe';
    }else{
      const tips=pgSentences(g.technique).concat(g.errors?[pgFirst(g.errors)]:[]);
      extra=`<div class="pg-tiles" data-pg-dose aria-label="${esc(pgDoseText(ex))}">${tile('sets','Serie',String(plan.sets))}${tile('reps','Powtórzenia',plan.reps)}${tile('load','Ciężar',plan.kg)}</div>
        ${steps.length===1&&g.setup&&!(g.auto&&!(g.cueLines&&g.cueLines.setup))?`<p class="pg-note" data-pg-start><b>Na start:</b> ${esc(g.setup)}</p>`:''}
        ${tips.length?`<ul class="pg-tips" data-pg-tech>${tips.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:''}
        ${g.breath?`<p class="pg-note pg-breath" data-pg-breath><b>Oddychanie:</b> ${esc(g.breath)}</p>`:''}
        ${g.errors&&pgSentences(g.errors).length>1?`<p class="pg-note pg-errors" data-pg-errors><b>Unikaj:</b> ${esc(pgSentences(g.errors).slice(1).join(' '))}</p>`:''}
        ${pgHasAnatomy(g)?`<div class="pg-row"><button type="button" class="pg-chip-btn" data-pg-muscles onclick="cwOpenSheet('help-pg-muscles')">Jakie mięśnie pracują?</button></div>`:''}
        `;
      primary='Rozpocznij pierwszą serię';
    }
    if(g.builtin&&st===steps[0]&&st!=='one')extra+=`<button type="button" class="pg-link-btn" data-pg-off onclick="cgSkipPrepStep()">Nie pokazuj tych kroków</button>`;
    if(st==='one'){
      const s1=(ex.sets||[]).find(x=>!x.done)||{};const kg=String(s1.kg==null?'':s1.kg).trim();const unit=typeof exLoadUnit==='function'?exLoadUnit(ex):'kg';
      const sec=(f,l)=>g[f]?`<h4 class="pg-one-h">${esc(l)}</h4><p class="pg-note" data-pg-one="${f}">${esc(g[f])}</p>`:'';
      const one=`<div class="cs-ex pg-step pg-one" data-pg-step="one">
      <div class="cs-ex-top pg-top">
        <button type="button" class="cs-back-btn" aria-label="Wróć do listy ćwiczeń" onclick="cwBack()">${icon('back',24)}</button>
        <p class="pg-brand"><b>PROGRESS LIVE</b><span>Ćwiczenie ${cw.exIdx+1}/${n}</span></p>
        ${typeof pvMuteBtnHTML==='function'?pvMuteBtnHTML():''}
        <button type="button" class="cs-help-btn" data-cs-help aria-label="Pomoc i opcje" onclick="cwMenu()">?</button>
      </div>
      <div class="cs-ex-scroll pg-scroll"><div class="cs-ex-body">
        <section class="pg-card" aria-labelledby="pg-h">
          <p class="pg-kicker" data-pg-stepno>PRZEWODNIK · JEDEN EKRAN</p>
          <h3 class="pg-h" id="pg-h">${esc(g.title||ex.name)}</h3>
          ${pgMediaHTML('find',ex,g)}
          <p class="pg-say" data-pg-find><button type="button" class="pg-say-btn" data-pg-repeat aria-label="Odsłuchaj instrukcję" onclick="pgRepeat()">${pgSpeakerSVG()}</button><span>${esc(g.find||g.equipment||'')}</span></p>
          ${sec('setup','Ustawienie')}
          ${kg&&kg!=='0'?`<p class="pg-note" data-pg-load><b>Ciężar z planu:</b> ${esc(typeof csNum==='function'?csNum(kg):kg)} ${esc(unit||'kg')}</p>`:''}
          ${(()=>{const m=pgMediaHTML('technique',ex,g);return /data-pg-media="none"/.test(m)?'':`<h4 class="pg-one-h">Technika</h4>${m}`;})()}
          ${g.technique?`<p class="pg-note" data-pg-tech>${esc(g.technique)}</p>`:''}
          ${g.breath?`<p class="pg-note pg-breath" data-pg-breath><b>Oddychanie:</b> ${esc(g.breath)}</p>`:''}
          ${g.errors?`<p class="pg-note pg-errors" data-pg-errors><b>Unikaj:</b> ${esc(g.errors)}</p>`:''}
          <p class="pg-note" data-pg-dose>${esc(pgDoseText(ex))}</p>
          <div class="pg-row"><button type="button" class="pg-chip-btn" data-pg-nofind onclick="cwOpenSheet('help-pg-nofind')">Nie mogę znaleźć</button><button type="button" class="pg-chip-btn" data-pg-busy onclick="chGo&&chGo('busy')">Sprzęt jest zajęty</button>
          ${pgHasAnatomy(g)?`<button type="button" class="pg-chip-btn" data-pg-muscles onclick="cwOpenSheet('help-pg-muscles')">Jakie mięśnie pracują?</button>`:''}</div>
          ${pgPref()==='auto'?`<button type="button" class="pg-link-btn" data-pg-known="0" onclick="pgSetKnown(false)">Pokaż krok po kroku</button>`:''}
        </section>
      </div></div>
      <div class="cs-ex-foot"><button type="button" class="cs-btn cs-btn-primary" data-pg-primary="ready" onclick="pgAdvance()">${icon('check',22)}<span>${esc(pgG('Jestem gotowa','Jestem gotowy','Jestem gotowy/a'))}</span></button></div>
    </div>`;
      return one;
    }
    const pk={find:'found',setup:'setup',technique:'ready'}[st];
    const sub=st==='find'?(g.title||ex.name):st==='setup'?'Przygotuj sprzęt do ćwiczenia.':(pgSentences(g.technique).length?'Zobacz prawidłowy ruch i najważniejsze wskazówki.':'Zobacz prawidłowy ruch.');
    return `<div class="cs-ex pg-step" data-pg-step="${esc(st)}">
      <div class="cs-ex-top pg-top">
        <button type="button" class="cs-back-btn" aria-label="Wróć do listy ćwiczeń" onclick="cwBack()">${icon('back',24)}</button>
<p class="pg-brand"><b>PROGRESS <em>LIVE</em></b><span data-pg-stepno aria-label="${of>1?`Krok ${no} z ${of}, ćwiczenie`:'Ćwiczenie'} ${cw.exIdx+1} z ${n}">${of>1?`Krok ${no} z ${of}`:`Ćwiczenie ${cw.exIdx+1} z ${n}`}</span></p>
        ${typeof pvMuteBtnHTML==='function'?pvMuteBtnHTML():''}
        <button type="button" class="cs-help-btn" data-cs-help aria-label="Pomoc i opcje" onclick="cwMenu()">?</button>
      </div>
      ${of>1?`<div class="pg-prog"><div class="pg-bars" aria-hidden="true">${steps.map((x,i)=>`<span class="${i<no?'is-on':''}"></span>`).join('')}</div></div>`:''}
      <div class="cs-ex-scroll pg-scroll" data-pg-swipe><div class="cs-ex-body">
        <section class="pg-card" aria-labelledby="pg-h">
          <h3 class="pg-h" id="pg-h">${esc(pgTitle(st,g))}</h3>
          <p class="pg-subt">${esc(sub)}</p>
          ${st==='find'?'':mini}
          ${pgMediaHTML(st,ex,g)}
          ${st==='find'?say:''}
          ${extra}
        </section>
      </div></div>
      <div class="cs-ex-foot"><button type="button" class="cs-btn cs-btn-primary" data-pg-primary="${pk}" onclick="pgAdvance()">${icon(st==='technique'?'play':'check',22)}<span>${esc(primary)}</span></button>${foot2}</div>
    </div>`;
  }
  function pgPhotoHTML(ex,g){return pgMediaHTML('find',ex,g);}
  function pgSpeakerSVG(){return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/></svg>';}
  /** Czy jest co pokazać w kroku „Tak wykonaj ćwiczenie”, gdy nie mamy opisu ruchu: grafika START / KONIEC, film albo zdjęcie. */
  function pgHasLook(ex,g){
    if(g.startImg||g.endImg||(typeof csInlineVideoKind==='function'&&csInlineVideoKind(ex)))return true;
    return !!(typeof exThumbUrl==='function'&&(exThumbUrl(ex)||exThumbUrl(ex.name)));
  }
  function pgStepsOf(cw,idx,g){
    const ex=cw.exercises[idx];const mode=pgPref();
    if(mode==='one'||(mode==='auto'&&pgKnown(ex.name)))return ['one'];
    // Wolny ciężar, taśma, masa ciała: nie ma czego szukać ani ustawiać — od razu „Tak wykonaj ćwiczenie” (Piotr 26.12).
    // Przewodnik napisany przez trenera w Guide Studio zostaje taki, jaki jest.
    if(g.builtin&&!pgIsMachine(g))return ['technique'];
    const list=[];if(g.find&&(typeof csMenuShows!=='function'||csMenuShows('find')))list.push('find');if(g.setup)list.push('setup');if(!g.basic||pgHasLook(ex,g))list.push('technique');
    if(!list.length)list.push('technique');
    return list;
  }
  /** Krok wstecz (przesunięcie w prawo). */
  function pgBack(){
    const cw=window._cw;if(!cw)return false;const ex=cw.exercises[cw.exIdx];const g=ex&&pgPublished(ex.name);if(!g)return false;
    const st=pgStage(cw,cw.exIdx);const steps=pgStepsOf(cw,cw.exIdx,g);const i=steps.indexOf(st);
    if(i<=0)return false;
    try{if(typeof PV!=='undefined'&&PV.speaking&&PV.speaking.kind==='guide'&&typeof pvDropStale==='function')pvDropStale();}catch(e){}
    cw.pg[cw.exIdx]=steps[i-1];
    if(typeof cwWriteLocal==='function')try{cwWriteLocal(cw);}catch(e){}
    if(typeof cwRender==='function')cwRender();
    return true;
  }
  function pgBindSwipe(){
    const area=document.querySelector('#clive-player-inner .pg-scroll[data-pg-swipe]');
    if(!area||typeof plSwipe!=='function')return;
    const card=()=>area.querySelector('.pg-card');
    plSwipe(area,{
      ignore:'.pg-video,.pg-row,.cs-sheet,iframe,video',
      canGo:dir=>{const cw=window._cw;if(!cw||cw.sheet)return false;if(dir==='next')return true;
        const ex=cw.exercises[cw.exIdx];const g=ex&&pgPublished(ex.name);const st=pgStage(cw,cw.exIdx);return !!(g&&pgStepsOf(cw,cw.exIdx,g).indexOf(st)>0);},
      onMove:(dx,dir,ok)=>{if(typeof plSwipeFollow==='function')plSwipeFollow(card(),ok?dx:dx*0.3);},
      onCancel:()=>{if(typeof plSwipeFollow==='function')plSwipeFollow(card(),null);},
      onSwipe:dir=>{if(typeof plSwipeFollow==='function')plSwipeFollow(card(),null);
        if(typeof plHaptic==='function')try{plHaptic();}catch(e){}
        if(dir==='next')pgAdvance();else pgBack();
        const c=document.querySelector('#clive-player-inner .pg-card');if(c&&typeof plSwipeAnimate==='function')plSwipeAnimate(c,dir);}
    });
  }
  function pgHasAnatomy(g){const a=g&&g.anatomy;return !!(a&&['primary','synergist','stabilizer','antagonist'].some(k=>String(a[k]||'').trim()));}

  /* ---------- Akcje ---------- */
  function pgAdvance(){
    const cw=window._cw;if(!cw)return;
    const ex=cw.exercises[cw.exIdx];const g=ex&&pgPublished(ex.name);if(!g)return;
    const st=pgStage(cw,cw.exIdx);if(!st)return;
    if(typeof pvStop==='function'&&window.PV&&window.PV.speaking&&String(window.PV.speaking.key||'').startsWith('pg:'))try{pvStop();}catch(e){}
    if(typeof pvUnlockAudio==='function')try{pvUnlockAudio();}catch(e){}
    cw.pg[cw.exIdx]=pgNext(st,g,cw,cw.exIdx);
    cw.pgLog=(cw.pgLog||[]).concat([{exerciseName:ex.name,step:st,at:new Date().toISOString()}]);
    // Kroki zastępują „Przygotuj się” — bez tego ekran pokazałby się jeszcze raz zaraz po nich.
    if(cw.pg[cw.exIdx]==='done'){pgMarkSeen(ex.name);cw.cgPrep=cw.cgPrep||{};cw.cgPrep[cw.exIdx]=1;}
    if(cw.pg[cw.exIdx]==='done'&&typeof cgMarkSeen==='function')try{cgMarkSeen(ex.name);}catch(e){}
    if(typeof cwWriteLocal==='function')try{cwWriteLocal(cw);}catch(e){}
    if(typeof cwRender==='function')cwRender();
  }
  function pgRepeat(){
    const cw=window._cw;if(!cw)return;const ex=cw.exercises[cw.exIdx];const g=ex&&pgPublished(ex.name);if(!g)return;
    const st=pgStage(cw,cw.exIdx)||'technique';
    if(typeof pvUnlockAudio==='function')try{pvUnlockAudio();}catch(e){}
    if(!pgVoiceOn()&&typeof notify==='function')notify('Głos jest wyciszony — włącz głośnik u góry ekranu.');
    if(!pgSay(st,ex,g,true)){cw.pgFlash=Date.now();const el=document.querySelector('#clive-player-inner [data-pg-find],#clive-player-inner [data-pg-setup],#clive-player-inner [data-pg-tech]');if(el){el.classList.add('is-flash');setTimeout(()=>el.classList.remove('is-flash'),1500);}}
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
        <fieldset class="pg-pref" data-pg-pref><legend>Jak prowadzić (wygląd Prosty)</legend>
          ${Object.keys(PG_MODES).map(m=>`<label><input type="radio" name="pg-pref" value="${m}"${pref===m?' checked':''} onchange="pgSetPref('${m}')"> <span><b>${esc(PG_MODES[m])}</b><br><small>${m==='full'?'Znajdź sprzęt → przygotuj się → wykonaj ćwiczenie, z przesuwaniem palcem.':m==='one'?'Zdjęcie maszyny, ustawienie, technika i oddychanie na jednym ekranie.':'Krok po kroku, dopóki nie zaznaczysz „Znam to ćwiczenie” — wtedy jeden ekran.'}</small></span></label>`).join('')}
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
      const t=['find','setup','technique'].map(s=>pgLines(s,ex,g,'extended').filter(Boolean).join(' ')).join(' ');
      if(typeof pvEnqueue==='function')pvEnqueue({text:t,kind:'guide',prio:70,ttl:60000});return;}
  }
  if(typeof document!=='undefined'&&!window._pgBound){
    window._pgBound=true;
    document.addEventListener('click',e=>{const t=e.target&&e.target.closest?e.target.closest('[data-pg-act]'):null;if(!t||!t.closest('.cs-sheet'))return;e.preventDefault();pgSheetAct(t.getAttribute('data-pg-act'));});
  }

  /* ---------- Wpięcie w istniejący trening ---------- */
  /** Grafiki wszystkich ćwiczeń treningu od razu do pamięci (service worker): kroki mają obraz także, gdy w trakcie zniknie internet. */
  function pgPrefetchImgs(cw){
    if(typeof Image!=='function'||(typeof navigator!=='undefined'&&navigator.onLine===false))return;
    const seen={};(cw.exercises||[]).forEach(e=>{try{const g=pgPublished(e.name);const s=g&&g.img;if(s&&!seen[s]){seen[s]=1;(new Image()).src=s;}}catch(x){}});
  }
  function pgInstallClient(){
    // Fala przy „Posłuchaj…” rusza się tylko, gdy głos naprawdę mówi.
    if(!window._pgWave&&typeof setInterval==='function'&&typeof document!=='undefined')window._pgWave=setInterval(()=>{
      const b=document.querySelector('#clive-player-inner .pg-listen');if(b)b.classList.toggle('is-on',!!(window.PV&&window.PV.speaking));},400);
    // Ekran ćwiczenia: przed pierwszą serią kroki przewodnika (opakowanie zewnętrzne — po client-prosty.js).
    const oEx=window.cwSimpleExerciseHTML;
    if(typeof oEx==='function'&&!oEx._pg){
      const w=function(cw,ex){
        try{
          if(cw&&!cw.pgImgs){cw.pgImgs=1;pgPrefetchImgs(cw);}
          const st=cw&&ex?pgStage(cw,cw.exIdx):'';
          if(st){const g=pgPublished(ex.name);setTimeout(()=>{try{if(window._cw===cw&&pgStage(cw,cw.exIdx)===st)pgSay(st,ex,g);}catch(e){}},0);return pgStepHTML(cw,ex,st,g);}
        }catch(e){}
        return oEx.apply(this,arguments);
      };
      w._pg=true;window.cwSimpleExerciseHTML=w;
    }
    // Swipe między krokami: po każdym przerysowaniu treningu.
    const oRender=window.cwRender;
    if(typeof oRender==='function'&&!oRender._pg){
      const w=function(){const r=oRender.apply(this,arguments);try{pgBindSwipe();}catch(e){}return r;};
      w._pg=true;window.cwRender=w;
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
            const hp=html.indexOf('data-cs-menu-help');const at=hp>=0?hp:html.indexOf('data-cs-menu-tech');const s=at>=0?html.lastIndexOf('<button',at):-1;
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

  /* ---------- Trening demonstracyjny (index.html?pgdemo=1) ----------
   * Prawdziwy odtwarzacz treningu klienta (ten sam kod, ten sam głos, te same przerwy) na danych tylko w pamięci:
   * 6 ćwiczeń z teksami pilotażu, bez logowania i bez zapisu — każdy zapis do bazy jest tu atrapą, a szkic lokalny
   * ma osobny klucz „pg-demo”. Nie dotyka kont, klientów ani historii. Teksty to szkice do zatwierdzenia przez trenera. */
  const PG_DEMO_EX=[['Przysiad Goblet',10,12],['Ściąganie drążka wyciąg',12,30],['Wyciskanie hantli na ławce skośnej',10,10],['Martwy ciąg RDL',10,14],['Mostek biodrowy',12,0],['Wyciskanie Pallofa',10,5]];
  function pgDemoOn(){try{return new URLSearchParams(location.search).get('pgdemo')==='1';}catch(e){return false;}}
  function pgDemoRows(){
    return PG_DEMO_EX.map(([n])=>{const p=pgPilotFor(n)||{};const eq=pgEquipFor(n);
      return {id:'pg-demo__'+key(n),trainerId:'pg-demo-trainer',name:n,prep:[],move:[],status:'draft',
        guide:Object.assign({},p,{img:eq?pgEquipSrc(eq):'',status:'published',version:1,demo:true})};});
  }
  function pgDemoBoot(){
    if(window._pgDemoBooted)return;window._pgDemoBooted=true;
    try{Object.keys(localStorage).filter(k=>/pg-demo/.test(k)&&/draft|cw/i.test(k)).forEach(k=>localStorage.removeItem(k));}catch(e){}
    const noop=async(c,obj)=>obj&&typeof obj==='object'?Object.assign({},obj,{_fbId:obj.id||('demo-'+Date.now())}):obj;
    window.persistById=noop;window.clientConfirmWrite=async(col,entry)=>Object.assign({},entry,{_fbId:entry&&entry.id});
    window._setDoc=async()=>{};window._updateDoc=async()=>{};window._add=async()=>({id:'demo'});window._del=async()=>{};
    window._doc=(_db,col,id)=>({col,id});window._getDoc=async()=>({exists:()=>false,data:()=>null});
    // W03: demo nie ma bazy — bez tego zapis treningu próbowałby prawdziwej transakcji Firestore i „Zakończ” by odmawiało.
    window._runTransaction=undefined;
    window._uid='pg-demo';window._trainerId='pg-demo-trainer';window._clientId='pg-demo-client';window._clientAppMode=true;
    window.tenantSessionGeneration=(window.tenantSessionGeneration||0)+1;window._tenantDataReady=true;window._db={fixture:'pg-demo'};
    const rows=pgDemoRows();
    window.queryByTrainerId=async(col)=>col==='exerciseCues'?rows:[];
    window.EX_GUIDES=rows;
    const today=typeof todayYmd==='function'?todayYmd():new Date().toISOString().slice(0,10);
    window.CL=[{id:'pg-demo-client',trainerId:'pg-demo-trainer',name:'Demo',status:'active',appMode:'simple',appModeAt:new Date().toISOString(),level:'poczatkujacy',preferredWeekdays:[new Date().getDay()]}];
    window.PL=[{id:'pg-demo-plan',clientId:'pg-demo-client',trainerId:'pg-demo-trainer',name:'Trening demonstracyjny',weekKeys:['w1'],currentWeek:'w1',startDate:today,
      days:[{day:'Progress Guide — demo',muscles:'Całe ciało',exercises:PG_DEMO_EX.map(([n,r,kg])=>({name:n,sets:'2',reps:String(r),kg:String(kg),rest:'30s',rir:'2-3'}))}]}];
    window.SE=[];window.TASKS=[];window.PACKAGES=[];window.MSGS={'pg-demo-client':[]};window.METRIC_ENTRIES=[];
    window.SETTINGS={profile:{name:'Progress Studio'},brand:{},clientApp:{visibleSections:{}},contact:{}};
    if(typeof enterClientLiveShell==='function')enterClientLiveShell();
    if(!document.getElementById('pg-demo-banner')){
      const b=document.createElement('div');b.id='pg-demo-banner';b.setAttribute('role','status');
      b.textContent='DEMO · nic nie jest zapisywane';b.title='Trening demonstracyjny — nic nie jest zapisywane. Teksty to szkice do zatwierdzenia przez trenera. Dotknij, aby ukryć.';
      b.onclick=()=>b.remove();
      document.body.appendChild(b);
    }
  }
  if(typeof window!=='undefined'&&pgDemoOn()){
    window._pgDemo=true;
    // Po modułach Firebase (ładują się z opóźnieniem): atrapy zapisu muszą zastąpić prawdziwe funkcje.
    const go=()=>setTimeout(pgDemoBoot,300);
    if(document.readyState==='complete')go();else window.addEventListener('load',go);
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
    return {texts:PG_TEXTS.filter(([f])=>String(g[f]||'').trim()).length,photo:!!(g.studioImg||g.img),photos:PG_IMG_SLOTS.filter(([f])=>g[f]).length,anatomy:pgHasAnatomy(g)};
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
      <p class="cc-intro"><a href="index.html?pgdemo=1" target="_blank" rel="noopener" data-pg-demo-link>Uruchom trening demonstracyjny (6 ćwiczeń, nic nie jest zapisywane) ↗</a></p>
      <ul class="pg-check" data-pg-complete>
        <li class="${c.texts===5?'is-ok':''}">Instrukcje: ${c.texts} z 5</li>
        <li class="${c.photos===4?'is-ok':''}">Zdjęcia: ${c.photos||0} z 4 — sprzęt: ${c.photo?'jest':'brak'}${!c.photo&&typeof exThumbUrl==='function'&&exThumbUrl(name)?' (pokażemy ilustrację z biblioteki)':''}</li>
        <li class="${hasVideo?'is-ok':''}">Film techniki: ${hasVideo?'jest w bibliotece':'brak — dodaj w Bibliotece'}</li>
        <li class="${c.anatomy?'is-ok':''}">Anatomia: ${c.anatomy?'opisana':'brak'}</li>
        <li>Nagrania głosem: instrukcje czyta głos telefonu (nagrania ElevenLabs — po Twojej decyzji o kosztach)</li>
      </ul>
      ${pilot&&!cur?`<button type="button" class="btn btn-ghost btn-sm" data-act="pg-pilot" data-name="${esc(name)}">Wczytaj teksty pilotażu (${esc(pilot.ref)})</button>`:''}
      ${pilot&&pilot.variantNote?`<p class="cc-warn">${esc(pilot.variantNote)}</p>`:''}
      <label class="cc-field"><span>Nazwa dla klienta <em>opcjonalnie</em></span><input type="text" data-pg-f="title" value="${esc(e.title||'')}" placeholder="${esc(name)}" oninput="pgsPatch('title',this.value)"></label>
      <label class="cc-field"><span>Sprzęt</span><input type="text" data-pg-f="equipment" value="${esc(e.equipment||'')}" oninput="pgsPatch('equipment',this.value)"></label>
      ${PG_TEXTS.map(([f,l,h])=>field(f,l,h)).join('')}
      <label class="cc-field"><span>Gdzie w studiu <em>opcjonalnie</em></span><small>Tylko gdy znasz miejsce (np. „przy oknie, druga maszyna”). Bez tego aplikacja nie podaje lokalizacji.</small><input type="text" data-pg-f="location" value="${esc(e.location||'')}" oninput="pgsPatch('location',this.value)"></label>
      ${(()=>{const eq=pgEquipFor(name);if(!eq)return '';const src=pgEquipSrc(eq);const used=e.img===src;
        return `<div class="pg-eq" data-pg-eq="${eq.id}"><img src="${esc(src)}" alt="${esc(eq.label)}" class="pg-eq-img" loading="lazy">
          <div class="pg-eq-txt"><b>Progress Equipment ${esc(eq.id)}</b><span>${esc(eq.label)}</span>
          <small>Grafika własna (AI) — sprawdź budowę maszyny przed publikacją.${eq.check?' '+esc(eq.check):''}</small>
          ${used?`<span class="pg-eq-on" data-pg-eq-on>✓ Używana jako przykładowy sprzęt</span><button type="button" class="btn btn-ghost btn-sm" data-act="pg-eq-off">Nie używaj</button>`
            :`<button type="button" class="btn btn-ghost btn-sm" data-act="pg-eq-use" data-eq="${eq.id}">Użyj jako przykładowy sprzęt</button>`}</div></div>`;})()}
      <div class="pg-photos" data-pg-photos>${PG_IMG_SLOTS.map(([f,l])=>`<div class="pg-photo-edit" data-pg-slot="${f}">
        ${e[f]?`<img src="${esc(e[f])}" alt="${esc(l)}" class="pg-thumb">`:`<span class="pg-thumb is-none" aria-hidden="true"></span>`}
        <span class="pg-slot-l">${esc(l)}</span>
        <label class="btn btn-ghost btn-sm pg-upload">${e[f]?'Zmień':'Dodaj zdjęcie'}<input type="file" accept="image/jpeg,image/png,image/webp" hidden onchange="pgsUpload(this.files&&this.files[0],'${f}')"></label>
        ${e[f]?`<button type="button" class="btn btn-ghost btn-sm" data-act="pg-photo-del" data-f="${f}">Usuń</button>`:''}
      </div>`).join('')}</div>
      <p class="cc-rules">Tylko własne zdjęcia studia albo materiały z licencją. Zdjęcia z internetu bez zgody autora nie mogą trafić do aplikacji.</p>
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
      anatomyNote:String(e.anatomyNote||'').trim(),studioImg:String(e.studioImg||''),img:String(e.img||''),setupImg:String(e.setupImg||''),startImg:String(e.startImg||''),endImg:String(e.endImg||''),title:String(e.title||'').trim(),equipmentRef:String(e.equipmentRef||''),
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
    const eq=pgEquipFor(name);if(eq&&!PGS.edit.img){PGS.edit.img=pgEquipSrc(eq);PGS.edit.equipmentRef=eq.id;}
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
  async function pgsUpload(file,field){
    field=PG_IMG_SLOTS.some(x=>x[0]===field)?field:'studioImg';
    if(!file||!PGS.edit)return;
    if(!/^image\/(jpeg|png|webp)$/.test(file.type)){PGS.err='Wybierz zdjęcie JPG, PNG albo WebP.';pgsRerender();return;}
    if(typeof window._uploadBytes!=='function'||typeof window._storageRef!=='function'||!window._storage||!window._uid){PGS.err='Wgrywanie zdjęć jest teraz niedostępne. Odśwież aplikację.';pgsRerender();return;}
    PGS.busy=true;PGS.err='';pgsRerender();
    try{
      const small=await pgsShrink(file)||{blob:file,ext:(file.type.split('/')[1]||'jpg').replace('jpeg','jpg'),type:file.type};
      const slug=typeof exerciseSlug==='function'?exerciseSlug(PGS.edit._name):key(PGS.edit._name).replace(/[^a-z0-9]+/g,'-');
      const path='exercise-media/'+window._uid+'/guide/'+slug+'-'+field.replace('Img','')+'-'+Date.now().toString(36)+'.'+small.ext;
      const ref=window._storageRef(window._storage,path);
      await window._uploadBytes(ref,small.blob,{contentType:small.type});
      PGS.edit[field]=await window._getDownloadURL(ref);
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
    uiAction('pg-eq-use',d=>{const eq=PG_EQUIPMENT.find(x=>x.id===d.eq);if(PGS.edit&&eq){PGS.edit.img=pgEquipSrc(eq);PGS.edit.equipmentRef=eq.id;if(!PGS.edit.equipment)PGS.edit.equipment=eq.label;if(!PGS.edit.license)PGS.edit.license='Grafika własna Progress Equipment (AI)';pgsRerender();}});
    uiAction('pg-eq-off',()=>{if(PGS.edit){PGS.edit.img='';PGS.edit.equipmentRef='';pgsRerender();}});
    uiAction('pg-photo-del',d=>{if(PGS.edit){PGS.edit[PG_IMG_SLOTS.some(x=>x[0]===d.f)?d.f:'studioImg']='';pgsRerender();}});
  }

  Object.assign(window,{pgIsStock,pgOwnMove,pgBasic,pgPlanGaps,pgTechniqueArt,pgSeriesFallback,pgSeriesVisual,pgSeriesImgHTML,pgSeriesImageError,pgCheck,pgBuiltin,pgSetupItems,pgDemoBoot,pgDemoRows,PG_DEMO_EX,pgKnown,pgSetKnown,pgLines,pgLevel,PG_PILOT_MACHINES,PG_EQUIPMENT,pgEquipFor,pgEquipSrc,PG_PILOT,PG_STATUSES,pgPilotFor,pgGuide,pgPublished,pgEquipImage,pgStage,pgAdvance,pgBack,pgRepeat,pgOpenSheet,pgPref,pgSetPref,PG_MODES,pgStepsOf,pgSheet,pgDoseText,
    pgsStudioHTML,pgsChip,pgsPatch,pgsPatchA,pgsSave,pgsPilot,pgsUpload,pgsComplete,pgInstallClient});
  // Trener: w profilu klienta → Plan widać, przy których ćwiczeniach klient nie zobaczy maszyny.
  const planOrig=window.renderCPPlan;
  if(typeof planOrig==='function'&&!planOrig._pgGaps){
    const wrapped=function(c){
      const r=planOrig.apply(this,arguments);
      try{
        const old=document.getElementById('pg-gaps');if(old)old.remove();
        const html=c&&c.id?pgGapsHTML(c):'';const wu=document.getElementById('wu-card'),body=document.getElementById('cp-body');
        if(html&&wu)wu.insertAdjacentHTML('afterend',html);else if(html&&body)body.insertAdjacentHTML('afterbegin',html);
      }catch(e){}
      return r;
    };
    Object.assign(wrapped,planOrig,{_pgGaps:true});window.renderCPPlan=wrapped;
  }
  pgInstallClient();
})();
