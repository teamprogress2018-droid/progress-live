/* Postępy 2.0 (aplikacja klienta live): jeden ekran zamiast „Postępy” + „Więcej statystyk”.
 * Zakres 30 dni / 90 dni / cały okres, podsumowanie miesiąca, osiągnięcia, cel tygodnia z planu, kalendarz regularności,
 * postęp siłowy, jedna lista rekordów (z szacowanym 1RM tylko do 10 powtórzeń), trendy masy ciała i obwodów, zdjęcia przed / po.
 * Dane wyłącznie z zapisów klienta (bez przykładów). Ładowany po client-simple.js — używa jego pomocników (cs*). */
'use strict';

Object.assign(CS_ICONS,{
  trophy:'<path d="M8 21h8M12 17v4M7 4h10v4a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  scale:'<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 8.5a5 5 0 0 1 8 0l-3 3.5"/>',
  ruler:'<path d="M3 17L17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>',
  image:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
  star:'<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  summary:'<path d="M5 4h14v16H5z"/><path d="M9 9h6M9 13h6M9 17h3"/>'
});

const CPG_RANGES=[['30','30 dni'],['90','90 dni'],['all','Cały okres']];
const CPG_MONTHS=['styczeń','luty','marzec','kwiecień','maj','czerwiec','lipiec','sierpień','wrzesień','październik','listopad','grudzień'];
const CPG_MONTHS_GEN=['stycznia','lutego','marca','kwietnia','maja','czerwca','lipca','sierpnia','września','października','listopada','grudnia'];

/* ── Formaty po polsku ── */
/** Data: „20 listopada” (rok tylko, gdy inny niż bieżący). */
function cpgDate(ymd){
  const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(ymd||''));if(!m)return '';
  const y=+m[1],mo=+m[2]-1,d=+m[3];
  return d+' '+CPG_MONTHS_GEN[mo]+(String(y)!==csToday().slice(0,4)?' '+y:'');
}
/** Krótko do osi wykresu: „20.11”. */
function cpgDateShort(ymd){const m=/^\d{4}-(\d{2})-(\d{2})/.exec(String(ymd||''));return m?(+m[2])+'.'+m[1]:'';}
/** Liczba: przecinek dziesiętny, spacja tysięcy (1 250,5). */
function cpgNum(v,dec){
  const n=typeof v==='number'?v:Number.parseFloat(String(v==null?'':v).replace(',','.'));
  if(!Number.isFinite(n))return '—';
  const r=dec==null?Math.round(n*10)/10:Number(n.toFixed(dec));
  return r.toLocaleString('pl-PL',{maximumFractionDigits:dec==null?1:dec,minimumFractionDigits:0}).replace(/ /g,' ');
}
/** Ciężar w kg z dokładnością do 0,01 (21,25 kg zostaje 21,25 — różnice liczone z tych samych liczb się zgadzają). */
function cpgKg(v){return cpgNum(Math.round((Number(v)||0)*100)/100,2);}
/** Zmiana ze znakiem i prawdziwym minusem: „+2,5”, „−1,6”. */
function cpgSigned(v,dec){return (v>0?'+':v<0?'−':'')+cpgNum(Math.abs(v),dec);}

/* ── 1RM: szacunek tylko dla 1–10 powtórzeń (średnia wzorów Epleya i Brzyckiego); powyżej 10 powt. wzory są zbyt niedokładne. ── */
function estimate1RM(kg,reps){
  const w=Number.parseFloat(String(kg==null?'':kg).replace(',','.')),r=Number.parseFloat(String(reps==null?'':reps).replace(',','.'));
  if(!Number.isFinite(w)||w<=0||!Number.isFinite(r)||r<1)return null;
  if(r===1)return w;
  if(r>10)return null;
  const epley=w*(1+r/30),brzycki=w*36/(37-r);
  return (epley+brzycki)/2;
}
window.estimate1RM=estimate1RM;

/* ── Zakres ── */
function cpgRange(){
  if(window._cpgRange)return window._cpgRange;
  try{const v=sessionStorage.getItem('pl_cs_prog_range');if(v&&CPG_RANGES.some(r=>r[0]===v))return (window._cpgRange=v);}catch(e){}
  return (window._cpgRange='90');
}
function cpgSetRange(v){
  if(!CPG_RANGES.some(r=>r[0]===v))return;
  window._cpgRange=v;try{sessionStorage.setItem('pl_cs_prog_range',v);}catch(e){}
  setClientLiveScreen('progress');
}
function cpgFrom(range){return range==='all'?'':csAddDays(csToday(),-(Number(range)-1));}
function cpgInRange(ymd,from){const d=String(ymd||'').slice(0,10);return !!d&&(!from||d>=from)&&d<=csToday();}

/* ── Dane ── */
function cpgSessions(c){return csDoneSessions(c).slice().sort((a,b)=>String(a.date).localeCompare(String(b.date)));}
function cpgWorkSets(ex){
  const list=typeof exerciseLoggedSets==='function'?exerciseLoggedSets(ex):(Array.isArray(ex&&ex.sets)?ex.sets:[]);
  return (list||[]).filter(x=>x&&x.kind!=='warmup'&&x.done!==false);
}
function cpgSetCount(s){return (s.exercises||[]).filter(e=>e&&!e.skipped).reduce((n,e)=>n+cpgWorkSets(e).length,0);}
function cpgVolume(s){
  if(Number(s.volume)>0)return Number(s.volume);
  return (s.exercises||[]).reduce((t,e)=>{if(e.loadUnit&&e.loadUnit!=='kg')return t;return t+cpgWorkSets(e).reduce((u,x)=>u+csKgNum(x.kg)*csKgNum(x.reps),0);},0);
}
/** Rekordy: najcięższa seria (przy równym ciężarze więcej powtórzeń) każdego ćwiczenia z ciężarem, z całej historii. */
function cpgRecords(c){
  const series=csStrengthSeries(c);
  return Object.keys(series).map(name=>{
    const pts=series[name];let best=pts[0],bestIdx=0;
    pts.forEach((p,i)=>{if(p.kg>best.kg||(p.kg===best.kg&&p.reps>best.reps)){best=p;bestIdx=i;}});
    const beforeMax=pts.slice(0,bestIdx).reduce((m,p)=>Math.max(m,p.kg),0);
    return {name,n:pts.length,best,isNew:bestIdx>0&&best.kg>beforeMax,est:estimate1RM(best.kg,best.reps)};
  }).sort((a,b)=>b.n-a.n||b.best.kg-a.best.kg);
}
function cpgMetricSeries(c,groupId,metricId,from){
  return (window.METRIC_ENTRIES||[]).filter(e=>e&&e.clientId===c.id&&e.groupId===groupId&&e.values&&e.values[metricId]!=null&&e.values[metricId]!==''&&cpgInRange(e.date,from))
    .map(e=>({date:String(e.date).slice(0,10),v:Number.parseFloat(String(e.values[metricId]).replace(',','.'))}))
    .filter(p=>Number.isFinite(p.v)&&p.v>0).sort((a,b)=>a.date.localeCompare(b.date));
}

