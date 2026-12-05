/* „Zjedzone” — klient odhacza posiłki z planu żywienia (Intelligent Coaching 3.0, etap 3). Ładowany po plan-client-client.js.
 *
 * Klient: pod kartą „Jedzenie na dziś” (Dzisiaj) i na górze ekranu Dieta blok „Zjedzone dziś” — posiłki z dzisiejszego
 * dnia planu (tydzień: posiłki dnia; propozycje do wyboru: pory posiłków; jadłospis z kalkulatora: pory wg liczby
 * posiłków), przy każdym „Zjedzone” / „Inaczej” / „Pominięte” (drugie dotknięcie cofa). Plan z samymi nawykami — bez bloku.
 * Zapis: mealLogs/ml_<clientId>_<RRRR-MM-DD> {id,trainerId,clientId,date,eaten[],swapped[],skipped[],total,updatedAt}
 * (reguła mealLogValid). Bez internetu wpis czeka w localStorage `pl_ml_pending_v1:<clientId>` i idzie po powrocie sieci.
 * Trener: profil klienta → Plan, karta #ml-card „Zjedzone — ostatnie 7 dni” (tylko gdy klient ma zatwierdzony plan
 * żywienia; wtedy jedno zapytanie). Liczymy tylko to, co klient zaznaczył — bez kalorii z odhaczeń i bez ocen. */
