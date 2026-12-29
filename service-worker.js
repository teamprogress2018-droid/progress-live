/* Progress Live — trwała powłoka aplikacji.
   Cache obejmuje wyłącznie pliki interfejsu z tej samej domeny. Dane klienta,
   logowanie i zapisy treningu pozostają w ich istniejących, bezpiecznych
   mechanizmach; aktywny trening dodatkowo zapisuje się lokalnie w aplikacji. */
// Wersja 64 naprawia sytuację, w której przeglądarka mieszała nowy index.html
// ze starszymi plikami JavaScript pozostawionymi w cache PWA.
// Wersja 67: adresy w cache sprowadzane do jednej postaci (bez duplikatów w addAll).
// Wersja 92: nawigacja zapisuje do cache tylko poprawne odpowiedzi (response.ok).
// Wersja 93: akcje delegowane (data-act) zamiast onclick z id z bazy.
// Wersja 94: szkic jadłospisu w dietDraft.
// Wersja 95: pola prywatne trenera nie trafiają do karty klienta.
// Wersja 96: historia ćwiczenia przewijana w bok.
// Wersja 99: powiadomienia push (spotkania, plan) i otwieranie właściwego ekranu po dotknięciu.
// Wersja 100: „Ściąganie wyciągu górnego …” z planu pokazuje film z biblioteki.
// Wersja 101: trening klienta — cel i poprzedni wynik razem, „Twój wynik”, przerwa ±15 s i pasek przerwy.
// Wersja 102: PDF planu — etykiety metod w komórkach tygodnia się zawijają.
// Wersja 103: mapa mięśni dla ćwiczeń bez filmu.
// Wersja 104: pusty rekord z importu nie zasłania filmu techniki; bez „Dodane podczas importu materiału.”
// Wersja 105: stan serwera wiadomości (działa / symulacja / wymaga konfiguracji), widoczny stan zapisu serii.
// Wersja 106: klucz publiczny Web Push — klient może włączyć powiadomienia z serwera.
// Wersja 107: kalendarz pokazuje imię i nazwisko klienta; szybkie dodanie klienta w oknie sesji.
// Wersja 108: telefon ze zgodą na powiadomienia zapisuje się do serwera sam przy otwarciu aplikacji.
// Wersja 109: trening klienta — ile serii zostało, odliczanie końca przerwy, rozgrzewka od trenera, podsumowanie i informacja dla trenera.
// Wersja 110: postęp w podsumowaniu treningu, pochwała od trenera, przyjazny powrót po opuszczonym treningu.
// Wersja 111: film techniki od klienta do trenera (prywatny plik, karta w czacie).
// Wersja 112: czat trenera odświeża się sam, rozgrzewka w oknie treningu, komunikaty „co dalej”.
// Wersja 113: powiadomienia dla trenera (link ?tchat= otwiera rozmowę z klientem).
// Wersja 144: ekran ćwiczenia — wariant A „Ultra Prosty” (film na ekranie, „Zapisz i dalej”, przerwa → następne ćwiczenie).
// Wersja 143: poprawki po audycie (duża czcionka, krok ciężaru, propozycja ciężaru, zamiana z Bazy Progress, opis techniki).
// Wersja 142: Postępy Progress Clean (jedno źródło liczby treningów, sylwetka, kompaktowe sekcje).
// Wersja 145: ekran Dzisiaj — wariant B „Personalny” (client-today.js).
// Wersja 141: Progress Tree — drzewo regularności w Postępach (progress-tree.js / .css).
// Wersja 147: Dzisiaj pixel-perfect (kompaktowy układ, zdjęcie treningu, Panel trenera w Profilu).
// Wersja 148: ekran ćwiczenia Minimal (pełna nazwa, niższy film, Ostatnio/Sugestia, poprawka serii).
// Wersja 149: Swipe (swipe.js / swipe.css) — ćwiczenia, kalendarz, historia, Progress Body, profile klientów.
// Wersja 150: Mobile Experience 3.0 krok 1 — haptyka, „Nie wygaszaj ekranu”, „ile zostało przerwy?”, skróty z ikony.
// Wersja 151: start bez internetu — SDK Firebase w osobnej pamięci, aplikacja klienta otwiera się z kopii danych (client-offline.js).
// Wersja 152: powiadomienia — limit 1 przypomnienia dziennie, „Wyślij test z serwera” u klienta.
// Wersja 153: logowanie bez hasła (Face ID / odcisk palca) — passkeys.js.
// Wersja 154: film techniki w małym okienku (Picture-in-Picture) — client-pip.js.
// Wersja 155: koniec przerwy na zablokowanym telefonie — push „Koniec przerwy” (client-rest-push.js).
// Wersja 156: płynne odliczanie przerwy (równe tyknięcia, cyfry głosu trenera z pamięci, przycięte „jeden”/„dwa”).
// Wersja 157: „Prowadź mnie” z opisu ćwiczenia bez zatwierdzonych wskazówek; jasny komunikat Face ID bez serwera.
// Wersja 158: bez pola „Jak wykonać ćwiczenie?” na ekranie ćwiczenia.
// Wersja 159: ekran ćwiczenia z dużym filmem (makieta Piotra) — ikony w nagłówku, szczegóły serii na żądanie.
// Wersja 160: jaśniejsze ramki pól Ciężar | Powtórzenia.
// Wersja 161: „Mam problem” w trakcie treningu (client-help.js).
// Wersja 162: „Mam problem” w podsumowaniu treningu dla trenera.
// Wersja 163: „Kontynuuj trening” zamiast „Wznów trening”.
// Wersja 164: podpowiedź „Potrzebujesz pomocy?”.
// Wersja 165: Dzisiaj wariant D + motyw klienta.
// Wersja 166: Intelligent Coaching 3.0 — etap 1.
// Wersja 167: Progress Recovery — rezerwacja zabiegów regeneracyjnych (recovery.js).
// Wersja 168: IC 3.0 etap 3 — porównanie filmów z uwagami trenera i „Zjedzone”.
// Wersja 169: panel klienta „Prowadzony” — Dzisiaj z jedną kartą, ekran treningu z przerwą pod przyciskiem, „Świetna robota!”, pasek Dzisiaj · Plan · Postępy · Więcej (client-guided.js / .css).
// Wersja 170: trening wraca do ekranu z dużym filmem (karta Piotra 7.12).
// Wersja 171: AI Coach — ustalenia trenera dla Progress AI.
// Wersja 172: cofnięty panel klienta „Prowadzony” (#612) — wraca Dzisiaj D, pasek 5 zakładek, stare podsumowanie treningu.
// Wersja 173: tryb prosty aplikacji klienta dla początkujących (client-prosty.js / .css, wybór trenera client.appMode).
// Wersja 174: płynne odliczanie głosem — cyfry z pamięci także po uśpieniu dźwięku na iPhonie, łagodne wejście/wyjście bez trzasków.
// Wersja 176: nagrania lektora (assets/voice/pv/*.mp3) w osobnej, trwałej pamięci — aktualizacja aplikacji ich nie kasuje.
// Wersja 177: menu treningu klienta bez 5 opcji i bez paska wskazówki (większy film); włącza je trener na karcie klienta (client.workoutMenu).
// Wersja 178: obraz i film ćwiczenia także przy innej nazwie w planie (ex-media-alias.js).
// Wersja 179: trening zapisuje się jako zakończony od razu po ostatniej serii.
// Wersja 180: krok „Przygotuj się” ze zdjęciem ćwiczenia i sprzętem.
// Wersja 182: niewysłany trening nie jest nadpisywany przez kolejny; SDK Firebase z pamięci także przy „online” bez działającej sieci.
// Wersja 183: trzy kroki przed każdym ćwiczeniem zamiast „Przygotuj się”.
// Wersja 184: wolny ciężar — od razu „Tak wykonaj ćwiczenie”, bez kroków o maszynie.
// Wersja 185: spóźnione potwierdzenie zapisu nie cofa zakończonego treningu na „w toku”.
// Wersja 186: lokalne grafiki Progress Equipment RED i dokładne aliasy sprzętu.
// Wersja 187: W03 — transakcyjny zapis i wykrywanie konfliktu dwóch urządzeń.
// Wersja 189: wydruk planu 12 tyg. czytelny, serie bez skoków z tygodnia na tydzień (#617).
// Wersja 190: trwała odmowa zapisu treningu — jedna wiadomość do trenera (#621).
// Wersja 191: Face pull — właściwe zdjęcie i film zamiast animacji z hantlami (#638).
// Wersja 192: czysty ekran treningu — nasze zdjęcia maszyn i ruchu, prostsza przerwa.
// Wersja 193: Plan klienta — właściwa kolejność dni po treningu i „Zrobione” także bez internetu.
// Wersja 194: ekran przerwy równo rozłożony.
// Wersja 195: Plan — „W toku” i pytanie przed powtórzeniem zrobionego treningu.
// Wersja 196: Smart Warm-up — rozgrzewka do dnia planu, zatwierdzana przez trenera.
const CACHE_NAME='progress-live-shell-v196';
/* SDK Firebase (gstatic) ma w adresie numer wersji, więc plik pod danym adresem nigdy się nie zmienia.
   Trzymamy go w osobnej pamięci (nie kasowanej przy aktualizacji aplikacji): bez tego telefon bez sieci
   nie uruchomi logowania ani bazy, nawet gdy dane klienta są zapisane w telefonie. */