/* ── Osiągnięcia: krótkie, prawdziwe, z ostatnich 14 dni ── */
function cpgAchievements(c,sessions,records){
  const out=[];const since=csAddDays(csToday(),-13);
  const fresh=records.filter(r=>r.isNew&&r.best.date>=since).sort((a,b)=>b.best.date.localeCompare(a.best.date));
  if(fresh.length)out.push({ico:'trophy',text:`Nowy rekord: ${fresh[0].name} — ${cpgKg(fresh[0].best.kg)} kg × ${fresh[0].best.reps}`,sub:cpgDate(fresh[0].best.date)+(fresh.length>1?` · i ${fresh.length-1} ${csPlural(fresh.length-1,'inny rekord','inne rekordy','innych rekordów')} w ostatnich 2 tygodniach`:'')});
  const days=typeof csDoneDays==='function'?csDoneDays(c):[...new Set(sessions.map(s=>String(s.date).slice(0,10)))];
  const total=days.length;
  const mile=[10,25,50,75,100,150,200,300].filter(m=>total>=m).pop();
  if(mile&&days[mile-1]&&days[mile-1]>=since)out.push({ico:'star',text:`To już ${mile} ${csPlural(mile,'trening','treningi','treningów')} za Tobą!`,sub:'Regularność robi wynik.'});
  const weeks=csWeeksInRow(c);
  if(weeks>=4)out.push({ico:'calendar',text:`${weeks} ${csPlural(weeks,'tydzień','tygodnie','tygodni')} z rzędu z treningiem`,sub:'Najtrudniejsze już za Tobą — nawyk działa.'});
  const plan=typeof capClientPlan==='function'?capClientPlan(c):null;
  const target=csWeekTarget(c,plan),done=csWeekDone(c);
  if(target&&done>=target)out.push({ico:'check',text:'Plan tygodnia wykonany',sub:`${done} z ${target} treningów w tym tygodniu.`});
  return out.slice(0,2);
}

/* ── Podsumowanie miesiąca (bieżący; w pierwszych 5 dniach także poprzedni) ── */
function cpgMonthSummary(c,sessions,ym){
  const list=sessions.filter(s=>String(s.date).slice(0,7)===ym);
  const [y,m]=ym.split('-').map(Number);
  const name=CPG_MONTHS[m-1]+(String(y)!==csToday().slice(0,4)?' '+y:'');
  if(!list.length)return {name,empty:true};
  const sets=list.reduce((n,s)=>n+cpgSetCount(s),0);
  const vol=list.reduce((n,s)=>n+cpgVolume(s),0);
  const mins=list.reduce((n,s)=>n+(parseInt(s.duration,10)||0),0);
  // Największy postęp w miesiącu: różnica najcięższej serii między pierwszym a ostatnim treningiem z tym ćwiczeniem.
  const series=csStrengthSeries(c);let bestGain=null;
  Object.keys(series).forEach(n=>{const pts=series[n].filter(p=>p.date.slice(0,7)===ym);if(pts.length<2)return;const g=pts[pts.length-1].kg-pts[0].kg;if(g>0&&(!bestGain||g>bestGain.g))bestGain={n,g};});
  const days=new Set(list.map(s=>String(s.date).slice(0,10))).size;
  return {name,empty:false,days,sets,vol,mins,bestGain};
}
function cpgSummaryHTML(c,sessions){
  const today=csToday(),ym=today.slice(0,7);
  const months=[ym];
  if(+today.slice(8,10)<=5){const d=new Date(today+'T12:00:00');d.setDate(0);months.push(csYmd(d).slice(0,7));}
  const cards=months.map((k,i)=>{
    const s=cpgMonthSummary(c,sessions,k);
    if(s.empty)return i===0&&months.length===1?`<p class="cpg-sum-line">W tym miesiącu jeszcze bez treningu — pierwszy zacznie podsumowanie.</p>`:'';
    const facts=[`${s.days} ${csPlural(s.days,'trening','treningi','treningów')}`,s.sets?`${s.sets} ${csPlural(s.sets,'seria','serie','serii')}`:'',s.vol>=1000?`${cpgNum(s.vol/1000)} t podniesione`:s.vol>0?`${cpgNum(Math.round(s.vol),0)} kg podniesione`:'',s.mins?`${cpgNum(s.mins,0)} min`:''].filter(Boolean);
    return `<div class="cpg-sum-month"><b>${csEsc(s.name.charAt(0).toUpperCase()+s.name.slice(1))}${i===0?'':' (poprzedni)'}</b>
      <p class="cpg-sum-line">${csEsc(facts.join(' · '))}</p>
      ${s.bestGain?`<p class="cpg-sum-line is-up">Największy postęp: ${csEsc(s.bestGain.n)} ${csEsc(cpgSigned(Math.round(s.bestGain.g*100)/100,2))} kg</p>`:''}</div>`;
  }).join('');
  return `<section class="cpg-card cpg-summary" data-cpg-summary><h2 class="cpg-h">${csIcon('summary',18)}Podsumowanie miesiąca</h2>${cards}${typeof pwOpenBtnHTML==='function'?pwOpenBtnHTML(c):''}</section>`;
}

/* ── Kalendarz regularności: tygodnie w kolumnach, dni (pn–nd) w wierszach ── */
function cpgCalendarHTML(c,sessions,range){
  const weeksN=range==='30'?5:range==='90'?13:Math.min(26,Math.max(13,Math.ceil(((new Date(csToday()+'T12:00:00'))-(new Date((sessions[0]&&sessions[0].date||csToday())+'T12:00:00')))/604800000)+1));
  const done=new Set(sessions.map(s=>String(s.date).slice(0,10)));
  const lastMon=csMonday(csToday()),firstMon=csAddDays(lastMon,-7*(weeksN-1));
  const today=csToday();
  let cells='',count=0,activeWeeks=0;
  for(let w=0;w<weeksN;w++){
    const mon=csAddDays(firstMon,7*w);let wk=0;
    for(let d=0;d<7;d++){
      const day=csAddDays(mon,d),on=done.has(day),fut=day>today;
      if(on){count++;wk++;}
      cells+=`<span class="cpg-cal-d${on?' is-on':''}${fut?' is-fut':''}${day===today?' is-today':''}" style="grid-column:${w+1};grid-row:${d+1}" title="${csEsc(cpgDate(day)+(on?' — trening':''))}"></span>`;
    }
    if(wk)activeWeeks++;
  }
  const label=`Kalendarz regularności: ${count} ${csPlural(count,'dzień','dni','dni')} z treningiem w ${weeksN} ${csPlural(weeksN,'tygodniu','tygodniach','tygodniach')}, ${activeWeeks} ${csPlural(activeWeeks,'tydzień','tygodnie','tygodni')} z co najmniej jednym treningiem.`;
  return `<section class="cpg-card" data-cpg-calendar><h2 class="cpg-h">${csIcon('calendar',18)}Kalendarz treningów</h2>
    <p class="cpg-sub">${activeWeeks} z ${weeksN} ${csPlural(weeksN,'tygodnia','tygodni','tygodni')} z treningiem · ${count} ${csPlural(count,'trening','treningi','treningów')}</p>
    <div class="cpg-cal" role="img" aria-label="${csEsc(label)}" style="grid-template-columns:repeat(${weeksN},minmax(0,1fr))">${cells}</div>
    <div class="cpg-cal-foot" aria-hidden="true"><span>${csEsc(cpgDate(firstMon))}</span><span class="cpg-cal-key"><i class="cpg-cal-d"></i>bez treningu <i class="cpg-cal-d is-on"></i>trening</span></div>
  </section>`;
}

