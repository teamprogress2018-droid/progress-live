// ════════════════════════════════════════
// APLIKACJA KLIENTA — logowanie i powłoka
// ════════════════════════════════════════

function clientInviteTokenFromUrl(){
  try{
    const q=new URLSearchParams(location.search||'');
    const fromQ=q.get('invite')||q.get('token');
    if(fromQ)return fromQ.trim();
    const m=(location.hash||'').match(/[#&]invite=([^&]+)/);
    return m?decodeURIComponent(m[1]).trim():'';
  }catch(e){return '';}
}

/** E-mail klienta dopisany przez trenera do linku zaproszenia (?invite=…&email=…), tylko do wypełnienia pola. */
function clientInviteEmailFromUrl(){
  try{
    const q=new URLSearchParams(location.search||'');
    const v=String(q.get('email')||'').trim();
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)?v:'';
  }catch(e){return '';}
}
window.clientInviteEmailFromUrl=clientInviteEmailFromUrl;

/** Ręczny wybór widoku trenera dla konta używanego też jako klient testowy. */
function switchClientAppToTrainer(){
  try{sessionStorage.setItem('pl_auth_mode','trainer');}catch(e){}
  location.reload();
}
window.switchClientAppToTrainer=switchClientAppToTrainer;

/** „Panel trenera” w aplikacji klienta: tylko gdy to samo konto ma rolę trenera (trainerRoles/{uid}).
 *  Zwykły klient nie ma tego przycisku w DOM. Brak odpowiedzi bazy = brak przycisku. */
function clientLiveRenderTrainerSwitch(){
  // Makieta: „Panel trenera” nie zajmuje nagłówka — jest wierszem w zakładce Profil (csTrainerHubHTML).
  if(window._clientLiveScreen==='trainer'&&typeof renderClientLive==='function')renderClientLive();
}
async function clientLiveSyncTrainerSwitch(session){
  const old=document.getElementById('clive-trainer-switch');if(old&&typeof old.remove==='function')old.remove();
  window._clientViewerIsTrainer=false;
  if(!window._clientAppMode||!window._uid||typeof window._getDoc!=='function'||typeof window._doc!=='function'||!window._db)return false;
  const uid=window._uid;
  let isTrainer=false;
  try{
    const snap=await window._getDoc(window._doc(window._db,'trainerRoles',uid));
    const d=snap&&snap.exists()?snap.data():null;
    isTrainer=!!(d&&d.uid===uid&&d.role==='trainer'&&d.enabled===true);
  }catch(e){isTrainer=false;}
  if(window._uid!==uid||!window._clientAppMode)return false;
  if(session&&typeof window.tenantSessionIsCurrent==='function'&&!window.tenantSessionIsCurrent(session))return false;
  window._clientViewerIsTrainer=isTrainer;
  if(isTrainer)clientLiveRenderTrainerSwitch();
  return isTrainer;
}
window.clientLiveSyncTrainerSwitch=clientLiveSyncTrainerSwitch;
window.clientLiveRenderTrainerSwitch=clientLiveRenderTrainerSwitch;

function clientAppUrl(){
  return (location.origin+location.pathname).replace(/index\.html$/,'');
}

function newInviteToken(){
  const a=new Uint8Array(16);
  (window.crypto||crypto).getRandomValues(a);
  return Array.from(a,b=>b.toString(16).padStart(2,'0')).join('');
}

async function fetchInviteDoc(token){
  if(!token||!window._db||!window._getDoc||!window._doc)return null;
  try{
    const snap=await window._getDoc(window._doc(window._db,'invites',token));
    if(!snap.exists())return null;
    return {id:snap.id,...(snap.data()||{})};
  }catch(e){
    console.warn('Zaproszenie:',e);
    return null;
  }
}

const CLIENT_PRIVATE_COLLECTIONS=Object.freeze(['plans','sessions','tasks','packages','metricEntries','progressPhotos','odProgress','messages','checkins','formSends']);
const CLIENT_SHARED_COLLECTIONS=Object.freeze(['exercises','exerciseGifs','metricGroups','coachVideos','resources','odWorkouts','odPrograms','exerciseCues']);
function clientTenantError(code){const error=new Error(code);error.code=code;return error;}
function clientTenantId(value){return typeof value==='string'&&value.length>0&&value.length<=1500&&!/[\/\x00]/.test(value)&&value!=='.'&&value!=='..';}
function captureClientTenantSession(){
  return typeof window.captureTenantSession==='function'?window.captureTenantSession():{uid:window._uid,generation:window.tenantSessionGeneration||0};
}
function requireClientTenantSession(session){
  const current=typeof window.tenantSessionIsCurrent==='function'?window.tenantSessionIsCurrent(session):
    !!session&&session.uid===window._uid&&session.generation===(window.tenantSessionGeneration||0);
  if(!current||!clientTenantId(session.uid)||(session.clientLoadId!==undefined&&session.clientLoadId!==window._clientLoadGeneration))throw clientTenantError('client-session-changed');
}
function validateClientAccount(data,uid,session){
  requireClientTenantSession(session);
  if(!data||data.role!=='client'||!clientTenantId(data.clientId)||!clientTenantId(data.trainerId)||
    (data.uid!==undefined&&data.uid!==uid)||(data.id!==undefined&&data.id!==uid))throw clientTenantError('client-account-invalid');
  const previous=window._clientTenantBinding;
  if(previous&&previous.uid===uid&&previous.generation===session.generation&&
    ['clientId','trainerId','inviteToken'].some(key=>(previous[key]||'')!==(data[key]||'')))throw clientTenantError('client-account-link-changed');
  return Object.freeze({...data,id:uid,uid});
}
async function fetchClientAccount(uid,session=captureClientTenantSession()){
  requireClientTenantSession(session);
  if(uid!==session.uid||!window._db||!window._getDoc||!window._doc)throw clientTenantError('client-account-unavailable');
  const snap=await window._getDoc(window._doc(window._db,'clientAccounts',uid));
  requireClientTenantSession(session);
  if(!snap.exists()){
    if(window._clientTenantBinding?.uid===uid)throw clientTenantError('client-account-missing');
    return null;
  }
  if(snap.id!==uid)throw clientTenantError('client-account-invalid');
  const account=validateClientAccount({...snap.data(),id:uid},uid,session);
  window._clientTenantBinding=Object.freeze({uid,generation:session.generation,clientId:account.clientId,trainerId:account.trainerId,inviteToken:account.inviteToken||''});
  return account;
}
function clientQueryContext(account,session){
  requireClientTenantSession(session);
  const valid=validateClientAccount(account,session.uid,session);
  if(!window._db||!window._query||!window._where||!window._get||!window._col)throw clientTenantError('client-data-unavailable');
  return valid;
}
async function queryByClientId(colName,clientId,account=window._clientAccount,session=captureClientTenantSession()){
  const valid=clientQueryContext(account,session);
  if(!CLIENT_PRIVATE_COLLECTIONS.includes(colName)||clientId!==valid.clientId)throw clientTenantError('client-query-forbidden');
  const q=window._query(window._col(window._db,colName),window._where('trainerId','==',valid.trainerId),window._where('clientId','==',clientId));
  const snap=await window._get(q);
  requireClientTenantSession(session);
  const out=[];
  snap.forEach(d=>{const data=d.data()||{};if(data.trainerId===valid.trainerId&&data.clientId===clientId)out.push({...data,id:d.id,_fbId:d.id});});
  return out;
}
async function queryByTrainerId(colName,trainerId,account=window._clientAccount,session=captureClientTenantSession()){
  const valid=clientQueryContext(account,session);
  if(!CLIENT_SHARED_COLLECTIONS.includes(colName)||trainerId!==valid.trainerId)throw clientTenantError('client-query-forbidden');
  const q=window._query(window._col(window._db,colName),window._where('trainerId','==',trainerId));
  const snap=await window._get(q);
  requireClientTenantSession(session);
  const out=[];
  snap.forEach(d=>{const data=d.data()||{};if(data.trainerId===trainerId)out.push(typeof window.mapFbDoc==='function'?window.mapFbDoc(d,colName):{...data,id:d.id,_fbId:d.id});});
  return out;
}
async function queryClientForum(account,session){
  const valid=clientQueryContext(account,session),tid=valid.trainerId,cid=valid.clientId;
  const read=async(name,filters,accept)=>{
    const q=window._query(window._col(window._db,name),window._where('trainerId','==',tid),...filters);
    const snap=await window._get(q);requireClientTenantSession(session);
    const rows=[];snap.forEach(d=>{const row={...d.data(),id:d.id,_fbId:d.id};if(row.trainerId===tid&&accept(row))rows.push(row);});
    return rows;
  };
  const visible=g=>g.privacy==='public'||(Array.isArray(g.memberIds)&&g.memberIds.includes(cid));
  const groupLists=await Promise.all([
    read('forumGroups',[window._where('privacy','==','public')],g=>g.privacy==='public'),
    read('forumGroups',[window._where('privacy','==','private'),window._where('memberIds','array-contains',cid)],g=>g.privacy==='private'&&Array.isArray(g.memberIds)&&g.memberIds.includes(cid))
  ]);
  const groups=[...new Map(groupLists.flat().filter(visible).map(g=>[g.id,g])).values()];
  const posts=(await Promise.all(groups.map(g=>read('forumPosts',[window._where('groupId','==',g.id)],p=>p.groupId===g.id)))).flat();
  const comments=(await Promise.all(posts.map(p=>read('forumComments',[window._where('postId','==',p.id)],c=>c.postId===p.id)))).flat();
  return {groups,posts,comments};
}
function clientPublicSettings(data,trainerName){
  const pick=(value,keys)=>Object.fromEntries(keys.filter(k=>value&&Object.prototype.hasOwnProperty.call(value,k)).map(k=>[k,value[k]]));
  const profile=pick(data.profile,['name','title','avatar','avatarUrl']);
  if(!profile.name)profile.name=trainerName||'Trener';
  const payment=pick(data.paymentInstructions,['name','bank','currency','footer']);
  return {profile,brand:pick(data.brand,['accentColor','theme','appName','logo','font']),
    clientApp:{...pick(data.clientApp,['appName']),visibleSections:pick(data.clientApp?.visibleSections,['home','plan','calendar','homework','progress','checkin','ondemand','resources','forum','messages','profile','bodyWeight'])},
    contact:Object.fromEntries(['name','phone','address','website'].filter(k=>data.contact&&typeof data.contact[k]==='string').map(k=>[k,data.contact[k]])),
    payments:{bankAccount:payment.bank||'',currency:payment.currency||'PLN'},company:{name:payment.name||profile.name,invoice_footer:payment.footer||''}};
}

function indexForumComments(list){
  window.FORUM_COMMENTS={};
  (list||[]).forEach(c=>{
    if(!c||!c.postId)return;
    if(!window.FORUM_COMMENTS[c.postId])window.FORUM_COMMENTS[c.postId]=[];
    window.FORUM_COMMENTS[c.postId].push(c);
  });
}

function clientSaveForumPost(){
  const title=((document.getElementById('clive-fp-title')||{}).value||'').trim();
  const body=((document.getElementById('clive-fp-body')||{}).value||'').trim();
  if(!title||!body){if(typeof notify==='function')notify('Wpisz tytuł i treść');return;}
  const groups=typeof visibleForumGroups==='function'?visibleForumGroups():(window.FORUM_GROUPS||[]);
  const group=groups.find(g=>g.privacy!=='private')||groups[0];
  if(!group){if(typeof notify==='function')notify('Trener nie utworzył jeszcze grupy');return;}
  const me=typeof forumActor==='function'?forumActor():{name:'Klient',role:'klient',clientId:window._clientId};
  const now=new Date().toISOString();
  const p=withTrainer({
    id:newId('fp'),title,body,type:'post',groupId:group.id,
    authorName:me.name,authorRole:'klient',
    pinned:false,date:now.slice(0,10),createdAt:now,
    likes:0,views:0,comments:0,reactions:{},reactedBy:{}
  });
  if(me.clientId)p.clientId=me.clientId;
  window.FORUM_POSTS=window.FORUM_POSTS||[];
  window.FORUM_POSTS.unshift(p);
  persistById('forumPosts',p);
  if(typeof addNotification==='function')addNotification('system','Nowy post klienta',me.name+': '+title,'forum');
  if(typeof notify==='function')notify('✓ Post opublikowany');
  if(typeof renderClientLive==='function')renderClientLive();
}

function emptyClientCollections(){
  window.CL=[];window.PL=[];window.SE=[];window.EX=[];window.WO=[];
  window.TASKS=[];window.PACKAGES=[];window.METRIC_ENTRIES=[];
  window.METRIC_GROUPS=[];window.EX_GIF_REMOTE={};
  window.CHECKINS={};window.NOTIFICATIONS=[];
  window.FORUM_GROUPS=[];window.FORUM_POSTS=[];window.FORUM_COMMENTS={};
  window.PROGRESS_PHOTOS=[];
  window.COACH_VIDEOS=[];
  window.USER_RESOURCES=[];
  window.OD_WORKOUTS=[];
  window.OD_PROGRAMS=[];
  window.OD_PROGRESS=[];
  window.FORM_SENDS=[];
  window._cliveFormAnswers={};window._cliveCheckin={};window._clientPendingDeepLinkDone=false;
  if(window.MSGS)Object.keys(window.MSGS).forEach(k=>delete window.MSGS[k]);
}

async function loadClientApp(account,session=captureClientTenantSession()){
  account=validateClientAccount(account,session.uid,session);
  const loadId=(window._clientLoadGeneration||0)+1;window._clientLoadGeneration=loadId;
  session={...session,clientLoadId:loadId};
  window._clientAppMode=true;window._clientId=account.clientId;window._trainerId=account.trainerId;
  window._clientAccount=account;
  window._clientTenantBinding=Object.freeze({uid:session.uid,generation:session.generation,clientId:account.clientId,trainerId:account.trainerId,inviteToken:account.inviteToken||''});
  emptyClientCollections();
  window.SETTINGS=clientPublicSettings({},account.trainerName);
  const cid=account.clientId;
  const [profileSnap,publicSnap,privateRows]=await Promise.all([
    window._getDoc(window._doc(window._db,'clients',cid)),
    window._getDoc(window._doc(window._db,'trainerPublicProfiles',account.trainerId)),
    Promise.all(CLIENT_PRIVATE_COLLECTIONS.map(name=>queryByClientId(name,cid,account,session)))
  ]);
  requireClientTenantSession(session);
  if(!profileSnap.exists()||profileSnap.id!==cid||profileSnap.data().trainerId!==account.trainerId)throw clientTenantError('client-profile-invalid');
  const publicData=publicSnap.exists()?publicSnap.data():{};
  if(publicSnap.exists()&&(publicSnap.id!==account.trainerId||publicData.trainerId!==account.trainerId))throw clientTenantError('client-public-profile-invalid');
  const publicSettings=clientPublicSettings(publicData,account.trainerName);
  const visible=publicSettings.clientApp.visibleSections||{};
  // Plan i wskazówki techniczne są potrzebne zawsze. Opcjonalne biblioteki
  // pobieramy wyłącznie, gdy trener udostępnił odpowiadający im ekran.
  // exerciseCues (prowadzenie treningu) wczytuje coach-guide.js osobno, bez blokowania startu (reguły mogą być starsze).
  const clientSharedNames=CLIENT_SHARED_COLLECTIONS.filter(name=>name!=='exerciseCues').filter(name=>
    !['resources','odWorkouts','odPrograms'].includes(name)||
    (name==='resources'?visible.resources!==false:visible.ondemand!==false)
  );
  const [sharedRows,forum]=await Promise.all([
    Promise.all(clientSharedNames.map(name=>queryByTrainerId(name,account.trainerId,account,session))),
    visible.forum===false?Promise.resolve({groups:[],posts:[],comments:[]}):queryClientForum(account,session)
  ]);
  requireClientTenantSession(session);
  const privateData=Object.fromEntries(CLIENT_PRIVATE_COLLECTIONS.map((name,i)=>[name,privateRows[i]]));
  const sharedData=Object.fromEntries(clientSharedNames.map((name,i)=>[name,sharedRows[i]]));
  // Publish one complete, current-account snapshot; late requests cannot restore a previous account.
  // Pola trenera (notatki, profil, zdrowie, szkice) ze starszych kart nie trafiają do pamięci aplikacji klienta.
  const profileData={...profileSnap.data()};
  (window.CLIENT_PRIVATE_FIELDS||[]).forEach(k=>{delete profileData[k];});
  window.CL=[{...profileData,id:profileSnap.id,_fbId:profileSnap.id}];
  Object.assign(window,{PL:privateData.plans,SE:privateData.sessions,TASKS:privateData.tasks,PACKAGES:privateData.packages,
    METRIC_ENTRIES:privateData.metricEntries,PROGRESS_PHOTOS:privateData.progressPhotos,OD_PROGRESS:privateData.odProgress,
    FORM_SENDS:privateData.formSends,EX:sharedData.exercises,METRIC_GROUPS:sharedData.metricGroups,COACH_VIDEOS:sharedData.coachVideos,
    USER_RESOURCES:sharedData.resources||[],OD_WORKOUTS:sharedData.odWorkouts||[],OD_PROGRAMS:sharedData.odPrograms||[],
    FORUM_GROUPS:forum.groups,FORUM_POSTS:forum.posts,SETTINGS:publicSettings});
  window.MSGS=window.MSGS||{};window.MSGS[cid]=privateData.messages.sort((a,b)=>(a.createdAt||'').localeCompare(b.createdAt||''));
  window.CHECKINS={[cid]:privateData.checkins.sort((a,b)=>(a.date||'').localeCompare(b.date||''))};
  indexForumComments(forum.comments);
  (sharedData.exerciseGifs||[]).forEach(x=>{
    if(!x.gifUrl)return;
    const name=x.exerciseName||x.name||'';
    const key=typeof window.exerciseMediaKey==='function'?window.exerciseMediaKey(name):String(name).toLowerCase().replace(/\s+/g,' ').trim();
    if(key)window.EX_GIF_REMOTE[key]=typeof window.normalizeVideoAssetsCdnUrl==='function'?window.normalizeVideoAssetsCdnUrl(x.gifUrl):x.gifUrl;
  });
  window._tenantDataReady=true;
  try{
    if(typeof ensureScreensaverSettings==='function')ensureScreensaverSettings();
    if(typeof resetScreensaverIdle==='function')resetScreensaverIdle();
  }catch(e){}
  enterClientLiveShell();
  if(typeof privacyGateCheck==='function')privacyGateCheck();
  clientLiveSyncTrainerSwitch(session);
  startClientMessagePolling();
  // Sprawy i preferencje kontaktu — osobno, bez blokowania startu (przed publikacją reguł odczyt jest odrzucany).
  if(typeof commsClientLoad==='function')commsClientLoad(account,session);
}

/* Nowe wiadomości od trenera bez przeładowania strony: co 20 s (tylko gdy karta jest widoczna). */
let _clientMsgPoll=null;
function startClientMessagePolling(){
  if(typeof setInterval!=='function'||typeof document==='undefined'||!document.addEventListener)return;
  if(_clientMsgPoll)clearInterval(_clientMsgPoll);
  _clientMsgPoll=setInterval(()=>{if(document.visibilityState==='visible')clientRefreshMessages();},20000);
  if(!window._clientMsgVisBound){
    window._clientMsgVisBound=true;
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')clientRefreshMessages();});
  }
}
async function clientRefreshMessages(){
  const cid=window._clientId;
  if(!cid||!window._clientAppMode||!window._tenantDataReady)return;
  try{
    const session=captureClientTenantSession();
    const rows=await queryByClientId('messages',cid,window._clientAccount,session);
    requireClientTenantSession(session);
    const prev=(window.MSGS&&window.MSGS[cid])||[];
    const byId=new Map(prev.map(m=>[m.id,m]));
    let changed=false;
    rows.forEach(m=>{if(!byId.has(m.id)){byId.set(m.id,m);changed=true;}});
    if(!changed)return;
    window.MSGS[cid]=[...byId.values()].sort((a,b)=>(a.createdAt||'').localeCompare(b.createdAt||''));
    if(window._clientLiveScreen==='messages'){
      if(typeof clientMarkTrainerMsgsRead==='function')clientMarkTrainerMsgsRead(cid);
      renderClientLive();
    }else{
      const c=(window.CL||[]).find(x=>x.id===cid);
      updateClientLiveNavBadges(c);
    }
  }catch(e){/* brak sieci lub zmiana konta — kolejna próba za 20 s */}
}
window.clientRefreshMessages=clientRefreshMessages;

function enterClientLiveShell(){
  document.body.classList.add('client-app-mode');
  const authScreen=document.getElementById('auth-screen');
  if(authScreen)authScreen.style.display='none';
  const appRoot=document.getElementById('app-root');
  if(appRoot)appRoot.style.display='';
  const sidebar=document.querySelector('.sidebar');
  if(sidebar)sidebar.style.display='none';
  document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));
  const live=document.getElementById('screen-clientlive');
  if(live)live.classList.add('active');
  const c=window.CL[0];
  window.capClientId=c?c.id:window._clientId;
  renderClientLive();
  // Wyniki zapisane offline są wysyłane po kolejnym otwarciu aplikacji.
  if(typeof cwFlushLocal==='function')setTimeout(()=>cwFlushLocal(),0);
  if(typeof csOutboxFlush==='function')setTimeout(()=>csOutboxFlush(),0);
  clientTryOpenOdDeepLink();
  clientTryOpenPendingDeepLink();
}

/** URL ?checkin=1 / ?form=<sendId> / ?pay=1 albo auto-otwarcie gdy jest pending check-in/formularz. */
function clientTryOpenPendingDeepLink(){
  try{
    const q=new URLSearchParams(location.search||'');
    const formId=q.get('form')||q.get('formId');
    const wantCi=q.get('checkin')==='1'||q.get('ci')==='1';
    const wantPay=q.get('pay')==='1'||q.get('payment')==='1';
    const cid=window._clientId||(window.CL[0]&&window.CL[0].id);
    if(formId&&typeof clientOpenForm==='function'){
      setTimeout(()=>clientOpenForm(formId),350);
      return;
    }
    if(wantCi){
      setTimeout(()=>setClientLiveScreen('checkin'),350);
      return;
    }
    if(wantPay){
      setTimeout(()=>setClientLiveScreen('profile'),350);
      return;
    }
    if(window._clientPendingDeepLinkDone)return;
    window._clientPendingDeepLinkDone=true;
    const pendCi=cid&&typeof pendingCheckin==='function'?pendingCheckin(cid):null;
    if(pendCi){
      setTimeout(()=>setClientLiveScreen('checkin'),450);
      return;
    }
    const forms=cid&&typeof pendingFormSends==='function'?pendingFormSends(cid):[];
    if(forms&&forms.length&&typeof clientOpenForm==='function'){
      setTimeout(()=>clientOpenForm(forms[0].id),450);
      return;
    }
    const unpaid=cid&&typeof clientUnpaidPackages==='function'?clientUnpaidPackages(cid):[];
    if(unpaid.some(p=>p.paymentRequestedAt)){
      setTimeout(()=>setClientLiveScreen('home'),450);
    }
  }catch(e){}
}
window.clientTryOpenPendingDeepLink=clientTryOpenPendingDeepLink;

function clientTryOpenOdDeepLink(){
  try{
    const q=new URLSearchParams(location.search||'');
    const od=q.get('od');
    const odprog=q.get('odprog');
    if(odprog&&typeof openODProgramClient==='function')setTimeout(()=>openODProgramClient(odprog),400);
    else if(od&&typeof openODWorkout==='function')setTimeout(()=>openODWorkout(od),400);
  }catch(e){}
}

