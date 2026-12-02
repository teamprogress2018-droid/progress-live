/* Progress Live — wspólny mechanizm gestów Swipe (przesuwanie palcem w lewo / w prawo).
 *
 * plSwipe(el, {onSwipe, onMove, onCancel, canGo, ignore, scrollEl, min})
 *   onSwipe(dir)  dir = 'next' (palec w lewo) | 'prev' (palec w prawo)
 *   onMove(dx,dir) podgląd w trakcie (np. podpis „Następne: …”); onCancel() — gest przerwany
 *   canGo(dir)    false = brak akcji w tym kierunku (np. pierwsze ćwiczenie)
 *   ignore        dodatkowe selektory, od których gest NIE startuje (pola, suwaki, wykresy…)
 *   scrollEl      element przewijany w poziomie — swipe działa dopiero, gdy dojedzie do krawędzi
 *
 * Zasady bezpieczeństwa (jedno miejsce dla całej aplikacji):
 *  - gest startuje tylko jednym palcem, nie przy krawędzi ekranu (systemowe „wstecz” iOS / Android),
 *    nie z pól tekstowych, suwaków, filmów, wykresów i elementów z [data-swipe-ignore];
 *  - kierunek blokuje się po kilku pikselach: ruch pionowy = zwykłe przewijanie, poziomy = gest;
 *  - akcja dopiero po przesunięciu o ≥ 72 px (lub ≥ 22% szerokości) albo szybkim machnięciu ≥ 48 px;
 *  - po poziomym geście kolejne „kliknięcie” jest połykane — swipe zaczęty na przycisku go nie naciśnie;
 *  - gest sam niczego nie zapisuje ani nie usuwa: wywołuje tylko nawigację (te same funkcje co przyciski).
 * Animacje respektują „ogranicz ruch” (prefers-reduced-motion). Bez zależności; touchstart pasywny, touchmove
 * blokuje przeglądarkę (preventDefault) dopiero po rozpoznaniu poziomego gestu — pionowe przewijanie bez opóźnień. */
