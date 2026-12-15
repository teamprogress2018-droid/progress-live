// ════════════════════════════════════════
// OŚ CZASU KLIENTA — agregacja istniejących zdarzeń
// ════════════════════════════════════════
window.CLIENT_TIMELINE = window.CLIENT_TIMELINE || {}; // clientId -> [{id,text,type,date}]

const CP_TL_FILTERS=[
  {id:'all',label:'Wszystko'},
  {id:'trening',label:'Trening'},
  {id:'pomiar',label:'Pomiary'},
  {id:'checkin',label:'Check-in'},
  {id:'plan',label:'Plan'},
  {id:'notatka',label:'Notatki'},
  {id:'platnosc',label:'Płatności'},
  {id:'rekord',label:'Rekordy'}
];
const CP_TL_KIND_LABEL={trening:'Trening',pomiar:'Pomiar',checkin:'Check-in',plan:'Plan',notatka:'Notatka',platnosc:'Płatność',rekord:'Rekord'};

function safeEscSnippet(text,max){
  return escHtml(String(text||'').slice(0,Math.max(0,max||0)));
}
window.safeEscSnippet=safeEscSnippet;

function cpTlYmd(raw){
  const s=String(raw||'');
  const m=s.match(/(\d{4}-\d{2}-\d{2})/);
  if(m)return m[1];
  const t=new Date(s);
  if(!isNaN(t.getTime())){
    const p=n=>String(n).padStart(2,'0');
    return t.getFullYear()+'-'+p(t.getMonth()+1)+'-'+p(t.getDate());
  }
  return '';
}
function cpTlDayLabel(raw){
  const y=cpTlYmd(raw);
  if(!y)return '';
  const p=y.split('-');
  return p[2]+'.'+p[1];
}
function cpTlSortKey(raw){
  const s=String(raw||'');
  if(/^\d{4}-\d{2}-\d{2}T/.test(s))return s;
  const y=cpTlYmd(s);
  if(y)return y+'T12:00:00';
  return s;
}
function cpTlClip(s,n){
  const t=String(s||'').replace(/\s+/g,' ').trim();
  if(t.length<=n)return t;
  return t.slice(0,Math.max(0,n-1)).trim()+'…';
}
function cpTlDeltaStr(cur,prev,unit){
  const a=parseFloat(cur),b=parseFloat(prev);
  if(!Number.isFinite(a)||!Number.isFinite(b))return '';
  const d=Math.round((a-b)*10)/10;
  if(!d)return '';
  return (d>0?'+':'')+d+(unit?' '+unit:'');
}
function cpTlSessionHighlight(s,clientId){
  const title=typeof sessionTitle==='function'?sessionTitle(s):(s.type||s.title||'Trening');
  let best=null,bestEx=null,bestVol=-1;
  (s.exercises||[]).forEach(ex=>{
    if(typeof isWeightLoadUnit==='function'&&!isWeightLoadUnit(typeof exLoadUnit==='function'?exLoadUnit(ex):'kg'))return;
    const sets=typeof exerciseLoggedSets==='function'?exerciseLoggedSets(ex):(Array.isArray(ex.sets)?ex.sets:[]);
    sets.forEach(st=>{
      if(typeof isWorkingSet==='function'&&!isWorkingSet(st))return;
      const kg=parseFloat(st&&st.kg),reps=parseFloat(st&&st.reps);
      if(!Number.isFinite(kg)||kg<=0||!Number.isFinite(reps)||reps<=0)return;
      const vol=kg*reps;
      if(vol>bestVol){bestVol=vol;best=st;bestEx=ex;}
    });
  });
  if(!best||!bestEx)return{fact:title,extra:''};
  const load=typeof formatSetLoad==='function'?formatSetLoad(best.kg,best.reps,bestEx):(best.kg+' kg × '+best.reps);
  const fact=(bestEx.name||title)+' · '+load;
  let extra='';
  const hist=typeof exerciseLoadHistory==='function'?exerciseLoadHistory(clientId,bestEx.name,null,{limit:0,exerciseId:bestEx.exerciseId}):[];
  const sessDate=String(s.date||'');
  let prev=null;
  const idx=hist.findIndex(h=>h.sessionId&&h.sessionId===s.id);
  if(idx>=0)prev=hist[idx+1]||null;
  else prev=hist.find(h=>String(h.date||'')<sessDate)||null;
  if(prev&&prev.sets&&prev.sets.length){
    const work=(prev.sets||[]).filter(st=>typeof isWorkingSet!=='function'||isWorkingSet(st));
    const last=(work.length?work:prev.sets)[(work.length?work:prev.sets).length-1];
    if(last){
      const pkg=parseFloat(last.kg),pr=parseFloat(last.reps);
      const kg=parseFloat(best.kg),reps=parseFloat(best.reps);
      if(Number.isFinite(pkg)&&Number.isFinite(pr)&&Number.isFinite(kg)&&Number.isFinite(reps)){
        if(kg===pkg&&reps!==pr){const d=reps-pr;extra=(d>0?'+':'')+d+' powt.';}
        else if(reps===pr&&kg!==pkg){const d=Math.round((kg-pkg)*10)/10;extra=(d>0?'+':'')+d+' kg';}
      }
    }
  }
  return{fact,extra};
}
function cpTlRecordEvents(clientId){
  const logged=(window.SE||[]).filter(s=>s&&s.clientId===clientId&&(typeof isLoggedWorkout==='function'?isLoggedWorkout(s):(s.source==='live'||s.source==='client'||s.source==='sala'||s.source==='homework')));
  const names=[];
  const seen=new Set();
  logged.forEach(s=>(s.exercises||[]).forEach(ex=>{
    const n=String(ex&&ex.name||'').trim();
    const k=n.toLowerCase();
    if(!n||seen.has(k))return;
    if(typeof isWeightLoadUnit==='function'&&!isWeightLoadUnit(typeof exLoadUnit==='function'?exLoadUnit(ex):'kg'))return;
    seen.add(k);names.push(n);
  }));
  const out=[];
  names.forEach(name=>{
    const rows=typeof loggedSetRows==='function'?loggedSetRows(clientId,name,logged).slice():[];
    rows.sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||String(a.createdAt||'').localeCompare(String(b.createdAt||''))||((a.setNo||0)-(b.setNo||0)));
    let best=null;
    rows.forEach(row=>{
      if(!best){best=row;return;}
      const beats=typeof setBeatsPR==='function'?setBeatsPR(best,row.kg,row.reps):(row.epley!=null&&best.epley!=null&&row.epley>best.epley+0.05);
      if(beats){
        const load=typeof formatSetLoad==='function'?formatSetLoad(row.kg,row.reps,name):(row.kg+' kg × '+row.reps);
        out.push({
          id:'tl_pr_'+clientId+'_'+(row.sessionId||'')+'_'+name+'_'+row.date,
          kind:'rekord',
          date:row.date||'',
          fact:name+' · '+load,
          extra:''
        });
        best=row;
      }
    });
  });
  return out;
}
function collectCpTimelineEvents(clientId){
  const id=String(clientId||'');
  const events=[];
  if(!id)return events;
  const sessions=(window.SE||[]).filter(s=>s&&s.clientId===id);
  sessions.forEach(s=>{
    const logged=typeof isLoggedWorkout==='function'?isLoggedWorkout(s):(s.source==='live'||s.source==='client'||s.source==='sala'||s.source==='homework');
    if(!logged)return;
    const hi=cpTlSessionHighlight(s,id);
    events.push({id:'tl_wo_'+s.id,kind:'trening',date:s.date+(s.time?('T'+s.time+':00'):''),fact:hi.fact,extra:hi.extra});
  });
  const metrics=(window.METRIC_ENTRIES||[]).filter(e=>e&&e.clientId===id&&e.values);
  const groups=typeof allMetricGroups==='function'?allMetricGroups():[];
  metrics.forEach(m=>{
    const vals=m.values||{};
    const mid=vals.m1!=null?'m1':Object.keys(vals).find(k=>vals[k]!=null&&vals[k]!=='');
    if(!mid)return;
    const g=groups.find(gr=>gr.id===m.groupId);
    const def=g&&(g.metrics||[]).find(x=>x.id===mid);
    const name=(def&&def.name)||(m.groupId==='mg1'&&mid==='m1'?'Masa':mid);
    const unit=(def&&def.unit)||(m.groupId==='mg1'&&mid==='m1'?'kg':'');
    const cur=vals[mid];
    const series=metrics.filter(e=>e.groupId===m.groupId&&e.values&&e.values[mid]!=null)
      .slice().sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||String(a.id||'').localeCompare(String(b.id||'')));
    const idx=series.findIndex(e=>e.id===m.id);
    const prev=idx>0?series[idx-1]:null;
    const extra=prev?cpTlDeltaStr(cur,prev.values[mid],unit):'';
    events.push({
      id:'tl_me_'+(m.id||m.date+'_'+m.groupId),
      kind:'pomiar',
      date:m.date||'',
      fact:name+' '+cur+(unit?' '+unit:''),
      extra
    });
  });
  const checkins=((window.CHECKINS&&window.CHECKINS[id])||[]).filter(ci=>ci&&ci.status==='filled');
  checkins.forEach(ci=>{
    const a=ci.answers||{};
    const bits=[];
    if(a.sleep!=null&&a.sleep!=='')bits.push('Sen '+a.sleep+'/5');
    if(a.energy!=null&&a.energy!=='')bits.push('Energia '+a.energy+'/5');
    if(!bits.length&&ci.score!=null)bits.push('Score '+ci.score);
    if(!bits.length)bits.push('Wypełniony');
    events.push({
      id:'tl_ci_'+(ci.id||ci.date),
      kind:'checkin',
      date:ci.date||ci.filledAt||ci.createdAt||'',
      fact:bits.join(' · '),
      extra:''
    });
  });
  (window.PL||[]).filter(p=>p&&p.clientId===id).forEach(p=>{
    if(!p.name)return;
    events.push({
      id:'tl_pl_'+p.id,
      kind:'plan',
      date:p.createdAt||p.updatedAt||'',
      fact:'Przypisano plan: '+p.name,
      extra:p.method||''
    });
  });
  const notes=(window.CLIENT_NOTES&&window.CLIENT_NOTES[id])||[];
  notes.forEach((n,i)=>{
    const text=String(n.text||'').trim();
    if(!text)return;
    events.push({
      id:'tl_note_'+(n.id||i),
      kind:'notatka',
      date:n.createdAt||n.date||'',
      fact:cpTlClip(text,90),
      extra:''
    });
  });
  ((window.CLIENT_TIMELINE&&window.CLIENT_TIMELINE[id])||[]).forEach(e=>{
    const text=String(e.text||'').trim();
    if(!text)return;
    const extra=e.type==='cel'?'Cel':(e.type==='sukces'?'Sukces':'');
    events.push({
      id:e.id,
      kind:'notatka',
      date:e.date||'',
      fact:cpTlClip(text,90),
      extra,
      deletable:true
    });
  });
  const pkgs=(typeof packagesForClient==='function'?packagesForClient(id):(window.PACKAGES||[]).filter(p=>p&&p.clientId===id));
  const pkgIds=new Set(pkgs.map(p=>p&&p.id).filter(Boolean));
  pkgs.forEach(p=>{
    if(!p)return;
    const price=p.price!=null?String(p.price)+' zł':'';
    events.push({
      id:'tl_pkg_'+p.id,
      kind:'platnosc',
      date:p.date||p.createdAt||'',
      fact:(p.title||'Pakiet')+(price?' · '+price:''),
      extra:''
    });
    if(p.paymentRequestedAt){
      events.push({
        id:'tl_pkgreq_'+p.id,
        kind:'platnosc',
        date:p.paymentRequestedAt,
        fact:'Prośba o wpłatę · '+(p.title||'Pakiet'),
        extra:''
      });
    }
  });
  (window.INVOICES||[]).forEach(inv=>{
    if(!inv)return;
    if(!(inv.clientId===id||pkgIds.has(inv.pkgId)))return;
    const amt=inv.amount!=null?String(inv.amount)+' zł':'';
    events.push({
      id:'tl_inv_'+(inv.id||inv.nr),
      kind:'platnosc',
      date:inv.date||inv.createdAt||'',
      fact:('Faktura '+(inv.nr||inv.id||''))+(amt?' · '+amt:''),
      extra:''
    });
  });
  cpTlRecordEvents(id).forEach(e=>events.push(e));
  events.sort((a,b)=>String(cpTlSortKey(b.date)).localeCompare(String(cpTlSortKey(a.date)))||String(b.id).localeCompare(String(a.id)));
  return events;
}
window.collectCpTimelineEvents=collectCpTimelineEvents;
window.cpTlRecordEvents=cpTlRecordEvents;

function setCpTlFilter(kind){
  window._cpTlFilter=kind||'all';
  window._cpTlLimit=60;
  const id=typeof cpClientId!=='undefined'?cpClientId:null;
  const c=(window.CL||[]).find(x=>x&&x.id===id);
  if(c)renderCPTimelineList(c);
}
function cpTlLoadMore(){
  window._cpTlLimit=120;
  const id=typeof cpClientId!=='undefined'?cpClientId:null;
  const c=(window.CL||[]).find(x=>x&&x.id===id);
  if(c)renderCPTimelineList(c);
}
window.setCpTlFilter=setCpTlFilter;
window.cpTlLoadMore=cpTlLoadMore;

function renderCPTimeline(c){
  if(!c)return;
  if(!CLIENT_TIMELINE[c.id])CLIENT_TIMELINE[c.id]=c.timeline||[];
  if(window._cpTlClientId!==c.id){
    window._cpTlClientId=c.id;
    window._cpTlFilter='all';
    window._cpTlLimit=60;
  }
  const filter=window._cpTlFilter||'all';
  const esc=typeof escHtml==='function'?escHtml:(s=>String(s??''));
  document.getElementById('cp-body').innerHTML=`
    <div class="cp-tl-wrap">
      <div class="cp-section-title">Historia aktywności</div>
      <div class="cp-tl-filters" role="tablist" aria-label="Filtry historii aktywności">
        ${CP_TL_FILTERS.map(f=>`<button type="button" class="cp-tl-filter${filter===f.id?' is-on':''}" data-tl-filter="${esc(f.id)}" onclick="setCpTlFilter('${esc(f.id)}')">${esc(f.label)}</button>`).join('')}
      </div>
      <div id="cp-timeline-list" class="cp-tl-list"></div>
      <div class="cp-tl-add">
        <div class="cp-section-title">Dodaj wpis</div>
        <div class="cp-tl-add-row">
          <select id="ctl-new-type">
            <option value="notatka">Notatka</option>
            <option value="cel">Cel</option>
            <option value="sukces">Sukces</option>
          </select>
          <input type="text" id="ctl-new-text" placeholder="Krótka notatka do osi czasu" onkeydown="if(event.key==='Enter')ctlAddEntry('${esc(c.id)}')">
          <button type="button" class="btn btn-ghost btn-sm" onclick="ctlAddEntry('${esc(c.id)}')">Dodaj</button>
        </div>
      </div>
    </div>`;
  renderCPTimelineList(c);
}

function renderCPTimelineList(c){
  const el=document.getElementById('cp-timeline-list');
  if(!el)return;
  const esc=typeof escHtml==='function'?escHtml:(s=>String(s??''));
  const filter=window._cpTlFilter||'all';
  const limit=Math.min(Math.max(window._cpTlLimit||60,60),120);
  const all=collectCpTimelineEvents(c.id);
  const shown=filter==='all'?all:all.filter(e=>e.kind===filter);
  document.querySelectorAll('.cp-tl-filter').forEach(btn=>{
    btn.classList.toggle('is-on',btn.getAttribute('data-tl-filter')===filter);
  });
  if(!shown.length){
    const lab=(CP_TL_FILTERS.find(f=>f.id===filter)||{}).label||'';
    el.innerHTML=`<div class="cp-tl-empty">${filter==='all'?'Brak zdarzeń w historii klienta.':'Brak zdarzeń w filtrze '+esc(lab)+'.'}</div>`;
    return;
  }
  const rows=shown.slice(0,limit);
  el.innerHTML=rows.map(e=>{
    const day=cpTlDayLabel(e.date);
    const type=CP_TL_KIND_LABEL[e.kind]||e.kind;
    const extra=e.extra?`<span class="cp-tl-dot">•</span><span class="cp-tl-extra">${esc(e.extra)}</span>`:'';
    const del=e.deletable?`<button type="button" class="cp-tl-del" onclick="ctlDeleteEntry('${esc(c.id)}','${esc(e.id)}')" aria-label="Usuń">×</button>`:'';
    const dateHtml=day?`<span class="cp-tl-date">${esc(day)}</span><span class="cp-tl-dot">•</span>`:'';
    return `<div class="cp-tl-row" data-tl-kind="${esc(e.kind)}" data-tl-id="${esc(e.id)}">
      ${dateHtml}
      <span class="cp-tl-type">${esc(type)}</span>
      <span class="cp-tl-dot">•</span>
      <span class="cp-tl-fact">${esc(e.fact||'')}</span>
      ${extra}${del}
    </div>`;
  }).join('')+(shown.length>limit&&limit<120?`<button type="button" class="cp-tl-more" onclick="cpTlLoadMore()">Załaduj więcej</button>`:'');
}

function ctlAddEntry(clientId){
  const text = document.getElementById('ctl-new-text')?.value?.trim();
  const type = document.getElementById('ctl-new-type')?.value || 'notatka';
  if(!text) return;
  if(!CLIENT_TIMELINE[clientId]) CLIENT_TIMELINE[clientId]=[];
  CLIENT_TIMELINE[clientId].unshift({id:newId('ct'), text, type, date:new Date().toISOString()});
  const c = CL.find(x=>x.id===clientId);
  if(c){c.timeline=CLIENT_TIMELINE[clientId];persistById('clients',c);}
  renderCPTimeline(c);
}

function ctlDeleteEntry(clientId, id){
  CLIENT_TIMELINE[clientId] = (CLIENT_TIMELINE[clientId]||[]).filter(e=>e.id!==id);
  const c = CL.find(x=>x.id===clientId);
  if(c){c.timeline=CLIENT_TIMELINE[clientId];persistById('clients',c);}
  renderCPTimeline(c);
}

window.renderCPTimeline=renderCPTimeline;
window.renderCPTimelineList=renderCPTimelineList;
window.ctlAddEntry=ctlAddEntry;
window.ctlDeleteEntry=ctlDeleteEntry;

// ════════════════════════════════════════
// PSYCHO — profil psychodietetyczny klienta
// ════════════════════════════════════════
window.CLIENT_PSYCHO = window.CLIENT_PSYCHO || {}; // clientId -> {habits,diagnosis,psychology,daily:[]}

const PSY_HABIT_LABELS = {binge:'Napady objadania się',snacking:'Niekontrolowane podjadanie',yoyo:'Błędne koło yo-yo',emotional:'Jedzenie emocjonalne',restriction:'Nadmierne restrykcje',social:'Trudności w sytuacjach społecznych'};
const PSY_DIAG_LABELS  = {io:'Insulinooporność',diabetes:'Cukrzyca (t.1 lub t.2)',ibs:'Jelito drażliwe (IBS)',hashimoto:'Hashimoto / niedoczynność',pcos:'PCOS',gluten:'Nietolerancja glutenu/celiakia',lactose:'Nietolerancja laktozy'};
const PSY_BARRIERS = ['Brak czasu','Brak motywacji','Perfekcjonizm (wszystko albo nic)','Strach przed porażką','Porównywanie się z innymi','Trauma związana z odchudzaniem','Problemy emocjonalne z jedzeniem','Presja społeczna'];

function psyGet(clientId){
  if(!CLIENT_PSYCHO[clientId]){
    const c = CL.find(x=>x.id===clientId);
    CLIENT_PSYCHO[clientId] = (c && c.psycho) ? c.psycho : {habits:{},diagnosis:{},psychology:{},daily:[]};
  }
  return CLIENT_PSYCHO[clientId];
}

function psyPersist(clientId){
  const c=CL.find(x=>x.id===clientId);
  if(c){c.psycho=CLIENT_PSYCHO[clientId];persistById('clients',c);}
}

function renderCPPsycho(c){
  if(!c) return;
  const p = psyGet(c.id);
  const todayMood = (p.daily||[]).find(d=>d.date===new Date().toISOString().split('T')[0]);

  const _psyHtml = `
    <div style="background:linear-gradient(135deg,rgba(157,124,244,0.1),rgba(232,48,42,0.06));border:1px solid rgba(157,124,244,0.2);border-radius:10px;padding:14px;margin-bottom:14px;">
      <div style="font-size:10px;color:var(--purple);font-family:'DM Mono',monospace;text-transform:uppercase;letter-spacing:.5px;margin-bottom:10px;">😊 Dzienny tracker nastroju</div>
      <div style="display:flex;gap:6px;justify-content:space-between;margin-bottom:10px;" id="psy-mood-btns">
        ${[[1,'😞','Bardzo zły'],[2,'😕','Zły'],[3,'😐','Neutralny'],[4,'😊','Dobry'],[5,'🤩','Świetny']].map(([v,e,t])=>
          `<button onclick="psySetMood('${c.id}',${v},this)" class="psy-mood-btn" data-v="${v}" title="${t}" style="flex:1;font-size:20px;background:${(todayMood?.mood===v)?'rgba(157,124,244,0.25)':'var(--s3)'};border:1px solid ${(todayMood?.mood===v)?'rgba(157,124,244,0.5)':'var(--border2)'};border-radius:8px;padding:8px 2px;cursor:pointer;">${e}</button>`
        ).join('')}
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div>
          <div style="font-size:10px;color:var(--muted);margin-bottom:4px;">Poziom energii</div>
          <input type="range" id="psy-energy" min="1" max="10" value="${todayMood?.energy||5}" style="width:100%;accent-color:var(--purple);" oninput="document.getElementById('psy-energy-val').textContent=this.value">
          <div style="font-size:10px;color:var(--purple);text-align:right;" id="psy-energy-val">${todayMood?.energy||5}</div>
        </div>
        <div>
          <div style="font-size:10px;color:var(--muted);margin-bottom:4px;">Poziom stresu</div>
          <input type="range" id="psy-stress" min="1" max="10" value="${todayMood?.stress||5}" style="width:100%;accent-color:var(--red);" oninput="document.getElementById('psy-stress-val').textContent=this.value">
          <div style="font-size:10px;color:var(--red);text-align:right;" id="psy-stress-val">${todayMood?.stress||5}</div>
        </div>
      </div>
      <div style="margin-top:10px;">
        <div style="font-size:10px;color:var(--muted);margin-bottom:4px;">Jakość snu (godz.)</div>
        <div style="display:flex;gap:6px;">
          <input id="psy-sleep" type="number" min="0" max="12" step="0.5" value="${todayMood?.sleep||''}" placeholder="7.5" style="flex:1;background:var(--s3);border:1px solid var(--border2);border-radius:6px;padding:6px 9px;color:var(--text);font-size:12px;">
          <button onclick="psySaveDaily('${c.id}')" id="psy-daily-btn" style="background:rgba(157,124,244,0.2);border:1px solid rgba(157,124,244,0.4);border-radius:6px;padding:6px 12px;color:var(--purple);font-size:11px;font-weight:600;cursor:pointer;">💾 Zapisz</button>
        </div>
      </div>
    </div>

    <div style="background:var(--s2);border:1px solid var(--border);border-radius:10px;padding:14px;margin-bottom:14px;">
      <div style="font-size:10px;color:var(--muted);font-family:'DM Mono',monospace;text-transform:uppercase;letter-spacing:.5px;margin-bottom:8px;">📈 Nastrój — ostatnie 7 dni</div>
      <div id="psy-mood-history" style="display:flex;gap:4px;align-items:flex-end;height:56px;"></div>
    </div>

    <div style="background:var(--s2);border:1px solid var(--border);border-radius:10px;padding:14px;margin-bottom:14px;">
      <div style="font-size:10px;color:var(--accent);font-family:'DM Mono',monospace;text-transform:uppercase;letter-spacing:.5px;margin-bottom:10px;">🍽️ Nawyki żywieniowe klienta</div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${Object.entries(PSY_HABIT_LABELS).map(([k,label])=>
          `<label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:12px;color:var(--text);">
            <input type="checkbox" id="psy-h-${k}" ${p.habits?.[k]?'checked':''} style="accent-color:var(--red);"> ${label}
          </label>`
        ).join('')}
      </div>
    </div>

    <div style="background:var(--s2);border:1px solid var(--border);border-radius:10px;padding:14px;margin-bottom:14px;">
      <div style="font-size:10px;color:var(--accent);font-family:'DM Mono',monospace;text-transform:uppercase;letter-spacing:.5px;margin-bottom:10px;">🏥 Diagnoza / kondycja zdrowotna</div>
      <div style="display:flex;flex-direction:column;gap:6px;">
        ${Object.entries(PSY_DIAG_LABELS).map(([k,label])=>
          `<label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:12px;color:var(--text);">
            <input type="checkbox" id="psy-d-${k}" ${p.diagnosis?.[k]?'checked':''} style="accent-color:var(--accent);"> ${label}
          </label>`
        ).join('')}
      </div>
      <textarea id="psy-diag-notes" placeholder="Inne diagnozy, leki, uwagi..." style="width:100%;margin-top:10px;background:var(--s3);border:1px solid var(--border2);border-radius:6px;padding:8px 9px;color:var(--text);font-size:12px;resize:none;height:54px;">${p.diagnosis?.notes||''}</textarea>
    </div>

    <div style="background:var(--s2);border:1px solid var(--border);border-radius:10px;padding:14px;margin-bottom:14px;">
      <div style="font-size:10px;color:var(--accent);font-family:'DM Mono',monospace;text-transform:uppercase;letter-spacing:.5px;margin-bottom:10px;">💭 Relacja z ciałem i ćwiczeniami</div>
      <div style="margin-bottom:10px;">
        <div style="font-size:11px;color:var(--muted);margin-bottom:4px;">Motywacja do ćwiczeń (1-10)</div>
        <div style="display:flex;align-items:center;gap:8px;">
          <input type="range" id="psy-motivation" min="1" max="10" value="${p.psychology?.motivation||7}" style="flex:1;accent-color:var(--accent);" oninput="document.getElementById('psy-mot-val').textContent=this.value">
          <span style="font-size:13px;font-weight:700;color:var(--accent);min-width:18px;" id="psy-mot-val">${p.psychology?.motivation||7}</span>
        </div>
      </div>
      <div style="margin-bottom:10px;">
        <div style="font-size:11px;color:var(--muted);margin-bottom:4px;">Zadowolenie z własnego ciała (1-10)</div>
        <div style="display:flex;align-items:center;gap:8px;">
          <input type="range" id="psy-body-sat" min="1" max="10" value="${p.psychology?.bodySatisfaction||6}" style="flex:1;accent-color:var(--accent);" oninput="document.getElementById('psy-body-val').textContent=this.value">
          <span style="font-size:13px;font-weight:700;color:var(--accent);min-width:18px;" id="psy-body-val">${p.psychology?.bodySatisfaction||6}</span>
        </div>
      </div>
      <div style="font-size:11px;color:var(--muted);margin-bottom:4px;">Główna bariera psychologiczna</div>
      <select id="psy-barrier" style="width:100%;background:var(--s3);border:1px solid var(--border2);border-radius:6px;padding:7px 9px;color:var(--text);font-size:12px;">
        <option value="">– wybierz –</option>
        ${PSY_BARRIERS.map(b=>`<option ${p.psychology?.barrier===b?'selected':''}>${b}</option>`).join('')}
      </select>
    </div>

    <div style="display:flex;flex-direction:column;gap:8px;">
      <button onclick="psySaveProfile('${c.id}')" id="psy-save-btn" style="width:100%;background:rgba(157,124,244,0.15);border:1px solid rgba(157,124,244,0.35);border-radius:8px;padding:10px;color:var(--purple);font-size:12px;font-weight:600;cursor:pointer;">💾 Zapisz profil psychodietetyczny</button>
      <button onclick="psyAskAI('${c.id}')" id="psy-ai-btn" style="width:100%;background:rgba(230,0,0,0.1);border:1px solid rgba(230,0,0,0.25);border-radius:8px;padding:10px;color:var(--accent);font-size:12px;font-weight:600;cursor:pointer;">🤖 Zapytaj AI o strategie</button>
      <button onclick="psyCheckYoyo('${c.id}')" style="width:100%;background:rgba(201,123,63,0.1);border:1px solid rgba(201,123,63,0.25);border-radius:8px;padding:10px;color:var(--orange);font-size:12px;font-weight:600;cursor:pointer;">🔄 Sprawdź błędne koło yo-yo</button>
      <div id="psy-yoyo-result"></div>
      <div id="psy-ai-result"></div>
    </div>`;
  document.getElementById('cp-body').innerHTML=(typeof withAnalyticsShell==='function'?withAnalyticsShell(_psyHtml):_psyHtml);

  psyRenderMoodHistory(c.id);
}

function psySetMood(clientId,val,btn){
  document.querySelectorAll('.psy-mood-btn').forEach(b=>{b.style.background='var(--s3)';b.style.borderColor='var(--border2)';});
  btn.style.background='rgba(157,124,244,0.25)';btn.style.borderColor='rgba(157,124,244,0.5)';
  btn.dataset.selected='1';
}

function psySaveDaily(clientId){
  const selBtn = document.querySelector('.psy-mood-btn[data-selected="1"]') || document.querySelector('.psy-mood-btn');
  const mood = parseInt(selBtn?.dataset.v || 3);
  const today = new Date().toISOString().split('T')[0];
  const p = psyGet(clientId);
  if(!p.daily) p.daily=[];
  const entry = {date:today, mood, energy:parseInt(document.getElementById('psy-energy')?.value||5), stress:parseInt(document.getElementById('psy-stress')?.value||5), sleep:parseFloat(document.getElementById('psy-sleep')?.value||7)};
  const idx = p.daily.findIndex(d=>d.date===today);
  if(idx>=0) p.daily[idx]=entry; else p.daily.push(entry);
  p.daily = p.daily.slice(-30);
  psyPersist(clientId);
  psyRenderMoodHistory(clientId);
  const btn=document.getElementById('psy-daily-btn');
  if(btn){btn.textContent='✓ Zapisano!';setTimeout(()=>btn.textContent='💾 Zapisz',2000);}
}

function psySaveProfile(clientId){
  const p = psyGet(clientId);
  p.habits = {};
  Object.keys(PSY_HABIT_LABELS).forEach(k=>{ p.habits[k] = !!document.getElementById('psy-h-'+k)?.checked; });
  p.diagnosis = {notes: document.getElementById('psy-diag-notes')?.value||''};
  Object.keys(PSY_DIAG_LABELS).forEach(k=>{ p.diagnosis[k] = !!document.getElementById('psy-d-'+k)?.checked; });
  p.psychology = {
    motivation: parseInt(document.getElementById('psy-motivation')?.value||7),
    bodySatisfaction: parseInt(document.getElementById('psy-body-sat')?.value||6),
    barrier: document.getElementById('psy-barrier')?.value||''
  };
  psyPersist(clientId);
  const btn=document.getElementById('psy-save-btn');
  if(btn){const old=btn.textContent;btn.textContent='✓ Profil zapisany!';btn.style.background='rgba(74,222,128,0.15)';setTimeout(()=>{btn.textContent=old;btn.style.background='rgba(157,124,244,0.15)';},2500);}
  notify('✓ Profil psychodietetyczny zapisany');
}

function psyRenderMoodHistory(clientId){
  const el = document.getElementById('psy-mood-history'); if(!el) return;
  const p = psyGet(clientId);
  const daily = (p.daily||[]).slice(-7);
  if(!daily.length){ el.innerHTML='<div style="font-size:11px;color:var(--muted);text-align:center;width:100%;">Brak danych – zacznij śledzić nastrój!</div>'; return; }
  const moodEmoji={1:'😞',2:'😕',3:'😐',4:'😊',5:'🤩'};
  const moodColor={1:'#ff4d4d',2:'#c97b3f',3:'#9a9086',4:'#4ade80',5:'#e60000'};
  el.innerHTML = daily.map(d=>{
    const height=Math.round((d.mood/5)*100);
    const dayName=new Date(d.date).toLocaleDateString('pl',{weekday:'short'}).substring(0,2);
    return `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:3px;">
      <div style="font-size:13px;">${moodEmoji[d.mood]||'😐'}</div>
      <div style="width:100%;height:${height}%;background:${moodColor[d.mood]||'var(--muted)'};border-radius:3px;min-height:4px;opacity:.8;"></div>
      <div style="font-size:9px;color:var(--muted);font-family:'DM Mono',monospace;">${dayName}</div>
    </div>`;
  }).join('');
}

async function psyAskAI(clientId){
  const p = psyGet(clientId);
  const c = CL.find(x=>x.id===clientId);
  const habits = Object.entries(p.habits||{}).filter(([,v])=>v).map(([k])=>PSY_HABIT_LABELS[k]).filter(Boolean);
  const diagnoses = Object.entries(p.diagnosis||{}).filter(([k,v])=>v&&k!=='notes').map(([k])=>PSY_DIAG_LABELS[k]).filter(Boolean);
  const barrier = p.psychology?.barrier||'';
  const motivation = p.psychology?.motivation||7;

  let prompt = `Jako psychodietetyk, zaproponuj strategie dla klienta${c?' '+c.name:''}:\n`;
  if(habits.length) prompt += `• Problemy: ${habits.join(', ')}\n`;
  if(diagnoses.length) prompt += `• Diagnozy: ${diagnoses.join(', ')}\n`;
  if(barrier) prompt += `• Bariera: ${barrier}\n`;
  prompt += `• Motywacja: ${motivation}/10\n`;
  prompt += '\nPodaj konkretne techniki behawioralne, strategie mindful eating i wskazówki dla trenera personalnego. Odpowiedz krótko po polsku (max 150 słów).';

  const resEl = document.getElementById('psy-ai-result');
  const btn = document.getElementById('psy-ai-btn');
  if(btn){btn.disabled=true;btn.textContent='⏳ Analizuję...';}
  if(resEl) resEl.innerHTML = '<div style="font-size:11px;color:var(--muted);padding:10px;">AI przygotowuje strategie...</div>';

  try{
    const r = await fetch(W,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:'claude-sonnet-4-20250514',max_tokens:400,system:'Jesteś doświadczonym psychodietetykiem i trenerem personalnym. Odpowiadaj konkretnie, po polsku.',messages:[{role:'user',content:prompt}]})});
    const d = await r.json();
    const ans = (d.content||[]).map(i=>i.text||'').join('');
    if(resEl) resEl.innerHTML = `<div style="background:rgba(230,0,0,0.06);border:1px solid rgba(230,0,0,0.2);border-radius:8px;padding:12px;margin-top:4px;font-size:12px;color:var(--text);line-height:1.6;white-space:pre-wrap;">🤖 ${escHtml(ans)}</div>`;
  }catch(e){
    if(resEl) resEl.innerHTML = '<div style="color:var(--red);font-size:12px;padding:8px;">Błąd: '+escHtml(e.message)+'</div>';
  }
  if(btn){btn.disabled=false;btn.textContent='🤖 Zapytaj AI o strategie';}
}

function psyCheckYoyo(clientId){
  const resultEl = document.getElementById('psy-yoyo-result');
  const weights = (window.METRIC_ENTRIES||[]).filter(e=>e.clientId===clientId&&e.groupId==='mg1'&&e.values?.m1!=null)
    .map(e=>({date:e.date,w:parseFloat(e.values.m1)})).sort((a,b)=>a.date.localeCompare(b.date));

  if(weights.length<3){
    resultEl.innerHTML = `<div style="background:var(--s3);border-radius:8px;padding:10px;font-size:11px;color:var(--muted);margin-top:6px;">Potrzeba min. 3 pomiarów wagi, aby wykryć wzorzec yo-yo.</div>`;
    return;
  }

  let reversals=0;
  for(let i=1;i<weights.length-1;i++){
    const prev=weights[i-1].w,curr=weights[i].w,next=weights[i+1].w;
    if((curr>prev&&curr>next)||(curr<prev&&curr<next)) reversals++;
  }
  const first=weights[0].w, last=weights[weights.length-1].w;
  const maxW=Math.max(...weights.map(w=>w.w)), minW=Math.min(...weights.map(w=>w.w));
  const amplitude=(maxW-minW).toFixed(1);
  const isYoyo = reversals>=2 && parseFloat(amplitude)>=2;

  resultEl.innerHTML = isYoyo
    ? `<div style="background:rgba(255,77,77,0.08);border:1px solid rgba(255,77,77,0.25);border-radius:8px;padding:12px;margin-top:6px;">
        <div style="font-size:12px;font-weight:700;color:var(--red);margin-bottom:6px;">⚠️ Wykryto wzorzec yo-yo</div>
        <div style="font-size:11px;color:var(--text);line-height:1.6;">Amplituda: <strong>${amplitude}kg</strong> · ${reversals} zmiany kierunku<br>
        Zalecenie: zmień podejście z restrykcji na zrównoważony deficyt (max -300kcal). Zwiększ białko do 2.4g/kg. Praca nad psychologią jedzenia.</div>
      </div>`
    : `<div style="background:rgba(74,222,128,0.08);border:1px solid rgba(74,222,128,0.25);border-radius:8px;padding:12px;margin-top:6px;">
        <div style="font-size:12px;font-weight:700;color:var(--teal);">✅ Brak wzorca yo-yo</div>
        <div style="font-size:11px;color:var(--text);margin-top:4px;">Waga zmienia się ${last>first?'rosnąco':'malejąco'} o ${Math.abs(last-first).toFixed(1)}kg. Amplituda: ${amplitude}kg.</div>
      </div>`;
}

window.renderCPPsycho=renderCPPsycho; window.psySetMood=psySetMood; window.psySaveDaily=psySaveDaily;
window.psySaveProfile=psySaveProfile; window.psyAskAI=psyAskAI; window.psyCheckYoyo=psyCheckYoyo;

// ════════════════════════════════════════
// SFR TRACKER — objętość tygodniowa i zmęczenie stawowe per partia
// ════════════════════════════════════════
window.CLIENT_SFR = window.CLIENT_SFR || {}; // clientId -> {weekKey: {muscle:{sets,fatigue}}}

const SFR_MUSCLES = ['Klatka','Plecy','Barki','Biceps','Triceps','Nogi','Pośladki','Core'];
const SFR_LIMITS = {
  'Klatka':{mev:10,mrv:20},'Plecy':{mev:10,mrv:22},'Barki':{mev:12,mrv:22},
  'Biceps':{mev:8,mrv:16},'Triceps':{mev:8,mrv:16},'Nogi':{mev:12,mrv:24},
  'Pośladki':{mev:6,mrv:16},'Core':{mev:8,mrv:16}
};

function sfrWeekKey(){
  const d=new Date();
  const year=d.getFullYear();
  const week=Math.ceil((d-new Date(year,0,1))/(7*24*3600*1000));
  return `${year}W${week}`;
}

function sfrGetWeekData(clientId){
  if(!CLIENT_SFR[clientId]){
    const c=CL.find(x=>x.id===clientId);
    CLIENT_SFR[clientId]=(c&&c.sfr)?c.sfr:{};
  }
  const wk=sfrWeekKey();
  if(!CLIENT_SFR[clientId][wk]) CLIENT_SFR[clientId][wk]={};
  const data=CLIENT_SFR[clientId][wk];
  SFR_MUSCLES.forEach(m=>{ if(!data[m]) data[m]={sets:0,fatigue:5}; });
  return data;
}

function sfrPersist(clientId){
  const c=CL.find(x=>x.id===clientId);
  if(c){c.sfr=CLIENT_SFR[clientId];persistById('clients',c);}
}

// Mnożnik MRV na podstawie ostatniego dziennego wpisu z modułu Psycho (stres/sen)
function sfrGetMultiplier(clientId){
  const psy=(typeof psyGet==='function')?psyGet(clientId):null;
  const last=(psy&&psy.daily&&psy.daily.length)?psy.daily[psy.daily.length-1]:null;
  if(!last) return {mult:1.0, source:'brak danych z Psycho — używam pełnego MRV'};
  const stress=last.stress||5, sleep=(last.sleep!=null)?last.sleep:7;
  if(stress>=7||sleep<6) return {mult:0.75, source:`wysoki stres (${stress}/10) lub mało snu (${sleep}h) — MRV obniżone o 25%`};
  if(stress>=5||sleep<7) return {mult:0.9, source:`umiarkowany stres/sen — MRV obniżone o 10%`};
  return {mult:1.0, source:`dobry stres/sen (${stress}/10, ${sleep}h) — pełne MRV`};
}

function renderCPSfr(c){
  if(!c) return;
  const _sfrHtml=`
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
      <div style="font-size:10px;color:var(--muted);font-family:'DM Mono',monospace;">TYDZIEŃ ${sfrWeekKey()}</div>
      <button onclick="sfrReset('${c.id}')" style="background:rgba(255,77,77,0.08);border:1px solid rgba(255,77,77,0.2);border-radius:6px;padding:5px 10px;color:var(--red);font-size:10px;cursor:pointer;">↺ Reset tygodnia</button>
    </div>
    <div id="sfr-mult-info" style="font-size:10px;color:var(--muted);background:var(--s2);border:1px solid var(--border);border-radius:8px;padding:8px 12px;margin-bottom:12px;"></div>
    <div id="sfr-warning" style="display:none;background:rgba(255,77,77,0.08);border:1px solid rgba(255,77,77,0.25);border-radius:8px;padding:10px 12px;margin-bottom:12px;font-size:11px;color:var(--red);line-height:1.6;"></div>
    <div id="sfr-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;"></div>`;
  document.getElementById('cp-body').innerHTML=(typeof withAnalyticsShell==='function'?withAnalyticsShell(_sfrHtml):_sfrHtml);
  sfrRender(c.id);
}

function sfrRender(clientId){
  const grid=document.getElementById('sfr-grid');
  if(!grid) return;
  const data=sfrGetWeekData(clientId);
  const {mult,source}=sfrGetMultiplier(clientId);

  const infoEl=document.getElementById('sfr-mult-info');
  if(infoEl) infoEl.innerHTML=`🧠 <b>Mnożnik MRV z Psycho:</b> ×${mult} — ${source}`;

  grid.innerHTML=SFR_MUSCLES.map(m=>{
    const d=data[m]||{sets:0,fatigue:5};
    const lim=SFR_LIMITS[m];
    const adjMrv=Math.round(lim.mrv*mult);
    const pct=Math.min(100,Math.round(d.sets/adjMrv*100));
    const color=pct>=100?'var(--red)':pct>=75?'var(--orange)':'var(--teal)';
    const fatigueEmoji=d.fatigue<=3?'😊':d.fatigue<=6?'😐':'😫';
    return `<div style="background:var(--s2);border:1px solid var(--border);border-radius:10px;padding:10px 12px;">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
        <div style="font-size:12px;font-weight:600;color:var(--text);">${m}</div>
        <div style="display:flex;align-items:center;gap:6px;">
          <span style="font-size:9px;color:var(--muted);font-family:'DM Mono',monospace;">${d.sets}/${adjMrv} serii</span>
          <button onclick="sfrAddSet('${clientId}','${m}')" style="background:rgba(74,222,128,0.12);border:1px solid rgba(74,222,128,0.25);border-radius:4px;padding:1px 7px;color:var(--teal);font-size:12px;cursor:pointer;">+</button>
          <button onclick="sfrRemoveSet('${clientId}','${m}')" style="background:rgba(255,255,255,0.04);border:1px solid var(--border2);border-radius:4px;padding:1px 7px;color:var(--muted);font-size:12px;cursor:pointer;">−</button>
        </div>
      </div>
      <div style="height:5px;background:rgba(255,255,255,0.06);border-radius:20px;overflow:hidden;margin-bottom:6px;">
        <div style="height:100%;width:${pct}%;background:${color};border-radius:20px;transition:width .3s;"></div>
      </div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
        <span style="font-size:9px;color:var(--muted);white-space:nowrap;">Zmęczenie: ${fatigueEmoji}</span>
        <input type="range" min="1" max="10" value="${d.fatigue}" oninput="sfrSetFatigue('${clientId}','${m}',this.value)" style="flex:1;accent-color:${color};">
        <span style="font-size:9px;color:${color};font-family:'DM Mono',monospace;">${d.fatigue}/10</span>
      </div>
    </div>`;
  }).join('');

  sfrCheckWarnings(clientId,mult);
}

function sfrAddSet(clientId,muscle){
  const data=sfrGetWeekData(clientId);
  data[muscle].sets++;
  sfrPersist(clientId);
  sfrRender(clientId);
}

function sfrRemoveSet(clientId,muscle){
  const data=sfrGetWeekData(clientId);
  if(data[muscle].sets>0) data[muscle].sets--;
  sfrPersist(clientId);
  sfrRender(clientId);
}

function sfrSetFatigue(clientId,muscle,val){
  const data=sfrGetWeekData(clientId);
  data[muscle].fatigue=parseInt(val);
  sfrPersist(clientId);
  sfrRender(clientId);
}

function sfrReset(clientId){
  if(!confirm('Zresetować objętość na ten tydzień?')) return;
  const wk=sfrWeekKey();
  CLIENT_SFR[clientId][wk]={};
  SFR_MUSCLES.forEach(m=>{ CLIENT_SFR[clientId][wk][m]={sets:0,fatigue:5}; });
  sfrPersist(clientId);
  sfrRender(clientId);
}

function sfrCheckWarnings(clientId,mult){
  const warningEl=document.getElementById('sfr-warning');
  if(!warningEl) return;
  const data=sfrGetWeekData(clientId);
  const warnings=[];
  SFR_MUSCLES.forEach(m=>{
    const d=data[m];
    const adjMrv=Math.round(SFR_LIMITS[m].mrv*mult);
    if(d?.sets>=adjMrv) warnings.push(`⚠️ ${m}: MRV osiągnięte (${d.sets}/${adjMrv} serii)`);
    if(d?.fatigue>=8) warnings.push(`🦴 ${m}: Wysokie zmęczenie stawowe (${d.fatigue}/10) — rozważ deload`);
  });
  if(warnings.length){
    warningEl.style.display='block';
    warningEl.innerHTML=warnings.join('<br>');
  }else{
    warningEl.style.display='none';
  }
}

// Wykorzystywane przez generator planu AI (jeśli wybrano klienta)
function sfrGetContextForAI(clientId){
  if(!clientId || !CLIENT_SFR[clientId]) return '';
  const data=sfrGetWeekData(clientId);
  const {mult}=sfrGetMultiplier(clientId);
  const lines=SFR_MUSCLES.map(m=>{
    const d=data[m];
    if(!d||d.sets===0) return null;
    const adjMrv=Math.round(SFR_LIMITS[m].mrv*mult);
    return `${m}: ${d.sets}/${adjMrv} serii w tym tygodniu, zmęczenie stawowe: ${d.fatigue}/10`;
  }).filter(Boolean);
  if(!lines.length) return '';
  return `\n\nSFR TRACKER (bieżący tydzień klienta, uwzględnij przy planowaniu objętości):\n${lines.join('\n')}\nLimit MRV dostosowany do stresu/snu (mnożnik: ${mult}x)`;
}

window.renderCPSfr=renderCPSfr; window.sfrAddSet=sfrAddSet; window.sfrRemoveSet=sfrRemoveSet;
window.sfrSetFatigue=sfrSetFatigue; window.sfrReset=sfrReset; window.sfrGetContextForAI=sfrGetContextForAI;

// ════════════════════════════════════════
// IMPORT Z FITEBO
// ════════════════════════════════════════
let fbImages = [];
let fbParsed = [];

function fbNormName(n){
  return String(n||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
}
function fbFindClientByName(name){
  const n=fbNormName(name);
  if(!n)return null;
  const list=window.CL||[];
  return list.find(x=>fbNormName(x.name)===n)
    || list.find(x=>{const xn=fbNormName(x.name);return xn&&(xn.includes(n)||n.includes(xn));})
    || null;
}
function fbLoggedSetsFromEx(e){
  const raw=e&&(e.log||e.loggedSets||e.setLog||(Array.isArray(e.sets)&&e.sets[0]&&typeof e.sets[0]==='object'?e.sets:null));
  if(!Array.isArray(raw)||!raw.length)return null;
  const out=raw.map((st,i)=>{
    if(!st||typeof st!=='object')return null;
    const kg=st.kg!=null&&st.kg!==''?st.kg:(st.load!=null&&st.load!==''?st.load:'');
    const reps=st.reps!=null&&st.reps!==''?st.reps:(st.powt!=null&&st.powt!==''?st.powt:'');
    if((kg===''||kg==null)&&(reps===''||reps==null))return null;
    return{setNo:st.setNo||(i+1),kg,reps,extra:!!st.extra,kind:st.kind||(st.extra?'extra':'')};
  }).filter(Boolean);
  return out.length?out:null;
}
function fbMapExercises(list,mode){
  return (list||[]).filter(e=>e&&(e.name||e.n)).map(e=>{
    const name=e.name||e.n||'';
    const kg=e.kg!=null&&e.kg!==''?String(e.kg):(e.load!=null&&e.load!==''?String(e.load):'');
    const count=String(e.setCount||(!Array.isArray(e.sets)?(e.sets||e.serie||'3'):'3'));
    const reps=String(e.reps||e.powt||'8-10');
    const base={
      name,
      rest:String(e.rest||e.przerwa||'90s'),
      kg,
      rpe:e.rpe||e.rir||'',
      note:e.note||e.notes||''
    };
    if(mode==='log'){
      let sets=fbLoggedSetsFromEx(e);
      if(!sets){
        const n=parseInt(count,10);
        const r=parseFloat(String(reps).replace(',','.'));
        const range=/[-–—]/.test(reps);
        if(Number.isFinite(n)&&n>0&&!range&&kg!==''&&Number.isFinite(r)){
          sets=Array.from({length:n},(_,i)=>({setNo:i+1,kg,reps:r}));
        }else if(kg!==''||(reps&&reps!=='8-10')){
          sets=[{setNo:1,kg,reps}];
        }
      }
      const last=sets&&sets.length?sets[sets.length-1]:null;
      const mapped=Object.assign(base,{
        sets:sets||[],
        reps:last&&last.reps!=null?String(last.reps):reps,
        kg:last&&last.kg!=null&&last.kg!==''?String(last.kg):kg
      });
      return typeof applyExerciseIdentity==='function'?applyExerciseIdentity(mapped):mapped;
    }
    return Object.assign(base,{sets:count,reps});
  });
}
function inferFiteboMethod(days){
  const labels=(days||[]).map(d=>String((d&&(d.day||d.muscles||d.dayName))||'').toLowerCase()).join(' ');
  if(/push/.test(labels)&&/pull/.test(labels))return 'PPL';
  if(/upper/.test(labels)&&/lower/.test(labels))return 'Upper/Lower';
  if((days||[]).length<=2)return 'FBW';
  return 'Własna';
}
function fbPlanDaysFromClientPayload(c){
  if(Array.isArray(c&&c.planDays)&&c.planDays.length){
    return c.planDays.filter(d=>d&&!d.rest).map((d,i)=>({
      day:d.day||d.dayName||('Dzień '+(i+1)),
      muscles:d.muscles||d.focus||d.dayName||'',
      rest:false,
      exercises:fbMapExercises(d.exercises)
    })).filter(d=>d.exercises.length);
  }
  const byType=new Map();
  (c&&c.sessions||[]).forEach(s=>{
    const ex=fbMapExercises(s.exercises);
    if(!ex.length)return;
    const key=String(s.type||s.dayName||'Trening').trim()||'Trening';
    const prev=byType.get(key);
    if(!prev||ex.length>(prev.exercises||[]).length){
      byType.set(key,{day:key,muscles:s.focus||key,rest:false,exercises:ex});
    }
  });
  return [...byType.values()];
}
function isFiteboPlan(p){
  return typeof isFiteboLikePlan==='function'?isFiteboLikePlan(p):!!(p&&(p.source==='fitebo'||p.source==='fitebo-continue'||p.fromFitebo));
}
function isFiteboSession(s){
  return !!(s&&(s.source==='fitebo'||/fitebo/i.test(s.notes||'')||/import fitebo/i.test(s.type||'')));
}
function clientHasFiteboWorkouts(clientId){
  if((window.PL||[]).some(p=>p&&p.clientId===clientId&&isFiteboPlan(p)))return true;
  return (window.SE||[]).some(s=>s&&s.clientId===clientId&&isFiteboSession(s));
}
function fiteboWorkoutsForAI(clientId){
  const lines=[];
  const plan=(window.PL||[]).find(p=>p&&p.clientId===clientId&&isFiteboPlan(p));
  if(plan&&(plan.days||[]).length){
    lines.push('Struktura planu z Fitebo ('+(plan.method||'')+'):');
    (plan.days||[]).forEach(d=>{
      lines.push((d.day||'Dzień')+':');
      (d.exercises||[]).forEach(e=>{
        lines.push('  - '+(e.name||'')+' '+(e.sets||'')+'x'+(e.reps||'')+(e.kg?' @'+e.kg+'kg':''));
      });
    });
  }
  const sess=(window.SE||[]).filter(s=>s&&s.clientId===clientId&&isFiteboSession(s))
    .sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')))
    .slice(0,16);
  if(sess.length){
    lines.push('Logi Fitebo:');
    sess.forEach(s=>{
      lines.push((s.date||'')+' '+(s.type||'Trening')+':');
      const ex=s.exercises||[];
      if(!ex.length)return;
      ex.forEach(e=>{
        const name=e.name||e.n||'';
        const kg=e.kg!=null&&e.kg!==''?e.kg:(e.sets&&e.sets[0]&&e.sets[0].kg)||'';
        lines.push('  - '+name+(kg?' @'+kg+'kg':''));
      });
    });
  }
  return lines.join('\n').trim();
}
function fiteboParseReps(r){
  const s=String(r||'').replace(/powt\.?/i,'').trim();
  const m=s.match(/(\d+)\s*[-–\/]\s*(\d+)/);
  if(m)return{lo:+m[1],hi:+m[2]};
  const n=parseInt(s,10);
  return{lo:isFinite(n)?n:8,hi:isFinite(n)?n:10};
}
function fiteboFmtReps(lo,hi){
  lo=Math.max(1,Math.round(lo));
  hi=Math.max(lo,Math.round(hi));
  return lo===hi?String(lo):(lo+'-'+hi);
}
/** Import z Fitebo = obecny tydzień (zwykle 3.): 12 powt. już zrobione, teraz 8. */
function fiteboIsHypertrophyReps(lo,hi){
  return Math.max(lo||0,hi||0)>=8;
}
function fiteboLadderReps(weekIdx,baseReps,phase){
  const{lo,hi}=fiteboParseReps(baseReps);
  const ph=String(phase||'').toLowerCase();
  if(!fiteboIsHypertrophyReps(lo,hi))return null;
  const twelve=(hi>=12||lo>=12)?(lo>=12?lo:12):12;
  const eight=lo<=8?lo:8;
  if(/deload/.test(ph)||weekIdx===6)return{lo:eight,hi:eight,rpe:6};
  if(weekIdx<=1)return{lo:twelve,hi:twelve,rpe:7};
  if(/szczyt/.test(ph))return{lo:eight,hi:eight,rpe:8};
  return{lo:eight,hi:eight,rpe:8};
}
function fiteboWeekStep(i,n,baseSets,baseReps,kg,phase){
  const sets0=Math.max(1,parseInt(String(baseSets),10)||3);
  const{lo,hi}=fiteboParseReps(baseReps);
  const kgNum=parseFloat(String(kg||'').replace(',','.'));
  const hasKg=isFinite(kgNum)&&kgNum>0;
  const ph=String(phase||'').toLowerCase();
  const ladder=fiteboLadderReps(i,baseReps,phase);
  let sets=sets0,rlo=lo,rhi=hi,rpe=7,k=hasKg?kgNum:null;
  if(ladder){
    rlo=ladder.lo;rhi=ladder.hi;rpe=ladder.rpe;
    if(/deload/.test(ph)){
      sets=Math.max(2,sets0-1);
      if(hasKg)k=Math.round(kgNum*0.85*10)/10;
    }else if(i<=1){
      if(hasKg)k=Math.round((kgNum-2.5)*10)/10;
      if(k!=null&&k<0)k=kgNum;
    }else if(i>=4&&i!==6){
      if(hasKg)k=kgNum+2.5;
    }
    return{s:String(sets),r:fiteboFmtReps(rlo,rhi),rest:'90s',rpe:String(rpe),kg:k==null?'':String(k)};
  }
  if(/adapt/.test(ph)){
    sets=Math.max(2,sets0-1);
    if(i===0){rlo=lo;rhi=Math.max(lo,Math.min(hi,lo+1));rpe=6;}
    else{rlo=Math.min(hi,lo+1);rhi=hi;rpe=6;}
  }else if(/deload/.test(ph)){
    sets=Math.max(2,sets0-2);
    rlo=lo;rhi=lo;rpe=5;
    if(hasKg)k=Math.round(kgNum*0.85*10)/10;
  }else if(/hipertrof/.test(ph)&&/ii|2/.test(ph)){
    sets=sets0+1;rlo=hi;rhi=hi+1;rpe=8;
    if(hasKg)k=kgNum+2.5;
  }else if(/hipertrof/.test(ph)){
    sets=sets0;rpe=8;
    if(i%2===1){rlo=hi;rhi=hi;}
    else{rlo=lo;rhi=hi;}
  }else if(/si[lł]a|szczyt|intensyf/.test(ph)){
    sets=sets0;rlo=Math.max(3,lo-2);rhi=Math.max(rlo,lo);rpe=8;
    if(hasKg)k=kgNum+5;
  }
  return{s:String(sets),r:fiteboFmtReps(rlo,rhi),rest:'90s',rpe:String(rpe),kg:k==null?'':String(k)};
}
function fiteboContinuePhases(n,weekKeys){
  const t={
    4:{w1:'Hipertrofia I',w2:'Hipertrofia I',w3:'Hipertrofia II',w4:'Deload'},
    6:{w1:'Hipertrofia I',w2:'Hipertrofia I',w3:'Hipertrofia II',w4:'Hipertrofia II',w5:'Hipertrofia II',w6:'Deload'},
    8:{w1:'Hipertrofia I (12 powt.)',w2:'Hipertrofia I (12 powt.)',w3:'Hipertrofia II (8 powt.)',w4:'Hipertrofia II (8 powt.)',w5:'Hipertrofia II (8 powt.)',w6:'Hipertrofia II (8 powt.)',w7:'Deload',w8:'Szczyt (8 powt.)'},
    12:{w1:'Hipertrofia I',w2:'Hipertrofia I',w3:'Hipertrofia II',w4:'Hipertrofia II',w5:'Hipertrofia II',w6:'Hipertrofia II',w7:'Hipertrofia II',w8:'Siła',w9:'Deload',w10:'Intensyfikacja',w11:'Szczyt',w12:'Test/Realizacja'}
  };
  if(t[n])return t[n];
  return (weekKeys||[]).reduce((o,k,i)=>{o[k]=i===(weekKeys.length-1)?'Deload':'Hipertrofia I';return o;},{});
}
function fiteboExNameKey(n){
  return String(n||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
}
function fiteboExercisesLookLikeTemplate(exs){
  const names=(exs||[]).map(e=>fiteboExNameKey(e&&(e.name||e.n))).filter(Boolean);
  if(!names.length)return true;
  const cardio=/burpee|mountain climber|skakanka|hiit|tabata|przysiad powietrzny/;
  const gym=/wycisk|martwy|przysiad|wiosl|hack|sciag|ohp|hantl|sztang|wyciag|hack squat|lat pulldown/;
  const cardioN=names.filter(n=>cardio.test(n)).length;
  const gymN=names.filter(n=>gym.test(n)).length;
  return cardioN>=1&&gymN===0;
}
function fiteboNamesOverlap(a,b){
  const ka=new Set((a||[]).map(e=>fiteboExNameKey(e&&(e.name||e.n))).filter(Boolean));
  let n=0;
  (b||[]).forEach(e=>{const k=fiteboExNameKey(e&&(e.name||e.n));if(k&&ka.has(k))n++;});
  return n>0;
}
function fiteboMatchSourceDay(srcDays,day){
  const key=fiteboExNameKey((day&&(day.day||day.dayName||day.muscles))||'');
  if(!srcDays||!srcDays.length)return null;
  if(!key)return srcDays[0];
  return srcDays.find(d=>fiteboExNameKey(d.day)===key)
    || srcDays.find(d=>{
      const dk=fiteboExNameKey((d.day||'')+' '+(d.muscles||''));
      return dk.includes(key)||key.includes(dk);
    })
    || srcDays.find(d=>{
      const tokens=['push','pull','legs','nogi','upper','lower'];
      const dk=fiteboExNameKey(d.day||'');
      return tokens.some(t=>key.includes(t)&&dk.includes(t));
    })
    || null;
}
function fiteboSessionDays(clientId){
  return fbPlanDaysFromClientPayload({
    sessions:(window.SE||[]).filter(s=>s&&s.clientId===clientId&&isFiteboSession(s))
  });
}
function fiteboResolveDayExercises(clientId,plan,day){
  const planEx=(day&&day.exercises)||[];
  if(!plan||!isFiteboPlan(plan))return planEx;
  const sessDays=fiteboSessionDays(clientId);
  if(!sessDays.length)return planEx;
  const match=fiteboMatchSourceDay(sessDays,day);
  if(!match||!((match.exercises||[]).length))return planEx;
  if(fiteboExercisesLookLikeTemplate(planEx)&&!fiteboExercisesLookLikeTemplate(match.exercises))return match.exercises;
  if(planEx.length&&!fiteboNamesOverlap(planEx,match.exercises)&&!fiteboExercisesLookLikeTemplate(match.exercises))return match.exercises;
  return planEx;
}
function fiteboSourceDays(clientId){
  const list=(window.PL||[]).filter(p=>p&&p.clientId===clientId&&isFiteboPlan(p)&&(p.days||[]).some(d=>((d&&d.exercises)||[]).length));
  const plan=list.find(p=>p.source==='fitebo')||list.find(p=>p.source!=='fitebo-continue')||list[0];
  if(plan){
    return(plan.days||[]).filter(d=>d&&!d.rest).map(d=>({
      day:d.day||d.dayName||'Dzień',
      muscles:d.muscles||d.focus||'',
      rest:false,
      exercises:fbMapExercises(d.exercises)
    })).filter(d=>d.exercises.length);
  }
  return fbPlanDaysFromClientPayload({
    sessions:(window.SE||[]).filter(s=>s&&s.clientId===clientId&&isFiteboSession(s))
  });
}
function buildFiteboContinuationPlan(clientId,weeksNum,opts){
  const c=(window.CL||[]).find(x=>x.id===clientId);
  const srcDays=fiteboSourceDays(clientId);
  if(!srcDays.length)return null;
  const n=parseInt(weeksNum,10)||8;
  const weekKeys=['w1','w2','w3','w4','w5','w6','w7','w8','w9','w10','w11','w12'].slice(0,n);
  const phases=fiteboContinuePhases(n,weekKeys);
  const startWeek=Math.max(1,Math.min(n,parseInt((opts&&opts.startWeek),10)||3));
  const startKey=weekKeys[startWeek-1]||weekKeys[0];
  const days=srcDays.map(d=>({
    day:d.day,
    muscles:d.muscles||'',
    rest:false,
    exercises:(d.exercises||[]).map(e=>{
      const ex={
        name:e.name,
        sets:e.sets||'3',
        reps:e.reps||'8-10',
        rest:e.rest||'90s',
        kg:e.kg||'',
        rpe:e.rpe||'',
        note:e.note||''
      };
      weekKeys.forEach((wk,i)=>{
        ex[wk]=fiteboWeekStep(i,n,ex.sets,ex.reps,ex.kg,phases[wk]||'');
      });
      const cur=ex[startKey]||ex[weekKeys[0]];
      if(cur){ex.sets=cur.s;ex.reps=cur.r;ex.kg=cur.kg;ex.rpe=cur.rpe;}
      return ex;
    })
  }));
  return{
    name:'Kontynuacja Fitebo — '+n+' tyg.',
    clientId,
    clientName:c?c.name:'',
    method:inferFiteboMethod(srcDays),
    duration:n,
    days,
    weekKeys,
    phases,
    currentWeek:startKey,
    continueFromWeek:startWeek,
    source:'fitebo-continue',
    fromFitebo:true
  };
}
function cpExWeekView(e,weekKey){
  if(typeof e==='string')return{name:e,sets:'',reps:'',kg:''};
  const wp=weekKey&&e[weekKey];
  return{
    name:e.name||e.n||'',
    sets:wp&&wp.s!=null?wp.s:(e.sets||''),
    reps:wp&&wp.r!=null?wp.r:(e.reps||''),
    kg:wp&&wp.kg!=null&&wp.kg!==''?wp.kg:(e.kg||'')
  };
}
function cpSetPlanWeek(planId,idx,clientId){
  const p=(window.PL||[]).find(x=>x&&x.id===planId);if(!p||!(p.weekKeys||[]).length)return;
  const keys=p.weekKeys;
  const i=Math.max(0,Math.min(keys.length-1,idx));
  p.currentWeek=keys[i];
  const c=(window.CL||[]).find(x=>x.id===clientId);
  if(c&&typeof renderCPPlan==='function')renderCPPlan(c);
}
function cpSetFiteboStartWeek(clientId,n){
  window.cpFiteboStartWeek=Math.max(1,Math.min(8,parseInt(n,10)||3));
  const c=(window.CL||[]).find(x=>x.id===clientId);
  if(c&&typeof renderCPPlan==='function')renderCPPlan(c);
}
async function cpContinueFiteboPlan(clientId){
  const c=(window.CL||[]).find(x=>x.id===clientId);if(!c)return;
  const startWeek=Math.max(1,Math.min(8,parseInt(window.cpFiteboStartWeek,10)||3));
  const draft=buildFiteboContinuationPlan(clientId,8,{startWeek});
  if(!draft||!(draft.days||[]).length){
    window._fbAttachClientId=clientId;
    if(typeof closeClientProfile==='function')closeClientProfile();
    if(typeof openM==='function')openM('m-fitebo');
    if(typeof notify==='function')notify('Wklej treningi z Fitebo tego klienta — skopiuję te same ćwiczenia i rozpiszę tygodnie.');
    return;
  }
  const names=(draft.days||[]).flatMap(d=>(d.exercises||[]).map(e=>e.name));
  if(!names.length){
    if(typeof notify==='function')notify('W logu Fitebo nie ma ćwiczeń — wgraj zrzut z nazwami i seriami.');
    return;
  }
  let plan=(window.PL||[]).find(p=>p&&p.clientId===clientId&&p.source==='fitebo-continue');
  const now=new Date().toISOString();
  if(!plan){
    plan=typeof withTrainer==='function'?withTrainer(Object.assign({id:typeof newId==='function'?newId('p'):('p_fb_'+Date.now()),createdAt:now},draft)):Object.assign({id:'p_fb_'+Date.now(),createdAt:now},draft);
    (window.PL||(window.PL=[])).push(plan);
  }else{
    Object.assign(plan,draft,{updatedAt:now});
  }
  if(typeof persistById==='function'){
    try{await persistById('plans',plan);}catch(e){console.warn('fitebo continue persist',e);}
  }
  if(typeof renderCPPlan==='function')renderCPPlan(c);
  if(typeof notify==='function')notify('✓ Kontynuacja Fitebo — 8 tyg. hipertrofii, start od tygodnia '+startWeek+' (12 powt. → 8).');
}
window.fbNormName=fbNormName;
window.fbFindClientByName=fbFindClientByName;
window.fbPlanDaysFromClientPayload=fbPlanDaysFromClientPayload;
window.inferFiteboMethod=inferFiteboMethod;
window.fiteboWorkoutsForAI=fiteboWorkoutsForAI;
window.fiteboContinuePhases=fiteboContinuePhases;
window.fiteboExercisesLookLikeTemplate=fiteboExercisesLookLikeTemplate;
window.fiteboMatchSourceDay=fiteboMatchSourceDay;
window.fiteboResolveDayExercises=fiteboResolveDayExercises;
window.fiteboSessionDays=fiteboSessionDays;
window.clientHasFiteboWorkouts=clientHasFiteboWorkouts;
window.fiteboParseReps=fiteboParseReps;
window.fiteboWeekStep=fiteboWeekStep;
window.fiteboSourceDays=fiteboSourceDays;
window.buildFiteboContinuationPlan=buildFiteboContinuationPlan;
window.fiteboLadderReps=fiteboLadderReps;
window.cpExWeekView=cpExWeekView;
window.cpSetPlanWeek=cpSetPlanWeek;
window.cpSetFiteboStartWeek=cpSetFiteboStartWeek;
window.cpContinueFiteboPlan=cpContinueFiteboPlan;

function fbFileLoad(input){
  const file = input.files[0]; if(!file) return;
  const reader = new FileReader();
  reader.onload = e => { document.getElementById('fb-paste').value = e.target.result; };
  reader.readAsText(file, 'UTF-8');
}

function fbImagesLoad(input){
  const files = Array.from(input.files || []);
  if(fbImages.length + files.length > 8){ notify('⚠ Maksymalnie 8 zrzutów na jedną analizę.'); }
  files.slice(0, Math.max(0, 8 - fbImages.length)).forEach(file => {
    if(file.size > 5000000){ notify('⚠ '+file.name+': plik za duży (max 5MB), pomijam.'); return; }
    const reader = new FileReader();
    reader.onload = e => {
      const dataUrl = e.target.result;
      fbImages.push({ dataUrl, mediaType: dataUrl.split(';')[0].split(':')[1], base64: dataUrl.split(',')[1] });
      renderFbImagePreviews();
    };
    reader.readAsDataURL(file);
  });
  input.value = '';
}

function fbRemoveImage(i){ fbImages.splice(i,1); renderFbImagePreviews(); }

function renderFbImagePreviews(){
  const wrap = document.getElementById('fb-img-previews'); if(!wrap) return;
  wrap.innerHTML = fbImages.map((img,i)=>`<div style="position:relative;width:60px;height:60px;border-radius:8px;overflow:hidden;border:1px solid var(--border2);">
    <img src="${img.dataUrl}" style="width:100%;height:100%;object-fit:cover;">
    <button onclick="fbRemoveImage(${i})" style="position:absolute;top:1px;right:1px;background:rgba(0,0,0,0.7);color:#fff;border:none;border-radius:50%;width:16px;height:16px;font-size:10px;cursor:pointer;line-height:1;">×</button>
  </div>`).join('');
}

async function fbAnalyze(){
  const raw = document.getElementById('fb-paste').value.trim();
  const resultEl = document.getElementById('fb-result');
  const btn = document.getElementById('fb-analyze-btn');
  if(!raw && !fbImages.length){ resultEl.innerHTML = '<div style="color:var(--red);font-size:12px;">Wklej dane albo wgraj zrzut ekranu.</div>'; return; }
  btn.disabled = true; btn.textContent = '⏳ Analizuję...';
  resultEl.innerHTML = '<div style="color:var(--muted);font-size:12px;">AI analizuje dane, przy większych porcjach może to potrwać kilkanaście sekund...</div>';

  const system = `Jesteś asystentem migracji danych dla platformy trenera personalnego. Wyciągnij dane klientów z tekstu i/lub zrzutów ekranu z aplikacji Fitebo. Zwróć WYŁĄCZNIE poprawny JSON, bez markdown:
{"clients":[{
  "name":"Imię Nazwisko","age":liczba_lub_null,"gender":"M"|"K"|null,
  "weight":liczba_lub_null,"height":liczba_lub_null,
  "goal":"masa"|"sila"|"redukcja"|"kondycja"|null,
  "level":"poczatkujacy"|"sredni"|"zaawansowany"|null,
  "injuries":"tekst_lub_null",
  "measurements":[{"date":"YYYY-MM-DD","weight":liczba_lub_null,"waist":liczba_lub_null,"chest":liczba_lub_null,"hips":liczba_lub_null}],
  "sessions":[{"date":"YYYY-MM-DD","time":"HH:MM"|null,"type":"Push|Pull|Legs|FBW|opis dnia","exercises":[{"name":"nazwa ćwiczenia","sets":"3","reps":"12","kg":"22.5","rest":"90s","log":[{"setNo":1,"reps":12,"kg":20},{"setNo":2,"reps":12,"kg":22.5},{"setNo":3,"reps":12,"kg":22.5,"extra":false}]}]}],
  "planDays":[{"dayName":"Push","focus":"klatka barki triceps","exercises":[{"name":"...","sets":"4","reps":"8-10","kg":"60","rest":"180s"}]}],
  "notes":"dodatkowe uwagi tekstowe lub null"
}]}
Zasady: jeśli danych brak, użyj null / pustej tablicy — NIE zmyślaj. Daty w formacie YYYY-MM-DD; godzina sesji jako HH:MM gdy widać na zrzucie. Jeśli nie da się ustalić dokładnej daty, pomiń wpis daty, ale ZACHOWAJ ćwiczenia w planDays. Zrzuty logu treningowego i HISTORII ĆWICZENIA (tabela # / Powt / KG / Obj, kilka dat nad tabelami) MUSZĄ trafić do sessions — każda data = osobna sesja, każda seria = wpis w log[] (nie uśredniaj kg). Serie oznaczone „Dodatkowe” mają extra:true. planDays to szablon planu (liczba serii jako tekst), sessions to faktycznie zrobione treningi. Jeśli w danych jest wielu klientów, zwróć każdego osobno w tablicy.`;

  const content = fbImages.length
    ? [...fbImages.map(img => ({ type:'image', source:{ type:'base64', media_type: img.mediaType, data: img.base64 } })), { type:'text', text: raw || 'Przeanalizuj załączone zrzuty ekranu z Fitebo.' }]
    : raw.substring(0, 15000);

  try{
    const resp = await fetch(W, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ model:'claude-sonnet-4-20250514', max_tokens:8000, system, messages:[{ role:'user', content }] }) });
    const data = await resp.json();
    const rawText = (data.content||[]).map(b=>b.text||'').join('');
    let parsed;
    try{ parsed = JSON.parse(rawText.replace(/```json|```/g,'').trim()); }
    catch(e){ const m = rawText.match(/\{[\s\S]+\}/); if(m) parsed = JSON.parse(m[0]); }

    if(!parsed || !Array.isArray(parsed.clients) || !parsed.clients.length){
      resultEl.innerHTML = '<div style="color:var(--red);font-size:12px;">Nie udało się rozpoznać żadnego klienta. Spróbuj wkleić inny fragment albo wyraźniejszy zrzut ekranu.</div>';
    } else {
      fbParsed = parsed.clients;
      renderFbPreview();
    }
  }catch(e){
    resultEl.innerHTML = '<div style="color:var(--red);font-size:12px;">Błąd: ' + e.message + '</div>';
  }
  btn.disabled = false; btn.textContent = '🔍 Analizuj (AI)';
}

function renderFbPreview(){
  const el = document.getElementById('fb-result');
  let h = '<div style="font-size:11px;color:var(--teal);margin-bottom:8px;">✅ Znaleziono ' + fbParsed.length + ' klient(ów). Odznacz tych, których NIE chcesz importować:</div>';
  fbParsed.forEach((c,i) => {
    h += `<label style="display:flex;align-items:flex-start;gap:8px;background:var(--s3);border:1px solid var(--border);border-radius:8px;padding:8px 10px;margin-bottom:6px;cursor:pointer;">
      <input type="checkbox" id="fb-chk-${i}" checked style="margin-top:2px;">
      <div><div style="font-weight:600;font-size:12px;">${c.name || '(bez imienia)'}</div>
      <div style="font-size:10px;color:var(--muted);margin-top:2px;">${(c.measurements||[]).length} pomiarów · ${(c.sessions||[]).length} sesji · ${(typeof fbPlanDaysFromClientPayload==='function'?fbPlanDaysFromClientPayload(c):[]).length} dni planu</div></div>
    </label>`;
  });
  h += '<button class="btn btn-primary" style="width:100%;margin-top:8px;" onclick="fbImportSelected()">📥 Importuj zaznaczone</button>';
  el.innerHTML = h;
}

async function fbImportSelected(){
  let imported = 0;
  let lastClient = null;
  const attachId=window._fbAttachClientId;
  for(let i=0; i<fbParsed.length; i++){
    const chk = document.getElementById('fb-chk-'+i);
    if(!chk || !chk.checked) continue;
    const c = fbParsed[i];
    if(!c.name) continue;

    const attached=(attachId&&imported===0)?(window.CL||[]).find(x=>x.id===attachId):null;
    let target = attached || fbFindClientByName(c.name);
    if(!target){
      target = withTrainer({
        id: newId('c'), name: c.name,
        email:'', phone:'',
        age: c.age||'', gender: (typeof normalizeClientGender==='function'?normalizeClientGender(c.gender):c.gender)||'M',
        weight: c.weight||'', height: c.height||'',
        goal: c.goal||'masa', level: c.level||'sredni',
        injuries: c.injuries||'', notes: c.notes||'',
        status:'active', joinDate: new Date().toISOString().split('T')[0],
        source:'Fitebo import'
      });
      CL.push(target);
    } else {
      if(c.age&&!target.age)target.age=c.age;
      if(c.weight&&!target.weight)target.weight=c.weight;
      if(c.height&&!target.height)target.height=c.height;
      if(c.goal)target.goal=c.goal;
      if(c.level&&!target.level)target.level=c.level;
      if(c.injuries&&!target.injuries)target.injuries=c.injuries;
      target.source=target.source||'Fitebo import';
    }
    await persistById('clients', target);

    for(const m of (c.measurements||[]).filter(m=>m.date)){
      if(m.weight!=null){
        const me=withTrainer({ id:newId('me'), clientId:target.id, groupId:'mg1', date:m.date, values:{ m1:m.weight }, notes:'Import z Fitebo' });
        window.METRIC_ENTRIES.push(me);
        await persistById('metricEntries', me);
      }
      if(m.waist!=null || m.chest!=null || m.hips!=null){
        const me=withTrainer({ id:newId('me'), clientId:target.id, groupId:'mg2', date:m.date, values:{ m1:m.chest||null, m2:m.waist||null, m3:m.hips||null }, notes:'Import z Fitebo' });
        window.METRIC_ENTRIES.push(me);
        await persistById('metricEntries', me);
      }
    }

    for(const s of (c.sessions||[])){
      const ex=fbMapExercises(s.exercises,'log');
      if(!s.date&&!ex.length)continue;
      const sess = withTrainer({
        id:newId('s'), clientId:target.id, date:s.date||'', time:s.time||'',
        type: s.type || 'Trening (import Fitebo)', duration:60,
        notes:'Zaimportowano z Fitebo', source:'fitebo',
        exercises:ex,
        createdAt: new Date().toISOString()
      });
      SE.push(sess);
      await persistById('sessions', sess);
    }

    const planDays=fbPlanDaysFromClientPayload(c);
    if(planDays.length){
      let plan=(window.PL||[]).find(p=>p&&p.clientId===target.id&&p.source==='fitebo')
        ||(window.PL||[]).find(p=>p&&p.clientId===target.id&&isFiteboPlan(p)&&p.source!=='fitebo-continue');
      const payload={
        name:'Plan z Fitebo',
        clientId:target.id,
        clientName:target.name,
        method:inferFiteboMethod(planDays),
        duration:4,
        days:planDays,
        source:'fitebo',
        fromFitebo:true,
        updatedAt:new Date().toISOString()
      };
      if(!plan){
        plan=withTrainer(Object.assign({id:newId('p'),createdAt:new Date().toISOString()},payload));
        (window.PL||(window.PL=[])).push(plan);
      }else{
        Object.assign(plan,payload);
      }
      await persistById('plans', plan);
    }

    if(c.notes){
      if(!window.CLIENT_TIMELINE) window.CLIENT_TIMELINE = {};
      if(!CLIENT_TIMELINE[target.id]) CLIENT_TIMELINE[target.id] = [];
      CLIENT_TIMELINE[target.id].push({ id:'fbn_'+Date.now(), text:'Import z Fitebo: '+c.notes, type:'notatka', date:new Date().toISOString() });
      if(window._db){ try{ target.timeline=CLIENT_TIMELINE[target.id]; persistById('clients',target); }catch(e){} }
    }

    lastClient=target;
    imported++;
  }

  window._fbAttachClientId=null;
  try{ renderClients(); }catch(e){}
  try{ document.getElementById('nb-clients').textContent = CL.length; }catch(e){}
  fbImages = []; renderFbImagePreviews();
  const planNote=lastClient&&(window.PL||[]).some(p=>p&&p.clientId===lastClient.id&&isFiteboPlan(p))
    ?' Plan z Fitebo jest w zakładce Plan — możesz go kontynuować AI z progresją.'
    :'';
  document.getElementById('fb-result').innerHTML = '<div style="color:var(--teal);font-size:13px;font-weight:600;">✅ Zaimportowano ' + imported + ' klient(ów)!'+planNote+'</div>';
  notify('✓ Import z Fitebo zakończony — ' + imported + ' klient(ów)'+(planNote?' Plan zapisany.':''));
  if(imported===1&&lastClient&&typeof openClientProfile==='function'){
    try{ closeM('m-fitebo'); }catch(e){}
    openClientProfile(lastClient.id);
    if(typeof setCPTab==='function')setCPTab('plan');
  }
}

window.fbFileLoad=fbFileLoad; window.fbImagesLoad=fbImagesLoad; window.fbRemoveImage=fbRemoveImage;
window.fbAnalyze=fbAnalyze; window.fbImportSelected=fbImportSelected;

// Buduje krótkie, automatyczne wnioski dla trenera na bazie danych, które apka już zbiera
// (nastrój/stres z modułu Psycho, frekwencja sesji vs. przypisany plan). Zwraca max 2 najważniejsze.
function buildClientInsight(c,sessions,plans,daysSince){
  const insights=[];

  // 1) Nastrój / stres — trend z ostatnich wpisów w module Psycho
  const psyDaily=(window.CLIENT_PSYCHO?.[c.id]?.daily||[]).slice(-5);
  if(psyDaily.length>=2){
    const avgStress=psyDaily.reduce((s,d)=>s+(d.stress||0),0)/psyDaily.length;
    const moodTrend=psyDaily[psyDaily.length-1].mood-psyDaily[0].mood;
    if(avgStress>=7){
      insights.push({icon:'⚠️',color:'var(--red)',text:`Wysoki poziom stresu w ostatnich wpisach (śr. ${avgStress.toFixed(1)}/10) — rozważ obniżenie intensywności o 15-20% w tym tygodniu.`});
    } else if(moodTrend<=-2){
      insights.push({icon:'📉',color:'var(--orange)',text:'Nastrój klienta spada w ostatnich wpisach — warto zapytać, jak się czuje, zanim naciśniesz na kolejny ciężki trening.'});
    }
  }

  // 2) Frekwencja vs. przypisany plan
  if(plans.length){
    const expectedPerWeek=plans[0].days?.length||3;
    const twoWeeksAgo=new Date();twoWeeksAgo.setDate(twoWeeksAgo.getDate()-14);
    const recentCount=sessions.filter(s=>new Date(s.date)>=twoWeeksAgo).length;
    const expectedTwoWeeks=expectedPerWeek*2;
    if(expectedTwoWeeks>0 && recentCount<expectedTwoWeeks*0.6){
      insights.push({icon:'📊',color:'var(--gold)',text:`${recentCount} sesji w ostatnich 2 tyg. przy planie ${expectedPerWeek}×/tydz. (oczekiwano ~${expectedTwoWeeks}) — rozważ dopytać o przeszkody albo zmniejszyć liczbę dni w planie.`});
    }
  }

  // 3) Długa nieobecność (tylko jeśli nic wcześniej nie wskazano)
  if(!insights.length && daysSince!==null && daysSince>10){
    insights.push({icon:'⏱️',color:'var(--red)',text:`Brak sesji od ${daysSince} dni — dobry moment na krótką wiadomość sprawdzającą, zanim klient całkiem straci rytm.`});
  }

  return insights.slice(0,2);
}

// Inline profile drafts remain separate from the confirmed client record.
const cpEditDrafts=new Map();
const cpEditFieldIds={name:'cpe-name',email:'cpe-email',phone:'cpe-phone',age:'cpe-age',gender:'cpe-gender',weight:'cpe-weight',height:'cpe-height',goal:'cpe-goal',level:'cpe-level',trainingFreq:'cpe-freq',preferredTrainTime:'cpe-train-time',status:'cpe-status',activityLevel:'cpe-activity',sportNotes:'cpe-sport-notes',injuries:'cpe-injuries',notes:'cpe-notes'};
function cpEditClone(value){
  if(Array.isArray(value))return value.map(cpEditClone);
  if(value&&typeof value==='object'&&value.constructor?.name==='Object')return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,cpEditClone(item)]));
  return value;
}
function cpEditFields(){
  const fields={};
  for(const [key,id] of Object.entries(cpEditFieldIds)){const el=document.getElementById(id);if(el)fields[key]=el.value;}
  if(document.getElementById('cpe-preferred-weekdays')&&typeof readPreferredWeekdaysFrom==='function')fields.preferredWeekdays=readPreferredWeekdaysFrom('cpe');
  if(document.getElementById('cpe-prior-sports')){
    if(typeof readSportBackgroundFrom==='function'){
      const bg=readSportBackgroundFrom('cpe');fields.priorSports=bg.priorSports||[];fields.additional_activities=bg.additional_activities||[];
    }else if(typeof readPriorSportsFrom==='function')fields.priorSports=readPriorSportsFrom('cpe');
  }
  if(document.getElementById('cpe-physique-priority')&&typeof readPhysiquePriorityFrom==='function')fields.physiquePriority=readPhysiquePriorityFrom('cpe');
  return fields;
}
function cpEditIsCurrent(state){
  return !!state&&window._cpEditState===state&&state.open&&assignmentSessionCurrent(state.auth)&&
    window._cpEditingClientId===state.clientId&&cpClientId===state.clientId&&cpTab==='overview'&&
    document.getElementById('cp-drawer')?.classList.contains('open')&&
    !!state.card&&document.getElementById('cp-edit-card')===state.card;
}
function captureCPEditDraft(){
  const state=window._cpEditState;
  if(state&&state.open){
    if(!state.candidate&&document.getElementById('cp-edit-card')===state.card)state.fields=cpEditFields();
    state.open=false;
  }
}
function clearCPEditDrafts(){
  cpEditDrafts.clear();window._cpEditState=null;window._cpEditingClientId=null;
  const card=document.getElementById('cp-edit-card');if(card)card.remove();
}
function renderCPEditSaveState(state){
  if(!cpEditIsCurrent(state))return;
  state.card.querySelectorAll('input,select,textarea,button').forEach(el=>{
    if(el.id!=='cpe-cancel-btn'&&el.id!=='cpe-reload-btn'&&el.id!=='cpe-discard-btn')el.disabled=!!state.candidate;
  });
  const btn=document.getElementById('cpe-save-btn');
  if(btn){btn.disabled=!!(state.pending||state.saved||state.conflict);btn.textContent=state.pending?'Zapisuję…':state.saved?'Zapisano':state.error?'Ponów zapis':'💾 Zapisz zmiany';}
  const status=document.getElementById('cpe-save-status');if(status){status.textContent=state.message||'';status.style.color=state.error?'var(--accent)':'var(--muted)';}
  const reload=document.getElementById('cpe-reload-btn');if(reload){reload.hidden=!state.conflict;reload.disabled=!!state.pending;}
  const discard=document.getElementById('cpe-discard-btn');if(discard)discard.disabled=!!(state.pending||state.saved||(state.candidate&&!state.conflict));
}
function mountCPEditDraft(){
  const state=window._cpEditState;
  if(!state||window._cpEditingClientId!==state.clientId||cpClientId!==state.clientId||!assignmentSessionCurrent(state.auth))return;
  const card=document.getElementById('cp-edit-card');if(!card)return;
  state.card=card;state.open=true;
  // Capture the actual rendered defaults once; untouched legacy values are preserved.
  if(!state.displayBase)state.displayBase=cpEditFields();
  renderCPEditSaveState(state);
}
function reloadCPEditDraft(){
  const state=window._cpEditState;
  if(!cpEditIsCurrent(state)||!state.conflict||state.pending)return;
  try{assertAssignmentSession(state.auth,state.conflict);assertAssignmentSession(state.auth,CL.find(c=>c.id===state.clientId));}
  catch(error){state.message=error.message;state.error=true;renderCPEditSaveState(state);return;}
  state.base=cpEditClone(state.conflict);state.fields=cpEditClone(state.base);
  state.operation={auth:state.auth,edit:true,base:state.base};state.candidate=null;state.displayBase=null;state.conflict=null;state.error=false;
  state.message='Wczytano aktualne dane. Wprowadź i zapisz swoje zmiany.';
  state.open=false;
  renderCPOverview(CL.find(c=>c.id===state.clientId));
}
function discardCPEditDraft(){
  const state=window._cpEditState;
  if(!cpEditIsCurrent(state)||state.pending||state.saved||(state.candidate&&!state.conflict))return;
  cpEditDrafts.delete(state.key);state.open=false;
  window._cpEditState=null;window._cpEditingClientId=null;
  const c=CL.find(x=>x.id===state.clientId);if(c)renderCPOverview(c);
}
window.captureCPEditDraft=captureCPEditDraft;
window.clearCPEditDrafts=clearCPEditDrafts;
window.reloadCPEditDraft=reloadCPEditDraft;
window.discardCPEditDraft=discardCPEditDraft;
window.renderCPEditSaveState=renderCPEditSaveState;

function cpClientDataEditHTML(c){
  const state=window._cpEditState;
  if(state&&state.clientId===c.id&&assignmentSessionCurrent(state.auth))c={...state.base,...state.fields};
  const field=(id,label,control)=>`<div class="form-field cp-field-below"><div class="cp-field-control">${control}</div><label class="form-lbl" for="${id}">${label}</label></div>`;
  const intake=typeof clientIntakeFormState==='function'?clientIntakeFormState(c.id):null;
  const intakeLbl=intake&&intake.filled?'Wypełniona':intake&&intake.pending?'Oczekuje na klienta':intake&&intake.sent?'Wysłana':'Nie wysłana';
  const intakeCol=intake&&intake.filled?'var(--teal)':intake&&intake.pending?'var(--orange)':'var(--muted)';
  const goalLabels={masa:'Budowa masy',sila:'Wzrost siły',redukcja:'Redukcja',kondycja:'Kondycja'};
  const levelLabels={poczatkujacy:'Początkujący',sredni:'Średni',zaawansowany:'Zaawansowany'};
  return `<div class="cp-edit-card" id="cp-edit-card">
    <div class="cp-edit-card-hdr">
      <div>
        <div class="cp-edit-card-title">Dane osobowe</div>
        <div class="cp-edit-card-sub">Imię i nazwisko, telefon, e-mail, waga, wzrost, sport — dopisz lub popraw</div>
      </div>
      <button type="button" id="cpe-cancel-btn" class="btn btn-ghost btn-sm" onclick="cancelCPEdit()">Zamknij</button>
    </div>
    <div style="font-size:11px;color:var(--muted);line-height:1.5;margin-bottom:14px;padding:8px 10px;background:var(--s3);border:1px solid var(--border);border-radius:8px;">
      📋 Ankieta wstępna — tylko w Formularzach.
      Status: <b style="color:${intakeCol};">${intakeLbl}</b>${c.goal||c.level||c.trainingFreq?` · ${escHtml(goalLabels[c.goal]||c.goal||'—')} / ${escHtml(levelLabels[c.level]||c.level||'—')}${c.trainingFreq?' / '+escHtml(c.trainingFreq)+'×':''}`:''}
      · <button type="button" class="btn btn-ghost btn-sm" style="padding:2px 8px;font-size:11px;" onclick="setCPTab('forms')">Formularze →</button>
    </div>
    ${field('cpe-name','Imię i nazwisko',`<input class="cp-edit-field form-input" id="cpe-name" autocomplete="name" placeholder="np. Jan Kowalski" value="${escHtml(c.name||'')}">`)}
    <div class="form-grid">
      ${field('cpe-email','Email',`<input class="cp-edit-field form-input" id="cpe-email" type="email" value="${escHtml(c.email||'')}">`)}
      ${field('cpe-phone','Telefon',`<input class="cp-edit-field form-input" id="cpe-phone" type="tel" placeholder="+48 123 456 789" value="${escHtml(c.phone||'')}">`)}
    </div>
    <div class="form-grid">
      ${field('cpe-age','Wiek',`<input type="number" class="cp-edit-field form-input" id="cpe-age" value="${escHtml(c.age||'')}">`)}
      ${field('cpe-gender','Płeć',`<select class="form-select" id="cpe-gender">
          <option value="M" ${((typeof normalizeClientGender==='function'?normalizeClientGender(c.gender):c.gender)||'M')==='M'?'selected':''}>Mężczyzna</option>
          <option value="K" ${((typeof normalizeClientGender==='function'?normalizeClientGender(c.gender):c.gender)||'M')==='K'?'selected':''}>Kobieta</option>
        </select>`)}
    </div>
    <div class="form-grid">
      ${field('cpe-weight','Waga (kg)',`<input type="number" class="cp-edit-field form-input" id="cpe-weight" value="${escHtml(c.weight||'')}" step="0.1">`)}
      ${field('cpe-height','Wzrost (cm)',`<input type="number" class="cp-edit-field form-input" id="cpe-height" value="${escHtml(c.height||'')}">`)}
    </div>
    <div class="form-field cp-field-below">
      <div class="cp-field-control">
        <div class="cp-field-hint">Kolejność = Dzień 1, 2… przy zapisie do kalendarza (nie jest w ankiecie).</div>
        ${typeof preferredWeekdaysChipsHTML==='function'?preferredWeekdaysChipsHTML(c.preferredWeekdays||[],'cpe'):'<div id="cpe-preferred-weekdays-mount"></div>'}
      </div>
      <label class="form-lbl">Preferowane dni tygodnia</label>
    </div>
    ${field('cpe-status','Status',`<select class="form-select" id="cpe-status">
        <option value="active" ${c.status==='active'?'selected':''}>Aktywny</option>
        <option value="inactive" ${c.status==='inactive'?'selected':''}>Nieaktywny</option>
      </select>`)}
    <div class="cp-field-hint">Archiwizacja klienta jest dostępna w menu profilu.</div>
    <div class="form-field cp-field-below">
      <div class="cp-field-control">
        <div class="cp-field-hint">Zaznacz sporty i podaj ile razy w tygodniu — AI zmniejszy objętość na obciążone partie.</div>
        ${typeof sportBackgroundFormHTML==='function'?sportBackgroundFormHTML(c.priorSports,'cpe',c.additional_activities):(typeof priorSportsChipsHTML==='function'?priorSportsChipsHTML(c.priorSports,'cpe'):'')}
      </div>
      <label class="form-lbl">Sporty dodatkowe / tło sportowe</label>
    </div>
    <div class="form-grid">
      ${field('cpe-activity','Dotychczasowa aktywność',`<select class="form-select" id="cpe-activity">
          <option value="sedentary" ${c.activityLevel==='sedentary'?'selected':''}>Siedzący tryb</option>
          <option value="light" ${c.activityLevel==='light'?'selected':''}>Lekka</option>
          <option value="moderate" ${(!c.activityLevel||c.activityLevel==='moderate')?'selected':''}>Umiarkowana</option>
          <option value="active" ${c.activityLevel==='active'?'selected':''}>Aktywny</option>
        </select>`)}
      ${field('cpe-profile-auto','Profil (auto)',`<div class="cp-profile-auto">${typeof clientSportProfileLabel==='function'?escHtml(clientSportProfileLabel(c)||'—'):'—'}</div>`)}
    </div>
    ${field('cpe-sport-notes','Uwagi sportowe',`<input class="form-input" id="cpe-sport-notes" value="${escHtml(c.sportNotes||'')}" placeholder="np. biegał 5 lat, teraz siłownia od zera">`)}
    <div class="form-field cp-field-below">
      <div class="cp-field-control">
        <div class="cp-field-hint">Partie na początku sesji (AI / Live).</div>
        ${typeof physiquePriorityChipsHTML==='function'?physiquePriorityChipsHTML(c.physiquePriority,'cpe'):''}
      </div>
      <label class="form-lbl">Priorytet sylwetkowy</label>
    </div>
    ${field('cpe-notes','Uwagi prywatne',`<textarea class="form-select" id="cpe-notes" rows="2" style="resize:none;">${escHtml(c.notes||'')}</textarea>`)}
    <div id="cpe-save-status" role="status" aria-live="polite" style="font-size:12px;margin:10px 0;"></div>
    <button type="button" id="cpe-discard-btn" class="btn btn-ghost" onclick="discardCPEditDraft()">Odrzuć szkic</button>
    <button type="button" id="cpe-reload-btn" class="btn btn-ghost" hidden onclick="reloadCPEditDraft()">Wczytaj aktualne dane</button>
    <button type="button" id="cpe-save-btn" class="btn btn-primary" style="width:100%;" onclick="saveCPEdit('${c.id}')">💾 Zapisz zmiany</button>
  </div>`;
}
function startCPEdit(clientId){
  const id=clientId||(typeof cpClientId!=='undefined'?cpClientId:window.cpClientId);
  if(!id)return;
  const c=CL.find(x=>x.id===id),auth=assignmentSession();
  try{assertAssignmentSession(auth,c);}catch(error){notify(error.message);return;}
  captureCPEditDraft();
  for(const [key,draft] of cpEditDrafts)if(!assignmentSessionCurrent(draft.auth))cpEditDrafts.delete(key);
  const key=JSON.stringify([auth.uid,auth.generation,id]);
  let state=cpEditDrafts.get(key);
  if(state&&state.saved&&!state.pending){cpEditDrafts.delete(key);state=null;}
  if(!state){
    const base=cpEditClone(c);state={auth,key,clientId:id,base,fields:cpEditClone(base),operation:{auth,edit:true,base}};
    cpEditDrafts.set(key,state);
  }
  const alreadyOpen=typeof cpClientId!=='undefined'&&cpClientId===id;
  if(!alreadyOpen&&typeof openClientProfile==='function'){
    openClientProfile(id);
  }
  window._cpEditState=state;window._cpEditingClientId=id;
  if(typeof setCPTab==='function')setCPTab('overview');
  else if(typeof renderCPOverview==='function')renderCPOverview(c);
  requestAnimationFrame(()=>{
    if(!cpEditIsCurrent(state))return;
    const card=document.getElementById('cp-edit-card')||document.querySelector('.cp-edit-card');
    if(card&&card.scrollIntoView)card.scrollIntoView({behavior:'smooth',block:'start'});
    const nameEl=document.getElementById('cpe-name');
    if(nameEl){
      nameEl.focus();
      try{const n=nameEl.value.length;nameEl.setSelectionRange(n,n);}catch(e){}
    }
  });
}
function cancelCPEdit(){
  captureCPEditDraft();
  window._cpEditingClientId=null;
  const c=CL.find(x=>x.id===cpClientId);
  if(c&&typeof renderCPOverview==='function')renderCPOverview(c);
}
window.startCPEdit=startCPEdit;
window.cancelCPEdit=cancelCPEdit;

function cpMetricLatest(clientId,groupId,metricId){
  const list=(window.METRIC_ENTRIES||[]).filter(e=>e.clientId===clientId&&e.groupId===groupId&&e.values&&e.values[metricId]!=null)
    .sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  return list[0]||null;
}

function cpMetricDeltaPct(clientId,groupId,metricId){
  const list=(window.METRIC_ENTRIES||[]).filter(e=>e.clientId===clientId&&e.groupId===groupId&&e.values&&e.values[metricId]!=null)
    .sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  if(list.length<2)return null;
  const cur=parseFloat(list[0].values[metricId]);
  const prev=parseFloat(list[1].values[metricId]);
  if(!isFinite(cur)||!isFinite(prev)||!prev)return null;
  return Math.round(((cur-prev)/Math.abs(prev))*1000)/10;
}

function cpMetricSeries(clientId,groupId,metricId,limit){
  return (window.METRIC_ENTRIES||[]).filter(e=>e.clientId===clientId&&e.groupId===groupId&&e.values&&e.values[metricId]!=null)
    .sort((a,b)=>(a.date||'').localeCompare(b.date||''))
    .slice(-(limit||8))
    .map(e=>({d:e.date,v:parseFloat(e.values[metricId])}))
    .filter(p=>isFinite(p.v));
}

/** Mini sparkline for Overview metric cards (Everfit-style). */
function cpOvSparkSVG(points,color,bars){
  const pts=(points||[]).filter(p=>p&&isFinite(p.v));
  if(pts.length<2)return'';
  const labeled=!!bars&&pts.length<=4;
  const W=160,H=labeled?52:36,pad=2,labelH=labeled?12:0;
  const col=color||'var(--accent)';
  if(bars){
    const max=Math.max(...pts.map(p=>p.v),1);
    const bw=Math.max(3,Math.floor((W-pad*2)/pts.length)-2);
    return `<svg class="cp-ov-spark" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">${pts.map((p,i)=>{
      const chartH=H-pad*2-labelH;
      const bh=Math.max(2,Math.round((p.v/max)*chartH));
      const x=pad+i*(bw+2);const y=H-pad-labelH-bh;
      const lab=labeled?`<text x="${(x+bw/2).toFixed(1)}" y="${H-2}" text-anchor="middle" font-size="8" fill="currentColor">${escHtml(String(Math.round(p.v*10)/10))}</text>`:'';
      return `<rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="1.5" fill="${col}" opacity="0.85"/>${lab}`;
    }).join('')}</svg>`;
  }
  const minV=Math.min(...pts.map(p=>p.v));
  const maxV=Math.max(...pts.map(p=>p.v));
  const range=(maxV-minV)||1;
  const xs=pts.map((_,i)=>pad+(i/(pts.length-1))*(W-pad*2));
  const ys=pts.map(p=>pad+(H-pad*2)-((p.v-minV)/range)*(H-pad*2));
  const path='M'+xs.map((x,i)=>x.toFixed(1)+','+ys[i].toFixed(1)).join('L');
  return `<svg class="cp-ov-spark" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none"><path d="${path}" fill="none" stroke="${col}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}

function cpDaysSinceYmd(raw){
  const s=String(raw||'').slice(0,10);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return 999;
  const today=typeof todayYmd==='function'?todayYmd():(function(){
    const d=new Date();const p=n=>String(n).padStart(2,'0');
    return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());
  })();
  if(!/^\d{4}-\d{2}-\d{2}$/.test(today))return 999;
  const a=new Date(s+'T12:00:00').getTime();
  const b=new Date(today+'T12:00:00').getTime();
  if(!a||!b||isNaN(a)||isNaN(b))return 999;
  return Math.max(0,Math.round((b-a)/86400000));
}

/** Zielony = wpis ≤2 dni; żółty = 3–6 dni; czerwony = ≥7 dni lub brak. */
function cpClientPulseStatus(clientId){
  const filled=((window.CHECKINS&&window.CHECKINS[clientId])||[]).filter(x=>x&&x.status==='filled');
  const lastFilled=typeof latestFilledCheckin==='function'?latestFilledCheckin(clientId):filled.slice().sort((a,b)=>String(b.filledAt||b.date||b.createdAt||'').localeCompare(String(a.filledAt||a.date||a.createdAt||'')))[0];
  const logged=typeof completedWorkouts==='function'?completedWorkouts(clientId):(window.SE||[]).filter(s=>s&&s.clientId===clientId&&(s.source==='live'||s.source==='client'));
  const lastLog=logged.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||''))[0];
  const dates=[];
  if(lastFilled)dates.push(typeof checkinActivityDate==='function'?checkinActivityDate(lastFilled):(lastFilled.filledAt||lastFilled.date||lastFilled.createdAt));
  if(lastLog)dates.push(lastLog.date);
  if(!dates.length)return{tone:'bad',label:'Brak wpisów',days:null,hint:'Brak raportu i odhaczonego treningu'};
  const days=Math.min(...dates.map(cpDaysSinceYmd));
  if(days<=2)return{tone:'good',label:'Na czas',days,hint:'Ostatni wpis '+days+' d. temu'};
  if(days<=6)return{tone:'warn',label:'Brak raportu',days,hint:'Brak wpisu od '+days+' dni'};
  return{tone:'bad',label:'Cichy tydzień',days,hint:'Brak wpisów od '+days+' dni'};
}
window.cpClientPulseStatus=cpClientPulseStatus;

const CP_OV_ADH_MIN=4;
const CP_OV_SLEEP_MIN=4;
const CP_OV_MASS_TREND_MIN=2;
function cpProfileSubtext(c){
  if(!c)return'—';
  const goalLabels={masa:'Budowa masy',sila:'Wzrost siły',redukcja:'Redukcja',kondycja:'Kondycja'};
  const levelLabels={poczatkujacy:'Początkujący',sredni:'Średni',zaawansowany:'Zaawansowany'};
  const goal=goalLabels[c.goal]||c.goal||'Brak celu';
  const level=levelLabels[c.level]||'';
  return goal+(level?' · '+level:'')+(c.age?' · '+c.age+' lat':'');
}
function cpApplyProfileSubtext(c){
  const el=typeof document!=='undefined'?document.getElementById('cp-sub'):null;
  if(el)el.textContent=cpProfileSubtext(c);
}
function cpClientHasPlanDays(c){
  if(!c||!c.id)return false;
  const plan=typeof latestClientPlan==='function'?latestClientPlan(c.id):((window.PL||[]).filter(p=>p&&p.clientId===c.id).slice(-1)[0]||null);
  return !!(plan&&(plan.days||[]).some(d=>d&&!d.rest));
}
function cpAdhSampleOk(a){
  return !!(a&&Number(a.assigned||0)>=CP_OV_ADH_MIN);
}
function cpClientStatusTruth(c){
  if(!c)return{tone:'info',label:'Brak klienta',hint:'',reason:'none',pulse:null,ob:null,scheduleOk:false};
  const pulse=typeof cpClientPulseStatus==='function'?cpClientPulseStatus(c.id):{tone:'info',label:'',hint:''};
  const ob=typeof getClientOnboard==='function'?getClientOnboard(c):null;
  const scheduleOk=!!(ob&&ob.schedule)||cpClientHasPlanDays(c);
  const snap=typeof clientSituationSnapshot==='function'?clientSituationSnapshot(c.id):null;
  const adh30=(snap&&snap.facts&&snap.facts.adh30)||{};
  if(ob&&!ob.invite){
    return{tone:'warn',label:'Brak dostępu',hint:'Klient nie ma jeszcze zaproszenia do aplikacji',reason:'invite',pulse,ob,scheduleOk};
  }
  if(ob&&!ob.complete){
    const miss=[];
    if(!ob.intake)miss.push('ankieta wstępna');
    if(!ob.baseline)miss.push('pomiary');
    if(!scheduleOk)miss.push('dni treningowe');
    if(!ob.plan)miss.push('plan');
    if(!ob.calendar&&!ob.session)miss.push('wpis w kalendarzu');
    if(ob.package===false)miss.push('pakiet');
    return{tone:'warn',label:'Start niedokończony',hint:miss.length?('Brakuje: '+miss.join(', ')):'Dokończ start współpracy',reason:'onboard',pulse,ob,scheduleOk};
  }
  if(pulse.tone==='bad')return{tone:'bad',label:pulse.label,hint:pulse.hint,reason:'pulse',pulse,ob,scheduleOk};
  if(cpAdhSampleOk(adh30)&&Number(adh30.logged||0)>0&&adh30.pct<50){
    return{tone:'warn',label:'Słaba regularność',hint:'Zrobione '+adh30.logged+' z '+adh30.assigned+' treningów w 30 dniach',reason:'adh',pulse,ob,scheduleOk};
  }
  if(pulse.tone==='warn')return{tone:'warn',label:pulse.label,hint:pulse.hint,reason:'pulse',pulse,ob,scheduleOk};
  return{tone:pulse.tone||'good',label:pulse.label||'Na czas',hint:pulse.hint||'',reason:'ok',pulse,ob,scheduleOk};
}
function cpOverviewFirstName(c){
  const n=String(c&&c.name||'').trim();
  if(!n)return'Klient';
  return n.split(/\s+/)[0];
}
function cpOverviewAlertHTML(c){
  if(!c)return'';
  const esc=typeof escHtml==='function'?escHtml:(s=>String(s??''));
  const next=typeof clientNextStartStep==='function'?clientNextStartStep(c):null;
  if(next){
    const action=esc('openClientNextStartStep('+JSON.stringify(c.id)+')');
    return `<div class="cp-ov-alert cp-ov-alert-soft" data-cp-alert="onboard">
      <div><div class="cp-ov-alert-title">Następny krok: ${esc(next.label)}</div>
      <div>${esc(next.why)}</div><div style="font-size:12px;color:var(--muted);margin-top:6px;">Start współpracy: ${next.done} z ${next.total} kroków</div></div>
      <button type="button" class="btn btn-ghost btn-sm" data-cp-alert-cta="onboard" onclick="${action}">${esc(next.label)}</button>
    </div>`;
  }
  const truth=cpClientStatusTruth(c);
  const ob=truth.ob;
  if(!ob||ob.complete)return'';
  if(!ob.invite){
    const first=esc(cpOverviewFirstName(c));
    return `<div class="cp-ov-alert" data-cp-alert="invite">
      <div>
        <div class="cp-ov-alert-title">${first} nie ma jeszcze dostępu do aplikacji</div>
        <div class="cp-ov-alert-sub">Bez apki nie będzie check-inów, zdjęć, Garmina ani pomiarów od klienta.</div>
      </div>
      <div class="cp-ov-alert-actions">
        <button type="button" class="btn btn-ghost btn-sm" data-cp-alert-cta="steps" onclick="focusCpOverviewSection('cp-ov-missing')">Zobacz kroki</button>
        <button type="button" class="btn btn-sm cp-ov-alert-cta" data-cp-alert-cta="invite" onclick="typeof openInviteModal==='function'&&openInviteModal('${esc(c.id)}')">Wyślij zaproszenie</button>
      </div>
    </div>`;
  }
  const miss=[];
  if(!ob.intake)miss.push('ankieta');
  if(!ob.baseline)miss.push('pomiary');
  if(!truth.scheduleOk)miss.push('dni treningowe');
  if(!ob.plan)miss.push('plan');
  if(!ob.calendar&&!ob.session)miss.push('kalendarz');
  if(!miss.length&&ob.package===false)miss.push('pakiet');
  if(!miss.length)return'';
  const onlyMeas=miss.length===1&&miss[0]==='pomiary';
  if(onlyMeas){
    const wN=typeof cpOverviewWeightCount30==='function'?cpOverviewWeightCount30(c.id):0;
    if(wN<2)return'';
    return `<div class="cp-ov-alert cp-ov-alert-soft" data-cp-alert="onboard">
    <div>
      <div class="cp-ov-alert-title">Brakuje pomiarów</div>
    </div>
    <button type="button" class="btn btn-ghost btn-sm" data-cp-alert-cta="baseline" onclick="typeof openClientBaselineModal==='function'&&openClientBaselineModal('${esc(c.id)}')">Dodaj pomiary</button>
  </div>`;
  }
  return `<div class="cp-ov-alert cp-ov-alert-soft" data-cp-alert="onboard">
    <div>
      <div class="cp-ov-alert-title">Brakuje: ${esc(miss.join(', '))}</div>
    </div>
    <button type="button" class="btn btn-ghost btn-sm" data-cp-alert-cta="onboard" onclick="openClientOnboardChecklist('${esc(c.id)}')">Dokończ</button>
  </div>`;
}
function cpOverviewHasApp(c){
  if(!c)return false;
  return !!(c.inviteSent||c.appInvited||c.inviteSentAt||c.inviteAcceptedAt||c.appJoined||c.appJoinedAt);
}
function cpOverviewHasLastName(c){
  if(!c)return false;
  if(String(c.lastName||c.surname||'').trim())return true;
  const parts=String(c.name||'').trim().split(/\s+/).filter(Boolean);
  return parts.length>=2;
}
function cpOverviewMissingItems(c){
  const client=[];
  const trainer=[];
  if(!c)return{client,trainer,hasApp:false,items:[]};
  const id=c.id;
  const hasApp=cpOverviewHasApp(c);
  const metricsOn=typeof bmFeatureOn==='function'?bmFeatureOn(c):true;
  const photosOn=typeof ppFeatureOn==='function'?ppFeatureOn(c):true;
  const filled=((window.CHECKINS&&window.CHECKINS[id])||[]).filter(x=>x&&x.status==='filled');
  const photos=photosOn&&typeof ppListFor==='function'?ppListFor(id):[];
  const physique=photosOn&&typeof cpLatestPhysique==='function'?cpLatestPhysique(id):null;
  const garmin=metricsOn&&typeof cpGarminWeekAvg==='function'?cpGarminWeekAvg(id):{n:0};
  const hr=metricsOn?(typeof cpMetricLatest==='function'?(cpMetricLatest(id,'mg4','m1')||cpMetricLatest(id,'mg6','m3')):null):null;
  const steps=metricsOn&&typeof cpMetricLatest==='function'?cpMetricLatest(id,'mg6','m1'):null;
  const sleep=typeof cpMetricLatest==='function'?cpMetricLatest(id,'mg5','m2'):null;
  const injuries=typeof clientInjuriesText==='function'?clientInjuriesText(c):(c.injuries||'');
  const ask=kind=>`cpRemindClient('${id}','${kind}')`;
  if(!filled.length)client.push({id:'checkin',label:'Check-in',cta:'',onclick:ask('checkin')});
  if(photosOn&&!(photos&&photos.length)&&!(physique&&(physique.front||physique.side||physique.back))){
    client.push({id:'photos',label:'Zdjęcia',cta:'',onclick:ask('photos')});
  }
  if(metricsOn&&!(garmin&&garmin.n))client.push({id:'garmin',label:'Garmin',cta:'',onclick:ask('garmin')});
  if(metricsOn&&!steps)client.push({id:'steps',label:'Kroki',cta:'',onclick:ask('steps')});
  if(!sleep)client.push({id:'sleep',label:'Sen',cta:'',onclick:ask('sleep')});
  if(!cpOverviewHasLastName(c))trainer.push({id:'lastname',label:'Nazwisko',cta:'Uzupełnij',onclick:`startCPEdit('${id}')`});
  if(!String(c.phone||'').trim())trainer.push({id:'phone',label:'Telefon',cta:'Uzupełnij',onclick:`startCPEdit('${id}')`});
  if(c.age==null||c.age==='')trainer.push({id:'age',label:'Wiek',cta:'Uzupełnij',onclick:`startCPEdit('${id}')`});
  if(c.height==null||c.height==='')trainer.push({id:'height',label:'Wzrost',cta:'Uzupełnij',onclick:`startCPEdit('${id}')`});
  if(metricsOn&&!hr)trainer.push({id:'hr',label:'Tętno spoczynkowe',cta:'Dodaj pomiar',onclick:`setCPTab('metrics')`});
  if(!String(injuries||'').trim())trainer.push({id:'injuries',label:'Ograniczenia / kontuzje',cta:'Uzupełnij',onclick:`startCPEdit('${id}')`});
  const items=hasApp?client.concat(trainer):trainer.slice();
  return{client,trainer,hasApp,items};
}
function cpOverviewMissingHTML(c){
  const pack=cpOverviewMissingItems(c);
  const client=pack.client||[];
  const trainer=pack.trainer||[];
  const hasApp=!!pack.hasApp;
  if(!client.length&&!trainer.length)return'';
  const esc=typeof escHtml==='function'?escHtml:(s=>String(s??''));
  const row=(it,withCta)=>`<li class="cp-ov-missing-item" data-cp-missing-item="${esc(it.id)}">
        <span>${esc(it.label)}</span>
        ${withCta&&it.cta?`<button type="button" class="btn btn-ghost btn-sm" onclick="event.stopPropagation();${it.onclick}">${esc(it.cta)}</button>`:''}
      </li>`;
  let body='';
  if(client.length){
    if(!hasApp){
      body+=`<div class="cp-ov-missing-group" data-cp-missing-group="client">
        <div class="cp-ov-missing-gh">Uzupełni klient po zaproszeniu</div>
        <p class="cp-ov-missing-line">${esc(client.map(x=>x.label).join(', '))}.</p>
      </div>`;
    }else{
      body+=`<div class="cp-ov-missing-group" data-cp-missing-group="client">
        <div class="cp-ov-missing-gh">Uzupełni klient</div>
        <div class="cp-ov-missing-ask"><button type="button" class="btn btn-ghost btn-sm" data-cp-missing-ask="all" onclick="event.stopPropagation();cpRemindAllMissing('${esc(c.id)}')">Poproś o wszystko</button></div>
        <ul class="cp-ov-missing-list">${client.map(it=>row(it,false)).join('')}</ul>
      </div>`;
    }
  }
  if(trainer.length){
    body+=`<div class="cp-ov-missing-group" data-cp-missing-group="trainer">
      <div class="cp-ov-missing-gh">Do uzupełnienia przez Ciebie</div>
      <ul class="cp-ov-missing-list">${trainer.map(it=>row(it,true)).join('')}</ul>
    </div>`;
  }
  if(!body)return'';
  return `<div class="cp-ov-missing" id="cp-ov-missing" data-cp-missing="list">
    <div class="cp-ov-rail-hd"><span>Brakujące dane</span></div>
    ${body}
  </div>`;
}
window.cpProfileSubtext=cpProfileSubtext;
window.cpApplyProfileSubtext=cpApplyProfileSubtext;
window.cpClientHasPlanDays=cpClientHasPlanDays;
window.cpAdhSampleOk=cpAdhSampleOk;
window.cpClientStatusTruth=cpClientStatusTruth;
window.cpOverviewFirstName=cpOverviewFirstName;
window.cpOverviewHasApp=cpOverviewHasApp;
window.cpOverviewHasLastName=cpOverviewHasLastName;
window.cpOverviewAlertHTML=cpOverviewAlertHTML;
window.cpOverviewMissingItems=cpOverviewMissingItems;
window.cpOverviewMissingHTML=cpOverviewMissingHTML;
function cpOverviewVerdictIsThin(c,v){
  const truth=typeof cpClientStatusTruth==='function'?cpClientStatusTruth(c):null;
  if(truth&&(truth.reason==='invite'||truth.reason==='onboard'))return true;
  if(!v||!v.verdict)return true;
  const adh=(v.stats&&v.stats.adh30)||{};
  const sampleOk=typeof cpAdhSampleOk==='function'?cpAdhSampleOk(adh):Number(adh.assigned||0)>=CP_OV_ADH_MIN;
  if(v.verdict==='stabilnie'&&(!sampleOk||v.score==null||Number(v.score)===0))return true;
  return false;
}
window.cpOverviewVerdictIsThin=cpOverviewVerdictIsThin;

function cpLatestPhysique(clientId){
  const list=typeof ppListFor==='function'?ppListFor(clientId):[];
  const latest=list.length?list[list.length-1]:null;
  if(!latest)return null;
  const photos=latest.photos||{};
  return{
    date:latest.date||'',
    weight:latest.weight||'',
    front:photos.front||latest.front||'',
    side:photos.side||latest.side||'',
    back:photos.back||latest.back||''
  };
}
window.cpLatestPhysique=cpLatestPhysique;

function cpGarminWeekAvg(clientId){
  const today=typeof todayYmd==='function'?todayYmd():new Date().toISOString().slice(0,10);
  const from=(()=>{const d=new Date(today+'T12:00:00');d.setDate(d.getDate()-6);return d.toISOString().slice(0,10);})();
  const entries=(window.METRIC_ENTRIES||[]).filter(e=>e&&e.clientId===clientId&&e.groupId==='mg6'&&e.date>=from&&e.date<=today);
  if(!entries.length)return{n:0,steps:null,kcal:null,hr:null};
  const byDay={};
  entries.forEach(e=>{
    const day=e.date;
    if(!byDay[day])byDay[day]={steps:0,kcal:0,hrSum:0,hrN:0};
    const v=e.values||{};
    const st=parseFloat(v.m1);if(isFinite(st)&&st>0)byDay[day].steps+=st;
    const kcal=parseFloat(v.m2);if(isFinite(kcal)&&kcal>0)byDay[day].kcal+=kcal;
    const hr=parseFloat(v.m3);if(isFinite(hr)&&hr>0){byDay[day].hrSum+=hr;byDay[day].hrN++;}
  });
  const days=Object.keys(byDay);
  const n=days.length;
  const avgDays=(pick)=>{
    const vals=days.map(pick).filter(v=>v>0);
    if(!vals.length)return null;
    return Math.round(vals.reduce((a,b)=>a+b,0)/vals.length);
  };
  return{
    n,
    steps:avgDays(d=>byDay[d].steps),
    kcal:avgDays(d=>byDay[d].kcal),
    hr:avgDays(d=>byDay[d].hrN?byDay[d].hrSum/byDay[d].hrN:0)
  };
}
window.cpGarminWeekAvg=cpGarminWeekAvg;

function cpTrainIconRow(done,assigned){
  const a=Math.max(0,Number(assigned)||0);
  const d=Math.max(0,Math.min(Number(done)||0,a||Number(done)||0));
  if(!a&&!d)return'<div class="cp-ov-ico-row"><span class="cp-ov-ico empty">—</span></div>';
  const n=Math.min(Math.max(a,d),14);
  let html='';
  for(let i=0;i<n;i++){
    html+=i<d?'<span class="cp-ov-ico done" title="Odhaczone">✓</span>':'<span class="cp-ov-ico plan" title="Zaplanowany">⏱</span>';
  }
  if(a>14)html+='<span class="cp-ov-ico-more">+'+escHtml(String(a-14))+'</span>';
  return'<div class="cp-ov-ico-row">'+html+'</div>';
}
window.cpTrainIconRow=cpTrainIconRow;

function cpRemindClient(clientId,kind){
  const c=(window.CL||[]).find(x=>x.id===clientId);
  if(!c){if(typeof notify==='function')notify('Nie znaleziono klienta');return false;}
  const text=kind==='onboard'
    ?'👋 Przypomnienie: dokończ start współpracy w aplikacji (pomiary / plan / kalendarz).'
    :(kind==='workout'
      ?'💪 Przypomnienie o treningu — odhacz sesję w aplikacji, gdy zrobisz.'
      :(kind==='photos'
        ?'📸 Wrzuć zdjęcia postępu w aplikacji (przód / bok / tył).'
        :(kind==='garmin'
          ?'⌚ Wrzuć dane z Garmina albo zaimportuj CSV w aplikacji.'
          :(kind==='steps'
            ?'🚶 Dodaj pomiar kroków w aplikacji albo z Garmina.'
            :(kind==='sleep'
              ?'😴 Oceń sen w aplikacji (1–10).'
              :'💬 Krótki check-in od trenera — daj znać, jak idzie.')))));
  if(typeof pushMsg==='function')pushMsg(clientId,text);
  if(typeof notify==='function')notify('✓ Wiadomość poszła do czatu klienta');
  return true;
}
window.cpRemindClient=cpRemindClient;
function cpRemindAllMissing(clientId){
  const c=(window.CL||[]).find(x=>x&&x.id===clientId);
  if(!c){if(typeof notify==='function')notify('Nie znaleziono klienta');return false;}
  const pack=typeof cpOverviewMissingItems==='function'?cpOverviewMissingItems(c):{client:[]};
  const labels=(pack.client||[]).map(x=>x&&x.label).filter(Boolean);
  if(!labels.length){if(typeof notify==='function')notify('Brak danych do uzupełnienia przez klienta');return false;}
  const text='👋 Uzupełnij w aplikacji: '+labels.join(', ')+'.';
  if(typeof pushMsg==='function')pushMsg(clientId,text);
  if(typeof notify==='function')notify('✓ Wiadomość poszła do czatu klienta');
  return true;
}
window.cpRemindAllMissing=cpRemindAllMissing;

function cpCollapseDaySessions(sessDay){
  const groups=[];
  const byKey={};
  (sessDay||[]).forEach(s=>{
    const title=typeof sessionTitle==='function'?sessionTitle(s):(s.type||s.title||'Sesja');
    const key=[s.planId||'',s.dayIdx??'',s.source==='planned'?'planned':'recorded',String(title).toLowerCase().trim()].join('|');
    if(!byKey[key]){
      byKey[key]={title,items:[],happened:false,s};
      groups.push(byKey[key]);
    }
    byKey[key].items.push(s);
    if(typeof sessionHappened==='function'&&sessionHappened(s))byKey[key].happened=true;
  });
  return{groups,shown:groups.slice(0,2),extra:Math.max(0,groups.length-2),total:(sessDay||[]).length};
}
window.cpCollapseDaySessions=cpCollapseDaySessions;

/** Assignment: tylko plan aktywny, jedna zaplanowana sesja na dzień (bez starych kopii PPL+FBW). */
function cpAssignmentSessions(clientId,opts){
  const all=(window.SE||[]).filter(s=>s&&s.clientId===clientId);
  const active=typeof latestClientPlan==='function'?latestClientPlan(clientId):(typeof clientPlanForCalendar==='function'?clientPlanForCalendar(clientId):null);
  const activeId=active&&active.id;
  const other=all.filter(s=>s.source!=='planned');
  let planned=all.filter(s=>s.source==='planned');
  if(activeId)planned=planned.filter(s=>s.planId===activeId);
  const keepPlanned=opts&&opts.keepPlanned;
  const loggedDates=new Set(other.filter(s=>typeof isLoggedWorkout==='function'?isLoggedWorkout(s):(s.source==='client'||s.source==='live'||s.source==='sala')).map(s=>String(s.date||'').slice(0,10)));
  const byDate={};
  planned.forEach(s=>{
    const d=s.date;
    if(!d)return;
    const cur=byDate[d];
    if(!cur){byDate[d]=s;return;}
    const a=cur.dayIdx,b=s.dayIdx;
    if(b!=null&&(a==null||Number(b)<Number(a)))byDate[d]=s;
  });
  const plannedRows=Object.keys(byDate).map(k=>byDate[k]);
  const plannedShown=keepPlanned?plannedRows:plannedRows.filter(s=>!other.some(o=>typeof sessionMatchesPlanned==='function'&&sessionMatchesPlanned(s,o)));
  return other.concat(plannedShown);
}
window.cpAssignmentSessions=cpAssignmentSessions;

function cpSetsVolume(sets){
  let vol=0,n=0;
  (sets||[]).forEach(s=>{
    if(typeof isWorkingSet==='function'&&!isWorkingSet(s))return;
    const kg=parseFloat(s&&s.kg);
    const reps=parseFloat(s&&s.reps);
    if(Number.isFinite(kg)&&kg>0&&Number.isFinite(reps)&&reps>0){vol+=kg*reps;n++;}
  });
  return n?vol:null;
}
function cpLoadDropFacts(clientId){
  const logged=(window.SE||[]).filter(s=>{
    if(!s||s.clientId!==clientId)return false;
    return typeof isLoggedTrainingSession==='function'?isLoggedTrainingSession(s):(s.source!=='planned'&&s.source!=='live-draft');
  });
  const seen=new Set();
  const names=[];
  logged.forEach(s=>(s.exercises||[]).forEach(e=>{
    const n=String(e&&e.name||'').trim();
    const k=n.toLowerCase();
    if(!n||seen.has(k))return;
    seen.add(k);
    names.push(n);
  }));
  const drops=[];
  names.forEach(name=>{
    const load=typeof lastLoadForExercise==='function'?lastLoadForExercise(clientId,name):null;
    const hist=load&&load.history;
    if(!hist||hist.length<2)return;
    const last=cpSetsVolume(hist[0].sets);
    const prev=cpSetsVolume(hist[1].sets);
    if(last==null||prev==null||prev<=0||last>prev*0.85)return;
    drops.push({name,pct:Math.round((1-last/prev)*100),last,prev});
  });
  drops.sort((a,b)=>b.pct-a.pct);
  return drops.slice(0,2);
}
function cpSleepTrendFact(clientId){
  const series=typeof cpMetricSeries==='function'?cpMetricSeries(clientId,'mg5','m2',8):[];
  if(!series.length)return null;
  const last=series[series.length-1].v;
  const prev=series.length>1?series[series.length-2].v:null;
  if(!Number.isFinite(last))return null;
  if(series.length<CP_OV_SLEEP_MIN||!Number.isFinite(prev)){
    return{last,prev,dir:'thin',n:series.length,min:CP_OV_SLEEP_MIN};
  }
  const dir=last<prev-0.7?'down':last>prev+0.7?'up':'flat';
  return{last,prev,dir,n:series.length,min:CP_OV_SLEEP_MIN};
}
function cpMassDelta30Fact(clientId){
  const series=typeof cpMetricSeries==='function'?cpMetricSeries(clientId,'mg1','m1',40):[];
  if(!series.length)return{value:null,delta:null};
  const last=series[series.length-1];
  const d=new Date(String(last.d||'')+'T12:00:00');
  if(isNaN(d.getTime()))return{value:last.v,delta:null};
  d.setDate(d.getDate()-30);
  const p=n=>String(n).padStart(2,'0');
  const cutoff=d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());
  const window=series.filter(x=>String(x.d||'')>=cutoff);
  const first=(window.length?window:series)[0];
  const delta=window.length>=2?Math.round((last.v-first.v)*10)/10:null;
  return{value:last.v,delta};
}
function cpSitClip(s,n){
  const t=String(s||'').replace(/\s+/g,' ').trim();
  if(t.length<=n)return t;
  return t.slice(0,Math.max(0,n-1)).trim()+'…';
}
function cpNextSessionFocusItems(clientId){
  const items=[];
  const c=(window.CL||[]).find(x=>x&&x.id===clientId)||null;
  const snap=typeof clientSituationSnapshot==='function'?clientSituationSnapshot(clientId):null;
  const inj=typeof clientInjuriesText==='function'?clientInjuriesText(c):(c&&c.injuries)||'';
  if(inj)items.push({kind:'injury',tone:'watch',text:'Kontuzja / ograniczenie: '+cpSitClip(inj,90)});
  cpLoadDropFacts(clientId).forEach(d=>{
    items.push({kind:'load',tone:'watch',text:cpSitClip(d.name,42)+': volume −'+d.pct+'% vs poprzedni trening'});
  });
  const sleep=cpSleepTrendFact(clientId);
  if(sleep&&sleep.dir==='down'&&(sleep.n==null||sleep.n>=CP_OV_SLEEP_MIN)){
    items.push({kind:'sleep',tone:'watch',text:'Sen spada ('+sleep.prev+' → '+sleep.last+') — lżejszy start'});
  }
  const ci=snap&&snap.facts&&snap.facts.checkinStatus;
  if(ci==='overdue')items.push({kind:'checkin',tone:'act',text:'Check-in przeterminowany — zbierz samopoczucie na treningu'});
  else if(ci==='pending')items.push({kind:'checkin',tone:'watch',text:'Check-in czeka — dopytaj o samopoczucie'});
  const hw=snap&&snap.facts&&snap.facts.homework;
  if(hw&&hw.late>0){
    items.push({kind:'homework',tone:'watch',text:hw.late===1?'1 zadanie domowe po terminie':(hw.late+' zad. dom. po terminie')});
  }
  const pkg=snap&&snap.facts&&snap.facts.package;
  if(pkg&&typeof pkg.daysLeft==='number'&&pkg.daysLeft<=7){
    const left=pkg.daysLeft;
    const txt=left<=0?'Pakiet wygasa dzisiaj':(left===1?'Pakiet kończy się jutro':('Pakiet kończy się za '+left+' dni'));
    items.push({kind:'package',tone:left<=0?'act':'watch',text:txt});
  }
  const adh=snap&&snap.facts&&snap.facts.adh7;
  if(adh&&adh.assigned>0&&adh.logged>0&&adh.pct<50){
    items.push({kind:'adherence',tone:'watch',text:'Treningi 7 dni: '+adh.logged+'/'+adh.assigned+' — dopytaj, czy plan jest realny'});
  }
  if(!items.length)items.push({kind:'ok',tone:'ok',text:'Brak szczególnych sygnałów — jedź planem.'});
  return items.slice(0,5);
}
function cpOverviewSitTone(kind,snap,mass,sleep,opts){
  const facts=snap&&snap.facts||{};
  if(kind==='train'){
    const a=facts.adh7||{};
    if(opts&&opts.emptyLog)return'info';
    if(!a.assigned)return'info';
    if(a.assigned&&a.logged>=a.assigned)return'ok';
    const weekOpen=!(opts&&opts.weekOpen===false);
    if(weekOpen)return'watch';
    if(!a.logged||a.pct<70)return'act';
    return'ok';
  }
  if(kind==='adh'){
    const a=facts.adh30||{};
    if(!a.assigned||!cpAdhSampleOk(a))return'info';
    if(a.pct<70)return'watch';
    return'ok';
  }
  if(kind==='mass')return'info';
  if(kind==='sleep'){
    if(!sleep||sleep.dir==='thin')return'info';
    if(sleep.dir==='down')return'watch';
    return'ok';
  }
  if(kind==='checkin'){
    const st=facts.checkinStatus;
    if(st==='overdue')return'act';
    if(st==='pending')return'watch';
    if(st==='done')return'ok';
    return'info';
  }
  return'info';
}
function focusCpOverviewSection(id){
  const el=document.getElementById(id);
  if(!el)return;
  for(let p=el.parentElement;p;p=p.parentElement){if(p.tagName==='DETAILS'&&!p.open)p.open=true;}
  document.querySelectorAll('.dash-section-focus').forEach(n=>n.classList.remove('dash-section-focus'));
  el.classList.add('dash-section-focus');
  el.scrollIntoView({behavior:'smooth',block:'nearest'});
  setTimeout(()=>{if(el)el.classList.remove('dash-section-focus');},1800);
}
function cpOverviewTodayYmd(){
  if(typeof dashTodayYmd==='function')return dashTodayYmd();
  if(typeof todayYmd==='function')return todayYmd();
  const p=n=>String(n).padStart(2,'0');
  const t=new Date();
  return t.getFullYear()+'-'+p(t.getMonth()+1)+'-'+p(t.getDate());
}
function cpOverviewDaysBetween(fromYmd,toYmd){
  if(typeof dashDaysBetween==='function')return dashDaysBetween(fromYmd,toYmd);
  if(typeof cpBriefDaysBetween==='function')return cpBriefDaysBetween(fromYmd,toYmd);
  const a=new Date(String(fromYmd||'').slice(0,10)+'T12:00:00').getTime();
  const b=new Date(String(toYmd||'').slice(0,10)+'T12:00:00').getTime();
  if(!a||!b||isNaN(a)||isNaN(b))return null;
  return Math.round((b-a)/86400000);
}
function cpOverviewDateLabel(ymd,today){
  const y=String(ymd||'').slice(0,10);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(y))return'';
  const t=today||cpOverviewTodayYmd();
  const d=cpOverviewDaysBetween(y,t);
  if(d===0)return'dziś';
  if(d===1)return'wczoraj';
  const dt=new Date(y+'T12:00:00');
  if(isNaN(dt.getTime()))return'';
  const wd=['nd','pn','wt','śr','cz','pt','sb'][dt.getDay()];
  const p=n=>String(n).padStart(2,'0');
  return wd+' '+p(dt.getDate())+'.'+p(dt.getMonth()+1);
}
function cpOverviewPl(n,one,few,many){
  const x=Math.abs(Number(n)||0);
  if(x===1)return one;
  const mod10=x%10,mod100=x%100;
  if(mod10>=2&&mod10<=4&&(mod100<12||mod100>14))return few;
  return many;
}
function cpOverviewWeekBounds(today){
  const t=new Date(String(today||cpOverviewTodayYmd())+'T12:00:00');
  const dow=t.getDay();
  const mondayDelta=dow===0?-6:1-dow;
  const mon=new Date(t);mon.setDate(t.getDate()+mondayDelta);
  const sun=new Date(mon);sun.setDate(mon.getDate()+6);
  const p=n=>String(n).padStart(2,'0');
  const ymd=d=>d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());
  return{from:ymd(mon),to:ymd(sun)};
}
function cpOverviewMeasureCount(c){
  const id=c&&c.id;
  return (window.METRIC_ENTRIES||[]).filter(e=>{
    if(!e||e.clientId!==id)return false;
    if(e.source==='garmin'||e.groupId==='mg6')return false;
    const v=e.values||{};
    return Object.keys(v).some(k=>{const n=Number(v[k]);return Number.isFinite(n)&&n>0;});
  }).length;
}
function cpOverviewCoopWeeks(c){
  if(!c)return 0;
  const today=cpOverviewTodayYmd();
  let start=String(c.createdAt||c.joinDate||c.created||'').slice(0,10);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(start)){
    const sess=(window.SE||[]).filter(s=>s&&s.clientId===c.id&&s.date).slice().sort((a,b)=>String(a.date).localeCompare(String(b.date)));
    start=sess[0]?String(sess[0].date).slice(0,10):'';
  }
  if(!/^\d{4}-\d{2}-\d{2}$/.test(start))return 0;
  const days=cpOverviewDaysBetween(start,today);
  if(days==null||days<0)return 0;
  return days/7;
}
function cpOverviewWeightCount30(clientId){
  const today=cpOverviewTodayYmd();
  const fromDate=new Date(today+'T12:00:00');
  fromDate.setDate(fromDate.getDate()-29);
  const p=n=>String(n).padStart(2,'0');
  const from=fromDate.getFullYear()+'-'+p(fromDate.getMonth()+1)+'-'+p(fromDate.getDate());
  return (window.METRIC_ENTRIES||[]).filter(e=>e&&e.clientId===clientId&&e.groupId==='mg1'&&e.date>=from&&e.date<=today&&e.values&&e.values.m1!=null&&e.values.m1!=='').length;
}
function cpOverviewLastCheckin(clientId){
  const today=cpOverviewTodayYmd();
  const latest=typeof latestFilledCheckin==='function'?latestFilledCheckin(clientId):
    ((window.CHECKINS&&window.CHECKINS[clientId])||[]).filter(x=>x&&x.status==='filled')
      .slice().sort((a,b)=>String(b.filledAt||b.date||'').localeCompare(String(a.filledAt||a.date||'')))[0];
  if(!latest)return{days:null,ymd:null};
  const ymd=typeof checkinActivityDate==='function'?checkinActivityDate(latest):String(latest.filledAt||latest.date||'').slice(0,10);
  return{days:cpOverviewDaysBetween(ymd,today),ymd};
}
function cpOverviewHasSessionToday(c){
  const id=c&&c.id;
  const today=cpOverviewTodayYmd();
  let planned=[];
  if(typeof cpAssignmentSessions==='function'){
    try{planned=cpAssignmentSessions(id,{keepPlanned:true})||[];}catch(e){planned=[];}
  }
  if(!planned.length)planned=(window.SE||[]).filter(s=>s&&s.clientId===id);
  return planned.some(s=>s&&String(s.date||'').slice(0,10)===today&&s.source!=='garmin'&&s.source!=='live-draft');
}
function cpOverviewSleepRecFact(clientId){
  const series=typeof cpMetricSeries==='function'?cpMetricSeries(clientId,'mg5','m2',20):[];
  const vals=(series||[]).map(x=>Number(x.v)).filter(n=>Number.isFinite(n));
  if(vals.length<3)return{ok:false,n:vals.length,avg:null};
  const last3=vals.slice(-3);
  const avg=last3.reduce((a,b)=>a+b,0)/last3.length;
  const earlier=vals.slice(0,-3);
  const prevAvg=earlier.length?earlier.reduce((a,b)=>a+b,0)/earlier.length:null;
  const low=avg<6;
  const drop=prevAvg!=null&&(prevAvg-avg)>=2;
  return{ok:low||drop,n:vals.length,avg:Math.round(avg*10)/10,prevAvg,low,drop};
}
function cpOverviewYmdAdd(ymd,delta){
  const d=new Date(String(ymd||'').slice(0,10)+'T12:00:00');
  if(isNaN(d.getTime()))return '';
  d.setDate(d.getDate()+(Number(delta)||0));
  const p=n=>String(n).padStart(2,'0');
  return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());
}
function cpOverviewWeekdayYmd(wd,bounds){
  const from=bounds&&bounds.from;
  if(!from||wd==null||wd==='')return '';
  const n=typeof wd==='number'?wd:cpOverviewParseWeekdayToken(wd);
  if(n==null)return '';
  const delta=n===0?6:n-1;
  return cpOverviewYmdAdd(from,delta);
}
function cpOverviewPlanStartYmd(clientId){
  const plan=typeof latestClientPlan==='function'?latestClientPlan(clientId):((window.PL||[]).filter(p=>p&&p.clientId===clientId).slice(-1)[0]||null);
  if(typeof planStartYmd==='function'){
    const y=planStartYmd(plan,clientId);
    if(/^\d{4}-\d{2}-\d{2}$/.test(y))return y;
  }
  if(plan){
    const y=String(plan.startDate||plan.createdAt||'').slice(0,10);
    if(/^\d{4}-\d{2}-\d{2}$/.test(y))return y;
  }
  return '';
}
function cpOverviewLoggedDates(clientId,from,to){
  const dates=new Set();
  const sessions=(window.SE||[]).filter(s=>s&&s.clientId===clientId);
  const logged=typeof completedWorkouts==='function'?completedWorkouts(clientId,sessions):sessions.filter(s=>s.source==='client'||s.source==='live'||s.source==='sala'||s.source==='homework');
  (logged||[]).forEach(s=>{
    const y=String(s.date||'').slice(0,10);
    if(!y)return;
    if(from&&y<from)return;
    if(to&&y>to)return;
    dates.add(y);
  });
  if(typeof homeworkCompletions==='function'){
    try{
      (homeworkCompletions(clientId,365)||[]).forEach(t=>{
        const y=typeof homeworkDoneYmd==='function'?homeworkDoneYmd(t):String(t.doneAt||'').slice(0,10);
        if(!y)return;
        if(from&&y<from)return;
        if(to&&y>to)return;
        dates.add(y);
      });
    }catch(e){}
  }
  return dates;
}
function cpOverviewHasLoggedSincePlan(clientId){
  const start=cpOverviewPlanStartYmd(clientId)||'0000-00-00';
  return cpOverviewLoggedDates(clientId,start,'').size>0;
}
function cpOverviewPlannedDates(clientId,from,to){
  const dates=new Set();
  let planned=[];
  if(typeof cpAssignmentSessions==='function'){
    try{planned=cpAssignmentSessions(clientId,{keepPlanned:true}).filter(s=>s&&s.source==='planned');}catch(e){planned=[];}
  }
  if(!planned.length){
    planned=(window.SE||[]).filter(s=>s&&s.clientId===clientId&&s.source==='planned');
  }
  planned.forEach(s=>{
    const y=String(s.date||'').slice(0,10);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(y))return;
    if(from&&y<from)return;
    if(to&&y>to)return;
    dates.add(y);
  });
  return dates;
}
function cpOverviewAdhWindow(clientId,days){
  const n=days==null?14:Number(days);
  const today=cpOverviewTodayYmd();
  const rawFrom=cpOverviewYmdAdd(today,-(Number.isFinite(n)?n:14));
  const planStart=cpOverviewPlanStartYmd(clientId);
  let from=rawFrom;
  let incomplete=false;
  if(planStart&&planStart>rawFrom){
    from=planStart;
    incomplete=true;
  }
  const assignedDates=cpOverviewPlannedDates(clientId,from,today);
  const loggedDates=cpOverviewLoggedDates(clientId,from,today);
  let assigned=assignedDates.size;
  let logged=loggedDates.size;
  if(!assigned&&!logged&&typeof clientAdherenceStats==='function'){
    try{
      const fb=clientAdherenceStats(clientId,n);
      assigned=Number(fb&&fb.assigned||0);
      logged=Number(fb&&fb.logged||0);
    }catch(e){}
  }
  const denom=assigned||logged;
  return{
    assigned,logged,
    pct:denom?Math.round((logged/denom)*100):0,
    from,to:today,planStart,incomplete
  };
}
function cpOverviewAdhReason(adh){
  const a=adh||{assigned:0,logged:0};
  if(a.incomplete&&a.planStart){
    const y=String(a.planStart).slice(0,10);
    const dd=y.slice(8,10)+'.'+y.slice(5,7);
    return a.logged+' z '+a.assigned+' zaplanowanych od '+dd;
  }
  return 'W ostatnich 2 tygodniach '+a.logged+' z '+a.assigned+' treningów.';
}
function cpOverviewPackageCaption(c){
  if(!c||!c.id)return '';
  const list=(window.PACKAGES||[]).filter(p=>p&&p.clientId===c.id&&p.sessions);
  const paid=typeof clientPaidPackageForSession==='function'?clientPaidPackageForSession(c.id):null;
  const pkg=paid||list[0];
  if(pkg&&pkg.sessions)return 'Pakiet: '+pkg.sessions+' sesji';
  return '';
}
function cpOverviewThisWeekAdh(clientId){
  const today=cpOverviewTodayYmd();
  const b=cpOverviewWeekBounds(today);
  const planStart=cpOverviewPlanStartYmd(clientId);
  const from=planStart&&planStart>b.from?planStart:b.from;
  const assignedDates=cpOverviewPlannedDates(clientId,from,b.to);
  const loggedDates=cpOverviewLoggedDates(clientId,from,b.to);
  const assigned=assignedDates.size;
  const done=loggedDates.size;
  const denom=assigned||done;
  return{
    assigned,logged:done,pct:denom?Math.round((done/denom)*100):0,
    weekOpen:today<b.to,
    from,to:b.to,planStart
  };
}
function cpOverviewFocusNote(id){
  if(typeof focusCpOverviewSection==='function')focusCpOverviewSection('note-input-'+id);
  const t=typeof document!=='undefined'?document.getElementById('note-text-'+id):null;
  if(t)t.focus();
}
function revealCpOverviewCoop(){
  window._cpShowCoop=true;
  const el=typeof document!=='undefined'?document.querySelector('[data-cp-coop="card"]'):null;
  if(!el)return;
  el.hidden=false;
  if(typeof focusCpOverviewSection==='function')focusCpOverviewSection('cp-ov-coop');
  else el.scrollIntoView({behavior:'smooth',block:'nearest'});
}
/** Ograniczenia z karty klienta vs ćwiczenia: tylko wyraźne kolizje (słowa kluczowe), decyzja należy do trenera. */
const CP_LIMIT_RULES=[
  {area:'ciąża/połóg',match:/ciąż|ciaz|połóg|polog|po porodzie|poporod|rozejści|rozejsci|diastaz|dno miednicy/i,ex:/brzuszk|crunch|sit.?up|russian twist|skręty|skrety|v.?up|nożyce|nozyce|deska|plank|leżąc na plecach|lezac na plecach|skok|plyo|box jump|martwy ciąg|martwy ciag|deadlift|maksym|1rm/i},
  {area:'nadciśnienie/serce',match:/nadciśn|nadcisn|ciśnien|cisnien|serc|kardio.*lek|arytmi|zawał|zawal/i,ex:/maksym|1rm|\bmax\b|izometr|deska|plank|valsalv|handstand|stanie na rękach|odwrócon|odwrocon|głową w dół|glowa w dol|rwanie|podrzut/i},
  {area:'bark',match:/bark|(^|[^a-ząćęłńóśźż])rami[ęe]|rotator|stożk|obojczyk/i,ex:/nad gł|overhead|ohp|żołnier|zolnier|military|arnold|za kark|podrzut|rwanie|snatch|push press|handstand|pompki w staniu na rękach|dips|na poręczach|na poreczach/i},
  {area:'łokieć',match:/łok(ie|c)|lok(ie|c)|tenisist|golfist/i,ex:/francusk|skull|prostowanie.*(triceps|ramion)|uginanie|curl|podciąg|podciag|pull.?up|chin.?up|dips|na poręczach|na poreczach/i},
  {area:'kolano',match:/kolan|łąkot|lakot|acl|rzepk/i,ex:/wykrok|bułgar|bulgar|pistol|skok|plyo|box jump|przysiad na jednej|sissy|przysiad ze sztang|back squat|głęboki przysiad|gleboki przysiad|prostowanie nóg|prostowanie nog|leg extension|skakank|bieg|sprint/i},
  {area:'biodro',match:/biodr|pachwin|labrum|endoprotez.*biodr/i,ex:/głęboki przysiad|gleboki przysiad|sumo|wykrok|bułgar|bulgar|pistol|hip thrust|skok|plyo|box jump|rozkrok|szpagat/i},
  {area:'staw skokowy/ścięgno Achillesa',match:/kostk|skokow|achilles|piet|stop[ay]|ostrog/i,ex:/skok|plyo|box jump|skakank|bieg|sprint|wspięci|wspieci|na palce|łydk|lydk|calf/i},
  {area:'kręgosłup',match:/kręgosł|kregosl|lędźw|ledzw|dysk|przepuklin|rwa kulsz|plec(y|ów|ow|ach)/i,ex:/martwy ciąg|martwy ciag|deadlift|skłon|sklon|good morning|wiosłowanie w opadzie|wioslowanie w opadzie|przysiad ze sztangą na plecach|back squat|brzuszk|crunch|sit.?up|russian twist|skręty|skrety|hiperekstens|prostowanie tułowia|prostowanie tulowia/i},
  {area:'nadgarstek',match:/nadgarst|cieśń|ciesn/i,ex:/pompk|front squat|przysiad przedni|zarzut|clean/i}
];
function cpClientLimitConflicts(c,exNames){
  const text=typeof clientInjuriesText==='function'?clientInjuriesText(c):String(c&&(c.injuries||c.notes)||'');
  if(!text)return[];
  const rules=CP_LIMIT_RULES.filter(r=>r.match.test(text));
  if(!rules.length)return[];
  const out=[];const seen=new Set();
  (exNames||[]).forEach(name=>{
    const n=String(name||'').trim();if(!n||seen.has(n.toLowerCase()))return;
    const r=rules.find(rule=>rule.ex.test(n));
    if(r){seen.add(n.toLowerCase());out.push({exercise:n,area:r.area,note:typeof cpSitClip==='function'?cpSitClip(text,60):text.slice(0,60)});}
  });
  return out;
}
window.cpClientLimitConflicts=cpClientLimitConflicts;
function cpPlanExerciseNames(plan){
  const names=[];
  ((plan&&plan.days)||[]).forEach(d=>((d&&d.exercises)||[]).forEach(e=>{
    const p=typeof parsePlanExercise==='function'?parsePlanExercise(e):e;
    const n=p&&(p.name||p.n);if(n)names.push(String(n));
  }));
  return names;
}
/** Masa vs cel: redukcja bez spadku albo budowa przy spadku — min. 3 pomiary rozłożone na ≥14 dni. */
function cpOverviewMassGoalFact(c){
  if(!c)return null;
  const goal=String(c.goal||'').toLowerCase();
  const cut=/redukc|odchud|schud|spal|tłuszcz|tluszcz/.test(goal);
  const gain=/hipertrof|mas[aęy]|budow|przyrost/.test(goal);
  if(!cut&&!gain)return null;
  const series=typeof cpMetricSeries==='function'?cpMetricSeries(c.id,'mg1','m1',40):[];
  if(series.length<3)return null;
  const last=series[series.length-1];
  const today=typeof cpOverviewTodayYmd==='function'?cpOverviewTodayYmd():String(last.d).slice(0,10);
  // Tylko aktualne dane: ostatni pomiar ≤14 dni temu; okno 5 tygodni wstecz od ostatniego pomiaru (łapie pomiary co 2 tyg.).
  const fresh=typeof cpOverviewDaysBetween==='function'?cpOverviewDaysBetween(String(last.d).slice(0,10),today):0;
  if(fresh==null||fresh>14)return null;
  const cutoff=typeof cpOverviewYmdAdd==='function'?cpOverviewYmdAdd(String(last.d).slice(0,10),-35):'';
  const win=series.filter(p=>String(p.d||'')>=cutoff);
  if(win.length<3)return null;
  const first=win[0];
  const days=typeof cpOverviewDaysBetween==='function'?cpOverviewDaysBetween(String(first.d).slice(0,10),String(last.d).slice(0,10)):14;
  if(days==null||days<14)return null;
  const delta=Math.round((last.v-first.v)*10)/10;
  const weeks=Math.max(2,Math.round(days/7));
  const fmt=v=>String(Math.round(v*10)/10).replace('.',',');
  const span=(delta>0?'+':delta<0?'−':'±')+fmt(Math.abs(delta))+' kg w '+weeks+' tyg. ('+fmt(first.v)+' → '+fmt(last.v)+' kg)';
  if(cut&&delta>-0.3)return{kind:'massgoal',title:'Masa nie spada przy celu redukcja — porozmawiaj o jedzeniu i aktywności',reason:'Masa: '+span+'.'};
  if(gain&&delta<-0.5)return{kind:'massgoal',title:'Masa spada przy celu budowy — sprawdź, czy klient je wystarczająco',reason:'Masa: '+span+'.'};
  return null;
}
window.cpOverviewMassGoalFact=cpOverviewMassGoalFact;
/** Raport co 4 tygodnie: po ≥4 tyg. współpracy z treningami, gdy od ostatniego raportu minęło ≥28 dni. */
function cpOverviewReportDue(c){
  if(!c)return null;
  const today=typeof cpOverviewTodayYmd==='function'?cpOverviewTodayYmd():new Date().toISOString().slice(0,10);
  const weeks=typeof cpOverviewCoopWeeks==='function'?cpOverviewCoopWeeks(c):0;
  if(weeks<4)return null;
  const logged=(typeof completedWorkouts==='function'?completedWorkouts(c.id):[]).filter(s=>s&&String(s.date||'').slice(0,10)>=(typeof cpOverviewYmdAdd==='function'?cpOverviewYmdAdd(today,-27):''));
  if(!logged.length)return null;
  const last=(window.REP_HISTORY||[]).filter(r=>r&&r.clientId===c.id&&r.date).map(r=>String(r.date).slice(0,10)).sort().pop();
  const since=last&&typeof cpOverviewDaysBetween==='function'?cpOverviewDaysBetween(last,today):null;
  if(since!=null&&since<28)return null;
  return{title:'Czas na raport 4-tygodniowy dla klienta',reason:(last?'Ostatni raport '+since+' dni temu.':'Jeszcze nie było raportu.')+' '+logged.length+' '+cpOverviewPl(logged.length,'trening','treningi','treningów')+' w ostatnich 4 tygodniach.'};
}
window.cpOverviewReportDue=cpOverviewReportDue;
/** Ćwiczenie, które najbardziej wymaga decyzji trenera (deload / spadek / stagnacja) — z tej samej analizy co Live. */
function cpOverviewLiftFact(c){
  if(!c||typeof composeClientNextSessionBrief!=='function')return null;
  let built=null;try{built=composeClientNextSessionBrief(c.id);}catch(e){built=null;}
  const recs=built&&Array.isArray(built.recs)?built.recs:[];
  const score=r=>{
    const f=r&&r.facts||{};
    if(r.action==='DELOAD')return 4;
    if(r.action==='ZMNIEJSZ OBCIĄŻENIE')return 3;
    // Sugestia w Live każe dokładać — Przegląd nie może mówić „brak postępu”.
    if(/^DODAJ/.test(String(r.action||'')))return 0;
    if(f.label==='REGRES')return 2;
    if(f.plateau&&f.n>=3)return 1;
    return 0;
  };
  const hits=recs.filter(r=>score(r)>0).sort((a,b)=>score(b)-score(a));
  if(!hits.length)return null;
  const r=hits[0],f=r.facts||{},name=r.name||f.name||'Ćwiczenie';
  const rir=f.rirKnown&&Number.isFinite(f.lastRir)?', RIR '+f.lastRir:'';
  const kg=Number.isFinite(f.lastKg)?f.lastKg+' kg':'';
  const more=hits.length>1?' (+ '+(hits.length-1)+' '+cpOverviewPl(hits.length-1,'inne ćwiczenie','inne ćwiczenia','innych ćwiczeń')+')':'';
  const map={4:['rozważ lżejszy tydzień (deload)','kilka treningów bez postępu przy RIR 0–1'],
    3:['zmniejsz ciężar','powtórzenia spadają przy tym samym ciężarze'],
    2:['wynik spada — sprawdź sen, regenerację i technikę','ostatnie treningi słabsze niż wcześniej'],
    1:['brak postępu — utrzymaj ciężar albo zmień bodziec',(f.n||3)+' treningi bez postępu']};
  const [act,why]=map[score(r)];
  return{kind:'lift',title:name+': '+act+more,reason:why+(kg?' · ostatnio '+kg+rir:'')+'.'};
}
window.cpOverviewLiftFact=cpOverviewLiftFact;
function cpOverviewRecs(c,opts){
  if(!c)return[];
  const id=c.id;
  const hasApp=cpOverviewHasApp(c);
  const recs=[];
  // Zaproszenie: tylko pasek alertu na górze strony — nie powtarzamy tu.
  const ci=cpOverviewLastCheckin(id);
  const ciRecent=ci.days!=null&&ci.days<=3;
  if(cpOverviewHasSessionToday(c)&&!ciRecent){
    recs.push({
      priority:2,order:2,kind:'checkin',tone:'act',
      title:hasApp?'Poproś o check-in przed dzisiejszym treningiem':'Zapytaj o samopoczucie na początku treningu',
      reason:ci.days==null?'Brak informacji o samopoczuciu od początku współpracy.':('Brak informacji o samopoczuciu od '+ci.days+' '+cpOverviewPl(ci.days,'dnia','dni','dni')+'.'),
      cta:hasApp
        ?{label:'Poproś o check-in',onclick:`cpRemindClient('${id}','checkin')`}
        :{label:'Dodaj notatkę',onclick:`cpOverviewFocusNote('${id}')`}
    });
  }
  const emptyLog=typeof cpOverviewHasLoggedSincePlan==='function'? !cpOverviewHasLoggedSincePlan(id):false;
  const plan=typeof latestClientPlan==='function'?latestClientPlan(id):null;
  if(emptyLog&&plan){
    recs.push({
      priority:1,order:1,kind:'nolog',tone:'info',
      title:'Nie ma zapisanych treningów — jeśli się odbyły, zapisz je',
      reason:'',
      cta:{label:'Przejdź do treningów',onclick:`setCPTab('training')`}
    });
  }
  const adh14=typeof cpOverviewAdhWindow==='function'?cpOverviewAdhWindow(id,14):(typeof clientAdherenceStats==='function'?clientAdherenceStats(id,14):{assigned:0,logged:0,pct:0});
  if(!emptyLog&&Number(adh14.assigned||0)>=4&&Number(adh14.logged||0)>0&&Number(adh14.pct)<60){
    const freq=typeof cpOverviewWeekFreq==='function'?cpOverviewWeekFreq(c):3;
    recs.push({
      priority:2,order:3,kind:'adherence',tone:'watch',
      title:'Sprawdź, czy '+(typeof cpOverviewTrainWord==='function'?cpOverviewTrainWord(freq):(freq+' treningi'))+' w tygodniu są realne',
      reason:typeof cpOverviewAdhReason==='function'?cpOverviewAdhReason(adh14):('W ostatnich 2 tygodniach '+adh14.logged+' z '+adh14.assigned+' treningów.'),
      cta:{label:'Otwórz plan',onclick:`setCPTab('plan')`}
    });
  }
  const wN=cpOverviewWeightCount30(id);
  if(wN<2){
    recs.push({
      priority:3,order:4,kind:'mass',tone:'watch',
      title:'Ustal stały dzień pomiaru wagi',
      reason:wN+' '+cpOverviewPl(wN,'pomiar','pomiary','pomiarów')+' w ostatnich 30 dniach. Trend pokażemy od 2 pomiarów.',
      cta:{label:'Ustaw przypomnienie',onclick:`setCPTab('metrics')`}
    });
  }
  const sleep=cpOverviewSleepRecFact(id);
  if(sleep.ok){
    recs.push({
      priority:3,order:5,kind:'sleep',tone:'watch',
      title:'Rozważ lżejszy trening',
      reason:'Średnia snu z ostatnich 3 dni: '+sleep.avg+'/10.',
      cta:{label:'Otwórz trening',onclick:`typeof cpStartLive==='function'&&cpStartLive()`}
    });
  }
  const owed=typeof payActionItems==='function'?payActionItems().find(it=>it.clientId===id&&it.kind==='overdue'):null;
  if(owed)recs.push({priority:2,order:3.8,kind:'payment',tone:'watch',title:'Zaległa płatność — '+owed.tag.toLowerCase(),reason:owed.meta+'.',cta:{label:'Płatności',onclick:`setCPTab('payments')`}});
  const report=typeof cpOverviewReportDue==='function'?cpOverviewReportDue(c):null;
  if(report)recs.push({priority:3,order:6,kind:'report',tone:'info',title:report.title,reason:report.reason,cta:{label:'Przygotuj raport',onclick:`openReportForClient('${id}',28)`}});
  const plan2=typeof latestClientPlan==='function'?latestClientPlan(id):null;
  const limits=plan2&&typeof cpClientLimitConflicts==='function'&&typeof cpPlanExerciseNames==='function'?cpClientLimitConflicts(c,cpPlanExerciseNames(plan2)):[];
  if(limits.length){
    const names=limits.slice(0,2).map(x=>x.exercise).join(', ')+(limits.length>2?' i '+(limits.length-2)+' '+cpOverviewPl(limits.length-2,'inne','inne','innych'):'');
    recs.push({priority:1,order:0,kind:'limit',tone:'act',
      title:'Plan zawiera ćwiczenia sprzeczne z ograniczeniem ('+limits[0].area+') — rozważ zamiennik',
      reason:names+' · w karcie: „'+limits[0].note+'”.',
      cta:{label:'Edytuj plan',onclick:`setCPTab('plan')`}});
  }
  const lift=typeof cpOverviewLiftFact==='function'?cpOverviewLiftFact(c):null;
  if(lift)recs.push({priority:2,order:2.5,kind:lift.kind,tone:'watch',title:lift.title,reason:lift.reason,cta:{label:'Progres',onclick:`setCPTab('progress')`}});
  const massGoal=typeof cpOverviewMassGoalFact==='function'?cpOverviewMassGoalFact(c):null;
  if(massGoal){
    for(let i=recs.length-1;i>=0;i--)if(recs[i].kind==='mass')recs.splice(i,1);
    recs.push({priority:2,order:3.5,kind:massGoal.kind,tone:'watch',title:massGoal.title,reason:massGoal.reason,cta:{label:'Dodaj notatkę',onclick:`cpOverviewFocusNote('${id}')`}});
  }
  recs.sort((a,b)=>(a.priority-b.priority)||(a.order-b.order));
  return opts&&opts.all?recs:recs.slice(0,3);
}
function cpOverviewStatusHeadline(c){
  const truth=typeof cpClientStatusTruth==='function'?cpClientStatusTruth(c):{reason:'ok',label:'Status',tone:'info',hint:''};
  const early=typeof cpOverviewStatusIsEarly==='function'?cpOverviewStatusIsEarly(c):false;
  if(early){
    return{title:'Za wcześnie na ocenę',badge:'',tone:'info',sub:'Wiarygodna analiza będzie dostępna po 4 tygodniach lub 4 pomiarach.',early:true};
  }
  let v=null;
  try{v=typeof buildMonitorVerdict==='function'?buildMonitorVerdict(c):null;}catch(e){v=null;}
  if(v&&v.verdict&&!(typeof cpOverviewVerdictIsThin==='function'&&cpOverviewVerdictIsThin(c,v))){
    const labels={progres:'Progres',regres:'Regres','ryzyko stagnacji':'Ryzyko stagnacji',stabilnie:'Stabilnie'};
    return{title:labels[v.verdict]||truth.label||'Status',badge:truth.hint||'',tone:truth.tone||'info',sub:truth.hint||'',early:false};
  }
  return{title:truth.label||'Status',badge:truth.hint||'',tone:truth.tone||'info',sub:truth.hint||'',early:false};
}
function cpOverviewStepCta(kind,clientId){
  const id=String(clientId||'');
  if(kind==='checkin')return{label:'Poproś o check-in',onclick:`cpRemindClient('${id}','checkin')`};
  if(kind==='adherence')return{label:'Otwórz plan',onclick:`setCPTab('plan')`};
  if(kind==='sleep')return{label:'Otwórz trening',onclick:`typeof cpStartLive==='function'&&cpStartLive()`};
  if(kind==='mass')return{label:'Ustaw przypomnienie',onclick:`setCPTab('metrics')`};
  if(kind==='homework')return{label:'Zadania',onclick:`setCPTab('tasks')`};
  if(kind==='injury')return{label:'Profil',onclick:`startCPEdit('${id}')`};
  if(kind==='load'||kind==='workout')return{label:'Treningi',onclick:`setCPTab('training')`};
  if(kind==='invite')return{label:'Wyślij zaproszenie',onclick:`typeof openInviteModal==='function'&&openInviteModal('${id}')`};
  if(kind==='onboard')return{label:'Dokończ start',onclick:`openClientOnboardChecklist('${id}')`};
  return null;
}
function cpOverviewTrainWord(n){
  const x=Math.max(1,Number(n)||3);
  if(x===1)return'1 trening';
  if(x>=2&&x<=4)return x+' treningi';
  return x+' treningów';
}
function cpOverviewWeekFreq(c){
  const plan=typeof latestClientPlan==='function'?latestClientPlan(c&&c.id):null;
  const train=((plan&&plan.days)||[]).filter(d=>d&&!d.rest).length;
  if(train>0)return train;
  const pref=c&&c.preferredWeekdays;
  if(pref&&pref.length)return pref.length;
  const n=Number(c&&c.trainingFreq);
  if(n>0)return n;
  return 3;
}
function cpOverviewStartSteps(c){
  const id=c&&c.id;
  const freq=cpOverviewWeekFreq(c);
  const planTxt=freq===1?'Sprawdź, czy 1 trening w tygodniu jest realny':('Sprawdź, czy '+cpOverviewTrainWord(freq)+' w tygodniu są realne');
  return[
    {n:1,kind:'checkin',tone:'act',text:'Poproś o samopoczucie przed dzisiejszym treningiem',cta:cpOverviewStepCta('checkin',id)},
    {n:2,kind:'mass',tone:'watch',text:'Umów stały czas pomiaru wagi',cta:cpOverviewStepCta('mass',id)},
    {n:3,kind:'adherence',tone:'watch',text:planTxt,cta:cpOverviewStepCta('adherence',id)}
  ];
}
function cpOverviewStatusIsEarly(c){
  if(!c)return true;
  const weeks=typeof cpOverviewCoopWeeks==='function'?cpOverviewCoopWeeks(c):0;
  const measures=typeof cpOverviewMeasureCount==='function'?cpOverviewMeasureCount(c):0;
  return weeks<4||measures<4;
}
function cpOverviewStatusSteps(c){
  if(!c)return[];
  const recs=typeof cpOverviewRecs==='function'?cpOverviewRecs(c):[];
  if(!recs.length){
    return[{n:1,kind:'ok',tone:'ok',title:'',text:'Wszystko w porządku — brak pilnych działań.',reason:'',cta:null}];
  }
  return recs.map((it,i)=>({
    n:i+1,kind:it.kind,tone:it.tone||'watch',title:it.title,text:it.title,reason:it.reason,cta:it.cta||null
  }));
}
function cpOverviewSituationHTML(c){
  if(!c)return'';
  const esc=typeof escHtml==='function'?escHtml:(s=>String(s??''));
  const snap=typeof clientSituationSnapshot==='function'?clientSituationSnapshot(c.id):null;
  const truth=typeof cpClientStatusTruth==='function'?cpClientStatusTruth(c):{tone:'good',label:'Status',hint:''};
  const head=typeof cpOverviewStatusHeadline==='function'?cpOverviewStatusHeadline(c):{title:truth.label,badge:truth.hint,tone:truth.tone,sub:truth.hint};
  const facts=snap&&snap.facts||{};
  const week=typeof cpOverviewThisWeekAdh==='function'?cpOverviewThisWeekAdh(c.id):(facts.adh7||{logged:0,assigned:0,pct:0});
  const mass=cpMassDelta30Fact(c.id);
  const weightEntry=typeof cpMetricLatest==='function'?cpMetricLatest(c.id,'mg1','m1'):null;
  const massVal=weightEntry&&weightEntry.values&&weightEntry.values.m1!=null?weightEntry.values.m1:(mass.value!=null?mass.value:null);
  const fromSurvey=!(weightEntry&&weightEntry.values&&weightEntry.values.m1!=null)&&c.weight!=null&&c.weight!=='';
  const surveyWeight=fromSurvey?c.weight:null;
  const sleep=cpSleepTrendFact(c.id);
  const sleepVal=facts.sleep&&facts.sleep.value!=null?facts.sleep.value:(sleep&&sleep.last);
  const lastCi=facts.lastCheckin;
  const fmtN=v=>v==null||v===''?'—':(typeof v==='number'&&!Number.isInteger(v)?String(Math.round(v*10)/10):String(v));
  const emptyLog=typeof cpOverviewHasLoggedSincePlan==='function'? !cpOverviewHasLoggedSincePlan(c.id):false;
  let trainHint='brak zaplanowanych treningów';
  if(emptyLog)trainHint='';
  else if(week.assigned)trainHint=week.logged+' z '+week.assigned;
  else if(week.logged)trainHint=week.logged+' zarejestrowane';
  let massHint='brak pomiaru wagi';
  let massN=massVal;
  if(fromSurvey){
    massN=surveyWeight;
    const sd=cpOverviewDateLabel(c.weightDate||c.updatedAt||c.createdAt||'');
    massHint='z ankiety'+(sd?', '+sd:'');
  }else if(massVal==null){
    massHint='brak pomiaru wagi';
  }else if(mass.delta==null){
    massHint='za mało pomiarów na trend';
  }else{
    massHint=(mass.delta>0?'+':'')+mass.delta+' kg / 30d';
  }
  const sleepHint=sleep?(sleep.dir==='thin'?'za mało ocen snu na trend':(sleep.dir==='down'?'spada':sleep.dir==='up'?'rośnie':'stabilny')):'brak ocen snu';
  let ciN='—';
  let ciHint='brak check-inu';
  const ciGap=typeof cpOverviewLastCheckin==='function'?cpOverviewLastCheckin(c.id):{days:lastCi&&lastCi.daysSince,ymd:null};
  const ciDays=ciGap&&ciGap.days!=null?ciGap.days:(lastCi&&lastCi.daysSince);
  if(ciDays!=null){
    ciN=String(ciDays);
    if(ciDays===0)ciHint='dziś';
    else if(ciDays===1)ciHint='wczoraj';
    else ciHint='brak od '+ciDays+' dni';
  }else if(facts.checkinStatus==='overdue'||facts.checkinStatus==='pending'){
    const pending=((window.CHECKINS&&window.CHECKINS[c.id])||[]).filter(x=>x&&x.status==='pending')
      .slice().sort((a,b)=>String(a.date||'').localeCompare(String(b.date||'')));
    const py=pending[0]?String(pending[0].date||'').slice(0,10):'';
    const pd=py?cpOverviewDaysBetween(py,cpOverviewTodayYmd()):null;
    ciN=pd!=null?String(pd):'—';
    ciHint=pd!=null?('brak od '+pd+' dni'):(facts.checkinStatus==='pending'?'oczekuje na odpowiedź':'brak check-inu');
  }
  const trainTone=cpOverviewSitTone('train',{facts:{adh7:week}},mass,sleep,{emptyLog:emptyLog,weekOpen:week.weekOpen!==false});
  const massTone=fromSurvey||massVal==null?'info':cpOverviewSitTone('mass',snap,mass,sleep);
  const sleepTone=cpOverviewSitTone('sleep',snap,mass,sleep);
  const ciTone=cpOverviewSitTone('checkin',snap,mass,sleep);
  const trainN=week.assigned||week.logged||emptyLog?fmtN(week.logged||0):'—';
  const trainUnit=!week.assigned?'':('/'+week.assigned);
  const tiles=[
    {id:'train',n:trainN,unit:trainUnit,lbl:'Treningi w tym tygodniu',hint:trainHint,tone:trainTone,target:'cp-ov-card-train'},
    {id:'mass',n:fmtN(massN),unit:massN!=null&&massN!==''?'kg':'',lbl:'Ostatni pomiar wagi',hint:massHint,tone:massTone,target:'cp-ov-card-metrics'},
    {id:'checkin',n:ciN,unit:ciN==='—'?'':ciN==='1'?'dzień':'dni',lbl:ciGap&&ciGap.ymd?'Od ostatniego raportu':'Oczekiwanie na raport',hint:ciHint,tone:ciTone,target:'cp-ov-card-feel'}
  ];
  const steps=typeof cpOverviewStatusSteps==='function'?cpOverviewStatusSteps(c):[];
  const recOk=steps.length===1&&steps[0].kind==='ok';
  const showAnalysis=!head.early;
  const short={
    nolog:{title:'Brak zapisanych treningów',cta:'Przejdź do treningów'},
    checkin:{title:'Brak informacji o samopoczuciu',cta:'Dodaj notatkę'},
    mass:{title:'Brak regularnych pomiarów',cta:'Ustaw przypomnienie'}
  };
  const actWord=n=>n===1?'działanie':(n%10>=2&&n%10<=4&&(n%100<10||n%100>=20))?'działania':'działań';
  return `<div class="cp-ov-situation cp-ov-situation-compact">
    <div class="cp-ov-situation-top">
      <div>
        <div class="cp-ov-situation-kicker">Status współpracy</div>
        <div class="cp-ov-situation-headline">${esc(head.title||'Status')}</div>
        ${head.sub?`<div class="cp-ov-situation-sub">${esc(head.sub)}</div>`:''}
      </div>
      ${head.badge?`<div class="cp-ov-pulse cp-ov-pulse-${esc(head.tone||truth.tone||'good')}">
        <span class="cp-ov-pulse-dot" aria-hidden="true"></span>
        <div>
          <div class="cp-ov-pulse-label">${esc(head.badge)}</div>
        </div>
      </div>`:''}
    </div>
    ${recOk?`<div class="cp-ov-next"><div class="cp-ov-rec-ok" data-cp-next="ok">${esc(steps[0].text)}</div></div>`:`<details class="cp-ov-next cp-ov-acts" data-cp-acts="1">
      <summary class="cp-ov-acts-sum"><span class="cp-ov-acts-n" data-cp-attn="${steps.length}">${steps.length}</span> ${actWord(steps.length)} do wykonania<span class="cp-ov-acts-chev" aria-hidden="true">›</span></summary>
      <ol class="cp-ov-next-list cp-ov-steps">
        ${steps.map(it=>{
          const sh=short[it.kind];
          const title=sh?sh.title:(it.title||it.text);
          const why=sh?'':it.reason;
          const cta=it.cta?Object.assign({},it.cta,sh&&sh.cta&&it.kind!=='checkin'?{label:sh.cta}:{}):null;
          return `<li class="cp-ov-next-item cp-ov-step cp-ov-next-${esc(it.tone)}" data-cp-next="${esc(it.kind)}"${it.reason&&sh?` title="${esc(it.reason)}"`:''}>
          <div class="cp-ov-step-body">
            <div class="cp-ov-step-text">
              <div class="cp-ov-rec-title">${esc(title)}</div>
              ${why?`<div class="cp-ov-rec-why">${esc(why)}</div>`:''}
            </div>
            ${cta?`<button type="button" class="btn btn-ghost btn-sm" data-cp-status-act="${esc(it.kind)}" onclick="${cta.onclick}">${esc(cta.label)}</button>`:''}
          </div>
        </li>`;}).join('')}
      </ol>
    </details>`}
    ${showAnalysis?`<div class="cp-ov-sit-foot"><button type="button" class="btn btn-ghost btn-sm" data-cp-analysis-link="1" onclick="revealCpOverviewCoop()">Pełna analiza →</button></div>`:''}
  </div>
  <div class="cp-ov-situation-kpis" data-cp-kpis="${tiles.length}">
    ${tiles.map(t=>{
      const colored=t.tone==='watch'||t.tone==='act';
      return `<button type="button" class="cp-ov-sit-tile${colored?' cp-ov-sit-tile-'+esc(t.tone):''}" data-cp-sit="${esc(t.id)}" onclick="focusCpOverviewSection('${esc(t.target)}')">
      <div class="cp-ov-sit-lbl">${esc(t.lbl)}</div>
      <div class="cp-ov-sit-n">${esc(t.n)}${t.unit?`<span class="cp-ov-sit-unit">${esc(t.unit)}</span>`:''}</div>
      ${t.hint?`<div class="cp-ov-sit-hint">${esc(t.hint)}</div>`:''}
    </button>`;
    }).join('')}
  </div>`;
}
window.cpSetsVolume=cpSetsVolume;
window.cpLoadDropFacts=cpLoadDropFacts;
window.cpSleepTrendFact=cpSleepTrendFact;
window.cpMassDelta30Fact=cpMassDelta30Fact;
window.cpNextSessionFocusItems=cpNextSessionFocusItems;
window.focusCpOverviewSection=focusCpOverviewSection;
window.revealCpOverviewCoop=revealCpOverviewCoop;
window.cpOverviewFocusNote=cpOverviewFocusNote;
window.cpOverviewTodayYmd=cpOverviewTodayYmd;
window.cpOverviewDateLabel=cpOverviewDateLabel;
window.cpOverviewRecs=cpOverviewRecs;
window.cpOverviewStatusHeadline=cpOverviewStatusHeadline;
window.cpOverviewStepCta=cpOverviewStepCta;
window.cpOverviewTrainWord=cpOverviewTrainWord;
window.cpOverviewWeekFreq=cpOverviewWeekFreq;
window.cpOverviewStartSteps=cpOverviewStartSteps;
window.cpOverviewStatusIsEarly=cpOverviewStatusIsEarly;
window.cpOverviewStatusSteps=cpOverviewStatusSteps;
window.cpOverviewSituationHTML=cpOverviewSituationHTML;
window.cpOverviewThisWeekAdh=cpOverviewThisWeekAdh;
window.cpOverviewCoopWeeks=cpOverviewCoopWeeks;
window.cpOverviewMeasureCount=cpOverviewMeasureCount;
window.cpOverviewAdhWindow=cpOverviewAdhWindow;
window.cpOverviewAdhReason=cpOverviewAdhReason;
window.cpOverviewHasLoggedSincePlan=cpOverviewHasLoggedSincePlan;
window.cpOverviewPlanStartYmd=cpOverviewPlanStartYmd;
window.cpOverviewPlanDayAccent=cpOverviewPlanDayAccent;
window.cpOverviewPackageCaption=cpOverviewPackageCaption;
window.cpOverviewWeekdayYmd=cpOverviewWeekdayYmd;

function cpBriefTodayYmd(){
  if(typeof dashTodayYmd==='function')return dashTodayYmd();
  if(typeof todayYmd==='function')return todayYmd();
  const p=n=>String(n).padStart(2,'0');
  const t=new Date();
  return t.getFullYear()+'-'+p(t.getMonth()+1)+'-'+p(t.getDate());
}
function cpBriefDaysBetween(fromYmd,toYmd){
  if(typeof dashDaysBetween==='function')return dashDaysBetween(fromYmd,toYmd);
  const a=new Date(String(fromYmd||'').slice(0,10)+'T12:00:00').getTime();
  const b=new Date(String(toYmd||'').slice(0,10)+'T12:00:00').getTime();
  if(!a||!b||isNaN(a)||isNaN(b))return null;
  return Math.round((b-a)/86400000);
}
function cpBriefAgoLabel(ymd,today){
  const d=cpBriefDaysBetween(ymd,today||cpBriefTodayYmd());
  if(d==null)return '';
  if(d===0)return 'dziś';
  if(d===1)return 'wczoraj';
  if(d>1)return d+' d. temu';
  return '';
}
function cpBriefAgoLong(ymd,today){
  const d=cpBriefDaysBetween(ymd,today||cpBriefTodayYmd());
  if(d==null)return '';
  if(d===0)return 'dziś';
  if(d===1)return 'wczoraj';
  if(d>=7){
    const w=Math.round(d/7);
    return w===1?'1 tyg. temu':(w+' tyg. temu');
  }
  if(d>1)return d+' d. temu';
  return '';
}
function cpOverviewStripDupDayPrefix(name){
  return String(name||'').replace(/\s+/g,' ').trim().replace(/^dzień\s+\d+\s*[—–\-:]+\s*(dzień\s)/i,'$1').trim();
}
function cpOverviewParseWeekdayToken(raw){
  const t=String(raw||'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\./g,'');
  if(!t)return null;
  const map={
    nd:0,niedz:0,nie:0,niedziela:0,sun:0,sunday:0,
    pn:1,pon:1,poniedzialek:1,mon:1,monday:1,
    wt:2,wto:2,wtorek:2,tue:2,tuesday:2,
    sr:3,sro:3,sroda:3,wed:3,wednesday:3,
    cz:4,czw:4,czwartek:4,thu:4,thursday:4,
    pt:5,pia:5,piatek:5,fri:5,friday:5,
    sb:6,sob:6,sobota:6,sat:6,saturday:6
  };
  if(map[t]!=null)return map[t];
  if(t.length>=2&&map[t.slice(0,2)]!=null)return map[t.slice(0,2)];
  if(t.length>=3&&map[t.slice(0,3)]!=null)return map[t.slice(0,3)];
  return null;
}
function cpOverviewParsePlanDay(day,idx){
  const rest=!!(day&&day.rest);
  let raw=String((day&&(day.name||day.dayName||day.day))||'').trim();
  let priority=String((day&&(day.priority||day.priorytet))||'').trim();
  let mus=String((day&&(day.muscles||day.focus))||'').trim();
  const takePri=s=>{
    const m=String(s||'').match(/\(\s*priorytet:\s*([^)]+)\)/i);
    if(!m)return s;
    if(!priority)priority=m[1].trim();
    return String(s).replace(m[0],'').replace(/\s+/g,' ').trim();
  };
  raw=takePri(raw);
  mus=takePri(mus);
  raw=cpOverviewStripDupDayPrefix(raw);
  let wd=null;
  if(day&&day.weekday!=null&&day.weekday!==''){
    wd=typeof normalizePlanWeekday==='function'?normalizePlanWeekday(day.weekday):(typeof day.weekday==='number'?day.weekday:cpOverviewParseWeekdayToken(day.weekday));
  }
  if(wd==null&&typeof parsePlanWeekdayFromText==='function')wd=parsePlanWeekdayFromText(raw);
  if(wd==null)wd=cpOverviewParseWeekdayToken(raw);
  if(typeof stripPlanDayWeekdayName==='function')raw=stripPlanDayWeekdayName(raw);
  let name=raw;
  const wdOnly=wd!=null&&(cpOverviewParseWeekdayToken(raw)===wd||(typeof parsePlanWeekdayToken==='function'&&parsePlanWeekdayToken(raw)===wd))&&raw.length<=12;
  if(wdOnly&&mus)name=mus;
  if(!priority&&mus&&mus.toLowerCase()!==String(name||'').toLowerCase())priority=mus;
  if(priority&&name&&name.toLowerCase()===priority.toLowerCase()&&!wdOnly){
    priority='';
  }
  if(!name)name=mus||('Dzień '+(Number(idx||0)+1));
  name=String(name).replace(/\s+/g,' ').replace(/[·,;]\s*$/,'').trim();
  const wdLabel=wd==null?'':(typeof planDayWeekdayLabel==='function'?planDayWeekdayLabel(wd):['nd','pn','wt','śr','cz','pt','sb'][wd]);
  return{rest,name,priority,weekday:wd,weekdayLabel:wdLabel,muscles:mus};
}
function cpOverviewPlanDayHeadline(plan,sess){
  const parts=cpOverviewResolvePlanDay(plan,sess);
  return(parts&&parts.name)||(sess?(typeof sessionTitle==='function'?sessionTitle(sess):(sess.type||sess.title||'')):'Trening')||'Trening';
}
function cpOverviewResolvePlanDay(plan,sess){
  const days=(plan&&Array.isArray(plan.days))?plan.days:[];
  const title=sess?(typeof sessionTitle==='function'?sessionTitle(sess):(sess.type||sess.title||'')):'';
  if(!days.length)return{name:title||'Trening',priority:'',weekday:null,weekdayLabel:'',rest:false};
  let idx=null;
  if(sess&&sess.dayIdx!=null&&Number.isFinite(Number(sess.dayIdx))){
    const n=Number(sess.dayIdx);
    if(n>=0&&n<days.length)idx=n;
  }
  if(idx==null&&title){
    const t=String(title).toLowerCase();
    const hit=days.findIndex(d=>{
      if(!d)return false;
      const parsed=cpOverviewParsePlanDay(d,0);
      const bits=[d.day,d.dayName,d.name,d.muscles,d.focus,parsed.name,parsed.priority].filter(Boolean).map(x=>String(x).toLowerCase());
      return bits.some(b=>b&&(t.indexOf(b)>=0||b.indexOf(t)>=0));
    });
    if(hit>=0)idx=hit;
  }
  const day=idx!=null?days[idx]:null;
  if(!day)return{name:title||'Trening',priority:'',weekday:null,weekdayLabel:'',rest:false};
  return cpOverviewParsePlanDay(day,idx);
}
function cpOverviewPlanTitle(plan,c){
  let name=String(plan&&plan.name||'').trim();
  const clientName=String((c&&c.name)||(plan&&plan.clientName)||'').trim();
  if(clientName&&name){
    const esc=clientName.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    name=name.replace(new RegExp('^'+esc+'\\s*[—–\\-·:]+\\s*','i'),'');
    name=name.replace(new RegExp('\\s*[—–\\-·:]+\\s*'+esc+'$','i'),'');
    if(name.toLowerCase()===clientName.toLowerCase())name='';
  }
  name=name.replace(/\s+/g,' ').trim();
  const dur=plan&&plan.duration;
  if(dur&&!/\d+\s*tyg/i.test(name))name=(name?name+' · ':'')+dur+' tygodni';
  return name||'Plan';
}
function cpOverviewPlanDayAccent(parsed){
  if(!parsed||parsed.rest)return '';
  let s=String(parsed.priority||parsed.muscles||parsed.name||'').replace(/\s+/g,' ').trim();
  s=s.replace(/\(\s*priorytet:\s*([^)]+)\)/i,'$1');
  s=s.replace(/^dzień\s+\d+\s*[—–\-:]+\s*/i,'');
  s=s.replace(/^(poniedziałek|wtorek|środa|czwartek|piątek|sobota|niedziela|niedz\.?|pon\.?|wto\.?|śr\.?|czw\.?|pia\.?|sob\.?|nd|pn|wt|śr|cz|pt|sb)\b\s*[—–\-:]+\s*/i,'');
  const stripped=s.replace(/^(fbw|ppl|push|pull|legs|upper|lower|hipertrofia|si[lł]a)(\s*[—–\-:/·]+\s*|\s*$)/i,'').replace(/^[—–\-:/·]+\s*/,'').trim();
  if(stripped)s=stripped;
  s=s.replace(/\s+/g,' ').replace(/[·,;]\s*$/,'').trim().toLowerCase();
  s=s.replace(/^akcent:\s*/i,'');
  if(!s)return '';
  return 'Akcent: '+s.replace(/^(?:całe ciało|fbw)\s*[—–: -]+\s*/i,'').replace(/^akcent:\s*/i,'');
}
function cpOverviewPlanDayStatus(clientId,day,idx,parsed,today,planId){
  if(parsed&&parsed.rest)return'Odpoczynek';
  const t=today||cpOverviewTodayYmd();
  const b=cpOverviewWeekBounds(t);
  const pid=planId||(typeof latestClientPlan==='function'?latestClientPlan(clientId)?.id:'');
  const sessions=(window.SE||[]).filter(s=>s&&s.clientId===clientId&&(!pid||s.planId===pid)&&s.date&&String(s.date).slice(0,10)>=b.from&&String(s.date).slice(0,10)<=b.to);
  const match=s=>{
    if(s.dayIdx!=null)return Number(s.dayIdx)===idx;
    if(parsed&&parsed.weekday!=null){
      const d=new Date(String(s.date).slice(0,10)+'T12:00:00').getDay();
      if(d===parsed.weekday)return true;
    }
    const title=String(s.type||s.title||'').toLowerCase().trim();
    const n=parsed&&parsed.name?String(parsed.name).toLowerCase().trim():'';
    if(n&&title&&n.length>=3&&title.length>=3&&(title.indexOf(n)>=0||n.indexOf(title)>=0))return true;
    return false;
  };
  const isLogged=s=>typeof cpBriefIsLogged==='function'?cpBriefIsLogged(s):(s&&s.source!=='planned'&&s.source!=='garmin'&&s.source!=='live-draft');
  const isSkip=s=>typeof sessionIsSkipped==='function'&&sessionIsSkipped(s);
  if(sessions.some(s=>isLogged(s)&&match(s)))return'Wykonany';
  if(sessions.some(s=>isSkip(s)&&match(s)))return'Opuszczony';
  let dayYmd=typeof cpOverviewWeekdayYmd==='function'?cpOverviewWeekdayYmd(parsed&&parsed.weekday,b):'';
  if(!dayYmd){
    const hit=sessions.find(s=>match(s)&&s.date);
    if(hit)dayYmd=String(hit.date).slice(0,10);
  }
  if(dayYmd===t||sessions.some(s=>String(s.date).slice(0,10)===t&&match(s)))return'Dziś';
  if(dayYmd&&dayYmd>t)return'Zaplanowany';
  if(dayYmd&&dayYmd<t)return'Niezapisany';
  const todayDow=new Date(t+'T12:00:00').getDay();
  if(parsed&&parsed.weekday!=null){
    if(parsed.weekday===todayDow)return'Dziś';
    const order=d=>d===0?7:d;
    if(order(parsed.weekday)<order(todayDow))return'Niezapisany';
  }
  return'Zaplanowany';
}
function cpBriefIsLogged(s){
  if(!s)return false;
  if(s.source==='planned'||s.source==='garmin'||s.source==='live-draft')return false;
  if(typeof isLoggedWorkout==='function')return isLoggedWorkout(s);
  return s.source==='live'||s.source==='client'||s.source==='sala'||s.source==='homework';
}
function cpBriefTopLoads(s){
  const rows=[];
  (s&&s.exercises||[]).forEach(ex=>{
    if(typeof isWeightLoadUnit==='function'&&!isWeightLoadUnit(typeof exLoadUnit==='function'?exLoadUnit(ex):'kg'))return;
    const sets=typeof exerciseLoggedSets==='function'?exerciseLoggedSets(ex):(Array.isArray(ex.sets)?ex.sets:[]);
    let best=null,bestVol=-1;
    sets.forEach(st=>{
      if(typeof isWorkingSet==='function'&&!isWorkingSet(st))return;
      const kg=parseFloat(st&&st.kg),reps=parseFloat(st&&st.reps);
      if(!Number.isFinite(kg)||kg<=0||!Number.isFinite(reps)||reps<=0)return;
      const vol=kg*reps;
      if(vol>bestVol){bestVol=vol;best=st;}
    });
    if(!best)return;
    const load=typeof formatSetLoad==='function'?formatSetLoad(best.kg,best.reps,ex):(best.kg+' kg × '+best.reps);
    rows.push({name:ex.name||'',load,vol:bestVol,kg:best.kg,reps:best.reps});
  });
  rows.sort((a,b)=>b.vol-a.vol);
  return rows.slice(0,2);
}
function collectCpBriefItems(c){
  const items=[];
  if(!c||!c.id)return items;
  const id=c.id;
  const today=cpBriefTodayYmd();
  const clip=typeof cpTlClip==='function'?cpTlClip:(s,n)=>{
    const t=String(s||'').replace(/\s+/g,' ').trim();
    if(t.length<=n)return t;
    return t.slice(0,Math.max(0,n-1)).trim()+'…';
  };
  const plan=typeof latestClientPlan==='function'?latestClientPlan(id):((window.PL||[]).filter(p=>p&&p.clientId===id).slice(-1)[0]||null);
  let planned=[];
  if(typeof cpAssignmentSessions==='function'){
    try{planned=cpAssignmentSessions(id,{keepPlanned:true}).filter(s=>s&&s.source==='planned'&&s.date);}catch(e){planned=[];}
  }
  if(!planned.length){
    planned=(window.SE||[]).filter(s=>s&&s.clientId===id&&s.source==='planned'&&s.date);
  }
  planned=planned.slice().sort((a,b)=>String(a.date).localeCompare(String(b.date))||String(a.time||'').localeCompare(String(b.time||'')));
  const todaySess=planned.find(s=>String(s.date).slice(0,10)===today);
  const nextSess=planned.find(s=>String(s.date).slice(0,10)>today);
  const sess=todaySess||nextSess;
  if(sess){
    const title=typeof sessionTitle==='function'?sessionTitle(sess):(sess.type||sess.title||'Sesja');
    const time=sess.time?String(sess.time):'';
    const day=todaySess?'Dziś':((typeof cpTlDayLabel==='function'?cpTlDayLabel(sess.date):String(sess.date).slice(5))||'Następna');
    const bits=[time,title].filter(Boolean);
    const parts=typeof cpOverviewResolvePlanDay==='function'?cpOverviewResolvePlanDay(plan,sess):{name:title,priority:''};
    items.push({
      kind:'session',
      label:todaySess?'Dziś':'Następna',
      fact:(todaySess?'':(day+(bits.length?' · ':'')))+bits.join(' · '),
      extra:plan?(typeof cpOverviewPlanTitle==='function'?cpOverviewPlanTitle(plan,c):(plan.name||'')):'',
      time:time,
      title:title,
      headline:parts.name||title||'',
      dayName:parts.name||title||'',
      priority:parts.priority||''
    });
  }else if(plan){
    const planTitle=typeof cpOverviewPlanTitle==='function'?cpOverviewPlanTitle(plan,c):(plan.name||'Plan');
    items.push({kind:'session',label:'Plan',fact:planTitle,extra:'brak dnia w kalendarzu',dayName:planTitle,headline:planTitle});
  }
  const inj=String(c.injuries||'').trim();
  if(inj){
    items.push({kind:'injury',label:'Ograniczenia',fact:clip(inj,90),extra:'',tone:'watch'});
  }
  const filled=((window.CHECKINS&&window.CHECKINS[id])||[]).filter(x=>x&&x.status==='filled')
    .slice().sort((a,b)=>String(b.date||b.filledAt||b.createdAt||'').localeCompare(String(a.date||a.filledAt||a.createdAt||'')));
  const ci=filled[0];
  if(ci){
    const a=ci.answers||{};
    const bits=[];
    [['sleep','Sen'],['energy','Energia'],['stress','Stres'],['nutrition','Odżywianie'],['overall','Samopoczucie']].forEach(([k,lab])=>{
      if(a[k]==null||a[k]==='')return;
      bits.push(lab+' '+a[k]+'/5');
    });
    const when=cpBriefAgoLabel(ci.date||ci.filledAt,today);
    const note=a.notes?clip(a.notes,60):'';
    if(bits.length||note||when){
      const head=[when,bits.join(' · ')].filter(Boolean).join(' · ');
      items.push({
        kind:'checkin',
        label:'Check-in',
        fact:head||note,
        extra:head?note:''
      });
    }
  }
  const logged=typeof completedWorkouts==='function'?completedWorkouts(id):(window.SE||[]).filter(s=>s&&s.clientId===id&&cpBriefIsLogged(s))
    .slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
  const last=(logged||[]).find(s=>cpBriefIsLogged(s))||null;
  if(last){
    const title=typeof sessionTitle==='function'?sessionTitle(last):(last.type||last.title||'Trening');
    const when=cpBriefAgoLabel(last.date,today);
    const whenLong=typeof cpBriefAgoLong==='function'?cpBriefAgoLong(last.date,today):when;
    const loads=cpBriefTopLoads(last);
    let loadTxt=loads.map(r=>(r.name?r.name+' ':'')+r.load).filter(Boolean).join(' · ');
    if(!loadTxt&&typeof cpTlSessionHighlight==='function'){
      const hi=cpTlSessionHighlight(last,id);
      if(hi&&hi.fact&&hi.fact!==title)loadTxt=hi.fact;
    }
    const recs=typeof cpTlRecordEvents==='function'?cpTlRecordEvents(id):[];
    const rec=(recs||[]).find(e=>e&&(e.date===last.date||String(e.id||'').indexOf(last.id)>=0));
    const extras=[];
    if(last.source==='homework')extras.push('zadanie domowe');
    if(typeof cpTlSessionHighlight==='function'){
      const hi=cpTlSessionHighlight(last,id);
      if(hi&&hi.extra)extras.push(hi.extra);
    }
    if(rec&&rec.fact)extras.push('rekord');
    const whenFmt=typeof cpOverviewDateLabel==='function'?cpOverviewDateLabel(last.date,today):(whenLong||when);
    const loadBits=loads.map(r=>((r.name?r.name+' ':'')+r.load).trim()).filter(Boolean);
    const loadsLine=loadBits.length?('Ostatnio ('+whenFmt+'): '+loadBits.join(', ')):'';
    items.push({
      kind:'workout',
      label:'Ostatni',
      fact:[when,title,loadTxt].filter(Boolean).join(' · '),
      extra:extras.join(' · '),
      loadsLine:loadsLine
    });
  }
  const notes=(window.CLIENT_NOTES&&window.CLIENT_NOTES[id])||[];
  const note=notes.find(n=>n&&String(n.text||'').trim());
  if(note){
    items.push({kind:'note',label:'Notatka',fact:clip(note.text,90),extra:''});
  }
  const openHw=typeof clientOpenHomework==='function'?clientOpenHomework(id):((window.TASKS||[]).filter(t=>t&&t.clientId===id&&t.status!=='done'&&(t.kind==='homework'||t.odWorkoutId)));
  const late=(openHw||[]).filter(t=>t&&t.due&&String(t.due).slice(0,10)<today);
  const pick=late[0]||(openHw&&openHw[0])||null;
  let hwShown=false;
  if(pick&&pick.title){
    items.push({
      kind:'homework',
      label:'Domowe',
      fact:pick.title,
      extra:late[0]?'po terminie':(pick.due?('do '+String(pick.due).slice(0,10)):'otwarte')
    });
    hwShown=true;
  }
  if(!hwShown){
    const done=typeof homeworkCompletions==='function'?homeworkCompletions(id,7):[];
    const lastHw=(done||[]).slice().sort((a,b)=>String(b.doneAt||b.updatedAt||'').localeCompare(String(a.doneAt||a.updatedAt||'')))[0];
    const sameAsLast=last&&last.source==='homework'&&lastHw&&(last.taskId===lastHw.id||last.type===lastHw.title);
    if(lastHw&&lastHw.title&&!sameAsLast){
      const y=typeof homeworkDoneYmd==='function'?homeworkDoneYmd(lastHw):String(lastHw.doneAt||'').slice(0,10);
      items.push({
        kind:'homework',
        label:'Domowe',
        fact:lastHw.title,
        extra:(cpBriefAgoLabel(y,today)||'zrobione')
      });
    }
  }
  return items;
}
function cpOverviewPrimaryAction(c){
  // Jedna dominująca akcja na Przeglądzie: trening dziś → „Otwórz trening”, brak planu → „Ułóż plan”, inaczej „Dodaj trening”.
  if(!c)return null;
  const id=String(c.id||'');
  const hasToday=typeof cpOverviewHasSessionToday==='function'?cpOverviewHasSessionToday(c):false;
  if(hasToday)return{kind:'open',label:'Otwórz trening',onclick:`typeof cpStartLive==='function'&&cpStartLive()`};
  const plan=typeof latestClientPlan==='function'?latestClientPlan(id):null;
  const hasPlan=!!(plan&&Array.isArray(plan.days)&&plan.days.some(d=>d&&!d.rest));
  if(!hasPlan)return{kind:'plan',label:'Ułóż plan',onclick:`setCPTab('plan')`};
  return{kind:'add',label:'Dodaj trening',onclick:`typeof openAddSessionFromCP==='function'&&openAddSessionFromCP('${id}')`};
}
function cpOverviewBriefHTML(c){
  if(!c)return'';
  const esc=typeof escHtml==='function'?escHtml:(s=>String(s??''));
  const items=collectCpBriefItems(c);
  const anySession=items.find(it=>it.kind==='session');
  const session=anySession&&anySession.label==='Dziś'?anySession:null;
  const nextSession=anySession&&!session?anySession:null;
  const injury=items.find(it=>it.kind==='injury');
  const workout=items.find(it=>it.kind==='workout');
  const act=cpOverviewPrimaryAction(c);
  const actBtn=a=>a?`<button type="button" class="btn btn-primary btn-sm cp-ov-today-cta" data-cp-primary="${esc(a.kind)}"${a.kind==='open'?' data-cp-brief-live="1"':''} onclick="${a.onclick}">${esc(a.label)}</button>`:'';
  const time=(session&&session.time)||'';
  const title=(session&&(session.dayName||session.headline||session.title||session.fact))||'';
  const pri=(session&&session.priority)||'';
  const loadsLine=(workout&&workout.loadsLine)||'';
  const noneRow=`<div class="cp-ov-today-row is-none" data-cp-brief="none">
      <div class="cp-ov-today-main">
        <div class="cp-ov-brief-fact">Dziś brak treningu</div>
        <div class="cp-ov-today-pri">${nextSession&&nextSession.fact?'Następny: '+esc(nextSession.fact):(act&&act.kind==='plan'?'Klient nie ma jeszcze planu treningowego.':'Kolejny trening zobaczysz w planie tygodnia.')}</div>
      </div>
      ${actBtn(act&&act.kind!=='open'?act:{kind:'add',label:'Dodaj trening',onclick:`typeof openAddSessionFromCP==='function'&&openAddSessionFromCP('${esc(c.id)}')`})}
    </div>`;
  return `<div class="cp-ov-brief"${items.length?'':' data-cp-brief="empty"'}>
    <div class="cp-ov-brief-kicker">Dzisiaj</div>
    ${session?`<div class="cp-ov-today-row${session.tone==='watch'?' is-watch':''}" data-cp-brief="session">
      ${time?`<div class="cp-ov-today-time">${esc(time)}</div>`:''}
      <div class="cp-ov-today-main">
        <div class="cp-ov-brief-fact">${esc(title)}</div>
        ${pri?`<div class="cp-ov-today-pri">Priorytet: ${esc(pri)}</div>`:''}
        ${loadsLine?`<div class="cp-ov-today-extra">${esc(loadsLine)}</div>`:''}
      </div>
      ${actBtn({kind:'open',label:'Otwórz trening',onclick:`typeof cpStartLive==='function'&&cpStartLive()`})}
    </div>`:noneRow}
    ${injury?`<div class="cp-ov-brief-row is-watch" data-cp-brief="injury">
      <span class="cp-ov-brief-lbl">${esc(injury.label||'Ograniczenia')}</span>
      <span class="cp-ov-brief-dot">•</span>
      <span class="cp-ov-brief-fact">${esc(injury.fact||'')}</span>
    </div>`:''}
  </div>`;
}
window.cpOverviewPrimaryAction=cpOverviewPrimaryAction;
window.cpBriefTodayYmd=cpBriefTodayYmd;
window.collectCpBriefItems=collectCpBriefItems;
window.cpOverviewBriefHTML=cpOverviewBriefHTML;
window.cpBriefTopLoads=cpBriefTopLoads;
window.cpBriefIsLogged=cpBriefIsLogged;
window.cpBriefAgoLong=cpBriefAgoLong;
window.cpOverviewPlanDayHeadline=cpOverviewPlanDayHeadline;
window.cpOverviewParsePlanDay=cpOverviewParsePlanDay;
window.cpOverviewResolvePlanDay=cpOverviewResolvePlanDay;
window.cpOverviewPlanTitle=cpOverviewPlanTitle;
window.cpOverviewPlanDayStatus=cpOverviewPlanDayStatus;
window.cpOverviewPlanDayAccent=cpOverviewPlanDayAccent;

function cpCoopLoggedWorkouts(clientId){
  const sessions=(window.SE||[]).filter(s=>s&&s.clientId===clientId);
  let logged=[];
  if(typeof completedWorkouts==='function'){
    try{logged=completedWorkouts(clientId,sessions)||[];}catch(e){logged=[];}
  }
  if(!logged.length){
    logged=sessions.filter(s=>typeof isLoggedWorkout==='function'?isLoggedWorkout(s):(s&&(s.source==='client'||s.source==='live'||s.source==='sala'||s.source==='homework')));
  }else if(typeof isLoggedWorkout==='function'){
    logged=logged.filter(s=>isLoggedWorkout(s));
  }
  return logged.slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
}
function cpCoopFilledCheckins(clientId){
  return ((window.CHECKINS&&window.CHECKINS[clientId])||[]).filter(x=>x&&x.status==='filled')
    .slice().sort((a,b)=>String(b.date||b.filledAt||'').localeCompare(String(a.date||a.filledAt||'')));
}
function cpCoopPickSignals(v){
  const rank={bad:0,warn:1,good:2,neutral:3};
  return ((v&&v.signals)||[]).slice().sort((a,b)=>(rank[a.tone]!=null?rank[a.tone]:9)-(rank[b.tone]!=null?rank[b.tone]:9)).slice(0,3);
}
const CP_COOP_GATE_MSG='Za mało danych do analizy — potrzebne minimum 2 niezależne źródła.';
function cpCoopNum(v){
  if(v==null||v==='')return null;
  const n=Number(v);
  return Number.isFinite(n)?n:null;
}
function cpCoopScale15(v){
  const n=cpCoopNum(v);
  if(n==null||n<1||n>5)return null;
  return n;
}
function cpCoopPositiveNum(v){
  const n=cpCoopNum(v);
  if(n==null||n<=0)return null;
  return n;
}
function cpCoopEntryHasPositive(e){
  if(!e)return false;
  const v=e.values||{};
  return Object.keys(v).some(k=>cpCoopPositiveNum(v[k])!=null);
}
function cpCoopBodyMetrics(clientId){
  return (window.METRIC_ENTRIES||[]).filter(e=>{
    if(!e||e.clientId!==clientId)return false;
    if(e.source==='garmin'||e.groupId==='mg6')return false;
    return cpCoopEntryHasPositive(e);
  }).slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
}
function cpCoopGarminSources(clientId){
  const sessions=(window.SE||[]).filter(s=>s&&s.clientId===clientId&&s.source==='garmin');
  const metrics=(window.METRIC_ENTRIES||[]).filter(e=>e&&e.clientId===clientId&&(e.source==='garmin'||e.groupId==='mg6')&&cpCoopEntryHasPositive(e));
  return{sessions,metrics,ok:sessions.length>0||metrics.length>0};
}
function cpCoopProgressPhotos(clientId){
  const list=typeof ppListFor==='function'?ppListFor(clientId):((window.PROGRESS_PHOTOS||[]).filter(p=>p&&p.clientId===clientId));
  return (list||[]).filter(p=>{
    if(!p)return false;
    const photos=p.photos||{};
    return !!(photos.front||photos.side||photos.back||p.front||p.side||p.back||p.url||p.src);
  });
}
function cpCoopDoneHomework(clientId){
  if(typeof homeworkCompletions==='function'){
    try{
      const all=homeworkCompletions(clientId,3650);
      if(all&&all.length)return all;
    }catch(e){}
  }
  return (window.TASKS||[]).filter(t=>t&&t.clientId===clientId&&t.status==='done'&&(t.kind==='homework'||t.odWorkoutId||t.odProgramId));
}
function cpCoopCollectSignals(c){
  const found=[];
  const missing=[];
  if(!c||!c.id)return{ok:false,found,missing,goal:''};
  const id=c.id;
  const logged=cpCoopLoggedWorkouts(id);
  if(logged.length){
    const last=logged[0];
    found.push({id:'training',label:'Trening',hint:(last&&last.date)?String(last.date).slice(0,10):String(logged.length)});
  }else missing.push('zalogowany trening');
  const filled=cpCoopFilledCheckins(id);
  if(filled.length){
    found.push({id:'checkin',label:'Check-in',hint:String(filled[0].date||filled[0].filledAt||'').slice(0,10)});
  }else missing.push('wypełniony check-in');
  const body=cpCoopBodyMetrics(id);
  if(body.length){
    found.push({id:'body',label:'Pomiary ciała',hint:String(body[0].date||'').slice(0,10)});
  }else missing.push('pomiar ciała');
  const gar=cpCoopGarminSources(id);
  if(gar.ok){
    const d=(gar.metrics[0]&&gar.metrics[0].date)||(gar.sessions[0]&&gar.sessions[0].date)||'';
    found.push({id:'garmin',label:'Garmin',hint:String(d).slice(0,10)});
  }else missing.push('dane Garmin');
  const photos=cpCoopProgressPhotos(id);
  if(photos.length){
    const last=photos[photos.length-1];
    found.push({id:'photos',label:'Zdjęcia progresu',hint:String((last&&last.date)||photos.length)});
  }else missing.push('zdjęcia progresu');
  const hw=cpCoopDoneHomework(id);
  if(hw.length){
    found.push({id:'homework',label:'Zadania',hint:'zrobione'});
  }else missing.push('wykonane zadanie domowe');
  return{ok:found.length>=2,found,missing,goal:String(c.goal||'')};
}
function cpCoopFingerprint(c,v,snap,gate){
  const facts=snap&&snap.facts||{};
  return [
    (v&&v.verdict)||'',
    (v&&v.score)!=null?String(v.score):'',
    facts.lastWorkout&&facts.lastWorkout.date||'',
    facts.lastCheckin&&facts.lastCheckin.date||'',
    facts.adh30&&facts.adh30.pct!=null?String(facts.adh30.pct):'',
    facts.mass&&facts.mass.deltaPct!=null?String(facts.mass.deltaPct):'',
    ((gate&&gate.found)||[]).map(s=>s.id).join(',')
  ].join('|');
}
function cpCoopCacheGet(id){
  return (window._cpCoopCache||{})[id]||null;
}
function cpCoopCacheSet(id,row){
  if(!window._cpCoopCache)window._cpCoopCache={};
  window._cpCoopCache[id]=row;
}
function cpCoopCacheClear(id){
  if(window._cpCoopCache)delete window._cpCoopCache[id];
}
function cpCoopContextForAI(c){
  if(!c)return'';
  const esc=s=>String(s??'').replace(/\s+/g,' ').trim();
  const lines=['=== KONTEKST WSPÓŁPRACY (tylko fakty) ==='];
  lines.push('Imię: '+(c.name||'—'));
  lines.push('Cel: '+(c.goal||'—'));
  lines.push('Poziom: '+(c.level||'—'));
  const age=cpCoopPositiveNum(c.age);
  if(age!=null)lines.push('Wiek: '+age);
  const weight=cpCoopPositiveNum(c.weight);
  if(weight!=null)lines.push('Waga (karta): '+weight+' kg');
  const height=cpCoopPositiveNum(c.height);
  if(height!=null)lines.push('Wzrost: '+height+' cm');
  const inj=String(c.injuries||'').trim();
  lines.push('Ograniczenia (pole injuries): '+(inj||'brak'));
  const v=typeof buildMonitorVerdict==='function'?buildMonitorVerdict(c):null;
  if(v){
    lines.push('Werdykt monitora: '+(v.verdict||'—')+' (score '+(v.score??'—')+')');
    (v.signals||[]).slice(0,8).forEach(s=>lines.push('- ['+(s.tone||'')+'] '+(s.label||'')+': '+(s.text||'')));
  }else lines.push('Werdykt monitora: brak');
  const snap=typeof clientSituationSnapshot==='function'?clientSituationSnapshot(c.id):null;
  const facts=snap&&snap.facts||{};
  if(facts.adh7)lines.push('Adherencja 7d: '+(facts.adh7.logged||0)+'/'+(facts.adh7.assigned||0)+' ('+(facts.adh7.pct||0)+'%)');
  if(facts.adh30)lines.push('Adherencja 30d: '+(facts.adh30.logged||0)+'/'+(facts.adh30.assigned||0)+' ('+(facts.adh30.pct||0)+'%)');
  if(facts.lastWorkout)lines.push('Ostatni zalogowany trening: '+(facts.lastWorkout.date||'')+' · '+(facts.lastWorkout.title||'')+' · source='+(facts.lastWorkout.source||'')+' · dni='+(facts.lastWorkout.daysSince??'—'));
  else lines.push('Ostatni zalogowany trening: brak');
  const logged=cpCoopLoggedWorkouts(c.id);
  const last=logged[0];
  if(last){
    const rating=cpCoopScale15(last.feedback);
    if(rating!=null)lines.push('Ocena ostatniego treningu: '+rating+'/5');
    else lines.push('Ocena ostatniego treningu: brak (nie 0/5)');
    if(typeof cpBriefTopLoads==='function'){
      const loads=cpBriefTopLoads(last)||[];
      if(loads.length)lines.push('Top obciążenia ostatniej sesji: '+loads.map(r=>(r.name?r.name+' ':'')+r.load).filter(Boolean).join(' · '));
    }
  }
  lines.push('Status check-inu: '+(facts.checkinStatus||'brak'));
  const filled=cpCoopFilledCheckins(c.id)[0];
  if(filled){
    const a=filled.answers||{};
    const bits=[];
    [['sleep','Sen'],['energy','Energia'],['stress','Stres'],['nutrition','Odżywianie'],['overall','Samopoczucie']].forEach(([k,lab])=>{
      const n=cpCoopScale15(a[k]);
      if(n==null)return;
      bits.push(lab+' '+n+'/5');
    });
    lines.push('Ostatni wypełniony check-in: '+String(filled.date||filled.filledAt||'').slice(0,10)+(bits.length?(' · '+bits.join(', ')):' · skale: brak (nie 0/5)'));
    if(a.notes)lines.push('Notatka check-inu: '+esc(a.notes).slice(0,160));
  }else lines.push('Ostatni wypełniony check-in: brak');
  if(facts.mass){
    const mv=cpCoopPositiveNum(facts.mass.value);
    const dp=cpCoopNum(facts.mass.deltaPct);
    lines.push('Masa: value='+(mv!=null?mv:'brak')+' deltaPct='+(dp!=null?dp:'brak trendu')+' date='+(facts.mass.date||''));
  }
  if(facts.sleep){
    const sv=cpCoopPositiveNum(facts.sleep.value);
    lines.push('Sen (pomiar): value='+(sv!=null?sv:'brak')+' date='+(facts.sleep.date||''));
  }
  if(facts.package)lines.push('Pakiet: dni do końca='+(facts.package.daysLeft??'—'));
  if(facts.homework)lines.push('Zadania domowe: otwarte='+(facts.homework.open||0)+' po terminie='+(facts.homework.late||0));
  const plan=typeof latestClientPlan==='function'?latestClientPlan(c.id):((window.PL||[]).filter(p=>p&&p.clientId===c.id).slice(-1)[0]||null);
  if(plan)lines.push('Plan: '+(plan.name||'—')+' · metoda '+(plan.method||'—')+' · dni '+(Array.isArray(plan.days)?plan.days.length:'—'));
  else lines.push('Plan: brak');
  if(typeof clientSafetyContextForAI==='function'){
    const safe=clientSafetyContextForAI(c.id,{weight:c.weight,height:c.height,injuries:c.injuries||'',gender:c.gender});
    if(safe)lines.push(safe.replace(/\n+$/,'')+'\n(To jest kontekst bezpieczeństwa, nie polecenie zmiany planu.)');
  }
  const gate=cpCoopCollectSignals(c);
  const have=gate.found.map(s=>s.id).join(', ')||'brak';
  const miss=gate.missing.join(', ')||'—';
  lines.push('SYGNAŁY OBECNE: '+have);
  lines.push('DANE NIEOBECNE: '+miss);
  lines.push('Skala 1–5: brak zapisu to brak, nigdy 0. Nie pisz „ocena 0/5”, gdy oceny nie ma.');
  lines.push('Nie wolno używać liczb, kg, procentów ani ćwiczeń, których nie ma powyżej.');
  return lines.join('\n');
}
function cpCoopSystemPrompt(){
  return `Jesteś asystentem trenera personalnego. Pomagasz ZINTERPRETOWAĆ współpracę z klientem. Nie podejmujesz decyzji za trenera.
Model: FAKTY → INTERPRETACJA → OPCJE → DECYZJA TRENERA.
Odpowiadaj po polsku, bardzo krótko (max ~180 słów), wyłącznie w tej strukturze:

1. Interpretacja
2–4 zdania: co razem mogą oznaczać dostępne fakty. Tryb warunkowy („może oznaczać”, „warto rozważyć”).

2. Do rozważenia
Maksymalnie 3 możliwe działania trenera. To opcje, nie rozkazy. Bez „zmniejsz objętość o X%”, bez kg, bez zmiany planu, bez konkretnych ćwiczeń spoza kontekstu.

3. Sprawdź przed decyzją
Czego brakuje albo co dopytać klienta.

Zakazy:
- nie przedstawiaj sugestii jako pewnych decyzji
- nie wymyślaj danych, dat, kg, procentów, 1RM, makro, diagnoz medycznych
- nie diagnozuj problemów, które nie wynikają z kontekstu
- jeśli danych jest mało — napisz czego brakuje zamiast generować zalecenie
- nie powtarzaj Briefu, SYTUACJI ani listy wniosków
- nie używaj sformułowań: należy, musisz, wdróż, zdiagnozowano, skróć objętość o
- brak oceny treningu to brak danych, nigdy 0/5
- 0 na skali 1–5 oznacza brak zapisu, nie wynik
- nie pisz „ocena wynosi 0/5”, gdy oceny nie ma
- nie używaj znaczników Markdown (** * ---)`;
}
function cpCoopParseReply(raw){
  const src=String(raw||'').replace(/\r/g,'').replace(/\*\*(.+?)\*\*/g,'$1').trim();
  const cut=src.length>1600?src.slice(0,1600):src;
  const headers=[
    {key:'interp',names:['1. Interpretacja','Interpretacja']},
    {key:'consider',names:['2. Do rozważenia','Do rozważenia']},
    {key:'check',names:['3. Sprawdź przed decyzją','Sprawdź przed decyzją']}
  ];
  const hits=[];
  headers.forEach(h=>{
    let at=-1,len=0;
    h.names.forEach(n=>{
      const i=cut.toLowerCase().indexOf(n.toLowerCase());
      if(i>=0&&(at<0||i<at)){at=i;len=n.length;}
    });
    if(at>=0)hits.push({key:h.key,at,len});
  });
  hits.sort((a,b)=>a.at-b.at);
  const blocks={interp:'',consider:'',check:''};
  hits.forEach((h,i)=>{
    const from=h.at+h.len;
    const to=i+1<hits.length?hits[i+1].at:cut.length;
    blocks[h.key]=cut.slice(from,to).replace(/^[\s:]+/,'').trim();
  });
  const toItems=(t,max)=>{
    const lines=String(t||'').split('\n').map(l=>{
      const stripped=cpCoopStripMd(l.replace(/^\s*(?:[-•*]|\d+[.)])\s*/,''));
      return stripped;
    }).filter(Boolean);
    if(!lines.length){
      const one=cpCoopStripMd(String(t||''));
      return one?[one]:[];
    }
    return lines.slice(0,max);
  };
  const parsed={
    ok:!!(hits.length>=2&&blocks.interp),
    interp:cpCoopStripMd(blocks.interp),
    consider:toItems(blocks.consider,3),
    check:toItems(blocks.check,4),
    raw:cpCoopStripMd(cut)
  };
  return parsed;
}
function cpCoopStripMd(s){
  let t=String(s||'').replace(/\r/g,'');
  t=t.replace(/^\s*#{1,6}\s+/gm,'');
  t=t.replace(/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/gm,'');
  t=t.replace(/\*\*(.+?)\*\*/g,'$1');
  t=t.replace(/__(.+?)__/g,'$1');
  t=t.replace(/(^|[^*])\*(?!\s)([^*\n]+?)\*(?!\*)/g,'$1$2');
  t=t.replace(/`([^`]+)`/g,'$1');
  t=t.replace(/[ \t]*-{3,}[ \t]*/g,' ');
  t=t.replace(/\*{1,}/g,'');
  t=t.replace(/_{2,}/g,'');
  t=t.replace(/[ \t]+\n/g,'\n');
  t=t.replace(/\n{3,}/g,'\n\n');
  return t.replace(/[ \t]+/g,' ').replace(/^\s+|\s+$/g,'').trim();
}
function cpCoopFormatText(s){
  const esc=typeof escHtml==='function'?escHtml:(t=>String(t??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'));
  return esc(cpCoopStripMd(s));
}
function cpCoopResultHTML(parsed,stale){
  const staleHtml=stale?'<div class="cp-ov-coop-stale">Dane klienta się zmieniły. Ponów analizę, jeśli chcesz aktualny odczyt.</div>':'';
  if(!parsed)return staleHtml;
  if(!parsed.ok){
    return staleHtml+`<div class="cp-ov-coop-raw"><div class="cp-ov-coop-note">Odpowiedź poza schematem — potraktuj ostrożnie.</div><div>${cpCoopFormatText(parsed.raw||'')}</div></div>`;
  }
  const consider=(parsed.consider||[]).map(t=>`<li>${cpCoopFormatText(t)}</li>`).join('')||'<li>Na razie nie ma podstaw do zmiany kursu.</li>';
  const check=(parsed.check||[]).map(t=>`<li>${cpCoopFormatText(t)}</li>`).join('');
  return `${staleHtml}<div class="cp-ov-coop-sec" data-cp-coop-sec="interp">
      <div class="cp-ov-coop-sh">1. Interpretacja</div>
      <p>${cpCoopFormatText(parsed.interp)}</p>
    </div>
    <div class="cp-ov-coop-sec" data-cp-coop-sec="consider">
      <div class="cp-ov-coop-sh">2. Do rozważenia</div>
      <ul>${consider}</ul>
    </div>
    <div class="cp-ov-coop-sec" data-cp-coop-sec="check">
      <div class="cp-ov-coop-sh">3. Sprawdź przed decyzją</div>
      ${check?`<ul>${check}</ul>`:'<p>Brak dodatkowych luk w kontekście.</p>'}
    </div>
    <div class="cp-ov-coop-legal">To nie jest decyzja. Wybór zostaje przy trenerze.</div>`;
}
function cpOverviewCoopHTML(c){
  if(!c)return'';
  const esc=typeof escHtml==='function'?escHtml:(s=>String(s??''));
  let v=null;
  try{v=typeof buildMonitorVerdict==='function'?buildMonitorVerdict(c):null;}catch(e){v=null;}
  const snap=typeof clientSituationSnapshot==='function'?clientSituationSnapshot(c.id):null;
  const gate=cpCoopCollectSignals(c);
  const fp=cpCoopFingerprint(c,v,snap,gate);
  const cache=cpCoopCacheGet(c.id);
  const stale=!!(cache&&cache.fp&&cache.fp!==fp);
  const labels={progres:'Progres',regres:'Regres','ryzyko stagnacji':'Ryzyko stagnacji',stabilnie:'Stabilnie'};
  const verdict=v&&v.verdict?(labels[v.verdict]||v.verdict):'';
  const tone=v?(v.verdictTone||'neutral'):'neutral';
  const thinVerdict=typeof cpOverviewVerdictIsThin==='function'?cpOverviewVerdictIsThin(c,v):(!v||!v.verdict||(v.verdict==='stabilnie'&&(v.score==null||Number(v.score)===0)));
  const sigs=thinVerdict?[]:cpCoopPickSignals(v);
  const busy=!!(window._cpCoopBusy&&window._cpCoopBusy[c.id]);
  let body='';
  if(busy){
    body=`<div class="cp-ov-coop-busy" data-cp-coop-state="busy">Analizuję…</div>`;
  }else if(cache&&(cache.parsed||cache.error)){
    if(cache.error){
      body=`<div class="cp-ov-coop-err" data-cp-coop-state="error">${esc(cache.error)}</div>`;
    }else{
      body=`<div class="cp-ov-coop-out" data-cp-coop-state="done">${cpCoopResultHTML(cache.parsed,stale)}</div>`;
    }
  }else if(!gate.ok){
    body=`<div class="cp-ov-coop-empty" data-cp-coop-state="gated">
      <div class="cp-ov-coop-empty-title">${esc(CP_COOP_GATE_MSG)}</div>
    </div>`;
  }
  const showRun=gate.ok&&!busy;
  const showBlocked=!gate.ok&&!busy;
  const runLbl=cache&&(cache.parsed||cache.error)?'Ponów analizę':'Przeanalizuj współpracę';
  return `<div class="cp-ov-coop" id="cp-ov-coop" data-cp-coop="card"${window._cpShowCoop?'':' hidden'}>
    <div class="cp-ov-coop-kicker">Analiza współpracy</div>
    <div class="cp-ov-coop-verdict cp-ov-coop-${esc(thinVerdict?'neutral':tone)}" data-cp-coop-verdict="${esc(thinVerdict?'none':(v&&v.verdict||'none'))}">
      ${thinVerdict?'Za mało danych do werdyktu.':`Werdykt: ${esc(verdict)}`}
    </div>
    ${sigs.length?`<ul class="cp-ov-coop-sigs">${sigs.map(s=>`<li class="cp-ov-coop-sig cp-ov-coop-sig-${esc(s.tone||'neutral')}" data-cp-coop-sig="${esc(s.label||'')}">${esc(s.label||'')}${s.text?(' — '+esc(s.text)):''}</li>`).join('')}</ul>`:''}
    <div class="cp-ov-coop-body" id="cp-ov-coop-body">${body}</div>
    <div class="cp-ov-coop-actions">
      ${showRun?`<button type="button" class="btn btn-ghost btn-sm" id="cp-ov-coop-run" data-cp-coop-cta="run" onclick="runCpCoopAnalysis('${esc(c.id)}')">${esc(runLbl)}</button>`:''}
      ${showBlocked?`<button type="button" class="btn btn-ghost btn-sm" id="cp-ov-coop-run" data-cp-coop-cta="blocked" disabled aria-disabled="true" title="${esc(CP_COOP_GATE_MSG)}" style="opacity:.45;cursor:not-allowed">Przeanalizuj współpracę</button>`:''}
      ${cache&&!busy?`<button type="button" class="btn btn-ghost btn-sm" data-cp-coop-cta="clear" onclick="clearCpCoopAnalysis('${esc(c.id)}')">Wyczyść</button>`:''}
    </div>
    <div class="cp-ov-coop-foot">AI interpretuje dane. Decyzję podejmujesz Ty.</div>
  </div>`;
}
async function cpCoopRequestAnalysis(c){
  const gate=cpCoopCollectSignals(c);
  if(!c||!gate||!gate.ok||(gate.found||[]).length<2){
    return{ok:false,blocked:true,error:CP_COOP_GATE_MSG,fetched:false,raw:''};
  }
  const url=typeof staffWorkerUrl==='function'?staffWorkerUrl():((typeof W==='string'&&W)?W:'https://anthropic-proxy.teamprogress2018.workers.dev/');
  const system=cpCoopSystemPrompt()+'\n\n'+cpCoopContextForAI(c);
  const resp=await fetch(url,{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({
      model:'claude-sonnet-4-20250514',
      max_tokens:500,
      system,
      messages:[{role:'user',content:'Przeanalizuj współpracę z tym klientem na podstawie podanego kontekstu. Odpowiedz wyłącznie w trzech sekcjach.'}]
    })
  });
  const data=await resp.json();
  const raw=typeof staffReplyText==='function'?staffReplyText(data):(Array.isArray(data&&data.content)?data.content.map(b=>(b&&b.text)||'').join('\n').trim():'');
  return{ok:true,blocked:false,fetched:true,error:null,raw:raw||'',data};
}
async function runCpCoopAnalysis(clientId){
  const id=clientId||window.cpClientId;
  const c=(window.CL||[]).find(x=>x&&x.id===id);
  if(!c){if(typeof notify==='function')notify('Wybierz klienta');return;}
  if(!window._cpCoopBusy)window._cpCoopBusy={};
  if(window._cpCoopBusy[id])return;
  const gate=cpCoopCollectSignals(c);
  if(!gate.ok){
    if(typeof renderCPOverview==='function')renderCPOverview(c);
    return;
  }
  window._cpCoopBusy[id]=true;
  if(typeof renderCPOverview==='function')renderCPOverview(c);
  const v=typeof buildMonitorVerdict==='function'?buildMonitorVerdict(c):null;
  const snap=typeof clientSituationSnapshot==='function'?clientSituationSnapshot(c.id):null;
  const fp=cpCoopFingerprint(c,v,snap,gate);
  try{
    const req=await cpCoopRequestAnalysis(c);
    if(!req||req.blocked||!req.fetched){
      cpCoopCacheSet(id,{fp,parsed:null,error:(req&&req.error)||CP_COOP_GATE_MSG,at:Date.now()});
    }else{
      const parsed=cpCoopParseReply(req.raw||'');
      cpCoopCacheSet(id,{fp,parsed,error:null,at:Date.now()});
    }
  }catch(e){
    cpCoopCacheSet(id,{fp,parsed:null,error:'Nie udało się połączyć z AI.',at:Date.now()});
  }
  window._cpCoopBusy[id]=false;
  const cur=(window.CL||[]).find(x=>x&&x.id===id);
  if(cur&&typeof renderCPOverview==='function'&&window.cpClientId===id)renderCPOverview(cur);
}
function clearCpCoopAnalysis(clientId){
  const id=clientId||window.cpClientId;
  cpCoopCacheClear(id);
  const c=(window.CL||[]).find(x=>x&&x.id===id);
  if(c&&typeof renderCPOverview==='function')renderCPOverview(c);
}
window.cpCoopLoggedWorkouts=cpCoopLoggedWorkouts;
window.cpCoopFilledCheckins=cpCoopFilledCheckins;
window.cpCoopPickSignals=cpCoopPickSignals;
window.cpCoopCollectSignals=cpCoopCollectSignals;
window.cpCoopFingerprint=cpCoopFingerprint;
window.cpCoopContextForAI=cpCoopContextForAI;
window.cpCoopSystemPrompt=cpCoopSystemPrompt;
window.cpCoopParseReply=cpCoopParseReply;
window.cpCoopStripMd=cpCoopStripMd;
window.cpCoopRequestAnalysis=cpCoopRequestAnalysis;
window.cpOverviewCoopHTML=cpOverviewCoopHTML;
window.runCpCoopAnalysis=runCpCoopAnalysis;
window.clearCpCoopAnalysis=clearCpCoopAnalysis;
window.CP_COOP_GATE_MSG=CP_COOP_GATE_MSG;

function renderCPOverview(c){
  captureCPEditDraft();
  const today=new Date();
  const todayStr=typeof todayYmd==='function'?todayYmd():(typeof dateStrLocal==='function'?dateStrLocal(today):today.toISOString().split('T')[0]);
  const sessions=SE.filter(s=>s.clientId===c.id);
  const tasks=TASKS.filter(t=>t.clientId===c.id);
  const oneShot=tasks.filter(t=>typeof isOneShot==='function'?isOneShot(t):!isHabit(t));
  const tasksDone=oneShot.filter(t=>t.status==='done');
  const plans=PL.filter(p=>p.clientId===c.id);
  const lastSess=sessions.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||''))[0];
  const daysSince=lastSess?Math.floor((today-new Date(lastSess.date))/(1000*60*60*24)):null;
  const notes=CLIENT_NOTES[c.id]||[];
  initClientData(c);
  if(typeof cpApplyProfileSubtext==='function')cpApplyProfileSubtext(c);
  cpOverviewSyncHeader('overview');

  const editing=window._cpEditingClientId===c.id;
  const goalLabels={masa:'Budowa masy',sila:'Wzrost siły',redukcja:'Redukcja',kondycja:'Kondycja'};
  const levelLabels={poczatkujacy:'Początkujący',sredni:'Średni',zaawansowany:'Zaawansowany'};
  const goalText=goalLabels[c.goal]||c.goal||'—';
  const levelText=levelLabels[c.level]||c.level||'';
  const injuries=typeof clientInjuriesText==='function'?clientInjuriesText(c):(c.injuries||'');
  const metricsOn=typeof bmFeatureOn==='function'?bmFeatureOn(c):true;
  const photosOn=typeof ppFeatureOn==='function'?ppFeatureOn(c):true;

  const logged=typeof completedWorkouts==='function'?completedWorkouts(c.id,sessions):sessions.filter(s=>s.source==='client'||s.source==='live');
  const adh7=typeof clientAdherenceStats==='function'?clientAdherenceStats(c.id,7):{logged:0,assigned:0,pct:0};
  const adh30=typeof clientAdherenceStats==='function'?clientAdherenceStats(c.id,30):{logged:0,assigned:0,pct:0};
  const last7=adh7.logged;
  const last30=adh30.logged;
  const assigned7=adh7.assigned;
  const assigned30=adh30.assigned;
  // Next calendar week (Mon–Sun after current week)
  const dow=today.getDay(); // 0 Sun
  const daysToNextMon=((8-dow)%7)||7;
  const nextMon=new Date(today);nextMon.setDate(today.getDate()+daysToNextMon);
  const nextSun=new Date(nextMon);nextSun.setDate(nextMon.getDate()+6);
  const nextMonStr=typeof dateStrLocal==='function'?dateStrLocal(nextMon):nextMon.toISOString().split('T')[0];
  const nextSunStr=typeof dateStrLocal==='function'?dateStrLocal(nextSun):nextSun.toISOString().split('T')[0];
  const nextWeekAssigned=sessions.filter(s=>s.date>=nextMonStr&&s.date<=nextSunStr).length;
  const lastWorkout=logged.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||''))[0];
  const lastHw=(typeof homeworkCompletions==='function'?homeworkCompletions(c.id,365):[]).slice().sort((a,b)=>String(b.doneAt||'').localeCompare(String(a.doneAt||'')))[0];
  const lastWorkoutTitle=lastWorkout?(typeof sessionTitle==='function'?sessionTitle(lastWorkout):(lastWorkout.type||'Trening')):(lastHw?(lastHw.title||'Zadanie domowe'):null);
  const lastWorkoutDays=lastWorkout?Math.floor((today-new Date(lastWorkout.date+'T12:00:00'))/86400000):(lastHw&&homeworkDoneYmd(lastHw)?Math.floor((today-new Date(homeworkDoneYmd(lastHw)+'T12:00:00'))/86400000):null);
  const lastWorkoutDate=lastWorkout?(lastWorkout.date||''):(lastHw&&typeof homeworkDoneYmd==='function'?homeworkDoneYmd(lastHw):'');
  const lastWorkoutFb=lastWorkout&&lastWorkout.feedback;

  const weightEntry=metricsOn?cpMetricLatest(c.id,'mg1','m1'):null;
  const weightVal=weightEntry?weightEntry.values.m1:(c.weight||null);
  const weightDelta=metricsOn?cpMetricDeltaPct(c.id,'mg1','m1'):null;
  const weightSeries=metricsOn?cpMetricSeries(c.id,'mg1','m1'):[];
  const sleepSeries=cpMetricSeries(c.id,'mg5','m2');
  const stepsEntry=metricsOn?cpMetricLatest(c.id,'mg6','m1'):null;
  const stepsDelta=metricsOn?cpMetricDeltaPct(c.id,'mg6','m1'):null;
  const hrEntry=metricsOn?(cpMetricLatest(c.id,'mg4','m1')||cpMetricLatest(c.id,'mg6','m3')):null;
  const hrGroup=hrEntry?hrEntry.groupId:'mg4';
  const hrKey=hrEntry&&hrEntry.values&&hrEntry.values.m1!=null?'m1':'m3';
  const hrDelta=metricsOn&&hrEntry?cpMetricDeltaPct(c.id,hrGroup,hrKey):null;
  const sleepEntry=cpMetricLatest(c.id,'mg5','m2');
  const weightSpark=weightSeries.length>=2?cpOvSparkSVG(weightSeries,'var(--accent)'):'';
  const stepsSpark=metricsOn&&stepsEntry?cpOvSparkSVG(cpMetricSeries(c.id,'mg6','m1'),'var(--blue)',true):'';
  const hrSpark=metricsOn&&hrEntry?cpOvSparkSVG(cpMetricSeries(c.id,hrGroup,hrKey),'var(--teal)'):'';
  const sleepSpark=sleepSeries.length>=CP_OV_SLEEP_MIN?cpOvSparkSVG(sleepSeries,'var(--blue)',true):'';

  const pulse=typeof cpClientPulseStatus==='function'?cpClientPulseStatus(c.id):{tone:'good',label:'',hint:''};
  const physique=photosOn&&typeof cpLatestPhysique==='function'?cpLatestPhysique(c.id):null;
  const garmin7=metricsOn&&typeof cpGarminWeekAvg==='function'?cpGarminWeekAvg(c.id):{n:0};
  const lastCheck=(((window.CHECKINS&&window.CHECKINS[c.id])||[]).filter(x=>x&&x.status==='filled').sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')))[0])||null;
  const checkScore=lastCheck&&typeof scoreCheckinAnswers==='function'?scoreCheckinAnswers(lastCheck.answers):(lastCheck&&lastCheck.score)||null;
  const metricCard=(title,value,unit,delta,empty,spark)=>{
    const has=value!=null&&value!==''&&value!=='—';
    if(!has)return'';
    const dHtml=delta==null?'':`<div class="cp-ov-metric-delta" style="color:${delta<=0?'var(--teal)':'var(--orange)'};">${delta>0?'↑':'↓'} ${Math.abs(delta)}%</div>`;
    return `<div class="cp-ov-metric">
      <div class="cp-ov-metric-lbl">${title}</div>
      <div class="cp-ov-metric-val">${escHtml(String(value))}${unit?`<span class="cp-ov-metric-unit">${unit}</span>`:''}</div>
      ${dHtml}
      ${spark?`<div class="cp-ov-metric-spark">${spark}</div>`:''}
    </div>`;
  };
  const weightHtml=weightSeries.length>=2?metricCard('Waga',weightVal,'kg',weightDelta,'',weightSpark):'';
  const sleepHtml=sleepSeries.length>=CP_OV_SLEEP_MIN?metricCard('Sen',sleepEntry?sleepEntry.values.m2:null,'/10',null,'',sleepSpark):'';
  const hrHtml=metricCard('Tętno spocz.',hrEntry?(hrEntry.values.m1||hrEntry.values.m3):null,'bpm',hrDelta,'',hrSpark);
  const stepsHtml=metricCard('Kroki',stepsEntry?stepsEntry.values.m1:null,'',stepsDelta,'',stepsSpark);
  const metricsHtml=[weightHtml,hrHtml,stepsHtml].filter(Boolean).join(''); // sen → zakładka Pomiary/Postępy
  const hasPhysique=!!(photosOn&&physique&&(physique.front||physique.side||physique.back));
  const hasFeel=!!lastCheck;
  const hasGarmin=!!(garmin7&&garmin7.n);

  // Brak treningów jest już w „działaniach do wykonania” — nie powtarzamy pustej karty.
  const statusText=c.status==='active'?'Aktywny':c.status==='inactive'?'Nieaktywny':'Zarchiwizowany';
  const nologAct=(typeof cpOverviewStatusSteps==='function'?cpOverviewStatusSteps(c):[]).some(x=>x&&x.kind==='nolog');
  const trainHidden=nologAct&&!(logged&&logged.length)&&!lastHw;
  const railCard=(title,body,onclick)=>{
    const click=onclick?` class="cp-ov-rail-card clickable" role="button" tabindex="0" onclick="${onclick}" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();${onclick}}"`:` class="cp-ov-rail-card"`;
    return `<div${click}>
    <div class="cp-ov-rail-hd"><span>${title}</span></div>
    ${body}
  </div>`;
  };

  document.getElementById('cp-body').innerHTML=`
    ${cpOverviewAlertHTML(c)}
    ${cpOverviewBriefHTML(c)}
    <div class="cp-ov-status-stack">
      ${cpOverviewSituationHTML(c)}
      ${typeof cpOverviewStatusIsEarly==='function'&&cpOverviewStatusIsEarly(c)?'':cpOverviewCoopHTML(c)}
    </div>
    ${editing?cpClientDataEditHTML(c):''}

    ${(()=>{
      const acc=typeof clientHasPaidAccess==='function'?clientHasPaidAccess(c.id):{ok:true};
      if(acc.ok)return'';
      return `<div class="cp-pay-gate" style="background:rgba(230,0,0,0.1);border:1px solid rgba(230,0,0,0.35);border-radius:10px;padding:12px 14px;margin-bottom:16px;">
        <div style="font-size:12px;font-weight:700;margin-bottom:4px;">${escHtml(typeof clientPaidAccessLabel==='function'?clientPaidAccessLabel(acc):'Brak dostępu')}</div>
        <div style="font-size:12px;color:var(--text-secondary);margin-bottom:8px;">Kalendarz jest zablokowany. Live Start działa (Trial — bez zejścia sesji). Oznacz pakiet jako opłacony albo włącz Trial / Gość.</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn btn-ghost btn-sm" onclick="setClientAccessMode('${escHtml(c.id)}','trial')">Trial</button>
          <button type="button" class="btn btn-ghost btn-sm" onclick="setClientAccessMode('${escHtml(c.id)}','guest')">Gość</button>
          <button type="button" class="btn btn-ghost btn-sm" onclick="setCPTab('payments')">Pakiety →</button>
        </div>
      </div>`;
    })()}

    <div class="cp-ov-layout">
      <div class="cp-ov-main">
        ${plans.length?(()=>{
          const plan=typeof latestClientPlan==='function'?latestClientPlan(c.id):plans[plans.length-1];
          const planTitle=typeof cpOverviewPlanTitle==='function'?cpOverviewPlanTitle(plan,c):((plan&&plan.name)||'Plan');
          const days=(plan&&plan.days)||[];
          return `<div class="cp-ov-card" id="cp-ov-card-plan" style="cursor:pointer;" onclick="setCPTab('plan')">
          <div class="cp-ov-card-hd">
            <div class="cp-ov-card-title">Aktywny plan tygodnia</div>
          </div>
          <div style="font-size:15px;font-weight:700;margin-bottom:4px;">${escHtml(planTitle)}</div>
          <div class="cp-ov-stat-sub" style="margin-bottom:10px;">${escHtml(plan.method||'—')} · ${plan.duration||'?'} tyg. · ${days.filter(d=>d&&!d.rest).length} dni/tydzień</div>
          <div class="cp-ov-week">
            ${days.slice(0,7).map((d,i)=>{
              const parsed=typeof cpOverviewParsePlanDay==='function'?cpOverviewParsePlanDay(d,i):{name:d.muscles||d.name||d.day||'Trening',priority:'',weekdayLabel:'',rest:!!d.rest,muscles:d.muscles||''};
              const st=typeof cpOverviewPlanDayStatus==='function'?cpOverviewPlanDayStatus(c.id,d,i,parsed,null,plan.id):'Zaplanowany';
              const wd=parsed.weekdayLabel||'';
              const accent=parsed.rest?'':(typeof cpOverviewPlanDayAccent==='function'?cpOverviewPlanDayAccent(parsed):'');
              const stClass=st==='Dziś'?' is-today':st==='Wykonany'?' is-done':(st==='Niezapisany'||st==='Brak zapisu')?' is-nolog':st==='Opuszczony'?' is-skip':st==='Zaplanowany'?' is-todo':'';
              const stLabel=st==='Zaplanowany'?'Do wykonania':st==='Niezapisany'?'Brak zapisu':st;
              return `<div class="cp-ov-week-day${parsed.rest?' is-rest':''}${stClass}" data-cp-week-st="${escHtml(st)}">
              ${wd||st==='Dziś'?`<div class="cp-ov-week-top">${wd?`<span class="cp-ov-week-wd">${escHtml(wd)}</span>`:''}${st==='Dziś'?`<span class="cp-ov-week-today">Dzisiaj</span>`:''}</div>`:''}
              <div class="cp-ov-week-name">${escHtml(parsed.rest?'Odpoczynek':parsed.name||'Trening')}</div>${accent?`<div class="cp-ov-week-accent" title="${escHtml(accent)}">${escHtml(accent)}</div>`:''}
              ${parsed.rest||st==='Dziś'?'':`<div class="cp-ov-week-st">${escHtml(stLabel)}</div>`}
            </div>`;
            }).join('')}
          </div>
        </div>`;
        })():`
        <div class="cp-ov-card" id="cp-ov-card-plan" style="text-align:center;cursor:pointer;" onclick="setCPTab('plan')">
          <div class="cp-ov-card-title" style="margin-bottom:10px;">Aktywny plan</div>
          <div class="cp-ov-stat-sub">Brak planu</div>
          <div class="cp-ov-rail-hint" style="margin-top:8px;">Przejdź do zakładki Plan</div>
        </div>`}

        ${trainHidden?`<div id="cp-ov-card-train" hidden></div>`:`<div class="cp-ov-card" id="cp-ov-card-train">
          <div class="cp-ov-card-hd">
            <div class="cp-ov-card-title">Ostatnie treningi</div>
            <button type="button" class="btn btn-ghost btn-sm" onclick="setCPTab('training')">Wszystkie →</button>
          </div>
          ${(()=>{
            const hist=(logged||[]).slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))).slice(0,4);
            if(!hist.length&&!lastHw){
              return `<div class="cp-ov-empty-wo" data-cp-empty-wo="1">
                <div>Brak zapisanych treningów</div>
                <button type="button" class="btn btn-ghost btn-sm" onclick="event.stopPropagation();typeof openAddSessionFromCP==='function'&&openAddSessionFromCP('${c.id}')">Dodaj trening</button>
              </div>`;
            }
            const fmt=typeof cpOverviewDateLabel==='function'?cpOverviewDateLabel:(d=>d);
            return `<ul class="cp-ov-hist">${hist.map(s=>{
              const title=typeof sessionTitle==='function'?sessionTitle(s):(s.type||'Trening');
              const loads=typeof cpBriefTopLoads==='function'?cpBriefTopLoads(s):[];
              const loadTxt=loads.slice(0,2).map(r=>(r.name?r.name+' ':'')+r.load).filter(Boolean).join(', ');
              return `<li class="cp-ov-hist-row" onclick="setCPTab('training')">
                <div class="cp-ov-hist-title">${escHtml(title)}</div>
                <div class="cp-ov-hist-meta">${escHtml(fmt(s.date||''))}${loadTxt?' · '+escHtml(loadTxt):''}${(()=>{const fl=typeof sessionFlagsText==='function'?sessionFlagsText(s):'';return fl?' · <b class="cp-ov-hist-flag">'+escHtml(fl)+'</b>':'';})()}</div>
              </li>`;
            }).join('')}${!hist.length&&lastHw?`<li class="cp-ov-hist-row" onclick="setCPTab('training')"><div class="cp-ov-hist-title">${escHtml(lastWorkoutTitle||'Zadanie domowe')}</div><div class="cp-ov-hist-meta">${escHtml(fmt(lastWorkoutDate||''))}</div></li>`:''}</ul>`;
          })()}
          ${typeof cpOverviewHasApp==='function'&&cpOverviewHasApp(c)&&(logged&&logged.length)&&pulse.tone!=='good'?`<div style="margin-top:10px;position:relative;z-index:1;"><button type="button" class="btn btn-ghost btn-sm" onclick="event.stopPropagation();cpRemindClient('${c.id}','workout')">Przypomnij o treningu</button></div>`:''}
        </div>`}

        ${metricsOn&&metricsHtml?`<div class="cp-ov-card" id="cp-ov-card-metrics" style="cursor:pointer;" onclick="setCPTab('metrics')">
          <div class="cp-ov-card-hd">
            <div class="cp-ov-card-title">Pomiary ciała</div>
            <span style="font-size:12px;color:var(--text-secondary);">Pomiary →</span>
          </div>
          <div class="cp-ov-metrics-grid" onclick="event.stopPropagation()">${metricsHtml}</div>
          <div style="margin-top:10px;display:flex;gap:6px;flex-wrap:wrap;" onclick="event.stopPropagation()">
            <button type="button" class="btn btn-ghost btn-sm" onclick="setCPTab('metrics')">Aktualizuj pomiary</button>
          </div>
        </div>`:`<div id="cp-ov-card-metrics" hidden></div>`}

        ${hasPhysique?`<div class="cp-ov-card" style="cursor:pointer;" onclick="setCPTab('photos')">
          <div class="cp-ov-card-hd">
            <div class="cp-ov-card-title">Aktualna sylwetka</div>
            <span style="font-size:12px;color:var(--text-secondary);">${escHtml(String(physique.weight||weightVal||''))}${physique.weight||weightVal?' kg':''}</span>
          </div>
          <div class="cp-ov-physique">
            ${[['front','Przód'],['side','Bok'],['back','Tył']].map(([k,lab])=>{
              const src=physique[k];
              return `<figure class="cp-ov-physique-cell">${src?`<img src="${escHtml(src)}" alt="${lab}">`:`<span>📷</span>`}<figcaption>${lab}</figcaption></figure>`;
            }).join('')}
          </div>
          <div class="cp-ov-rail-hint">${escHtml(typeof cpOverviewDateLabel==='function'?cpOverviewDateLabel(physique.date):physique.date||'')} · waga ${escHtml(String(physique.weight||weightVal||'—'))}${weightVal?' kg':''}</div>
        </div>`:''}

        ${hasFeel||hasGarmin?`<div class="cp-ov-card" id="cp-ov-card-feel">
          <div class="cp-ov-card-hd">
            <div class="cp-ov-card-title">${hasFeel?'Samopoczucie (check-in)':'Garmin'}</div>
            <button type="button" class="btn btn-ghost btn-sm" onclick="setCPTab('progress')">Postępy →</button>
          </div>
          <div class="cp-ov-feel-grid">
            ${hasFeel?`<div>
              <div class="cp-ov-metric-lbl">Ostatni raport</div>
              <div class="cp-ov-metric-val">${checkScore!=null?escHtml(String(checkScore)):'—'}${checkScore!=null?'<span class="cp-ov-metric-unit">/100</span>':''}</div>
              <div class="cp-ov-stat-sub">${escHtml(typeof cpOverviewDateLabel==='function'?cpOverviewDateLabel(lastCheck.date):String(lastCheck.date||'').slice(0,10))}</div>
            </div>`:''}
            ${hasGarmin?`<div>
              <div class="cp-ov-metric-lbl">Garmin · 7 dni</div>
              <div class="cp-ov-garmin-avgs">
                <span>Kroki <b>${garmin7.steps!=null?escHtml(String(garmin7.steps)):'—'}</b></span>
                <span>HR <b>${garmin7.hr!=null?escHtml(String(garmin7.hr))+' bpm':'—'}</b></span>
                <span>kcal <b>${garmin7.kcal!=null?escHtml(String(garmin7.kcal)):'—'}</b></span>
              </div>
              <div class="cp-ov-stat-sub">${garmin7.n} dni z importu CSV</div>
            </div>`:''}
          </div>
        </div>`:`<div id="cp-ov-card-feel" hidden></div>`}
      </div>

      <aside class="cp-ov-rail">
        <details class="cp-ov-rail-fold" data-cp-rail="1"${cpOverviewRailOpen()?' open':''} ontoggle="cpOverviewRailToggle(this)">
        <summary class="cp-ov-rail-sum"><span>Profil i notatka</span><span class="cp-ov-rail-sum-meta">${escHtml(statusText)}${notes.length?' · '+notes.length+' '+(notes.length===1?'notatka':'notatki'):''}</span><span class="cp-ov-acts-chev" aria-hidden="true">›</span></summary>
        <div class="cp-ov-rail-body">
        ${railCard('Profil',
          `<div class="cp-ov-profile-rows cp-ov-profile-compact">
            <div class="cp-ov-profile-email" title="${escHtml(c.email||'')}"><span>✉</span><b class="cp-ov-email">${escHtml(c.email||'brak e-maila')}</b></div>
            ${c.phone?`<div><span>Telefon</span><b>${escHtml(c.phone)}</b></div>`:''}
            <div><span>Status</span><b class="cp-ov-status-pill is-${escHtml(c.status||'archived')}">${escHtml(statusText)}</b></div>
            ${(()=>{const cap=typeof cpOverviewPackageCaption==='function'?cpOverviewPackageCaption(c):'';if(!cap)return'';const n=cap.replace(/^Pakiet:\s*/,'');return `<div data-cp-pkg="1"><span>Pakiet</span><b>${escHtml(n)}</b></div>`;})()}
          </div>`,
          `startCPEdit('${c.id}')`)}

        ${injuries?railCard('Ograniczenia / kontuzje',
          `<div style="font-size:13px;line-height:1.5;color:var(--text);">${escHtml(injuries)}</div>
           <div class="cp-ov-rail-hint">Kontuzje z ankiety — kliknij, aby otworzyć dane</div>`,
          `startCPEdit('${c.id}')`):''}

        ${railCard('Notatka',
          (notes.length?notes.slice(0,1).map(n=>`<div class="cip-note" style="margin-bottom:8px;"><div>${escHtml(n.text)}</div><div class="cip-note-date">${escHtml(typeof cpOverviewDateLabel==='function'?cpOverviewDateLabel(n.date||n.createdAt):n.date||'')}</div></div>`).join(''):'<div class="cp-ov-stat-sub" style="margin-bottom:8px;">Widoczna tylko dla Ciebie</div>')+
          `<div id="note-input-${c.id}" class="cp-ov-note-box">
            <textarea id="note-text-${c.id}" class="cp-ov-note-input" rows="2" placeholder="Dodaj notatkę…"></textarea>
            <button type="button" class="btn btn-ghost btn-sm" onclick="event.stopPropagation();saveClientNote('${c.id}')">Zapisz</button>
          </div>`)}

        ${cpOverviewMissingHTML(c)}
        </div>
        </details>
      </aside>
    </div>`;
  mountCPEditDraft();
}

function cpOverviewRailOpen(){
  let v=null;
  try{v=sessionStorage.getItem('pl_cp_rail_open');}catch(e){v=null;}
  if(v==='1')return true;
  if(v==='0')return false;
  return typeof window!=='undefined'&&window.innerWidth>=1100;
}
function cpOverviewRailToggle(el){
  try{sessionStorage.setItem('pl_cp_rail_open',el&&el.open?'1':'0');}catch(e){}
}
function cpOverviewSyncHeader(tab){
  // Na Przeglądzie dominuje „Otwórz trening” / „Ułóż plan” — nagłówkowy „Trening Live” staje się drugorzędny.
  const d=typeof document!=='undefined'?document.getElementById('cp-drawer'):null;
  if(d)d.setAttribute('data-cp-tab',String(tab||''));
}
window.cpOverviewRailOpen=cpOverviewRailOpen;
window.cpOverviewRailToggle=cpOverviewRailToggle;
window.cpOverviewSyncHeader=cpOverviewSyncHeader;

function renderCPPlan(c){
  const plans=PL.filter(p=>p.clientId===c.id);
  const activePlan=typeof latestClientPlan==='function'?latestClientPlan(c.id):plans.slice(-1)[0]||null;
  const activeId=activePlan?activePlan.id:null;
  const showCreate=!plans.length;
  const hasFiteboCont=plans.some(p=>p&&p.source==='fitebo-continue');
  const hasFiteboSrc=plans.some(p=>p&&p.source!=='fitebo-continue'&&(p.source==='fitebo'||p.fromFitebo))
    ||(typeof clientHasFiteboWorkouts==='function'&&clientHasFiteboWorkouts(c.id));
  const showContinueFitebo=showCreate||hasFiteboSrc||hasFiteboCont;
  const startW=Math.max(1,Math.min(8,parseInt(window.cpFiteboStartWeek,10)||3));
  document.getElementById('cp-body').innerHTML=`
    <div class="cp-view-intro">
      <div>
        <div class="cp-section-title" style="margin:0;">PLAN TRENINGOWY</div>
        <div class="cp-view-sub">Harmonogram i zawartość planu. Rozwiń wybrany dzień, aby zobaczyć ćwiczenia.</div>
      </div>
      <span class="cp-view-count">${plans.length} ${plans.length===1?'plan':'plany'}</span>
    </div>
    <div style="display:flex;align-items:flex-start;justify-content:flex-end;margin-bottom:14px;gap:10px;flex-wrap:wrap;">
      ${showCreate||showContinueFitebo?`<div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;align-items:center;">
        ${showCreate?`<button class="btn btn-ghost btn-sm" onclick="cpAssignTemplate('${c.id}')">📋 Przypisz szablon</button>
        <button class="btn btn-ghost btn-sm" onclick="openManualPlanPicker('${c.id}')">✏ Stwórz własny plan</button>`:''}
        ${showContinueFitebo?`<div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px;">
          <button class="btn btn-ghost btn-sm" onclick="cpContinueFiteboPlan('${c.id}')">${hasFiteboCont?'🔁 Przebuduj kontynuację Fitebo':'🔁 Kontynuuj plan z Fitebo'}</button>
          <div style="display:flex;gap:3px;flex-wrap:wrap;justify-content:flex-end;align-items:center;">
            <span style="font-size:10px;color:var(--muted);">Start od tyg.</span>
            ${[1,2,3,4,5,6,7,8].map(w=>`<button type="button" class="btn btn-ghost btn-sm" onclick="cpSetFiteboStartWeek('${c.id}',${w})" style="padding:2px 7px;border-color:${startW===w?'var(--accent)':'var(--border)'};color:${startW===w?'var(--accent)':'var(--muted)'};">${w}</button>`).join('')}
          </div>
          <div style="font-size:10px;color:var(--muted);max-width:280px;text-align:right;line-height:1.35;">Tyg. 1–2: 12 powt. (Fitebo). Tyg. 3+: 8 powt. — teraz jesteście na 3.</div>
        </div>`:''}
        ${showCreate?`<button class="btn btn-primary btn-sm" onclick="goTo('aiplangen');document.getElementById('apl-client').value='${c.id}';aplFillFromClient();closeClientProfile()">Nowy plan (AI)</button><button class="btn btn-ghost btn-sm" onclick="closeClientProfile();openClientPlan('${c.id}')">Plan klienta</button>`:''}
      </div>`:''}
    </div>
    ${!plans.length?`<div style="font-size:11px;color:var(--muted);line-height:1.45;margin-bottom:12px;padding:10px 12px;background:var(--s3);border:1px solid var(--border);border-radius:8px;">Wybierz szablon, kreator, Fitebo albo generator AI — potem plan pojawi się tutaj.</div>`:''}
    ${!plans.length
      ?`<div style="text-align:center;padding:40px;color:var(--muted);">
          <div style="font-size:32px;margin-bottom:10px;opacity:0.3;">📋</div>
          <div>Brak planów treningowych</div>
          <div style="font-size:12px;max-width:380px;margin:10px auto 0;line-height:1.5;">Import z Fitebo zapisuje Twoje ćwiczenia. <strong>Kontynuuj plan z Fitebo</strong> kopiuje je 1:1 i rozpisuje 8 tyg. hipertrofii: tyg. 1–2 to 12 powt. (już zrobione), od tyg. 3 schodzicie na 8.</div>
        </div>`
      :plans.map((p,pi)=>`
        <div style="background:var(--s2);border:1px solid var(--border);border-radius:12px;padding:16px;margin-bottom:12px;animation:fadeUp 0.15s ease ${pi*0.05}s both;">
          <div style="display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:10px;">
            <div>
              <div style="font-size:17px;font-weight:700;">${p.name}</div>
              <div style="font-size:13px;color:var(--muted);margin-top:3px;">${p.method||'—'} · ${p.duration||'?'} tyg. · ${(p.days||[]).length} dni</div>
            </div>
            <div style="display:flex;gap:5px;align-items:center;">
              ${p.id===activeId?`<span class="pill pill-teal" style="font-size:9px;">AKTYWNY</span>`:''}
              <span class="pill pill-green" style="font-size:11px;">${p.method||'—'}</span>
              <button onclick="delPlanFromProfile('${p.id}','${c.id}')" style="background:none;border:none;color:var(--muted2);font-size:16px;cursor:pointer;line-height:1;" title="Usuń plan">×</button>
            </div>
          </div>
          ${(p.weekKeys||[]).length>1?`<div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:10px;">${(p.weekKeys||[]).map((wk,wi)=>{
            const on=wk===(p.currentWeek||p.weekKeys[0]);
            const ph=(p.phases&&p.phases[wk])||('Tyg '+(wi+1));
            return `<button type="button" class="btn btn-ghost btn-sm" onclick="event.stopPropagation();cpSetPlanWeek('${p.id}',${wi},'${c.id}')" style="border-color:${on?'var(--accent)':'var(--border)'};color:${on?'var(--accent)':'var(--muted)'};">${wi+1}. ${typeof escHtml==='function'?escHtml(ph):ph}</button>`;
          }).join('')}</div>`:''}
          <!-- dni treningowe -->
          <div class="cp-plan-days">
            ${(p.days||[]).map((d,di)=>{
              const wk=p.currentWeek||(p.weekKeys&&p.weekKeys[0]);
              const exs=d.exercises||[];
              return `
              <details class="cp-plan-day-tile${d.rest?' is-rest':''}"${!d.rest&&di===0?' open':''}>
                <summary class="cp-plan-day-summary">
                  <span style="font-size:12px;font-family:'DM Mono',monospace;color:${d.rest?'var(--muted)':'var(--accent)'};font-weight:700;min-width:32px;">${d.day||d.dayName||'—'}</span>
                  <span style="font-size:14px;font-weight:600;color:${d.rest?'var(--muted)':'var(--text)'};">${d.rest?'Odpoczynek':(d.muscles||d.name||d.focus||'Trening')}</span>
                  ${!d.rest?`<span class="cp-plan-day-count">${exs.length} ćw.</span>`:''}
                </summary>
                ${!d.rest&&exs.length?`<div class="cp-plan-day-ex">
                  ${exs.map(e=>{
                    const v=typeof cpExWeekView==='function'?cpExWeekView(e,wk):{name:(e&&e.name)||e,sets:e&&e.sets,reps:e.reps,kg:e&&e.kg};
                    const meta=[v.sets&&v.reps?(v.sets+'×'+v.reps):'',v.kg?v.kg+' kg':''].filter(Boolean).join(' · ');
                    return `<div class="cp-plan-day-ex-row"><span>${typeof escHtml==='function'?escHtml(v.name||''):v.name}</span><span style="color:var(--muted);font-family:'DM Mono',monospace;white-space:nowrap;">${typeof escHtml==='function'?escHtml(meta):meta}</span></div>`;
                  }).join('')}
                </div>`:''}
              </details>`;
            }).join('')}
          </div>
          <div style="margin-top:10px;display:flex;gap:6px;">
            <button type="button" class="btn btn-ghost btn-sm" style="flex:1;" onclick="liveSelectPlanForClient('${p.id}','${c.id}')">▶ Trenuj teraz</button>
            <button type="button" class="btn btn-ghost btn-sm" style="flex:1;" onclick="editPlanFromProfile('${p.id}','${c.id}')">✏ Edytuj</button>
            <button type="button" class="btn btn-ghost btn-sm" style="flex:1;" onclick="exportSavedPlanPDF('${p.id}')">📄 PDF</button>
          </div>
        </div>`).join('')}`;
}

async function delPlanFromProfile(planId,clientId){
  if(!confirm('Usunąć plan?'))return;
  window.PL=PL.filter(p=>p.id!==planId);
  const list=window.SE||[];
  for(let i=list.length-1;i>=0;i--){
    const s=list[i];
    if(s&&s.planId===planId&&s.source==='planned'){
      const id=s.id;
      list.splice(i,1);
      if(window._db&&typeof window._del==='function'&&typeof window._doc==='function'){
        try{window._del(window._doc(window._db,'sessions',id));}catch(e){}
      }
    }
  }
  if(window._db){try{await window._del(window._doc(window._db,'plans',planId));}catch(e){console.warn('Firebase:',e);}}
  const c=CL.find(x=>x.id===clientId);
  if(c)renderCPPlan(c);
  notify('✓ Plan usunięty');
}

function cpAssignTemplate(clientId){
  const c=CL.find(x=>x.id===clientId);if(!c)return;
  // otwórz szablony i ustaw klienta
  closeClientProfile();
  goTo('templates');
  setTimeout(()=>{
    // pre-select klienta w panelu szablonów
    const sel=document.getElementById('tpl-assign-client');
    if(sel)sel.value=clientId;
    notify('Wybierz szablon i kliknij "Przypisz plan klientowi" dla '+c.name);
  },300);
}

function liveSelectPlanForClient(planId,clientId){
  const cid=clientId||(typeof cpClientId!=='undefined'?cpClientId:'');
  if(!planId)return;
  const c=(typeof CL!=='undefined'?CL:[]).find(x=>x&&x.id===cid);
  let pid=planId;
  const picked=(window.PL||[]).find(p=>p&&p.id===planId);
  if(cid&&picked&&picked.source!=='fitebo-continue'&&(picked.source==='fitebo'||picked.fromFitebo)){
    const cont=(window.PL||[]).find(p=>p&&p.clientId===cid&&p.source==='fitebo-continue');
    if(cont)pid=cont.id;
  }
  if(cid&&typeof liveSetPendingClient==='function'){
    liveSetPendingClient(cid,{clientName:c?c.name:'',planId:pid});
  }
  closeClientProfile();
  goTo('live');
}

function renderCPMetrics(c){
  const groups=allMetricGroups();
  const entries=METRIC_ENTRIES.filter(e=>e.clientId===c.id);
  const activeGid=window._cpMetricGroup||(groups.find(g=>entries.some(e=>e.groupId===g.id))||groups[0]||{}).id||'mg1';
  window._cpMetricGroup=activeGid;
  const activeGroup=groups.find(g=>g.id===activeGid)||groups[0];
  const geAll=entries.filter(e=>e.groupId===activeGid).sort((a,b)=>b.date.localeCompare(a.date));
  const last=geAll[0];const prev=geAll[1];
  document.getElementById('cp-body').innerHTML=`
    <div class="cp-metrics-head">
      <div>
        <div class="cp-section-title" style="margin:0;">POMIARY CIAŁA I ZDROWIA</div>
        <div class="cp-view-sub">Jedyne miejsce do dodawania, edycji i przeglądania historii pomiarów.</div>
      </div>
      <div class="cp-metrics-groups">
        ${groups.map(g=>{
          const n=entries.filter(e=>e.groupId===g.id).length;
          const on=g.id===activeGid;
          return `<button type="button" class="cp-metrics-chip${on?' active':''}" onclick="setCPMetricGroup('${c.id}','${g.id}')">
            ${g.icon} ${g.name}${n?` <span>${n}</span>`:''}
          </button>`;
        }).join('')}
      </div>
      <div class="cp-metrics-actions">
        <button type="button" class="btn btn-primary btn-sm" onclick="openMetricEntryForClient('${c.id}','${activeGid}')">+ Dodaj pomiar</button>
        <button type="button" class="btn btn-ghost btn-sm" onclick="typeof openClientBaselineModal==='function'&&openClientBaselineModal('${c.id}')">Pomiary początkowe</button>
        <button type="button" class="btn btn-ghost btn-sm" onclick="setCPTab('progress')">📈 Postępy</button>
      </div>
    </div>

    <div class="cp-metrics-layout">
      <section class="cp-metrics-summary" aria-label="Ostatni pomiar">
    ${activeGroup&&last?`<div class="card-sm" style="margin-bottom:12px;">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px;">
        <span style="font-size:20px;">${activeGroup.icon}</span>
        <div>
          <div style="font-size:13px;font-weight:700;">${escHtml(activeGroup.name)} — ostatni</div>
          <div style="font-size:10px;color:var(--muted);font-family:'DM Mono',monospace;">${last?escHtml(last.date):'brak wpisów'}</div>
        </div>
        <div style="margin-left:auto;display:flex;gap:6px;">
          ${last?`<button type="button" class="btn btn-ghost btn-sm" onclick="editMetricEntry('${last.id}')">✎ Edytuj</button>`:''}

        </div>
      </div>
      ${last?`<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(100px,1fr));gap:6px;">
        ${activeGroup.metrics.map(m=>{
          const cv=last.values[m.id];const pv=prev?prev.values[m.id]:null;
          const diff=cv!=null&&pv!=null?(cv-pv).toFixed(1):null;
          const goodDown=typeof metricDeltaIsGoodDown==='function'?metricDeltaIsGoodDown(activeGroup.id,m):['mg1','mg2'].includes(activeGroup.id);
          const color=diff==null?'var(--muted)':parseFloat(diff)<0?(goodDown?'var(--teal)':'var(--red)'):parseFloat(diff)>0?(goodDown?'var(--red)':'var(--teal)'):'var(--muted)';
          return `<div style="background:var(--s3);border-radius:8px;padding:8px;text-align:center;">
            <div style="font-size:10px;color:var(--muted);margin-bottom:3px;">${escHtml(m.name)}</div>
            <div style="font-family:'Bebas Neue',sans-serif;font-size:20px;color:var(--text);">${cv!=null?cv:'—'}${m.unit?'<span style="font-size:10px;color:var(--muted);"> '+escHtml(m.unit)+'</span>':''}</div>
            ${diff!=null?`<div style="font-size:10px;color:${color};">${parseFloat(diff)>0?'+':''}${diff}</div>`:''}
          </div>`;
        }).join('')}
      </div>`:`<div style="font-size:12px;color:var(--muted);padding:8px 0;">${activeGroup.id==='mg2'?'Brak obwodów centymetrem — dodaj szyję, klatkę, talię, biodra, ramiona, uda i łydki.':''}</div>`}
    </div>`:''}
      </section>

      <section class="cp-metrics-history" aria-label="Historia pomiarów">
    <div>
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
        <div class="cp-section-title" style="margin:0;">HISTORIA — ${activeGroup?escHtml(activeGroup.name):''}</div>
        <span style="font-size:10px;color:var(--muted);font-family:'DM Mono',monospace;">${geAll.length} wpisów</span>
      </div>
      ${!geAll.length
        ?`<div style="text-align:center;padding:24px;color:var(--muted);font-size:12px;">Brak pomiarów w tej kategorii. Dodaj pierwszy przyciskiem „+ Dodaj pomiar” powyżej.</div>`
        :`<div style="display:flex;flex-direction:column;gap:6px;">
          ${geAll.map(e=>{
            const vals=(activeGroup.metrics||[]).map(m=>e.values[m.id]!=null?`<span style="font-size:11px;"><span style="color:var(--muted);">${escHtml(m.name)}:</span> <strong>${e.values[m.id]}</strong>${m.unit?' '+escHtml(m.unit):''}</span>`:'').filter(Boolean).join(' · ');
            return `<div style="background:var(--s2);border:1px solid var(--border);border-radius:10px;padding:10px 12px;display:flex;align-items:flex-start;gap:10px;">
              <div style="flex:1;min-width:0;">
                <div style="font-size:11px;font-family:'DM Mono',monospace;color:var(--muted);margin-bottom:4px;">${escHtml(e.date)}${e.source==='garmin'?' · ⌚ Garmin':''}</div>
                <div style="font-size:12px;line-height:1.5;">${vals||'—'}</div>
                ${e.notes?`<div style="font-size:10px;color:var(--muted);margin-top:4px;">${escHtml(e.notes)}</div>`:''}
              </div>
              <div style="display:flex;gap:4px;flex-shrink:0;">
                <button type="button" class="btn btn-ghost btn-sm" onclick="editMetricEntry('${e.id}')" title="Edytuj">✎</button>
                <button type="button" class="btn btn-ghost btn-sm" data-act="metric-delete" data-confirm="Usunąć ten pomiar?" data-entry-id="${escHtml(e.id)}" title="Usuń" style="color:var(--red);">×</button>
              </div>
            </div>`;
          }).join('')}
        </div>`}
    </div>
      </section>
    </div>
    <div class="cp-crosslink-note">
      Rekordy, tonaż i regularność treningów są w zakładce <button type="button" class="btn btn-ghost btn-sm" onclick="setCPTab('progress')">Postępy</button>
    </div>`;
}
function setCPMetricGroup(clientId,groupId){
  window._cpMetricGroup=groupId;
  const c=(window.CL||[]).find(x=>x.id===clientId);
  if(c)renderCPMetrics(c);
}
window.setCPMetricGroup=setCPMetricGroup;
window.renderCPMetrics=renderCPMetrics;

/** Tygodniowy tonaż / sesje / serie — wspólne dla Progress (trener) i portalu. */
function clientWeeklyVolumeStats(clientId,weeks){
  if(typeof capWeeklyVolume==='function')return capWeeklyVolume(clientId,weeks||8);
  const logged=typeof completedWorkouts==='function'?completedWorkouts(clientId):(window.SE||[]).filter(s=>s.clientId===clientId&&(s.source==='live'||s.source==='client'||(s.exercises||[]).length));
  const now=new Date();const buckets=[];
  const n=weeks||8;
  for(let i=n-1;i>=0;i--){
    const end=new Date(now);end.setDate(end.getDate()-i*7);
    const start=new Date(end);start.setDate(start.getDate()-6);
    const ds=start.toISOString().slice(0,10);const de=end.toISOString().slice(0,10);
    let vol=0,sessions=0,sets=0;
    logged.forEach(s=>{
      const d=s.date;if(!d||d<ds||d>de)return;
      sessions++;vol+=Number(s.volume)||0;
      sets+=typeof sessionSetsCount==='function'?sessionSetsCount(s):0;
    });
    buckets.push({l:'T'+(n-i),vol:Math.round(vol),sessions,sets});
  }
  return buckets;
}
window.clientWeeklyVolumeStats=clientWeeklyVolumeStats;

function cpSortedMetricEntries(entries){
  return(entries||[]).slice().sort((a,b)=>(a.date||'').localeCompare(b.date||''));
}
function cpMetricPoints(entries,key){
  return cpSortedMetricEntries(entries).map(e=>({d:e.date||'',v:parseFloat(e.values&&e.values[key])||0})).filter(p=>p.v>0);
}

function cpLineChartSVG(points,color,opts){
  const pts=(points||[]).filter(p=>p&&p.v>0);
  if(pts.length<2)return`<div style="font-size:11px;color:var(--muted);padding:24px 8px;text-align:center;">Potrzeba min. 2 pomiarów do wykresu</div>`;
  const W=(opts&&opts.w)||480;const H=(opts&&opts.h)||130;
  const pad={l:42,r:14,t:14,b:26};
  const iW=W-pad.l-pad.r;const iH=H-pad.t-pad.b;
  const minV=Math.min(...pts.map(p=>p.v))*0.98;
  const maxV=Math.max(...pts.map(p=>p.v))*1.02;
  const range=maxV-minV||1;
  const col=color||'var(--accent)';
  const uid='cp'+String(col).replace(/[^a-z0-9]/gi,'')+pts.length;
  const xs=pts.map((_,i)=>pad.l+(i/(pts.length-1||1))*iW);
  const ys=pts.map(p=>pad.t+iH-(((p.v-minV)/range)*iH));
  const path='M'+xs.map((x,i)=>x+','+ys[i]).join('L');
  const area=path+' L'+xs[xs.length-1]+','+(pad.t+iH)+' L'+xs[0]+','+(pad.t+iH)+' Z';
  const unit=(opts&&opts.unit)||'';
  const yLabels=[minV,minV+range*0.5,maxV].map(v=>`<text x="${pad.l-6}" y="${pad.t+iH-(((v-minV)/range)*iH)+4}" font-size="9" fill="var(--muted)" text-anchor="end">${v.toFixed(1)}</text>`).join('');
  const xStep=Math.max(1,Math.floor(pts.length/4));
  const xLabels=pts.map((p,i)=>(i===0||i===pts.length-1||i%xStep===0)?`<text x="${xs[i]}" y="${H-6}" font-size="8" fill="var(--muted)" text-anchor="middle">${escHtml(String(p.d||'').slice(5))}</text>`:'').join('');
  const dots=xs.map((x,i)=>`<circle cx="${x}" cy="${ys[i]}" r="4" fill="${col}" stroke="var(--bg)" stroke-width="1.5"><title>${escHtml(String(pts[i].d||''))}: ${pts[i].v}${unit?' '+unit:''}</title></circle>`).join('');
  return`<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" class="cp-chart-svg" style="width:100%;display:block;">
    <defs><linearGradient id="${uid}" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="${col}" stop-opacity="0.28"/><stop offset="100%" stop-color="${col}" stop-opacity="0.02"/></linearGradient></defs>
    <line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${pad.t+iH}" stroke="var(--border)" stroke-width="1"/>
    <line x1="${pad.l}" y1="${pad.t+iH}" x2="${pad.l+iW}" y2="${pad.t+iH}" stroke="var(--border)" stroke-width="1"/>
    ${yLabels}${xLabels}
    <path d="${area}" fill="url(#${uid})"/>
    <path d="${path}" fill="none" stroke="${col}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    ${dots}
  </svg>`;
}

function cpNormalizedTrendChart(series,opts){
  const norm=(series||[]).map(s=>{
    const pts=(s.points||[]).filter(p=>p.v>0);
    if(pts.length<2)return null;
    const base=pts[0].v||1;
    return{label:s.label,color:s.color,points:pts.map(p=>({d:p.d,v:Math.round(((p.v-base)/base)*1000)/10}))};
  }).filter(Boolean);
  if(!norm.length)return'';
  const W=(opts&&opts.w)||480;const H=(opts&&opts.h)||100;
  const pad={l:42,r:14,t:14,b:26};
  const iW=W-pad.l-pad.r;const iH=H-pad.t-pad.b;
  const allPts=norm.flatMap(s=>s.points);
  const minV=Math.min(...allPts.map(p=>p.v),-5);
  const maxV=Math.max(...allPts.map(p=>p.v),5);
  const range=maxV-minV||1;
  const maxLen=Math.max(...norm.map(s=>s.points.length));
  let svg='';
  norm.forEach(s=>{
    const pts=s.points;
    const xs=pts.map((_,i)=>pad.l+(i/(maxLen-1||1))*iW);
    const ys=pts.map(p=>pad.t+iH-(((p.v-minV)/range)*iH));
    const path='M'+xs.map((x,i)=>x+','+ys[i]).join('L');
    svg+=`<path d="${path}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
  });
  const zeroY=pad.t+iH-(((0-minV)/range)*iH);
  const legend=norm.map(s=>`<span style="display:inline-flex;align-items:center;gap:5px;font-size:10px;color:var(--muted);margin-right:10px;"><span style="width:12px;height:2px;background:${s.color};"></span>${escHtml(s.label)}</span>`).join('');
  return`<div style="font-size:9px;color:var(--muted);margin-bottom:4px;">Zmiana % od pierwszego pomiaru</div>
  <svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" class="cp-chart-svg" style="width:100%;display:block;">
    <line x1="${pad.l}" y1="${zeroY}" x2="${pad.l+iW}" y2="${zeroY}" stroke="var(--border)" stroke-width="1" stroke-dasharray="4,3"/>
    ${svg}
  </svg><div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:6px;">${legend}</div>`;
}

function cpMultiLineChartSVG(series,opts){
  const valid=(series||[]).filter(s=>(s.points||[]).filter(p=>p.v>0).length>=2);
  if(!valid.length)return`<div style="font-size:11px;color:var(--muted);padding:24px 8px;text-align:center;">Potrzeba min. 2 pomiarów do wykresu</div>`;
  const W=(opts&&opts.w)||480;const H=(opts&&opts.h)||130;
  const pad={l:42,r:14,t:14,b:26};
  const iW=W-pad.l-pad.r;const iH=H-pad.t-pad.b;
  const allPts=valid.flatMap(s=>s.points.filter(p=>p.v>0));
  const minV=Math.min(...allPts.map(p=>p.v))*0.98;
  const maxV=Math.max(...allPts.map(p=>p.v))*1.02;
  const range=maxV-minV||1;
  const maxLen=Math.max(...valid.map(s=>s.points.filter(p=>p.v>0).length));
  let svg='';
  valid.forEach(s=>{
    const pts=s.points.filter(p=>p.v>0);
    const xs=pts.map((_,i)=>pad.l+(i/(maxLen-1||1))*iW);
    const ys=pts.map(p=>pad.t+iH-(((p.v-minV)/range)*iH));
    const path='M'+xs.map((x,i)=>x+','+ys[i]).join('L');
    svg+=`<path d="${path}" fill="none" stroke="${s.color}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" opacity="0.9"/>`;
    svg+=xs.map((x,i)=>`<circle cx="${x}" cy="${ys[i]}" r="3.5" fill="${s.color}" stroke="var(--bg)" stroke-width="1.5"><title>${escHtml(s.label)}: ${pts[i].v}</title></circle>`).join('');
  });
  const yLabels=[minV,minV+range*0.5,maxV].map(v=>`<text x="${pad.l-6}" y="${pad.t+iH-(((v-minV)/range)*iH)+4}" font-size="9" fill="var(--muted)" text-anchor="end">${v.toFixed(1)}</text>`).join('');
  const legend=valid.map(s=>`<span style="display:inline-flex;align-items:center;gap:5px;font-size:10px;color:var(--muted);margin-right:12px;"><span style="width:14px;height:2px;background:${s.color};border-radius:1px;"></span>${escHtml(s.label)}</span>`).join('');
  return`<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" class="cp-chart-svg" style="width:100%;display:block;">
    <line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${pad.t+iH}" stroke="var(--border)" stroke-width="1"/>
    <line x1="${pad.l}" y1="${pad.t+iH}" x2="${pad.l+iW}" y2="${pad.t+iH}" stroke="var(--border)" stroke-width="1"/>
    ${yLabels}${svg}
  </svg><div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:8px;">${legend}</div>`;
}

function cpWeeklyDualChart(weeks){
  const rows=weeks||[];
  if(!rows.length)return'';
  const maxVol=Math.max(...rows.map(w=>w.vol),1);
  const maxSess=Math.max(...rows.map(w=>w.sessions),1);
  const W=480,H=150,pad=28;
  const n=rows.length;
  const slot=(W-pad*2)/n;
  const bW=Math.max(6,Math.floor(slot*0.38));
  let bars='';
  rows.forEach((w,i)=>{
    const x=pad+i*slot+(slot-bW)/2;
    const vH=Math.round((w.vol/maxVol)*(H-pad-18));
    const sH=Math.round((w.sessions/maxSess)*(H-pad-18)*0.55);
    bars+=`<rect x="${x}" y="${H-pad-vH}" width="${bW}" height="${vH}" rx="4" fill="var(--accent)" opacity="${w.vol?0.88:0.15}"/>`;
    bars+=`<rect x="${x+bW+2}" y="${H-pad-sH}" width="${Math.max(4,bW-4)}" height="${sH}" rx="3" fill="var(--blue)" opacity="${w.sessions?0.85:0.15}"/>`;
    if(w.vol)bars+=`<text x="${x+bW/2}" y="${H-pad-vH-4}" text-anchor="middle" font-size="7" fill="var(--accent)" font-family="'DM Mono',monospace">${w.vol>=1000?Math.round(w.vol/100)/10+'k':w.vol}</text>`;
    bars+=`<text x="${x+slot/2}" y="${H-6}" text-anchor="middle" font-size="8" fill="var(--muted)">${escHtml(w.l)}</text>`;
  });
  return`<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" class="cp-chart-svg" style="width:100%;display:block;">${bars}</svg>
  <div style="display:flex;gap:14px;margin-top:6px;">
    <span style="display:inline-flex;align-items:center;gap:5px;font-size:10px;color:var(--muted);"><span style="width:12px;height:8px;border-radius:2px;background:var(--accent);"></span>Tonaż kg</span>
    <span style="display:inline-flex;align-items:center;gap:5px;font-size:10px;color:var(--muted);"><span style="width:12px;height:8px;border-radius:2px;background:var(--blue);"></span>Sesje</span>
  </div>`;
}

function cpRatingTrendChart(sessions){
  const rated=(sessions||[]).filter(s=>s.date&&Number(s.feedback)>=1&&Number(s.feedback)<=5)
    .sort((a,b)=>(a.date||'').localeCompare(b.date||'')).slice(-12);
  if(rated.length<2)return`<div style="font-size:11px;color:var(--muted);padding:24px 8px;text-align:center;">Brak ocen sesji</div>`;
  return cpLineChartSVG(rated.map(s=>({d:s.date,v:Number(s.feedback)})),'var(--teal)',{w:340,h:120,unit:'/5'});
}

function cpHorizontalBars(items){
  const rows=(items||[]).filter(i=>i.v>0);
  if(!rows.length)return`<div style="font-size:11px;color:var(--muted);padding:12px 0;">Brak danych</div>`;
  const max=Math.max(...rows.map(i=>i.v),1);
  return`<div style="display:flex;flex-direction:column;gap:8px;margin-top:4px;">
    ${rows.map(b=>`<div>
      <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:3px;">
        <span style="color:var(--muted);">${escHtml(b.label)}</span>
        <span style="color:${b.col||'var(--accent)'};font-weight:700;font-family:'DM Mono',monospace;">${b.v}${b.unit?` ${escHtml(b.unit)}`:''}</span>
      </div>
      <div style="height:8px;background:var(--s3);border-radius:99px;overflow:hidden;">
        <div style="height:100%;background:${b.col||'var(--accent)'};width:${Math.round(b.v/max*100)}%;border-radius:99px;transition:width .4s;"></div>
      </div>
    </div>`).join('')}
  </div>`;
}

function cpPrBarChart(prs){
  const rows=(prs||[]).slice(0,8).map(p=>{
    const est=typeof roundToPlate==='function'?roundToPlate(p.epley):Math.round(p.epley||0);
    return{label:p.name,v:est||0,col:'var(--accent)',unit:'kg 1RM'};
  }).filter(r=>r.v>0);
  if(!rows.length)return`<div style="font-size:12px;color:var(--muted);padding:8px 0;">Brak rekordów — pojawią się po zapisanych seriach.</div>`;
  return cpHorizontalBars(rows);
}

/** Adherencja treningowa: ukończone / zaplanowane w oknie dni. */
function cpClientAdherence(clientId,days){
  if(typeof clientAdherenceStats==='function')return clientAdherenceStats(clientId,days);
  const n=days==null?30:days;
  const sessions=(window.SE||[]).filter(s=>s&&s.clientId===clientId&&s.date);
  const today=new Date();today.setHours(12,0,0,0);
  const inPast=s=>{
    const d=new Date(s.date+'T12:00:00');
    if(isNaN(d))return false;
    const diff=(today-d)/86400000;
    return diff>=0&&diff<=n;
  };
  const assigned=sessions.filter(inPast);
  const logged=(typeof completedWorkouts==='function'?completedWorkouts(clientId,sessions):assigned.filter(s=>s.source==='client'||s.source==='live'||(s.exercises||[]).length)).filter(inPast);
  const pct=assigned.length?Math.round((logged.length/assigned.length)*100):(logged.length?100:0);
  return{assigned:assigned.length,logged:logged.length,pct:Math.min(100,pct)};
}
window.cpClientAdherence=cpClientAdherence;

function cpCheckinTrendPoints(clientId){
  const list=((window.CHECKINS&&window.CHECKINS[clientId])||[]).filter(x=>x&&x.status==='filled'&&x.answers);
  return list.slice().sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))).slice(-12)
    .map(x=>({d:x.date||'',v:typeof scoreCheckinAnswers==='function'?scoreCheckinAnswers(x.answers):(Number(x.score)||0)}))
    .filter(p=>p.v>0);
}
window.cpCheckinTrendPoints=cpCheckinTrendPoints;

/** Tygodniowa adherencja nawyków (% odhaczeń). */
function cpHabitAdherenceWeekly(clientId,weeks){
  const n=weeks||8;
  const habits=(window.TASKS||[]).filter(t=>t&&t.clientId===clientId&&typeof isHabit==='function'&&isHabit(t));
  const today=new Date();today.setHours(12,0,0,0);
  const out=[];
  for(let i=n-1;i>=0;i--){
    let due=0,done=0;
    for(let d=0;d<7;d++){
      const day=new Date(today);
      day.setDate(today.getDate()-(i*7+(6-d)));
      const ymd=day.getFullYear()+'-'+String(day.getMonth()+1).padStart(2,'0')+'-'+String(day.getDate()).padStart(2,'0');
      habits.forEach(h=>{due++;if(typeof habitDoneOn==='function'&&habitDoneOn(h,ymd))done++;});
    }
    out.push({l:'T'+(n-i),pct:due?Math.round((done/due)*100):0,done,due});
  }
  return out;
}
window.cpHabitAdherenceWeekly=cpHabitAdherenceWeekly;

function cpPctBarChart(rows,opts){
  const list=rows||[];
  if(!list.length)return`<div style="font-size:11px;color:var(--muted);padding:20px 8px;text-align:center;">Brak danych</div>`;
  const W=(opts&&opts.w)||480,H=(opts&&opts.h)||120,pad=28;
  const n=list.length;
  const slot=(W-pad*2)/n;
  const bW=Math.max(8,Math.floor(slot*0.55));
  const col=(opts&&opts.color)||'var(--teal)';
  let bars='';
  list.forEach((w,i)=>{
    const pct=Math.max(0,Math.min(100,Number(w.pct)||0));
    const x=pad+i*slot+(slot-bW)/2;
    const h=Math.round((pct/100)*(H-pad-16));
    bars+=`<rect x="${x}" y="${H-pad-h}" width="${bW}" height="${h}" rx="4" fill="${col}" opacity="${pct?0.9:0.2}"/>`;
    if(pct)bars+=`<text x="${x+bW/2}" y="${H-pad-h-4}" text-anchor="middle" font-size="8" fill="${col}" font-family="'DM Mono',monospace">${pct}%</text>`;
    bars+=`<text x="${x+slot/2}" y="${H-6}" text-anchor="middle" font-size="8" fill="var(--muted)">${escHtml(w.l||'')}</text>`;
  });
  return`<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" class="cp-chart-svg" style="width:100%;display:block;">${bars}</svg>`;
}
window.cpPctBarChart=cpPctBarChart;

function setCPProgressPanel(panel){
  const allowed=['all','train','checkin','habits'];
  const p=allowed.includes(panel)?panel:'all';
  window._cpProgressPanel=p;
  document.querySelectorAll('#cp-body [data-cp-panel]').forEach(el=>{
    const id=el.getAttribute('data-cp-panel');
    const belongs=allowed.includes(id)||id==='kpi';
    const hideOnSummary=p==='all'&&el.getAttribute('data-cp-summary-hide')==='empty';
    const show=belongs&&(p==='all'||id==='kpi'||id===p)&&!hideOnSummary;
    el.classList.toggle('cp-panel-hidden',!show);
  });
  document.querySelectorAll('#cp-body [data-cp-panel-chip]').forEach(btn=>{
    btn.classList.toggle('active',btn.getAttribute('data-cp-panel-chip')===p);
  });
}
window.setCPProgressPanel=setCPProgressPanel;

/** Etap 8: cienki caller 6D pack → 7A → 7B → 7C. Bez nowej prawdy; źródło = SE.
 *  Follow-up planId: brief używa aktywnego planu (opts.planId albo latestClientPlan).
 *  Domyślna 6C bez planId zostaje karierą — panel 6D nie jest nadpisywany.
 *  9A.1: caller przekazuje jawny target.repMax z planu; nie zgaduje AMRAP. */
function composeClientNextSessionBrief(clientId,opts){
  opts=opts||{};
  const cid=String(clientId||'');
  const recOpts=Object.assign({},opts);
  if(!('planId' in recOpts)&&typeof latestClientPlan==='function'){
    const p=latestClientPlan(cid);
    if(p&&p.id)recOpts.planId=p.id;
  }
  const prevStore=window._cpExerciseProgress;
  const pack=typeof rememberClientExerciseProgress==='function'
    ?rememberClientExerciseProgress(cid,recOpts)
    :{clientId:cid,items:[]};
  if(recOpts.planId)window._cpExerciseProgress=prevStore;
  if(recOpts.planId)progressSplitPackByPlanDay(cid,pack,recOpts);
  const aggregate=typeof aggregateClientProgress==='function'
    ?aggregateClientProgress(pack)
    :{trend:'ZA MAŁO DANYCH',confidence:'low'};
  const items=pack&&Array.isArray(pack.items)?pack.items:[];
  const recs=[];
  if(typeof recommendExerciseProgress==='function'){
    items.forEach(it=>{recs.push(recommendExerciseProgress(it,progressRecOptsForItem(it,recOpts)));});
    // Progress Strength AI: bezpieczniki (ból, samopoczucie, niepełny trening) i reguły trenera nad silnikiem 7B (progress-strength.js).
    if(typeof progressStrengthRecs==='function'){const out=progressStrengthRecs(cid,items,recs);recs.length=0;out.forEach(r=>recs.push(r));}
  }
  const brief=typeof composeNextSessionProgress==='function'
    ?composeNextSessionProgress({clientId:cid,recs:recs,aggregate:aggregate})
    :null;
  return{clientId:cid,pack:pack,aggregate:aggregate,recs:recs,brief:brief};
}
window.composeClientNextSessionBrief=composeClientNextSessionBrief;

function progressRepMaxFromPlanReps(repsRaw,parsed){
  if(parsed&&(parsed.amrap||(typeof isAmrapFlag==='function'&&isAmrapFlag(parsed.amrap))))return null;
  const s=String(repsRaw==null?'':repsRaw).trim();
  if(!s)return null;
  const lower=s.toLowerCase();
  if(/amrap|\bmax\b|\+|lub|upadek|failure|do\s*odmowy|∞/.test(lower))return null;
  if(typeof parseRepRange!=='function')return null;
  const range=parseRepRange(s);
  if(!range||!(range.hi>0)||!(range.lo>0))return null;
  return range.hi;
}
function progressPlanExMatchesItem(parsed,item){
  const eid=String(item&&item.exerciseId||'').trim();
  const pid=String(parsed&&parsed.exerciseId||'').trim();
  if(eid&&pid)return eid===pid;
  const ik=typeof exerciseNameKey==='function'?exerciseNameKey(item&&item.name):String(item&&item.name||'').toLowerCase();
  const pk=typeof exerciseNameKey==='function'?exerciseNameKey(parsed&&parsed.name):String(parsed&&parsed.name||'').toLowerCase();
  return !!(ik&&pk&&ik===pk);
}
function progressPlanForBrief(recOpts){
  const id=recOpts&&recOpts.planId;
  if(!id)return null;
  const list=(typeof window!=='undefined'&&window.PL)||[];
  return list.find(p=>p&&p.id===id)||null;
}
function progressTargetRepMaxForItem(item,recOpts){
  const plan=progressPlanForBrief(recOpts);
  if(!plan||!item)return null;
  const days=Array.isArray(plan.days)?plan.days:[];
  let use=days;
  if(recOpts&&recOpts.dayIdx!=null&&recOpts.dayIdx!==''){
    const d=days[recOpts.dayIdx];
    use=d?[d]:[];
  }
  const collect=list=>{
    const his=[];
    list.forEach(day=>{
      ((day&&day.exercises)||[]).forEach(raw=>{
        const parsed=typeof parsePlanExercise==='function'?parsePlanExercise(raw):raw;
        if(!parsed||!progressPlanExMatchesItem(parsed,item))return;
        const hi=progressRepMaxFromPlanReps(parsed.reps,parsed);
        if(hi!=null&&his.indexOf(hi)<0)his.push(hi);
      });
    });
    return his;
  };
  const his=collect(use);
  if(his.length===1)return his[0];
  if(his.length>1&&use===days){
    // To samo ćwiczenie w kilku dniach z różnymi zakresami: bierz dzień ostatniego treningu tego ćwiczenia.
    const di=progressLastSessionDayIdx(item,plan);
    if(di!=null&&days[di]){
      const own=collect([days[di]]);
      if(own.length===1)return own[0];
    }
  }
  return null;
}
function progressLastSessionDayIdx(item,plan){
  const snaps=item&&item.series&&Array.isArray(item.series.snapshots)?item.series.snapshots:[];
  const se=(typeof window!=='undefined'&&window.SE)||[];
  for(let i=snaps.length-1;i>=0;i--){
    const sid=snaps[i]&&snaps[i].sessionId;
    if(!sid)continue;
    const s=se.find(x=>x&&x.id===sid);
    if(!s||s.dayIdx==null||s.dayIdx==='')continue;
    if(s.planId&&plan&&plan.id&&String(s.planId)!==String(plan.id))continue;
    const n=Number(s.dayIdx);
    if(Number.isFinite(n))return n;
  }
  return null;
}
/** Ćwiczenie w kilku dniach planu z różnymi zakresami (np. przysiad 8-12 i 3-5):
 *  historia tylko z jednego dnia — wybranego w Live albo dnia ostatniego treningu — żeby nie mieszać ciężkiego z lekkim. */
function progressSplitPackByPlanDay(cid,pack,recOpts){
  const plan=progressPlanForBrief(recOpts);
  const items=pack&&Array.isArray(pack.items)?pack.items:null;
  if(!plan||!items||!items.length||typeof exerciseProgressClass!=='function')return pack;
  const days=Array.isArray(plan.days)?plan.days:[];
  let aliasRows=[];
  try{aliasRows=typeof listClientProgressExercises==='function'?listClientProgressExercises(cid,recOpts):[];}catch(e){aliasRows=[];}
  const se=(typeof window!=='undefined'&&window.SE)||[];
  pack.items=items.map(it=>{
    const dayIdxs=[],his=[];
    days.forEach((day,di)=>{
      ((day&&day.exercises)||[]).forEach(raw=>{
        const parsed=typeof parsePlanExercise==='function'?parsePlanExercise(raw):raw;
        if(!parsed||!progressPlanExMatchesItem(parsed,it))return;
        if(dayIdxs.indexOf(di)<0)dayIdxs.push(di);
        const hi=progressRepMaxFromPlanReps(parsed.reps,parsed);
        if(hi!=null&&his.indexOf(hi)<0)his.push(hi);
      });
    });
    if(dayIdxs.length<2||his.length<2)return it;
    let di=recOpts.dayIdx!=null&&recOpts.dayIdx!==''?Number(recOpts.dayIdx):progressLastSessionDayIdx(it,plan);
    if(di==null||!Number.isFinite(di)||dayIdxs.indexOf(di)<0)return it;
    const sessions=se.filter(s=>s&&String(s.planId||'')===String(plan.id)&&s.dayIdx!=null&&s.dayIdx!==''&&Number(s.dayIdx)===di);
    if(!sessions.length)return it;
    const row=aliasRows.find(r=>r&&((it.exerciseId&&r.exerciseId===it.exerciseId)||r.name===it.name));
    const one=exerciseProgressClass(cid,it.name,row&&row.aliases,Object.assign({},recOpts,{exerciseId:it.exerciseId,sessions:sessions}));
    if(!(one&&one.series&&Array.isArray(one.series.snapshots)&&one.series.snapshots.length))return it;
    one.planDayIdx=di;
    return one;
  });
  return pack;
}
function progressRecOptsForItem(item,recOpts){
  const hi=progressTargetRepMaxForItem(item,recOpts);
  if(hi==null)return undefined;
  return{target:{repMax:hi}};
}

function cpNextSessionLastLines(pack){
  const esc=typeof escHtml==='function'?escHtml:s=>String(s==null?'':s);
  const items=pack&&Array.isArray(pack.items)?pack.items:[];
  const lines=[];
  items.forEach(it=>{
    const snaps=it&&it.series&&Array.isArray(it.series.snapshots)?it.series.snapshots:[];
    const last=snaps.length?snaps[snaps.length-1]:null;
    const top=last&&last.topSet;
    if(!top||(top.kg==null&&top.reps==null))return;
    const kg=top.kg!=null?String(top.kg):'—';
    const reps=top.reps!=null?String(top.reps):'—';
    const rir=top.rir!=null?(' @'+top.rir):'';
    const date=last.date?(' · '+last.date):'';
    lines.push(`<div class="cp-ex-prog-row" data-ns-kind="last"><span class="cp-ex-prog-name">${esc(it.name||'Ćwiczenie')}</span><span>${esc(kg+' × '+reps+rir+date)}</span></div>`);
  });
  return lines;
}

function cpNextSessionBriefHtml(clientId){
  const built=typeof composeClientNextSessionBrief==='function'?composeClientNextSessionBrief(clientId):null;
  const brief=built&&built.brief;
  const esc=typeof escHtml==='function'?escHtml:s=>String(s==null?'':s);
  const posture=brief&&brief.posture?String(brief.posture):'ZA MAŁO DANYCH';
  const tone=posture==='ROZWIJAJ'?'good':(posture==='HAMUJ'?'bad':(posture==='ZA MAŁO DANYCH'?'muted':'flat'));
  const confFn=typeof progressClassConfidenceLabel==='function'?progressClassConfidenceLabel:c=>String(c||'');
  const conf=brief?confFn(brief.confidence):'';
  const reasons=brief&&Array.isArray(brief.reasons)?brief.reasons.filter(Boolean).map(r=>String(r).includes('7B')?'Zapisz serie z kolejnych treningów tego planu, aby otrzymać wskazówki progresji.':r):[];
  const rowHtml=(row,kind)=>{
    if(!row)return '';
    return `<div class="cp-ex-prog-row" data-ns-action="${esc(row.action||'')}" data-ns-kind="${esc(kind)}">
      <span class="cp-ex-prog-name">${esc(row.name||'Ćwiczenie')}</span>
      <span class="ex-prog-label is-flat" style="font-size:16px;">${esc(row.action||'')}</span>
    </div>`;
  };
  const nowRows=[].concat(
    (brief&&brief.change||[]).map(r=>rowHtml(r,'change')),
    (brief&&brief.hold||[]).map(r=>rowHtml(r,'hold')),
    (brief&&brief.watch||[]).map(r=>rowHtml(r,'watch'))
  ).join('');
  const lastLines=cpNextSessionLastLines(built&&built.pack);
  const trend=brief&&brief.aggregate&&brief.aggregate.trend?String(brief.aggregate.trend):'';
  return `<div data-cp-panel="train" class="stat-card cp-ns-brief-panel" data-ns-posture="${esc(posture)}" style="margin-bottom:14px;">
    <div class="stat-card-hdr">
      <div>
        <div class="stat-card-title">Następna sesja</div>
        <div class="stat-card-sub">Co ostatnio · co teraz</div>
      </div>
    </div>
    <div class="ex-prog-box" style="margin-bottom:10px;">
      <div class="ex-prog-kicker">Co teraz</div>
      <div class="ex-prog-label is-${tone}">${esc(posture)}</div>
      <div class="ex-prog-meta">${conf?`<div>Pewność: ${esc(conf)}</div>`:''}${trend?`<div>Trend: ${esc(trend)}</div>`:''}</div>
      ${reasons.length?`<ul class="ex-prog-reasons">${reasons.map(r=>`<li>${esc(r)}</li>`).join('')}</ul>`:''}
    </div>
    ${nowRows||'<div class="ex-prog-empty">Brak rekomendacji ćwiczeń.</div>'}
    <div class="ex-prog-kicker" style="margin-top:12px;">Co ostatnio</div>
    ${lastLines.length?lastLines.join(''):'<div class="ex-prog-empty">Brak zapisanych serii kg × powt.</div>'}
  </div>`;
}
window.cpNextSessionBriefHtml=cpNextSessionBriefHtml;

/* ETAP 5: progres per ćwiczenie + propozycja zmiany ciężaru w planie, zatwierdzana przez trenera. */
function cpProgNum(v){const n=parseFloat(String(v==null?'':v).replace(',','.'));return Number.isFinite(n)?n:null;}
function cpProgFmtKg(v){return v==null?'':String(Math.round(v*100)/100).replace('.',',')+' kg';}
function cpPlanExerciseRef(plan,name,exerciseId){
  const key=s=>typeof exerciseNameKey==='function'?exerciseNameKey(s):String(s||'').toLowerCase().trim();
  const want=key(name),eid=String(exerciseId||'').trim();
  const out=[];
  ((plan&&plan.days)||[]).forEach((d,di)=>((d&&d.exercises)||[]).forEach((e,ei)=>{
    const p=typeof parsePlanExercise==='function'?parsePlanExercise(e):e;
    if(!p)return;
    const pid=String(p.exerciseId||'').trim();
    if((eid&&pid&&eid===pid)||(!(eid&&pid)&&key(p.name)===want))out.push({di,ei,parsed:p,raw:e});
  }));
  return out;
}
window.cpPlanExerciseRef=cpPlanExerciseRef;
/** Ciężar, który trener faktycznie widzi w tym tygodniu planu (uwzględnia tygodniowe nadpisania w1/w2…). */
function cpPlanWeekIdx(clientId,plan){
  try{return typeof planPeriodWeekIndex==='function'?planPeriodWeekIndex(clientId,plan):0;}catch(e){return 0;}
}
function cpPlanEffectiveKg(raw,plan,weekIdx){
  if(raw&&typeof raw==='object'&&typeof exerciseForPlanWeek==='function'){
    const w=exerciseForPlanWeek(raw,plan,weekIdx);
    return cpProgNum(w&&w.kg);
  }
  const p=typeof parsePlanExercise==='function'?parsePlanExercise(raw):raw;
  return cpProgNum(p&&p.kg);
}
window.cpPlanEffectiveKg=cpPlanEffectiveKg;
/** Docelowy ciężar z decyzji (te same kroki co Live). null = brak zmiany ciężaru. */
function cpProgressTargetKg(rec,name){
  const f=rec&&rec.facts||{},last=Number.isFinite(f.lastKg)?f.lastKg:null;
  if(last==null||!rec)return null;
  const ex={name:name||rec.name||''};
  const step=typeof progressLoadStep==='function'?progressLoadStep(ex):2.5;
  const plate=v=>step===2.5&&typeof roundToPlate==='function'?cpProgNum(roundToPlate(v,2.5)):Math.round(v*10)/10;
  const levers=rec.levers||{};
  if(levers.load==='up'){const v=typeof addLoadStep==='function'?cpProgNum(addLoadStep(last,step,'kg')):null;return v!=null?v:last+step;}
  if(levers.load==='down')return last-step>0?plate(last-step):null;
  if(levers.load==='deload'){const v=step===2.5?plate(last*0.9):Math.round(last*0.9/step)*step;return v>0?v:null;}
  return null;
}
window.cpProgressTargetKg=cpProgressTargetKg;
function cpProgressDecisionsHtml(clientId){
  const esc=typeof escHtml==='function'?escHtml:s=>String(s==null?'':s);
  const built=typeof composeClientNextSessionBrief==='function'?composeClientNextSessionBrief(clientId):null;
  const recs=built&&Array.isArray(built.recs)?built.recs:[];
  if(!recs.length)return '';
  const plan=typeof latestClientPlan==='function'?latestClientPlan(clientId):null;
  const undo=window._cpPlanKgUndo||{};
  const labelTone={PROGRES:'good',STABILNIE:'flat',REGRES:'bad'};
  const rows=recs.map(rec=>{
    const name=rec.name||(rec.facts&&rec.facts.name)||'Ćwiczenie';
    const f=rec.facts||{};
    const hist=typeof exerciseLoadHistory==='function'?(exerciseLoadHistory(clientId,name,[],{limit:4,exerciseId:rec.exerciseId||'',planId:plan&&plan.id})||[]):[];
    const line=hist.slice().reverse().map(h=>{
      const work=(h.sets||[]).filter(s=>s&&(s.kg!==''||s.reps!==''));
      const kg=work.length?work[0].kg:'';
      const reps=work.map(s=>s.reps).filter(x=>x!==''&&x!=null).join(',');
      const rirs=work.map(s=>s.rir).filter(x=>x!==''&&x!=null);
      return (kg!==''?kg+'×':'')+reps+(rirs.length?' @'+rirs[rirs.length-1]:'');
    }).join(' → ');
    const det=typeof liveExSuggestDetail==='function'?liveExSuggestDetail(rec,{name}):{detail:'',why:''};
    const target=cpProgressTargetKg(rec,name);
    const view=typeof liveExSuggestView==='function'?liveExSuggestView(target!=null&&!Number.isFinite(rec.suggestKg)?Object.assign({},rec,{suggestKg:target}):rec):{label:rec.action||''};
    const refs=plan?cpPlanExerciseRef(plan,name,rec.exerciseId):[];
    const wIdx=plan?cpPlanWeekIdx(clientId,plan):0;
    const planKg=refs.length?cpPlanEffectiveKg(refs[0].raw,plan,wIdx):null;
    const pct=refs.some(r=>r.parsed.pct1rm);
    const ukey=(plan&&plan.id)+'|'+name;
    const u=undo[ukey];
    let act='';
    if(u)act=`<span class="cp-pd-done">Zmienione w planie: ${esc(cpProgFmtKg(u.from))} → ${esc(cpProgFmtKg(u.to))}</span> <button type="button" class="btn btn-ghost btn-sm" data-pd-undo="${esc(name)}" onclick="cpApplyPlanKg(this,true)" data-client="${esc(clientId)}" data-plan="${esc(plan.id)}" data-name="${esc(name)}" data-exid="${esc(rec.exerciseId||'')}" data-kg="${esc(u.from==null?'':String(u.from))}" data-expect="${esc(String(u.to))}">Cofnij</button>`;
    else if(plan&&refs.length&&!pct&&target!=null&&(planKg==null||Math.abs(planKg-target)>0.001))
      act=`<button type="button" class="btn btn-primary btn-sm" data-pd-apply="${esc(name)}" onclick="cpApplyPlanKg(this)" data-client="${esc(clientId)}" data-plan="${esc(plan.id)}" data-name="${esc(name)}" data-exid="${esc(rec.exerciseId||'')}" data-kg="${esc(String(target))}" data-expect="${esc(planKg==null?'':String(planKg))}">Ustaw w planie: ${esc(cpProgFmtKg(target))}</button>`;
    const tone=labelTone[f.label]||'muted';
    return `<div class="cp-pd-row" data-pd-ex="${esc(name)}" data-pd-action="${esc(rec.action||'')}">
      <div class="cp-pd-head"><span class="cp-pd-name">${esc(name)}</span><span class="ex-prog-label is-${tone}" style="font-size:12px;">${esc(f.label||'ZA MAŁO DANYCH')}</span></div>
      ${line?`<div class="cp-pd-hist" title="ostatnie treningi: kg × powtórzenia @RIR">${esc(line)}</div>`:''}
      <div class="cp-pd-sug"><b>${esc(view.label||'')}</b>${det.detail?' '+esc(det.detail):''}${planKg!=null?` <span class="cp-pd-plan">· w planie: ${esc(cpProgFmtKg(planKg))}</span>`:''}</div>
      ${det.why?`<div class="cp-pd-why">Dlaczego: ${esc(det.why)}</div>`:''}
      <div class="cp-pd-act" data-pd-status>${act}<span class="cp-pd-msg" data-pd-msg role="status" aria-live="polite"></span></div>
    </div>`;
  }).join('');
  return `<div data-cp-panel="train" class="stat-card cp-pd-panel" style="margin-bottom:14px;">
    <div class="stat-card-hdr"><div>
      <div class="stat-card-title">Progres ćwiczeń — decyzje</div>
      <div class="stat-card-sub">Aplikacja sugeruje, Ty decydujesz. Zmiana w planie dopiero po kliknięciu.</div>
    </div></div>
    ${typeof progressRulesBarHTML==='function'?progressRulesBarHTML((window.CL||[]).find(x=>x&&x.id===clientId)):''}
    ${rows}
  </div>`;
}
window.cpProgressDecisionsHtml=cpProgressDecisionsHtml;
/** Zmienia ciężar ćwiczenia w planie klienta (wszystkie dni z tym ćwiczeniem) — w transakcji, z kontrolą, że plan się nie zmienił. */
async function cpApplyPlanKg(btn,isUndo){
  const d=btn&&btn.dataset||{};
  const clientId=d.client,planId=d.plan,name=d.name,exerciseId=d.exid||'';
  const kg=cpProgNum(d.kg),expect=d.expect===''?null:cpProgNum(d.expect);
  const box=btn&&btn.closest?btn.closest('[data-pd-status]'):null;
  const status=box&&box.querySelector?box.querySelector('[data-pd-msg]'):null;
  const say=t=>{if(status)status.textContent=t;};
  const plan=(window.PL||[]).find(p=>p&&p.id===planId);
  const uid=window._uid,gen=window.tenantSessionGeneration;
  if(!plan||(kg==null&&!isUndo)||!uid||plan.trainerId!==uid){say('Nie można zmienić tego planu.');return null;}
  if(btn)btn.disabled=true;
  say('Zapisywanie…');
  const fmtKg=v=>v==null?'':String(Math.round(v*100)/100);
  const same=(a,b)=>(a==null&&b==null)||(a!=null&&b!=null&&Math.abs(a-b)<=0.001);
  // Zmienia tylko te wystąpienia ćwiczenia, które mają ciężar z sugestii (inne dni z innym ciężarem zostają).
  const patchDays=(remote)=>{
    const copy=JSON.parse(JSON.stringify(remote.days||[]));
    const planCopy={...remote,days:copy};
    const wIdx=cpPlanWeekIdx(clientId,planCopy);
    const keys=Array.isArray(remote.weekKeys)?remote.weekKeys:[];
    const curKey=keys[wIdx]||remote.currentWeek||keys[0]||'';
    const startIdx=Math.max(0,keys.indexOf(curKey));
    const refs=cpPlanExerciseRef(planCopy,name,exerciseId);
    if(!refs.length)throw new Error('Ćwiczenia nie ma już w planie. Odśwież profil.');
    let changed=0;
    refs.forEach(r=>{
      const eff=cpPlanEffectiveKg(r.raw,planCopy,wIdx);
      if(!same(eff,expect))return;
      changed++;
      const day=copy[r.di];
      if(typeof r.raw==='string'){const p=r.parsed;day.exercises[r.ei]=p.name+' '+p.sets+'x'+p.reps+(kg==null?'':' @ '+fmtKg(kg)+'kg');return;}
      // Etap 9 (progress-voice.js): prawdziwe zatwierdzenie trenera = kgOk w ćwiczeniu planu (cofnięcie je usuwa).
      const obj={...r.raw,kg:fmtKg(kg)};if(isUndo||kg==null)delete obj.kgOk;else obj.kgOk={to:fmtKg(kg),from:fmtKg(expect),at:new Date().toISOString().slice(0,10)};
      keys.forEach((k,i)=>{
        if(i<startIdx||!obj[k]||typeof obj[k]!=='object')return;
        const wk=cpProgNum(obj[k].kg);
        if(wk!=null&&same(wk,expect))obj[k]={...obj[k],kg:fmtKg(kg)};
      });
      day.exercises[r.ei]=obj;
    });
    if(!changed)throw new Error('Plan zmienił się w międzyczasie. Odśwież profil i spróbuj ponownie.');
    return copy;
  };
  try{
    if(!window._db||typeof window._runTransaction!=='function'||typeof window._doc!=='function')throw new Error('Brak połączenia z bazą. Spróbuj ponownie.');
    const ref=window._doc(window._db,'plans',plan._fbId||plan.id);
    let newDays=null;
    await window._runTransaction(window._db,async tx=>{
      const snap=await tx.get(ref);
      if(!snap.exists())throw new Error('Plan został usunięty.');
      const remote=snap.data();
      if(remote.trainerId!==uid||(remote.clientId&&remote.clientId!==clientId))throw new Error('Plan nie należy do tego klienta.');
      newDays=patchDays(remote);
      tx.set(ref,{days:newDays,updatedAt:new Date().toISOString()},{merge:true});
    });
    if(window._uid!==uid||window.tenantSessionGeneration!==gen)return null;
    plan.days=newDays;plan.updatedAt=new Date().toISOString();
    const undo=window._cpPlanKgUndo||(window._cpPlanKgUndo={});
    const ukey=planId+'|'+name;
    if(isUndo)delete undo[ukey];else undo[ukey]={from:expect,to:kg};
    if(typeof notify==='function')notify(isUndo?'↩ Przywrócono ciężar w planie: '+name:'✓ Plan: '+name+' → '+cpProgFmtKg(kg));
    const c=(window.CL||[]).find(x=>x&&x.id===clientId);
    if(c&&typeof renderCPProgress==='function'&&typeof cpClientId!=='undefined'&&cpClientId===clientId&&typeof cpTab!=='undefined'&&cpTab==='progress')try{renderCPProgress(c);}catch(e){}
    return newDays;
  }catch(e){
    if(btn)btn.disabled=false;
    say((e&&e.message)||'Nie udało się zapisać. Spróbuj ponownie.');
    return null;
  }
}
window.cpApplyPlanKg=cpApplyPlanKg;

function renderCPProgress(c){
  if(c&&c.id&&typeof rememberClientExerciseProgress==='function')rememberClientExerciseProgress(c.id);
  const logged=typeof completedWorkouts==='function'?completedWorkouts(c.id):(window.SE||[]).filter(s=>s.clientId===c.id&&(s.source==='live'||s.source==='client'||(s.exercises||[]).length));
  const prs=typeof clientExercisePRs==='function'?clientExercisePRs(c.id).slice(0,12):[];
  const volWeeks=clientWeeklyVolumeStats(c.id,8);
  const totalVol=logged.reduce((s,x)=>s+(Number(x.volume)||0),0);
  const totalSets=logged.reduce((s,x)=>s+(typeof sessionSetsCount==='function'?sessionSetsCount(x):0),0);
  const avg=typeof avgSessionRating==='function'?avgSessionRating(logged):0;
  const adh7=cpClientAdherence(c.id,7);
  const adh30=cpClientAdherence(c.id,30);
  const sess30=adh30.logged;
  const adherenceScore=adh30.assigned?`${adh30.pct}%`:'Brak danych';
  const adherenceMeta=adh30.assigned?`${adh30.logged}/${adh30.assigned} · 7 dni ${adh7.assigned?adh7.pct+'%':'brak danych'}`:'Brak przypisanych treningów';
  const entries=(window.METRIC_ENTRIES||[]).filter(e=>e.clientId===c.id);
  const byG=(gid)=>entries.filter(e=>e.groupId===gid).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  const mass=byG('mg1');
  const circ=byG('mg2');
  const strength=byG('mg3');
  const lastM=mass[0],prevM=mass[1];
  const lastC=circ[0],prevC=circ[1];
  const lastS=strength[0];
  const delta=(a,b,k)=>{
    if(!a||!b||a.values==null||b.values==null||a.values[k]==null||b.values[k]==null)return null;
    return +(a.values[k]-b.values[k]).toFixed(1);
  };
  const deltaHtml=(d,goodDown)=>{
    if(d==null)return'';
    const good=goodDown?(d<=0):(d>=0);
    return `<span style="font-size:10px;color:${good?'var(--teal)':'var(--orange)'};">${d>0?'+':''}${d}</span>`;
  };
  const metricTile=(label,val,unit,d,goodDown)=>`<div style="background:var(--s3);border-radius:8px;padding:10px;text-align:center;">
    <div style="font-size:10px;color:var(--muted);margin-bottom:4px;">${escHtml(label)}</div>
    <div style="font-family:'Bebas Neue',sans-serif;font-size:22px;line-height:1;">${val!=null?escHtml(String(val)):'—'}${unit?`<span style="font-size:11px;color:var(--muted);"> ${escHtml(unit)}</span>`:''}</div>
    ${deltaHtml(d,goodDown)}
  </div>`;

  const massAsc=cpSortedMetricEntries(mass);
  const circAsc=cpSortedMetricEntries(circ);
  const strengthAsc=cpSortedMetricEntries(strength);
  const massPts=cpMetricPoints(mass,'m1');
  const bfPts=cpMetricPoints(mass,'m2');
  const musclePts=cpMetricPoints(mass,'m3');
  const squatPts=cpMetricPoints(strength,'m1');
  const circBars=typeof circBarItems==='function'?circBarItems(lastC):(lastC?[
    {label:'Klatka',v:parseFloat(lastC.values.m1)||0,col:'var(--accent)',unit:'cm'},
    {label:'Talia',v:parseFloat(lastC.values.m2)||0,col:'var(--orange)',unit:'cm'},
    {label:'Biodra',v:parseFloat(lastC.values.m3)||0,col:'var(--purple)',unit:'cm'},
    {label:'Udo',v:parseFloat(lastC.values.m4)||0,col:'var(--blue)',unit:'cm'},
    {label:'Ramię',v:parseFloat(lastC.values.m5)||0,col:'var(--teal)',unit:'cm'},
  ]:[]);
  const strengthBars=lastS?[
    {label:'Przysiad',v:parseFloat(lastS.values.m1)||0,col:'var(--accent)',unit:'kg'},
    {label:'Martwy',v:parseFloat(lastS.values.m2)||0,col:'var(--orange)',unit:'kg'},
    {label:'Wyciskanie',v:parseFloat(lastS.values.m3)||0,col:'var(--blue)',unit:'kg'},
    {label:'OHP',v:parseFloat(lastS.values.m4)||0,col:'var(--teal)',unit:'kg'},
  ]:[];

  const ciPts=cpCheckinTrendPoints(c.id);
  const ciAvg=ciPts.length?Math.round(ciPts.reduce((s,p)=>s+p.v,0)/ciPts.length):0;
  const habitWeeks=cpHabitAdherenceWeekly(c.id,8);
  const habits=(window.TASKS||[]).filter(t=>t&&t.clientId===c.id&&typeof isHabit==='function'&&isHabit(t));
  const todayY=typeof todayYmd==='function'?todayYmd():new Date().toISOString().slice(0,10);
  const bestStreak=habits.length?Math.max(...habits.map(h=>typeof habitStreak==='function'?habitStreak(h,todayY):0),0):0;
  const habitPct7=habitWeeks.length?habitWeeks[habitWeeks.length-1].pct:0;
  const photosOn=typeof ppFeatureOn==='function'?ppFeatureOn(c):true;
  const photoCount=photosOn&&typeof ppListFor==='function'?ppListFor(c.id).length:0;
  const panel=window._cpProgressPanel||'all';
  const chip=(id,label)=>`<button type="button" class="cp-analytics-chip${panel===id?' active':''}" data-cp-panel-chip="${id}" onclick="setCPProgressPanel('${id}')">${label}</button>`;

  document.getElementById('cp-body').innerHTML=`
    <div style="margin-bottom:12px;">
      <div class="cp-section-title" style="margin:0;">POSTĘPY</div>
      <div class="cp-view-sub">Regularność, wykonana praca, check-in i nawyki. Pomiary ciała oraz zdjęcia mają własne zakładki.</div>
    </div>

    <div class="cp-analytics-chips" style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:14px;">
      ${chip('all','Podsumowanie')}
      ${chip('train','Trening')}
      ${chip('checkin','Check-in')}
      ${chip('habits','Nawyki')}
    </div>

    <div data-cp-panel="kpi" style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:16px;">
      <div class="cp-stat-box"><div class="cp-stat-val" style="color:${adh30.assigned?(adh30.pct>=70?'var(--teal)':adh30.pct>=40?'var(--orange)':'var(--accent)'):'var(--muted)'};font-size:${adh30.assigned?22:11}px;">${adherenceScore}</div><div class="cp-stat-lbl">Realizacja planu · 30 dni</div><div style="font-size:9px;color:var(--muted);margin-top:2px;">${adherenceMeta}</div></div>
      <div class="cp-stat-box"><div class="cp-stat-val" style="color:var(--accent);">${sess30}</div><div class="cp-stat-lbl">Sesje 30 dni</div><div style="font-size:9px;color:var(--muted);margin-top:2px;">${Math.round(totalVol).toLocaleString('pl')} kg</div></div>
      <div class="cp-stat-box"><div class="cp-stat-val" style="color:var(--blue);">${ciAvg||'—'}</div><div class="cp-stat-lbl">Check-in śr.</div><div style="font-size:9px;color:var(--muted);margin-top:2px;">${ciPts.length?ciPts.length+' raportów':'brak'}</div></div>
      <div class="cp-stat-box"><div class="cp-stat-val" style="color:var(--teal);">${bestStreak||habitPct7||'—'}</div><div class="cp-stat-lbl">${bestStreak?'Dni z nawykiem':'Nawyki 7d'}</div><div style="font-size:9px;color:var(--muted);margin-top:2px;">${habits.length?habits.length+' aktywnych':(bestStreak?'dni':'brak nawyków')}${habitPct7?' · '+habitPct7+'%':''}</div></div>
    </div>
    ${adh30.assigned&&!adh30.logged?`<div style="font-size:11px;color:var(--muted);line-height:1.45;margin:-8px 0 14px;">Kalendarz ma ${adh30.assigned} zaplanowanych dni, ale brak zapisu z Live / apki (serie) / zadania domowego — same terminy nie są liczone jako wykonany trening.</div>`:''}

    ${logged.length&&typeof cpProgressDecisionsHtml==='function'?cpProgressDecisionsHtml(c.id):''}
    ${logged.length?`    <div data-cp-panel="train" class="cp-progress-trend-grid">
      <div class="stat-card">
        <div class="stat-card-hdr">
          <div>
            <div class="stat-card-title">📊 Tonaż tygodniowy</div>
            <div class="stat-card-sub">Ostatnie 8 tygodni · tonaż vs liczba sesji</div>
          </div>
          <div style="font-family:'Bebas Neue',sans-serif;font-size:22px;color:var(--accent);">${Math.round(totalVol).toLocaleString('pl')}<span style="font-size:12px;color:var(--muted);"> kg</span></div>
        </div>
        ${cpWeeklyDualChart(volWeeks)}
      </div>
      <div class="stat-card">
        <div class="stat-card-hdr">
          <div>
            <div class="stat-card-title">⭐ Ocena sesji</div>
            <div class="stat-card-sub">Trend ostatnich treningów · śr. ${avg?avg+'/5':'—'}</div>
          </div>
          <div style="font-family:'Bebas Neue',sans-serif;font-size:22px;color:var(--teal);">${avg?avg+'/5':'—'}</div>
        </div>
        ${cpRatingTrendChart(logged)}
        <div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--border);font-size:11px;color:var(--muted);">
          Serie łącznie: <strong style="color:var(--text);">${totalSets}</strong>
        </div>
      </div>
    </div>

`:`<div data-cp-panel="train" class="stat-card cp-progress-empty"><strong>Brak zapisanych treningów</strong><p>Zakończ pierwszy trening, aby zobaczyć wyniki i wskazówki progresji.</p><button type="button" class="btn btn-primary btn-sm" onclick="cpStartLive()">Rozpocznij trening</button></div>`}
    <div data-cp-panel="body" class="cp-progress-body-grid">
      <div class="stat-card${lastM?'':' cp-progress-quiet'}">
        <div class="stat-card-hdr">
          <div>
            <div class="stat-card-title">⚖️ Masa / skład ciała</div>
            <div class="stat-card-sub">${lastM?`Ostatni pomiar: ${escHtml(lastM.date||'')}`:'Brak pomiarów'}</div>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" onclick="window._cpMetricGroup='mg1';setCPTab('metrics')">Historia →</button>
        </div>
        ${massAsc.length>=2
          ?cpLineChartSVG(massPts,'var(--accent)',{unit:'kg'})
          :`<div style="font-size:11px;color:var(--muted);margin-bottom:10px;">Dodaj min. 2 pomiary masy, aby zobaczyć trend.</div>`}
        ${massAsc.length>=2?`<div style="margin-top:10px;">${cpNormalizedTrendChart([
          {label:'Masa',color:'var(--accent)',points:massPts},
          {label:'%BF',color:'var(--orange)',points:bfPts},
          {label:'Mięśnie',color:'var(--teal)',points:musclePts},
        ],{h:95})}</div>`:''}
        ${lastM?`<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(90px,1fr));gap:6px;margin-top:12px;">
          ${metricTile('Masa',lastM.values.m1,'kg',delta(lastM,prevM,'m1'),true)}
          ${metricTile('%BF',lastM.values.m2,'%',delta(lastM,prevM,'m2'),true)}
          ${metricTile('Mięśnie',lastM.values.m3,'kg',delta(lastM,prevM,'m3'),false)}
          ${metricTile('BMI',lastM.values.m4,'',delta(lastM,prevM,'m4'),true)}
          ${metricTile('Wiek met.',lastM.values.m5,'lat',delta(lastM,prevM,'m5'),true)}
          ${metricTile('Nawodn.',lastM.values.m6,'%',delta(lastM,prevM,'m6'),false)}
          ${metricTile('Fizyczność',lastM.values.m7,'',delta(lastM,prevM,'m7'),false)}
        </div>`
        :`<div style="font-size:12px;color:var(--muted);">Brak pomiarów — dodaj w <button type="button" class="btn btn-ghost btn-sm" onclick="setCPTab('metrics')">Pomiary</button></div>`}
      </div>

      <div class="stat-card${lastC?'':' cp-progress-quiet'}">
        <div class="stat-card-hdr">
          <div>
            <div class="stat-card-title">📏 Obwody ciała</div>
            <div class="stat-card-sub">${lastC?`Ostatni: ${escHtml(lastC.date||'')}`:'Brak obwodów'}</div>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" onclick="window._cpMetricGroup='mg2';setCPTab('metrics')">Historia →</button>
        </div>
        ${circAsc.length>=2?`<div style="margin-bottom:12px;">${cpMultiLineChartSVG([
          {label:'Klatka',color:'var(--accent)',points:cpMetricPoints(circ,'m1')},
          {label:'Talia',color:'var(--orange)',points:cpMetricPoints(circ,'m2')},
          {label:'Udo',color:'var(--blue)',points:cpMetricPoints(circ,'m4')},
        ],{h:110})}</div>`:''}
        ${circBars.length?cpHorizontalBars(circBars):`<div style="font-size:12px;color:var(--muted);">Brak obwodów.</div>`}
      </div>
    </div>

    <div data-cp-panel="train" class="cp-progress-strength-grid">
      ${lastS||strengthAsc.length>=2?`<div class="stat-card">
        <div class="stat-card-hdr">
          <div>
            <div class="stat-card-title">💪 Siła bazowa (1RM)</div>
            <div class="stat-card-sub">Z pomiarów · ${lastS?escHtml(lastS.date||''):''}</div>
          </div>
        </div>
        ${squatPts.length>=2?`<div style="margin-bottom:12px;">${cpLineChartSVG(squatPts,'var(--accent)',{h:100,unit:'kg'})}<div style="font-size:9px;color:var(--muted);margin-top:4px;">Trend przysiadu</div></div>`:''}
        ${strengthBars.length?cpHorizontalBars(strengthBars):''}
      </div>`:''}

      ${logged.length?`<div class="stat-card"${lastS||strengthAsc.length>=2?'':' style="grid-column:1/-1;"'}>
        <div class="stat-card-hdr">
          <div>
            <div class="stat-card-title">🏆 Rekordy z treningów</div>
            <div class="stat-card-sub">Live / apka · szac. 1RM</div>
          </div>
        </div>
        ${cpPrBarChart(prs)}
        ${prs.length?`<div style="margin-top:12px;border-top:1px solid var(--border);padding-top:8px;">
          ${prs.slice(0,6).map(p=>{
            const est=typeof roundToPlate==='function'?roundToPlate(p.epley):Math.round(p.epley);
            return `<div style="display:flex;justify-content:space-between;gap:8px;padding:6px 0;font-size:11px;border-bottom:1px solid rgba(255,255,255,0.04);">
              <div><span style="font-weight:600;">${escHtml(p.name)}</span>
              <span style="font-size:9px;color:var(--muted);font-family:'DM Mono',monospace;margin-left:6px;">${escHtml(p.date||'')}</span></div>
              <div style="font-weight:700;color:var(--accent);white-space:nowrap;">${escHtml(typeof formatSetLoad==='function'?formatSetLoad(p.kg,p.reps):(p.kg+' × '+p.reps))}${est?' · ~'+est+' kg':''}</div>
            </div>`;
          }).join('')}
        </div>`:''}
      </div>`:''}
    </div>

    ${logged.length&&typeof cpNextSessionBriefHtml==='function'?cpNextSessionBriefHtml(c.id):''}
    ${logged.length&&typeof cpExerciseProgressPanelHtml==='function'?cpExerciseProgressPanelHtml(c.id):''}

    <div data-cp-panel="checkin"${ciPts.length?'':' data-cp-summary-hide="empty"'} style="display:grid;grid-template-columns:1fr;gap:14px;margin-bottom:14px;">
      <div class="stat-card${ciPts.length?'':' cp-progress-quiet'}">
        <div class="stat-card-hdr">
          <div>
            <div class="stat-card-title">📝 Samopoczucie (check-in)</div>
            <div class="stat-card-sub">Energia · sen · stres · odżywianie · ostatnie ${ciPts.length||0} raportów</div>
          </div>
          <div style="font-family:'Bebas Neue',sans-serif;font-size:22px;color:var(--blue);">${ciAvg||'—'}</div>
        </div>
        ${ciPts.length>=2?cpLineChartSVG(ciPts,'var(--blue)',{h:120,unit:'/100'})
          :`<div style="font-size:12px;color:var(--muted);padding:16px 0;">Za mało wypełnionych check-inów do wykresu — pojawią się po 2+ raportach klienta.</div>`}
      </div>
    </div>

    <div data-cp-panel="habits" class="cp-progress-habits-grid"${habits.length?'':' data-cp-summary-hide="empty"'}>
      <div class="stat-card${habits.length?'':' cp-progress-quiet'}">
        <div class="stat-card-hdr">
          <div>
            <div class="stat-card-title">✅ Regularność nawyków</div>
            <div class="stat-card-sub">% odhaczeń tygodniowo · ${habits.length} aktywnych</div>
          </div>
          <div style="font-family:'Bebas Neue',sans-serif;font-size:22px;color:var(--teal);">${habits.length?habitPct7+'%':'—'}</div>
        </div>
        ${habits.length?cpPctBarChart(habitWeeks,{color:'var(--teal)',h:120})
          :`<div style="font-size:12px;color:var(--muted);padding:16px 0;">Brak nawyków — dodaj w zakładce Zadania.</div>`}
      </div>
      <div class="stat-card${habits.length?'':' cp-progress-quiet'}">
        <div class="stat-card-hdr">
          <div>
            <div class="stat-card-title">🔥 Dni z rzędu</div>
            <div class="stat-card-sub">Najdłuższe serie</div>
          </div>
        </div>
        ${habits.length?`<div style="display:flex;flex-direction:column;gap:8px;">
          ${habits.slice().sort((a,b)=>(typeof habitStreak==='function'?habitStreak(b,todayY):0)-(typeof habitStreak==='function'?habitStreak(a,todayY):0)).slice(0,6).map(h=>{
            const st=typeof habitStreak==='function'?habitStreak(h,todayY):0;
            return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;background:var(--s3);border-radius:8px;">
              <span style="font-size:12px;font-weight:600;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(h.title||'Nawyk')}</span>
              <span style="font-family:'DM Mono',monospace;font-size:12px;font-weight:700;color:var(--teal);flex-shrink:0;">${st}d</span>
            </div>`;
          }).join('')}
        </div>`:`<div style="font-size:12px;color:var(--muted);">Brak serii dni z wykonanym nawykiem.</div>`}
      </div>
    </div>

    ${photoCount?`<div class="stat-card cp-photo-summary" style="margin-bottom:8px;">
      <div class="stat-card-hdr">
        <div>
          <div class="stat-card-title">📷 Zdjęcia postępów</div>
          <div class="stat-card-sub">${photoCount} zestawów do porównania</div>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" onclick="setCPTab('photos')">Otwórz porównanie →</button>
      </div>
      <div style="font-size:11px;color:var(--muted);">Dodawanie i porównywanie zdjęć znajduje się w jednym widoku.</div>
    </div>`:`<div class="cp-photo-summary" style="margin-bottom:8px;font-size:12px;color:var(--muted);">Brak zdjęć. <button type="button" class="btn btn-ghost btn-sm" onclick="setCPTab('photos')">Zdjęcia</button></div>`}
  `;
  setCPProgressPanel(panel);
}
window.renderCPProgress=renderCPProgress;

function renderCPTasks(c){
  const tasks=TASKS.filter(t=>t.clientId===c.id);
  const isHw=typeof isHomework==='function'?isHomework:()=>false;
  const today=typeof todayYmd==='function'?todayYmd():new Date().toISOString().split('T')[0];
  const oneShot=tasks.filter(t=>typeof isOneShot==='function'?isOneShot(t):!isHabit(t)&&!isHw(t));
  const homework=tasks.filter(t=>isHw(t));
  const habits=tasks.filter(t=>isHabit(t));
  const chs=tasks.filter(t=>typeof isChallenge==='function'&&isChallenge(t));
  document.getElementById('cp-body').innerHTML=`
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;flex-wrap:wrap;gap:8px;">
      <div class="cp-section-title" style="margin:0;">ZADANIA (${tasks.length})</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        <button class="btn btn-ghost btn-sm" onclick="typeof openHomeworkPickerForClient==='function'&&openHomeworkPickerForClient('${c.id}')">🏡 Trening domowy</button>
        <button class="btn btn-primary btn-sm" onclick="openM('m-task');taskSetClientField('${c.id}','${(c.name||'').replace(/'/g,"\\'")}')">+ Zadanie</button>
      </div>
    </div>
    <div style="display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap;">
      <div class="cp-stat-box" style="flex:1;min-width:70px;"><div class="cp-stat-val" style="color:var(--blue);font-size:22px;">${homework.filter(t=>t.status!=='done').length}</div><div class="cp-stat-lbl">Domowe</div></div>
      <div class="cp-stat-box" style="flex:1;min-width:70px;"><div class="cp-stat-val" style="color:var(--accent);font-size:22px;">${oneShot.filter(t=>t.status!=='done').length}</div><div class="cp-stat-lbl">Aktywne</div></div>
      <div class="cp-stat-box" style="flex:1;min-width:70px;"><div class="cp-stat-val" style="color:var(--purple);font-size:22px;">${habits.length}</div><div class="cp-stat-lbl">Nawyki</div></div>
      <div class="cp-stat-box" style="flex:1;min-width:70px;"><div class="cp-stat-val" style="color:var(--gold);font-size:22px;">${chs.length}</div><div class="cp-stat-lbl">Wyzwania</div></div>
    </div>
    ${homework.length?`<div class="cp-section-title">ZADANIA DOMOWE</div>
      ${homework.map(t=>{
        const w=(typeof allODWorkouts==='function'?allODWorkouts():[]).find(x=>x.id===t.odWorkoutId);
        const done=t.status==='done';
        const struct=w&&typeof odWorkoutStructureText==='function'?odWorkoutStructureText(w):'';
        return `<div style="background:var(--s2);border:1px solid ${done?'rgba(62,207,178,0.35)':'var(--border2)'};border-radius:10px;padding:12px;margin-bottom:8px;">
          <div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;">
            <div style="flex:1;">
              <div style="font-size:12px;font-weight:700;">${escHtml(t.title)}${done?' <span style="color:var(--teal);">✓</span>':''}</div>
              ${struct?`<div style="font-size:10px;color:var(--muted);margin-top:4px;">${escHtml(struct)}</div>`:''}
              ${t.due?`<div style="font-size:10px;color:var(--muted);margin-top:2px;">Termin: ${escHtml(t.due)}</div>`:''}
            </div>
            ${!done?`<div style="display:flex;gap:6px;flex-shrink:0;">
              <button class="btn btn-ghost btn-sm" type="button" onclick="remindHomework('${escHtml(t.id)}')">Przypomnij</button>
              ${w?`<button class="btn btn-ghost btn-sm" type="button" onclick="openAssignHomeworkModal('${escHtml(w.id)}','${escHtml(c.id)}')">↻</button>`:''}
            </div>`:''}
          </div>
        </div>`;
      }).join('')}`:''}
    ${!tasks.length?'<div style="text-align:center;padding:30px;color:var(--muted);">Brak zadań dla tego klienta</div>'
    :tasks.filter(t=>!isHw(t)).sort((a,b)=>{
      const rank=t=>isHw(t)?0:isHabit(t)?1:(typeof isChallenge==='function'&&isChallenge(t)?2:3);
      return rank(a)-rank(b)||(a.due||'9999').localeCompare(b.due||'9999');
    }).map(t=>{
      const hw=isHw(t);
      const habit=isHabit(t);
      const ch=typeof isChallenge==='function'&&isChallenge(t);
      const one=typeof isOneShot==='function'?isOneShot(t):!habit&&!ch&&!hw;
      const doneToday=(habit||ch)&&habitDoneOn(t,today);
      const streak=habit?habitStreak(t,today):0;
      const isDone=one&&t.status==='done';
      const isOverdue=one&&!isDone&&t.due&&t.due<today;
      const catCol=TASK_CAT_COLORS[t.cat]||'var(--muted)';
      return `<div style="display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-bottom:1px solid var(--border);">
        <div class="task-check${isDone||doneToday?' checked':''}" onclick="toggleTask('${t.id}');renderCPTasks(CL.find(x=>x.id==='${c.id}'))">${isDone||doneToday?'<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="#000" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>':''}</div>
        <div style="flex:1;${isDone?'opacity:0.5;text-decoration:line-through;':''}cursor:pointer;" onclick="editTask('${t.id}')">
          <div style="font-size:12px;font-weight:600;">${t.title}</div>
          <div style="display:flex;gap:5px;margin-top:3px;flex-wrap:wrap;align-items:center;">
            ${hw?`<span class="pill" style="background:rgba(0,85,164,0.18);color:var(--blue);font-size:9px;">🏡 Domowe</span>`:''}
            ${habit?`<span class="pill" style="background:rgba(157,124,244,0.18);color:var(--purple);font-size:9px;">🔥 Nawyk</span>`:''}
            ${ch?`<span class="pill" style="background:rgba(201,162,39,0.18);color:var(--gold);font-size:9px;">🏆 Wyzwanie</span>`:''}
            ${t.cat?`<span class="pill" style="background:${catCol}22;color:${catCol};font-size:9px;">${TASK_CAT_LABELS[t.cat]||t.cat}</span>`:''}
            ${habit&&streak?`<span class="habit-streak">🔥 ${streak}</span>`:''}
            ${ch&&typeof challengeStatusText==='function'?`<span style="font-size:10px;color:var(--gold);">${challengeStatusText(t,today)}</span>`:''}
            ${one&&t.due?`<span style="font-size:10px;color:${isOverdue?'var(--red)':'var(--muted)'};font-family:'DM Mono',monospace;">${isOverdue?'⚠ ':''} ${t.due}</span>`:''}
          </div>
          ${habit?habitWeekHtml(t,today):''}
          ${ch&&typeof challengeBarHtml==='function'?challengeBarHtml(t,today):''}
        </div>
      </div>`;
    }).join('')}
    <button class="btn btn-ghost btn-sm" style="width:100%;margin-top:10px;" onclick="openTaskTemplates()">📋 Użyj szablonu</button>`;
}

function renderCPPayments(c){
  const pkgs=typeof packagesForClient==='function'?packagesForClient(c.id):allPackages().filter(p=>p&&p.clientId===c.id);
  const total=pkgs.filter(p=>p.payStatus==='paid').reduce((s,p)=>s+p.price,0);
  const today=new Date().toISOString().split('T')[0];
  const acc=typeof clientHasPaidAccess==='function'?clientHasPaidAccess(c.id):{ok:true};
  const mode=typeof clientAccessMode==='function'?clientAccessMode(c):'standard';
  document.getElementById('cp-body').innerHTML=`
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
      <div class="cp-section-title" style="margin:0;">PAKIETY I PŁATNOŚCI</div>
      <button class="btn btn-primary btn-sm" onclick="document.getElementById('pkg-client').value='${c.id}';openM('m-package')">+ Pakiet</button>
    </div>
    <div class="card-sm" style="margin-bottom:12px;">
      <div style="font-size:11px;font-weight:700;margin-bottom:4px;">Dostęp do kalendarza i Live</div>
      <div style="font-size:11px;color:var(--muted);margin-bottom:8px;line-height:1.45;">Nieopłacony pakiet blokuje planowanie i Start. Trial / Gość omija bramę (sesje pakietu nie schodzą).</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        <button type="button" class="btn btn-sm ${mode==='standard'?'btn-primary':'btn-ghost'} cp-access-mode" data-mode="standard" onclick="setClientAccessMode('${escHtml(c.id)}','standard')">Z pakietu</button>
        <button type="button" class="btn btn-sm ${mode==='trial'?'btn-primary':'btn-ghost'} cp-access-mode" data-mode="trial" onclick="setClientAccessMode('${escHtml(c.id)}','trial')">Trial</button>
        <button type="button" class="btn btn-sm ${mode==='guest'?'btn-primary':'btn-ghost'} cp-access-mode" data-mode="guest" onclick="setClientAccessMode('${escHtml(c.id)}','guest')">Gość</button>
      </div>
      <div style="font-size:11px;margin-top:8px;color:${acc.ok?'var(--teal)':'var(--red)'};">${escHtml((typeof clientPaidAccessLabel==='function'?clientPaidAccessLabel(acc):'')||(acc.ok?'Brak pakietu — otwarte':'Brak dostępu'))}</div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:16px;">
      <div class="cp-stat-box"><div class="cp-stat-val" style="color:var(--accent);font-size:22px;">${total.toLocaleString('pl')} zł</div><div class="cp-stat-lbl">Łącznie zapłacono</div></div>
      <div class="cp-stat-box"><div class="cp-stat-val" style="color:var(--blue);font-size:22px;">${pkgs.length}</div><div class="cp-stat-lbl">Pakietów</div></div>
    </div>
    ${!pkgs.length?'<div style="text-align:center;padding:30px;color:var(--muted);">Brak pakietów</div>'
    :pkgs.map(p=>{
      const pct=Math.round(p.sessionsUsed/p.sessions*100);
      const col=PKG_TYPE_COLOR[p.type]||'var(--accent)';
      const isExpired=p.expiresDate&&p.expiresDate<today;
      return `<div class="card-sm" style="margin-bottom:8px;border-left:3px solid ${col};">
        <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
          <div style="font-size:12px;font-weight:600;">${p.title}</div>
          <div style="font-weight:700;color:${col};">${p.price.toLocaleString('pl')} zł</div>
        </div>
        <div class="pkg-progress" style="margin:6px 0;"><div class="pkg-progress-fill" style="width:${pct}%;background:${col};"></div></div>
        <div style="display:flex;justify-content:space-between;font-size:10px;color:var(--muted);">
          <span>${p.sessionsUsed}/${p.sessions} sesji</span>
          <span class="pill ${PAY_STATUS_PILL[isExpired?'expired':p.payStatus]||'pill-muted'}" style="font-size:9px;">${PAY_STATUS_LABEL[isExpired?'expired':p.payStatus]||p.payStatus}</span>
        </div>
        ${p.invoiceId?`<button class="btn btn-ghost btn-sm" style="width:100%;margin-top:6px;" onclick="viewInvoice('${p.invoiceDocId||p.invoiceId}')">🧾 Faktura ${p.invoiceId}</button>`:''}
        <div style="display:flex;gap:6px;margin-top:6px;">
          ${['pending','partial'].includes(p.payStatus)?packagePaidButtonHTML(p):''}
          ${p.payStatus==='pending'?`<button class="btn btn-ghost btn-sm" style="flex:1;" onclick="requestPayment('${p.id}')">${p.paymentRequestedAt?'Wyślij ponownie':'Poproś o wpłatę'}</button>`:''}
        </div>
        ${packagePaidStatusHTML(p)}
        ${p.payStatus==='pending'&&p.paymentRequestedAt?`<div style="font-size:10px;color:var(--orange);margin-top:6px;">Prośba wysłana ${escHtml(String(p.paymentRequestedAt).slice(0,10))} — klient widzi dane w apce.</div>`:''}
      </div>`;
    }).join('')}`;
}


// ══════════════════════════════════════════════════════
// CP — TRAINING (kalendarz 2-tygodniowy)
// ══════════════════════════════════════════════════════
function cpWeekTileTitle(s,plan){
  const idx=s&&s.dayIdx;
  const day=plan&&Array.isArray(plan.days)&&idx!=null?plan.days[idx]:null;
  if(day&&typeof planDayShortName==='function')return planDayShortName(day,idx);
  const raw=typeof sessionTitle==='function'?sessionTitle(s):(s&&(s.type||s.title))||'Trening';
  if(typeof planDayShortName==='function')return planDayShortName({day:raw},idx||0);
  return raw;
}
function cpWeekTileFullName(s,plan){
  const idx=s&&s.dayIdx;
  const day=plan&&Array.isArray(plan.days)&&idx!=null?plan.days[idx]:null;
  if(day&&typeof planDayDisplayName==='function')return planDayDisplayName(day,idx);
  const raw=typeof sessionTitle==='function'?sessionTitle(s):(s&&(s.type||s.title))||'Trening';
  return typeof stripPlanDayWeekdayName==='function'?stripPlanDayWeekdayName(raw):raw;
}
function cpTrainWord(n){
  const x=Math.max(0,Number(n)||0);
  if(x===1)return'1 trening';
  if(x>=2&&x<=4)return x+' treningi';
  return x+' treningów';
}
function toggleCpMpMore(evOrForce){
  const menu=document.getElementById('cp-mp-more-menu');
  const btn=document.getElementById('cp-mp-more-btn');
  if(!menu)return;
  let open;
  if(evOrForce===false)open=false;
  else if(evOrForce===true)open=true;
  else open=menu.hasAttribute('hidden');
  if(open){
    menu.removeAttribute('hidden');
    if(btn)btn.setAttribute('aria-expanded','true');
  }else{
    menu.setAttribute('hidden','');
    if(btn)btn.setAttribute('aria-expanded','false');
  }
  if(evOrForce&&typeof evOrForce==='object'){try{evOrForce.stopPropagation();}catch(e){}}
}
function _cpMpMoreOutside(e){
  const wrap=document.querySelector('.cp-mp-more-wrap');
  const menu=document.getElementById('cp-mp-more-menu');
  if(!wrap||!menu||menu.hasAttribute('hidden'))return;
  if(wrap.contains(e.target))return;
  toggleCpMpMore(false);
}
if(typeof document!=='undefined'&&!window._cpMpMoreBound){
  document.addEventListener('click',_cpMpMoreOutside);
  window._cpMpMoreBound=true;
}
function scrollToFirstUnloggedTile(){
  const el=document.querySelector('.cp-week-tile.is-nolog');
  if(el&&el.scrollIntoView)el.scrollIntoView({behavior:'smooth',block:'center'});
}
function markCpSessionSkipped(plannedId){
  if(typeof markSessionSkipped==='function')markSessionSkipped(plannedId);
  const c=(window.CL||[]).find(x=>x&&x.id===window.cpClientId);
  if(c&&typeof renderCPTraining==='function')renderCPTraining(c);
  try{if(typeof renderCal==='function')renderCal();}catch(e){}
}
window.cpWeekTileTitle=cpWeekTileTitle;
window.cpWeekTileFullName=cpWeekTileFullName;
window.toggleCpMpMore=toggleCpMpMore;
window.scrollToFirstUnloggedTile=scrollToFirstUnloggedTile;
window.markCpSessionSkipped=markCpSessionSkipped;

function renderCPTraining(c){
  if(!c._mpView)c._mpView='1w';
  if(!c._mpTab)c._mpTab='assignment';
  if(c._mpWeekOffset==null)c._mpWeekOffset=0;
  const allSessions=SE.filter(s=>s.clientId===c.id);
  const assignSessions=typeof cpAssignmentSessions==='function'?cpAssignmentSessions(c.id):allSessions;
  const activePlan=typeof latestClientPlan==='function'?latestClientPlan(c.id):(typeof clientPlanForCalendar==='function'?clientPlanForCalendar(c.id):null);
  const canRefill=c.trainerId===window._uid&&!c.archived&&c.status!=='archived'&&!c.deleted&&(window.PL||[]).some(p=>
    p&&p.trainerId===window._uid&&p.clientId===c.id&&!p.archived&&p.status!=='archived'&&!p.deleted&&
    (p.days||[]).some(d=>d&&!d.rest&&(d.exercises||[]).length));
  const activePlanName=typeof cpOverviewPlanTitle==='function'?cpOverviewPlanTitle(activePlan,c):((activePlan&&activePlan.name)||'');
  const today=new Date();
  const cellYmd=d=>typeof dateStrLocal==='function'?dateStrLocal(d):(typeof dateStr==='function'?dateStr(d):d.toISOString().split('T')[0]);
  const todayStr=typeof todayYmd==='function'?todayYmd():cellYmd(today);
  const logged=typeof completedWorkouts==='function'?completedWorkouts(c.id,allSessions):allSessions.filter(s=>s.source==='client'||s.source==='live'||s.source==='sala');

  const getMonday=(d)=>{const dt=new Date(d);const day=dt.getDay();dt.setDate(dt.getDate()-(day===0?6:day-1));dt.setHours(0,0,0,0);return dt;};
  const mon=getMonday(today);
  mon.setDate(mon.getDate()+(Number(c._mpWeekOffset)||0)*7);
  const weeks=c._mpView==='1w'?1:c._mpView==='2w'?2:4;
  const totalDays=weeks*7;
  const days=Array.from({length:totalDays},(_,i)=>{const d=new Date(mon);d.setDate(mon.getDate()+i);return d;});

  const dayNamesShort=['Pon','Wt','Śr','Czw','Pt','Sob','Nie'];
  const MONTHS_PL=['sty','lut','mar','kwi','maj','cze','lip','sie','wrz','paź','lis','gru'];

  const rangeStart=days[0];
  const rangeEnd=days[days.length-1];
  const rangeLabel=rangeStart.getDate()+' '+MONTHS_PL[rangeStart.getMonth()]+' – '+rangeEnd.getDate()+' '+MONTHS_PL[rangeEnd.getMonth()];

  const plannedN=allSessions.filter(s=>s&&s.source==='planned').length;
  const weekFrom=cellYmd(days[0]);
  const weekTo=cellYmd(days[Math.min(6,days.length-1)]);
  const datesIn=list=>{
    const set=new Set();
    (list||[]).forEach(s=>{const y=String(s&&s.date||'').slice(0,10);if(y)set.add(y);});
    return set;
  };
  const plannedKeep=typeof cpAssignmentSessions==='function'?cpAssignmentSessions(c.id,{keepPlanned:true}):allSessions;
  const plannedWeek=(plannedKeep||[]).filter(s=>s&&s.source==='planned'&&s.date>=weekFrom&&s.date<=weekTo);
  const nologWeek=plannedWeek.filter(s=>{
    const y=String(s.date||'').slice(0,10);
    if(!y||y>=todayStr)return false;
    if(typeof sessionIsSkipped==='function'&&sessionIsSkipped(s))return false;
    if(typeof sessionHappened==='function'&&sessionHappened(s))return false;
    return true;
  });
  const plannedToToday=plannedWeek.filter(s=>String(s.date||'').slice(0,10)<=todayStr);
  const doneWeek=new Set(plannedToToday.filter(p=>logged.some(s=>sessionMatchesPlanned(p,s))).map(p=>p.id));
  const extraWeek=logged.filter(s=>s.date>=weekFrom&&s.date<=weekTo&&s.date<=todayStr&&!plannedToToday.some(p=>sessionMatchesPlanned(p,s))).length;
  const from30=typeof ymdAdd==='function'?ymdAdd(todayStr,-29):weekFrom;
  const planned30=(plannedKeep||[]).filter(s=>s&&s.source==='planned'&&s.date>=from30&&s.date<=todayStr);
  const done30=new Set(planned30.filter(p=>logged.some(s=>sessionMatchesPlanned(p,s))).map(p=>p.id));
  const extra30=logged.filter(s=>s.date>=from30&&s.date<=todayStr&&!planned30.some(p=>sessionMatchesPlanned(p,s))).length;
  const nologN=nologWeek.length;
  const noLoggedBanner=nologN
    ?`<button type="button" class="cp-nolog-banner cp-no-logged-banner" onclick="scrollToFirstUnloggedTile()">${escHtml(cpTrainWord(nologN))} z tego tygodnia bez zapisu — uzupełnij</button>`:'';

  // Historia sesji — tylko zapisane (Live / apka / sala / Garmin), nie terminy z planu
  const historyList=allSessions.filter(s=>typeof sessionIsRecorded==='function'?sessionIsRecorded(s):(s.source==='client'||s.source==='live'||s.source==='sala'||s.source==='garmin'));
  const historyHTML=historyList.length
    ?historyList.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||'')).slice(0,15).map(s=>{
      const exCount=(s.exercises||[]).length;
      const emoji=typeof sessionRatingEmoji==='function'?sessionRatingEmoji(s.feedback):'';
      const src=typeof sessionSourceLabel==='function'?sessionSourceLabel(s):(s.type||'sesja');
      const title=typeof sessionTitle==='function'?sessionTitle(s):(s.type||s.title||'Sesja');
      const happened=typeof sessionHappened==='function'&&sessionHappened(s);
      const tip=typeof sessionHappenedTip==='function'?sessionHappenedTip(s):title;
      const typeCol=s.source==='client'||s.source==='sala'?'var(--teal)':s.source==='live'?'var(--orange)':happened?'var(--teal)':'var(--accent)';
      return `<div style="display:flex;align-items:center;gap:12px;padding:11px 0;border-bottom:1px solid var(--border);cursor:pointer;" data-act="session-edit" data-session-id="${escHtml(s.id)}" title="${escHtml(tip)}">
        <div style="width:38px;height:38px;border-radius:10px;background:${typeCol}18;display:flex;align-items:center;justify-content:center;font-size:18px;flex-shrink:0;">${happened?'✓':(emoji||'💪')}</div>
        <div style="flex:1;min-width:0;">
          <div style="font-size:13px;font-weight:600;">${happened?'✓ ':''}${escHtml(title)}</div>
          <div style="font-size:11px;color:var(--muted);font-family:'DM Mono',monospace;">${escHtml(s.date||'')}${s.duration?' · '+s.duration+' min':''}${exCount?' · '+exCount+' ćw.':''}${s.feedback?' · '+s.feedback+'/5':''}</div>
        </div>
        <span style="background:${typeCol}18;color:${typeCol};border-radius:4px;padding:2px 8px;font-size:10px;font-family:'DM Mono',monospace;font-weight:700;text-transform:uppercase;">${escHtml(src)}</span>
      </div>`;
    }).join('')
    :`<div style="text-align:center;padding:32px;color:var(--muted);font-size:12px;line-height:1.5;">${plannedN?'Brak zapisanych treningów':'Brak historii sesji'}</div>`;

  // Siatka kalendarza
  const calGrid=days.map((d,i)=>{
    const ds=cellYmd(d);
    const isToday=ds===todayStr;
    const isPast=ds<todayStr;
    const sessDay=assignSessions.filter(s=>s.date===ds);
    const dayName=dayNamesShort[d.getDay()===0?6:d.getDay()-1];
    const collapsed=typeof cpCollapseDaySessions==='function'?cpCollapseDaySessions(sessDay):{shown:sessDay.map(s=>({title:s.type||'Sesja',items:[s],happened:false,s})),extra:0};
    const sessCards=collapsed.shown.map(g=>{
      const s=g.s||g.items[0];
      const loggedItem=(g.items||[]).find(x=>typeof isLoggedWorkout==='function'&&isLoggedWorkout(x))||s;
      const skipped=typeof sessionIsSkipped==='function'&&sessionIsSkipped(s);
      const happened=!!g.happened||(typeof sessionHappened==='function'&&sessionHappened(s));
      const ds=String(s.date||'').slice(0,10);
      let state='future';
      if(skipped)state='skip';
      else if(happened)state='done';
      else if(ds===todayStr)state='today';
      else if(ds<todayStr)state='nolog';
      const title=cpWeekTileTitle(happened?loggedItem:s,activePlan);
      const full=cpWeekTileFullName(happened?loggedItem:s,activePlan);
      const time=s.time?String(s.time):'';
      const bits=[];
      if(loggedItem.duration)bits.push(loggedItem.duration+' min');
      if(loggedItem.feedback)bits.push(loggedItem.feedback+'/5');
      const meta=state==='done'?bits.join(' · '):(state==='today'&&time?time:'');
      const liveBtn=state==='today'?`<button type="button" class="cp-week-btn cp-week-live" onclick="event.stopPropagation();typeof cpStartLiveFromDay==='function'?cpStartLiveFromDay('${c.id}',${s.dayIdx!=null?s.dayIdx:'null'},'${activePlan&&activePlan.id||''}'):cpStartLive()">Rozpocznij Live</button>`:'';
      const doneBtn=(state==='nolog'||state==='today')&&s.source==='planned'?`<button type="button" class="cp-week-btn cp-mark-done" onclick="event.stopPropagation();markCpSessionDone('${s.id}')">Odbył się</button>`:'';
      const skipBtn=state==='nolog'&&s.source==='planned'?`<button type="button" class="cp-week-btn cp-mark-skip" onclick="event.stopPropagation();markCpSessionSkipped('${s.id}')">Nie odbył się</button>`:'';
      const check=state==='done'?'<span class="cp-week-check">✓</span>':'';
      const stLabel=state==='nolog'?'Niezapisany':state==='future'?'Zaplanowany':state==='skip'?'Opuszczony':'';
      return `<div class="cp-week-tile is-${state}${happened?' cp-sess-done':''}" data-act="session-edit" data-act-stop-prop data-session-id="${escHtml(happened?loggedItem.id:s.id)}" title="${escHtml(full)}">
        <div class="cp-week-tile-name">${check}${escHtml(title)}</div>
        ${stLabel?`<div class="cp-week-tile-st">${escHtml(stLabel)}</div>`:''}
        ${meta?`<div class="cp-week-tile-meta">${escHtml(meta)}</div>`:''}
        <div class="cp-week-tile-actions">${liveBtn}${doneBtn}${skipBtn}</div>
      </div>`;
    }).join('')+(collapsed.extra?`<div class="cp-week-extra">+${collapsed.extra} więcej</div>`:'');

    return `<div class="cp-cal-day${isToday?' is-today':''}${isPast?' is-past':''}" onclick="openAddSessionFromCP('${c.id}','${ds}')">
      <div class="cp-cal-day-hd">${dayName} ${d.getDate()}</div>
      ${sessCards}
      ${!sessDay.length?`<div class="cp-cal-day-add">+</div>`:''}
    </div>`;
  });

  // Tydzień 2: podziel na wiersze po 7
  let gridRows='';
  for(let w=0;w<weeks;w++){
    const weekDays=calGrid.slice(w*7,(w+1)*7);
    gridRows+=`<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px;margin-bottom:6px;">${weekDays.join('')}</div>`;
  }

  document.getElementById('cp-body').innerHTML=`
    ${noLoggedBanner}
    <div class="cp-train-stats">
      <div class="cp-train-stat">
        <div class="cp-train-stat-n">${doneWeek.size} z ${plannedToToday.length}</div>
        <div class="cp-train-stat-l">Realizacja planu w wybranym tygodniu do dziś${extraWeek?` · poza planem: ${extraWeek}`:''}</div>
      </div>
      <div class="cp-train-stat">
        <div class="cp-train-stat-n">${done30.size} z ${planned30.length}</div>
        <div class="cp-train-stat-l">Realizacja planu · ostatnie 30 dni${extra30?` · poza planem: ${extra30}`:''}</div>
      </div>
    </div>

    <div class="cp-mp-bar">
      <div class="cp-mp-tabs">
        <button type="button" onclick="cpMpTab('${c.id}','assignment')" class="cp-mp-tab${c._mpTab==='assignment'?' is-on':''}">Plan</button>
        <button type="button" onclick="cpMpTab('${c.id}','history')" class="cp-mp-tab${c._mpTab==='history'?' is-on':''}">Historia</button>
      </div>
      <div class="cp-mp-range">
        <button type="button" class="cp-week-nav" onclick="cpMpShiftWeek('${c.id}',-1)" aria-label="Poprzedni tydzień">‹</button>
        <span>📅 ${rangeLabel}${activePlanName?` · ${escHtml(activePlanName)}`:''}</span>
        <button type="button" class="cp-week-nav" onclick="cpMpShiftWeek('${c.id}',1)" aria-label="Następny tydzień">›</button>
      </div>
      <button class="btn btn-primary btn-sm" style="margin-left:auto;" onclick="openAddSessionFromCP('${c.id}','${todayStr}')">+ Sesja</button>
      ${canRefill?`<button type="button" class="btn btn-ghost btn-sm" data-calendar-refill-client="${escHtml(c.id)}" onclick="refillClientCalendar(this.dataset.calendarRefillClient)">Dopełnij 4 tygodnie</button>`:''}
      ${plannedN?`<div class="cp-mp-more-wrap">
        <button type="button" class="btn btn-ghost btn-sm" id="cp-mp-more-btn" onclick="toggleCpMpMore(event)" aria-expanded="false" aria-haspopup="true" title="Więcej">⋯</button>
        <div class="cp-mp-more-menu" id="cp-mp-more-menu" hidden>
          <button type="button" onclick="toggleCpMpMore(false);clearClientPlannedSessions('${c.id}')">Usuń terminy planu</button>
        </div>
      </div>`:''}
      <div class="cp-mp-span">
        <button type="button" onclick="cpMpView('${c.id}','1w')" class="cp-mp-span-btn${c._mpView==='1w'?' is-on':''}">1 Tydzień</button>
        <button type="button" onclick="cpMpView('${c.id}','2w')" class="cp-mp-span-btn${c._mpView==='2w'?' is-on':''}">2 Tygodnie</button>
        <button type="button" onclick="cpMpView('${c.id}','4w')" class="cp-mp-span-btn${c._mpView==='4w'?' is-on':''}">4 Tygodnie</button>
      </div>
    </div>
    ${canRefill?`<div data-calendar-refill-status="${escHtml(c.id)}" role="status" aria-live="polite" style="font-size:12px;color:var(--muted);line-height:1.5;margin-bottom:12px;"></div>`:''}

    ${c._mpTab==='assignment'?`<div class="cp-cal-dow">
      ${dayNamesShort.map(n=>`<div>${n}</div>`).join('')}
    </div>`:''}

    <!-- Siatka kalendarza / Historia -->
    <div id="cp-mp-content">
      ${c._mpTab==='assignment'?gridRows:historyHTML}
    </div>`;
  if(typeof window.renderCalendarRefillState==='function')window.renderCalendarRefillState(c.id);
}

function cpMpView(clientId, view){
  const c=CL.find(x=>x.id===clientId);
  if(!c)return;
  c._mpView=view;
  renderCPTraining(c);
}
function cpMpTab(clientId, tab){
  const c=CL.find(x=>x.id===clientId);
  if(!c)return;
  c._mpTab=tab;
  renderCPTraining(c);
}
function cpMpShiftWeek(clientId, delta){
  const c=CL.find(x=>x.id===clientId);
  if(!c)return;
  c._mpWeekOffset=(Number(c._mpWeekOffset)||0)+Number(delta||0);
  renderCPTraining(c);
}
window.cpMpView=cpMpView;
window.cpMpTab=cpMpTab;
window.cpMpShiftWeek=cpMpShiftWeek;

function markCpSessionDone(plannedId){
  if(typeof openSalaDoneModal==='function')return openSalaDoneModal(plannedId);
  if(typeof notify==='function')notify('Nie można oznaczyć sesji');
}
window.markCpSessionDone=markCpSessionDone;

function delCpSession(id){
  if(typeof delSession==='function')return delSession(id);
  if(typeof notify==='function')notify('Nie można usunąć sesji');
}
window.delCpSession=delCpSession;

function clearClientPlannedSessions(clientId){
  const cid=String(clientId||'');
  const c=CL.find(x=>x.id===cid);
  const n=(window.SE||[]).filter(s=>s&&s.clientId===cid&&s.source==='planned').length;
  if(!n){if(typeof notify==='function')notify('Brak terminów planu w kalendarzu');return 0;}
  if(!confirm('Usunąć '+n+' terminów planu z kalendarza'+(c?' ('+c.name+')':'')+'?\n\nZapisane treningi (Live / sala / apka) zostaną. Sam plan w bibliotece też zostaje.'))return 0;
  const dropped=typeof dropPlannedSessionsFrom==='function'?dropPlannedSessionsFrom(cid,'1970-01-01'):0;
  try{if(typeof renderCal==='function')renderCal();}catch(e){}
  try{if(typeof renderDash==='function')renderDash();}catch(e){}
  if(c&&typeof renderCPTraining==='function')renderCPTraining(c);
  if(typeof notify==='function')notify('Usunięto '+dropped+' terminów planu z kalendarza');
  return dropped;
}
window.clearClientPlannedSessions=clearClientPlannedSessions;

function openAddSessionFromCP(clientId,date){
  openM('m-session');
  setTimeout(()=>{
    const c=CL.find(x=>x.id===clientId);
    if(typeof asSetClientField==='function')asSetClientField(clientId,c?c.name:'');
    const sd=document.getElementById('as-date');if(sd)sd.value=date||(typeof todayYmd==='function'?todayYmd():new Date().toISOString().split('T')[0]);
  },50);
}

function renderCPNotes(c){
  const notes=CLIENT_NOTES[c.id]||[];
  document.getElementById('cp-body').innerHTML=`
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">
      <div class="cp-section-title" style="margin:0;">NOTATKI (${notes.length})</div>
      <button onclick="addClientNote('${c.id}')" class="btn btn-primary btn-sm">+ Dodaj notatkę</button>
    </div>
    <div id="cp-notes-area">
      ${notes.map((n,ni)=>`<div class="cip-note" style="position:relative;padding-right:24px;margin-bottom:8px;"><div>${n.text}</div><div class="cip-note-date">${n.date}</div><button onclick="deleteClientNote('${c.id}',${ni})" style="position:absolute;top:4px;right:4px;background:none;border:none;color:var(--muted2);font-size:14px;cursor:pointer;line-height:1;">×</button></div>`).join('')}
      ${!notes.length?'<div style="text-align:center;padding:40px;color:var(--muted);">Brak notatek — dodaj pierwszą obserwację z treningu</div>':''}
      <div id="note-input-${c.id}" style="display:none;margin-top:12px;">
        <textarea id="note-text-${c.id}" rows="3" style="width:100%;background:var(--s4);border:1px solid var(--border2);border-radius:8px;padding:10px 12px;color:var(--text);font-size:13px;resize:none;font-family:'DM Sans',sans-serif;"></textarea>
        <div style="display:flex;gap:6px;margin-top:6px;">
          <button onclick="saveClientNote('${c.id}')" class="btn btn-primary btn-sm" style="flex:1;">Zapisz</button>
          <button onclick="document.getElementById('note-input-${c.id}').style.display='none'" class="btn btn-ghost btn-sm">Anuluj</button>
        </div>
      </div>
    </div>`;
}
window.renderCPNotes=renderCPNotes;

// ══════════════════════════════════════════════════════
// CP — FOOD JOURNAL (stub — zakładka ukryta; brak persistencji i apki klienta)
// ══════════════════════════════════════════════════════
window.CLIENT_FOOD = window.CLIENT_FOOD || {};
function renderCPFood(c){
  document.getElementById('cp-body').innerHTML=`
    <div class="cp-section-title">ŻYWIENIE</div>
    <div style="text-align:center;padding:48px 20px;background:var(--s3);border-radius:12px;border:1px dashed var(--border2);">
      <div style="font-size:36px;margin-bottom:10px;opacity:0.5;">🥗</div>
      <div style="font-size:14px;font-weight:700;margin-bottom:6px;">Dziennik żywieniowy w przygotowaniu</div>
      <div style="font-size:12px;color:var(--muted);line-height:1.55;max-width:360px;margin:0 auto 14px;">
        Ta zakładka była tylko stubem (wpisy w pamięci, bez zapisu i bez widoku w apce klienta). Wróci, gdy będzie prawdziwy dziennik + zdjęcia posiłków.
      </div>
      <button type="button" class="btn btn-ghost btn-sm" onclick="setCPTab('overview')">← Wróć do przeglądu</button>
    </div>`;
}
function addFoodEntry(){
  if(typeof notify==='function')notify('Dziennik żywieniowy jest w przygotowaniu');
}
function viewFoodEntry(){
  if(typeof notify==='function')notify('Dziennik żywieniowy jest w przygotowaniu');
}

// ══════════════════════════════════════════════════════
// CP — DOCUMENTS
// ══════════════════════════════════════════════════════
window.CLIENT_DOCS = window.CLIENT_DOCS || {};
function renderCPDocuments(c){
  if(!window.CLIENT_DOCS[c.id])window.CLIENT_DOCS[c.id]=[];
  const docs=window.CLIENT_DOCS[c.id];
  const typeIcon={pdf:'📄',image:'🖼️',video:'🎬',other:'📁'};
  document.getElementById('cp-body').innerHTML=`
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">
      <div class="cp-section-title" style="margin:0;">DOKUMENTY (${docs.length})</div>
      <button class="btn btn-primary btn-sm" onclick="addClientDoc('${c.id}')">+ Notatka / nazwa</button>
    </div>
    <div style="font-size:11px;color:var(--muted);line-height:1.5;margin-bottom:12px;background:var(--s3);border:1px solid var(--border);border-radius:8px;padding:10px 12px;">
      Lista nazw dokumentów trenera (zapis w bazie). <b>Upload plików i widok w apce klienta — w przygotowaniu.</b> Ankiety wysyłaj z Formularzy (apką lub PDF).
    </div>
    ${!docs.length?`<div style="text-align:center;padding:40px 20px;background:var(--s3);border-radius:12px;border:1px dashed var(--border2);">
      <div style="font-size:40px;margin-bottom:12px;">📂</div>
      <div style="font-size:13px;font-weight:600;margin-bottom:6px;">Brak wpisów</div>
      <div style="font-size:11px;color:var(--muted);">Dodaj nazwę dokumentu / notatkę dla siebie (bez pliku).</div>
      <button class="btn btn-ghost btn-sm" style="margin-top:14px;" onclick="addClientDoc('${c.id}')">+ Dodaj nazwę</button>
    </div>`:
    docs.map(d=>`
      <div style="display:flex;align-items:center;gap:12px;padding:10px 12px;background:var(--s3);border-radius:10px;margin-bottom:8px;">
        <div style="width:40px;height:40px;border-radius:8px;background:var(--s4);display:flex;align-items:center;justify-content:center;font-size:20px;flex-shrink:0;">${typeIcon[d.type]||'📁'}</div>
        <div style="flex:1;overflow:hidden;">
          <div style="font-size:12px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(d.name||'')}</div>
          <div style="font-size:10px;color:var(--muted);">${escHtml(d.date||'')}${d.size&&d.size!=='—'?' · '+escHtml(d.size):''}</div>
          ${d.note?`<div style="font-size:10px;color:var(--muted2);font-style:italic;">${escHtml(d.note)}</div>`:''}
        </div>
        <button type="button" onclick="delClientDoc('${escHtml(c.id)}','${escHtml(d.id)}')" style="background:none;border:none;color:var(--red);cursor:pointer;font-size:16px;padding:4px;" title="Usuń">🗑</button>
      </div>`).join('')}`;
}
function addClientDoc(clientId){
  const name=prompt('Nazwa / opis dokumentu (bez uploadu pliku):');if(!name)return;
  const type=name.endsWith('.pdf')?'pdf':name.match(/\.(jpg|png|jpeg)/i)?'image':'other';
  const note=prompt('Notatka (opcjonalne):','')||'';
  if(!window.CLIENT_DOCS[clientId])window.CLIENT_DOCS[clientId]=[];
  const docItem=withTrainer({
    id:newId('doc'),clientId,name,type,note,
    date:new Date().toISOString().split('T')[0],
    size:'—',
    createdAt:new Date().toISOString()
  });
  window.CLIENT_DOCS[clientId].push(docItem);
  persistById('clientDocs',docItem);
  const c=CL.find(x=>x.id===clientId);if(c)renderCPDocuments(c);
}
function delClientDoc(clientId,docId){
  if(!confirm('Usunąć dokument?'))return;
  window.CLIENT_DOCS[clientId]=(window.CLIENT_DOCS[clientId]||[]).filter(x=>x.id!==docId);
  if(window._db){try{window._del(window._doc(window._db,'clientDocs',docId));}catch(e){}}
  const c=CL.find(x=>x.id===clientId);if(c)renderCPDocuments(c);
}

// ══════════════════════════════════════════════════════
// CP — SETTINGS (ustawienia per klient jak w Everfit)
// ══════════════════════════════════════════════════════
function toggleClientFeature(clientId,feature,tab){
  const c=CL.find(x=>x.id===clientId);if(!c)return;
  if(!c.clientSettings)c.clientSettings={};
  const defaults={training:true,tasks:true,messages:true,progressPhoto:true,bodyMetrics:true};
  const cur=c.clientSettings[feature]!==undefined?!!c.clientSettings[feature]:!!defaults[feature];
  c.clientSettings[feature]=!cur;
  persistById('clients',c);
  if(tab)setCPTab(tab);
  else renderCPSettings(c);
  notify(feature+' '+(c.clientSettings[feature]?'włączone':'wyłączone'));
}
function renderCPSettings(c){
  if(!c.clientSettings)c.clientSettings={};
  const s=c.clientSettings;
  // Tylko funkcje faktycznie respektowane w apce (progressPhoto, bodyMetrics).
  // foodJournal / macros / mealPlan usunięte — były stubami bez implementacji.
  const feat=[
    {key:'progressPhoto',label:'Zdjęcia postępu',desc:'Klient może dodawać zdjęcia sylwetki w Progress',icon:'📸',default:true},
    {key:'bodyMetrics',label:'Pomiary ciała',desc:'Masa, obwody i Garmin w Progress klienta (treningi zostają)',icon:'📏',default:true},
  ];
  const coming=[
    {icon:'🥗',label:'Dziennik żywieniowy',desc:'W przygotowaniu — nie włączamy przełącznika, żeby nie obiecywać funkcji'},
    {icon:'📎',label:'Upload dokumentów',desc:'W przygotowaniu — dziś tylko lista nazw u trenera'},
  ];
  const toggle=(key,defaultVal)=>{
    const on=s[key]!==undefined?s[key]:defaultVal;
    return `<div onclick="toggleClientFeature('${c.id}','${key}','features')" style="width:40px;height:22px;border-radius:11px;background:${on?'var(--accent)':'var(--s4)'};cursor:pointer;position:relative;transition:background 0.2s;flex-shrink:0;">
      <div style="width:16px;height:16px;border-radius:50%;background:${on?'#0a0a0a':'var(--muted)'};position:absolute;top:3px;left:${on?'21px':'3px'};transition:left 0.2s;"></div>
    </div>`;
  };
  document.getElementById('cp-body').innerHTML=`
    <div class="cp-section-title">FUNKCJE W APLIKACJI KLIENTA</div>
    <div style="font-size:11px;color:var(--muted);margin-bottom:14px;">Przełączniki tylko dla funkcji, które realnie działają. Reszta nawigacji klienta: Ustawienia → Aplikacja klienta.</div>
    ${feat.map(f=>{
      const on=s[f.key]!==undefined?s[f.key]:f.default;
      return `<div style="display:flex;align-items:center;gap:12px;padding:12px 0;border-bottom:1px solid var(--border);">
        <div style="width:36px;height:36px;border-radius:10px;background:var(--s3);display:flex;align-items:center;justify-content:center;font-size:18px;flex-shrink:0;">${f.icon}</div>
        <div style="flex:1;">
          <div style="font-size:13px;font-weight:600;color:${on?'var(--text)':'var(--muted)'};">${f.label}</div>
          <div style="font-size:11px;color:var(--muted);">${f.desc}</div>
        </div>
        ${toggle(f.key,f.default)}
      </div>`;
    }).join('')}
    <div style="margin-top:18px;" class="cp-section-title">W PRZYGOTOWANIU</div>
    ${coming.map(f=>`<div style="display:flex;align-items:center;gap:12px;padding:12px 0;border-bottom:1px solid var(--border);opacity:0.75;">
      <div style="width:36px;height:36px;border-radius:10px;background:var(--s3);display:flex;align-items:center;justify-content:center;font-size:18px;flex-shrink:0;">${f.icon}</div>
      <div style="flex:1;">
        <div style="font-size:13px;font-weight:600;color:var(--muted);">${f.label}</div>
        <div style="font-size:11px;color:var(--muted);">${f.desc}</div>
      </div>
      <span class="pill pill-muted" style="font-size:9px;">WKRÓTCE</span>
    </div>`).join('')}

    <div style="margin-top:20px;" class="cp-section-title">USTAWIENIA JEDNOSTEK</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:16px;">
      <div>
        <div style="font-size:11px;color:var(--muted);margin-bottom:4px;">Waga</div>
        <select class="form-select" style="font-size:12px;" onchange="updateClientUnit('${c.id}','weightUnit',this.value)">
          <option value="kg" ${(s.weightUnit||'kg')==='kg'?'selected':''}>kg</option>
          <option value="lbs" ${s.weightUnit==='lbs'?'selected':''}>lbs</option>
        </select>
      </div>
      <div>
        <div style="font-size:11px;color:var(--muted);margin-bottom:4px;">Wymiary</div>
        <select class="form-select" style="font-size:12px;" onchange="updateClientUnit('${c.id}','dimUnit',this.value)">
          <option value="cm" ${(s.dimUnit||'cm')==='cm'?'selected':''}>cm</option>
          <option value="in" ${s.dimUnit==='in'?'selected':''}>inch</option>
        </select>
      </div>
    </div>

    <div class="cp-section-title">STREFA CZASOWA</div>
    <select class="form-select" style="font-size:12px;margin-bottom:16px;" onchange="updateClientUnit('${c.id}','timezone',this.value)">
      ${['Europe/Warsaw','Europe/London','America/New_York','America/Chicago','America/Los_Angeles','Asia/Tokyo','Australia/Sydney']
        .map(tz=>`<option value="${tz}" ${(s.timezone||'Europe/Warsaw')===tz?'selected':''}>${tz.replace('_',' ')}</option>`).join('')}
    </select>

    <div class="cp-section-title" style="margin-top:20px;">ZARZĄDZANIE KLIENTEM</div>
    ${c.status==='archived'
      ?`<button class="btn btn-primary btn-sm" style="width:100%;margin-bottom:8px;" onclick="restoreClient('${c.id}')">↩ Przywróć klienta</button>`
      :`<button class="btn btn-danger btn-sm" style="width:100%;margin-bottom:8px;" onclick="archiveClient('${c.id}')">🗃 Zarchiwizuj klienta</button>`}
    <button class="btn btn-ghost btn-sm" style="width:100%;color:var(--red);" onclick="deleteClientPermanently('${c.id}')">🗑 Usuń klienta na zawsze</button>`;
}
function updateClientUnit(clientId,key,value){
  const c=CL.find(x=>x.id===clientId);if(!c)return;
  if(!c.clientSettings)c.clientSettings={};
  c.clientSettings[key]=value;
  persistById('clients',c);
  notify('Zapisano');
}



// ════════════════════════════════════════
// PODSUMOWANIE START + MONITORING PROGRESU
// ════════════════════════════════════════

const JOURNEY_ACT_MULT={sedentary:1.2,light:1.375,moderate:1.55,active:1.725,very_active:1.9};
const JOURNEY_GOAL_DELTA={redukcja:-300,masa:300,sila:0,kondycja:0,atletyzm:0,rehab:0};
const JOURNEY_MACRO_PCT={
  masa:{p:35,f:25,c:40},redukcja:{p:40,f:30,c:30},sila:{p:35,f:25,c:40},
  kondycja:{p:30,f:30,c:40},atletyzm:{p:30,f:25,c:45},rehab:{p:30,f:30,c:40}
};

function estimateClientMacros(c,opts){
  const o=opts||{};
  if(c&&c.macros&&c.macros.targetKcal&&!o.force){
    return{...c.macros,source:'saved'};
  }
  const weight=parseFloat(o.weight!=null?o.weight:(c&&c.weight))||0;
  const height=parseFloat(o.height!=null?o.height:(c&&c.height))||0;
  const age=parseFloat(o.age!=null?o.age:(c&&c.age))||30;
  const gender=(typeof normalizeClientGender==='function'?normalizeClientGender(o.gender||(c&&c.gender)):(o.gender||(c&&c.gender)))||'M';
  if(!weight||!height)return null;
  const bmr=gender==='K'?(10*weight+6.25*height-5*age-161):(10*weight+6.25*height-5*age+5);
  const actKey=String((c&&c.activityLevel)||'moderate').toLowerCase();
  const mult=JOURNEY_ACT_MULT[actKey]||1.55;
  const goal=String((c&&c.goal)||'masa').toLowerCase();
  const delta=JOURNEY_GOAL_DELTA[goal]!=null?JOURNEY_GOAL_DELTA[goal]:0;
  const pct=JOURNEY_MACRO_PCT[goal]||JOURNEY_MACRO_PCT.masa;
  const tdee=Math.round(bmr*mult);
  const target=tdee+delta;
  return{
    tdee,targetKcal:target,
    proteinG:Math.round(target*(pct.p/100)/4),
    fatG:Math.round(target*(pct.f/100)/9),
    carbG:Math.round(target*(pct.c/100)/4),
    activityMult:mult,goalDelta:delta,macroPct:pct,weight,
    source:'estimate',updatedAt:new Date().toISOString()
  };
}
window.estimateClientMacros=estimateClientMacros;

function journeyIntakeHighlights(c){
  const state=typeof clientIntakeFormState==='function'?clientIntakeFormState(c.id):null;
  const send=state&&state.filledSend;
  const out={filled:!!(state&&state.filled),pending:!!(state&&state.pending),rows:[]};
  if(!send){
    out.rows.push({k:'Status ankiety',v:state&&state.pending?'Wysłana — czekamy na klienta':(state&&state.sent?'Wysłana':'Nie wypełniona')});
    if(c.goal)out.rows.push({k:'Cel (z profilu)',v:({masa:'Budowa masy',sila:'Siła',redukcja:'Redukcja',kondycja:'Kondycja'})[c.goal]||c.goal});
    if(c.level)out.rows.push({k:'Poziom',v:({poczatkujacy:'Początkujący',sredni:'Średni',zaawansowany:'Zaawansowany'})[c.level]||c.level});
    if(c.trainingFreq)out.rows.push({k:'Dni/tydzień',v:String(c.trainingFreq)});
    if(c.injuries)out.rows.push({k:'Kontuzje / ograniczenia',v:String(c.injuries)});
    return out;
  }
  const qs=typeof formQuestionsForSend==='function'?formQuestionsForSend(send):(send.questions||[]);
  const map=typeof formSendAnswersMap==='function'?formSendAnswersMap(send):(send.answers||{});
  (qs||[]).slice(0,8).forEach(q=>{
    if(!q)return;
    const raw=map[q.id];
    const val=typeof formatFormAnswer==='function'?formatFormAnswer(q,raw):(raw!=null&&String(raw).trim()!==''?String(raw):'—');
    out.rows.push({k:q.label||q.id,v:val});
  });
  return out;
}

function journeyPlanHighlights(c){
  const plan=typeof latestClientPlan==='function'?latestClientPlan(c.id):((window.PL||[]).filter(p=>p.clientId===c.id)[0]||null);
  if(!plan)return{hasPlan:false,plan:null,days:[]};
  const days=(plan.days||[]).map(d=>({
    label:d.d||d.day||d.name||'Dzień',
    focus:d.focus||d.name||'',
    exCount:(d.exercises||d.ex||[]).length
  }));
  return{hasPlan:true,plan,days,method:plan.method||'',duration:plan.duration||plan.weeks||''};
}

function buildOnboardNextSteps(c,ctx){
  const steps=[];
  const intake=ctx.intake||{};
  const plan=ctx.plan||{};
  const macros=ctx.macros;
  if(!intake.filled)steps.push({prio:'high',text:'Dokończ ankietę wstępną — bez niej cel, poziom i ograniczenia są niekompletne.'});
  if(!plan.hasPlan)steps.push({prio:'high',text:'Przypisz / wygeneruj plan treningowy dopasowany do ankiety i stażu.'});
  else if(plan.days&&plan.days.length&&typeof scheduleClientPlanToCalendar==='function'){
    const sess=(window.SE||[]).filter(s=>s.clientId===c.id).length;
    if(sess<3)steps.push({prio:'med',text:'Wrzuć plan do kalendarza (4 tyg.), żeby klient widział kolejne treningi w apce.'});
  }
  if(!macros)steps.push({prio:'med',text:'Policz makro w Kalkulatorze i wyślij klientowi (zapisze się w profilu).'});
  else if(macros.source==='estimate')steps.push({prio:'low',text:'Makro jest szacunkowe — potwierdź w Kalkulatorze i wyślij klientowi.'});
  if(!(c.weight&&c.height))steps.push({prio:'med',text:'Uzupełnij wagę i wzrost (pomiary bazowe) — potrzebne do makro i monitoringu.'});
  steps.push({prio:'low',text:'Umów pierwszy check-in za 7 dni — punkt startowy do oceny progresu.'});
  steps.push({prio:'low',text:'Wyjaśnij klientowi metodę i cele prostym językiem (ściągawka / „Jak wytłumaczyć klientowi”).'});
  return steps.slice(0,6);
}

function buildMonitorVerdict(c){
  const signals=[];
  const goal=String(c.goal||'masa').toLowerCase();
  const massDelta=typeof cpMetricDeltaPct==='function'?cpMetricDeltaPct(c.id,'mg1','m1'):null;
  const bfDelta=typeof cpMetricDeltaPct==='function'?cpMetricDeltaPct(c.id,'mg1','m2'):null;
  const squatDelta=typeof cpMetricDeltaPct==='function'?cpMetricDeltaPct(c.id,'mg3','m1'):null;
  const adh30=typeof cpClientAdherence==='function'?cpClientAdherence(c.id,30):{pct:0,logged:0,assigned:0};
  const adh7=typeof cpClientAdherence==='function'?cpClientAdherence(c.id,7):{pct:0,logged:0,assigned:0};
  const checkins=typeof cpCheckinTrendPoints==='function'?cpCheckinTrendPoints(c.id):[];
  let checkTrend=null;
  if(checkins.length>=2){
    const a=checkins[checkins.length-1].v;
    const b=checkins[Math.max(0,checkins.length-3)].v;
    checkTrend=a-b;
  }
  const vol=typeof clientWeeklyVolumeStats==='function'?clientWeeklyVolumeStats(c.id,6):null;
  const plans=(window.PL||[]).filter(p=>p.clientId===c.id);
  const sessions=(window.SE||[]).filter(s=>s.clientId===c.id).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  const lastDate=sessions[0]&&sessions[0].date;
  const daysSince=lastDate?Math.round((Date.now()-new Date(lastDate+'T12:00:00').getTime())/86400000):null;
  const insights=typeof buildClientInsight==='function'?buildClientInsight(c,sessions,plans,daysSince):[];

  const logged=sessions.filter(s=>s&&(typeof isLoggedWorkout==='function'?isLoggedWorkout(s):(s.source==='client'||s.source==='live'||(Array.isArray(s.exercises)&&s.exercises.length))));
  const recent=logged.slice(0,3);
  const prev=logged.slice(3,6);
  const avgNum=(arr,fn)=>{const xs=arr.map(fn).filter(n=>typeof n==='number'&&isFinite(n));return xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;};
  const volOf=s=>parseFloat(s.volume)||0;
  const fbOf=s=>parseFloat(s.feedback)||0;
  const volNow=avgNum(recent,volOf),volPrev=avgNum(prev,volOf);
  const fbNow=avgNum(recent,fbOf),fbPrev=avgNum(prev,fbOf);

  let score=0; // >0 progress, <0 regress
  if(massDelta!=null){
    if(goal==='redukcja'){
      if(massDelta< -0.5){score+=2;signals.push({tone:'good',label:'Masa ciała',text:`Spadek ${Math.abs(massDelta)}% vs poprzedni pomiar — zgodne z redukcją.`});}
      else if(massDelta>1){score-=2;signals.push({tone:'bad',label:'Masa ciała',text:`Wzrost ${massDelta}% — sprawdź deficyt / adherence żywieniową.`});}
      else signals.push({tone:'neutral',label:'Masa ciała',text:`Zmiana ${massDelta}% — stabilnie; obserwuj trend 2–3 pomiarów.`});
    }else if(goal==='masa'||goal==='sila'){
      if(massDelta>0.5){score+=2;signals.push({tone:'good',label:'Masa ciała',text:`Wzrost ${massDelta}% — dobry sygnał przy budowie masy / sile.`});}
      else if(massDelta< -1){score-=1;signals.push({tone:'warn',label:'Masa ciała',text:`Spadek ${Math.abs(massDelta)}% — upewnij się, że nadwyżka kaloryczna i regeneracja są OK.`});}
      else signals.push({tone:'neutral',label:'Masa ciała',text:`Zmiana ${massDelta}% — powoli; to nie musi być problem.`});
    }else{
      signals.push({tone:'neutral',label:'Masa ciała',text:massDelta!=null?`Zmiana ${massDelta}%.`:'Brak drugiego pomiaru masy.'});
    }
  }else signals.push({tone:'neutral',label:'Masa ciała',text:'Za mało pomiarów masy (potrzeba ≥2).'});

  if(bfDelta!=null){
    if(bfDelta< -1){score+=1;signals.push({tone:'good',label:'% tkanki tłuszczowej',text:`Spadek ${Math.abs(bfDelta)}%.`});}
    else if(bfDelta>2){score-=1;signals.push({tone:'warn',label:'% tkanki tłuszczowej',text:`Wzrost ${bfDelta}% — warto skorygować makro / NEAT.`});}
  }

  if(squatDelta!=null){
    if(squatDelta>0){score+=2;signals.push({tone:'good',label:'Siła (przysiad 1RM)',text:`+${squatDelta}% — progres siłowy.`});}
    else if(squatDelta< -3){score-=2;signals.push({tone:'bad',label:'Siła (przysiad 1RM)',text:`${squatDelta}% — możliwy regres; sprawdź objętość i sen.`});}
    else signals.push({tone:'neutral',label:'Siła (przysiad 1RM)',text:`${squatDelta}% — plateau / szum pomiaru.`});
  }

  if(adh30.assigned||adh30.logged){
    const adhMin=typeof CP_OV_ADH_MIN==='number'?CP_OV_ADH_MIN:4;
    const adhOk=typeof cpAdhSampleOk==='function'?cpAdhSampleOk(adh30):Number(adh30.assigned||0)>=adhMin;
    if(!adhOk){
      signals.push({tone:'neutral',label:'Regularność 30 dni',text:`Za mało danych (${adh30.logged}/${adh30.assigned||0} z min. ${adhMin} treningów).`});
    }else if(adh30.pct>=75){score+=2;signals.push({tone:'good',label:'Regularność 30 dni',text:`${adh30.pct}% (${adh30.logged}/${adh30.assigned}) — solidna regularność.`});}
    else if(adh30.pct>=50){score+=0;signals.push({tone:'warn',label:'Regularność 30 dni',text:`${adh30.pct}% — średnio; uprość plan albo usuń bariery.`});}
    else{score-=2;signals.push({tone:'bad',label:'Regularność 30 dni',text:`${adh30.pct}% — ryzyko regresu przez brak bodźca.`});}
  }
  if(adh7.logged===0&&adh7.assigned>0){
    score-=1;signals.push({tone:'warn',label:'Ostatni tydzień',text:`0 z ${adh7.assigned} zaplanowanych — krótki kontakt check-inowy.`});
  }
  if(daysSince!=null&&daysSince>10){
    score-=2;signals.push({tone:'bad',label:'Nieobecność',text:`Brak sesji od ${daysSince} dni.`});
  }
  if(checkTrend!=null){
    if(checkTrend>=5){score+=1;signals.push({tone:'good',label:'Check-in',text:`Samopoczucie ↑ (+${Math.round(checkTrend)} pkt).`});}
    else if(checkTrend<=-8){score-=2;signals.push({tone:'bad',label:'Check-in',text:`Samopoczucie ↓ (${Math.round(checkTrend)} pkt) — obniż intensywność / dopytaj o sen i stres.`});}
  }
  if(volNow!=null&&volPrev!=null&&volPrev>0){
    const d=Math.round(((volNow-volPrev)/volPrev)*100);
    if(d<=-20){score-=1;signals.push({tone:'warn',label:'Objętość sesji',text:`Ostatnie treningi ${d}% vs wcześniejsze — możliwy spadek bodźca albo zmęczenie.`});}
    else if(d>=15){score+=1;signals.push({tone:'good',label:'Objętość sesji',text:`Objętość ↑ ${d}% — idziemy do przodu, pilnuj regeneracji.`});}
  }
  if(fbNow!=null&&fbPrev!=null&&fbPrev>0){
    const d=+(fbNow-fbPrev).toFixed(1);
    if(d<=-1){score-=1;signals.push({tone:'bad',label:'Ocena treningu',text:`Średnia ocena ${fbNow.toFixed(1)}/5 (↓ ${Math.abs(d)}) — sesje idą gorzej; skróć objętość albo dopytaj.`});}
    else if(d>=0.6){score+=1;signals.push({tone:'good',label:'Ocena treningu',text:`Ocena sesji ↑ do ${fbNow.toFixed(1)}/5.`});}
  }

  let verdict='stabilnie';
  let verdictTone='neutral';
  if(score>=3){verdict='progres';verdictTone='good';}
  else if(score<=-3){verdict='regres';verdictTone='bad';}
  else if(score<=-1){verdict='ryzyko stagnacji';verdictTone='warn';}

  const next=[];
  if(verdict==='progres'){
    next.push('Idziemy w dobrą stronę — utrzymaj volume w MAV; dokładaj obciążenie tylko gdy RPE/RIR na to pozwala.');
    next.push('Zaplanuj deload za 1–2 tygodnie, zanim pojawi się plateau.');
  }else if(verdict==='regres'){
    next.push('Zła strona — skróć objętość o ~20–30% na 7–10 dni i wróć do MEV.');
    next.push('Zweryfikuj sen, stres i makro — trening nie nadrobi deficytu regeneracji.');
    next.push('Napisz krótką wiadomość / wyślij check-in, żeby złapać kontekst poza siłownią.');
  }else{
    next.push('Zbierz jeszcze 1–2 pomiary i check-in — decyzje opieraj na trendzie, nie na jednym punkcie.');
    if(adh30.pct<75)next.push('Popraw adherencję (mniej dni albo krótsze sesje), zanim zwiększysz objętość.');
    if(!massDelta&&!squatDelta)next.push('Uzupełnij pomiary masy i siły bazowej — bez nich monitoring jest ślepy.');
  }
  const bmiSt=typeof clientBmiStatus==='function'?clientBmiStatus(c.weight||(typeof clientLatestMetricWeight==='function'?clientLatestMetricWeight(c.id):null),c.height):null;
  if(bmiSt&&bmiSt.overweight&&bmiSt.tips[0]){
    next.push((bmiSt.obese?'Otyłość':'Nadwaga')+' (BMI '+(bmiSt.bmi||'?')+'): '+bmiSt.tips[0]);
  }
  insights.forEach(i=>{if(i&&i.text)next.push(i.text.replace(/^[^—]*—\s*/,''));});

  return{
    verdict,verdictTone,score,signals,next:next.slice(0,7),
    stats:{massDelta,bfDelta,squatDelta,adh30,adh7,daysSince,checkTrend,vol,bmi:bmiSt&&bmiSt.bmi,bmiLabel:bmiSt&&bmiSt.label}
  };
}
window.buildMonitorVerdict=buildMonitorVerdict;

function monitorWeekKey(d){
  const dt=d?new Date(d):new Date();
  const t=new Date(Date.UTC(dt.getFullYear(),dt.getMonth(),dt.getDate()));
  const day=t.getUTCDay()||7;
  t.setUTCDate(t.getUTCDate()+4-day);
  const yStart=new Date(Date.UTC(t.getUTCFullYear(),0,1));
  const wk=Math.ceil((((t-yStart)/86400000)+1)/7);
  return t.getUTCFullYear()+'-W'+String(wk).padStart(2,'0');
}

function clientMonitorContextForAI(clientId){
  const c=(window.CL||[]).find(x=>x&&x.id===clientId);
  if(!c||typeof buildMonitorVerdict!=='function')return'';
  const v=buildMonitorVerdict(c);
  if(!v)return'';
  const dir=v.verdict==='progres'?'DOBRA STRONA — utrzymuj kurs'
    :(v.verdict==='regres'?'ZŁA STRONA — korekta teraz'
    :(v.verdict==='ryzyko stagnacji'?'UWAGA — ryzyko stagnacji':'STABILNIE — zbieraj dane'));
  const lines=['=== STRAŻNIK POSTĘPÓW (OBOWIĄZKOWE) ==='];
  lines.push('Werdykt: '+String(v.verdict||'').toUpperCase()+' (score '+(v.score??'?')+'). '+dir+'.');
  (v.signals||[]).forEach(s=>lines.push('- ['+(s.tone||'')+'] '+(s.label||'')+': '+(s.text||'')));
  if(v.next&&v.next.length){
    lines.push('Jak zrobić, żeby było dobrze:');
    v.next.forEach(t=>lines.push('- '+t));
  }
  lines.push('Powiedz trenerowi wprost: czy idziemy w dobrą czy złą stronę. Podaj 2–4 konkretne korekty planu / obciążenia / adherencji. Nie bądź ogólnikowy.');
  return lines.join('\n')+'\n';
}
window.clientMonitorContextForAI=clientMonitorContextForAI;

function maybeNotifyTrainerMonitor(clientId,source){
  const c=(window.CL||[]).find(x=>x&&x.id===clientId);
  if(!c||typeof buildMonitorVerdict!=='function')return null;
  const v=buildMonitorVerdict(c);
  if(!v)return v;
  const src=source||'auto';
  if(v.verdict==='stabilnie')return v;
  if(v.verdict==='progres'&&src!=='session')return v;
  if(typeof addNotification!=='function')return v;
  const key='monitor_'+clientId+'_'+v.verdict+'_'+monitorWeekKey();
  const list=typeof allNotifs==='function'?allNotifs():(window.NOTIFICATIONS||[]);
  if((list||[]).some(n=>n&&(n.id===key||n.autoKey===key)))return v;
  const title=v.verdict==='progres'?'Idziemy w dobrą stronę'
    :(v.verdict==='regres'?'Regres — korekta planu':'Ryzyko stagnacji');
  const advice=(v.next||[]).slice(0,2).join(' ');
  addNotification(v.verdict==='regres'?'alert':'system',title,(c.name||'Klient')+' · '+advice,'clients',key);
  return v;
}
window.maybeNotifyTrainerMonitor=maybeNotifyTrainerMonitor;
window.trainerWatchdogAfterSession=(id)=>maybeNotifyTrainerMonitor(id,'session');

function buildClientJourneySummary(clientId,mode){
  const c=(window.CL||[]).find(x=>x.id===clientId);
  if(!c)return null;
  const m=mode==='monitor'?'monitor':'onboard';
  const intake=journeyIntakeHighlights(c);
  const plan=journeyPlanHighlights(c);
  const macros=estimateClientMacros(c);
  const monitor=m==='monitor'?buildMonitorVerdict(c):null;
  const next=m==='monitor'?(monitor.next||[]):buildOnboardNextSteps(c,{intake,plan,macros});
  return{client:c,mode:m,intake,plan,macros,monitor,next,generatedAt:new Date().toISOString()};
}
window.buildClientJourneySummary=buildClientJourneySummary;

function renderClientJourneyHTML(summary){
  if(!summary||!summary.client)return'<div class="client-journey" style="padding:24px;color:var(--text-label);">Brak danych klienta.</div>';
  const c=summary.client;
  const esc=(typeof escHtml==='function'?escHtml:(s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')));
  const goalLbl=({masa:'Budowa masy',sila:'Wzrost siły',redukcja:'Redukcja',kondycja:'Kondycja',atletyzm:'Atletyzm',rehab:'Rehab'})[c.goal]||c.goal||'—';
  const levelLbl=({poczatkujacy:'Początkujący',sredni:'Średni',zaawansowany:'Zaawansowany'})[c.level]||c.level||'—';
  const row=(k,v)=>`<div class="cj-row"><span class="cj-k">${esc(k)}</span><span class="cj-v">${esc(v)}</span></div>`;
  let hero='';
  if(summary.mode==='monitor'&&summary.monitor){
    const v=summary.monitor;
    hero=`<div class="cj-verdict cj-verdict-${esc(v.verdictTone||'neutral')}">
      <div class="cj-verdict-lbl">Werdykt monitoringu</div>
      <div class="cj-verdict-val">${esc(v.verdict.toUpperCase())}</div>
      <div class="cj-verdict-sub">Na podstawie pomiarów, adherencji, check-inów i planu</div>
    </div>`;
  }else{
    hero=`<div class="cj-verdict cj-verdict-neutral">
      <div class="cj-verdict-lbl">Podsumowanie startowe</div>
      <div class="cj-verdict-val">PLAN · ANKIETA · MAKRO</div>
      <div class="cj-verdict-sub">Co ustalone + co zrobić dalej z klientem</div>
    </div>`;
  }
  const intakeHtml=`<div class="cj-card"><div class="cj-h">Ankieta wstępna</div>
    ${summary.intake.rows.map(r=>row(r.k,r.v)).join('')||'<div class="cj-empty">Brak odpowiedzi — wyślij ankietę.</div>'}
  </div>`;
  const plan=summary.plan;
  const planHtml=`<div class="cj-card"><div class="cj-h">Plan treningowy</div>
    ${plan.hasPlan?`
      ${row('Nazwa',plan.plan.name||'—')}
      ${row('Metoda',plan.method||'—')}
      ${row('Czas',plan.duration?plan.duration+' tyg.':'—')}
      <div class="cj-days">${(plan.days||[]).map(d=>`<div class="cj-day"><b>${esc(d.label)}</b> ${esc(d.focus||'')} <span>${d.exCount?d.exCount+' ćw.':'—'}</span></div>`).join('')}</div>
    `:'<div class="cj-empty">Brak przypisanego planu.</div>'}
  </div>`;
  const mac=summary.macros;
  const macrosHtml=`<div class="cj-card"><div class="cj-h">Makro / energia ${mac&&mac.source==='estimate'?'(szacunek)':''}</div>
    ${mac?`
      ${row('TDEE',mac.tdee+' kcal')}
      ${row('Cel kcal',mac.targetKcal+' kcal')}
      ${row('Białko',mac.proteinG+' g')}
      ${row('Tłuszcze',mac.fatG+' g')}
      ${row('Węglowodany',mac.carbG+' g')}
      ${row('Woda (min.)',mac.weight?((Math.round(mac.weight*0.035*10)/10)+' l/dzień'):'—')}
      ${mac.source==='estimate'?'<div class="cj-note">Szacunek z danych klienta — potwierdź w Kalkulatorze i wyślij, żeby zapisać.</div>':`<div class="cj-note">Zapisano ${mac.updatedAt?new Date(mac.updatedAt).toLocaleDateString('pl'):''}.</div>`}
    `:'<div class="cj-empty">Brak wagi/wzrostu — nie da się policzyć makro.</div>'}
  </div>`;
  let monitorHtml='';
  if(summary.mode==='monitor'&&summary.monitor){
    monitorHtml=`<div class="cj-card"><div class="cj-h">Sygnały progres / regres</div>
      <div class="cj-signals">${summary.monitor.signals.map(s=>`<div class="cj-sig cj-sig-${esc(s.tone||'neutral')}"><b>${esc(s.label)}</b><span>${esc(s.text)}</span></div>`).join('')}</div>
    </div>`;
  }
  const nextHtml=`<div class="cj-card cj-next"><div class="cj-h">Co dalej — wskazówki</div>
    <ol class="cj-ol">${(summary.next||[]).map(t=>`<li>${esc(typeof t==='string'?t:(t.text||''))}</li>`).join('')}</ol>
  </div>`;
  const when=new Date(summary.generatedAt||Date.now()).toLocaleString('pl');
  return`<div class="client-journey" id="client-journey-root">
    <div class="cj-top">
      <div>
        <div class="cj-name">${esc(c.name)}</div>
        <div class="cj-meta">${esc(goalLbl)} · ${esc(levelLbl)}${c.age?' · '+c.age+' lat':''}${c.weight?' · '+c.weight+' kg':''}</div>
      </div>
      <div class="cj-date">${esc(when)}</div>
    </div>
    ${hero}
    <div class="cj-grid">${intakeHtml}${planHtml}${macrosHtml}</div>
    ${monitorHtml}
    ${nextHtml}
    <div class="cj-foot">Progress Live — podsumowanie dla trenera i klienta · możesz wydrukować / zapisać jako PDF</div>
  </div>`;
}
window.renderClientJourneyHTML=renderClientJourneyHTML;

function openClientJourneySummary(clientId,mode){
  const id=clientId||window.cpClientId;
  if(!id){if(typeof notify==='function')notify('Wybierz klienta');return;}
  const summary=buildClientJourneySummary(id,mode||'onboard');
  if(!summary){if(typeof notify==='function')notify('Nie znaleziono klienta');return;}
  try{if(typeof closeClientProfile==='function')closeClientProfile();}catch(e){}
  try{if(typeof closeM==='function')closeM('m-report');}catch(e){}
  const html=renderClientJourneyHTML(summary);
  const box=document.getElementById('report-container');
  const title=document.getElementById('report-overlay-title');
  const ov=document.getElementById('report-overlay');
  if(!box||!ov){if(typeof notify==='function')notify('Brak podglądu raportu');return;}
  box.innerHTML=html;
  if(title)title.textContent=(summary.mode==='monitor'?'MONITORING — ':'PODSUMOWANIE START — ')+String(summary.client.name||'').toUpperCase();
  ov.style.display='flex';
}
window.openClientJourneySummary=openClientJourneySummary;
window.openClientOnboardSummary=(id)=>openClientJourneySummary(id,'onboard');
window.openClientMonitorSummary=(id)=>openClientJourneySummary(id,'monitor');