function renderClientLive(){
  const c=window.CL.find(x=>x.id===window._clientId)||window.CL[0];
  const content=document.getElementById('clive-screen-content');
  if(!content)return;
  let scr=window._clientLiveScreen||'home';
  const navScreens=typeof capLiveNavScreens==='function'?capLiveNavScreens():[];
  const moreScreens=typeof capLiveMoreScreens==='function'?capLiveMoreScreens():[];
  const navIds=navScreens.map(s=>s.id), moreIds=moreScreens.map(s=>s.id);
  // Podekrany otwierane z innych ekranów (np. program on-demand z „Treningi nagrane”).
  const subScreens=['session','exercise','odprogram','contact','train','messages','knowledge'];
  if(scr==='calendar'&&!(typeof capClientSectionVisible==='function'&&capClientSectionVisible('calendar')))scr='progress';
  const allowed=scr==='calendar'||navIds.includes(scr)||moreIds.includes(scr)||subScreens.includes(scr);
  if(!allowed)scr='home';
  const acctScr=(window.CS_ACCOUNT_SCREENS||[]).includes(scr);
  window._clientLiveScreen=scr;
  if(typeof csAccountMenuEnsure==='function')csAccountMenuEnsure();
  renderClientLiveNav(navScreens,moreScreens,scr);
  updateClientLiveNavBadges(c);
  if(typeof capScreenHTML==='function'&&c){
    // Podekrany „Trenera” (czat, kontakt, plan, powiadomienia…) mają drogę powrotu, bo nie ma już „Więcej”.
    // Podekrany „Profilu” mają „‹ Profil”, podekrany „Wiedzy” — „‹ Wiedza”; konto otwarte z ikony w nagłówku spoza Profilu — „‹ Wróć”.
    const trainerTab=navIds.includes('trainer'),knowTab=navIds.includes('knowledge');
    const bi=typeof csIcon==='function'?csIcon('back',18):'‹';
    const fromHub=window._clientPrevScreen==='trainer'||(typeof capTrainerGroupScreens==='function'&&capTrainerGroupScreens().includes(window._clientPrevScreen));
    const back=knowTab&&scr!=='knowledge'&&(window.CAP_KNOWLEDGE_SCREENS||['resources','ondemand','forum']).includes(scr)
      ?`<button type="button" class="cs-back-link" data-cs-back-knowledge onclick="setClientLiveScreen('knowledge')">${bi}Wiedza</button>`
      :acctScr&&!fromHub
      ?`<button type="button" class="cs-back-link" data-cs-back-account onclick="setClientLiveScreen(window._clientPrevScreen||'home')">${bi}Wróć</button>`
      :trainerTab&&scr!=='trainer'&&typeof capTrainerGroupScreens==='function'&&capTrainerGroupScreens().includes(scr)
      ?`<button type="button" class="cs-back-link" data-cs-back-trainer onclick="setClientLiveScreen('trainer')">${bi}Profil</button>`:'';
    content.innerHTML=back+capScreenHTML(scr,c);
    if(typeof capBindTodaySwipe==='function')capBindTodaySwipe(content);
  }
  else if(!c)content.innerHTML='<div style="padding:40px;text-align:center;color:var(--muted);">Nie znaleziono profilu klienta.</div>';
}

/** Rysuje dolny pasek i arkusz „Więcej” z listy ekranów (zamiast stałych przycisków w HTML). */
function renderClientLiveNav(navScreens,moreScreens,scr){
  const nav=document.getElementById('clive-nav');
  const sheet=document.getElementById('clive-more-sheet');
  if(!nav)return;
  const esc=typeof escHtml==='function'?escHtml:(s=>String(s));
  const btn=(s,extra)=>{
    const on=s.id===scr;
    return `<button type="button" class="clive-nav-btn${on?' active':''}" id="clive-bn-${esc(s.id)}" aria-current="${on?'page':'false'}" onclick="${extra||''}setClientLiveScreen('${esc(s.id)}')" onkeydown="moveClientLiveNav(event,this)"><span aria-hidden="true">${s.icon}</span><span>${esc(s.label)}</span></button>`;
  };
  // Z zakładką „Trener” nie ma arkusza „Więcej”: jego ekrany są na ekranie Trener.
  if(navScreens.some(s=>s.id==='trainer')){
    const group=typeof capTrainerGroupScreens==='function'?capTrainerGroupScreens():['trainer'];
    const know=window.CAP_KNOWLEDGE_SCREENS||['resources','ondemand','forum'];
    nav.innerHTML=navScreens.map(s=>{
      const sub=s.id==='trainer'?group.includes(scr):s.id==='knowledge'?know.includes(scr):false;
      if(s.id===scr||!sub)return btn(s);
      return btn(s).replace('class="clive-nav-btn"','class="clive-nav-btn active"').replace('aria-current="false"','aria-current="page"');
    }).join('');
    if(sheet){sheet.innerHTML='';sheet.hidden=true;}
    return;
  }
  const moreActive=moreScreens.some(s=>s.id===scr);
  const sheetOpen=sheet&&!sheet.hidden;
  nav.innerHTML=navScreens.map(s=>btn(s)).join('')+
    (moreScreens.length?`<button type="button" class="clive-nav-btn${moreActive?' active':''}" id="clive-bn-more" aria-expanded="${sheetOpen?'true':'false'}" aria-controls="clive-more-sheet" aria-haspopup="true" onclick="toggleCliveMoreNav()" onkeydown="moveClientLiveNav(event,this)"><span aria-hidden="true">${typeof csIcon==='function'?csIcon('more'):'☰'}</span><span>Więcej</span></button>`:'');
  if(sheet)sheet.innerHTML=moreScreens.map(s=>btn(s,'closeCliveMoreNav();')).join('');
}
window.renderClientLiveNav=renderClientLiveNav;

/** Strzałki umożliwiają przejście po dolnym pasku bez odbierania Enterowi roli akcji. */
function moveClientLiveNav(event,current){
  const keys=['ArrowLeft','ArrowRight','Home','End'];
  if(!keys.includes(event.key))return;
  const buttons=[...document.querySelectorAll('#clive-nav .clive-nav-btn')];
  const index=buttons.indexOf(current);
  if(index<0||!buttons.length)return;
  let next=index;
  if(event.key==='Home')next=0;
  else if(event.key==='End')next=buttons.length-1;
  else next=(index+(event.key==='ArrowLeft'?-1:1)+buttons.length)%buttons.length;
  event.preventDefault();
  buttons[next].focus();
}
window.moveClientLiveNav=moveClientLiveNav;

function updateClientLiveNavBadges(c){
  const cid=c&&c.id;
  const setBadge=(id,on)=>{
    const bn=document.getElementById(id);if(!bn)return;
    let dot=bn.querySelector('.clive-nav-badge');
    if(on){
      if(!dot){
        dot=document.createElement('span');
        dot.className='clive-nav-badge';
        dot.style.cssText='position:absolute;top:4px;right:10px;width:8px;height:8px;border-radius:50%;background:var(--accent);border:1px solid var(--s1);';
        // Kropka nie jest tylko kolorem: czytnik ekranu usłyszy „nowe”.
        dot.innerHTML='<span class="sr-only">, nowe</span>';
        bn.style.position=bn.style.position||'relative';
        bn.appendChild(dot);
      }
      dot.style.display='block';
    }else if(dot){
      dot.style.display='none';
    }
  };
  const pendPay=cid&&typeof clientUnpaidPackages==='function'?clientUnpaidPackages(cid).length>0:false;
  const unread=!!(cid&&typeof clientHasUnreadFromTrainer==='function'&&clientHasUnreadFromTrainer(cid));
  setBadge('clive-bn-profile',pendPay);
  // Czat ma własny przycisk na pasku; „Więcej” świeci tylko, gdy czatu na pasku nie ma.
  setBadge('clive-bn-more',pendPay||(unread&&!document.getElementById('clive-bn-messages')));
  setBadge('clive-bn-home',false);
  setBadge('clive-bn-messages',unread);
  setBadge('clive-bn-trainer',unread||pendPay);
}
window.updateClientLiveNavBadges=updateClientLiveNavBadges;

function setClientLiveScreen(scr){
  // „Trening” w pasku: jeśli dziś jest trening (lub trwa), od razu otwiera ćwiczenie.
  if(scr==='train'&&typeof csTrainEntry==='function'&&csTrainEntry()){window._clientLiveScreen='train';return;}
  if(scr!=='plan')window._csPlanOpen=null;
  if(scr!=='progress')window._csProgressFull=false;
  // „‹ Wróć” z ekranów konta (Profil, Powiadomienia) wraca tam, skąd klient przyszedł.
  const prev=window._clientLiveScreen;
  if(prev&&prev!==scr&&!(window.CS_ACCOUNT_SCREENS||[]).includes(prev))window._clientPrevScreen=prev;
  window._clientLiveScreen=scr;
  if(scr==='messages'&&window._clientId&&typeof clientMarkTrainerMsgsRead==='function'){
    try{clientMarkTrainerMsgsRead(window._clientId);}catch(e){}
  }
  renderClientLive();
}
function toggleCliveMoreNav(){
  const sheet=document.getElementById('clive-more-sheet');
  if(!sheet)return;
  const opening=sheet.hidden;
  sheet.hidden=!opening;
  const b=document.getElementById('clive-bn-more');
  if(b)b.setAttribute('aria-expanded',opening?'true':'false');
  if(opening){
    const first=sheet.querySelector('button');
    if(first)first.focus();
  }
}
window.toggleCliveMoreNav=toggleCliveMoreNav;
function closeCliveMoreNav(returnFocus){
  const sheet=document.getElementById('clive-more-sheet');
  const b=document.getElementById('clive-bn-more');
  if(!sheet||sheet.hidden)return;
  sheet.hidden=true;
  if(b)b.setAttribute('aria-expanded','false');
  if(returnFocus&&b)b.focus();
}
window.closeCliveMoreNav=closeCliveMoreNav;
document.addEventListener('keydown',event=>{
  if(event.key==='Escape')closeCliveMoreNav(true);
});
document.addEventListener('click',event=>{
  const target=event.target;
  if(target&&target.closest&&!target.closest('#clive-more-sheet,#clive-bn-more'))closeCliveMoreNav(false);
});

function capGoScreen(scr){
  if(window._clientAppMode){setClientLiveScreen(scr);return;}
  if(typeof setCapScreen==='function')setCapScreen(scr);
}

function clientCalNav(delta){
  const now=new Date();
  const d=window._cliveCal||{y:now.getFullYear(),m:now.getMonth()};
  d.m+=Number(delta)||0;
  while(d.m<0){d.m+=12;d.y--;}
  while(d.m>11){d.m-=12;d.y++;}
  window._cliveCal=d;
  capGoScreen('calendar');
}
function clientMarkSalaDone(plannedId){
  if(!window._clientAppMode){
    if(typeof notify==='function')notify('Podgląd — klient oznacza salę w swojej apce');
    return;
  }
  if(typeof openSalaDoneModal==='function')openSalaDoneModal(plannedId);
  else if(typeof notify==='function')notify('Nie można zapisać treningu na sali');
}
window.clientMarkSalaDone=clientMarkSalaDone;

function clientOpenSession(id){
  window._cliveSessionId=id;
  capGoScreen('session');
}

function clientOpenExercise(name){
  window._cliveExerciseName=name;
  if(window._clientAppMode)setClientLiveScreen('exercise');
  else if(typeof setCapScreen==='function')setCapScreen('exercise');
}

function clientOpenForm(sendId){
  window._cliveFormSendId=sendId;
  window._cliveFormAnswers=window._cliveFormAnswers||{};
  const send=(window.FORM_SENDS||[]).find(s=>s.id===sendId);
  if(!window._cliveFormAnswers[sendId]){
    window._cliveFormAnswers[sendId]=send?Object.assign({},formSendAnswersMap(send)):{};
  }
  setClientLiveScreen('formfill');
}

function clientFormSetAnswer(sendId,qid,val){
  window._cliveFormAnswers=window._cliveFormAnswers||{};
  if(!window._cliveFormAnswers[sendId])window._cliveFormAnswers[sendId]={};
  window._cliveFormAnswers[sendId][qid]=val;
}

function clientFormPick(sendId,qid,val){
  clientFormSetAnswer(sendId,qid,val);
  renderClientLive();
}

function clientSubmitForm(sendId){
  const send=(window.FORM_SENDS||[]).find(s=>s.id===sendId);
  if(!send){if(typeof notify==='function')notify('Nie znaleziono formularza');return;}
  const answers=(window._cliveFormAnswers&&window._cliveFormAnswers[sendId])||{};
  const r=applyFormSubmit(send,answers);
  if(!r.ok){
    if(r.error==='required'){if(typeof notify==='function')notify('Uzupełnij wymagane pytania ('+r.missing.length+')');}
    else if(r.error==='already'){if(typeof notify==='function')notify('Ten formularz jest już wysłany');}
    else if(typeof notify==='function')notify('Nie udało się wysłać');
    return;
  }
  persistById('formSends',send);
  const name=send.formName||'Formularz';
  if(typeof fireIntEvent==='function'){
    try{
      const c=(window.CL||[]).find(x=>x.id===send.clientId);
      fireIntEvent('form.submitted',{
        form:{id:send.id,formId:send.formId,formName:name,clientId:send.clientId,intake:!!(r.intakeSync&&r.intakeSync.changed)},
        client:{id:send.clientId,name:(c&&c.name)||'',email:(c&&c.email)||''}
      });
    }catch(e){console.warn('fireIntEvent form',e);}
  }
  if(typeof notify==='function')notify('✓ Wysłano: '+name);
  if(typeof pushClientMsg==='function')pushClientMsg('Wypełniłem formularz: '+name);
  if(typeof addNotification==='function'){
    const c=(window.CL||[]).find(x=>x.id===send.clientId);
    const sync=r.intakeSync;
    if(sync&&sync.changed){
      addNotification('form','Ankieta — profil zaktualizowany',(c?c.name+': ':'')+(sync.summary||name),'clients');
      if(typeof cpClientId!=='undefined'&&cpClientId===send.clientId&&typeof renderCPOverview==='function'&&c){
        try{renderCPOverview(c);}catch(e){}
      }
      if(typeof renderDash==='function')try{renderDash();}catch(e){}
      if(typeof renderClients==='function')try{renderClients();}catch(e){}
    }else{
      addNotification('form','Formularz wypełniony',(c?c.name+' — ':'')+name,'forms');
    }
  }
  try{if(typeof renderDashFormFollowup==='function')renderDashFormFollowup();}catch(e){}
  try{if(typeof renderDash==='function'&&!(r.intakeSync&&r.intakeSync.changed)){/* intake path already refreshed dash */}}catch(e){}
  window._cliveFormSendId=null;
  setClientLiveScreen('forms');
}

function prepareAuthForInvite(){
  const token=clientInviteTokenFromUrl();
  window._pendingInviteToken=token||window._pendingInviteToken||'';
  const hint=document.getElementById('auth-role-hint');
  if(window._pendingInviteToken){
    if(hint)hint.textContent='Aplikacja klienta — ustaw hasło z zaproszenia trenera';
    authShowRegister();
    // An invite must not disclose client names or email addresses before sign-in.
    const tokEl=document.getElementById('auth-reg-token');if(tokEl)tokEl.value=window._pendingInviteToken;
    // Kod jest w linku — pole kodu niepotrzebne. E-mail z linku (jeśli trener go dodał) wpisujemy od razu.
    const tokField=document.getElementById('auth-reg-token-field');if(tokField)tokField.hidden=true;
    const em=document.getElementById('auth-reg-email');if(em)em.readOnly=false;
    const linkEmail=clientInviteEmailFromUrl();
    if(em&&linkEmail&&!em.value)em.value=linkEmail;
    const sub=document.getElementById('auth-reg-sub');
    if(sub)sub.textContent='Wymyśl hasło i zobacz swój plan.';
    if(em&&em.value){const pw=document.getElementById('auth-reg-password');if(pw)setTimeout(()=>{try{pw.focus();}catch(e){}},60);}
  }else if(hint){
    hint.textContent='Zaloguj się do swojego konta';
  }
}

function authShowRegister(){
  const login=document.getElementById('auth-login-view');
  const reset=document.getElementById('auth-reset-view');
  const reg=document.getElementById('auth-register-view');
  if(login)login.style.display='none';
  if(reset)reset.style.display='none';
  if(reg)reg.style.display='block';
  // Strona startowa: formularz jest w oknie, które trzeba pokazać (np. link z zaproszeniem).
  if(typeof window.landingOpenAuth==='function')window.landingOpenAuth();
}
function authShowLoginFromClient(){
  const login=document.getElementById('auth-login-view');
  const reset=document.getElementById('auth-reset-view');
  const reg=document.getElementById('auth-register-view');
  if(reg)reg.style.display='none';
  if(reset)reset.style.display='none';
  if(login)login.style.display='block';
  const hint=document.getElementById('auth-role-hint');
  if(hint)hint.textContent='Aplikacja klienta — zaloguj się i od razu zobacz swój trening';
  const button=document.getElementById('auth-login-btn');
  if(button)button.textContent='Wejdź do swojej aplikacji';
}

function authSetError(id,msg){
  const el=document.getElementById(id);
  if(!el)return;
  if(!msg){el.style.display='none';el.textContent='';return;}
  el.textContent=msg;
  el.style.display='block';
}

function clientAppJoinedPatch(nowIso){
  const t=nowIso||new Date().toISOString();
  return{appJoined:true,appJoinedAt:t,inviteAcceptedAt:t,inviteSent:true,appInvited:true};
}
window.clientAppJoinedPatch=clientAppJoinedPatch;

async function acceptClientInvite(token,email,uid,session=captureClientTenantSession()){
  requireClientTenantSession(session);
  if(uid!==session.uid||!clientTenantId(token)||!window._runTransaction||!window._serverTimestamp)throw clientTenantError('client-invite-unavailable');
  const inviteRef=window._doc(window._db,'invites',token),accountRef=window._doc(window._db,'clientAccounts',uid);
  const accepted=await window._runTransaction(window._db,async tx=>{
    requireClientTenantSession(session);
    const inviteSnap=await tx.get(inviteRef),accountSnap=await tx.get(accountRef);
    requireClientTenantSession(session);
    if(!inviteSnap.exists())throw clientTenantError('client-invite-invalid');
    const inv=inviteSnap.data();
    if(!clientTenantId(inv.clientId)||!clientTenantId(inv.trainerId)||inv.revoked===true||
      typeof inv.emailLower!=='string'||inv.emailLower!==email.toLowerCase())throw clientTenantError('client-invite-invalid');
    if(accountSnap.exists()){
      const account=validateClientAccount({...accountSnap.data(),id:uid},uid,session);
      if(account.clientId!==inv.clientId||account.trainerId!==inv.trainerId||account.inviteToken!==token||inv.consumedBy!==uid)throw clientTenantError('client-account-link-changed');
      return account;
    }
    const expires=inv.expiresAt&&typeof inv.expiresAt.toMillis==='function'?inv.expiresAt.toMillis():inv.expiresAt instanceof Date?inv.expiresAt.getTime():NaN;
    if(!Number.isFinite(expires)||expires<=Date.now()||inv.consumedBy)throw clientTenantError('client-invite-expired');
    const account={role:'client',uid,clientId:inv.clientId,trainerId:inv.trainerId,inviteToken:token,
      clientName:inv.clientName||'',trainerName:inv.trainerName||'',email,createdAt:new Date().toISOString()};
    tx.set(accountRef,account);
    tx.set(inviteRef,{consumedBy:uid,consumedAt:window._serverTimestamp()},{merge:true});
    return Object.freeze({...account,id:uid});
  });
  requireClientTenantSession(session);
  return accepted;
}

async function doClientRegister(){
  const token=(document.getElementById('auth-reg-token')?.value||window._pendingInviteToken||clientInviteTokenFromUrl()||'').trim();
  const email=(document.getElementById('auth-reg-email')?.value||'').trim();
  const pass=document.getElementById('auth-reg-password')?.value||'';
  const pass2=document.getElementById('auth-reg-password2')?.value||'';
  const btn=document.getElementById('auth-reg-btn');
  authSetError('auth-reg-error','');
  if(!token){authSetError('auth-reg-error','Wpisz kod od trenera albo otwórz link z jego wiadomości.');return;}
  if(!email||!pass){authSetError('auth-reg-error','Wpisz e-mail i hasło.');return;}
  if(pass.length<6){authSetError('auth-reg-error','Hasło musi mieć co najmniej 6 znaków.');return;}
  if(pass!==pass2){authSetError('auth-reg-error','Hasła nie są takie same.');return;}
  const privacyBox=document.getElementById('auth-reg-privacy');
  if(privacyBox&&privacyBox.type==='checkbox'&&!privacyBox.checked){authSetError('auth-reg-error','Zaznacz akceptację polityki prywatności.');if(typeof privacyBox.focus==='function')privacyBox.focus();return;}
  const regConsents=typeof privacyBuildConsents==='function'?privacyBuildConsents(!!(document.getElementById('auth-reg-health')||{}).checked):null;
  if(!window._createUser){authSetError('auth-reg-error','Brak połączenia z logowaniem. Odśwież stronę.');return;}
  if(btn){btn.disabled=true;btn.textContent='Zakładanie konta...';}
  let completeRegistration,failRegistration,registrationSession;
  const registrationReady=new Promise((resolve,reject)=>{completeRegistration=resolve;failRegistration=reject;});
  registrationReady.catch(()=>{});
  window._clientRegistrationPromise=registrationReady;
  try{
    let cred;
    try{cred=await window._createUser(email,pass);}
    catch(e){
      if(e.code!=='auth/email-already-in-use'||!window._signInClient)throw e;
      cred=await window._signInClient(email,pass);
    }
    const uid=cred.user.uid;
    registrationSession=captureClientTenantSession();requireClientTenantSession(registrationSession);
    if(uid!==registrationSession.uid)throw clientTenantError('client-session-changed');
    const inv=await acceptClientInvite(token,email,uid,registrationSession);
    // Zgody RODO z formularza — gdy zapis się nie uda, czekają w telefonie (privacy.js) i bramka nie pyta drugi raz.
    if(regConsents&&typeof privacySaveConsents==='function')await privacySaveConsents(inv.clientId,regConsents).catch(()=>false);
    completeRegistration();
    if(window._clientRegistrationPromise===registrationReady)window._clientRegistrationPromise=null;
    // Domknięcie pętli zaproszenia — trener widzi „W apce”
    try{
      const joinedAt=new Date().toISOString();
      const patch=typeof clientAppJoinedPatch==='function'?clientAppJoinedPatch(joinedAt):{
        appJoined:true,appJoinedAt:joinedAt,inviteAcceptedAt:joinedAt,inviteSent:true,appInvited:true
      };
      await window._setDoc(window._doc(window._db,'clients',inv.clientId),patch,{merge:true});
      requireClientTenantSession(registrationSession);
      const nid='n_join_'+uid;
      if(window._setDoc&&window._doc){
        await window._setDoc(window._doc(window._db,'notifications',nid),{
          id:nid,
          trainerId:inv.trainerId,
          clientId:inv.clientId,
          type:'system',
          title:'Klient w aplikacji',
          body:(inv.clientName||email)+' założył konto',
          action:'clients',
          read:false,
          createdAt:joinedAt,
          time:'teraz'
        },{merge:true});
      }
      requireClientTenantSession(registrationSession);
      if(typeof newId==='function'){
        const msg={
          id:'msg_join_'+uid,
          clientId:inv.clientId,
          text:'Konto w aplikacji Progress Live założone 👋',
          out:false,
          time:new Date().toLocaleTimeString('pl',{hour:'2-digit',minute:'2-digit'}),
          createdAt:joinedAt,
          trainerId:inv.trainerId
        };
        await window._setDoc(window._doc(window._db,'messages',msg.id),msg);
      }
    }catch(e){console.warn('Oznaczenie appJoined:',e);}
    requireClientTenantSession(registrationSession);
    window._pendingInviteToken='';
    try{history.replaceState(null,'',location.pathname+(location.search||'').replace(/[?&]invite=[^&]*/g,'').replace(/^&/,'?')||location.pathname);}catch(e){}
  }catch(e){
    failRegistration(e);
    if(!window._uid&&window._clientRegistrationPromise===registrationReady)window._clientRegistrationPromise=null;
    const msgs={
      'auth/email-already-in-use':'Ten e-mail ma już konto. Jeśli to Ty — wróć i zaloguj się hasłem. Jeśli to e-mail trenera — użyj innego (swój) z zaproszenia.',
      'auth/invalid-email':'Nieprawidłowy adres e-mail.',
      'auth/weak-password':'Hasło jest za słabe (min. 6 znaków).',
      'auth/operation-not-allowed':'Rejestracja e-mail/hasło jest wyłączona w Firebase.',
      'permission-denied':'Zaproszenie nie pasuje do konta lub wygasło. Poproś trenera o nowy link.',
      'client-invite-expired':'Zaproszenie wygasło albo zostało użyte. Poproś trenera o nowy link.',
      'client-invite-invalid':'Zaproszenie nie pasuje do podanego adresu. Sprawdź adres lub poproś trenera o nowy link.',
      'client-account-link-changed':'To konto ma już inne powiązanie z trenerem. Nie zostało zmienione.'
    };
    authSetError('auth-reg-error',msgs[e.code]||('Nie udało się założyć konta. Spróbuj ponownie za chwilę.'+(e&&e.code?' ('+e.code+')':'')));
  }finally{
    if(btn){btn.disabled=false;btn.textContent='Utwórz konto i wejdź';}
  }
}

