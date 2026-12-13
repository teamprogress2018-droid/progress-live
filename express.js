/* Progress Express (3.0, etap 2): krótsze warianty treningu, ZATWIERDZONE przez trenera.
 *
 * Trener (profil klienta → Plan, karta pod rozgrzewką): włącza „Krótsze treningi” i ustala regułę wariantów:
 *   Skrócony (~30 min) = pierwsze N ćwiczeń dnia (domyślnie 4), serie: wszystkie albo maks. K;
 *   Express  (~15 min) = pierwsze N ćwiczeń (domyślnie 2), maks. K serii (domyślnie 2).
 *   Kolejność ćwiczeń w planie = priorytet (najważniejsze na początku dnia); super-serii nie rozcinamy.
 *   Podgląd pokazuje każdy dzień aktywnego planu: ćwiczenia w wariancie i szacowany czas.
 * Klient („Dzisiaj”, tylko gdy trener włączył): „Mniej czasu? Wybierz krótszy trening” → 3 duże przyciski
 *   (pełny / skrócony / express z czasem i liczbą ćwiczeń) → start od razu (2 dotknięcia od „Dzisiaj”). Rozgrzewka zostaje.
 * Zapis: client.express = {on, short:{ex,sets}, express:{ex,sets}, updatedAt} (karta klienta, jak rozgrzewka — bez zmian reguł);
 *   w treningu planSnapshot.variant = {kind, label, estMin, kept, omitted:[nazwy], setsCap} — trener widzi go w oknie
 *   treningu i w wiadomości „Zrobiłem trening…”. System nie usuwa niczego poza regułą ustaloną przez trenera.
 */
