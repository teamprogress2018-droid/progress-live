/* Progress Recovery — zabiegi regeneracyjne studia (Intelligent Coaching 3.0, etap 2).
 * Studio ma dwa urządzenia: światło czerwone (fotobiomodulacja LED) i presoterapię (rękawy do drenażu limfatycznego),
 * czynne 08:00–21:00. Trener zakłada zabiegi („Dodaj domyślne zabiegi” — czas, liczba urządzeń, godziny, termin odwołania
 * i lista przeciwwskazań są do zmiany) i włącza rezerwacje konkretnemu klientowi (client.recoveryOn). Wyłączenie niczego
 * nie usuwa — klient tylko przestaje widzieć Regenerację.
 *
 * Dane (reguły w firestore.rules, testy w server/automation/test-tenant-rules.cjs):
 *  - recoveryServices/<id>   {id,trainerId,name,minutes,devices,open,close,cancelHours,active,contra[],note,createdAt}
 *  - recoverySlots/<slotId>  {id,trainerId,serviceId,device,day,start,startTs} — zajętość terminu bez danych klienta;
 *    slotId = <trainerId>_<serviceId>-<urządzenie>_<RRRRMMDDGGMM>, więc dwie osoby nie zajmą jednego urządzenia naraz.
 *  - recoveryBookings/<slotId> {id,trainerId,clientId,serviceId,serviceName,start,startTs,minutes,status,flags[],createdAt}
 *    — slot i rezerwacja zapisywane razem w jednej transakcji. Zaznaczone przeciwwskazanie = status „pending”
 *    (trener potwierdza); bez zgody na dane o zdrowiu zapisujemy tylko ogólną flagę, bez nazwy przeciwwskazania.
 *  - recoveryDoms/doms_<clientId>_<data> {value 0–10} — „zakwasy” (DOMS), tylko przy zgodzie na dane o zdrowiu.
 * Aplikacja nie diagnozuje i nie ocenia wskazań — lista przeciwwskazań służy tylko do decyzji trenera. */