function pushClientMsg(text){
  const clientId=window._clientId;
  if(!clientId||!text||!text.trim())return Promise.resolve(false);
  const msg=withTrainer({
    id:newId('msg'),
    clientId,
    text:text.trim(),
    out:false,
    kind:'direct',
    time:new Date().toLocaleTimeString('pl',{hour:'2-digit',minute:'2-digit'}),
    createdAt:new Date().toISOString()
  });
  if(!window._clientAppMode){
    if(!window.MSGS[clientId])window.MSGS[clientId]=[];
    window.MSGS[clientId].push(msg);
    persistById('messages',msg);
    renderClientLive();
    try{if(typeof updateInboxNavBadge==='function')updateInboxNavBadge();}catch(e){}
    return Promise.resolve(true);
  }
  const save=async()=>{
    try{
      const saved=typeof clientConfirmWrite==='function'?await clientConfirmWrite('messages',msg,captureClientTenantSession()):await persistById('messages',msg);
      if(!saved)return false;
      if(!window.MSGS[clientId])window.MSGS[clientId]=[];
      window.MSGS[clientId].push(msg);
      return true;
    }catch(e){return false;}
  };
  return save().then(saved=>{
    if(!saved)return false;
  // Jeśli trener ma już otwarty ten czat — oznacz jako przeczytane od razu
  try{
    if(typeof curChat!=='undefined'&&curChat===clientId&&typeof msgSetLastRead==='function')msgSetLastRead(clientId);
  }catch(e){}
  renderClientLive();
  try{if(typeof updateInboxNavBadge==='function')updateInboxNavBadge();}catch(e){}
  try{if(typeof renderDashMsgFollowup==='function')renderDashMsgFollowup();}catch(e){}
  try{if(typeof renderInbox==='function'&&document.getElementById('screen-inbox')&&document.getElementById('screen-inbox').classList.contains('active'))renderInbox();}catch(e){}
    return true;
  });
}

async function clientSendChat(){
  const inp=document.getElementById('clive-chat-input');
  if(!inp||window._clientChatSending)return;
  const text=inp.value;
  if(!text.trim())return;
  const button=inp.parentElement&&inp.parentElement.querySelector('button');
  window._clientChatSending=true;
  if(button){button.disabled=true;button.dataset.originalLabel=button.textContent;button.textContent='Wysyłanie…';}
  try{
    const sent=await pushClientMsg(text);
    if(sent)inp.value='';
    else if(typeof notify==='function')notify('Wiadomość nie została potwierdzona. Tekst pozostał w polu — spróbuj ponownie.');
  }finally{
    window._clientChatSending=false;
    if(button){button.disabled=false;button.textContent=button.dataset.originalLabel||'Wyślij';delete button.dataset.originalLabel;}
  }
}

function clientConfirmAttendance(){
  pushClientMsg('Potwierdzam obecność na dzisiejszym treningu.');
  if(typeof notify==='function')notify('✓ Potwierdzenie poszło do trenera');
}

function capPickCheckin(field,val){
  window._cliveCheckin=window._cliveCheckin||{};
  window._cliveCheckin[field]=val;
  renderClientLive();
}

async function clientSubmitCheckin(){
  const a=window._cliveCheckin||(window._cliveCheckin={});
  const clientId=window._clientId;
  if(!clientId||a.saving)return false;
  if(typeof filledThisWeek==='function'&&filledThisWeek(clientId)&&typeof pendingCheckin==='function'&&!pendingCheckin(clientId)){
    if(typeof notify==='function')notify('Check-in z tego tygodnia już jest');
    return false;
  }
  // Każda skala musi być zaznaczona — brak odpowiedzi nie może po cichu stać się „3” i fałszować wyniku.
  const SCALE_LABELS={energy:'energia',sleep:'sen',stress:'stres',nutrition:'odżywianie'};
  // Plan klienta: nastrój i głód też są obowiązkowe (plan-client-client.js).
  const extra=typeof pkcCheckinExtra==='function'&&pkcCheckinExtra();
  if(extra)Object.assign(SCALE_LABELS,window.PKC_EXTRA_SCALES||{});
  const missing=Object.keys(SCALE_LABELS).filter(k=>!(+a[k]>=1&&+a[k]<=5));
  if(missing.length){
    if(typeof notify==='function')notify('Zaznacz jeszcze: '+missing.map(k=>SCALE_LABELS[k]).join(', '));
    a.missing=missing;
    renderClientLive();
    return false;
  }
  a.missing=null;
  const answers={
    energy:+a.energy,sleep:+a.sleep,stress:+a.stress,nutrition:+a.nutrition,
    workouts:a.workouts!=null?+a.workouts:0,weight:a.weight||'',notes:a.notes||''
  };
  if(extra){answers.mood=+a.mood;answers.hunger=+a.hunger;answers.hardest=String(a.hardest||'').slice(0,500);}
  const session=captureClientTenantSession();
  a.saving=true;
  let ci;
  try{
    requireClientTenantSession(session);
    if(!window._db||typeof window._getDoc!=='function'||typeof window._doc!=='function')throw clientTenantError('client-checkin-unavailable');
    const pending=typeof pendingCheckin==='function'?pendingCheckin(clientId):null;
    const now=new Date().toISOString();
    if(!a.saveRecord)a.saveRecord={id:pending?.id||newId('ci'),docId:pending?._fbId||pending?.id||null,
      date:pending?.date||(typeof dateStr==='function'?dateStr(new Date()):now.slice(0,10)),createdAt:pending?.createdAt||now,filledAt:now};
    const draft=a.saveRecord;
    const docId=draft.docId||draft.id;
    let stored=null;
    try{
      const snap=await window._getDoc(window._doc(window._db,'checkins',docId));
      if(snap.exists())stored={...snap.data(),_fbId:snap.id};
    }catch(e){if(e.code!=='permission-denied'&&e.code!=='firestore/permission-denied')throw e;}
    requireClientTenantSession(session);
    const owner=window._clientAppMode?window._trainerId:window._uid;
    if(stored&&(stored.trainerId!==owner||stored.clientId!==clientId))throw clientTenantError('client-checkin-owner');
    // A locally queued check-in may never have reached Firestore. New records
    // use the client create schema; existing records retain trainer-only metadata.
    const candidate=withTrainer(stored?{...stored,id:stored.id||docId}:{id:draft.id,clientId,date:draft.date,createdAt:draft.createdAt});
    Object.assign(candidate,{answers,score:typeof scoreCheckinAnswers==='function'?scoreCheckinAnswers(answers):Math.round((answers.energy+answers.sleep+(6-answers.stress)+answers.nutrition)/4*20),
      status:'filled',filledBy:'client',filledAt:draft.filledAt});
    ci=await clientConfirmWrite('checkins',candidate,session,['answers','score','status','filledBy','filledAt']);
    if(!ci)throw clientTenantError('client-write-unconfirmed');
    requireClientTenantSession(session);
    if(window._cliveCheckin!==a)return false;
    ci={...ci,id:docId,_fbId:docId};
    window.CHECKINS=window.CHECKINS||{};
    const list=window.CHECKINS[clientId]||(window.CHECKINS[clientId]=[]);
    const existing=list.find(item=>item.id===ci.id);
    if(existing){Object.keys(existing).forEach(key=>delete existing[key]);Object.assign(existing,ci);ci=existing;}
    else list.push(ci);
  }catch(e){
    try{requireClientTenantSession(session);if(window._cliveCheckin===a&&typeof notify==='function')notify('Nie udało się potwierdzić zapisu check-inu. Odpowiedzi pozostają w formularzu — spróbuj ponownie.');}catch(stale){}
    return false;
  }finally{a.saving=false;}
  if(typeof syncClientFromCheckin==='function')try{syncClientFromCheckin(ci);}catch(e){}
  if(typeof fireIntEvent==='function')try{
    const cl=(window.CL||[]).find(x=>x.id===clientId)||{};
    fireIntEvent('checkin.completed',{checkin:{id:ci.id,clientId,date:ci.date,score:ci.score,filledBy:'client',weight:answers.weight||''},client:{id:clientId,name:cl.name||'',email:cl.email||''}});
  }catch(e){}
  if(typeof emitAppEvent==='function')try{emitAppEvent('checkin.submitted',{clientId,checkinId:ci.id,score:ci.score,filledBy:'client'});}catch(e){}
  window._cliveCheckin={};
  pushClientMsg('Ankieta tygodniowa wysłana'+(answers.weight?' (waga '+answers.weight+' kg)':'')+'.');
  if(typeof addNotification==='function'){
    const me=(window.CL||[]).find(x=>x.id===clientId)||(window.CL||[])[0];
    const wBit=answers.weight?' · waga '+answers.weight+' kg':'';
    addNotification('task','Nowy check-in od klienta',((me&&me.name)||'Klient')+wBit,'checkin');
  }
  if(typeof notify==='function')notify('✓ Check-in wysłany do trenera');
  window._clientLiveScreen='home';
  renderClientLive();
  try{if(typeof renderDashCheckinFollowup==='function')renderDashCheckinFollowup();}catch(e){}
  return true;
}

async function ensureClientInvite(client){
  if(!client)return '';
  if(window._clientAppMode||!window._uid||!client.email||!window._db||!window._setDoc)throw clientTenantError('client-invite-unavailable');
  const session=captureClientTenantSession();requireClientTenantSession(session);
  const token=newInviteToken();
  const link=clientAppUrl()+'?invite='+encodeURIComponent(token);
  const now=new Date().toISOString();
  const payload=withTrainer({
    id:token,
    clientId:client.id,
    clientName:client.name||'',
    email:client.email.trim(),emailLower:client.email.trim().toLowerCase(),
    trainerName:typeof getTrainerName==='function'?getTrainerName('Trener'):'Trener',
    createdAt:now,updatedAt:now,
    expiresAt:new Date(Date.now()+7*86400000),consumedBy:null,consumedAt:null,revoked:false
  });
  await window._setDoc(window._doc(window._db,'invites',token),payload);
  requireClientTenantSession(session);
  client.inviteToken=token;client.inviteLink=link;client.inviteCreatedAt=payload.createdAt;
  await persistById('clients',client);
  requireClientTenantSession(session);
  return link;
}

window.clientInviteTokenFromUrl=clientInviteTokenFromUrl;
window.fetchClientAccount=fetchClientAccount;
window.loadClientApp=loadClientApp;
window.enterClientLiveShell=enterClientLiveShell;
window.renderClientLive=renderClientLive;
window.setClientLiveScreen=setClientLiveScreen;
window.capGoScreen=capGoScreen;
window.clientCalNav=clientCalNav;
window.clientOpenSession=clientOpenSession;
window.clientOpenExercise=clientOpenExercise;
window.clientOpenForm=clientOpenForm;
window.clientFormSetAnswer=clientFormSetAnswer;
window.clientFormPick=clientFormPick;
window.clientSubmitForm=clientSubmitForm;
window.prepareAuthForInvite=prepareAuthForInvite;
window.authShowRegister=authShowRegister;
window.authShowLoginFromClient=authShowLoginFromClient;
window.doClientRegister=doClientRegister;
window.pushClientMsg=pushClientMsg;
window.clientSendChat=clientSendChat;
window.clientConfirmAttendance=clientConfirmAttendance;
window.capPickCheckin=capPickCheckin;
window.clientSubmitCheckin=clientSubmitCheckin;
window.ensureClientInvite=ensureClientInvite;
window.newInviteToken=newInviteToken;
window.clientAppUrl=clientAppUrl;
window.queryByTrainerId=queryByTrainerId;
window.clientSaveForumPost=clientSaveForumPost;
window.clientToggleTask=clientToggleTask;
window.cwOpen=cwOpen;
window.cwClose=cwClose;
window.cwBegin=cwBegin;
window.cwPatchSet=cwPatchSet;
window.cwCheckSet=cwCheckSet;
window.cwStartRest=cwStartRest;
window.cwGoEx=cwGoEx;
window.cwSkipRest=cwSkipRest;
window.cwSkipEx=cwSkipEx;
window.cwPrevEx=cwPrevEx;
window.cwRate=cwRate;
window.cwFinish=cwFinish;
window.cwSwapEx=cwSwapEx;
window.cwReportProblem=cwReportProblem;
window.ppPick=ppPick;
window.ppSave=ppSave;
window.ppDelete=ppDelete;
window.ppOpenDraft=ppOpenDraft;
window.ppCloseDraft=ppCloseDraft;
window.ppSetCmp=ppSetCmp;
window.ppCmpView=ppCmpView;

document.addEventListener('DOMContentLoaded',prepareAuthForInvite);

function clientToggleTask(id){
  const t=(window.TASKS||[]).find(x=>x.id===id);
  if(!t)return;
  if(typeof isHomework==='function'&&isHomework(t)){
    if(typeof clientStartHomework==='function')clientStartHomework(id);
    return;
  }
  const today=typeof todayYmd==='function'?todayYmd():new Date().toISOString().slice(0,10);
  if(typeof isHabit==='function'&&isHabit(t)){
    toggleHabitDay(t,today);
    persistById('tasks',t);
    const done=habitDoneOn(t,today);
    const streak=habitStreak(t,today);
    if(typeof notify==='function')notify(done?('✓ Dziś zrobione'+(streak?' · 🔥 '+streak:'')):'Nawyk odznaczony');
    if(typeof renderClientLive==='function')renderClientLive();
    try{if(typeof renderDashHabitFollowup==='function')renderDashHabitFollowup();}catch(e){}
    return;
  }
  if(typeof isChallenge==='function'&&isChallenge(t)){
    if(typeof challengeCanCheck==='function'&&!challengeCanCheck(t,today,today)){
      const p=typeof challengeProgress==='function'?challengeProgress(t,today):null;
      if(typeof notify==='function')notify(p&&p.before?'Wyzwanie jeszcze się nie zaczęło':p&&p.won?'Wyzwanie ukończone 🏆':'Wyzwanie już się skończyło');
      return;
    }
    toggleChallengeDay(t,today,today);
    persistById('tasks',t);
    const p=typeof challengeProgress==='function'?challengeProgress(t,today):null;
    const done=typeof habitDoneOn==='function'&&habitDoneOn(t,today);
    if(typeof notify==='function'){
      if(p&&p.won)notify('🏆 Wyzwanie ukończone · '+p.done+'/'+p.target);
      else notify(done?('✓ '+((p&&p.done)||0)+'/'+(p?p.target:'')+' dni'):'Wyzwanie odznaczone');
    }
    if(typeof renderClientLive==='function')renderClientLive();
    try{if(typeof renderDashHabitFollowup==='function')renderDashHabitFollowup();}catch(e){}
    return;
  }
  t.status=t.status==='done'?'open':'done';
  t.updatedAt=new Date().toISOString();
  persistById('tasks',t);
  if(typeof notify==='function')notify(t.status==='done'?'✓ Zadanie zrobione':'Zadanie znów otwarte');
  renderClientLive();
}

function clientStartHomework(taskId){
  const t=(window.TASKS||[]).find(x=>x.id===taskId);
  const wid=t&&t.odWorkoutId;
  if(!wid){
    if(typeof notify==='function')notify('Brak powiązanego treningu');
    return;
  }
  window._odHwTaskId=taskId;
  if(typeof openODWorkout==='function')openODWorkout(wid);
  else if(typeof notify==='function')notify('Nie można odtworzyć treningu');
}

function openHomeworkDoneModal(taskId){
  const t=(window.TASKS||[]).find(x=>x.id===taskId);
  if(!t)return;
  const w=(typeof allODWorkouts==='function'?allODWorkouts():[]).find(x=>x&&x.id===t.odWorkoutId);
  let m=document.getElementById('m-hw-done');
  if(!m){
    m=document.createElement('div');
    m.id='m-hw-done';m.className='modal-ov';
    m.innerHTML=`<div class="modal" style="max-width:420px;">
      <div class="modal-hdr"><div class="modal-title">ZALICZ ZADANIE</div><button class="modal-close" type="button" onclick="closeM('m-hw-done')">×</button></div>
      <div class="modal-body">
        <div id="hw-done-title" style="font-size:13px;font-weight:700;margin-bottom:12px;"></div>
        <div class="form-field"><label class="form-lbl">RPE (1–10)</label>
          <div id="hw-done-rpe-row" style="display:flex;gap:4px;flex-wrap:wrap;"></div>
        </div>
        <div class="form-field"><label class="form-lbl">Czas (min)</label><input type="number" class="form-input" id="hw-done-min" min="1" max="180" inputmode="numeric"></div>
      </div>
      <div class="modal-footer"><button class="btn btn-ghost" type="button" onclick="closeM('m-hw-done')">Anuluj</button><button class="btn btn-primary" type="button" id="hw-done-save" onclick="saveHomeworkDone()">Zapisz do Postępów</button></div>
    </div>`;
    document.body.appendChild(m);
  }
  window._hwDoneTaskId=taskId;
  window._hwDoneRpe='';
  const title=document.getElementById('hw-done-title');
  if(title)title.textContent=t.title||(w&&w.name)||'Zadanie domowe';
  const min=document.getElementById('hw-done-min');
  if(min)min.value=String((w&&w.time)||20);
  const row=document.getElementById('hw-done-rpe-row');
  if(row){
    row.innerHTML=[6,7,8,9,10].map(n=>`<button type="button" class="btn btn-ghost btn-sm hw-rpe-btn" data-rpe="${n}" onclick="pickHomeworkRpe(${n})">${n}</button>`).join('')+
      `<button type="button" class="btn btn-ghost btn-sm hw-rpe-btn" data-rpe="5" onclick="pickHomeworkRpe(5)">5−</button>`;
  }
  if(typeof openM==='function')openM('m-hw-done');
  else m.classList.add('show');
}
function pickHomeworkRpe(n){
  window._hwDoneRpe=String(n);
  document.querySelectorAll('.hw-rpe-btn').forEach(el=>{
    el.classList.toggle('btn-primary',el.getAttribute('data-rpe')===String(n));
    el.classList.toggle('btn-ghost',el.getAttribute('data-rpe')!==String(n));
  });
}
function saveHomeworkDone(){
  const id=window._hwDoneTaskId;
  const rpe=window._hwDoneRpe;
  const duration=parseInt((document.getElementById('hw-done-min')||{}).value,10)||0;
  if(!rpe){if(typeof notify==='function')notify('Wybierz RPE');return;}
  if(typeof closeM==='function')closeM('m-hw-done');
  clientCompleteHomework(id,{rpe,duration,confirmed:true});
}

// Recover a committed write after a lost acknowledgement without creating a second record.
async function clientConfirmWrite(collectionName,entry,session,allowedChanges=[]){
  requireClientTenantSession(session);
  if(!window._db||typeof window._doc!=='function'||typeof window._getDoc!=='function'||typeof persistById!=='function')return null;
  const docId=entry._fbId||entry.id;
  const ref=window._doc(window._db,collectionName,docId);
  const keys=Object.keys(entry).filter(key=>key!=='_fbId');
  const same=(a,b)=>{
    if(a===b)return true;
    if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
    const ak=Object.keys(a),bk=Object.keys(b);
    return ak.length===bk.length&&ak.every(key=>Object.prototype.hasOwnProperty.call(b,key)&&same(a[key],b[key]));
  };
  const matches=data=>data&&data.trainerId===entry.trainerId&&data.clientId===entry.clientId&&keys.every(key=>same(data[key],entry[key]));
  const read=async()=>{const snap=await window._getDoc(ref);requireClientTenantSession(session);return snap.exists()?snap.data():null;};
  let existing=null;
  try{existing=await read();}catch(e){
    // Ownership rules cannot prove ownership of a document which does not exist.
    // Only that denial permits a create attempt; Firestore still rejects foreign updates.
    if(e.code!=='permission-denied'&&e.code!=='firestore/permission-denied')throw e;
  }
  requireClientTenantSession(session);
  if(matches(existing)){entry._fbId=docId;return entry;}
  if(existing){
    if(existing.trainerId!==entry.trainerId||existing.clientId!==entry.clientId||
      keys.some(key=>!allowedChanges.includes(key)&&!same(existing[key],entry[key])))throw clientTenantError('client-write-conflict');
  }
  const saved=await persistById(collectionName,entry);
  requireClientTenantSession(session);
  if(saved)return saved;
  // A failed acknowledgement can still mean that Firestore committed the record.
  const recovered=await read();
  if(matches(recovered)){entry._fbId=docId;return entry;}
  return null;
}

