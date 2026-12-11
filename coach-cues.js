/**
 * Prowadzenie treningu krok po kroku — wskazówki techniczne zatwierdzane przez trenera.
 *
 * Wspólne (trener i klient):
 *  - ccKey(nazwa) — klucz dopasowania nazwy ćwiczenia (małe litery, bez podwójnych spacji, ’ → '),
 *  - ccFind(nazwa) — wskazówki dla ćwiczenia z window.EX_CUES (klient ma tylko zatwierdzone),
 *  - ccValidate(cue) — zasady pisania: 1–3 zdania „Przygotuj się”, 1–3 „W ruchu”, opcjonalne „Uważaj”, do 60 znaków.
 *
 * Trener:
 *  - panel „Wskazówki do ćwiczeń” (Biblioteka → „⋯” → Wskazówki do ćwiczeń, ccOpen):
 *    szkic (AI dla 40 ćwiczeń Bazy Progress z coach-cues-drafts.js albo „Szkic z AI” przez proxy),
 *    edycja, „Zatwierdź” (dopiero wtedy klient widzi wskazówki), „Cofnij zatwierdzenie”,
 *    „Nagraj moim głosem” (funkcja serwera voiceCueClips, ElevenLabs, sekret ELEVENLABS_API_KEY).
 *  - dane: kolekcja exerciseCues (doc id trainerId__cue_<hash>), {id,trainerId,name,prep[],move[],care,status,source,approvedAt,updatedAt}.
 *    Wczytywane osobno przez ccTrainerLoad (index.html) — błąd odczytu (np. stare reguły) nie blokuje startu.
 *  - karta w profilu klienta (Plan, #cc-card): domyślne prowadzenie klienta client.guideMode (auto / guide / key / self).
 */