const SDK_CACHE='progress-live-sdk-v1';
const SDK_PREFIX='https://www.gstatic.com/firebasejs/12.13.0/';
/* Nagrania lektora mają w nazwie skrót treści (np. f82725bb66d67571.mp3), więc plik pod danym adresem się nie zmienia.
   Osobna pamięć, nie kasowana przy aktualizacji powłoki (audyt 20.12, B5): raz pobrane działa offline także po aktualizacji. */
const VOICE_CACHE='progress-live-voice-v1';
const VOICE_RE=/\/assets\/voice\/pv\/[a-f0-9]{16}\.mp3$/;
function voiceResponse(request){
  const range=request.headers.get('range');
  return caches.open(VOICE_CACHE).then(cache=>cache.match(request.url).then(hit=>{
    if(hit)return range?voiceRange(hit,range):hit;
    // Brak w pamięci: Range idzie do sieci bez zapisu (częściowa odpowiedź), pełny plik — do sieci i do pamięci.
    if(range)return fetch(request);
    return fetch(request).then(r=>{if(r.status===200&&r.type==='basic')cache.put(request.url,r.clone());return r;});
  }));
}
/** Safari odtwarza <audio> zapytaniami Range i oczekuje 206 — wycinamy fragment z pełnego pliku w pamięci. */
function voiceRange(full,range){
  return full.arrayBuffer().then(buf=>{
    const m=/bytes=(\d*)-(\d*)/.exec(range||'');const size=buf.byteLength;
    let start=m&&m[1]!==''?+m[1]:0,end=m&&m[2]!==''?+m[2]:size-1;
    if(m&&m[1]===''&&m[2]!==''){start=Math.max(0,size-(+m[2]));end=size-1;}
    if(!(start>=0&&start<size))return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
    end=Math.min(end,size-1);
    return new Response(buf.slice(start,end+1),{status:206,headers:{'Content-Type':full.headers.get('Content-Type')||'audio/mpeg',
      'Content-Range':'bytes '+start+'-'+end+'/'+size,'Content-Length':String(end-start+1),'Accept-Ranges':'bytes'}});
  });
}
const SDK_FILES=['firebase-app.js','firebase-firestore.js','firebase-auth.js','firebase-storage.js','firebase-functions.js'].map(f=>SDK_PREFIX+f);
async function cacheSdk(){
  try{const cache=await caches.open(SDK_CACHE);
    await Promise.all(SDK_FILES.map(u=>cache.match(u).then(hit=>hit||fetch(u,{mode:'cors'}).then(r=>r.ok?cache.put(u,r):null)).catch(()=>null)));
  }catch(e){}
}
function sdkResponse(request){
  return caches.open(SDK_CACHE).then(cache=>cache.match(request).then(hit=>hit||fetch(request).then(r=>{
    if(r.ok)cache.put(request,r.clone());return r;})));
}
const APP_SHELL=[
  './', './index.html', './globals.css', './styles.css', './research-academy.css',
  './theme.css', './manifest.json', './favicon.svg', './apple-touch-icon.png'
];

