/* Progress Tree & Forest (aplikacja klienta live → Postępy, sekcja „Twoja regularność”).
 *
 * Każdy dzień z ukończonym treningiem rozwija osobiste drzewo klienta. Zasada: zaawansowana logika pod spodem,
 * maksymalna prostota na ekranie.
 *
 * Liczenie (ptData) — nic nie jest „naliczane” ani zapisywane, wszystko LICZONE przy każdym wyświetleniu:
 *  • źródło = csDoneSessions (to samo co historia i Postępy: aplikacja, Trening Live, sala; bez zadań domowych,
 *    planów, Garmina i treningu w toku) — więc treningi sprzed wdrożenia liczą się od razu;
 *  • JEDEN dzień = JEDEN krok drzewa (ponowne wysłanie, dwa zapisy tego samego treningu, Live + aplikacja tego samego dnia
 *    nie podwajają wzrostu; dodatkowy trening w tym samym dniu nie przyspiesza drzewa — nie zachęcamy do treningów ponad plan);
 *  • trening zakończony bez sieci (szkic w telefonie ze statusem completed/partial, którego jeszcze nie ma w SE) liczy się od
 *    razu i nie liczy się drugi raz po synchronizacji (to samo id / ten sam dzień).
 * Etapy: 0 nasionko · 1 kiełek · 5 sadzonka · 10 młode drzewko · 25 rozwinięte · 50 dojrzałe · 75 kwitnące · 100 wyjątkowe
 * (złote akcenty). Między etapami drzewo rośnie płynnie (ptGrowth) i KAŻDY trening dodaje widoczny element (liść, gałąź, kwiat).
 * Progress Forest: setny trening kończy drzewo; kolejny sadzi nowe, a ukończone trafia do lasu (ptForest, historia etapów).
 *
 * Psychologia: drzewo nigdy nie obumiera i nic nie jest odbierane. Regularność (%) = wykonane / zaplanowane w ostatnich
 * 4 pełnych tygodniach (plus bieżący, jeśli cel już osiągnięty), z celem tygodnia z planu klienta (csWeekTarget), wykonane
 * ucięte do celu (nadmiar nie podnosi wyniku), tygodnie przerwy pominięte, a częściowa przerwa zmniejsza cel.
 * Przerwy (urlop, choroba, regeneracja) ustawia trener: client.breaks=[{from,to,reason}] (profil klienta → Plan, karta
 * „Drzewo rozwoju i przerwy”). Klient widzi tylko „Przerwa — drzewo odpoczywa”, bez powodu.
 *
 * Po treningu (csDoneOpen → ptDoneAttach): krótka animacja wzrostu, nowe liście, przy nowym etapie subtelny błysk,
 * jedno motywujące zdanie; głos tylko przez Progress Voice (pvEnqueue) i tylko gdy asystent głosowy nie jest wyciszony.
 * prefers-reduced-motion = bez animacji. Grafika = lekkie SVG z gradientami (bez plików, bez filtrów).
 */