async function clientCompleteHomework(taskId,opts){
  const t=(window.TASKS||[]).find(x=>x.id===taskId);
  if(!t)return false;
  opts=opts||{};
  if(!opts.confirmed){
    openHomeworkDoneModal(taskId);
    return false;
  }
  if(t.status==='done'&&(window.SE||[]).some(s=>s.source==='homework'&&s.taskId===t.id&&s.clientId===t.clientId))return true;
  if(t._completionSave?.busy)return false;
  if(!t._completionSave)Object.defineProperty(t,'_completionSave',{value:{},configurable:true});
  const state=t._completionSave;
  const session=captureClientTenantSession();
  state.busy=true;
  let sess;
  try{
    requireClientTenantSession(session);
    if(window._clientAppMode&&(t.clientId!==window._clientId||t.trainerId!==window._trainerId))throw clientTenantError('client-task-owner');
    if(state.complete)return true;
    const now=new Date().toISOString();
    const completed={...t,status:'done',doneAt:t.doneAt||state.doneAt||now,updatedAt:now,
      rpe:opts.rpe!=null&&opts.rpe!==''?String(opts.rpe):'',duration:parseInt(opts.duration,10)||t.duration||0};
    state.doneAt=completed.doneAt;
    const prior=(window.SE||[]).find(s=>s.source==='homework'&&s.taskId===t.id&&s.clientId===t.clientId);
    const sessionId=prior?.id||'hw_'+(t._fbId||t.id);
    if(!state.record){
      let stored=prior;
      if(!stored&&window._db&&typeof window._getDoc==='function'&&typeof window._doc==='function'){
        let snap=null;
        try{snap=await window._getDoc(window._doc(window._db,'sessions',sessionId));}catch(e){if(e.code!=='permission-denied'&&e.code!=='firestore/permission-denied')throw e;}
        requireClientTenantSession(session);
        if(snap&&snap.exists()){
          const data=snap.data();
          if(data.clientId!==t.clientId||data.trainerId!==t.trainerId||data.source!=='homework'||data.taskId!==t.id)throw clientTenantError('client-write-conflict');
          stored={...data,id:snap.id,_fbId:snap.id};
        }
      }
      state.record=stored?{...stored}:withTrainer({id:sessionId,clientId:t.clientId,date:completed.doneAt.slice(0,10),time:'',type:t.title||'Zadanie domowe',
        duration:Math.max(1,completed.duration||1),exercises:[],source:'homework',taskId:t.id,odWorkoutId:t.odWorkoutId||null,
        rpe:completed.rpe,feedback:typeof homeworkRpeToFeedback==='function'?homeworkRpeToFeedback(completed.rpe):Math.max(0,Math.min(5,Math.round((parseInt(completed.rpe,10)||0)/2))),note:'',createdAt:now});
    }
    const record={...state.record,rpe:completed.rpe,duration:Math.max(1,completed.duration||1),
      feedback:typeof homeworkRpeToFeedback==='function'?homeworkRpeToFeedback(completed.rpe):Math.max(0,Math.min(5,Math.round((parseInt(completed.rpe,10)||0)/2)))};
    // Save history first: an unavailable history write must not mark the assignment done.
    sess=await clientConfirmWrite('sessions',record,session,['rpe','feedback','duration','note','updatedAt']);
    if(!sess)throw clientTenantError('client-write-unconfirmed');
    state.record=sess;
    const saved=await clientConfirmWrite('tasks',completed,session,['status','doneAt','updatedAt','rpe','duration']);
    if(!saved)throw clientTenantError('client-write-unconfirmed');
    requireClientTenantSession(session);
    Object.assign(t,saved);
    window.SE=window.SE||[];
    const existing=window.SE.find(s=>s.id===sess.id);
    if(existing)Object.assign(existing,sess);else window.SE.push(sess);
    state.complete=true;
  }catch(e){
    try{requireClientTenantSession(session);if(typeof notify==='function')notify('Nie udało się potwierdzić zapisu zadania. Spróbuj ponownie — historia nie zostanie zdublowana.');}catch(stale){}
    return false;
  }finally{state.busy=false;}
  if(typeof closeODPlayer==='function')try{closeODPlayer();}catch(e){}
  if(typeof notify==='function')notify('✓ Zadanie domowe w Postępach'+(t.rpe?' · RPE '+t.rpe:''));
  if(typeof pushClientMsg==='function')pushClientMsg('Zaliczyłem zadanie domowe: '+(t.title||'trening')+(t.rpe?' · RPE '+t.rpe:'')+(t.duration?' · '+t.duration+' min':''));
  if(typeof addNotification==='function'){
    const c=(window.CL||[]).find(x=>x.id===t.clientId);
    addNotification('task','Zadanie domowe zaliczone',((c&&c.name)||'Klient')+' · '+(t.title||'')+(t.rpe?' · RPE '+t.rpe:''),'tasks');
  }
  try{if(typeof renderDashHwFollowup==='function')renderDashHwFollowup();}catch(e){}
  if(typeof maybeScheduleNextHomework==='function')maybeScheduleNextHomework(t);
  if(typeof renderClientLive==='function'){
    if(sess)window._cliveSessionId=sess.id;
    window._clientLiveScreen='progress';window._csProgressFull=true;
    renderClientLive();
  }
  return true;
}
function maybeScheduleNextHomework(t){
  const left=(parseInt(t.repeatLeft,10)||0)-1;
  if(left<=0||!t.odWorkoutId)return;
  const days=(t.repeatWeekdays||[]).map(Number).filter(n=>n>=0&&n<=6);
  const from=t.due||(typeof todayYmd==='function'?todayYmd():new Date().toISOString().slice(0,10));
  let due='';
  if(typeof ymdAdd==='function'){
    for(let i=1;i<=14;i++){
      const y=ymdAdd(from,i);
      const d=new Date(y+'T12:00:00').getDay();
      if(!days.length||days.includes(d)){due=y;break;}
    }
  }
  if(!due)return;
  if(typeof assignHomeworkToClient==='function'){
    assignHomeworkToClient(t.clientId,t.odWorkoutId,{due,desc:t.desc,title:t.title,notify:false,parentTaskId:t.id,repeatWeeks:left,repeatLeft:left,repeatWeekdays:t.repeatWeekdays});
  }
}
window.maybeScheduleNextHomework=maybeScheduleNextHomework;

window.clientStartHomework=clientStartHomework;
window.clientCompleteHomework=clientCompleteHomework;
window.openHomeworkDoneModal=openHomeworkDoneModal;
window.pickHomeworkRpe=pickHomeworkRpe;
window.saveHomeworkDone=saveHomeworkDone;

function cwClearTimers(){
  if(window._cwRestTimer){clearInterval(window._cwRestTimer);window._cwRestTimer=null;}
  if(window._cwClock){clearInterval(window._cwClock);window._cwClock=null;}
}

/* Sesja klienta ma stabilne ID od chwili rozpoczęcia. Dzięki temu ponowna
   synchronizacja zastępuje ten sam dokument, zamiast tworzyć duplikaty serii. */
const CW_DRAFT_PREFIX='progress-live-client-workout-v2:';
function cwDraftKey(){return CW_DRAFT_PREFIX+(window._uid||'guest')+':'+(window._clientId||'');}
function cwCopy(value){return JSON.parse(JSON.stringify(value));}
function cwConfirmedSets(cw){return (cw?.exercises||[]).flatMap(e=>e.sets||[]).filter(s=>s&&s.done).length;}
function cwIncompleteSets(cw){return (cw?.exercises||[]).flatMap(e=>e.sets||[]).filter(s=>s&&!s.done).length;}
function cwPlanSnapshot(exercises){return (exercises||[]).map(ex=>({
  name:ex.name||'',plannedName:ex.plannedName||ex.name||'',exerciseId:ex.exerciseId||'',loadUnit:ex.loadUnit||'kg',
  restSec:Number(ex.restSec)||0,note:ex.planNote||ex.note||'',video:ex.video||'',alts:(ex.approvedAlts||ex.alts||[]).slice(),
  sets:(ex.sets||[]).map(s=>({setNo:s.setNo,kg:s.kg||'',reps:s.reps||'',rir:s.rir||'',kind:s.kind||'work'}))
}));}
function cwLoggedExercises(cw){
  return (cw.exercises||[]).map((ex,i)=>({
    name:ex.name||'',plannedName:ex.plannedName||ex.name||'',exerciseId:ex.exerciseId||'',loadUnit:ex.loadUnit||'kg',
    plannedSets:((cw.planSnapshot||[])[i]?.sets||[]),
    sets:(ex.sets||[]).filter(s=>s.done).map(s=>({setNo:s.setNo,kg:s.kg||'',reps:s.reps||'',rir:s.rir||'',rirReported:!!s.rirReported,kind:s.kind||'work',confirmed:true})),
    skipped:!!ex.skipped,skipReason:ex.skipReason||'',approvedAlternatives:(ex.approvedAlts||[]).slice(),
    // Progress Strength AI (etap 3): prosta ocena wysiłku po ćwiczeniu (easy|ok|hard) — nie jest pomiarem RIR.
    ...(['easy','ok','hard'].includes(ex.effort)?{effort:ex.effort}:{})
  }));
}
function cwBuildRecord(cw,status){
  const duration=Math.max(0,Math.round((cw.elapsed||0)/60));
  const total=cwConfirmedSets(cw);
  const volume=Math.round(typeof exerciseSetVolumeKg==='function'?exerciseSetVolumeKg(cw.exercises):0);
  const now=new Date().toISOString();
  return withTrainer({
    id:cw.sessionId,clientId:window._clientId,date:cw.date||todayYmd(),time:cw.time||new Date().toLocaleTimeString('pl',{hour:'2-digit',minute:'2-digit'}),
    type:cw.dayName||'Trening',duration,exercises:cwLoggedExercises(cw),volume,source:'client',planId:cw.planId,dayIdx:cw.dayIdx,
    createdAt:cw.createdAt||now,startedAt:cw.startedAtIso||now,updatedAt:now,status:status||'in_progress',
    // Rozgrzewka ustalana przed pierwszym zapisem sesji — dalej się nie zmienia (planSnapshot jest niezmienny w regułach).
    planSnapshot:{planId:cw.planId,planName:cw.planName||'',dayName:cw.dayName||'',exercises:cw.planSnapshot||[],...(cw.warmupLog?{warmup:cw.warmupLog}:{}),...(cw.readiness?{readiness:cw.readiness}:{}),...(cw.variant?{variant:cw.variant}:{})},
    // feedback = samopoczucie po treningu 1–5 (ta sama skala co SESSION_RATING), 0 = bez odpowiedzi.
    issues:(cw.issues||[]).slice(),feedback:Math.max(0,Math.min(5,Number(cw.feel)||0)),difficulty:Number(cw.rating)||0,note:cw.note||'',confirmedSets:total
  });
}
function cwW03Own(cw){
  if(!cw||!window._uid||!window._clientId||!window._trainerId)return false;
  const owner={uid:window._uid,clientId:window._clientId,trainerId:window._trainerId};
  if(cw._w03Owner&&Object.keys(owner).some(k=>cw._w03Owner[k]!==owner[k]))return false;
  if(cw._w03Base&&(cw._w03Base.clientId!==owner.clientId||cw._w03Base.trainerId!==owner.trainerId))return false;
  cw._w03Owner=owner;return true;
}
function cwWriteLocal(cw,preserveSyncState){
  if(!cwW03Own(cw))return false;
  // P0: odłożony szkic innego treningu (wysyłany z cwFlushParked) nie może nadpisać bieżącego szkicu w telefonie.
  if(cw._parked)return true;
  if(!preserveSyncState)cw.syncState=cw.syncConflict?'error':'local';
  try{
    if(!window.localStorage)throw new Error('local-storage-unavailable');
    // Przerwa w toku: zapisujemy jej koniec (albo pozostały czas pauzy), żeby po ponownym otwarciu aplikacji wróciła z właściwym czasem.
    // Kopia szkicu synchronizowana w tle (nie trwający trening) zachowuje zapisaną przerwę.
    const rr=cw.phase==='rest'&&(cw.restEndsAt||cw.restPaused)?{endsAt:cw.restEndsAt||0,total:cw.restTotal|0,kind:cw.restKind||'',paused:!!cw.restPaused,pausedMs:cw.restPausedMs|0}
      :(cw!==window._cw?(cw.restResume||null):null);
    localStorage.setItem(cwDraftKey(),JSON.stringify({version:2,state:{...cw,restLeft:0,phase:cw.phase==='rest'?'exercise':cw.phase,restResume:rr},savedAt:new Date().toISOString()}));
    return true;
  }catch(e){if(!preserveSyncState)cw.syncState='error';return false;}
}
function cwReadLocal(){
  try{const raw=localStorage.getItem(cwDraftKey());return raw?JSON.parse(raw):null;}catch(e){return null;}
}
function cwClearLocal(){try{localStorage.removeItem(cwDraftKey());}catch(e){}}
/** Czy zapis „w toku” z bazy nadaje się do wznowienia: świeży (dziś / wczoraj), ma choć jedną serię i nie ma po nim
 *  zakończonego treningu. Stary albo pusty zapis nie może udawać trwającego treningu („Trening w toku · 0 z 8” tuż po zakończeniu). */
function cwRemoteResumable(r){
  if(!r||r.source!=='client'||r.status!=='in_progress')return false;
  if(r.date&&String(r.date)<cwDaysAgo(1))return false;
  if(!Number(r.confirmedSets)&&!(r.exercises||[]).some(e=>e&&(Array.isArray(e.sets)?e.sets.length:0)))return false;
  const at=x=>String(x.updatedAt||x.createdAt||'');
  // Bez godziny zapisu nie zgadujemy kolejności w tym samym dniu — trening zostaje do wznowienia.
  const later=s=>String(s.date||'')>String(r.date||'')||(String(s.date||'')===String(r.date||'')&&!!at(r)&&at(s)>at(r));
  return !(window.SE||[]).some(s=>s&&s!==r&&s.id!==r.id&&s.clientId===r.clientId&&['client','live'].includes(s.source)
    &&(s.source==='client'?['completed','partial'].includes(s.status):s.status!=='in_progress')&&later(s));
}
window.cwRemoteResumable=cwRemoteResumable;
function cwFindResumable(planId,dayIdx){
  const draft=cwReadLocal();
  const state=draft&&draft.state;
  if(state&&state.planId===planId&&Number(state.dayIdx)===Number(dayIdx)&&state.sessionId)return {sessionId:state.sessionId,dayName:state.dayName,confirmedSets:cwConfirmedSets(state),syncState:state.syncState||'local',local:true,completeLocal:['completed','partial'].includes(state.status)};
  const remote=(window.SE||[]).find(s=>cwRemoteResumable(s)&&s.planId===planId&&Number(s.dayIdx)===Number(dayIdx));
  return remote?{sessionId:remote.id,dayName:remote.type,confirmedSets:Number(remote.confirmedSets)||0,syncState:'synced'}:null;
}
function cwSyncStateText(cw){
  // Kolejność: najpierw błąd zapisu w telefonie, potem trwała odmowa serwera — dopiero potem „czeka na sieć”.
  if(cw&&cw.syncConflict)return cw.syncConflictSaved===false?'Konflikt zapisu; brak potwierdzonej kopii w telefonie. Nie zamykaj aplikacji, daj znać trenerowi.':'Inne urządzenie ma inny zapis. Twoje serie pozostają w telefonie; niczego nie nadpisano. Porównaj z trenerem.';
  if(cw&&cw.syncState==='error')return'Nie potwierdzono zapisu';
  if(cw&&cw.syncDenied)return'Serwer nie przyjął zapisu — trening zostaje w telefonie. Daj znać trenerowi.';
  if(cw&&cw.syncState==='local')return'Zapisano w telefonie ✓ · oczekuje na synchronizację, wyśle się samo';
  return'Zsynchronizowano';
}
/* W03: porównanie trzech wersji (ostatni potwierdzony stan telefonu, lokalny zapis,
 * aktualny stan serwera). Transakcja odczytuje i zapisuje TEN SAM dokument atomowo.
 * Bez zmiany schematu Firestore; kopia bazowa i konflikt są wyłącznie w szkicu telefonu. */
const CW_W03_FIELDS=['exercises','issues','feedback','difficulty','note','status','completedAt'];
const CW_W03_ID=['id','trainerId','clientId','source','planId','dayIdx','date','time','type','createdAt','startedAt','planSnapshot'];
function cwW03Same(a,b){
  if(a===b)return true;
  if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
  const ak=Object.keys(a),bk=Object.keys(b);
  return ak.length===bk.length&&ak.every(k=>Object.prototype.hasOwnProperty.call(b,k)&&cwW03Same(a[k],b[k]));
}
function cwW03SameData(a,b){return !!a&&!!b&&CW_W03_FIELDS.every(k=>cwW03Same(a[k],b[k]));}
function cwW03Conflict(remote){const e=clientTenantError('client-workout-conflict');e.remote=remote?cwCopy(remote):null;return e;}
function cwW03VerifyIdentity(local,remote){
  if(!remote||local.source!=='client'||remote.source!=='client'||!CW_W03_ID.every(k=>cwW03Same(local[k],remote[k])))throw clientTenantError('client-write-conflict');
}
function cwW03Pick(b,l,r,remote){
  if(cwW03Same(l,r)||cwW03Same(r,b))return l;
  if(cwW03Same(l,b))return r;
  throw cwW03Conflict(remote);
}
function cwW03SetKey(s){return s&&s.setNo!=null&&String(s.setNo).trim()!==''?JSON.stringify([String(s.setNo),s.kind||'work']):'';}
function cwW03SetMap(arr,remote){
  const out=new Map();
  for(const s of arr||[]){const k=cwW03SetKey(s);if(!k||out.has(k))throw cwW03Conflict(remote);out.set(k,s);}
  return out;
}
function cwW03MergeSets(b,l,r,planned,remote){
  const bm=cwW03SetMap(b,remote),lm=cwW03SetMap(l,remote),rm=cwW03SetMap(r,remote);
  const order=[...(planned||[]).map(cwW03SetKey),...rm.keys(),...lm.keys(),...bm.keys()];
  const result=[];
  for(const k of new Set(order.filter(Boolean))){const s=cwW03Pick(bm.get(k),lm.get(k),rm.get(k),remote);if(s!==undefined)result.push(s);}
  return result;
}
function cwW03MergeExercises(base,local,remote){
  const b=base.exercises,l=local.exercises,r=remote.exercises;
  if(cwW03Same(l,b))return r;
  if(cwW03Same(r,b)||cwW03Same(l,r))return l;
  if(!Array.isArray(b)||!Array.isArray(l)||!Array.isArray(r)||b.length!==l.length||b.length!==r.length)throw cwW03Conflict(remote);
  return b.map((be,i)=>{
    const le=l[i],re=r[i];if(cwW03Same(le,be))return re;if(cwW03Same(re,be)||cwW03Same(le,re))return le;
    if(!be||!le||!re)throw cwW03Conflict(remote);
    // Nie mieszaj wyników różnych wariantów ćwiczenia, planu ani pominiętych stanowisk.
    const meta=e=>Object.fromEntries(Object.entries(e).filter(([k])=>k!=='sets'));
    if(!cwW03Same(meta(be),meta(le))||!cwW03Same(meta(be),meta(re)))throw cwW03Conflict(remote);
    return {...le,sets:cwW03MergeSets(be.sets,le.sets,re.sets,be.plannedSets,remote)};
  });
}
function cwW03Resolve(base,local,remote){
  if(!remote){if(base)throw cwW03Conflict(null);return local;}
  cwW03VerifyIdentity(local,remote);
  // Utracone potwierdzenie: ponowny zapis identycznych wyników niczego nie zmienia.
  if(cwW03SameData(local,remote))return remote;
  if(!base)throw cwW03Conflict(remote);
  cwW03VerifyIdentity(base,remote);
  if(cwW03SameData(base,remote))return {...remote,...local,duration:Math.max(Number(remote.duration)||0,Number(local.duration)||0)};
  if(cwW03SameData(base,local))return remote; // Nie nadpisuj nowszego treningu samym ponowieniem synchronizacji.
  // Zmiana statusu zakończonego treningu na drugim telefonie i jednoczesna edycja serii: decyzja człowieka.
  const terminal=s=>s==='completed'||s==='partial';
  if((terminal(remote.status)&&remote.status!==base.status&&!cwW03Same(local.exercises,base.exercises))||
    (terminal(local.status)&&local.status!==base.status&&!cwW03Same(remote.exercises,base.exercises)))throw cwW03Conflict(remote);
  const next={...remote,...local,exercises:cwW03MergeExercises(base,local,remote)};
  for(const k of CW_W03_FIELDS.filter(k=>k!=='exercises')){
    const v=cwW03Pick(base[k],local[k],remote[k],remote);if(v===undefined)delete next[k];else next[k]=v;
  }
  next.confirmedSets=next.exercises.reduce((n,e)=>n+(e.sets||[]).length,0);
  next.volume=Math.round(typeof exerciseSetVolumeKg==='function'?exerciseSetVolumeKg(next.exercises.map(e=>({...e,sets:(e.sets||[]).map(s=>({...s,done:true}))}))):0);
  next.duration=Math.max(Number(local.duration)||0,Number(remote.duration)||0);
  return next;
}
async function cwW03Write(cw,entry,session){
  requireClientTenantSession(session);
  if(!window._db||typeof window._doc!=='function')return null;
  // Starsze ATRAPY UI nie uruchamiają SDK. Rzeczywista aplikacja nie może przejść na nieatomowy zapis.
  if(typeof window._runTransaction!=='function'){
    if(window._db.fixture||Object.getPrototypeOf(window._db)===Object.prototype&&typeof window._setDoc!=='function')return clientConfirmWrite('sessions',entry,session,['exercises','volume','duration','updatedAt','status','issues','feedback','difficulty','note','confirmedSets','completedAt']);
    throw clientTenantError('client-workout-transaction-unavailable');
  }
  const ref=window._doc(window._db,'sessions',entry.id),base=cw._w03Base||null;
  let missingReadDenied=false;
  try{
    const saved=await window._runTransaction(window._db,async tx=>{
      missingReadDenied=false;requireClientTenantSession(session);
      let snap;try{snap=await tx.get(ref);}catch(e){missingReadDenied=e.code==='permission-denied'||e.code==='firestore/permission-denied';throw e;}
      requireClientTenantSession(session);
      const remote=snap.exists()?snap.data():null;
      const next=cwW03Resolve(base,entry,remote);
      if(next!==remote){const payload={...next};delete payload._fbId;tx.set(ref,payload,{merge:true});}
      return {...next,_fbId:entry.id};
    });
    requireClientTenantSession(session);return saved;
  }catch(e){
    // Obecne reguły nie pozwalają klientowi odczytać nieistniejącego rekordu. Wyłącznie PIERWSZY zapis
    // nowego, losowego ID (nieznanego innemu urządzeniu) używa dotychczasowej ścieżki tworzenia.
    // Wznowienie / utrata potwierdzenia po istniejącym zapisie zawsze wraca do transakcji.
    const known=(window.SE||[]).some(s=>s.id===entry.id);
    if(missingReadDenied&&!base&&!cw._restoredRemote&&cw._w03Fresh!==false&&!known){
      requireClientTenantSession(session);
      return clientConfirmWrite('sessions',entry,session,[]);
    }
    throw e;
  }
}
/* Po sukcesie transakcji wczytaj dodatkowe potwierdzone serie bez zgadywania wariantu ruchu.
 * Jeśli w międzyczasie klientka wpisuje dane, pozostaw szkic i nie udawaj synchronizacji. */
function cwW03Adopt(cw,sent,saved){
  if(cwW03SameData(sent,saved))return true;
  if(cw.editSet||(typeof cwDirtySets==='function'&&cwDirtySets(cw).length))return false;
  const ex=cw.exercises||[],re=saved.exercises||[];
  if(ex.length!==re.length)return false;
  // Najpierw pełna weryfikacja; w razie błędu nie zmieniaj żadnego pola lokalnego.
  for(let i=0;i<ex.length;i++){
    if(!re[i]||ex[i].name!==re[i].name||!Array.isArray(re[i].sets))return false;
    const keys=new Set((ex[i].sets||[]).map(cwW03SetKey));
    if(re[i].sets.some(s=>!keys.has(cwW03SetKey(s))))return false;
  }
  for(let i=0;i<ex.length;i++){
    const done=new Map((re[i].sets||[]).map(s=>[cwW03SetKey(s),s]));
    for(const st of ex[i].sets||[]){const v=done.get(cwW03SetKey(st));st.done=!!v;if(v){st.kg=v.kg;st.reps=v.reps;st.rir=v.rir||'';st.rirReported=!!v.rirReported;}}
    ex[i].skipped=!!re[i].skipped;ex[i].skipReason=re[i].skipReason||'';if(re[i].effort)ex[i].effort=re[i].effort;
  }
  cw.status=saved.status||cw.status;cw.issues=cwCopy(saved.issues||[]);cw.feel=saved.feedback||0;cw.rating=saved.difficulty||0;cw.note=saved.note||'';
  if(saved.completedAt)cw.completedAt=saved.completedAt;
  if(['completed','partial'].includes(cw.status)){cw.phase='finish';cw.autoDone=false;cw.restLeft=0;if(window._cw===cw)cwClearTimers();}
  else{const next=ex.findIndex(e=>!e.skipped&&(e.sets||[]).some(s=>!s.done));if(next>=0)cw.exIdx=next;}
  return true;
}