/* ── Wykres linii (siła, masa ciała) ── */
function cpgLineSVG(pts,unit,label,opts){
  opts=opts||{};
  const simple=!!opts.simple;
  const P=pts.slice(-12),W=320,H=simple?110:140,L=simple?14:36,R=14,T=12,B=24;
  const vals=P.map(p=>p.v);let lo=Math.min(...vals),hi=Math.max(...vals);
  if(hi===lo){lo=lo-2;hi=hi+2;}const pad=(hi-lo)*0.15;lo=Math.max(0,lo-pad);hi=hi+pad;
  const x=i=>L+(P.length===1?(W-L-R)/2:i*(W-L-R)/(P.length-1)),y=v=>T+(H-T-B)*(1-(v-lo)/(hi-lo));
  const line=P.map((p,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(p.v).toFixed(1)).join(' ');
  const ticks=simple?[hi,lo].map(v=>`<line x1="${L}" x2="${W-R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="cs-ch-grid"/>`).join('')
    :[hi,(hi+lo)/2,lo].map(v=>`<line x1="${L}" x2="${W-R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="cs-ch-grid"/><text x="${L-6}" y="${(y(v)+4).toFixed(1)}" text-anchor="end" class="cs-ch-ax">${csEsc(cpgNum(v,hi-lo<6?1:0))}</text>`).join('');
  const dots=P.map((p,i)=>simple&&i&&i<P.length-1?'':`<circle cx="${x(i).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="${i===P.length-1?5:3.5}" class="cs-ch-dot${i===P.length-1?' is-last':''}"/>`).join('');
  const lbl=d=>simple?cpgDate(d):cpgDateShort(d);
  const labels=P.map((p,i)=>(i===0||i===P.length-1)?`<text x="${x(i).toFixed(1)}" y="${H-6}" text-anchor="${i===0?'start':'end'}" class="cs-ch-ax">${csEsc(lbl(p.date))}</text>`:'').join('');
  const aria=label+': '+P.map(p=>cpgDate(p.date)+' '+cpgNum(p.v,2)+' '+unit).join(', ');
  return `<svg class="cs-chart${simple?' cpg-chart-simple':''}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${csEsc(aria)}">${ticks}<path d="${line}" class="cs-ch-line"/>${dots}${labels}</svg>`;
}

/* ── Wspólne: rozwijane sekcje i cel klienta ── */
/** Kompaktowa sekcja: tytuł + jedno zdanie, szczegóły po dotknięciu. Stan otwarcia pamiętany do końca sesji. */
function cpgFold(key,title,ico,sub,body,attrs){
  const open=(window._cpgOpen||{})[key];
  return `<details class="cpg-card cpg-fold" data-cpg-fold="${key}"${attrs||''}${open?' open':''} ontoggle="(window._cpgOpen=window._cpgOpen||{})['${key}']=this.open">
    <summary><span class="cpg-fold-ico">${csIcon(ico,20)}</span><span class="cpg-fold-txt"><b>${csEsc(title)}</b>${sub?`<em>${csEsc(sub)}</em>`:''}</span><span class="cs-chev">${csIcon('down',18)}</span></summary>
    <div class="cpg-fold-body">${body}</div></details>`;
}
/** Kierunek zmiany „w stronę celu” dla masy ciała / talii: redukcja −1, budowa masy +1, inne cele 0 (neutralnie). */
function cpgGoalDir(c,kind){
  const g=String(c&&c.goal||'').toLowerCase();
  if(/reduk/.test(g))return -1;
  if(/masa/.test(g))return kind==='waist'?0:1;
  return 0;
}
function cpgDeltaCls(c,kind,d){const dir=cpgGoalDir(c,kind);return dir&&d&&Math.sign(d)===dir?' is-up':'';}
/** Początkujący: poziom z karty klienta, a bez niego mniej niż 20 treningów. */
function cpgBeginner(c){
  const lv=String(c&&c.level||'');
  if(lv)return /pocz/i.test(lv);
  return (typeof csDoneDays==='function'?csDoneDays(c).length:0)<20;
}

/* ── Siła: najważniejszy rzeczywisty postęp + rekordy (szczegóły po dotknięciu) ── */
function cpgSetEx(name){window._cpgEx=name;setClientLiveScreen('progress');}
/** Kandydaci: ćwiczenia z ≥ 2 treningami w 90 dniach (bez tego — z całej historii), z wynikiem postępu. */
function cpgStrengthList(c){
  const series=csStrengthSeries(c);
  // Ostatnie 12 treningów z ćwiczeniem — te same punkty na wykresie i w nagłówku „X → Y kg”.
  const build=from=>Object.keys(series).map(n=>({name:n,pts:series[n].filter(p=>cpgInRange(p.date,from)).slice(-12)})).filter(x=>x.pts.length>=2).map(x=>{
    const a=x.pts[0],z=x.pts[x.pts.length-1];
    const kgPct=a.kg>0?(z.kg-a.kg)/a.kg:0,reps=z.kg===a.kg?z.reps-a.reps:0;
    return {...x,a,z,d:Math.round((z.kg-a.kg)*100)/100,score:kgPct>0?kgPct:reps>0?reps/100:-1};
  });
  let list=build(cpgFrom('90'));if(!list.length)list=build('');
  return list.sort((x,y)=>y.score-x.score||y.pts.length-x.pts.length);
}
function cpgStrengthHTML(c,records){
  const list=cpgStrengthList(c);
  const recs=records||cpgRecords(c);
  if(!list.length)return `<section class="cpg-card cs-strength" data-cs-strength><h2 class="cpg-h">${csIcon('progress',18)}Postęp siłowy</h2><p class="cpg-sub">Po 2 treningach z tym samym ćwiczeniem zobaczysz tu, jak rośnie Twój ciężar.</p>${recs.length?cpgRecordsFold(recs,false):''}</section>`;
  const pick=list.find(x=>x.name===window._cpgEx)||list[0];
  const {a,z,d}=pick;
  const up=d>0||(d===0&&z.reps>a.reps);
  const msg=d>0?`${cpgSigned(d,2)} kg od ${cpgDate(a.date)}`:d===0?(z.reps>a.reps?`+${z.reps-a.reps} powt. przy tym samym ciężarze od ${cpgDate(a.date)}`:z.reps<a.reps?'Ten sam ciężar, mniej powtórzeń — trener dobierze obciążenie':'Ciężar stabilny — dobra baza do kolejnego kroku'):'Lżej niż na początku okresu — trener dobierze ciężar';
  const rec=recs.find(r=>r.name===pick.name);
  const recLine=rec?`<p class="cpg-pr${rec.isNew&&rec.best.date>=csAddDays(csToday(),-13)?' is-new':''}" data-cpg-pr>${csIcon('trophy',16)}<span>${rec.isNew&&rec.best.date>=csAddDays(csToday(),-13)?'Nowy rekord osobisty':'Rekord osobisty'}: <b>${csEsc(cpgKg(rec.best.kg))} kg × ${csEsc(String(rec.best.reps))}</b> · ${csEsc(cpgDate(rec.best.date))}</span></p>`:'';
  return `<section class="cpg-card cs-strength" data-cs-strength>
    <h2 class="cpg-h">${csIcon('progress',18)}${up?'Stajesz się silniejszy':'Postęp siłowy'}</h2>
    <b class="cs-strength-name" data-cpg-strength-name>${csEsc(pick.name)}</b>
    <span class="cpg-big" data-cpg-strength-big>${d===0&&z.reps!==a.reps?`${a.reps} → ${z.reps} powt. <small>(${csEsc(cpgKg(z.kg))} kg)</small>`:`${csEsc(cpgKg(a.kg))} → ${csEsc(cpgKg(z.kg))} kg`}</span>
    <span class="cpg-sub${up?' is-up':''}" data-cs-strength-delta>${csEsc(msg)}</span>
    ${cpgLineSVG(pick.pts.map(p=>({date:p.date,v:p.kg})),'kg','Najcięższa seria w kolejnych treningach',{simple:true})}
    ${recLine}
    ${cpgStrengthMore(list,pick,recs)}
  </section>`;
}
/** „Zobacz postępy i rekordy”: inne ćwiczenia (przełączniki) i rekordy bez szacowanego 1RM. */
function cpgStrengthMore(list,pick,recs){
  const top=list.slice(0,4);
  const chips=top.length>1?`<div class="cpg-sub-h">Ćwiczenie na wykresie</div><div class="cpg-chips" role="group" aria-label="Ćwiczenie na wykresie">${top.map(x=>`<button type="button" class="cpg-chip${x===pick?' is-on':''}" aria-pressed="${x===pick?'true':'false'}" data-cpg-ex="${csEsc(x.name)}">${csEsc(x.name)}</button>`).join('')}</div>`:'';
  return `<details class="cpg-inner" data-cpg-strength-more${window._cpgStrMore?' open':''} ontoggle="window._cpgStrMore=this.open">
    <summary><span>Zobacz postępy i rekordy</span><span class="cs-chev">${csIcon('chevron',18)}</span></summary>
    ${chips}${cpgRecordsHTML(recs)}</details>`;
}
function cpgRecordsFold(recs){return `<details class="cpg-inner" data-cpg-strength-more><summary><span>Twoje rekordy</span><span class="cs-chev">${csIcon('chevron',18)}</span></summary>${cpgRecordsHTML(recs)}</details>`;}

/* ── Rekordy: jedna lista. Szacowany 1RM tylko w szczegółowych statystykach (początkujący: po dotknięciu). ── */
function cpgRecordsHTML(records,opts){
  opts=opts||{};
  const full=!!opts.full,orm=full&&!!opts.orm;
  if(!records.length)return `<div class="cpg-recs-wrap" data-cpg-records><p class="cpg-sub">Po zapisanych seriach z ciężarem pojawią się tu Twoje najlepsze wyniki.</p></div>`;
  const all=full||!!window._cpgAllRecs,shown=all?records:records.slice(0,5);
  return `<div class="cpg-recs-wrap${full?' is-full':''}" ${full?'data-cpg-records-full':'data-cpg-records data-cs-records'}>
    <div class="cpg-sub-h">${full?'Pełna historia rekordów':'Rekordy osobiste'}</div>
    <ul class="cpg-recs">${shown.map(r=>`<li><button type="button" class="cpg-rec" data-cpg-rec="${csEsc(r.name)}">
      <span class="cpg-rec-main"><span class="cpg-rec-name">${csEsc(r.name)}${r.isNew&&r.best.date>=csAddDays(csToday(),-13)?' <em class="cpg-new">nowy</em>':''}</span>
      <span class="cpg-rec-sub">${csEsc(cpgDate(r.best.date))}${orm&&r.est&&r.best.reps>1?' · szac. 1RM ok. '+csEsc(cpgNum(Math.round(r.est*2)/2))+' kg':''}</span></span>
      <b class="cpg-rec-val">${csEsc(cpgKg(r.best.kg))} kg × ${csEsc(String(r.best.reps))}</b></button></li>`).join('')}</ul>
    ${!full&&records.length>5?`<button type="button" class="cs-link cpg-more" data-cpg-allrecs>${all?'Pokaż mniej':'Pokaż wszystkie ('+records.length+')'}</button>`:''}
    ${full&&!orm?`<button type="button" class="cs-link cpg-more" data-cpg-orm>Pokaż szacowany ciężar maksymalny (1RM)</button>`:''}
    ${orm?'<p class="cpg-note">Szacowany 1RM to przybliżenie z serii do 10 powtórzeń — nie testuj go samodzielnie.</p>':''}
  </div>`;
}

/* ── Twoja sylwetka: masa, pomiary i zdjęcia razem; kolory wg celu klienta ── */
function cpgSetPhotoView(v){window._cpgPhotoView=v;setClientLiveScreen('progress');}
/** Wybór okresu do porównania (Przed / Po) — tylko widok. */
function cpgPhPick(which,v){if(which==='a')window._cpgPhA=+v;else window._cpgPhB=+v;window._cpgBodyMore=true;setClientLiveScreen('progress');}
/** Licznik „Zdjęcie k z n” przy przesuwaniu paska zdjęć. */
function cpgPhStripSync(el){
  const n=el.children.length;if(!n)return;
  const k=Math.round(el.scrollLeft/Math.max(1,el.clientWidth*0.86))+1;
  const c=el.parentNode&&el.parentNode.querySelector('[data-cpg-ph-count]');
  if(c)c.textContent='Zdjęcie '+Math.min(n,Math.max(1,k))+' z '+n+(n>1?' · przesuń w bok':'');
}
window.cpgPhPick=cpgPhPick;window.cpgPhStripSync=cpgPhStripSync;
/* Suwak PRZED / PO: przeciąganie w dowolnym miejscu zdjęcia (pointer events — iPhone przesuwa input range tylko za uchwyt).
   Pionowy ruch dalej przewija stronę (touch-action: pan-y). Klawiatura i czytnik używają ukrytego input range. */
(function(){
  let drag=null;
  const setPos=(box,clientX)=>{const r=box.getBoundingClientRect();const v=Math.round(Math.max(0,Math.min(100,(clientX-r.left)/Math.max(1,r.width)*100)));box.style.setProperty('--pos',v+'%');const i=box.querySelector('.cpg-ba-range');if(i)i.value=v;};
  document.addEventListener('pointerdown',e=>{const box=e.target&&e.target.closest&&e.target.closest('[data-cpg-ba]');if(!box||e.button>0)return;drag={box,id:e.pointerId,x:e.clientX,y:e.clientY,on:e.pointerType==='mouse'};if(drag.on)setPos(box,e.clientX);},true);
  document.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;
    if(!drag.on){const dx=Math.abs(e.clientX-drag.x),dy=Math.abs(e.clientY-drag.y);if(dy>10&&dy>dx){drag=null;return;}if(dx>6){drag.on=true;try{drag.box.setPointerCapture(e.pointerId);}catch(err){}}else return;}
    setPos(drag.box,e.clientX);},true);
  const end=e=>{if(drag&&e.pointerId===drag.id){if(!drag.on&&e.type==='pointerup')setPos(drag.box,e.clientX);drag=null;}};
  document.addEventListener('pointerup',end,true);document.addEventListener('pointercancel',()=>{drag=null;},true);
})();
function cpgCircRows(c,from){
  const defs=typeof circMetricDefs==='function'?circMetricDefs():[];
  return (defs.length?defs:[{id:'m1',name:'Klatka'},{id:'m2',name:'Talia'},{id:'m3',name:'Biodra'},{id:'m4',name:'Udo'},{id:'m5',name:'Ramię'}]).map(m=>{
    const pts=cpgMetricSeries(c,'mg2',m.id,from);if(!pts.length)return null;
    const nm=String(m.name||m.id);
    return {id:m.id,name:nm.charAt(0).toUpperCase()+nm.slice(1),pts,last:pts[pts.length-1],d:pts.length>1?Math.round((pts[pts.length-1].v-pts[0].v)*10)/10:null};
  }).filter(Boolean);
}
function cpgBodyHTML(c){
  const bmOn=!(typeof bmFeatureOn==='function'&&!bmFeatureOn(c));
  const ppOn=!(typeof ppFeatureOn==='function'&&!ppFeatureOn(c));
  if(!bmOn&&!ppOn)return '';
  const healthOk=!(typeof privacyHealthAllowed==='function'&&!privacyHealthAllowed(c));
  const head=`<h2 class="cpg-h">${csIcon('ruler',18)}Twoja sylwetka</h2>`;
  if(!healthOk)return `<section class="cpg-card cpg-body" data-cpg-body data-cpg-photos>${head}<p class="cpg-sub">Pomiary i zdjęcia sylwetki wymagają zgody na dane o zdrowiu. Możesz ją włączyć w Profilu (Trener → Profil → Prywatność).</p></section>`;
  const tiles=[];
  let weight=[],circ=[];
  if(bmOn&&csBodyWeightOn()){
    weight=cpgMetricSeries(c,'mg1','m1','');
    if(weight.length){
      const last=weight[weight.length-1],first=weight.length>1?weight[0]:null,d=first?Math.round((last.v-first.v)*10)/10:0;
      tiles.push(`<div class="cpg-tile" data-cpg-weight><span class="cpg-tile-lbl">Masa ciała</span><b class="cpg-tile-val">${csEsc(cpgNum(last.v))} kg</b>
        <span class="cpg-tile-sub${cpgDeltaCls(c,'weight',d)}">${first?(d?csEsc(cpgSigned(d))+' kg od '+csEsc(cpgDateShort(first.date)):'bez zmian od '+csEsc(cpgDateShort(first.date))):csEsc(cpgDate(last.date))}</span></div>`);
    }
  }
  if(bmOn){
    circ=cpgCircRows(c,'');
    const waist=circ.find(r=>/talia|pas/i.test(r.name))||circ[0];
    if(waist)tiles.push(`<div class="cpg-tile" data-cpg-waist><span class="cpg-tile-lbl">${csEsc(waist.name)}</span><b class="cpg-tile-val">${csEsc(cpgNum(waist.last.v))} cm</b>
      <span class="cpg-tile-sub${/talia|pas/i.test(waist.name)?cpgDeltaCls(c,'waist',waist.d):''}">${waist.d==null?csEsc(cpgDate(waist.last.date)):waist.d===0?'bez zmian':csEsc(cpgSigned(waist.d))+' cm od '+csEsc(cpgDateShort(waist.pts[0].date))}</span></div>`);
  }
  const photos=ppOn&&typeof ppListFor==='function'?ppListFor(c.id):[];
  const lastPh=photos.slice().reverse().find(p=>p.photos&&(p.photos.front||p.photos.side||p.photos.back));
  if(ppOn&&lastPh)tiles.push(`<button type="button" class="cpg-tile cpg-tile-photo" data-cpg-photo-open aria-label="Zdjęcia sylwetki — porównanie">${(()=>{const u=lastPh.photos.front||lastPh.photos.side||lastPh.photos.back;return `<img src="${csEsc(u)}" alt="" loading="lazy">`;})()}<span class="cpg-tile-sub">Zdjęcia · ${csEsc(cpgDateShort(lastPh.date))}</span></button>`);
  const goalNote=cpgGoalDir(c,'weight')===0&&weight.length>1?'<p class="cpg-note">Zmiana masy ciała to tylko jedna z informacji — liczą się też siła, obwody i samopoczucie.</p>':'';
  const actions=`<div class="cpg-body-act">${bmOn?`<button type="button" class="cs-btn cs-btn-secondary" data-cpg-measure>${csIcon('ruler',18)}Dodaj pomiar</button>`:''}${ppOn?`<button type="button" class="cs-btn cs-btn-secondary cpg-photo-add" onclick="ppOpenDraft()">${csIcon('camera',18)}Dodaj zdjęcia</button>`:''}</div>`;
  const draft=window._ppDraft&&window._ppDraft.open&&typeof ppBlockHTML==='function'?`<div class="cpg-photo-draft">${ppBlockHTML(c,{live:true})}</div>`:'';
  const measure=window._cpgMeasure&&window._cpgMeasure.open?cpgMeasureFormHTML(c):'';
  const empty=!tiles.some(t=>/data-cpg-(weight|waist)|data-cpg-photo-open/.test(t));
  return `<section class="cpg-card cpg-body" data-cpg-body data-cpg-photos>${head}
    ${empty?'<p class="cpg-sub">Zrób pierwszy pomiar lub zdjęcia — co 4 tygodnie w tym samym świetle i miejscu.</p>':''}
    ${tiles.length?`<div class="cpg-tiles cpg-tiles-${Math.min(3,tiles.length)}">${tiles.join('')}</div>`:''}
    ${goalNote}${actions}${ppOn?'<p class="cpg-note">Zdjęcia i pomiary widzisz tylko Ty i Twój trener.</p>':''}${measure}${draft}
    ${empty?'':cpgBodyMore(c,weight,circ,photos)}
  </section>`;
}
function cpgBodyMore(c,weight,circ,photos){
  let body='';
  if(weight.length>=2){
    const d=Math.round((weight[weight.length-1].v-weight[0].v)*10)/10;
    body+=`<div class="cpg-sub-h">Masa ciała</div><p class="cpg-sub${cpgDeltaCls(c,'weight',d)}">${d?csEsc(cpgSigned(d))+' kg od '+csEsc(cpgDate(weight[0].date)):'Bez zmian od '+csEsc(cpgDate(weight[0].date))}</p>${cpgLineSVG(weight,'kg','Masa ciała')}`;
  }
  if(circ.length){
    const dates=(window.METRIC_ENTRIES||[]).filter(e=>e&&e.clientId===c.id&&e.groupId==='mg2').map(e=>String(e.date).slice(0,10)).sort();
    body+=`<div class="cpg-sub-h" data-cpg-circ>Obwody · ${dates.length>1?'od '+csEsc(cpgDate(dates[0]))+' do '+csEsc(cpgDate(dates[dates.length-1])):'pomiar z '+csEsc(cpgDate(dates[0]))}</div>
      <ul class="cpg-circ">${circ.map(r=>`<li><span>${csEsc(r.name)}</span><b>${csEsc(cpgNum(r.last.v))} cm</b><span class="cpg-delta${/talia|pas/i.test(r.name)?cpgDeltaCls(c,'waist',r.d):''}">${r.d==null?'1 pomiar':r.d===0?'bez zmian':csEsc(cpgSigned(r.d))+' cm'}</span></li>`).join('')}</ul>`;
  }
  const views=[['front','Przód'],['side','Bok'],['back','Tył']];
  const view=views.some(v=>v[0]===window._cpgPhotoView)?window._cpgPhotoView:'front';
  const withView=photos.filter(p=>p.photos&&p.photos[view]);
  const before=withView[0],after=withView[withView.length-1];
  if(photos.length){
    const n=withView.length;
    const ai=Math.max(0,Math.min(n-1,window._cpgPhA==null?0:window._cpgPhA|0));
    let bi=Math.max(0,Math.min(n-1,window._cpgPhB==null?n-1:window._cpgPhB|0));
    if(bi===ai&&n>1)bi=ai===n-1?0:n-1;
    const A=withView[Math.min(ai,bi)],B=withView[Math.max(ai,bi)];
    const dt=p=>csEsc(cpgDate(p.date))+(p.weight?' · '+csEsc(cpgNum(p.weight))+' kg':'');
    const opts=sel=>withView.map((p,i)=>`<option value="${i}"${i===sel?' selected':''}>${csEsc(cpgDate(p.date))}</option>`).join('');
    // 1) Przesuwanie między zdjęciami (natywne przewijanie z przyciąganiem — płynne także na starszych telefonach).
    const strip=n?`<div class="cpg-ph-strip" data-cpg-ph-strip tabindex="0" role="region" aria-label="Zdjęcia sylwetki, ${n} ${n===1?'zestaw':'zestawy'} — przesuń w bok" onscroll="cpgPhStripSync(this)">${withView.map((p,i)=>`<figure class="cpg-ph cpg-ph-slide" data-cpg-ph-slide="${i}"><img src="${csEsc(p.photos[view])}" alt="${csEsc('Zdjęcie z '+cpgDate(p.date))}" loading="lazy"><figcaption><b>${dt(p)}</b></figcaption></figure>`).join('')}</div>
      <p class="cpg-ph-count" data-cpg-ph-count aria-live="polite">${n>1?'Zdjęcie '+n+' z '+n+' · przesuń w bok':'1 zestaw zdjęć'}</p>`:'';
    // 2) Porównanie dwóch okresów suwakiem PRZED / PO (suwak to zwykły input range — działa palcem, myszą i klawiaturą).
    const ba=n>1?`<div class="cpg-sub-h">Porównaj okresy</div>
      <div class="cpg-ba-pick"><label>Przed<select data-cpg-ph-a onchange="cpgPhPick('a',this.value)">${opts(withView.indexOf(A))}</select></label><label>Po<select data-cpg-ph-b onchange="cpgPhPick('b',this.value)">${opts(withView.indexOf(B))}</select></label></div>
      <div class="cpg-ba" data-cpg-ba style="--pos:50%">
        <img class="cpg-ba-img" src="${csEsc(A.photos[view])}" alt="${csEsc('Przed: '+cpgDate(A.date))}" loading="lazy">
        <img class="cpg-ba-img cpg-ba-after" src="${csEsc(B.photos[view])}" alt="${csEsc('Po: '+cpgDate(B.date))}" loading="lazy">
        <span class="cpg-ba-line" aria-hidden="true"></span>
        <span class="cpg-ba-tag is-a" data-cpg-ba-a>PRZED · ${csEsc(cpgDateShort(A.date))}</span><span class="cpg-ba-tag is-b" data-cpg-ba-b>PO · ${csEsc(cpgDateShort(B.date))}</span>
        <input type="range" class="cpg-ba-range" min="0" max="100" value="50" step="1" aria-label="Suwak porównania: w lewo — więcej zdjęcia po, w prawo — więcej zdjęcia przed" oninput="this.parentNode.style.setProperty('--pos',this.value+'%')">
      </div>
      <p class="cpg-note">${dt(A)} → ${dt(B)}. Przesuń suwak, aby porównać.</p>`
      :'<p class="cpg-sub">Do porównania potrzebne są co najmniej 2 zestawy zdjęć z tym ujęciem.</p>';
    body+=`<div class="cpg-sub-h">Zdjęcia sylwetki</div>
      <div class="cpg-chips" role="group" aria-label="Ujęcie">${views.map(v=>`<button type="button" class="cpg-chip${v[0]===view?' is-on':''}" aria-pressed="${v[0]===view?'true':'false'}" onclick="cpgSetPhotoView('${v[0]}')">${v[1]}</button>`).join('')}</div>
      ${strip}${ba}
`;
  }
  if(!body)return '';
  return `<details class="cpg-inner" data-cpg-body-more${window._cpgBodyMore?' open':''} ontoggle="window._cpgBodyMore=this.open"><summary><span>Pomiary i porównania</span><span class="cs-chev">${csIcon('chevron',18)}</span></summary>${body}</details>`;
}

