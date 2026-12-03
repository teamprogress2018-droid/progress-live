/* Progress Live — koniec przerwy na zablokowanym telefonie (Mobile Experience 3.0, krok 6).
 *
 * Telefon zablokowany w trakcie przerwy usypia aplikację: odliczanie, dźwięk i wibracja nie działają.
 * Gdy klient ma włączone powiadomienia i serwer powiadomień działa, przy schowaniu aplikacji w trakcie
 * przerwy zapisujemy `restPushes/rp_<clientId>` {fireAt = koniec przerwy, next = nazwa ćwiczenia}.
 * Funkcja restEndPush (server/automation) czeka do końca przerwy i wysyła „Koniec przerwy”.
 * Powrót do aplikacji przed końcem przerwy usuwa dokument (powiadomienia nie będzie).
 * Dotknięcie powiadomienia tylko przywraca aplikację (service worker: focusOnly), bez przeładowania.
 * Wyłącznik: Powiadomienia → „Koniec przerwy, gdy telefon jest zablokowany” (localStorage pl_rest_push_v1).
 */
(function(){
'use strict';
const KEY='pl_rest_push_v1';
const MIN_LEFT_MS=5000;
const st={fireAt:'',busy:null};

function crpOn(){try{return localStorage.getItem(KEY)!=='0';}catch(e){return true;}}
function crpSetOn(on){try{localStorage.setItem(KEY,on?'1':'0');}catch(e){}if(!on)crpCancel();}
/** Push klienta działa: zgoda, zapisany telefon i serwer w stanie „Działa”. */
function crpAvailable(){
  const cid=window._clientId;if(!cid||!window._clientAppMode)return false;
  const C=window.COMMS||{};const p=C.prefs&&C.prefs[cid];
  if(!(p&&p.push&&p.push.subscribed&&!p.push.off))return false;
  try{if(typeof Notification==='undefined'||Notification.permission!=='granted')return false;}catch(e){return false;}
  return typeof window.commsChannelState==='function'&&window.commsChannelState('push')==='live';
}
function docRef(){return window._doc(window._db,'restPushes','rp_'+window._clientId);}

/** Aplikacja chowa się w trakcie przerwy → zamówienie powiadomienia na koniec przerwy. */
async function crpSchedule(){
  const cw=window._cw;
  if(!cw||!cw.active||!cw.restEndsAt||cw.restEndsAt-Date.now()<MIN_LEFT_MS)return false;
  if(!crpOn()||!crpAvailable()||typeof window._setDoc!=='function')return false;
  const fireAt=new Date(cw.restEndsAt).toISOString();
  if(st.fireAt===fireAt)return true;
  const ex=cw.exercises&&cw.exercises[cw.exIdx];
  const cid=window._clientId;
  const doc={id:'rp_'+cid,trainerId:window._trainerId,clientId:cid,fireAt,createdAt:new Date().toISOString()};
  if(ex&&ex.name)doc.next=String(ex.name).slice(0,80);
  st.fireAt=fireAt;
  try{await (st.busy=window._setDoc(docRef(),doc));return true;}
  catch(e){st.fireAt='';return false;}
  finally{st.busy=null;}
}
/** Powrót do aplikacji (albo koniec / pominięcie przerwy na ekranie) → bez powiadomienia. */
async function crpCancel(){
  if(!st.fireAt)return false;
  st.fireAt='';
  try{if(st.busy)await st.busy;}catch(e){}
  try{await window._del(docRef());return true;}catch(e){return false;}
}
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='hidden')crpSchedule();else crpCancel();
});
window.addEventListener('pagehide',()=>{crpSchedule();});

/** Przełącznik na ekranie Powiadomienia (tylko gdy push klienta działa). */
function crpToggleHTML(){
  if(!crpAvailable())return '';
  const on=crpOn();
  return `<label class="comms-check crp-row" data-crp-row><input type="checkbox" data-crp-toggle ${on?'checked':''}>
    <span><b>Koniec przerwy, gdy telefon jest zablokowany</b><small>Powiadomienie przyjdzie tylko wtedy, gdy schowasz aplikację w trakcie przerwy.</small></span></label>`;
}
document.addEventListener('change',e=>{
  const t=e.target;if(t&&t.matches&&t.matches('[data-crp-toggle]'))crpSetOn(!!t.checked);
});

Object.assign(window,{crpOn,crpSetOn,crpAvailable,crpSchedule,crpCancel,crpToggleHTML,_crpState:st});
})();
