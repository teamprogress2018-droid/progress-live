// ════════════════════════════════════════
// WORKOUT LIBRARY
// ════════════════════════════════════════
const CAT_LABELS={sila:'Siła',hipertrofia:'Hipertrofia',cardio:'Cardio / HIIT',mobilnosc:'Mobilność',fbw:'Full Body'};
const CAT_COLORS={sila:'var(--orange)',hipertrofia:'var(--accent)',cardio:'var(--red)',mobilnosc:'var(--teal)',fbw:'var(--blue)'};
const LEVEL_LABELS={poczatkujacy:'Początkujący',sredni:'Średni',zaawansowany:'Zaawansowany'};
const LEVEL_PILLS={poczatkujacy:'pill-teal',sredni:'pill-blue',zaawansowany:'pill-purple'};

function allWorkouts(){return[...DEMO_WORKOUTS,...WO];}

function filteredWorkouts(){
  const all=allWorkouts();
  const search=(document.getElementById('wl-search')||{}).value||'';
  const filPoziom=(document.getElementById('wl-fil-poziom')||{}).value||'';
  const filSprzet=(document.getElementById('wl-fil-sprzet')||{}).value||'';
  let res=all.filter(w=>{
    if(search&&!w.name.toLowerCase().includes(search.toLowerCase())&&!(w.desc||'').toLowerCase().includes(search.toLowerCase())) return false;
    if(filPoziom&&w.level!==filPoziom) return false;
    if(filSprzet&&w.equip!==filSprzet) return false;
    if(wlNav==='all') return true;
    if(wlNav==='moje') return w.type==='moje';
    if(wlNav==='demo') return w.type==='demo';
    if(['sila','hipertrofia','cardio','mobilnosc','fbw'].includes(wlNav)) return w.cat===wlNav;
    if(['poczatkujacy','sredni','zaawansowany'].includes(wlNav)) return w.level===wlNav;
    return true;
  });
  // sort
  if(wlSort==='nazwa') res.sort((a,b)=>a.name.localeCompare(b.name));
  else if(wlSort==='cwiczenia') res.sort((a,b)=>(b.exercises||[]).length-(a.exercises||[]).length);
  else if(wlSort==='czas') res.sort((a,b)=>(b.time||0)-(a.time||0));
  else if(wlSort==='data') res.sort((a,b)=>(b.createdAt||'').localeCompare(a.createdAt||''));
  return res;
}

function updateWLCounts(){
  if(!document.getElementById('wl-cnt-all'))return;
  const all=allWorkouts();
  const cnt=(fn)=>all.filter(fn).length;
  document.getElementById('wl-cnt-all').textContent=all.length;
  document.getElementById('wl-cnt-moje').textContent=cnt(w=>w.type==='moje');
  document.getElementById('wl-cnt-demo').textContent=cnt(w=>w.type==='demo');
  ['sila','hipertrofia','cardio','mobilnosc','fbw'].forEach(c=>{
    const el=document.getElementById('wl-cnt-'+c);if(el)el.textContent=cnt(w=>w.cat===c);
  });
  ['poczatkujacy','sredni','zaawansowany'].forEach(l=>{
    const el=document.getElementById('wl-cnt-'+l);if(el)el.textContent=cnt(w=>w.level===l);
  });
}

function setWLNav(n){
  wlNav=n;
  document.querySelectorAll('.wl-nav-item').forEach(el=>el.classList.remove('active'));
  const el=document.getElementById('wl-nav-'+n);if(el)el.classList.add('active');
  renderWL();
}

function setWLView(v){
  if(!document.getElementById('wl-list-view'))return;
  wlView=v;
  document.getElementById('wl-list-view').style.display=v==='list'?'flex':'none';
  document.getElementById('wl-list-view').style.flexDirection='column';
  document.getElementById('wl-card-view').style.display=v==='grid'?'block':'none';
  document.getElementById('wl-view-list').className='btn btn-sm '+(v==='list'?'btn-primary':'btn-ghost');
  document.getElementById('wl-view-grid').className='btn btn-sm '+(v==='grid'?'btn-primary':'btn-ghost');
  renderWL();
}

function setWLSort(s){
  wlSort=s;
  document.querySelectorAll('.wl-filter-chip').forEach((el,i)=>el.classList.remove('active'));
  const map={nazwa:0,cwiczenia:1,czas:2,data:3};
  const chips=document.querySelectorAll('.wl-filter-chip');
  if(chips[map[s]])chips[map[s]].classList.add('active');
  renderWL();
}

function renderWL(){
  if(!document.getElementById('wl-card-body'))return;
  updateWLCounts();
  const res=filteredWorkouts();
  document.getElementById('wl-results-count').textContent=res.length+' '+(res.length===1?'trening':res.length<5?'treningi':'treningów');

  if(wlView==='list'){
    const body=document.getElementById('wl-list-body');
    if(!res.length){body.innerHTML='<div class="wl-empty"><div class="wl-empty-icon">🏋️</div><div class="wl-empty-title">Brak treningów</div><div class="wl-empty-sub">Dodaj pierwszy trening lub zmień filtry</div><button class="btn btn-primary" onclick="openM(\'m-workout\')">+ Nowy trening</button></div>';return;}
    body.innerHTML=res.map((w,i)=>`
      <div class="wl-list-row" style="animation-delay:${i*0.03}s" onclick="openWLDetail('${w.id}')">
        <div>
          <div style="font-size:13px;font-weight:700;">${w.name}</div>
          <div style="font-size:11px;color:var(--muted);margin-top:2px;">${(w.desc||'').substring(0,60)}${(w.desc||'').length>60?'…':''}</div>
        </div>
        <div><span class="pill" style="background:${CAT_COLORS[w.cat]}22;color:${CAT_COLORS[w.cat]};font-size:10px;">${CAT_LABELS[w.cat]||w.cat}</span></div>
        <div style="font-size:12px;color:var(--muted);">${(w.exercises||[]).length} ćwiczeń</div>
        <div style="font-size:12px;color:var(--muted);">${w.time||'—'} min</div>
        <div><span class="pill ${LEVEL_PILLS[w.level]||'pill-muted'}" style="font-size:10px;">${LEVEL_LABELS[w.level]||w.level}</span></div>
        <div style="font-size:12px;color:var(--muted);">${w.equip||'—'}</div>
        <div style="display:flex;gap:4px;">
          <button class="btn btn-ghost btn-sm" onclick="event.stopPropagation();openWLDetail('${w.id}')">Szczegóły</button>
        </div>
      </div>`).join('');
  } else {
    const body=document.getElementById('wl-card-body');
    if(!res.length){body.innerHTML='<div class="wl-empty" style="grid-column:1/-1;"><div class="wl-empty-icon">🏋️</div><div class="wl-empty-title">Brak treningów</div><div class="wl-empty-sub">Dodaj pierwszy trening lub zmień filtry</div><button class="btn btn-primary" onclick="openM(\'m-workout\')">+ Nowy trening</button></div>';return;}
    body.innerHTML=res.map((w,i)=>`
      <div class="wl-card" style="animation-delay:${i*0.04}s" onclick="openWLDetail('${w.id}')">
        <div class="wl-card-accent" style="background:${CAT_COLORS[w.cat]||'var(--accent)'};"></div>
        <div class="wl-card-body">
          <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;margin-bottom:6px;">
            <div class="wl-card-title">${w.name}</div>
            ${w.type==='demo'?'<span class="pill pill-blue" style="font-size:9px;white-space:nowrap;">DEMO</span>':''}
          </div>
          <div class="wl-card-desc">${w.desc||'—'}</div>
          <div class="wl-card-meta">
            <span class="pill" style="background:${CAT_COLORS[w.cat]}22;color:${CAT_COLORS[w.cat]};font-size:10px;">${CAT_LABELS[w.cat]||w.cat}</span>
            <span class="pill ${LEVEL_PILLS[w.level]||'pill-muted'}" style="font-size:10px;">${LEVEL_LABELS[w.level]||w.level}</span>
            <span class="pill pill-muted" style="font-size:10px;">${w.equip||'—'}</span>
          </div>
          <div class="wl-card-stats">
            <div class="wl-card-stat"><div class="wl-card-stat-val">${(w.exercises||[]).length}</div><div class="wl-card-stat-lbl">Ćwiczeń</div></div>
            <div class="wl-card-stat"><div class="wl-card-stat-val">${w.time||'—'}</div><div class="wl-card-stat-lbl">Minut</div></div>
            <div class="wl-card-stat"><div class="wl-card-stat-val">${(w.exercises||[]).reduce((s,e)=>s+(parseInt(e.sets)||0),0)||'—'}</div><div class="wl-card-stat-lbl">Serii</div></div>
          </div>
          <div class="wl-card-actions" onclick="event.stopPropagation()">
            <button class="btn btn-ghost btn-sm" style="flex:1" onclick="openWLDetail('${w.id}')">Szczegóły</button>
            <button class="btn btn-primary btn-sm" style="flex:1" onclick="assignWorkoutDirect('${w.id}')">Przypisz</button>
          </div>
        </div>
      </div>`).join('');
  }
  // update dashboard
  const dWorkouts=document.getElementById('d-workouts');
  if(dWorkouts)dWorkouts.textContent=allWorkouts().length;
  renderDashWorkouts();
}

function openWLDetail(id){
  if(!document.getElementById('wl-detail'))return;
  const all=allWorkouts();
  const w=all.find(x=>x.id===id);
  if(!w)return;
  wlDetailId=id;
  document.getElementById('wld-title').textContent=w.name;
  document.getElementById('wld-meta').textContent=(CAT_LABELS[w.cat]||w.cat)+' · '+(LEVEL_LABELS[w.level]||w.level)+' · '+(w.time||'—')+' min';
  document.getElementById('wld-pills').innerHTML=
    `<span class="pill" style="background:${CAT_COLORS[w.cat]}22;color:${CAT_COLORS[w.cat]};">${CAT_LABELS[w.cat]||w.cat}</span>`+
    `<span class="pill ${LEVEL_PILLS[w.level]||'pill-muted'}">${LEVEL_LABELS[w.level]||w.level}</span>`+
    `<span class="pill pill-muted">${w.equip||'—'}</span>`+
    (w.type==='demo'?'<span class="pill pill-blue">DEMO</span>':'<span class="pill pill-green">Mój</span>');
  document.getElementById('wld-desc').textContent=w.desc||'Brak opisu.';
  document.getElementById('wld-stats').innerHTML=`
    <div class="card-sm" style="text-align:center;"><div style="font-family:'Bebas Neue',sans-serif;font-size:26px;color:var(--accent);">${(w.exercises||[]).length}</div><div style="font-size:10px;color:var(--muted);font-family:'DM Mono',monospace;">ĆWICZEŃ</div></div>
    <div class="card-sm" style="text-align:center;"><div style="font-family:'Bebas Neue',sans-serif;font-size:26px;color:var(--blue);">${w.time||'—'}</div><div style="font-size:10px;color:var(--muted);font-family:'DM Mono',monospace;">MINUT</div></div>
    <div class="card-sm" style="text-align:center;"><div style="font-family:'Bebas Neue',sans-serif;font-size:26px;color:var(--orange);">${(w.exercises||[]).reduce((s,e)=>s+(parseInt(e.sets)||0),0)||'—'}</div><div style="font-size:10px;color:var(--muted);font-family:'DM Mono',monospace;">SERII</div></div>`;
  document.getElementById('wld-exercises').innerHTML=(w.exercises||[]).map((e,i)=>`
    <div class="wl-detail-ex">
      <div class="wl-ex-num">${i+1}</div>
      <div style="flex:1;">
        <div style="font-size:13px;font-weight:600;">${e.name}</div>
        <div style="font-size:11px;color:var(--muted);margin-top:2px;">${e.sets||'?'} serii × ${e.reps||'?'} powtórzeń${e.rest?' · Przerwa: '+e.rest:''}</div>
      </div>
    </div>`).join('');
  document.getElementById('wld-notes-section').innerHTML=w.notes?`
    <div style="background:var(--adim);border:1px solid rgba(230,0,0,0.2);border-radius:8px;padding:10px 12px;">
      <div style="font-size:10px;font-family:'DM Mono',monospace;color:var(--accent);margin-bottom:5px;">NOTATKI DLA KLIENTA</div>
      <div style="font-size:12px;line-height:1.6;">${w.notes}</div>
    </div>`:'';
  document.getElementById('wl-detail').classList.add('open');
}

function closeWLDetail(){
  const el=document.getElementById('wl-detail');
  if(!el)return;
  el.classList.remove('open');wlDetailId=null;}

function assignWorkout(){
  if(!wlDetailId)return;
  const w=allWorkouts().find(x=>x.id===wlDetailId);
  if(!w)return;
  if(!CL.length){notify('Najpierw dodaj klienta!');return;}
  openAssignWorkoutModal(w.id);
}

function assignWorkoutDirect(id){
  const w=allWorkouts().find(x=>x.id===id);
  if(!w)return;
  if(!CL.length){notify('Najpierw dodaj klienta!');return;}
  openAssignWorkoutModal(id);
}

function openAssignWorkoutModal(workoutId){
  window._assignWorkoutId=workoutId;
  const w=allWorkouts().find(x=>x.id===workoutId);
  let modal=document.getElementById('m-assign-workout');
  if(!modal){
    modal=document.createElement('div');
    modal.className='modal-ov';
    modal.id='m-assign-workout';
    modal.innerHTML=`<div class="modal" style="max-width:420px;">
      <div class="modal-title">Przypisz trening</div>
      <div class="form-field"><label class="form-lbl">Trening</label><div id="aw-name" style="font-size:13px;font-weight:600;"></div></div>
      <div class="form-field"><label class="form-lbl">Klient</label>
        <select class="form-select" id="aw-client"></select>
      </div>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;">
        <button class="btn btn-ghost" onclick="closeM('m-assign-workout')">Anuluj</button>
        <button class="btn btn-primary" onclick="confirmAssignWorkout()">Przypisz</button>
      </div>
    </div>`;
    document.body.appendChild(modal);
    modal.addEventListener('click',e=>{if(e.target===modal)modal.classList.remove('show');});
  }
  document.getElementById('aw-name').textContent=w?w.name:'';
  document.getElementById('aw-client').innerHTML=CL.map(c=>`<option value="${escHtml(c.id)}">${escHtml(c.name)}</option>`).join('');
  openM('m-assign-workout');
}

async function confirmAssignWorkout(){
  const wid=window._assignWorkoutId;
  const cid=document.getElementById('aw-client')?.value;
  const w=allWorkouts().find(x=>x.id===wid);
  const c=CL.find(x=>x.id===cid);
  if(!w||!c){notify('Wybierz klienta!');return;}
  const plan=withTrainer({
    id:newId('p'),
    name:w.name,
    clientId:c.id,
    clientName:c.name,
    method:'Trening z biblioteki',
    duration:1,
    level:w.level||c.level||'sredni',
    goal:c.goal||'masa',
    source:'workout-library',
    workoutId:w.id,
    days:[{day:'Dzień 1',muscles:w.name,rest:false,exercises:(w.exercises||[]).map(e=>({name:e.name,sets:e.sets||'3',reps:e.reps||'10',rest:e.rest||'60s'}))}],
    createdAt:new Date().toISOString()
  });
  PL.push(plan);
  await persistById('plans',plan);
  pushMsg(c.id,'💪 Nowy trening: "'+w.name+'" — sprawdź plan w aplikacji / z trenerem.');
  closeM('m-assign-workout');
  closeWLDetail();
  addNotification('system','Trening przypisany','"'+w.name+'" → '+c.name,'plans');
  notify('✓ Trening "'+w.name+'" przypisany do: '+c.name);
}

function renderDashWorkouts(){
  const el=document.getElementById('d-workout-list');
  if(!el)return;
  const recent=allWorkouts().slice(0,4);
  if(!recent.length){el.innerHTML='<div style="color:var(--muted);font-size:12px;text-align:center;">Brak treningów</div>';return;}
  el.innerHTML=recent.map(w=>`
    <div style="display:flex;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--border);">
      <div style="width:32px;height:32px;border-radius:8px;background:${CAT_COLORS[w.cat]}22;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
        <span style="color:${CAT_COLORS[w.cat]};font-size:14px;">${w.cat==='sila'?'💪':w.cat==='cardio'?'🏃':w.cat==='mobilnosc'?'🧘':w.cat==='fbw'?'⚡':'🏋️'}</span>
      </div>
      <div style="flex:1;">
        <div style="font-size:13px;font-weight:600;">${w.name}</div>
        <div style="font-size:11px;color:var(--muted);">${(w.exercises||[]).length} ćwiczeń · ${w.time||'?'} min</div>
      </div>
    </div>`).join('');
}

// dodawanie wiersza ćwiczenia w modalu workout
function addWExRow(){
  const rows=document.getElementById('w-ex-rows');
  if(!rows)return;
  const div=document.createElement('div');
  div.className='wb-ex-row';
  div.innerHTML=
    '<input type="text" class="wb-inp ex-ac-input" placeholder="Nazwa ćwiczenia..." autocomplete="off">'+
    '<input type="number" class="wb-inp" placeholder="4" min="1">'+
    '<input type="text" class="wb-inp" placeholder="8-10">'+
    '<input type="text" class="wb-inp" placeholder="90s">'+
    '<button onclick="this.parentElement.remove()" style="background:none;border:none;color:var(--muted2);font-size:18px;cursor:pointer;">×</button>';
  rows.appendChild(div);
  const nameInp=div.querySelector('.wb-inp');
  if(nameInp&&typeof exAcInitInput==='function')exAcInitInput(nameInp);
}

async function saveWorkout(){
  if(window._saveGuard_saveWorkout)return;window._saveGuard_saveWorkout=true;setTimeout(()=>window._saveGuard_saveWorkout=false,1500);

  const nameEl=document.getElementById('w-name');
  if(!nameEl)return;
  const name=nameEl.value.trim();
  if(!name){notify('Wpisz nazwę treningu!');return;}
  const exercises=[];
  document.querySelectorAll('#w-ex-rows .wb-ex-row').forEach(r=>{
    const inps=r.querySelectorAll('input');
    const n=inps[0].value.trim();
    if(!n)return;
    exercises.push({name:n,sets:inps[1].value||'3',reps:inps[2].value||'10',rest:inps[3].value||'60s'});
  });
  if(!exercises.length){notify('Dodaj przynajmniej jedno ćwiczenie!');return;}
  const val=id=>(document.getElementById(id)||{}).value||'';
  const w=withTrainer({
    id:newId('w'),
    name,
    cat:val('w-cat'),
    level:val('w-level'),
    time:parseInt(val('w-time'))||45,
    equip:val('w-equip'),
    type:val('w-type'),
    desc:val('w-desc'),
    notes:val('w-notes'),
    exercises,
    createdAt:new Date().toISOString().split('T')[0]
  });
  await persistById('workouts',w);
  WO.push(w);closeM('m-workout');renderWL();notify('Trening dodany! 💪');
}

// ════════════════════════════════════════
// ONBOARDING
// ════════════════════════════════════════
var onbTab='overview';
var ONB_ACTIVE=[];   // legacy Firestore; postęp = CLIENT_ONBOARD_STEPS, nie o.step
window.ONB_ACTIVE=ONB_ACTIVE;

const ONB_CHECKLIST_IDS=['invite','intake','baseline','schedule','plan','calendar','package'];
const ONB_STEP_ICONS={invite:'✉️',intake:'📋',baseline:'📏',schedule:'📅',plan:'📋',calendar:'🗓️',package:'💳'};

const ONB_FLOWS=[
  {id:'standard',  name:'Standard',      icon:'⚡', color:'var(--accent)',
   desc:'Pełny start współpracy: zaproszenie, pomiary, dni, plan, kalendarz, pakiet. Wiadomość i ankieta — Automatyzacja, gdy flow jest Aktywny.',
   steps:ONB_CHECKLIST_IDS.slice(),
   duration:'checklista 6/6'},
  {id:'quick',     name:'Szybki start',  icon:'🚀', color:'var(--blue)',
   desc:'Ta sama checklista 6 kroków, mniej formalności w copy. Plan i pierwsza sesja jak najszybciej.',
   steps:ONB_CHECKLIST_IDS.slice(),
   duration:'checklista 6/6'},
  {id:'online',    name:'Online',        icon:'💻', color:'var(--purple)',
   desc:'Klient zdalny — zaproszenie do apki i kalendarz. Bez sesji na sali na starcie; Live nadal z checklisty.',
   steps:ONB_CHECKLIST_IDS.slice(),
   duration:'checklista 6/6'},
  {id:'vip',       name:'VIP',           icon:'👑', color:'var(--orange)',
   desc:'Pełna checklista + dokładniejsze pomiary. Automatyczne wiadomości nadal z Automatyzacji, nie z osobnego paska kroków.',
   steps:ONB_CHECKLIST_IDS.slice(),
   duration:'checklista 6/6'},
];

function onbChecklistSteps(){
  return (window.CLIENT_ONBOARD_STEPS||[]).slice();
}
function onbStatusFor(c){
  if(typeof clientOnboardStatus==='function')return clientOnboardStatus(c);
  if(typeof getClientOnboard==='function')return getClientOnboard(c);
  return{invite:false,intake:false,baseline:false,schedule:false,plan:false,calendar:false,package:false,done:0,total:7,complete:true,next:null,missing:[],missingLabels:[]};
}
function onbLiveClients(){
  return(window.CL||[]).filter(c=>c&&c.status!=='archived');
}
function onbFlowForClient(c){
  const id=(c&&c.onboardingFlow)||'standard';
  return ONB_FLOWS.find(f=>f.id===id)||ONB_FLOWS[0];
}
function onbStampFlow(cid,flowId){
  const c=(window.CL||[]).find(x=>x&&x.id===cid);if(!c)return;
  const id=flowId||'standard';
  if(c.onboardingFlow===id)return;
  c.onboardingFlow=id;
  if(typeof persistById==='function')persistById('clients',c);
}

function initOnboarding(){
  // Nie seedujemy fałszywych onboardingu — tylko realne wpisy z ONB_ACTIVE
  setOnbTab('overview');
}

function onbOpenNewClient(){
  if(typeof openClientModal==='function')openClientModal();
  else if(typeof openM==='function')openM('m-client');
}
window.onbOpenNewClient=onbOpenNewClient;

function setOnbTab(t){
  if(t==='new'){
    onbOpenNewClient();
    return;
  }
  onbTab=t;
  ['overview','flows','settings'].forEach(x=>{
    const el=document.getElementById('onb-'+x+'-tab');
    if(el)el.style.display=x===t?'block':'none';
    document.getElementById('onb-tab-'+x)?.classList.toggle('active',x===t);
  });
  if(t==='overview')renderOnbOverview();
  if(t==='flows')renderOnbFlows();
  if(t==='settings')renderOnbSettings();
}

/* ── OVERVIEW — ta sama checklista co modal ROZPOCZNIJ WSPÓŁPRACĘ ── */
function renderOnbOverview(){
  const el=document.getElementById('onb-overview-tab');if(!el)return;
  const steps=onbChecklistSteps();
  const clients=onbLiveClients();
  const rows=clients.map(c=>{
    const st=onbStatusFor(c);
    return{c,st,flow:onbFlowForClient(c)};
  });
  const inProgress=rows.filter(r=>!r.st.complete);
  const completed=rows.filter(r=>r.st.complete);
  const notStarted=inProgress.filter(r=>!r.st.done);
  const avgDays=(()=>{
    const done=completed.filter(r=>r.c.joinDate||r.c.createdAt);
    if(!done.length)return'—';
    const today=new Date();
    const sum=done.reduce((s,r)=>{
      const a=new Date(String(r.c.joinDate||r.c.createdAt||'').slice(0,10));
      if(isNaN(a))return s;
      return s+Math.max(0,Math.round((today-a)/86400000));
    },0);
    return Math.round((sum/done.length)*10)/10;
  })();
  const esc=typeof escHtml==='function'?escHtml:s=>String(s||'');
  const nextLabel=st=>{
    if(!st||st.complete)return'Gotowe';
    const hit=(steps.find(s=>s.id===st.next)||{});
    return hit.label||(st.missingLabels&&st.missingLabels[0])||'Dokończ';
  };
  const card=r=>{
    const {c,st,flow}=r;
    const pct=st.total?Math.round(st.done/st.total*100):0;
    const flags={invite:!!st.invite,intake:!!st.intake,baseline:!!st.baseline,schedule:!!st.schedule,plan:!!st.plan,calendar:!!st.calendar,package:!!st.package};
    return `<div style="background:var(--s2);border:1px solid var(--border);border-radius:12px;padding:16px;">
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;">
        <div style="width:42px;height:42px;border-radius:12px;background:var(--adim);display:flex;align-items:center;justify-content:center;font-family:'Bebas Neue',sans-serif;font-size:18px;color:var(--accent);flex-shrink:0;">${getInit(c.name)}</div>
        <div style="flex:1;">
          <div style="font-size:13px;font-weight:700;">${esc(c.name)}</div>
          <div style="font-size:11px;color:var(--muted);">${flow.icon} ${esc(flow.name)}${c.joinDate?' · od '+esc(String(c.joinDate).slice(0,10)):''}</div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:18px;font-weight:700;color:${st.complete?'var(--teal)':'var(--accent)'};">${pct}%</div>
          <div style="font-size:10px;color:var(--muted);">${st.done}/${st.total} kroków</div>
        </div>
      </div>
      <div style="display:flex;gap:3px;margin-bottom:10px;">
        ${steps.map(s=>`<div title="${esc(s.label)}" style="flex:1;height:6px;border-radius:3px;background:${flags[s.id]?'var(--accent)':'var(--s3)'};"></div>`).join('')}
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
        <div style="font-size:11px;color:var(--muted);">
          ${st.complete?'<span style="color:var(--teal);">✓ Start współpracy ukończony</span>':`Następny krok: <span style="color:var(--accent);">${esc(nextLabel(st))}</span>`}
        </div>
        <div style="display:flex;gap:6px;">
          <button class="btn btn-ghost btn-sm" onclick="onbViewClient('${esc(c.id)}')">Profil</button>
          <button class="btn btn-primary btn-sm" onclick="onbOpenChecklist('${esc(c.id)}')">${st.complete?'Checklista':'Dokończ'}</button>
        </div>
      </div>
    </div>`;
  };

  el.innerHTML=`
    <div style="background:var(--s2);border:1px solid var(--border);border-radius:12px;padding:12px 14px;margin-bottom:20px;font-size:12px;color:var(--muted);line-height:1.55;">
      Każdy nowy klient przechodzi te same kroki: ankieta, pomiary, plan, kalendarz, pakiet i zaproszenie do aplikacji. Kliknij klienta, żeby zobaczyć, co zostało.
      Wiadomość powitalną i ankietę możesz wysyłać automatycznie: <button class="btn btn-ghost btn-sm" style="font-size:12px;padding:2px 8px;" onclick="goTo('automation')">Przypomnienia i wiadomości</button>
    </div>
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-bottom:24px;">
      ${[
        {icon:'🔄',label:'W trakcie',val:inProgress.length,col:'var(--accent)'},
        {icon:'✅',label:'Ukończone',val:completed.length,col:'var(--teal)'},
        {icon:'⏳',label:'0/6 — do startu',val:notStarted.length,col:'var(--orange)'},
        {icon:'📊',label:'Śr. czas (dni)',val:avgDays,col:'var(--blue)'},
      ].map(s=>`<div style="background:var(--s2);border:1px solid var(--border);border-radius:12px;padding:16px;">
        <div style="font-size:20px;margin-bottom:6px;">${s.icon}</div>
        <div style="font-family:'Bebas Neue',sans-serif;font-size:28px;color:${s.col};line-height:1;">${s.val}</div>
        <div style="font-size:11px;color:var(--muted);margin-top:3px;">${s.label}</div>
      </div>`).join('')}
    </div>

    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
      <div style="font-family:'Bebas Neue',sans-serif;font-size:16px;letter-spacing:1px;">W trakcie startu</div>
      <button class="btn btn-primary btn-sm" onclick="onbOpenNewClient()">+ Nowy klient</button>
    </div>
    <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:24px;">
      ${inProgress.length?inProgress.map(card).join(''):`<div style="background:var(--s2);border:1px dashed var(--border);border-radius:12px;padding:18px;font-size:12px;color:var(--muted);">Wszyscy klienci mają dokończony start — albo lista jest pusta.</div>`}
    </div>

    ${completed.length?`
    <div style="font-family:'Bebas Neue',sans-serif;font-size:14px;letter-spacing:1px;margin-bottom:12px;color:var(--muted);">Ukończone</div>
    <div style="display:flex;flex-direction:column;gap:10px;">${completed.map(card).join('')}</div>`:''}`;
}

function onbOpenChecklist(cid){
  if(typeof openClientOnboardChecklist==='function')openClientOnboardChecklist(cid);
}
function onbCompleteStep(cid){
  onbOpenChecklist(cid);
}
function onbViewClient(cid){
  goTo('clients');
  setTimeout(()=>openClientProfile&&openClientProfile(cid),300);
}
function onbStartFor(cid){
  const c=(window.CL||[]).find(x=>x.id===cid);if(!c)return;
  onbStampFlow(cid,c.onboardingFlow||((window.SETTINGS||{}).onboarding||{}).defaultFlow||'standard');
  onbOpenChecklist(cid);
}
function onbUseFlow(flowId){
  const S=window.SETTINGS||(window.SETTINGS={});
  if(!S.onboarding)S.onboarding={};
  S.onboarding.defaultFlow=flowId||'standard';
  if(typeof persistSettingsDoc==='function')persistSettingsDoc();
  notify('Wariant „'+(ONB_FLOWS.find(f=>f.id===flowId)?.name||flowId)+'” — otwieram kartę klienta. Checklista jest jedna.');
  onbOpenNewClient();
}

/* ── FLOWS ── */
function renderOnbFlows(){
  const el=document.getElementById('onb-flows-tab');if(!el)return;
  const realSteps=onbChecklistSteps();
  const esc=typeof escHtml==='function'?escHtml:s=>String(s||'');
  el.innerHTML=`
    <div style="font-family:'Bebas Neue',sans-serif;font-size:16px;letter-spacing:1px;margin-bottom:6px;">Warianty startu współpracy</div>
    <div style="font-size:12px;color:var(--muted);margin-bottom:20px;line-height:1.55;">Każdy kafelek to etykieta przy nowym kliencie — nie osobna checklista. Postęp zawsze liczy 6 kroków (zaproszenie → pomiary → dni → plan → kalendarz → pakiet). Automatyczne wiadomości: Automatyzacja, gdy flow jest Aktywny.</div>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:14px;">
      ${ONB_FLOWS.map(f=>`<div style="background:var(--s2);border:1px solid var(--border);border-top:3px solid ${f.color};border-radius:12px;padding:18px;">
        <div style="font-size:24px;margin-bottom:8px;">${f.icon}</div>
        <div style="font-size:15px;font-weight:700;margin-bottom:4px;">${esc(f.name)}</div>
        <div style="font-size:11px;color:var(--muted);margin-bottom:12px;line-height:1.6;">${esc(f.desc)}</div>
        <div style="font-size:10px;color:${f.color};font-family:'DM Mono',monospace;margin-bottom:10px;">${esc(f.duration)}</div>
        <div style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:12px;">
          ${realSteps.map(s=>`<span style="background:var(--s3);border-radius:5px;padding:2px 7px;font-size:10px;color:var(--muted);">${esc(s.label)}</span>`).join('')}
        </div>
        <button class="btn btn-ghost btn-sm" style="width:100%;" onclick="onbUseFlow('${f.id}')">Użyj przy nowym kliencie →</button>
      </div>`).join('')}
    </div>`;
}

/* ── SETTINGS ── */
function renderOnbSettings(){
  const el=document.getElementById('onb-settings-tab');if(!el)return;
  const S=window.SETTINGS||{};
  const onb=S.onboarding||{};
  const steps=onbChecklistSteps();
  const flow=window.ONBOARDING_FLOW||{};
  const flowOn=!!flow.active;
  const msgOn=flow.msgEnabled!==false;
  const hasWelcome=!!String(flow.welcomeMsg||'').trim();
  const esc=typeof escHtml==='function'?escHtml:s=>String(s||'');
  const contract=onb.contract||'Regulamin współpracy z trenerem personalnym\n\n1. Klient zobowiązuje się do regularnego uczestnictwa w sesjach.\n2. Odwołanie sesji możliwe do 24h przed jej terminem.\n3. Trener zastrzega sobie prawo do modyfikacji planu.';
  el.innerHTML=`
    <div style="max-width:600px;">
      <div style="font-family:'Bebas Neue',sans-serif;font-size:16px;letter-spacing:1px;margin-bottom:20px;">Ustawienia startu współpracy</div>
      <div class="settings-card" style="margin-bottom:14px;">
        <div class="settings-card-title">✅ Checklista 6 kroków</div>
        <div class="settings-card-desc">Ta sama co <b>Rozpocznij współpracę</b>. Kroków nie da się wyłączyć — warianty to tylko etykiety przy nowym kliencie.</div>
        ${steps.map(s=>`<div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--border);font-size:12px;">
          <span style="width:22px;text-align:center;">${ONB_STEP_ICONS[s.id]||'•'}</span>
          <span style="font-weight:600;">${esc(s.label)}</span>
          <span style="margin-left:auto;font-size:10px;color:var(--muted);font-family:'DM Mono',monospace;">${esc(s.id)}</span>
        </div>`).join('')}
      </div>
      <div class="settings-card" style="margin-bottom:14px;">
        <div class="settings-card-title">📩 Automatyczna wiadomość</div>
        <div class="settings-card-desc">Prawdziwa auto-wiadomość i ankieta idą z Automatyzacji — tylko gdy flow jest <b>Aktywny</b> i zapiszesz treść powitania. Tu nie ma osobnych checkboxów na krok.</div>
        <div style="font-size:12px;margin:10px 0 12px;line-height:1.55;color:var(--muted);">
          Flow: <b style="color:${flowOn?'var(--teal)':'var(--orange)'};">${flowOn?'Aktywny':'Draft / wyłączony'}</b>
          · wiadomość: <b style="color:var(--text);">${msgOn&&hasWelcome?'włączona':'wyłączona albo pusta'}</b>
        </div>
        <button class="btn btn-primary btn-sm" onclick="goTo('automation')">Otwórz Automatyzację →</button>
      </div>
      <div class="settings-card" style="margin-bottom:14px;">
        <div class="settings-card-title">⏰ Przypomnienia (szkic)</div>
        <div class="settings-card-desc">Zapisują się w ustawieniach. Aplikacja <b>nie wysyła ich sama</b> — nie ma crona. Niedokończony krok dokańczasz z Przeglądu.</div>
        <div class="form-grid">
          <div class="form-field"><label class="form-lbl">Przypomnij po (dni)</label>
            <input type="number" class="form-input" id="onb-remind-days" value="${onb.remindDays||2}" style="font-size:12px;"></div>
          <div class="form-field"><label class="form-lbl">Kanał (notatka)</label>
            <select class="form-select" id="onb-remind-channel" style="font-size:12px;">
              <option value="email" ${(onb.remindChannel||'email')==='email'?'selected':''}>Email</option>
              <option value="whatsapp" ${onb.remindChannel==='whatsapp'?'selected':''}>WhatsApp</option>
              <option value="sms" ${onb.remindChannel==='sms'?'selected':''}>SMS</option>
            </select></div>
        </div>
      </div>
      <div class="settings-card">
        <div class="settings-card-title">📝 Domyślny kontrakt (notatka)</div>
        <div class="settings-card-desc">Tekst dla Ciebie — <b>nie jest automatycznie wysyłany</b> klientowi.</div>
        <textarea class="form-input" id="onb-contract-text" rows="5" style="font-size:12px;resize:none;">${esc(contract)}</textarea>
        <button class="btn btn-primary btn-sm" style="margin-top:8px;" onclick="saveOnbContract()">Zapisz notatki onboardingu</button>
      </div>
    </div>`;
}

function saveOnbContract(){
  const S=window.SETTINGS||(window.SETTINGS={});
  if(!S.onboarding)S.onboarding={};
  S.onboarding.contract=document.getElementById('onb-contract-text')?.value||'';
  S.onboarding.remindDays=parseInt(document.getElementById('onb-remind-days')?.value)||2;
  S.onboarding.remindChannel=document.getElementById('onb-remind-channel')?.value||'email';
  if(typeof persistSettingsDoc==='function')persistSettingsDoc();
  else{
    withTrainer(S);
    if(window._db){
      const sid=window._settingsDocId||window._uid||'default';
      window._setDoc(window._doc(window._db,'settings',sid),S,{merge:true}).catch(()=>{});
    }
  }
  notify('✓ Notatki onboardingu zapisane');
}
window.saveOnbContract=saveOnbContract;

window.initOnboarding=initOnboarding;window.setOnbTab=setOnbTab;
window.onbCompleteStep=onbCompleteStep;window.onbViewClient=onbViewClient;
window.onbStartFor=onbStartFor;window.onbOpenNewClient=onbOpenNewClient;
window.onbOpenChecklist=onbOpenChecklist;window.onbUseFlow=onbUseFlow;

// ════════════════════════════════════════
// SZABLONY PLANÓW
// ════════════════════════════════════════
var tplFilter='all';
var tplDetailId=null;
var TPL_CUSTOM=[];
window.TPL_CUSTOM=TPL_CUSTOM;

function tplEx(n,s,r,rest){return{n:n,s:String(s),r:String(r),rest:rest||'90s'};}

/** Interwał z nazwy dnia, np. „HIIT: 8× (20s max + 40s przerwa)”. */
function parseIntervalProtocol(focus){
  const s=String(focus||'');
  const paren=s.match(/(\d+)\s*[×x]\s*\(\s*(\d+)\s*s[^\d]+(\d+)\s*s/i);
  if(paren)return{rounds:+paren[1],workSec:+paren[2],restSec:+paren[3]};
  let rounds=0;
  const rund=s.match(/(\d+)\s*rund/i);
  if(rund)rounds=+rund[1];
  const pair=s.match(/(\d+)\s*s[^\d]{0,40}(\d+)\s*s/i);
  if(pair)return{rounds:rounds||8,workSec:+pair[1],restSec:+pair[2]};
  return null;
}

function splitRoundCounts(n,k){
  n=Math.max(1,parseInt(n,10)||8);
  k=Math.max(1,k||1);
  const base=Math.floor(n/k),extra=n%k;
  return Array.from({length:k},(_,i)=>base+(i<extra?1:0));
}

/** HIIT/Tabata pod Live: serie = rundy, powt. = max w oknie pracy, rest w sekundach. */
function hiitIntervalSession(proto){
  const X=tplEx;
  const p=proto||{rounds:8,workSec:20,restSec:40};
  const rest=String(p.restSec||40)+'s';
  const moves=['Burpees','Przysiad powietrzny z mini band','Mountain climbers','Pompki'];
  const counts=splitRoundCounts(p.rounds,moves.length);
  const list=[X('Rozgrzewka mobilność','2','8-10','45s')];
  moves.forEach((name,i)=>{if(counts[i]>0)list.push(X(name,String(counts[i]),'max',rest));});
  list.push(X('Cool-down / stretch','1','5 min','—'));
  return list;
}

const TPL_SESSIONS=(function(){
  const X=tplEx;
  return{
    pushA:[
      X('Wyciskanie sztangi leżąc','4','6-8','180s'),
      X('Wyciskanie hantli na ławce skośnej','3','10-12','90s'),
      X('Rozpiętki na wyciągu','3','12-15','60s'),
      X('Wyciskanie żołnierskie OHP','4','8-10','120s'),
      X('Unoszenie bokiem','4','12-15','60s'),
      X('Prostowanie tricepsa wyciąg','3','12-15','60s'),
      X('Dipy na poręczach','3','10-12','90s')
    ],
    pushB:[
      X('Wyciskanie hantli na ławce skośnej','4','8-12','120s'),
      X('Wyciskanie na maszynie','3','10-12','90s'),
      X('Wyciskanie żołnierskie OHP','3','10-12','90s'),
      X('Unoszenie bokiem','3','15-20','45s'),
      X('Wyciskanie francuskie','3','10-12','75s'),
      X('Prostowanie linką','3','12-15','60s'),
      X('Pompki','2','max','60s')
    ],
    pullA:[
      X('Martwy ciąg klasyczny','4','5-6','240s'),
      X('Podciąganie na drążku','4','6-10','120s'),
      X('Wiosłowanie sztangą','3','8-12','90s'),
      X('Ściąganie do twarzy (face pull)','3','12-15','60s'),
      X('Uginanie biceps sztangą','3','10-12','60s'),
      X('Wiosłowanie hantlem','3','10-12','75s')
    ],
    pullB:[
      X('Martwy ciąg RDL','4','8-10','180s'),
      X('Ściąganie drążka wyciąg','4','8-12','90s'),
      X('Wiosłowanie wyciągiem siedząc','3','10-12','75s'),
      X('Ściąganie do twarzy (face pull)','3','15-20','45s'),
      X('Uginanie biceps sztangą','3','12-15','60s'),
      X('Prostowanie tułowia','3','12-15','60s')
    ],
    legsA:[
      X('Przysiad ze sztangą','4','6-8','180s'),
      X('Wyciskanie nogami','3','10-12','90s'),
      X('Wykrok z hantlami','3','10/stronę','90s'),
      X('Uginanie nóg leżąc','3','12-15','60s'),
      X('Wypychanie bioder (hip thrust)','3','10-12','90s'),
      X('Wspięcia na palce stojąc','4','15-20','45s')
    ],
    legsB:[
      X('Wypychanie bioder (hip thrust)','4','8-12','90s'),
      X('Martwy ciąg RDL','4','8-10','150s'),
      X('Przysiad bułgarski','3','10/stronę','90s'),
      X('Uginanie nóg siedząc','3','12-15','60s'),
      X('Abdukcja biodra maszyna','3','15-20','45s'),
      X('Wspięcia na palce','4','15-20','45s')
    ],
    fbwA:[
      X('Przysiad ze sztangą','3','5','180s'),
      X('Wyciskanie sztangi leżąc','3','5','180s'),
      X('Wiosłowanie sztangą','3','5','180s'),
      X('Wyciskanie żołnierskie OHP','2','5','120s'),
      X('Martwy ciąg klasyczny','1','5','240s'),
      X('Deska','3','45s','45s')
    ],
    fbwB:[
      X('Przysiad Goblet','3','8-10','120s'),
      X('Wyciskanie hantli leżąc','3','8-10','120s'),
      X('Podciąganie na drążku','3','6-10','120s'),
      X('Wyciskanie żołnierskie OHP','3','8-10','90s'),
      X('Martwy ciąg RDL','3','8-10','150s'),
      X('Deska','3','40s','45s')
    ],
    fbwC:[
      X('Przysiad ze sztangą','3','6-8','150s'),
      X('Wyciskanie hantli leżąc','3','8-10','120s'),
      X('Wiosłowanie hantlem','3','8-12','90s'),
      X('Wyciskanie hantli siedząc','2','10-12','90s'),
      X('Wypychanie bioder (hip thrust)','3','10-12','90s'),
      X('Uginanie biceps sztangą','2','12-15','60s')
    ],
    upperA:[
      X('Wyciskanie sztangi leżąc','4','6-8','150s'),
      X('Podciąganie na drążku','4','6-10','120s'),
      X('Wyciskanie żołnierskie OHP','3','8-10','90s'),
      X('Wiosłowanie sztangą','3','8-12','90s'),
      X('Unoszenie bokiem','3','12-15','60s'),
      X('Prostowanie tricepsa wyciąg','3','12-15','60s'),
      X('Uginanie biceps sztangą','3','10-12','60s')
    ],
    upperB:[
      X('Wyciskanie hantli na ławce skośnej','4','8-12','120s'),
      X('Wiosłowanie wyciągiem siedząc','4','10-12','75s'),
      X('Wyciskanie hantli siedząc','3','10-12','90s'),
      X('Ściąganie do twarzy (face pull)','3','15-20','45s'),
      X('Unoszenie bokiem','3','15','45s'),
      X('Wyciskanie francuskie','3','10-12','75s'),
      X('Uginanie biceps sztangą','3','12-15','60s')
    ],
    lowerA:[
      X('Przysiad ze sztangą','4','6-8','180s'),
      X('Martwy ciąg RDL','3','8-10','150s'),
      X('Wyciskanie nogami','3','10-12','90s'),
      X('Wypychanie bioder (hip thrust)','3','10-12','90s'),
      X('Wykrok z hantlami','3','10/stronę','90s'),
      X('Wspięcia na palce stojąc','4','15-20','45s')
    ],
    lowerB:[
      X('Wykrok chodzony','3','10/stronę','90s'),
      X('Przysiad Goblet','3','10-12','90s'),
      X('Uginanie nóg leżąc','3','12-15','60s'),
      X('Wypychanie bioder (hip thrust)','3','12-15','75s'),
      X('Abdukcja biodra maszyna','3','15-20','45s'),
      X('Wspięcia na palce','4','15-20','45s')
    ],
    upperPower:[
      X('Wyciskanie sztangi leżąc','5','3-5','180s'),
      X('Wyciskanie żołnierskie OHP','4','3-5','150s'),
      X('Wiosłowanie sztangą','4','5','150s'),
      X('Podciąganie na drążku','3','5','120s'),
      X('Dipy na poręczach','3','6-8','90s'),
      X('Ściąganie do twarzy (face pull)','3','12-15','60s')
    ],
    lowerPower:[
      X('Przysiad ze sztangą','5','3-5','180s'),
      X('Martwy ciąg klasyczny','3','3-5','240s'),
      X('Wyciskanie nogami','3','6-8','120s'),
      X('Wypychanie bioder (hip thrust)','3','6-8','120s'),
      X('Wspięcia na palce stojąc','3','10-12','60s')
    ],
    upperHyper:[
      X('Wyciskanie hantli na ławce skośnej','4','10-12','90s'),
      X('Ściąganie drążka wyciąg','4','10-12','75s'),
      X('Wiosłowanie hantlem','3','12-15','75s'),
      X('Unoszenie bokiem','4','12-15','45s'),
      X('Prostowanie tricepsa wyciąg','3','12-15','45s'),
      X('Uginanie biceps sztangą','3','12-15','45s')
    ],
    lowerHyper:[
      X('Przysiad Goblet','4','10-12','90s'),
      X('Martwy ciąg RDL','3','10-12','90s'),
      X('Wypychanie bioder (hip thrust)','4','10-15','75s'),
      X('Wykrok z hantlami','3','12/stronę','75s'),
      X('Uginanie nóg leżąc','3','12-15','60s'),
      X('Wspięcia na palce','4','15-20','45s')
    ],
    fbwCut:[
      X('Przysiad Goblet','4','12-15','60s'),
      X('Wyciskanie hantli leżąc','3','12-15','60s'),
      X('Wiosłowanie hantlem','3','12-15','60s'),
      X('Wykrok z hantlami','3','12/stronę','60s'),
      X('Wyciskanie hantli siedząc','3','12-15','60s'),
      X('Deska','3','45s','45s'),
      X('Mountain climbers','3','30s','30s')
    ],
    liss:[
      X('Rozgrzewka marsz','1','5 min','—'),
      X('Rower stacjonarny','1','30-40 min','—'),
      X('Deska','2','30s','30s'),
      X('Stretching statyczny','1','5 min','—')
    ],
    hiit:hiitIntervalSession({rounds:8,workSec:20,restSec:40}),
    hiitStrength:[
      X('Przysiad Goblet','4','10-12','60s'),
      X('Wyciskanie hantli leżąc','3','10-12','60s'),
      X('Wiosłowanie hantlem','3','10-12','60s'),
      X('Burpees','4','8-10','45s'),
      X('Mountain climbers','3','30s','30s'),
      X('Deska','3','40s','30s')
    ],
    condStrength:[
      X('Przysiad Goblet','3','10-12','90s'),
      X('Pompki','3','10-15','60s'),
      X('Wiosłowanie hantlem','3','10-12','75s'),
      X('Wykrok wsteczny','3','10/stronę','75s'),
      X('Deska','3','30s','45s'),
      X('Bird dog','2','8/stronę','30s')
    ],
    cardioCore:[
      X('Rower stacjonarny','1','20 min','—'),
      X('Deska','3','40s','30s'),
      X('Deska boczna','3','30s/stronę','30s'),
      X('Mountain climbers','3','30s','30s'),
      X('Unoszenie nóg leżąc','3','12-15','45s')
    ],
    functional:[
      X('Przysiad Goblet','3','12','75s'),
      X('Wykrok chodzony','3','10/stronę','75s'),
      X('Pompki','3','10-15','60s'),
      X('Wiosłowanie hantlem','3','10/stronę','60s'),
      X('Deska','3','40s','30s'),
      X('Gąsienica (inchworm)','2','6-8','45s')
    ],
    athUpper:[
      X('Wyciskanie sztangi leżąc','4','5','150s'),
      X('Podciąganie na drążku','4','5-8','120s'),
      X('Wyciskanie żołnierskie OHP','3','5','120s'),
      X('Wiosłowanie sztangą','3','6-8','90s'),
      X('Dipy na poręczach','3','8','90s'),
      X('Deska','3','45s','45s')
    ],
    athPower:[
      X('Przysiad ze sztangą','4','3-5','150s'),
      X('Pompki plyometryczne','4','5-8','90s'),
      X('Burpees','4','6-8','60s'),
      X('Wykrok z hantlami','3','8/stronę','75s'),
      X('Skakanka','5','45s','45s'),
      X('Deska','3','30s','30s')
    ],
    athLower:[
      X('Przysiad ze sztangą','4','5','180s'),
      X('Martwy ciąg RDL','3','6-8','150s'),
      X('Wypychanie bioder (hip thrust)','3','8','90s'),
      X('Przysiad bułgarski','3','8/stronę','90s'),
      X('Wspięcia na palce stojąc','3','12','60s')
    ],
    athEnd:[
      X('Bieg / rower strefa 2','1','25-35 min','—'),
      X('Skakanka','4','60s','45s'),
      X('Burpees','3','8-10','45s'),
      X('Mountain climbers','3','40s','30s'),
      X('Deska','3','45s','30s')
    ],
    gluteA:[
      X('Wypychanie bioder (hip thrust)','4','10-12','90s'),
      X('Przysiad sumo','4','10-12','90s'),
      X('Martwy ciąg RDL','3','10-12','90s'),
      X('Abdukcja biodra maszyna','4','15-20','60s'),
      X('Przysiad bułgarski','3','10/stronę','75s'),
      X('Uginanie nóg leżąc','3','12-15','60s'),
      X('Wspięcia na palce','4','15-20','45s')
    ],
    gluteB:[
      X('Wypychanie bioder na maszynie','4','12-15','75s'),
      X('Przysiad Goblet','3','12-15','75s'),
      X('Wykrok wsteczny','3','12/stronę','75s'),
      X('Odwodzenie biodra na wyciągu','3','15/stronę','45s'),
      X('Uginanie nóg siedząc','3','12-15','60s'),
      X('Mostek biodrowy','3','15','45s'),
      X('Wspięcia na palce','3','15-20','45s')
    ],
    upperWomen:[
      X('Wyciskanie hantli siedząc','3','12-15','75s'),
      X('Butterfly (peck deck)','3','12-15','60s'),
      X('Ściąganie drążka wyciąg','3','12-15','75s'),
      X('Wiosłowanie wyciągiem siedząc','3','12-15','75s'),
      X('Unoszenie bokiem','3','15','60s'),
      X('Uginanie biceps sztangą','3','12-15','60s'),
      X('Deska','3','40s','30s')
    ],
    fbwWomenA:[
      X('Przysiad Goblet','3','12-15','75s'),
      X('Wypychanie bioder (hip thrust)','3','12-15','75s'),
      X('Wyciskanie hantli leżąc','3','12-15','75s'),
      X('Wiosłowanie hantlem','3','12/stronę','75s'),
      X('Unoszenie bokiem','3','15','45s'),
      X('Deska','3','30s','30s')
    ],
    fbwWomenB:[
      X('Przysiad sumo z hantlem','3','12-15','75s'),
      X('Wykrok wsteczny','3','12/stronę','75s'),
      X('Wyciskanie hantli siedząc','3','12-15','75s'),
      X('Ściąganie drążka wyciąg','3','12-15','75s'),
      X('Abdukcja biodra maszyna','3','15-20','45s'),
      X('Deska boczna','3','25s/stronę','30s')
    ],
    fbwWomenC:[
      X('Wypychanie bioder (hip thrust)','4','12-15','75s'),
      X('Przysiad Goblet','3','12-15','75s'),
      X('Wyciskanie hantli na ławce skośnej','3','12-15','75s'),
      X('Wiosłowanie wyciągiem siedząc','3','12-15','75s'),
      X('Unoszenie bokiem','3','15','45s'),
      X('Deska','3','40s','30s')
    ],
    toneUpperA:[
      X('Wyciskanie hantli na ławce skośnej','3','12-15','75s'),
      X('Ściąganie drążka wyciąg','3','12-15','75s'),
      X('Wyciskanie hantli siedząc','3','12-15','75s'),
      X('Wiosłowanie hantlem','3','12/stronę','75s'),
      X('Unoszenie bokiem','3','15-20','45s'),
      X('Prostowanie tricepsa wyciąg','3','15','45s')
    ],
    toneLowerA:[
      X('Wypychanie bioder (hip thrust)','4','12-15','75s'),
      X('Przysiad Goblet','3','12-15','75s'),
      X('Wykrok z hantlami','3','12/stronę','75s'),
      X('Abdukcja biodra maszyna','3','15-20','45s'),
      X('Uginanie nóg leżąc','3','15','45s'),
      X('Wspięcia na palce','3','15-20','45s')
    ],
    toneUpperB:[
      X('Wyciskanie hantli leżąc','3','12-15','75s'),
      X('Wiosłowanie wyciągiem siedząc','3','12-15','75s'),
      X('Wyciskanie hantli siedząc','3','15','60s'),
      X('Ściąganie do twarzy (face pull)','3','15','45s'),
      X('Uginanie biceps sztangą','3','15','45s'),
      X('Deska','3','40s','30s')
    ],
    toneLowerB:[
      X('Przysiad sumo z hantlem','3','12-15','75s'),
      X('Martwy ciąg RDL','3','12-15','75s'),
      X('Przysiad bułgarski','3','12/stronę','75s'),
      X('Odwodzenie biodra na wyciągu','3','15/stronę','45s'),
      X('Mostek biodrowy','3','15','45s'),
      X('Wspięcia na palce','3','20','45s')
    ],
    seniorA:[
      X('Przysiad do krzesła','3','10-15','90s'),
      X('Wyciskanie hantli siedząc','3','12-15','90s'),
      X('Wiosłowanie hantlem','3','12-15','90s'),
      X('Wykrok wsteczny','3','8/stronę','90s'),
      X('Deska na kolanach','3','20-30s','60s'),
      X('Stretching statyczny','1','8 min','—')
    ],
    seniorB:[
      X('Przysiad Goblet','3','8-12','90s'),
      X('Wyciskanie hantli siedząc','3','10-12','90s'),
      X('Wiosłowanie wyciągiem siedząc','3','12-15','90s'),
      X('Wspięcia na palce','3','12-15','60s'),
      X('Deska boczna','2','15s/stronę','45s'),
      X('Stretching statyczny','1','8 min','—')
    ],
    seniorC:[
      X('Przysiad do krzesła','3','10-12','90s'),
      X('Wyciskanie hantli siedząc','3','12','90s'),
      X('Wiosłowanie hantlem','3','10/stronę','90s'),
      X('Mostek biodrowy','3','10-12','60s'),
      X('Deska na kolanach','3','20s','60s'),
      X('Mobilność bioder/barków','2','8','30s')
    ],
    calPush:[
      X('Pompki szerokie','4','12-20','90s'),
      X('Pompki','3','10-15','75s'),
      X('Pompki diamentowe','3','8-12','75s'),
      X('Dipy na poręczach','4','8-12','75s'),
      X('Pompki na rączkach','3','8-12','60s'),
      X('Deska','3','40s','30s')
    ],
    calPull:[
      X('Podciąganie na drążku','4','6-10','120s'),
      X('Podciąganie neutralnym chwytem','3','6-10','120s'),
      X('Wiosłowanie hantlem','3','10-12','90s'),
      X('Ściąganie do twarzy (face pull)','3','15','60s'),
      X('Uginanie biceps sztangą','3','12-15','60s'),
      X('Deska','3','40s','30s')
    ],
    calPushB:[
      X('Pompki','4','12-20','75s'),
      X('Pompki diamentowe','3','8-12','75s'),
      X('Dipy na poręczach','3','8-12','75s'),
      X('Pompki plyometryczne','3','5-8','75s'),
      X('Deska z unoszeniem ramienia','3','8/stronę','45s'),
      X('Prostowanie tricepsa wyciąg','3','12-15','45s')
    ],
    calPullLegs:[
      X('Podciąganie na drążku','3','6-10','120s'),
      X('Przysiad powietrzny z mini band','4','15-20','75s'),
      X('Wypychanie bioder (hip thrust)','3','12-15','75s'),
      X('Wykrok wsteczny','3','10/stronę','75s'),
      X('Deska','3','40s','30s'),
      X('Uginanie nóg leżąc','3','12-15','60s')
    ],
    homeA:[
      X('Przysiad Goblet','4','10-12','75s'),
      X('Wyciskanie hantli leżąc','3','10-12','75s'),
      X('Wiosłowanie hantlem','3','10/stronę','75s'),
      X('Wykrok z hantlami','3','10/stronę','75s'),
      X('Wyciskanie hantli siedząc','3','10-12','75s'),
      X('Deska','3','40s','30s')
    ],
    homeB:[
      X('Wypychanie bioder (hip thrust)','4','12','75s'),
      X('Wyciskanie hantli na ławce skośnej','3','10-12','75s'),
      X('Wiosłowanie hantlem','3','12/stronę','75s'),
      X('Przysiad bułgarski','3','10/stronę','75s'),
      X('Unoszenie bokiem','3','15','45s'),
      X('Deska','3','40s','30s')
    ],
    homeC:[
      X('Przysiad Goblet','3','12-15','75s'),
      X('Pompki','3','10-15','60s'),
      X('Wiosłowanie hantlem','3','12/stronę','75s'),
      X('Martwy ciąg RDL','3','10-12','75s'),
      X('Wyciskanie hantli siedząc','3','12','75s'),
      X('Deska','3','45s','30s')
    ],
    wod1:[
      X('Przysiad powietrzny z mini band','5','15','45s'),
      X('Pompki','5','10','45s'),
      X('Burpees','5','8','45s'),
      X('Podciąganie na drążku','5','5','60s'),
      X('Deska','3','40s','30s')
    ],
    wod2:[
      X('Swing kettlebell','5','15','45s'),
      X('Pompki','5','10','45s'),
      X('Przysiad Goblet','4','12','45s'),
      X('Mountain climbers','4','30s','30s'),
      X('Deska','3','40s','30s')
    ],
    wod3:[
      X('Burpees','4','10','45s'),
      X('Wykrok z hantlami','4','10/stronę','45s'),
      X('Wiosłowanie hantlem','4','10/stronę','60s'),
      X('Skakanka','5','45s','30s'),
      X('Deska','3','30s','30s')
    ],
    wod4:[
      X('Przysiad ze sztangą','5','5','90s'),
      X('Pompki','5','10','60s'),
      X('Podciąganie na drążku','5','5','90s'),
      X('Burpees','3','8','45s'),
      X('Deska','3','40s','30s')
    ],
    wod5:[
      X('Rower stacjonarny','1','10 min','—'),
      X('Przysiad Goblet','4','12','60s'),
      X('Pompki','4','12','45s'),
      X('Wiosłowanie hantlem','3','12','60s'),
      X('Burpees','3','8','45s'),
      X('Deska','3','40s','30s')
    ],
    recompUpper:[
      X('Wyciskanie sztangi leżąc','4','8','120s'),
      X('Podciąganie na drążku','4','8','120s'),
      X('Wyciskanie żołnierskie OHP','3','10','90s'),
      X('Wiosłowanie sztangą','3','10','90s'),
      X('Unoszenie bokiem','3','15','45s'),
      X('Prostowanie tricepsa wyciąg','3','12','60s')
    ],
    recompLower:[
      X('Przysiad ze sztangą','4','8','150s'),
      X('Martwy ciąg RDL','3','10','120s'),
      X('Wypychanie bioder (hip thrust)','3','10-12','90s'),
      X('Wykrok z hantlami','3','10/stronę','75s'),
      X('Uginanie nóg leżąc','3','12','60s'),
      X('Wspięcia na palce','3','15','45s')
    ],
    arnoldChestBack:[
      X('Wyciskanie sztangi leżąc','4','8-10','120s'),
      X('Wiosłowanie sztangą','4','8-10','120s'),
      X('Wyciskanie hantli na ławce skośnej','3','10-12','90s'),
      X('Podciąganie na drążku','3','6-10','120s'),
      X('Rozpiętki na wyciągu','3','12-15','60s'),
      X('Ściąganie do twarzy (face pull)','3','15','45s')
    ],
    arnoldShoulders:[
      X('Wyciskanie żołnierskie OHP','4','8-10','120s'),
      X('Unoszenie bokiem','4','12-15','45s'),
      X('Uginanie biceps sztangą','4','10-12','60s'),
      X('Prostowanie tricepsa wyciąg','3','12-15','60s'),
      X('Wyciskanie francuskie','3','10-12','75s'),
      X('Ściąganie do twarzy (face pull)','3','15','45s')
    ],
    gvtChestBack:[
      X('Wyciskanie sztangi leżąc','10','10','90s'),
      X('Podciąganie na drążku','10','10','90s'),
      X('Rozpiętki na wyciągu','3','12-15','60s'),
      X('Ściąganie do twarzy (face pull)','3','15','45s')
    ],
    gvtLegs:[
      X('Przysiad ze sztangą','10','10','90s'),
      X('Martwy ciąg RDL','10','10','90s'),
      X('Wypychanie bioder (hip thrust)','3','12','75s'),
      X('Wspięcia na palce stojąc','3','15','45s')
    ],
    gvtShoulders:[
      X('Wyciskanie żołnierskie OHP','10','10','90s'),
      X('Uginanie biceps sztangą','10','10','60s'),
      X('Prostowanie tricepsa wyciąg','3','12-15','60s'),
      X('Unoszenie bokiem','3','15','45s')
    ],
    wendlerOHP:[
      X('Wyciskanie żołnierskie OHP','3','5 / 5 / 5+','180s'),
      X('Wyciskanie hantli siedząc','5','10','90s'),
      X('Dipy na poręczach','3','8-12','90s'),
      X('Unoszenie bokiem','4','12-15','60s'),
      X('Prostowanie tricepsa wyciąg','3','12-15','60s')
    ],
    wendlerDL:[
      X('Martwy ciąg klasyczny','3','5 / 5 / 5+','240s'),
      X('Martwy ciąg RDL','3','8-10','150s'),
      X('Wiosłowanie sztangą','3','8-12','90s'),
      X('Ściąganie do twarzy (face pull)','3','15','45s'),
      X('Prostowanie tułowia','3','12-15','60s')
    ],
    wendlerBP:[
      X('Wyciskanie sztangi leżąc','3','5 / 5 / 5+','180s'),
      X('Wyciskanie hantli na ławce skośnej','5','10','90s'),
      X('Dipy na poręczach','3','8-12','90s'),
      X('Rozpiętki na wyciągu','3','12-15','60s'),
      X('Prostowanie tricepsa wyciąg','3','12-15','60s')
    ],
    wendlerSQ:[
      X('Przysiad ze sztangą','3','5 / 5 / 5+','180s'),
      X('Wyciskanie nogami','5','10','90s'),
      X('Wykrok z hantlami','3','10/stronę','90s'),
      X('Uginanie nóg leżąc','3','12-15','60s'),
      X('Wspięcia na palce stojąc','4','15','45s')
    ],
    emom:[
      X('Przysiad ze sztangą','10-20','5 / min','EMOM'),
      X('Podciąganie na drążku','10-20','5 / min','EMOM'),
      X('Pompki','10-20','8 / min','EMOM'),
      X('Swing kettlebell','10-20','8 / min','EMOM'),
      X('Deska','5','40s','30s')
    ],
    amrap:[
      X('Podciąganie na drążku','AMRAP','5','—'),
      X('Pompki','AMRAP','10','—'),
      X('Przysiad powietrzny z mini band','AMRAP','15','—'),
      X('Burpees','AMRAP','5','—'),
      X('Deska','3','30s','30s')
    ],
    tabata:hiitIntervalSession({rounds:8,workSec:20,restSec:10}),
    test1rm:[
      X('Przysiad ze sztangą','1-3','1-3','3min'),
      X('Wyciskanie sztangi leżąc','1-3','1-3','3min'),
      X('Martwy ciąg klasyczny','1-3','1-3','3min'),
      X('Wyciskanie żołnierskie OHP','1-3','1-3','3min')
    ],
    ssA:[
      X('Przysiad ze sztangą','5','5','180s'),
      X('Wyciskanie sztangi leżąc','5','5','180s'),
      X('Martwy ciąg klasyczny','1','5','240s'),
      X('Wiosłowanie sztangą','3','8','120s'),
      X('Deska','3','40s','45s')
    ],
    ssB:[
      X('Przysiad ze sztangą','5','5','180s'),
      X('Wyciskanie żołnierskie OHP','5','5','150s'),
      X('Wiosłowanie sztangą','5','5','150s'),
      X('Podciąganie na drążku','3','6-8','120s'),
      X('Deska','3','40s','45s')
    ],
    ssAB:[
      X('Przysiad ze sztangą','5','5','180s'),
      X('Wyciskanie sztangi leżąc','5','5','180s'),
      X('Wyciskanie żołnierskie OHP','3','5','150s'),
      X('Wiosłowanie sztangą','5','5','150s'),
      X('Martwy ciąg klasyczny','1','5','240s')
    ],
    mobility:[
      X('Foam rolling','2','10','30s'),
      X('Mobilność bioder/barków','2','10','30s'),
      X('Deska do psa z głową w dół','2','8-10','30s'),
      X('Stretching statyczny','1','8 min','—')
    ],
    run:[
      X('Rozgrzewka marsz','1','5 min','—'),
      X('Bieg / trucht','1','20-30 min','—'),
      X('Cool-down / stretch','1','5 min','—')
    ],
    nwEasy:[
      X('World’s greatest stretch','2','6/stronę','30s'),
      X('Rozciąganie taśmy','3','15','45s'),
      X('Marsz','1','35-45 min','—'),
      X('Unoszenie Y','3','12','45s'),
      X('Bird dog','3','8/stronę','30s'),
      X('Rozciąganie łydek','2','45s/stronę','—'),
      X('Rozciąganie w framudze','2','30s','—')
    ],
    nwStrength:[
      X('Przysiad Goblet','3','10-12','90s'),
      X('Martwy ciąg RDL','3','8-10','120s'),
      X('Wykrok wsteczny','3','10/stronę','75s'),
      X('Ściąganie do twarzy (face pull)','3','15','45s'),
      X('Wspięcia na palce stojąc','3','15-20','45s'),
      X('Deska','3','40s','45s'),
      X('Rozciąganie biodrowo-lędźwiowego','2','45s/stronę','—')
    ],
    nwLong:[
      X('Rozciąganie zginaczy biodra (dynamiczne)','2','8/stronę','30s'),
      X('Marsz','1','50-70 min','—'),
      X('Gąsienica (inchworm)','2','6-8','45s'),
      X('Mostek biodrowy','3','12-15','45s'),
      X('Rozciąganie figure-4','2','45s/stronę','—'),
      X('Rozciąganie łydek','2','45s/stronę','—')
    ],
    fnPrev:[
      X('Muszla (clamshell)','3','15/stronę','45s'),
      X('Monster walk (chód)','3','12 kroków/stronę','45s'),
      X('Przywodzenie piłkarskie z taśmą','3','12/stronę','45s'),
      X('Deska kopenhaska','3','25s/stronę','45s'),
      X('Uginanie nordyckie','3','5-8','90s'),
      X('Mostek biodrowy','3','12','45s'),
      X('Wyciskanie Pallofa','3','10/stronę','45s')
    ],
    fnPower:[
      X('World’s greatest stretch','2','5/stronę','30s'),
      X('Przysiad Goblet','3','8-10','90s'),
      X('Martwy ciąg RDL','3','8','120s'),
      X('Wykrok boczny','3','8/stronę','60s'),
      X('Wykrok wsteczny','3','8/stronę','75s'),
      X('Przysiad z wyskokiem','3','6-8','75s'),
      X('Deska boczna','3','30s/stronę','30s')
    ],
    fnPitch:[
      X('A-skip','3','20 m','30s'),
      X('B-skip','3','20 m','30s'),
      X('Wysokie kolana','3','20s','30s'),
      X('Bieg','6','1 min','90s'),
      X('Skakanka','4','45s','45s'),
      X('Rozciąganie butterfly','2','45s','—'),
      X('Rozciąganie łydek','2','45s/stronę','—')
    ],
    runEasy:[
      X('World’s greatest stretch','2','6/stronę','30s'),
      X('A-skip','3','20 m','30s'),
      X('B-skip','3','20 m','30s'),
      X('Pięty do pośladków','2','20s','20s'),
      X('Bieg','1','25-40 min','—'),
      X('Rozciąganie łydek','2','45s/stronę','—'),
      X('Rozciąganie figure-4','2','45s/stronę','—')
    ],
    runStrength:[
      X('Mostek biodrowy — aktywacja','2','12','30s'),
      X('Martwy ciąg RDL','3','8-10','120s'),
      X('Wykrok wsteczny','3','8/stronę','75s'),
      X('Uginanie nordyckie','3','5-8','90s'),
      X('Wspięcia na palce stojąc','3','15-20','45s'),
      X('Deska','3','40s','45s'),
      X('Bird dog','3','8/stronę','30s'),
      X('Rozciąganie biodrowo-lędźwiowego','2','45s/stronę','—')
    ],
    runQuality:[
      X('A-skip','3','20 m','30s'),
      X('Wysokie kolana','3','20s','20s'),
      X('Bieg','8','1 min','90s'),
      X('Marsz','1','5 min','—'),
      X('Rozciąganie łydek','2','45s/stronę','—'),
      X('Rozciąganie figure-4','2','45s/stronę','—')
    ],
    nwGymA:[
      X('Mostek biodrowy — aktywacja','2','12','30s'),
      X('Martwy ciąg RDL','4','8-10','120s'),
      X('Wypychanie bioder (hip thrust)','3','10-12','90s'),
      X('Wiosłowanie hantlem','3','10/stronę','75s'),
      X('Ściąganie do twarzy (face pull)','3','15','45s'),
      X('Unoszenie Y','3','12','45s'),
      X('Deska','3','40s','45s')
    ],
    nwGymB:[
      X('Przysiad Goblet','3','10-12','90s'),
      X('Wykrok wsteczny','3','10/stronę','75s'),
      X('Wspięcia na palce stojąc','3','15-20','45s'),
      X('Rozciąganie taśmy','3','15','45s'),
      X('Wyciskanie Pallofa','3','10/stronę','45s'),
      X('Bird dog','3','8/stronę','30s'),
      X('Rozciąganie biodrowo-lędźwiowego','2','45s/stronę','—')
    ],
    nwGymC:[
      X('Przysiad bułgarski','3','8/stronę','90s'),
      X('Mostek biodrowy','3','12-15','45s'),
      X('Pompki','3','8-12','60s'),
      X('Unoszenie Y','3','12','45s'),
      X('Deska boczna','3','30s/stronę','30s'),
      X('Rozciąganie w framudze','2','30s','—')
    ],
    fnGymA:[
      X('Muszla (clamshell)','3','15/stronę','45s'),
      X('Monster walk (chód)','3','12 kroków/stronę','45s'),
      X('Uginanie nordyckie','3','5-8','90s'),
      X('Deska kopenhaska','3','25s/stronę','45s'),
      X('Martwy ciąg RDL','3','8','120s'),
      X('Przywodzenie piłkarskie z taśmą','3','12/stronę','45s'),
      X('Wyciskanie Pallofa','3','10/stronę','45s')
    ],
    fnGymB:[
      X('Przysiad Goblet','3','8-10','90s'),
      X('Przysiad bułgarski','3','8/stronę','90s'),
      X('Wykrok boczny','3','8/stronę','60s'),
      X('Wypychanie bioder (hip thrust)','3','8-10','90s'),
      X('Wspięcia na palce stojąc','3','12-15','45s'),
      X('Deska boczna','3','30s/stronę','30s')
    ],
    fnGymC:[
      X('Przysiad z wyskokiem','3','6-8','75s'),
      X('Wykrok wsteczny','3','8/stronę','75s'),
      X('Wypady z wyskokiem','3','6/stronę','75s'),
      X('Wiosłowanie hantlem','3','10/stronę','75s'),
      X('Pompki','3','8-12','60s'),
      X('Wyciskanie Pallofa','3','8/stronę','45s'),
      X('Deska','3','40s','30s')
    ],
    runGymA:[
      X('Mostek biodrowy — aktywacja','2','12','30s'),
      X('Martwy ciąg RDL','4','8-10','120s'),
      X('Uginanie nordyckie','3','5-8','90s'),
      X('Wykrok wsteczny','3','8/stronę','75s'),
      X('Wspięcia na palce stojąc','3','15-20','45s'),
      X('Deska','3','40s','45s'),
      X('Bird dog','3','8/stronę','30s')
    ],
    runGymB:[
      X('Przysiad bułgarski','3','8/stronę','90s'),
      X('Wypychanie bioder (hip thrust)','3','10-12','90s'),
      X('Wykrok boczny','3','8/stronę','60s'),
      X('Muszla (clamshell)','3','15/stronę','45s'),
      X('Monster walk (chód)','3','10 kroków/stronę','45s'),
      X('Wyciskanie Pallofa','3','10/stronę','45s'),
      X('Rozciąganie biodrowo-lędźwiowego','2','45s/stronę','—')
    ],
    runGymC:[
      X('Przysiad Goblet','3','10-12','90s'),
      X('Wspięcia na palce stojąc','3','15-20','45s'),
      X('Wspięcia na palce jednonóż','3','12/noga','45s'),
      X('Wiosłowanie hantlem','3','10/stronę','75s'),
      X('Deska boczna','3','30s/stronę','30s'),
      X('Rozciąganie łydek','2','45s/stronę','—'),
      X('Rozciąganie figure-4','2','45s/stronę','—')
    ],
    pplStrPush:[
      X('Wyciskanie hantli leżąc','4','4-6','180s'),
      X('Wyciskanie na maszynie skos+','4','5-6','180s'),
      X('Krzyżowanie wyciągów dół–góra','3','8-10','90s'),
      X('Wyciskanie hantli siedząc','4','5-6','150s'),
      X('Prostowanie tricepsa wyciąg','3','8-10','90s'),
      X('Przysiad hack maszyna','4','5-6','180s'),
      X('Wyciskanie nogami','3','6-8','120s')
    ],
    pplStrPull:[
      X('Martwy ciąg RDL','4','4-6','210s'),
      X('Ściąganie drążka szerokim chwytem','4','6-8','150s'),
      X('Wiosłowanie na maszynie','4','6-8','150s'),
      X('Ściąganie do twarzy (face pull)','3','10-12','75s'),
      X('Uginanie na maszynie','3','8-10','90s'),
      X('Uginanie nóg leżąc','3','8-10','90s')
    ],
    pplStrLegs:[
      X('Przysiad hack maszyna','4','4-6','180s'),
      X('Martwy ciąg RDL','4','5-6','180s'),
      X('Wyciskanie nogami','4','6-8','150s'),
      X('Uginanie nóg leżąc','3','8-10','90s'),
      X('Wypychanie bioder (hip thrust)','3','6-8','120s'),
      X('Wspięcia na palce stojąc','4','8-12','60s')
    ]
  };
})();

function sessionIsRestFocus(focus){
  const s=String(focus||'').trim();
  if(!s)return false;
  if(/^rest$/i.test(s))return true;
  if(/^rest\b/i.test(s)&&!/test/i.test(s))return true;
  return false;
}

function sessionExercisesForFocus(focus){
  const raw=String(focus||'');
  const s=raw.toLowerCase();
  const P=TPL_SESSIONS;
  if(sessionIsRestFocus(raw))return[];
  if(/test\s*1\s*rm|test 1rm|test sił|1rm \(opcja\)|test sił —|test: maks/.test(s))return P.test1rm;
  if(/10\s*[×x]\s*10|gvt/.test(s)){
    if(/nóg|nogi|przysiad|rdl|leg press/.test(s))return P.gvtLegs;
    if(/bark|ramion|ohp|biceps/.test(s))return P.gvtShoulders;
    return P.gvtChestBack;
  }
  if(/tabata/.test(s))return hiitIntervalSession(parseIntervalProtocol(raw)||{rounds:8,workSec:20,restSec:10});
  if(/emom/.test(s))return P.emom;
  if(/amrap|cindy/.test(s))return P.amrap;
  if(/klatka/.test(s)&&/plecy/.test(s))return P.arnoldChestBack;
  if(/barki/.test(s)&&/ramion/.test(s))return P.arnoldShoulders;
  if(/upper power/.test(s))return P.upperPower;
  if(/lower power/.test(s))return P.lowerPower;
  if(/upper hyper/.test(s))return P.upperHyper;
  if(/lower hyper/.test(s))return P.lowerHyper;
  if(/siła ppl/.test(s)||(/push/.test(s)&&/czwor/.test(s))){
    if(/pull|plecy|dwugł/.test(s)&&!/czwor/.test(s)&&!/push/.test(s))return P.pplStrPull;
    if(/nogi|legs/.test(s)&&!/czwor/.test(s)&&!/push/.test(s))return P.pplStrLegs;
    if(/pull|plecy/.test(s)&&!/push/.test(s))return P.pplStrPull;
    return P.pplStrPush;
  }
  if(/ohp:/.test(s)||(/^ohp/.test(s)))return P.wendlerOHP;
  if(/martwy ciąg:|martwy:/.test(s))return P.wendlerDL;
  if(/wyciskanie:/.test(s)&&!/hantli/.test(s))return P.wendlerBP;
  if(/przysiad:/.test(s))return P.wendlerSQ;
  if(/push b|push — objętość|push — lekki/.test(s))return P.pushB;
  if(/push/.test(s))return P.pushA;
  if(/pull b|pull — martwy|pull — lekki/.test(s))return P.pullB;
  if(/pull/.test(s))return P.pullA;
  if(/legs b|legs b|pośladki \+ dwugł/.test(s))return P.legsB;
  if(/legs a|legs —|legs — ciężki|legs — lekki/.test(s))return P.legsA;
  if(/glute.*legs b|legs b/.test(s))return P.gluteB;
  if(/glute/.test(s))return P.gluteA;
  if(/upper b/.test(s))return P.upperB;
  if(/upper a|upper —/.test(s)||(/upper/.test(s)&&!/lower/.test(s)))return P.upperA;
  if(/lower b/.test(s))return P.lowerB;
  if(/lower a|lower —|lower/.test(s))return P.lowerA;
  if(/trening a\/b/.test(s))return P.ssAB;
  if(/trening a/.test(s))return P.ssA;
  if(/trening b/.test(s))return P.ssB;
  if(/hiit/.test(s)&&/sił/.test(s))return P.hiitStrength;
  if(/hiit/.test(s))return hiitIntervalSession(parseIntervalProtocol(raw)||{rounds:8,workSec:20,restSec:40});
  if(/liss/.test(s))return P.liss;
  if(/kettlebell|\bkb:|\bkb |swing/.test(s))return P.wod2;
  if(/funkcjonal|bear crawl|farmer/.test(s))return P.functional;
  if(/wod/.test(s))return P.wod1;
  if(/mobiln|mobility|foam roller|stretch|joga/.test(s))return P.mobility;
  if(/siła nordic/.test(s)){
    if(/łańcuch/.test(s))return P.nwGymA;
    if(/jednonóż/.test(s))return P.nwGymC;
    return P.nwGymB;
  }
  if(/siła piłk/.test(s)){
    if(/pachwin|dwugł/.test(s))return P.fnGymA;
    if(/moc/.test(s))return P.fnGymC;
    return P.fnGymB;
  }
  if(/siła biegacza\s+[—-]/.test(s)){
    if(/łańcuch/.test(s))return P.runGymA;
    if(/jednonóż/.test(s))return P.runGymB;
    if(/łydk/.test(s))return P.runGymC;
    return P.runGymA;
  }
  if(/nordic|kijk/.test(s)){
    if(/sił/.test(s))return P.nwStrength;
    if(/dłuższy|long/.test(s))return P.nwLong;
    return P.nwEasy;
  }
  if(/piłk|piłka|soccer|boisk/.test(s)){
    if(/prewenc|uraz|kopenh/.test(s))return P.fnPrev;
    if(/sił|kierunk|moc/.test(s))return P.fnPower;
    return P.fnPitch;
  }
  if(/bieg/.test(s)&&(/skip|łatwy/.test(s)))return P.runEasy;
  if(/siła bieg|siła pod bieg|siła biegacza/.test(s))return P.runStrength;
  if(/interwał|jakość bieg|długi bieg/.test(s))return P.runQuality;
  if(/bieg|c25k|cardio|marsz|trucht|cooper/.test(s))return P.run;
  if(/fbw b/.test(s))return P.fbwB;
  if(/fbw c/.test(s))return P.fbwC;
  if(/fbw|full\s*body/.test(s))return P.fbwA;
  if(/klatka/.test(s))return P.pushA;
  if(/plecy/.test(s))return P.pullA;
  if(/barki/.test(s))return P.arnoldShoulders;
  if(/nóg|nogi|przysiad|czwor|dwugł|poślad/.test(s))return P.legsA;
  return P.fbwA;
}

window.tplEx=tplEx;
window.parseIntervalProtocol=parseIntervalProtocol;
window.hiitIntervalSession=hiitIntervalSession;
window.TPL_SESSIONS=TPL_SESSIONS;
window.sessionIsRestFocus=sessionIsRestFocus;
window.sessionExercisesForFocus=sessionExercisesForFocus;


const PLAN_TEMPLATES=[
  // Mikrocykle / schematy tygodnia (bez periodyzacji — ta jest w Programach)
  {id:'t01',name:'Schemat PPL 3× — Push / Pull / Legs',goal:'masa',level:'sredni',method:'PPL',days:3,weeks:1,
   desc:'Mikrocykl tygodnia: Push, Pull, Legs. Przypisz i zapętlaj w kalendarzu. Pełna periodyzacja → Bloki 4–16 tyg.',
   tags:['mikrocykl','schemat tygodnia','masa','PPL','3×/tydzień','sztanga'],
   color:'var(--accent)',popularity:98,
   schedule:['Pon: Push','Śr: Pull','Pt: Legs'],
   days_detail:[
     {name:'Push — Klatka, Barki, Triceps',exercises:[
       {n:'Wyciskanie sztangi leżąc',s:'4',r:'6-8',rest:'180s'},
       {n:'Wyciskanie hantli skos+',s:'3',r:'10-12',rest:'90s'},
       {n:'Rozpiętki wyciąg',s:'3',r:'12-15',rest:'60s'},
       {n:'OHP ze sztangą',s:'4',r:'8-10',rest:'120s'},
       {n:'Wznosy hantli bokiem',s:'4',r:'12-15',rest:'60s'},
       {n:'Prostowanie triceps wyciąg',s:'3',r:'12-15',rest:'60s'},
       {n:'Dipy na poręczach',s:'3',r:'10-12',rest:'90s'},
     ]},
     {name:'Pull — Plecy, Biceps',exercises:[
       {n:'Martwy ciąg',s:'4',r:'5-6',rest:'240s'},
       {n:'Podciąganie na drążku',s:'4',r:'6-10',rest:'120s'},
       {n:'Wiosłowanie sztangą',s:'3',r:'8-10',rest:'120s'},
       {n:'Wiosłowanie hantlą',s:'3',r:'10-12',rest:'90s'},
       {n:'Ściąganie wyciąg górny',s:'3',r:'12-15',rest:'75s'},
       {n:'Uginanie ramion ze sztangą',s:'3',r:'10-12',rest:'75s'},
       {n:'Uginanie młotkowe',s:'3',r:'12',rest:'60s'},
     ]},
     {name:'Legs — Nogi, Pośladki',exercises:[
       {n:'Przysiad ze sztangą',s:'4',r:'6-8',rest:'180s'},
       {n:'Wyciskanie nogami',s:'3',r:'10-12',rest:'120s'},
       {n:'Wypady z hantlami',s:'3',r:'12/stronę',rest:'90s'},
       {n:'Prostowanie nóg maszyna',s:'3',r:'15',rest:'60s'},
       {n:'Uginanie nóg leżąc',s:'3',r:'12-15',rest:'60s'},
       {n:'Wspięcia na palce stojąc',s:'4',r:'15-20',rest:'60s'},
     ]},
   ]},

  {id:'t02',name:'Schemat PPL 6× — wysoka częstotliwość',goal:'masa',level:'zaawansowany',method:'PPL',days:6,weeks:1,
   desc:'Mikrocykl 6-dniowy PPL (każda partia 2×/tydzień). Schemat tygodnia — bez gotowej ścieżki progresji wielotygodniowej.',
   tags:['mikrocykl','schemat tygodnia','masa','PPL','6×/tydzień','zaawansowany'],
   color:'var(--accent)',popularity:85,
   schedule:['Pon: Push','Wt: Pull','Śr: Legs','Czw: Push','Pt: Pull','Sob: Legs'],
   days_detail:[]},

  {id:'t03',name:'Schemat FBW 3× — pełne ciało',goal:'masa',level:'poczatkujacy',method:'FBW',days:3,weeks:1,
   desc:'Mikrocykl Full Body 3×/tydzień. Klocek na start; gotowy blok 4 tyg. z fazami znajdziesz w Programach.',
   tags:['mikrocykl','schemat tygodnia','masa','FBW','3×/tydzień','początkujący'],
   color:'var(--teal)',popularity:95,
   schedule:['Pon: Full Body A','Śr: Full Body B','Pt: Full Body A/B'],
   days_detail:[
     {name:'Full Body A',exercises:[
       {n:'Przysiad ze sztangą',s:'3',r:'5',rest:'180s'},
       {n:'Wyciskanie sztangi leżąc',s:'3',r:'5',rest:'180s'},
       {n:'Wiosłowanie sztangą',s:'3',r:'5',rest:'180s'},
       {n:'OHP ze sztangą',s:'2',r:'5',rest:'120s'},
       {n:'Martwy ciąg',s:'1',r:'5',rest:'240s'},
     ]},
     {name:'Full Body B',exercises:[
       {n:'Przysiad ze sztangą',s:'3',r:'5',rest:'180s'},
       {n:'Wyciskanie sztangi leżąc',s:'3',r:'5',rest:'180s'},
       {n:'Podciąganie/wspomagane',s:'3',r:'5',rest:'180s'},
       {n:'OHP ze sztangą',s:'2',r:'5',rest:'120s'},
       {n:'Martwy ciąg',s:'1',r:'5',rest:'240s'},
     ]},
   ]},

  {id:'t04',name:'Schemat Upper / Lower 4×',goal:'masa',level:'sredni',method:'UL',days:4,weeks:1,
   desc:'Mikrocykl: 2× góra + 2× dół. Schemat tygodnia do ręcznego zapętlenia.',
   tags:['mikrocykl','schemat tygodnia','masa','Upper/Lower','4×/tydzień'],
   color:'var(--blue)',popularity:88,
   schedule:['Pon: Upper A','Wt: Lower A','Czw: Upper B','Pt: Lower B'],
   days_detail:[]},

  {id:'t07',name:'Schemat PHUL — Power / Hypertrophy',goal:'masa',level:'zaawansowany',method:'UL',days:4,weeks:1,
   desc:'Tygodniowy split Power Hypertrophy Upper/Lower (4 sesje). Bez wbudowanego deloadu — to klocek, nie makrocykl.',
   tags:['mikrocykl','schemat tygodnia','masa','siła','PHUL','4×/tydzień'],
   color:'var(--purple)',popularity:80,
   schedule:['Pon: Upper Power','Wt: Lower Power','Czw: Upper Hyper','Pt: Lower Hyper'],
   days_detail:[]},

  {id:'t08',name:'Schemat Fat Loss — FBW 4×',goal:'redukcja',level:'sredni',method:'FBW',days:4,weeks:1,
   desc:'Mikrocykl redukcyjny FBW 4×/tydzień z krótkimi przerwami. Schemat tygodnia.',
   tags:['mikrocykl','schemat tygodnia','redukcja','FBW','4×/tydzień','cardio'],
   color:'var(--red)',popularity:82,
   schedule:['Pon: FBW','Wt: Cardio LISS','Śr: FBW','Czw: Cardio HIIT','Pt: FBW','Sob: Cardio LISS'],
   days_detail:[
     {name:'Full Body — Redukcja',exercises:[
       {n:'Przysiad goblet',s:'4',r:'12-15',rest:'60s'},
       {n:'Wyciskanie hantli leżąc',s:'3',r:'12-15',rest:'60s'},
       {n:'Wiosłowanie hantlą',s:'3',r:'12-15',rest:'60s'},
       {n:'Wypady z hantlami',s:'3',r:'12/stronę',rest:'60s'},
       {n:'OHP hantlami',s:'3',r:'12-15',rest:'60s'},
       {n:'Deski (Plank)',s:'3',r:'45s',rest:'45s'},
       {n:'Mountain Climbers',s:'3',r:'30s',rest:'30s'},
     ]},
   ]},

  {id:'t09',name:'Schemat HIIT + Siła 3×',goal:'redukcja',level:'sredni',method:'FBW',days:3,weeks:1,
   desc:'Mikrocykl: siła + interwały w jednym tygodniu. Bez faz 6–8 tyg.',
   tags:['mikrocykl','schemat tygodnia','redukcja','HIIT','obwód','3×/tydzień'],
   color:'var(--red)',popularity:75,
   schedule:['Pon/Śr/Pt: HIIT+Siła'],
   days_detail:[]},

  {id:'t10',name:'Schemat Kondycja ogólna 3×',goal:'kondycja',level:'poczatkujacy',method:'FBW',days:3,weeks:1,
   desc:'Mikrocykl sprawnościowy 3×/tydzień. Klocek do zapętlenia.',
   tags:['mikrocykl','schemat tygodnia','kondycja','3×/tydzień','mobilność','dla każdego'],
   color:'var(--blue)',popularity:79,
   schedule:['Pon: Siła','Śr: Cardio + Core','Pt: Funkcjonalny'],
   days_detail:[]},

  {id:'t11',name:'Schemat Atletyzm 4×',goal:'kondycja',level:'sredni',method:'UL',days:4,weeks:1,
   desc:'Mikrocykl atletyczny (siła/moc/wytrzymałość) na 4 dni. Schemat tygodnia.',
   tags:['mikrocykl','schemat tygodnia','kondycja','atletyzm','moc','4×/tydzień'],
   color:'var(--blue)',popularity:72,
   schedule:['Pon: Siła górna','Wt: Moc+sprint','Czw: Siła dolna','Pt: Wytrzymałość'],
   days_detail:[]},

  {id:'t12',name:'Schemat Glute & Legs 3×',goal:'kobieta',level:'sredni',method:'UL',days:3,weeks:1,
   desc:'Mikrocykl z priorytetem pośladków i nóg. Schemat tygodnia.',
   tags:['mikrocykl','schemat tygodnia','kobieta','pośladki','nogi','3×/tydzień'],
   color:'var(--purple)',popularity:94,
   schedule:['Pon: Glutes+Legs A','Śr: Upper Body','Pt: Glutes+Legs B'],
   days_detail:[
     {name:'Glutes & Legs A',exercises:[
       {n:'Hip thrust ze sztangą',s:'4',r:'10-12',rest:'90s'},
       {n:'Przysiad sumo',s:'4',r:'10-12',rest:'90s'},
       {n:'RDL ze sztangą',s:'3',r:'10-12',rest:'90s'},
       {n:'Abdukcja na maszynie',s:'4',r:'15-20',rest:'60s'},
       {n:'Wypady bułgarskie',s:'3',r:'10/stronę',rest:'75s'},
       {n:'Uginanie nóg leżąc',s:'3',r:'12-15',rest:'60s'},
       {n:'Wspięcia na palce',s:'4',r:'15-20',rest:'45s'},
     ]},
     {name:'Upper Body — Kobiecy',exercises:[
       {n:'Wyciskanie hantli siedząc',s:'3',r:'12-15',rest:'75s'},
       {n:'Butterfly maszyna',s:'3',r:'12-15',rest:'60s'},
       {n:'Ściąganie wyciąg szerokim',s:'3',r:'12-15',rest:'75s'},
       {n:'Wiosłowanie wyciąg siedzący',s:'3',r:'12-15',rest:'75s'},
       {n:'Wznosy ramion bokiem',s:'3',r:'15',rest:'60s'},
       {n:'Uginanie ramion',s:'3',r:'12-15',rest:'60s'},
       {n:'Plank + warianty',s:'3',r:'40s',rest:'30s'},
     ]},
   ]},

  {id:'t13',name:'Schemat Full Body — kobiety 3×',goal:'kobieta',level:'poczatkujacy',method:'FBW',days:3,weeks:1,
   desc:'Mikrocykl FBW pod sylwetkę kobiet. Schemat tygodnia.',
   tags:['mikrocykl','schemat tygodnia','kobieta','FBW','3×/tydzień','początkujący'],
   color:'var(--purple)',popularity:88,
   schedule:['Pon/Śr/Pt: Full Body'],
   days_detail:[]},

  {id:'t14',name:'Schemat Tone & Sculpt 4×',goal:'kobieta',level:'sredni',method:'UL',days:4,weeks:1,
   desc:'Mikrocykl rzeźbiący 4×/tydzień. Schemat tygodnia.',
   tags:['mikrocykl','schemat tygodnia','kobieta','rzeźba','4×/tydzień','ton'],
   color:'var(--purple)',popularity:82,
   schedule:['Pon: Upper A','Wt: Lower A','Czw: Upper B','Pt: Lower B'],
   days_detail:[]},

  {id:'t15',name:'Schemat Senior Active 3×',goal:'senior',level:'poczatkujacy',method:'FBW',days:3,weeks:1,
   desc:'Mikrocykl bezpieczny dla seniorów. Schemat tygodnia.',
   tags:['mikrocykl','schemat tygodnia','senior','3×/tydzień','mobilność','bezpieczny'],
   color:'var(--teal)',popularity:76,
   schedule:['Pon/Śr/Pt: Full Body + Mobilność'],
   days_detail:[
     {name:'Senior — Full Body',exercises:[
       {n:'Przysiad do krzesła (BW)',s:'3',r:'10-15',rest:'90s'},
       {n:'Wyciskanie hantli siedząc',s:'3',r:'12-15',rest:'90s'},
       {n:'Wiosłowanie hantlą (oparcie)',s:'3',r:'12-15',rest:'90s'},
       {n:'Step-up na podest',s:'3',r:'10/stronę',rest:'90s'},
       {n:'Rotacje tułowia z taśmą',s:'3',r:'12/stronę',rest:'60s'},
       {n:'Plank na kolanach',s:'3',r:'20-30s',rest:'60s'},
       {n:'Stretching statyczny',s:'1',r:'10 min',rest:'—'},
     ]},
   ]},

  {id:'t20',name:'Schemat Calisthenics 4×',goal:'masa',level:'sredni',method:'UL',days:4,weeks:1,
   desc:'Mikrocykl kalisteniki (push/pull/legs/core). Schemat tygodnia.',
   tags:['mikrocykl','schemat tygodnia','masa','kalistenika','bez sprzętu','4×/tydzień'],
   color:'var(--teal)',popularity:77,
   schedule:['Pon: Push','Wt: Pull','Czw: Push','Pt: Pull+Legs'],
   days_detail:[
     {name:'Push — Klatka, Barki, Triceps',exercises:[
       {n:'Pompki szerokie',s:'4',r:'15-20',rest:'90s'},
       {n:'Pompki skośne (nogi wyżej)',s:'3',r:'12-15',rest:'75s'},
       {n:'Pompki diamentowe',s:'3',r:'10-15',rest:'75s'},
       {n:'Pompki na jednej ręce (progresja)',s:'3',r:'5/stronę',rest:'90s'},
       {n:'Dipy na krześle',s:'4',r:'12-15',rest:'75s'},
       {n:'Pike push-ups',s:'3',r:'12',rest:'60s'},
     ]},
     {name:'Pull — Plecy, Biceps',exercises:[
       {n:'Podciąganie podchwytem',s:'4',r:'6-10',rest:'120s'},
       {n:'Podciąganie nachwytem',s:'3',r:'6-10',rest:'120s'},
       {n:'Australian pull-ups',s:'3',r:'12-15',rest:'90s'},
       {n:'Face pulls z taśmą',s:'3',r:'15',rest:'60s'},
       {n:'Uginanie z taśmą',s:'3',r:'15',rest:'60s'},
     ]},
   ]},

  {id:'t21',name:'Schemat Home — hantle 3×',goal:'masa',level:'poczatkujacy',method:'FBW',days:3,weeks:1,
   desc:'Mikrocykl domowy z hantlami. Schemat tygodnia.',
   tags:['mikrocykl','schemat tygodnia','masa','hantle','dom','3×/tydzień'],
   color:'var(--blue)',popularity:85,
   schedule:['Pon/Śr/Pt: Full Body'],
   days_detail:[]},

  {id:'t22',name:'Schemat Crossfit-Style 5×',goal:'kondycja',level:'sredni',method:'FBW',days:5,weeks:1,
   desc:'Mikrocykl wysokiej gęstości 5×/tydzień. Schemat tygodnia — bloki Tabata/AMRAP/EMOM są w Programach.',
   tags:['mikrocykl','schemat tygodnia','kondycja','crossfit','5×/tydzień','intensywny'],
   color:'var(--red)',popularity:70,
   schedule:['Pon–Pt: WOD (zmienny)'],
   days_detail:[]},

  {id:'t23',name:'Schemat Rekompozycja 4×',goal:'masa',level:'sredni',method:'UL',days:4,weeks:1,
   desc:'Mikrocykl Upper/Lower pod rekompozycję. Schemat tygodnia.',
   tags:['mikrocykl','schemat tygodnia','masa','redukcja','rekompo','4×/tydzień'],
   color:'var(--purple)',popularity:73,
   schedule:['Pon: Upper','Wt: Lower','Czw: Upper','Pt: Lower'],
   days_detail:[]},

  {id:'t24',name:'Schemat FBW + Cardio 3×',goal:'redukcja',level:'poczatkujacy',method:'FBW',days:3,weeks:1,
   desc:'Mikrocykl FBW z sesją cardio. Schemat tygodnia.',
   tags:['mikrocykl','schemat tygodnia','redukcja','FBW','3×/tydzień','cardio','początkujący'],
   color:'var(--red)',popularity:86,
   schedule:['Pon: FBW','Wt: Cardio','Śr: FBW','Czw: Cardio','Pt: FBW'],
   days_detail:[]},

  {id:'t25',name:'Schemat Nordic walking 3×',goal:'kondycja',level:'poczatkujacy',method:'FBW',days:3,weeks:1,
   desc:'Mikrocykl: marsz z kijkami + siła postawy (plecy, pośladki, łydki). Schemat tygodnia do zapętlenia.',
   tags:['mikrocykl','schemat tygodnia','kondycja','nordic walking','kije','marsz','3×/tydzień'],
   color:'var(--blue)',popularity:84,
   schedule:['Pon: NW łatwy','Śr: Siła pod kije','Pt: NW dłuższy'],
   days_detail:[]},

  {id:'t26',name:'Schemat Piłka nożna 4×',goal:'kondycja',level:'sredni',method:'FBW',days:4,weeks:1,
   desc:'Mikrocykl piłkarski: prewencja pachwin/dwugłowych, siła, zmiana kierunku i kondycja boiskowa.',
   tags:['mikrocykl','schemat tygodnia','kondycja','piłka nożna','soccer','prewencja','4×/tydzień'],
   color:'var(--teal)',popularity:87,
   schedule:['Pon: Prewencja','Wt: Siła + COD','Czw: Kondycja boiskowa','Pt: Prewencja B'],
   days_detail:[]},

  {id:'t27',name:'Schemat Bieganie 3×',goal:'kondycja',level:'poczatkujacy',method:'FBW',days:3,weeks:1,
   desc:'Mikrocykl biegowy: łatwy bieg + skipy, siła biegacza i interwały. Program 8 tyg. C25K → Programy.',
   tags:['mikrocykl','schemat tygodnia','kondycja','bieganie','bieg','skipy','3×/tydzień'],
   color:'var(--blue)',popularity:90,
   schedule:['Pon: Bieg łatwy + skipy','Śr: Siła biegacza','Pt: Interwały'],
   days_detail:[]},

  {id:'t28',name:'Schemat Siła — Nordic walking 3×',goal:'kondycja',level:'poczatkujacy',method:'FBW',days:3,weeks:1,
   desc:'Tylko siłownia pod kije: łańcuch tylny, postawa barków, jednonóż. Sesję z kijkami zostaw na inny dzień.',
   tags:['mikrocykl','schemat tygodnia','siła','nordic walking','kije','siłownia','3×/tydzień'],
   color:'var(--teal)',popularity:83,
   schedule:['Pon: Łańcuch tylny + kije','Śr: Nogi i postawa','Pt: Jednonóż'],
   days_detail:[]},

  {id:'t29',name:'Schemat Siła — Piłka nożna 3×',goal:'kondycja',level:'sredni',method:'FBW',days:3,weeks:1,
   desc:'Tylko siłownia pod piłkę: dwugłowe, pachwiny, jednonóż, zmiana kierunku i moc. Boisko zostaw na osobny dzień.',
   tags:['mikrocykl','schemat tygodnia','siła','piłka nożna','prewencja','siłownia','3×/tydzień'],
   color:'var(--teal)',popularity:86,
   schedule:['Pon: Dwugłowe + pachwiny','Śr: Nogi + COD','Pt: Moc'],
   days_detail:[]},

  {id:'t30',name:'Schemat Siła — Biegacz 3×',goal:'kondycja',level:'sredni',method:'FBW',days:3,weeks:1,
   desc:'Tylko siłownia pod biegacza: RDL, nordic curl, jednonóż, łydki i core. Sesję biegową zostaw na inny dzień.',
   tags:['mikrocykl','schemat tygodnia','siła','bieganie','biegacz','siłownia','3×/tydzień'],
   color:'var(--teal)',popularity:88,
   schedule:['Pon: Łańcuch tylny','Śr: Jednonóż','Pt: Łydki i core'],
   days_detail:[]},

  {id:'t31',name:'Schemat Siła PPL 3× — studio',goal:'sila',level:'sredni',method:'PPL',days:3,weeks:1,
   desc:'Te same ćwiczenia co PPL hipertrofia ze studia (hantle, skos maszyna, hack, wiosłowanie maszyna), ale pod siłę: 4–6 powt., przerwy 3 min. Progresja: najpierw powt. w zakresie, potem +kg. Pełny blok 8 tyg. (DUP) → Programy.',
   tags:['mikrocykl','schemat tygodnia','siła','PPL','3×/tydzień','studio','hantle','hack squat'],
   color:'var(--gold)',popularity:90,
   schedule:['Pon: Push + czworogłowe','Śr: Pull + dwugłowe','Pt: Nogi'],
   days_detail:[]}
];

function fillReadyTemplateSessions(){
  const P=TPL_SESSIONS;
  function D(name,key){
    return{name:name,exercises:(P[key]||P.fbwA).map(e=>({n:e.n,s:e.s,r:e.r,rest:e.rest}))};
  }
  const by={};
  PLAN_TEMPLATES.forEach(t=>{by[t.id]=t;});
  function set(id,days){if(by[id])by[id].days_detail=days;}

  set('t02',[
    D('Push A — Klatka, Barki, Triceps','pushA'),
    D('Pull A — Plecy, Biceps','pullA'),
    D('Legs A — Czworogłowe','legsA'),
    D('Push B — Objętość','pushB'),
    D('Pull B — Martwy ciąg','pullB'),
    D('Legs B — Pośladki + Dwugłowe','legsB')
  ]);
  if(by.t03&&(by.t03.days_detail||[]).length<3){
    by.t03.days_detail=by.t03.days_detail.concat([D('Full Body A/B','fbwC')]);
  }
  set('t04',[
    D('Upper A','upperA'),
    D('Lower A','lowerA'),
    D('Upper B','upperB'),
    D('Lower B','lowerB')
  ]);
  set('t07',[
    D('Upper Power','upperPower'),
    D('Lower Power','lowerPower'),
    D('Upper Hyper','upperHyper'),
    D('Lower Hyper','lowerHyper')
  ]);
  set('t08',[
    D('Full Body — Redukcja','fbwCut'),
    D('Cardio LISS','liss'),
    D('Full Body — Redukcja B','fbwCut'),
    D('Cardio HIIT','hiit')
  ]);
  set('t09',[
    D('HIIT + Siła A','hiitStrength'),
    D('HIIT + Siła B','hiitStrength'),
    D('HIIT + Siła C','fbwCut')
  ]);
  set('t10',[
    D('Siła','condStrength'),
    D('Cardio + Core','cardioCore'),
    D('Funkcjonalny','functional')
  ]);
  set('t11',[
    D('Siła górna','athUpper'),
    D('Moc+sprint','athPower'),
    D('Siła dolna','athLower'),
    D('Wytrzymałość','athEnd')
  ]);
  set('t12',[
    D('Glutes & Legs A','gluteA'),
    D('Upper Body — Kobiecy','upperWomen'),
    D('Glutes & Legs B','gluteB')
  ]);
  set('t13',[
    D('Full Body A','fbwWomenA'),
    D('Full Body B','fbwWomenB'),
    D('Full Body C','fbwWomenC')
  ]);
  set('t14',[
    D('Upper A','toneUpperA'),
    D('Lower A','toneLowerA'),
    D('Upper B','toneUpperB'),
    D('Lower B','toneLowerB')
  ]);
  set('t15',[
    D('Senior — Full Body A','seniorA'),
    D('Senior — Full Body B','seniorB'),
    D('Senior — Full Body C','seniorC')
  ]);
  set('t20',[
    D('Push — Klatka, Barki, Triceps','calPush'),
    D('Pull — Plecy, Biceps','calPull'),
    D('Push B','calPushB'),
    D('Pull+Legs','calPullLegs')
  ]);
  set('t21',[
    D('Full Body A — hantle','homeA'),
    D('Full Body B — hantle','homeB'),
    D('Full Body C — hantle','homeC')
  ]);
  set('t22',[
    D('WOD 1 — Cindy-style','wod1'),
    D('WOD 2 — KB + pompki','wod2'),
    D('WOD 3 — mieszany','wod3'),
    D('WOD 4 — siłowy','wod4'),
    D('WOD 5 — engine','wod5')
  ]);
  set('t23',[
    D('Upper','recompUpper'),
    D('Lower','recompLower'),
    D('Upper B','upperB'),
    D('Lower B','lowerB')
  ]);
  set('t24',[
    D('FBW','fbwCut'),
    D('Cardio','liss'),
    D('FBW B','fbwB'),
    D('Cardio HIIT','hiit'),
    D('FBW C','fbwC')
  ]);
  set('t25',[
    D('Nordic walking — łatwy','nwEasy'),
    D('Nordic walking — siła pod kije','nwStrength'),
    D('Nordic walking — dłuższy','nwLong')
  ]);
  set('t26',[
    D('Piłka — prewencja urazów','fnPrev'),
    D('Piłka — siła i zmiana kierunku','fnPower'),
    D('Piłka — kondycja boiskowa','fnPitch'),
    D('Piłka — prewencja B','fnPrev')
  ]);
  set('t27',[
    D('Bieg łatwy + skipy','runEasy'),
    D('Siła biegacza','runStrength'),
    D('Bieg — interwały','runQuality')
  ]);
  set('t28',[
    D('Siła Nordic — łańcuch tylny i kije','nwGymA'),
    D('Siła Nordic — nogi i postawa','nwGymB'),
    D('Siła Nordic — jednonóż','nwGymC')
  ]);
  set('t29',[
    D('Siła piłka — dwugłowe i pachwiny','fnGymA'),
    D('Siła piłka — nogi i COD','fnGymB'),
    D('Siła piłka — moc','fnGymC')
  ]);
  set('t30',[
    D('Siła biegacza — łańcuch tylny','runGymA'),
    D('Siła biegacza — jednonóż','runGymB'),
    D('Siła biegacza — łydki i core','runGymC')
  ]);
  set('t31',[
    D('Siła PPL — Push + czworogłowe','pplStrPush'),
    D('Siła PPL — Pull + dwugłowe','pplStrPull'),
    D('Siła PPL — Nogi','pplStrLegs')
  ]);
}
fillReadyTemplateSessions();
window.PLAN_TEMPLATES=PLAN_TEMPLATES;
window.fillReadyTemplateSessions=fillReadyTemplateSessions;

function initTemplates(){
  renderTemplates();
  updateTplMyCount();
}

function setTplFilter(f,btn){
  tplFilter=f;
  document.querySelectorAll('.tpl-filter').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active');
  renderTemplates();
}

function renderTemplates(){
  const el=document.getElementById('tpl-grid');if(!el)return;
  const q=(document.getElementById('tpl-search')?.value||'').toLowerCase();
  const goalMap={masa:'masa',sila:'sila',redukcja:'redukcja',kondycja:'kondycja',kobieta:'kobieta',senior:'senior'};
  const levelMap={poczatkujacy:'poczatkujacy',sredni:'sredni',zaawansowany:'zaawansowany'};
  const methodMap={PPL:'PPL',FBW:'FBW',UL:'Upper/Lower','531':'531'};

  let list=[...PLAN_TEMPLATES,...TPL_CUSTOM];

  if(tplFilter!=='all'){
    if(goalMap[tplFilter])list=list.filter(t=>t.goal===tplFilter);
    else if(levelMap[tplFilter])list=list.filter(t=>t.level===tplFilter);
    else if(methodMap[tplFilter])list=list.filter(t=>t.method===methodMap[tplFilter]||t.method===tplFilter);
  }
  if(q)list=list.filter(t=>t.name.toLowerCase().includes(q)||t.desc.toLowerCase().includes(q)||(t.tags||[]).some(tag=>tag.toLowerCase().includes(q)));

  const goalLabels={masa:'💪 Masa',sila:'🏋️ Siła',redukcja:'🔥 Redukcja',kondycja:'🏃 Kondycja',kobieta:'👩 Kobiety',senior:'🧓 Senior'};
  const levelLabels={poczatkujacy:'🌱 Poczatkujący',sredni:'⚡ Średni',zaawansowany:'🔥 Zaawansowany'};

  if(!list.length){
    el.innerHTML=`<div style="text-align:center;padding:80px;color:var(--muted);">
      <div style="font-size:36px;opacity:0.3;margin-bottom:12px;">📋</div>
      <div style="font-size:14px;font-weight:600;margin-bottom:6px;">Brak schematów tygodnia</div>
      <div style="font-size:12px;">Zmień filtry lub utwórz własny mikrocykl. Programy z fazami → ekran Programy.</div>
    </div>`;return;
  }

  el.innerHTML=`<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px;">
    ${list.map((t,i)=>`<div class="tpl-card" style="animation-delay:${i*0.03}s;border-top:3px solid ${t.color};" onclick="openTplDetail('${t.id}')">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px;">
        <div style="font-size:14px;font-weight:700;line-height:1.3;flex:1;padding-right:8px;">${escHtml(t.name)}</div>
        <div style="font-size:10px;font-family:'DM Mono',monospace;color:var(--muted);white-space:nowrap;">${t.days}×/tydzień</div>
      </div>
      <div style="font-size:11px;color:var(--muted);line-height:1.5;margin-bottom:10px;">${escHtml(t.desc.slice(0,80))}${t.desc.length>80?'…':''}</div>
      <div style="margin-bottom:10px;">
        <span class="tpl-tag" style="background:${t.color}22;color:${t.color};">${goalLabels[t.goal]||t.goal}</span>
        <span class="tpl-tag">${levelLabels[t.level]||t.level}</span>
        <span class="tpl-tag">${escHtml(t.method)}</span>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <div style="display:flex;gap:3px;">
          ${Array.from({length:5},(_,i)=>`<div style="height:3px;width:14px;border-radius:99px;background:${i<Math.round(t.popularity/20)?t.color:'var(--s3)'};"></div>`).join('')}
        </div>
        <div style="font-size:10px;color:var(--muted);">1 tydz. · schemat</div>
      </div>
    </div>`).join('')}
  </div>`;
}

function openTplDetail(id){
  tplDetailId=id;
  const t=[...PLAN_TEMPLATES,...TPL_CUSTOM].find(x=>x.id===id);if(!t)return;
  const goalLabels={masa:'💪 Budowa masy',sila:'🏋️ Siła',redukcja:'🔥 Redukcja',kondycja:'🏃 Kondycja',kobieta:'👩 Dla kobiet',senior:'🧓 Senior'};
  const levelLabels={poczatkujacy:'🌱 Początkujący',sredni:'⚡ Średniozaawansowany',zaawansowany:'🔥 Zaawansowany'};

  const el=document.getElementById('tpl-detail');
  el.innerHTML=`
    <div style="padding:16px 20px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;flex-shrink:0;position:sticky;top:0;background:var(--s1);z-index:1;">
      <div style="font-family:'Bebas Neue',sans-serif;font-size:15px;letter-spacing:1px;">${escHtml(t.name)}</div>
      <button onclick="closeTplDetail()" style="background:none;border:none;color:var(--muted);font-size:22px;cursor:pointer;">×</button>
    </div>
    <div style="padding:20px;">
      <!-- header info -->
      <div style="background:linear-gradient(135deg,${t.color}15,transparent);border:1px solid ${t.color}33;border-radius:12px;padding:16px;margin-bottom:16px;">
        <div style="font-size:13px;color:var(--muted);line-height:1.7;margin-bottom:12px;">${escHtml(t.desc)}</div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;">
          <span class="tpl-tag" style="background:${t.color}22;color:${t.color};">${goalLabels[t.goal]||t.goal}</span>
          <span class="tpl-tag">${levelLabels[t.level]||t.level}</span>
          <span class="tpl-tag">🔁 ${escHtml(t.method)}</span>
          <span class="tpl-tag">📅 ${t.days}× /tydzień</span>
          <span class="tpl-tag">📆 Mikrocykl (1 tydzień)</span>
        </div>
      </div>

      <!-- harmonogram -->
      <div style="margin-bottom:16px;">
        <div style="font-size:10px;font-family:'DM Mono',monospace;color:var(--accent);text-transform:uppercase;margin-bottom:8px;">Harmonogram tygodnia</div>
        ${(t.schedule||[]).map(s=>`<div style="display:flex;gap:8px;padding:6px 0;border-bottom:1px solid var(--border);font-size:12px;">
          <span style="color:${t.color};">→</span><span>${escHtml(s)}</span>
        </div>`).join('')}
      </div>

      <!-- dni treningowe (gotowe do przypisania) -->
      ${t.days_detail?.length?`
      <div style="margin-bottom:16px;">
        <div style="font-size:10px;font-family:'DM Mono',monospace;color:var(--accent);text-transform:uppercase;margin-bottom:8px;">Dni treningowe (${t.days_detail.length})</div>
        ${t.days_detail.map(d=>`
          <div style="background:var(--s2);border:1px solid var(--border);border-radius:10px;padding:12px;margin-bottom:10px;">
            <div style="font-size:12px;font-weight:700;margin-bottom:8px;">${escHtml(d.name)}</div>
            ${(d.exercises||[]).map((ex,i)=>`<div style="display:flex;gap:8px;padding:5px 0;border-bottom:1px solid rgba(255,255,255,0.04);font-size:11px;align-items:center;">
              <span style="width:16px;height:16px;border-radius:4px;background:var(--adim);display:flex;align-items:center;justify-content:center;font-size:9px;font-weight:700;color:var(--accent);flex-shrink:0;">${i+1}</span>
              <span style="flex:1;">${escHtml(ex.n)}</span>
              <span style="font-family:'DM Mono',monospace;color:var(--accent);">${ex.s}×${ex.r}</span>
            </div>`).join('')}
          </div>`).join('')}
      </div>`:''}

      <!-- popularity -->
      <div style="margin-bottom:16px;">
        <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:5px;">
          <span style="color:var(--muted);">Popularność</span>
          <span style="color:${t.color};font-weight:700;">${t.popularity}%</span>
        </div>
        <div style="height:5px;background:var(--s3);border-radius:99px;overflow:hidden;">
          <div style="height:100%;background:${t.color};width:${t.popularity}%;border-radius:99px;"></div>
        </div>
      </div>

      <!-- przypisz do klienta -->
      <div style="margin-bottom:12px;">
        <div style="font-size:10px;font-family:'DM Mono',monospace;color:var(--accent);text-transform:uppercase;margin-bottom:8px;">Przypisz do klienta</div>
        <select class="form-select" id="tpl-assign-client" style="font-size:12px;margin-bottom:8px;">
          <option value="">Wybierz klienta...</option>
          ${CL.map(c=>`<option value="${escHtml(c.id)}">${escHtml(c.name)}</option>`).join('')}
        </select>
        <button class="btn btn-primary" style="width:100%;" onclick="tplAssignToClient('${t.id}')">✓ Przypisz plan klientowi</button>
      </div>

      <div style="display:flex;gap:8px;">
        ${t.custom?`<button class="btn btn-ghost btn-sm" style="flex:1;" onclick="closeTplDetail();openTplCreate('${t.id}')">✎ Edytuj</button>`:''}
        <button class="btn btn-ghost btn-sm" style="flex:1;" onclick="tplStartLive('${t.id}')">▶ Użyj w treningu Live</button>
        <button class="btn btn-ghost btn-sm" style="flex:1;" onclick="tplDuplicate('${t.id}')">📋 Duplikuj</button>
      </div>
    </div>`;
  el.style.transform='translateX(0)';
}

function closeTplDetail(){
  document.getElementById('tpl-detail').style.transform='translateX(100%)';
  tplDetailId=null;
}

function tplAssignToClient(tid){
  const _prevClientId = cpClientId;
  const cid=document.getElementById('tpl-assign-client')?.value;
  if(!cid){notify('Wybierz klienta!');return;}
  const c=CL.find(x=>x.id===cid);
  const t=[...PLAN_TEMPLATES,...TPL_CUSTOM].find(x=>x.id===tid);
  if(!t||!c)return;
  // build plan object
  const newPlan=withTrainer({
    id:newId('p'),
    name:t.name,
    clientId:cid,
    clientName:c.name,
    method:t.method,
    duration:t.weeks||1, // mikrocykl — trener zapętla w kalendarzu / Programy = pełny blok
    _sourceKind:'template-microcycle',
    days:(t.days_detail||[]).map(d=>({day:d.name,exercises:(d.exercises||[]).map(e=>({name:e.n,sets:e.s,reps:e.r,rest:e.rest}))})),
    source:'template',
    templateId:tid,
    createdAt:new Date().toISOString(),
  });
  PL.push(newPlan);
  persistById('plans',newPlan);
  addNotification('system','Plan przypisany!','Szablon "'+t.name+'" przypisano do '+c.name,'plans');
  notify('✅ Plan "'+t.name+'" przypisany do '+c.name+'!');
  closeTplDetail();
  const st=typeof getClientOnboard==='function'?getClientOnboard(c):null;
  if(st&&!st.complete){maybeResumeOnboard(cid);return;}
  if(_prevClientId){
    goTo('clients');
    setTimeout(()=>openClientProfile(_prevClientId),300);
  }
}

function tplStartLive(tid){
  const t=[...PLAN_TEMPLATES,...TPL_CUSTOM].find(x=>x.id===tid);if(!t)return;
  closeTplDetail();
  goTo('live');
  setTimeout(()=>{
    // inject template exercises into live
    const day=t.days_detail?.[0];
    if(day){
      liveExercises=(day.exercises||[]).map(ex=>({
        name:ex.n,
        sets:Array.from({length:parseInt(ex.s)||3},(_,i)=>({setNo:i+1,kg:'',reps:ex.r||'10',rir:'',done:false})),
        done:false,collapsed:false,
      }));
      renderLiveExercises();
    }
  },300);
  notify('Plan "'+t.name+'" załadowany do treningu Live!');
}

function tplDuplicate(tid){
  const t=[...PLAN_TEMPLATES,...TPL_CUSTOM].find(x=>x.id===tid);if(!t)return;
  const copy=withTrainer({...JSON.parse(JSON.stringify(t)),id:newId('tpl'),name:t.name+' (kopia)',custom:true,createdAt:new Date().toISOString()});
  TPL_CUSTOM.push(copy);
  persistById('planTemplates',copy);
  updateTplMyCount();
  renderTemplates();
  notify('✓ Szablon zduplikowany — możesz go edytować!');
}

function openTplCreate(editId){
  window._editingTplId=editId||null;
  let m=document.getElementById('m-tpl-create');
  if(m&&!m.querySelector('.edu-tip')){m.remove();m=null;}
  if(!m){
    m=document.createElement('div');m.id='m-tpl-create';m.className='modal-ov';
    m.innerHTML=`<div class="modal modal-wide" style="max-width:640px;">
      <div class="modal-hdr"><div class="modal-title" id="tplc-title">NOWY SZABLON PLANU</div><button class="modal-close" onclick="closeM('m-tpl-create')">×</button></div>
      <div class="modal-body">
        <div class="form-field"><label class="form-lbl">Nazwa</label><input type="text" class="form-input" id="tplc-name" placeholder="np. PPL 4× — Moja wersja"></div>
        <div class="form-field"><label class="form-lbl">Opis</label><textarea class="form-textarea" id="tplc-desc" rows="2" placeholder="Krótki opis szablonu..."></textarea></div>
        <div class="form-grid">
          <div class="form-field"><label class="form-lbl">Cel <button type="button" class="edu-tip" data-edu="goal" aria-label="Wyjaśnienie celu">?</button></label>
            <select class="form-select" id="tplc-goal">
              <option value="masa">Masa</option><option value="sila">Siła</option><option value="redukcja">Redukcja</option><option value="kondycja">Kondycja</option>
            </select>
          </div>
          <div class="form-field"><label class="form-lbl">Poziom</label>
            <select class="form-select" id="tplc-level">
              <option value="poczatkujacy">Początkujący</option><option value="sredni" selected>Średni</option><option value="zaawansowany">Zaawansowany</option>
            </select>
          </div>
          <div class="form-field"><label class="form-lbl">Metoda <button type="button" class="edu-tip" data-edu="method" aria-label="Wyjaśnienie metody">?</button></label>
            <select class="form-select" id="tplc-method">
              <option value="PPL">PPL</option><option value="FBW">FBW</option><option value="Upper Lower">Upper/Lower</option>
              <option value="Obwodowy">Trening obwodowy</option><option value="531">531</option><option value="Custom">Custom</option>
            </select>
          </div>
          <div class="form-field"><label class="form-lbl">Długość schematu</label><input type="number" class="form-input" id="tplc-weeks" value="1" min="1" max="4" title="Szablony = mikrocykl (zwykle 1 tydzień). Dłuższe bloki z fazami → Programy."></div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin:12px 0 8px;">
          <div style="font-size:12px;font-weight:700;">Dni treningowe</div>
          <button type="button" class="btn btn-ghost btn-sm" onclick="tplcAddDay()">+ Dzień</button>
        </div>
        <div id="tplc-days" style="display:flex;flex-direction:column;gap:10px;"></div>
      </div>
      <div class="modal-footer" style="display:flex;gap:8px;">
        <button class="btn btn-ghost btn-sm" id="tplc-del" style="display:none;margin-right:auto;color:var(--red);" onclick="deleteCustomTemplate()">Usuń</button>
        <button class="btn btn-ghost" onclick="closeM('m-tpl-create')">Anuluj</button>
        <button class="btn btn-primary" onclick="saveCustomTemplate()">Zapisz szablon</button>
      </div>
    </div>`;
    document.body.appendChild(m);
    m.addEventListener('click',e=>{if(e.target===m)m.classList.remove('show');});
  }
  const existing=editId?TPL_CUSTOM.find(x=>x.id===editId):null;
  document.getElementById('tplc-title').textContent=existing?'EDYTUJ SZABLON':'NOWY SZABLON PLANU';
  document.getElementById('tplc-name').value=existing?.name||'';
  document.getElementById('tplc-desc').value=existing?.desc||'';
  document.getElementById('tplc-goal').value=existing?.goal||'masa';
  document.getElementById('tplc-level').value=existing?.level||'sredni';
  document.getElementById('tplc-method').value=existing?.method||'PPL';
  document.getElementById('tplc-weeks').value=existing?.weeks||1;
  const daysEl=document.getElementById('tplc-days');
  daysEl.innerHTML='';
  const days=existing?.days_detail?.length?existing.days_detail:[{name:'Dzień 1',exercises:[{n:'',s:'3',r:'10'}]}];
  days.forEach(d=>tplcAddDay(d));
  const del=document.getElementById('tplc-del');
  if(del)del.style.display=existing?'inline-flex':'none';
  tplcRefreshRationale();
  if(typeof hydrateEduTips==='function')hydrateEduTips(m||document.getElementById('m-tpl-create'));
  openM('m-tpl-create');
}

function tplcRefreshRationale(){
  /* Panel „Dlaczego tak?” usunięty — zostaje Asystent AI w kreatorze. */
}
window.tplcRefreshRationale=tplcRefreshRationale;

function tplcAddDay(prefill){
  const wrap=document.getElementById('tplc-days');if(!wrap)return;
  const di=wrap.children.length;
  const day=prefill||{name:'Dzień '+(di+1),exercises:[{n:'',s:'3',r:'10'}]};
  const box=document.createElement('div');
  box.className='tplc-day';
  box.style.cssText='background:var(--s3);border:1px solid var(--border2);border-radius:10px;padding:10px;';
  box.innerHTML=`
    <div style="display:flex;gap:8px;margin-bottom:8px;align-items:center;">
      <input type="text" class="form-input tplc-day-name" value="${escHtml(day.name||'')}" placeholder="Nazwa dnia" style="flex:1;font-size:12px;">
      <button type="button" class="btn btn-ghost btn-sm" onclick="this.closest('.tplc-day').remove()">×</button>
    </div>
    <div class="tplc-ex-list" style="display:flex;flex-direction:column;gap:6px;"></div>
    <button type="button" class="btn btn-ghost btn-sm" style="margin-top:6px;" onclick="tplcAddEx(this)">+ Ćwiczenie</button>`;
  wrap.appendChild(box);
  const list=box.querySelector('.tplc-ex-list');
  (day.exercises&&day.exercises.length?day.exercises:[{n:'',s:'3',r:'10'}]).forEach(ex=>tplcAddExRow(list,ex));
  if(typeof tplcRefreshRationale==='function')tplcRefreshRationale();
}

function tplcAddEx(btn){
  const list=btn.parentElement.querySelector('.tplc-ex-list');
  tplcAddExRow(list,{n:'',s:'3',r:'10'});
}

function tplcAddExRow(list,ex){
  const row=document.createElement('div');
  row.style.cssText='display:grid;grid-template-columns:1fr 54px 64px 28px;gap:6px;align-items:center;';
  row.innerHTML=`
    <input type="text" class="form-input tplc-ex-n ex-ac-input" placeholder="Ćwiczenie" value="${escHtml(ex.n||'')}" style="font-size:12px;" autocomplete="off">
    <input type="text" class="form-input tplc-ex-s" placeholder="Serie" value="${escHtml(ex.s||'3')}" style="font-size:12px;" title="${typeof eduTipText==='function'?escHtml(eduTipText('sets',{goal:document.getElementById('tplc-goal')?.value||'masa'})):'Serie robocze'}">
    <input type="text" class="form-input tplc-ex-r" placeholder="Powt." value="${escHtml(ex.r||'10')}" style="font-size:12px;" title="${typeof eduTipText==='function'?escHtml(eduTipText('reps',{goal:document.getElementById('tplc-goal')?.value||'masa'})):'Powtórzenia'}">
    <button type="button" style="background:none;border:none;color:var(--muted2);cursor:pointer;font-size:16px;" onclick="this.parentElement.remove()">×</button>`;
  list.appendChild(row);
  const nameInp=row.querySelector('.tplc-ex-n');
  if(nameInp&&typeof exAcInitInput==='function')exAcInitInput(nameInp);
}

async function saveCustomTemplate(){
  const name=document.getElementById('tplc-name')?.value.trim();
  if(!name){notify('Wpisz nazwę szablonu!');return;}
  const days=[];
  document.querySelectorAll('#tplc-days .tplc-day').forEach(box=>{
    const dname=box.querySelector('.tplc-day-name')?.value.trim()||'Dzień';
    const exercises=[];
    box.querySelectorAll('.tplc-ex-list > div').forEach(row=>{
      const n=row.querySelector('.tplc-ex-n')?.value.trim();
      if(!n)return;
      exercises.push({
        n,
        s:row.querySelector('.tplc-ex-s')?.value.trim()||'3',
        r:row.querySelector('.tplc-ex-r')?.value.trim()||'10',
        rest:'90s'
      });
    });
    days.push({name:dname,exercises});
  });
  if(!days.length){notify('Dodaj przynajmniej jeden dzień!');return;}
  const goal=document.getElementById('tplc-goal').value;
  const level=document.getElementById('tplc-level').value;
  const method=document.getElementById('tplc-method').value;
  const weeks=Math.max(1,parseInt(document.getElementById('tplc-weeks').value)||1);
  const desc=document.getElementById('tplc-desc').value.trim()||'Własny mikrocykl (schemat tygodnia)';
  const color={masa:'var(--accent)',sila:'var(--orange)',redukcja:'var(--red)',kondycja:'var(--teal)'}[goal]||'var(--accent)';
  let tpl;
  if(window._editingTplId){
    tpl=TPL_CUSTOM.find(x=>x.id===window._editingTplId);
  }
  if(tpl){
    Object.assign(tpl,{name,desc,goal,level,method,weeks,days:days.length,days_detail:days,schedule:days.map(d=>d.name),tags:['mikrocykl','schemat tygodnia',goal,method,days.length+'×/tydzień','własny'],color,custom:true,updatedAt:new Date().toISOString()});
    withTrainer(tpl);
  }else{
    tpl=withTrainer({
      id:newId('tpl'),name,desc,goal,level,method,weeks,days:days.length,
      days_detail:days,schedule:days.map(d=>d.name),
      tags:['mikrocykl','schemat tygodnia',goal,method,days.length+'×/tydzień','własny'],
      color,popularity:50,custom:true,createdAt:new Date().toISOString()
    });
    TPL_CUSTOM.push(tpl);
  }
  await persistById('planTemplates',tpl);
  closeM('m-tpl-create');
  updateTplMyCount();
  renderTemplates();
  notify('✓ Szablon "'+name+'" zapisany');
}

async function deleteCustomTemplate(){
  const id=window._editingTplId;if(!id)return;
  if(!confirm('Usunąć ten szablon?'))return;
  const idx=TPL_CUSTOM.findIndex(x=>x.id===id);
  if(idx>=0)TPL_CUSTOM.splice(idx,1);
  if(window._db){try{await window._del(window._doc(window._db,'planTemplates',id));}catch(e){}}
  closeM('m-tpl-create');
  updateTplMyCount();
  renderTemplates();
  notify('Szablon usunięty');
}
window.tplcAddDay=tplcAddDay;window.tplcAddEx=tplcAddEx;
window.saveCustomTemplate=saveCustomTemplate;window.deleteCustomTemplate=deleteCustomTemplate;

function updateTplMyCount(){
  const el=document.getElementById('tpl-my-count');
  if(el)el.textContent=TPL_CUSTOM.length;
}

window.initTemplates=initTemplates;window.setTplFilter=setTplFilter;
window.renderTemplates=renderTemplates;window.openTplDetail=openTplDetail;
window.closeTplDetail=closeTplDetail;window.tplAssignToClient=tplAssignToClient;
window.tplStartLive=tplStartLive;window.tplDuplicate=tplDuplicate;window.openTplCreate=openTplCreate;

// ════════════════════════════════════════
// LIVE WORKOUT — TRYB LIVE
// ════════════════════════════════════════
var liveTab='trainer';
var liveClientId=null;
var livePlanId=null;
var liveCurrentDayIdx=0;
var liveSessionActive=false;
var liveTimerSec=0;var liveTimerInterval=null;
var liveRestSec=0;var liveRestInterval=null;
var liveExercises=[];  // [{name,sets:[{kg,reps,done}],done}]
var liveFeedbackVal=0;
var LIVE_HISTORY=[];
var liveDual=false;
const LIVE_DRAFT_KEYS=['pl_live_draft','pl_live_draft_b'];
const LIVE_DRAFT_KEY=LIVE_DRAFT_KEYS[0];

function liveNewSlotState(){
  return {
    clientId:null,planId:null,currentDayIdx:0,sessionActive:false,
    timerSec:0,timerInterval:null,restSec:0,restInterval:null,
    exercises:[],feedbackVal:0,emomClock:{},savedClientId:null,savedClientName:'',
    periodWeekOverride:null,periodOpen:false,draftSessionId:null,draftRemoteSets:-1,draftCreatedAt:null
  };
}
var liveB=liveNewSlotState();

function liveN(slot){
  return slot===1||slot==='1'?1:0;
}
function liveRef(slot){
  if(liveN(slot)===1)return liveB;
  return {
    get clientId(){return liveClientId;}, set clientId(v){liveClientId=v;},
    get planId(){return livePlanId;}, set planId(v){livePlanId=v;},
    get currentDayIdx(){return liveCurrentDayIdx;}, set currentDayIdx(v){liveCurrentDayIdx=v;},
    get sessionActive(){return liveSessionActive;}, set sessionActive(v){liveSessionActive=v;},
    get timerSec(){return liveTimerSec;}, set timerSec(v){liveTimerSec=v;},
    get timerInterval(){return liveTimerInterval;}, set timerInterval(v){liveTimerInterval=v;},
    get restSec(){return liveRestSec;}, set restSec(v){liveRestSec=v;},
    get restInterval(){return liveRestInterval;}, set restInterval(v){liveRestInterval=v;},
    get exercises(){return liveExercises;}, set exercises(v){liveExercises=v;},
    get feedbackVal(){return liveFeedbackVal;}, set feedbackVal(v){liveFeedbackVal=v;},
    get emomClock(){return window._liveEmomClock||(window._liveEmomClock={});},
    set emomClock(v){window._liveEmomClock=v||{};},
    get savedClientId(){return window._liveSavedClientId;},
    set savedClientId(v){window._liveSavedClientId=v;},
    get savedClientName(){return window._liveSavedClientName;},
    set savedClientName(v){window._liveSavedClientName=v;},
    get periodWeekOverride(){return window._livePeriodWeekOverride;},
    set periodWeekOverride(v){window._livePeriodWeekOverride=v;},
    get periodOpen(){return !!window._livePeriodOpen;},
    set periodOpen(v){window._livePeriodOpen=!!v;},
    get draftSessionId(){return window._liveDraftSessionId||null;},
    set draftSessionId(v){window._liveDraftSessionId=v||null;},
    get draftRemoteSets(){return window._liveDraftRemoteSets==null?-1:window._liveDraftRemoteSets;},
    set draftRemoteSets(v){window._liveDraftRemoteSets=v;},
    get draftCreatedAt(){return window._liveDraftCreatedAt||null;},
    set draftCreatedAt(v){window._liveDraftCreatedAt=v||null;}
  };
}
function liveEl(id,slot){
  if(liveN(slot)===1&&String(id||'').indexOf('live-')===0){
    return document.getElementById('live-b-'+String(id).slice(5));
  }
  return document.getElementById(id);
}
function liveSlotArg(slot){
  return liveN(slot)===1?',1':'';
}
function liveAnySessionActive(){
  return !!(liveSessionActive||liveB.sessionActive);
}
function livePaintTimer(slot){
  const n=liveN(slot);
  const st=liveRef(n);
  const m=String(Math.floor((st.timerSec||0)/60)).padStart(2,'0');
  const s=String((st.timerSec||0)%60).padStart(2,'0');
  const el=liveEl('live-timer',n);
  if(el)el.textContent=m+':'+s;
  if(n===0){
    const mt=document.getElementById('live-mock-timer');
    if(mt)mt.textContent=m+':'+s;
  }
}
/* Blokada wygaszania ekranu na czas aktywnej sesji Live (telefon w dłoni na sali). */
let _liveWakeLock=null;
async function liveWakeLock(on){
  try{
    if(on){
      if(_liveWakeLock||typeof navigator==='undefined'||!navigator.wakeLock)return;
      _liveWakeLock=await navigator.wakeLock.request('screen');
      _liveWakeLock.addEventListener('release',()=>{_liveWakeLock=null;});
    }else if(_liveWakeLock){
      const l=_liveWakeLock;_liveWakeLock=null;await l.release();
    }
  }catch(e){_liveWakeLock=null;}
}
if(typeof document!=='undefined')document.addEventListener('visibilitychange',()=>{
  // Przeglądarka zwalnia blokadę po ukryciu karty — odnów ją po powrocie, jeśli sesja trwa.
  try{if(document.visibilityState==='visible'&&typeof liveRef==='function'&&(liveRef(0).sessionActive||liveRef(1).sessionActive))liveWakeLock(true);}catch(e){}
});
window.liveWakeLock=liveWakeLock;

function liveArmTimer(slot){
  const n=liveN(slot);
  const st=liveRef(n);
  clearInterval(st.timerInterval);
  // Czas liczony od znacznika startu, a nie „tyknięć” — zablokowany ekran nie zaniża czasu sesji.
  const startedAt=Date.now()-(st.timerSec||0)*1000;
  st.timerInterval=setInterval(()=>{
    st.timerSec=Math.max(0,Math.floor((Date.now()-startedAt)/1000));
    livePaintTimer(n);
  },1000);
  liveWakeLock(true);
}
function liveBindSessionButtons(slot){
  const n=liveN(slot);
  const st=liveRef(n);
  const start=liveEl('live-start-btn',n);
  const end=liveEl('live-end-btn',n);
  const status=liveEl('live-timer-status',n);
  if(start){
    start.style.display=st.sessionActive?'none':'';
    const ready=!!(st.clientId&&(st.exercises||[]).length);
    start.disabled=!ready;
    start.classList.toggle('btn-primary',ready);
    start.classList.toggle('btn-ghost',!ready);
    start.style.opacity='';
    start.style.cursor=ready?'':'not-allowed';
    const acc=ready&&typeof clientHasPaidAccess==='function'?clientHasPaidAccess(st.clientId):{ok:true};
    start.title=!st.clientId?'Wybierz klienta'
      :!(st.exercises||[]).length?'Wybierz plan lub dodaj ćwiczenia'
      :(acc&&acc.ok===false?'Pakiet nieopłacony — Start i tak działa (Trial, bez zejścia z pakietu)':'');
  }
  if(end){
    end.style.display=st.sessionActive?'':'none';
    end.textContent='Zapisz trening';
    end.title='Zapisz wykonane serie, notatkę i feedback, a następnie zakończ sesję';
  }
  if(status)status.textContent=st.sessionActive?'W toku':'Nieaktywny';
  livePaintTimer(n);
  if(typeof livePaintSessionChrome==='function')livePaintSessionChrome(n);
}

function liveSaveDraft(slot,opts){
  const n=liveN(slot);
  const st=liveRef(n);
  if(!st.clientId&&!(st.exercises||[]).length)return;
  const payload=liveDraftPayload(n);
  if(!payload)return;
  try{
    localStorage.setItem(LIVE_DRAFT_KEYS[n],JSON.stringify(payload));
  }catch(e){}
  liveDraftIdbPut(LIVE_DRAFT_KEYS[n],payload);
  if(opts&&opts.remote&&st.sessionActive&&st.clientId)livePersistDraftRemote(n,!!opts.force);
}

function liveDraftPayload(slot){
  const n=liveN(slot);
  const st=liveRef(n);
  if(!st.clientId&&!(st.exercises||[]).length)return null;
  return {
    clientId:st.clientId,
    planId:st.planId,
    dayIdx:st.currentDayIdx,
    exercises:st.exercises,
    sessionActive:st.sessionActive,
    timerSec:st.timerSec,
    feedback:st.feedbackVal,
    note:liveEl('live-note',n)?.value||'',
    savedAt:Date.now(),
    draftId:st.draftSessionId||null,
    slot:n
  };
}

const LIVE_DRAFT_REMOTE_EVERY=3;
const LIVE_DRAFT_IDB_NAME='pl_live_drafts';
const LIVE_DRAFT_IDB_STORE='drafts';

function liveShouldPersistDraftRemote(setsDone,lastPersisted,force){
  if(force)return true;
  const n=Number(setsDone)||0;
  const last=lastPersisted==null||lastPersisted===''?-1:Number(lastPersisted);
  if(!Number.isFinite(last)||last<0)return true;
  return n>=last+LIVE_DRAFT_REMOTE_EVERY;
}

function liveDraftIdbOpen(){
  return new Promise((resolve,reject)=>{
    if(typeof indexedDB==='undefined'||!indexedDB){reject(new Error('no-idb'));return;}
    const req=indexedDB.open(LIVE_DRAFT_IDB_NAME,1);
    req.onupgradeneeded=()=>{
      const db=req.result;
      if(!db.objectStoreNames.contains(LIVE_DRAFT_IDB_STORE))db.createObjectStore(LIVE_DRAFT_IDB_STORE);
    };
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error||new Error('idb-open'));
  });
}
function liveDraftIdbPut(key,payload){
  liveDraftIdbOpen().then(db=>{
    const tx=db.transaction(LIVE_DRAFT_IDB_STORE,'readwrite');
    tx.objectStore(LIVE_DRAFT_IDB_STORE).put(payload,key);
    tx.oncomplete=()=>{try{db.close();}catch(e){}};
  }).catch(()=>{});
}
function liveDraftIdbGet(key){
  return liveDraftIdbOpen().then(db=>new Promise((resolve,reject)=>{
    const tx=db.transaction(LIVE_DRAFT_IDB_STORE,'readonly');
    const req=tx.objectStore(LIVE_DRAFT_IDB_STORE).get(key);
    req.onsuccess=()=>{try{db.close();}catch(e){} resolve(req.result||null);};
    req.onerror=()=>{try{db.close();}catch(e){} reject(req.error);};
  })).catch(()=>null);
}
function liveDraftIdbDel(key){
  liveDraftIdbOpen().then(db=>{
    const tx=db.transaction(LIVE_DRAFT_IDB_STORE,'readwrite');
    tx.objectStore(LIVE_DRAFT_IDB_STORE).delete(key);
    tx.oncomplete=()=>{try{db.close();}catch(e){}};
  }).catch(()=>{});
}

function livePersistDraftRemote(slot,force){
  const n=liveN(slot);
  const st=liveRef(n);
  if(!st.sessionActive||!st.clientId)return;
  const setsDone=typeof liveProgressStats==='function'?liveProgressStats(st.exercises).setsDone:0;
  if(!liveShouldPersistDraftRemote(setsDone,st.draftRemoteSets,force))return;
  if(!st.draftSessionId)st.draftSessionId=typeof newId==='function'?newId('s'):('s_'+Date.now().toString(36));
  if(!st.draftCreatedAt)st.draftCreatedAt=new Date().toISOString();
  const c=(window.CL||[]).find(x=>x&&x.id===st.clientId);
  const stats=typeof liveProgressStats==='function'?liveProgressStats(st.exercises):{volume:0,setsDone:0};
  const sess=(typeof withTrainer==='function'?withTrainer:x=>x)({
    id:st.draftSessionId,
    clientId:st.clientId,
    date:(typeof todayYmd==='function'?todayYmd():new Date().toISOString().slice(0,10)),
    time:new Date().toLocaleTimeString('pl',{hour:'2-digit',minute:'2-digit'}),
    type:'Trening personalny',
    duration:Math.max(0,Math.round((st.timerSec||0)/60)),
    exercises:st.exercises||[],
    volume:stats.volume||0,
    feedback:st.feedbackVal,
    note:liveEl('live-note',n)?.value||'',
    source:'live-draft',
    planId:st.planId||null,
    dayIdx:st.planId!=null?st.currentDayIdx:null,
    draftSlot:n,
    timerSec:st.timerSec||0,
    sessionActive:true,
    savedAt:Date.now(),
    createdAt:st.draftCreatedAt,
    updatedAt:new Date().toISOString()
  });
  const list=window.SE||(window.SE=[]);
  const i=list.findIndex(s=>s&&s.id===sess.id);
  if(i>=0)list[i]=sess;else list.push(sess);
  st.draftRemoteSets=setsDone;
  if(typeof persistById==='function'){
    try{const p=persistById('sessions',sess);if(p&&typeof p.catch==='function')p.catch(()=>{});}catch(e){}
  }
  try{localStorage.setItem(LIVE_DRAFT_KEYS[n],JSON.stringify(Object.assign(liveDraftPayload(n)||{},{draftId:st.draftSessionId})));}catch(e){liveDraftIdbPut(LIVE_DRAFT_KEYS[n],liveDraftPayload(n));}
}

function liveDeleteDraftRemote(id){
  if(!id)return;
  const list=window.SE||[];
  const i=list.findIndex(s=>s&&s.id===id&&s.source==='live-draft');
  if(i>=0)list.splice(i,1);
  if(window._db&&typeof window._del==='function'&&typeof window._doc==='function'){
    try{window._del(window._doc(window._db,'sessions',id));}catch(e){}
  }
}

function liveClearDraft(slot,opts){
  const n=liveN(slot);
  const st=liveRef(n);
  try{localStorage.removeItem(LIVE_DRAFT_KEYS[n]);}catch(e){}
  liveDraftIdbDel(LIVE_DRAFT_KEYS[n]);
  if(!(opts&&opts.keepRemote)&&st.draftSessionId)liveDeleteDraftRemote(st.draftSessionId);
  st.draftSessionId=null;
  st.draftRemoteSets=-1;
  st.draftCreatedAt=null;
}

function liveReadLsDraft(key){
  try{
    const raw=localStorage.getItem(key);
    if(!raw)return null;
    const draft=JSON.parse(raw);
    if(!draft.clientId||Date.now()-(draft.savedAt||0)>7*24*60*60*1000){
      try{localStorage.removeItem(key);}catch(e){}
      return null;
    }
    if(!(window.CL||[]).find(x=>x&&x.id===draft.clientId)){
      // Kasuj tylko, gdy lista klientów jest już wczytana — przy wolnym zasięgu szkic musi przetrwać.
      if(window._tenantDataReady){try{localStorage.removeItem(key);}catch(e){}}
      return null;
    }
    return draft;
  }catch(e){return null;}
}

function liveReadSeDraft(slot){
  const n=liveN(slot);
  const list=(window.SE||[]).filter(s=>s&&s.source==='live-draft'&&(s.draftSlot==null||s.draftSlot===n))
    .sort((a,b)=>(b.savedAt||0)-(a.savedAt||0)||String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')));
  const s=list[0];
  if(!s||!s.clientId)return null;
  if(!(window.CL||[]).find(x=>x&&x.id===s.clientId))return null;
  if(s.savedAt&&Date.now()-s.savedAt>7*24*60*60*1000)return null;
  return {
    clientId:s.clientId,planId:s.planId,dayIdx:s.dayIdx,exercises:s.exercises||[],
    sessionActive:s.sessionActive!==false,timerSec:s.timerSec||0,feedback:s.feedback||0,
    note:s.note||'',savedAt:s.savedAt||Date.now(),draftId:s.id,slot:n
  };
}

function liveBindDraftFlush(){
  if(window._liveDraftFlushBound)return;
  window._liveDraftFlushBound=true;
  const flush=()=>{
    [0,1].forEach(n=>{
      try{if(liveRef(n).sessionActive)liveSaveDraft(n,{remote:true,force:true});}catch(e){}
    });
  };
  try{window.addEventListener('pagehide',flush);}catch(e){}
  try{document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flush();});}catch(e){}
}

window.liveShouldPersistDraftRemote=liveShouldPersistDraftRemote;
window.liveSaveDraft=liveSaveDraft;
window.livePersistDraftRemote=livePersistDraftRemote;
window.liveDraftPayload=liveDraftPayload;

function liveApplyDraft(slot,draft){
  const n=liveN(slot);
  const st=liveRef(n);
  const c=CL.find(x=>x.id===draft.clientId);
  if(!c)return false;
  st.clientId=draft.clientId;
  st.planId=draft.planId||null;
  st.currentDayIdx=draft.dayIdx||0;
  st.exercises=draft.exercises||[];
  st.sessionActive=!!draft.sessionActive;
  st.timerSec=draft.timerSec||0;
  st.feedbackVal=draft.feedback||0;
  st.draftSessionId=draft.draftId||st.draftSessionId||null;
  st.draftCreatedAt=draft.createdAt||st.draftCreatedAt||null;
  if(st.sessionActive)st.draftRemoteSets=typeof liveProgressStats==='function'?liveProgressStats(st.exercises).setsDone:-1;
  const noteEl=liveEl('live-note',n);
  if(noteEl)noteEl.value=draft.note||'';
  liveClientSetField(draft.clientId,c.name,true,n);
  if(!st.sessionActive)liveRefreshPlanLoads(n);
  if(st.sessionActive)liveArmTimer(n);
  liveBindSessionButtons(n);
  renderLivePlanPicker(n);
  renderLiveExercises(n);
  return true;
}

function livePromptRecoverDrafts(d0,d1){
  if(!d0&&!d1)return false;
  const nameOf=d=>{
    const c=(window.CL||[]).find(x=>x&&x.id===d.clientId);
    return c?c.name:'klient';
  };
  // „Anuluj” przy wznowieniu nie kasuje od razu treningu — pytamy drugi raz, a odmowa zostawia szkic na później.
  const confirmDiscard=()=>confirm('Usunąć niedokończony trening na stałe?\n\nOK — usuń\nAnuluj — zachowaj i zapytaj przy następnym wejściu');
  if(d0&&d1){
    if(!confirm('Masz niedokończone sesje ('+nameOf(d0)+' i '+nameOf(d1)+'). Wznowić obie na podzielonym ekranie?')){
      if(confirmDiscard()){liveClearDraft(0);liveClearDraft(1);}
      return false;
    }
    liveDual=true;
    liveApplyDraft(0,d0);
    liveApplyDraft(1,d1);
    notify('Sesje wznowione z kopii zapasowej');
    return true;
  }
  const n=d0?0:1;
  const d=d0||d1;
  const c=(window.CL||[]).find(x=>x&&x.id===d.clientId);
  if(!confirm('Masz niedokończoną sesję treningową ('+(c?c.name:'klient')+'). Wznowić?')){
    if(confirmDiscard())liveClearDraft(n);
    return false;
  }
  if(n===1)liveDual=true;
  liveApplyDraft(n,d);
  notify('Sesja wznowiona z kopii zapasowej');
  return true;
}

function liveTryRecoverDraft(){
  const d0=liveReadLsDraft(LIVE_DRAFT_KEYS[0]);
  const d1=liveReadLsDraft(LIVE_DRAFT_KEYS[1]);
  if(d0||d1)return livePromptRecoverDrafts(d0,d1);
  return false;
}

function liveTryRecoverDraftAsync(){
  Promise.all([
    liveDraftIdbGet(LIVE_DRAFT_KEYS[0]),
    liveDraftIdbGet(LIVE_DRAFT_KEYS[1])
  ]).then(([idb0,idb1])=>{
    if(liveAnySessionActive())return;
    const fresh=d=>{
      if(!d||!d.clientId)return null;
      if(Date.now()-(d.savedAt||0)>7*24*60*60*1000)return null;
      if(!(window.CL||[]).find(x=>x&&x.id===d.clientId))return null;
      return d;
    };
    const d0=fresh(idb0)||liveReadSeDraft(0);
    const d1=fresh(idb1)||liveReadSeDraft(1);
    if(!d0&&!d1)return;
    livePromptRecoverDrafts(d0,d1);
    liveSyncFloorUi();
  }).catch(()=>{});
}

function liveSyncFloorUi(){
  const sc=document.getElementById('screen-live');
  if(!sc)return;
  const on=liveAnySessionActive();
  sc.classList.toggle('live-session-on',on);
  sc.classList.toggle('live-dual',!!liveDual);
  if(!on)sc.classList.remove('live-plan-open');
  const tog=document.getElementById('live-plan-toggle');
  if(tog)tog.textContent=sc.classList.contains('live-plan-open')?'Ukryj plan':'Plan';
  const dualBtn=document.getElementById('live-dual-btn');
  if(dualBtn){
    dualBtn.classList.toggle('active',!!liveDual);
    dualBtn.textContent=liveDual?'1 osoba':'Dwie osoby';
    dualBtn.setAttribute('aria-pressed',liveDual?'true':'false');
  }
  const floor=document.getElementById('live-floor');
  if(floor&&liveTab==='trainer')floor.style.display='flex';
  if(typeof livePaintSessionChrome==='function')livePaintSessionChrome(0);
  if(liveDual&&typeof livePaintSessionChrome==='function')livePaintSessionChrome(1);
  if(typeof liveMaybeFirstHint==='function')liveMaybeFirstHint();
}
function liveToggleMoreMenu(force){
  const menu=document.getElementById('live-more-menu');
  const btn=document.getElementById('live-more-btn');
  if(!menu)return;
  const open=force===false?false:force===true?true:menu.hidden;
  menu.hidden=!open;
  if(btn)btn.setAttribute('aria-expanded',open?'true':'false');
  if(open){
    const first=menu.querySelector('button');
    if(first)first.focus();
  }
}
window.liveToggleMoreMenu=liveToggleMoreMenu;

function liveTogglePrepMoreMenu(force){
  const menu=document.getElementById('live-prep-more-menu');
  const btn=document.getElementById('live-prep-more-btn');
  if(!menu)return;
  const open=force===false?false:force===true?true:menu.hidden;
  menu.hidden=!open;
  if(btn)btn.setAttribute('aria-expanded',open?'true':'false');
  if(open){
    const first=menu.querySelector('button');
    if(first)first.focus();
  }
}
window.liveTogglePrepMoreMenu=liveTogglePrepMoreMenu;

/* Menu ma zawsze prostą drogę wyjścia także z klawiatury. */
function liveCloseMoreMenusOnEscape(event){
  if(event.key!=='Escape')return;
  const sessionMenu=document.getElementById('live-more-menu');
  const prepMenu=document.getElementById('live-prep-more-menu');
  let returnFocus=null;
  if(sessionMenu&&!sessionMenu.hidden){
    liveToggleMoreMenu(false);
    returnFocus=document.getElementById('live-more-btn');
  }
  if(prepMenu&&!prepMenu.hidden){
    liveTogglePrepMoreMenu(false);
    returnFocus=document.getElementById('live-prep-more-btn');
  }
  if(returnFocus){
    event.preventDefault();
    returnFocus.focus();
  }
}
document.addEventListener('keydown',liveCloseMoreMenusOnEscape);
document.addEventListener('click',event=>{
  const target=event.target;
  if(!target||!target.closest||target.closest('.live-more-wrap'))return;
  liveToggleMoreMenu(false);
  liveTogglePrepMoreMenu(false);
});

function liveDayLabel(slot){
  const n=liveN(slot);
  const st=liveRef(n);
  const p=(window.PL||[]).find(x=>x&&x.id===st.planId);
  const day=p&&(p.days||[])[st.currentDayIdx];
  return (day&&(day.day||day.dayName))||(st.exercises&&st.exercises.length?('Dzień '+(Number(st.currentDayIdx||0)+1)):'');
}
function liveClientName(slot){
  const st=liveRef(slot);
  const c=(window.CL||[]).find(x=>x&&x.id===st.clientId);
  return (c&&c.name)||st.savedClientName||'';
}
function livePaintSessionChrome(slot){
  const n=liveN(slot);
  const st=liveRef(n);
  const who=document.getElementById(n===1?'live-b-session-who':'live-session-who');
  if(who){
    const name=liveClientName(n);
    const day=liveDayLabel(n);
    who.textContent=[name,day].filter(Boolean).join(' · ');
  }
  const stats=typeof liveProgressStats==='function'?liveProgressStats(st.exercises):{doneCnt:0,total:(st.exercises||[]).length};
  const curIdx=(st.exercises||[]).findIndex(e=>e&&!e.done);
  const x=curIdx>=0?(curIdx+1):(stats.total||0);
  const lbl=liveEl('live-top-progress-lbl',n)||document.getElementById(n===1?'live-b-top-progress-lbl':'live-top-progress-lbl');
  if(lbl)lbl.textContent=stats.total?('Ćwiczenie '+x+' z '+stats.total):'';
}
window.livePaintSessionChrome=livePaintSessionChrome;

function liveMaybeFirstHint(){
  const el=document.getElementById('live-first-hint');
  if(!el)return;
  let seen=false;
  try{seen=localStorage.getItem('pl_live_first_hint')==='1';}catch(e){}
  const show=liveAnySessionActive()&&!seen;
  el.hidden=!show;
}
function liveDismissFirstHint(){
  try{localStorage.setItem('pl_live_first_hint','1');}catch(e){}
  const el=document.getElementById('live-first-hint');
  if(el)el.hidden=true;
}
window.liveDismissFirstHint=liveDismissFirstHint;

function liveTogglePlanPanel(){
  const sc=document.getElementById('screen-live');
  if(!sc)return;
  sc.classList.toggle('live-plan-open');
  liveSyncFloorUi();
}
window.liveTogglePlanPanel=liveTogglePlanPanel;

function liveToggleDual(){
  if(liveDual){
    if(liveB.sessionActive&&!confirm('Osoba 2 ma trening w toku. Wrócić do jednego ekranu? Sesja 2 zostanie w tle (kopia zapasowa).'))return;
    liveDual=false;
  }else{
    liveDual=true;
    setLiveTab('trainer');
    renderLiveClientCard(1);
    renderLivePlanPicker(1);
    renderLiveExercises(1);
    liveBindSessionButtons(1);
  }
  try{sessionStorage.setItem('pl_live_dual',liveDual?'1':'0');}catch(e){}
  liveSyncFloorUi();
}
window.liveToggleDual=liveToggleDual;

function liveSetPendingClient(clientId, extra){
  extra=extra||{};
  const id=String(clientId||'').trim();
  if(!id){window._livePending=null;return;}
  window._livePending={
    clientId:id,
    clientName:String(extra.clientName||extra.name||''),
    planId:String(extra.planId||extra.pid||''),
    slot:extra.slot===1||extra.slot==='1'?1:0,
    dayIdx:extra.dayIdx==null||extra.dayIdx===''?null:Number(extra.dayIdx)
  };
}
function liveApplyPendingClient(){
  const p=window._livePending;
  window._livePending=null;
  if(!p||!p.clientId)return false;
  const slot=p.slot||0;
  const st=liveRef(slot);
  const list=(typeof CL!=='undefined'&&CL)||window.CL||[];
  const c=list.find(x=>x&&x.id===p.clientId);
  const name=p.clientName||(c&&c.name)||'';
  const sameClient=!!(st.clientId&&st.clientId===p.clientId);
  liveClientSetField(p.clientId,name,sameClient&&!p.planId,slot);
  if(p.planId&&typeof liveSelectPlan==='function')liveSelectPlan(p.planId,slot);
  if(p.dayIdx!=null&&Number.isFinite(Number(p.dayIdx))&&typeof liveSelectDay==='function')liveSelectDay(Number(p.dayIdx),slot);
  if(typeof renderOnboardLiveBanner==='function')renderOnboardLiveBanner();
  return true;
}
window.liveSetPendingClient=liveSetPendingClient;
window.liveApplyPendingClient=liveApplyPendingClient;

function initLive(){
  liveBindDraftFlush();
  try{if(sessionStorage.getItem('pl_live_dual')==='1')liveDual=true;}catch(e){}
  const pending=window._livePending;
  const pendingSlot=pending&&pending.clientId?(pending.slot||0):null;
  let recovered=false;
  if(pendingSlot==null){
    recovered=liveTryRecoverDraft();
    if(!recovered)liveTryRecoverDraftAsync();
  }
  liveSyncFloorUi();
  [0,1].forEach(slot=>{
    const st=liveRef(slot);
    if(pendingSlot===slot){
      liveBindSessionButtons(slot);
      return;
    }
    if(recovered&&st.clientId){
      liveBindSessionButtons(slot);
      return;
    }
    if(st.clientId){
      liveLoadClient(slot);
    }else{
      liveClientSetField('','',true,slot);
      st.planId=null;
      st.exercises=[];
      renderLiveClientCard(slot);
      renderLivePlanPicker(slot);
      renderLiveExercises(slot);
      liveBindSessionButtons(slot);
    }
  });
  if(pendingSlot!=null)liveApplyPendingClient();
  renderLiveHistory();
}

function setLiveTab(t){
  liveTab=t;
  const screen=document.getElementById('screen-live');
  if(screen)screen.classList.toggle('live-history-view',t==='history');
  const floor=document.getElementById('live-floor');
  if(floor)floor.style.display=t==='trainer'?'flex':'none';
  const trainer=document.getElementById('live-trainer-tab');
  if(trainer)trainer.style.display='flex';
  ['client','history'].forEach(x=>{
    const el=document.getElementById('live-'+x+'-tab');
    if(el)el.style.display=x===t?(x==='client'?'flex':'none'):'none';
    document.getElementById('live-tab-'+x)?.classList.toggle('active',x===t);
  });
  document.getElementById('live-tab-trainer')?.classList.toggle('active',t==='trainer');
  if(t==='history'){
    const h=document.getElementById('live-history-tab');
    if(h)h.style.display='block';
  }
  if(t==='client')renderLiveClientMock();
  if(t==='history')renderLiveHistory();
}

function liveFocusClientPicker(slot){
  const n=liveN(slot);
  const vis=liveEl('live-client-sel-search',n);
  if(!vis)return;
  vis.focus();
  try{vis.scrollIntoView({block:'nearest',inline:'nearest'});}catch(e){}
  if(typeof liveClientSearchInput==='function')liveClientSearchInput(n);
}
window.liveFocusClientPicker=liveFocusClientPicker;

// Szybki wybór na ekranie startowym LIVE. Lista opiera się wyłącznie na
// realnej aktywności klienta, więc nie sugeruje trenerowi sztucznych danych.
function liveRecentClientChoices(slot){
  const n=liveN(slot);
  const clients=(window.CL||[]).filter(c=>c&&c.status!=='archived');
  const choices=clients.map(c=>{
    const activity=typeof getClientLastActivity==='function'?getClientLastActivity(c.id):null;
    return{client:c,activity,at:activity&&activity.getTime?activity.getTime():0};
  }).filter(x=>x.at>0).sort((a,b)=>b.at-a.at||String(a.client.name||'').localeCompare(String(b.client.name||''),'pl')).slice(0,3);
  if(!choices.length)return'';
  return`<div class="live-quick-picks" role="group" aria-label="Ostatnio aktywni klienci">
    <div class="live-quick-picks-label">Ostatnio aktywni</div>
    <div class="live-quick-picks-list">${choices.map(({client})=>{
      const activity=typeof formatClientActivity==='function'?formatClientActivity(client.id):{label:''};
      const id=encodeURIComponent(String(client.id||''));
      return`<button type="button" class="live-quick-client" onclick="event.stopPropagation();liveQuickPickClient('${id}',${n})"><span>${escHtml(client.name||'Klient')}</span><small>${escHtml(activity.label||'')}</small></button>`;
    }).join('')}</div>
  </div>`;
}
function liveQuickPickClient(encodedId,slot){
  let id='';
  try{id=decodeURIComponent(String(encodedId||''));}catch(e){id=String(encodedId||'');}
  const client=(window.CL||[]).find(c=>c&&String(c.id)===id);
  if(!client)return;
  liveClientSetField(client.id,client.name,false,liveN(slot));
}
window.liveQuickPickClient=liveQuickPickClient;

function liveSyncClientChrome(slot){
  const n=liveN(slot);
  const pane=document.getElementById(n===1?'live-pane-1':'live-pane-0');
  if(!pane)return;
  const empty=!(liveRef(n).clientId||'').trim();
  pane.classList.toggle('live-pane-empty',empty);
  const left=pane.querySelector('.live-side-left');
  if(left)left.style.display=empty?'none':'';
  const stats=liveEl('live-stats-panel',n);
  if(stats)stats.style.display=empty?'none':'';
}

function liveClientSetField(clientId,clientName,skipLoad,slot){
  const n=liveN(slot);
  if(clientId&&liveRef(n===1?0:1).clientId===clientId){
    if(typeof notify==='function')notify('Ten klient jest już na drugim ekranie');
    return;
  }
  const hid=liveEl('live-client-sel',n);
  const vis=liveEl('live-client-sel-search',n);
  if(hid)hid.value=clientId;
  if(vis)vis.value=clientName;
  const res=liveEl('live-client-sel-results',n);
  if(res)res.style.display='none';
  liveRef(n).clientId=clientId;
  if(typeof liveSyncClientChrome==='function')liveSyncClientChrome(n);
  if(!skipLoad)liveLoadClient(n);
  else renderLiveClientCard(n);
}

function liveClientSearchInput(slot){
  const n=liveN(slot);
  const q=(liveEl('live-client-sel-search',n)?.value||'').trim().toLowerCase();
  const res=liveEl('live-client-sel-results',n);
  if(!res)return;
  let list=(window.CL||[]).filter(c=>c&&c.status!=='archived');
  if(q)list=list.filter(c=>String(c.name||c.email||'').toLowerCase().includes(q));
  list=list.map(c=>({c,act:typeof formatClientActivity==='function'?formatClientActivity(c.id):{label:'',color:'var(--muted)',days:0}}))
    .sort((a,b)=>String(a.c.name||'').localeCompare(String(b.c.name||''),'pl'));
  if(!list.length){
    res.innerHTML='<div style="padding:12px;font-size:12px;color:var(--muted);text-align:center;">Brak wyników</div>';
    res.style.display='block';
    return;
  }
  const sl=liveSlotArg(n);
  res.innerHTML=list.map(({c,act})=>`
    <div onclick="liveClientSetField('${c.id}','${c.name.replace(/'/g,"\\'")}',false${sl})" style="padding:9px 12px;cursor:pointer;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--border);" onmouseover="this.style.background='var(--s3)'" onmouseout="this.style.background='transparent'">
      <span style="font-size:13px;">${c.name}</span>
      <span style="font-size:10px;color:${act.color};font-family:'DM Mono',monospace;">${act.label||''}</span>
    </div>`).join('');
  res.style.display='block';
}

function liveLoadClient(slot){
  const n=liveN(slot);
  const st=liveRef(n);
  const sel=liveEl('live-client-sel',n);
  st.clientId=sel?.value||st.clientId||null;
  if(st.planId){
    const p=(window.PL||[]).find(x=>x&&x.id===st.planId);
    if(!p||(p.clientId&&p.clientId!==st.clientId)){
      st.planId=null;
      st.exercises=[];
      st.currentDayIdx=0;
      st.periodWeekOverride=null;
    }
  }
  if(!st.clientId){
    st.planId=null;
    st.exercises=[];
    st.currentDayIdx=0;
  }
  liveRefreshPlanLoads(n);
  renderLiveClientCard(n);
  renderLivePlanPicker(n);
  renderLiveExercises(n);
  if(typeof liveBindSessionButtons==='function')liveBindSessionButtons(n);
}

function renderLiveClientCard(slot){
  const n=liveN(slot);
  const el=liveEl('live-client-card',n);if(!el)return;
  const st=liveRef(n);
  const c=CL.find(x=>x.id===st.clientId);
  if(!c){el.innerHTML='';return;}
  const goalLbl={masa:'💪 Masa',sila:'🏋️ Siła',redukcja:'🔥 Redukcja',kondycja:'🏃 Kondycja'}[c.goal]||'—';
  const pkgList=(window.PACKAGES||[]).filter(p=>p&&p.clientId===c.id&&p.sessions);
  const paid=typeof clientPaidPackageForSession==='function'?clientPaidPackageForSession(c.id):null;
  const pkg=paid||pkgList[0];
  const pkgTxt=pkg&&pkg.sessions?('Pakiet: '+pkg.sessions+' sesji'):'';
  const loggedN=typeof completedWorkouts==='function'?completedWorkouts(c.id).length:SE.filter(s=>s.clientId===c.id&&s.source!=='planned'&&s.source!=='garmin'&&s.source!=='live-draft').length;
  const sessLine=pkgTxt||(loggedN?(loggedN+' '+(loggedN===1?'trening':'treningów')):'');
  const acc=typeof clientHasPaidAccess==='function'?clientHasPaidAccess(c.id):{ok:true};
  const accBanner=acc&&acc.ok===false?`<div class="live-pay-gate" style="background:rgba(230,0,0,0.1);border:1px solid rgba(230,0,0,0.35);border-radius:8px;padding:8px 10px;margin-bottom:10px;font-size:11px;line-height:1.45;">
      <div style="font-weight:700;margin-bottom:4px;">${escHtml(typeof clientPaidAccessLabel==='function'?clientPaidAccessLabel(acc):'Brak dostępu')}</div>
      <div style="color:var(--muted);margin-bottom:8px;">Kalendarz jest zablokowany do opłaty. Start Live działa — sesja jako Trial, bez zejścia z pakietu.</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        <button type="button" class="btn btn-primary btn-sm" onclick="setClientAccessMode('${escHtml(c.id)}','trial')">Trial</button>
        <button type="button" class="btn btn-ghost btn-sm" onclick="setClientAccessMode('${escHtml(c.id)}','guest')">Gość</button>
      </div>
    </div>`:(acc&&(acc.reason==='trial'||acc.reason==='guest')?`<div style="font-size:11px;color:var(--muted);margin-bottom:8px;">${escHtml(typeof clientPaidAccessLabel==='function'?clientPaidAccessLabel(acc):'')}</div>`:'');
  el.innerHTML=`<details class="live-client-details"><summary>Dane klienta · ${escHtml(c.name)}</summary><div class="live-client-details-body">
    ${accBanner}
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">
      <div style="width:42px;height:42px;border-radius:12px;background:var(--adim);display:flex;align-items:center;justify-content:center;font-family:'Bebas Neue',sans-serif;font-size:18px;color:var(--accent);flex-shrink:0;">${getInit(c.name)}</div>
      <div>
        <div style="font-size:14px;font-weight:700;">${escHtml(c.name||'')}</div>
        <div style="font-size:11px;color:var(--muted);">${escHtml(goalLbl)}${sessLine?' · '+escHtml(sessLine):''}</div>
      </div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;font-size:11px;">
      <div style="background:var(--s3);border-radius:8px;padding:8px;text-align:center;">
        <div style="font-weight:700;color:var(--accent);">${escHtml(c.weight||'—')}</div>
        <div style="color:var(--muted);">kg</div>
      </div>
      <div style="background:var(--s3);border-radius:8px;padding:8px;text-align:center;">
        <div style="font-weight:700;color:var(--blue);">${escHtml(c.height||'—')}</div>
        <div style="color:var(--muted);">cm</div>
      </div>
      <div style="background:var(--s3);border-radius:8px;padding:8px;text-align:center;">
        <div style="font-weight:700;color:var(--orange);">${escHtml(c.age||'—')}</div>
        <div style="color:var(--muted);">lat</div>
      </div>
    </div>
  </div></details>`;
  if(typeof liveBindSessionButtons==='function')liveBindSessionButtons(n);
}

function liveTakeOnboardResume(clientId){
  const id=String(clientId||'');
  const fromOnboard=!!(id&&window._onboardResumeAfterLive===id);
  if(fromOnboard){
    window._onboardResumeAfterLive=null;
    if(typeof renderOnboardLiveBanner==='function')renderOnboardLiveBanner();
  }
  return fromOnboard;
}
function liveOpenAiPlan(clientId){
  const id=String(clientId||'');
  const fromOnboard=liveTakeOnboardResume(id);
  if(typeof openAiPlanForClient==='function')openAiPlanForClient(id,fromOnboard);
}
function liveOpenBuilder(clientId){
  const id=String(clientId||'');
  const fromOnboard=liveTakeOnboardResume(id);
  if(typeof openBuilderForClient==='function')openBuilderForClient(id,fromOnboard);
  else goTo('builder');
}
window.liveOpenAiPlan=liveOpenAiPlan;
window.liveOpenBuilder=liveOpenBuilder;

function renderLivePlanPicker(slot){
  const n=liveN(slot);
  const el=liveEl('live-plan-picker',n);if(!el)return;
  const st=liveRef(n);
  const sl=liveSlotArg(n);
  if(!st.clientId){
    el.innerHTML='';
    if(typeof liveSyncClientChrome==='function')liveSyncClientChrome(n);
    return;
  }
  const plans=PL.filter(p=>p.clientId===st.clientId);
  if(!plans.length){
    el.innerHTML=`<div style="font-size:11px;color:var(--muted);text-align:center;padding:12px;background:var(--s2);border-radius:10px;border:1px solid var(--border);">
      Brak planów dla klienta.<br>
      <button class="btn btn-ghost btn-sm" style="margin-top:6px;" onclick="liveOpenAiPlan('${st.clientId}')">⚡ Generuj plan AI</button>
    </div>
    <div style="margin-top:10px;">
      <button class="btn btn-ghost btn-sm" style="width:100%;" onclick="liveQuickAdd(${n})">⚡ Szybki trening bez planu</button>
    </div>`;
    return;
  }
  const activePlan=plans.find(p=>p.id===st.planId)||(typeof livePreferredPlan==='function'?livePreferredPlan(plans):plans[0]);
  const days=activePlan?.days||[];
  const suggestedIdx=typeof liveGetSuggestedDayIdx==='function'?liveGetSuggestedDayIdx(st.clientId,activePlan):0;

  el.innerHTML=`
    <details class="live-prep-board"${st.exercises.length?'':' open'}>
    <summary class="live-prep-summary"><span><strong>${escHtml(activePlan?.name||'Wybierz plan')}</strong><span class="live-prep-summary-day">${escHtml(days[st.currentDayIdx]?.day||'Wybierz dzień')} · ${st.exercises.length} ćwiczeń</span></span><span class="live-prep-change">Zmień</span></summary>
    <div class="live-prep-options">
    <div class="live-prep-k">Wybierz plan</div>
    <div class="live-prep-plans">
      ${plans.map(p=>`<div class="live-prep-plan${st.planId===p.id?' is-on':''}" onclick="liveSelectPlan('${p.id}'${sl})">
        <div class="live-prep-plan-name">${escHtml(p.name)}</div>
        <div class="live-prep-plan-sub">${escHtml(p.method||'')} · ${p.duration||'?'} tyg. · ${(p.days||[]).length} dni</div>
      </div>`).join('')}
    </div>
    ${days.length>1?`
    <div class="live-prep-k">Dzień treningu</div>
    <div class="live-prep-days">
      ${days.map((d,i)=>{
        const sug=i===suggestedIdx;
        const on=st.exercises.length&&i===st.currentDayIdx;
        return `<button type="button" class="live-prep-day${on?' is-on':''}${sug?' is-today':''}" onclick="liveSelectDay(${i}${sl})">
          <div class="live-prep-day-name">${escHtml(typeof planDayDisplayName==='function'?planDayDisplayName(d,i):(d.day||('Dzień '+(i+1))))}</div>
          <div class="live-prep-day-sub">${(d.exercises||[]).length} ćw.${sug?' · sugerowany na dziś':''}</div>
        </button>`;
      }).join('')}
    </div>`:''}
    <div class="live-prep-k">Lub bez planu</div>
    <button class="btn btn-ghost btn-sm" style="width:100%;" onclick="liveQuickAdd(${n})">Szybki trening bez planu</button>
    </div></details>`;

  if(!st.planId&&plans.length){
    const pref=typeof livePreferredPlan==='function'?livePreferredPlan(plans):plans[0];
    if(pref)liveSelectPlan(pref.id,n);
  }
}

function livePreferredPlan(plans){
  const list=plans||[];
  if(!list.length)return null;
  return list.find(p=>p&&p.source==='fitebo-continue')
    || list.find(p=>p&&(p.source==='fitebo'||p.fromFitebo))
    || list[0];
}
window.livePreferredPlan=livePreferredPlan;

function liveGetSuggestedDayIdx(clientId,plan){
  if(typeof suggestedPlanDayIdx==='function')return suggestedPlanDayIdx(clientId,plan);
  if(!plan||!plan.days||!plan.days.length)return 0;
  const train=typeof planTrainingDayIdxs==='function'?planTrainingDayIdxs(plan)
    :(plan.days||[]).map((d,i)=>d&&!d.rest&&(d.exercises||[]).length?i:-1).filter(i=>i>=0);
  if(!train.length)return 0;
  const past=SE.filter(s=>s.clientId===clientId&&(s.source==='live'||s.source==='client')&&s.planId===plan.id&&s.dayIdx!=null)
    .sort((a,b)=>(b.date||'').localeCompare(a.date||'')||(b.createdAt||'').localeCompare(a.createdAt||''));
  if(!past.length)return train[0];
  const pos=train.indexOf(Number(past[0].dayIdx));
  if(pos<0)return train[0];
  return train[(pos+1)%train.length];
}

function liveNormExName(n){
  return typeof exerciseNameKey==='function'?exerciseNameKey(n):String(n||'').toLowerCase().replace(/\s+/g,' ').trim();
}

function liveLastLoad(clientId,name){
  if(typeof lastLoadForExercise==='function')return lastLoadForExercise(clientId,name);
  if(!clientId||!name)return null;
  const key=liveNormExName(name);
  const sessions=SE.filter(s=>s.clientId===clientId&&Array.isArray(s.exercises))
    .sort((a,b)=>(b.date||'').localeCompare(a.date||'')||(b.time||'').localeCompare(a.time||''));
  for(const s of sessions){
    const ex=(s.exercises||[]).find(e=>liveNormExName(e.name)===key);
    if(!ex)continue;
    const sets=typeof exerciseLoggedSets==='function'?exerciseLoggedSets(ex):(Array.isArray(ex.sets)?ex.sets.filter(x=>x&&(x.kg||x.reps)):[]);
    if(!sets.length)continue;
    const last=sets[sets.length-1];
    return{kg:last.kg,reps:last.reps,sets};
  }
  return null;
}

function liveMapPlanExercises(rawEx,slot){
  const st=liveRef(slot);
  const plan=(window.PL||[]).find(p=>p.id===st.planId);
  let list=rawEx||[];
  const day=(plan&&plan.days||[])[st.currentDayIdx||0];
  if(plan&&typeof fiteboResolveDayExercises==='function'){
    list=fiteboResolveDayExercises(st.clientId,plan,day||{exercises:list})||list;
  }
  const ps=typeof livePeriodState==='function'?livePeriodState(slot):null;
  const weekIdx=ps&&ps.idx!=null?ps.idx:0;
  if(typeof exerciseForPlanWeek==='function'&&plan){
    list=list.map(ex=>exerciseForPlanWeek(ex,plan,weekIdx));
  }
  const mapped=typeof mapPlanExercisesForClient==='function'
    ?mapPlanExercisesForClient(list,st.clientId,plan,day)
    :(list||[]).map(ex=>({name:ex.name||ex.n||'Ćwiczenie',sets:[{setNo:1,kg:'',reps:'10',done:false}]}));
  // Planned/history RIR is a target, never a measured result for a new Live set.
  return mapped.map(ex=>{
    const sets=(ex.sets||[]).map(set=>({...set,rir:''}));
    const first=sets.find(s=>s&&(!s.kind||s.kind==='work')&&s.kg!==''&&s.kg!=null);
    // Zapamiętaj, co aplikacja sama wpisała — dopisek przy Sugestii odróżni to od ręcznej zmiany.
    return {...ex,sets,prefillKg:first?String(first.kg):'',done:false,collapsed:false};
  });
}

function liveRefreshPlanLoads(slot){
  const n=liveN(slot);
  const st=liveRef(n);
  if(st.sessionActive||!st.planId||!st.clientId)return;
  const p=(window.PL||[]).find(x=>x.id===st.planId);
  if(!p||(p.clientId&&p.clientId!==st.clientId)){
    st.planId=null;
    st.exercises=[];
    st.currentDayIdx=0;
    return;
  }
  const day=(p.days||[])[st.currentDayIdx||0];
  const resolved=typeof fiteboResolveDayExercises==='function'?fiteboResolveDayExercises(st.clientId,p,day||{exercises:[]}):null;
  const raw=(resolved&&resolved.length)?resolved:((day&&day.exercises)||[]);
  if(!raw.length)return;
  st.exercises=liveMapPlanExercises(raw,n);
}
window.liveRefreshPlanLoads=liveRefreshPlanLoads;

function liveCurrentExercise(slot){
  const st=liveRef(slot);
  return (st.exercises||[]).find(e=>e&&!e.done)||(st.exercises||[])[0]||null;
}

function livePeriodState(slot){
  const n=liveN(slot);
  const st=liveRef(n);
  const plan=(window.PL||[]).find(p=>p.id===st.planId);
  const c=(window.CL||[]).find(x=>x.id===st.clientId)||{};
  const level=(plan&&plan.level)||c.level||'sredni';
  const sch=typeof planPhaseSchedule==='function'?planPhaseSchedule(plan,c):(typeof periodScheduleForLevel==='function'?periodScheduleForLevel(level):[]);
  if(!plan||!sch.length)return null;
  const auto=typeof planPeriodWeekIndex==='function'?planPeriodWeekIndex(st.clientId,plan):0;
  const idx=st.periodWeekOverride!=null?st.periodWeekOverride:auto;
  const week=sch[Math.max(0,Math.min(idx,sch.length-1))]||sch[0];
  const fitebo=typeof isFiteboLikePlan==='function'&&isFiteboLikePlan(plan);
  const mod=fitebo
    ?{loadPct:0,repDelta:0,setDelta:0,rpe:String((week&&week.rpe)||'8').replace(/RPE\s*/i,''),rir:(week&&week.rir)||'2'}
    :(typeof periodWeekModel==='function'?periodWeekModel(level,idx):{});
  return{plan,level,sch,auto,idx,week,mod,fitebo};
}
window.livePeriodState=livePeriodState;

function liveTogglePeriodPanel(slot){
  const n=liveN(slot);
  const st=liveRef(n);
  st.periodOpen=!st.periodOpen;
  const sc=document.getElementById('screen-live');
  if(sc)sc.classList.toggle('live-period-dock',!!st.periodOpen);
  renderLivePeriod(n);
}
window.liveTogglePeriodPanel=liveTogglePeriodPanel;

function livePeriodShortCel(cel){
  return String(cel||'').split(/\s+[—–-]\s+/)[0].trim();
}

function renderLivePeriod(slot){
  const n=liveN(slot);
  const card=liveEl('live-period-card',n);
  const nowEl=liveEl('live-period-now',n);
  const list=liveEl('live-period-sched',n);
  const body=liveEl('live-period-body',n);
  const toggle=liveEl('live-period-toggle',n);
  const sumEl=liveEl('live-period-sum',n);
  if(!card||!list)return;
  const st=livePeriodState(n);
  const open=!!(liveRef(n).periodOpen);
  if(!st){
    card.hidden=true;
    card.classList.remove('is-open');
    list.innerHTML='';
    if(nowEl)nowEl.textContent='';
    if(sumEl)sumEl.textContent='';
    if(body)body.hidden=true;
    if(toggle)toggle.setAttribute('aria-expanded','false');
    return;
  }
  card.hidden=false;
  card.classList.toggle('is-open',open);
  const slotEl=document.getElementById('live-week-hint-slot');
  if(slotEl&&n===0)slotEl.innerHTML=typeof liveWeekHintHtml==='function'?liveWeekHintHtml(n):'';
  if(body)body.hidden=!open;
  if(toggle)toggle.setAttribute('aria-expanded',open?'true':'false');
  const sl=liveSlotArg(n);
  const nowWeek=st.week||st.sch[st.idx]||st.sch[st.auto]||{};
  if(sumEl){
    sumEl.textContent='Tydz. '+(nowWeek.nr||((st.idx||0)+1))+' · '+livePeriodShortCel(nowWeek.cel);
  }
  if(nowEl){
    nowEl.textContent='Ten tydzień: Tydz. '+(st.auto+1)+' · '+(st.sch[st.auto]&&st.sch[st.auto].cel||'')+' · '+(st.sch[st.auto]&&st.sch[st.auto].rpe||'');
  }
  list.innerHTML=st.sch.map((w,i)=>{
    const mod=st.fitebo
      ?{loadPct:0,repDelta:0,setDelta:0,rpe:String(w.rpe||'8').replace(/RPE\s*/i,''),rir:w.rir||'2'}
      :(typeof periodWeekModel==='function'?periodWeekModel(st.level,i):{});
    const sub=st.fitebo?(w.rir?('RIR '+w.rir):(w.rpe||'')):(typeof periodWeekDeltaLabel==='function'?periodWeekDeltaLabel(mod,i===0): (w.rpe||''));
    const on=i===st.idx?' active':'';
    const auto=i===st.auto?' is-now':'';
    const cel=String(w.cel||'');
    const col=/deload/i.test(cel)?'var(--orange)':/hipertrof/i.test(cel)?'var(--teal)':w.nr===1?'var(--accent)':'var(--blue)';
    return `<button type="button" class="live-period-row${on}${auto}" onclick="liveSelectPeriodWeek(${i}${sl})">
      <div class="live-period-week" style="color:${col};">Tydz. ${w.nr}</div>
      <div class="live-period-body">
        <div class="live-period-title">${escHtml(w.cel)}</div>
        <div class="live-period-sub">${escHtml(w.rpe)} · ${escHtml(sub)}</div>
      </div>
    </button>`;
  }).join('');
}
window.renderLivePeriod=renderLivePeriod;

function liveSelectPeriodWeek(idx,slot){
  const n=liveN(slot);
  const st=liveRef(n);
  st.periodWeekOverride=idx;
  const p=(window.PL||[]).find(x=>x.id===st.planId);
  if(p&&Array.isArray(p.weekKeys)&&p.weekKeys[idx])p.currentWeek=p.weekKeys[idx];
  if(typeof liveRefreshPlanLoads==='function')liveRefreshPlanLoads(n);
  renderLivePeriod(n);
  renderLiveExercises(n);
}
window.liveSelectPeriodWeek=liveSelectPeriodWeek;

function liveSyncRestRecommend(slot){
  const n=liveN(slot);
  const ex=liveCurrentExercise(n);
  const h=typeof exerciseCoachHints==='function'?exerciseCoachHints(ex):{restSec:0,restLabel:''};
  const sec=h.restSec||0;
  const hint=liveEl('live-rest-plan-hint',n);
  if(hint)hint.textContent=h.restLabel?('Z planu: '+h.restLabel):'';
  const btn=liveEl('live-rest-plan-btn',n);
  if(btn){
    btn.textContent=h.restLabel?('Z planu '+h.restLabel.replace(' ','')):'Z planu';
    btn.disabled=!sec;
    btn.hidden=!sec;
  }
  const custom=liveEl('live-rest-custom',n);
  if(custom&&sec)custom.placeholder=String(sec);
  const card=liveEl('live-rest-timer',n)&&liveEl('live-rest-timer',n).closest('.live-rest-card');
  if(card){
    card.querySelectorAll('.live-rest-presets .live-rest-preset').forEach(b=>{
      const nsec=parseInt(String(b.textContent||''),10);
      b.classList.toggle('plan-hit',!!sec&&nsec===sec);
    });
  }
}
window.liveSyncRestRecommend=liveSyncRestRecommend;

function liveStartRestFromPlan(slot){
  const n=liveN(slot);
  const ex=liveCurrentExercise(n);
  const h=typeof exerciseCoachHints==='function'?exerciseCoachHints(ex||{}):{restSec:0};
  liveStartRest(h.restSec||90,n);
}
window.liveStartRestFromPlan=liveStartRestFromPlan;

function liveSelectPlan(pid,slot){
  const n=liveN(slot);
  const st=liveRef(n);
  let p=PL.find(x=>x.id===pid);if(!p)return;
  if((p.source==='fitebo'||p.fromFitebo)&&p.source!=='fitebo-continue'){
    const cont=PL.find(x=>x&&x.clientId===(st.clientId||p.clientId)&&x.source==='fitebo-continue');
    if(cont&&cont.id!==pid){
      p=cont;
      pid=cont.id;
    }
  }
  st.planId=pid;
  st.periodWeekOverride=null;
  const suggestedIdx=liveGetSuggestedDayIdx(st.clientId,p);
  st.currentDayIdx=suggestedIdx;
  const planned=typeof plannedSessionForDate==='function'?plannedSessionForDate(st.clientId,pid,typeof todayYmd==='function'?todayYmd():null):null;
  const day=(p.days||[])[suggestedIdx];
  const resolved=typeof fiteboResolveDayExercises==='function'?fiteboResolveDayExercises(st.clientId,p,day||{exercises:[]}):null;
  const rawEx=(resolved&&resolved.length)?resolved:(day?.exercises||[]);

  if(rawEx.length>0){
    st.exercises=liveMapPlanExercises(rawEx,n);
  } else {
    st.exercises=[];
    liveShowDayPicker(p,n);
  }

  renderLivePlanPicker(n);
  renderLiveExercises(n);
  liveSaveDraft(n);
  if(planned&&Number(planned.dayIdx)===suggestedIdx){
    const label=day&&(day.day||day.dayName)||('Dzień '+(suggestedIdx+1));
    notify('📅 Z kalendarza: '+label);
  }
}

function liveShowDayPicker(p,slot){
  const n=liveN(slot);
  const el=liveEl('live-exercises-panel',n);if(!el)return;
  const sl=liveSlotArg(n);
  const st=liveRef(n);
  const days=p.days||[];
  if(!days.length){
    el.innerHTML=`<div style="text-align:center;padding:40px 20px;color:var(--muted);">
      <div style="font-size:32px;margin-bottom:10px;opacity:0.3;">📋</div>
      <div style="font-size:13px;font-weight:600;margin-bottom:4px;">Plan nie zawiera ćwiczeń</div>
      <div style="font-size:11px;margin-bottom:14px;">Dodaj ćwiczenia do planu w kreatorze</div>
      <button class="btn btn-ghost btn-sm" onclick="liveOpenBuilder('${st.clientId||''}')">Otwórz kreator</button>
    </div>`;
    return;
  }
  el.innerHTML=`<div style="padding:16px;">
    <div style="font-size:10px;font-family:'DM Mono',monospace;color:var(--muted);text-transform:uppercase;letter-spacing:1px;margin-bottom:10px;">Wybierz dzień treningu</div>
    <div style="display:flex;flex-direction:column;gap:6px;">
      ${days.map((d,i)=>`
        <button onclick="liveSelectDay(${i}${sl})" style="background:var(--s2);border:1px solid var(--border);border-radius:10px;padding:10px 14px;cursor:pointer;text-align:left;transition:border-color 0.12s;display:flex;align-items:center;justify-content:space-between;" onmouseover="this.style.borderColor='var(--accent)'" onmouseout="this.style.borderColor='var(--border)'">
          <div>
            <div style="font-size:12px;font-weight:700;color:var(--text);">${d.day||'Dzień '+(i+1)}</div>
            <div style="font-size:10px;color:var(--muted);margin-top:2px;">${(d.exercises||[]).length} ćwiczeń</div>
          </div>
          <div style="color:var(--accent);font-size:16px;">→</div>
        </button>`).join('')}
    </div>
  </div>`;
}

function liveSelectDay(dayIdx,slot){
  const n=liveN(slot);
  const st=liveRef(n);
  const p=PL.find(x=>x.id===st.planId);if(!p)return;
  const day=(p.days||[])[dayIdx];if(!day)return;
  st.currentDayIdx=dayIdx;
  const rawEx=day.exercises||[];
  st.exercises=liveMapPlanExercises(rawEx,n);
  renderLivePlanPicker(n);
  renderLiveExercises(n);
  liveSaveDraft(n);
}
window.liveSelectDay=liveSelectDay;

function liveQuickAdd(slot){
  const n=liveN(slot);
  const st=liveRef(n);
  st.exercises=[
    {name:'Ćwiczenie 1',sets:[{setNo:1,kg:'',reps:'10',done:false},{setNo:2,kg:'',reps:'10',done:false},{setNo:3,kg:'',reps:'10',done:false}],done:false},
  ];
  renderLiveExercises(n);
  liveSaveDraft(n);
}

function liveProgressStats(exercises){
  const list=Array.isArray(exercises)?exercises:[];
  const doneCnt=list.filter(e=>e&&e.done).length;
  const total=list.length;
  const sets=list.flatMap(e=>Array.isArray(e&&e.sets)?e.sets:[]);
  const setsDone=sets.filter(s=>s&&s.done).length;
  let volume=0;
  if(typeof exerciseSetVolumeKg==='function')volume=exerciseSetVolumeKg(list);
  else volume=sets.filter(s=>s&&s.done).reduce((a,s)=>a+(parseFloat(s.kg)||0)*(parseFloat(s.reps)||0),0);
  return{doneCnt,total,setsDone,volume:Math.round(volume||0)};
}
window.liveProgressStats=liveProgressStats;

function renderLiveExercises(slot){
  const n=liveN(slot);
  const st=liveRef(n);
  if(typeof liveBindSessionButtons==='function')liveBindSessionButtons(n);
  if(typeof liveSyncClientChrome==='function')liveSyncClientChrome(n);
  const el=liveEl('live-exercises-panel',n);if(!el)return;
  const sl=liveSlotArg(n);
  if(!st.exercises.length){
    if(st.savedClientId){
      const nm=st.savedClientName||'klient';
      el.innerHTML=`<div style="text-align:center;padding:48px 20px;">
        <div style="font-size:36px;margin-bottom:10px;">✅</div>
        <div style="font-family:'Bebas Neue',sans-serif;font-size:22px;letter-spacing:1px;margin-bottom:6px;">Sesja zapisana</div>
        <div style="font-size:13px;color:var(--muted);margin-bottom:18px;line-height:1.5;">${escHtml(nm)} · trening jest w kalendarzu i historii.</div>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
          <button class="btn btn-primary" onclick="liveRepeatSameClient(${n})">▶ Kolejny dzień tego klienta</button>
          <button class="btn btn-ghost" onclick="goTo('clients')">Lista klientów</button>
          <button class="btn btn-ghost" onclick="goTo('dashboard')">Panel</button>
        </div>
      </div>`;
      renderLivePeriod(n);
      liveSyncRestRecommend(n);
      return;
    }
    const title=n===1?'Druga osoba':'Wybierz klienta';
    el.innerHTML=`<div class="live-empty-state" style="cursor:pointer;" onclick="liveFocusClientPicker(${n})">
      <div class="live-empty-state-icon">🏋️</div>
      <div class="live-empty-state-title">${title}</div>
      <div class="live-empty-state-sub">Plan i kg z poprzedniego treningu wczytają się po wyborze klienta.</div>
      <button type="button" class="btn btn-primary" style="margin-top:16px;" onclick="event.stopPropagation();liveFocusClientPicker(${n})">Wybierz klienta</button>
      ${n===0?liveRecentClientChoices(n):''}
    </div>`;
    const zero=(id,v)=>{const e=liveEl(id,n);if(e)e.textContent=v;};
    zero('live-ex-done','0');zero('live-ex-total','0');zero('live-sets-done','0');zero('live-volume','0');
    const pb=liveEl('live-progress-bar',n);if(pb)pb.style.width='0%';
    const hint=liveEl('live-progress-hint',n);
    if(hint)hint.textContent='Odhacz serię ✓ — sam plan w kalendarzu się nie liczy.';
    renderLivePeriod(n);
    liveSyncRestRecommend(n);
    return;
  }
  const stats=typeof liveProgressStats==='function'?liveProgressStats(st.exercises):{doneCnt:0,total:st.exercises.length,setsDone:0,volume:0};
  const doneCnt=stats.doneCnt,total=stats.total,setsDone=stats.setsDone,volume=stats.volume;

  const setTxt=(id,v)=>{const e=liveEl(id,n);if(e)e.textContent=v;};
  setTxt('live-ex-done',doneCnt);
  setTxt('live-ex-total',total);
  setTxt('live-sets-done',setsDone);
  setTxt('live-volume',Math.round(volume));
  const pb=liveEl('live-progress-bar',n);
  if(pb)pb.style.width=(total?Math.round(doneCnt/total*100):0)+'%';
  const hint=liveEl('live-progress-hint',n);
  if(hint)hint.textContent=setsDone?'Po „Zakończ trening” ten trening wejdzie do Progress.':'Odhacz serię ✓ — sam plan w kalendarzu się nie liczy.';
  if(typeof livePaintSessionChrome==='function')livePaintSessionChrome(n);

  const cue=typeof liveExCuePack==='function'?liveExCuePack(n):{recs:[],brief:null,planId:st.planId||''};
  const curIdx=st.exercises.findIndex(e=>e&&!e.done);
  st.exercises.forEach((ex,i)=>{
    if(!ex)return;
    const needsName=!String(ex.name||'').trim()||ex.name==='Nowe ćwiczenie';
    if(needsName){ex.collapsed=false;return;}
    if(st.sessionActive)ex.collapsed=typeof ex.uiExpanded==='boolean'?!ex.uiExpanded:i!==curIdx&&!(curIdx<0&&i===st.exercises.length-1);
    // W przygotowaniu trener najpierw widzi cały plan do szybkiego skanowania.
    // Rozwinięcie wybranej karty pozostaje zapamiętane, a w aktywnej sesji
    // bieżące ćwiczenie nadal otwiera się samo.
    else if(ex.collapsed==null)ex.collapsed=true;
  });

  el.innerHTML=`
    ${st.sessionActive?'':`<div class="live-ex-toolbar">
      <div class="live-ex-toolbar-meta">
        <div class="live-ex-toolbar-title">Plan treningu <span class="live-ex-toolbar-count">${total} ćwiczeń</span></div>
      </div>
      <button class="btn btn-ghost btn-sm live-add-exercise" onclick="liveAddExercise(${n})" aria-label="Dodaj ćwiczenie"><span class="live-add-exercise-full">+ Dodaj ćwiczenie</span><span class="live-add-exercise-short" aria-hidden="true">+ Ćwiczenie</span></button>
    </div>`}
    ${st.exercises.map((ex,i)=>liveExCard(ex,i,n,cue,stats)).join('')}
    ${st.sessionActive&&doneCnt===total&&total>0?`
    <div class="live-ex-done-banner">
      <div class="live-ex-done-title">Trening ukończony</div>
      <div class="live-ex-toolbar-sub">${setsDone} serii · ${Math.round(volume)} kg objętości</div>
      <button class="btn btn-primary" onclick="liveAskEndSession(${n})">Zakończ i zapisz sesję</button>
    </div>`:''}`;
  if(typeof exAcInitAll==='function')exAcInitAll(el);
  renderLivePeriod(n);
  liveSyncRestRecommend(n);
}

const LIVE_ALT_MAX=3;
function liveAltsToShow(alts, expanded){
  const list=Array.isArray(alts)?alts.filter(Boolean):[];
  if(expanded || list.length<=LIVE_ALT_MAX) return list;
  return list.slice(0, LIVE_ALT_MAX);
}
function liveAltsHtml(ex,i,n){
  const sl=liveSlotArg(n);
  const alts=(ex.alts&&ex.alts.length)?ex.alts:(typeof altsForExercise==='function'?altsForExercise(ex.name):[]);
  const expanded=!!(ex&&ex.altsExpanded);
  const shown=liveAltsToShow(alts, expanded);
  const chips=shown.map(a=>`<button type="button" class="live-alt-chip" onclick="liveSwapEx(${i},${escHtml(JSON.stringify(a))}${sl})">↻ ${escHtml(a)}</button>`).join('');
  const hidden=Math.max(0, alts.length-LIVE_ALT_MAX);
  const more=hidden
    ? `<button type="button" class="live-alts-more" onclick="liveToggleAlts(${i}${sl})" aria-expanded="${expanded?'true':'false'}">${expanded?'Zwiń':'Więcej opcji · '+hidden}</button>`
    : '';
  const searchOpen=!!(ex&&ex.altSearchOpen);
  const swapOpen=!!(ex&&(ex.swapOpen||ex.altsExpanded||searchOpen));
  return `<div class="live-alts${searchOpen?' is-search':''}${swapOpen?' is-open':''}" onclick="event.stopPropagation()">
      ${chips||more?`<div class="live-alts-chips">${chips}${more}</div>`:''}
      <button type="button" class="live-swap-btn" onclick="liveToggleAltSearch(${i}${sl})" aria-expanded="${searchOpen?'true':'false'}">${searchOpen?'Anuluj':'Zamień ćwiczenie'}</button>
      <div class="live-alts-add"${searchOpen?'':' hidden'}>
        <input type="text" class="form-input live-alt-search ex-ac-input" id="live-alt-search-${n}-${i}" data-live-swap-ei="${i}" data-live-slot="${n}" data-alt-for="${escHtml(ex.name)}" placeholder="Dodaj zamiennik: sztanga / hantle / brama / ławka…" autocomplete="off" spellcheck="false" onclick="event.stopPropagation()">
        <button type="button" class="btn btn-ghost btn-sm" onclick="liveConfirmAltSearch(${i}${sl})">Dodaj</button>
      </div>
    </div>`;
}
window.LIVE_ALT_MAX=LIVE_ALT_MAX;
window.liveAltsToShow=liveAltsToShow;
window.liveAltsHtml=liveAltsHtml;
function liveToggleAlts(i,slot){
  const n=liveN(slot);
  const st=liveRef(n);
  const ex=st.exercises[i];if(!ex)return;
  ex.altsExpanded=!ex.altsExpanded;
  renderLiveExercises(n);
}
window.liveToggleAlts=liveToggleAlts;

function liveToggleSwap(i,slot){
  const n=liveN(slot);
  const st=liveRef(n);
  const ex=st.exercises[i];if(!ex)return;
  ex.swapOpen=!ex.swapOpen;
  if(ex.swapOpen){ex.collapsed=false;ex.uiExpanded=true;}
  if(!ex.swapOpen){ex.altSearchOpen=false;ex.altsExpanded=false;}
  renderLiveExercises(n);
}
window.liveToggleSwap=liveToggleSwap;

function liveToggleAltSearch(i,slot){
  const n=liveN(slot);
  const st=liveRef(n);
  const ex=st.exercises[i];if(!ex)return;
  ex.altSearchOpen=!ex.altSearchOpen;
  renderLiveExercises(n);
  if(ex.altSearchOpen){
    const inp=document.getElementById('live-alt-search-'+n+'-'+i);
    if(inp){
      inp.focus();
      if(typeof exAcInitInput==='function')exAcInitInput(inp);
      if(typeof exAcRender==='function')exAcRender(inp);
    }
  }
}
window.liveToggleAltSearch=liveToggleAltSearch;

function liveToggleWeekTip(btn){
  if(!btn)return;
  const wrap=btn.closest('.live-week-hint');
  if(!wrap)return;
  const open=wrap.classList.toggle('is-open');
  btn.setAttribute('aria-expanded',open?'true':'false');
}
window.liveToggleWeekTip=liveToggleWeekTip;

function liveWeekHintHtml(slot){
  const n=liveN(slot);
  const ps=typeof livePeriodState==='function'?livePeriodState(n):null;
  if(!ps||!ps.week)return '';
  const extra=ps.idx>0&&typeof periodWeekDeltaLabel==='function'?periodWeekDeltaLabel(ps.mod,false):'';
  const cel=String(ps.week.cel||'');
  const short=typeof livePeriodShortCel==='function'?livePeriodShortCel(cel):cel;
  const full=['Tydz. '+ps.week.nr, cel, ps.week.rpe||'', extra].filter(Boolean).join(' · ');
  return `<div class="live-week-hint">Tydz. ${ps.week.nr} · ${escHtml(short)}<button type="button" class="live-week-info" aria-label="Metodyka tygodnia" aria-expanded="false" title="${escHtml(full)}" onclick="event.stopPropagation();liveToggleWeekTip(this)">i</button><span class="live-week-tip">${escHtml(full)}</span></div>`;
}
window.liveWeekHintHtml=liveWeekHintHtml;

/** Etap 9A.1: jeden fetch 7A→7B→7C na slot. Paint only. */
function liveExCueKey(ex){
  const eid=String(ex&&ex.exerciseId||'').trim();
  if(eid)return 'id:'+eid;
  const raw=ex&&(ex.name||ex.plannedName)||'';
  const key=typeof liveNormExName==='function'?liveNormExName(raw):String(raw||'').toLowerCase();
  return key?('nm:'+key):'';
}
window.liveExCueKey=liveExCueKey;

function liveExCuePack(slot){
  const n=liveN(slot);
  const st=liveRef(n);
  const empty={clientId:String(st.clientId||''),planId:st.planId||'',recs:[],brief:null,pack:null,lastByKey:{},histByKey:{}};
  if(!st.clientId||!st.planId)return empty;
  const fillLast=function(target){
    (st.exercises||[]).forEach(ex=>{
      const k=liveExCueKey(ex);
      if(!k||target.histByKey[k])return;
      target.histByKey[k]=liveExHistoryList(ex,st.clientId,st.planId);
      target.lastByKey[k]=liveExWorkSetsFromHist(target.histByKey[k]);
    });
    return target;
  };
  if(typeof composeClientNextSessionBrief!=='function')return fillLast(empty);
  const opts={planId:st.planId};
  if(st.currentDayIdx!=null&&st.currentDayIdx!=='')opts.dayIdx=st.currentDayIdx;
  const built=composeClientNextSessionBrief(st.clientId,opts)||{};
  return fillLast({
    clientId:built.clientId||st.clientId,
    planId:st.planId||'',
    recs:Array.isArray(built.recs)?built.recs:[],
    brief:built.brief||null,
    pack:built.pack||null,
    lastByKey:{},
    histByKey:{}
  });
}
window.liveExCuePack=liveExCuePack;

function liveExIdsConflict(a,b){
  const left=String(a||'').trim();
  const right=String(b||'').trim();
  return !!(left&&right&&left!==right);
}
window.liveExIdsConflict=liveExIdsConflict;

function liveExMatchCueRec(ex,recs){
  const list=Array.isArray(recs)?recs:[];
  const eid=String(ex&&ex.exerciseId||'').trim();
  if(eid){
    const byId=list.find(r=>r&&String(r.exerciseId||'')===eid);
    if(byId)return byId;
  }
  const key=typeof liveNormExName==='function'?liveNormExName(ex&&(ex.name||ex.plannedName)):String(ex&&ex.name||'').toLowerCase();
  if(!key)return null;
  return list.find(r=>{
    if(!r)return false;
    if(liveExIdsConflict(eid,r.exerciseId))return false;
    const rk=typeof liveNormExName==='function'?liveNormExName(r.name):String(r.name||'').toLowerCase();
    return rk===key;
  })||null;
}
window.liveExMatchCueRec=liveExMatchCueRec;

function liveExWorkSetsFromHist(hist){
  const row=hist&&hist[0];
  if(!row)return [];
  if(Array.isArray(row.workSets)&&row.workSets.length)return row.workSets;
  const sets=Array.isArray(row.sets)?row.sets:[];
  if(typeof exerciseProgressWorkSets==='function')return exerciseProgressWorkSets(sets);
  return sets.filter(s=>!s||!s.kind||s.kind==='work'||s.kind==='amrap');
}
window.liveExWorkSetsFromHist=liveExWorkSetsFromHist;

function liveExLastWorkSets(ex,clientId,planId){
  return liveExWorkSetsFromHist(liveExHistoryList(ex,clientId,planId));
}
window.liveExLastWorkSets=liveExLastWorkSets;

function liveExLastLine(sets){
  const rows=Array.isArray(sets)?sets:[];
  const bits=[];
  rows.forEach(s=>{
    if(!s)return;
    const kg=s.kg!=null&&s.kg!==''?String(s.kg):'';
    const reps=s.reps!=null&&s.reps!==''?String(s.reps):'';
    if(!kg&&!reps)return;
    let bit=(kg&&reps)?(kg+' × '+reps):(kg||(reps+' powt.'));
    if(s.rir!=null&&s.rir!=='')bit+=' @'+String(s.rir);
    bits.push(bit);
  });
  return bits.length?bits.join(' · '):'—';
}
window.liveExLastLine=liveExLastLine;

function liveExTodayKg(ex){
  const sets=Array.isArray(ex&&ex.sets)?ex.sets:[];
  const work=sets.filter(s=>s&&(!s.kind||s.kind==='work'||s.kind==='amrap'));
  const src=work.length?work:sets;
  for(let i=0;i<src.length;i++){
    const s=src[i];
    if(s&&s.kg!=null&&s.kg!=='')return s.kg;
  }
  return '';
}
window.liveExTodayKg=liveExTodayKg;

function liveExTodayLine(ex,slot){
  const todayKg=liveExTodayKg(ex);
  const plannedReps=liveExPlannedReps(ex,slot);
  const unit=typeof exLoadUnit==='function'?exLoadUnit(ex):'kg';
  const suf=typeof loadUnitSuffix==='function'?loadUnitSuffix(unit):'kg';
  const todayBits=[];
  if(todayKg!==''&&todayKg!=null)todayBits.push(String(todayKg)+(suf?(' '+suf):''));
  if(plannedReps){const r=plannedReps.trim();todayBits.push(/^\d+\s*[-–]\s*\d+$/.test(r)?('zakres '+r.replace(/\s*[-–]\s*/,'–')+' powt.'):/^\d+$/.test(r)?(r+' powt.'):plannedReps);}
  return todayBits.length?todayBits.join(' · '):'—';
}
window.liveExTodayLine=liveExTodayLine;

function livePaintTodayCue(ei,slot){
  const n=liveN(slot);
  const st=liveRef(n);
  const ex=st.exercises&&st.exercises[ei];
  if(!ex)return;
  const cardId=n===1?('live-b-ex-'+ei):('live-ex-'+ei);
  const card=typeof document!=='undefined'&&document.getElementById?document.getElementById(cardId):null;
  const v=card&&card.querySelector?card.querySelector('[data-cue="today"] .live-ex-cue-v'):null;
  if(!v)return;
  v.textContent=liveExTodayLine(ex,n);
  const row=card.querySelector('[data-cue="suggest"]'),note=row&&row.querySelector('[data-cue-note]');
  if(note){
    const text=liveExSuggestNote(liveExTodayKg(ex),row.getAttribute('data-target-kg'),row.getAttribute('data-plan-kg'),typeof loadUnitSuffix==='function'?loadUnitSuffix(typeof exLoadUnit==='function'?exLoadUnit(ex):'kg'):'kg',ex.prefillKg);
    note.textContent=text?' · '+text:'';
  }
}
window.livePaintTodayCue=livePaintTodayCue;

function liveExPlanDayExercises(slot){
  const st=liveRef(slot);
  const p=(window.PL||[]).find(x=>x&&x.id===st.planId);
  if(!p)return [];
  const day=(p.days||[])[st.currentDayIdx||0];
  const resolved=typeof fiteboResolveDayExercises==='function'?fiteboResolveDayExercises(st.clientId,p,day||{exercises:[]}):null;
  return (resolved&&resolved.length)?resolved:((day&&day.exercises)||[]);
}
window.liveExPlanDayExercises=liveExPlanDayExercises;

function liveExPlannedReps(ex,slot){
  const list=typeof liveExPlanDayExercises==='function'?liveExPlanDayExercises(slot):[];
  const eid=String(ex&&ex.exerciseId||'').trim();
  const key=typeof liveNormExName==='function'?liveNormExName(ex&&(ex.plannedName||ex.name)):String(ex&&ex.name||'').toLowerCase();
  for(let i=0;i<list.length;i++){
    const parsed=typeof parsePlanExercise==='function'?parsePlanExercise(list[i]):list[i];
    if(!parsed)continue;
    const pid=String(parsed.exerciseId||'').trim();
    if(eid&&pid&&eid===pid)return String(parsed.reps||'');
    if(liveExIdsConflict(eid,pid))continue;
    const pk=typeof liveNormExName==='function'?liveNormExName(parsed.name):String(parsed.name||'').toLowerCase();
    if(key&&pk===key)return String(parsed.reps||'');
  }
  return '';
}
window.liveExPlannedReps=liveExPlannedReps;

/** Ciężar zapisany w planie dla tego ćwiczenia (te same reguły dopasowania co liveExPlannedReps). */
function liveExPlannedKg(ex,slot){
  const list=typeof liveExPlanDayExercises==='function'?liveExPlanDayExercises(slot):[];
  const eid=String(ex&&ex.exerciseId||'').trim();
  const key=typeof liveNormExName==='function'?liveNormExName(ex&&(ex.plannedName||ex.name)):String(ex&&ex.name||'').toLowerCase();
  for(let i=0;i<list.length;i++){
    const parsed=typeof parsePlanExercise==='function'?parsePlanExercise(list[i]):list[i];
    if(!parsed)continue;
    const pid=String(parsed.exerciseId||'').trim();
    if(eid&&pid&&eid===pid)return String(parsed.kg||'');
    if(liveExIdsConflict(eid,pid))continue;
    const pk=typeof liveNormExName==='function'?liveNormExName(parsed.name):String(parsed.name||'').toLowerCase();
    if(key&&pk===key)return String(parsed.kg||'');
  }
  return '';
}
window.liveExPlannedKg=liveExPlannedKg;

/** Gdy w polu jest inny ciężar niż w sugestii — powiedz skąd: z planu czy wpisany ręcznie. */
function liveExSuggestNote(todayKg,targetKg,planKg,suf,prefillKg){
  const num=v=>{const n=parseFloat(String(v==null?'':v).replace(',','.'));return Number.isFinite(n)?n:null;};
  const today=num(todayKg),target=num(targetKg),plan=num(planKg),prefill=num(prefillKg);
  if(today==null||target==null||Math.abs(today-target)<0.001)return '';
  const s=String(Number.isInteger(today)?today:Math.round(today*100)/100).replace('.',',')+(suf?' '+suf:'');
  if(plan!=null&&Math.abs(plan-today)<0.001)return 'plan: '+s;
  if(prefill!=null&&Math.abs(prefill-today)<0.001)return 'progresja z planu: '+s;
  return 'wpisane: '+s;
}
window.liveExSuggestNote=liveExSuggestNote;

/** Stuknięcie w Sugestię rozwija/zwija „Dlaczego” (na telefonie domyślnie zwinięte). */
function liveToggleCueWhy(el){
  const box=el&&el.closest?el.closest('.live-ex-cue'):null;
  if(!box||!box.querySelector('[data-cue="why"]'))return;
  const open=!box.classList.contains('why-open');
  box.classList.toggle('why-open',open);
  el.setAttribute('aria-expanded',open?'true':'false');
}
window.liveToggleCueWhy=liveToggleCueWhy;

function liveExFormatKgDelta(n){
  if(!Number.isFinite(n)||n===0)return '';
  const a=Math.abs(n);
  const s=Number.isInteger(a)?String(a):String(Math.round(a*10)/10).replace('.',',');
  return s;
}
window.liveExFormatKgDelta=liveExFormatKgDelta;

function liveExSuggestView(rec,todayKg){
  const levers=rec&&rec.levers&&typeof rec.levers==='object'?rec.levers:{};
  const load=levers.load;
  const lastKg=rec&&rec.facts&&Number.isFinite(rec.facts.lastKg)?rec.facts.lastKg:null;
  const suggestKg=rec&&Number.isFinite(rec.suggestKg)?rec.suggestKg
    :(rec&&rec.facts&&Number.isFinite(rec.facts.suggestKg)?rec.facts.suggestKg:null);
  const delta=(lastKg!=null&&suggestKg!=null)?suggestKg-lastKg:null;
  void todayKg;
  const kgBit=d=>{
    const s=liveExFormatKgDelta(d);
    return s?(' '+s+' KG'):'';
  };
  if(rec&&rec.action==='KONSULTACJA')return{kind:'consult',label:'! KONSULTACJA'};
  if(!rec||load==='none'||rec.action==='ZA MAŁO DANYCH'){
    return{kind:'none',label:'ZA MAŁO DANYCH'};
  }
  if(load==='up'){
    return{kind:'up',label:'↑ DODAJ'+(delta>0?kgBit(delta):' CIĘŻAR')};
  }
  if(load==='down'||load==='deload'){
    return{kind:'down',label:'↓ ZMNIEJSZ'+(delta<0?kgBit(delta):'')};
  }
  return{kind:'hold',label:'= UTRZYMAJ'};
}
window.liveExSuggestView=liveExSuggestView;

/** Konkret do Sugestii: na jakim ciężarze i dlaczego — trener nie zgaduje, skąd liczba. Nie zmienia decyzji 7B. */
function liveExSuggestDetail(rec,ex){
  const unit=typeof exLoadUnit==='function'?exLoadUnit(ex):'kg';
  const suf=typeof loadUnitSuffix==='function'?loadUnitSuffix(unit):'kg';
  const fmt=v=>{const s=Number.isInteger(v)?String(v):String(Math.round(v*100)/100).replace('.',',');return s+(suf?' '+suf:'');};
  const f=rec&&rec.facts||{};
  const lastKg=Number.isFinite(f.lastKg)?f.lastKg:null;
  const levers=rec&&rec.levers||{};
  const step=typeof progressLoadStep==='function'?progressLoadStep(ex):2.5;
  const rir=f.rirKnown&&Number.isFinite(f.lastRir)?' przy RIR '+f.lastRir:'';
  const reps=Number.isFinite(f.lastReps)?f.lastReps+' powt.':'';
  // Progress Strength AI: bezpieczniki i reguły trenera mają własne, krótkie uzasadnienie.
  if(rec&&f.strengthGate){
    const at0=lastKg!=null?fmt(lastKg):'';
    if(rec.action==='KONSULTACJA')return{detail:at0?'zostań przy '+at0:'',why:f.strengthWhy||''};
    if(levers.reps==='up')return{detail:(at0?at0+' · ':'')+'spróbuj dodać powtórzenie',why:f.strengthWhy||''};
    return{detail:at0,why:f.strengthWhy||''};
  }
  if(!rec||levers.load==='none'||rec.action==='ZA MAŁO DANYCH')
    return{detail:'',why:'potrzebne min. 2 porównywalne treningi tego ćwiczenia w tym planie'};
  if(levers.load==='up'){
    // Ten sam krok i zaokrąglenie do talerzy co autouzupełnienie serii — jedna liczba w obu miejscach.
    const viaStep=lastKg!=null&&typeof addLoadStep==='function'?parseFloat(addLoadStep(lastKg,step,unit)):NaN;
    const next=lastKg!=null?(Number.isFinite(viaStep)?viaStep:lastKg+step):null;
    return{nextKg:next,detail:next!=null?'→ '+fmt(next):'',why:reps?'ostatnio górny zakres ('+reps+')'+rir+' na wszystkich seriach':'górny zakres osiągnięty z zapasem'};
  }
  if(levers.load==='deload')return{detail:lastKg!=null?'lżej niż '+fmt(lastKg):'',why:'kilka treningów bez postępu przy RIR 0–1 — czas na lżejszy trening'};
  if(levers.load==='down'){
    const next=lastKg!=null&&lastKg-step>0?lastKg-step:null;
    return{nextKg:next,detail:next!=null?'→ '+fmt(next):'',why:'powtórzenia spadają przy tym samym ciężarze'+rir};
  }
  const at=lastKg!=null?fmt(lastKg):'';
  if(levers.reps==='up')return{detail:(at?at+' · ':'')+'spróbuj dodać powtórzenie',why:rir?'zapas'+rir.replace(' przy','')+' — najpierw powtórzenia, potem ciężar':'najpierw powtórzenia, potem ciężar'};
  const whyMap={D4:'ciężar już zszedł — utrwal go',D6:'słabszy wynik — nie tnę ciężaru po jednym treningu',D7:'jeden słabszy dzień — bez zmian',D8:'RIR 0 po podniesieniu ciężaru — najpierw go utrwal',
    D9:'zmieniła się liczba serii — porównuję dalej',D10:'blisko limitu — nie dokładam',D11:'ciężar świeżo podniesiony — najpierw go utrwal',D12:'ciężar świeżo obniżony — najpierw go utrwal',
    D14:'brak górnej granicy powtórzeń w planie',D17:'brak przesłanki do zmiany',D18:'za mało pewnych danych — obserwuj',D2:'brak RIR albo niejednoznaczne dane — obserwuj'};
  const reason=String(rec.reasons&&rec.reasons[0]||'');
  const gate=Object.keys(whyMap).find(g=>liveExReasonGate(reason)===g);
  return{detail:at,why:gate?whyMap[gate]:''};
}
window.liveExSuggestDetail=liveExSuggestDetail;
/** Mapuje tekst powodu rekomendacji na bramkę (D2–D18) po charakterystycznym fragmencie. */
function liveExReasonGate(reason){
  const r=String(reason||'');
  const keys=[['D2','niska pewność'],['D4','już zszedł z kg'],['D6','sam nie każe tnąć'],['D7','słabszy trening'],['D8','(grind)'],
    ['D9','liczba serii już się zmieniła'],['D10','nearLimit bez pełnego'],['D11','ostatnio poszedł ciężar'],['D12','ostatnio spadł ciężar'],
    ['D14','brak zadanego stropu'],['D17','brak przesłanki do zmiany'],['D18','brak jednoznacznej przesłanki']];
  for(const [g,k] of keys)if(r.indexOf(k)>=0)return g;
  return '';
}

function liveExLastSummary(sets){
  const rows=Array.isArray(sets)?sets.filter(s=>s&&((s.kg!=null&&s.kg!=='')||(s.reps!=null&&s.reps!==''))):[];
  if(!rows.length)return '';
  const n=rows.length;
  const last=rows[rows.length-1]||rows[0];
  const kg=last.kg!=null&&last.kg!==''?String(last.kg):'';
  const reps=last.reps!=null&&last.reps!==''?String(last.reps):'';
  const bits=[];
  if(n&&reps)bits.push(n+' × '+reps);
  else if(n)bits.push(n+' serii');
  if(kg)bits.push(kg+' kg');
  return bits.join(' · ');
}
window.liveExLastSummary=liveExLastSummary;

function liveExCueSessionHtml(cue){
  void cue;
  return '';
}
window.liveExCueSessionHtml=liveExCueSessionHtml;

function liveExCueStripHtml(ex,slot,cue){
  const n=liveN(slot);
  const st=liveRef(n);
  const rec=liveExMatchCueRec(ex,cue&&cue.recs);
  const k=liveExCueKey(ex);
  const lastSets=(cue&&cue.lastByKey&&k&&Array.isArray(cue.lastByKey[k]))
    ?cue.lastByKey[k]
    :liveExLastWorkSets(ex,st.clientId,st.planId);
  const unit=typeof exLoadUnit==='function'?exLoadUnit(ex):'kg';
  const suffix=typeof loadUnitSuffix==='function'?loadUnitSuffix(unit):'kg';
  const lastLine=lastSets.map(s=>{
    const load=s.kg!=null&&s.kg!==''?String(s.kg)+(suffix?' '+suffix:''):'';
    const reps=s.reps!=null&&s.reps!==''?String(s.reps):'';
    return [load,reps].filter(Boolean).join(' × ')+(s.rir!=null&&s.rir!==''?' · RIR '+s.rir:'');
  }).join(' / ');
  const todayKg=liveExTodayKg(ex);
  const todayLine=liveExTodayLine(ex,n);
  const detail=liveExSuggestDetail(rec,ex);
  const kgUnit=(typeof loadUnitSuffix==='function'?loadUnitSuffix(typeof exLoadUnit==='function'?exLoadUnit(ex):'kg'):'kg')==='kg';
  const suggest=liveExSuggestView(rec&&kgUnit&&detail.nextKg!=null&&!Number.isFinite(rec.suggestKg)?Object.assign({},rec,{suggestKg:detail.nextKg}):rec,todayKg);
  const esc=typeof escHtml==='function'?escHtml:s=>String(s==null?'':s);
  const facts=rec&&rec.facts||{};
  const targetKg=detail.nextKg!=null?detail.nextKg:(rec&&rec.levers&&rec.levers.load==='hold'&&Number.isFinite(facts.lastKg)?facts.lastKg:'');
  const planKg=liveExPlannedKg(ex,n);
  const note=liveExSuggestNote(todayKg,targetKg,planKg,suffix,ex&&ex.prefillKg);
  return `<div class="live-ex-cue" data-live-cue="1" onclick="event.stopPropagation()">
    <span class="live-ex-cue-row" data-cue="last"><span class="live-ex-cue-k">Ostatnio:</span> <span class="live-ex-cue-v">${lastSets.length?esc(lastLine):'Brak historii w tym planie'}</span></span>
    <span class="live-ex-cue-row" data-cue="today"><span class="live-ex-cue-k">Dzisiaj:</span> <span class="live-ex-cue-v">${esc(todayLine)}</span></span>
    <span class="live-ex-cue-row live-suggestion" data-cue="suggest" data-suggest="${esc(suggest.kind)}" data-target-kg="${esc(targetKg)}" data-plan-kg="${esc(planKg)}"${detail.why?' title="Dlaczego: '+esc(detail.why)+'" role="button" tabindex="0" aria-expanded="false" onclick="liveToggleCueWhy(this)" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();liveToggleCueWhy(this)}"':''}><span class="live-ex-cue-k">Sugestia:</span><span class="live-ex-cue-v">${esc(suggest.label)}${detail.detail?' <span class="live-ex-cue-detail">'+esc(detail.detail)+'</span>':''}<span class="live-ex-cue-note" data-cue-note>${note?' · '+esc(note):''}</span>${detail.why&&suggest.kind!=='none'?'<span class="live-ex-cue-more" aria-hidden="true"> ⓘ</span>':''}</span></span>
    ${detail.why?'<span class="live-ex-cue-row live-ex-cue-why" data-cue="why"><span class="live-ex-cue-v">Dlaczego: '+esc(detail.why)+'</span></span>':''}
  </div>`;
}
window.liveExCueStripHtml=liveExCueStripHtml;

/** Konflikt ćwiczenia z ograniczeniem klienta (np. bark) albo null. */
function liveExLimitConflict(ex,clientId){
  if(!clientId||typeof cpClientLimitConflicts!=='function')return null;
  const client=(window.CL||[]).find(x=>x&&x.id===clientId);
  return client?cpClientLimitConflicts(client,[ex&&ex.name])[0]||null:null;
}
window.liveExLimitConflict=liveExLimitConflict;

/** Ostrzeżenie o ograniczeniu stoi w nagłówku karty: bezpieczeństwo nie może
 *  czekać w menu „⋯”, więc widać je od razu, także na zwiniętej karcie. */
function liveExLimitHtml(ex,clientId){
  const limit=liveExLimitConflict(ex,clientId);
  if(!limit)return '';
  const esc=typeof escHtml==='function'?escHtml:s=>String(s==null?'':s);
  return '<div class="live-ex-limit" data-cue="limit" role="note">⚠ Ograniczenie ('+esc(limit.area)+'): „'+esc(limit.note)+'” — rozważ zamiennik</div>';
}
window.liveExLimitHtml=liveExLimitHtml;

function liveExHistoryList(ex,clientId,planId){
  if(!clientId||!planId)return [];
  if(!(ex&&(ex.name||ex.plannedName||ex.exerciseId)))return [];
  if(typeof exerciseLoadHistory!=='function')return [];
  return exerciseLoadHistory(clientId,ex.name||ex.plannedName,ex.alts,{
    limit:8,
    exerciseId:ex.exerciseId||'',
    planId:planId
  })||[];
}
window.liveExHistoryList=liveExHistoryList;

function liveExDisplayName(ex){
  const full=String(ex&&ex.name||'');
  const priority=/(?:^|\s)PRIORYTET(?=\s|$)/i.test(full);
  const clean=full.replace(/(?:^|\s)PRIORYTET(?=\s|$)/ig,'').trim();
  // Only a separated em dash denotes descriptive text; keep hyphenated names intact.
  const parts=clean.split(/\s+—\s+/);
  return{title:parts[0]||full,description:parts.slice(1).join(' — '),priority};
}
window.liveExDisplayName=liveExDisplayName;

/* Podgląd „Ostatnie treningi” pod nazwą ćwiczenia: 5 ostatnich treningów klienta z tym ćwiczeniem
   (najpierw z bieżącego planu, potem z innych planów), jeden wiersz na trening. */
const LIVE_HIST_POP_N=5;
const _liveHistPopCache=new Map();
const _liveHistIds=new Map();
function liveExPopupHistory(ex,clientId,planHist){
  const base=Array.isArray(planHist)?planHist:[];
  const nm=ex&&(ex.name||ex.plannedName)||'';
  if(!clientId||!(nm||(ex&&ex.exerciseId))||typeof exerciseLoadHistory!=='function')return base.slice(0,LIVE_HIST_POP_N);
  const se=window.SE||[];
  const key=clientId+'|'+nm+'|'+(ex.exerciseId||'')+'|'+se.length+'|'+base.length+'|'+((se[se.length-1]||{}).id||'');
  if(_liveHistPopCache.has(key))return _liveHistPopCache.get(key);
  const any=exerciseLoadHistory(clientId,nm,ex.alts,{limit:LIVE_HIST_POP_N,exerciseId:ex.exerciseId||'',includeEasy:true})||[];
  const seen=new Set(),out=[];
  base.concat(any)
    .sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||String(b.createdAt||'').localeCompare(String(a.createdAt||'')))
    .forEach(h=>{const k=(h.sessionId||'')+'|'+(h.date||'')+'|'+(h.name||'');if(seen.has(k))return;seen.add(k);out.push(h);});
  const res=out.slice(0,LIVE_HIST_POP_N);
  if(_liveHistPopCache.size>300)_liveHistPopCache.clear();
  _liveHistPopCache.set(key,res);
  return res;
}
window.liveExPopupHistory=liveExPopupHistory;

function liveExHistCompactHtml(history){
  const esc=typeof escHtml==='function'?escHtml:s=>String(s==null?'':s);
  const num=v=>{const x=parseFloat(String(v==null?'':v).replace(',','.'));return Number.isFinite(x)?x:null;};
  const fmt=x=>typeof fmtHistNum==='function'?fmtHistNum(x):String(Math.round(x*100)/100);
  const rows=(history||[]).map(h=>{
    const unit=h.loadUnit||'kg';
    const sets=(Array.isArray(h.workSets)&&h.workSets.length?h.workSets:(h.sets||[])).filter(s=>s&&(s.reps!=null&&s.reps!==''||s.kg!=null&&s.kg!==''));
    const top=sets.reduce((m,s)=>{const k=num(s.kg);return k!=null&&(m==null||k>m)?k:m;},null);
    const txt=sets.map(s=>{
      const k=num(s.kg),r=s.reps!=null&&s.reps!==''?String(s.reps):'';
      if(unit!=='kg'&&k!=null)return fmt(k)+' '+(unit==='sec'?'s':unit)+(r?' × '+r:'');
      return k!=null&&k!==0?fmt(k)+' × '+(r||'—'):(r?r+' powt.':'—');
    }).join(' · ');
    const d=String(h.date||'').slice(0,10).split('-');
    const date=d.length===3?d[2]+'.'+d[1]+'.'+d[0].slice(2):String(h.date||'');
    const vol=h.workVolume!=null&&h.workVolume>0?fmt(h.workVolume)+' kg':'—';
    return {date,txt:txt||'—',top,vol,n:sets.length};
  });
  return `<table class="live-hist-mini">
    <thead><tr><th>Data</th><th>Serie robocze</th><th>Obj.</th></tr></thead>
    <tbody>${rows.map((r,i)=>{
      const prev=rows[i+1];
      let tr='';
      if(prev&&r.top!=null&&prev.top!=null&&r.top!==prev.top){const d=r.top-prev.top;tr=`<span class="live-hist-trend ${d>0?'is-up':'is-down'}" title="Najcięższa seria względem poprzedniego treningu">${d>0?'▲ +':'▼ '}${esc(fmt(d))}</span>`;}
      return `<tr${i===0?' class="is-last"':''}><td class="live-hist-date">${esc(r.date)}${i===0?'<span>ostatnio</span>':''}</td><td class="live-hist-sets">${esc(r.txt)}${tr}</td><td class="live-hist-vol">${esc(r.vol)}</td></tr>`;
    }).join('')}</tbody>
  </table>`;
}
window.liveExHistCompactHtml=liveExHistCompactHtml;

function liveExTitleHtml(ex,lastChip,history,clientId){
  const needsName=!String(ex&&ex.name||'').trim()||ex.name==='Nowe ćwiczenie';
  if(needsName)return '<div class="live-ex-title is-empty">Wybierz ćwiczenie</div>';
  const display=liveExDisplayName(ex);
  const nameInner=`${ex.ssLabel?`<span class="cw-ss-badge">${escHtml(ex.ssLabel)}</span>`:''}${escHtml(display.title)}${display.priority?'<span class="live-priority-badge">Priorytet</span>':''}`;
  // Skrót (Ostatnio / Sugestia) jest w menu „⋯ → Historia i progres”. Pełna tabela
  // poprzednich treningów zostaje pod nazwą: podgląd po najechaniu, klik otwiera całość.
  const pop=typeof liveExPopupHistory==='function'?liveExPopupHistory(ex,clientId,history):(history||[]).slice(0,5);
  let histId=(String(lastChip||'').match(/data-ex-hist="([^"]+)"/)||[])[1]||'';
  if(!pop.length||(!histId&&!clientId)){
    return `<div class="live-ex-title">${nameInner}</div>`;
  }
  // Pełna historia po kliknięciu obejmuje wszystkie plany klienta (jak podgląd), nie tylko bieżący.
  if(clientId&&typeof _exHistCache==='object'&&typeof _liveHistIds!=='undefined'){
    const hk=clientId+'|'+(ex.name||ex.plannedName||'')+'|'+(ex.exerciseId||'');
    histId=_liveHistIds.get(hk)||('lh'+(++_exHistSeq));
    _liveHistIds.set(hk,histId);
    _exHistCache[histId]={name:ex.name||ex.plannedName||'',history:null,clientId,aliases:ex.alts,exerciseId:ex.exerciseId||''};
  }
  return `<div class="live-ex-title-wrap">
    <button type="button" class="live-ex-title has-hist" data-ex-hist="${histId}" onclick="event.stopPropagation();openExerciseHistory('${histId}')" title="Historia z poprzednich treningów" aria-haspopup="dialog">${nameInner}</button>
    <div class="live-ex-hist-pop" role="tooltip">
      <div class="live-ex-hist-pop-hd">Ostatnie treningi (${pop.length})</div>
      ${typeof liveExHistCompactHtml==='function'?liveExHistCompactHtml(pop):(typeof exerciseHistoryModalBodyHtml==='function'?exerciseHistoryModalBodyHtml(pop):'')}
      <div class="live-ex-hist-pop-ft">Kliknij nazwę — pełna historia</div>
    </div>
  </div>`;
}
window.liveExTitleHtml=liveExTitleHtml;

function livePolishCoachNote(s){
  let t=String(s||'');
  t=t.replace(/stretch-mediated(?:\s+hypertrophy)?/gi,'akcent na rozciągnięcie mięśnia');
  t=t.replace(/\blengthened\b/gi,'w rozciągnięciu');
  t=t.replace(/\beccentric\b/gi,'ekscentryka');
  t=t.replace(/\bconcentric\b/gi,'koncentryka');
  t=t.replace(/\bpeak contraction\b/gi,'szczytowe spięcie');
  t=t.replace(/\bmind-muscle(?:\s+connection)?\b/gi,'czucie mięśnia');
  t=t.replace(/\bRPE\s*(\d+(?:[.,]\d+)?)/gi,(_,n)=>{
    const v=10-parseFloat(String(n).replace(',','.'));
    return Number.isFinite(v)?'RIR '+(Math.round(v*2)/2):_;
  });
  return t;
}
window.livePolishCoachNote=livePolishCoachNote;

function liveExTargetLine(ex,slot){
  const sets=(ex&&ex.sets||[]).length;
  const reps=(typeof liveExPlannedReps==='function'?liveExPlannedReps(ex,slot):'')||(ex&&ex.sets&&ex.sets[0]&&ex.sets[0].reps)||(ex&&ex.reps)||'';
  const kg=typeof liveExTodayKg==='function'?liveExTodayKg(ex):'';
  const rir=typeof plannedRir==='function'?plannedRir(ex):(ex&&ex.rir)||'';
  const tempo=String(ex&&ex.tempo||'').trim();
  const h=typeof exerciseCoachHints==='function'?exerciseCoachHints(ex):{};
  const rest=h&&h.restLabel?h.restLabel:'';
  const bits=[];
  bits.push(sets+' × '+(reps||'?'));
  if(kg!==''&&kg!=null)bits.push(String(kg)+' kg');
  else if(ex&&ex.kg)bits.push(String(ex.kg)+' kg');
  if(rir)bits.push('RIR '+rir);
  if(tempo)bits.push(tempo);
  if(rest)bits.push('przerwa '+rest);
  return bits.join(' · ');
}
window.liveExTargetLine=liveExTargetLine;

/** Jedna, łatwa do zastosowania wskazówka zamiast pełnej notatki biomechanicznej. */
function liveShortCoachCue(note){
  let text=String(note||'').replace(/^\s*PRIORYTET\s*:?\s*[^—–-]{0,48}\s*[—–-]\s*/i,'').trim();
  text=text.split(/[;•\n]/)[0].trim();
  if(text.length>96){
    const cut=text.slice(0,93).replace(/\s+\S*$/,'').trim();
    text=(cut||text.slice(0,93)).trim()+'…';
  }
  return text||'Utrzymaj spokojną, powtarzalną technikę.';
}
window.liveShortCoachCue=liveShortCoachCue;

/** Najważniejsze dane ćwiczenia w widoku Live. Szczegóły progresu pozostają niżej, aby nie zasłaniały zapisu serii. */
function liveExFocusInfoHtml(ex,slot,display){
  const lib=typeof libExerciseByName==='function'?libExerciseByName(ex&&ex.name):null;
  const cat=String((lib&&lib.cat)||(ex&&ex.cat)||'').trim();
  const muscle=String((lib&&lib.muscle)||(ex&&ex.muscle)||'').trim();
  const sets=Array.isArray(ex&&ex.sets)?ex.sets.length:0;
  const reps=(typeof liveExPlannedReps==='function'?liveExPlannedReps(ex,slot):'')||(ex&&ex.reps)||'';
  const kg=typeof liveExTodayKg==='function'?liveExTodayKg(ex):'';
  const rir=typeof plannedRir==='function'?plannedRir(ex):(ex&&ex.rir);
  const hints=typeof exerciseCoachHints==='function'?exerciseCoachHints(ex):{};
  const restSec=Number(ex&&ex.restSec)||Number(hints&&hints.restSec)||0;
  const restOptions=[30,45,60,75,90,120,180];
  if(restSec>0&&!restOptions.includes(restSec))restOptions.push(restSec);
  restOptions.sort((a,b)=>a-b);
  const meta=[];
  if(sets)meta.push(['Serie',sets]);
  if(reps)meta.push(['Powtórzenia',reps]);
  if(kg!==''&&kg!=null)meta.push(['Ciężar',String(kg)+' kg']);
  if(rir!==''&&rir!=null)meta.push(['Cel RIR',rir]);
  if(hints&&hints.restLabel)meta.push(['Przerwa',hints.restLabel]);
  const why=String((display&&display.description)||muscle||'').trim();
  const label=(display&&display.priority)?'PRIORYTET':(cat?'PARTIA':'PLAN ĆWICZENIA');
  const labelValue=cat||'Ćwiczenie z planu';
  return `<section class="live-focus-info" aria-label="Plan ćwiczenia">
    <div class="live-focus-label"><span>${escHtml(label)}</span><strong>${escHtml(labelValue)}</strong></div>
    ${meta.length?`<div class="live-focus-metrics">${meta.map(x=>`<div><span>${escHtml(x[0])}</span><strong>${escHtml(x[1])}</strong></div>`).join('')}</div>`:''}
    ${why?`<div class="live-focus-why"><strong>${display&&display.description?'Dlaczego to ćwiczenie?':'Cel ćwiczenia'}</strong><span>${escHtml(why)}</span></div>`:''}
    <div class="live-rest-choice" aria-label="Ustawienie przerwy po serii">
      <div class="live-rest-choice-label"><span>PRZERWA PO SERII</span><strong>${restSec?restSec+' s':'Wybierz czas'}</strong></div>
      <div class="live-rest-choice-controls">
        <select aria-label="Wybierz długość przerwy po serii" onchange="liveSetFocusRest(this.value${liveSlotArg(slot)})">
          ${restOptions.map(sec=>`<option value="${sec}"${sec===restSec?' selected':''}>${sec} s</option>`).join('')}
        </select>
        <label class="live-rest-custom-inline">Własna <input type="number" min="5" max="600" step="5" inputmode="numeric" value="${restSec||''}" placeholder="sek." aria-label="Własna długość przerwy w sekundach" onchange="liveSetFocusRest(this.value${liveSlotArg(slot)})"><span>s</span></label>
      </div>
    </div>
  </section>`;
}
window.liveExFocusInfoHtml=liveExFocusInfoHtml;

function liveExCard(ex,i,slot,cue,progress){
  const n=liveN(slot);
  const st=liveRef(n);
  const sl=liveSlotArg(n);
  const unit=typeof exLoadUnit==='function'?exLoadUnit(ex):'kg';
  const suf=typeof loadUnitSuffix==='function'?loadUnitSuffix(unit):'kg';
  const loadPh=typeof loadUnitPlaceholder==='function'?loadUnitPlaceholder(unit):'kg';
  const loadLbl=({kg:'kg',sec:'sekundy',min:'minuty',m:'metry'})[unit]||suf||'Obciążenie';
  const setsDone=ex.sets.filter(s=>s.done).length;
  const cueKey=typeof liveExCueKey==='function'?liveExCueKey(ex):'';
  const histList=(cue&&cue.histByKey&&cueKey&&Array.isArray(cue.histByKey[cueKey]))
    ?cue.histByKey[cueKey]
    :(typeof liveExHistoryList==='function'?liveExHistoryList(ex,st.clientId,st.planId):[]);
  const histEx=Object.assign({},ex,{lastHistory:histList,lastSets:[]});
  const lastChip=histList.length&&typeof lastSetsBlockHtml==='function'?lastSetsBlockHtml(histEx,{clientId:st.clientId,aliases:ex.alts}):'';
  const pr=typeof exercisePR==='function'&&(typeof isWeightLoadUnit!=='function'||isWeightLoadUnit(unit))?exercisePR(st.clientId,ex.name):null;
  void pr;
  const cardId=n===1?('live-b-ex-'+i):('live-ex-'+i);
  const needsName=!String(ex.name||'').trim()||ex.name==='Nowe ćwiczenie';
  const showBody=!ex.collapsed||needsName;
  const prevSets=(cue&&cue.lastByKey&&cueKey&&Array.isArray(cue.lastByKey[cueKey]))
    ?cue.lastByKey[cueKey]
    :(typeof liveExLastWorkSets==='function'?liveExLastWorkSets(ex,st.clientId,st.planId):[]);
  const lastSum=typeof liveExLastSummary==='function'?liveExLastSummary(prevSets):'';
  const thumb=typeof exThumbUrl==='function'?exThumbUrl(ex):'';
  const noteRaw=typeof exerciseTodoNote==='function'?exerciseTodoNote(ex):(ex.note||ex.libTip||'');
  const note=noteRaw?livePolishCoachNote(noteRaw):'';
  const target=typeof liveExTargetLine==='function'?liveExTargetLine(ex,n):'';
  const plannedReps=liveExPlannedReps(ex,n)||ex.reps||'';
  const display=liveExDisplayName(ex);
  const coachHints=typeof exerciseCoachHints==='function'?exerciseCoachHints(ex):{};
  const restLabel=coachHints.restLabel||(ex.restSec?ex.restSec+' s':'');
  const targetRir=typeof plannedRir==='function'?plannedRir(ex):(ex.rir??'');
  const isCurrent=st.sessionActive&&!ex.done&&i===st.exercises.findIndex(e=>!e.done);
  const currentSet=isCurrent?ex.sets.findIndex(s=>!s.done):-1;
  // W trakcie sesji podkreślamy wyłącznie aktualne ćwiczenie. Przed startem
  // karty są równorzędnym, krótkim przeglądem planu.
  const isFocus=st.sessionActive&&isCurrent;
  const swapOpen=!!(ex.swapOpen||ex.altsExpanded||ex.altSearchOpen);
  const media=typeof resolveCoachMedia==='function'?Object.assign({name:ex.name},resolveCoachMedia(ex)):ex;
  const hasTechniqueMedia=!!(media&&(media.gif||media.video||media.videoEmbed));
  // Film jest pomocą na żądanie: nie zasłania serii ani nie pokazuje pustego
  // pola, gdy trener nie dodał materiału techniki.
  const mediaOpen=!needsName&&hasTechniqueMedia&&!!ex.showVideo;
  // Jeden film naraz: gdy trener dodał własny film z odtwarzaczem (YouTube albo plik),
  // nie odtwarzamy obok animacji/MP4 techniki z biblioteki.
  const trainerPlayer=!!(media&&media.video&&(media.videoEmbed||media.isFile));
  const mediaHtml=hasTechniqueMedia&&typeof coachMediaHtml==='function'
    ?coachMediaHtml(media,{showVideo:true,caption:false,showGif:!trainerPlayer,showNote:false})
    :`<div class="live-ex-media-empty"><strong>Brak filmu techniki</strong><span>Dodaj film lub GIF w Bibliotece ćwiczeń.</span></div>`;
  return `<div class="live-ex-card${ex.ss?' ss':''}${ex.done?' done':st.sessionActive&&!ex.done&&i===st.exercises.findIndex(e=>!e.done)?' active':''}${isFocus?' is-focus':''}${showBody?'':' is-collapsed'}" id="${cardId}">
    <div class="live-ex-head" onclick="liveToggleCollapse(${i}${sl})" onpointerdown="liveSwipeStart(event,${i}${sl})" onpointerup="liveSwipeEnd(event,${i}${sl})" onpointercancel="liveSwipeCancel(${i}${sl})">
      ${thumb&&hasTechniqueMedia?`<button type="button" class="live-ex-thumb live-ex-technique-thumb" onclick="event.stopPropagation();liveToggleExVideo(${i}${sl})" title="${ex.showVideo?'Ukryj':'Pokaż'} technikę" aria-label="${ex.showVideo?'Ukryj':'Pokaż'} technikę dla: ${escHtml(ex.name)}" aria-pressed="${ex.showVideo?'true':'false'}"><img src="${escHtml(thumb)}" alt="" onerror="this.onerror=null;this.closest('.live-ex-thumb').classList.add('is-unavailable');this.remove();"></button>`:thumb?`<div class="live-ex-thumb"><img src="${escHtml(thumb)}" alt="" onerror="this.onerror=null;this.closest('.live-ex-thumb').classList.add('is-unavailable');this.remove();"></div>`:`<div class="live-ex-thumb live-ex-thumb-empty">${ex.done?'✓':i+1}</div>`}
      <div class="live-ex-head-main">
        <div class="live-ex-num">${ex.done?'✓':i+1}</div>
        ${liveExTitleHtml(ex,lastChip,histList,st.clientId)}
        ${needsName||typeof liveExLimitHtml!=='function'?'':liveExLimitHtml(ex,st.clientId)}
        <div class="live-ex-collapsed-meta"><strong>${ex.sets.length} ${ex.sets.length===1?'seria':ex.sets.length<5?'serie':'serii'}${plannedReps?' × '+escHtml(plannedReps)+' powt.':''}${restLabel?' · przerwa '+escHtml(restLabel):''}</strong>${isCurrent&&progress?`<span class="live-session-progress">Trening ${progress.doneCnt}/${progress.total} · ${progress.setsDone} serii</span>`:`<span>Wykonano ${setsDone}/${ex.sets.length}</span>`}${!showBody&&note?`<span class="live-ex-todo-snip">Do zrobienia: ${escHtml(note)}</span>`:''}</div>
      </div>
      <div class="live-ex-head-actions" onclick="event.stopPropagation()">
        <button type="button" class="live-expand-btn" onclick="liveToggleCollapse(${i}${sl})" aria-expanded="${showBody}" aria-label="${showBody?'Zwiń':'Rozwiń'} serie: ${escHtml(ex.name)}"><span aria-hidden="true">${showBody?'▴':'▾'}</span></button>
        <details class="live-ex-actions-menu"><summary aria-label="Opcje ćwiczenia">⋯</summary><div class="live-ex-actions-popover">
        ${needsName?'':`<button type="button" class="btn btn-ghost btn-sm" onclick="liveToggleExPanel(${i},'history'${sl})" aria-pressed="${ex.detailPanel==='history'}">Historia i progres</button>
        <button type="button" class="btn btn-ghost btn-sm" onclick="liveToggleExPanel(${i},'coach'${sl})" aria-pressed="${ex.detailPanel==='coach'}">Notatka trenera</button>
        <button type="button" class="btn btn-ghost btn-sm" onclick="liveToggleExPanel(${i},'settings'${sl})" aria-pressed="${ex.detailPanel==='settings'}">Ustawienia ćwiczenia</button>
        <div class="live-ex-actions-separator" role="separator"></div>`}
        ${needsName?'':`<button type="button" class="btn btn-ghost btn-sm live-swap-open" onclick="liveToggleSwap(${i}${sl})">Zamień</button>`}
        ${!ex.done?`<button type="button" class="live-skip-btn" onclick="liveSkipEx(${i}${sl})">Pomiń</button>`:''}
        </div></details>
      </div>
    </div>
    ${showBody?`
    ${!needsName&&ex.detailPanel?`<section class="live-ex-context" aria-label="${ex.detailPanel==='history'?'Historia i progres ćwiczenia':ex.detailPanel==='coach'?'Notatka trenera':'Ustawienia ćwiczenia'}">
      <div class="live-ex-context-head"><strong>${ex.detailPanel==='history'?'Historia i progres':ex.detailPanel==='coach'?'Notatka trenera':'Ustawienia ćwiczenia'}</strong><button type="button" onclick="liveToggleExPanel(${i},'${ex.detailPanel}'${sl})" aria-label="Zamknij panel szczegółów">×</button></div>
      ${ex.detailPanel==='history'?`<div class="live-ex-context-body">${typeof liveExCueStripHtml==='function'?liveExCueStripHtml(ex,n,cue):''}</div>`:''}
      ${ex.detailPanel==='coach'?`<div class="live-ex-context-body"><label class="live-ex-todo-lbl" for="live-ex-cue-${n}-${i}">Wskazówka dla trenera</label><textarea id="live-ex-cue-${n}-${i}" class="live-ex-todo-input live-ex-note" rows="2" placeholder="Np. ustawienie maszyny lub ważna wskazówka techniczna" oninput="liveSetExTodo(${i},this.value${sl})">${escHtml(note)}</textarea></div>`:''}
      ${ex.detailPanel==='settings'?`<div class="live-ex-context-body">${liveExFocusInfoHtml(ex,n,display)}</div>`:''}
    </section>`:''}
    ${needsName||(!target&&!display.description)||isFocus?'':`<details class="live-ex-details"><summary>Wskazówki i parametry</summary>${display.description?`<div class="live-ex-description">${escHtml(display.description)}</div>`:''}<div class="live-ex-target">${escHtml(target)}</div></details>`}
    <div class="live-ex-body">
      ${mediaOpen?'<span class="live-media-watch-label" aria-hidden="true">▶ Technika ćwiczenia</span>':''}
      ${mediaOpen?`<div class="live-ex-media live-ex-zoom" onclick="event.stopPropagation()"><button type="button" class="live-media-size" aria-pressed="false" onclick="liveToggleMediaSize(this)">Powiększ</button>${mediaHtml}</div>`:''}
      <div class="live-ex-log" onclick="event.stopPropagation()">
      ${needsName?`<div class="live-ex-name-box" onclick="event.stopPropagation()">
        <div class="live-alts-lbl">Nazwa ćwiczenia</div>
        <div class="live-alts-add">
          <input type="text" class="form-input live-ex-name-search ex-ac-input" id="live-ex-name-${n}-${i}" data-live-name-ei="${i}" data-live-slot="${n}" placeholder="Szukaj w bibliotece albo wpisz nazwę…" autocomplete="off" spellcheck="false">
          <button type="button" class="btn btn-primary btn-sm" onclick="liveConfirmExName(${i}${sl})">Wybierz</button>
        </div>
      </div>`:''}
      ${needsName||!swapOpen?'':liveAltsHtml(ex,i,n)}
      <div class="live-set-grid live-set-head">
        <span>Seria</span><span style="text-align:center;">${loadLbl}</span><span style="text-align:center;">Powtórzenia</span><span style="text-align:center;" title="Wpisz rzeczywiste powtórzenia w zapasie po serii">RIR${targetRir!==''?`<small class="live-rir-target">Cel RIR ${escHtml(targetRir)}</small>`:''}</span><span></span>
      </div>
      ${ex.sets.map((s,si)=>{
        const menuOpen=!!s.menuOpen;
        return `<div class="live-set-row${s.done?' is-done':''}${si===currentSet?' is-current':''}"${si===currentSet?' aria-current="step"':''}>
        <div class="live-set-label" onpointerdown="liveSetHoldStart(event,${i},${si}${sl})" onpointerup="liveSetHoldEnd(event)" onpointerleave="liveSetHoldEnd(event)">
          <span class="live-set-label-full">Seria </span>${s.setNo}${si===currentSet?'<span class="live-set-now">Teraz</span>':''}${s.kind&&s.kind!=='work'?` <span class="cw-set-kind ${s.kind}">${escHtml(typeof setKindBadge==='function'?setKindBadge(s.kind):s.kind)}</span>`:''}
          <button type="button" class="live-set-more" onclick="event.stopPropagation();liveToggleSetMenu(${i},${si}${sl})" aria-label="Menu serii">…</button>
          <div class="live-set-menu"${menuOpen?'':' hidden'}>
            <button type="button" class="live-set-del" onclick="event.stopPropagation();liveRemoveSet(${i},${si}${sl})" ${ex.sets.length<=1?'disabled':''}>Usuń serię</button>
          </div>
        </div>
        <input type="number" inputmode="decimal" class="live-kg-input" placeholder="${ex.lastKg!==''&&ex.lastKg!=null?ex.lastKg:loadPh}" value="${s.kg}" oninput="liveSetKg(${i},${si},this.value${sl})" onkeydown="liveSetKey(event,${i},${si}${sl})" onclick="event.stopPropagation()">
        <input type="number" inputmode="numeric" class="live-kg-input" placeholder="${s.kind==='amrap'?'max':'powt.'}" value="${s.reps}" oninput="liveSetReps(${i},${si},this.value${sl})" onkeydown="liveSetKey(event,${i},${si}${sl})" onclick="event.stopPropagation()">
        <input type="text" inputmode="decimal" class="live-kg-input live-rir-input" placeholder="—" aria-label="RIR wykonanej serii ${s.setNo}" value="${escHtml(s.rir!=null&&s.rir!==''?s.rir:'')}" oninput="liveSetRir(${i},${si},this.value${sl})" onkeydown="liveSetKey(event,${i},${si}${sl})" onclick="event.stopPropagation()" title="RIR — powtórzenia w zapasie">
        <button type="button" class="live-set-check${s.done?' done':''}" onclick="liveToggleSet(${i},${si}${sl})" title="Oznacz serię">✓</button>
      </div>`;
      }).join('')}
      <button type="button" class="live-add-set" onclick="liveAddSet(${i}${sl})">+ Dodaj serię</button>
      </div>
    </div>`:''}
  </div>`;
}
window.liveExCard=liveExCard;

// Dodatkowe informacje są dostępne z menu „…”, ale nie zasłaniają serii
// podczas prowadzenia treningu. Ponowne wybranie tej samej pozycji ją zamyka.
function liveToggleExPanel(i,panel,slot){
  const n=liveN(slot);
  const ex=(liveRef(n).exercises||[])[i];
  if(!ex)return;
  ex.collapsed=false;
  ex.detailPanel=ex.detailPanel===panel?'':panel;
  renderLiveExercises(n);
}
window.liveToggleExPanel=liveToggleExPanel;

function liveSetFocusRest(value,slot){
  const n=liveN(slot);
  const st=liveRef(n);
  const ei=(st.exercises||[]).findIndex(ex=>ex&&!ex.done);
  const ex=st.exercises&&st.exercises[ei>=0?ei:0];
  const sec=typeof parseLiveRestCustomSec==='function'?parseLiveRestCustomSec(value):parseInt(value,10);
  if(!ex||!sec){
    if(typeof notify==='function')notify('Podaj przerwę od 5 do 600 sekund');
    return;
  }
  ex.restSec=sec;
  ex.rest=sec+'s';
  liveSaveDraft(n);
  renderLiveExercises(n);
  if(typeof notify==='function')notify('Przerwa po serii: '+sec+' s');
}
window.liveSetFocusRest=liveSetFocusRest;

function liveSetExTodo(i,val,slot){
  const n=liveN(slot);
  const st=liveRef(n);
  const ex=st.exercises[i];
  if(!ex)return;
  ex.note=String(val||'');
  ex.todoEdited=true;
  if(typeof liveSaveDraft==='function')liveSaveDraft(n);
}
window.liveSetExTodo=liveSetExTodo;

function liveToggleMediaSize(button){
  const media=button&&button.closest('.live-ex-media');
  if(!media)return;
  const expanded=media.classList.toggle('is-enlarged');
  button.setAttribute('aria-pressed',String(expanded));
  button.textContent=expanded?'Pomniejsz':'Powiększ';
}
window.liveToggleMediaSize=liveToggleMediaSize;

function liveSetKey(e,ei,si,slot){
  if(e.key==='Enter'){
    e.preventDefault();
    liveToggleSet(ei,si,slot);
  }
}
window.liveSetKey=liveSetKey;

function liveToggleExVideo(i,slot){
  const n=liveN(slot);
  const st=liveRef(n);
  const ex=st.exercises[i];
  if(!ex)return;
  const media=typeof resolveCoachMedia==='function'?resolveCoachMedia(ex):ex;
  if(!media||!(media.gif||media.video||media.videoEmbed))return;
  ex.showVideo=!ex.showVideo;
  ex.collapsed=false;
  ex.uiExpanded=true;
  renderLiveExercises(n);
}
window.liveToggleExVideo=liveToggleExVideo;

function liveToggleCollapse(i,slot){
  const n=liveN(slot);
  const st=liveRef(n);
  const ex=st.exercises[i];
  if(!ex)return;
  if(ex.suppressCollapse){ex.suppressCollapse=false;return;}
  ex.collapsed=!ex.collapsed;
  ex.uiExpanded=!ex.collapsed;
  renderLiveExercises(n);
}

// Gest jest wyłącznie skrótem dotykowym: przesunięcie w lewo odsłania
// istniejący, odwracalny wybór zamiennika. Nie podmienia ćwiczenia samo.
function liveSwipeStart(ev,i,slot){
  if(!ev||ev.pointerType!=='touch'||(ev.target&&ev.target.closest&&ev.target.closest('button,input,textarea,select,summary')))return;
  const ex=(liveRef(liveN(slot)).exercises||[])[i];
  if(ex)ex.swipeStart={x:ev.clientX,y:ev.clientY};
}
window.liveSwipeStart=liveSwipeStart;
function liveSwipeCancel(i,slot){
  const ex=(liveRef(liveN(slot)).exercises||[])[i];
  if(ex)ex.swipeStart=null;
}
window.liveSwipeCancel=liveSwipeCancel;
function liveSwipeEnd(ev,i,slot){
  const ex=(liveRef(liveN(slot)).exercises||[])[i];
  const start=ex&&ex.swipeStart;
  if(!start||!ev||ev.pointerType!=='touch')return false;
  ex.swipeStart=null;
  const dx=ev.clientX-start.x,dy=ev.clientY-start.y;
  if(dx<-64&&Math.abs(dy)<44){
    ex.suppressCollapse=true;
    if(!ex.swapOpen)liveToggleSwap(i,slot);
    return true;
  }
  return false;
}
window.liveSwipeEnd=liveSwipeEnd;
function liveToggleSetMenu(ei,si,slot){
  const n=liveN(slot);
  const st=liveRef(n);
  const s=st.exercises[ei]&&st.exercises[ei].sets[si];
  if(!s)return;
  (st.exercises[ei].sets||[]).forEach((x,idx)=>{if(x)x.menuOpen=idx===si?!s.menuOpen:false;});
  renderLiveExercises(n);
}
window.liveToggleSetMenu=liveToggleSetMenu;
window._liveSetHold=null;
function liveSetHoldStart(ev,ei,si,slot){
  if(ev&&ev.button&&ev.button!==0)return;
  window._liveSetHold=setTimeout(()=>{
    window._liveSetHold=null;
    liveToggleSetMenu(ei,si,slot);
  },520);
}
function liveSetHoldEnd(){
  if(window._liveSetHold){clearTimeout(window._liveSetHold);window._liveSetHold=null;}
}
window.liveSetHoldStart=liveSetHoldStart;
window.liveSetHoldEnd=liveSetHoldEnd;

function liveToggleSet(ei,si,slot){
  const n=liveN(slot);
  const st=liveRef(n);
  const ex=st.exercises[ei];if(!ex)return;
  const s=ex.sets[si];
  s.done=!s.done;
  if(s.done){
    const prMsg=typeof prToastText==='function'?prToastText(st.clientId,ex.name,s.kg,s.reps):'';
    const next=ex.sets[si+1];
    if(next){
      if(next.kind!=='drop'&&(next.kg===''||next.kg==null)&&s.kg!==''&&s.kg!=null)next.kg=s.kg;
      if(next.kind!=='drop'&&next.kind!=='amrap'&&(next.reps===''||next.reps==null||next.reps==='8-12')&&s.reps)next.reps=s.reps;
    }
    if(ex.sets.every(x=>x.done)){
      ex.done=true;
      ex.collapsed=true;
      delete ex.uiExpanded;
      const nxt=st.exercises.find(e=>!e.done);
      if(nxt){nxt.collapsed=false;delete nxt.uiExpanded;}
    }
    if(next&&typeof skipRestBeforeSet==='function'&&skipRestBeforeSet(next)){
      const msg=typeof dropToastText==='function'?dropToastText(next):'Drop set — bez przerwy, zdejmij ciężar';
      if(typeof notify==='function')notify((prMsg?prMsg+' · ':'')+msg);
    }else if(typeof isEmomExercise==='function'&&isEmomExercise(ex)&&next){
      const clock=st.emomClock||{};
      if(!clock[ei])clock[ei]=Date.now();
      st.emomClock=clock;
      const done=ex.sets.filter(x=>x.done).length;
      const elapsed=(Date.now()-clock[ei])/1000;
      const wait=typeof emomRestSec==='function'?emomRestSec(done,elapsed):0;
      if(wait>0){
        if(typeof notify==='function')notify('EMOM — czekaj na minutę · '+wait+' s');
        liveStartRest(wait,n);
      }else if(typeof notify==='function'){
        notify('EMOM — poza minutą, jedź dalej');
      }
    }else{
      const act=typeof ssNextAfterSet==='function'?ssNextAfterSet(st.exercises,ei):null;
      if(act&&act.kind==='partner'){
        st.exercises[act.exIdx].collapsed=false;
        const nxt=st.exercises[act.exIdx];
        if(ex.circuit||(nxt&&nxt.circuit)){
          const sec=Number(nxt&&nxt.transSec)||Number(ex.transSec)||20;
          if(typeof notify==='function')notify((prMsg?prMsg+' · ':'')+'Stacja → '+(nxt.ssLabel?nxt.ssLabel+' ':'')+nxt.name+' · '+sec+' s przejścia');
          liveStartRest(sec,n);
        }else if(typeof notify==='function')notify(typeof superseriesToastText==='function'?superseriesToastText(nxt,{prMsg,noRest:true}):('Super-seria → '+(nxt.ssLabel?nxt.ssLabel+' ':'')+nxt.name+' (bez przerwy)'));
      }else if(act&&act.kind==='rest'&&(ex.circuit||(st.exercises[act.exIdx]&&st.exercises[act.exIdx].circuit))){
        st.exercises[act.exIdx].collapsed=false;
        const sec=Number(ex.roundRestSec)||90;
        if(typeof notify==='function')notify((prMsg?prMsg+' · ':'')+'Runda obwodu — '+sec+' s');
        liveStartRest(sec,n);
      }else{
        if(prMsg&&typeof notify==='function')notify(prMsg);
        const sec=typeof restSecAfterSet==='function'?restSecAfterSet(ex,s,next):(ex.restSec||90);
        if(sec>0&&typeof notify==='function')notify('✓ Seria '+s.setNo+' zaliczona — start przerwy: '+sec+' s');
        liveStartRest(sec,n);
      }
    }
  }else{
    ex.done=false;
  }
  liveSaveDraft(n,{remote:true});
  renderLiveExercises(n);
}

function liveSetKg(ei,si,v,slot){
  const n=liveN(slot);
  const st=liveRef(n);
  if(!st.exercises[ei]||!st.exercises[ei].sets[si])return;
  st.exercises[ei].sets[si].kg=v;
  liveSaveDraft(slot);
  if(typeof livePaintTodayCue==='function')livePaintTodayCue(ei,n);
}
function liveSetReps(ei,si,v,slot){liveRef(slot).exercises[ei].sets[si].reps=v;liveSaveDraft(slot);}
function liveSetRir(ei,si,v,slot){
  const n=liveN(slot);
  const st=liveRef(n);
  const ex=st.exercises[ei];if(!ex||!ex.sets[si])return;
  ex.sets[si].rir=v;
  liveSaveDraft(slot);
  const planned=parseFloat(String(ex.rir||'').replace(',','.'));
  const got=parseFloat(String(v||'').replace(',','.'));
  if(Number.isFinite(planned)&&Number.isFinite(got)&&got<planned-0.5){
    const el=document.querySelector((n===1?'#live-b-ex-':'#live-ex-')+ei+' .live-rir-input');
    const row=el&&el.closest?el.closest('.live-set-row'):null;
    if(row)row.classList.add('live-rir-warn');
    if(typeof notify==='function')notify('RIR '+got+' — plan '+planned+' (głębiej niż cel)');
  }
}

function liveAddSet(ei,slot){
  const n=liveN(slot);
  const st=liveRef(n);
  const ex=st.exercises[ei];
  const prev=ex.sets[ex.sets.length-1];
  ex.sets.push({setNo:ex.sets.length+1,kg:prev&&prev.kg!=null?prev.kg:'',reps:prev&&prev.reps?prev.reps:'8-12',rir:'',done:false});
  renderLiveExercises(n);
  liveSaveDraft(n);
}

function liveFillFromLast(ei,si,slot){
  const n=liveN(slot);
  const st=liveRef(n);
  const ex=st.exercises[ei];
  if(!ex||!ex.sets||!ex.sets[si])return;
  const prevSets=typeof liveExLastWorkSets==='function'?liveExLastWorkSets(ex,st.clientId,st.planId):[];
  const prev=prevSets[si]||null;
  if(!prev)return;
  const s=ex.sets[si];
  if(prev.kg!=null&&prev.kg!=='')s.kg=String(prev.kg);
  if(prev.reps!=null&&prev.reps!=='')s.reps=String(prev.reps);
  if(prev.rir!=null&&prev.rir!==''&&(s.rir==null||s.rir===''))s.rir=String(prev.rir);
  renderLiveExercises(n);
  liveSaveDraft(n);
}
window.liveFillFromLast=liveFillFromLast;

function liveRemoveSet(ei,si,slot){
  const n=liveN(slot);
  const st=liveRef(n);
  const ex=st.exercises[ei];
  if(!ex||!Array.isArray(ex.sets)||ex.sets.length<=1){
    if(typeof notify==='function')notify('Zostaw przynajmniej jedną serię');
    return;
  }
  if(si<0||si>=ex.sets.length)return;
  ex.sets.splice(si,1);
  ex.sets.forEach((s,i)=>{s.setNo=i+1;});
  ex.done=!!(ex.sets.length&&ex.sets.every(s=>s.done));
  if(!ex.done)ex.collapsed=false;
  liveSaveDraft(n);
  renderLiveExercises(n);
}

function liveSkipEx(i,slot){
  const n=liveN(slot);
  const st=liveRef(n);
  st.exercises[i].done=true;
  st.exercises[i].collapsed=true;
  delete st.exercises[i].uiExpanded;
  renderLiveExercises(n);
}

function liveSwapEx(i,name,slot){
  const n=liveN(slot);
  const st=liveRef(n);
  const cur=st.exercises[i];if(!cur)return;
  name=String(name||'').trim();
  if(!name||name===cur.name)return;
  const orig=cur.plannedName||cur.name;
  cur.plannedName=orig;
  cur.name=name;
  const extra=typeof altsForExercise==='function'?altsForExercise(name):[];
  cur.alts=[orig].concat(cur.alts||[]).concat(extra).filter((x,idx,a)=>x&&x!==cur.name&&a.indexOf(x)===idx);
  if(typeof applyExerciseIdentity==='function')applyExerciseIdentity(cur);
  const idOpts=cur.exerciseId?{exerciseId:cur.exerciseId}:undefined;
  const last=typeof lastLoadForExercise==='function'?lastLoadForExercise(st.clientId,name,[orig,cur.plannedName],idOpts):(typeof lastLoadForExercise==='function'?lastLoadForExercise(st.clientId,name):null);
  const lastFallback=!last&&orig&&typeof lastLoadForExercise==='function'?lastLoadForExercise(st.clientId,orig):null;
  const useLast=last||lastFallback;
  if(useLast){
    cur.lastKg=useLast.kg||'';
    cur.lastReps=useLast.reps||'';
    cur.lastDate=useLast.date||'';
    cur.lastSets=useLast.sets||[];
    cur.lastHistory=useLast.history||[];
    const plan=(window.PL||[]).find(p=>p.id===st.planId);
    const progression=typeof normalizePlanProgression==='function'?normalizePlanProgression(plan&&(plan.progression||plan.progressionType)):'double';
    const work=(cur.sets||[]).filter(s=>typeof isWorkingSet==='function'?isWorkingSet(s):true);
    const lastWork=(useLast.sets||[]).filter(s=>typeof isWorkingSet==='function'?isWorkingSet(s):true);
    let hint='';
    work.forEach((s,si)=>{
      if(s.done)return;
      const prev=lastWork[si]||lastWork[lastWork.length-1];
      if(!prev)return;
      const nxt=typeof progressWorkingSet==='function'?progressWorkingSet(prev,cur,{
        plannedKg:s.kg||cur.lastKg||'',
        progression,
        amrap:s.kind==='amrap'
      }):null;
      if(!nxt)return;
      if(nxt.kg!=null&&nxt.kg!=='')s.kg=String(nxt.kg);
      if(s.kind!=='amrap'&&nxt.reps!=null)s.reps=String(nxt.reps);
      if(nxt.hint&&!hint)hint=nxt.hint;
    });
    const firstWork=work.find(s=>s&&s.kg!==''&&s.kg!=null);
    cur.prefillKg=firstWork?String(firstWork.kg):'';
    cur.progHint=hint;
  }
  if(typeof resolveCoachMedia==='function'){
    const m=resolveCoachMedia({name});
    cur.video=m.video||'';
    cur.videoEmbed=m.videoEmbed||'';
    cur.isFile=!!m.isFile;
    cur.gif=m.gif||'';
    cur.img=m.img||'';
    cur.note=m.note||m.libTip||'';
    cur.libTip=m.libTip||'';
    cur.todoEdited=false;
  }
  cur.showVideo=false;
  cur.collapsed=false;
  cur.uiExpanded=true;
  cur.altsExpanded=false;
  cur.altSearchOpen=false;
  cur.swapOpen=false;
  if(typeof notify==='function')notify('Zamieniono na: '+name);
  renderLiveExercises(n);
  if(typeof liveSaveDraft==='function')liveSaveDraft(n);
}
window.liveSwapEx=liveSwapEx;

function liveConfirmAltSearch(i,slot){
  const n=liveN(slot);
  const inp=document.getElementById('live-alt-search-'+n+'-'+i);
  const name=String(inp&&inp.value||'').trim();
  if(!name){
    if(inp){
      inp.focus();
      if(typeof exAcInitInput==='function')exAcInitInput(inp);
      if(typeof exAcRender==='function')exAcRender(inp);
    }else if(typeof notify==='function')notify('Wpisz lub wybierz zamiennik');
    return;
  }
  liveSwapEx(i,name,n);
}
window.liveConfirmAltSearch=liveConfirmAltSearch;

function liveSetExName(i,name,slot){
  const n=liveN(slot);
  const st=liveRef(n);
  const cur=st.exercises[i];if(!cur)return;
  name=String(name||'').trim();
  if(!name)return;
  const prev=String(cur.name||'').trim();
  if(prev&&prev!=='Nowe ćwiczenie'&&prev!==name){
    liveSwapEx(i,name,n);
    return;
  }
  cur.name=name;
  if(typeof applyExerciseIdentity==='function')applyExerciseIdentity(cur);
  const last=typeof lastLoadForExercise==='function'?lastLoadForExercise(st.clientId,name,cur.alts,cur.exerciseId?{exerciseId:cur.exerciseId}:undefined):null;
  if(last){
    cur.lastKg=last.kg||'';
    cur.lastReps=last.reps||'';
    cur.lastDate=last.date||'';
    cur.lastSets=last.sets||[];
    cur.lastHistory=last.history||[];
  }
  if(typeof resolveCoachMedia==='function'){
    const m=resolveCoachMedia({name});
    cur.video=m.video||'';
    cur.videoEmbed=m.videoEmbed||'';
    cur.isFile=!!m.isFile;
    cur.gif=m.gif||'';
    cur.img=m.img||'';
    cur.libTip=m.libTip||'';
    if(!cur.todoEdited&&!String(cur.note||'').trim())cur.note=m.note||m.libTip||'';
  }
  cur.showVideo=false;
  cur.collapsed=false;
  cur.uiExpanded=true;
  if(typeof notify==='function')notify('Ćwiczenie: '+name);
  renderLiveExercises(n);
  if(typeof liveSaveDraft==='function')liveSaveDraft(n);
}
window.liveSetExName=liveSetExName;

function liveConfirmExName(i,slot){
  const n=liveN(slot);
  const inp=document.getElementById('live-ex-name-'+n+'-'+i);
  const name=String(inp&&inp.value||'').trim();
  if(!name){
    if(inp){
      inp.focus();
      if(typeof exAcInitInput==='function')exAcInitInput(inp);
      if(typeof exAcRender==='function')exAcRender(inp);
    }
    return;
  }
  liveSetExName(i,name,n);
}
window.liveConfirmExName=liveConfirmExName;

function liveAddExercise(slot){
  const n=liveN(slot);
  const st=liveRef(n);
  st.exercises.push({
    name:'',
    sets:[{setNo:1,kg:'',reps:'10',done:false},{setNo:2,kg:'',reps:'10',done:false},{setNo:3,kg:'',reps:'10',done:false}],
    done:false,collapsed:false
  });
  renderLiveExercises(n);
  if(typeof liveSaveDraft==='function')liveSaveDraft(n);
  const ei=st.exercises.length-1;
  const inp=document.getElementById('live-ex-name-'+n+'-'+ei);
  if(inp){
    if(typeof exAcInitInput==='function')exAcInitInput(inp);
    inp.focus();
    if(typeof exAcRender==='function')exAcRender(inp);
  }
}

function liveStartSession(slot){
  const n=liveN(slot);
  const st=liveRef(n);
  if(!st.clientId){notify('Wybierz klienta!');return;}
  if(!st.exercises.length){notify('Wybierz plan lub dodaj ćwiczenia!');return;}
  if(typeof clientHasPaidAccess==='function'){
    const acc=clientHasPaidAccess(st.clientId);
    if(acc&&acc.ok===false){
      notify(acc.reason==='expired'
        ?'Pakiet wygasł — startuję bez zejścia sesji. Przedłuż pakiet albo Trial / Gość.'
        :'Pakiet nieopłacony — startuję jako Trial (sesja nie zejdzie z pakietu).');
    }
  }
  st.savedClientId=null;
  st.savedClientName='';
  st.sessionActive=true;
  st.timerSec=0;
  st.emomClock={};
  liveArmTimer(n);
  liveBindSessionButtons(n);
  liveSyncFloorUi();
  notify(n===1?'▶ Sesja osoby 2 rozpoczęta!':'▶ Sesja rozpoczęta!');
  st.draftRemoteSets=-1;
  st.draftCreatedAt=st.draftCreatedAt||new Date().toISOString();
  liveSaveDraft(n,{remote:true,force:true});
  renderLiveExercises(n);
}

function liveAskEndSession(slot){
  const n=liveN(slot);
  window._liveEndSlot=n;
  const ov=document.getElementById('live-end-overlay');
  if(!ov){liveEndSession(n);return;}
  const st=liveRef(n);
  const stats=typeof liveProgressStats==='function'?liveProgressStats(st.exercises):{setsDone:0,volume:0};
  const min=Math.round((st.timerSec||0)/60);
  const sum=document.getElementById('live-end-summary');
  if(sum)sum.textContent=(stats.setsDone||0)+' serii · '+(stats.volume||0)+' kg objętości · '+(min||0)+' min';
  const warn=document.getElementById('live-end-warn');
  if(warn)warn.hidden=!!stats.setsDone;
  const note0=document.getElementById('live-note');
  const note1=document.getElementById('live-b-note');
  if(note0)note0.hidden=n===1;
  if(note1)note1.hidden=n!==1;
  const fb0=document.getElementById('live-end-fb-0');
  const fb1=document.getElementById('live-end-fb-1');
  if(fb0)fb0.hidden=n===1;
  if(fb1)fb1.hidden=n!==1;
  ov.hidden=false;
  const title=document.getElementById('live-end-title');
  if(title)title.focus();
}
window.liveAskEndSession=liveAskEndSession;
function liveCancelEnd(){
  const ov=document.getElementById('live-end-overlay');
  if(ov)ov.hidden=true;
  const trigger=liveEl('live-end-btn',window._liveEndSlot||0);
  if(trigger)trigger.focus();
}
window.liveCancelEnd=liveCancelEnd;
document.addEventListener('keydown',event=>{
  const ov=document.getElementById('live-end-overlay');
  if(event.key==='Escape'&&ov&&!ov.hidden){
    event.preventDefault();
    liveCancelEnd();
  }
});
function liveConfirmEnd(){
  window._liveEndFromOverlay=true;
  liveEndSession(window._liveEndSlot||0);
}
window.liveConfirmEnd=liveConfirmEnd;

function liveEndSession(slot){
  const n=liveN(slot);
  const st=liveRef(n);
  const stats=typeof liveProgressStats==='function'?liveProgressStats(st.exercises):{setsDone:0,volume:0};
  const totalSets=stats.setsDone;
  const fromOv=!!window._liveEndFromOverlay;
  window._liveEndFromOverlay=false;
  if(!fromOv){
    const msg=totalSets
      ?'Zapisać trening i zakończyć sesję?'
      :'Nie odhaczono żadnej serii — w Progress będzie dzień, ale 0 kg i bez rekordów. Zapisać mimo to?';
    if(!confirm(msg))return;
  }
  const ov=document.getElementById('live-end-overlay');
  if(ov)ov.hidden=true;
  clearInterval(st.timerInterval);
  st.sessionActive=false;
  try{if(!liveRef(0).sessionActive&&!liveRef(1).sessionActive)liveWakeLock(false);}catch(e){liveWakeLock(false);}
  const draftId=st.draftSessionId;
  const draftCreated=st.draftCreatedAt;
  liveClearDraft(n,{keepRemote:true});
  const c=CL.find(x=>x.id===st.clientId);
  const volume=stats.volume;
  const durationMin=Math.round(st.timerSec/60);
  const newSession=withTrainer({
    id:draftId||newId('s'),
    clientId:st.clientId,
    date:(typeof todayYmd==='function'?todayYmd():(typeof dateStr==='function'?dateStr(new Date()):dateStrLocal(new Date()))),
    time:new Date().toLocaleTimeString('pl',{hour:'2-digit',minute:'2-digit'}),
    type:'Trening personalny',
    duration:Math.max(1,durationMin||0),
    exercises:st.exercises.map(e=>typeof serializeLoggedExercise==='function'?serializeLoggedExercise(e,{onlyDone:true}):({
      name:e.name,
      loadUnit:typeof exLoadUnit==='function'?exLoadUnit(e):'kg',
      sets:e.sets.filter(s=>s.done).map(s=>({kg:parseFloat(s.kg)||0,reps:parseFloat(s.reps)||0,setNo:s.setNo,kind:s.kind||'work',rir:s.rir!=null&&s.rir!==''?String(s.rir):''}))
    })),
    volume,feedback:st.feedbackVal,
    note:liveEl('live-note',n)?.value||'',
    source:'live',
    planId:st.planId||null,
    dayIdx:st.planId!=null?st.currentDayIdx:null,
    createdAt:draftCreated||new Date().toISOString(),
    updatedAt:new Date().toISOString()
  });
  const ix=SE.findIndex(s=>s&&s.id===newSession.id);
  if(ix>=0)SE[ix]=newSession;else SE.push(newSession);
  LIVE_HISTORY.unshift({...newSession,clientName:c?.name||'Klient'});
  // Sukces dopiero po potwierdzeniu bazy; do tego czasu trening czeka w kolejce na tym urządzeniu.
  liveQueuePendingSession(newSession);
  const clientName=c?.name||'Klient';
  liveSaveSessionWithPackage(newSession).then(({saved,pkg})=>{
    if(saved){
      liveDropPendingSession(newSession.id);
      const leftTxt=pkg?(' · pakiet '+(pkg.sessionsUsed)+'/'+pkg.sessions):'';
      addNotification('system','Sesja zapisana!','Trening '+clientName+' · '+durationMin+' min · '+totalSets+' serii','clients');
      notify('✅ Sesja zapisana! '+durationMin+' min, '+totalSets+' serii, '+volume+' kg obj.'+leftTxt);
    }else{
      notify('⚠ Brak połączenia — trening '+clientName+' jest zachowany na tym urządzeniu i zapisze się sam, gdy wróci internet.');
    }
  });
  if(typeof trainerWatchdogAfterSession==='function')try{trainerWatchdogAfterSession(st.clientId);}catch(e){}
  st.savedClientId=st.clientId;
  st.savedClientName=c?.name||'';
  st.timerSec=0;
  liveBindSessionButtons(n);
  liveSyncFloorUi();
  st.feedbackVal=0;
  const fb=liveEl('live-feedback-text',n);
  if(fb)fb.textContent='Brak oceny';
  st.exercises=[];
  st.planId=null;
  renderLiveExercises(n);
  renderLiveHistory();
  if(window._onboardResumeAfterLive===st.savedClientId){
    window._onboardResumeAfterLive=null;
    if(typeof renderOnboardLiveBanner==='function')renderOnboardLiveBanner();
  }
  if(typeof maybeResumeOnboard==='function')maybeResumeOnboard(st.savedClientId);
  try{if(typeof maybeSendCheckinAfterSession==='function')maybeSendCheckinAfterSession(st.savedClientId);}catch(e){}
}

const LIVE_PENDING_KEY='pl_live_pending_sessions_v1';
function liveReadPendingSessions(){
  try{const raw=localStorage.getItem(LIVE_PENDING_KEY);const list=raw?JSON.parse(raw):[];return Array.isArray(list)?list:[];}catch(e){return [];}
}
function liveWritePendingSessions(list){
  try{if(list.length)localStorage.setItem(LIVE_PENDING_KEY,JSON.stringify(list));else localStorage.removeItem(LIVE_PENDING_KEY);}catch(e){}
}
function liveQueuePendingSession(sess){
  if(!sess||!sess.id)return;
  const list=liveReadPendingSessions().filter(x=>x&&x.id!==sess.id);
  list.push(JSON.parse(JSON.stringify(sess)));
  liveWritePendingSessions(list);
}
window.liveQueuePendingSession=liveQueuePendingSession;
function liveDropPendingSession(id){
  liveWritePendingSessions(liveReadPendingSessions().filter(x=>x&&x.id!==id));
}
window.liveDropPendingSession=liveDropPendingSession;
/**
 * Zapis treningu i odliczenie wejścia z pakietu w jednej transakcji: albo oba, albo nic.
 * Bez opłaconego pakietu (albo bez transakcji) — zwykły potwierdzony zapis treningu.
 */
async function liveSaveSessionWithPackage(sess){
  const others=(window.SE||[]).filter(s=>s&&s.id!==sess.id);
  const local=!sess.pkgTick&&typeof clientPaidPackageForSession==='function'
    &&!(typeof sessionConsumedPackageOnDay==='function'&&sessionConsumedPackageOnDay(sess.clientId,sess.date,others))
    ?clientPaidPackageForSession(sess.clientId):null;
  if(!local||typeof window._runTransaction!=='function'||typeof window._doc!=='function'||!window._db){
    let saved=null;try{saved=await persistById('sessions',sess);}catch(e){saved=null;}
    return{saved,pkg:null};
  }
  const uid=window._uid,gen=window.tenantSessionGeneration;
  try{
    const res=await window._runTransaction(window._db,async tx=>{
      const pref=window._doc(window._db,'packages',local._fbId||local.id);
      const sref=window._doc(window._db,'sessions',sess._fbId||sess.id);
      // Najpierw stan treningu w bazie: ponowienie po zgubionym potwierdzeniu nie odlicza drugi raz.
      const sSnap=await tx.get(sref);
      const prev=sSnap&&sSnap.exists()?sSnap.data():null;
      const snap=await tx.get(pref);
      const d=snap&&snap.exists()?snap.data():null;
      const payload={...sess};delete payload._fbId;
      if(prev&&prev.pkgTick){tx.set(sref,{...payload,pkgTick:true,pkgId:prev.pkgId||local.id},{merge:true});return{used:d?Number(d.sessionsUsed)||0:null,already:true,pkgId:prev.pkgId||local.id};}
      const usable=d&&d.trainerId===sess.trainerId&&d.clientId===sess.clientId&&d.payStatus==='paid'&&(Number(d.sessionsUsed)||0)<(Number(d.sessions)||0);
      if(!usable){tx.set(sref,payload,{merge:true});return{used:null};}
      const used=(Number(d.sessionsUsed)||0)+1;
      tx.set(sref,{...payload,pkgTick:true,pkgId:local.id},{merge:true});
      tx.update(pref,{sessionsUsed:used});
      return{used};
    });
    if(window._uid!==uid||window.tenantSessionGeneration!==gen)return{saved:null,pkg:null};
    if(!sess._fbId)sess._fbId=sess.id;
    if(!res||res.used==null)return{saved:sess,pkg:null};
    sess.pkgTick=true;sess.pkgId=res.pkgId||local.id;
    if(res.pkgId&&res.pkgId!==local.id)return{saved:sess,pkg:null};
    local.sessionsUsed=res.used;
    if(res.already)return{saved:sess,pkg:local};
    const left=Math.max(0,(local.sessions||0)-res.used);
    if(left<=1&&typeof addNotification==='function'){
      const c=(window.CL||[]).find(x=>x&&x.id===sess.clientId);
      addNotification('alert',left===0?'Pakiet wyczerpany':'Ostatnia sesja w pakiecie',((c&&c.name)||'')+' — '+(local.title||'Pakiet'),'payments');
    }
    return{saved:sess,pkg:local};
  }catch(e){
    console.warn('live session save',e);
    return{saved:null,pkg:null};
  }
}
window.liveSaveSessionWithPackage=liveSaveSessionWithPackage;
/** Ponawia zapis treningów zakończonych bez połączenia. Tylko własne treningi zalogowanego trenera. */
let livePendingFlushing=null;
function liveFlushPendingSessions(){
  if(livePendingFlushing)return livePendingFlushing;
  const uid=window._uid;
  if(!uid||window._clientAppMode||typeof persistById!=='function')return Promise.resolve(0);
  const mine=liveReadPendingSessions().filter(x=>x&&x.trainerId===uid);
  if(!mine.length)return Promise.resolve(0);
  const list=window.SE||(window.SE=[]);
  mine.forEach(sess=>{const i=list.findIndex(s=>s&&s.id===sess.id);if(i<0)list.push(sess);else if(list[i].source!=='live')list[i]=sess;});
  livePendingFlushing=(async()=>{
    let saved=0;
    for(const sess of mine){
      const target=list.find(s=>s&&s.id===sess.id)||sess;
      const res=await liveSaveSessionWithPackage(target);
      if(window._uid!==uid)break;
      if(res.saved){liveDropPendingSession(sess.id);saved++;}
    }
    if(saved&&typeof notify==='function')notify('✅ Zapisano '+saved+(saved===1?' trening':' treningi')+' zakończone bez internetu');
    return saved;
  })().finally(()=>{livePendingFlushing=null;});
  return livePendingFlushing;
}
window.liveFlushPendingSessions=liveFlushPendingSessions;
if(typeof window!=='undefined'&&window.addEventListener)window.addEventListener('online',()=>{try{liveFlushPendingSessions();}catch(e){}});

function liveRepeatSameClient(slot){
  const n=liveN(slot);
  const st=liveRef(n);
  const id=st.savedClientId||st.clientId;
  const name=st.savedClientName||(CL.find(x=>x.id===id)||{}).name||'';
  st.savedClientId=null;
  st.savedClientName='';
  if(!id){notify('Wybierz klienta');return;}
  liveClientSetField(id,name,false,n);
  notify('Kolejny dzień — kg z poprzedniej sesji są już w polach');
}
window.liveRepeatSameClient=liveRepeatSameClient;

function parseLiveRestCustomSec(raw){
  const n=parseInt(String(raw==null?'':raw).trim(),10);
  if(!Number.isFinite(n)||n<1)return 0;
  return Math.min(600,Math.max(5,n));
}
window.parseLiveRestCustomSec=parseLiveRestCustomSec;

function liveRestPhase(sec){
  const n=Number(sec);
  if(!Number.isFinite(n)||n<=0)return 'go';
  if(n<=5)return 'ending';
  if(n<=10)return 'warn';
  return 'run';
}
window.liveRestPhase=liveRestPhase;

function liveRestCue(sec){
  const phase=liveRestPhase(sec);
  if(phase==='go')return 'go';
  if(phase==='ending')return 'tick';
  return '';
}
window.liveRestCue=liveRestCue;

function liveRestLabel(sec){
  const n=Number(sec);
  if(!Number.isFinite(n)||n<=0)return "LET'S GO!";
  if(n===1)return 'GO';
  if(n===2)return 'SET';
  if(n===3)return 'READY';
  return n+'s';
}
window.liveRestLabel=liveRestLabel;

function liveRestSpeakText(sec){
  const n=Number(sec);
  if(!Number.isFinite(n))return '';
  const lang=(window.SETTINGS&&window.SETTINGS.live&&window.SETTINGS.live.restVoice)||'en';
  if(lang==='off')return '';
  if(lang==='en'){
    if(n<=0)return "Let's go!";
    if(n===1)return 'Go';
    if(n===2)return 'Set';
    if(n===3)return 'Ready';
    if(n===4)return 'Four';
    if(n===5)return 'Five';
    return '';
  }
  if(n<=0)return 'Jazda!';
  if(n===1)return 'Start';
  if(n===2)return 'Uwaga';
  if(n===3)return 'Gotowi';
  if(n===4)return 'Cztery';
  if(n===5)return 'Pięć';
  return '';
}
window.liveRestSpeakText=liveRestSpeakText;

function liveRestVoiceLang(){
  const v=(window.SETTINGS&&window.SETTINGS.live&&window.SETTINGS.live.restVoice)||'en';
  if(v==='off'||v==='pl')return v;
  return 'en';
}
window.liveRestVoiceLang=liveRestVoiceLang;

function liveRestEnglishVoice(){
  try{
    const syn=window.speechSynthesis;
    const list=syn&&typeof syn.getVoices==='function'?syn.getVoices():[];
    let en=null,us=null;
    for(let i=0;i<(list||[]).length;i++){
      const v=list[i];
      const lang=String(v&&v.lang||'').toLowerCase();
      if(lang==='en-us'||lang.indexOf('en-us')===0)us=us||v;
      else if(lang.indexOf('en')===0)en=en||v;
    }
    return us||en||null;
  }catch(e){return null;}
}

function liveRestUnlockSpeech(){
  try{
    const syn=window.speechSynthesis;
    if(!syn||typeof SpeechSynthesisUtterance==='undefined')return;
    if(window._liveRestSpeechReady)return;
    const u=new SpeechSynthesisUtterance(' ');
    u.volume=0.01;
    u.rate=1;
    syn.speak(u);
    syn.cancel();
    window._liveRestSpeechReady=true;
  }catch(e){}
}
window.liveRestUnlockSpeech=liveRestUnlockSpeech;

function liveRestSpeak(sec){
  const text=liveRestSpeakText(sec);
  if(!text)return false;
  try{
    const syn=window.speechSynthesis;
    if(!syn||typeof syn.speak!=='function'||typeof SpeechSynthesisUtterance==='undefined')return false;
    syn.cancel();
    const u=new SpeechSynthesisUtterance(text);
    u.lang='en-US';
    u.rate=1.05;
    u.pitch=1;
    u.volume=1;
    const voice=liveRestEnglishVoice();
    if(liveRestVoiceLang()==='pl'){
      u.lang='pl-PL';
      try{
        const list=syn.getVoices?syn.getVoices():[];
        const pl=(list||[]).find(v=>String(v.lang||'').toLowerCase().indexOf('pl')===0);
        if(pl)u.voice=pl;
      }catch(e){}
    }else if(voice)u.voice=voice;
    syn.speak(u);
    return true;
  }catch(e){return false;}
}
window.liveRestSpeak=liveRestSpeak;

function liveRestAudioCtx(){
  const AC=window.AudioContext||window.webkitAudioContext;
  if(!AC)return null;
  if(!window._liveRestAudioCtx)window._liveRestAudioCtx=new AC();
  const ctx=window._liveRestAudioCtx;
  if(ctx.state==='suspended'&&typeof ctx.resume==='function')ctx.resume();
  return ctx;
}

function liveRestBeep(kind){
  try{
    const ctx=liveRestAudioCtx();
    if(!ctx)return;
    const now=ctx.currentTime;
    const tone=(freq,start,dur,gain)=>{
      const o=ctx.createOscillator();
      const g=ctx.createGain();
      o.type='square';
      o.frequency.setValueAtTime(freq,now+start);
      const vol=Math.max(0.04,Math.min(0.28,gain||0.16));
      g.gain.setValueAtTime(0.0001,now+start);
      g.gain.exponentialRampToValueAtTime(vol,now+start+0.012);
      g.gain.exponentialRampToValueAtTime(0.0001,now+start+dur);
      o.connect(g);g.connect(ctx.destination);
      o.start(now+start);o.stop(now+start+dur+0.03);
    };
    if(kind==='tick')tone(980,0,0.11,0.18);
    else if(kind==='go'){tone(740,0,0.14,0.22);tone(1170,0.16,0.28,0.26);}
  }catch(e){}
  try{
    if(typeof navigator!=='undefined'&&navigator.vibrate){
      navigator.vibrate(kind==='go'?[140,70,220]:80);
    }
  }catch(e){}
}
window.liveRestBeep=liveRestBeep;

// Czytnik ekranu: zamiast ogłaszać każdą sekundę, mówimy tylko przy 10 s, 3 s i 0.
function liveRestAnnounceText(left){
  if(left===10)return 'Zostało 10 sekund przerwy';
  if(left===3)return 'Zostały 3 sekundy';
  if(left===0)return 'Koniec przerwy';
  return '';
}
function liveRestAnnounce(slot,left){
  const txt=liveRestAnnounceText(left);if(!txt)return;
  const sr=document.getElementById(liveN(slot)===1?'live-b-rest-sr':'live-rest-sr');
  if(sr)sr.textContent=txt;
}
window.liveRestAnnounceText=liveRestAnnounceText;

function liveRestPaint(slot,phase){
  const n=liveN(slot);
  const el=liveEl('live-rest-timer',n);
  const strip=document.getElementById(n===1?'live-b-rest-strip':'live-rest-strip')||(el&&el.closest?el.closest('.live-rest-strip'):null);
  const card=strip||(el&&el.closest?el.closest('.live-rest-card'):null);
  const ending=phase==='ending';
  const warn=phase==='warn'||ending;
  const go=phase==='go';
  if(el){
    el.classList.toggle('is-warn',warn&&!go);
    el.classList.toggle('is-ending',ending);
    el.classList.toggle('is-go',go);
    el.style.color='';
  }
  if(card){
    card.classList.toggle('is-warn',warn&&!go);
    card.classList.toggle('is-ending',ending);
    card.classList.toggle('is-go',go);
  }
  const st=liveRef(n);
  const bar=document.getElementById(n===1?'live-b-rest-strip-bar':'live-rest-strip-bar');
  if(bar){
    const tot=st.restTotal||0;
    const left=st.restSec||0;
    const pct=tot>0?Math.max(0,Math.min(100,((tot-left)/tot)*100)):0;
    bar.style.width=pct+'%';
  }
}
window.liveRestPaint=liveRestPaint;

function liveRestNextText(slot){
  const n=liveN(slot);
  const st=liveRef(n);
  const list=st.exercises||[];
  for(let ei=0;ei<list.length;ei++){
    const ex=list[ei];if(!ex||ex.done)continue;
    const sets=ex.sets||[];
    const next=sets.find(s=>s&&!s.done);
    if(!next)continue;
    const kg=next.kg!=null&&next.kg!==''?String(next.kg):'';
    const reps=next.reps!=null&&next.reps!==''?String(next.reps):'';
    const load=(kg&&reps)?(kg+' × '+reps):(kg||reps||'');
    return 'Następnie: Seria '+next.setNo+(load?(' · '+load):'');
  }
  return 'Następnie: kolejne ćwiczenie';
}

function liveShowRestStrip(slot,show){
  const n=liveN(slot);
  const strip=document.getElementById(n===1?'live-b-rest-strip':'live-rest-strip');
  if(strip)strip.hidden=!show;
  const nxt=liveEl('live-rest-next',n)||document.getElementById(n===1?'live-b-rest-next':'live-rest-next');
  if(nxt)nxt.textContent=show?liveRestNextText(n):'';
}

function liveStartRest(sec,slot){
  const n=liveN(slot);
  const st=liveRef(n);
  clearInterval(st.restInterval);
  if(st.restDoneTimer)clearTimeout(st.restDoneTimer);
  st.restGen=(st.restGen||0)+1;
  const gen=st.restGen;
  st.restSec=Number(sec)||0;
  st.restTotal=st.restSec;
  // Koniec przerwy jako znacznik czasu — przerwa „nie zamarza” po zablokowaniu ekranu.
  const endsAt=Date.now()+st.restSec*1000;
  let lastShown=null;
  const el=liveEl('live-rest-timer',n);
  liveRestAudioCtx();
  if(typeof liveRestUnlockSpeech==='function')liveRestUnlockSpeech();
  liveShowRestStrip(n,st.restSec>0);
  const finish=()=>{
    if(st.restGen!==gen)return;
    liveRestPaint(n,'idle');
    if(el){el.textContent='—';el.style.color='';}
    liveShowRestStrip(n,false);
  };
  const update=()=>{
    if(st.restGen!==gen)return;
    if(!el)return;
    const left=Math.max(0,Math.ceil((endsAt-Date.now())/1000));
    st.restSec=left;
    if(left===lastShown)return; // tik częściej niż co sekundę — rysuj i graj sygnał tylko przy zmianie
    lastShown=left;
    const phase=liveRestPhase(left);
    const cue=liveRestCue(left);
    liveRestPaint(n,phase);
    liveRestAnnounce(n,left);
    if(cue){
      if(typeof liveRestSpeak==='function')liveRestSpeak(left);
      liveRestBeep(cue);
    }
    if(left<=0){
      clearInterval(st.restInterval);
      el.textContent=typeof liveRestLabel==='function'?liveRestLabel(0):"LET'S GO!";
      st.restDoneTimer=setTimeout(finish,400);
      return;
    }
    el.textContent=typeof liveRestLabel==='function'?liveRestLabel(left):(left+'s');
  };
  update();
  st.restInterval=setInterval(update,250);
}

function liveAdjustRest(delta,slot){
  const n=liveN(slot);
  const st=liveRef(n);
  const next=Math.max(0,(st.restSec||0)+Number(delta||0));
  if(!st.restInterval&&next<=0)return;
  liveStartRest(next,n);
}
window.liveAdjustRest=liveAdjustRest;
function liveSkipRest(slot){
  liveStartRest(0,slot);
}
window.liveSkipRest=liveSkipRest;

function liveStartRestCustom(slot){
  const n=liveN(slot);
  const inp=liveEl('live-rest-custom',n);
  const sec=parseLiveRestCustomSec(inp&&inp.value);
  if(!sec){
    if(typeof notify==='function')notify('Podaj czas przerwy w sekundach (5–600)');
    return;
  }
  if(inp)inp.value=String(sec);
  liveStartRest(sec,n);
}

function liveFeedback(v,slot){
  const n=liveN(slot);
  const st=liveRef(n);
  st.feedbackVal=v;
  const labels={1:'😓 Bardzo ciężko',2:'😐 Ciężko',3:'🙂 OK',4:'💪 Dobre',5:'🔥 Świetne!'};
  const el=liveEl('live-feedback-text',n);
  if(el)el.textContent=labels[v]||'';
  notify('Feedback: '+labels[v]);
}

function renderLiveClientMock(){
  const el=document.getElementById('live-client-mock');if(!el)return;
  const c=CL.find(x=>x.id===liveClientId);
  const doneCnt=liveExercises.filter(e=>e.done).length;
  const total=liveExercises.length;
  const pct=total?Math.round(doneCnt/total*100):0;
  const accent=(typeof brandAccent==='function'?brandAccent():'#c62828');
  el.innerHTML=`
    <div style="background:#07080a;border-radius:40px;border:6px solid #1a1a2a;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,0.8);">
      <div style="padding:12px 20px 6px;display:flex;justify-content:space-between;font-size:10px;font-family:'DM Mono',monospace;color:rgba(255,255,255,0.5);">
        <span>9:41</span><span>▲▲▲ 🔋</span>
      </div>
      <div style="padding:10px 20px 16px;border-bottom:1px solid rgba(255,255,255,0.06);">
        <div style="display:flex;align-items:center;gap:10px;">
          <div style="width:36px;height:36px;border-radius:10px;background:${accent}22;display:flex;align-items:center;justify-content:center;font-family:'Bebas Neue',sans-serif;color:${accent};">${c?getInit(c.name):'PL'}</div>
          <div>
            <div style="font-size:13px;font-weight:700;color:#eceae6;">${liveSessionActive?'TRENING W TOKU':'Plan treningu'}</div>
            <div style="font-size:10px;color:rgba(255,255,255,0.4);">${c?.name||'Klient'}</div>
          </div>
          ${liveSessionActive?`<div style="margin-left:auto;font-family:'Bebas Neue',sans-serif;font-size:18px;color:${accent};" id="live-mock-timer">--:--</div>`:''}
        </div>
        <div style="margin-top:10px;">
          <div style="display:flex;justify-content:space-between;font-size:10px;margin-bottom:4px;">
            <span style="color:rgba(255,255,255,0.4);">Postęp</span>
            <span style="color:${accent};font-weight:700;">${doneCnt}/${total} ćwiczeń</span>
          </div>
          <div style="height:6px;background:rgba(255,255,255,0.06);border-radius:99px;overflow:hidden;">
            <div style="height:100%;background:${accent};width:${pct}%;border-radius:99px;transition:width 0.4s;"></div>
          </div>
        </div>
      </div>
      <div style="padding:12px 16px;max-height:500px;overflow-y:auto;">
        ${liveExercises.length?liveExercises.map((ex,i)=>`
          <div style="margin-bottom:10px;background:${ex.done?'rgba(62,207,178,0.06)':'rgba(255,255,255,0.03)'};border:1px solid ${ex.done?'rgba(62,207,178,0.2)':'rgba(255,255,255,0.06)'};border-radius:14px;padding:12px;">
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:${ex.done?0:8}px;">
              <div style="width:24px;height:24px;border-radius:6px;background:${ex.done?'var(--teal)':'rgba(230,0,0,0.1)'};display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:${ex.done?'#000':accent};flex-shrink:0;">${ex.done?'✓':i+1}</div>
              <div style="font-size:12px;font-weight:700;color:#eceae6;">${ex.name}</div>
            </div>
            ${!ex.done?`<div style="display:flex;gap:5px;">
              ${ex.sets.map(s=>`<div style="flex:1;height:28px;border-radius:6px;background:${s.done?accent+'33':'rgba(255,255,255,0.06)'};border:1px solid ${s.done?accent+'66':'transparent'};display:flex;align-items:center;justify-content:center;font-size:9px;font-family:'DM Mono',monospace;color:${s.done?accent:'rgba(255,255,255,0.3)'};">${s.done?'✓':s.setNo}</div>`).join('')}
            </div>`:''}
          </div>`).join(''):`<div style="text-align:center;padding:30px;color:rgba(255,255,255,0.3);font-size:12px;">Wybierz plan treningowy</div>`}
      </div>
    </div>`;
  if(liveSessionActive){
    const mt=document.getElementById('live-mock-timer');
    if(mt){
      const m=String(Math.floor(liveTimerSec/60)).padStart(2,'0');
      const s=String(liveTimerSec%60).padStart(2,'0');
      mt.textContent=m+':'+s;
    }
  }
}

function liveHistoryExLines(s){
  return (s&&s.exercises||[]).map(ex=>{
    const sets=typeof exerciseLoggedSets==='function'?exerciseLoggedSets(ex):[];
    if(!sets.length)return '';
    const sum=typeof formatLastSetsSummary==='function'?formatLastSetsSummary(sets):'';
    if(!sum)return '';
    return `<div class="live-hist-ex"><span class="live-hist-ex-name">${escHtml(ex.name||'')}</span><span class="live-hist-ex-sets">${escHtml(sum)}</span></div>`;
  }).filter(Boolean).join('');
}
window.liveHistoryExLines=liveHistoryExLines;

function liveHistorySessionsForView(){
  const cid=(typeof liveRef==='function'&&liveRef(0)&&liveRef(0).clientId)||'';
  const cid2=(typeof liveRef==='function'&&liveRef(1)&&liveRef(1).clientId)||'';
  const focus=cid||cid2||'';
  const nameOf=id=>{
    const c=(window.CL||[]).find(x=>x&&x.id===id);
    return(c&&c.name)||'Klient';
  };
  const seen=new Set();
  const all=[];
  const push=s=>{
    if(!s)return;
    if(focus&&s.clientId&&s.clientId!==focus)return;
    if(typeof isLoggedTrainingSession==='function'? !isLoggedTrainingSession(s) : (s.source==='planned'||s.source==='live-draft'))return;
    if(!Array.isArray(s.exercises)||!s.exercises.length)return;
    const id=s.id||((s.date||'')+'|'+(s.clientId||'')+'|'+(s.createdAt||'')+'|'+(s.time||''));
    if(seen.has(id))return;
    seen.add(id);
    all.push(Object.assign({},s,{clientName:s.clientName||nameOf(s.clientId)}));
  };
  (typeof LIVE_HISTORY!=='undefined'?LIVE_HISTORY:(window.LIVE_HISTORY||[])).forEach(push);
  (window.SE||[]).filter(s=>s&&Array.isArray(s.exercises))
    .sort((a,b)=>(b.date||'').localeCompare(a.date||'')||(b.createdAt||'').localeCompare(a.createdAt||'')||(b.time||'').localeCompare(a.time||''))
    .forEach(push);
  return all.slice(0,24);
}
window.liveHistorySessionsForView=liveHistorySessionsForView;

function renderLiveHistory(){
  const container=document.getElementById('live-history-tab');if(!container)return;
  const all=liveHistorySessionsForView();
  const cid=(typeof liveRef==='function'&&liveRef(0)&&liveRef(0).clientId)||'';
  const clientName=cid?(((window.CL||[]).find(c=>c&&c.id===cid)||{}).name||''):'';
  const title=clientName?('HISTORIA — '+clientName):'HISTORIA SESJI';
  container.innerHTML=`
    <div style="font-family:'Bebas Neue',sans-serif;font-size:16px;letter-spacing:1px;margin-bottom:8px;">${escHtml(title)}</div>
    <div style="font-size:11px;color:var(--muted);margin-bottom:16px;">Rozwiń trening, żeby zobaczyć ciężar i powtórzenia z każdej serii.</div>
    ${all.length?`<div class="live-hist-grid">
      ${all.map(s=>{
        const lines=liveHistoryExLines(s);
        const dateLbl=typeof formatHistorySessionDate==='function'&&s.date?formatHistorySessionDate(s.date):(s.date||'');
        const src=typeof sessionSourceLabel==='function'&&s.source?(' · '+sessionSourceLabel(s)):'';
        return `<details class="live-hist-card">
        <summary class="live-hist-sum">
          <div class="live-hist-av">${getInit(s.clientName||'?')}</div>
          <div style="flex:1;min-width:0;">
            <div style="font-size:13px;font-weight:700;">${escHtml(s.clientName||'Klient')}${s.feedback&&typeof sessionRatingEmoji==='function'?' '+sessionRatingEmoji(s.feedback):''}</div>
            <div style="font-size:10px;color:var(--muted);">${escHtml(dateLbl||s.date||'')}${s.time?' '+escHtml(s.time):''}${escHtml(src)}</div>
          </div>
          <div style="font-size:11px;color:var(--muted);white-space:nowrap;">${s.exercises&&s.exercises.length?s.exercises.length+' ćw.':''}</div>
        </summary>
        <div class="live-hist-body">
          <div class="live-hist-kpis">
            <div><strong>${escHtml(String(s.duration||60))}</strong><span>min</span></div>
            <div><strong>${escHtml(String(s.exercises&&s.exercises.length||'—'))}</strong><span>ćw.</span></div>
            <div><strong>${escHtml(String(s.volume||'—'))}</strong><span>kg obj.</span></div>
          </div>
          ${lines||'<div class="live-hist-empty">Brak zapisanych serii (kg × powt.).</div>'}
          ${s.feedback&&typeof sessionRatingLabel==='function'?`<div style="font-size:12px;margin-top:8px;">Ocena: ${escHtml(sessionRatingLabel(s.feedback))}</div>`:''}
          ${s.note?`<div class="live-hist-note">${escHtml(s.note)}</div>`:''}
        </div>
      </details>`;
      }).join('')}
    </div>`:`<div style="text-align:center;padding:60px;color:var(--muted);">
      <div style="font-size:36px;opacity:0.3;margin-bottom:12px;">📊</div>
      <div>${clientName?'Brak zapisanych treningów tego klienta.':'Brak historii sesji. Zacznij trening albo zaimportuj logi.'}</div>
    </div>`}`;
}

window.initLive=initLive;window.setLiveTab=setLiveTab;window.liveLoadClient=liveLoadClient;
window.liveSelectPlan=liveSelectPlan;window.liveQuickAdd=liveQuickAdd;
window.liveStartSession=liveStartSession;window.liveEndSession=liveEndSession;
window.liveToggleSet=liveToggleSet;window.liveToggleCollapse=liveToggleCollapse;
window.liveProgressStats=liveProgressStats;window.renderLiveExercises=renderLiveExercises;
window.liveSetKg=liveSetKg;window.liveSetReps=liveSetReps;window.liveSetRir=liveSetRir;
window.liveAddSet=liveAddSet;window.liveRemoveSet=liveRemoveSet;window.liveSkipEx=liveSkipEx;window.liveAddExercise=liveAddExercise;
window.liveStartRest=liveStartRest;window.liveStartRestCustom=liveStartRestCustom;window.liveFeedback=liveFeedback;
window.liveClientSetField=liveClientSetField;window.liveClientSearchInput=liveClientSearchInput;
window.liveAnySessionActive=liveAnySessionActive;window.liveN=liveN;window.liveRef=liveRef;
window.liveB=liveB;
window.addEventListener('beforeunload',e=>{
  if(liveAnySessionActive()){
    e.preventDefault();
    e.returnValue='';
  }
});

// ════════════════════════════════════════
// RAPORTY POSTĘPÓW
// ════════════════════════════════════════
var repTab='overview';var repClientId=null;
var REP_HISTORY=[];
var repGenerating=false;

function initReports(){
  const sel=document.getElementById('rep-client-sel');
  if(sel){
    sel.innerHTML='<option value="">Wybierz klienta...</option>'+CL.map(c=>`<option value="${escHtml(c.id)}">${escHtml(c.name)}</option>`).join('');
    if(!repClientId&&CL.length){repClientId=CL[0].id;sel.value=repClientId;}
  }
  renderRepOverview();
  renderRepHistory();
  renderRepAuto();
}

function setRepTab(t){
  repTab=t;
  ['overview','generate','history','auto'].forEach(x=>{
    const el=document.getElementById('rep-'+x+'-tab');
    if(el)el.style.display=x===t?(x==='generate'?'flex':'block'):'none';
    document.getElementById('rep-tab-'+x)?.classList.toggle('active',x===t);
  });
  if(t==='overview')renderRepOverview();
  if(t==='history')renderRepHistory();
  if(t==='auto')renderRepAuto();
}

function repLoadClient(){
  const sel=document.getElementById('rep-client-sel');
  repClientId=sel?.value||null;
  renderRepOverview();
}

function renderRepOverview(){
  const el=document.getElementById('rep-overview-tab');if(!el)return;
  const clients=repClientId?CL.filter(c=>c.id===repClientId):CL;
  if(!clients.length){
    el.innerHTML='<div style="text-align:center;padding:60px;color:var(--muted);">Brak klientów</div>';return;
  }

  // summary stats
  const totalReps=REP_HISTORY.length;
  const thisWeek=REP_HISTORY.filter(r=>{const d=new Date(r.date);const n=new Date();return(n-d)<7*86400000;}).length;

  el.innerHTML=`
    <!-- top stats -->
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-bottom:24px;">
      ${[
        {icon:'📄',label:'Raportów wysłanych',val:totalReps,col:'var(--accent)'},
        {icon:'📅',label:'W tym tygodniu',val:thisWeek,col:'var(--blue)'},
        {icon:'✅',label:'Klientów z raportem',val:clients.length,col:'var(--teal)'},
        {icon:'🤖',label:'Automatycznych',val:REP_HISTORY.filter(r=>r.auto).length,col:'var(--purple)'},
      ].map(s=>`<div style="background:var(--s2);border:1px solid var(--border);border-radius:12px;padding:16px;">
        <div style="font-size:20px;margin-bottom:6px;">${s.icon}</div>
        <div style="font-family:'Bebas Neue',sans-serif;font-size:28px;color:${s.col};line-height:1;">${s.val}</div>
        <div style="font-size:11px;color:var(--muted);margin-top:3px;">${s.label}</div>
      </div>`).join('')}
    </div>

    <!-- klienci -->
    <div style="font-family:'Bebas Neue',sans-serif;font-size:16px;letter-spacing:1px;margin-bottom:14px;">Klienci — status raportów</div>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px;">
      ${clients.map(c=>{
        const cSess=SE.filter(s=>s.clientId===c.id);
        const cCheckins=(window.CHECKINS?.[c.id]||[]);
        const lastRep=REP_HISTORY.filter(r=>r.clientId===c.id)[0];
        const daysAgo=lastRep?Math.round((new Date()-new Date(lastRep.date))/86400000):null;
        const statusOk=daysAgo!==null&&daysAgo<8;
        return `<div style="background:var(--s2);border:1px solid ${statusOk?'rgba(62,207,178,0.3)':'var(--border)'};border-radius:12px;padding:16px;">
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:12px;">
            <div style="width:38px;height:38px;border-radius:10px;background:var(--adim);display:flex;align-items:center;justify-content:center;font-family:'Bebas Neue',sans-serif;font-size:16px;color:var(--accent);flex-shrink:0;">${getInit(c.name)}</div>
            <div style="flex:1;">
              <div style="font-size:13px;font-weight:700;">${c.name}</div>
              <div style="font-size:10px;color:var(--muted);">${escHtml(c.goal||'—')} · ${cSess.length} sesji</div>
            </div>
            <span class="pill ${statusOk?'pill-green':'pill-orange'}" style="font-size:9px;">${statusOk?'Aktualny':'Zaległy'}</span>
          </div>
          <div style="display:flex;gap:8px;font-size:11px;color:var(--muted);margin-bottom:12px;">
            <span>📅 ${cSess.length} sesji</span>
            <span>✅ ${cCheckins.length} check-inów</span>
            <span>📄 Ost: ${daysAgo!==null?daysAgo+' dni temu':'Brak'}</span>
          </div>
          <div style="display:flex;gap:6px;">
            <button class="btn btn-ghost btn-sm" style="flex:1;" onclick="repQuickView('${c.id}')">👁 Podgląd</button>
            <button class="btn btn-primary btn-sm" style="flex:1;" onclick="repClientId='${c.id}';document.getElementById('rep-client-sel').value='${c.id}';setRepTab('generate')">📄 Generuj</button>
          </div>
        </div>`;
      }).join('')}
    </div>`;
}

function renderRepHistory(){
  const el=document.getElementById('rep-history-tab');if(!el)return;
  const all=REP_HISTORY;
  el.innerHTML=`
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
      <div style="font-family:'Bebas Neue',sans-serif;font-size:16px;letter-spacing:1px;">Historia wysłanych raportów</div>
      <button class="btn btn-ghost btn-sm" onclick="exportRepHistoryCsv()">⬇ Eksport CSV</button>
    </div>
    ${!all.length?`<div style="text-align:center;padding:60px;color:var(--muted);">
      <div style="font-size:36px;opacity:0.3;margin-bottom:12px;">📄</div>
      <div>Brak wysłanych raportów — pojawią się tu automatycznie po wygenerowaniu pierwszego.</div>
    </div>`:`<div style="background:var(--s2);border:1px solid var(--border);border-radius:12px;overflow:hidden;">
      <div style="display:grid;grid-template-columns:1fr 100px 110px 130px 80px 100px;gap:8px;padding:10px 16px;border-bottom:1px solid var(--border);font-size:9px;font-family:'DM Mono',monospace;color:var(--muted);text-transform:uppercase;">
        <span>Klient</span><span>Typ</span><span>Data</span><span>Kanały</span><span>Status</span><span></span>
      </div>
      ${all.map(r=>`<div style="display:grid;grid-template-columns:1fr 100px 110px 130px 80px 100px;gap:8px;padding:12px 16px;border-bottom:1px solid var(--border);align-items:center;font-size:12px;" onmouseover="this.style.background='rgba(255,255,255,0.02)'" onmouseout="this.style.background=''">
        <span style="font-weight:600;">${r.clientName}</span>
        <span class="pill" style="font-size:9px;background:var(--s3);color:var(--muted);">${r.type}</span>
        <span style="color:var(--muted);">${r.date}</span>
        <div style="display:flex;gap:4px;">${(r.sent||[]).map(s=>({email:'✉️',whatsapp:'💬',app:'📱'}[s]||s)).map(i=>`<span>${i}</span>`).join('')}</div>
        <span class="pill ${r.status==='dostarczony'?'pill-green':'pill-orange'}" style="font-size:9px;">${r.status}</span>
        <button class="btn btn-ghost btn-sm" style="font-size:10px;" onclick="notify('Podgląd raportu')">Podgląd</button>
      </div>`).join('')}
    </div>`}`;
}

const DEFAULT_REP_SCHEDULES=[
  {id:'weekly',label:'Tygodniowy raport postępów',desc:'Co poniedziałek — podsumowanie poprzedniego tygodnia',active:true,time:'Pon 8:00',clients:'active',channels:['email','app']},
  {id:'monthly',label:'Miesięczny raport pełny',desc:'1. dnia miesiąca — pełna analiza z wykresami',active:true,time:'1. mies. 9:00',clients:'premium',channels:['email']},
  {id:'checkin',label:'Raport po check-inie',desc:'Automatycznie po wypełnieniu check-inu przez klienta',active:false,time:'Po check-inie',clients:'all',channels:['app']},
  {id:'quarterly',label:'Kwartalny raport od startu',desc:'Co 3 miesiące od dołączenia klienta',active:false,time:'Co 90 dni',clients:'all',channels:['email','whatsapp']},
];

function getRepSchedules(){
  const S=window.SETTINGS||(window.SETTINGS={});
  if(!S.reports)S.reports={};
  if(!Array.isArray(S.reports.schedules)||!S.reports.schedules.length){
    S.reports.schedules=DEFAULT_REP_SCHEDULES.map(x=>({...x,channels:[...(x.channels||[])]}));
  }
  return S.reports.schedules;
}

function clientsLabel(v){
  return {all:'Wszyscy',active:'Wszyscy aktywni',premium:'Pakiet Premium',inactive:'Nieaktywni'}[v]||v||'Wszyscy';
}
function channelsLabel(arr){
  const map={email:'Email',app:'App',whatsapp:'WhatsApp'};
  return (arr||[]).map(c=>map[c]||c).join(' + ')||'—';
}

function renderRepAuto(){
  const el=document.getElementById('rep-auto-tab');if(!el)return;
  const schedules=getRepSchedules();
  el.innerHTML=`
    <div style="max-width:700px;">
      <div style="font-family:'Bebas Neue',sans-serif;font-size:16px;letter-spacing:1px;margin-bottom:6px;">Automatyczne raporty</div>
      <div style="font-size:12px;color:var(--muted);margin-bottom:12px;">Harmonogram zapisuje się w ustawieniach. Wysyłka e-mail/WhatsApp wymaga backendu — tu zapisujemy reguły i generujemy raport w appce przy logowaniu (jeśli włączone).</div>
      <div style="font-size:11px;color:var(--muted);background:var(--adim);border:1px solid rgba(230,0,0,0.15);border-radius:8px;padding:10px 12px;margin-bottom:20px;">Uwaga: to nie jest cron 24/7. Reguły są sprawdzane gdy otworzysz panel trenera.</div>

      <div style="display:flex;flex-direction:column;gap:12px;margin-bottom:24px;">
        ${schedules.map((a,i)=>`<div style="background:var(--s2);border:1px solid ${a.active?'rgba(230,0,0,0.2)':'var(--border)'};border-radius:12px;padding:16px;display:flex;align-items:center;gap:14px;">
          <label style="position:relative;width:40px;height:22px;flex-shrink:0;cursor:pointer;">
            <input type="checkbox" ${a.active?'checked':''} style="opacity:0;width:0;height:0;" onchange="repToggleAuto(${i},this.checked)">
            <div style="position:absolute;inset:0;background:${a.active?'var(--accent)':'var(--s3)'};border-radius:99px;transition:0.2s;"></div>
            <div style="position:absolute;top:3px;left:${a.active?'21':'3'}px;width:16px;height:16px;background:${a.active?'#000':'var(--muted)'};border-radius:50%;transition:0.2s;"></div>
          </label>
          <div style="flex:1;">
            <div style="font-size:13px;font-weight:700;margin-bottom:2px;">${escHtml(a.label)}</div>
            <div style="font-size:11px;color:var(--muted);">${escHtml(a.desc||'')}</div>
            <div style="display:flex;gap:10px;margin-top:6px;font-size:10px;font-family:'DM Mono',monospace;color:var(--muted2);">
              <span>⏰ ${escHtml(a.time||'')}</span><span>👥 ${escHtml(clientsLabel(a.clients))}</span><span>📤 ${escHtml(channelsLabel(a.channels))}</span>
            </div>
          </div>
          <button class="btn btn-ghost btn-sm" onclick="openRepScheduleEdit(${i})">Edytuj</button>
        </div>`).join('')}
      </div>

      <div style="background:var(--s2);border:1px solid var(--border);border-radius:12px;padding:20px;">
        <div style="font-family:'Bebas Neue',sans-serif;font-size:14px;letter-spacing:1px;margin-bottom:14px;">Ustawienia globalne</div>
        <div class="form-grid">
          <div class="form-field">
            <label class="form-lbl">Domyślny szablon</label>
            <select class="form-select" id="rep-set-template" style="font-size:12px;">
              <option value="dark">🌑 Ciemny (Progress Live)</option>
              <option value="light">☀️ Jasny (profesjonalny)</option>
              <option value="minimal">◻️ Minimalny</option>
            </select>
          </div>
          <div class="form-field">
            <label class="form-lbl">Język raportu</label>
            <select class="form-select" id="rep-set-lang" style="font-size:12px;">
              <option value="pl">🇵🇱 Polski</option>
              <option value="en">🇬🇧 English</option>
            </select>
          </div>
          <div class="form-field">
            <label class="form-lbl">Stopka raportu</label>
            <input type="text" class="form-input" id="rep-set-footer" value="" style="font-size:12px;">
          </div>
          <div class="form-field">
            <label class="form-lbl">Logo w raporcie</label>
            <div style="display:flex;align-items:center;gap:8px;">
              <div style="width:40px;height:40px;border-radius:8px;background:var(--adim);display:flex;align-items:center;justify-content:center;font-size:20px;overflow:hidden;" id="rep-set-logo-prev">⚡</div>
              <span style="font-size:11px;color:var(--muted);">Używa logo z Ustawienia → Marka</span>
            </div>
          </div>
        </div>
        <button class="btn btn-primary btn-sm" onclick="saveRepSettings()">Zapisz ustawienia</button>
      </div>
    </div>`;
  const R=(window.SETTINGS&&window.SETTINGS.reports)||{};
  const tEl=document.getElementById('rep-set-template');if(tEl)tEl.value=R.template||'dark';
  const lEl=document.getElementById('rep-set-lang');if(lEl)lEl.value=R.lang||'pl';
  const fEl=document.getElementById('rep-set-footer');
  if(fEl)fEl.value=R.footer||((window.SETTINGS?.profile?.name||'Trener')+' · Progress Live');
  const logoPrev=document.getElementById('rep-set-logo-prev');
  if(logoPrev&&window.SETTINGS?.brand?.logo)logoPrev.innerHTML='<img src="'+escHtml(window.SETTINGS.brand.logo)+'" style="width:100%;height:100%;object-fit:contain;">';
}

function openRepScheduleEdit(idx){
  const schedules=getRepSchedules();
  const a=schedules[idx];if(!a)return;
  window._repSchedIdx=idx;
  let m=document.getElementById('m-rep-sched');
  if(!m){
    m=document.createElement('div');m.id='m-rep-sched';m.className='modal-ov';
    m.innerHTML=`<div class="modal" style="max-width:460px;">
      <div class="modal-hdr"><div class="modal-title">EDYTUJ HARMONOGRAM</div><button class="modal-close" onclick="closeM('m-rep-sched')">×</button></div>
      <div class="modal-body">
        <div class="form-field"><label class="form-lbl">Nazwa</label><input type="text" class="form-input" id="rs-label"></div>
        <div class="form-field"><label class="form-lbl">Opis</label><textarea class="form-textarea" id="rs-desc" rows="2"></textarea></div>
        <div class="form-field"><label class="form-lbl">Czas / częstotliwość</label><input type="text" class="form-input" id="rs-time" placeholder="np. Pon 8:00"></div>
        <div class="form-field"><label class="form-lbl">Odbiorcy</label>
          <select class="form-select" id="rs-clients">
            <option value="all">Wszyscy</option>
            <option value="active">Wszyscy aktywni</option>
            <option value="premium">Pakiet Premium</option>
            <option value="inactive">Nieaktywni</option>
          </select>
        </div>
        <div class="form-field"><label class="form-lbl">Kanały</label>
          <label style="display:flex;gap:8px;align-items:center;font-size:12px;margin:4px 0;"><input type="checkbox" id="rs-ch-email" style="accent-color:var(--accent);"> Email</label>
          <label style="display:flex;gap:8px;align-items:center;font-size:12px;margin:4px 0;"><input type="checkbox" id="rs-ch-app" style="accent-color:var(--accent);"> App / Inbox</label>
          <label style="display:flex;gap:8px;align-items:center;font-size:12px;margin:4px 0;"><input type="checkbox" id="rs-ch-whatsapp" style="accent-color:var(--accent);"> WhatsApp</label>
        </div>
      </div>
      <div class="modal-footer"><button class="btn btn-ghost" onclick="closeM('m-rep-sched')">Anuluj</button><button class="btn btn-primary" onclick="saveRepScheduleEdit()">Zapisz</button></div>
    </div>`;
    document.body.appendChild(m);
    m.addEventListener('click',e=>{if(e.target===m)m.classList.remove('show');});
  }
  document.getElementById('rs-label').value=a.label||'';
  document.getElementById('rs-desc').value=a.desc||'';
  document.getElementById('rs-time').value=a.time||'';
  document.getElementById('rs-clients').value=a.clients||'all';
  document.getElementById('rs-ch-email').checked=(a.channels||[]).includes('email');
  document.getElementById('rs-ch-app').checked=(a.channels||[]).includes('app');
  document.getElementById('rs-ch-whatsapp').checked=(a.channels||[]).includes('whatsapp');
  openM('m-rep-sched');
}

function saveRepScheduleEdit(){
  const schedules=getRepSchedules();
  const a=schedules[window._repSchedIdx];if(!a)return;
  a.label=document.getElementById('rs-label').value.trim()||a.label;
  a.desc=document.getElementById('rs-desc').value.trim();
  a.time=document.getElementById('rs-time').value.trim();
  a.clients=document.getElementById('rs-clients').value;
  a.channels=[];
  if(document.getElementById('rs-ch-email').checked)a.channels.push('email');
  if(document.getElementById('rs-ch-app').checked)a.channels.push('app');
  if(document.getElementById('rs-ch-whatsapp').checked)a.channels.push('whatsapp');
  if(typeof persistSettingsDoc==='function')persistSettingsDoc();
  closeM('m-rep-sched');
  renderRepAuto();
  notify('✓ Harmonogram zapisany');
}

function repToggleAuto(idx,val){
  const schedules=getRepSchedules();
  if(!schedules[idx])return;
  schedules[idx].active=!!val;
  if(typeof persistSettingsDoc==='function')persistSettingsDoc();
  renderRepAuto();
  notify(val?'✅ Automatyczny raport włączony':'⏸ Automatyczny raport wyłączony');
}
window.openRepScheduleEdit=openRepScheduleEdit;
window.saveRepScheduleEdit=saveRepScheduleEdit;

function saveRepSettings(){
  const S=window.SETTINGS||(window.SETTINGS={});
  if(!S.reports)S.reports={};
  S.reports.template=document.getElementById('rep-set-template')?.value||'dark';
  S.reports.lang=document.getElementById('rep-set-lang')?.value||'pl';
  S.reports.footer=document.getElementById('rep-set-footer')?.value||'';
  if(typeof persistSettingsDoc==='function')persistSettingsDoc();
  else{
    withTrainer(S);
    if(window._db){
      const sid=window._settingsDocId||window._uid||'default';
      window._setDoc(window._doc(window._db,'settings',sid),S,{merge:true}).catch(()=>{});
    }
  }
  notify('✓ Ustawienia raportów zapisane');
}
window.saveRepSettings=saveRepSettings;


function repQuickView(cid){
  repClientId=cid;
  document.getElementById('rep-client-sel').value=cid;
  setRepTab('generate');
  setTimeout(()=>repPreview(),100);
}

function repPreview(){
  if(!repClientId){notify('Wybierz klienta!');return;}
  const c=CL.find(x=>x.id===repClientId);if(!c)return;
  const template=aplGetVal('rep-templates')||'dark';
  renderRepDocument(c,template,false,'');
}

async function repGenerate(){
  if(repGenerating)return;
  if(!repClientId){notify('Wybierz klienta!');return;}
  const c=CL.find(x=>x.id===repClientId);if(!c)return;

  repGenerating=true;
  const area=document.getElementById('rep-preview-area');
  area.innerHTML=`<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;gap:16px;">
    <div class="ai-dot" style="width:16px;height:16px;"></div>
    <div style="font-family:'Bebas Neue',sans-serif;font-size:18px;letter-spacing:2px;color:var(--accent);">AI generuje raport...</div>
    <div style="font-size:12px;color:var(--muted);">Analizuję dane klienta i tworzę spersonalizowane podsumowanie...</div>
  </div>`;

  const sessions=SE.filter(s=>s.clientId===c.id);
  const checkins=(window.CHECKINS?.[c.id]||[]);
  const plans=PL.filter(p=>p.clientId===c.id);
  const trainerNote=document.getElementById('rep-trainer-note')?.value||'';

  const systemPrompt=`Jesteś asystentem trenera personalnego. Generujesz profesjonalne raporty postępów dla klientów.
Odpowiadaj TYLKO w JSON bez markdown:
{
  "headline": "Krótki nagłówek raportu (np. 'Świetny tydzień!')",
  "summary": "2-3 zdania ogólnego podsumowania okresu",
  "achievements": ["Osiągnięcie 1","Osiągnięcie 2","Osiągnięcie 3"],
  "improvements": ["Obszar do poprawy 1","Obszar do poprawy 2"],
  "nextWeekFocus": "Co skupiamy się w kolejnym tygodniu",
  "trainerComment": "Osobisty komentarz trenera (ciepły, motywujący)",
  "motivationScore": 85,
  "progressScore": 78
}`;

  const userMsg=`Klient: ${c.name}, cel: ${c.goal||'—'}, poziom: ${c.level||'—'}
Sesji w tym tygodniu: ${sessions.filter(s=>{const d=new Date(s.date);return(new Date()-d)<7*86400000;}).length}
Łącznie sesji: ${sessions.length}
Check-inów: ${checkins.length}
Ostatni check-in score: ${checkins[checkins.length-1]?.score||'brak'}
Aktywny plan: ${plans[plans.length-1]?.name||'brak'}
${trainerNote?`Notatka trenera: ${trainerNote}`:''}
Wygeneruj raport tygodniowy.`;

  let aiData={headline:'Dobry tydzień!',summary:'Kontynuuj w tym kierunku.',achievements:['Regularne sesje','Dobry check-in'],improvements:['Regeneracja'],nextWeekFocus:'Fokus na nogi',trainerComment:'Świetna robota!',motivationScore:80,progressScore:75};

  try{
    const resp=await fetch('https://anthropic-proxy.teamprogress2018.workers.dev/',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({model:'claude-sonnet-4-20250514',max_tokens:800,system:systemPrompt,messages:[{role:'user',content:userMsg}]})
    });
    const data=await resp.json();
    const raw=data?.content?.[0]?.text||'{}';
    try{aiData=JSON.parse(raw.replace(/```json|```/g,'').trim());}catch(e){const m=raw.match(/\{[\s\S]+\}/);if(m)aiData=JSON.parse(m[0]);}
  }catch(e){}

  const template=aplGetVal('rep-templates')||'dark';
  renderRepDocument(c,template,true,aiData);

  // save to history
  const sentChannels=[];
  if(document.getElementById('rep-send-email')?.checked)sentChannels.push('email');
  if(document.getElementById('rep-send-whatsapp')?.checked)sentChannels.push('whatsapp');
  if(document.getElementById('rep-send-app')?.checked)sentChannels.push('app');
  const repEntry=withTrainer({id:newId('r'),clientId:c.id,clientName:c.name,type:aplGetVal('rep-types')||'weekly',date:new Date().toISOString().split('T')[0],sent:sentChannels,status:'wygenerowany',auto:false});
  // Honest status: email/WhatsApp nie są podłączone — raport jest lokalny + w historii
  const channels=[];
  if(document.getElementById('rep-send-email')?.checked)channels.push('email (lokalnie — wysyłka niepodłączona)');
  if(document.getElementById('rep-send-whatsapp')?.checked)channels.push('WhatsApp (niepodłączone)');
  if(document.getElementById('rep-send-app')?.checked){
    channels.push('aplikacja');
    pushMsg(c.id,'📄 Twój raport postępów jest gotowy — sprawdź u trenera lub w podglądzie.');
    addNotification('report','Raport postępów gotowy!','Raport dla '+c.name+' wygenerowany','reports');
  }
  REP_HISTORY.unshift(repEntry);
  await persistById('reportHistory',repEntry);

  if(channels.length)notify('✅ Raport zapisany dla '+c.name+'. Kanały: '+channels.join(', '));
  else notify('✅ Raport wygenerowany i zapisany w historii');

  repGenerating=false;
}

/** Pokazuje zakres dat tylko dla typu „Niestandardowy”, z domyślnymi ostatnimi 28 dniami. */
function repSyncDateRange(){
  const box=document.getElementById('rep-date-range');if(!box)return;
  const custom=typeof aplGetVal==='function'&&aplGetVal('rep-types')==='custom';
  box.style.display=custom?'':'none';
  if(!custom)return;
  const f=document.getElementById('rep-date-from'),t=document.getElementById('rep-date-to');
  const today=typeof todayYmd==='function'?todayYmd():new Date().toISOString().slice(0,10);
  if(t&&!t.value)t.value=today;
  if(f&&!f.value){const d=new Date(today+'T12:00:00');d.setDate(d.getDate()-27);const p=x=>String(x).padStart(2,'0');f.value=d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());}
}
window.repSyncDateRange=repSyncDateRange;

function renderRepDocument(c,template,hasAI,ai){
  const area=document.getElementById('rep-preview-area');
  const sessions=SE.filter(s=>s.clientId===c.id);
  const checkins=(window.CHECKINS?.[c.id]||[]);
  const plans=PL.filter(p=>p.clientId===c.id);
  const trainerName=getTrainerName();
  const weekSess=sessions.filter(s=>{const d=new Date(s.date);return(new Date()-d)<7*86400000;});
  const isDark=template==='dark';
  const bg=isDark?'#07080a':'#ffffff';
  const text=isDark?'#eceae6':'#1a1a2a';
  const muted=isDark?'rgba(255,255,255,0.45)':'rgba(0,0,0,0.45)';
  const border=isDark?'rgba(255,255,255,0.08)':'rgba(0,0,0,0.1)';
  const accent=(typeof brandAccent==='function'?brandAccent():'#c62828');
  const card=isDark?'rgba(255,255,255,0.04)':'rgba(0,0,0,0.03)';

  const activeSections=[...document.querySelectorAll('.rep-section-check:checked')].map(cb=>cb.value);

  area.innerHTML=`
    <div style="max-width:680px;margin:0 auto;">
      <!-- toolbar -->
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-bottom:12px;">
        <button class="btn btn-ghost btn-sm" onclick="window.print()">🖨 Drukuj</button>
        <button class="btn btn-primary btn-sm" onclick="window.print()">⬇ PDF (przez drukuj)</button>
      </div>

      <!-- dokument -->
      <div id="rep-doc" style="background:${bg};color:${text};border-radius:16px;overflow:hidden;border:1px solid ${border};font-family:'DM Sans',sans-serif;">

        <!-- header -->
        <div style="background:${isDark?'linear-gradient(135deg,#0d0f12,#12151a)':accent+'22'};padding:28px 32px;border-bottom:1px solid ${border};">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;">
            <div>
              <div style="font-family:'Bebas Neue',sans-serif;font-size:11px;letter-spacing:3px;color:${accent};text-transform:uppercase;margin-bottom:6px;">Raport postępów</div>
              <div style="font-family:'Bebas Neue',sans-serif;font-size:32px;letter-spacing:1px;color:${text};">${hasAI&&ai.headline?ai.headline:'Podsumowanie tygodnia'}</div>
              <div style="font-size:12px;color:${muted};margin-top:4px;">${new Date().toLocaleDateString('pl',{weekday:'long',year:'numeric',month:'long',day:'numeric'})}</div>
            </div>
            <div style="text-align:right;">
              <div style="width:56px;height:56px;border-radius:16px;background:${accent}22;display:flex;align-items:center;justify-content:center;font-family:'Bebas Neue',sans-serif;font-size:22px;color:${accent};margin-left:auto;margin-bottom:6px;">${getInit(c.name)}</div>
              <div style="font-size:13px;font-weight:700;">${c.name}</div>
              <div style="font-size:11px;color:${muted};">${trainerName}</div>
            </div>
          </div>
          ${hasAI&&ai.summary?`<div style="margin-top:14px;font-size:13px;line-height:1.7;color:${muted};border-top:1px solid ${border};padding-top:14px;">${ai.summary}</div>`:''}
        </div>

        <div style="padding:28px 32px;">
          ${typeof clientReportSummary==='function'&&typeof clientReportSummaryHTML==='function'?(()=>{
            const kind=typeof aplGetVal==='function'?aplGetVal('rep-types'):'weekly';
            const today=typeof todayYmd==='function'?todayYmd():new Date().toISOString().slice(0,10);
            const p=x=>String(x).padStart(2,'0');
            const back=n=>{const d=new Date(today+'T12:00:00');d.setDate(d.getDate()-(n-1));return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());};
            // Okres zgodny z typem raportu: tydzień, 4 tygodnie, od startu współpracy albo zakres dat.
            let from=back(kind==='weekly'?7:28),to=today;
            if(kind==='custom'){
              const f1=(document.getElementById('rep-date-from')||{}).value||'',t1=(document.getElementById('rep-date-to')||{}).value||'';
              if(f1)from=f1;if(t1)to=t1;
            }else if(kind==='progress'){
              const ymd=v=>{const s=String(v||'').slice(0,10);return /^\d{4}-\d{2}-\d{2}$/.test(s)?s:'';};
              const done=typeof completedWorkouts==='function'?completedWorkouts(c.id):[];
              const firstLogged=done.map(s=>ymd(s&&s.date)).filter(Boolean).sort()[0]||'';
              const start=ymd(c.joinDate)||ymd(c.createdAt)||firstLogged;
              if(start)from=firstLogged&&firstLogged<start?firstLogged:start;
            }
            return clientReportSummaryHTML(clientReportSummary(c.id,from,to),{text,muted,border,accent,surface:card});
          })():''}

          ${activeSections.includes('sessions')?`
          <!-- SESJE -->
          <div style="margin-bottom:24px;">
            <div style="font-family:'Bebas Neue',sans-serif;font-size:14px;letter-spacing:1px;color:${accent};margin-bottom:12px;">📅 SESJE TRENINGOWE</div>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;">
              ${[
                {label:'Sesji w tygodniu',val:weekSess.length||3},
                {label:'Łącznie sesji',val:sessions.length||12},
                {label:'Aktywny plan',val:plans.length?'Tak':'Brak'},
              ].map(s=>`<div style="background:${card};border-radius:10px;padding:14px;border:1px solid ${border};">
                <div style="font-family:'Bebas Neue',sans-serif;font-size:26px;color:${accent};">${s.val}</div>
                <div style="font-size:11px;color:${muted};margin-top:2px;">${s.label}</div>
              </div>`).join('')}
            </div>
          </div>`:''}

          ${activeSections.includes('checkins')&&checkins.length?`
          <!-- CHECK-INY -->
          <div style="margin-bottom:24px;">
            <div style="font-family:'Bebas Neue',sans-serif;font-size:14px;letter-spacing:1px;color:${accent};margin-bottom:12px;">✅ OSTATNI CHECK-IN</div>
            <div style="background:${card};border-radius:10px;padding:16px;border:1px solid ${border};">
              ${checkins.slice(-1).map(ci=>`
                <div style="display:flex;justify-content:space-between;margin-bottom:10px;">
                  <span style="font-size:13px;font-weight:700;">Wynik: ${ci.score||'—'}%</span>
                  <span style="font-size:11px;color:${muted};">${ci.date||''}</span>
                </div>
                <div style="height:8px;background:${border};border-radius:99px;overflow:hidden;">
                  <div style="height:100%;background:${accent};width:${ci.score||70}%;border-radius:99px;"></div>
                </div>`).join('')}
            </div>
          </div>`:''}

          ${activeSections.includes('progress')?`
          <!-- POSTĘPY SIŁOWE -->
          <div style="margin-bottom:24px;">
            <div style="font-family:'Bebas Neue',sans-serif;font-size:14px;letter-spacing:1px;color:${accent};margin-bottom:12px;">📈 POSTĘPY SIŁOWE</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              ${[
                {name:'Przysiad',start:100,current:120},
                {name:'Wyciskanie',start:80,current:95},
                {name:'Martwy ciąg',start:120,current:145},
                {name:'OHP',start:60,current:72},
              ].map(e=>`<div style="background:${card};border-radius:10px;padding:12px;border:1px solid ${border};">
                <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
                  <span style="font-size:12px;font-weight:600;">${e.name}</span>
                  <span style="font-size:12px;color:var(--teal);">↑ +${e.current-e.start} kg</span>
                </div>
                <div style="font-family:'Bebas Neue',sans-serif;font-size:20px;color:${accent};">${e.current} kg</div>
              </div>`).join('')}
            </div>
          </div>`:''}

          ${hasAI&&activeSections.includes('tasks')&&ai.achievements?`
          <!-- OSIĄGNIĘCIA AI -->
          <div style="margin-bottom:24px;">
            <div style="font-family:'Bebas Neue',sans-serif;font-size:14px;letter-spacing:1px;color:${accent};margin-bottom:12px;">⭐ OSIĄGNIĘCIA</div>
            <div style="display:flex;flex-direction:column;gap:6px;">
              ${ai.achievements.map(a=>`<div style="display:flex;gap:10px;padding:10px 12px;background:${card};border-radius:8px;border:1px solid ${border};">
                <span style="color:${accent};">✓</span>
                <span style="font-size:12px;">${a}</span>
              </div>`).join('')}
            </div>
          </div>`:''}

          ${hasAI&&ai.improvements?`
          <!-- DO POPRAWY -->
          <div style="margin-bottom:24px;">
            <div style="font-family:'Bebas Neue',sans-serif;font-size:14px;letter-spacing:1px;color:var(--orange);margin-bottom:12px;">🎯 OBSZARY DO POPRAWY</div>
            <div style="display:flex;flex-direction:column;gap:6px;">
              ${ai.improvements.map(a=>`<div style="display:flex;gap:10px;padding:10px 12px;background:${card};border-radius:8px;border:1px solid ${border};">
                <span style="color:var(--orange);">→</span>
                <span style="font-size:12px;">${a}</span>
              </div>`).join('')}
            </div>
          </div>`:''}

          ${hasAI&&activeSections.includes('plan')&&ai.nextWeekFocus?`
          <!-- PLAN NA KOLEJNY TYDZIEŃ -->
          <div style="margin-bottom:24px;">
            <div style="font-family:'Bebas Neue',sans-serif;font-size:14px;letter-spacing:1px;color:${accent};margin-bottom:10px;">📋 FOKUS NA KOLEJNY TYDZIEŃ</div>
            <div style="background:${accent}15;border:1px solid ${accent}33;border-radius:10px;padding:14px;font-size:13px;line-height:1.7;">${ai.nextWeekFocus}</div>
          </div>`:''}

          ${hasAI&&activeSections.includes('motivation')&&ai.trainerComment?`
          <!-- SŁOWO OD TRENERA -->
          <div style="background:${isDark?'linear-gradient(135deg,#0d0f12,#12151a)':accent+'11'};border:1px solid ${border};border-radius:12px;padding:20px;margin-bottom:24px;">
            <div style="font-size:11px;color:${accent};font-family:'DM Mono',monospace;text-transform:uppercase;margin-bottom:8px;">💬 Słowo od trenera</div>
            <div style="font-size:13px;line-height:1.8;font-style:italic;">"${ai.trainerComment}"</div>
            <div style="margin-top:10px;font-size:11px;color:${muted};">— ${trainerName}</div>
          </div>`:''}

          <!-- footer -->
          <div style="border-top:1px solid ${border};padding-top:16px;display:flex;justify-content:space-between;font-size:10px;color:${muted};">
            <span>${trainerName} · Progress Live</span>
            <span>Wygenerowano ${new Date().toLocaleDateString('pl')}</span>
          </div>
        </div>
      </div>
    </div>`;
}

window.initReports=initReports;window.setRepTab=setRepTab;window.repLoadClient=repLoadClient;
window.repPreview=repPreview;window.repGenerate=repGenerate;
window.repQuickView=repQuickView;window.repToggleAuto=repToggleAuto;