(function(){
  'use strict';
  const XP_DEF={on:false,short:{ex:4,sets:0},express:{ex:2,sets:2},must:[],easy:{on:false,load:0,sets:0,rir:1}};
  // „Mniej energii” — granice ustala trener (nie ma sztywnej redukcji dla wszystkich).
  const XP_EASY_LOAD=[0,5,10,15,20],XP_EASY_SETS=[0,2,3],XP_EASY_RIR=[0,1,2];
  const XP_KINDS={
    full:{label:'Pełny trening',short:'pełny'},
    short:{label:'Trening skrócony',short:'skrócony',target:30},
    express:{label:'Progress Express',short:'Express',target:15},
    easy:{label:'Lżejszy trening',short:'lżejszy'}
  };
  const esc=s=>typeof escHtml==='function'?escHtml(s):(typeof csEsc==='function'?csEsc(s):String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])));
  const clientById=id=>(window.CL||[]).find(c=>c&&c.id===id)||null;
  const clampInt=(v,lo,hi,d)=>{const n=parseInt(v,10);return Number.isFinite(n)?Math.max(lo,Math.min(hi,n)):d;};

  /** Konfiguracja z karty klienta (bezpieczne granice). */
  function xpCfg(c){
    const x=c&&c.express||{};
    return {
      on:!!x.on,
      short:{ex:clampInt(x.short&&x.short.ex,1,8,XP_DEF.short.ex),sets:clampInt(x.short&&x.short.sets,0,6,XP_DEF.short.sets)},
      express:{ex:clampInt(x.express&&x.express.ex,1,6,XP_DEF.express.ex),sets:clampInt(x.express&&x.express.sets,1,6,XP_DEF.express.sets)},
      must:Array.isArray(x.must)?x.must.map(n=>String(n||'').trim()).filter(Boolean).slice(0,30):[],
      easy:{on:!!(x.easy&&x.easy.on),
        load:XP_EASY_LOAD.includes(Number(x.easy&&x.easy.load))?Number(x.easy.load):0,
        sets:XP_EASY_SETS.includes(Number(x.easy&&x.easy.sets))?Number(x.easy.sets):0,
        rir:XP_EASY_RIR.includes(Number(x.easy&&x.easy.rir))?Number(x.easy.rir):1}
    };
  }
  /** Ile pierwszych pozycji wziąć, żeby nie rozciąć super-serii (pole ss). */
  function xpCount(list,n){
    let k=Math.min(n,list.length);
    while(k>0&&k<list.length){
      const a=String((list[k-1]||{}).ss||''),b=String((list[k]||{}).ss||'');
      if(a&&a===b)k++;else break;
    }
    return k;
  }
  /* --- czas (ta sama zasada co csDurationMin: seria 40 s + przerwa; start: pełny 8 min, krótsze 4 min) --- */
  function xpRawSets(raw){const p=typeof parsePlanExercise==='function'?parsePlanExercise(raw):(raw||{});return {name:p.name||raw&&raw.name||'',sets:parseInt(p.sets,10)||3,rest:(typeof parseRestSeconds==='function'?parseRestSeconds(p.rest):0)||90,ss:p.ss||raw&&raw.ss||''};}
  function xpEstMin(items,base){
    let sec=base;
    items.forEach(i=>{sec+=i.sets*(40+i.rest);});
    return Math.max(5,Math.round(sec/60/5)*5);
  }
  /** Wariant dla dnia planu (podgląd i wybór): {kind,label,estMin,items:[{name,sets}],omitted:[nazwy],setsCap}. */
  function xpVariantForDay(day,c,kind){
    const raw=((day&&day.exercises)||[]).map(xpRawSets).filter(i=>i.name);
    const cfg=xpCfg(c);
    if(kind==='full'||!XP_KINDS[kind]||kind==='full'){
      return {kind:'full',label:XP_KINDS.full.label,estMin:typeof csDurationMin==='function'?csDurationMin(day):xpEstMin(raw,480),items:raw.map(i=>({name:i.name,sets:i.sets})),omitted:[],setsCap:0};
    }
    if(kind==='easy'){
      const e=cfg.easy;
      const kept=raw.map(i=>({...i,sets:e.sets?Math.min(i.sets,e.sets):i.sets}));
      return {kind,label:XP_KINDS.easy.label,estMin:xpEstMin(kept,480),items:kept.map(i=>({name:i.name,sets:i.sets})),omitted:[],setsCap:e.sets||0,load:e.load,rir:e.rir};
    }
    const r=cfg[kind];
    const k=xpCount(raw,r.ex);
    // Ćwiczenia obowiązkowe (wybór trenera) zostają zawsze, w kolejności z planu.
    const keepIdx=raw.map((i,ix)=>ix<k||xpIsMust(cfg,i.name));
    const kept=raw.filter((i,ix)=>keepIdx[ix]).map(i=>({...i,sets:r.sets?Math.min(i.sets,r.sets):i.sets}));
    const est=xpEstMin(kept,240);
    const target=XP_KINDS[kind].target||0;
    return {kind,label:XP_KINDS[kind].label,estMin:est,items:kept.map(i=>({name:i.name,sets:i.sets})),omitted:raw.filter((i,ix)=>!keepIdx[ix]).map(i=>i.name),setsCap:r.sets||0,over:target&&est>target?target:0};
  }
  function xpKey(n){return String(n||'').toLowerCase().replace(/\s+/g,' ').trim();}
  function xpIsMust(cfg,name){const k=xpKey(name);return (cfg.must||[]).some(m=>xpKey(m)===k);}
  /** Czy krótszy wariant w ogóle coś skraca (inaczej nie ma sensu go pokazywać). */
  function xpUseful(v,full){
    if(v.kind==='easy')return !!(v.load||v.setsCap&&v.items.some((i,ix)=>full.items[ix]&&i.sets<full.items[ix].sets)||v.rir);
    return v.omitted.length>0||v.items.some((i,ix)=>full.items[ix]&&i.sets<full.items[ix].sets);
  }
  /** Niepokojące objawy w ankiecie przed treningiem („Czy coś Cię boli?” = tak) zatrzymują skracanie i lżejsze warianty. */
  function xpPainToday(){try{const r=typeof readyGet==='function'?readyGet():null;return !!(r&&r.pain===true);}catch(e){return false;}}
  /** Zaokrąglenie lżejszego ciężaru w dół do skoku sprzętu (bez dziwnych wartości typu 53,2 kg). */
  function xpEasyKg(ex,kg,pct){
    const v=Number.parseFloat(String(kg||'').replace(',','.'));if(!(v>0)||!pct)return kg;
    const step=typeof csKgStep==='function'?(Number(csKgStep(ex,v))||2.5):2.5;
    const out=Math.max(step,Math.floor((v*(1-pct/100))/step)*step);
    return String(Math.round(out*100)/100);
  }

  /** Lżejszy wariant (ciężar −%, limit serii, +RIR) — wspólny dla „Mam dziś mniej energii” i lżejszego tygodnia od trenera
   *  (progress-deload.js przekazuje meta {label, deload}). Wariant kind 'easy' nie jest bazą progresji. */
  function xpApplyEasy(cw,e,meta){
    if(!cw||cw.began||cw.variant||!e)return false;
    const list=cw.exercises||[];
    const m=meta||{};
      const kept=list.map(ex=>{
        const sets=ex.sets||[];
        const warm=sets.filter(x=>x.kind==='warmup');
        let work=sets.filter(x=>x.kind!=='warmup');if(e.sets)work=work.slice(0,e.sets);
        work=work.map(x=>{const y={...x};if(e.load&&(typeof isWeightLoadUnit!=='function'||isWeightLoadUnit(typeof exLoadUnit==='function'?exLoadUnit(ex):'kg')))y.kg=xpEasyKg(ex,x.kg,e.load);
          if(e.rir&&x.rir!=null&&String(x.rir)!==''&&Number.isFinite(Number(x.rir)))y.rir=String(Number(x.rir)+e.rir);return y;});
        return {...ex,sets:warm.concat(work),easyNote:(m.note||'Lżejszy dzień')+(e.load?': ciężar −'+e.load+'%':'')+(e.rir?', zostaw o '+e.rir+' powt. więcej w zapasie':'')};
      });
      cw.exercises=kept;
      if(typeof cwPlanSnapshot==='function')cw.planSnapshot=cwPlanSnapshot(kept);
      cw.exIdx=0;
      const est=xpEstMin(kept.map(x=>({sets:(x.sets||[]).filter(y=>y.kind!=='warmup').length||1,rest:Number(x.restSec)||90})),480);
      cw.variant={kind:'easy',label:m.label||XP_KINDS.easy.label,...(m.deload?{deload:m.deload}:{}),estMin:est,kept:kept.length,omitted:[],setsCap:e.sets||0,load:e.load,rir:e.rir};
      return true;
  }
  /* ---------- Klient: zastosowanie wariantu do treningu (przed pierwszym zapisem sesji) ---------- */
  function xpApply(cw,c,kind){
    if(!cw||cw.began||cw.variant||!XP_KINDS[kind]||kind==='full')return false;
    const cfg=xpCfg(c);if(!cfg.on)return false;
    if(xpPainToday())return false;
    const list=cw.exercises||[];
    if(kind==='easy'){
      if(!cfg.easy.on)return false;
      return xpApplyEasy(cw,cfg.easy);
    }
    const r=cfg[kind];
    const k=xpCount(list,r.ex);
    const keep=list.map((e,ix)=>ix<k||xpIsMust(cfg,e.name||e.plannedName));
    const omitted=list.filter((e,ix)=>!keep[ix]).map(e=>e.name||'');
    const kept=list.filter((e,ix)=>keep[ix]).map(e=>{
      if(!r.sets)return e;
      const sets=e.sets||[];
      const warm=sets.filter(s=>s.kind==='warmup');
      const work=sets.filter(s=>s.kind!=='warmup').slice(0,r.sets);
      return {...e,sets:warm.concat(work)};
    });
    cw.exercises=kept;
    if(typeof cwPlanSnapshot==='function')cw.planSnapshot=cwPlanSnapshot(kept);
    cw.exIdx=0;
    const est=xpEstMin(kept.map(e=>({sets:(e.sets||[]).filter(s=>s.kind!=='warmup').length||1,rest:Number(e.restSec)||90})),240);
    cw.variant={kind,label:XP_KINDS[kind].label,estMin:est,kept:kept.length,omitted,setsCap:r.sets||0};
    return true;
  }
  /** Wołane z cwStartFlow (nowy trening): wariant wybrany na „Dzisiaj”. */
  function xpApplyPending(cw){
    const p=window._xpPending;window._xpPending=null;
    if(!p||!cw||p.planId!==cw.planId||Number(p.dayIdx)!==Number(cw.dayIdx))return false;
    return xpApply(cw,clientById(window._clientId),p.kind);
  }
  function xpSummary(v){
    if(!v||!XP_KINDS[v.kind]||v.kind==='full')return '';
    const parts=[v.label+(v.estMin?' (ok. '+v.estMin+' min)':'')];
    if(v.kind==='easy'&&v.load)parts.push('ciężar −'+v.load+'% (lżejszy dzień — nie regres)');
    if(v.kind==='easy'&&v.rir)parts.push('+'+v.rir+' powt. w zapasie');
    if(v.setsCap)parts.push('maks. '+v.setsCap+' '+(v.setsCap===1?'seria':v.setsCap<5?'serie':'serii')+' na ćwiczenie');
    if(v.omitted&&v.omitted.length)parts.push('pominięte zgodnie z ustaleniem trenera: '+v.omitted.join(', '));
    return parts.join(' · ');
  }

  /* ---------- Klient: „Dzisiaj” ---------- */
  function xpTodayHTML(c,st){
    if(!c||!st||st.inProgress)return '';
    const slot=st.slot||{};
    if(slot.kind!=='workout'||!slot.plan)return '';
    const cfg=xpCfg(c);if(!cfg.on)return '';
    const day=(slot.plan.days||[])[slot.dayIdx];if(!day)return '';
    const full=xpVariantForDay(day,c,'full');
    const easyOn=cfg.easy.on&&xpUseful(xpVariantForDay(day,c,'easy'),full);
    if(!easyOn&&!['short','express'].some(k=>xpUseful(xpVariantForDay(day,c,k),full)))return '';
    if(easyOn)return `<button type="button" class="cs-ready-link xp-link" data-xp-open onclick="xpOpen()"><span class="cs-ready-link-t">Mniej czasu albo energii?</span><span class="cs-ready-link-s">Wybierz wariant przygotowany przez trenera</span></button>`;
    return `<button type="button" class="cs-ready-link xp-link" data-xp-open onclick="xpOpen()"><span class="cs-ready-link-t">Mniej czasu?</span><span class="cs-ready-link-s">Wybierz krótszy trening przygotowany przez trenera</span></button>`;
  }
  function xpOpen(){
    const c=clientById(window._clientId);
    const st=c&&typeof csTodayState==='function'?csTodayState(c):null;
    const slot=st&&st.slot||{};
    if(!slot.plan)return;
    const day=(slot.plan.days||[])[slot.dayIdx];
    const full=xpVariantForDay(day,c,'full');
    const cfg=xpCfg(c);
    const opts=['full','short','express','easy'].filter(k=>k!=='easy'||cfg.easy.on).map(k=>xpVariantForDay(day,c,k)).filter(v=>v.kind==='full'||xpUseful(v,full));
    const pain=xpPainToday();
    const ex=n=>n+' '+(n===1?'ćwiczenie':n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?'ćwiczenia':'ćwiczeń');
    window._xpOpener=document.activeElement;
    const old=document.getElementById('xp-sheet');if(old)old.remove();
    document.body.insertAdjacentHTML('beforeend',`<div class="pv-gate xp-sheet" id="xp-sheet" role="dialog" aria-modal="true" aria-labelledby="xp-h">
      <div class="pv-gate-card">
        <h2 id="xp-h">${pain?'Zgłosiłeś ból':'Jaki trening dziś?'}</h2>
        ${pain?`<p class="cs-ready-hint" data-xp-pain role="alert">Przy bólu nie skracamy ani nie odciążamy treningu automatycznie. Napisz najpierw do trenera. Silny lub nagły ból, ból w klatce piersiowej, duszność albo zawroty głowy — przerwij i zadzwoń pod 112.</p>
          <button type="button" class="cs-btn cs-btn-primary" onclick="xpClose();if(typeof setClientLiveScreen==='function')setClientLiveScreen('chat')">Napisz do trenera</button>`
        :`<p class="cs-ready-hint">Warianty ustalił Twój trener. Ćwiczenia obowiązkowe zostają. Plan się nie zmienia — to tylko dzisiaj.</p>
        <div class="xp-opts">${opts.map(v=>`<button type="button" class="xp-opt${v.kind==='full'?' is-full':''}" data-xp-kind="${v.kind}" onclick="xpStart('${v.kind}')">
          <span class="xp-opt-t">${esc(v.kind==='easy'?'Mam dziś mniej energii':v.label)} <b>· ok. ${v.estMin} min</b></span>
          <span class="xp-opt-s">${v.kind==='easy'?esc(['wszystkie ćwiczenia',v.load?'ciężar −'+v.load+'%':'',v.setsCap?'maks. '+v.setsCap+' serie':'',v.rir?'+'+v.rir+' powt. w zapasie':''].filter(Boolean).join(' · '))
            :ex(v.items.length)+(v.setsCap?' · maks. '+v.setsCap+' '+(v.setsCap===1?'seria':v.setsCap<5?'serie':'serii'):'')+': '+esc(v.items.map(i=>i.name).join(', '))}</span>
          ${v.over?`<span class="xp-opt-s" data-xp-over>Wyjdzie ok. ${v.estMin} min, nie ${v.over} — trener oznaczył te ćwiczenia jako obowiązkowe.</span>`:''}
        </button>`).join('')}</div>`}
        <button type="button" class="cs-btn cs-btn-ghost" onclick="xpClose()">Anuluj</button>
      </div></div>`);
    const el=document.getElementById('xp-sheet');
    el.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();xpClose();}});
    const first=el.querySelector('.xp-opt');if(first)first.focus();
  }
  function xpClose(){
    const el=document.getElementById('xp-sheet');if(el)el.remove();
    const o=window._xpOpener;window._xpOpener=null;if(o&&document.contains(o)&&o.focus)o.focus();
  }
  function xpStart(kind){
    const c=clientById(window._clientId);
    const st=c&&typeof csTodayState==='function'?csTodayState(c):null;
    const slot=st&&st.slot||{};
    xpClose();
    if(!slot.plan)return;
    if(xpPainToday()&&kind!=='full')return;
    window._xpPending=kind==='full'?null:{planId:slot.plan.id,dayIdx:slot.dayIdx,kind};
    if(typeof csStart==='function')csStart(slot.plan.id,slot.dayIdx);
    window._xpPending=null;
  }

  /* ---------- Trener: karta w profilu klienta → Plan ---------- */
  function xpClientPlan(c){
    const list=(window.PL||[]).filter(p=>p&&p.clientId===c.id&&!p.archived&&(p.days||[]).some(d=>d&&!d.rest&&(d.exercises||[]).length));
    return list.sort((a,b)=>String(b.startDate||b.createdAt||'').localeCompare(String(a.startDate||a.createdAt||'')))[0]||null;
  }
  function xpState(c){const st=window._xpEdit;return st&&st.clientId===c.id?st:null;}
  function xpSel(name,val,opts,label){
    return `<label class="xp-sel"><span>${label}</span><select class="form-input" data-xp-field="${name}">${opts.map(([v,t])=>`<option value="${v}"${String(v)===String(val)?' selected':''}>${t}</option>`).join('')}</select></label>`;
  }
  function xpPreviewHTML(c,cfgOverride){
    const plan=xpClientPlan(c);
    if(!plan)return '<p class="wu-sub">Klient nie ma jeszcze planu z ćwiczeniami — podgląd pojawi się po ułożeniu planu.</p>';
    const cc={...c,express:cfgOverride||c.express};
    const rows=(plan.days||[]).map((d,i)=>({d,i})).filter(x=>x.d&&!x.d.rest&&(x.d.exercises||[]).length).map(({d,i})=>{
      const name=typeof capDayLabel==='function'?capDayLabel(d,i):(d.day||('Dzień '+(i+1)));
      const f=xpVariantForDay(d,cc,'full'),s=xpVariantForDay(d,cc,'short'),e=xpVariantForDay(d,cc,'express');
      const cell=v=>xpUseful(v,f)||v.kind==='full'?`<b>ok. ${v.estMin} min</b><br><span class="xp-names">${esc(v.items.map(it=>it.name+(v.setsCap?' ×'+it.sets:'')).join(', '))}</span>`:'<span class="xp-names">bez skrótu (dzień już krótki)</span>';
      return `<tr><th scope="row">${esc(name)}</th><td>${cell(f)}</td><td>${cell(s)}</td><td>${cell(e)}</td></tr>`;
    }).join('');
    return `<div class="xp-prev-wrap"><table class="xp-prev"><caption>Podgląd: ${esc(plan.name||'Plan')}</caption><thead><tr><th scope="col">Dzień</th><th scope="col">Pełny</th><th scope="col">Skrócony</th><th scope="col">Express</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }
  /** Ćwiczenia obowiązkowe: lista ćwiczeń z aktywnego planu (unikalne nazwy) z polem wyboru. */
  function xpMustHTML(c,cfg){
    const plan=xpClientPlan(c);if(!plan)return '';
    const names=[];(plan.days||[]).forEach(d=>(d&&d.exercises||[]).forEach(raw=>{const n=xpRawSets(raw).name;if(n&&!names.some(x=>xpKey(x)===xpKey(n)))names.push(n);}));
    if(!names.length)return '';
    return `<fieldset class="xp-must" data-xp-must><legend>Ćwiczenia obowiązkowe — zostają w każdym krótszym wariancie</legend>
      ${names.map(n=>`<label class="cg-opt"><input type="checkbox" data-xp-field="must" value="${esc(n)}"${xpIsMust(cfg,n)?' checked':''}><span>${esc(n)}</span></label>`).join('')}
    </fieldset>`;
  }
  function xpCardHTML(c){
    const st=xpState(c);
    const cfg=st?st.cfg:xpCfg(c);
    if(!st){
      return `<section class="wu-card xp-card" id="xp-card" aria-labelledby="xp-title">
        <div class="wu-head"><h3 id="xp-title" class="cp-section-title" style="margin:0;">KRÓTSZE TRENINGI (PROGRESS EXPRESS)</h3>
          <button type="button" class="btn btn-ghost btn-sm" data-act="xp-edit" data-cid="${esc(c.id)}">${cfg.on?'Zmień':'Ustaw'}</button></div>
        ${cfg.on?`<p class="wu-sub">Włączone. Skrócony: pierwsze ${cfg.short.ex} ćw.${cfg.short.sets?', maks. '+cfg.short.sets+' serie':''} · Express: pierwsze ${cfg.express.ex} ćw., maks. ${cfg.express.sets} serie. Klient wybiera wariant na ekranie „Dzisiaj”.</p>`
          :`<p class="wu-sub">Wyłączone. Klient widzi tylko pełny trening.</p>`}
      </section>`;
    }
    const exOpts=n=>Array.from({length:n},(_,i)=>[i+1,'pierwsze '+(i+1)]);
    return `<section class="wu-card xp-card is-editing" id="xp-card" aria-labelledby="xp-title">
      <div class="wu-head"><h3 id="xp-title" class="cp-section-title" style="margin:0;">KRÓTSZE TRENINGI — USTALENIE TRENERA</h3></div>
      <label class="xp-on"><input type="checkbox" data-xp-field="on" ${cfg.on?'checked':''}> <span><b>Pozwól klientowi wybrać krótszy trening</b><br><span class="wu-sub">Kolejność ćwiczeń w planie = priorytet. Najważniejsze ćwiczenia ustaw na początku dnia. Rozgrzewka zostaje w każdym wariancie, super-serii nie rozcinamy.</span></span></label>
      <div class="xp-rules">
        <fieldset><legend>Skrócony (ok. 30 min)</legend>${xpSel('short.ex',cfg.short.ex,exOpts(8),'Ćwiczenia')}${xpSel('short.sets',cfg.short.sets,[[0,'wszystkie'],[2,'maks. 2'],[3,'maks. 3'],[4,'maks. 4']],'Serie')}</fieldset>
        <fieldset><legend>Express (ok. 15 min)</legend>${xpSel('express.ex',cfg.express.ex,exOpts(6),'Ćwiczenia')}${xpSel('express.sets',cfg.express.sets,[[1,'maks. 1'],[2,'maks. 2'],[3,'maks. 3']],'Serie')}</fieldset>
        <fieldset data-xp-easy><legend>„Mam dziś mniej energii”</legend>
          <label class="xp-on"><input type="checkbox" data-xp-field="easy.on" ${cfg.easy.on?'checked':''}> <span>Pokaż klientowi lżejszy wariant</span></label>
          ${xpSel('easy.load',cfg.easy.load,XP_EASY_LOAD.map(v=>[v,v?'−'+v+'%':'bez zmiany']),'Ciężar')}${xpSel('easy.sets',cfg.easy.sets,[[0,'wszystkie'],[2,'maks. 2'],[3,'maks. 3']],'Serie')}${xpSel('easy.rir',cfg.easy.rir,[[0,'bez zmiany'],[1,'+1'],[2,'+2']],'Zapas powt.')}
        </fieldset>
      </div>
      ${xpMustHTML(c,cfg)}
      ${xpPreviewHTML(c,cfg)}
      ${st.error?`<p class="wu-err" role="alert">${esc(st.error)}</p>`:''}
      <div class="wu-actions">
        <button type="button" class="btn btn-ghost" data-act="xp-cancel">Anuluj</button>
        <button type="button" class="btn btn-primary" data-act="xp-save"${st.saving?' disabled':''}>${st.saving?'Zapisuję…':'Zapisz'}</button>
      </div>
    </section>`;
  }
  function xpRender(c){
    const host=document.getElementById('xp-card');
    if(host)host.outerHTML=xpCardHTML(c);
    else{
      const wu=document.getElementById('wu-card');
      if(wu)wu.insertAdjacentHTML('afterend',xpCardHTML(c));
      else{const body=document.getElementById('cp-body');if(!body)return;body.insertAdjacentHTML('afterbegin',xpCardHTML(c));}
    }
    document.querySelectorAll('#xp-card [data-xp-field]').forEach(el=>{el.onchange=()=>{
      const st=xpState(c);if(!st)return;
      const f=el.dataset.xpField;
      if(f==='on')st.cfg.on=!!el.checked;
      else if(f==='easy.on')st.cfg.easy.on=!!el.checked;
      else if(f==='must'){const n=el.value;st.cfg.must=(st.cfg.must||[]).filter(m=>xpKey(m)!==xpKey(n));if(el.checked)st.cfg.must.push(n);}
      else{const [k,p]=f.split('.');st.cfg[k][p]=parseInt(el.value,10)||0;}
      xpRender(c);
      const again=f==='must'?null:document.querySelector(`#xp-card [data-xp-field="${f}"]`);if(again)again.focus();
    };});
  }
  const cur=()=>clientById(window._xpEdit&&window._xpEdit.clientId);
  async function xpSave(){
    const st=window._xpEdit;const c=cur();if(!st||!c||st.saving)return;
    const prev=c.express;
    c.express={on:!!st.cfg.on,short:{ex:st.cfg.short.ex,sets:st.cfg.short.sets},express:{ex:st.cfg.express.ex,sets:st.cfg.express.sets},
      must:(st.cfg.must||[]).slice(0,30),easy:{on:!!st.cfg.easy.on,load:st.cfg.easy.load,sets:st.cfg.easy.sets,rir:st.cfg.easy.rir},updatedAt:new Date().toISOString()};
    st.saving=true;st.error='';xpRender(c);
    let ok=false;
    try{ok=typeof persistById==='function'?!!(await persistById('clients',c)):false;}catch(e){ok=false;}
    if(!ok){c.express=prev;st.saving=false;st.error='Nie udało się zapisać. Sprawdź połączenie i spróbuj ponownie.';xpRender(c);return;}
    window._xpEdit=null;xpRender(c);
    if(typeof notify==='function')notify(c.express.on?'Krótsze treningi włączone — klient wybierze wariant na „Dzisiaj”':'Krótsze treningi wyłączone');
  }
  if(typeof uiAction==='function'){
    uiAction('xp-edit',d=>{const c=clientById(d.cid);if(!c)return;window._xpEdit={clientId:c.id,cfg:JSON.parse(JSON.stringify(xpCfg(c)))};xpRender(c);});
    uiAction('xp-cancel',()=>{const c=cur();window._xpEdit=null;if(c)xpRender(c);});
    uiAction('xp-save',()=>{xpSave();});
  }
  // Karta pod rozgrzewką na zakładce „Plan” w profilu klienta (warmup.js opakowuje renderCPPlan wcześniej).
  const orig=window.renderCPPlan;
  if(typeof orig==='function'&&!orig._xp){
    const wrapped=function(c){const r=orig.apply(this,arguments);try{if(c&&c.id)xpRender(c);}catch(e){}return r;};
    wrapped._xp=true;wrapped._wu=orig._wu;
    window.renderCPPlan=wrapped;
  }

  /* Lżejszy dzień nie jest bazą progresji ani sygnałem regresu. Silnik progresji (01-core.js) jest zamrożony, więc
     filtrujemy WEJŚCIE: exerciseLoadHistory dostaje pulę sesji bez planSnapshot.variant.kind==='easy'. Historia
     (csExHistory, podgląd Trening Live) prosi o pełną listę przez opts.includeEasy. */
  const xpIsEasySession=s=>!!(s&&s.planSnapshot&&s.planSnapshot.variant&&s.planSnapshot.variant.kind==='easy');
  const origHist=window.exerciseLoadHistory;
  if(typeof origHist==='function'&&!origHist._xp){
    const wrapped=function(clientId,name,aliases,opts){
      opts=opts||{};
      if(opts.includeEasy)return origHist.call(this,clientId,name,aliases,opts);
      const pool=opts.sessions||window.SE||[];
      if(!pool.some(xpIsEasySession))return origHist.call(this,clientId,name,aliases,opts);
      return origHist.call(this,clientId,name,aliases,Object.assign({},opts,{sessions:pool.filter(s=>!xpIsEasySession(s))}));
    };
    wrapped._xp=true;window.exerciseLoadHistory=wrapped;
  }
  /* Progress Lab A03-04: skrócenie W TRAKCIE treningu („Mam mniej czasu — skróć resztę”). Zostają: bieżące ćwiczenie,
   * ćwiczenia już zaczęte, pierwsze N ćwiczeń wariantu skróconego trenera i ćwiczenia obowiązkowe (must). Reszta
   * niezaczętych = pominięte z powodem „Brak czasu” (ten sam zapis co ręczne pominięcie, trener widzi powód). */
  function xpShortenPlan(cw,c){
    if(!cw||!cw.began)return [];
    const cfg=xpCfg(c);if(!cfg.on)return [];
    return (cw.exercises||[]).map((ex,i)=>({ex,i})).filter(({ex,i})=>i>cw.exIdx&&!ex.skipped&&!(ex.sets||[]).some(s=>s.done)
      &&i>=cfg.short.ex&&!xpIsMust(cfg,ex.plannedName||ex.name));
  }
  function xpShortenAvail(){const cw=window._cw;const c=cw&&clientById(window._clientId);return !!(c&&xpShortenPlan(cw,c).length);}
  function xpShortenSheetBody(){
    const cw=window._cw;const c=cw&&clientById(window._clientId);const list=c?xpShortenPlan(cw,c):[];
    const esc=s=>String(s||'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
    if(!list.length)return '<p class="cs-sheet-text">Nie ma już czego skrócić.</p><button type="button" class="cs-btn cs-btn-primary" onclick="cwSheetClose()">Wróć do treningu</button>';
    return `<p class="cs-sheet-text">Pominiemy ${list.length===1?'to ćwiczenie':'te ćwiczenia'} (trener zobaczy powód „Brak czasu”). Ćwiczenia ważne dla trenera zostają.</p>
      <ul class="cs-sheet-list" data-xp-shorten-list>${list.map(({ex})=>`<li>${esc(ex.name)}</li>`).join('')}</ul>
      <button type="button" class="cs-btn cs-btn-primary" data-xp-shorten-go onclick="xpShortenRest()">Skróć trening</button>
      <button type="button" class="cs-btn cs-btn-ghost" data-cs-sheet-first onclick="cwSheetClose()">Anuluj</button>`;
  }
  function xpShortenRest(){
    const cw=window._cw;const c=cw&&clientById(window._clientId);if(!c)return false;
    const list=xpShortenPlan(cw,c);if(!list.length)return false;
    list.forEach(({ex})=>{ex.skipped=true;ex.skipReason='Brak czasu';});
    cw.variantShortened={at:new Date().toISOString(),omitted:list.map(({ex})=>ex.name)};
    cw.sheet=null;if(typeof cwQueuePersist==='function')cwQueuePersist(cw,'in_progress');
    if(typeof cwRender==='function')cwRender();
    if(typeof notify==='function')notify('Skrócono trening — zostało '+(cw.exercises||[]).filter(e=>!e.skipped).length+' ćwiczeń.');
    return true;
  }
  Object.assign(window,{xpApplyEasy,xpShortenPlan,xpShortenAvail,xpShortenSheetBody,xpShortenRest,xpIsEasySession,xpPainToday,xpIsMust,xpEasyKg,XP_KINDS,xpCfg,xpCount,xpEstMin,xpVariantForDay,xpUseful,xpApply,xpApplyPending,xpSummary,xpTodayHTML,xpOpen,xpClose,xpStart,xpCardHTML,xpPreviewHTML,xpSave});
})();