(function(){
  'use strict';
  const EDGE=24;          // px od krawędzi ekranu zarezerwowane dla systemowego gestu cofania
  const LOCK_V=10,LOCK_H=14;
  const BASE_IGNORE='input,textarea,select,[contenteditable="true"],video,iframe,canvas,[data-swipe-ignore],.no-swipe';

  function reducedMotion(){try{return !!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);}catch(e){return false;}}
  function plHaptic(ms){try{if(navigator.vibrate)navigator.vibrate(ms||8);}catch(e){}}

  // Połknij jedno kliknięcie zaraz po poziomym geście (swipe zaczęty na przycisku nie może go nacisnąć).
  // Tylko kliknięcie wewnątrz elementu z gestem (panel, który właśnie się otworzył obok, działa normalnie).
  function swallowNextClick(el){
    const until=Date.now()+200;
    const h=e=>{window.removeEventListener('click',h,true);if(Date.now()<=until&&el.contains(e.target)){e.stopPropagation();e.preventDefault();}};
    window.addEventListener('click',h,true);
    setTimeout(()=>window.removeEventListener("click",h,true),210);
  }

  function atEdge(sc,dir){
    if(!sc)return true;
    const max=sc.scrollWidth-sc.clientWidth;
    if(max<=2)return true;
    return dir==='next'?sc.scrollLeft>=max-2:sc.scrollLeft<=2;
  }

  function hScrollParent(node,stop){
    for(let n=node&&node.nodeType===1?node:node&&node.parentElement;n&&n!==stop&&n!==document.body;n=n.parentElement){
      if(n.scrollWidth>n.clientWidth+2){const ox=getComputedStyle(n).overflowX;if(ox==='auto'||ox==='scroll')return n;}
    }
    return null;
  }
  function plSwipe(el,o){
    if(!el)return null;
    if(el._plSwipe){el._plSwipe.o=o;return el._plSwipe;}
    const ctl={o,st:null};
    el._plSwipe=ctl;
    const ign=()=>BASE_IGNORE+(ctl.o.ignore?','+ctl.o.ignore:'');
    el.addEventListener('touchstart',e=>{
      ctl.st=null;
      if(e.touches.length!==1)return;
      const t=e.touches[0];
      const vw=window.innerWidth||document.documentElement.clientWidth||0;
      if(t.clientX<EDGE||t.clientX>vw-EDGE)return;
      const tg=e.target;
      if(tg&&tg.closest&&tg.closest(ign()))return;
      const a=document.activeElement;
      if(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))return;
      let sc=typeof ctl.o.scrollEl==='function'?ctl.o.scrollEl():ctl.o.scrollEl;
      // Element przewijany w poziomie pod palcem (pasek zakładek, tabela, wykres) ma pierwszeństwo.
      if(!sc)sc=hScrollParent(tg,el);
      ctl.st={x:t.clientX,y:t.clientY,t:Date.now(),lock:null,dx:0,sc,sl:null};
      if(ctl.st.sc)ctl.st.sl=ctl.st.sc.scrollLeft;
    },{passive:true});
    el.addEventListener('touchmove',e=>{
      const s=ctl.st;if(!s)return;
      if(e.touches.length!==1){cancel();return;}
      const dx=e.touches[0].clientX-s.x,dy=e.touches[0].clientY-s.y;
      if(!s.lock){
        if(Math.abs(dy)>LOCK_V&&Math.abs(dy)>=Math.abs(dx))s.lock='v';
        else if(Math.abs(dx)>LOCK_H&&Math.abs(dx)>Math.abs(dy)*1.6)s.lock='h';
      }
      if(s.lock==='v'){cancel();return;}
      if(s.lock!=='h')return;
      const dir=dx<0?'next':'prev';
      // Przewijany pasek (np. tydzień w kalendarzu na telefonie): najpierw przewija się on sam.
      if(s.sc&&(!atEdge(s.sc,dir)||s.sc.scrollLeft!==s.sl)){s.lock='scroll';return;}
      s.dx=dx;
      // Nasz gest: przeglądarka nie przewija w bok i nie robi „wstecz” (overscroll). Pionowe przewijanie nietknięte.
      if(e.cancelable)e.preventDefault();
      if(ctl.o.onMove)try{ctl.o.onMove(dx,dir,!ctl.o.canGo||ctl.o.canGo(dir));}catch(err){}
    },{passive:false});
    function cancel(){const had=ctl.st&&ctl.st.lock==='h';ctl.st=null;if(had&&ctl.o.onCancel)try{ctl.o.onCancel();}catch(e){}}
    el.addEventListener('touchend',()=>{
      const s=ctl.st;ctl.st=null;
      if(!s||s.lock!=='h'){return;}
      swallowNextClick(el);
      const dt=Math.max(1,Date.now()-s.t);
      const w=el.clientWidth||window.innerWidth||360;
      const min=ctl.o.min||Math.max(72,Math.min(140,w*0.22));
      const fling=Math.abs(s.dx)>=48&&Math.abs(s.dx)/dt>0.3;
      const dir=s.dx<0?'next':'prev';
      if(ctl.o.onCancel)try{ctl.o.onCancel();}catch(e){}
      if(Math.abs(s.dx)<min&&!fling)return;
      if(ctl.o.canGo&&!ctl.o.canGo(dir))return;
      plHaptic(8);
      try{ctl.o.onSwipe(dir);}catch(err){if(window.console)console.warn('swipe',err);}
    },{passive:true});
    el.addEventListener('touchcancel',cancel,{passive:true});
    return ctl;
  }

  /** Krótkie wjechanie nowej treści z boku (≈ 220 ms); przy „ogranicz ruch” — nic. */
  function plSwipeAnimate(el,dir){
    if(!el||reducedMotion())return;
    el.classList.remove('pl-sw-next','pl-sw-prev');
    void el.offsetWidth;
    el.classList.add(dir==='next'?'pl-sw-next':'pl-sw-prev');
    setTimeout(()=>{try{el.classList.remove('pl-sw-next','pl-sw-prev');}catch(e){}},300);
  }
  /** Lekkie przesunięcie treści za palcem (opór 25%); null = powrót. */
  function plSwipeFollow(el,dx){
    if(!el||reducedMotion())return;
    if(dx==null){el.style.transform='';el.style.transition='transform .18s ease';return;}
    el.style.transition='none';
    el.style.transform='translate3d('+Math.round(Math.max(-60,Math.min(60,dx*0.25)))+'px,0,0)';
  }

  window.plSwipe=plSwipe;window.plSwipeAnimate=plSwipeAnimate;window.plSwipeFollow=plSwipeFollow;window.plHaptic=plHaptic;
  window.plSwipeReducedMotion=reducedMotion;
})();