async function cwPersist(cw,status){
  if(!cw||!window._clientAppMode||!cwW03Own(cw))return false;
  const localSaved=cwWriteLocal(cw);
  if(typeof navigator!=='undefined'&&navigator.onLine===false)return false;
  try{
    const session=captureClientTenantSession();requireClientTenantSession(session);
    const record=cwBuildRecord(cw,status||cw.status||'in_progress');
    const rev=cw._rev|0;
    const saved=await cwW03Write(cw,record,session);
    requireClientTenantSession(session);
    if(!saved)return false;
    // Odpowiedź serwera dotyczy stanu SPRZED wysyłki. Gdy w tym czasie klient zakończył trening albo zapisał kolejną serię,
    // spóźnione potwierdzenie nie może cofnąć statusu na „w toku” ani udawać, że nowsze serie są już wysłane (Piotr 26.12).
    if(!cw.status)cw.status=record.status;
    cw._w03Fresh=false;cw.syncDenied=false;
    const latest=(cw._rev|0)===rev;
    if(latest&&!cwW03Adopt(cw,record,saved)){
      // Serwer chroniony, ale w telefonie mogą być nowsze/niezatwierdzone pola. Zostaw całą kopię.
      cw._w03Base=cwCopy(record);cw.syncConflict=true;cw.syncConflictSaved=localSaved;cw._w03Conflict={remote:cwCopy(saved),local:cwCopy(cwBuildRecord(cw,cw.status))};cw.syncState='error';cwWriteLocal(cw,true);
      if(window._cw===cw&&typeof cwRender==='function')cwRender();return false;
    }
    // Jeśli podczas transakcji użytkownik dopisał serię, nowy stan opiera się na wysłanej wersji.
    cw._w03Base=cwCopy(latest?saved:record);cw.syncConflict=false;delete cw.syncConflictSaved;delete cw._w03Conflict;
    if(latest)cw.syncState='synced';
    window.SE=window.SE||[];
    const old=window.SE.find(s=>s.id===saved.id);
    if(old)Object.assign(old,saved);else window.SE.push(saved);
    cwWriteLocal(cw,true);
    // Zakończony trening od razu do kopii w telefonie (Plan bez internetu pokazuje „Zrobione”).
    if(['completed','partial'].includes(saved.status)&&typeof window.coSave==='function')try{Promise.resolve(window.coSave()).catch(()=>{});}catch(e){}
    if(latest&&window._cw===cw&&!cwW03SameData(record,saved)&&typeof cwRender==='function')cwRender();
    return true;
  }catch(e){
    if(!localSaved)cw.syncState='error';
    if(e&&e.code==='client-workout-conflict'){
      cw.syncConflict=true;cw.syncConflictSaved=localSaved;cw._w03Conflict={remote:e.remote||null};cw.syncState='error';cwWriteLocal(cw,true);
      if(window._cw===cw&&typeof cwRender==='function')cwRender();return false;
    }
    // W02 (z #621): trwała odmowa (reguły / konflikt dokumentu) nie może udawać „wyśle się samo” — nie wyśle się nigdy.
    if(cwIsDenied(e)){cw.syncDenied=true;cwWriteLocal(cw,true);cwNotifyDenied(cw,e);}
    return false;
  }
}
function cwIsDenied(e){
  const c=String(e&&(e.code||e.message)||'');
  return c==='permission-denied'||c==='firestore/permission-denied'||c==='client-write-conflict';
}
/** Trwała odmowa zapisu (#621): jedna wiadomość do trenera na sesję (kolejka telefonu, stałe id — bez duplikatów). */
function cwNotifyDenied(cw,e){
  if(!cw||cw._deniedNotified||typeof csOutboxQueue!=='function')return;
  cw._deniedNotified=true;
  const id='msg_syncfail_'+String(cw.sessionId||'').replace(/[^A-Za-z0-9_-]/g,'').slice(0,80);
  const code=String(e&&(e.code||e.message)||'');
  const text='⚠ Nie udało się zapisać treningu na serwerze ('+(cw.dayName||'Trening')+', '+(cw.date||'')+', serii: '+cwConfirmedSets(cw)
    +'). Wynik jest w telefonie klienta. Kod: '+(code==='client-write-conflict'?'konflikt zapisu':'brak uprawnień')+'.';
  try{Promise.resolve(csOutboxQueue(id,text,cw.sessionId)).catch(()=>{});}catch(err){}
}
function cwQueuePersist(cw,status){
  if(!cwW03Own(cw))return Promise.resolve(false);
  cw.status=status||cw.status||'in_progress';cw._rev=(cw._rev|0)+1;cwWriteLocal(cw);
  cw.syncQueue=(cw.syncQueue||Promise.resolve()).catch(()=>false).then(()=>cwPersist(cw,cw.status));
  return cw.syncQueue;
}
/** Po ostatniej serii trening zapisuje się OD RAZU jako zakończony (Piotr 25.12: ekran „Świetna robota!” był przed zapisem,
 *  więc zamknięcie aplikacji bez dotknięcia przycisku zostawiało trening „w toku” — bez historii i Postępów).
 *  Serie pominiętych ćwiczeń się nie liczą (status `partial`). Poprawka serii ustawia znów `in_progress`, a kolejne rysowanie ekranu zapisuje ponownie.
 *  `autoDone` = klient nie dotknął jeszcze „Zakończ” — informację dla trenera wyśle wtedy cwFlushLocal po wyjściu. */
function cwAllSetsDone(cw){
  const sets=((cw&&cw.exercises)||[]).filter(e=>e&&!e.skipped).flatMap(e=>e.sets||[]).filter(Boolean);
  return sets.length>0&&sets.every(x=>x.done)&&cwConfirmedSets(cw)>0;
}
function cwAutoComplete(cw){
  if(!window._clientAppMode||!cw||!cw.active||cw.saving||cw.editSet||['completed','partial'].includes(cw.status))return false;
  if(!cwConfirmedSets(cw))return false;
  const open=(cw.exercises||[]).filter(e=>e&&!e.skipped).flatMap(e=>e.sets||[]).filter(s=>s&&!s.done).length;
  if(open&&!(cw.phase==='finish'&&cw.finishOk))return false;
  cw.autoDone=true;cw.completedAt=new Date().toISOString();
  cwQueuePersist(cw,cwIncompleteSets(cw)?'partial':'completed');
  return true;
}
window.cwAutoComplete=cwAutoComplete;
/* P0 (NEO × JARVIS): jeden szkic w telefonie = jeden trening. Gdy klientka zaczyna INNY trening, a poprzedni
   (zakończony offline albo z seriami bez potwierdzenia serwera) nie jest jeszcze wysłany, odkładamy go pod własnym
   kluczem zamiast nadpisać — wcześniej taki trening przepadał w całości. Odłożone szkice wysyłają się same. */
const CW_PARKED_PREFIX='progress-live-client-workout-parked-v1:';
function cwParkedPrefix(){return CW_PARKED_PREFIX+(window._uid||'guest')+':'+(window._clientId||'')+':';}
function cwParkedKeys(){
  const out=[];
  try{const pre=cwParkedPrefix();for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.indexOf(pre)===0)out.push(k);}}catch(e){}
  return out;
}
function cwParkedList(){
  return cwParkedKeys().map(k=>{try{const d=JSON.parse(localStorage.getItem(k)||'null');return d&&d.state&&d.state.sessionId?{key:k,state:d.state}:null;}catch(e){return null;}}).filter(Boolean);
}
/** Czy szkic trzeba odłożyć (jest niewysłany), zanim w tym miejscu zapisze się inny trening. */
function cwNeedsPark(draft){const st=draft&&draft.state;return !!(st&&st.sessionId&&st.syncState!=='synced');}
function cwParkBlockedNote(){
  if(typeof notify==='function')notify('Poprzedni trening czeka na wysłanie, a w telefonie brakuje miejsca. Połącz się z internetem, żeby go wysłać, i spróbuj ponownie.');
}
function cwParkDraft(draft){
  const st=draft&&draft.state;
  if(!st||!st.sessionId||st.syncState==='synced')return false;
  try{localStorage.setItem(cwParkedPrefix()+st.sessionId,JSON.stringify(draft));return true;}catch(e){return false;}
}
/* W02: wysyłka odłożonych jest jedna naraz (online, powrót do aplikacji i start mogą ją wołać równocześnie).
   window._cwFlushingId = sesja, której zapis właśnie leci; cwOpen, wznawiając ją, ustawia swoje zapisy w kolejce
   ZA tą wysyłką — inaczej spóźniony, starszy stan mógłby nadpisać na serwerze nowsze serie. */
function cwFlushParked(){
  if(typeof navigator!=='undefined'&&navigator.onLine===false)return Promise.resolve(0);
  if(window._cwParkedFlush)return window._cwParkedFlush;
  const run=(async()=>{
    let sent=0;const seen=new Set();
    // Pętla aż do braku nowych: szkic odłożony W TRAKCIE wysyłki (klientka wznowiła inny trening) też wychodzi od razu.
    for(let list=cwParkedList();list.length;list=cwParkedList().filter(p=>!seen.has(p.key))){
      for(const p of list){
        seen.add(p.key);
        // Wznowiona w międzyczasie (cwOpen zabrał ją z odłożonych) — wysyła ją już bieżący trening.
        try{if(localStorage.getItem(p.key)==null)continue;}catch(e){}
        const st={...p.state,active:false,syncQueue:Promise.resolve(),_parked:true};
        // Jeżeli klientka wznowi ten sam szkic w czasie transakcji, jej kolejka czeka poniżej na flush.
        // Przekazujemy potwierdzoną kopię wyjściową, nie wersję zmodyfikowaną przez obce urządzenie.
        if(!cwW03Own(st))continue;
        const parkedSent=cwBuildRecord(st,st.status||'in_progress');
        window._cwFlushingId=st.sessionId;
        const ok=await cwPersist(st,st.status||'in_progress').catch(()=>false);
        if(ok&&window._cw&&window._cw.sessionId===st.sessionId&&cwW03Own(window._cw)){
          window._cw._w03Base=cwCopy(parkedSent);window._cw._w03Fresh=false;cwWriteLocal(window._cw,true);
        }
        window._cwFlushingId=null;
        if(!ok&&st.syncConflict){try{if(localStorage.getItem(p.key)!=null)localStorage.setItem(p.key,JSON.stringify({version:2,state:{...p.state,syncConflict:true,syncConflictSaved:true,syncState:'error',_w03Conflict:st._w03Conflict}}));}catch(e){}}
        if(ok){
          try{localStorage.removeItem(p.key);}catch(e){}sent++;
          // Zakończony sam po ostatniej serii i odłożony: informacja dla trenera jak w cwFlushLocal.
          if(p.state.autoDone&&['completed','partial'].includes(p.state.status)&&typeof csTrainerNotice==='function'&&typeof csTrainerNoticeText==='function')try{csTrainerNotice(csTrainerNoticeText(p.state),p.state.sessionId);}catch(e){}
        }
      }
    }
    if(sent&&typeof csDoneRefresh==='function'&&window._cwDone)csDoneRefresh();
    return sent;
  })();
  window._cwParkedFlush=run;
  run.finally(()=>{if(window._cwParkedFlush===run)window._cwParkedFlush=null;});
  return run;
}
/** Treningi z ostatnich 14 dni, które mają na serwerze wszystkie serie, a zostały „w toku” (błąd sprzed v185), domykamy same.
 *  Zmieniamy tylko status i godzinę zakończenia (= ostatni zapis serii); serii ani dat nie ruszamy. Trwający trening pomijamy. */
async function cwHealStuck(){
  if(!window._clientAppMode||(typeof navigator!=='undefined'&&navigator.onLine===false)||typeof cwDaysAgo!=='function')return 0;
  const busy=new Set([window._cw&&window._cw.sessionId,cwReadLocal()?.state?.sessionId].concat(cwParkedList().map(p=>p.state.sessionId)).filter(Boolean));
  let n=0;
  for(const r of (window.SE||[]).slice()){
    if(!r||r.source!=='client'||r.status!=='in_progress'||r.clientId!==window._clientId||busy.has(r.id)||String(r.date||'')<cwDaysAgo(14))continue;
    const ex=(r.exercises||[]).filter(Boolean),todo=ex.filter(e=>!e.skipped);
    if(!todo.length||!todo.every(e=>(e.plannedSets||[]).length&&(e.sets||[]).length>=e.plannedSets.length))continue;
    try{
      const session=captureClientTenantSession();requireClientTenantSession(session);
      const next=Object.assign({},r,{status:todo.length<ex.length?'partial':'completed',completedAt:r.completedAt||r.updatedAt||new Date().toISOString()});
      let saved;
      if(typeof window._runTransaction==='function'){
        const ref=window._doc(window._db,'sessions',r.id);
        saved=await window._runTransaction(window._db,async tx=>{
          requireClientTenantSession(session);const snap=await tx.get(ref);requireClientTenantSession(session);
          if(!snap.exists())return null;const fresh=snap.data();cwW03VerifyIdentity(r,fresh);
          // Ponownie sprawdź stan w transakcji; nie zapisuj starej tablicy serii ani nie domykaj zmienionego treningu.
          if(fresh.status!=='in_progress'||!cwW03Same(r.exercises,fresh.exercises))return null;
          const patch={status:next.status,completedAt:fresh.completedAt||fresh.updatedAt||next.completedAt};
          tx.set(ref,patch,{merge:true});return {...fresh,...patch};
        });
      }else if(window._db&&(window._db.fixture||Object.getPrototypeOf(window._db)===Object.prototype&&typeof window._setDoc!=='function')){
        saved=await clientConfirmWrite('sessions',next,session,['status','completedAt']);
      }
      if(saved){requireClientTenantSession(session);Object.assign(r,saved);n++;}
    }catch(e){/* następna próba przy kolejnym otwarciu */}
  }
  if(n&&!window._cw&&!window._cwDone&&typeof renderClientLive==='function')renderClientLive();
  return n;
}
window.cwHealStuck=cwHealStuck;
async function cwFlushLocal(){
  await cwFlushParked();
  await cwHealStuck();
  const cached=cwReadLocal()?.state;
  if(!cached||!cached.sessionId||(typeof navigator!=='undefined'&&navigator.onLine===false))return false;
  cached.active=true;cached.syncQueue=Promise.resolve();
  // Naprawa treningów, które utknęły „w toku” mimo zapisanych wszystkich serii: domykamy je przy najbliższej wysyłce.
  if(cwAllSetsDone(cached)&&!['completed','partial'].includes(cached.status)){
    cached.status=cwIncompleteSets(cached)?'partial':'completed';cached.autoDone=true;
    cached.completedAt=cached.completedAt||new Date().toISOString();
  }
  const ok=await cwPersist(cached,cached.status||'in_progress');
  if(ok&&['completed','partial'].includes(cached.status)){
    // W trakcie wysyłki mógł powstać szkic innego treningu — jego nie kasujemy.
    if(cwReadLocal()?.state?.sessionId===cached.sessionId)cwClearLocal();
    if(cached.autoDone&&typeof csTrainerNotice==='function'&&typeof csTrainerNoticeText==='function')try{csTrainerNotice(csTrainerNoticeText(cached),cached.sessionId);}catch(e){}
  }
  if(ok&&window._cwDone&&typeof csDoneRefresh==='function')csDoneRefresh();
  return ok;
}
if(typeof window.addEventListener==='function')window.addEventListener('online',()=>{if(window._cw&&window._cw.active){cwFlushParked();cwQueuePersist(window._cw,window._cw.status||'in_progress');}else cwFlushLocal();});
window.cwFindResumable=cwFindResumable;
window.cwFlushLocal=cwFlushLocal;
window.cwFlushParked=cwFlushParked;window.cwParkedList=cwParkedList;

/* Etap 1 (3.0) — strażnik treningu klienta na telefonie:
   - ekran nie gaśnie w trakcie treningu (Wake Lock, odnawiany po powrocie do aplikacji),
   - przy schowaniu aplikacji (blokada, przełączenie) szkic zapisuje się w telefonie od razu,
   - po powrocie zaległy zapis wysyła się sam — iPhone nie zawsze wysyła zdarzenie `online`,
   - przy pierwszym treningu prosimy przeglądarkę o trwałe miejsce na dane (mniej ryzyka czyszczenia). */
let _cwWakeLock=null;
async function cwWakeLock(on){
  try{
    if(on){
      // Klient może wyłączyć „Nie wygaszaj ekranu” (Pomoc i opcje) — wtedy zwalniamy blokadę.
      if(typeof csAwakeOn==='function'&&!csAwakeOn()){on=false;}
    }
    if(on){
      if(_cwWakeLock||typeof navigator==='undefined'||!navigator.wakeLock)return;
      if(typeof document!=='undefined'&&document.visibilityState!=='visible')return;
      _cwWakeLock=await navigator.wakeLock.request('screen');
      _cwWakeLock.addEventListener('release',()=>{_cwWakeLock=null;});
    }else if(_cwWakeLock){
      const l=_cwWakeLock;_cwWakeLock=null;await l.release();
    }
  }catch(e){_cwWakeLock=null;}
}
function cwPlaying(){return typeof document!=='undefined'&&!!document.body&&document.body.classList.contains('cw-playing');}
let _cwPersistAsked=false;
function cwAskPersistentStorage(){
  if(_cwPersistAsked)return;_cwPersistAsked=true;
  try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});}catch(e){}
}
function cwGuardSync(){
  const on=cwPlaying();
  cwWakeLock(on);
  if(on)cwAskPersistentStorage();
}
function cwSaveOnHide(){
  const cw=window._cw;
  if(cw&&cw.active)cwWriteLocal(cw,true);
}
function cwResumeSync(){
  const cw=window._cw;
  if(typeof navigator!=='undefined'&&navigator.onLine===false)return;
  if(cw&&cw.active){if(typeof cwFlushParked==='function')cwFlushParked();if(cw.syncState!=='synced')cwQueuePersist(cw,cw.status||'in_progress');}
  else cwFlushLocal();
}
if(typeof document!=='undefined'&&document.addEventListener){
  document.addEventListener('visibilitychange',()=>{
    if(document.visibilityState==='hidden'){cwSaveOnHide();return;}
    cwGuardSync();cwResumeSync();
  });
  if(typeof window.addEventListener==='function')window.addEventListener('pagehide',cwSaveOnHide);
  const bindObserver=()=>{
    if(!document.body||typeof MutationObserver==='undefined')return;
    new MutationObserver(cwGuardSync).observe(document.body,{attributes:true,attributeFilter:['class']});
    cwGuardSync();
  };
  if(document.body)bindObserver();else document.addEventListener('DOMContentLoaded',bindObserver);
}
window.cwWakeLock=cwWakeLock;window.cwResumeSync=cwResumeSync;window.cwSaveOnHide=cwSaveOnHide;

/** Bieżący tydzień planu wielotygodniowego dla klienta: {idx, n, key, phase, stage} albo null (plan 1-tygodniowy).
 *  Licznik jak w Treningu Live trenera (od startu planu, cyklicznie), chyba że trener ręcznie ustawił currentWeek > tydz. 1. */
function cwPlanWeek(plan){
  const keys=plan&&Array.isArray(plan.weekKeys)?plan.weekKeys:[];
  if(keys.length<2||typeof planPeriodWeekIndex!=='function'||typeof exerciseForPlanWeek!=='function')return null;
  // Trener przestawił „bieżący tydzień” w kreatorze (currentWeek ≠ pierwszy) — jego wybór wygrywa; inaczej licznik od startu planu.
  const manual=plan.currentWeek?keys.indexOf(plan.currentWeek):-1;
  let idx=0;
  if(manual>0)idx=manual;
  else try{idx=Number(planPeriodWeekIndex(window._clientId,plan))||0;}catch(e){idx=0;}
  idx=Math.max(0,Math.min(keys.length-1,idx));
  const phase=String((plan.phases||{})[keys[idx]]||'').trim();
  const stage=phase.split(/\s+[—–-]\s+/)[0].trim();
  return {idx,n:keys.length,key:keys[idx],phase,stage:/^tydzie/i.test(stage)?'':stage};
}
window.cwPlanWeek=cwPlanWeek;
function cwOpen(planId,dayIdx){
  if(!window._clientAppMode){
    if(typeof notify==='function')notify('Podgląd — klient startuje trening w swojej apce');
    return;
  }
  const plan=(window.PL||[]).find(p=>p.id===planId);
  if(!plan){if(typeof notify==='function')notify('Nie znaleziono planu');return;}
  const day=(plan.days||[])[dayIdx];
  if(!day||day.rest||!(day.exercises||[]).length){if(typeof notify==='function')notify('Ten dzień nie ma ćwiczeń');return;}
  // UX 3.0: plan wielotygodniowy (Bloki 4–16 tyg.) — serie, powtórzenia i RPE z bieżącego tygodnia programu,
  // liczonego tak samo jak w Treningu Live trenera (planPeriodWeekIndex). Dotąd klient zawsze dostawał tydzień 1.
  const pw=cwPlanWeek(plan);
  const rawEx=pw?(day.exercises||[]).map(ex=>exerciseForPlanWeek(ex,plan,pw.idx)):day.exercises;
  const exercises=mapPlanExercisesForClient(rawEx,window._clientId,plan,day);
  if(!exercises.length){if(typeof notify==='function')notify('Brak ćwiczeń w tym dniu');return;}
  cwClearTimers();
  let cached=cwReadLocal()?.state;
  // P0: ten trening czeka odłożony (klientka w międzyczasie otworzyła inny) — wraca jako bieżący szkic, bez drugiej sesji.
  if(!(cached&&cached.planId===planId&&Number(cached.dayIdx)===Number(dayIdx))){
    const parked=cwParkedList().find(p=>p.state.planId===planId&&Number(p.state.dayIdx)===Number(dayIdx));
    if(parked){
      const cur=cwReadLocal();
      if(cwNeedsPark(cur)&&!cwParkDraft(cur)){cwParkBlockedNote();return;}
      try{localStorage.setItem(cwDraftKey(),localStorage.getItem(parked.key));localStorage.removeItem(parked.key);}
      catch(e){cwParkBlockedNote();return;}
      cached=cwReadLocal()?.state;
    }
  }
  if(cached&&cached.planId===planId&&Number(cached.dayIdx)===Number(dayIdx)&&['completed','partial'].includes(cached.status)&&!cached.syncConflict){
    if(typeof notify==='function')notify('Ten trening jest zapisany na urządzeniu i czeka na synchronizację');
    return;
  }
  if(cached&&cached.planId===planId&&Number(cached.dayIdx)===Number(dayIdx)&&cached.sessionId){
    // Progress Lab A06-01: także ekran podsumowania (phase 'finish', trening jeszcze niezapisany) wraca po zamknięciu aplikacji —
    // wcześniej nowa sesja z 0 seriami nadpisywała szkic, a offline serie przepadały.
    window._cw={...cached,active:true,restLeft:0,phase:cached.phase==='rest'?'exercise':cached.phase,syncQueue:Promise.resolve(),
      restPaused:false,restPausedMs:0,restEndsAt:0,restResume:null,_resumeRest:cached.restResume||null};
    // W02: ta sesja właśnie wysyła się jako odłożona — nasze zapisy idą dopiero po tej wysyłce (bez nadpisania nowszych serii).
    if(window._cwParkedFlush&&window._cwFlushingId===window._cw.sessionId)window._cw.syncQueue=window._cwParkedFlush.then(()=>true,()=>false);
    if(typeof notify==='function')notify(cwSyncStateText(window._cw)+' · wznowiono trening');
  }else{
    // P0: szkic innego, jeszcze niewysłanego treningu odkładamy, zanim nowy trening zapisze się w tym samym miejscu.
    // W02: gdy odłożenie się nie uda (brak miejsca), nie zaczynamy nowego treningu — inaczej poprzedni przepadłby.
    const cur=cwReadLocal();
    if(cwNeedsPark(cur)&&!cwParkDraft(cur)){cwParkBlockedNote();return;}
    const now=new Date();
    // Progress Lab A06-02: na drugim telefonie (albo po wyczyszczeniu pamięci) „Kontynuuj” wznawia trening z zapisu w bazie
    // (ta sama sesja, zrobione serie) zamiast zakładać drugą sesję „w toku” z 0 seriami.
    const remote=(window.SE||[]).find(r=>cwRemoteResumable(r)&&r.clientId===window._clientId
      &&r.planId===planId&&Number(r.dayIdx)===Number(dayIdx)&&String(r.date||'')>=cwDaysAgo(1));
    window._cw={
      active:true,phase:'overview',status:'in_progress',sessionId:newId('s'),_w03Fresh:true,
      planId,dayIdx,dayName:typeof capDayLabel==='function'?capDayLabel(day,dayIdx):('Dzień '+(dayIdx+1)),
      planName:plan.name||'Plan',exercises,planSnapshot:cwPlanSnapshot(exercises),
      exIdx:0,restLeft:0,rating:0,note:'',issues:[],date:todayYmd(),
      time:now.toLocaleTimeString('pl',{hour:'2-digit',minute:'2-digit'}),createdAt:now.toISOString(),startedAtIso:now.toISOString(),
      startedAt:Date.now(),elapsed:0,syncState:'local',syncQueue:Promise.resolve(),
      ...(pw?{planWeek:{idx:pw.idx,n:pw.n,key:pw.key,phase:pw.phase}}:{})
    };
    if(remote){window._cw.sessionId=remote.id;cwRestoreRemote(window._cw,remote);}
  }
  const wrap=document.getElementById('clive-player');
  if(wrap)wrap.hidden=false;
  document.body.classList.add('cw-playing');
  if(window._cw&&window._cw.phase!=='overview'&&cwResumeRest(window._cw))return;
  cwRender();
}

