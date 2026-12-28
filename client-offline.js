/* Progress Live — start aplikacji klienta bez internetu (Mobile Experience 3.0, krok 2).
 *
 * Problem: bez sieci aplikacja nie wczytywała planu — Firestore działa bez pamięci podręcznej,
 * a SDK Firebase nie było w pamięci telefonu. Rozpoczęty trening był bezpieczny (szkic w localStorage),
 * ale ponowne otwarcie aplikacji w piwnicy siłowni kończyło się błędem.
 *
 * Rozwiązanie (tylko aplikacja klienta, panel trenera bez zmian):
 *  - po każdym udanym wczytaniu danych zapisujemy KOPIĘ (snapshot) na telefonie w IndexedDB
 *    (`progress-live-offline` / `snap`, klucz = uid konta): konto, karta klienta, plany, treningi, zadania,
 *    pakiety, pomiary, wiadomości (ostatnie 200), check-iny, biblioteka ćwiczeń, ustawienia publiczne trenera.
 *    Bez zdjęć sylwetki i bez pól prywatnych trenera (te i tak nie trafiają do aplikacji klienta);
 *  - przy starcie bez sieci (albo gdy serwer nie odpowie w 8 s) aplikacja otwiera się z kopii,
 *    z paskiem „Bez internetu — dane z …”; trening zapisuje się w telefonie jak dotąd (cwWriteLocal + kolejka);
 *  - po powrocie sieci dane wczytują się na nowo same — ale nigdy w trakcie treningu (czekamy na jego koniec);
 *  - wylogowanie kasuje kopię z telefonu.
 * Service worker trzyma SDK Firebase z gstatic w osobnej pamięci (service-worker.js), więc logowanie
 * zapamiętane na telefonie działa także bez sieci.
 */
