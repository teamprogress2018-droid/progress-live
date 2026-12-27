/* Motyw w aplikacji klienta: przełącznik słońce / księżyc w nagłówku (tylko zalogowany klient, nie podgląd trenera).
 * Wybór klienta zapisuje się w telefonie per konto (localStorage pl_client_theme_v1:<clientId>). Bez zapisanego wyboru
 * nic się nie zmienia: obowiązuje motyw z applyBrandTheme (ustawienie trenera / domyślny jasny). applyBrandTheme jest
 * owinięty, więc każde ponowne zastosowanie marki zostawia wybór klienta; po wylogowaniu (bez client-app-mode) wraca
 * zwykły motyw. Ciemny motyw klienta: czarne tło, grafitowe karty (tokeny w ostatnim bloku client-simple.css). */
(function(){
  'use strict';
  const KEY='pl_client_theme_v1:';
  const live=()=>!!window._clientAppMode&&document.body.classList.contains('client-app-mode')&&!document.body.classList.contains('client-preview-mode');
  function csThemeChoice(){
    const cid=window._clientId;if(!cid)return '';
    try{const v=localStorage.getItem(KEY+cid);return v==='dark'||v==='light'?v:'';}catch(e){return '';}
  }
  function csThemeCurrent(){return document.documentElement.getAttribute('data-theme')==='light'?'light':'dark';}
  function setMode(mode){
    const root=document.documentElement;
    root.setAttribute('data-theme',mode);root.style.colorScheme=mode;
    const rgb=getComputedStyle(root).getPropertyValue('--accent-rgb').trim()||'198,40,40';
    root.style.setProperty('--adim','rgba('+rgb+','+(mode==='light'?'0.10':'0.14')+')');
    const meta=document.querySelector('meta[name="theme-color"]');
    if(meta)meta.setAttribute('content',mode==='light'?'#f4f5f7':'#0b0b0c');
    csThemeSync();
  }
  function csThemeApply(){const m=csThemeChoice();if(m&&live())setMode(m);else csThemeSync();}
  function csThemeSet(mode){
    if(mode!=='dark'&&mode!=='light')return;
    const cid=window._clientId;
    try{if(cid)localStorage.setItem(KEY+cid,mode);}catch(e){}
    setMode(mode);
  }
  function csThemeToggle(){csThemeSet(csThemeCurrent()==='dark'?'light':'dark');}
  function csThemeSync(){
    const b=document.getElementById('clive-theme');if(!b)return;
    const dark=csThemeCurrent()==='dark';
    b.setAttribute('aria-pressed',dark?'true':'false');
    b.classList.toggle('is-dark',dark);
  }
  function csThemeEnsure(){
    const box=document.getElementById('clive-top-actions');
    if(!box||!live()){const old=document.getElementById('clive-theme');if(old&&!live())old.remove();return;}
    if(!document.getElementById('clive-theme')){
      const ico=n=>typeof csIcon==='function'?csIcon(n,18):'';
      box.insertAdjacentHTML('afterbegin',`<button type="button" class="cs-theme-btn" id="clive-theme" aria-label="Tryb ciemny" aria-pressed="false" onclick="csThemeToggle()"><span class="cs-theme-o is-sun">${ico('sun')}</span><span class="cs-theme-o is-moon">${ico('moon')}</span></button>`);
    }
    csThemeApply();
  }
  /* Trening w wyglądzie Prostym jest ciemny od kroków przewodnika po serie i przerwy (Piotr 27.12), żeby ekran nie przeskakiwał
   * z czarnego na biały. Nic nie zapisujemy: po wyjściu z treningu wraca poprzedni motyw. Klient, który sam wybrał jasny, ma jasny. */
  let beforeWorkout='';
  const inWorkout=()=>live()&&document.body.classList.contains('cw-playing')&&csThemeChoice()!=='light'&&typeof cgsOn==='function'&&!!cgsOn();
  function csThemeWorkout(){
    try{
      if(inWorkout()){if(csThemeCurrent()!=='dark'){beforeWorkout='light';setMode('dark');}}
      else if(beforeWorkout){const m=csThemeChoice()||beforeWorkout;beforeWorkout='';setMode(m);}
    }catch(e){}
  }
  new MutationObserver(csThemeWorkout).observe(document.body,{attributes:true,attributeFilter:['class']});
  const origBrand=window.applyBrandTheme;
  if(typeof origBrand==='function'&&!origBrand._csTheme){
    const wrapped=function(){const r=origBrand.apply(this,arguments);const m=csThemeChoice();if(m&&live())setMode(m);csThemeWorkout();return r;};
    wrapped._csTheme=true;window.applyBrandTheme=wrapped;
  }
  const origAcct=window.csAccountMenuEnsure;
  if(typeof origAcct==='function'&&!origAcct._csTheme){
    const w=function(){const r=origAcct.apply(this,arguments);csThemeEnsure();return r;};
    w._csTheme=true;window.csAccountMenuEnsure=w;
  }
  Object.assign(window,{csThemeChoice,csThemeSet,csThemeToggle,csThemeApply,csThemeEnsure});
})();
