/* Progress Strength AI — etap 4: decyzje trenera w „Progres ćwiczeń — decyzje” (karta klienta → Trening).
 *
 * Trener przy każdej sugestii: „Ustaw w planie: X kg” (= przyjęcie, gdy sugestia zmienia ciężar) albo „Przyjmij”,
 * „Zmień” (własny ciężar → plan), „Odrzuć” (opcjonalny powód). Każda decyzja = dokument `progressDecisions`
 * (tylko trener-właściciel; klient nie ma dostępu). Odrzucona sugestia chowa się, dopóki nie zmieni się stan ćwiczenia
 * (nowy trening / inny ciężar / inna akcja) — „Przywróć” ją pokazuje. Nic nie zmienia się w planie bez kliknięcia trenera.
 * Plan zmienia wyłącznie istniejące cpApplyPlanKg (transakcja z kontrolą, że plan się nie zmienił).
 */
(function(){
  'use strict';
  const COL='progressDecisions';
  const DEC_LABEL={accepted:'Przyjęta',modified:'Zmieniona',rejected:'Odrzucona'};
  window.PROGRESS_DECISIONS=window.PROGRESS_DECISIONS||[];
  const esc=s=>typeof escHtml==='function'?escHtml(s):String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const num=v=>{const x=parseFloat(String(v==null?'':v).replace(',','.'));return Number.isFinite(x)?x:null;};
  const fmtKg=v=>v==null?'—':String(Math.round(v*100)/100).replace('.',',')+' kg';
  const key=n=>typeof exerciseNameKey==='function'?exerciseNameKey(n):String(n||'').trim().toLowerCase();

  /** Stan ćwiczenia, do którego odnosi się sugestia: nowy trening albo inna akcja = nowa sugestia. */
  function pdStateKey(rec){
    const f=rec&&rec.facts||{};
    return [f.n||0,f.lastKg==null?'':f.lastKg,f.lastReps==null?'':f.lastReps,rec&&rec.action||''].join('|');
  }
  function pdList(clientId){
    return (window.PROGRESS_DECISIONS||[]).filter(d=>d&&d.clientId===clientId)
      .sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
  }
  function pdRejected(clientId,planId,name,rec){
    const sk=pdStateKey(rec);
    return pdList(clientId).find(d=>d.decision==='rejected'&&!d.restored&&d.planId===(planId||'')&&key(d.exercise)===key(name)&&d.stateKey===sk)||null;
  }
  function pdRecFor(clientId,name){
    try{
      const b=typeof composeClientNextSessionBrief==='function'?composeClientNextSessionBrief(clientId):null;
      return ((b&&b.recs)||[]).find(r=>r&&key(r.name||(r.facts&&r.facts.name))===key(name))||null;
    }catch(e){return null;}
  }
  function pdPlanInfo(clientId,name,rec){
    const plan=typeof latestClientPlan==='function'?latestClientPlan(clientId):null;
    if(!plan)return {plan:null,refs:[],planKg:null,pct:false};
    const refs=typeof cpPlanExerciseRef==='function'?cpPlanExerciseRef(plan,name,rec&&rec.exerciseId):[];
    const wIdx=typeof cpPlanWeekIdx==='function'?cpPlanWeekIdx(clientId,plan):0;
    const planKg=refs.length&&typeof cpPlanEffectiveKg==='function'?cpPlanEffectiveKg(refs[0].raw,plan,wIdx):null;
    return {plan,refs,planKg,pct:refs.some(r=>r.parsed&&r.parsed.pct1rm)};
  }

  /** Dokument decyzji: dane wejściowe, sugestia z regułą, decyzja trenera. */
  function pdBuild(o){
    const rec=o.rec||{};const f=rec.facts||{};
    const now=new Date().toISOString();
    return {
      id:'pd_'+o.clientId+'_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),
      trainerId:window._uid||'',clientId:o.clientId,planId:o.planId||'',
      exercise:String(o.name||'').slice(0,200),exerciseId:String(rec.exerciseId||'').slice(0,200),
      suggestion:{action:rec.action||'',engineAction:rec.engineAction||rec.action||'',gate:rec.gate||'',
        rule:String((rec.reasons&&rec.reasons[0])||'').slice(0,400),suggestedKg:o.suggestedKg==null?null:o.suggestedKg},
      input:{lastKg:f.lastKg==null?null:f.lastKg,lastReps:f.lastReps==null?null:f.lastReps,lastRir:f.lastRir==null?null:f.lastRir,
        target:f.target==null?null:f.target,n:f.n||0,rirKnown:!!f.rirKnown,profile:(rec.rules&&rec.rules.profile)||'standard'},
      decision:o.decision,fromKg:o.fromKg==null?null:o.fromKg,toKg:o.toKg==null?null:o.toKg,
      note:String(o.note||'').trim().slice(0,300),stateKey:pdStateKey(rec),restored:false,createdAt:now,updatedAt:now
    };
  }
  let warned=false;
  async function pdSave(doc){
    window.PROGRESS_DECISIONS.push(doc);
    let ok=false;
    try{ok=typeof persistById==='function'?!!(await persistById(COL,doc)):false;}catch(e){ok=false;}
    if(!ok){doc._local=true;if(!warned&&typeof notify==='function'){warned=true;notify('Decyzja zapamiętana tylko na tym urządzeniu — historia zapisze się po wdrożeniu reguł (pilot.sh rules).');}}
    return doc;
  }
  async function pdPatch(doc,patch){
    Object.assign(doc,patch,{updatedAt:new Date().toISOString()});
    if(doc._local)return doc;
    try{if(typeof persistById==='function')await persistById(COL,doc);}catch(e){}
    return doc;
  }

  function rerender(clientId){
    const c=(window.CL||[]).find(x=>x&&x.id===clientId);
    try{if(c&&typeof renderCPProgress==='function')renderCPProgress(c);}catch(e){}
    const panel=document.querySelector('.cp-pd-panel');
    if(panel&&typeof window.cpProgressDecisionsHtml==='function'){const t=document.createElement('div');t.innerHTML=window.cpProgressDecisionsHtml(clientId);if(t.firstElementChild)panel.replaceWith(t.firstElementChild);}
  }

  function historyHTML(clientId){
    const list=pdList(clientId).slice(0,20);
    if(!list.length)return '';
    const day=s=>{const d=new Date(s);return isNaN(d)?'':d.toLocaleDateString('pl',{day:'2-digit',month:'2-digit'});};
    return `<details class="cp-pd-histlog" data-pd-history><summary>Historia decyzji (${list.length})</summary><ul>${list.map(d=>{
      const s=d.suggestion||{};
      const change=d.decision==='rejected'?'':(d.fromKg!=null||d.toKg!=null?` · ${esc(fmtKg(d.fromKg))} → ${esc(fmtKg(d.toKg))}`:'');
      return `<li data-pd-dec="${esc(d.decision)}"><b>${esc(day(d.createdAt))}</b> ${esc(d.exercise)} · sugestia: ${esc(s.action||'—')} · <span class="cp-pd-dec is-${esc(d.decision)}">${esc(DEC_LABEL[d.decision]||d.decision)}</span>${change}${d.note?` · „${esc(d.note)}”`:''}${d.restored?' · przywrócona':''}${d.undone?' · cofnięta':''}${d._local?' · tylko na tym urządzeniu':''}</li>`;
    }).join('')}</ul></details>`;
  }

  /** Owija listę decyzji: przyciski Przyjmij / Zmień / Odrzuć, ukrycie odrzuconych, historia. */
  function wrapPanel(base){
    const fn=function(clientId){
      const html=base.apply(this,arguments);
      if(!html||typeof document==='undefined'||!document.createElement)return html;
      const t=document.createElement('div');t.innerHTML=html;
      const panel=t.firstElementChild;if(!panel)return html;
      panel.setAttribute('data-pd-client',clientId);
      panel.querySelectorAll('.cp-pd-row[data-pd-ex]').forEach(row=>{
        const name=row.getAttribute('data-pd-ex');
        const rec=pdRecFor(clientId,name);
        const info=pdPlanInfo(clientId,name,rec);
        const rej=rec&&pdRejected(clientId,info.plan&&info.plan.id,name,rec);
        if(rej){
          row.classList.add('is-rejected');
          row.innerHTML=`<div class="cp-pd-head"><span class="cp-pd-name">${esc(name)}</span></div>
            <div class="cp-pd-why">Sugestia odrzucona${rej.note?` („${esc(rej.note)}”)`:''} — wróci po kolejnym treningu. <button type="button" class="btn btn-ghost btn-sm" data-pd-restore="${esc(rej.id)}">Przywróć</button></div>`;
          return;
        }
        const box=row.querySelector('[data-pd-status]');if(!box)return;
        const msg=box.querySelector('[data-pd-msg]');
        const btns=document.createElement('span');btns.className='cp-pd-btns';
        const hasApply=!!box.querySelector('[data-pd-apply]');
        const done=!!box.querySelector('.cp-pd-done');
        if(!hasApply&&!done)btns.insertAdjacentHTML('beforeend',`<button type="button" class="btn btn-ghost btn-sm" data-pd-accept>Przyjmij</button>`);
        if(!done&&info.plan&&info.refs.length&&!info.pct)btns.insertAdjacentHTML('beforeend',`<button type="button" class="btn btn-ghost btn-sm" data-pd-modify>Zmień</button>`);
        if(!done)btns.insertAdjacentHTML('beforeend',`<button type="button" class="btn btn-ghost btn-sm" data-pd-reject>Odrzuć</button>`);
        box.insertBefore(btns,msg);
        const form=document.createElement('div');form.className='cp-pd-form';form.hidden=true;form.setAttribute('data-pd-form','');
        box.parentNode.insertBefore(form,box.nextSibling);
        row.setAttribute('data-pd-plan',info.plan?info.plan.id:'');
        row.setAttribute('data-pd-plankg',info.planKg==null?'':String(info.planKg));
      });
      if(typeof window.progressFatigueHTML==='function'){try{panel.insertAdjacentHTML('beforeend',window.progressFatigueHTML(clientId));}catch(e){}}
      if(typeof window.progressDeloadHTML==='function'){try{panel.insertAdjacentHTML('beforeend',window.progressDeloadHTML(clientId));}catch(e){}}
      if(typeof window.progressVoiceToggleHTML==='function'){try{panel.insertAdjacentHTML('beforeend',window.progressVoiceToggleHTML(clientId));}catch(e){}}
      if(typeof window.progressVolumeHTML==='function'){try{panel.insertAdjacentHTML('beforeend',window.progressVolumeHTML(clientId));}catch(e){}}
      panel.insertAdjacentHTML('beforeend',historyHTML(clientId));
      return panel.outerHTML;
    };
    fn._pd=true;return fn;
  }

  function wrapApply(base){
    const fn=async function(btn,isUndo){
      const d=btn&&btn.dataset||{};
      const res=await base.apply(this,arguments);
      if(!res)return res;
      const k=(d.plan||'')+'|'+(d.name||'');
      const last=(window._pdLast=window._pdLast||{});
      if(isUndo){if(last[k])await pdPatch(last[k],{undone:true});delete last[k];return res;}
      const rec=pdRecFor(d.client,d.name);
      const mode=d.pdMode==='modify'?'modified':'accepted';
      const suggestedKg=mode==='modified'?num(d.pdSuggested):num(d.kg);
      last[k]=await pdSave(pdBuild({clientId:d.client,planId:d.plan,name:d.name,rec,decision:mode,fromKg:d.expect===''?null:num(d.expect),toKg:num(d.kg),suggestedKg,note:d.pdNote||''}));
      return res;
    };
    fn._pd=true;return fn;
  }

  function rowCtx(el){
    const row=el.closest('.cp-pd-row');const panel=el.closest('.cp-pd-panel');
    if(!row||!panel)return null;
    return {row,panel,clientId:panel.getAttribute('data-pd-client'),name:row.getAttribute('data-pd-ex'),planId:row.getAttribute('data-pd-plan')||'',planKg:num(row.getAttribute('data-pd-plankg')),form:row.querySelector('[data-pd-form]')};
  }
  document.addEventListener('click',async e=>{
    const t=e.target&&e.target.closest?e.target.closest('[data-pd-accept],[data-pd-modify],[data-pd-reject],[data-pd-restore],[data-pd-do],[data-pd-cancel]'):null;
    if(!t)return;
    e.stopPropagation();
    if(t.hasAttribute('data-pd-restore')){
      const doc=(window.PROGRESS_DECISIONS||[]).find(x=>x.id===t.getAttribute('data-pd-restore'));
      const panel=t.closest('.cp-pd-panel');
      if(doc){await pdPatch(doc,{restored:true});rerender(panel&&panel.getAttribute('data-pd-client')||doc.clientId);}
      return;
    }
    const c=rowCtx(t);if(!c)return;
    const rec=pdRecFor(c.clientId,c.name);
    if(t.hasAttribute('data-pd-cancel')){c.form.hidden=true;c.form.innerHTML='';return;}
    if(t.hasAttribute('data-pd-accept')){
      t.disabled=true;
      await pdSave(pdBuild({clientId:c.clientId,planId:c.planId,name:c.name,rec,decision:'accepted',fromKg:c.planKg,toKg:c.planKg}));
      rerender(c.clientId);return;
    }
    if(t.hasAttribute('data-pd-modify')){
      const sug=typeof cpProgressTargetKg==='function'?cpProgressTargetKg(rec,c.name):null;
      c.form.hidden=false;
      c.form.innerHTML=`<label>Ciężar w planie (kg) <input type="number" inputmode="decimal" step="0.5" min="0" max="500" data-pd-kg value="${esc(sug!=null?sug:(c.planKg!=null?c.planKg:''))}"></label>
        <label>Powód <em>opcjonalnie</em> <input type="text" maxlength="300" data-pd-note></label>
        <button type="button" class="btn btn-primary btn-sm" data-pd-do="modify">Zapisz w planie</button> <button type="button" class="btn btn-ghost btn-sm" data-pd-cancel>Anuluj</button>`;
      c.form.querySelector('[data-pd-kg]').focus();return;
    }
    if(t.hasAttribute('data-pd-reject')){
      c.form.hidden=false;
      c.form.innerHTML=`<label>Dlaczego odrzucasz? <em>opcjonalnie</em> <input type="text" maxlength="300" data-pd-note placeholder="np. technika jeszcze niepewna"></label>
        <button type="button" class="btn btn-primary btn-sm" data-pd-do="reject">Odrzuć sugestię</button> <button type="button" class="btn btn-ghost btn-sm" data-pd-cancel>Anuluj</button>`;
      c.form.querySelector('[data-pd-note]').focus();return;
    }
    const act=t.getAttribute('data-pd-do');
    const note=(c.form.querySelector('[data-pd-note]')||{}).value||'';
    if(act==='reject'){
      t.disabled=true;
      await pdSave(pdBuild({clientId:c.clientId,planId:c.planId,name:c.name,rec,decision:'rejected',fromKg:c.planKg,toKg:c.planKg,note,
        suggestedKg:typeof cpProgressTargetKg==='function'?cpProgressTargetKg(rec,c.name):null}));
      rerender(c.clientId);return;
    }
    if(act==='modify'){
      const kg=num((c.form.querySelector('[data-pd-kg]')||{}).value);
      const msg=c.row.querySelector('[data-pd-msg]');
      if(kg==null||kg<=0||kg>500){if(msg)msg.textContent='Wpisz ciężar od 0,5 do 500 kg.';return;}
      if(c.planKg!=null&&Math.abs(kg-c.planKg)<0.001){if(msg)msg.textContent='Ten ciężar już jest w planie.';return;}
      const fake={dataset:{client:c.clientId,plan:c.planId,name:c.name,exid:(rec&&rec.exerciseId)||'',kg:String(kg),expect:c.planKg==null?'':String(c.planKg),
        pdMode:'modify',pdNote:note,pdSuggested:String(typeof cpProgressTargetKg==='function'?(cpProgressTargetKg(rec,c.name)??''):'')},
        closest:sel=>t.closest(sel),disabled:false};
      t.disabled=true;
      const ok=await window.cpApplyPlanKg(fake);
      if(!ok){t.disabled=false;return;}
      rerender(c.clientId);
    }
  },true);

  /** Wczytanie decyzji trenera (index.html, po zalogowaniu; bez blokowania startu). */
  async function pdTrainerLoad(read){
    try{const rows=await read();if(Array.isArray(rows)){const uid=window._uid;window.PROGRESS_DECISIONS=rows.filter(d=>d&&d.trainerId===uid&&d.id);}}catch(e){/* brak reguł → historia tylko w tej sesji */}
  }

  function install(){
    if(typeof window.cpProgressDecisionsHtml==='function'&&!window.cpProgressDecisionsHtml._pd)window.cpProgressDecisionsHtml=wrapPanel(window.cpProgressDecisionsHtml);
    if(typeof window.cpApplyPlanKg==='function'&&!window.cpApplyPlanKg._pd)window.cpApplyPlanKg=wrapApply(window.cpApplyPlanKg);
  }
  install();
  Object.assign(window,{pdTrainerLoad,pdBuild,pdStateKey,pdRejected,pdList,progressDecisionsInstall:install});
})();
