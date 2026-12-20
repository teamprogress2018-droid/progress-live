/* Progress Strength AI 1.0 — etap 2: bezpieczniki i reguły trenera NAD istniejącym silnikiem progresji (7B recommendExerciseProgress).
 *
 * Silnik 7B (01-core.js) zostaje bez zmian (jest „zamrożony” testami). Ta warstwa:
 *  - S1  zgłoszony ból przy ćwiczeniu → KONSULTACJA (ból ma pierwszeństwo przed każdą rekomendacją progresji),
 *  - S2  ostatni trening przy słabym samopoczuciu (check-in „warto porozmawiać”) → nie dokładamy ciężaru,
 *  - S3  ostatni trening z tym ćwiczeniem niepełny (mniej serii niż w planie / pominięte) → nie dokładamy ciężaru,
 *  - S4  górny zakres powtórzeń osiągnięty w zbyt małej liczbie kolejnych treningów (reguła trenera),
 *  - S10 RIR w ostatnim treningu to cel z planu (aplikacja klienta, rirReported:false), nie odpowiedź klienta → OBSERWUJ.
 *  - S5  dostępny skok ciężaru za duży względem obecnego (np. +2,5 kg przy 10 kg = 25%) → najpierw powtórzenia,
 *  - S6  wymagany przez trenera zapas RIR większy niż w ostatnim treningu → nie dokładamy ciężaru,
 *  - S8  ćwiczenie bez ciężaru (masa ciała) → zamiast „dodaj ciężar” powtórzenia albo trudniejszy wariant od trenera,
 *  - S9  ostatnio ocena „bardzo ciężko” (prosta ocena wysiłku, etap 3) → nie dokładamy ciężaru,
 *  Podpowiedź (bez zmiany akcji): 2× z rzędu „za lekko” w górnym zakresie bez RIR → facts.effortHint dla trenera.
 *  - S7  ostatni trening tego ćwiczenia ponad 4 tygodnie temu (powrót po przerwie) → najpierw ten sam albo lżejszy ciężar.
 * Reguły trenera mogą TYLKO zaostrzyć decyzję silnika (nigdy nie zamieniają „utrzymaj” na „dodaj ciężar”).
 * Żadnych zmian w planie ani w historii — to wyłącznie rekomendacja dla trenera.
 */