(function(){
'use strict';
const DB='progress-live-offline',STORE='snap',VERSION=1;
const MSG_LIMIT=200;
const NET_TIMEOUT_MS=8000;

function idb(){
  return new Promise((res,rej)=>{
    try{
      if(typeof indexedDB==='undefined')return rej(new Error('no-idb'));
      const r=indexedDB.open(DB,1);
      r.onupgradeneeded=()=>{try{r.result.createObjectStore(STORE);}catch(e){}};
      r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error||new Error('idb'));
    }catch(e){rej(e);}
  });
}
async function idbOp(mode,fn){
  const db=await idb();
  return new Promise((res,rej)=>{
    const tx=db.transaction(STORE,mode);const st=tx.objectStore(STORE);
    let out;try{out=fn(st);}catch(e){rej(e);return;}
    tx.oncomplete=()=>{db.close();res(out&&'result' in out?out.result:undefined);};
    tx.onerror=()=>{db.close();rej(tx.error);};tx.onabort=()=>{db.close();rej(tx.error);};
  });
}
function coGet(uid){return idbOp('readonly',st=>st.get(String(uid))).catch(()=>null);}
function coPut(uid,val){return idbOp('readwrite',st=>st.put(val,String(uid))).catch(()=>false);}
function coClear(){return idbOp('readwrite',st=>st.clear()).catch(()=>false);}

/** Czy błąd wygląda na brak sieci (a nie na brak uprawnień / zmianę konta). */
function coIsNetErr(e){
  if(typeof navigator!=='undefined'&&navigator.onLine===false)return true;
  const code=String(e&&e.code||''),msg=String(e&&e.message||'');
  return code==='unavailable'||code==='deadline-exceeded'||code==='co-timeout'||/offline|network|failed to fetch|load failed/i.test(msg)||(e&&e.name==='TypeError');
}
function withTimeout(p,ms){
  let t;const to=new Promise((_,rej)=>{t=setTimeout(()=>{const e=new Error('co-timeout');e.code='co-timeout';rej(e);},ms);});
  return Promise.race([p,to]).finally(()=>clearTimeout(t));
}
/* MSGS to `const` z 01-core.js (nie ma go w window). */
function coMsgs(){try{return typeof MSGS!=='undefined'?MSGS:window.MSGS;}catch(e){return window.MSGS;}}
const clone=v=>{try{return JSON.parse(JSON.stringify(v==null?null:v));}catch(e){return null;}};

/** Kopia danych po udanym wczytaniu (i po treningu / przy schowaniu aplikacji). */
async function coSave(){
  try{
    const uid=window._uid,acc=window._clientAccount,cid=window._clientId;
    if(!uid||!acc||!cid||!window._clientAppMode||!window._tenantDataReady)return false;
    if(window._clientOffline)return coPatchSessions(uid,cid);
    const M=coMsgs();const msgs=((M&&M[cid])||[]).slice(-MSG_LIMIT);
    const snap={v:VERSION,savedAt:new Date().toISOString(),uid,
      account:clone({...acc}),
      data:clone({CL:window.CL,PL:window.PL,SE:window.SE,TASKS:window.TASKS,PACKAGES:window.PACKAGES,
        METRIC_ENTRIES:window.METRIC_ENTRIES,OD_PROGRESS:window.OD_PROGRESS,FORM_SENDS:window.FORM_SENDS,
        EX:window.EX,METRIC_GROUPS:window.METRIC_GROUPS,COACH_VIDEOS:window.COACH_VIDEOS,USER_RESOURCES:window.USER_RESOURCES,
        OD_WORKOUTS:window.OD_WORKOUTS,OD_PROGRAMS:window.OD_PROGRAMS,SETTINGS:window.SETTINGS,
        EX_GIF_REMOTE:window.EX_GIF_REMOTE,MSGS:msgs,CHECKINS:(window.CHECKINS&&window.CHECKINS[cid])||[]})};
    if(!snap.data||!snap.account)return false;
    // Pola prywatne trenera nigdy nie trafiają do kopii (i tak są usuwane w loadClientApp).
    (window.CLIENT_PRIVATE_FIELDS||[]).forEach(k=>{(snap.data.CL||[]).forEach(c=>{if(c)delete c[k];});});
    await coPut(uid,snap);
    coWrapSignOut();
    return true;
  }catch(e){return false;}
}
/** Aplikacja otwarta z kopii: danych nie wczytano na nowo, więc kopii nie nadpisujemy — dopisujemy tylko własne treningi
 * klienta potwierdzone przez serwer po powrocie sieci. Bez tego kolejne otwarcie offline pokazywało zrobiony trening jako „Następny”. */
async function coPatchSessions(uid,cid){
  const snap=await coGet(uid);
  if(!snap||!snap.data||!snap.account||snap.account.clientId!==cid||window._uid!==uid)return false;
  const list=Array.isArray(snap.data.SE)?snap.data.SE:[];let n=0;
  (window.SE||[]).forEach(s=>{
    if(!s||!s.id||s.source!=='client'||s.clientId!==cid)return;
    const i=list.findIndex(x=>x&&x.id===s.id);
    if(i<0){list.push(clone(s));n++;}
    else if(String(s.updatedAt||'')>String(list[i].updatedAt||'')){list[i]=clone(s);n++;}
  });
  if(!n)return false;
  snap.data.SE=list;await coPut(uid,snap);return true;
}
let _saveT=null;
function coSaveSoon(){clearTimeout(_saveT);_saveT=setTimeout(coSave,1500);}

/** Otwarcie aplikacji z kopii (bez sieci). Te same kroki co koniec loadClientApp, bez zapytań do serwera. */
function coRestore(snap,account,session){
  const d=snap.data||{},cid=account.clientId;
  window._clientAppMode=true;window._clientId=cid;window._trainerId=account.trainerId;window._clientAccount=account;
  window._clientTenantBinding=Object.freeze({uid:session.uid,generation:session.generation,clientId:cid,trainerId:account.trainerId,inviteToken:account.inviteToken||''});
  if(typeof emptyClientCollections==='function')emptyClientCollections();
  const arr=v=>Array.isArray(v)?v:[];
  Object.assign(window,{CL:arr(d.CL),PL:arr(d.PL),SE:arr(d.SE),TASKS:arr(d.TASKS),PACKAGES:arr(d.PACKAGES),
    METRIC_ENTRIES:arr(d.METRIC_ENTRIES),PROGRESS_PHOTOS:[],OD_PROGRESS:arr(d.OD_PROGRESS),FORM_SENDS:arr(d.FORM_SENDS),
    EX:arr(d.EX),METRIC_GROUPS:arr(d.METRIC_GROUPS),COACH_VIDEOS:arr(d.COACH_VIDEOS),USER_RESOURCES:arr(d.USER_RESOURCES),
    OD_WORKOUTS:arr(d.OD_WORKOUTS),OD_PROGRAMS:arr(d.OD_PROGRAMS),FORUM_GROUPS:[],FORUM_POSTS:[],
    SETTINGS:d.SETTINGS||window.SETTINGS,EX_GIF_REMOTE:d.EX_GIF_REMOTE||{}});
  const M=coMsgs();if(M)M[cid]=arr(d.MSGS);
  window.CHECKINS={[cid]:arr(d.CHECKINS)};
  if(typeof indexForumComments==='function')indexForumComments([]);
  window._clientOffline={since:snap.savedAt};
  window._tenantDataReady=true;
  if(typeof enterClientLiveShell==='function')enterClientLiveShell();
  if(typeof privacyGateCheck==='function')try{privacyGateCheck();}catch(e){}
  if(typeof startClientMessagePolling==='function')try{startClientMessagePolling();}catch(e){}
  coBanner();
  return true;
}

function coWhen(iso){
  try{const d=new Date(iso);const today=new Date();const hm=d.toLocaleTimeString('pl-PL',{hour:'2-digit',minute:'2-digit'});
    if(d.toDateString()===today.toDateString())return 'dziś, '+hm;
    const y=new Date(today);y.setDate(today.getDate()-1);if(d.toDateString()===y.toDateString())return 'wczoraj, '+hm;
    return d.toLocaleDateString('pl-PL',{day:'numeric',month:'long'})+', '+hm;}catch(e){return '';}
}
/** Pasek pod nagłówkiem: wykorzystuje istniejący #clive-offline (ten sam wygląd co dotąd). */
function coBanner(){
  const el=document.getElementById('clive-offline');if(!el)return;
  const off=window._clientOffline;
  if(!off){return;}
  el.hidden=false;el.setAttribute('data-co-offline','');
  const span=el.querySelector('span')||el;
  const txt='Bez internetu — dane z '+coWhen(off.since)+'. Trening zapisze się w telefonie.';
  if(span!==el)span.textContent=txt;else el.lastChild&&el.lastChild.nodeType===3?el.lastChild.textContent=txt:el.appendChild(document.createTextNode(txt));
}

/** Po powrocie sieci: pełne wczytanie danych, ale nie w trakcie treningu. */
let _reloading=false;
async function coTryReload(){
  if(!window._clientOffline||_reloading)return;
  if(typeof navigator!=='undefined'&&navigator.onLine===false)return;
  const playing=typeof document!=='undefined'&&document.body&&document.body.classList.contains('cw-playing');
  if(playing){setTimeout(coTryReload,30000);return;}
  _reloading=true;
  try{
    const session=typeof captureClientTenantSession==='function'?captureClientTenantSession():{uid:window._uid,generation:window.tenantSessionGeneration||0};
    const acc=window._clientAccount;
    window._clientOffline=null;
    await ORIG_LOAD(acc,session);
    const el=document.getElementById('clive-offline');if(el&&el.hasAttribute('data-co-offline')){el.removeAttribute('data-co-offline');if(navigator.onLine!==false)el.hidden=true;}
    coSave();
  }catch(e){
    // nadal bez sieci — zostajemy przy kopii
    if(!window._clientOffline)window._clientOffline={since:(await coGet(window._uid)||{}).savedAt||new Date().toISOString()};
    setTimeout(coTryReload,30000);
  }finally{_reloading=false;}
}

/* ---- owinięcia istniejących funkcji (bez zmian w 10-client-app.js) ---- */
const ORIG_FETCH=window.fetchClientAccount,ORIG_LOAD=window.loadClientApp;
if(typeof ORIG_FETCH==='function'&&typeof ORIG_LOAD==='function'){
  window.fetchClientAccount=async function(uid,session){
    const snap=await coGet(uid);
    const offlineNow=typeof navigator!=='undefined'&&navigator.onLine===false;
    if(snap&&snap.account&&offlineNow)return coAccount(snap,uid,session);
    try{
      return snap&&snap.account?await withTimeout(ORIG_FETCH(uid,session),NET_TIMEOUT_MS):await ORIG_FETCH(uid,session);
    }catch(e){
      if(snap&&snap.account&&coIsNetErr(e))return coAccount(snap,uid,session);
      throw e;
    }
  };
  window.loadClientApp=async function(account,session){
    const snap=account&&account._coOffline?await coGet(session&&session.uid):null;
    if(snap&&typeof navigator!=='undefined'&&navigator.onLine===false){coRestore(snap,account,session);return true;}
    try{
      const r=await (snap?withTimeout(ORIG_LOAD(account,session),NET_TIMEOUT_MS):ORIG_LOAD(account,session));
      coSave();
      return r;
    }catch(e){
      const s=snap||await coGet(session&&session.uid);
      if(s&&s.account&&coIsNetErr(e)&&s.account.clientId===account.clientId){coRestore(s,account,session);return true;}
      throw e;
    }
  };
}
function coAccount(snap,uid,session){
  const a=snap.account;
  if(!a||a.uid!==uid&&a.id!==uid)return null;
  const acc=Object.freeze({...a,id:uid,uid,_coOffline:true});
  window._clientTenantBinding=Object.freeze({uid,generation:session.generation,clientId:acc.clientId,trainerId:acc.trainerId,inviteToken:acc.inviteToken||''});
  return acc;
}
/** Wylogowanie kasuje kopię z telefonu (dane klienta nie zostają dla kolejnej osoby). */
function coWrapSignOut(){
  if(window._coSignOutWrapped||typeof window.doSignOut!=='function')return;
  const orig=window.doSignOut;window._coSignOutWrapped=true;
  window.doSignOut=function(){coClear();return orig.apply(this,arguments);};
}

if(typeof window!=='undefined'&&window.addEventListener){
  window.addEventListener('online',()=>{setTimeout(coTryReload,800);});
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')coSave();});
}
Object.assign(window,{coSave,coSaveSoon,coGet,coClear,coRestore,coTryReload,coIsNetErr,coBanner});
})();