(function(){
  'use strict';
  const esc=s=>typeof csEsc==='function'?csEsc(s):String(s==null?'':s).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const ico=(n,s)=>typeof csIcon==='function'?csIcon(n,s):'';
  const clientById=id=>(window.CL||[]).find(c=>c&&c.id===id)||null;
  if(typeof CS_ICONS==='object'&&!CS_ICONS.leaf)CS_ICONS.leaf='<path d="M5 19c0-8 5-14 15-15-1 10-7 15-15 15z"></path><path d="M5 19l7-7"></path>';
  const DAYS=7;
  const HM=/^([01]\d|2[0-3]):[0-5]\d$/;
  const GENERIC_FLAG='Przeciwwskazanie — szczegóły u trenera';
  const RC_DEFAULTS=[
    {key:'red',name:'Światło czerwone (fotobiomodulacja LED)',minutes:20,devices:1,
      note:'Spokojne leżenie lub stanie przy panelu LED. Zdejmij biżuterię; oczy chroń okularami ze studia.',
      contra:['Ciąża','Padaczka lub napady wywoływane światłem','Leki zwiększające wrażliwość na światło','Choroba nowotworowa w trakcie leczenia','Choroby oczu lub nadwrażliwość na światło']},
    {key:'lymph',name:'Presoterapia — rękawy do drenażu limfatycznego',minutes:30,devices:1,
      note:'Rękawy na nogi lub ręce, uciskają falami. Przyjdź w wygodnym stroju.',
      contra:['Zakrzepica lub jej podejrzenie','Niewydolność serca','Ostry stan zapalny, infekcja lub gorączka','Otwarte rany lub zmiany skórne w miejscu zabiegu','Ciąża','Choroba nowotworowa w trakcie leczenia','Nieuregulowane nadciśnienie']}
  ];

  /* ---------- czyste funkcje (testy vm) ---------- */
  const pad=n=>String(n).padStart(2,'0');
  const ymdOf=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
  const toMin=hm=>{const [h,m]=String(hm).split(':').map(Number);return h*60+m;};
  const fromMin=m=>pad(Math.floor(m/60))+':'+pad(m%60);
  function rcSvcNorm(s){
    s=s||{};
    const n=(v,lo,hi,d)=>{v=Math.round(Number(v));return Number.isFinite(v)&&v>=lo&&v<=hi?v:d;};
    return {...s,minutes:n(s.minutes,5,240,30),devices:n(s.devices,1,6,1),cancelHours:n(s.cancelHours,0,72,12),
      open:HM.test(s.open||'')?s.open:'08:00',close:HM.test(s.close||'')?s.close:'21:00',
      active:s.active!==false,contra:Array.isArray(s.contra)?s.contra.map(x=>String(x||'').trim()).filter(Boolean).slice(0,12):[]};
  }
  function rcSlotId(tid,svcId,device,iso){return tid+'_'+svcId+'-'+device+'_'+String(iso).replace(/[-:T]/g,'');}
  /** Wolne terminy zabiegu w danym dniu: siatka co czas zabiegu od otwarcia do zamknięcia, tylko przyszłe,
   *  dla każdej godziny pierwsze wolne urządzenie. taken = zbiór zajętych slotId. */
  function rcFreeSlots(svc,day,now,taken,tid){
    const s=rcSvcNorm(svc);const out=[];
    const nowMs=(now instanceof Date?now:new Date(now)).getTime();
    for(let m=toMin(s.open);m+s.minutes<=toMin(s.close);m+=s.minutes){
      const hm=fromMin(m);const iso=day+'T'+hm;
      if(new Date(iso).getTime()<=nowMs+15*60000)continue;
      for(let d=0;d<s.devices;d++){
        const id=rcSlotId(tid,s.id,d,iso);
        if(!taken||!taken.has(id)){out.push({id,start:hm,iso,device:d});break;}
      }
    }
    return out;
  }
  function rcCancelDeadline(b,svc){return new Date(rcStartDate(b).getTime()-rcSvcNorm(svc).cancelHours*3600000);}
  function rcStartDate(b){const t=b&&b.startTs;if(t&&typeof t.toDate==='function')return t.toDate();if(t&&t.seconds!=null)return new Date(t.seconds*1000);return new Date(b&&b.start);}
  function rcCanCancel(b,svc,now){return (now||new Date()).getTime()<rcCancelDeadline(b,svc).getTime();}
  function rcBookingFlags(checked,healthOk){if(!checked||!checked.length)return [];return healthOk?checked.slice(0,12).map(x=>String(x).slice(0,120)):[GENERIC_FLAG];}
  const WD=['niedz.','pon.','wt.','śr.','czw.','pt.','sob.'];
  function rcDayLabel(day,now){
    const d=new Date(day+'T12:00');const t=ymdOf(now||new Date());
    const tm=new Date(now||new Date());tm.setDate(tm.getDate()+1);
    if(day===t)return 'Dziś';if(day===ymdOf(tm))return 'Jutro';
    return WD[d.getDay()]+' '+d.getDate()+'.'+pad(d.getMonth()+1);
  }
  function rcWhen(b,now){const d=rcStartDate(b);return rcDayLabel(ymdOf(d),now)+', '+pad(d.getHours())+':'+pad(d.getMinutes());}

  /* ---------- dane klienta ---------- */
  const RC=window.RC=window.RC||{services:[],bookings:[],doms:[],loaded:false,loading:null,err:''};
  const fb=()=>window._db&&typeof window._query==='function'&&typeof window._get==='function';
  function rows(snap){const out=[];snap&&snap.forEach&&snap.forEach(d=>{const x=d.data?d.data():d;out.push({...x,id:x.id||d.id});});return out;}
  async function q(col,filters){
    const w=filters.map(([k,v])=>window._where(k,'==',v));
    return rows(await window._get(window._query(window._col(window._db,col),...w)));
  }
  function meClient(){return (window.CL||[]).find(x=>x.id===window._clientId)||null;}
  function rcOn(c){return !!(c&&c.recoveryOn===true);}
  function rcHealthOk(c){return !(typeof privacyHealthAllowed==='function'&&!privacyHealthAllowed(c));}
  async function rcLoad(force){
    if(!window._clientAppMode||!window._trainerId||!window._clientId||!fb())return RC;
    if(RC.loading)return RC.loading;
    if(RC.loaded&&!force)return RC;
    const tid=window._trainerId,cid=window._clientId,c=meClient();
    RC.loading=(async()=>{
      try{
        const [svc,book]=await Promise.all([q('recoveryServices',[['trainerId',tid]]),q('recoveryBookings',[['trainerId',tid],['clientId',cid]])]);
        RC.services=svc.map(rcSvcNorm).filter(s=>s.active).sort((a,b)=>String(a.name).localeCompare(String(b.name),'pl'));
        RC.bookings=book;
        RC.doms=rcHealthOk(c)?await q('recoveryDoms',[['trainerId',tid],['clientId',cid]]).catch(()=>[]):[];
        RC.loaded=true;RC.err='';
      }catch(e){RC.err='Nie udało się pobrać zabiegów. Sprawdź połączenie.';}
      finally{RC.loading=null;}
      return RC;
    })();
    return RC.loading;
  }
  function rcUpcoming(now){
    const n=(now||new Date()).getTime();
    return RC.bookings.filter(b=>rcStartDate(b).getTime()+(Number(b.minutes)||0)*60000>n).sort((a,b)=>rcStartDate(a)-rcStartDate(b));
  }
  function rcSvcById(id){return RC.services.find(s=>s.id===id)||null;}
  function rcRec(c){const r=c&&c.recoveryRec;if(!r||!r.serviceId)return null;const s=rcSvcById(r.serviceId);return s?{svc:s,note:String(r.note||'')}:null;}
  function rerenderLive(){
    if(document.getElementById('rc-sheet'))return;
    const scr=window._clientLiveScreen||'home';
    if((scr==='home'||scr==='trainer')&&typeof renderClientLive==='function')try{renderClientLive();}catch(e){}
  }
  function kick(){
    if(RC.loaded||RC.loading)return;
    rcLoad().then(()=>{if(RC.loaded&&(RC.services.length||RC.bookings.length))rerenderLive();});
  }

  /* ---------- Dzisiaj i Profil ---------- */
  /** Wiersz „Regeneracja” w „Na dziś”: tylko przy włączonej regeneracji i gdy jest dziś/jutro rezerwacja albo polecenie trenera. */
  function rcTodayRow(c){
    if(!rcOn(c))return null;
    kick();
    if(!RC.loaded||!RC.services.length)return null;
    const up=rcUpcoming()[0];const now=new Date();
    if(up&&rcStartDate(up).getTime()-now.getTime()<36*3600000){
      return {key:'recovery',ico:'leaf',title:'Regeneracja',sub:(up.serviceName||'Zabieg')+' · '+rcWhen(up)+(up.status==='pending'?' · czeka na trenera':''),done:false,act:'Szczegóły',attr:'data-rc-open'};
    }
    const rec=rcRec(c);
    if(rec&&!up)return {key:'recovery',ico:'leaf',title:'Regeneracja',sub:'Trener poleca: '+rec.svc.name,done:false,act:'Zarezerwuj',attr:'data-rc-open'};
    return null;
  }
  function rcHubHTML(c){
    if(!rcOn(c))return '';
    kick();
    if(!RC.loaded)return '';
    if(!RC.services.length&&!RC.bookings.length)return '';
    const up=rcUpcoming()[0];
    const line=up?`<p class="cs-card-text"><b>${esc(up.serviceName||'Zabieg')}</b> · ${esc(rcWhen(up))}${up.status==='pending'?' · czeka na potwierdzenie trenera':''}</p>`
      :`<p class="cs-card-text">Światło czerwone i presoterapia w studiu. Zarezerwuj termin, gdy jesteś po treningu albo czujesz zmęczenie mięśni.</p>`;
    return `<section class="cs-card rc-hub" data-rc-hub aria-labelledby="rc-hub-h">
      <div class="cs-eyebrow" id="rc-hub-h">REGENERACJA</div>${line}
      <button type="button" class="cs-btn cs-btn-secondary" data-rc-open>${up?'Moje zabiegi':'Zarezerwuj zabieg'}</button>
    </section>`;
  }

  /* ---------- okno rezerwacji ---------- */
  const st=()=>window._rc||(window._rc={step:'home'});
  function rcOpen(){
    const c=meClient();if(!rcOn(c))return;
    window._rc={step:'home',opener:document.activeElement};
    rcRender();
    rcLoad(true).then(rcRender);
  }
  function rcClose(){
    const el=document.getElementById('rc-sheet');if(el)el.remove();
    const o=st().opener;window._rc=null;
    if(typeof renderClientLive==='function')try{renderClientLive();}catch(e){}
    if(o&&document.contains(o)&&o.focus)o.focus();
  }
  function btn(attr,label,cls){return `<button type="button" class="cs-btn ${cls||'cs-btn-ghost'}" ${attr}>${label}</button>`;}
  function homeHTML(c){
    const s=st();
    if(RC.loading&&!RC.loaded)return '<p class="rc-muted" aria-live="polite">Wczytuję zabiegi…</p>';
    if(RC.err&&!RC.loaded)return `<p class="pv-err" role="alert">${esc(RC.err)}</p>`;
    const rec=rcRec(c);const up=rcUpcoming();
    const svc=RC.services.map((x,i)=>`<li><button type="button" class="rc-svc${rec&&rec.svc.id===x.id?' is-rec':''}" data-rc="svc" data-i="${i}">
        <span class="rc-svc-ico">${ico('leaf',20)}</span><span class="rc-svc-t"><b>${esc(x.name)}</b><small>${x.minutes} min${rec&&rec.svc.id===x.id?' · poleca trener':''}</small></span>${ico('chevron',16)}</button></li>`).join('');
    const mine=up.map(b=>{
      const can=rcCanCancel(b,rcSvcById(b.serviceId)||{});
      return `<li class="rc-bk"><span class="rc-bk-t"><b>${esc(b.serviceName||'Zabieg')}</b><small>${esc(rcWhen(b))} · ${b.status==='pending'?'czeka na potwierdzenie trenera':'potwierdzone'}</small></span>
        ${can?btn(`data-rc="cancel" data-id="${esc(b.id)}"`,'Odwołaj','cs-btn-ghost rc-mini'):`<small class="rc-muted">Odwołanie tylko przez trenera</small>`}</li>`;
    }).join('');
    const domsOk=rcHealthOk(c);const today=ymdOf(new Date());
    const d=RC.doms.find(x=>x.date===today);
    const doms=domsOk?`<fieldset class="cs-ready-q rc-doms" data-rc-doms><legend>Zakwasy dziś (0 = brak, 10 = bardzo mocne)</legend>
        <div class="rc-doms-opts" role="radiogroup" aria-label="Zakwasy dziś">${Array.from({length:11},(_,v)=>`<button type="button" role="radio" aria-checked="${d&&d.value===v?'true':'false'}" class="${d&&d.value===v?'is-on':''}" data-rc="doms" data-v="${v}">${v}</button>`).join('')}</div>
        ${s.domsMsg?`<p class="rc-muted" aria-live="polite">${esc(s.domsMsg)}</p>`:''}</fieldset>`:'';
    return `${rec&&rec.note?`<p class="rc-rec"><b>Od trenera:</b> ${esc(rec.note)}</p>`:''}
      ${mine?`<h3 class="rc-h">Twoje rezerwacje</h3><ul class="rc-list">${mine}</ul>`:''}
      ${svc?`<h3 class="rc-h">Zarezerwuj</h3><ul class="rc-list">${svc}</ul>`:'<p class="rc-muted">Trener nie dodał jeszcze zabiegów.</p>'}
      ${doms}
      ${s.err?`<p class="pv-err" role="alert">${esc(s.err)}</p>`:''}`;
  }
  function pickHTML(){
    const s=st();const svc=s.svc;const now=new Date();
    const days=Array.from({length:DAYS},(_,i)=>{const d=new Date(now);d.setDate(d.getDate()+i);return ymdOf(d);});
    if(!s.day)s.day=days[0];
    const chips=days.map(d=>`<button type="button" class="rc-day${d===s.day?' is-on':''}" aria-pressed="${d===s.day?'true':'false'}" data-rc="day" data-d="${d}">${esc(rcDayLabel(d,now))}</button>`).join('');
    let slots='';
    if(s.slotsDay!==s.day||s.slotsLoading)slots='<p class="rc-muted" aria-live="polite">Sprawdzam wolne terminy…</p>';
    else if(s.slotsErr)slots=`<p class="pv-err" role="alert">${esc(s.slotsErr)}</p>`;
    else{
      const free=s.free||[];
      slots=free.length?`<div class="rc-slots" role="list">${free.map((x,i)=>`<button type="button" role="listitem" class="rc-slot" data-rc="slot" data-i="${i}">${x.start}</button>`).join('')}</div>`
        :'<p class="rc-muted">Brak wolnych terminów tego dnia. Wybierz inny dzień.</p>';
    }
    return `<p class="rc-sub">${esc(svc.name)} · ${svc.minutes} min · czynne ${esc(svc.open)}–${esc(svc.close)}</p>
      ${svc.note?`<p class="rc-muted">${esc(svc.note)}</p>`:''}
      ${s.err?`<p class="pv-err" role="alert">${esc(s.err)}</p>`:''}
      <div class="rc-days" aria-label="Dzień">${chips}</div>${slots}
      ${btn('data-rc="home"','‹ Wróć')}`;
  }
  function checkHTML(c){
    const s=st();const svc=s.svc;const sl=s.slot;
    const items=svc.contra.map((x,i)=>`<label class="pv-check"><input type="checkbox" data-rc-flag="${i}"${s.flags&&s.flags.includes(x)?' checked':''}><span>${esc(x)}</span></label>`).join('');
    return `<p class="rc-sub"><b>${esc(svc.name)}</b><br>${esc(rcDayLabel(s.day))}, ${esc(sl.start)} · ${svc.minutes} min</p>
      ${items?`<h3 class="rc-h">Czy coś z tego Cię dotyczy?</h3>
      <p class="rc-muted">To nie jest badanie. Jeśli coś zaznaczysz, rezerwacja poczeka na decyzję trenera${rcHealthOk(c)?'':' (bez Twojej zgody na dane o zdrowiu trener zobaczy tylko, że coś zaznaczyłeś)'}. W razie wątpliwości zapytaj lekarza.</p>
      <div class="rc-contra">${items}</div>
      <label class="pv-check"><input type="checkbox" data-rc-none${s.none?' checked':''}><span>Nic z powyższych mnie nie dotyczy</span></label>`:''}
      <p class="rc-muted">Odwołać możesz najpóźniej ${svc.cancelHours} h przed zabiegiem. Zabieg regeneracyjny nie jest zabiegiem medycznym.</p>
      ${s.err?`<p class="pv-err" role="alert">${esc(s.err)}</p>`:''}
      ${btn(`data-rc="book"${s.busy?' disabled':''}`,s.busy?'Rezerwuję…':'Zarezerwuj','cs-btn-primary')}
      ${btn('data-rc="pick"','‹ Inny termin')}`;
  }
  function doneHTML(){
    const b=st().booked||{};
    return `<p class="rc-done" role="status">${b.status==='pending'?'Rezerwacja czeka na potwierdzenie trenera. Dostaniesz odpowiedź w czacie.':'Zarezerwowane. Do zobaczenia w studiu!'}</p>
      <p class="rc-sub"><b>${esc(b.serviceName||'')}</b><br>${esc(b.start?rcWhen(b):'')}</p>
      ${btn('data-rc="home"','Moje zabiegi','cs-btn-secondary')}`;
  }
  function rcRender(){
    const s=window._rc;if(!s)return;
    const c=meClient();
    const title={home:'Regeneracja',pick:'Wybierz termin',check:'Przed zabiegiem',done:'Gotowe'}[s.step]||'Regeneracja';
    const body=s.step==='pick'?pickHTML():s.step==='check'?checkHTML(c):s.step==='done'?doneHTML():homeHTML(c);
    const html=`<div class="pv-gate cs-ready rc-sheet" id="rc-sheet" role="dialog" aria-modal="true" aria-labelledby="rc-h">
      <div class="pv-gate-card"><h2 id="rc-h" tabindex="-1">${esc(title)}</h2>${body}
        <button type="button" class="cs-btn cs-btn-ghost" data-rc="close">Zamknij</button></div></div>`;
    const old=document.getElementById('rc-sheet');
    if(old){const sc=old.querySelector('.pv-gate-card').scrollTop;old.outerHTML=html;const n=document.getElementById('rc-sheet');if(s.keepScroll)n.querySelector('.pv-gate-card').scrollTop=sc;s.keepScroll=false;}
    else document.body.insertAdjacentHTML('beforeend',html);
    const el=document.getElementById('rc-sheet');
    el.addEventListener('change',onChange);
    // Przerysowanie zabiera fokus z przycisku — wraca na tytuł okna (bez przewijania), żeby klawiatura i czytnik zostały w oknie.
    const h=document.getElementById('rc-h');if(h&&!el.contains(document.activeElement))try{h.focus({preventScroll:true});}catch(e){h.focus();}
  }
  async function loadSlots(){
    const s=st();const day=s.day,svc=s.svc;
    s.slotsLoading=true;s.slotsErr='';s.free=null;
    let taken=new Set();
    try{
      const list=await q('recoverySlots',[['trainerId',window._trainerId],['day',day]]);
      taken=new Set(list.map(x=>x.id));
      if(window._rc!==s||s.day!==day)return;
      s.free=rcFreeSlots(svc,day,new Date(),taken,window._trainerId);
    }catch(e){if(window._rc!==s)return;s.slotsErr='Nie udało się sprawdzić terminów. Sprawdź połączenie.';}
    s.slotsLoading=false;s.slotsDay=day;rcRender();
  }
  function onChange(e){
    const s=st();const t=e.target;if(!t||s.step!=='check')return;
    if(t.hasAttribute('data-rc-none')){s.none=t.checked;if(t.checked){s.flags=[];document.querySelectorAll('#rc-sheet [data-rc-flag]').forEach(x=>{x.checked=false;});}}
    else if(t.hasAttribute('data-rc-flag')){
      s.flags=[...document.querySelectorAll('#rc-sheet [data-rc-flag]')].filter(x=>x.checked).map(x=>s.svc.contra[Number(x.dataset.rcFlag)]);
      if(s.flags.length){s.none=false;const n=document.querySelector('#rc-sheet [data-rc-none]');if(n)n.checked=false;}
    }
    s.err='';
  }
  async function rcBook(){
    const s=st();const c=meClient();if(s.busy||!c)return;
    const svc=s.svc,sl=s.slot;const flags=s.flags||[];
    if(svc.contra.length&&!flags.length&&!s.none){s.err='Zaznacz, co Cię dotyczy, albo „Nic z powyższych mnie nie dotyczy”.';rcRender();return;}
    if(!window._db||typeof window._runTransaction!=='function'||!window._Timestamp){s.err='Rezerwacja wymaga internetu. Spróbuj ponownie.';rcRender();return;}
    s.busy=true;s.err='';rcRender();
    const tid=window._trainerId,cid=window._clientId;
    const startTs=window._Timestamp.fromDate(new Date(sl.iso));
    const fl=rcBookingFlags(flags,rcHealthOk(c));
    const slot={id:sl.id,trainerId:tid,serviceId:svc.id,device:sl.device,day:s.day,start:sl.iso,startTs};
    const booking={id:sl.id,trainerId:tid,clientId:cid,serviceId:svc.id,serviceName:String(svc.name).slice(0,120),start:sl.iso,startTs,
      minutes:svc.minutes,status:fl.length?'pending':'booked',flags:fl,createdAt:new Date().toISOString()};
    try{
      await window._runTransaction(window._db,async tx=>{
        tx.set(window._doc(window._db,'recoverySlots',sl.id),slot);
        tx.set(window._doc(window._db,'recoveryBookings',sl.id),booking);
      });
    }catch(e){
      s.busy=false;
      s.err=e&&e.code==='permission-denied'?'Ktoś właśnie zajął ten termin. Wybierz inny.':'Nie udało się zarezerwować. Sprawdź połączenie i spróbuj ponownie.';
      s.step='pick';s.slotsDay=null;rcRender();loadSlots();return;
    }
    RC.bookings=RC.bookings.filter(b=>b.id!==booking.id).concat([booking]);
    s.busy=false;s.booked=booking;s.step='done';rcRender();
    if(typeof csOutboxQueue==='function'){
      const txt='Regeneracja: zarezerwowałem '+booking.serviceName+' — '+rcWhen(booking)+'.'+(booking.status==='pending'?' Zaznaczyłem przeciwwskazanie — proszę o potwierdzenie.':'');
      csOutboxQueue('msg_rc_'+booking.id,txt,'').catch(()=>{});
    }
  }
  async function rcCancel(id){
    const s=st();const b=RC.bookings.find(x=>x.id===id);if(!b||s.busy)return;
    if(!rcCanCancel(b,rcSvcById(b.serviceId)||{})){s.err='Na odwołanie jest już za późno — napisz do trenera.';rcRender();return;}
    s.busy=true;
    try{
      await window._runTransaction(window._db,async tx=>{
        tx.delete(window._doc(window._db,'recoveryBookings',id));
        tx.delete(window._doc(window._db,'recoverySlots',id));
      });
      RC.bookings=RC.bookings.filter(x=>x.id!==id);s.err='';
      if(typeof csOutboxQueue==='function')csOutboxQueue('msg_rc_x_'+id,'Regeneracja: odwołałem '+(b.serviceName||'zabieg')+' — '+rcWhen(b)+'.','').catch(()=>{});
      if(typeof notify==='function')notify('Rezerwacja odwołana');
    }catch(e){s.err='Nie udało się odwołać. Sprawdź połączenie i spróbuj ponownie.';}
    s.busy=false;rcRender();
  }
  async function rcDoms(v){
    const s=st();const c=meClient();if(!c||!rcHealthOk(c))return;
    v=Math.max(0,Math.min(10,Math.round(Number(v))));
    const date=ymdOf(new Date());const id='doms_'+c.id+'_'+date;
    const rec={id,trainerId:window._trainerId,clientId:c.id,date,value:v,createdAt:new Date().toISOString()};
    let ok=false;
    try{if(window._db&&typeof window._setDoc==='function'){await window._setDoc(window._doc(window._db,'recoveryDoms',id),rec);ok=true;}}catch(e){ok=false;}
    if(ok){RC.doms=RC.doms.filter(x=>x.id!==id).concat([rec]);s.domsMsg='Zapisane: '+v+'/10. Trener to zobaczy.';}
    else s.domsMsg='Nie udało się zapisać. Sprawdź połączenie.';
    s.keepScroll=true;rcRender();
  }
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.getElementById('rc-sheet')){e.preventDefault();rcClose();}});
  document.addEventListener('click',e=>{
    const op=e.target&&e.target.closest&&e.target.closest('[data-rc-open]');
    if(op){e.preventDefault();rcOpen();return;}
    const b=e.target&&e.target.closest&&e.target.closest('#rc-sheet [data-rc]');if(!b)return;
    const s=st();const a=b.dataset.rc;
    if(a==='close')return rcClose();
    if(a==='home'){s.step='home';s.err='';return rcRender();}
    if(a==='svc'){const svc=RC.services[Number(b.dataset.i)];if(!svc)return;s.svc=svc;s.day=null;s.slotsDay=null;s.step='pick';s.err='';rcRender();return loadSlots();}
    if(a==='day'){s.day=b.dataset.d;s.slotsDay=null;s.err='';rcRender();return loadSlots();}
    if(a==='pick'){s.step='pick';s.err='';rcRender();return loadSlots();}
    if(a==='slot'){const sl=(s.free||[])[Number(b.dataset.i)];if(!sl)return;s.slot=sl;s.flags=[];s.none=false;s.step='check';s.err='';return rcRender();}
    if(a==='book')return rcBook();
    if(a==='cancel')return rcCancel(b.dataset.id);
    if(a==='doms')return rcDoms(b.dataset.v);
  },true);

  /* ---------- hooki w aplikacji klienta ---------- */
  const baseHub=window.csTrainerHubHTML;
  if(typeof baseHub==='function'&&!baseHub._rc){
    const wrapped=function(c){const html=baseHub.apply(this,arguments);const card=rcHubHTML(c);if(!card)return html;
      const i=html.indexOf('<h2 class="cs-hub-h">');return i<0?html+card:html.slice(0,i)+card+html.slice(i);};
    Object.keys(baseHub).forEach(k=>{wrapped[k]=baseHub[k];});wrapped._rc=true;window.csTrainerHubHTML=wrapped;
  }

  /* ---------- panel trenera (karta w profilu klienta, zakładka Plan) ---------- */
  const T=window.RC_T=window.RC_T||{services:null,byClient:{},edit:null,busy:false,err:''};
  // Zapytania tylko dla klienta z włączoną regeneracją albo po działaniu trenera — zwykłe otwarcie Planu nic nie czyta.
  async function tLoadSvc(){
    if(T.services||!fb()||!window._uid)return T.services;
    try{T.services=(await q('recoveryServices',[['trainerId',window._uid]])).map(rcSvcNorm);}catch(e){T.err='Nie udało się wczytać zabiegów.';}
    return T.services;
  }
  async function tLoad(c){
    if(!fb()||!window._uid||!rcOn(c))return;
    const uid=window._uid;
    try{
      await tLoadSvc();
      const [b,d]=await Promise.all([q('recoveryBookings',[['trainerId',uid],['clientId',c.id]]),q('recoveryDoms',[['trainerId',uid],['clientId',c.id]])]);
      T.byClient[c.id]={bookings:b,doms:d};T.err='';
    }catch(e){T.err='Nie udało się wczytać regeneracji.';}
  }
  function tCardHTML(c){
    const on=rcOn(c);const svcs=T.services||[];const data=T.byClient[c.id];
    const head=`<div class="wu-head"><h3 id="rc-t" class="cp-section-title" style="margin:0;">REGENERACJA</h3>
      <button type="button" class="btn btn-ghost btn-sm" data-act="rc-svc-edit" data-cid="${esc(c.id)}">Zabiegi studia</button></div>`;
    if(T.edit)return `<section class="wu-card rc-card is-editing" id="rc-card" aria-labelledby="rc-t">${head}${tEditHTML()}</section>`;
    const toggle=`<label class="xp-on"><input type="checkbox" data-rc-t="on" data-cid="${esc(c.id)}"${on?' checked':''}> <span><b>Klient może rezerwować zabiegi</b><br><span class="wu-sub">Klient zobaczy Regenerację w Profilu. Wyłączenie nic nie usuwa.</span></span></label>`;
    if(!on)return `<section class="wu-card rc-card" id="rc-card" aria-labelledby="rc-t">${head}${toggle}${T.err?`<p class="wu-err" role="alert">${esc(T.err)}</p>`:''}</section>`;
    if(!data)return `<section class="wu-card rc-card" id="rc-card" aria-labelledby="rc-t">${head}${toggle}<p class="wu-sub">${T.err?esc(T.err):'Wczytuję…'}</p></section>`;
    const rec=c.recoveryRec||{};
    const recRow=svcs.length?`<div class="rc-t-rec"><label class="wu-sub" for="rc-rec-svc">Poleć klientowi</label>
      <select id="rc-rec-svc" data-rc-t="rec"><option value="">— nic —</option>${svcs.filter(s=>s.active).map(s=>`<option value="${esc(s.id)}"${rec.serviceId===s.id?' selected':''}>${esc(s.name)}</option>`).join('')}</select>
      <input type="text" id="rc-rec-note" maxlength="140" placeholder="np. po ciężkich nogach w środę" value="${esc(rec.note||'')}" aria-label="Notatka do polecenia">
      <button type="button" class="btn btn-ghost btn-sm" data-act="rc-rec-save" data-cid="${esc(c.id)}">Zapisz polecenie</button></div>`:'';
    const now=new Date();
    const up=data.bookings.filter(b=>rcStartDate(b).getTime()+(Number(b.minutes)||0)*60000>now.getTime()).sort((a,b)=>rcStartDate(a)-rcStartDate(b));
    const list=up.length?`<ul class="rc-t-list">${up.map(b=>`<li><b>${esc(b.serviceName||'Zabieg')}</b> · ${esc(rcWhen(b,now))}
        ${b.status==='pending'?`<span class="rc-t-pend">Do potwierdzenia${b.flags&&b.flags.length?': '+esc(b.flags.join(', ')):''}</span>
          <button type="button" class="btn btn-primary btn-sm" data-act="rc-approve" data-cid="${esc(c.id)}" data-id="${esc(b.id)}">Potwierdź</button>`:''}
        <button type="button" class="btn btn-ghost btn-sm" data-act="rc-tcancel" data-cid="${esc(c.id)}" data-id="${esc(b.id)}">${b.status==='pending'?'Odrzuć':'Odwołaj'}</button></li>`).join('')}</ul>`
      :'<p class="wu-sub">Brak nadchodzących rezerwacji.</p>';
    const doms=data.doms.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,7);
    const domsHTML=doms.length?`<p class="wu-sub">Zakwasy (0–10): ${doms.map(d=>esc(d.date.slice(5))+' — '+Number(d.value)).join(' · ')}</p>`:'';
    return `<section class="wu-card rc-card" id="rc-card" aria-labelledby="rc-t">${head}${toggle}${recRow}${list}${domsHTML}${T.err?`<p class="wu-err" role="alert">${esc(T.err)}</p>`:''}</section>`;
  }
  function tEditHTML(){
    const e=T.edit;
    if(!e.list.length)return `<p class="wu-sub">Studio nie ma jeszcze zabiegów. Domyślnie: światło czerwone 20 min i presoterapia 30 min, po 1 urządzeniu, 08:00–21:00, odwołanie do 12 h przed. Wszystko zmienisz po dodaniu.</p>
      <div class="wu-actions"><button type="button" class="btn btn-ghost" data-act="rc-svc-cancel">Anuluj</button><button type="button" class="btn btn-primary" data-act="rc-svc-defaults"${T.busy?' disabled':''}>Dodaj domyślne zabiegi</button></div>`;
    const f=(i,k,v,type,extra)=>`<input type="${type}" data-rc-e="${i}.${k}" value="${esc(v)}" ${extra||''}>`;
    return e.list.map((s,i)=>`<fieldset class="rc-t-svc"><legend><label class="xp-on"><input type="checkbox" data-rc-e="${i}.active"${s.active?' checked':''}> <b>${esc(s.name)}</b></label></legend>
        <label>Nazwa ${f(i,'name',s.name,'text','maxlength="120"')}</label>
        <div class="rc-t-grid"><label>Minuty ${f(i,'minutes',s.minutes,'number','min="5" max="240"')}</label><label>Urządzenia ${f(i,'devices',s.devices,'number','min="1" max="6"')}</label>
        <label>Od ${f(i,'open',s.open,'time')}</label><label>Do ${f(i,'close',s.close,'time')}</label><label>Odwołanie (h przed) ${f(i,'cancelHours',s.cancelHours,'number','min="0" max="72"')}</label></div>
        <label>Opis dla klienta <input type="text" data-rc-e="${i}.note" maxlength="200" value="${esc(s.note||'')}"></label>
        <label>Przeciwwskazania (jedno w linii)<textarea data-rc-e="${i}.contra" rows="4">${esc(s.contra.join('\n'))}</textarea></label></fieldset>`).join('')+
      `${T.err?`<p class="wu-err" role="alert">${esc(T.err)}</p>`:''}<div class="wu-actions"><button type="button" class="btn btn-ghost" data-act="rc-svc-cancel">Anuluj</button><button type="button" class="btn btn-primary" data-act="rc-svc-save"${T.busy?' disabled':''}>${T.busy?'Zapisuję…':'Zapisz zabiegi'}</button></div>`;
  }
  function tRender(c){
    if(!c||!c.id)return;
    const host=document.getElementById('rc-card');
    if(host)host.outerHTML=tCardHTML(c);
    else{
      const anchor=document.getElementById('hb-card')||document.getElementById('pai-card')||document.getElementById('xp-card')||document.getElementById('wu-card');
      if(anchor)anchor.insertAdjacentHTML('afterend',tCardHTML(c));
      else{const body=document.getElementById('cp-body');if(!body)return;body.insertAdjacentHTML('beforeend',tCardHTML(c));}
    }
    T.cid=c.id;
  }
  function tRefresh(c){tRender(c);if(!rcOn(c))return;tLoad(c).then(()=>{if(document.getElementById('rc-card')&&T.cid===c.id)tRender(c);});}
  async function tSaveClient(c,patch,msg){
    const prev={recoveryOn:c.recoveryOn,recoveryRec:c.recoveryRec};
    Object.assign(c,patch);
    let ok=false;try{ok=typeof persistById==='function'?!!(await persistById('clients',c)):false;}catch(e){ok=false;}
    if(!ok){Object.assign(c,prev);T.err='Nie udało się zapisać. Sprawdź połączenie.';}else{T.err='';if(msg&&typeof notify==='function')notify(msg);}
    tRender(c);
  }
  document.addEventListener('change',e=>{
    const t=e.target;if(!t||!t.closest||!t.closest('#rc-card'))return;
    if(t.dataset.rcT==='on'){const c=clientById(t.dataset.cid);if(c)tToggle(c,t.checked);}
    const k=t.dataset.rcE;
    if(k&&T.edit){const [i,f]=k.split('.');const s=T.edit.list[Number(i)];if(!s)return;
      s[f]=t.type==='checkbox'?t.checked:f==='contra'?t.value.split('\n').map(x=>x.trim()).filter(Boolean):t.type==='number'?Number(t.value):t.value;}
  },true);
  document.addEventListener('input',e=>{
    const t=e.target;const k=t&&t.dataset&&t.dataset.rcE;if(!k||!T.edit||t.type==='checkbox')return;
    const [i,f]=k.split('.');const s=T.edit.list[Number(i)];if(!s)return;
    s[f]=f==='contra'?t.value.split('\n').map(x=>x.trim()).filter(Boolean):t.type==='number'?Number(t.value):t.value;
  },true);
  async function tToggle(c,on){
    if(on){
      const svcs=await tLoadSvc();
      if(!svcs||!svcs.some(x=>x.active)){T.err=T.err||'Najpierw dodaj zabiegi studia (przycisk „Zabiegi studia”).';tRender(c);return;}
    }
    await tSaveClient(c,{recoveryOn:on},on?'Regeneracja włączona dla klienta':'Regeneracja wyłączona (dane zostają)');
    if(on)tRefresh(c);
  }
  function tValidate(list){
    for(const s of list){
      if(!String(s.name||'').trim())return 'Każdy zabieg musi mieć nazwę.';
      if(!HM.test(s.open||'')||!HM.test(s.close||'')||s.open>=s.close)return s.name+': godzina „od” musi być wcześniejsza niż „do”.';
      const m=Number(s.minutes);if(!(m>=5&&m<=240))return s.name+': czas zabiegu 5–240 minut.';
      if(toMin(s.close)-toMin(s.open)<m)return s.name+': zabieg nie mieści się w godzinach.';
    }
    return '';
  }
  async function tPersist(list){
    let ok=true;
    for(const s of list){try{ok=!!(await persistById('recoveryServices',s))&&ok;}catch(e){ok=false;}}
    return ok;
  }
  if(typeof uiAction==='function'){
    uiAction('rc-svc-edit',async d=>{const c=clientById(d.cid);if(!c)return;await tLoadSvc();if(!T.services)return tRender(c);T.edit={list:(T.services||[]).map(s=>({...s,contra:s.contra.slice()}))};T.err='';tRender(c);});
    uiAction('rc-svc-cancel',()=>{const c=clientById(T.cid);T.edit=null;T.err='';if(c)tRender(c);});
    uiAction('rc-svc-defaults',async()=>{
      const c=clientById(T.cid);if(!c||T.busy)return;const uid=window._uid;const now=new Date().toISOString();
      const list=RC_DEFAULTS.map(x=>({id:'rcs_'+uid+'_'+x.key,trainerId:uid,name:x.name,minutes:x.minutes,devices:x.devices,open:'08:00',close:'21:00',cancelHours:12,active:true,contra:x.contra.slice(),note:x.note,createdAt:now}));
      T.busy=true;tRender(c);const ok=await tPersist(list);T.busy=false;
      if(!ok){T.err='Nie udało się zapisać zabiegów.';tRender(c);return;}
      T.services=list.map(rcSvcNorm);T.edit={list:T.services.map(s=>({...s,contra:s.contra.slice()}))};T.err='';tRender(c);
      if(typeof notify==='function')notify('Dodano zabiegi — sprawdź czasy i przeciwwskazania');
    });
    uiAction('rc-svc-save',async()=>{
      const c=clientById(T.cid);if(!c||T.busy||!T.edit)return;
      const list=T.edit.list.map(s=>({...s,name:String(s.name||'').trim().slice(0,120),note:String(s.note||'').trim().slice(0,200),minutes:Number(s.minutes),devices:Math.max(1,Math.min(6,Number(s.devices)||1)),cancelHours:Math.max(0,Math.min(72,Number(s.cancelHours)||0)),contra:(s.contra||[]).slice(0,12),updatedAt:new Date().toISOString()}));
      const err=tValidate(list);if(err){T.err=err;tRender(c);return;}
      T.busy=true;tRender(c);const ok=await tPersist(list);T.busy=false;
      if(!ok){T.err='Nie udało się zapisać zabiegów.';tRender(c);return;}
      T.services=list.map(rcSvcNorm);T.edit=null;T.err='';tRender(c);if(typeof notify==='function')notify('Zabiegi zapisane');
    });
    uiAction('rc-rec-save',d=>{
      const c=clientById(d.cid);if(!c)return;
      const sid=(document.getElementById('rc-rec-svc')||{}).value||'';const note=String((document.getElementById('rc-rec-note')||{}).value||'').trim().slice(0,140);
      tSaveClient(c,{recoveryRec:sid?{serviceId:sid,note,at:new Date().toISOString()}:null},sid?'Polecenie zapisane':'Polecenie usunięte');
    });
    uiAction('rc-approve',async d=>{
      const c=clientById(d.cid);const data=c&&T.byClient[c.id];const b=data&&data.bookings.find(x=>x.id===d.id);if(!b)return;
      const next={...b,status:'booked',approvedAt:new Date().toISOString()};
      let ok=false;try{ok=!!(await persistById('recoveryBookings',next));}catch(e){ok=false;}
      if(ok){Object.assign(b,next);T.err='';if(typeof notify==='function')notify('Rezerwacja potwierdzona — daj znać klientowi');}else T.err='Nie udało się potwierdzić.';
      tRender(c);
    });
    uiAction('rc-tcancel',async d=>{
      const c=clientById(d.cid);const data=c&&T.byClient[c.id];if(!data)return;
      let ok=false;
      try{await window._runTransaction(window._db,async tx=>{tx.delete(window._doc(window._db,'recoveryBookings',d.id));tx.delete(window._doc(window._db,'recoverySlots',d.id));});ok=true;}catch(e){ok=false;}
      if(ok){data.bookings=data.bookings.filter(x=>x.id!==d.id);T.err='';if(typeof notify==='function')notify('Termin zwolniony — napisz do klienta');}else T.err='Nie udało się odwołać.';
      tRender(c);
    });
  }
  const origPlan=window.renderCPPlan;
  if(typeof origPlan==='function'&&!origPlan._rc){
    const wrapped=function(c){const r=origPlan.apply(this,arguments);try{if(c&&c.id&&!window._clientAppMode){T.edit=null;tRefresh(c);}}catch(e){}return r;};
    Object.keys(origPlan).forEach(k=>{wrapped[k]=origPlan[k];});wrapped._rc=true;window.renderCPPlan=wrapped;
  }

  Object.assign(window,{RC_DEFAULTS,rcSvcNorm,rcSlotId,rcFreeSlots,rcCanCancel,rcCancelDeadline,rcBookingFlags,rcDayLabel,
    rcTodayRow,rcHubHTML,rcOpen,rcClose,rcLoad,rcBook,rcCancel,rcDoms,rcTCardHTML:tCardHTML,rcTRender:tRender});
})();