/* ── Szybki pomiar od klienta (metricEntries, source:'client' — reguły na to pozwalają) ── */
function cpgMeasureFields(){
  const out=[];
  if(csBodyWeightOn())out.push({g:'mg1',id:'m1',name:'Masa ciała',unit:'kg'});
  const defs=typeof circMetricDefs==='function'?circMetricDefs():[];
  const pick=(defs.length?defs:[{id:'m2',name:'talia'},{id:'m3',name:'biodra'},{id:'m1',name:'klatka'}]).filter(m=>/talia|biodr|klatk|pas|ramię \(lewe\)|ramię$|udo \(lewe\)|udo$/i.test(String(m.name||''))).slice(0,5);
  pick.forEach(m=>{const nm=String(m.name||m.id);out.push({g:'mg2',id:m.id,name:nm.charAt(0).toUpperCase()+nm.slice(1),unit:'cm'});});
  return out;
}
function cpgMeasureFormHTML(c){
  const st=window._cpgMeasure||{};
  const f=cpgMeasureFields();
  return `<form class="cpg-measure" data-cpg-measure-form onsubmit="event.preventDefault();cpgMeasureSave()">
    <p class="cpg-sub">Wpisz to, co zmierzyłeś dziś — puste pola pomijamy. Najlepiej rano, przed jedzeniem.</p>
    <div class="cpg-measure-grid">${f.map(x=>`<label><span>${csEsc(x.name)} (${x.unit})</span><input type="text" inputmode="decimal" class="form-input" data-cpg-mf="${x.g}:${x.id}" value="${csEsc((st.values||{})[x.g+':'+x.id]||'')}" aria-label="${csEsc(x.name)} w ${x.unit}"></label>`).join('')}</div>
    ${st.error?`<p class="cpg-err" role="alert">${csEsc(st.error)}</p>`:''}
    <div class="cpg-measure-act"><button type="button" class="cs-btn cs-btn-secondary" data-cpg-measure-cancel>Anuluj</button><button type="submit" class="cs-btn cs-btn-primary"${st.saving?' disabled':''}>${st.saving?'Zapisuję…':'Zapisz pomiar'}</button></div>
  </form>`;
}
async function cpgMeasureSave(){
  const st=window._cpgMeasure;if(!st||st.saving)return;
  const vals={};st.values={};
  document.querySelectorAll('[data-cpg-mf]').forEach(el=>{const raw=String(el.value||'').trim();st.values[el.dataset.cpgMf]=raw;if(!raw)return;
    const n=Number.parseFloat(raw.replace(',','.'));const [g,id]=el.dataset.cpgMf.split(':');
    if(!Number.isFinite(n)||n<=0||n>(g==='mg1'?400:300)){st.error='Sprawdź wartość: '+raw;return;}
    (vals[g]=vals[g]||{})[id]=Math.round(n*10)/10;});
  if(st.error&&!Object.keys(vals).length){setClientLiveScreen('progress');return;}
  if(!Object.keys(vals).length){st.error='Wpisz co najmniej jedną wartość.';setClientLiveScreen('progress');return;}
  st.error='';st.saving=true;setClientLiveScreen('progress');
  const today=csToday(),now=new Date().toISOString();
  const entries=Object.keys(vals).map(g=>{
    const base={id:'me_c_'+g+'_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),clientId:window._clientId,groupId:g,date:today,values:vals[g],source:'client',createdAt:now};
    return typeof withTrainer==='function'?withTrainer(base):base;
  });
  let ok=true;
  try{
    if(window._clientAppMode&&typeof clientConfirmWrite==='function'&&typeof captureClientTenantSession==='function'){
      const session=captureClientTenantSession();
      for(const e of entries){const saved=await clientConfirmWrite('metricEntries',e,session);if(!saved){ok=false;break;}}
    }else if(!window._clientAppMode){ok=false;st.error='To podgląd trenera — pomiar wpisuje klient w swojej aplikacji.';}
  }catch(e){ok=false;}
  st.saving=false;
  if(!ok){if(!st.error)st.error='Nie udało się zapisać. Sprawdź połączenie i spróbuj ponownie.';setClientLiveScreen('progress');return;}
  window.METRIC_ENTRIES=window.METRIC_ENTRIES||[];entries.forEach(e=>{if(!window.METRIC_ENTRIES.some(x=>x.id===e.id))window.METRIC_ENTRIES.push(e);});
  window._cpgMeasure=null;window._cpgBodyMore=true;
  if(typeof notify==='function')notify('Zapisano pomiar — trener też go zobaczy');
  setClientLiveScreen('progress');
}

/* ── Historia i dodatkowe dane (zwinięte) ── */
function cpgHistoryHTML(sessions){
  const list=sessions.slice().reverse().slice(0,20);
  if(!list.length)return `<p class="cpg-sub">Brak zapisanych treningów. Po skończonym treningu pojawi się tutaj.</p>`;
  return `<ul class="cpg-hist">${list.map(s=>{const sets=cpgSetCount(s);const n=(s.exercises||[]).filter(e=>!e.skipped).length;
    return `<li><button type="button" class="cpg-hist-row" data-act="session-open" data-session-id="${csEsc(s.id)}">
      <span class="cpg-rec-main"><span class="cpg-rec-name">${csEsc(s.type||s.title||'Trening')}</span>
      <span class="cpg-rec-sub">${csEsc(cpgDate(s.date))}${s.duration?' · '+csEsc(cpgNum(s.duration,0))+' min':''}${n?' · '+n+' '+csPlural(n,'ćwiczenie','ćwiczenia','ćwiczeń'):''}${sets?' · '+sets+' '+csPlural(sets,'seria','serie','serii'):''}</span></span>
      <span class="cs-row-chev">${csIcon('chevron',18)}</span></button></li>`;}).join('')}</ul>`;
}
/** Zadania domowe (trening w domu): data, czas, RPE — osobno od treningów z planu. */
function cpgHomeworkHTML(c){
  const list=(window.SE||[]).filter(s=>s&&s.clientId===c.id&&s.source==='homework'&&s.date).sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,8);
  if(!list.length)return '';
  return `<div class="cpg-sub-h">Zadania domowe</div><ul class="cpg-hist">${list.map(s=>`<li><div class="cpg-hist-row is-static"><span class="cpg-rec-main"><span class="cpg-rec-name">${csEsc(s.type||s.title||'Zadanie domowe')}</span>
    <span class="cpg-rec-sub">${csEsc(cpgDate(s.date))}${s.duration?' · '+csEsc(cpgNum(s.duration,0))+' min':''}${s.rpe?' · RPE '+csEsc(String(s.rpe)):''}</span></span></div></li>`).join('')}</ul>`;
}
function cpgWeeklyKgHTML(sessions){
  const weeks=[];const mon=csMonday(csToday());
  for(let i=7;i>=0;i--){const m=csAddDays(mon,-7*i),e=csAddDays(m,6);weeks.push({l:cpgDateShort(m),v:Math.round(sessions.filter(s=>s.date>=m&&s.date<=e).reduce((t,s)=>t+cpgVolume(s),0))});}
  const max=Math.max(1,...weeks.map(w=>w.v));
  if(!weeks.some(w=>w.v))return '';
  return `<div class="cpg-sub-h">Kilogramy w tygodniu (ostatnie 8 tygodni)</div>
    <div class="cpg-bars" role="img" aria-label="${csEsc('Kilogramy w tygodniu: '+weeks.map(w=>'od '+w.l+' '+cpgNum(w.v,0)+' kg').join(', '))}">${weeks.map(w=>`<span class="cpg-bar"><i style="height:${Math.round(w.v/max*100)}%"></i><em>${csEsc(w.l)}</em></span>`).join('')}</div>`;
}

