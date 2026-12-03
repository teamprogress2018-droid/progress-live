/* Progress Live — film techniki w małym okienku (Picture-in-Picture). Mobile Experience 3.0, krok 5.
 *
 * Dotyczy tylko WŁASNYCH plików wideo trenera (MP4 / WebM / MOV, także animacji MP4). Filmy z YouTube
 * i innych osadzeń mają tylko systemowy odtwarzacz — tam przycisku nie ma.
 *
 * Problem: film w ramce restartuje się po każdym „Zapisz serię” (ekran się przerysowuje).
 * Rozwiązanie: „Okienko” przenosi film do osobnego elementu <video> poza ekranem ćwiczenia (#cs-pip-host),
 * więc gra dalej w małym okienku nad polami, przez przerwę i przy przejściu do kolejnego ćwiczenia:
 *  - następne ćwiczenie ma własny plik → okienko przełącza się na jego film;
 *  - nie ma pliku → okienko się zamyka;
 *  - koniec / wyjście z treningu → okienko się zamyka.
 * Ramka na ekranie pokazuje wtedy „Film gra w małym okienku” + „Wróć do ramki”.
 * Android / komputer: requestPictureInPicture; iPhone (Safari 14+): webkitSetPresentationMode.
 */
(function(){
'use strict';
const PIP={exIdx:null,src:'',el:null,entering:false};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/** Adres pliku wideo, który da się pokazać w okienku (bez YouTube / Dysku / GIF-ów). */
function csPipSrc(ex){
  if(!ex)return '';
  const k=typeof csInlineVideoKind==='function'?csInlineVideoKind(ex):'';
  if(k==='file')return String(ex.video||'');
  if(k==='gif'&&/\.(mp4|webm|m4v|mov)(\?|#|$)/i.test(String(ex.gif||'')))return String(ex.gif);
  return '';
}
function csPipSupported(){
  try{
    if(document.pictureInPictureEnabled===true&&typeof HTMLVideoElement!=='undefined'&&HTMLVideoElement.prototype.requestPictureInPicture)return true;
    const v=document.createElement('video');
    return typeof v.webkitSupportsPresentationMode==='function'&&v.webkitSupportsPresentationMode('picture-in-picture');
  }catch(e){return false;}
}
function csPipActive(){return PIP.el!=null&&PIP.exIdx!=null;}
function csPipActiveFor(idx){return csPipActive()&&PIP.exIdx===idx;}
function inPip(v){
  if(!v)return false;
  if(document.pictureInPictureElement===v)return true;
  return v.webkitPresentationMode==='picture-in-picture';
}
function metaTitle(ex){
  try{if('mediaSession' in navigator&&typeof MediaMetadata!=='undefined')navigator.mediaSession.metadata=new MediaMetadata({title:ex&&ex.name||'Technika',artist:'Progress — film techniki'});}catch(e){}
}
function hostVideo(){
  let v=document.getElementById('cs-pip-host');
  if(v)return v;
  v=document.createElement('video');
  v.id='cs-pip-host';v.setAttribute('playsinline','');v.playsInline=true;v.loop=true;v.preload='auto';
  v.setAttribute('aria-hidden','true');v.tabIndex=-1;
  // Poza ekranem, ale nie display:none (iPhone i Chrome muszą mieć „prawdziwy” odtwarzacz).
  v.style.cssText='position:fixed;right:0;bottom:0;width:2px;height:2px;opacity:0.01;pointer-events:none;z-index:-1';
  v.addEventListener('leavepictureinpicture',()=>end('left'));
  v.addEventListener('webkitpresentationmodechanged',()=>{if(v.webkitPresentationMode==='inline'&&!PIP.entering)end('left');});
  document.body.appendChild(v);
  return v;
}
function waitMeta(v,ms){
  if(v.readyState>=1)return Promise.resolve();
  return new Promise(res=>{let t;const done=()=>{clearTimeout(t);v.removeEventListener('loadedmetadata',done);res();};
    v.addEventListener('loadedmetadata',done);t=setTimeout(done,ms);});
}
function toast(m){if(typeof notify==='function')notify(m);}

/** „Okienko” — dotknięcie przycisku w ramce filmu. */
async function csVideoPip(){
  const cw=window._cw;if(!cw)return false;
  const ex=cw.exercises&&cw.exercises[cw.exIdx];const src=csPipSrc(ex);
  if(!src||!csPipSupported()){if(typeof cwOpenSheet==='function')cwOpenSheet('tech');return false;}
  if(csPipActiveFor(cw.exIdx)){await csPipExit();return false;}
  const inline=document.querySelector('#clive-player-inner video[data-cs-inline-player]');
  const startAt=inline&&!isNaN(inline.currentTime)?inline.currentTime:0;
  const v=hostVideo();
  PIP.entering=true;
  try{
    if(v.getAttribute('src')!==src){v.src=src;}
    try{v.currentTime=startAt;}catch(e){}
    // play() w tym samym dotknięciu — iPhone pozwala wtedy na dźwięk i okienko.
    const p=v.play();if(p&&p.catch)p.catch(()=>{});
    await waitMeta(v,4000);
    if(v.requestPictureInPicture&&document.pictureInPictureEnabled)await v.requestPictureInPicture();
    else if(typeof v.webkitSetPresentationMode==='function')v.webkitSetPresentationMode('picture-in-picture');
    else throw new Error('no-pip');
    PIP.el=v;PIP.exIdx=cw.exIdx;PIP.src=src;
    metaTitle(ex);
    if(inline){try{inline.pause();}catch(e){}}
    cw.inlineVid=null;
    if(typeof cwRender==='function')cwRender();
    return true;
  }catch(e){
    try{v.pause();}catch(_){}
    PIP.el=null;PIP.exIdx=null;
    toast('Ten telefon nie pozwolił otworzyć małego okienka. Film gra w ramce.');
    if(typeof csPlayInline==='function')csPlayInline();
    return false;
  }finally{PIP.entering=false;}
}
async function csPipExit(){
  const v=PIP.el;if(!v){return;}
  try{
    if(document.pictureInPictureElement===v&&document.exitPictureInPicture)await document.exitPictureInPicture();
    else if(typeof v.webkitSetPresentationMode==='function'&&v.webkitPresentationMode==='picture-in-picture')v.webkitSetPresentationMode('inline');
  }catch(e){}
  end('exit');
}
/** Koniec okienka (zamknięte przez użytkownika, przez aplikację albo przez system). */
function end(){
  const v=PIP.el;const had=PIP.exIdx!=null;
  PIP.el=null;PIP.exIdx=null;PIP.src='';
  if(v){try{v.pause();}catch(e){}}
  const cw=window._cw;
  if(had&&cw&&cw.phase==='exercise'&&typeof cwRender==='function'){
    // Film wraca do ramki tylko po świadomym „Wróć do ramki”; zamknięcie krzyżykiem zostawia zwykły podgląd.
    cwRender();
  }
}
/** Po każdym przerysowaniu treningu (cwRender): okienko idzie za bieżącym ćwiczeniem albo się zamyka. */
function csPipSync(){
  if(!csPipActive())return;
  const cw=window._cw;
  if(!cw||!cw.active||cw.phase==='finish'||cw.phase==='done'||cw.phase==='overview'){csPipExit();return;}
  if(cw.exIdx===PIP.exIdx)return;
  const ex=cw.exercises&&cw.exercises[cw.exIdx];const src=csPipSrc(ex);
  if(!src){csPipExit();return;}
  const v=PIP.el;
  PIP.exIdx=cw.exIdx;
  if(src!==PIP.src){PIP.src=src;v.src=src;try{v.currentTime=0;}catch(e){}const p=v.play();if(p&&p.catch)p.catch(()=>{});}
  metaTitle(ex);
}
/** Przyciski w ramce filmu (wołane z cwSimpleExerciseHTML). */
function csPipBtnHTML(ex){
  if(!csPipSrc(ex)||!csPipSupported())return '';
  return `<button type="button" class="cs-a-pip" data-cs-pip aria-label="Film w małym okienku — gra dalej podczas zapisywania serii" onclick="csVideoPip()"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><rect x="12" y="11" width="7" height="6" rx="1" fill="currentColor" stroke="none"/></svg></button>`;
}
function csPipNoteHTML(ex){
  return `<div class="cs-a-pipnote" data-cs-pip-note role="status"><span>Film gra w małym okienku${ex&&ex.name?' · '+esc(ex.name):''}</span>
    <button type="button" class="cs-a-pipback" data-cs-pip-back onclick="csPipBack()">Wróć do ramki</button></div>`;
}
/** „Wróć do ramki”: zamyka okienko i odtwarza film w ramce od tego samego miejsca. */
async function csPipBack(){
  const v=PIP.el;const at=v&&!isNaN(v.currentTime)?v.currentTime:0;
  await csPipExit();
  if(typeof csPlayInline==='function'){csPlayInline();
    const iv=document.querySelector('#clive-player-inner video[data-cs-inline-player]');
    if(iv){const seek=()=>{try{iv.currentTime=at;}catch(e){}};if(iv.readyState>=1)seek();else iv.addEventListener('loadedmetadata',seek,{once:true});}}
}

Object.assign(window,{csPipSrc,csPipSupported,csPipActive,csPipActiveFor,csVideoPip,csPipExit,csPipSync,csPipBtnHTML,csPipNoteHTML,csPipBack,_csPipState:PIP,_csPipInPip:inPip});
})();
