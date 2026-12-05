/* Progress Vision — porównanie filmów obok siebie i uwagi trenera na filmie (Intelligent Coaching 3.0, etap 3).
 * Ładowany po vision.js (client-video.js daje karty filmów i odtwarzanie z prywatnej ścieżki Storage).
 *
 * Trener (czat → karta filmu → „Porównaj i oznacz”): okno #vc-modal z filmem klienta i — do wyboru — drugim filmem tego
 * samego klienta obok (np. sprzed miesiąca). Wspólne odtwarzanie / pauza, klatka −/+ (0,1 s), tempo 0,25/0,5/1×,
 * „Wyrównaj” (drugi film startuje od miejsca, w którym go zatrzymano). Uwagi: pauza → tekst + opcjonalnie linia / strzałka /
 * okrąg narysowane na klatce (współrzędne 0–1, więc pasują na każdym ekranie). „Zapisz i wyślij klientowi” zapisuje
 * videoNotes/vn_<plik> {id,trainerId,clientId,file,exercise,notes:[{t,text,shapes}],updatedAt} i wysyła wiadomość
 * „📝 Uwagi do filmu techniki…” ze znacznikiem [uwagi:<plik>] (chowany w czacie).
 * Klient: przy tej wiadomości „Zobacz uwagi na filmie” — film zatrzymuje się na każdej uwadze, pokazuje rysunek i tekst.
 * Uwagi pisze trener; aplikacja nic sama nie ocenia (bez procentów i diagnoz). */