(function(){
  'use strict';
  const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const STATES={eaten:'Zjedzone',swapped:'Inaczej',skipped:'Pominięte'};
  const TEXT_MEALS={3:['Śniadanie','Obiad','Kolacja'],4:['Śniadanie','II śniadanie','Obiad','Kolacja'],
    5:['Śniadanie','II śniadanie','Obiad','Podwieczorek','Kolacja'],6:['Śniadanie','II śniadanie','Obiad','Podwieczorek','Kolacja','Przekąska wieczorna']};
  const pad=n=>String(n).padStart(2,'0');
  const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
  const todayIdx=d=>((d||new Date()).getDay()+6)%7;

  /* ---------- czyste funkcje (test vm) ---------- */
  /** Posiłki na dany dzień z zatwierdzonego planu. */
  function mlMealsFor(plan,textDiet,date){
    const uniq=a=>[...new Set(a.map(x=>String(x||'').trim().slice(0,60)).filter(Boolean))].slice(0,12);
    if(plan){
      if(plan.form==='habits')return [];
      if(plan.form==='flex')return uniq((plan.flex||[]).map(s=>s.s));
      const days=plan.days||[];if(!days.length)return [];
      const d=days[Math.min(todayIdx(date),days.length-1)];
      return uniq((d&&d.m||[]).map(m=>m.n));
    }
    if(textDiet){
      const n=Number(textDiet.prefs&&textDiet.prefs.meals)||Number(textDiet.meals)||4;
      return (TEXT_MEALS[Math.max(3,Math.min(6,n))]||TEXT_MEALS[4]).slice();
    }
    return [];
  }
  function mlState(log,meal){if(!log)return '';for(const k of Object.keys(STATES))if((log[k]||[]).includes(meal))return k;return '';}
  /** Nowy wpis po dotknięciu: ten sam stan = cofnięcie. */
  function mlToggle(log,meal,state,meals){
    const out={eaten:[],swapped:[],skipped:[]};
    Object.keys(out).forEach(k=>{out[k]=(log&&log[k]||[]).filter(x=>x!==meal&&meals.includes(x));});
    if(mlState(log,meal)!==state&&STATES[state])out[state].push(meal);
    return out;
  }
  function mlSummary(log,total){
    const e=(log&&log.eaten||[]).length,s=(log&&log.swapped||[]).length,k=(log&&log.skipped||[]).length;
    return {eaten:e,swapped:s,skipped:k,marked:e+s+k,total:Number(total)||0};
  }
  function mlWeek(logs,today){
    const out=[];const t=today||new Date();
    for(let i=0;i<7;i++){const d=new Date(t);d.setDate(d.getDate()-i);const key=ymd(d);out.push({date:key,log:(logs||[]).find(x=>x&&x.date===key)||null});}
    return out;
  }

  /* ---------- klient ---------- */
  const ML=window.ML=window.ML||{logs:{},loading:{},err:''};
  function me(){return typeof pkcMe==='function'?pkcMe():(window.CL||[]).find(x=>x.id===window._clientId)||null;}
  function mealsToday(c){
    const plan=typeof pkcPlanOf==='function'?pkcPlanOf(c):null;
    const text=!plan&&typeof pkcTextDietOf==='function'?pkcTextDietOf(c):null;
    return mlMealsFor(plan,text,new Date());
  }
  const pendKey=cid=>'pl_ml_pending_v1:'+cid;
  function pendGet(cid){try{return JSON.parse(localStorage.getItem(pendKey(cid))||'null');}catch(e){return null;}}
  function pendSet(cid,doc){try{if(doc)localStorage.setItem(pendKey(cid),JSON.stringify(doc));else localStorage.removeItem(pendKey(cid));}catch(e){}}
  const fb=()=>window._db&&typeof window._query==='function'&&typeof window._get==='function';
  async function load(c,date){
    const id='ml_'+c.id+'_'+date;
    if(ML.logs[id]!==undefined||ML.loading[id]||!fb()||!window._trainerId)return;
    ML.loading[id]=true;
    try{
      const snap=await window._get(window._query(window._col(window._db,'mealLogs'),window._where('trainerId','==',window._trainerId),window._where('clientId','==',c.id),window._where('date','==',date)));
      let doc=null;snap.forEach(d=>{doc=d.data();});
      const p=pendGet(c.id);if(p&&p.id===id)doc=p;
      ML.logs[id]=doc;
    }catch(e){const p=pendGet(c.id);ML.logs[id]=p&&p.id===id?p:null;}
    ML.loading[id]=false;
    rerender();
  }
  function rerender(){
    const scr=window._clientLiveScreen||'home';
    if((scr==='home'||scr==='food')&&typeof renderClientLive==='function'&&!document.querySelector('.pv-gate,#vc-modal'))try{renderClientLive();}catch(e){}
  }
  async function save(doc){
    if(!window._db||typeof window._setDoc!=='function'||typeof window._doc!=='function'||navigator.onLine===false){pendSet(doc.clientId,doc);return false;}
    try{await window._setDoc(window._doc(window._db,'mealLogs',doc.id),doc);pendSet(doc.clientId,null);return true;}
    catch(e){pendSet(doc.clientId,doc);return false;}
  }
  window.addEventListener('online',()=>{const c=me();const p=c&&pendGet(c.id);if(p)save(p).then(ok=>{if(ok)rerender();});});
  function blockHTML(c,where){
    if(!window._clientAppMode||!c)return '';
    const meals=mealsToday(c);if(!meals.length)return '';
    const date=ymd(new Date());const id='ml_'+c.id+'_'+date;
    if(ML.logs[id]===undefined){load(c,date);return '';}
    const log=ML.logs[id];const sm=mlSummary(log,meals.length);
    const pend=pendGet(c.id);const waiting=pend&&pend.id===id;
    return `<section class="cs-card cs-card-flat ml-card" data-ml="${where}" aria-labelledby="ml-h-${where}">
      <div class="ml-head"><h2 class="cs-card-title cs-card-title-sm" id="ml-h-${where}">Zjedzone dziś</h2><span class="ml-count" data-ml-count>${sm.eaten} z ${sm.total}</span></div>
      <ul class="ml-list">${meals.map(m=>{const st=mlState(log,m);return `<li class="ml-row${st?' is-'+st:''}"><span class="ml-name">${esc(m)}</span>
        <span class="ml-btns" role="group" aria-label="${esc(m)}">${Object.keys(STATES).map(k=>`<button type="button" class="ml-b${st===k?' is-on':''}" aria-pressed="${st===k}" data-ml-meal="${esc(m)}" data-ml-st="${k}">${STATES[k]}</button>`).join('')}</span></li>`;}).join('')}</ul>
      <p class="ml-note" aria-live="polite">${waiting?'Zapisano w telefonie — wyślę, gdy wróci internet.':sm.swapped?'„Inaczej” = zjadłeś coś innego niż w planie. Trener to zobaczy.':'Trener widzi, co zaznaczysz.'}</p></section>`;
  }
  document.addEventListener('click',async e=>{
    const b=e.target&&e.target.closest&&e.target.closest('[data-ml-meal]');if(!b)return;
    e.preventDefault();
    const c=me();if(!c)return;
    const meals=mealsToday(c);const meal=b.dataset.mlMeal,st=b.dataset.mlSt;if(!meals.includes(meal))return;
    const date=ymd(new Date());const id='ml_'+c.id+'_'+date;
    const next=mlToggle(ML.logs[id],meal,st,meals);
    const doc={id,trainerId:window._trainerId,clientId:c.id,date,...next,total:meals.length,updatedAt:new Date().toISOString()};
    ML.logs[id]=doc;
    const where=(b.closest('[data-ml]')||{}).dataset;const focusKey=where&&where.ml;
    const refocus=()=>{const again=document.querySelector(`[data-ml="${focusKey}"] [data-ml-meal="${CSS.escape(meal)}"][data-ml-st="${st}"]`);if(again)again.focus();};
    rerender();refocus();
    await save(doc);rerender();refocus();
  },true);

  const baseToday=window.pkcTodayCardHTML;
  if(typeof baseToday==='function'&&!baseToday._ml){
    const w=function(c){const h=baseToday.apply(this,arguments);return h?h+blockHTML(c,'today'):h;};w._ml=true;window.pkcTodayCardHTML=w;
  }
  const baseFood=window.pkcFoodHTML;
  if(typeof baseFood==='function'&&!baseFood._ml){
    const w=function(c){const h=baseFood.apply(this,arguments);const blk=blockHTML(c,'food');if(!blk||!h)return h;
      const i=h.indexOf('</header>');if(i>=0)return h.slice(0,i+9)+blk+h.slice(i+9);
      const j=h.indexOf('>');return h.slice(0,j+1)+blk+h.slice(j+1);};
    w._ml=true;window.pkcFoodHTML=w;
  }

  /* ---------- trener ---------- */
  const T=window.ML_T=window.ML_T||{byClient:{},err:''};
  function dayLabel(key){const d=new Date(key+'T12:00');return ['niedz.','pon.','wt.','śr.','czw.','pt.','sob.'][d.getDay()]+' '+d.getDate()+'.'+pad(d.getMonth()+1);}
  function cardHTML(c){
    const data=T.byClient[c.id];
    const head='<h3 id="ml-t" class="cp-section-title" style="margin:0;">ZJEDZONE — OSTATNIE 7 DNI</h3>';
    if(!data)return `<section class="wu-card ml-tcard" id="ml-card" aria-labelledby="ml-t">${head}<p class="wu-sub">${T.err?esc(T.err):'Wczytuję…'}</p></section>`;
    const week=mlWeek(data,new Date());
    const any=week.some(x=>x.log);
    const rows=week.map(x=>{
      if(!x.log)return `<li><b>${esc(dayLabel(x.date))}</b> <span class="wu-sub">— nic nie zaznaczono</span></li>`;
      const s=mlSummary(x.log,x.log.total);
      return `<li><b>${esc(dayLabel(x.date))}</b> · zjedzone ${s.eaten} z ${s.total}${s.swapped?` · inaczej: ${esc(x.log.swapped.join(', '))}`:''}${s.skipped?` · pominięte: ${esc(x.log.skipped.join(', '))}`:''}</li>`;
    }).join('');
    return `<section class="wu-card ml-tcard" id="ml-card" aria-labelledby="ml-t">${head}
      ${any?`<ul class="ml-tlist">${rows}</ul>`:'<p class="wu-sub">Klient jeszcze nic nie zaznaczył w „Zjedzone dziś”.</p>'}
      <p class="wu-sub">To, co klient sam zaznaczył w aplikacji — bez liczenia kalorii.</p></section>`;
  }
  function tRender(c){
    const host=document.getElementById('ml-card');
    if(host){host.outerHTML=cardHTML(c);return;}
    const body=document.getElementById('cp-body');if(!body)return;
    const anchor=document.getElementById('rc-card')||document.getElementById('hb-card');
    if(anchor)anchor.insertAdjacentHTML('afterend',cardHTML(c));else body.insertAdjacentHTML('beforeend',cardHTML(c));
  }
  async function tLoad(c){
    try{
      const snap=await window._get(window._query(window._col(window._db,'mealLogs'),window._where('trainerId','==',window._uid),window._where('clientId','==',c.id)));
      const rows=[];snap.forEach(d=>rows.push(d.data()));T.byClient[c.id]=rows;T.err='';
    }catch(e){T.err='Nie udało się wczytać „Zjedzone”.';}
  }
  const origPlan=window.renderCPPlan;
  if(typeof origPlan==='function'&&!origPlan._ml){
    const w=function(c){const r=origPlan.apply(this,arguments);
      try{if(c&&c.id&&!window._clientAppMode&&typeof pkcHasDiet==='function'&&pkcHasDiet(c)&&fb()&&window._uid){tRender(c);tLoad(c).then(()=>{if(document.getElementById('ml-card'))tRender(c);});}}catch(e){}
      return r;};
    Object.keys(origPlan).forEach(k=>{w[k]=origPlan[k];});w._ml=true;window.renderCPPlan=w;
  }

  Object.assign(window,{mlMealsFor,mlState,mlToggle,mlSummary,mlWeek,mlBlockHTML:blockHTML,mlTCardHTML:cardHTML});
})();