(function(){
  'use strict';
  const esc=s=>typeof escHtml==='function'?escHtml(s):String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const CC_MAX_LEN=60,CC_MAX_LINES=3;
  const CC_MODES={
    guide:{label:'Prowadź mnie',hint:'Krok „Przygotuj się” przed nowym ćwiczeniem, wskazówka w trakcie serii i głos. Dla osób, które zaczynają.'},
    key:{label:'Tylko najważniejsze',hint:'Jedna najważniejsza wskazówka przy serii, bez dodatkowego kroku i bez czytania na głos.'},
    self:{label:'Samodzielnie',hint:'Bez podpowiedzi w trakcie. Wskazówki zostają w „Jak wykonać ćwiczenie?”.'}
  };
  window.CC_MODES=CC_MODES;

  function ccKey(name){return String(name||'').replace(/[’`´]/g,"'").replace(/\s+/g,' ').trim().toLowerCase();}
  function ccHash(s){let h=0x811c9dc5;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0;}return h.toString(16).padStart(8,'0');}
  function ccIdFor(name){return 'cue_'+ccHash(ccKey(name));}
  function ccList(){return Array.isArray(window.EX_CUES)?window.EX_CUES:[];}
  /** Wskazówki dla nazwy ćwiczenia: dokładna nazwa, potem nazwa z biblioteki (alias/wariant zapisany inaczej). */
  function ccFind(name,opts){
    const o=opts||{};const list=ccList();if(!name||!list.length)return null;
    const ok=c=>c&&(!o.approvedOnly||c.status==='approved');
    const k=ccKey(name);
    let hit=list.find(c=>ok(c)&&ccKey(c.name)===k);
    if(!hit&&typeof libExerciseByName==='function'){
      try{const lib=libExerciseByName(name);if(lib&&lib.name&&ccKey(lib.name)!==k){const k2=ccKey(lib.name);hit=list.find(c=>ok(c)&&ccKey(c.name)===k2);}}catch(e){}
    }
    return hit||null;
  }
  function ccDraftFor(name){
    const d=window.COACH_CUE_DRAFTS||{};const k=ccKey(name);
    const key=Object.keys(d).find(n=>ccKey(n)===k);
    return key?{name:key,prep:d[key].prep.slice(),move:d[key].move.slice(),care:d[key].care||'',source:'ai'}:null;
  }
  function ccLines(v){return (Array.isArray(v)?v:String(v||'').split(/\n+/)).map(x=>String(x||'').replace(/\s+/g,' ').trim()).filter(Boolean);}
  /** Zwraca listę błędów (pusta = można zatwierdzić). */
  function ccValidate(cue){
    const err=[];
    const prep=ccLines(cue&&cue.prep),move=ccLines(cue&&cue.move),care=String(cue&&cue.care||'').trim();
    if(!prep.length)err.push('Dodaj co najmniej jedno zdanie „Przygotuj się”.');
    if(!move.length)err.push('Dodaj co najmniej jedno zdanie „W ruchu”.');
    if(prep.length>CC_MAX_LINES)err.push('„Przygotuj się”: najwyżej '+CC_MAX_LINES+' zdania.');
    if(move.length>CC_MAX_LINES)err.push('„W ruchu”: najwyżej '+CC_MAX_LINES+' zdania.');
    prep.concat(move,care?[care]:[]).forEach(t=>{if(t.length>CC_MAX_LEN)err.push('Za długie (maks. '+CC_MAX_LEN+' znaków): „'+t.slice(0,40)+'…”');});
    return err;
  }
  /** Wszystkie zdania do nagrania głosem (te same teksty mówi asystent w treningu). */
  function ccSpeakLines(cue){
    if(!cue)return [];
    const out=ccLines(cue.prep).concat(ccLines(cue.move));
    const care=String(cue.care||'').trim();if(care)out.push(care);
    return out.map(t=>/[.!?]$/.test(t)?t:t+'.');
  }
  Object.assign(window,{ccKey,ccIdFor,ccFind,ccDraftFor,ccValidate,ccLines,ccSpeakLines,CC_MAX_LEN});

  /* ================= trener ================= */
  const CC={loaded:false,ok:null,filter:'todo',open:null,busy:{},err:'',voice:null,q:''};
  window.CC=CC;
  async function ccTrainerLoad(read){
    try{const rows=await read();window.EX_CUES=Array.isArray(rows)?rows:[];CC.ok=true;}
    catch(e){if(!Array.isArray(window.EX_CUES))window.EX_CUES=[];CC.ok=false;}
    CC.loaded=true;
    ccLoadVoice();
    if(document.getElementById('m-cc')&&document.getElementById('m-cc').classList.contains('show'))ccRender();
  }
  async function ccLoadVoice(){
    if(window._clientAppMode||typeof window._getDoc!=='function'||!window._db||!window._uid)return;
    try{const s=await window._getDoc(window._doc(window._db,'cueVoice',window._uid));CC.voice=s&&s.exists&&s.exists()?(s.data().items||{}):{};}
    catch(e){CC.voice=null;}
  }
  /** Nazwy do panelu: 40 ćwiczeń Bazy Progress, ćwiczenia z planów trenera i te, które już mają wskazówki. */
  function ccPlanNames(){
    const out=new Set();
    const walk=(v,d)=>{if(!v||d>6)return;if(Array.isArray(v)){v.forEach(x=>walk(x,d+1));return;}
      if(typeof v==='object'){if(typeof v.name==='string'&&(v.sets!=null||v.reps!=null||v.kg!=null))out.add(v.name.trim());
        ['days','exercises','weeks','blocks','items'].forEach(k=>{if(v[k])walk(v[k],d+1);});}};
    (window.PL||[]).forEach(p=>walk(p,0));
    return [...out].filter(Boolean);
  }
  function ccRows(){
    const seen=new Map();
    const add=(name,base)=>{const k=ccKey(name);if(!k||seen.has(k))return;seen.set(k,{name,base});};
    (window.PROGRESS_BASE||[]).forEach(b=>add(b.name,true));
    ccList().forEach(c=>add(c.name,false));
    ccPlanNames().forEach(n=>add(n,false));
    return [...seen.values()].map(r=>{
      const cue=ccFind(r.name);const draft=!cue?ccDraftFor(r.name):null;
      const state=cue&&cue.status==='approved'?'approved':(cue||draft)?'todo':'none';
      return {...r,cue,draft,state};
    });
  }
  function ccRecorded(cue){
    if(!cue||!CC.voice)return false;
    const lines=ccSpeakLines(cue);return lines.length>0&&lines.every(t=>CC.voice[t]);
  }
  function ccStateLabel(r){
    if(r.state==='approved')return ccRecorded(r.cue)?'Zatwierdzone · nagrane':'Zatwierdzone';
    if(r.state==='todo')return r.cue?'Szkic — do sprawdzenia':'Szkic AI — do sprawdzenia';
    return 'Brak wskazówek';
  }
  function ccEnsureModal(){
    if(document.getElementById('m-cc'))return;
    document.body.insertAdjacentHTML('beforeend',`<div class="modal-ov" id="m-cc">
      <div class="modal cc-modal" role="dialog" aria-modal="true" aria-labelledby="cc-title">
        <div class="modal-hdr"><div class="modal-title" id="cc-title">Wskazówki do ćwiczeń</div><button class="modal-close" aria-label="Zamknij" onclick="closeM('m-cc')">×</button></div>
        <div class="modal-body" id="cc-body"></div>
      </div></div>`);
  }
  function ccOpen(name){
    ccEnsureModal();
    CC.open=name||null;CC.err='';
    ccRender();
    if(typeof openM==='function')openM('m-cc');else document.getElementById('m-cc').classList.add('show');
    if(!CC.voice)ccLoadVoice().then(()=>ccRender());
  }
  function ccRender(){
    const body=document.getElementById('cc-body');if(!body)return;
    body.innerHTML=CC.open?ccEditorHTML(CC.open):ccListHTML();
  }
  function ccListHTML(){
    const rows=ccRows();
    const n={todo:0,approved:0,none:0};rows.forEach(r=>{n[r.state]++;});
    const q=ccKey(CC.q);
    const shown=rows.filter(r=>(CC.filter==='all'||r.state===CC.filter)&&(!q||ccKey(r.name).includes(q)));
    const toRecord=rows.filter(r=>r.state==='approved'&&!ccRecorded(r.cue)).length;
    const tab=(id,l)=>`<button type="button" class="cc-tab${CC.filter===id?' is-on':''}" role="tab" aria-selected="${CC.filter===id}" data-act="cc-filter" data-f="${id}">${esc(l)} <b>${id==='all'?rows.length:n[id]}</b></button>`;
    return `<p class="cc-intro">Klient widzi tylko wskazówki, które sprawdzisz i zatwierdzisz. Szkice przygotowało AI — popraw je swoim językiem.</p>
      ${CC.ok===false?'<p class="cc-warn" role="status">Nie udało się wczytać zapisanych wskazówek (zasady bazy mogą nie być jeszcze wdrożone: pilot.sh rules). Zatwierdzanie zadziała po wdrożeniu.</p>':''}
      <div class="cc-tabs" role="tablist" aria-label="Status wskazówek">${tab('todo','Do sprawdzenia')}${tab('approved','Zatwierdzone')}${tab('none','Bez wskazówek')}${tab('all','Wszystkie')}</div>
      <input type="search" class="cc-search" placeholder="Szukaj ćwiczenia" aria-label="Szukaj ćwiczenia" value="${esc(CC.q)}" oninput="CC.q=this.value;ccRenderListSoon()">
      ${toRecord?`<div class="cc-rec-all"><span>${toRecord} zatwierdzonych bez nagrania głosem.</span><button type="button" class="btn btn-ghost btn-sm" data-act="cc-record-all"${CC.busy.all?' disabled':''}>${CC.busy.all?esc(CC.busy.all):'Nagraj moim głosem'}</button></div>`:''}
      ${CC.err?`<p class="cc-err" role="alert">${esc(CC.err)}</p>`:''}
      <ul class="cc-list">${shown.map(r=>`<li><button type="button" class="cc-row" data-act="cc-edit" data-name="${esc(r.name)}">
        <span class="cc-row-name">${esc(r.name)}${r.base?' <em>Baza Progress</em>':''}</span>
        <span class="cc-chip is-${r.state}">${esc(ccStateLabel(r))}</span>${typeof pgsChip==='function'?pgsChip(r.name):''}</button></li>`).join('')||'<li class="cc-empty">Nic tu nie ma.</li>'}</ul>`;
  }
  let ccListTimer=null;
  function ccRenderListSoon(){clearTimeout(ccListTimer);ccListTimer=setTimeout(()=>{const body=document.getElementById('cc-body');if(!body||CC.open)return;
    const pos=document.activeElement&&document.activeElement.classList.contains('cc-search')?document.activeElement.selectionStart:null;ccRender();
    const s=body.querySelector('.cc-search');if(s&&pos!=null){s.focus();try{s.setSelectionRange(pos,pos);}catch(e){}}},150);}
  function ccEditorHTML(name){
    const cue=ccFind(name);const draft=CC.edit&&ccKey(CC.edit.name)===ccKey(name)?CC.edit:(cue?{...cue}:ccDraftFor(name)||{name,prep:[],move:[],care:'',source:'trainer'});
    CC.edit={...draft,name:cue?cue.name:(draft.name||name)};
    const e=CC.edit;const busy=CC.busy[ccKey(name)];
    const errs=CC.showErr?ccValidate(e):[];
    const area=(f,l,hint)=>`<label class="cc-field"><span>${esc(l)}</span><small>${esc(hint)}</small>
      <textarea rows="3" data-cc-field="${f}" oninput="ccPatch('${f}',this.value)">${esc(ccLines(e[f]).join('\n'))}</textarea></label>`;
    const approved=cue&&cue.status==='approved';
    return `<button type="button" class="cc-back" data-act="cc-back">‹ Wszystkie wskazówki</button>
      <h3 class="cc-name">${esc(e.name)}</h3>
      <p class="cc-status">${approved?'Zatwierdzone'+(cue.approvedAt?' '+esc(String(cue.approvedAt).slice(0,10)):'')+' — klient je widzi.':(e.source==='ai'?'Szkic przygotowany przez AI — sprawdź i popraw przed zatwierdzeniem.':'Szkic — klient go nie widzi, dopóki nie zatwierdzisz.')}</p>
      ${area('prep','Przygotuj się','Ustawienie przed serią. 1–3 krótkie zdania, każde w osobnej linii.')}
      ${area('move','W ruchu','Jedna rzecz na raz w trakcie serii. 1–3 zdania.')}
      <label class="cc-field"><span>Uważaj <em>opcjonalnie</em></span><small>Jedno zdanie bezpieczeństwa, bez diagnozy.</small>
        <input type="text" maxlength="80" data-cc-field="care" value="${esc(e.care||'')}" oninput="ccPatch('care',this.value)"></label>
      <p class="cc-rules">Do ${CC_MAX_LEN} znaków na zdanie. Prosty język, bez obietnic efektu. Aplikacja nie ocenia techniki — wskazówki tylko przypominają, co mówisz na treningu.</p>
      ${errs.length?`<ul class="cc-err" role="alert">${errs.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}
      ${CC.err?`<p class="cc-err" role="alert">${esc(CC.err)}</p>`:''}
      <div class="cc-actions">
        <button type="button" class="btn btn-ghost btn-sm" data-act="cc-ai" data-name="${esc(e.name)}"${busy?' disabled':''}>${busy==='ai'?'AI pisze szkic…':'✨ Szkic z AI'}</button>
        <button type="button" class="btn btn-ghost btn-sm" data-act="cc-save" data-status="draft"${busy?' disabled':''}>${approved?'Cofnij zatwierdzenie':'Zapisz szkic'}</button>
        <button type="button" class="btn btn-primary btn-sm" data-act="cc-save" data-status="approved"${busy?' disabled':''}>${busy==='save'?'Zapisuję…':'✓ Zatwierdź'}</button>
        ${approved?`<button type="button" class="btn btn-ghost btn-sm" data-act="cc-record" data-name="${esc(e.name)}"${busy?' disabled':''}>${busy==='rec'?'Nagrywam… (do 30 s)':ccRecorded(cue)?'Nagrane Twoim głosem ✓':'🎙 Nagraj moim głosem'}</button>`:''}
      </div>
      ${typeof pgsStudioHTML==='function'?pgsStudioHTML(e.name):''}`;
  }
  function ccPatch(f,v){if(!CC.edit)return;CC.edit[f]=f==='care'?String(v||''):String(v||'').split('\n');CC.edit.source=CC.edit.source==='ai'?'ai-edited':CC.edit.source;}
  async function ccSave(status){
    const e=CC.edit;if(!e)return;
    const k=ccKey(e.name);
    if(status==='approved'){CC.showErr=true;const errs=ccValidate(e);if(errs.length){ccRender();return;}}
    CC.busy[k]='save';CC.err='';ccRender();
    const old=ccFind(e.name);
    const now=new Date().toISOString();
    const rec={...(old||{}),id:old?old.id:ccIdFor(e.name),name:old?old.name:e.name,
      prep:ccLines(e.prep).slice(0,CC_MAX_LINES),move:ccLines(e.move).slice(0,CC_MAX_LINES),care:String(e.care||'').trim(),
      status,source:e.source||'trainer',updatedAt:now};
    if(status==='approved'){rec.approvedAt=now;rec.approvedBy=window._uid||'';}else{rec.approvedAt='';}
    let ok=false;try{ok=typeof persistById==='function'?!!(await persistById('exerciseCues',rec)):false;}catch(err){ok=false;}
    CC.busy[k]=false;
    if(!ok){CC.err='Nie udało się zapisać. Sprawdź połączenie (albo wdróż zasady bazy: pilot.sh rules).';ccRender();return;}
    const list=ccList();const i=list.findIndex(c=>c.id===rec.id);
    if(i>=0)list[i]=rec;else{window.EX_CUES=list.concat([rec]);}
    CC.showErr=false;
    if(typeof notify==='function')notify(status==='approved'?'Wskazówki zatwierdzone — klient je zobaczy':'Zapisano szkic (klient go nie widzi)');
    ccRender();
  }
  const CC_AI_SYSTEM='Jesteś doświadczonym trenerem personalnym. Piszesz krótkie wskazówki techniczne po polsku dla osób, które zaczynają ćwiczyć (często 35–55 lat). '
    +'Zasady: spokojny, życzliwy ton; tryb rozkazujący w 2. osobie; prosty język bez żargonu biomechanicznego; każde zdanie do 60 znaków; '
    +'bez obietnic efektów, bez diagnozy i bez twierdzeń, że aplikacja ocenia technikę. '
    +'Zwróć WYŁĄCZNIE JSON: {"prep":["…"],"move":["…"],"care":"…"} — prep = 2–3 zdania ustawienia przed serią, move = 2–3 zdania na czas ruchu (jedna rzecz na raz), care = jedno zdanie bezpieczeństwa.';
  async function ccAiDraft(name){
    const k=ccKey(name);if(CC.busy[k])return;
    CC.busy[k]='ai';CC.err='';ccRender();
    try{
      const lib=typeof libExerciseByName==='function'?libExerciseByName(name):null;
      const ctx='Ćwiczenie: '+name+(lib&&lib.tip?'\nOpis z biblioteki trenera: '+String(lib.tip).slice(0,300):'')+(lib&&lib.equip?'\nSprzęt: '+lib.equip:'');
      const payload={model:'claude-sonnet-4-20250514',max_tokens:500,system:CC_AI_SYSTEM,messages:[{role:'user',content:ctx}]};
      const data=typeof window.aplAnthropicRequest==='function'?await window.aplAnthropicRequest(payload,1)
        :await (await fetch(typeof W==='string'?W:'',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)})).json();
      const text=(data&&data.content||[]).map(x=>x.text||'').join('');
      const m=text.match(/\{[\s\S]*\}/);const j=m?JSON.parse(m[0]):null;
      if(!j||!Array.isArray(j.prep)||!Array.isArray(j.move))throw new Error('format');
      CC.edit={name:CC.edit&&ccKey(CC.edit.name)===k?CC.edit.name:name,prep:ccLines(j.prep).slice(0,CC_MAX_LINES),move:ccLines(j.move).slice(0,CC_MAX_LINES),care:String(j.care||'').trim(),source:'ai'};
      CC.showErr=true;
    }catch(e){CC.err='AI nie przygotowało szkicu. Spróbuj ponownie albo napisz wskazówki sam.';}
    CC.busy[k]=false;ccRender();
  }
  function ccCallErr(e){
    const code=String(e&&e.code||'').replace('functions/','');const msg=String(e&&e.message||'').trim();
    return (code==='internal'||code==='not-found')&&(!msg||/^internal$/i.test(msg))
      ?'Nagrywanie nie odpowiedziało. Funkcja może nie być jeszcze wdrożona na serwerze (pilot.sh voice).'
      :msg||'Nie udało się nagrać. Spróbuj ponownie.';
  }
  async function ccRecord(name){
    const cue=ccFind(name);if(!cue||cue.status!=='approved')return;
    const k=ccKey(name);if(CC.busy[k])return;
    if(typeof window._voiceCuesCall!=='function'){CC.err='Nagrywanie nie jest teraz dostępne. Odśwież aplikację.';ccRender();return;}
    CC.busy[k]='rec';CC.err='';ccRender();
    try{const r=await window._voiceCuesCall({cueId:cue.id});const d=r&&r.data||{};CC.voice=Object.assign(CC.voice||{},d.items||{});
      if(typeof notify==='function')notify('Wskazówki nagrane Twoim głosem');}
    catch(e){CC.err=ccCallErr(e);}
    CC.busy[k]=false;ccRender();
  }
  async function ccRecordAll(){
    if(CC.busy.all)return;
    if(typeof window._voiceCuesCall!=='function'){CC.err='Nagrywanie nie jest teraz dostępne. Odśwież aplikację.';ccRender();return;}
    const todo=ccRows().filter(r=>r.state==='approved'&&!ccRecorded(r.cue));
    CC.err='';
    for(let i=0;i<todo.length;i++){
      CC.busy.all='Nagrywam '+(i+1)+' z '+todo.length+'…';ccRender();
      try{const r=await window._voiceCuesCall({cueId:todo[i].cue.id});CC.voice=Object.assign(CC.voice||{},(r&&r.data&&r.data.items)||{});}
      catch(e){CC.err=ccCallErr(e);break;}
    }
    CC.busy.all=false;ccRender();
  }

  /* ---------- karta w profilu klienta: domyślne prowadzenie ---------- */
  function ccClientAuto(c){return String(c&&c.level||'')==='sredni'||String(c&&c.level||'')==='zaawansowany'?'key':'guide';}
  function ccCardHTML(c){
    const cur=c.guideMode&&CC_MODES[c.guideMode]?c.guideMode:'';
    const auto=ccClientAuto(c);
    const approved=ccList().filter(x=>x.status==='approved').length;
    const opt=(id,l)=>`<option value="${id}"${cur===id?' selected':''}>${esc(l)}</option>`;
    return `<section class="wu-card cc-card" id="cc-card" aria-labelledby="cc-card-t">
      <div class="wu-head"><h3 id="cc-card-t" class="cp-section-title" style="margin:0;">PROWADZENIE W TRENINGU</h3></div>
      <p class="wu-sub">Ile podpowiedzi klient dostaje w aplikacji. Klient może to zmienić u siebie (Pomoc i opcje → Prowadzenie).</p>
      <label class="xp-sel"><span>Na start</span><select data-cc-mode data-cid="${esc(c.id)}" onchange="ccSetClientMode(this.dataset.cid,this.value)">
        ${opt('','Automatycznie wg poziomu — '+CC_MODES[auto].label)}${opt('guide',CC_MODES.guide.label)}${opt('key',CC_MODES.key.label)}${opt('self',CC_MODES.self.label)}
      </select></label>
      <p class="wu-sub">${esc(CC_MODES[cur||auto].hint)}</p>
      <label class="cg-opt cc-lock"><input type="checkbox" data-cc-lock data-cid="${esc(c.id)}"${c.guideLock?'':' checked'} onchange="ccSetClientLock(this.dataset.cid,!this.checked)"><span>Klient może sam zmienić tryb prowadzenia</span></label>
      ${c.guidePrefs&&CC_MODES[c.guidePrefs.mode]?`<p class="wu-sub" data-cc-client-choice>Klient wybrał u siebie: <b>${esc(CC_MODES[c.guidePrefs.mode].label)}</b>${c.guidePrefs.at?' ('+esc(String(c.guidePrefs.at).slice(0,10))+')':''}. Jego wybór ma pierwszeństwo.</p>`:''}
      <p class="wu-sub">Zatwierdzone wskazówki: ${approved}. <button type="button" class="cs-link cc-link" data-act="cc-open">Sprawdź i zatwierdź wskazówki</button></p>
    </section>`;
  }
  async function ccSetClientMode(cid,v){
    const c=(window.CL||[]).find(x=>x&&x.id===cid);if(!c)return;
    const prev=c.guideMode;c.guideMode=CC_MODES[v]?v:'';
    let ok=false;try{ok=typeof persistById==='function'?!!(await persistById('clients',c)):false;}catch(e){ok=false;}
    if(!ok){c.guideMode=prev;if(typeof notify==='function')notify('⚠ Nie udało się zapisać. Sprawdź połączenie.');}
    ccRenderCard(c);
  }
  async function ccSetClientLock(cid,lock){
    const c=(window.CL||[]).find(x=>x&&x.id===cid);if(!c)return;
    const prev=c.guideLock;c.guideLock=!!lock;
    let ok=false;try{ok=typeof persistById==='function'?!!(await persistById('clients',c)):false;}catch(e){ok=false;}
    if(!ok){c.guideLock=prev;if(typeof notify==='function')notify('⚠ Nie udało się zapisać. Sprawdź połączenie.');}
    ccRenderCard(c);
  }
  function ccRenderCard(c){
    const host=document.getElementById('cc-card');
    if(host){host.outerHTML=ccCardHTML(c);return;}
    const anchor=document.getElementById('vn-card')||document.getElementById('hb-card')||document.getElementById('wu-card');
    if(anchor)anchor.insertAdjacentHTML('afterend',ccCardHTML(c));
  }

  if(typeof uiAction==='function'){
    uiAction('cc-filter',d=>{CC.filter=d.f||'todo';ccRender();});
    uiAction('cc-edit',d=>{CC.open=d.name;CC.edit=null;CC.showErr=false;CC.err='';ccRender();});
    uiAction('cc-back',()=>{CC.open=null;CC.edit=null;CC.err='';ccRender();});
    uiAction('cc-save',d=>{ccSave(d.status==='approved'?'approved':'draft');});
    uiAction('cc-ai',d=>{ccAiDraft(d.name);});
    uiAction('cc-record',d=>{ccRecord(d.name);});
    uiAction('cc-record-all',()=>{ccRecordAll();});
    uiAction('cc-open',()=>{ccOpen();});
  }
  const orig=window.renderCPPlan;
  if(typeof orig==='function'&&!orig._cc){
    const wrapped=function(c){const r=orig.apply(this,arguments);try{if(c&&c.id&&!window._clientAppMode)ccRenderCard(c);}catch(e){}return r;};
    Object.keys(orig).forEach(k=>{wrapped[k]=orig[k];});wrapped._cc=true;window.renderCPPlan=wrapped;
  }
  Object.assign(window,{ccSetClientLock,ccTrainerLoad,ccOpen,ccRender,ccRenderListSoon,ccPatch,ccSave,ccAiDraft,ccRecord,ccRecordAll,ccRows,ccCardHTML,ccSetClientMode,ccClientAuto,ccRecorded});
})();