function cwDaysAgo(n){const d=new Date();d.setDate(d.getDate()-n);return typeof todayYmd==='function'&&n===0?todayYmd():d.toISOString().slice(0,10);}
/** Odtwarza trening „w toku” z rekordu sesji (zrobione serie, zamiany, pominięcia, zgłoszenia) — plan dnia zostaje z planu. */
function cwRestoreRemote(cw,r){
  try{
    cw.date=r.date||cw.date;cw.time=r.time||cw.time;cw.createdAt=r.createdAt||cw.createdAt;cw.startedAtIso=r.startedAt||cw.startedAtIso;
    cw.issues=Array.isArray(r.issues)?r.issues.slice():[];cw.syncState='synced';cw._restoredRemote=true;cw._w03Fresh=false;cw._w03Base=cwCopy(r);
    const snap=r.planSnapshot||{};
    // planSnapshot jest niezmienny w regułach — bierzemy dokładnie ten z bazy.
    if(Array.isArray(snap.exercises))cw.planSnapshot=snap.exercises;
    if(snap.warmup)cw.warmupLog=snap.warmup;if(snap.readiness)cw.readiness=snap.readiness;if(snap.variant)cw.variant=snap.variant;
    (r.exercises||[]).forEach((le,i)=>{
      const ex=cw.exercises[i];if(!ex||!le)return;
      if(le.name&&le.name!==ex.name){ex.plannedName=ex.plannedName||ex.name;ex.name=le.name;}
      if(le.skipped){ex.skipped=true;ex.skipReason=le.skipReason||'';}
      (le.sets||[]).forEach((ls,j)=>{
        const st=(ex.sets||[]).find(x=>x&&x.setNo!=null&&ls.setNo!=null&&String(x.setNo)===String(ls.setNo))||(ex.sets||[])[j];
        if(!st)return;
        st.kg=ls.kg;st.reps=ls.reps;if(ls.rir!=null&&ls.rir!=='')st.rir=ls.rir;st.rirReported=!!ls.rirReported;st.done=true;
      });
    });
    const next=cw.exercises.findIndex(e=>!e.skipped&&(e.sets||[]).some(x=>!x.done));
    cw.exIdx=next>=0?next:Math.max(0,cw.exercises.length-1);
    if(typeof notify==='function')notify('Wznowiono trening zapisany na innym urządzeniu');
  }catch(e){}
}
window.cwRestoreRemote=cwRestoreRemote;
function cwClose(force){
  // Niezapisane wpisy (serie wpisane, ale nie zapisane): najpierw dolny panel z wyborem.
  if(force!==true&&window._cw&&window._cw.active&&typeof cwDirtySets==='function'&&cwDirtySets(window._cw).length&&typeof cwOpenSheet==='function'){
    cwOpenSheet('exit',{target:'close'});return;
  }
  // Rozgrzewka jest przed startem: nic jeszcze nie zapisujemy (sesja powstaje dopiero po „Zacznij trening”).
  if(window._cw&&window._cw.active&&window._cw.phase!=='overview'&&window._cw.phase!=='finish'&&window._cw.phase!=='warmup'){
    cwWriteLocal(window._cw);
    cwQueuePersist(window._cw,window._cw.status||'in_progress');
    if(typeof notify==='function')notify(window._cw.autoDone&&window._cw.status!=='in_progress'?'Trening zapisany ✓':'Trening zapisano do wznowienia');
  }
  const auto=window._cw&&window._cw.autoDone&&['completed','partial'].includes(window._cw.status)?window._cw:null;
  cwClearTimers();
  if(typeof csPipExit==='function')try{csPipExit();}catch(e){}
  if(typeof pvStop==='function')pvStop();
  window._cw=null;
  const wrap=document.getElementById('clive-player');
  if(wrap)wrap.hidden=true;
  document.body.classList.remove('cw-playing');
  renderClientLive();
  // Zakończony bez „Zakończ”: domykamy wysyłkę i informację dla trenera, gdy nie zaczęto już innego treningu.
  if(auto)Promise.resolve(auto.syncQueue).catch(()=>false).then(()=>{if(!window._cw&&cwReadLocal()?.state?.sessionId===auto.sessionId)return cwFlushLocal();}).catch(()=>{});
}

/** Wznowienie przerwy zapisanej w szkicu (restResume): true = przerwa wróciła z pozostałym czasem albo jako pauza. */
function cwResumeRest(cw){
  const rr=cw&&cw._resumeRest;if(!rr)return false;
  cw._resumeRest=null;
  if(!cw.exercises||!cw.exercises[cw.exIdx])return false;
  const ms=rr.paused?(rr.pausedMs|0):((Number(rr.endsAt)||0)-Date.now());
  if(ms<1500)return false;
  cw._restResumed=true;
  cwStartRest(Math.ceil(ms/1000),rr.kind);
  cw._restResumed=false;
  cw.restEndsAt=Date.now()+ms;cw.restTotal=Math.max(cw.restTotal|0,rr.total|0);
  if(rr.paused&&typeof cgsRestPause==='function')try{cgsRestPause();}catch(e){}
  cwWriteLocal(cw,true);
  cwRender();
  return true;
}
window.cwResumeRest=cwResumeRest;
function cwBegin(){
  const cw=window._cw;if(!cw)return;
  cw.phase='exercise';
  cw.began=true;
  cw.startedAt=Date.now();
  cw.startedAtIso=cw.startedAtIso||new Date().toISOString();
  cw.status='in_progress';
  cw.emomClock={};
  cwClearTimers();
  window._cwClock=setInterval(()=>{
    if(!window._cw)return;
    window._cw.elapsed=Math.round((Date.now()-window._cw.startedAt)/1000);
    const el=document.getElementById('cw-clock');
    if(el)el.textContent=cwFmt(window._cw.elapsed);
  },1000);
  cwEnsureEmomClock();
  cwQueuePersist(cw,'in_progress');
  // Wznowienie po zamknięciu / odświeżeniu w trakcie przerwy: przerwa wraca z pozostałym czasem (liczonym od jej końca),
  // pauza zostaje pauzą. Gdy czas minął (< 1,5 s) — zwykły ekran serii.
  if(cwResumeRest(cw))return;
  cwRender();
  if(typeof pvEmit==='function'&&typeof pvExStartData==='function')pvEmit('EXERCISE_START',pvExStartData(cw,cw.exIdx,true));
}

function cwFmt(sec){
  const m=Math.floor((sec||0)/60),s=(sec||0)%60;
  return String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');
}

function cwPatchSet(setIdx,field,val){
  const cw=window._cw;if(!cw)return;
  const ex=cw.exercises[cw.exIdx];if(!ex||!ex.sets[setIdx])return;
  const st=ex.sets[setIdx];
  // Wartości z planu zapamiętane przy pierwszej zmianie — do „Wyjdź bez zapisu”.
  if(!st._orig)st._orig={reps:st.reps==null?'':st.reps,kg:st.kg==null?'':st.kg,rir:st.rir==null?'':st.rir};
  if(field==='kg')val=String(val==null?'':val).replace(',','.');
  st[field]=val;
  if(cw.setError&&cw.setError.field===field&&String(val).trim()!==''){
    cw.setError=null;
    const err=document.getElementById('cs-set-err');if(err)err.remove();
    const inp=document.querySelector('#clive-player-inner input[aria-invalid="true"]');if(inp){inp.removeAttribute('aria-invalid');inp.removeAttribute('aria-describedby');}
  }
  cwWriteLocal(cw);
}

function cwStartRest(seconds,kind){
  const cw=window._cw;if(!cw)return;
  cw.phase='rest';cw.restOnEx=false;cw.inlineVid=null;
  cw.restKind=kind||'';
  cw.restLeft=seconds||90;
  cw.restTotal=cw.restLeft;
  // Koniec przerwy liczony od zegara, nie od liczby „tyknięć” — przygaszony telefon nie wydłuża przerwy.
  cw.restEndsAt=Date.now()+cw.restLeft*1000;
  cw.restId=String(Date.now());
  cwClearTimers();
  window._cwClock=setInterval(()=>{
    if(!window._cw)return;
    window._cw.elapsed=Math.round((Date.now()-window._cw.startedAt)/1000);
  },1000);
  // Tyknięcia równo z pełnymi sekundami do końca przerwy (setTimeout liczony od restEndsAt, nie setInterval):
  // dawny setInterval „pływał” o kilka ms, więc liczba potrafiła stać 2 s, a potem przeskoczyć,
  // a odliczanie głosem i kółko szły nierówno („kaszlało”). Każda wartość pojawia się dokładnie raz.
  let lastLeft=null;
  const restTick=()=>{
    const c=window._cw;if(!c){window._cwRestTimer=null;return;}
    const msLeft=c.restEndsAt?c.restEndsAt-Date.now():0;
    const left=c.restEndsAt?Math.max(0,Math.ceil(msLeft/1000)):Math.max(0,(c.restLeft|0)-1);
    const me=window._cwRestTimer;
    if(left!==lastLeft){
    lastLeft=left;
    c.restLeft=left;
    const n=document.getElementById('cw-rest-num');
    if(n)n.textContent=typeof csRestClock==='function'?csRestClock(left):left;
    if(typeof csRestFinalTick==='function')csRestFinalTick(left);
    const clk=document.getElementById('cw-clock');
    if(clk)clk.textContent=cwFmt(c.elapsed);
    cwRestAnnounce(left);
    if(typeof pvEmit==='function')pvEmit('REST_TICK',{left,total:c.restTotal,restKey:c.restId});
    if(left<=0){
      const rc=typeof pvRestCompleteData==='function'?pvRestCompleteData(c):null;
      cwRestDoneSignal();cwSkipRest();
      if(rc&&typeof pvEmit==='function')pvEmit('REST_COMPLETE',rc);
    }
    }
    if(left<=0||window._cwRestTimer!==me||!window._cw)return; // koniec albo przerwa zatrzymana w międzyczasie
    window._cwRestTimer=setTimeout(restTick,cwRestNextDelay(window._cw));
  };
  window._cwRestTimer=setTimeout(restTick,cwRestNextDelay(cw));
  // Nagrania odliczania 5…1 do pamięci zawczasu (głos trenera) — start bez opóźnienia.
  if(typeof pvCountdownPreload==='function')try{pvCountdownPreload();}catch(e){}
  // Szkic z końcem przerwy od razu w telefonie — odświeżenie lub zabicie aplikacji nie gubi przerwy.
  cwWriteLocal(cw,true);
  cwRender();
  if(typeof pvEmit==='function'&&!cw._restResumed){
    const open=(cw.exercises||[]).filter(e=>e&&!e.skipped&&(e.sets||[]).some(s=>!s.done)).length;
    pvEmit('REST_START',{seconds:cw.restLeft,restKey:cw.restId,late:open<=2});
  }
}

/** Ile ms do następnej pełnej sekundy przed końcem przerwy (+15 ms zapasu, żeby wartość już się zmieniła). */
function cwRestNextDelay(cw){
  if(!cw||!cw.restEndsAt)return 1000;
  const ms=cw.restEndsAt-Date.now();
  if(ms<=0)return 15;
  const r=ms%1000;
  return (r===0?1000:r)+15;
}
window.cwRestNextDelay=cwRestNextDelay;
/** Czytnik ekranu: zegar przerwy nie gada co sekundę, tylko przy 10 s, 3 s i 0. */
function cwRestAnnounce(left){
  if(left!==10&&left!==3&&left!==0)return;
  const live=document.getElementById('cw-rest-live');
  if(live)live.textContent=left?('Zostało '+left+' sekund przerwy'):'Koniec przerwy';
}
/** Koniec przerwy: wibracja (jeśli telefon pozwala) i krótki sygnał. */
function cwRestDoneSignal(){
  // Dźwięk i wibracja są opcjonalne (przełącznik na ekranie przerwy).
  if(typeof csRestSignalOn==='function'&&!csRestSignalOn())return;
  if(typeof liveRestBeep==='function')liveRestBeep('go');
  // Łagodniejsza wibracja niż w Treningu Live trenera — nowy wzór zastępuje ten z liveRestBeep.
  if(typeof csHaptic==='function')csHaptic('rest');
  else try{if(typeof navigator!=='undefined'&&navigator.vibrate)navigator.vibrate([40,60,80]);}catch(e){}
}
window.cwRestAnnounce=cwRestAnnounce;
window.cwRestDoneSignal=cwRestDoneSignal;

function cwGoEx(idx){
  const cw=window._cw;if(!cw)return;
  if(idx==null||idx<0||idx>=cw.exercises.length){cw.phase='finish';cwRender();return;}
  cw.exIdx=idx;
  cw.phase='exercise';
  cw.showVideo=false;cw.inlineVid=null;
  cw.sheet=null;
  cwEnsureEmomClock();
  cwWriteLocal(cw);
  cwRender();
  if(typeof pvEmit==='function'&&typeof pvExStartData==='function')pvEmit('EXERCISE_START',pvExStartData(cw,idx,false));
}

function cwEnsureEmomClock(){
  const cw=window._cw;if(!cw)return;
  const ex=cw.exercises[cw.exIdx];
  if(typeof isEmomExercise!=='function'||!isEmomExercise(ex))return;
  cw.emomClock=cw.emomClock||{};
  if(!cw.emomClock[cw.exIdx])cw.emomClock[cw.exIdx]=Date.now();
}

function cwEmomElapsed(){
  const cw=window._cw;if(!cw||!cw.emomClock||!cw.emomClock[cw.exIdx])return 0;
  return(Date.now()-cw.emomClock[cw.exIdx])/1000;
}

function cwCheckSet(setIdx){
  const cw=window._cw;if(!cw)return;
  const ex=cw.exercises[cw.exIdx];if(!ex||!ex.sets[setIdx])return;
  const st=ex.sets[setIdx];
  if(!st.done&&ex.kgNeeded&&!String(st.kg||'').trim()){
    // Zamiennik bez historii: nie zapisujemy serii bez ciężaru (aplikacja nie zgaduje go z innego ćwiczenia).
    if(typeof cwSimpleExerciseHTML==='function'){cw.setError={exIdx:cw.exIdx,setIdx,field:'kg',msg:'Wpisz ciężar — to ćwiczenie robisz pierwszy raz.'};cwRender();}
    else if(typeof notify==='function')notify('Wpisz ciężar przed zatwierdzeniem serii.');
    return;
  }
  if(!st.done&&!(Number.parseFloat(String(st.reps||'').replace(',','.'))>0)){
    // Błąd zostaje pod polem (prosty widok), zamiast znikającego komunikatu.
    if(typeof cwSimpleExerciseHTML==='function'){cw.setError={exIdx:cw.exIdx,setIdx,field:'reps',msg:'Wpisz liczbę powtórzeń lub czas, żeby zapisać serię.'};cwRender();}
    else if(typeof notify==='function')notify('Wpisz liczbę powtórzeń lub czas przed zatwierdzeniem serii.');
    const field=document.querySelector(`#clive-player-inner input[aria-label="Seria ${st.setNo}: powtórzenia"]`);
    if(field)field.focus();
    return;
  }
  cw.setError=null;
  st.done=!st.done;
  cwQueuePersist(cw,'in_progress');
  if(!st.done){if(cw.lastSaved&&cw.lastSaved.exIdx===cw.exIdx&&cw.lastSaved.setIdx===setIdx)cw.lastSaved=null;cwRender();return;}
  cw.sheet=null;
  // „Seria 1 z 4 zapisana ✓” + „Cofnij” przez kilka sekund (także na ekranie przerwy).
  const cheer=typeof csCheer==='function'?csCheer(cw,cw.exIdx):'';
  cw.lastSaved={exIdx:cw.exIdx,setIdx,at:Date.now(),cheer,cheerKey:cheer?cw._cheerKey:'',label:'Seria '+(setIdx+1)+' z '+ex.sets.length+' zapisana'+(st.reps&&typeof csRestHTML==='function'?' · '+String(st.reps)+(st.kg?' × '+String(st.kg).replace('.',',')+(typeof isWeightLoadUnit!=='function'||isWeightLoadUnit(typeof exLoadUnit==='function'?exLoadUnit(ex):'kg')?' kg':''):''):'')};
  const prMsg=typeof prToastText==='function'?prToastText(window._clientId,ex.name,st.kg,st.reps):'';
  // Progress Voice: rekord tylko, gdy prToastText go potwierdził; błąd audio nie zatrzymuje zapisu.
  if(typeof pvAfterSet==='function')pvAfterSet(cw,cw.exIdx,setIdx,prMsg);
  if(typeof isEmomExercise==='function'&&isEmomExercise(ex)){
    cwEnsureEmomClock();
    const done=ex.sets.filter(s=>s.done).length;
    const nxtSet=ex.sets.find(s=>!s.done);
    if(nxtSet){
      const wait=typeof emomRestSec==='function'?emomRestSec(done,cwEmomElapsed()):0;
      if(wait>0){
        if(typeof notify==='function')notify('EMOM — następna runda za '+wait+' s');
        cwStartRest(wait,'emom');
      }else{
        if(typeof notify==='function')notify('EMOM — poza minutą, jedź dalej');
        cwRender();
      }
      return;
    }
  }
  const nxtSet=ex.sets.find(s=>!s.done);
  if(nxtSet&&typeof skipRestBeforeSet==='function'&&skipRestBeforeSet(nxtSet)){
    const msg=typeof dropToastText==='function'?dropToastText(nxtSet):'Drop set — bez przerwy, zdejmij ciężar';
    if(typeof notify==='function')notify((prMsg?prMsg+' · ':'')+msg);
    cwRender();
    return;
  }
  const act=typeof ssNextAfterSet==='function'?ssNextAfterSet(cw.exercises,cw.exIdx):null;
  if(act&&act.kind==='partner'){
    const nxt=cw.exercises[act.exIdx];
    if(ex.circuit||(nxt&&nxt.circuit)){
      const sec=Number(nxt&&nxt.transSec)||Number(ex.transSec)||20;
      cw.exIdx=act.exIdx;
      if(typeof notify==='function')notify((prMsg?prMsg+' · ':'')+'Stacja → '+(nxt&&nxt.ssLabel?nxt.ssLabel+' ':'')+(nxt?nxt.name:'')+' · '+sec+' s przejścia');
      cwStartRest(sec);
      return;
    }
    cwGoEx(act.exIdx);
    if(typeof notify==='function')notify(typeof superseriesToastText==='function'?superseriesToastText(nxt,{prMsg}):('Super-seria → '+(nxt&&nxt.ssLabel?nxt.ssLabel+' ':'')+(nxt?nxt.name:'')));
    return;
  }
  if(prMsg&&typeof notify==='function')notify(prMsg);
  if(act&&act.kind==='rest'){
    cw.exIdx=act.exIdx;
    const nextEx=cw.exercises[act.exIdx];
    const nextSt=(nextEx.sets||[]).find(x=>!x.done);
    const circ=!!(ex.circuit||(nextEx&&nextEx.circuit));
    const sec=circ?(Number(ex.roundRestSec)||90):(typeof restSecAfterSet==='function'?restSecAfterSet(nextEx,st,nextSt):(nextEx&&nextEx.restSec)||90);
    if(circ&&typeof notify==='function')notify('Runda obwodu — '+sec+' s');
    cwStartRest(sec);
    return;
  }
  if(act&&act.kind==='advance'){
    // Ćwiczenie (lub cała super-seria) ukończone: przerwa, a po niej od razu następne ćwiczenie (wariant A).
    // Ostatnie ćwiczenie treningu: zostajemy z „Ćwiczenie ukończone” i „Zakończ trening”.
    if(cwAutoAdvanceRest(cw,ex,st))return;
    cwWriteLocal(cw);
    cwRender();
    return;
  }
  const next=ex.sets.find(s=>!s.done);
  if(next){
    const sec=typeof restSecAfterSet==='function'?restSecAfterSet(ex,st,next):ex.restSec||90;
    cwStartRest(sec);
    return;
  }
  // Ostatnia seria ćwiczenia: przerwa i od razu następne ćwiczenie; po ostatnim ćwiczeniu — „Zakończ trening”.
  if(cwAutoAdvanceRest(cw,ex,st))return;
  cwWriteLocal(cw);
  cwRender();
}

function cwSkipRest(){
  const cw=window._cw;if(!cw)return;
  if(window._cwRestTimer){clearInterval(window._cwRestTimer);window._cwRestTimer=null;}
  cw.phase='exercise';cw.restOnEx=false;cw.restEndsAt=0;cw.restPaused=false;cw.restPausedMs=0;
  const startEx=cw._exStartPending===cw.exIdx;cw._exStartPending=null;
  cwWriteLocal(cw);
  cwRender();
  // Przerwa między ćwiczeniami: po niej start nowego ćwiczenia (Progress Voice zapowiada je jak przy cwGoEx).
  if(startEx&&typeof pvEmit==='function'&&typeof pvExStartData==='function')pvEmit('EXERCISE_START',pvExStartData(cw,cw.exIdx,false));
}
/** Wariant A: po ostatniej serii ćwiczenia ten sam ekran przerwy, a po niej od razu następne ćwiczenie.
 *  Zwraca false, gdy nie ma już ćwiczenia z niezrobionymi seriami (koniec treningu = decyzja klienta). */
function cwAutoAdvanceRest(cw,ex,st){
  if(!cw||!ex)return false;
  const grp=typeof ssGroupIdxs==='function'?ssGroupIdxs(cw.exercises,cw.exIdx):[];
  let next=cw.exIdx+1;
  if(grp.length>=2&&typeof ssAdvanceIdx==='function'){const a=ssAdvanceIdx(cw.exercises,cw.exIdx);if(a!=null&&a>cw.exIdx)next=a;}
  const open=e=>e&&!e.skipped&&(e.sets||[]).some(x=>!x.done);
  while(next<cw.exercises.length&&!open(cw.exercises[next]))next++;
  if(next>=cw.exercises.length)return false;
  const nextEx=cw.exercises[next];
  const nextSt=(nextEx.sets||[]).find(x=>!x.done);
  const sec=(typeof restSecAfterSet==='function'?restSecAfterSet(nextEx,st,nextSt):0)||ex.restSec||nextEx.restSec||90;
  cw.exIdx=next;cw.inlineVid=null;cw.showVideo=false;cw._exStartPending=next;
  cwEnsureEmomClock();
  cwStartRest(sec);
  return true;
}
window.cwAutoAdvanceRest=cwAutoAdvanceRest;