(function(){
  'use strict';
  const DAY=864e5;
  /** Profile reguł (edytowalne zestawy, nie plany). standard = dotychczasowe działanie silnika bez dodatkowych warunków. */
  const PROGRESS_RULE_PROFILES={
    standard:{label:'Standard (jak dotąd)',sessionsAtTop:1,targetRir:2,maxStepPct:null},
    poczatkujacy:{label:'Początkujący',sessionsAtTop:2,targetRir:2,maxStepPct:10},
    silna:{label:'Silna od Podstaw',sessionsAtTop:2,targetRir:2,maxStepPct:10},
    mens_physique:{label:"Men's Physique",sessionsAtTop:1,targetRir:2,maxStepPct:5}
  };
  const WHY={
    S1:'Klient zgłosił ból przy tym ćwiczeniu — porozmawiaj z nim, zanim zmienisz obciążenie.',
    S2:'Ostatni trening przy słabym samopoczuciu — ten wynik nie jest podstawą do dokładania.',
    S3:'Ostatni trening z tym ćwiczeniem był niepełny — najpierw pełny trening na tym ciężarze.',
    S4:'Górny zakres osiągnięty {run} z {need} wymaganych treningów z rzędu.',
    S5:'Skok +{step} kg to {pct}% obecnego ciężaru (limit {max}%) — najpierw 1–2 powtórzenia ponad zakres albo mniejszy skok.',
    S10:'Zapas powtórzeń w ostatnim treningu to cel z planu — klient go nie podał, więc nie dokładam ciężaru. Możesz włączyć „Pytaj o zapas po ostatniej serii”.',
    S5x:'Górny zakres {run} treningi z rzędu, a mniejszego skoku nie ma: najmniejszy możliwy skok to +{step} kg ({pct}% — więcej niż limit {max}%). Decyzja należy do Ciebie.',
    S6:'Ostatnio RIR {rir}, a reguła wymaga zapasu co najmniej {need} — utrzymaj ciężar.',
    S8:'Ćwiczenie bez zewnętrznego ciężaru — dodaj powtórzenia albo wybierz trudniejszy wariant.',
    S9:'Ostatnio klient ocenił to ćwiczenie jako „bardzo ciężko” — utrzymaj ciężar.',
    S7:'Ostatni trening tego ćwiczenia {days} dni temu — po przerwie najpierw ten sam albo lżejszy ciężar.'
  };
  const num=v=>{const x=parseFloat(String(v==null?'':v).replace(',','.'));return Number.isFinite(x)?x:null;};
  const key=n=>typeof exerciseNameKey==='function'?exerciseNameKey(n):String(n||'').trim().toLowerCase();
  const tsOf=s=>{const t=Date.parse(String(s&&(s.date||s.createdAt)||'').slice(0,10)+'T12:00:00');return Number.isFinite(t)?t:0;};
  // Dni kalendarzowe (lokalna data „teraz” vs data treningu), niezależnie od godziny i zmiany czasu.
  // Dawniej Math.floor((now-południe)/DAY): przed 12:00 wynik był o 1 za mały (29 dni → 28 → S7 się nie włączał).
  const calDaysSince=(now,s)=>{
    const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(s&&(s.date||s.createdAt)||''));
    if(!m)return Math.floor((now-tsOf(s))/DAY);
    const n=new Date(now);
    return Math.round((Date.UTC(n.getFullYear(),n.getMonth(),n.getDate())-Date.UTC(+m[1],+m[2]-1,+m[3]))/DAY);
  };

  /** Reguły dla klienta: profil + własne nadpisania trenera (client.progressRules), w bezpiecznych granicach. */
  function progressRulesFor(client){
    const c=client||{};
    const base=PROGRESS_RULE_PROFILES[c.progressProfile]||PROGRESS_RULE_PROFILES.standard;
    const o=c.progressRules&&typeof c.progressRules==='object'?c.progressRules:{};
    const clamp=(v,d,lo,hi)=>{const x=num(v);return x!=null&&x>=lo&&x<=hi?x:d;};
    return {
      profile:PROGRESS_RULE_PROFILES[c.progressProfile]?c.progressProfile:'standard',
      label:base.label,
      sessionsAtTop:Math.round(clamp(o.sessionsAtTop,base.sessionsAtTop,1,6)),
      targetRir:clamp(o.targetRir,base.targetRir,0,5),
      maxStepPct:o.maxStepPct===null?null:clamp(o.maxStepPct,base.maxStepPct,0.5,50)
    };
  }

  function exMatches(e,item){
    if(!e||!item)return false;
    const a=String(e.exerciseId||'').trim(),b=String(item.exerciseId||'').trim();
    if(a&&b)return a===b;
    return !!key(e.name)&&key(e.name)===key(item.name);
  }
  function isPainIssue(x){return !!(x&&(x.area||x.level||x.type==='pain'||x.pain));}

  /** Stan bezpieczeństwa ćwiczenia z zapisanych treningów (nic nie zmienia, tylko czyta). */
  function progressSafety(clientId,item,opts){
    const out={pain:false,painAt:'',lowReadiness:false,partial:false,rirFromPlan:false,daysSince:null,efforts:[]};
    if(!clientId||!item)return out;
    // window.PS_NOW — tylko testy ze stałymi datami (np. test_live_ex_cue_ui.js).
    const now=(opts&&opts.now)||Number(window.PS_NOW)||Date.now();
    const sessions=((opts&&opts.sessions)||window.SE||[]).filter(s=>s&&s.clientId===clientId)
      .slice().sort((a,b)=>tsOf(b)-tsOf(a)||String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
    // Ostatni ODBYTY trening z tym ćwiczeniem (wykonane serie albo pominięcie). Nie liczą się: szkic Treningu Live
    // trenera, termin z kalendarza, zadanie domowe, trening trwający dziś i sesje z przyszłości — inaczej S7
    // (powrót po przerwie) gasł dokładnie w chwili, gdy klientka wracała na salę. Ból (S1) nadal z wszystkich sesji.
    const DRAFT_SRC={'live-draft':1,planned:1,homework:1};
    const held=s=>!DRAFT_SRC[s.source]&&!s.sessionActive&&calDaysSince(now,s)>=0
      &&!(s.status==='in_progress'&&calDaysSince(now,s)===0);
    const withEx=sessions.filter(s=>held(s)&&(s.exercises||[]).some(e=>exMatches(e,item)));
    const last=withEx[0]||null;
    // S1: ból przy tym ćwiczeniu w ostatnich 14 dniach, o ile później nie było treningu tego ćwiczenia bez bólu.
    const painIn=s=>(s.issues||[]).some(x=>isPainIssue(x)&&key(x.exerciseName)===key(item.name))
      ||(s.exercises||[]).some(e=>exMatches(e,item)&&/ból/i.test(String(e.skipReason||'')));
    const painSess=sessions.find(s=>now-tsOf(s)<=14*DAY&&painIn(s));
    if(painSess){
      const later=withEx.find(s=>tsOf(s)>tsOf(painSess)&&!painIn(s)&&(s.exercises||[]).some(e=>exMatches(e,item)&&!e.skipped&&(e.sets||[]).length));
      if(!later){out.pain=true;out.painAt=String(painSess.date||'').slice(0,10);}
    }
    // Prosta ocena wysiłku z ostatnich treningów tego ćwiczenia (najnowsza pierwsza).
    out.efforts=withEx.slice(0,3).map(s=>{const e=(s.exercises||[]).find(x=>exMatches(x,item));return e&&e.effort||'';});
    if(last){
      out.daysSince=calDaysSince(now,last);
      const r=last.planSnapshot&&last.planSnapshot.readiness;
      out.lowReadiness=!!(r&&(r.level==='consult'||r.pain===true));
      const ex=(last.exercises||[]).find(e=>exMatches(e,item));
      const planned=((last.planSnapshot&&last.planSnapshot.exercises)||[]).find(e=>exMatches(e,item));
      const plannedSets=planned?num(planned.sets)||(Array.isArray(planned.sets)?planned.sets.length:null):null;
      const doneSets=ex?(ex.sets||[]).filter(s=>s&&s.kind!=='warmup').length:0;
      out.partial=!!(ex&&(ex.skipped||(plannedSets!=null&&doneSets<plannedSets)));
      // Etap 10: aplikacja klienta zapisuje w serii cel RIR z planu (np. „2”) także wtedy, gdy klient nic nie podał
      // (rirReported:false). Taki „zapas” nie jest pomiarem — nie wolno na nim dokładać ciężaru.
      const work=ex?(ex.sets||[]).filter(s=>s&&s.kind!=='warmup'&&s.rir!=null&&s.rir!==''):[];
      out.rirFromPlan=!!(work.length&&work.every(s=>s.rirReported===false));
    }
    return out;
  }

  const fill=(t,o)=>String(t).replace(/\{(\w+)\}/g,(_,k)=>o[k]==null?'':String(o[k]).replace('.',','));
  /** Nakłada bezpieczniki i reguły trenera na rekomendację silnika 7B. Zwraca nowy obiekt (oryginał bez zmian). */
  function progressStrengthApply(rec,ctx){
    if(!rec||typeof rec!=='object')return rec;
    const c=ctx||{};
    const rules=c.rules||progressRulesFor(null);
    const safety=c.safety||{};
    const f=Object.assign({},rec.facts||{});
    const out=Object.assign({},rec,{facts:f,engineAction:rec.action,rules});
    const set=(action,gate,levers,vars)=>{
      out.action=action;out.gate=gate;
      out.reasons=[WHY[gate]?fill(WHY[gate],vars||{}):gate].concat(rec.reasons||[]);
      out.levers=Object.assign({},rec.levers||{},levers);
      f.strengthGate=gate;f.strengthWhy=out.reasons[0];
      return out;
    };
    if(safety.pain)return set('KONSULTACJA','S1',{load:'hold',reps:'hold',consult:true});
    const eff=Array.isArray(safety.efforts)?safety.efforts:[];
    if(rec.action!=='DODAJ CIĘŻAR'){
      // Podpowiedź z prostej oceny: tylko gdy brak RIR, 2 ostatnie „za lekko”, górny zakres i ten sam ciężar. Akcja bez zmian — decyduje trener.
      const tgt=num(f.target),lk=num(f.lastKg);
      const snaps0=c.item&&c.item.series&&Array.isArray(c.item.series.snapshots)?c.item.series.snapshots:[];
      const atTop=k=>{const t=snaps0[snaps0.length-1-k]&&snaps0[snaps0.length-1-k].topSet;return !!(t&&num(t.kg)===lk&&num(t.reps)!=null&&tgt!=null&&num(t.reps)>=tgt);};
      if(!f.rirKnown&&eff[0]==='easy'&&eff[1]==='easy'&&lk>0&&atTop(0)&&atTop(1)&&!safety.lowReadiness&&!safety.partial&&!(safety.daysSince>28))
        f.effortHint='2 ostatnie treningi: „za lekko” w górnym zakresie powtórzeń — możesz rozważyć zwiększenie ciężaru (ocena klienta, nie pomiar RIR).';
      return out;
    }
    if(eff[0]==='hard')return set('UTRZYMAJ','S9',{load:'hold',reps:'hold'});
    if(safety.lowReadiness)return set('UTRZYMAJ','S2',{load:'hold',reps:'hold'});
    if(safety.partial)return set('UTRZYMAJ','S3',{load:'hold',reps:'hold'});
    if(safety.daysSince!=null&&safety.daysSince>28)return set('UTRZYMAJ','S7',{load:'hold',reps:'hold'},{days:safety.daysSince});
    if(safety.rirFromPlan)return set('OBSERWUJ','S10',{load:'hold',reps:'hold'});
    const target=num(f.target),lastKg=num(f.lastKg);
    if(!(lastKg>0))return set('DODAJ POWTÓRZENIA','S8',{load:'hold',reps:'up'});
    let run=0;
    const snaps=c.item&&c.item.series&&Array.isArray(c.item.series.snapshots)?c.item.series.snapshots:[];
    if(target!=null&&lastKg!=null)for(let i=snaps.length-1;i>=0;i--){const t=snaps[i]&&snaps[i].topSet;if(t&&num(t.kg)===lastKg&&num(t.reps)!=null&&num(t.reps)>=target)run++;else break;}
    f.topRun=run;
    if(run<rules.sessionsAtTop)return set('UTRZYMAJ','S4',{load:'hold',reps:'hold'},{run,need:rules.sessionsAtTop});
    if(f.rirKnown&&num(f.lastRir)!=null&&num(f.lastRir)<rules.targetRir)return set('UTRZYMAJ','S6',{load:'hold',reps:'hold'},{rir:f.lastRir,need:rules.targetRir});
    const step=num(c.step);
    if(rules.maxStepPct!=null&&step!=null&&lastKg>0){
      const pct=Math.round(step/lastKg*1000)/10;f.stepPct=pct;
      // Wyjątek (decyzja Piotra 13.12, etap 10): gdy najmniejszy skok sprzętu jest większy niż limit, a klient
      // co najmniej 2 treningi z rzędu robi górę zakresu z wymaganym zapasem — proponujemy właśnie ten najmniejszy skok
      // (z jawną informacją, że to więcej niż limit; zatwierdza trener). Inaczej najpierw powtórzenia.
      if(pct>rules.maxStepPct){
        if(run>=Math.max(2,rules.sessionsAtTop))return set('DODAJ CIĘŻAR','S5x',{load:'up',reps:'hold'},{step,pct,max:rules.maxStepPct,run});
        return set('DODAJ POWTÓRZENIA','S5',{load:'hold',reps:'up'},{step,pct,max:rules.maxStepPct});
      }
    }
    return out;
  }

  /** Dla composeClientNextSessionBrief: rekomendacje 7B → z bezpiecznikami i regułami klienta. */
  function progressStrengthRecs(clientId,items,recs){
    const client=(window.CL||[]).find(x=>x&&x.id===clientId)||null;
    const rules=progressRulesFor(client);
    return (recs||[]).map((rec,i)=>{
      const item=(items||[])[i]||null;
      try{
        const step=typeof progressLoadStep==='function'?progressLoadStep({name:item&&item.name||rec&&rec.name||''}):2.5;
        return progressStrengthApply(rec,{rules,safety:progressSafety(clientId,item),item,step});
      }catch(e){return rec;}
    });
  }

  /* ---------- Etap 5: wskaźnik gotowości 0–100 (z ankiety „Samopoczucie” przed treningiem) ----------
   * Jawny wzór: 4 odpowiedzi (sen, energia, stres → samopoczucie psychiczne, mięśnie → regeneracja), każda 0 / 50 / 100,
   * wynik = średnia zaokrąglona do pełnych punktów. Ból NIE obniża wyniku — jest pokazywany osobno i ma pierwszeństwo.
   * To nie jest pomiar medyczny ani pomiar regeneracji; niczego nie zmienia w planie. */
  const READY_PARTS=[['sleep','sen',['źle','średnio','dobrze']],['energy','energia',['mało','średnio','dużo']],
    ['stress','samopoczucie psychiczne',['wysoki stres','średni stres','niski stres']],['soreness','mięśnie',['obolałe','trochę zmęczone','wypoczęte']]];
  function readinessScore(r){
    if(!r||typeof r!=='object')return null;
    const vals=READY_PARTS.map(([k])=>r[k]);
    if(vals.some(v=>typeof v!=='number'||v<0||v>2||!Number.isInteger(v)))return null;
    return Math.round(vals.reduce((a,v)=>a+v*50,0)/vals.length);
  }
  function readinessBand(score){return score==null?'':score>=75?'good':score>=40?'mid':'low';}
  function readinessHistory(clientId,opts){
    const lim=(opts&&opts.limit)||6;
    return ((opts&&opts.sessions)||window.SE||[]).filter(s=>s&&s.clientId===clientId&&s.planSnapshot&&s.planSnapshot.readiness)
      .map(s=>{const r=s.planSnapshot.readiness;return {date:String(s.date||'').slice(0,10),score:readinessScore(r),pain:r.pain===true,r};})
      .filter(x=>x.score!=null).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,lim);
  }
  function readinessHTML(clientId){
    const esc=typeof escHtml==='function'?escHtml:x=>String(x==null?'':x);
    const h=readinessHistory(clientId);
    if(!h.length)return `<div class="cp-ps-ready" data-ps-ready><b>Gotowość przed treningiem:</b> brak danych — klient nie wypełnił jeszcze ankiety „Samopoczucie” przed treningiem w aplikacji.</div>`;
    const last=h[0];
    const parts=READY_PARTS.map(([k,l,o])=>l+': '+(o[last.r[k]]||'—')).join(' · ');
    const avg=Math.round(h.reduce((a,x)=>a+x.score,0)/h.length);
    const day=d=>{const x=new Date(d+'T12:00:00');return isNaN(x)?d:x.toLocaleDateString('pl',{day:'2-digit',month:'2-digit'});};
    return `<div class="cp-ps-ready" data-ps-ready>
      <span><b>Gotowość przed ostatnim treningiem (${esc(day(last.date))}):</b> <span class="cp-ps-score is-${readinessBand(last.score)}" data-ps-score="${last.score}">${last.score}/100</span>${last.pain?' · <b class="cp-ps-pain">zgłoszony ból</b>':''}</span>
      <span class="cp-ps-desc">${esc(parts)}${h.length>1?` · średnio z ${h.length} ostatnich: ${avg}/100 (${h.slice().reverse().map(x=>x.score).join(' → ')})`:''}</span>
      <span class="cp-ps-desc">Wynik = średnia 4 odpowiedzi (każda 0, 50 albo 100). Ból jest liczony osobno. To orientacyjna informacja z ankiety, nie pomiar medyczny — niczego nie zmienia w planie.</span></div>`;
  }

  /** Wybór reguł progresji w karcie klienta (Trening → „Progres ćwiczeń — decyzje”). */
  function progressRulesBarHTML(client){
    if(!client)return '';
    const esc=typeof escHtml==='function'?escHtml:x=>String(x==null?'':x);
    const r=progressRulesFor(client);
    const desc=r.profile==='standard'?'Bez dodatkowych warunków.'
      :`Ciężar w górę po ${r.sessionsAtTop} ${r.sessionsAtTop===1?'treningu':'treningach'} z rzędu w górnym zakresie, przy zapasie ≥ ${String(r.targetRir).replace('.',',')} powt.`+(r.maxStepPct!=null?`, skok ≤ ${String(r.maxStepPct).replace('.',',')}%.`:'.');
    return `<div class="cp-ps-rules" data-ps-rules><span class="cp-ps-lbl">Reguły progresji:</span>${Object.keys(PROGRESS_RULE_PROFILES).map(k=>
      `<button type="button" class="btn btn-sm ${k===r.profile?'btn-primary':'btn-ghost'}" data-act="ps-profile" data-act-stop-prop data-cid="${esc(client.id)}" data-p="${k}" aria-pressed="${k===r.profile}">${esc(PROGRESS_RULE_PROFILES[k].label)}</button>`).join('')}
      <span class="cp-ps-desc" data-ps-desc>${esc(desc)} Ból zawsze wstrzymuje sugestię.</span>
      <button type="button" class="btn btn-sm btn-ghost cp-ps-effort" data-act="ps-effort" data-act-stop-prop data-cid="${esc(client.id)}" aria-pressed="${client.effortAsk!=='off'}">${client.effortAsk==='off'?'Ocena wysiłku po ćwiczeniu: wyłączona':'Ocena wysiłku po ćwiczeniu: włączona'}</button>
      <span class="cp-ps-desc">Klient w wyglądzie Prostym po ukończonym ćwiczeniu może zaznaczyć „za lekko / odpowiednio / bardzo ciężko” (opcjonalnie, to nie jest RIR).</span>
      ${readinessHTML(client.id)}</div>`;
  }
  async function progressSetProfile(cid,p){
    const c=(window.CL||[]).find(x=>x&&x.id===cid);if(!c||!PROGRESS_RULE_PROFILES[p])return;
    const prev=c.progressProfile;
    if(p==='standard')delete c.progressProfile;else c.progressProfile=p;
    let ok=false;try{ok=typeof persistById==='function'?!!(await persistById('clients',c)):false;}catch(e){ok=false;}
    if(!ok){if(prev)c.progressProfile=prev;else delete c.progressProfile;if(typeof notify==='function')notify('Nie udało się zapisać — sprawdź połączenie');}
    else if(typeof notify==='function')notify('Reguły progresji: '+PROGRESS_RULE_PROFILES[p].label);
    const panel=document.querySelector('.cp-pd-panel');
    if(panel&&typeof cpProgressDecisionsHtml==='function'){const h=cpProgressDecisionsHtml(cid);const t=document.createElement('div');t.innerHTML=h;if(t.firstElementChild)panel.replaceWith(t.firstElementChild);}
  }
  if(typeof uiAction==='function')uiAction('ps-profile',d=>{progressSetProfile(d.cid,d.p);});
  async function progressToggleEffort(cid){
    const c=(window.CL||[]).find(x=>x&&x.id===cid);if(!c)return;
    const prev=c.effortAsk;
    if(prev==='off')delete c.effortAsk;else c.effortAsk='off';
    let ok=false;try{ok=typeof persistById==='function'?!!(await persistById('clients',c)):false;}catch(e){ok=false;}
    if(!ok){if(prev)c.effortAsk=prev;else delete c.effortAsk;if(typeof notify==='function')notify('Nie udało się zapisać — sprawdź połączenie');return;}
    const panel=document.querySelector('.cp-pd-panel');
    if(panel&&typeof cpProgressDecisionsHtml==='function'){const t=document.createElement('div');t.innerHTML=cpProgressDecisionsHtml(cid);if(t.firstElementChild)panel.replaceWith(t.firstElementChild);}
  }
  if(typeof uiAction==='function')uiAction('ps-effort',d=>{progressToggleEffort(d.cid);});

  // Podpowiedź z oceny wysiłku w „Dlaczego” (Trening Live i karta klienta) — bez zmiany decyzji.
  if(typeof window.liveExSuggestDetail==='function'&&!window.liveExSuggestDetail._ps){
    const base=window.liveExSuggestDetail;
    const wrapped=function(rec,ex){const d=base.apply(this,arguments)||{};const h=rec&&rec.facts&&rec.facts.effortHint;return h?Object.assign({},d,{why:(d.why?d.why+' · ':'')+h}):d;};
    wrapped._ps=true;window.liveExSuggestDetail=wrapped;
  }
  Object.assign(window,{readinessScore,readinessBand,readinessHistory,readinessHTML,progressRulesBarHTML,progressSetProfile,PROGRESS_RULE_PROFILES,progressRulesFor,progressSafety,progressStrengthApply,progressStrengthRecs});
})();