const GUIDE_VISUALS=[
  ...Array.from({length:36},(_,i)=>'./assets/guide/equipment/EQ'+String(i+1).padStart(3,'0')+'.webp'),
  ...['EX-EZ-CURL','EX-FACE-PULL'].flatMap(id=>['pair','start','end'].map(p=>'./assets/guide/start/'+id+'-'+p+'.webp'))
];
// W razie braku pojedynczego pliku utrzymaj działającą powłokę; pozostałe obrazy są dostępne offline.
async function cacheGuideVisuals(){
  try{const c=await caches.open(CACHE_NAME);
    await Promise.all(uniqueShellUrls(GUIDE_VISUALS,self.registration.scope).map(u=>fetch(u).then(r=>r.ok?c.put(u,r):null).catch(()=>null)));
  }catch(e){}
}
async function cacheAppShell(){
  const cache=await caches.open(CACHE_NAME);
  // Odczytujemy tylko publiczny dokument aplikacji i zapisujemy wymienione
  // w nim lokalne pliki interfejsu z ich aktualnymi wersjami ?v=….
  const page=await fetch('./index.html',{cache:'no-store'});
  const html=await page.text();
  const dynamicAssets=[...html.matchAll(/(?:src|href)="([^"]+)"/g)]
    .map(match=>match[1])
    .filter(ref=>!/^https?:|^data:|^#/.test(ref)&&/\.(?:js|css|json|png|svg)(?:[?#]|$)/i.test(ref))
    .map(ref=>new URL(ref,self.registration.scope).toString());
  await cache.addAll(uniqueShellUrls([...APP_SHELL,...dynamicAssets],self.registration.scope));
}

/* Cache.addAll() odrzuca całą listę, gdy ten sam adres występuje dwa razy
   („./favicon.svg” z APP_SHELL i „favicon.svg” z index.html). Przed Set
   sprowadzamy każdy wpis do pełnego adresu względem zakresu aplikacji, bez #… */
function uniqueShellUrls(refs,scope){
  return [...new Set(refs.map(ref=>{const url=new URL(ref,scope);url.hash='';return url.href;}))];
}

self.addEventListener('install',event=>{
  event.waitUntil(Promise.all([cacheAppShell(),cacheSdk(),cacheGuideVisuals()]).then(()=>self.skipWaiting()));
});

self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys
    .filter(key=>(key.startsWith('progress-live-shell-')&&key!==CACHE_NAME)||(key.startsWith('progress-live-sdk-')&&key!==SDK_CACHE))
    .map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});