function cwSkipEx(reasonArg){
  const cw=window._cw;if(!cw)return;
  const ex=cw.exercises[cw.exIdx];
  // Prosty powód z dolnego panelu: Brak czasu / Ból / Sprzęt zajęty / Inne.
  if(reasonArg==null&&typeof cwSkipAsk==='function'){cwSkipAsk();return;}
  if(ex){
    const reason=reasonArg!=null?String(reasonArg):(prompt('Pominąć ćwiczenie? Dodaj opcjonalny powód dla trenera.')||'');
    ex.skipped=true;ex.skipReason=reason.trim();
    cw.sheet=null;
    cwQueuePersist(cw,'in_progress');
  }
  if(cw.exIdx<cw.exercises.length-1){cw.exIdx+=1;cw.phase='exercise';cwRender();}
  else{cw.phase='finish';cwRender();}
}

/** Progress Lab A02-02: cofnięcie pominięcia — „Jednak zrobię to ćwiczenie”. */
function cwUnskipEx(idx){
  const cw=window._cw;if(!cw)return;
  const i=idx==null?cw.exIdx:idx;const ex=cw.exercises[i];if(!ex||!ex.skipped)return;
  ex.skipped=false;ex.skipReason='';cw.exIdx=i;cw.phase='exercise';cw.sheet=null;
  cwQueuePersist(cw,'in_progress');cwRender();
  if(typeof notify==='function')notify('Wracasz do ćwiczenia: '+(ex.name||''));
}
window.cwUnskipEx=cwUnskipEx;
function cwPrevEx(){
  const cw=window._cw;if(!cw||cw.exIdx<=0)return;
  cw.exIdx-=1;cw.phase='exercise';cw.showVideo=false;cw.sheet=null;cwWriteLocal(cw);cwRender();
}

function cwReportProblem(){
  if(typeof cwPainOpen==='function')return cwPainOpen(); // client-pain.js: panel z miejscem, siłą bólu i wysyłką do trenera
  const cw=window._cw;if(!cw)return;
  const ex=cw.exercises[cw.exIdx]||{};
  const note=prompt('Opisz krótko ból lub problem dla trenera (bez automatycznej porady):');
  if(note==null)return;
  const text=String(note).trim();
  if(!text){if(typeof notify==='function')notify('Nie zapisano pustego zgłoszenia');return;}
  cw.issues=cw.issues||[];
  cw.issues.push({exerciseName:ex.name||'',note:text,reportedAt:new Date().toISOString()});
  cwQueuePersist(cw,'in_progress');
  if(typeof notify==='function')notify('Zgłoszenie zapisane dla trenera');
  cwRender();
}

function cwRate(v){
  const cw=window._cw;if(!cw)return;
  cw.rating=v;
  cwWriteLocal(cw);
  cwRender();
}