/* ── Ekran (Progress Clean): regularność → siła → sylwetka → kompaktowe sekcje ── */
function cpgStatsHTML(c,sessions,records){
  const range=cpgRange(),from=cpgFrom(range);
  const inR=sessions.filter(s=>cpgInRange(s.date,from));
  const days=(typeof csDoneDays==='function'?csDoneDays(c):[...new Set(sessions.map(s=>String(s.date).slice(0,10)))]).filter(d=>cpgInRange(d,from)).length;
  const vol=inR.reduce((t,s)=>t+cpgVolume(s),0);
  const weeks=csWeeksInRow(c);
  const rangeLbl=(CPG_RANGES.find(r=>r[0]===range)||CPG_RANGES[1])[1];
  const beg=cpgBeginner(c),showOrm=!beg||window._cpgOrm;
  return `<div class="cpg-range" role="group" aria-label="Okres">${CPG_RANGES.map(r=>`<button type="button" class="cpg-chip${r[0]===range?' is-on':''}" aria-pressed="${r[0]===range?'true':'false'}" data-cpg-range="${r[0]}">${r[1]}</button>`).join('')}</div>
    <div class="cpg-kpis" data-cpg-kpis>
      <section class="cs-stat cpg-kpi"><span class="cs-stat-label">Treningi · ${csEsc(rangeLbl.toLowerCase())}</span><span class="cs-stat-value">${days}</span></section>
      <section class="cs-stat cpg-kpi"><span class="cs-stat-label">Tygodnie z rzędu</span><span class="cs-stat-value">${weeks}</span></section>
      <section class="cs-stat cpg-kpi"><span class="cs-stat-label">Tonaż</span><span class="cs-stat-value">${vol>=1000?csEsc(cpgNum(vol/1000))+' t':csEsc(cpgNum(Math.round(vol),0))+' kg'}</span></section>
      <section class="cs-stat cpg-kpi"><span class="cs-stat-label">Serie robocze</span><span class="cs-stat-value">${inR.reduce((n,s)=>n+cpgSetCount(s),0)}</span></section>
    </div>
    ${records.length?cpgRecordsHTML(records,{full:true,orm:showOrm}):''}
    ${cpgCalendarHTML(c,sessions,range)}
    ${cpgWeeklyKgHTML(sessions)}
    <div class="cpg-sub-h">Historia treningów</div>
    ${cpgHistoryHTML(sessions)}
    ${cpgHomeworkHTML(c)}`;
}
function cpgProgressHTML(c){
  const sessions=cpgSessions(c);
  const records=cpgRecords(c);
  // Podsumowanie miesiąca — w zwiniętej sekcji jedno zdanie.
  const ms=cpgMonthSummary(c,sessions,csToday().slice(0,7));
  const monthSub=ms.empty?'W tym miesiącu jeszcze bez treningu':`${ms.days} ${csPlural(ms.days,'trening','treningi','treningów')}${ms.sets?' · '+ms.sets+' '+csPlural(ms.sets,'seria','serie','serii'):''}`;
  // Osiągnięcia i odznaki — świeże osiągnięcia i nagroda od trenera zostają widoczne w opisie sekcji.
  const ach=cpgAchievements(c,sessions,records);
  const badges=typeof pjBadges==='function'?pjBadges(c):[];
  const earned=badges.filter(b=>b.earned).length,prize=badges.find(b=>b.earned&&b.prize&&!b.givenAt);
  const achSub=prize?`Nagroda od trenera czeka: ${prize.prize}`:badges.length?`${earned} z ${badges.length} odznak${ach.length?' · '+ach[0].text:''}`:(ach[0]?ach[0].text:'');
  const achBody=`${ach.length?`<div class="cpg-ach" data-cpg-ach>${ach.map(a=>`<div class="cpg-ach-item"><span class="cpg-ach-ico">${csIcon(a.ico,18)}</span><span><b>${csEsc(a.text)}</b>${a.sub?`<em>${csEsc(a.sub)}</em>`:''}</span></div>`).join('')}</div>`:''}${typeof pjBadgesHTML==='function'?pjBadgesHTML(c):''}`;
  const statsOpen=!!(window._cpgMoreOpen||window._csProgressFull);
  return `<div class="cs-screen cpg cpg-clean"><h1 class="cs-h1 cs-h1-page">Postępy</h1>
    ${typeof ptCardHTML==='function'?ptCardHTML(c):''}
    ${cpgStrengthHTML(c,records)}
    ${cpgBodyHTML(c)}
    <div class="cpg-folds">
      ${cpgFold('month','Podsumowanie miesiąca','calendar',monthSub,cpgSummaryHTML(c,sessions).replace(/^<section[^>]*>|<\/section>$/g,'').replace(/<h2 class="cpg-h">[\s\S]*?<\/h2>/,''),' data-cpg-summary')}
      ${(ach.length||badges.length)?cpgFold('ach','Twoje osiągnięcia','trophy',achSub,achBody,prize?' data-cpg-prize':''):''}
      <details class="cpg-card cpg-fold cpg-more-data" data-cpg-more${statsOpen?' open':''} ontoggle="window._cpgMoreOpen=this.open">
        <summary><span class="cpg-fold-ico">${csIcon('summary',20)}</span><span class="cpg-fold-txt"><b>Historia i szczegółowe statystyki</b><em>Tonaż, serie, 1RM, kalendarz i wszystkie treningi</em></span><span class="cs-chev">${csIcon('down',18)}</span></summary>
        <div class="cpg-fold-body">${cpgStatsHTML(c,sessions,records)}</div>
      </details>
    </div>
  </div>`;
}
window.cpgProgressHTML=cpgProgressHTML;window.cpgSetRange=cpgSetRange;window.cpgSetEx=cpgSetEx;window.cpgSetPhotoView=cpgSetPhotoView;
window.cpgDate=cpgDate;window.cpgNum=cpgNum;window.cpgKg=cpgKg;window.cpgRecords=cpgRecords;window.cpgAchievements=cpgAchievements;window.cpgMonthSummary=cpgMonthSummary;
window.cpgStrengthList=cpgStrengthList;window.cpgGoalDir=cpgGoalDir;window.cpgBeginner=cpgBeginner;window.cpgMeasureSave=cpgMeasureSave;

