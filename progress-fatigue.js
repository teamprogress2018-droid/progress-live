/* Progress Strength AI — etap 7: sygnały zmęczenia i możliwej stagnacji (tylko informacja dla trenera).
   Zasady z briefu:
   - Nie diagnozujemy przetrenowania; pokazujemy sygnały do sprawdzenia.
   - Pojedynczy słabszy trening nie jest sygnałem — każdy sygnał wymaga powtórzenia w co najmniej 2 treningach.
   - Stagnację oceniamy tylko w porównywalnych warunkach (to samo ćwiczenie i wariant/maszyna, ta sama jednostka,
     podobny zakres powtórzeń) i liczymy jako postęp także więcej powtórzeń, większy zapas (RIR) albo lżejszy odbiór.
   - Brak zwiększenia ciężaru ≠ brak postępu. Panel niczego nie zmienia w planie. */
(function(){
  'use strict';
  const DAY=864e5,WINDOW=28;
  const num=v=>{const x=parseFloat(String(v==null?'':v).replace(',','.'));return Number.isFinite(x)?x:null;};
  const key=n=>typeof exerciseNameKey==='function'?exerciseNameKey(n):String(n||'').trim().toLowerCase();
  const ymd=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
  const tsOf=s=>{const t=Date.parse(String(s&&(s.date||s.createdAt)||'').slice(0,10)+'T12:00:00');return Number.isFinite(t)?t:0;};
  const nowOf=opts=>(opts&&opts.now)||Number(window.PS_NOW)||Date.now();
  const fmtD=d=>{const m=String(d||'').match(/^\d{4}-(\d\d)-(\d\d)/);return m?m[2]+'.'+m[1]:String(d||'');};
  const rirOf=v=>typeof parseProgressRir==='function'?parseProgressRir(v):num(v);
  const isWork=s=>s&&(typeof isProgressWorkSet==='function'?isProgressWorkSet(s):(s.kind||'work')!=='warmup');

  function loggedSessions(clientId,opts){
    const logged=typeof isLoggedWorkout==='function'?isLoggedWorkout:(s=>s&&s.status!=='in_progress');
    const now=nowOf(opts);
    return ((opts&&opts.sessions)||window.SE||[]).filter(s=>s&&s.clientId===clientId&&logged(s)&&s.source!=='homework'&&s.source!=='planned'&&s.source!=='live-draft'&&tsOf(s)&&tsOf(s)<=now+DAY)
      .slice().sort((a,b)=>tsOf(b)-tsOf(a)||String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
  }
  const painIn=s=>(s.issues||[]).some(x=>x&&(x.area||x.level||x.type==='pain'||x.pain))
    ||(s.exercises||[]).some(e=>e&&/ból/i.test(String(e.skipReason||'')))
    ||!!(s.planSnapshot&&s.planSnapshot.readiness&&s.planSnapshot.readiness.pain===true);
  function partialIn(s){
    const planned=(s.planSnapshot&&s.planSnapshot.exercises)||[];
    return (s.exercises||[]).some(e=>{
      if(!e)return false;
      if(e.skipped)return true;
      const p=planned.find(x=>x&&key(x.name)===key(e.name));
      const ps=p?(num(p.sets)||(Array.isArray(p.sets)?p.sets.length:null)):null;
      const done=(e.sets||[]).filter(x=>isWork(x)&&x.done!==false).length;
      return ps!=null&&done<ps;
    });
  }
  const hardIn=s=>(s.exercises||[]).some(e=>e&&(e.effort==='hard'||(e.sets||[]).some(x=>isWork(x)&&rirOf(x.rir)===0)));

  /** Ćwiczenia do analizy: z aktywnego planu + wykonane w oknie. */
  function exerciseNames(clientId,sessions){
    const seen=new Map();
    const add=n=>{const k=key(n);if(n&&k&&!seen.has(k))seen.set(k,String(n));};
    try{
      const plan=typeof latestClientPlan==='function'?latestClientPlan(clientId):null;
      ((plan&&plan.days)||[]).forEach(d=>((d&&d.exercises)||[]).forEach(r=>{const p=typeof parsePlanExercise==='function'?parsePlanExercise(r):r;add(p&&p.name);}));
    }catch(e){}
    sessions.forEach(s=>(s.exercises||[]).forEach(e=>{if(e&&!e.skipped)add(e.name);}));
    return [...seen.values()];
  }

  /** Jeden wpis historii → liczby do porównań (górny ciężar, powtórzenia na nim, RIR, odbiór). */
  function entryStats(h,sessions){
    const work=(h.workSets||[]).filter(x=>x&&x.done!==false);
    const kgs=work.map(x=>num(x.kg)).filter(x=>x!=null);
    const top=kgs.length?Math.max(...kgs):null;
    const atTop=top==null?work:work.filter(x=>num(x.kg)===top);
    // Powtórzenia na serię przy górnym ciężarze (średnia) — niepełny trening (mniej serii) nie udaje spadku ani postępu.
    const reps=atTop.length?Math.round(atTop.reduce((a,x)=>a+(num(x.reps)||0),0)/atTop.length*10)/10:0;
    const rirs=atTop.map(x=>rirOf(x.rir)).filter(x=>x!=null);
    const s=sessions.find(x=>x.id===h.sessionId);
    const ex=s&&(s.exercises||[]).find(e=>e&&key(e.name)===key(h.name));
    const avgReps=work.length?work.reduce((a,x)=>a+(num(x.reps)||0),0)/work.length:0;
    return {date:String(h.date||'').slice(0,10),id:String(h.exerciseId||''),unit:h.loadUnit||'kg',top,reps,avgReps,
      rir:rirs.length?rirs.reduce((a,v)=>a+v,0)/rirs.length:null,effort:ex&&ex.effort||'',epley:h.bestEpley,sets:work.length};
  }
  /** Ciąg porównywalnych wpisów (od najnowszego) — przerywa się na zmianie wariantu/sprzętu, jednostki albo zakresu powtórzeń. */
  function comparableChain(stats){
    if(!stats.length)return {chain:[],broken:''};
    const a=stats[0],chain=[a];let broken='';
    for(let i=1;i<stats.length;i++){
      const b=stats[i];
      if(b.id!==a.id){broken='wariant lub sprzęt';break;}
      if(b.unit!==a.unit){broken='jednostka obciążenia';break;}
      if(Math.abs(b.avgReps-a.avgReps)>4){broken='zakres powtórzeń';break;}
      chain.push(b);
    }
    return {chain,broken};
  }
  const EFF={easy:0,ok:1,hard:2};
  /** Czy wpis e jest lepszy od wcześniejszych (prior)? Zwraca rodzaj postępu albo ''. */
  function improvement(e,prior){
    if(!prior.length)return '';
    if(e.top!=null){
      const maxTop=Math.max(...prior.map(p=>p.top==null?-Infinity:p.top));
      if(e.top>maxTop)return 'ciężar';
      const same=prior.filter(p=>p.top===e.top);
      if(same.length){
        if(e.reps>Math.max(...same.map(p=>p.reps)))return 'powtórzenia';
        const sameReps=same.filter(p=>p.reps<=e.reps);
        if(e.rir!=null&&sameReps.some(p=>p.rir!=null&&e.rir>=p.rir+1))return 'zapas (RIR)';
        if(e.effort&&sameReps.some(p=>p.effort&&EFF[e.effort]<EFF[p.effort]))return 'lżejszy odbiór';
      }
      const maxE=Math.max(...prior.map(p=>p.epley||0));
      if(e.epley&&maxE&&e.epley>maxE*1.01)return 'szacowana siła';
      return '';
    }
    return e.reps>Math.max(...prior.map(p=>p.reps))?'powtórzenia':'';
  }

  /** Analiza ćwiczenia: progress / plateau / lower / insufficient. */
  function exerciseTrend(clientId,name,opts){
    const sessions=(opts&&opts.sessions)||window.SE||[];
    const hist=typeof exerciseLoadHistory==='function'?exerciseLoadHistory(clientId,name,[],{limit:10,sessions}):[];
    const stats=hist.map(h=>entryStats(h,sessions)).filter(x=>x.sets>0);
    const {chain,broken}=comparableChain(stats);
    const out={name,status:'insufficient',kind:'',chain,broken,from:'',to:''};
    if(chain.length<4){return out;}
    const span=(Date.parse(chain[0].date)-Date.parse(chain[chain.length-1].date))/DAY;
    if(!(span>=21))return out;
    out.from=chain[chain.length-1].date;out.to=chain[0].date;
    const recent=chain.slice(0,3),before=chain.slice(3);
    // Ostatni trening na niższym ciężarze niż wcześniej (np. trener odciążył) — warunki nieporównywalne, nie oceniamy.
    if(chain[0].top!=null&&chain.slice(1,4).some(p=>p.top!=null&&p.top>chain[0].top)){out.status='lower';return out;}
    // Postęp, jeśli którykolwiek z 3 ostatnich treningów był lepszy od wszystkich wcześniejszych w ciągu.
    for(let i=recent.length-1;i>=0;i--){const k=improvement(recent[i],chain.slice(i+1));if(k){out.status='progress';out.kind=k;return out;}}
    out.status='plateau';
    return out;
  }

  /** Wzrost spadku powtórzeń przy tym samym ciężarze: 2 ostatnie porównywalne treningi < najlepszy wcześniejszy na tym ciężarze. */
  function repsDrop(trend){
    const c=trend.chain;if(c.length<3||c[0].top==null)return false;
    const kg=c[0].top;if(c[1].top!==kg)return false;
    const prior=c.slice(2).filter(p=>p.top===kg);if(!prior.length)return false;
    const best=Math.max(...prior.map(p=>p.reps));
    return c[0].reps<best&&c[1].reps<best;
  }

  /** Sygnały zmęczenia (każdy wymaga powtórzenia w ≥2 treningach / odczytach). */
  function fatigueSignals(clientId,opts){
    const now=nowOf(opts);
    const all=loggedSessions(clientId,opts);
    const win=all.filter(s=>now-tsOf(s)<=WINDOW*DAY);
    const recent14=all.filter(s=>now-tsOf(s)<=14*DAY);
    const res={enough:win.length>=3,sessions:win.length,signals:[],notMeasured:['czas odpoczynku — aplikacja nie zapisuje rzeczywistych przerw']};
    if(!res.enough)return res;
    const add=(id,label,detail)=>res.signals.push({id,label,detail});
    // F1 spadek powtórzeń przy tym samym ciężarze
    const names=exerciseNames(clientId,win);
    const drops=names.map(n=>exerciseTrend(clientId,n,opts)).filter(t=>t.chain.length&&now-Date.parse(t.chain[0].date)<=14*DAY&&repsDrop(t));
    const pl=v=>String(v).replace('.',',');
    if(drops.length)add('reps','Mniej powtórzeń przy tym samym ciężarze',drops.map(t=>{const c=t.chain,best=Math.max(...c.slice(2).filter(p=>p.top===c[0].top).map(p=>p.reps));return `${t.name}: ${pl(c[1].reps)} → ${pl(c[0].reps)} powt./serię przy ${pl(c[0].top)} ${c[0].unit} (wcześniej najlepiej ${pl(best)})`;}).join('; '));
    // F2 rosnąca trudność: „bardzo ciężko” albo RIR 0 w ≥2 treningach z ostatnich 14 dni
    const hard=recent14.filter(hardIn);
    if(hard.length>=2)add('effort','Ćwiczenia częściej odbierane jako bardzo ciężkie',`${hard.length} treningi z „bardzo ciężko” lub RIR 0 w ostatnich 14 dniach (${hard.map(s=>fmtD(s.date)).join(', ')})`);
    // F3 powtarzające się nieukończone serie: ≥2 z ostatnich 4 treningów
    const last4=win.slice(0,4),part=last4.filter(partialIn);
    if(part.length>=2)add('partial','Powtarzające się nieukończone serie',`${part.length} z ${last4.length} ostatnich treningów niepełne (${part.map(s=>fmtD(s.date)).join(', ')})`);
    // F4 gorsze samopoczucie: OBA 2 ostatnie odczyty ≥15 pkt poniżej średniej wcześniejszych (min. 2) albo oba < 40
    const rh=typeof readinessHistory==='function'?readinessHistory(clientId,{limit:6,sessions:(opts&&opts.sessions)}):[];
    const rhW=rh.filter(x=>now-Date.parse(x.date+'T12:00:00')<=WINDOW*DAY);
    if(rhW.length>=2){
      const prev=rhW.slice(2),b=prev.length>=2?prev.reduce((s,x)=>s+x.score,0)/prev.length:null;
      if((b!=null&&rhW[0].score<=b-15&&rhW[1].score<=b-15)||(rhW[0].score<40&&rhW[1].score<40))
        add('readiness','Gorsze samopoczucie przed treningami',`ostatnie 2 ankiety: ${rhW[0].score} i ${rhW[1].score}/100${b!=null?` (wcześniej średnio ${Math.round(b)})`:''}`);
    }
    // F5 nagły wzrost objętości (etap 6)
    try{
      const rows=typeof progressVolumeRows==='function'?progressVolumeRows(clientId,{today:ymd(now),sessions:(opts&&opts.sessions)}):[];
      const sp=rows.filter(r=>r.spike);
      if(sp.length)add('volume','Nagły wzrost liczby serii',sp.map(r=>`${r.label}: ${r.last} serii po ${r.hist[2]} i ${r.hist[1]}`).join('; '));
    }catch(e){}
    // F6 powtarzające się zgłoszenia bólu: ≥2 treningi w 28 dniach
    const pain=win.filter(painIn);
    if(pain.length>=2)add('pain','Powtarzające się zgłoszenia bólu',`${pain.length} treningi z bólem (${pain.map(s=>fmtD(s.date)).join(', ')}) — porozmawiaj z klientem; w razie potrzeby specjalista`);
    return res;
  }

  /** Możliwa stagnacja — lista ćwiczeń z możliwymi przyczynami (tylko z danych, które mamy). */
  function plateauList(clientId,opts){
    const now=nowOf(opts);
    const all=loggedSessions(clientId,opts);
    const win=all.filter(s=>now-tsOf(s)<=WINDOW*DAY);
    const names=exerciseNames(clientId,all.slice(0,30));
    const trends=names.map(n=>exerciseTrend(clientId,n,opts)).filter(t=>t.status!=='insufficient'&&t.chain.length&&now-Date.parse(t.chain[0].date)<=WINDOW*DAY);
    const f=fatigueSignals(clientId,opts);
    const causes=[];
    const ids=new Set(f.signals.map(s=>s.id));
    if(ids.has('pain'))causes.push('zgłaszany ból');
    if(ids.has('readiness'))causes.push('gorsze samopoczucie w ankietach');
    if(ids.has('partial'))causes.push('nieukończone serie');
    if(ids.has('effort'))causes.push('serie bardzo blisko upadku');
    try{
      const rows=typeof progressVolumeRows==='function'?progressVolumeRows(clientId,{today:ymd(now),sessions:(opts&&opts.sessions)}):[];
      const low=rows.filter(r=>r.status==='below');
      if(low.length)causes.push('objętość poniżej Twojego zakresu: '+low.map(r=>r.label).join(', '));
    }catch(e){}
    return trends.map(t=>{
      const own=causes.slice();
      const freq=t.chain.length>1?(Date.parse(t.chain[0].date)-Date.parse(t.chain[t.chain.length-1].date))/DAY/(t.chain.length-1):null;
      if(freq!=null&&freq>=10)own.push(`ćwiczenie wykonywane rzadko (średnio co ${Math.round(freq)} dni)`);
      return Object.assign({},t,{causes:own,windowSessions:win.length});
    });
  }

  function fatigueHTML(clientId,opts){
    const esc=typeof escHtml==='function'?escHtml:x=>String(x==null?'':x).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
    const f=fatigueSignals(clientId,opts);
    const pl=plateauList(clientId,opts);
    const plat=pl.filter(t=>t.status==='plateau'),prog=pl.filter(t=>t.status==='progress');
    if(!f.enough&&!pl.length)return '';
    const n=f.signals.length;
    const head=!f.enough?'za mało treningów w ostatnich 4 tygodniach'
      :n===0?'brak sygnałów':n===1?'1 sygnał — obserwuj':`${n} sygnały naraz — warto porozmawiać z klientem`;
    const sig=!f.enough?`<p class="pf-sub">Potrzebne są co najmniej 3 ukończone treningi w ostatnich 28 dniach (jest ${f.sessions}).</p>`
      :n?`<ul class="pf-list">${f.signals.map(s=>`<li data-pf-signal="${s.id}"><b>${esc(s.label)}</b><br><span class="pf-sub">${esc(s.detail)}</span></li>`).join('')}</ul>`
      :`<p class="pf-sub">Żaden wskaźnik nie powtórzył się w co najmniej 2 treningach.</p>`;
    const platHTML=plat.length?`<ul class="pf-list">${plat.map(t=>`<li data-pf-plateau="${esc(t.name)}"><b>${esc(t.name)}</b> <span class="pf-sub">— ${t.chain.length} porównywalnych treningów ${fmtD(t.from)}–${fmtD(t.to)}, bez poprawy ciężaru, powtórzeń, zapasu ani odbioru</span>
        <div class="pf-sub">Możliwe przyczyny w danych: ${t.causes.length?esc(t.causes.join('; ')):'nic nie wskazuje — sprawdź sen, stres, dietę i technikę (tych danych aplikacja nie ma)'}.</div>
        <div class="pf-sub">Do sprawdzenia: obejrzyj technikę na żywo; porównaj zakres ruchu i sprzęt; zapytaj o sen i stres; ewentualna zmiana schematu (np. zakresu powtórzeń) to Twoja decyzja.</div></li>`).join('')}</ul>`
      :`<p class="pf-sub">Brak ćwiczeń z możliwą stagnacją${pl.length?'':' — za mało porównywalnych treningów (min. 4 w ciągu 3 tygodni)'}.</p>`;
    const progHTML=prog.length?`<p class="pf-sub">Postęp bez zmiany ciężaru też się liczy: ${prog.map(t=>esc(t.name)+' ('+esc(t.kind)+')').join(', ')}.</p>`:'';
    return `<details class="cp-pf" data-pf-panel${window._pfOpen===clientId?' open':''}>
      <summary>Zmęczenie i stagnacja — <span class="pf-st${n>=2?' is-warn':''}" data-pf-head>${esc(head)}</span></summary>
      <h4 class="pf-h">Sygnały zmęczenia (ostatnie 4 tygodnie)</h4>${sig}
      <h4 class="pf-h">Możliwa stagnacja</h4>${platHTML}${progHTML}
      <p class="pf-sub pf-note">To sygnały do sprawdzenia, nie diagnoza przetrenowania. Pojedynczy słabszy trening nie jest sygnałem — liczy się powtórzenie w co najmniej 2 treningach. Porównuję tylko to samo ćwiczenie, wariant i sprzęt przy podobnej liczbie powtórzeń. Nie analizuję: ${esc(f.notMeasured.join('; '))}. Panel niczego nie zmienia w planie.</p>
    </details>`;
  }

  Object.assign(window,{progressFatigueSignals:fatigueSignals,progressPlateauList:plateauList,progressExerciseTrend:exerciseTrend,progressFatigueHTML:fatigueHTML});
})();