function cwSwapEx(name){
  const cw=window._cw;if(!cw)return;
  const cur=cw.exercises[cw.exIdx];if(!cur)return;
  name=String(name||'').trim();
  if(!name||name===cur.name)return;
  // Dozwolone: zamienniki trenera, powrót do ćwiczenia z planu, a bez zamienników trenera — propozycje z Bazy Progress.
  const baseAlts=!(cur.approvedAlts||[]).length&&typeof csBaseSwapAlts==='function'?csBaseSwapAlts(cw,{...cur,name:cur.plannedName||cur.name}):[];
  const backToPlan=!!cur.plannedName&&name===cur.plannedName;
  if(!(cur.approvedAlts||[]).includes(name)&&!backToPlan&&!baseAlts.includes(name))return;
  const orig=cur.plannedName||cur.name;
  // Progress Swap: ciężar NIGDY nie przechodzi z innego ćwiczenia. Zapamiętujemy wartości z planu (powrót do planu je przywraca),
  // a zamiennik dostaje ciężar tylko z własnej historii albo z %1RM; bez tego pole ciężaru jest puste i klient je dobiera.
  if(!cur._planSets)cur._planSets=(cur.sets||[]).map(s=>({kg:s.kg,reps:s.reps}));
  cur.swapSource=backToPlan?'':((cur.approvedAlts||[]).includes(name)?'trainer':'base');
  cur.plannedName=orig;
  cur.name=name;
  cur.alts=[orig].concat((cur.approvedAlts||[]).length?cur.approvedAlts:baseAlts).filter((n,i,a)=>n&&n!==cur.name&&a.indexOf(n)===i).slice(0,3);
  const weightEx=typeof isWeightLoadUnit!=='function'||isWeightLoadUnit(typeof exLoadUnit==='function'?exLoadUnit(cur):'kg');
  cur.kgNeeded=false;cur.kgHint='';cur.progHint='';
  (cur.sets||[]).forEach((s,i)=>{if(s.done)return;const p=cur._planSets[i]||{};if(backToPlan){s.kg=p.kg;s.reps=p.reps;}else if(weightEx)s.kg='';});
  const last=backToPlan?null:(typeof lastLoadForExercise==='function'?lastLoadForExercise(window._clientId,name):null);
  if(last){
    cur.lastKg=last.kg||'';
    cur.lastReps=last.reps||'';
    cur.lastDate=last.date||'';
    cur.lastSets=last.sets||[];
    cur.lastHistory=last.history||[];
    const plan=(window.PL||[]).find(p=>p.id===cw.planId);
    const progression=typeof normalizePlanProgression==='function'?normalizePlanProgression(plan&&(plan.progression||plan.progressionType)):'double';
    const work=(cur.sets||[]).filter(s=>typeof isWorkingSet==='function'?isWorkingSet(s):true);
    const lastWork=(last.sets||[]).filter(s=>typeof isWorkingSet==='function'?isWorkingSet(s):true);
    let hint='';
    work.forEach((s,i)=>{
      if(s.done)return;
      const prev=lastWork[i]||lastWork[lastWork.length-1];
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
    cur.progHint=hint;
  }
  if(!backToPlan&&cur.pct1rm&&typeof weightFromPct1RM==='function'){
    const w=weightFromPct1RM(window._clientId,name,cur.pct1rm);
    cur.kgHint=w.hint||'';
    if(w.kg){
      (cur.sets||[]).forEach(s=>{if(!s.done)s.kg=String(w.kg);});
    }
  }
  if(!backToPlan&&weightEx&&(cur.sets||[]).some(s=>!s.done&&!String(s.kg||'').trim())){
    cur.kgNeeded=true;
    cur.kgHint='Pierwszy raz w tym ćwiczeniu — dobierz ciężar na próbę, tak żeby 2–3 powtórzenia zostały w zapasie.';
  }
  if(typeof notify==='function')notify('Zamieniono na: '+name);
  if(typeof resolveCoachMedia==='function'){
    const m=resolveCoachMedia({name});
    cur.video=m.video||'';
    cur.videoEmbed=m.videoEmbed||'';
    cur.isFile=!!m.isFile;
    cur.gif=m.gif||'';
    cur.img=m.img||'';
    cur.planVideo=m.video||'';
    cur.planNote=m.note||m.libTip||'';
    cur.note=m.note||m.libTip||'';
    cur.libTip=m.libTip||'';
    cur.todoEdited=false;
  }
  cw.showVideo=false;
  cwQueuePersist(cw,'in_progress');
  cwRender();
}

function cwToggleVideo(){
  const cw=window._cw;if(!cw)return;
  cw.showVideo=!cw.showVideo;
  cwRender();
}
window.cwToggleVideo=cwToggleVideo;

/** Render + dolny panel (wyjście, pominięcie, menu) na każdym etapie treningu. */
// Konflikt pokazuje obie wersje wyłącznie do odczytu na koncie klienta. Bez automatycznego wyboru ani usuwania.
function cwW03ConflictPanel(cw){
  if(!cw||!cw.syncConflict)return '';
  const local=cwLoggedExercises(cw),remote=cw._w03Conflict?.remote?.exercises||[],rows=[];
  const fmt=s=>s?String(s.kg||'—')+' kg × '+String(s.reps||'—'):'brak serii';
  for(let i=0;i<Math.max(local.length,remote.length);i++){
    const a=local[i]||{},b=remote[i]||{};
    const label=a.name===b.name?a.name:((a.name||'—')+' / '+(b.name||'—'));
    const am=new Map((a.sets||[]).map(st=>[cwW03SetKey(st),st])),bm=new Map((b.sets||[]).map(st=>[cwW03SetKey(st),st]));
    for(const k of new Set([...am.keys(),...bm.keys()])){const x=am.get(k),y=bm.get(k);if(cwW03Same(x,y)&&a.name===b.name)continue;
      rows.push('<li><b>'+escHtml(label)+' · Seria '+escHtml(String((x||y)?.setNo||'—'))+'</b><br>Ten telefon: '+escHtml(fmt(x))+'<br>Serwer: '+escHtml(fmt(y))+'</li>');}
  }
  return '<aside class="cw-sync-state is-error" data-cw-w03-conflict role="status" aria-live="polite" style="display:block;flex:none;text-align:left;box-sizing:border-box;width:auto;max-width:100%;max-height:32vh;overflow:auto;background:#fff3dc;color:#8b2f09;border:1px solid #d6a35c;border-radius:12px;margin:8px 0;padding:12px;font-size:13px;line-height:1.35"><b>⚠ Zapis wymaga porównania</b><p style="margin:6px 0">'+escHtml(cwSyncStateText(cw))+'</p>'+(rows.length?'<details><summary style="min-height:44px;display:list-item;padding:8px 0;cursor:pointer;font-weight:700">Pokaż różnice w seriach</summary><ul style="padding-left:20px;margin:4px 0">'+rows.join('')+'</ul></details>':'')+'</aside>';
}
function cwRender(){
  // Okienko z filmem (client-pip.js) idzie za bieżącym ćwiczeniem — przed rysowaniem, żeby ramka znała stan.
  if(typeof csPipSync==='function')try{csPipSync();}catch(e){}
  cwRenderBase();
  const el=document.getElementById('clive-player-inner');const cw=window._cw;
  if(!el||!cw)return;
  if(cw.syncConflict&&!el.querySelector('[data-cw-w03-conflict]')){const host=el.querySelector('.cs-ex-body,.cw-rest,.cs-finish-ask,.cs-finish')||el;host.insertAdjacentHTML('afterbegin',cwW03ConflictPanel(cw));}
  if(cw.sheet&&!el.querySelector('.cs-sheet-wrap')&&typeof csSheetHTML==='function')el.insertAdjacentHTML('beforeend',csSheetHTML(cw));
  if(cw.phase==='exercise'&&typeof csExFit==='function'){try{csExFit();}catch(e){}requestAnimationFrame(()=>{try{csExFit();}catch(e){}});}
  try{cwAutoComplete(cw);}catch(e){}
}
function cwRenderBase(){
  const el=document.getElementById('clive-player-inner');
  const cw=window._cw;
  if(!el||!cw)return;
  const accent=(typeof brandAccent==='function'?brandAccent():'#c62828');
  const back=`<button type="button" class="cs-back-btn" aria-label="Wróć — trening zostanie zapisany do wznowienia" onclick="cwClose()">${typeof csIcon==='function'?csIcon('back',20):'‹'}<span>Wróć</span></button>`;
  const sheet=typeof csSheetHTML==='function'?csSheetHTML(cw):'';
  // Ćwiczenie i lista rozpoczętego treningu: stały nagłówek i dół, przewija się środek (safe area iPhone'a).
  const exMode=(cw.phase==='exercise'&&typeof cwSimpleExerciseHTML==='function')||(cw.phase==='rest'&&typeof csRestHTML==='function')||(cw.phase==='overview'&&typeof csOverviewHTML==='function'&&typeof cwStarted==='function'&&cwStarted(cw))
    ||(cw.phase==='warmup'&&typeof csWarmupHTML==='function')||(cw.phase==='finish'&&!cw.finishPrompt&&typeof csFinishHTML==='function');
  el.classList.toggle('cw-ex-mode',!!exMode);
  if(cw.phase==='warmup'&&exMode){el.innerHTML=csWarmupHTML(cw)+sheet;return;}
  if(cw.phase==='finish'&&exMode){el.innerHTML=csFinishHTML(cw)+sheet;return;}
  if(cw.phase==='overview'&&exMode){el.innerHTML=csOverviewHTML(cw)+sheet;return;}
  if(cw.phase==='overview'){
    el.innerHTML=`<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">${back}<div style="font-size:11px;color:var(--muted);">${escHtml(cw.planName)}</div></div>
      <div style="font-family:'Bebas Neue',sans-serif;font-size:28px;letter-spacing:1px;margin-bottom:6px;">${escHtml(cw.dayName)}</div>
      <div style="font-size:12px;color:var(--muted);margin-bottom:8px;">${cw.exercises.length} ćwiczeń · serie zapisują się po zatwierdzeniu</div>
      <div class="cw-sync-state ${cw.syncState==='local'?'is-local':''}${cw.syncState==='error'?' is-error':''}" role="status" aria-live="polite">${escHtml(cwSyncStateText(cw))}</div>
      ${cw.exercises.map((ex,i)=>`<div style="display:flex;justify-content:space-between;gap:8px;padding:10px 0;border-top:1px solid rgba(255,255,255,.06);">
        <div style="font-size:13px;font-weight:600;">${i+1}. ${ex.ssLabel?`<span class="cw-ss-badge">${escHtml(ex.ssLabel)}</span>`:''}${escHtml(ex.name)}${ex.video?' ▶':''}</div>
        <div style="font-size:11px;color:var(--muted);white-space:nowrap;">${ex.sets.length} serii${ex.wu?' · WU'+ex.wu:''}${ex.amrap?' · AMRAP':''}${ex.drop?' · DROP'+ex.drop:''}${ex.emom?' · EMOM':''}${typeof exerciseIntensificationMethods==='function'&&exerciseIntensificationMethods(ex).length?' · ⚡':''}</div>
      </div>`).join('')}
      <button type="button" class="cap-btn-primary" style="margin-top:20px;padding:16px;font-size:16px;" onclick="${typeof cwStartFlow==='function'?'cwStartFlow()':'cwBegin()'}">▶ Start</button>`;
    return;
  }
  if(cw.phase==='rest'&&typeof csRestHTML==='function'){
    el.innerHTML=csRestHTML(cw)+sheet;
    if(typeof cwScheduleSavedHide==='function')cwScheduleSavedHide(cw);
    return;
  }
  if(cw.phase==='rest'){
    const nxt=cw.exercises[cw.exIdx]||{};
    const emom=cw.restKind==='emom';
    const saved=typeof cwSavedBannerHTML==='function'?cwSavedBannerHTML(cw):'';
    if(saved&&typeof cwScheduleSavedHide==='function')cwScheduleSavedHide(cw);
    // Prosty styl jak „Dzisiaj”: co dalej (ćwiczenie, seria, ciężar), duży zegar, „Pomiń przerwę” jako przycisk drugorzędny.
    const nSets=nxt.sets||[];
    const ni=nSets.findIndex(s=>!s.done);
    const ns=ni>=0?nSets[ni]:null;
    const kgTxt=ns&&ns.kg!=null&&String(ns.kg).trim()!==''?String(ns.kg).trim()+' kg':'';
    const nextBits=[(nxt.ssLabel?nxt.ssLabel+' ':'')+(nxt.name||''),ns?('seria '+(ni+1)+' z '+nSets.length):'',kgTxt].filter(Boolean);
    el.innerHTML=`${saved}<div class="cw-rest cs-rest">
      <div class="cs-eyebrow">${emom?'EMOM: czekaj na pełną minutę':(nxt.ssLabel?'Przerwa · super-seria':'Przerwa')}</div>
      <div class="cw-rest-num cs-rest-clock" id="cw-rest-num" role="timer" aria-label="Pozostały czas przerwy w sekundach">${cw.restLeft}</div>
      <div class="sr-only" id="cw-rest-live" aria-live="polite"></div>
      <p class="cs-rest-next">${emom?'Następna runda':'Następna'}: ${escHtml(nextBits.join(', '))}</p>
      <button type="button" class="cs-btn cs-btn-secondary cs-rest-skip" onclick="cwSkipRest()">Pomiń przerwę</button>
    </div>`;
    return;
  }
  if(cw.phase==='finish'){
    const setsDone=cw.exercises.flatMap(e=>e.sets).filter(s=>s.done).length;
    const missing=cwIncompleteSets(cw);
    if(cw.finishPrompt){
      const first=cw.exercises.findIndex(e=>(e.sets||[]).some(s=>!s.done));
      el.innerHTML=`<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">${back}</div>
        <div class="cs-finish-ask">
          <h2 class="cs-ex-name">Zakończyć trening?</h2>
          <p class="cs-card-text">${missing===1?'Została 1 niewykonana seria':(missing%10>=2&&missing%10<=4&&(missing%100<10||missing%100>=20)?'Zostały '+missing+' niewykonane serie':'Zostało '+missing+' niewykonanych serii')}. Możesz do nich wrócić albo zakończyć teraz. Zapiszemy to, co zrobione.</p>
          <button type="button" class="cs-btn cs-btn-secondary" onclick="cwGoEx(${Math.max(0,first)})">Wróć do treningu</button>
          <button type="button" class="cs-btn cs-btn-primary" onclick="${typeof cwFinishConfirm==='function'?'cwFinishConfirm()':'cwFinish(true)'}">Zakończ teraz</button>
        </div>`;
      return;
    }
    el.innerHTML=`<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">${back}</div>
      <div style="text-align:center;padding:10px 0 20px;">
        <div class="cs-finish-check" aria-hidden="true">${typeof csIcon==='function'?csIcon('check',40):'✓'}</div>
        <div class="cs-finish-title">Trening zrobiony!</div>
        ${(()=>{const cl=(window.CL||[]).find(x=>x&&x.id===window._clientId);return cl&&typeof csMotivation==='function'?`<p class="cs-finish-msg">${escHtml(csMotivation(cl,true))}</p>`:'';})()}
        <div style="font-size:13px;color:var(--muted);margin-top:6px;">${setsDone} serii · ${cwFmt(cw.elapsed)}</div>
      </div>
      <div style="font-size:13px;margin-bottom:4px;text-align:center;">Jak ciężki był trening? (opcjonalnie)</div>
      <div class="cw-rating-scale" aria-label="1 oznacza bardzo lekki trening, 10 maksymalny wysiłek"><span>1 · bardzo lekki</span><span>10 · maksymalny wysiłek</span></div>
      <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-bottom:6px;">
        ${[1,2,3,4,5,6,7,8,9,10].map(n=>`<button type="button" class="clive-check-opt${cw.rating===n?' on':''}" aria-label="Trudność treningu: ${n} na 10" aria-pressed="${cw.rating===n?'true':'false'}" onclick="cwRate(${n})">${n}</button>`).join('')}
      </div>
      <div style="text-align:center;font-size:12px;color:var(--muted);margin-bottom:14px;">${cw.rating?cw.rating+'/10':'Bez oceny'}</div>
      <textarea class="form-textarea" rows="3" aria-label="Komentarz dla trenera, opcjonalnie" placeholder="Komentarz dla trenera (opcjonalnie)" oninput="window._cw.note=this.value">${escHtml(cw.note||'')}</textarea>
      <button type="button" class="cap-btn-primary" style="margin-top:16px;padding:16px;" onclick="cwFinish()">Zapisz i wyślij do trenera</button>`;
    return;
  }
  const ex=cw.exercises[cw.exIdx];
  cwEnsureEmomClock();
  if(typeof cwSimpleExerciseHTML==='function'){
    el.innerHTML=cwSimpleExerciseHTML(cw,ex)+sheet;
    if(typeof cwScheduleSavedHide==='function')cwScheduleSavedHide(cw);
    if(typeof cwBindSwipe==='function')cwBindSwipe(el);
    if(typeof csHistBindSwipe==='function')csHistBindSwipe(el);
    return;
  }
  const doneSets=ex.sets.filter(s=>s.done).length;
  const emomOn=typeof isEmomExercise==='function'&&isEmomExercise(ex);
  const emomWait=emomOn&&typeof emomRestSec==='function'?emomRestSec(doneSets+1,cwEmomElapsed()):0;
  el.innerHTML=`<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
      ${back}
      <div id="cw-clock" role="timer" aria-label="Czas treningu" style="font-family:'Bebas Neue',sans-serif;font-size:22px;color:${accent};">${cwFmt(cw.elapsed)}</div>
    </div>
    <div style="font-size:11px;color:var(--muted);margin-bottom:4px;">Ćwiczenie ${cw.exIdx+1} / ${cw.exercises.length}${ex.ssLabel?' · super-seria':''}${emomOn?' · EMOM runda '+(doneSets+1)+'/'+ex.sets.length:''}</div>
    <div style="font-size:20px;font-weight:700;margin-bottom:6px;">${ex.ssLabel?`<span class="cw-ss-badge">${escHtml(ex.ssLabel)}</span>`:''}${escHtml(ex.name)}</div>
    ${(ex.video||ex.videoEmbed||ex.gif||ex.img||ex.note||ex.libTip)?`<button type="button" class="btn btn-ghost btn-sm" style="margin:0 0 10px;" onclick="cwToggleVideo()">${cw.showVideo?'Ukryj instrukcję':'Jak wykonać?'}</button>`:''}
    ${cw.showVideo&&typeof coachMediaHtml==='function'?coachMediaHtml(ex,{showVideo:true,toggleFn:'cwToggleVideo()',caption:false,showNote:false}):''}
    ${!(ex.video||ex.videoEmbed||ex.gif||ex.img||ex.note||ex.libTip)?'<div class="cw-media-missing" role="note">Brak materiału instruktażowego. Jeśli nie znasz tego ćwiczenia, poproś trenera o wskazówkę przed rozpoczęciem.</div>':''}
    ${(()=>{const todo=typeof exerciseTodoNote==='function'?exerciseTodoNote(ex):String((ex&&(ex.note||ex.libTip))||'').trim();return todo?`<div class="cw-ex-todo"><div class="cw-ex-todo-lbl">Do zrobienia</div><div class="cw-ex-todo-txt">${escHtml(todo)}</div></div>`:'';})()}
    ${(()=>{const g=typeof ssGroupIdxs==='function'?ssGroupIdxs(cw.exercises,cw.exIdx):[];const others=g.filter(i=>i!==cw.exIdx).map(i=>cw.exercises[i]).filter(Boolean);return others.length?`<div style="font-size:11px;color:var(--orange);margin-bottom:8px;">Bez przerwy z: ${others.map(o=>escHtml((o.ssLabel?o.ssLabel+' ':'')+o.name)).join(', ')}</div>`:'';})()}
    ${(ex.plannedName&&ex.plannedName!==ex.name)?`<div style="font-size:11px;color:var(--muted);margin-bottom:6px;">Z planu: ${escHtml(ex.plannedName)}</div>`:''}
    ${(()=>{const methods=typeof exerciseIntensificationMethods==='function'?exerciseIntensificationMethods(ex):[];return methods.map(m=>{const def=(window.INTENSIFICATION_METHODS||{})[m.type]||{};const info=typeof intensificationInstruction==='function'?intensificationInstruction(m,ex):m.protocol;return `<div class="cw-ex-todo" style="border-color:rgba(230,0,0,.45);background:rgba(230,0,0,.08);"><div class="cw-ex-todo-lbl" style="color:var(--accent);">⚡ ${escHtml(def.label||m.type)} · ${escHtml(def.when||'Wykonanie')}</div><div class="cw-ex-todo-txt">${escHtml(info)}</div></div>`;}).join('')})()}
    ${(ex.alts||[]).length?`<div style="margin:0 0 12px;"><div style="font-size:12px;color:var(--text-secondary,#666);margin-bottom:6px;">Inne warianty (do 3)</div><div style="display:flex;flex-wrap:wrap;gap:6px;">${ex.alts.slice(0,3).map(a=>`<button type="button" class="btn btn-ghost btn-sm" onclick='cwSwapEx(${JSON.stringify(a)})'>↻ ${escHtml(a)}</button>`).join('')}</div></div>`:''}
    ${ex.kgHint?`<div style="font-size:11px;color:var(--muted);margin-bottom:8px;">${escHtml(ex.kgHint)}</div>`:''}
    ${ex.progHint?`<div style="font-size:11px;color:var(--teal);margin-bottom:8px;">${escHtml(ex.progHint)}</div>`:''}
    ${typeof exerciseCoachHintsHtml==='function'?exerciseCoachHintsHtml(ex):''}
    ${(()=>{
      const lastHtml=typeof lastSetsBlockHtml==='function'?lastSetsBlockHtml(ex,{clientId:window._clientId}):'';
      const pr=typeof exercisePR==='function'&&(typeof isWeightLoadUnit!=='function'||isWeightLoadUnit(typeof exLoadUnit==='function'?exLoadUnit(ex):'kg'))?exercisePR(window._clientId,ex.name):null;
      const rec=pr?('Rekord: '+escHtml(String(pr.kg))+' kg × '+escHtml(String(pr.reps))):'';
      if(lastHtml)return lastHtml+(rec?`<div style="font-size:11px;color:var(--muted);margin:0 0 12px;">${rec}</div>`:'');
      const last=ex.lastKg?('Ostatnio: '+escHtml(String(ex.lastKg))+' '+escHtml(typeof loadUnitSuffix==='function'?loadUnitSuffix(typeof exLoadUnit==='function'?exLoadUnit(ex):'kg'):'kg')+(ex.lastReps?' × '+escHtml(String(ex.lastReps)):'')):'';
      const same=pr&&ex.lastKg!=null&&Number(ex.lastKg)===Number(pr.kg)&&Number(ex.lastReps)===Number(pr.reps);
      const line=same?(last?last+' · rekord':rec):(last&&rec?last+' · '+rec:(last||rec));
      return line?`<div style="font-size:11px;color:var(--muted);margin-bottom:12px;">${line}</div>`:'<div style="height:8px;"></div>';
    })()}
    ${emomOn?`<div style="font-size:11px;color:var(--blue);margin-bottom:8px;">Zegar minuty · do rundy ~${emomWait}s (zrób serie i czekaj reszty)</div>`:''}
    <div style="height:6px;background:rgba(255,255,255,.06);border-radius:99px;overflow:hidden;margin-bottom:16px;">
      <div style="height:100%;width:${Math.round((cw.exIdx+doneSets/Math.max(1,ex.sets.length))/cw.exercises.length*100)}%;background:${accent};"></div>
    </div>
    <div class="cw-sync-state ${cw.syncState==='local'?'is-local':''}${cw.syncState==='error'?' is-error':''}" role="status" aria-live="polite">${escHtml(cwSyncStateText(cw))}</div>
    <div class="cw-rir-help">RIR — ile powtórzeń zostało Ci w zapasie po serii. Jeśli plan nie podaje RIR, zostaw pole puste.</div>
    <div class="cw-set-row cw-set-header" style="font-size:10px;color:var(--muted);text-transform:uppercase;letter-spacing:.5px;">
      <div>#</div><div>${typeof loadUnitShortLabel==='function'?loadUnitShortLabel(typeof exLoadUnit==='function'?exLoadUnit(ex):'kg'):(typeof exLoadUnit==='function'&&exLoadUnit(ex)==='sec'?'Sec':typeof exLoadUnit==='function'&&exLoadUnit(ex)==='min'?'Min':typeof exLoadUnit==='function'&&exLoadUnit(ex)==='m'?'M':'Kg')}</div><div>Powt.</div><div title="Powtórzenia w zapasie">RIR</div><div></div>
    </div>
    ${ex.sets.map((s,i)=>`<div class="cw-set-row">
      <div style="text-align:center;font-weight:700;color:${s.done?'var(--teal)':'var(--muted)'};">${s.done?'✓':s.setNo}${s.kind&&s.kind!=='work'?`<div class="cw-set-kind ${s.kind}">${escHtml((typeof setKindBadge==='function'&&setKindBadge(s.kind))||s.kind)}</div>`:''}</div>
      <input type="number" inputmode="decimal" aria-label="Seria ${s.setNo}: ciężar" value="${escHtml(s.kg)}" ${s.done?'disabled':''} placeholder="${escHtml(typeof loadUnitPlaceholder==='function'?loadUnitPlaceholder(typeof exLoadUnit==='function'?exLoadUnit(ex):'kg'):'kg')}" oninput="cwPatchSet(${i},'kg',this.value)" class="${s.done?'cw-set-done':''}">
      <input type="text" inputmode="numeric" aria-label="Seria ${s.setNo}: powtórzenia" value="${escHtml(s.reps)}" ${s.done?'disabled':''} placeholder="${s.kind==='amrap'?'max':''}" oninput="cwPatchSet(${i},'reps',this.value)" class="${s.done?'cw-set-done':''}">
      <input type="text" inputmode="decimal" aria-label="Seria ${s.setNo}: RIR" value="${escHtml(s.rir!=null&&s.rir!==''?s.rir:'')}" ${s.done?'disabled':''} placeholder="${escHtml((ex.rir!=null&&ex.rir!=='')?ex.rir:'RIR')}" oninput="cwPatchSet(${i},'rir',this.value)" class="${s.done?'cw-set-done':''}" title="RIR">
      <button type="button" class="btn ${s.done?'btn-ghost':'btn-primary'} btn-sm" aria-label="${s.done?'Cofnij zatwierdzenie serii':'Zatwierdź serię'} ${s.setNo}" onclick="cwCheckSet(${i})">${s.done?'↩':'+'}</button>
    </div>`).join('')}
    <div style="display:flex;gap:8px;margin-top:18px;">
      ${cw.exIdx>0?`<button type="button" class="btn btn-ghost" onclick="cwPrevEx()">←</button>`:''}
      <button type="button" class="btn btn-ghost" style="flex:1;" onclick="cwSkipEx()">Pomiń ćwiczenie</button>
    </div>
    <button type="button" class="btn btn-ghost" style="width:100%;margin-top:8px;color:var(--orange);" onclick="cwReportProblem()">Zgłoś ból lub problem</button>`;
}

async function cwFinish(force){
  const cw=window._cw;if(!cw||cw.saving)return false;
  const missing=typeof cwIncompleteSets==='function'?cwIncompleteSets(cw):(cw.exercises||[]).flatMap(e=>e.sets||[]).filter(s=>s&&!s.done).length;
  if(missing&&!force){cw.finishPrompt=true;cwRender();return false;}
  // Compatibility path for minimal embedded clients predating durable drafts.
  // The real app always has cwQueuePersist and uses the snapshot-aware branch below.
  if(typeof cwQueuePersist!=='function'){
    const session=captureClientTenantSession(),clientId=window._clientId;
    const totalSets=(cw.exercises||[]).flatMap(e=>e.sets||[]).filter(s=>s.done).length;
    const durationMin=Math.max(1,Math.round((cw.elapsed||0)/60));
    cw.saving=true;
    let saved;
    try{
      requireClientTenantSession(session);
      cw.saveRecord=withTrainer({id:cw.saveRecord?.id||newId('s'),clientId,date:cw.saveRecord?.date||todayYmd(),time:cw.saveRecord?.time||'',type:cw.dayName||'Trening',duration:durationMin,
        exercises:(cw.exercises||[]).map(e=>({name:e.name,loadUnit:e.loadUnit||'kg',sets:(e.sets||[]).filter(s=>s.done).map(s=>({kg:s.kg||0,reps:s.reps||0,setNo:s.setNo,kind:s.kind||'work'}))})),
        volume:0,feedback:cw.rating||0,note:cw.note||'',source:'client',planId:cw.planId,dayIdx:cw.dayIdx,createdAt:cw.saveRecord?.createdAt||new Date().toISOString()});
      saved=await clientConfirmWrite('sessions',cw.saveRecord,session,['feedback','duration','note']);
      if(!saved)throw new Error('client-write-unconfirmed');
      requireClientTenantSession(session);if(window._cw!==cw)return false;
      window.SE=window.SE||[];if(!window.SE.some(s=>s.id===saved.id))window.SE.push(saved);
    }catch(e){return false;}finally{cw.saving=false;}
    if(typeof pushClientMsg==='function')pushClientMsg('Zrobiłem trening: '+cw.dayName);
    if(typeof maybeSendCheckinAfterSession==='function')try{maybeSendCheckinAfterSession(clientId);}catch(e){}
    cwClearTimers();window._cw=null;
    const wrap=document.getElementById('clive-player');if(wrap)wrap.hidden=true;
    document.body.classList.remove('cw-playing');window._cliveSessionId=saved.id;window._clientLiveScreen='progress';renderClientLive();
    return true;
  }
  const clientId=window._clientId;
  cw.saving=true;
  try{
    cw.autoDone=false;
    cw.status=missing?'partial':'completed';
    cw.completedAt=new Date().toISOString();
    cw.finishPrompt=false;
    // Progress Lab A06-04: przy słabym zasięgu zapis potrafi wisieć bez końca — po CW_FINISH_WAIT_MS kończymy ścieżką
    // „zapisano na urządzeniu” (szkic zostaje w telefonie, zapis dokończy się w tle albo przy następnym starcie).
    const saved=await Promise.race([cwQueuePersist(cw,cw.status),new Promise(r=>setTimeout(()=>r(false),window.CW_FINISH_WAIT_MS||4500))]);
    if(!saved&&cw.syncConflict){
      if(typeof notify==='function')notify(cwSyncStateText(cw));cwRender();return false;
    }
    if(!saved&&cw.syncState==='error'){
      if(typeof notify==='function')notify('Nie udało się potwierdzić zapisu. Trening pozostaje otwarty — sprawdź połączenie i spróbuj ponownie.');
      cwRender();
      return false;
    }
    if(!saved&&typeof notify==='function')notify(cw.syncDenied?'Serwer nie przyjął zapisu. Trening zostaje w telefonie — daj znać trenerowi.':'Zapisano na urządzeniu. Wyślemy wynik po odzyskaniu połączenia.');
  }catch(e){
    if(typeof notify==='function')notify('Nie udało się zapisać podsumowania. Trening pozostaje do wznowienia.');
    return false;
  }finally{cw.saving=false;}
  // Informacja dla trenera: wiadomość w czacie z kolejką na telefonie (bez sieci wyśle się później, bez duplikatów).
  const notice=typeof csTrainerNotice==='function'&&typeof csTrainerNoticeText==='function'
    ?csTrainerNotice(csTrainerNoticeText(cw),cw.sessionId)
    :pushClientMsg('Zrobiłem trening: '+cw.dayName+(cw.note?('\n'+cw.note):''));
  if(typeof trainerWatchdogAfterSession==='function')try{trainerWatchdogAfterSession(clientId);}catch(e){}
  cwClearTimers();
  window._cw=null;
  const done=typeof csDoneOpen==='function';
  if(!done&&typeof notify==='function')notify(cw.syncState==='synced'?'✓ Trening zsynchronizowany':'✓ Trening zapisany na urządzeniu');
  const wrap=document.getElementById('clive-player');
  if(wrap&&!done)wrap.hidden=true;
  if(!done)document.body.classList.remove('cw-playing');
  window._cliveSessionId=cw.sessionId;
  window._clientLiveScreen='progress';window._csProgressFull=true;
  if(cw.syncState==='synced')cwClearLocal();
  renderClientLive();
  // Ekran „Wysłano”: stan zapisu treningu i informacji dla trenera — bez udawania push/WhatsApp.
  if(done){if(typeof csHaptic==='function')csHaptic('finish');csDoneOpen(cw,notice);}
  return true;
}

function ppOpenDraft(){
  if(!window._clientAppMode && !(window.cpClientId&&document.getElementById('cp-drawer')&&document.getElementById('cp-drawer').classList.contains('open'))){
    if(typeof notify==='function')notify('Podgląd — klient robi zdjęcia w swojej apce');
    return;
  }
  const cid=window._clientAppMode?window._clientId:window.cpClientId;
  const c=(window.CL||[]).find(x=>x.id===cid)||(window.CL||[])[0]||{};
  window._ppDraft={front:'',side:'',back:'',weight:c.weight||'',note:'',open:true};
  if(window._clientAppMode)renderClientLive();
  else if(typeof setCPTab==='function')setCPTab('photos');
}
function ppCloseDraft(){
  window._ppDraft=null;
  if(window._clientAppMode)renderClientLive();
  else if(typeof setCPTab==='function')setCPTab('photos');
}
async function ppPick(view,input){
  const file=input&&input.files&&input.files[0];
  if(!file)return;
  try{
    const data=await compressImageFile(file);
    window._ppDraft=window._ppDraft||{front:'',side:'',back:'',weight:'',note:'',open:true};
    window._ppDraft[view]=data;
    window._ppDraft.open=true;
    if(window._clientAppMode)renderClientLive();
    else if(typeof setCPTab==='function')setCPTab('photos');
  }catch(e){
    if(typeof notify==='function')notify('Nie udało się wczytać zdjęcia');
  }
  if(input)input.value='';
}
async function ppSave(clientId){
  const draft=window._ppDraft||{};
  if(draft.saving)return false;
  const cid=clientId||window._clientId;
  if(!cid)return false;
  if(!draft.front&&!draft.side&&!draft.back){
    if(typeof notify==='function')notify('Dodaj przynajmniej jedno zdjęcie');
    return false;
  }
  const session=captureClientTenantSession();
  draft.saving=true;
  let entry;
  try{
  requireClientTenantSession(session);
  if(window._clientAppMode&&cid!==window._clientId)throw clientTenantError('client-photo-owner');
  draft.saveRecord=withTrainer({
    id:draft.saveRecord?.id||newId('pp'),
    clientId:cid,
    date:draft.saveRecord?.date||(typeof todayYmd==='function'?todayYmd():new Date().toISOString().slice(0,10)),
    weight:draft.weight||'',
    note:draft.note||'',
    photos:{front:draft.front||'',side:draft.side||'',back:draft.back||''},
    source:window._clientAppMode?'client':'trainer',
    createdAt:draft.saveRecord?.createdAt||new Date().toISOString()
  });
  entry=await clientConfirmWrite('progressPhotos',draft.saveRecord,session);
  if(!entry)throw clientTenantError('client-write-unconfirmed');
  requireClientTenantSession(session);
  if(window._ppDraft!==draft)return false;
  window.PROGRESS_PHOTOS=window.PROGRESS_PHOTOS||[];
  if(!window.PROGRESS_PHOTOS.some(p=>p.id===entry.id))window.PROGRESS_PHOTOS.push(entry);
  window._ppDraft=null;
  }catch(e){
    try{requireClientTenantSession(session);if(window._ppDraft===draft&&typeof notify==='function')notify(e.message==='client-write-conflict'?'Ten zestaw został już zapisany w innej wersji. Zachowaj zdjęcia i dodaj zmiany jako nowy zestaw.':'Nie udało się potwierdzić zapisu zdjęć. Zdjęcia pozostają w formularzu — spróbuj ponownie.');}catch(stale){}
    return false;
  }finally{draft.saving=false;}
  if(window._clientAppMode){
    pushClientMsg('Dodałem zdjęcia sylwetki ('+entry.date+').');
    if(typeof addNotification==='function'){
      const me=(window.CL||[]).find(x=>x.id===cid)||(window.CL||[])[0];
      addNotification('task','Nowe zdjęcia sylwetki',(me&&me.name)||'Klient','clients');
    }
    try{if(typeof renderDashPhotoFollowup==='function')renderDashPhotoFollowup();}catch(e){}
  }
  if(typeof notify==='function')notify('✓ Zdjęcia zapisane');
  if(window._clientAppMode){window._clientLiveScreen='progress';window._csProgressFull=true;renderClientLive();}
  else if(typeof setCPTab==='function')setCPTab('photos');
  return true;
}
function ppDelete(id){
  if(!id||!confirm('Usunąć ten zestaw zdjęć?'))return;
  window.PROGRESS_PHOTOS=(window.PROGRESS_PHOTOS||[]).filter(p=>p.id!==id);
  if(window._db){try{window._del(window._doc(window._db,'progressPhotos',id));}catch(e){}}
  if(typeof notify==='function')notify('Usunięto zestaw');
  if(window._clientAppMode)renderClientLive();
  else if(typeof setCPTab==='function')setCPTab('photos');
}
function ppSetCmp(side,id){
  window._ppCmp=window._ppCmp||{left:'',right:'',view:'front'};
  window._ppCmp[side]=id;
  if(window._clientAppMode)renderClientLive();
  else if(typeof setCPTab==='function')setCPTab('photos');
}
function ppCmpView(view){
  window._ppCmp=window._ppCmp||{left:'',right:'',view:'front'};
  window._ppCmp.view=view;
  if(window._clientAppMode)renderClientLive();
  else if(typeof setCPTab==='function')setCPTab('photos');
}
function ppLatestWeight(c){
  const entries=(window.METRIC_ENTRIES||[]).filter(e=>e.clientId===c.id&&e.groupId==='mg1'&&e.values&&e.values.m1!=null)
    .sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  if(entries[0])return entries[0].values.m1;
  return c.weight||'—';
}

function ppSlotHTML(view,label,src,cid,live){
  const pick=live?`onchange="ppPick('${view}',this)"`:'';
  return `<label style="display:block;cursor:pointer;">
    <input type="file" accept="image/*" capture="environment" style="display:none;" ${pick}>
    <div style="border:1px dashed rgba(255,255,255,.15);border-radius:12px;overflow:hidden;background:rgba(255,255,255,.04);min-height:110px;display:flex;flex-direction:column;">
      ${src?`<img src="${src}" alt="${label}" style="width:100%;height:120px;object-fit:cover;display:block;">`
        :`<div style="height:120px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;color:rgba(255,255,255,.4);font-size:11px;"><span style="font-size:22px;">📷</span>${label}</div>`}
      <div style="padding:6px;text-align:center;font-size:10px;color:rgba(255,255,255,.5);">${src?'Zmień':'Zrób / wgraj'} · ${label}</div>
    </div>
  </label>`;
}

function ppBlockHTML(c,opts){
  opts=opts||{};
  const live=!!opts.live;
  const accent=opts.accent||'#c62828';
  const cid=c.id;
  if(!ppFeatureOn(c))return '';
  const list=ppListFor(cid);
  const draft=window._ppDraft;
  const views=[{id:'front',l:'Przód'},{id:'side',l:'Bok'},{id:'back',l:'Tył'}];
  let cmp=window._ppCmp;
  if(!cmp||!cmp.left||!cmp.right){
    cmp={left:(list[0]&&list[0].id)||'',right:(list[list.length-1]&&list[list.length-1].id)||'',view:(cmp&&cmp.view)||'front'};
    window._ppCmp=cmp;
  }
  const left=list.find(p=>p.id===cmp.left)||list[0];
  const right=list.find(p=>p.id===cmp.right)||list[list.length-1];
  const view=cmp.view||'front';
  const draftBox=draft&&draft.open?`<div style="background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);border-radius:16px;padding:14px;margin-bottom:14px;">
    <div style="font-size:13px;font-weight:700;margin-bottom:10px;">Nowy zestaw</div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:10px;">
      ${views.map(v=>ppSlotHTML(v.id,v.l,draft[v.id],cid,live)).join('')}
    </div>
    <input type="number" inputmode="decimal" class="form-input" placeholder="Waga (kg, opcjonalnie)" value="${escHtml(draft.weight||'')}" oninput="window._ppDraft.weight=this.value" style="margin-bottom:8px;font-size:16px;">
    <input type="text" class="form-input" placeholder="Notatka (opcjonalnie)" value="${escHtml(draft.note||'')}" oninput="window._ppDraft.note=this.value" style="margin-bottom:10px;font-size:14px;">
    <div style="display:flex;gap:8px;">
      <button type="button" class="btn btn-ghost" style="flex:1;" onclick="ppCloseDraft()">Anuluj</button>
      <button type="button" class="btn btn-primary" style="flex:1;" onclick="ppSave('${escHtml(cid)}')">Zapisz</button>
    </div>
  </div>`:'';
  const compare=list.length>=2&&left&&right?`<div style="background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);border-radius:16px;padding:14px;margin-bottom:14px;">
    <div style="font-size:13px;font-weight:700;margin-bottom:8px;">Porównanie</div>
    <div style="display:flex;gap:8px;margin-bottom:8px;">
      <select class="form-select" onchange="ppSetCmp('left',this.value)">${list.map(p=>`<option value="${escHtml(p.id)}" ${p.id===left.id?'selected':''}>${escHtml(p.date)}</option>`).join('')}</select>
      <select class="form-select" onchange="ppSetCmp('right',this.value)">${list.map(p=>`<option value="${escHtml(p.id)}" ${p.id===right.id?'selected':''}>${escHtml(p.date)}</option>`).join('')}</select>
    </div>
    <div style="display:flex;gap:6px;margin-bottom:10px;">${views.map(v=>`<button type="button" class="btn ${view===v.id?'btn-primary':'btn-ghost'} btn-sm" onclick="ppCmpView('${v.id}')">${v.l}</button>`).join('')}</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
      <div><div style="font-size:10px;color:var(--cap-muted);margin-bottom:4px;">${escHtml(left.date)}${left.weight?' · '+escHtml(String(left.weight))+' kg':''}</div>${left.photos&&left.photos[view]?`<img src="${left.photos[view]}" style="width:100%;border-radius:10px;object-fit:cover;aspect-ratio:3/4;">`:'<div style="aspect-ratio:3/4;border-radius:10px;background:rgba(255,255,255,.04);display:flex;align-items:center;justify-content:center;font-size:11px;color:rgba(255,255,255,.35);">Brak</div>'}</div>
      <div><div style="font-size:10px;color:var(--cap-muted);margin-bottom:4px;">${escHtml(right.date)}${right.weight?' · '+escHtml(String(right.weight))+' kg':''}</div>${right.photos&&right.photos[view]?`<img src="${right.photos[view]}" style="width:100%;border-radius:10px;object-fit:cover;aspect-ratio:3/4;">`:'<div style="aspect-ratio:3/4;border-radius:10px;background:rgba(255,255,255,.04);display:flex;align-items:center;justify-content:center;font-size:11px;color:rgba(255,255,255,.35);">Brak</div>'}</div>
    </div>
  </div>`:'';
  const history=list.length?list.slice().reverse().map(p=>`<div style="background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:10px;margin-bottom:8px;">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
      <div style="font-size:12px;font-weight:700;">${escHtml(p.date)}${p.weight?' · '+escHtml(String(p.weight))+' kg':''}</div>
      <button type="button" class="btn btn-ghost btn-sm" ${live?`data-act="photo-delete" data-photo-id="${escHtml(p.id)}"`:''}>Usuń</button>
    </div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">
      ${views.map(v=>p.photos&&p.photos[v.id]?`<img src="${p.photos[v.id]}" style="width:100%;height:88px;object-fit:cover;border-radius:8px;">`:`<div style="height:88px;border-radius:8px;background:rgba(255,255,255,.04);"></div>`).join('')}
    </div>
    ${p.note?`<div style="font-size:11px;color:var(--cap-muted);margin-top:6px;">${escHtml(p.note)}</div>`:''}
  </div>`).join(''):`<div style="text-align:center;padding:18px;color:var(--cap-muted);font-size:12px;line-height:1.6;">Zrób zestaw przód / bok / tył — potem porównasz z kolejnym miesiącem.</div>`;
  return `<div style="margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;">
      <div style="font-size:13px;font-weight:700;">Zdjęcia sylwetki</div>
      ${draft&&draft.open?'':`<button type="button" class="btn btn-primary btn-sm" onclick="${live?'ppOpenDraft()':'notify(\'Podgląd — klient robi zdjęcia w swojej apce\')'}">+ Dodaj</button>`}
    </div>
    ${draftBox}${compare}${history}`;
}
window.ppBlockHTML=ppBlockHTML;
