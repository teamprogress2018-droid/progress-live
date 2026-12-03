/* Progress Live — logowanie kluczem dostępu (Face ID / Touch ID / odcisk palca / PIN telefonu).
 * Mobile Experience 3.0, krok 4. Serwer: server/automation/passkeys.cjs (4 funkcje onCall).
 *  - Profil → „Logowanie bez hasła”: „Włącz na tym telefonie” zapisuje klucz telefonu (prywatny zostaje w telefonie,
 *    do serwera trafia tylko publiczny), lista urządzeń z „Usuń”;
 *  - ekran logowania: „Zaloguj się Face ID lub odciskiem” — telefon pokazuje zapisane klucze, serwer sprawdza podpis
 *    i zwraca jednorazowy token Firebase (signInWithCustomToken). Hasło działa jak dotąd.
 * Bez obsługi w przeglądarce (stary telefon, aplikacja w podglądzie) przycisków nie ma.
 */
(function(){
'use strict';
const PK_HAS_KEY='pl_pk_has_v1';
const PK_NOT_READY='Logowanie Face ID nie jest jeszcze uruchomione na serwerze. Hasło działa normalnie.';
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function pkSupported(){
  try{return typeof window!=='undefined'&&!!window.PublicKeyCredential&&!!(navigator.credentials&&navigator.credentials.create)&&window.isSecureContext!==false;}catch(e){return false;}
}
async function pkPlatformAvailable(){
  if(!pkSupported())return false;
  try{return PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable?await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable():true;}catch(e){return false;}
}
/* base64url ↔ ArrayBuffer */
function b64uToBuf(s){const p='='.repeat((4-String(s).length%4)%4);const b=atob((String(s)+p).replace(/-/g,'+').replace(/_/g,'/'));const u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u.buffer;}
function bufToB64u(buf){const u=new Uint8Array(buf);let s='';for(let i=0;i<u.length;i++)s+=String.fromCharCode(u[i]);return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
function toCreateOptions(o){
  return Object.assign({},o,{challenge:b64uToBuf(o.challenge),user:Object.assign({},o.user,{id:b64uToBuf(o.user.id)}),
    excludeCredentials:(o.excludeCredentials||[]).map(c=>Object.assign({},c,{id:b64uToBuf(c.id)}))});
}
function toGetOptions(o){
  return Object.assign({},o,{challenge:b64uToBuf(o.challenge),allowCredentials:(o.allowCredentials||[]).map(c=>Object.assign({},c,{id:b64uToBuf(c.id)}))});
}
function regToJSON(c){
  const r=c.response;
  return {id:c.id,rawId:bufToB64u(c.rawId),type:c.type,authenticatorAttachment:c.authenticatorAttachment||undefined,
    clientExtensionResults:c.getClientExtensionResults?c.getClientExtensionResults():{},
    response:{clientDataJSON:bufToB64u(r.clientDataJSON),attestationObject:bufToB64u(r.attestationObject),
      transports:r.getTransports?r.getTransports():undefined}};
}
function authToJSON(c){
  const r=c.response;
  return {id:c.id,rawId:bufToB64u(c.rawId),type:c.type,authenticatorAttachment:c.authenticatorAttachment||undefined,
    clientExtensionResults:c.getClientExtensionResults?c.getClientExtensionResults():{},
    response:{clientDataJSON:bufToB64u(r.clientDataJSON),authenticatorData:bufToB64u(r.authenticatorData),signature:bufToB64u(r.signature),
      userHandle:r.userHandle?bufToB64u(r.userHandle):undefined}};
}
async function pkCall(name,data){
  if(typeof window._pkCall!=='function'){const e=new Error('Logowanie bez hasła jest teraz niedostępne. Zaloguj się hasłem.');e.code='unavailable';throw e;}
  return window._pkCall(name,data||{});
}
function pkDevice(){const u=navigator.userAgent||'';return /iPhone/.test(u)?'iPhone':/iPad/.test(u)?'iPad':/Android/.test(u)?'Android':/Mac/.test(u)?'Mac':/Windows/.test(u)?'Komputer z Windows':'Komputer';}
/** Komunikat dla człowieka (bez kodów błędów). Anulowanie przez użytkownika = cisza. */
function pkErrText(e){
  const n=e&&e.name,code=String(e&&e.code||'').replace(/^functions\//,'');
  if(n==='NotAllowedError'||n==='AbortError')return '';
  if(n==='InvalidStateError')return 'Ten telefon ma już zapisane logowanie do tego konta.';
  if(n==='SecurityError')return 'Logowanie Face ID / odciskiem działa tylko w aplikacji Progress Live.';
  if(typeof navigator!=='undefined'&&navigator.onLine===false)return 'Brak internetu. Zaloguj się hasłem.';
  // Funkcja nie istnieje na serwerze (nie wdrożono `pilot.sh passkeys`): Firebase zwraca wtedy gołe „internal” / „not-found”.
  const raw=String(e&&e.message||'').trim().toLowerCase();
  if(['internal','not-found','unimplemented','unavailable'].includes(code)&&(!raw||raw===code||/^(internal|not found|not-found|unavailable|failed to fetch)$/.test(raw)))
    return PK_NOT_READY;
  if(e&&e.message&&!/^[a-z-/]+$/.test(e.message))return e.message;
  return 'Nie udało się. Zaloguj się hasłem.';
}

/* ---------- Logowanie ---------- */
let _pkBusy=false;
async function pkLogin(){
  if(_pkBusy)return false;
  const btn=document.getElementById('auth-pk-btn'),err=document.getElementById('auth-error');
  if(err)err.style.display='none';
  _pkBusy=true;const label=btn?btn.textContent:'';if(btn){btn.disabled=true;btn.textContent='Potwierdź na telefonie…';}
  try{
    const {options,challengeId}=await pkCall('passkeyLoginOptions',{});
    const cred=await navigator.credentials.get({publicKey:toGetOptions(options)});
    if(btn)btn.textContent='Logowanie…';
    const {token}=await pkCall('passkeyLoginVerify',{challengeId,response:authToJSON(cred)});
    await window._signInWithToken(token);
    try{localStorage.setItem(PK_HAS_KEY,'1');}catch(e){}
    return true; // onAuthStateChanged zrobi resztę
  }catch(e){
    const t=pkErrText(e);
    if(t&&err){err.textContent=t;err.style.display='block';}
    return false;
  }finally{_pkBusy=false;if(btn){btn.disabled=false;btn.textContent=label;}}
}
/** Przycisk na ekranie logowania: pokazany tylko, gdy telefon umie klucze dostępu. */
async function pkLoginButtonSync(){
  const btn=document.getElementById('auth-pk-btn');if(!btn)return;
  const ok=await pkPlatformAvailable();
  btn.hidden=!ok;
  let has=false;try{has=localStorage.getItem(PK_HAS_KEY)==='1';}catch(e){}
  btn.classList.toggle('btn-primary',ok&&has);btn.classList.toggle('btn-ghost',!(ok&&has));
}

/* ---------- Profil: zapis i lista urządzeń ---------- */
const PK={list:null,loading:false,msg:''};
async function pkLoad(){
  const uid=window._uid;
  if(!uid||typeof window._get!=='function'||typeof window._query!=='function'){PK.list=[];return PK.list;}
  PK.loading=true;
  try{
    const snap=await window._get(window._query(window._col(window._db,'passkeys'),window._where('uid','==',uid)));
    PK.list=(snap.docs||[]).map(d=>Object.assign({id:d.id},d.data())).sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
  }catch(e){PK.list=PK.list||[];}
  PK.loading=false;
  if(PK.list.length)try{localStorage.setItem(PK_HAS_KEY,'1');}catch(e){}
  pkRerender();
  return PK.list;
}
function pkWhen(iso){try{const d=new Date(iso);if(isNaN(d))return '';return d.toLocaleDateString('pl-PL',{day:'numeric',month:'long',year:'numeric'});}catch(e){return '';}}
function pkProfileCardHTML(){
  if(!pkSupported())return '';
  if(PK.list===null&&!PK.loading)setTimeout(pkLoad,0);
  const list=PK.list||[];
  const rows=list.map(k=>`<li class="pk-row"><span class="pk-dev"><b>${esc(k.device||'Telefon')}</b><small>dodano ${esc(pkWhen(k.createdAt))}${k.lastUsedAt?' · ostatnio '+esc(pkWhen(k.lastUsedAt)):''}</small></span>
    <button type="button" class="cap-btn-secondary pk-del" data-pk-del="${esc(k.id)}" aria-label="Usuń logowanie: ${esc(k.device||'Telefon')}">Usuń</button></li>`).join('');
  return `<section class="pv-card pk-card" data-pk-card aria-labelledby="pk-card-h">
    <h2 id="pk-card-h">Logowanie bez hasła</h2>
    <p class="pv-line">Loguj się Face ID, odciskiem palca albo kodem telefonu. Hasło nadal działa.</p>
    ${list.length?`<ul class="pk-list" aria-label="Urządzenia z logowaniem bez hasła">${rows}</ul>`:PK.list===null?'<p class="pv-line">Sprawdzam…</p>':''}
    <button type="button" class="cap-btn-secondary pv-btn" data-pk-add>${list.length?'Dodaj ten telefon':'Włącz na tym telefonie'}</button>
    ${PK.msg?`<p class="pv-line pk-msg" role="status">${esc(PK.msg)}</p>`:''}
  </section>`;
}
function pkRerender(){
  const card=document.querySelector('[data-pk-card]');if(!card)return;
  const tmp=document.createElement('div');tmp.innerHTML=pkProfileCardHTML();
  if(tmp.firstElementChild)card.replaceWith(tmp.firstElementChild);
}
async function pkRegister(){
  if(_pkBusy)return false;_pkBusy=true;PK.msg='';
  try{
    const {options,challengeId}=await pkCall('passkeyRegisterOptions',{});
    const cred=await navigator.credentials.create({publicKey:toCreateOptions(options)});
    const res=await pkCall('passkeyRegisterVerify',{challengeId,response:regToJSON(cred),device:pkDevice()});
    try{localStorage.setItem(PK_HAS_KEY,'1');}catch(e){}
    PK.msg='Gotowe. Następnym razem zaloguj się przyciskiem „Zaloguj się Face ID lub odciskiem”.';
    if(typeof window.notify==='function')window.notify('Logowanie bez hasła włączone na tym telefonie ('+(res&&res.device||pkDevice())+').');
    await pkLoad();
    return true;
  }catch(e){
    PK.msg=pkErrText(e);pkRerender();return false;
  }finally{_pkBusy=false;}
}
async function pkRemove(id){
  const k=(PK.list||[]).find(x=>x.id===id);if(!k)return false;
  if(!confirm('Usunąć logowanie bez hasła dla: '+(k.device||'Telefon')+'? Na tym urządzeniu zalogujesz się wtedy hasłem.'))return false;
  try{await window._del(window._doc(window._db,'passkeys',id));PK.list=PK.list.filter(x=>x.id!==id);PK.msg='Usunięto.';
    if(!PK.list.length)try{localStorage.removeItem(PK_HAS_KEY);}catch(e){}
    pkRerender();return true;}
  catch(e){PK.msg='Nie udało się usunąć. Sprawdź internet.';pkRerender();return false;}
}
document.addEventListener('click',e=>{
  const t=e.target&&e.target.closest?e.target:null;if(!t)return;
  if(t.closest('[data-pk-add]')){e.preventDefault();pkRegister();return;}
  const d=t.closest('[data-pk-del]');if(d){e.preventDefault();pkRemove(d.getAttribute('data-pk-del'));}
});
if(document.readyState!=='loading')pkLoginButtonSync();else document.addEventListener('DOMContentLoaded',pkLoginButtonSync);

Object.assign(window,{pkSupported,pkPlatformAvailable,pkLogin,pkLoginButtonSync,pkRegister,pkRemove,pkLoad,pkProfileCardHTML,pkErrText,
  _pkState:PK,_pkB64:{b64uToBuf,bufToB64u,toCreateOptions,toGetOptions,regToJSON,authToJSON}});
})();