(function(){
  'use strict';
  const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const TAG=/\[uwagi:([A-Za-z0-9_.-]{1,120})\]/;
  const MAX_NOTES=30, MAX_TEXT=300, MAX_SHAPES=6, STOP_WIN=0.35;
  const SHAPES={line:'Linia',arrow:'Strzałka',circle:'Okrąg'};
  const VC=window.VC=window.VC||{docs:{}};

  /* ---------- czyste funkcje (test vm) ---------- */
  function vcTime(t){t=Math.max(0,Number(t)||0);const m=Math.floor(t/60),s=t-m*60;return m+':'+(s<10?'0':'')+s.toFixed(1).replace('.',',');}
  function vcClampShape(sh){
    if(!sh||!SHAPES[sh.k]||!Array.isArray(sh.p)||sh.p.length!==4)return null;
    const p=sh.p.map(v=>Math.round(Math.max(0,Math.min(1,Number(v)||0))*1000)/1000);
    return {k:sh.k,p};
  }
  function vcCleanNotes(list){
    return (Array.isArray(list)?list:[]).map(n=>({t:Math.round(Math.max(0,Number(n&&n.t)||0)*10)/10,text:String(n&&n.text||'').trim().slice(0,MAX_TEXT),
      shapes:(Array.isArray(n&&n.shapes)?n.shapes:[]).map(vcClampShape).filter(Boolean).slice(0,MAX_SHAPES)}))
      .filter(n=>n.text||n.shapes.length).sort((a,b)=>a.t-b.t).slice(0,MAX_NOTES);
  }
  function vcExercise(text){const m=/🎥 Film techniki: ([^\n]+)/.exec(String(text||''));return m?m[1].trim().slice(0,120):'Film techniki';}
  function vcMsgText(ex,notes,file){
    const lines=vcCleanNotes(notes).map(n=>vcTime(n.t)+' — '+(n.text||'(zaznaczenie na filmie)'));
    return '📝 Uwagi do filmu techniki: '+ex+'\n'+lines.join('\n')+'\nOtwórz film, żeby zobaczyć zaznaczenia.\n[uwagi:'+file+']';
  }
  /** Najbliższa uwaga, na której film ma się zatrzymać między prev a now (odtwarzanie do przodu). */
  function vcStopAt(notes,prev,now,done){
    if(!(now>prev)||now-prev>1.5)return null;
    return (notes||[]).find((n,i)=>!done.has(i)&&n.t>prev-0.01&&n.t<=now+STOP_WIN)||null;
  }
  function vcFiles(cid){
    const del=window._cvDeleted||{};
    return ((window.MSGS||{})[cid]||[]).filter(m=>m&&!m.out&&typeof cvFileFromText==='function'&&cvFileFromText(m.text))
      .map(m=>({file:cvFileFromText(m.text),ex:vcExercise(m.text),at:m.createdAt||m.date||'',time:m.time||''}))
      .filter(x=>!del[cid+'/'+x.file]).sort((a,b)=>String(b.at).localeCompare(String(a.at)));
  }
  function vcDateLabel(at){const d=new Date(at);if(isNaN(d))return '';return d.getDate()+'.'+String(d.getMonth()+1).padStart(2,'0')+'.'+d.getFullYear();}

  /* ---------- wideo ---------- */
  async function blobUrl(tid,cid,file){
    const key=cid+'/'+file;window._cvUrls=window._cvUrls||{};
    if(window._cvUrls[key])return window._cvUrls[key];
    if(typeof cvStorageReady!=='function'||!cvStorageReady())throw Object.assign(new Error('storage'),{code:'storage'});
    const blob=await window._getBlob(window._storageRef(window._storage,cvPath(tid,cid,file)));
    return window._cvUrls[key]=URL.createObjectURL(blob);
  }
  function errText(e){const c=String(e&&e.code||'');return c.includes('object-not-found')?'Ten film został usunięty.':c.includes('unauthorized')?'Brak dostępu do tego filmu.':c==='storage'?'Odtwarzanie nie jest teraz dostępne. Odśwież aplikację.':'Nie udało się wczytać filmu. Sprawdź połączenie.';}

  /* ---------- okno ---------- */
  const S=()=>window._vc;
  function paneHTML(id,label){
    return `<figure class="vc-pane" data-vc-pane="${id}"><figcaption class="vc-cap">${label}</figcaption>
      <div class="vc-stage"><video playsinline muted preload="auto" data-vc-video="${id}" aria-label="${esc(label.replace(/<[^>]+>/g,''))}"></video>
      <canvas class="vc-canvas" data-vc-canvas="${id}" aria-hidden="true"></canvas><p class="vc-msg" data-vc-msg="${id}" role="status">Wczytuję film…</p></div></figure>`;
  }
  function notesHTML(){
    const s=S();
    if(!s.notes.length)return `<p class="vc-muted">${s.mode==='trainer'?'Zatrzymaj film w ważnym momencie i dodaj uwagę.':'Brak uwag.'}</p>`;
    return `<ol class="vc-notes">${s.notes.map((n,i)=>`<li class="${s.cur===i?'is-on':''}"><button type="button" class="vc-note-go" data-vc="go" data-i="${i}"><b>${vcTime(n.t)}</b> ${esc(n.text||'(zaznaczenie)')}${n.shapes.length?` <small>· ${n.shapes.length} zazn.</small>`:''}</button>
      ${s.mode==='trainer'?`<button type="button" class="vc-x" data-vc="del" data-i="${i}" aria-label="Usuń uwagę z ${vcTime(n.t)}">✕</button>`:''}</li>`).join('')}</ol>`;
  }
  function toolsHTML(){
    const s=S();
    return `<div class="vc-add" data-vc-add>
      <div class="vc-row"><span class="vc-muted">Zaznacz na klatce:</span>${Object.keys(SHAPES).map(k=>`<button type="button" class="vc-tool${s.tool===k?' is-on':''}" aria-pressed="${s.tool===k}" data-vc="tool" data-k="${k}">${SHAPES[k]}</button>`).join('')}
        ${s.draft.length?`<button type="button" class="vc-tool" data-vc="undo-shape">Cofnij zaznaczenie</button>`:''}</div>
      <label class="vc-lbl" for="vc-text">Uwaga w <b data-vc-at>${vcTime(s.at)}</b></label>
      <div class="vc-row"><input id="vc-text" type="text" maxlength="${MAX_TEXT}" placeholder="np. kolana idą do środka — wypchnij je na zewnątrz" value="${esc(s.text)}">
        <button type="button" class="btn btn-primary btn-sm" data-vc="add">Dodaj uwagę</button></div>
      ${s.err?`<p class="vc-err" role="alert">${esc(s.err)}</p>`:''}</div>`;
  }
  function render(){
    const s=S();if(!s)return;
    const other=s.mode==='trainer'?vcFiles(s.cid).filter(x=>x.file!==s.file):[];
    const sel=s.mode==='trainer'?`<label class="vc-lbl" for="vc-cmp">Porównaj z</label><select id="vc-cmp" data-vc-cmp><option value="">— bez porównania —</option>${other.map(x=>`<option value="${esc(x.file)}"${s.fileB===x.file?' selected':''}>${esc(x.ex)} · ${esc(vcDateLabel(x.at)||x.time)}</option>`).join('')}</select>`:'';
    const html=`<div class="vc-modal" id="vc-modal" role="dialog" aria-modal="true" aria-labelledby="vc-h">
      <div class="vc-card"><header class="vc-head"><h2 id="vc-h" tabindex="-1">${s.mode==='trainer'?'Porównaj i oznacz':'Uwagi trenera'} · ${esc(s.ex)}</h2>
        <button type="button" class="vc-close" data-vc="close" aria-label="Zamknij">✕</button></header>
      ${sel}
      <div class="vc-panes${s.fileB?' is-two':''}">${paneHTML('a',s.fileB?'Ten film':esc(s.ex))}${s.fileB?paneHTML('b','Porównanie'):''}</div>
      <div class="vc-ctrl" role="group" aria-label="Sterowanie filmem">
        <button type="button" data-vc="play" class="vc-play">${s.playing?'⏸ Pauza':'▶ Odtwórz'}</button>
        <button type="button" data-vc="step" data-d="-0.1" aria-label="Klatka wstecz">−0,1 s</button>
        <button type="button" data-vc="step" data-d="0.1" aria-label="Klatka dalej">+0,1 s</button>
        <button type="button" data-vc="start" aria-label="Od początku">⟲</button>
        ${[0.25,0.5,1].map(r=>`<button type="button" data-vc="rate" data-r="${r}" class="${s.rate===r?'is-on':''}" aria-pressed="${s.rate===r}">${String(r).replace('.',',')}×</button>`).join('')}
        ${s.fileB&&s.mode==='trainer'?`<button type="button" data-vc="align" title="Drugi film zostaje w miejscu, w którym jest teraz">Wyrównaj</button>`:''}
        <span class="vc-time" data-vc-time aria-live="off">${vcTime(s.at)}</span></div>
      <p class="vc-shown" data-vc-shown aria-live="polite"></p>
      ${s.mode==='trainer'?toolsHTML():''}
      <h3 class="vc-h3">Uwagi${s.notes.length?' ('+s.notes.length+')':''}</h3>${notesHTML()}
      ${s.mode==='trainer'?`<div class="vc-foot">${s.saveMsg?`<p class="vc-muted" role="status">${esc(s.saveMsg)}</p>`:''}
        <button type="button" class="btn btn-primary" data-vc="send"${s.busy||!s.notes.length?' disabled':''}>${s.busy?'Zapisuję…':s.saved?'Zapisz zmiany i wyślij ponownie':'Zapisz i wyślij klientowi'}</button></div>`
        :`<p class="vc-muted">Film zatrzyma się przy każdej uwadze trenera. Pytania? Napisz na czacie.</p>`}
      </div></div>`;
    const old=document.getElementById('vc-modal');
    const keep=old&&s.videosReady;
    if(keep){
      // Filmy zostają (nie przeładowujemy ich) — przerysowujemy wszystko poza scenami.
      const tmp=document.createElement('div');tmp.innerHTML=html;
      const nc=tmp.querySelector('.vc-card'),oc=old.querySelector('.vc-card');
      const panes=oc.querySelector('.vc-panes');nc.querySelector('.vc-panes').replaceWith(panes);
      panes.classList.toggle('is-two',!!s.fileB);
      oc.replaceWith(nc);
    }else{
      if(old)old.remove();
      document.body.insertAdjacentHTML('beforeend',html);
      loadVideos();
    }
    const ti=document.getElementById('vc-text');if(ti)ti.addEventListener('input',e=>{S().text=e.target.value;});
    drawAll();
  }
  async function loadVideos(){
    const s=S();
    for(const id of s.fileB?['a','b']:['a']){
      const v=document.querySelector(`[data-vc-video="${id}"]`),msg=document.querySelector(`[data-vc-msg="${id}"]`);
      if(!v)continue;
      try{
        const url=await blobUrl(s.tid,s.cid,id==='a'?s.file:s.fileB);
        if(S()!==s)return;
        v.src=url;v.playbackRate=s.rate;
        v.addEventListener('loadedmetadata',()=>{if(msg)msg.textContent='';sizeCanvas(id);drawAll();},{once:true});
        v.addEventListener('error',()=>{if(msg)msg.textContent='Nie da się odtworzyć tego pliku w tej przeglądarce.';},{once:true});
        if(id==='a')bindMain(v);
      }catch(e){if(msg)msg.textContent=errText(e);}
    }
    s.videosReady=true;
  }
  function vid(id){return document.querySelector(`[data-vc-video="${id}"]`);}
  function bindMain(v){
    v.addEventListener('timeupdate',onTime);
    v.addEventListener('seeked',()=>{const s=S();if(!s)return;s.at=v.currentTime;syncB();updTime();drawAll();});
    v.addEventListener('ended',()=>{const s=S();if(!s)return;s.playing=false;const b=vid('b');if(b)b.pause();updPlay();});
  }
  function onTime(){
    const s=S();const v=vid('a');if(!s||!v)return;
    const prev=s.at;s.at=v.currentTime;updTime();
    if(s.mode==='client'&&s.playing){
      const n=vcStopAt(s.notes,prev,s.at,s.done);
      if(n){const i=s.notes.indexOf(n);s.done.add(i);pauseAll();v.currentTime=n.t;s.at=n.t;s.cur=i;showNote(i);return;}
    }
    if(!s.playing)return;
    const b=vid('b');if(b&&Math.abs(b.currentTime-(s.at+s.offset))>0.25)b.currentTime=Math.max(0,s.at+s.offset);
  }
  function syncB(){const s=S(),b=vid('b');if(b&&b.readyState>0)b.currentTime=Math.max(0,s.at+s.offset);}
  function updTime(){const s=S();const el=document.querySelector('[data-vc-time]');if(el)el.textContent=vcTime(s.at);const at=document.querySelector('[data-vc-at]');if(at)at.textContent=vcTime(s.at);}
  function updPlay(){const b=document.querySelector('[data-vc="play"]');if(b)b.textContent=S().playing?'⏸ Pauza':'▶ Odtwórz';}
  function pauseAll(){const s=S();s.playing=false;['a','b'].forEach(id=>{const v=vid(id);if(v)v.pause();});updPlay();}
  function playAll(){
    const s=S();const a=vid('a');if(!a||!a.src)return;
    s.cur=-1;showNote(-1);
    if(a.ended||a.currentTime>=a.duration-0.05){a.currentTime=0;s.at=0;s.done=new Set();}
    s.playing=true;syncB();
    ['a','b'].forEach(id=>{const v=vid(id);if(v){v.playbackRate=s.rate;const p=v.play();if(p&&p.catch)p.catch(()=>{});}});
    updPlay();drawAll();
  }
  function seek(t){const s=S(),a=vid('a');if(!a)return;pauseAll();t=Math.max(0,Math.min(a.duration||t,t));a.currentTime=t;s.at=t;syncB();updTime();drawAll();}
  function showNote(i){
    const s=S();const el=document.querySelector('[data-vc-shown]');
    if(el)el.textContent=i>=0&&s.notes[i]?'Uwaga '+vcTime(s.notes[i].t)+': '+(s.notes[i].text||'zaznaczenie na filmie'):'';
    document.querySelectorAll('#vc-modal .vc-notes li').forEach((li,j)=>li.classList.toggle('is-on',j===i));
    drawAll();
  }
  /* ---------- rysowanie ---------- */
  function sizeCanvas(id){
    const v=vid(id),c=document.querySelector(`[data-vc-canvas="${id}"]`);if(!v||!c)return;
    const r=v.getBoundingClientRect(),vw=v.videoWidth||16,vh=v.videoHeight||9;
    // Obszar obrazu w elemencie video (object-fit: contain) — rysunek ma leżeć na obrazie, nie na pasach.
    const sc=Math.min(r.width/vw,r.height/vh),w=vw*sc,h=vh*sc;
    c.style.left=((r.width-w)/2)+'px';c.style.top=((r.height-h)/2)+'px';c.style.width=w+'px';c.style.height=h+'px';
    c.width=Math.max(1,Math.round(w*(window.devicePixelRatio||1)));c.height=Math.max(1,Math.round(h*(window.devicePixelRatio||1)));
  }
  function drawShape(g,sh,W,H,color){
    const [x1,y1,x2,y2]=sh.p.map((v,i)=>v*(i%2?H:W));
    g.strokeStyle=color;g.lineWidth=Math.max(3,W/160);g.lineCap='round';g.beginPath();
    if(sh.k==='circle'){g.ellipse((x1+x2)/2,(y1+y2)/2,Math.abs(x2-x1)/2||4,Math.abs(y2-y1)/2||4,0,0,Math.PI*2);g.stroke();return;}
    g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();
    if(sh.k==='arrow'){const a=Math.atan2(y2-y1,x2-x1),L=Math.max(12,W/30);g.beginPath();g.moveTo(x2,y2);g.lineTo(x2-L*Math.cos(a-0.45),y2-L*Math.sin(a-0.45));g.moveTo(x2,y2);g.lineTo(x2-L*Math.cos(a+0.45),y2-L*Math.sin(a+0.45));g.stroke();}
  }
  function drawAll(){
    const s=S();if(!s)return;
    const c=document.querySelector('[data-vc-canvas="a"]');if(!c||!c.getContext)return;
    const g=c.getContext('2d');if(!g)return;g.clearRect(0,0,c.width,c.height);
    if(s.playing&&s.cur<0)return;
    const near=s.cur>=0?[s.notes[s.cur]]:s.notes.filter(n=>Math.abs(n.t-s.at)<0.15);
    near.forEach(n=>n&&n.shapes.forEach(sh=>drawShape(g,sh,c.width,c.height,'#ffd60a')));
    if(s.mode==='trainer')s.draft.forEach(sh=>drawShape(g,sh,c.width,c.height,'#ff3b30'));
    if(s.drag)drawShape(g,s.drag,c.width,c.height,'#ff3b30');
  }
  function canvasPoint(c,e){const r=c.getBoundingClientRect();return [Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))];}
  document.addEventListener('pointerdown',e=>{
    const c=e.target&&e.target.closest&&e.target.closest('#vc-modal [data-vc-canvas="a"]');const s=S();
    if(!c||!s||s.mode!=='trainer'||!s.tool)return;
    e.preventDefault();pauseAll();const p=canvasPoint(c,e);s.drag={k:s.tool,p:[p[0],p[1],p[0],p[1]]};
    try{c.setPointerCapture(e.pointerId);}catch(x){}
  });
  document.addEventListener('pointermove',e=>{const s=S();if(!s||!s.drag)return;const c=document.querySelector('[data-vc-canvas="a"]');if(!c)return;const p=canvasPoint(c,e);s.drag.p[2]=p[0];s.drag.p[3]=p[1];drawAll();});
  document.addEventListener('pointerup',()=>{
    const s=S();if(!s||!s.drag)return;
    const d=s.drag;s.drag=null;
    if(Math.hypot(d.p[2]-d.p[0],d.p[3]-d.p[1])>0.02&&s.draft.length<MAX_SHAPES)s.draft.push(vcClampShape(d));
    render();
  });
  // Okno zmienia rozmiar (obrót telefonu) — płótno dopasowujemy do obrazu.
  window.addEventListener('resize',()=>{if(S()){sizeCanvas('a');drawAll();}});

  /* ---------- akcje ---------- */
  function open(mode,d){
    const cid=d.cid,file=d.file;if(!cid||!file)return;
    const msg=((window.MSGS||{})[cid]||[]).find(m=>m&&typeof cvFileFromText==='function'&&cvFileFromText(m.text)===file&&!m.out);
    window._vc={mode,cid,tid:d.tid||(mode==='trainer'?window._uid:window._trainerId),file,fileB:'',ex:msg?vcExercise(msg.text):(d.ex||'Film techniki'),
      notes:[],draft:[],tool:'',text:'',at:0,offset:0,rate:1,playing:false,cur:-1,done:new Set(),err:'',saveMsg:'',saved:false,busy:false,videosReady:false,
      opener:document.activeElement};
    render();
    const h=document.getElementById('vc-h');if(h)h.focus();
    loadNotes();
  }
  async function loadNotes(){
    const s=S();const id='vn_'+s.file;
    try{
      if(!window._db||typeof window._getDoc!=='function'||typeof window._doc!=='function')return;
      const snap=await window._getDoc(window._doc(window._db,'videoNotes',id));
      const d=snap&&snap.exists&&snap.exists()?snap.data():null;
      if(S()!==s||!d)return;
      s.notes=vcCleanNotes(d.notes);s.saved=true;VC.docs[id]=d;render();
    }catch(e){if(S()===s&&s.mode==='client'){s.saveMsg='';const el=document.querySelector('[data-vc-shown]');if(el)el.textContent='Nie udało się wczytać uwag. Sprawdź połączenie.';}}
  }
  function close(){
    const s=S();pauseAll();const el=document.getElementById('vc-modal');if(el)el.remove();
    window._vc=null;if(s&&s.opener&&document.contains(s.opener)&&s.opener.focus)s.opener.focus();
  }
  async function send(){
    const s=S();if(!s||s.busy||!s.notes.length)return;
    s.busy=true;s.err='';render();
    const doc={id:'vn_'+s.file,trainerId:window._uid,clientId:s.cid,file:s.file,exercise:s.ex,notes:vcCleanNotes(s.notes),updatedAt:new Date().toISOString()};
    let ok=false;
    try{ok=typeof persistById==='function'&&!!(await persistById('videoNotes',doc));}catch(e){ok=false;}
    if(!ok){s.busy=false;s.saveMsg='Nie udało się zapisać uwag. Sprawdź połączenie i spróbuj ponownie.';render();return;}
    try{if(typeof pushMsg==='function')pushMsg(s.cid,vcMsgText(s.ex,doc.notes,s.file));}catch(e){}
    s.busy=false;s.saved=true;s.saveMsg='Wysłano klientowi. Zobaczy uwagi w czacie przy wiadomości „Uwagi do filmu techniki”.';
    if(typeof notify==='function')notify('Uwagi wysłane klientowi');
    render();
    if(typeof openChat==='function'&&document.getElementById('msg-inp'))try{openChat(s.cid);}catch(e){}
  }
  document.addEventListener('keydown',e=>{
    const s=S();if(!s)return;
    if(e.key==='Escape'){e.preventDefault();close();return;}
    if(e.key==='Enter'&&e.target&&e.target.id==='vc-text'){e.preventDefault();addNote();}
  });
  function addNote(){
    const s=S();const text=String(s.text||'').trim().slice(0,MAX_TEXT);
    if(!text&&!s.draft.length){s.err='Wpisz uwagę albo zaznacz coś na klatce.';render();return;}
    if(s.notes.length>=MAX_NOTES){s.err='Najwyżej '+MAX_NOTES+' uwag na film.';render();return;}
    s.notes=vcCleanNotes(s.notes.concat([{t:s.at,text,shapes:s.draft}]));
    s.draft=[];s.text='';s.err='';s.tool='';s.saveMsg='';render();
    const ti=document.getElementById('vc-text');if(ti)ti.focus();
  }
  document.addEventListener('click',e=>{
    const b=e.target&&e.target.closest&&e.target.closest('#vc-modal [data-vc]');if(!b)return;
    const s=S();if(!s)return;const a=b.dataset.vc;
    if(a==='close')return close();
    if(a==='play')return s.playing?pauseAll():playAll();
    if(a==='step')return seek(s.at+Number(b.dataset.d));
    if(a==='start'){s.done=new Set();return seek(0);}
    if(a==='rate'){s.rate=Number(b.dataset.r);['a','b'].forEach(id=>{const v=vid(id);if(v)v.playbackRate=s.rate;});return render();}
    if(a==='align'){const v=vid('b');if(v)s.offset=v.currentTime-s.at;s.saveMsg='Wyrównano: drugi film '+(s.offset>=0?'+':'−')+vcTime(Math.abs(s.offset))+' względem pierwszego.';return render();}
    if(a==='go'){const i=Number(b.dataset.i);const n=s.notes[i];if(!n)return;s.cur=i;s.done.add(i);seek(n.t);s.cur=i;return showNote(i);}
    if(a==='del'){s.notes.splice(Number(b.dataset.i),1);s.cur=-1;s.saveMsg='';return render();}
    if(a==='tool'){s.tool=s.tool===b.dataset.k?'':b.dataset.k;if(s.tool)pauseAll();return render();}
    if(a==='undo-shape'){s.draft.pop();return render();}
    if(a==='add')return addNote();
    if(a==='send')return send();
  },true);
  document.addEventListener('change',e=>{
    const t=e.target;if(!t||!t.hasAttribute||!t.hasAttribute('data-vc-cmp'))return;
    const s=S();if(!s)return;pauseAll();s.fileB=t.value;s.offset=0;s.videosReady=false;render();
  });

  /* ---------- karty w czacie ---------- */
  const base=window.cvChatCardHTML;
  if(typeof base==='function'&&!base._vc){
    const wrapped=function(m,opt){
      const o=opt||{};
      const nf=TAG.exec(String(m&&m.text||''));
      if(nf){
        // Wiadomość trenera z uwagami: u klienta przycisk „Zobacz uwagi na filmie”, u trenera „Otwórz uwagi”.
        const file=nf[1];const cid=o.viewer==='trainer'?o.clientId:window._clientId;const tid=o.viewer==='trainer'?window._uid:window._trainerId;
        if(!cid||!tid)return '';
        if((window._cvDeleted||{})[cid+'/'+file])return '<div class="cv-card is-deleted">🎥 Film, którego dotyczyły uwagi, został usunięty.</div>';
        return `<div class="cv-card vc-notes-card" data-vc-card="${esc(file)}"><div class="cv-card-row"><span class="cv-card-ico" aria-hidden="true">📝</span><b>Uwagi na filmie</b>
          <button type="button" class="cv-btn" data-act="${o.viewer==='trainer'?'vc-open':'vc-view'}" data-act-stop-prop data-file="${esc(file)}" data-cid="${esc(cid)}" data-tid="${esc(tid)}">${o.viewer==='trainer'?'Otwórz uwagi':'Zobacz uwagi na filmie'}</button></div></div>`;
      }
      const html=base.apply(this,arguments);
      if(!html||o.viewer!=='trainer'||/is-deleted/.test(html))return html;
      const file=typeof cvFileFromText==='function'?cvFileFromText(m&&m.text):'';
      const btn=`<button type="button" class="cv-btn" data-act="vc-open" data-act-stop-prop data-file="${esc(file)}" data-cid="${esc(o.clientId)}" data-tid="${esc(window._uid)}">Porównaj i oznacz</button>`;
      return html.replace(/<\/div>(\s*<div class="cv-player")/,btn+'</div>$1');
    };
    Object.keys(base).forEach(k=>{wrapped[k]=base[k];});wrapped._vc=true;window.cvChatCardHTML=wrapped;
  }
  if(typeof uiAction==='function'){
    uiAction('vc-open',d=>open('trainer',d));
    uiAction('vc-view',d=>open('client',d));
  }

  Object.assign(window,{vcTime,vcCleanNotes,vcClampShape,vcExercise,vcMsgText,vcStopAt,vcFiles,vcOpen:open,vcClose:close});
})();
