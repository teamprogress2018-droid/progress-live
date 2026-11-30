// Progress Tree & Forest (progress-tree.js): etapy, płynny wzrost, liczenie dni bez podwójnego naliczania, trening offline,
// regularność względem planu z przerwami, las po 100 treningach, stan po treningu, głos tylko przy włączonym asystencie.
'use strict';
const fs=require('fs');const vm=require('vm');
const src=fs.readFileSync('progress-tree.js','utf8');const html=fs.readFileSync('index.html','utf8');
const prog=fs.readFileSync('client-progress.js','utf8');const simple=fs.readFileSync('client-simple.js','utf8');
// Wspólne źródło liczników z client-simple.js (csDoneDays i przerwy) — prawdziwy kod, nie kopia.
const shared=simple.slice(simple.indexOf('function csPendingDone'),simple.indexOf('window.csDoneDays=csDoneDays'));
let fails=0;const ok=(n,c,x)=>{console.log((c?'OK   ':'FAIL ')+n+(c||x===undefined?'':' — '+JSON.stringify(x)));if(!c)fails++;};
const TODAY='2026-11-30'; // poniedziałek
const add=(y,n)=>{const d=new Date(y+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
const mon=y=>{const d=new Date(y+'T12:00:00Z');const w=(d.getUTCDay()+6)%7;d.setUTCDate(d.getUTCDate()-w);return d.toISOString().slice(0,10);};
function make(sessions,opts){
  opts=opts||{};
  const spoken=[];
  const ctx={window:{},console,document:{getElementById:()=>null,querySelector:()=>null,querySelectorAll:()=>[]}};
  const W=ctx.window;
  W.SE=sessions;W._clientId='c1';
  Object.assign(ctx,{csToday:()=>TODAY,csAddDays:add,csMonday:mon,csPlural:(n,a,b,c)=>n===1?a:(n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?b:c),
    cpgDate:y=>y,csIcon:()=>'',csEsc:s=>String(s),
    csDoneSessions:c=>W.SE.filter(s=>s.clientId===c.id&&s.status!=='in_progress'&&s.source!=='homework'),
    isLoggedWorkout:s=>s.status!=='in_progress',
    csWeekTarget:()=>opts.target==null?3:opts.target,capClientPlan:()=>({id:'p1'}),
    cwReadLocal:()=>opts.draft||null,
    pvSettings:()=>({enabled:opts.voice!==false,summary:true}),pvEnqueue:x=>{spoken.push(x.text);return true;}});
  Object.assign(W,ctx);
  vm.createContext(ctx);vm.runInContext(shared,ctx);vm.runInContext(src,ctx);
  return {W,spoken};
}
const ses=(i,date,extra)=>({id:'s'+i,clientId:'c1',source:'client',status:'completed',date,...(extra||{})});
// n kolejnych dni treningowych kończących się wczoraj
const daysBack=n=>Array.from({length:n},(_,i)=>ses(i,add(TODAY,-(n-i))));

let {W}=make([]);
ok('etapy: 0/1/5/10/25/50/75/100', [0,1,4,5,9,10,24,25,49,50,74,75,99,100].map(n=>W.PT_STAGES[W.ptStageIdx(n)].key).join()==='seed,sprout,sprout,sapling,sapling,young,young,grown,grown,mature,mature,bloom,bloom,golden');
let g=[];for(let n=0;n<=100;n++)g.push(W.ptGrowth(n));
ok('wzrost rośnie z KAŻDYM treningiem (ściśle)', g.every((v,i)=>!i||v>g[i-1])&&g[0]===0&&g[100]===1);
const c={id:'c1'};
let d=W.ptData(c);
ok('bez treningów: nasionko, „Pierwszy trening zasadzi…”', d.total===0&&d.stage.key==='seed'&&/Pierwszy trening zasadzi/.test(W.ptNextText(d)));

// Podwójne naliczanie: ten sam dzień dwa razy (ponowne wysłanie, Live + aplikacja), trening w toku, zadanie domowe.
({W}=make([ses(1,'2026-11-20'),ses(2,'2026-11-20',{source:'live'}),ses(3,'2026-11-21'),{...ses(4,TODAY),status:'in_progress'},{...ses(5,'2026-11-22'),source:'homework'}]));
d=W.ptData(c);
ok('jeden dzień = jeden krok; bez treningu w toku i zadania domowego', d.total===2,d.days);

// Treningi sprzed wdrożenia: 18 dni historii → młode drzewko, 7 do kolejnego etapu (jak w makiecie).
({W}=make(daysBack(18)));
d=W.ptData(c);
ok('historia się liczy: 18 → Młode drzewko, następny etap 25', d.total===18&&d.stage.name==='Młode drzewko'&&d.next.at===25&&d.toNext===7);
ok('komunikat: „Jeszcze 7 treningów do kolejnego etapu!”', W.ptNextText(d)==='Jeszcze 7 treningów do kolejnego etapu!',W.ptNextText(d));
({W}=make(daysBack(23)));
ok('odmiana: „Jeszcze 2 treningi”', /Jeszcze 2 treningi do/.test(W.ptNextText(W.ptData(c))));
({W}=make(daysBack(24)));
ok('odmiana: „Jeszcze 1 trening”', /Jeszcze 1 trening do/.test(W.ptNextText(W.ptData(c))));

// Trening offline: szkic w telefonie (completed, jeszcze nie w SE) liczy się raz; po synchronizacji nadal raz.
const draft={state:{sessionId:'off1',status:'completed',completedAt:TODAY+'T10:00:00Z'}};
({W}=make(daysBack(4),{draft}));
ok('trening offline liczy się od razu', W.ptData(c).total===5);
({W}=make(daysBack(4).concat([ses('off1',TODAY,{id:'off1'})]),{draft}));
ok('po synchronizacji ten sam trening nie liczy się drugi raz', W.ptData(c).total===5);
({W}=make(daysBack(4),{draft:{state:{sessionId:'x',status:'in_progress'}}}));
ok('szkic w toku się nie liczy', W.ptData(c).total===4);

// Las: 100. trening zostaje na drzewie (złote), 101. sadzi nowe.
({W}=make(daysBack(100)));
d=W.ptData(c);
ok('100 treningów: wyjątkowe drzewo, jeszcze bez lasu', d.n===100&&d.stage.key==='golden'&&d.forest===0&&!d.next&&/zasadzi nowe drzewo/.test(W.ptNextText(d)));
({W}=make(daysBack(101)));
d=W.ptData(c);
ok('101 treningów: drzewo w lesie, nowe = kiełek', d.forest===1&&d.n===1&&d.stage.key==='sprout'&&d.trees.length===1&&d.trees[0].to===add(TODAY,-2),d.trees);
const card=W.ptCardHTML(c);
ok('karta: las i droga', /i las \(1\)/.test(card)&&/Drzewo 1/.test(card)&&/drzewo 2/.test(card));

// Regularność: plan 3/tydz., 4 pełne tygodnie po 3 = 100%; nadmiar nie podnosi wyniku ponad 100%.
const wk=(w,dows)=>dows.map(k=>add(mon(TODAY),-7*w+k));
let S=[];[1,2,3,4].forEach(w=>wk(w,[0,2,4]).forEach((x,i)=>S.push(ses(w*10+i,x))));
({W}=make(S));
ok('regularność 100% przy planie wykonanym', W.ptData(c).regularity===100);
S.push(ses(99,add(mon(TODAY),-7+5)));
({W}=make(S));
ok('dodatkowy trening nie daje > 100%', W.ptData(c).regularity===100);
S=[];[1,2,3,4].forEach(w=>wk(w,w===2?[0]:[0,2,4]).forEach((x,i)=>S.push(ses(w*10+i,x))));
({W}=make(S));
ok('jeden słabszy tydzień: 10 z 12 = 83%', W.ptData(c).regularity===83,W.ptData(c).regularity);
// Urlop w tygodniu 2 (cały tydzień) → tydzień pominięty → 9 z 9 = 100%.
const br={id:'c1',breaks:[{from:add(mon(TODAY),-14),to:add(mon(TODAY),-8),reason:'urlop'}]};
ok('urlop na cały tydzień: tydzień pominięty, 100%', W.ptData(br).regularity===100,W.ptData(br).regularity);
// Choroba przez połowę tygodnia: cel 3 → round(3*3/7)=1, wykonany 1 → 100%.
const half={id:'c1',breaks:[{from:add(mon(TODAY),-14),to:add(mon(TODAY),-11),reason:'choroba'}]};
ok('przerwa 4 dni: cel tygodnia zmniejszony', W.ptData(half).regularity===100,W.ptData(half).regularity);
const now={id:'c1',breaks:[{from:add(TODAY,-1),to:add(TODAY,5),reason:'choroba'}]};
const nowCard=W.ptCardHTML(now);
ok('przerwa teraz: „Drzewo spokojnie odpoczywa”, bez powodu dla klienta', /Przerwa w treningach/.test(nowCard)&&/odpoczywa/.test(nowCard)&&!/choroba/i.test(nowCard));
// Powrót po długiej przerwie: stare treningi zostają, drzewo nie maleje; regularność liczona z ostatnich tygodni.
S=daysBack(30).map((s,i)=>({...s,date:add('2026-03-01',i)}));
({W}=make(S));
d=W.ptData(c);
ok('powrót po przerwie: 30 treningów zostaje (rozwinięte drzewo)', d.total===30&&d.stage.key==='grown');
ok('powrót po przerwie: regularność bez wyrzutów (liczba, nie błąd)', d.regularity===0||d.regularity===null||typeof d.regularity==='number');
ok('drzewo nie obumiera: brak słów o utracie', !/obumar|stracon|uschł|zwiędł/i.test(W.ptCardHTML(c)));
// Nowy klient w trakcie pierwszego tygodnia: regularność „—”.
({W}=make([ses(1,TODAY)]));
ok('pierwszy tydzień: regularność „—” zamiast 0%', W.ptData(c).regularity===null&&/Realizacja planu: —/.test(W.ptCardHTML(c))&&/po pierwszym pełnym tygodniu/.test(W.ptCardHTML(c)));

// Start w niedzielę: tydzień startu nie daje „1 z 3” (33%).
({W}=make([ses(1,add(TODAY,-1))]));
ok('start w niedzielę: regularność „—”, nie 33%', W.ptData(c).regularity===null,W.ptData(c).regularity);
// Każdy trening od 10 do 100 dodaje widoczny element (pąk, kępa, kwiat).
({W}=make([]));
const cnt=n=>(W.ptTreeSVG(n).match(/class="pt-(bud|blob|flower)/g)||[]).length;
ok('10…100: każdy trening = co najmniej jeden nowy element', Array.from({length:90},(_,i)=>i+11).every(n=>cnt(n)>cnt(n-1)));
// Cel tygodnia osiągnięty → bez zachęty do kolejnych treningów.
S=[0,1,2].map(i=>ses('w'+i,add(mon(TODAY),i)));
({W}=make(S));
// TODAY to poniedziałek — „przyszłe” dni tygodnia się nie liczą; sprawdzamy na samym celu tygodnia 1.
({W}=make([ses('a',TODAY)],{target:1}));
const met=W.ptCardHTML(c);
ok('cel tygodnia osiągnięty: regeneracja, nie „zrób więcej”', /pt-week is-met/.test(met)&&/czas na regenerację/.test(met)&&!/dodatkow|jeszcze jeden trening/i.test(met));

// Po treningu: stan przed/po, nowy etap, drugi trening tego samego dnia nie rośnie.
let sp;
({W,spoken:sp}=make(daysBack(24).concat([ses('now',TODAY,{id:'now'})])));
W.CL=[c];
let st=W.ptDoneState(c,{sessionId:'now'});
ok('25. trening: nowy etap „Rozwinięte drzewo”, prev 24', st.grew&&st.levelUp&&st.prevN===24&&/Nowy etap: Rozwinięte drzewo/.test(st.cheer));
ok('animacja: nowe elementy i błysk', /pt-new/.test(W.ptDoneHTML(st))&&/pt-flash/.test(W.ptDoneHTML(st)));
W.ptDoneAttach({sessionId:'now'});
ok('głos: komunikat o nowym etapie (asystent włączony)', sp.length===1&&/nowy etap/.test(sp[0]),sp);
({W,spoken:sp}=make(daysBack(3).concat([ses('now',TODAY,{id:'now'})]),{voice:false}));
W.CL=[c];W.ptDoneAttach({sessionId:'now'});
ok('wyciszony asystent: bez głosu', sp.length===0);
({W}=make(daysBack(3).concat([ses('a1',TODAY),ses('now',TODAY,{id:'now'})])));
st=W.ptDoneState(c,{sessionId:'now'});
ok('drugi trening tego samego dnia: drzewo nie rośnie drugi raz', !st.grew&&/już rozwinął/.test(W.ptDoneHTML(st)));
({W}=make(daysBack(9)));
st=W.ptDoneState(c,{sessionId:'nowy-offline'}); // trening jeszcze nigdzie nie zapisany (np. błąd localStorage)
ok('trening spoza danych liczy się raz (10 → młode drzewko)', st.grew&&st.after.total===10&&st.levelUp);
({W}=make(daysBack(100).concat([ses('now',TODAY,{id:'now'})])));
st=W.ptDoneState(c,{sessionId:'now'});
ok('101. trening: drzewo do lasu, nowe zasadzone', st.newTree&&/lasu/.test(st.cheer));

// Grafika: stała (bez losowania), każdy etap rysuje się, 100 ma złote akcenty, brak emoji.
({W}=make([]));
const svgs=[0,1,5,10,25,50,75,100].map(n=>W.ptTreeSVG(n));
ok('SVG dla każdego etapu', svgs.every(s=>/^<svg/.test(s)&&/<\/svg>$/.test(s)));
ok('złote akcenty tylko przy 100', /pt-spark/.test(svgs[7])&&!svgs.slice(0,7).some(s=>/pt-spark/.test(s)));
ok('kwiaty od 75', /pt-flower/.test(svgs[6])&&!/pt-flower/.test(svgs[5]));
ok('każdy trening = więcej elementów (1…9 liście)', [1,2,3,4,5,6,7,8,9].every(n=>(W.ptTreeSVG(n).match(/pt-leaf/g)||[]).length===n+1));
ok('bez emoji', !/[\u{1F300}-\u{1FAFF}]/u.test(svgs.join('')+W.ptCardHTML(c)));

// Okres realizacji planu jest podany wprost (4 tygodnie + daty), procent zielony tylko od 75%.
S=[];[1,2,3,4].forEach(w=>wk(w,[0,2,4]).forEach((x,i)=>S.push(ses(w*10+i,x))));
({W}=make(S));
const regCard=W.ptCardHTML(c);
ok('okres regularności: „ostatnie 4 tygodnie · 2.11–29.11”', /100% realizacji planu/.test(regCard)&&/ostatnie 4 tygodnie · 2\.11–29\.11/.test(regCard)&&/pt-reg is-good/.test(regCard),(regCard.match(/pt-reg-period[^<]*<|>[^<]*tygod[^<]*</g)||[]).join());
S=[];[1,2,3,4].forEach(w=>wk(w,[0]).forEach((x,i)=>S.push(ses(w*10+i,x))));
({W}=make(S));
ok('niska realizacja (33%) nie jest zielona', /33% realizacji planu/.test(W.ptCardHTML(c))&&!/pt-reg is-good/.test(W.ptCardHTML(c)));
// Kompaktowa karta: kadr dopasowany do drzewa (mały kiełek bez pustego nieba).
({W}=make([]));
const vb=n=>+(/viewBox="[\d.-]+ [\d.-]+ ([\d.]+)/.exec(W.ptTreeSVG(n,{fit:true}))[1]);
ok('kadr dopasowany: kiełek ciaśniej niż drzewo 100', vb(1)<vb(100)&&vb(1)<=180,[vb(1),vb(100)]);
// Twoja droga: etapy drzewa + kamienie milowe razem (bez 1./10./50. treningu z drogi — są w drzewie).
({W}=make(daysBack(12)));
W.pjMilestones=()=>[{key:'first',title:'Pierwszy trening',at:add(TODAY,-12)},{key:'d7',title:'Pierwszy tydzień współpracy',at:add(TODAY,-5),progress:7,of:7},{key:'w10',title:'10 treningów',at:add(TODAY,-3)},{key:'w30',title:'30 treningów',at:'',progress:12,of:30}];
const road=W.ptRoad(c,W.ptData(c));
ok('droga: kiełek, sadzonka, młode drzewko + tydzień współpracy; bez „10 treningów” z drogi', road.done.map(x=>x.title).join()==='Kiełek,Mała sadzonka,Pierwszy tydzień współpracy,Młode drzewko',road.done.map(x=>x.title));
ok('droga: następny etap = najbliższy (rozwinięte drzewo 12/25 przed 30 treningami)', road.next&&road.next.title==='Rozwinięte drzewo',road.next);

// Trener: karta przerw z powodem (klient powodu nie widzi).
const tr=W.ptTrainerCardHTML({id:'c1',breaks:[{from:'2026-12-01',to:'2026-12-07',reason:'urlop'}]});
ok('trener: karta „Drzewo rozwoju i przerwy” z listą i usuwaniem', /DRZEWO ROZWOJU I PRZERWY/.test(tr)&&/Urlop/.test(tr)&&/data-act="pt-break-del"/.test(tr)&&/data-act="pt-break-add"/.test(tr));

// Wpięcie
ok('index.html: progress-tree.js po client-progress.js i CSS', /client-progress\.js[^\n]*\n<script src="progress-tree\.js/.test(html)&&/progress-tree\.css/.test(html));
ok('Postępy: karta drzewa zamiast osobnego celu tygodnia; kalendarz nazwany inaczej', /ptCardHTML\(c\)/.test(prog)&&/Kalendarz treningów/.test(prog));
ok('ekran po treningu: ptDoneAttach + slot', /ptDoneAttach\(cw\)/.test(simple)&&/data-pt-done-slot/.test(simple)&&/ptDoneMount\(el\)/.test(simple));
ok('CSS: prefers-reduced-motion', /prefers-reduced-motion: reduce/.test(fs.readFileSync('progress-tree.css','utf8')));

if(fails){console.error(fails+' failed');process.exit(1);}
console.log('Progress Tree — OK');