(function(){
  'use strict';
  const esc=s=>typeof csEsc==='function'?csEsc(s):String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const today=()=>typeof csToday==='function'?csToday():new Date().toISOString().slice(0,10);
  const addDays=(ymd,n)=>{if(typeof csAddDays==='function')return csAddDays(ymd,n);const d=new Date(ymd+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
  const monday=ymd=>{if(typeof csMonday==='function')return csMonday(ymd);const d=new Date(ymd+'T12:00:00Z');const w=(d.getUTCDay()+6)%7;d.setUTCDate(d.getUTCDate()-w);return d.toISOString().slice(0,10);};
  const plural=(n,a,b,c)=>typeof csPlural==='function'?csPlural(n,a,b,c):(n===1?a:(n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?b:c));
  const fmtDate=ymd=>typeof cpgDate==='function'?cpgDate(ymd):ymd;
  const trainings=n=>n+' '+plural(n,'trening','treningi','treningów');
  const clientById=id=>(window.CL||[]).find(c=>c&&c.id===id)||null;

  /* ---------- Etapy ---------- */
  const PT_TREE_SIZE=100;
  const PT_STAGES=[
    {at:0,key:'seed',name:'Nasionko',sub:'Tu zaczyna się Twoja droga'},
    {at:1,key:'sprout',name:'Kiełek',sub:'Początek drogi'},
    {at:5,key:'sapling',name:'Mała sadzonka',sub:'Budujesz nawyk'},
    {at:10,key:'young',name:'Młode drzewko',sub:'Regularność'},
    {at:25,key:'grown',name:'Rozwinięte drzewo',sub:'Wytrwałość'},
    {at:50,key:'mature',name:'Dojrzałe drzewo',sub:'Silne fundamenty'},
    {at:75,key:'bloom',name:'Kwitnące drzewo',sub:'Systematyczność przynosi efekty'},
    {at:100,key:'golden',name:'Wyjątkowe drzewo',sub:'Mistrz regularności'}
  ];
  function ptStageIdx(n){let i=0;PT_STAGES.forEach((s,k)=>{if(n>=s.at)i=k;});return i;}
  /** Płynny wzrost 0…1 (punkty kontrolne w etapach, liniowo pomiędzy). */
  const PT_G=[[0,0],[1,.06],[5,.18],[10,.3],[25,.52],[50,.72],[75,.88],[100,1]];
  function ptGrowth(n){
    n=Math.max(0,Math.min(PT_TREE_SIZE,n));
    for(let i=1;i<PT_G.length;i++){const [a,ga]=PT_G[i-1],[b,gb]=PT_G[i];if(n<=b)return ga+(gb-ga)*(n-a)/(b-a);}
    return 1;
  }

  /* ---------- Dane ---------- */
  /** Dni z ukończonym treningiem — wspólne źródło (csDoneDays w client-simple.js) dla drzewa, Postępów, odznak i głosu. */
  function ptDays(c,extra,excludeId){return typeof csDoneDays==='function'?csDoneDays(c,extra,excludeId):[];}
  /** Przerwy ustawione przez trenera: [{from,to,reason}] (daty YYYY-MM-DD, włącznie). */
  function ptBreaks(c){
    return (Array.isArray(c&&c.breaks)?c.breaks:[]).filter(b=>b&&/^\d{4}-\d{2}-\d{2}$/.test(b.from||'')&&/^\d{4}-\d{2}-\d{2}$/.test(b.to||'')&&b.to>=b.from)
      .sort((a,b)=>a.from.localeCompare(b.from));
  }
  function ptBreakDays(c,from,to){
    const br=ptBreaks(c);if(!br.length)return 0;let n=0;
    for(let d=from;d<=to;d=addDays(d,1))if(br.some(b=>d>=b.from&&d<=b.to))n++;
    return n;
  }
  function ptBreakNow(c){const t=today();return ptBreaks(c).find(b=>t>=b.from&&t<=b.to)||null;}
  function ptPlan(c){return typeof capClientPlan==='function'?capClientPlan(c):null;}
  function ptTarget(c){return typeof csWeekTarget==='function'?csWeekTarget(c,ptPlan(c)):0;}
  /** Cel konkretnego tygodnia: cel z planu pomniejszony proporcjonalnie o dni przerwy (0 = tydzień nie liczy się). */
  function ptWeekTarget(c,mon,target,start){
    // Dni przerwy i dni przed pierwszym treningiem (klient, który zaczął w niedzielę, nie ma „1 z 3” za ten tydzień).
    let off=ptBreakDays(c,mon,addDays(mon,6));
    if(start&&start>mon)for(let d=mon;d<start&&d<=addDays(mon,6);d=addDays(d,1))if(!ptBreaks(c).some(b=>d>=b.from&&d<=b.to))off++;
    return off>=7?0:Math.round(target*(7-off)/7);
  }
  /** Regularność względem planu (%), albo null, gdy za mało danych. */
  /** Realizacja planu: wykonane / zaplanowane w ostatnich (maks.) 4 pełnych tygodniach + bieżący, jeśli cel już osiągnięty.
   * Zwraca {pct, weeks, from, to, done, plan} albo null (za mało danych). Wykonane ucięte do celu tygodnia. */
  function ptRegularityInfo(c,days){
    const target=ptTarget(c);if(!target||!days.length)return null;
    const set=new Set(days),curMon=monday(today()),firstMon=monday(days[0]);
    const week=mon=>{let n=0;for(let i=0;i<7;i++)if(set.has(addDays(mon,i)))n++;return n;};
    let plan=0,done=0,weeks=0,from='',to='';
    for(let k=1;k<=4;k++){
      const mon=addDays(curMon,-7*k);if(mon<firstMon)break;
      const t=ptWeekTarget(c,mon,target,days[0]);if(!t)continue;
      plan+=t;done+=Math.min(t,week(mon));weeks++;from=mon;if(!to)to=addDays(mon,6);
    }
    const tc=ptWeekTarget(c,curMon,target,days[0]);
    if(tc&&week(curMon)>=tc){plan+=tc;done+=tc;weeks++;if(!from)from=curMon;to=today();}
    if(!plan)return null;
    return {pct:Math.round(done/plan*100),weeks,from,to,done,plan};
  }
  function ptRegularity(c,days){const r=ptRegularityInfo(c,days);return r?r.pct:null;}
  function ptData(c,extra){
    const days=ptDays(c,extra);
    const total=days.length;
    const forest=total?Math.floor((total-1)/PT_TREE_SIZE):0;
    const n=total-forest*PT_TREE_SIZE; // 0…100 w bieżącym drzewie (setny trening zostaje na drzewie do następnego)
    const si=ptStageIdx(n),stage=PT_STAGES[si],next=PT_STAGES[si+1]||null;
    const trees=[];for(let k=0;k<forest;k++)trees.push({no:k+1,from:days[k*PT_TREE_SIZE],to:days[(k+1)*PT_TREE_SIZE-1]});
    const target=ptTarget(c);
    const mon=monday(today()),weekTarget=ptWeekTarget(c,mon,target);
    const weekDone=days.filter(d=>d>=mon&&d<=addDays(mon,6)).length;
    return {days,total,n,forest,trees,stageIdx:si,stage,next,toNext:next?next.at-n:0,
      regularity:ptRegularity(c,days),reg:ptRegularityInfo(c,days),target,weekTarget,weekDone,breakNow:ptBreakNow(c),growth:ptGrowth(n)};
  }

  /* ---------- Grafika (SVG) ---------- */
  // Kępy korony: [x, y, r] względem środka korony (jednostka = promień korony), od środka na zewnątrz.
  const PT_BLOBS=[[0,0,1],[-.55,.18,.74],[.55,.18,.74],[0,-.46,.8],[-.38,-.34,.66],[.38,-.34,.66],[-.86,-.02,.56],[.86,-.02,.56],
    [-.62,.42,.56],[.62,.42,.56],[0,.38,.62],[-.22,-.74,.52],[.24,-.74,.52],[0,-.94,.46],[-.92,-.4,.42],[.92,-.4,.42]];
  // Pąki i kwiaty: stałe pozycje na spirali (złoty kąt) — bez losowania, ten sam obraz przy każdym wyświetleniu.
  const PT_BUDS=64,PT_FLOWERS=29;
  function ptSpiral(i,N,rot){const r=Math.sqrt((i+.5)/N)*.9,a=i*2.39996+rot;return [Math.cos(a)*r,Math.sin(a)*r*.82-.08];}
  let ptUid=0;
  /** Rysunek drzewa. n = treningi w bieżącym drzewie (0…100). opts.prev = stan sprzed treningu (nowe elementy dostają klasę pt-new). */
  function ptTreeSVG(n,opts){
    opts=opts||{};const u='pt'+(++ptUid);
    const prev=opts.prev==null?n:opts.prev;
    const isNew=k=>k>=prev?' pt-new':'';
    const delay=(i)=>` style="--pt-d:${(0.25+i*0.08).toFixed(2)}s"`;
    let newIdx=0;
    const defs=`<defs>
      <radialGradient id="${u}l" cx="38%" cy="32%" r="70%"><stop offset="0" stop-color="#b6e57a"/><stop offset=".55" stop-color="#5fb23c"/><stop offset="1" stop-color="#2f7d2a"/></radialGradient>
      <radialGradient id="${u}lb" cx="40%" cy="35%" r="75%"><stop offset="0" stop-color="#8fd05c"/><stop offset="1" stop-color="#24672a"/></radialGradient>
      <linearGradient id="${u}t" x1="0" x2="1"><stop offset="0" stop-color="#b88a5a"/><stop offset=".5" stop-color="#8b5e34"/><stop offset="1" stop-color="#5e3d22"/></linearGradient>
      <radialGradient id="${u}s" cx="50%" cy="30%" r="70%"><stop offset="0" stop-color="#9a6b45"/><stop offset="1" stop-color="#5c3b23"/></radialGradient>
      <radialGradient id="${u}g" cx="50%" cy="35%" r="65%"><stop offset="0" stop-color="#9bd66a"/><stop offset="1" stop-color="#4f9a33"/></radialGradient>
      <radialGradient id="${u}gold" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#fff3c4"/><stop offset=".5" stop-color="#e8b923"/><stop offset="1" stop-color="#b8860b"/></radialGradient>
      <radialGradient id="${u}halo" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#f6d66b" stop-opacity=".38"/><stop offset="1" stop-color="#f6d66b" stop-opacity="0"/></radialGradient>
      <radialGradient id="${u}flash" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffffff" stop-opacity=".9"/><stop offset=".5" stop-color="#fff6d0" stop-opacity=".45"/><stop offset="1" stop-color="#fff6d0" stop-opacity="0"/></radialGradient>
    </defs>`;
    const ground=`<ellipse cx="120" cy="214" rx="80" ry="10" fill="#000" opacity=".08"/>
      <ellipse cx="120" cy="204" rx="72" ry="16" fill="url(#${u}s)"/>
      <ellipse cx="120" cy="198" rx="68" ry="12" fill="url(#${u}g)"/>`;
    let body='',top=170;
    if(n<=0){
      body=`<g class="pt-seed"><ellipse cx="120" cy="197" rx="22" ry="6" fill="url(#${u}s)" opacity=".55"/>
        <ellipse cx="121" cy="190" rx="13" ry="9" fill="url(#${u}t)" transform="rotate(-18 121 190)"/>
        <ellipse cx="116.5" cy="186.5" rx="4.5" ry="2.2" fill="#fff" opacity=".45" transform="rotate(-18 116.5 186.5)"/></g>`;
    }else if(n<10){
      // Kiełek i sadzonka: łodyga rośnie z każdym treningiem, każdy trening = nowy liść.
      const h=24+(n-1)*7.5,w=2.6+n*0.3,topY=196-h;top=topY-22;
      const leaves=[];const count=n+1;
      for(let k=0;k<count;k++){
        const top=k>=count-2,side=k%2?1:-1;
        const y=top?topY+2:196-h*((k+1)/(count))*0.92;
        const len=(top?13:10)+n*0.9,ang=top?(side>0?-38:-142):(side>0?-20:-160);
        leaves.push({y,len,ang,side,k});
      }
      body=`<path d="M120 197 C ${118-n*.6} ${196-h*.45}, ${122+n*.5} ${196-h*.7}, 120 ${topY}" stroke="#3f8f35" stroke-width="${w.toFixed(1)}" fill="none" stroke-linecap="round"/>`+
        leaves.map(l=>{const nw=isNew(l.k)?(' class="pt-leaf pt-new"'+delay(newIdx++)):' class="pt-leaf"';
          return `<g${nw}><g transform="translate(120 ${l.y.toFixed(1)}) rotate(${l.ang})"><path d="M0 0 C ${l.len*.35} ${-l.len*.42}, ${l.len*.8} ${-l.len*.36}, ${l.len} 0 C ${l.len*.8} ${l.len*.36}, ${l.len*.35} ${l.len*.42}, 0 0Z" fill="url(#${u}l)"/>
          <path d="M1 0 L ${(l.len*.86).toFixed(1)} 0" stroke="#2f7d2a" stroke-width=".8" opacity=".5"/></g></g>`;}).join('');
    }else{
      const t=(ptGrowth(n)-.3)/.7; // 0…1 od młodego drzewka do wyjątkowego
      const H=46+44*t,bw=9+15*t,tw=4.5+6*t,R=30+38*t;
      const cx=120,cy=196-H-R*.42;top=cy-R*1.3;
      const blobs=Math.min(PT_BLOBS.length,Math.round(4+12*t));
      const prevT=prev>=10?(ptGrowth(prev)-.3)/.7:-1;
      const prevBlobs=prevT>=0?Math.min(PT_BLOBS.length,Math.round(4+12*prevT)):0;
      const trunk=`<path d="M${cx-bw/2} 198 C ${cx-bw/2+2} ${198-H*.5}, ${cx-tw/2} ${198-H*.75}, ${cx-tw/2} ${196-H} L ${cx+tw/2} ${196-H} C ${cx+tw/2} ${198-H*.75}, ${cx+bw/2-2} ${198-H*.5}, ${cx+bw/2} 198 Z" fill="url(#${u}t)"/>
        <path d="M${cx-tw/2+1} ${196-H*.55} Q ${cx-R*.4} ${cy+R*.2}, ${cx-R*.55} ${cy+R*.1}" stroke="#7a5230" stroke-width="${(2+3*t).toFixed(1)}" fill="none" stroke-linecap="round"/>
        <path d="M${cx+tw/2-1} ${196-H*.62} Q ${cx+R*.4} ${cy+R*.25}, ${cx+R*.58} ${cy+R*.05}" stroke="#6b4628" stroke-width="${(2+3*t).toFixed(1)}" fill="none" stroke-linecap="round"/>`;
      const halo=n>=PT_TREE_SIZE?`<circle cx="${cx}" cy="${cy}" r="${(R*1.6).toFixed(1)}" fill="url(#${u}halo)" class="pt-halo"/>`:'';
      const order=PT_BLOBS.slice(0,blobs).map((b,i)=>({b,i})).sort((a,b)=>a.b[1]-b.b[1]); // od góry (z tyłu) do dołu
      const shadows=order.map(({b})=>`<circle cx="${(cx+b[0]*R+2.5).toFixed(1)}" cy="${(cy+b[1]*R+3.5).toFixed(1)}" r="${(b[2]*R*.62).toFixed(1)}" fill="url(#${u}lb)"/>`).join('');
      const crown=order.map(({b,i})=>{const nw=prevT>=0&&i>=prevBlobs?(' class="pt-blob pt-new"'+delay(newIdx++)):' class="pt-blob"';
        return `<circle${nw} cx="${(cx+b[0]*R).toFixed(1)}" cy="${(cy+b[1]*R).toFixed(1)}" r="${(b[2]*R*.6).toFixed(1)}" fill="url(#${u}l)"/>`;}).join('');
      // Pąki liści (11–74): każdy trening dodaje jeden; kwiaty (75+): każdy trening dodaje jeden; przy 100 część kwiatów złota.
      let dots='';
      const bk=Math.max(0,Math.min(PT_BUDS,n-10)),pbk=prev>=10?Math.max(0,Math.min(PT_BUDS,prev-10)):bk;
      for(let i=0;i<bk;i++){const p=ptSpiral(i,PT_BUDS,0);const nw=i>=pbk?' pt-new"'+delay(newIdx++):'"';
        dots+=`<ellipse class="pt-bud${nw} cx="${(cx+p[0]*R).toFixed(1)}" cy="${(cy+p[1]*R).toFixed(1)}" rx="2.5" ry="1.6" fill="#c8ef8f" opacity=".85" transform="rotate(${(i*47)%180-90} ${(cx+p[0]*R).toFixed(1)} ${(cy+p[1]*R).toFixed(1)})"/>`;}
      const fk=n>=75?Math.min(PT_FLOWERS,n-71):0,pfk=prev>=75?Math.min(PT_FLOWERS,prev-71):(prev<n?0:fk);
      for(let i=0;i<fk;i++){const p=ptSpiral(i,PT_FLOWERS,1.1);const gold=n>=PT_TREE_SIZE&&i%3===0;const nw=i>=pfk?' pt-new"'+delay(newIdx++):'"';
        const x=(cx+p[0]*R).toFixed(1),y=(cy+p[1]*R).toFixed(1);
        dots+=`<g class="pt-flower${nw}><circle cx="${x}" cy="${y}" r="${gold?3.6:3.2}" fill="${gold?`url(#${u}gold)`:'#f7b6cc'}"/>${gold?'':`<circle cx="${x}" cy="${y}" r="1.2" fill="#fff6d0"/>`}</g>`;}
      const gold=n>=PT_TREE_SIZE?[[-.5,-.62],[.58,-.5],[0,-1.02],[-.95,-.1],[.95,-.12]].map(d=>`<path class="pt-spark" d="M${(cx+d[0]*R).toFixed(1)} ${(cy+d[1]*R-5).toFixed(1)} l1.6 3.4 3.4 1.6 -3.4 1.6 -1.6 3.4 -1.6 -3.4 -3.4 -1.6 3.4 -1.6z" fill="url(#${u}gold)"/>`).join(''):'';
      body=halo+trunk+`<g class="pt-crown">${shadows}${crown}${dots}${gold}</g>`;
    }
    const flash=opts.levelUp?`<circle class="pt-flash" cx="120" cy="${n>=10?120:170}" r="110" fill="url(#${u}flash)"/>`:'';
    const label=opts.label||'';
    // fit: kadr dopasowany do wysokości drzewa (bez pustego nieba nad małym kiełkiem), ziemia zawsze cała.
    const fs=Math.max(172,Math.min(240,226-top+6));
    const vb=opts.fit?`${(120-fs/2).toFixed(1)} ${(226-fs).toFixed(1)} ${fs.toFixed(1)} ${fs.toFixed(1)}`:'0 14 240 210';
    return `<svg class="pt-svg${opts.animate?' is-anim':''}" viewBox="${vb}" ${label?`role="img" aria-label="${esc(label)}"`:'aria-hidden="true"'} focusable="false">${defs}${ground}${flash}<g class="pt-tree" style="--pt-from:${opts.animate?Math.max(.82,Math.min(.98,(ptGrowth(prev)+.3)/(ptGrowth(n)+.3))).toFixed(3):1}">${body}</g></svg>`;
  }

  /* ---------- Teksty ---------- */
  function ptNextText(d){
    if(!d.next)return d.total?'Drzewo ukończone! Kolejny trening zasadzi nowe drzewo w Twoim lesie.':'';
    if(d.n===0)return 'Pierwszy trening zasadzi Twoje drzewo.';
    return `Jeszcze ${trainings(d.toNext)} do kolejnego etapu!`;
  }
  const doneTrainings=n=>n+' '+plural(n,'ukończony trening','ukończone treningi','ukończonych treningów');
  const shortDate=ymd=>{const m=/^\d{4}-(\d{2})-(\d{2})/.exec(String(ymd||''));return m?(+m[2])+'.'+m[1]:'';};
  /** Okres realizacji planu słowami: „ostatnie 4 tygodnie · 2.11–29.11”. */
  function ptRegPeriod(r){
    if(!r)return 'Pokażemy po pierwszym pełnym tygodniu';
    return (r.weeks===1?'ostatni tydzień':'ostatnie '+r.weeks+' '+plural(r.weeks,'tydzień','tygodnie','tygodni'))+' · '+shortDate(r.from)+'–'+shortDate(r.to);
  }
  function ptWeekHTML(c,d){
    if(d.breakNow)return `<div class="pt-week is-break" data-pt-week><b>Przerwa w treningach</b><span>Drzewo spokojnie odpoczywa${d.breakNow.to?' do '+esc(fmtDate(d.breakNow.to)):''}. Nic nie tracisz.</span></div>`;
    if(!d.weekTarget)return '';
    const seg=Array.from({length:d.weekTarget},(_,i)=>`<span class="${i<d.weekDone?'is-on':''}"></span>`).join('');
    const met=d.weekDone>=d.weekTarget;
    const plan=d.target&&d.weekTarget===d.target&&ptPlan(c);
    return `<div class="pt-week${met?' is-met':''}" data-pt-week data-cpg-goal title="${esc(plan?'Cel z Twojego planu: '+trainings(d.weekTarget)+' w tygodniu':'Cel dopasowany do Twojego planu')}">
      <span class="pt-week-lbl">${met?(typeof csIcon==='function'?csIcon('check',16):''):''}W tym tygodniu</span>
      <span class="pt-segs" aria-hidden="true">${seg}</span><b>${Math.min(d.weekDone,d.weekTarget)} z ${d.weekTarget}</b>
      <p class="pt-week-src">${met?'Plan tygodnia wykonany — czas na regenerację.':(plan?'Cel z Twojego planu: '+trainings(d.weekTarget)+' w tygodniu':'Cel dopasowany do planu: '+trainings(d.weekTarget)+' w tym tygodniu')}</p>
    </div>`;
  }
  /** Twoja droga = etapy drzewa + kamienie milowe współpracy (journey.js) na jednej osi czasu, bez powtórzeń. */
  function ptRoad(c,d){
    const off=d.forest*PT_TREE_SIZE;
    const items=PT_STAGES.filter(s=>s.at>0).map(s=>({key:'tree-'+s.key,title:s.name,sub:trainings(s.at),at:d.days[off+s.at-1]||'',progress:Math.min(d.n,s.at),of:s.at,tree:true}));
    let ms=[];
    try{const f=window.pjMilestones||(typeof pjMilestones==='function'?pjMilestones:null);ms=f?f(c):[];}catch(e){ms=[];}
    // Drzewo już mówi o 1., 10. i 50. treningu — z drogi zostają dni współpracy, rekord, 30 treningów i cel od trenera.
    ms.filter(m=>!['first','w10','w50'].includes(m.key)).forEach(m=>items.push({key:m.key,title:m.title,sub:m.trainer&&!m.at?'Osiągnięcie potwierdzi trener':'',at:m.at||'',progress:m.progress,of:m.of,unit:m.unit}));
    const done=items.filter(x=>x.at).sort((a,b)=>a.at.localeCompare(b.at)||(a.tree?-1:1));
    // Następny = kolejny etap drzewa (z postępem „18 z 25”); potem 2 najbliższe kamienie milowe.
    const todo=items.filter(x=>!x.at);
    const next=todo.find(x=>x.tree)||todo[0]||null;
    const later=todo.filter(x=>x!==next&&!x.tree).sort((a,b)=>(a.of-a.progress)-(b.of-b.progress)).slice(0,2);
    return {done,next,later};
  }
  function ptHistoryHTML(c,d){
    const r=ptRoad(c,d);
    const li=(m,st)=>`<li class="pt-road-${st}" data-pt-road="${esc(m.key)}"><span class="pt-hist-dot" aria-hidden="true"></span>
      <span class="pt-road-body"><b>${esc(m.title)}</b>${m.sub?`<em>${esc(m.sub)}</em>`:''}</span>
      <span class="pt-hist-date">${st==='done'?esc(fmtDate(m.at)):st==='next'&&m.of>1?esc(m.progress+' z '+m.of):'przed Tobą'}</span></li>`;
    const trees=d.trees.map(t=>`<li class="pt-forest-tree"><span class="pt-forest-ico">${ptTreeSVG(PT_TREE_SIZE)}</span><span><b>Drzewo ${t.no}</b><em>${esc(fmtDate(t.from))} – ${esc(fmtDate(t.to))}</em></span></li>`).join('');
    return `<details class="pt-more" data-pt-more${window._ptMoreOpen?' open':''} ontoggle="window._ptMoreOpen=this.open">
      <summary><span>Twoja droga${d.forest?` i las (${d.forest})`:''}</span><span class="pt-more-n">${r.done.length} ${plural(r.done.length,'etap','etapy','etapów')}</span><span class="cs-chev">${typeof csIcon==='function'?csIcon('down',18):''}</span></summary>
      ${d.forest?`<ul class="pt-forest" aria-label="Twój las osiągnięć">${trees}</ul>`:''}
      <ol class="pt-hist">${r.done.map(m=>li(m,'done')).join('')}${r.next?li(r.next,'next'):''}${r.later.map(m=>li(m,'later')).join('')}</ol>
    </details>`;
  }

  /* ---------- Karta na ekranie Postępy (kompaktowa) ---------- */
  function ptCardHTML(c){
    const d=ptData(c);
    const pct=d.next?Math.round((d.n-d.stage.at)/(d.next.at-d.stage.at)*100):100;
    const label=`${d.stage.name}: ${doneTrainings(d.total)}. ${ptNextText(d)}`;
    const reg=d.reg,good=reg&&reg.pct>=75;
    const goal=c&&c.journeyGoal&&String(c.journeyGoal.text||'').trim();
    return `<section class="cpg-card pt-card" data-pt-card data-pt-stage="${d.stage.key}" aria-labelledby="pt-h">
      <h2 class="cpg-h" id="pt-h">Twoja regularność</h2>
      <div class="pt-row">
        <div class="pt-hero">${ptTreeSVG(d.n,{label,fit:true})}</div>
        <div class="pt-info">
          <b class="pt-stage-name" data-pt-stage-name>${esc(d.stage.name)}</b>
          <span class="pt-stage-sub">${esc(d.stage.sub)}${d.forest?` · drzewo ${d.forest+1}`:''}</span>
          <span class="pt-count" data-pt-total-line><b data-pt-total>${d.total}</b> ${esc(doneTrainings(d.total).replace(/^\d+ /,''))}</span>
          <span class="pt-reg${good?' is-good':''}" data-pt-reg>${reg?reg.pct+'% realizacji planu':'Realizacja planu: —'}</span>
          <span class="pt-reg-period" data-pt-reg-period title="${esc(reg?`Wykonane ${reg.done} z ${reg.plan} zaplanowanych treningów (${fmtDate(reg.from)} – ${fmtDate(reg.to)})`:'')}">${esc(ptRegPeriod(reg))}</span>
        </div>
      </div>
      <div class="pt-next" data-pt-next>
        <div class="pt-next-row"><span>${d.next?esc(d.next.name):'Drzewo ukończone'}</span>${d.next?`<b>${d.n}/${d.next.at}</b>`:''}</div>
        <div class="pt-bar" role="progressbar" aria-label="Postęp do kolejnego etapu drzewa" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div>
        <p class="pt-next-txt" data-pt-next-txt>${esc(ptNextText(d))}</p>
      </div>
      ${ptWeekHTML(c,d)}
      ${goal?`<p class="pt-goal" data-pt-goal>${typeof csIcon==='function'?csIcon('star',16):''}<span>Twój cel: <b>${esc(goal.slice(0,120))}</b>${c.journeyGoal.reachedAt?' — osiągnięty!':''}</span></p>`:''}
      ${d.total?ptHistoryHTML(c,d):''}
    </section>`;
  }

  /* ---------- Po treningu: animacja wzrostu ---------- */
  const PT_CHEERS=['Każdy trening to kolejny krok.','Twoja systematyczność przynosi efekty!','Twoje drzewo właśnie urosło.','Budujesz coś, co zostanie z Tobą na lata.'];
  function ptReducedMotion(){try{return !!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);}catch(e){return false;}}
  /** Stan przed i po treningu. Zwraca null, gdy trening nie dodał nowego dnia (np. drugi trening tego samego dnia). */
  function ptDoneState(c,cw){
    const id=cw&&cw.sessionId;
    const after=ptData(c,{id,date:today()});
    const beforeTotal=ptDays(c,null,id).length;
    if(after.total<=beforeTotal)return {after,grew:false}; // np. drugi trening tego samego dnia
    const prevN=Math.max(0,(after.total-1)-after.forest*PT_TREE_SIZE);
    const levelUp=after.n>0&&after.stage.at===after.n;
    const newTree=after.n===1&&after.forest>0;
    return {after,grew:true,prevN,levelUp,newTree,
      cheer:newTree?'Poprzednie drzewo trafiło do Twojego lasu. Zasadzono nowe!':levelUp?`Nowy etap: ${after.stage.name}!`:PT_CHEERS[(after.total-1)%PT_CHEERS.length]};
  }
  function ptDoneHTML(st){
    const d=st.after,anim=st.grew&&!ptReducedMotion();
    const label=st.grew?`Twoje drzewo urosło: ${d.stage.name}, ${trainings(d.total)}.`:`${d.stage.name}, ${trainings(d.total)}.`;
    return `<section class="pt-done${st.levelUp?' is-level':''}" data-pt-done aria-label="Twoje drzewo">
      <div class="pt-done-tree">${ptTreeSVG(d.n,{prev:st.grew?st.prevN:d.n,animate:anim,levelUp:st.levelUp&&anim,label})}</div>
      <p class="pt-done-msg" role="status" data-pt-cheer>${esc(st.grew?st.cheer:'Dzisiejszy trening już rozwinął Twoje drzewo.')}</p>
      <p class="pt-done-sub">${st.levelUp?'':esc(d.stage.name)+' · '}${esc(ptNextText(d))}</p>
    </section>`;
  }
  /** Głos: tylko przez Progress Voice i tylko gdy asystent nie jest wyciszony (pvSettings().enabled) i ma podsumowania. */
  function ptSpeak(text){
    try{
      if(!text||typeof pvSettings!=='function'||typeof pvEnqueue!=='function')return false;
      const s=pvSettings();if(!s.enabled||s.summary===false)return false;
      // Progress Lab A07-05: poziomy „tylko odliczanie” nie dostają zdań o drzewie.
      if(['minimal','countdown'].includes(s.freq))return false;
      return pvEnqueue({text,prio:65,ttl:25000,kind:'summary',key:'tree'});
    }catch(e){return false;}
  }
  /** Wołane z csDoneOpen (po zapisie treningu). Węzeł drzewa przeżywa kolejne csDoneRender (animacja się nie urywa). */
  function ptDoneAttach(cw){
    try{
      const c=clientById(window._clientId);if(!c){window._ptDone=null;return;}
      const st=ptDoneState(c,cw);
      window._ptDone={html:ptDoneHTML(st),node:null};
      if(st.grew)ptSpeak(st.newTree?'Twoje drzewo trafiło do lasu. Zasadziliśmy nowe.':st.levelUp?'Kolejny trening za Tobą. Twoje drzewo osiągnęło nowy etap!':'Kolejny trening za Tobą. Twoje drzewo właśnie urosło!');
    }catch(e){window._ptDone=null;}
  }
  /** Wstawia drzewo w ekran „Zapisano/Wysłano” (slot [data-pt-done-slot]). */
  function ptDoneMount(root){
    const pd=window._ptDone;if(!pd||!root)return;
    const slot=root.querySelector('[data-pt-done-slot]');if(!slot)return;
    if(pd.node){slot.replaceWith(pd.node);return;}
    slot.insertAdjacentHTML('afterend',pd.html);slot.remove();
    pd.node=root.querySelector('[data-pt-done]');
  }

  /* ---------- Trener: profil klienta → Plan ---------- */
  const PT_REASONS=[['urlop','Urlop'],['choroba','Choroba'],['regeneracja','Regeneracja'],['inne','Inny powód']];
  function ptTrainerCardHTML(c){
    const d=ptData(c);const st=window._ptEdit&&window._ptEdit.clientId===c.id?window._ptEdit:null;
    const br=ptBreaks(c);
    const list=br.length?`<ul class="pt-tr-breaks">${br.map((b,i)=>`<li><span>${esc(fmtDate(b.from))} – ${esc(fmtDate(b.to))}${b.reason?' · '+esc((PT_REASONS.find(r=>r[0]===b.reason)||[0,b.reason])[1]):''}</span>
      <button type="button" class="btn btn-ghost btn-sm" data-act="pt-break-del" data-cid="${esc(c.id)}" data-idx="${i}" aria-label="Usuń przerwę ${esc(fmtDate(b.from))} – ${esc(fmtDate(b.to))}">Usuń</button></li>`).join('')}</ul>`:'<p class="wu-sub">Brak przerw. W czasie przerwy cel tygodnia się zmniejsza, a regularność klienta nie spada.</p>';
    return `<section class="wu-card pt-tr-card" id="pt-card" aria-labelledby="pt-tr-t">
      <div class="wu-head"><h3 id="pt-tr-t" class="cp-section-title" style="margin:0;">DRZEWO ROZWOJU I PRZERWY</h3>
        ${st?'':`<button type="button" class="btn btn-ghost btn-sm" data-act="pt-break-add" data-cid="${esc(c.id)}">Dodaj przerwę</button>`}</div>
      <p class="wu-sub">${esc(d.stage.name)} · ${trainings(d.total)}${d.forest?` · las: ${d.forest} ${plural(d.forest,'drzewo','drzewa','drzew')}`:''} · regularność ${d.regularity==null?'— (za mało danych)':d.regularity+'%'}${d.breakNow?' · teraz przerwa':''}</p>
      ${list}
      ${st?`<div class="pt-tr-form">
        <label>Od<input type="date" class="form-input" data-pt-from value="${esc(st.from)}"></label>
        <label>Do<input type="date" class="form-input" data-pt-to value="${esc(st.to)}"></label>
        <label>Powód (klient go nie widzi)<select class="form-input" data-pt-reason>${PT_REASONS.map(r=>`<option value="${r[0]}"${st.reason===r[0]?' selected':''}>${r[1]}</option>`).join('')}</select></label>
        ${st.error?`<p class="wu-err" role="alert">${esc(st.error)}</p>`:''}
        <div class="wu-actions"><button type="button" class="btn btn-ghost" data-act="pt-break-cancel">Anuluj</button>
          <button type="button" class="btn btn-primary" data-act="pt-break-save"${st.saving?' disabled':''}>${st.saving?'Zapisuję…':'Zapisz przerwę'}</button></div>
      </div>`:''}
    </section>`;
  }
  function ptTrainerRender(c){
    const host=document.getElementById('pt-card');
    if(host){host.outerHTML=ptTrainerCardHTML(c);return;}
    const anchor=document.getElementById('pj-card')||document.getElementById('xp-card')||document.getElementById('wu-card');
    if(anchor)anchor.insertAdjacentHTML('afterend',ptTrainerCardHTML(c));
    else{const body=document.getElementById('cp-body');if(body)body.insertAdjacentHTML('afterbegin',ptTrainerCardHTML(c));}
  }
  async function ptSaveBreaks(c,next,st){
    const prev=c.breaks;c.breaks=next;
    let ok=false;
    try{ok=typeof persistById==='function'?!!(await persistById('clients',c)):false;}catch(e){ok=false;}
    if(!ok){c.breaks=prev;if(st){st.saving=false;st.error='Nie udało się zapisać. Sprawdź połączenie i spróbuj ponownie.';}}
    return ok;
  }
  if(typeof uiAction==='function'){
    uiAction('pt-break-add',dd=>{const c=clientById(dd.cid);if(!c)return;const t=today();window._ptEdit={clientId:c.id,from:t,to:addDays(t,6),reason:'urlop'};ptTrainerRender(c);
      const f=document.querySelector('#pt-card [data-pt-from]');if(f)f.focus();});
    uiAction('pt-break-cancel',()=>{const c=clientById(window._ptEdit&&window._ptEdit.clientId);window._ptEdit=null;if(c)ptTrainerRender(c);});
    uiAction('pt-break-save',async()=>{
      const st=window._ptEdit;const c=st&&clientById(st.clientId);if(!c||st.saving)return;
      const q=s=>document.querySelector('#pt-card '+s);
      st.from=(q('[data-pt-from]')||{}).value||'';st.to=(q('[data-pt-to]')||{}).value||'';st.reason=(q('[data-pt-reason]')||{}).value||'inne';
      if(!/^\d{4}-\d{2}-\d{2}$/.test(st.from)||!/^\d{4}-\d{2}-\d{2}$/.test(st.to)||st.to<st.from){st.error='Podaj poprawne daty (koniec nie może być przed początkiem).';ptTrainerRender(c);return;}
      st.saving=true;st.error='';ptTrainerRender(c);
      const next=ptBreaks(c).concat([{from:st.from,to:st.to,reason:st.reason}]).slice(-20);
      if(await ptSaveBreaks(c,next,st)){window._ptEdit=null;if(typeof notify==='function')notify('Zapisano przerwę — regularność klienta jej nie uwzględni jako braków');}
      ptTrainerRender(c);
    });
    uiAction('pt-break-del',async dd=>{const c=clientById(dd.cid);if(!c)return;const br=ptBreaks(c);const i=Number(dd.idx);if(!(i>=0&&i<br.length))return;
      const next=br.filter((_,k)=>k!==i);
      if(!(await ptSaveBreaks(c,next,null))&&typeof notify==='function')notify('Nie udało się usunąć przerwy. Spróbuj ponownie.');
      ptTrainerRender(c);});
  }
  const orig=window.renderCPPlan;
  if(typeof orig==='function'&&!orig._pt){
    const wrapped=function(c){const r=orig.apply(this,arguments);try{if(c&&c.id)ptTrainerRender(c);}catch(e){}return r;};
    wrapped._pt=true;wrapped._pj=orig._pj;wrapped._xp=orig._xp;wrapped._wu=orig._wu;
    window.renderCPPlan=wrapped;
  }

  Object.assign(window,{PT_STAGES,PT_TREE_SIZE,ptStageIdx,ptGrowth,ptDays,ptData,ptBreaks,ptRegularity,ptTreeSVG,ptCardHTML,ptNextText,
    ptDoneState,ptDoneHTML,ptRegularityInfo,ptRoad,ptDoneAttach,ptDoneMount,ptSpeak,ptTrainerCardHTML});
})();