/* Kliknięcia przez data-* (nazwy ćwiczeń z bazy nie trafiają do onclick). */
document.addEventListener('click',e=>{
  const t=e.target&&e.target.closest?e.target.closest('[data-cpg-range],[data-cpg-ex],[data-cpg-rec],[data-cpg-allrecs],[data-cpg-orm],[data-cpg-measure],[data-cpg-measure-cancel],[data-cpg-photo-open]'):null;
  if(!t||!t.closest('.cpg'))return;
  if(t.hasAttribute('data-cpg-range'))cpgSetRange(t.getAttribute('data-cpg-range'));
  else if(t.hasAttribute('data-cpg-ex'))cpgSetEx(t.getAttribute('data-cpg-ex'));
  else if(t.hasAttribute('data-cpg-allrecs')){window._cpgAllRecs=!window._cpgAllRecs;setClientLiveScreen('progress');}
  else if(t.hasAttribute('data-cpg-orm')){window._cpgOrm=true;setClientLiveScreen('progress');}
  else if(t.hasAttribute('data-cpg-measure')){window._cpgMeasure={open:true,values:{}};setClientLiveScreen('progress');const f=document.querySelector('[data-cpg-mf]');if(f)f.focus();}
  else if(t.hasAttribute('data-cpg-measure-cancel')){window._cpgMeasure=null;setClientLiveScreen('progress');}
  else if(t.hasAttribute('data-cpg-photo-open')){window._cpgBodyMore=true;setClientLiveScreen('progress');const m=document.querySelector('[data-cpg-body-more]');if(m&&m.scrollIntoView)m.scrollIntoView({block:'start'});}
  else if(t.hasAttribute('data-cpg-rec')&&typeof clientOpenExercise==='function')clientOpenExercise(t.getAttribute('data-cpg-rec'));
});
