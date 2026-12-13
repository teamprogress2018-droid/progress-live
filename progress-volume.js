/* Progress Strength AI — etap 6: objętość tygodniowa (karta klienta → Trening → „Progres ćwiczeń — decyzje”).
 *
 * Liczy SERIE ROBOCZE na partię (bez serii rozgrzewkowych) z zakończonych treningów (isLoggedWorkout) w tygodniach pn–nd:
 * ten tydzień + 3 poprzednie, serie zaplanowane na tydzień z aktywnego planu, liczbę dni z daną partią (częstotliwość)
 * i tonaż tylko jako wskaźnik pomocniczy. Partia = exBodyPart (praca BEZPOŚREDNIA; pośrednia nie jest wliczana).
 * Zakresy ustawia trener dla klienta (client.volumeRanges = {partia:{min,max}}) — aplikacja nie ma uniwersalnych liczb,
 * bez zakresu pokazuje same liczby bez oceny. Niczego nie zmienia w planie.
 */
(function(){
  'use strict';
  const DAY=864e5;
  const esc=s=>typeof escHtml==='function'?escHtml(s):String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const num=v=>{const x=parseFloat(String(v==null?'':v).replace(',','.'));return Number.isFinite(x)?x:null;};
  const ALL_PARTS=()=>{try{if(typeof EX_BODY_PARTS!=='undefined'&&Array.isArray(EX_BODY_PARTS))return EX_BODY_PARTS;}catch(e){}return Array.isArray(window.EX_BODY_PARTS)?window.EX_BODY_PARTS:[];};
  const PARTS=()=>ALL_PARTS().filter(p=>!['kondycja','mobilnosc','inne'].includes(p.id));
  const partLabel=id=>{const p=ALL_PARTS().find(x=>x.id===id);return p?p.label:id;};

  function partOf(name){
    try{
      const lib=typeof libExerciseByName==='function'?libExerciseByName(name):null;
      return typeof exBodyPart==='function'?exBodyPart(lib&&lib.name===name?lib:{...(lib||{}),name}):'inne';
    }catch(e){return 'inne';}
  }
  /** Poniedziałek tygodnia (YYYY-MM-DD) dla daty. */
  function weekStart(ymd){
    const d=new Date(String(ymd).slice(0,10)+'T12:00:00');if(isNaN(d))return '';
    const k=(d.getDay()+6)%7;d.setDate(d.getDate()-k);
    return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  }
  function shiftWeek(ws,n){const d=new Date(ws+'T12:00:00');d.setDate(d.getDate()+7*n);return weekStart(d.toISOString().slice(0,10)||ws);}

  /** Serie wykonane: {weekStart:{part:{sets,days:Set,tonnage}}} dla klienta. */
  function volumeDone(clientId,opts){
    const out={};
    const logged=typeof isLoggedWorkout==='function'?isLoggedWorkout:(s=>s&&s.status!=='in_progress');
    ((opts&&opts.sessions)||window.SE||[]).forEach(s=>{
      if(!s||s.clientId!==clientId||!logged(s)||s.source==='homework')return;
      const ws=weekStart(s.date);if(!ws)return;
      (s.exercises||[]).forEach(e=>{
        if(!e||e.skipped)return;
        const work=(e.sets||[]).filter(x=>x&&(x.kind||'work')!=='warmup'&&(x.done!==false)&&(num(x.reps)!=null||num(x.kg)!=null));
        if(!work.length)return;
        const part=partOf(e.name||'');
        const w=out[ws]||(out[ws]={});const p=w[part]||(w[part]={sets:0,days:new Set(),tonnage:0});
        p.sets+=work.length;p.days.add(String(s.date).slice(0,10));
        work.forEach(x=>{const kg=num(x.kg),r=num(x.reps);if(kg>0&&r>0)p.tonnage+=kg*r;});
      });
    });
    return out;
  }
  /** Serie zaplanowane na tydzień (każdy dzień planu raz w tygodniu) z aktywnego planu. */
  function volumePlanned(clientId){
    const plan=typeof latestClientPlan==='function'?latestClientPlan(clientId):null;
    const out={};if(!plan)return {plan:null,parts:out};
    const wIdx=typeof planPeriodWeekIndex==='function'?(()=>{try{return planPeriodWeekIndex(clientId,plan);}catch(e){return 0;}})():0;
    (plan.days||[]).forEach(day=>((day&&day.exercises)||[]).forEach(raw=>{
      let p=null;
      try{p=raw&&typeof raw==='object'&&typeof exerciseForPlanWeek==='function'?exerciseForPlanWeek(raw,plan,wIdx):(typeof parsePlanExercise==='function'?parsePlanExercise(raw):raw);}catch(e){p=null;}
      if(!p||!p.name)return;
      const sets=num(p.sets);if(!(sets>0))return;
      const part=partOf(p.name);
      out[part]=(out[part]||0)+sets;
    }));
    return {plan,parts:out};
  }
  /** Zakres trenera dla partii (bez zakresu = null — bez oceny). */
  function volumeRange(client,part){
    const r=client&&client.volumeRanges&&client.volumeRanges[part];
    const mn=num(r&&r.min),mx=num(r&&r.max);
    if(mn==null&&mx==null)return null;
    if(mn!=null&&mx!=null&&mn>mx)return null;
    return {min:mn,max:mx};
  }
  function volumeStatus(sets,range){
    if(!range)return '';
    if(range.min!=null&&sets<range.min)return 'below';
    if(range.max!=null&&sets>range.max)return 'above';
    return 'ok';
  }
  /** Wiersze tabeli: część planu albo z treningów; nowa partia > 1,5× średniej z 3 poprzednich tygodni = „nagły wzrost”. */
  function volumeRows(clientId,opts){
    const client=(window.CL||[]).find(c=>c&&c.id===clientId)||null;
    const today=(opts&&opts.today)||(()=>{const d=new Date(window.PS_NOW||Date.now());return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');})();
    const cur=weekStart(today),prev=[1,2,3].map(n=>shiftWeek(cur,-n));
    const done=volumeDone(clientId,opts),planned=volumePlanned(clientId);
    const ids=new Set(Object.keys(planned.parts));[cur].concat(prev).forEach(w=>Object.keys(done[w]||{}).forEach(k=>ids.add(k)));
    const order=PARTS().map(p=>p.id);
    return [...ids].filter(id=>order.includes(id)).sort((a,b)=>order.indexOf(a)-order.indexOf(b)).map(id=>{
      const c=(done[cur]||{})[id]||{sets:0,days:new Set(),tonnage:0};
      const hist=prev.map(w=>((done[w]||{})[id]||{sets:0}).sets);
      const histAvg=hist.reduce((a,v)=>a+v,0)/hist.length;
      const lastWeek=hist[0];
      const range=volumeRange(client,id);
      // Nagły wzrost: ostatni pełny tydzień > 1,5× średniej z dwóch wcześniejszych (oba z treningami — bez punktu odniesienia nie oceniamy).
      const base=(hist[1]+hist[2])/2;
      const spike=hist[1]>0&&hist[2]>0&&lastWeek>1.5*base;
      return {part:id,label:partLabel(id),planned:planned.parts[id]||0,sets:c.sets,days:c.days.size,tonnage:Math.round(c.tonnage),
        last:lastWeek,hist,histAvg:Math.round(histAvg*10)/10,range,status:volumeStatus(lastWeek,range),spike};
    });
  }

  function volumeHTML(clientId,opts){
    const client=(window.CL||[]).find(c=>c&&c.id===clientId)||null;
    const rows=volumeRows(clientId,opts);
    const editing=window._pvEdit===clientId;
    if(!rows.length&&!editing)return '';
    const ST={below:'poniżej zakresu',above:'powyżej zakresu',ok:'w zakresie'};
    const rng=r=>r?((r.min!=null?r.min:'—')+'–'+(r.max!=null?r.max:'—')):'';
    const body=rows.map(r=>`<tr data-pv-part="${esc(r.part)}">
        <th scope="row">${esc(r.label)}</th><td>${r.planned||'—'}</td><td><b>${r.sets}</b>${r.days?` <span class="pv-sub">(${r.days} ${r.days===1?'dzień':'dni'})</span>`:''}</td>
        <td>${r.hist.slice().reverse().join(' → ')}</td>
        <td>${editing?`<input type="number" min="0" max="60" step="1" data-pv-min="${esc(r.part)}" value="${r.range&&r.range.min!=null?r.range.min:''}" aria-label="Minimum serii ${esc(r.label)}"> – <input type="number" min="0" max="60" step="1" data-pv-max="${esc(r.part)}" value="${r.range&&r.range.max!=null?r.range.max:''}" aria-label="Maksimum serii ${esc(r.label)}">`:(r.range?esc(rng(r.range)):'<span class="pv-sub">nie ustawiono</span>')}</td>
        <td>${r.status?`<span class="pv-st is-${r.status}" data-pv-status="${r.status}">${ST[r.status]}</span>`:''}${r.spike?` <span class="pv-st is-spike" data-pv-spike>nagły wzrost</span>`:''}</td></tr>`).join('');
    const tonnage=rows.reduce((a,r)=>a+r.tonnage,0);
    return `<details class="cp-pv" data-pv-panel${window._pvOpen===clientId||editing?' open':''}>
      <summary>Objętość tygodniowa (serie robocze na partię)</summary>
      <div class="pv-scroll"><table class="pv-table">
        <thead><tr><th scope="col">Partia</th><th scope="col">Plan / tydz.</th><th scope="col">Ten tydzień</th><th scope="col">3 poprz. tyg.</th><th scope="col">Twój zakres</th><th scope="col">Ostatni pełny tydzień</th></tr></thead>
        <tbody>${body}</tbody></table></div>
      <p class="pv-sub">Ocena „w zakresie” dotyczy ostatniego pełnego tygodnia. Liczone są serie robocze bez rozgrzewki, tylko praca bezpośrednia (ćwiczenie przypisane do partii); praca pośrednia nie jest wliczana. Tonaż w tym tygodniu: ${tonnage.toLocaleString('pl')} kg — tylko pomocniczo, nie jest miarą bodźca. Aplikacja nie ma jednej liczby serii dla wszystkich — zakresy ustawiasz Ty.</p>
      ${editing?`<button type="button" class="btn btn-primary btn-sm" data-act="pv-save" data-act-stop-prop data-cid="${esc(clientId)}">Zapisz zakresy</button> <button type="button" class="btn btn-ghost btn-sm" data-act="pv-cancel" data-act-stop-prop>Anuluj</button>`
        :`<button type="button" class="btn btn-ghost btn-sm" data-act="pv-edit" data-act-stop-prop data-cid="${esc(clientId)}">${client&&client.volumeRanges&&Object.keys(client.volumeRanges).length?'Zmień zakresy':'Ustaw zakresy serii'}</button>`}
    </details>`;
  }

  function rerender(cid){
    const panel=document.querySelector('.cp-pd-panel');
    if(panel&&typeof window.cpProgressDecisionsHtml==='function'){const t=document.createElement('div');t.innerHTML=window.cpProgressDecisionsHtml(cid);if(t.firstElementChild)panel.replaceWith(t.firstElementChild);}
  }
  async function volumeSave(cid){
    const c=(window.CL||[]).find(x=>x&&x.id===cid);if(!c)return;
    const next={};let bad='';
    document.querySelectorAll('[data-pv-min]').forEach(inp=>{
      const part=inp.getAttribute('data-pv-min');const mx=document.querySelector(`[data-pv-max="${part}"]`);
      const a=num(inp.value),b=num(mx&&mx.value);
      if(a==null&&b==null)return;
      if((a!=null&&(a<0||a>60))||(b!=null&&(b<0||b>60))||(a!=null&&b!=null&&a>b)){bad=partLabel(part);return;}
      next[part]={...(a!=null?{min:Math.round(a)}:{}),...(b!=null?{max:Math.round(b)}:{})};
    });
    if(bad){if(typeof notify==='function')notify('Sprawdź zakres: '+bad+' (0–60, minimum ≤ maksimum)');return;}
    const prev=c.volumeRanges;c.volumeRanges=next;
    let ok=false;try{ok=typeof persistById==='function'?!!(await persistById('clients',c)):false;}catch(e){ok=false;}
    if(!ok){c.volumeRanges=prev;if(typeof notify==='function')notify('Nie udało się zapisać — sprawdź połączenie');return;}
    window._pvEdit=null;window._pvOpen=cid;if(typeof notify==='function')notify('Zapisano zakresy serii');rerender(cid);
  }
  if(typeof uiAction==='function'){
    uiAction('pv-edit',d=>{window._pvEdit=d.cid;window._pvOpen=d.cid;rerender(d.cid);});
    uiAction('pv-cancel',(d,el)=>{const cid=window._pvEdit;window._pvEdit=null;if(cid)rerender(cid);});
    uiAction('pv-save',d=>{volumeSave(d.cid);});
  }
  Object.assign(window,{progressVolumeHTML:volumeHTML,progressVolumeRows:volumeRows,progressVolumeDone:volumeDone,progressVolumePlanned:volumePlanned,progressVolumeWeekStart:weekStart});
})();