/* Progress Lab A06-05: przy „wiszącej” sieci (słaby zasięg w piwnicy siłowni — połączenie jest, odpowiedzi brak)
   po NET_WAIT_MS bierzemy kopię z pamięci, jeśli ją mamy; zapytanie do sieci trwa dalej i odświeża pamięć.
   Bez kopii czekamy na sieć jak dotąd. */
const NET_WAIT_MS=4000;
function netFirst(request,cacheKey,store){
  const net=fetch(request).then(response=>{
    if(response.ok&&response.type==='basic'){const copy=response.clone();caches.open(CACHE_NAME).then(cache=>cache.put(store||request,copy));}
    return response;
  });
  return new Promise((resolve,reject)=>{
    let done=false;
    const t=setTimeout(()=>{caches.match(cacheKey||request).then(hit=>{if(hit&&!done){done=true;resolve(hit);}});},NET_WAIT_MS);
    net.then(r=>{clearTimeout(t);if(!done){done=true;resolve(r);}}).catch(()=>{clearTimeout(t);if(done)return;
      caches.match(cacheKey||request).then(hit=>{done=true;hit?resolve(hit):reject(new Error('offline'));});});
  });
}
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  // Przy sieci SDK idzie zwykłą drogą (pamięć HTTP przeglądarki); kopia z SW bez internetu albo gdy sieć zawiedzie mimo „online”.
  if(request.url.startsWith(SDK_PREFIX)){event.respondWith(self.navigator&&self.navigator.onLine===false?sdkResponse(request):fetch(request).catch(()=>caches.open(SDK_CACHE).then(c=>c.match(request.url)).then(hit=>hit||Response.error())));return;}
  if(url.origin!==self.location.origin)return;
  if(VOICE_RE.test(url.pathname)){event.respondWith(voiceResponse(request));return;}

  if(request.mode==='navigate'){
    // Strona błędu (404/500) nie może zastąpić aplikacji w pamięci offline (netFirst zapisuje tylko odpowiedzi OK).
    event.respondWith(netFirst(request,'./index.html','./index.html').catch(()=>caches.match('./index.html')));
    return;
  }

  // Interfejs aplikacji musi działać zawsze na zgodnym zestawie plików.
  // Pobieramy więc najpierw aktualną wersję z sieci, a cache zostaje wyłącznie
  // bezpiecznym planem awaryjnym, gdy urządzenie rzeczywiście jest offline.
  event.respondWith(netFirst(request));
});

/* Powiadomienia push z serwera wiadomości (server/automation/comms-worker.cjs).
   Treść jest ogólna (bez zdrowia i pomiarów), bo bywa widoczna na zablokowanym ekranie. */
self.addEventListener('push',event=>{
  let d={};
  try{d=event.data?event.data.json():{};}catch(e){d={title:'Progress',body:event.data?event.data.text():''};}
  const title=String(d.title||'Progress').slice(0,80);
  const options={body:String(d.body||'').slice(0,240),tag:String(d.tag||'progress'),icon:'./apple-touch-icon.png',badge:'./apple-touch-icon.png',
    // Dozwolone tylko linki wewnątrz aplikacji: ?cs=… (klient) i ?tchat=<id klienta> (trener → rozmowa).
    data:{url:typeof d.url==='string'&&(/^\?cs=[a-z]+$/.test(d.url)||/^\?tchat=[A-Za-z0-9_.:@-]{1,200}$/.test(d.url))?'./'+d.url:'./',
      // Koniec przerwy: tylko przywróć otwartą aplikację (bez przeładowania — trening trwa).
      focusOnly:d.kind==='rest'}};
  if(d.kind==='rest'){options.renotify=true;options.requireInteraction=false;options.vibrate=[200,100,200];}
  event.waitUntil(self.registration.showNotification(title,options));
});
/* Dotknięcie powiadomienia: otwarta aplikacja przechodzi do sprawy, inaczej otwiera się nowe okno. */
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  const target=new URL((event.notification.data&&event.notification.data.url)||'./',self.registration.scope).href;
  event.waitUntil((async()=>{
    const all=await clients.matchAll({type:'window',includeUncontrolled:true});
    const focusOnly=!!(event.notification.data&&event.notification.data.focusOnly);
    for(const c of all){
      if(c.url.startsWith(self.registration.scope)&&'focus' in c){
        if(focusOnly)return c.focus();
        try{await c.navigate(target);}catch(e){}
        return c.focus();
      }
    }
    return clients.openWindow(target);
  })());
});
