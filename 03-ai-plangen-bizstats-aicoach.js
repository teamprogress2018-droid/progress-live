// ════════════════════════════════════════
// AI PLAN GENERATOR
// ════════════════════════════════════════
var aplGenerating=false;
var aplLastPlan=null;

// ── Lokalne obliczanie progresji na kolejne tygodnie (bez dodatkowych zapytań do AI) ──
function aplIsHypertrophyGoal(goal){
  return /masa|hipertrof|mi[eę][sś]|sylwet|kształt|budow/.test(String(goal||'').toLowerCase());
}
window.aplIsHypertrophyGoal=aplIsHypertrophyGoal;

function aplHypertrophyPhaseMods(phase){
  const p=String(phase||'').toLowerCase();
  if(/deload/.test(p))return{rir:3.5,rirLabel:'3–4',rpe:6.5,vol:0.55,kgMul:0.9};
  if(/pik|piku/.test(p))return{rir:0.5,rirLabel:'0–1',rpe:9.5,vol:1.15,kgMul:1.04};
  if(/akumulacja ii|hipertrofia ii/.test(p))return{rir:1.5,rirLabel:'1–2',rpe:8.5,vol:1.1,kgMul:1.03};
  if(/akumulacja i|hipertrofia i|adaptacja/.test(p))return{rir:2.5,rirLabel:'2–3',rpe:7.5,vol:1,kgMul:1};
  return null;
}
window.aplHypertrophyPhaseMods=aplHypertrophyPhaseMods;

function aplHypertrophyPhases(weeksNum,weekKeys){
  const keys=(weekKeys&&weekKeys.length)?weekKeys.slice():['w1','w2','w3','w4','w5','w6','w7','w8'].slice(0,weeksNum||8);
  const n=keys.length;
  const label=i=>{
    const t=i+1;
    if(t===n)return 'Deload';
    if(n<=4)return t<=2?'Akumulacja I':'Akumulacja II';
    if(n<=6){
      if(t<=2)return 'Akumulacja I';
      if(t<=4)return 'Akumulacja II';
      return 'Pik objętości';
    }
    if(t<=3)return 'Akumulacja I';
    if(n>=12){
      if(t<=8)return 'Akumulacja II';
      if(t<=10)return 'Pik objętości';
      return 'Deload';
    }
    if(t<=6)return 'Akumulacja II';
    return 'Pik objętości';
  };
  const o={};
  keys.forEach((k,i)=>{o[k]=label(i);});
  return o;
}
window.aplHypertrophyPhases=aplHypertrophyPhases;

function aplDefaultHypertrophySchema(weeksNum,weekKeys){
  const keys=(weekKeys&&weekKeys.length)?weekKeys.slice():['w1','w2','w3','w4','w5','w6','w7','w8'].slice(0,weeksNum||8);
  const phases=aplHypertrophyPhases(keys.length,keys);
  return keys.map((k,i)=>{
    const ph=phases[k];
    const m=aplHypertrophyPhaseMods(ph)||{};
    return{
      week:i+1,
      phase:ph,
      rir:m.rirLabel||'',
      reps:/deload/i.test(ph)?'8–12':/pik/i.test(ph)?'6–10':'8–12 (izolacje 10–15)',
      volume:m.vol==null?'100%':(Math.round(m.vol*100)+'%'),
      notes:/deload/i.test(ph)?'Objętość −40–50%, RIR 3–4 — superkompensacja':/pik/i.test(ph)?'Kluczowe serie RIR 0–1':/akumulacja ii/i.test(ph)?'Drop-set / rest-pause na izolacjach': 'Baza objętości, zapas RIR 2–3'
    };
  });
}
window.aplDefaultHypertrophySchema=aplDefaultHypertrophySchema;

/** Przesuwa zakres powtórzeń o delta (np. "8-12", -2 → "6-10"). Czas, AMRAP i opisy zostają bez zmian. */
function aplShiftReps(reps,delta,minLo,setLo){
  const s=String(reps==null?'':reps).trim();
  const m=/^(\d+)\s*[-–]\s*(\d+)$/.exec(s);
  const one=/^(\d+)$/.exec(s);
  if(!m&&!one)return s;
  let lo=m?+m[1]:+one[1],hi=m?+m[2]:+one[1];
  const floor=Math.max(1,minLo||1);
  if(setLo!=null&&m){lo=Math.min(hi-1,Math.max(lo,setLo));return lo+'-'+hi;}
  if(!delta)return s;
  lo=lo+delta;hi=hi+delta;
  if(lo<floor){const span=hi-lo;lo=floor;hi=Math.max(lo+(m?Math.min(span,2):0),hi);}
  return m?lo+'-'+hi:String(lo);
}
window.aplShiftReps=aplShiftReps;
/**
 * Górna granica powtórzeń w progresji (zasada trenera): maszyny, wyciągi, suwnice i Smith — maks. 15,
 * wolne ciężary (hantle, sztanga, kettlebell) — maks. 12. Ćwiczenia z masą ciała / na czas bez limitu (null).
 */
function aplRepCap(ex){
  const n=(String(ex&&ex.name||'')+' '+String(ex&&(ex.equipment||ex.eq)||'')).toLowerCase();
  if(/maszyn|wyci[aą]g|link[aęi]|lin[aąy]\b|cable|suwnic|smith|butterfly|pec ?deck|machine|hack|face ?pull|wioślarz|ergometr/.test(n))return 15;
  if(/hantl|hantel|sztang|kettl|odważnik|odwaznik|gryf|dumbbell|barbell|landmine|martwy ci|rumuńsk|rumunsk|przysiad bułgar|przysiad goblet|goblet/.test(n))return 12;
  return null;
}
/** Przycina zakres do limitu: „11–13” przy limicie 12 → „11–12”, „13–15” → „12”. */
function aplCapReps(reps,cap){
  if(!cap)return reps;
  const s=String(reps==null?'':reps).trim();
  const m=/^(\d+)\s*[-–]\s*(\d+)$/.exec(s),one=/^(\d+)$/.exec(s);
  if(m){
    const lo=+m[1],hi=+m[2];
    if(hi<=cap)return s;
    const nlo=Math.min(lo,cap);
    return nlo>=cap?String(cap):nlo+'-'+cap;
  }
  if(one&&+one[1]>cap)return String(cap);
  return s;
}
/** Zakres startowy powyżej limitu przesuwa w dół z tą samą szerokością (np. hantle 12–15 → 9–12). */
function aplCapStartReps(reps,cap){
  if(!cap)return reps;
  const s=String(reps==null?'':reps).trim();
  const m=/^(\d+)\s*[-–]\s*(\d+)$/.exec(s);
  if(!m)return aplCapReps(s,cap);
  const lo=+m[1],hi=+m[2];
  if(hi<=cap)return s;
  const span=hi-lo;
  return Math.max(1,cap-span)+'-'+cap;
}
window.aplRepCap=aplRepCap;
window.aplCapReps=aplCapReps;
window.aplCapStartReps=aplCapStartReps;
/** Zakresy startowe przy budowie masy: podobne w całym planie, różnica tylko tam, gdzie partia lubi inny bodziec.
 * Wielostawy 8–10, pozostałe 10–12, łydki / bok i tył barku / brzuch 12–15 (Helms P5: większość pracy w 6–12,
 * reszta wyżej). Czas, AMRAP i opisy zostają bez zmian. */
const APL_REP_START={compound:'8-10',other:'10-12',high:'12-15'};
const APL_REP_COMPOUND=['press_flat','press_incline','press_decline','vertical_push','vertical_pull','horizontal_pull','knee_bilateral','knee_unilateral','hip_hinge','hip_bridge'];
const APL_REP_HIGH=['calf','shoulder_abduction','scapular_rear_delt'];
function aplRepStartTier(ex){
  const key=typeof aplExercisePatternKey==='function'?aplExercisePatternKey(ex):'';
  const cat=typeof aplNormalizeMuscleCategory==='function'?aplNormalizeMuscleCategory(ex):'';
  if(APL_REP_HIGH.includes(key)||cat==='lydki'||cat==='core')return'high';
  if(APL_REP_COMPOUND.includes(key))return'compound';
  if(!key){
    // Bez klasyfikacji z biblioteki: rozpoznanie po nazwie.
    const n=String(ex.name||'').toLowerCase();
    if(/bokiem|odwrotn|tyl.*bark|tył.*bark|face ?pull|wspi[eę]ci/.test(n))return'high';
    if(/wyciskan|przysiad|martwy|wios[lł]|podci[aą]g|[sś]ci[aą]gani.*dr[aą][zż]|suwnic|wypychan|wykrok|hip thrust|pompk|dips/.test(n)&&!/francusk|wyprost|prostowan|na wyci[aą]gu pionowym.*triceps/.test(n))return'compound';
  }
  return'other';
}
function aplNormalizeStartReps(plan){
  let n=0;
  ((plan&&plan.days)||[]).forEach(d=>(d.exercises||[]).forEach(ex=>{
    if(!ex||!/^\d+(\s*[-–]\s*\d+)?$/.test(String(ex.reps||'').trim()))return;
    const next=aplCapStartReps(APL_REP_START[aplRepStartTier(ex)],aplRepCap(ex));
    if(String(ex.reps).replace('–','-').replace(/\s/g,'')!==next){ex.reps=next;n++;}
  }));
  return n;
}
window.aplNormalizeStartReps=aplNormalizeStartReps;
/** Zmiana powtórzeń w tygodniu i (0 = baza) wg metody progresji. Deload = baza. */
function aplWeekRepPlan(type,i,reps,isDeload){
  if(!i||isDeload)return{reps:null,kgMul:1};
  const s=String(reps||'');
  const m=/^(\d+)\s*[-–]\s*(\d+)$/.exec(s);
  if(type==='double'){
    if(!m)return{reps:null,kgMul:1};
    const lo=+m[1],hi=+m[2],span=Math.max(1,hi-lo);
    const cycle=Math.floor(i/span),step=i%span;
    return{setLo:lo+step,kgMul:1+0.025*cycle,cycle,waveMul:1};
  }
  let off=0;
  if(type==='wave')off=[2,0,-2][(i-1)%3];
  else if(type==='dup')off=[0,-1,-2][i%3];
  else if(type==='smolov')off=0;
  else if(type==='linear'){
    // Liniowa (wybór trenera): co tydzień +1 powtórzenie przy tym samym ciężarze, po 4 tygodniach
    // powrót do zakresu startowego z cięższym ciężarem — podwójna progresja jak u Helmsa (PR6).
    const up=i%4;
    return{delta:up,kgMul:Math.pow(1.025,Math.floor(i/4)),cycle:Math.floor(i/4),waveMul:1};
  }
  else{
    // Schodki: 4-tygodniowe fale (0, −1, −2, −3 powt.), każda kolejna fala z cięższym startem.
    off=-(i%4);
    return{delta:off,kgMul:(1-0.02*off)*(1+0.025*Math.floor(i/4)),cycle:Math.floor(i/4),waveMul:1-0.02*off};
  }
  return{delta:off,kgMul:1-0.02*off,cycle:0,waveMul:1-0.02*off};
}
window.aplWeekRepPlan=aplWeekRepPlan;
/**
 * Najmniejszy realny skok ciężaru dla ćwiczenia: hantle 1 kg (do 10 kg) / 2 kg, kettlebell 4 kg,
 * suwnica do nóg 2,5 / 5 kg (od 80 kg), sztanga i Smith 2,5 kg, wyciąg i maszyny 2,5 / 5 kg (od 80 kg).
 * Dzięki temu w planie nie ma „60 → 60,3 kg”, których nie da się ustawić na sprzęcie.
 */
function aplLoadStep(ex,kg){
  const n=(String(ex&&ex.name||'')+' '+String(ex&&(ex.equipment||ex.eq)||'')).toLowerCase();
  const k=parseFloat(kg)||0;
  if(/hantl|hantel|hantle|dumbbell/.test(n))return k<10?1:2;
  if(/kettl|odważnik|odwaznik/.test(n))return 4;
  if(/smith|sztang|gryf|landmine|t-bar|martwy ci|przysiad ze sztang|barbell/.test(n))return 2.5;
  if(/suwnic|leg press|wypychanie n|wyciskanie n[oó]g|hack/.test(n))return k>=80?5:2.5;
  if(/wyci[aą]g|link|lin[aąy]\b|cable|maszyn|butterfly|pec ?deck|machine/.test(n))return k>=80?5:2.5;
  return 2.5;
}
function aplRoundLoad(kg,step){
  const st=step>0?step:2.5;
  return Math.round(Math.round(kg/st)*st*100)/100;
}
window.aplLoadStep=aplLoadStep;
window.aplRoundLoad=aplRoundLoad;

/**
 * Naprawa zapisanych planów z ciężarami typu 60 → 60,3 → 60,6 kg (stara progresja z dryfem 0,5%/tydz.).
 * Tylko ćwiczenia z ciężarem spoza skoku sprzętu: w obrębie fali powtórzeń (rosnąca dolna granica)
 * ciężar zostaje jak w pierwszym tygodniu fali, nowa fala / deload — ciężar zaokrąglony do skoku.
 * Ręcznie wpisanych „równych” ciężarów nie rusza.
 */
function aplRepairPlanLoads(plan){
  const keys=(plan&&plan.weekKeys)||[];
  if(keys.length<2)return 0;
  const phases=plan.phases||{};
  let changed=0;
  (plan.days||[]).forEach(d=>(d.exercises||[]).forEach(ex=>{
    if(!ex)return;
    const nums=keys.map(k=>{const c=ex[k];const m=c&&String(c.kg==null?'':c.kg).match(/^([\d.]+)/);return m?parseFloat(m[1]):null;});
    const base=nums.find(n=>n!=null);
    if(base==null)return;
    const step=aplLoadStep(ex,base);
    // Ślad starej progresji: ciężar z ułamkiem innym niż ,0 / ,5 (np. 26,1 / 60,3). Ręczne 12 / 22,5 kg zostają.
    const offGrid=nums.some(n=>n!=null&&Math.abs(n*2-Math.round(n*2))>0.01);
    if(!offGrid)return;
    let waveKg=null,prevLo=null;
    keys.forEach((k,i)=>{
      const c=ex[k];if(!c||nums[i]==null)return;
      const suffix=String(c.kg).slice(String(c.kg).match(/^([\d.]+)/)[1].length);
      const lo=parseInt(String(c.r==null?'':c.r),10);
      const deload=/deload/i.test(String(phases[k]||''));
      let v;
      if(deload){v=Math.max(step,Math.round(Math.floor(nums[i]/step+1e-9)*step*100)/100);}
      else if(waveKg==null||!Number.isFinite(lo)||prevLo==null||lo<=prevLo){waveKg=i===0?nums[i]:Math.max(aplRoundLoad(nums[i],step),waveKg);v=waveKg;}
      else v=waveKg;
      if(!deload)prevLo=Number.isFinite(lo)?lo:prevLo;
      const nv=v+suffix;
      if(String(c.kg)!==nv){c.kg=nv;changed++;}
    });
    if(keys[0]&&ex[keys[0]]&&ex.kg!==ex[keys[0]].kg&&ex[keys[0]].kg)ex.kg=ex[keys[0]].kg;
  }));
  return changed;
}
/** Limit powtórzeń w zapisanym planie (maszyny 15, wolne ciężary 12) — tylko komórki powyżej limitu. */
function aplRepairPlanRepCaps(plan){
  const keys=(plan&&plan.weekKeys)||[];
  const phases=(plan&&plan.phases)||{};
  const isDel=k=>/deload/i.test(String(phases[k]||''));
  const range=/^(\d+)\s*[-–]\s*(\d+)$/;
  let changed=0;
  (plan&&plan.days||[]).forEach(d=>(d.exercises||[]).forEach(ex=>{
    if(!ex)return;
    const cap=aplRepCap(ex);if(!cap)return;
    const set=(obj,key,v)=>{if(String(v)!==String(obj[key])){obj[key]=v;changed++;}};
    const m=range.exec(String(ex.reps==null?'':ex.reps).trim());
    // Zakres startowy powyżej limitu: cały plan przesuwamy w dół o tyle samo (fale zostają), potem limit.
    const shift=m&&+m[2]>cap?cap-(+m[2]):0;
    if(ex.reps!=null)set(ex,'reps',aplCapStartReps(ex.reps,cap));
    keys.forEach((k,i)=>{
      const c=ex[k];if(!c||c.r==null)return;
      if(i===0||isDel(k)){set(c,'r',aplCapStartReps(c.r,cap));return;}
      set(c,'r',aplCapReps(shift?aplShiftReps(c.r,shift,1):c.r,cap));
    });
    // Plan zapisany wcześniejszą naprawą, w której fale zlały się w jedno „12”: odtwórz powtórzenia z progresji (ciężary bez zmian).
    const mid=keys.slice(1).filter(k=>!isDel(k)&&ex[k]);
    if(m&&mid.length>=4&&mid.every(k=>String(ex[k].r)===String(cap))&&typeof aplComputeProgression==='function'){
      const clone={name:ex.name,equipment:ex.equipment,sets:ex.sets,reps:ex.reps,rest:ex.rest,rpe:ex.rpe,rir:ex.rir,kg:ex.kg};
      try{
        aplComputeProgression(clone,keys,phases,plan.progression||plan.progressionType||'linear');
        keys.forEach(k=>{if(ex[k]&&clone[k]&&clone[k].r!=null)set(ex[k],'r',clone[k].r);});
      }catch(e){}
    }
  }));
  return changed;
}
window.aplRepairPlanRepCaps=aplRepairPlanRepCaps;
/** Po wczytaniu danych: popraw zapisane plany trenera i zapisz tylko te, które się zmieniły. */
function aplRepairSavedPlanLoads(){
  const fixed=[];
  (window.PL||[]).forEach(p=>{try{const a=aplRepairPlanLoads(p),b=aplRepairPlanRepCaps(p),c=aplRepairPlanSets(p);if(a||b||c)fixed.push(p);}catch(e){}});
  if(fixed.length&&typeof persistById==='function')fixed.forEach(p=>{try{persistById('plans',p);}catch(e){}});
  return fixed.length;
}
window.aplRepairPlanLoads=aplRepairPlanLoads;
window.aplRepairSavedPlanLoads=aplRepairSavedPlanLoads;

/**
 * Serie z tygodnia na tydzień bez skoków (zasada trenera + książki: Helms PR4 — objętość dokładamy stopniowo,
 * Bompa — w bloku objętość nie spada przed rozładowaniem). W obrębie bloku (od startu / od deloadu do następnego
 * deloadu) serie są stałe albo rosną najwyżej o 1 na tydzień i nigdy nie spadają; deload = mniej serii;
 * po deloadzie blok zaczyna się od serii startowych. Działa na gotowych komórkach tygodni (ex[wk].s).
 * Zwraca liczbę zmienionych komórek.
 */
function aplSmoothWeekSets(ex,weekKeys,phasesMap,opts){
  const keys=weekKeys||[];
  const isDel=k=>/deload|rozład/i.test(String((phasesMap||{})[k]||''));
  const num=v=>{const m=/^\s*(\d+)\s*$/.exec(String(v==null?'':v));return m?+m[1]:null;};
  const start=num(ex&&ex.sets);
  const cap=start!=null&&!(opts&&opts.noCap)?start+1:Infinity;
  let prev=null,changed=0;
  keys.forEach((k,i)=>{
    const c=ex&&ex[k];if(!c||typeof c!=='object')return;
    const v=num(c.s);
    if(v==null){prev=null;return;}
    if(isDel(k)){prev=null;return;}
    let n=v;
    if(prev==null){
      // Tydzień 1 = serie startowe ćwiczenia; po deloadzie blok zaczyna się od nowa.
      if(start!=null&&i===0)n=start;
    }else{
      if(n<prev)n=prev;
      if(n>prev+1)n=prev+1;
    }
    if(n>cap)n=Math.max(prev==null?n:prev,cap);
    if(n!==v){c.s=String(n);changed++;}
    prev=n;
  });
  return changed;
}
window.aplSmoothWeekSets=aplSmoothWeekSets;
/** Zapisane plany z generatora: serie skaczące w bloku (np. 3 → 5 → 6 → 5) wyrównane tą samą zasadą. Ręcznych planów nie rusza. */
function aplRepairPlanSets(plan){
  if(!plan||plan.source!=='ai')return 0;
  const keys=plan.weekKeys||[];
  if(keys.length<2)return 0;
  let changed=0;
  (plan.days||[]).forEach(d=>(d.exercises||[]).forEach(ex=>{
    if(!ex||typeof ex!=='object')return;
    // Stary plan: serie startowe = pierwszy tydzień (tak widzi je klient), limit +1 liczony od niego.
    const first=ex[keys[0]]&&/^\d+$/.test(String(ex[keys[0]].s||'').trim())?String(ex[keys[0]].s).trim():null;
    const probe=first?Object.assign({},ex,{sets:first}):ex;
    const n=aplSmoothWeekSets(probe,keys,plan.phases||{},{noCap:true});
    if(n){changed+=n;if(probe!==ex)keys.forEach(k=>{if(ex[k]&&probe[k])ex[k].s=probe[k].s;});}
  }));
  return changed;
}
window.aplRepairPlanSets=aplRepairPlanSets;

function aplComputeProgression(ex,weekKeys,phasesMap,progressionType){
  const repCap=aplRepCap(ex);
  if(repCap&&/^\d+(\s*[-–]\s*\d+)?$/.test(String(ex.reps==null?'':ex.reps).trim()))ex.reps=aplCapStartReps(ex.reps,repCap);
  const baseS=ex.sets,baseR=ex.reps,baseRest=ex.rest;
  const baseRpe=parseFloat(ex.rpe)||parseFloat(ex.rir)||7;
  let baseKgNum=null,kgSuffix='';
  if(ex.kg){
    const m=String(ex.kg).match(/^([\d.]+)/);
    if(m){baseKgNum=parseFloat(m[1]);kgSuffix=String(ex.kg).slice(m[1].length);}
  }
  const step=baseKgNum!=null?aplLoadStep(ex,baseKgNum):2.5;
  // Skok między falami: ok. 2,5% ciężaru, ale nigdy mniej niż najmniejszy skok sprzętu.
  const incr=baseKgNum!=null?Math.max(step,aplRoundLoad(baseKgNum*0.025,step)):0;
  let prevKg=baseKgNum;
  weekKeys.forEach((wk,i)=>{
    const hyp=aplHypertrophyPhaseMods(phasesMap[wk]);
    if(i===0){
      const rir0=hyp?hyp.rir: (parseFloat(ex.rir)<=4?parseFloat(ex.rir):'');
      ex[wk]={s:baseS,r:baseR,rest:baseRest,rpe:String(hyp?hyp.rpe:baseRpe),rir:rir0===''?'':String(rir0),kg:ex.kg||''};
      return;
    }
    const phase=(phasesMap[wk]||'').toLowerCase();
    const isDeload=phase.includes('deload');
    let s=baseS,r=baseR,rest=baseRest,rpe=baseRpe,kg=ex.kg||'',rir='';
    const rp=aplWeekRepPlan(progressionType,i,baseR,isDeload||/deload/.test(String(phasesMap[wk]||'').toLowerCase()));
    const repCyc=(rp.delta!=null||rp.setLo!=null)&&progressionType!=='smolov'&&/^\d+(\s*[-–]\s*\d+)?$/.test(String(baseR==null?'':baseR).trim());
    if(repCyc)r=aplCapReps(aplShiftReps(baseR,rp.delta||0,hyp?6:3,rp.setLo),repCap);
    if(hyp){
      rpe=hyp.rpe;
      rir=hyp.rir;
      s=String(Math.max(1,Math.round((parseInt(baseS)||3)*hyp.vol)));
      if(baseKgNum!=null){
        let v;
        if(repCyc){
          // Podwójna progresja: w obrębie fali ten sam ciężar (rosną powtórzenia), nowa fala = realny skok ciężaru.
          const mul=(rp.waveMul||1)*(/deload/i.test(phase)?hyp.kgMul:1);
          v=(mul===1?baseKgNum:aplRoundLoad(baseKgNum*mul,step))+(rp.cycle||0)*incr;
        }else{
          v=aplRoundLoad(baseKgNum*hyp.kgMul*(1+0.015*i),step);
          if(!/deload/i.test(phase)&&prevKg!=null&&v<prevKg)v=prevKg;
        }
        if(/deload/i.test(phase))v=Math.min(v,aplRoundLoad(baseKgNum*hyp.kgMul,step));
        else prevKg=v;
        kg=v+kgSuffix;
      }
      ex[wk]={s,r,rest,rpe:String(rpe),rir:String(rir),kg};
      return;
    }
    if(isDeload){
      rpe=Math.max(5,baseRpe-2);
      s=String(Math.max(1,Math.round((parseInt(baseS)||3)*0.6)));
      if(baseKgNum!=null)kg=(Math.round(baseKgNum*0.7*10)/10)+kgSuffix;
    }else{
      switch(progressionType){
        case 'linear':
          rpe=Math.min(9,baseRpe+Math.floor(i/2));
          if(baseKgNum!=null)kg=(Math.round((baseKgNum+step*i)*10)/10)+kgSuffix;
          break;
        case 'dup':
          rpe=Math.min(9,baseRpe+Math.floor(i/3));
          if(baseKgNum!=null)kg=(Math.round((baseKgNum+1.25*i)*10)/10)+kgSuffix;
          break;
        case 'wave':
          rpe=(i%2===0)?Math.min(8,baseRpe):Math.min(9,baseRpe+1);
          if(baseKgNum!=null)kg=(Math.round((baseKgNum+(i%2===0?0:2.5))*10)/10)+kgSuffix;
          break;
        case 'block':
          if(i<weekKeys.length*0.4){rpe=Math.min(7,baseRpe);}
          else if(i<weekKeys.length*0.8){rpe=Math.min(9,baseRpe+2);}
          else{rpe=Math.min(10,baseRpe+3);}
          if(baseKgNum!=null)kg=(Math.round((baseKgNum+2*i)*10)/10)+kgSuffix;
          break;
        case 'double':
          rpe=Math.min(9,baseRpe+Math.floor(i/2));
          if(baseKgNum!=null)kg=(Math.round((baseKgNum+2*Math.floor(i/2))*10)/10)+kgSuffix;
          break;
        default:
          rpe=Math.min(9,baseRpe+Math.floor(i/2));
          if(baseKgNum!=null)kg=(Math.round((baseKgNum+2.5*i)*10)/10)+kgSuffix;
      }
    }
    // Gdy powtórzenia falują, ciężar liczymy jedną regułą (odwrotnie do powtórzeń + mały dryf), zamiast nakładać stare przyrosty kg.
    if(!isDeload&&baseKgNum!=null&&repCyc&&rp.kgMul){
      kg=(((rp.waveMul||1)===1?baseKgNum:aplRoundLoad(baseKgNum*rp.waveMul,step))+(rp.cycle||0)*incr)+kgSuffix;
    }else if(baseKgNum!=null&&kg!==''&&kg!=null){
      // Pozostałe metody: ciężar zaokrąglony do skoku sprzętu (np. hantle co 2 kg).
      const num=parseFloat(String(kg));
      if(Number.isFinite(num))kg=aplRoundLoad(num,step)+kgSuffix;
    }
    ex[wk]={s,r,rest,rpe:String(rpe),rir:rir===''?'':String(rir),kg};
  });
  aplSmoothWeekSets(ex,weekKeys,phasesMap);
}

function initAplangen(){
  const tmMount=document.getElementById('tm-generator-options');
  if(tmMount&&typeof window.tmGeneratorOptions==='function')tmMount.innerHTML=window.tmGeneratorOptions();
  const sel=document.getElementById('apl-client');
  const prev=sel?sel.value:'';
  if(sel){
    sel.innerHTML='<option value="">Bez klienta — plan do biblioteki</option>'+CL.map(c=>`<option value="${escHtml(c.id)}">${escHtml(c.name)}</option>`).join('');
    const openId=(typeof cpClientId!=='undefined'&&cpClientId)||window.cpClientId||'';
    const pref=window._aplPrefillClientId||prev||openId||window._aplLastClientId||'';
    window._aplPrefillClientId=null;
    if(pref&&[...sel.options].some(o=>o.value===pref))sel.value=pref;
    if(sel.value)aplFillFromClient();
    else{
      if(typeof initPriorSportsForm==='function')initPriorSportsForm('apl',[]);
      if(typeof initPhysiquePriorityForm==='function')initPhysiquePriorityForm('apl',[]);
      if(typeof aplSyncClientDupUi==='function')aplSyncClientDupUi();
    }
  }
  if(!document.getElementById('apl-result').innerHTML){
    aplShowWelcome();
  }
  if(typeof aplRefreshRationale==='function')aplRefreshRationale();
  if(typeof aplSyncProgressionFromMethod==='function')aplSyncProgressionFromMethod();
  if(typeof hydrateEduTips==='function')hydrateEduTips(document.getElementById('screen-aiplangen'));
  // Generator zaczyna od wywiadu z klientem („Poznaj klienta przed planem”).
  if(typeof plivOnScreenOpen==='function')plivOnScreenOpen(sel?sel.value:'');
}

function aplShowWelcome(){
  document.getElementById('apl-result').innerHTML=`
    <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:400px;text-align:center;padding:40px;">
      <div style="font-size:56px;margin-bottom:20px;">⚡</div>
      <div style="font-family:'Bebas Neue',sans-serif;font-size:32px;letter-spacing:2px;margin-bottom:10px;">Generator planów AI</div>
      <div style="font-size:13px;color:var(--muted);max-width:440px;line-height:1.8;margin-bottom:28px;">Wypełnij formularz po lewej stronie i kliknij <strong style="color:var(--accent);">Generuj plan</strong>. AI stworzy spersonalizowany plan treningowy z ćwiczeniami, seriami, powtórzeniami i wskazówkami metodycznymi.</div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;max-width:500px;">
        ${[
          {icon:'🎯',txt:'Cel i poziom klienta'},
          {icon:'📅',txt:'Dni i czas sesji'},
          {icon:'🏋️',txt:'Dostępny sprzęt'},
          {icon:'🩺',txt:'Kontuzje i limity'},
          {icon:'📋',txt:'Metoda (PPL/FBW/obwód/531)'},
          {icon:'✏️',txt:'Dodatkowe życzenia'},
        ].map(i=>`<div style="background:var(--s2);border:1px solid var(--border);border-radius:10px;padding:12px;font-size:11px;color:var(--muted);"><div style="font-size:20px;margin-bottom:5px;">${i.icon}</div>${i.txt}</div>`).join('')}
      </div>
    </div>`;
}

function aplToggleOpt(btn,groupId){
  const grp=document.getElementById(groupId);
  grp.querySelectorAll('.apl-opt').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active');
  if(groupId==='apl-methods'||groupId==='apl-days'){
    if(typeof aplSyncAutoStructureNotes==='function')aplSyncAutoStructureNotes();
    if(groupId==='apl-methods'&&typeof aplSyncProgressionFromMethod==='function')aplSyncProgressionFromMethod();
  }
  if(typeof aplRefreshRationale==='function')aplRefreshRationale();
}

function aplRefreshRationale(){
  /* Panel „Dlaczego tak?” usunięty — metodyka zostaje w Asystencie AI. */
}
window.aplRefreshRationale=aplRefreshRationale;

/** Kontekst metodyki z formularza AI + profilu wybranego klienta. */
function aplEduCtx(){
  const cid=document.getElementById('apl-client')?.value||'';
  const c=cid?(window.CL||[]).find(x=>x.id===cid):null;
  const goal=typeof aplGetVal==='function'?aplGetVal('apl-goals'):(c?.goal||'masa');
  const level=typeof aplGetVal==='function'?aplGetVal('apl-levels'):(c?.level||'sredni');
  const method=typeof aplGetVal==='function'?aplGetVal('apl-methods'):'PPL';
  const days=typeof aplGetVal==='function'?parseInt(aplGetVal('apl-days'),10):0;
  let weight=parseFloat(document.getElementById('apl-weight')?.value);
  if((isNaN(weight)||!weight)&&cid&&typeof clientLatestMetricWeight==='function'){
    const mw=clientLatestMetricWeight(cid);
    if(mw!=null)weight=mw;
  }
  if((isNaN(weight)||!weight)&&c?.weight)weight=parseFloat(c.weight);
  return{
    method,
    goal,
    level,
    daysPerWeek:days||undefined,
    weight:(!isNaN(weight)&&weight>0)?weight:undefined,
    clientId:cid||undefined,
    clientName:c?.name||undefined
  };
}
window.aplEduCtx=aplEduCtx;

/** Domyślna metoda progresji dla układu treningowego (auto-sync przy zmianie metody). */
const APL_METHOD_PROGRESSION={
  PPL:'dup',
  FBW:'linear',
  'Upper/Lower':'dup',
  Obwodowy:'wave',
  '531':'linear',
  Blokowa:'block',
  'Bro Split':'linear',
  Arnold:'block',
  Smolov:'smolov',
  Custom:'ai'
};
window.APL_METHOD_PROGRESSION=APL_METHOD_PROGRESSION;

const APL_PROGRESSION_LABELS={
  ai:'🤖 AI Auto',
  linear:'📈 Liniowa',
  dup:'🔄 DUP',
  wave:'〰️ Falowa',
  block:'🧱 Blokowa',
  double:'⏫ Podwójna',
  smolov:'🏋️ Smolov'
};

function aplSyncProgressionFromMethod(){
  const method=typeof aplGetVal==='function'?aplGetVal('apl-methods'):'';
  const prog=APL_METHOD_PROGRESSION[method]||'ai';
  document.querySelectorAll('#apl-progression .apl-opt').forEach(b=>{
    b.classList.toggle('active',b.dataset.val===prog);
  });
  const hint=document.getElementById('apl-progression-hint');
  if(hint){
    const lbl=APL_PROGRESSION_LABELS[prog]||prog;
    hint.textContent=method?('Dopasowano do metody '+method+': '+lbl):'';
  }
}
window.aplSyncProgressionFromMethod=aplSyncProgressionFromMethod;

function aplMethodStructureHint(method){
  const hints={
    'Bro Split':'BRO SPLIT: 5–6 dni, 1 partia główna/dzień (np. klatka, plecy, barki, ramiona, nogi). Progresja liniowa +2.5 kg/tyg na wielostawach gdy RPE≤8.',
    Smolov:'SMOLOV: priorytet PRZYSIAD. Cykl bazowy = 3 tygodnie po 4 dni przysiadu w TYM SAMYM tygodniu: pon 4×9 @70%, śr 5×7 @75%, pt 7×5 @80%, sob 10×3 @85% 1RM; tydz. 2 i 3: te same schematy +5 kg (tydz. 3 kolejne +5 kg). Tydz. 4: lżej + test nowego 1RM. Potem faza przejściowa (2 tyg.) i intensywna. Inne dni: utrzymanie góry ciała, max 2–3 ćwiczenia, bez dodatkowej objętości nóg.',
    Arnold:'ARNOLD SPLIT: rotacja klatka+plecy / barki+ramiona / nogi (×2). Wysoka objętość sylwetkowa — periodyzacja blokowa lub falowa.',
    Blokowa:'BLOKOWA: tygodnie Akumulacja → Intensyfikacja → Realizacja (+ deload). Objętość i intensywność nie rosną naraz.',
    '531':'5/3/1: 4 główne wielostawy wg cyklu %1RM + asysty BBB. Progresja co tydzień wg tablic Wendlera.',
    PPL:'PPL: dni Push / Pull / Legs — każda partia ~2×/tydz. przy 6 dniach.',
    FBW:'FBW: całe ciało każda sesja — progresja liniowa kg lub powtórzeń.',
    'Upper/Lower':'Upper/Lower: naprzemiennie góra/dół — DUP (siła/hiper/objętość) dobrze pasuje.',
    Obwodowy:'OBWÓD: stacje/rundy, krótkie przerwy — progresja falowa objętości lub czasu rundy.'
  };
  return hints[method]||'';
}
window.aplMethodStructureHint=aplMethodStructureHint;

function aplPhasesForPlan(method,weeksNum,weekKeys,goal){
  const SMOLOV_PHASES={
    // Cykl bazowy: każdy tydzień zawiera WSZYSTKIE cztery dni (70/75/80/85%), kolejne tygodnie +5 kg.
    4:{w1:'Smolov baza — tydz. 1 (4×9@70, 5×7@75, 7×5@80, 10×3@85)',w2:'Smolov baza — tydz. 2 (+5 kg)',w3:'Smolov baza — tydz. 3 (+5 kg)',w4:'Lżej + test 1RM'},
    6:{w1:'Smolov baza — tydz. 1 (4×9@70, 5×7@75, 7×5@80, 10×3@85)',w2:'Smolov baza — tydz. 2 (+5 kg)',w3:'Smolov baza — tydz. 3 (+5 kg)',w4:'Lżej + test 1RM',w5:'Faza przejściowa — dynamika',w6:'Faza przejściowa — dynamika'},
    8:{w1:'Smolov baza — tydz. 1 (4×9@70, 5×7@75, 7×5@80, 10×3@85)',w2:'Smolov baza — tydz. 2 (+5 kg)',w3:'Smolov baza — tydz. 3 (+5 kg)',w4:'Lżej + test 1RM',w5:'Faza przejściowa — dynamika',w6:'Faza przejściowa — dynamika',w7:'Faza intensywna — tydz. 1',w8:'Faza intensywna — tydz. 2'}
  };
  if(method==='Smolov'&&SMOLOV_PHASES[weeksNum])return SMOLOV_PHASES[weeksNum];
  if(typeof aplIsHypertrophyGoal==='function'?aplIsHypertrophyGoal(goal):false){
    return aplHypertrophyPhases(weeksNum,weekKeys);
  }
  const PHASE_TABLES={
    1:{w1:'Tydzień 1'},
    4:{w1:'Adaptacja',w2:'Hipertrofia I',w3:'Hipertrofia II',w4:'Deload'},
    6:{w1:'Adaptacja',w2:'Hipertrofia I',w3:'Hipertrofia I',w4:'Hipertrofia II',w5:'Intensyfikacja',w6:'Deload'},
    8:{w1:'Adaptacja',w2:'Adaptacja',w3:'Hipertrofia I',w4:'Hipertrofia I',w5:'Hipertrofia II',w6:'Siła',w7:'Deload',w8:'Szczyt'},
    12:{w1:'Adaptacja',w2:'Adaptacja',w3:'Hipertrofia I',w4:'Hipertrofia I',w5:'Hipertrofia II',w6:'Hipertrofia II',w7:'Siła',w8:'Siła',w9:'Deload',w10:'Intensyfikacja',w11:'Szczyt',w12:'Test/Realizacja'}
  };
  return PHASE_TABLES[weeksNum]||(()=>{const o={};weekKeys.forEach((k,i)=>o[k]=i===weekKeys.length-1?'Deload':'Tydzień '+(i+1));return o;})();
}
window.aplPhasesForPlan=aplPhasesForPlan;

function toggleAplPharmaPanel(force){
  const panel=document.getElementById('apl-pharma-panel');
  const btn=document.getElementById('apl-pharma-reveal');
  if(!panel)return;
  const open=typeof force==='boolean'?force:panel.hasAttribute('hidden');
  if(open){
    panel.removeAttribute('hidden');
    if(btn){
      btn.setAttribute('aria-expanded','true');
      btn.classList.add('is-open');
      const txt=btn.querySelector('.apl-pharma-reveal-txt');
      if(txt)txt.textContent='Ukryj pole poufne';
    }
  }else{
    panel.setAttribute('hidden','');
    if(btn){
      btn.setAttribute('aria-expanded','false');
      btn.classList.remove('is-open');
      const txt=btn.querySelector('.apl-pharma-reveal-txt');
      if(txt)txt.textContent='Pokaż pole poufne';
    }
  }
}
window.toggleAplPharmaPanel=toggleAplPharmaPanel;

function aplClientReviewHtml(c){
  const esc=typeof escHtml==='function'?escHtml:s=>String(s||'');
  const intake=typeof clientIntakeFormState==='function'?clientIntakeFormState(c.id):null;
  const goals={masa:'Budowa masy',sila:'Wzrost siły',redukcja:'Redukcja tkanki',kondycja:'Kondycja ogólna',atletyzm:'Atletyzm / moc',rehab:'Rehabilitacja'};
  const limits=typeof clientCombinedLimitationsText==='function'?clientCombinedLimitationsText(c):(c.injuries||'');
  const intakeText=c.intakeDone||(intake&&intake.filled)?'Wypełniona — sprawdź odpowiedzi przed planem.':intake&&intake.pending?'Czeka na odpowiedź klienta.':'Brak wypełnionej ankiety.';
  return `<div style="margin-top:10px;padding-top:8px;border-top:1px solid var(--border2);" data-apl-client-review>
    <strong>Przed przygotowaniem planu</strong>
    <div>Cel z karty: ${esc(goals[c.goal]||c.goal||'Nie podano — wybierz cel poniżej.')}</div>
    <div>Ankieta: ${esc(intakeText)}</div>
    <div>Ograniczenia do sprawdzenia: ${esc(limits||'Brak informacji. Nie oznacza to braku przeciwwskazań.')}</div>
    <div style="font-size:11px;color:var(--muted);margin-top:5px;">Dlaczego? Cel i ograniczenia pomagają dobrać ćwiczenia oraz obciążenie. Wypełnienie ankiety samo w sobie nie potwierdza bezpieczeństwa planu.</div>
  </div>`;
}
function aplResetClientFields(){
  ['apl-age','apl-weight','apl-height','apl-injuries','apl-sport-notes','apl-activity'].forEach(id=>{
    const el=document.getElementById(id);if(el)el.value='';
  });
  const gender=document.getElementById('apl-gender');if(gender)gender.selectedIndex=-1;
  ['apl-goals','apl-levels','apl-days'].forEach(id=>document.querySelectorAll('#'+id+' .apl-opt').forEach(b=>b.classList.remove('active')));
  ['apl-metrics-hint','apl-safety-hint'].forEach(id=>{
    const el=document.getElementById(id);if(el){el.style.display='none';el.textContent='';}
  });
}
function aplClientCardSummaryHtml(c){
  if(!c)return'';
  const esc=typeof escHtml==='function'?escHtml:s=>String(s||'');
  const gRaw=typeof genderForAplSelect==='function'?genderForAplSelect(c.gender):String(c.gender||'');
  const gender=gRaw?gRaw.charAt(0).toUpperCase()+gRaw.slice(1):'';
  const age=c.age||'';
  let w=typeof clientLatestMetricWeight==='function'?clientLatestMetricWeight(c.id):null;
  if(w==null||w==='')w=c.weight||'';
  const h=c.height||'';
  const actMap=typeof ACTIVITY_LEVEL_LABELS!=='undefined'?ACTIVITY_LEVEL_LABELS:(window.ACTIVITY_LEVEL_LABELS||{});
  const act=c.activityLevel&&actMap[c.activityLevel]?actMap[c.activityLevel]:'';
  let sport='';
  if(typeof clientSportProfile==='function'){
    const p=clientSportProfile(c);
    if(p&&p.activities&&p.activities.length&&typeof formatActivityShort==='function')sport=p.activities.map(formatActivityShort).join(', ');
    else if(p&&p.labels&&p.labels.length)sport=p.labels.join(', ');
  }
  const missing=[];
  if(!age)missing.push('wiek');
  if(!gender)missing.push('płeć');
  if(!w)missing.push('waga');
  const chips=[age?age+' lat':'',gender,w?w+' kg':'',h?h+' cm':'',act].filter(Boolean);
  return `<div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start;">
    <div style="min-width:0;">
      <div style="font-size:10px;font-family:'DM Mono',monospace;color:var(--teal,#3ecfb2);letter-spacing:1px;text-transform:uppercase;">Z karty klienta</div>
      <div style="font-size:13px;font-weight:600;margin-top:3px;">${esc(c.name||'')}</div>
      <div style="font-size:12px;color:var(--muted);margin-top:4px;line-height:1.45;">${chips.length?chips.map(esc).join(' · '):'Brak wieku, wagi i płci na karcie'}</div>
      ${sport?`<div style="font-size:11px;color:var(--muted);margin-top:4px;line-height:1.4;">Sporty: ${esc(sport)}</div>`:''}
      ${c.sportNotes?`<div style="font-size:11px;color:var(--muted);margin-top:2px;">${esc(c.sportNotes)}</div>`:''}
      ${missing.length?`<div style="font-size:11px;color:var(--accent);margin-top:6px;">Brakuje: ${esc(missing.join(', '))} — uzupełnij na karcie.</div>`:''}
      ${aplClientReviewHtml(c)}
    </div>
    <button type="button" class="btn btn-ghost btn-sm" onclick="aplEditClientFromCard()" style="flex-shrink:0;">✏️ Karta</button>
  </div>`;
}
function aplSyncClientDupUi(){
  const cid=document.getElementById('apl-client')?.value||'';
  const c=cid?(window.CL||[]).find(x=>x&&x.id===cid):null;
  const box=document.getElementById('apl-client-from-card');
  const sports=document.getElementById('apl-client-dup-sports');
  const body=document.getElementById('apl-client-dup-body');
  const hint=document.getElementById('apl-client-pick-hint');
  if(c){
    if(box){box.style.display='block';box.innerHTML=aplClientCardSummaryHtml(c);}
    if(sports)sports.style.display='none';
    if(body)body.style.display='none';
    if(hint)hint.style.display='none';
  }else{
    if(box){box.style.display='none';box.innerHTML='';}
    if(sports)sports.style.display='';
    if(body)body.style.display='grid';
    if(hint)hint.style.display='';
  }
}
function aplEditClientFromCard(){
  const cid=document.getElementById('apl-client')?.value;
  if(!cid)return;
  if(typeof openClientModal==='function')openClientModal(cid);
}
function aplRefreshFromSavedClient(cid){
  if(cid)window._aplLastClientId=cid;
  const sel=document.getElementById('apl-client');
  if(!sel||!cid)return;
  const screen=document.getElementById('screen-aiplangen');
  const onApl=screen&&screen.classList.contains('active');
  if(!onApl)return;
  const c=(window.CL||[]).find(x=>x&&x.id===cid);
  if(c&&![...sel.options].some(o=>o.value===cid)){
    const opt=document.createElement('option');
    opt.value=cid;
    opt.textContent=c.name||cid;
    sel.appendChild(opt);
  }
  if(!sel.value)sel.value=cid;
  if(sel.value===cid&&typeof aplFillFromClient==='function')aplFillFromClient();
}
function aplFillFromClient(){
  const sel=document.getElementById('apl-client');
  const cid=sel.value;
  aplResetClientFields();
  // BEZPIECZEŃSTWO: zawsze zeruj status farmakologiczny przy zmianie klienta —
  // to zbyt wrażliwe pole, żeby mogło przypadkiem "przejść" z poprzedniego klienta.
  const pharmaStatusEl=document.getElementById('apl-pharma-status');
  const pharmaDetailsEl=document.getElementById('apl-pharma-details');
  if(pharmaStatusEl)pharmaStatusEl.value='';
  if(pharmaDetailsEl)pharmaDetailsEl.value='';
  if(typeof toggleAplPharmaPanel==='function')toggleAplPharmaPanel(false);
  if(!cid){
    window._aplLastClientId='';
    const ageEl=document.getElementById('apl-age');if(ageEl)ageEl.value='';
    const wEl=document.getElementById('apl-weight');if(wEl)wEl.value='';
    const hEl=document.getElementById('apl-height');if(hEl)hEl.value='';
    const gEl=document.getElementById('apl-gender');if(gEl)gEl.selectedIndex=0;
    const actEl=document.getElementById('apl-activity');if(actEl)actEl.value='moderate';
    const snEl=document.getElementById('apl-sport-notes');if(snEl)snEl.value='';
    const injEl=document.getElementById('apl-injuries');if(injEl)injEl.value='';
    if(typeof initPriorSportsForm==='function')initPriorSportsForm('apl',[]);
    if(typeof aplSyncClientDupUi==='function')aplSyncClientDupUi();
    return;
  }
  const c=CL.find(x=>x.id===cid);
  if(!c){
    if(typeof aplSyncClientDupUi==='function')aplSyncClientDupUi();
    return;
  }
  window._aplLastClientId=cid;
  if(c.age)document.getElementById('apl-age').value=c.age;
  const metricW=typeof clientLatestMetricWeight==='function'?clientLatestMetricWeight(cid):null;
  if(metricW!=null)document.getElementById('apl-weight').value=metricW;
  else if(c.weight)document.getElementById('apl-weight').value=c.weight;
  if(c.height)document.getElementById('apl-height').value=c.height;
  {
    const gEl=document.getElementById('apl-gender');
    if(gEl){
      const mapped=typeof genderForAplSelect==='function'?genderForAplSelect(c.gender):c.gender;
      if(mapped)gEl.value=mapped;
    }
  }
  {
    const injEl=document.getElementById('apl-injuries');
    if(injEl){
      const lim=typeof clientCombinedLimitationsText==='function'?clientCombinedLimitationsText(c):'';
      const base=lim||(c.injuries)||(typeof clientInjuriesText==='function'?clientInjuriesText(c):'')||'';
      if(base)injEl.value=base;
    }
  }
  if(c.goal){
    document.querySelectorAll('#apl-goals .apl-opt').forEach(b=>{
      b.classList.toggle('active',b.dataset.val===c.goal);
    });
  }
  if(c.level){
    document.querySelectorAll('#apl-levels .apl-opt').forEach(b=>{
      b.classList.toggle('active',b.dataset.val===c.level);
    });
  }
  const freq=typeof normalizeTrainingFreq==='function'?normalizeTrainingFreq(c.trainingFreq):parseInt(c.trainingFreq,10);
  if(freq>=2&&freq<=6){
    document.querySelectorAll('#apl-days .apl-opt').forEach(b=>{
      b.classList.toggle('active',b.dataset.val===String(freq));
    });
  }
  if(typeof initPriorSportsForm==='function')initPriorSportsForm('apl',c.priorSports||[],c.additional_activities||[]);
  else if(typeof setPriorSportsChips==='function')setPriorSportsChips('apl',c.priorSports||[]);
  if(typeof initPhysiquePriorityForm==='function')initPhysiquePriorityForm('apl',c.physiquePriority||[]);
  else if(typeof setPhysiquePriorityChips==='function')setPhysiquePriorityChips('apl',c.physiquePriority||[]);
  const actEl=document.getElementById('apl-activity');
  if(actEl&&c.activityLevel)actEl.value=c.activityLevel;
  const snEl=document.getElementById('apl-sport-notes');
  if(snEl&&c.sportNotes)snEl.value=c.sportNotes;
  {
    const stored=typeof clientAvailableEquipment==='function'?clientAvailableEquipment(c):[];
    aplSetEquipment(stored.length?stored:(window.APL_EQ_GYM_DEFAULT||['Sztanga i wolne ciężary','Maszyny siłowe','Wyciągi i linki','Hantle','Drążek i poręcze']));
  }
  // 3× + masa/kształtowanie → preset hipertrofii Push+Quads / Pull+Hams / Upper
  if(freq===3&&(c.goal==='masa'||c.goal==='redukcja')&&typeof aplApplyHypertrophy3DayPreset==='function'){
    aplApplyHypertrophy3DayPreset();
  }
  aplRenderMetricsHint(cid);
  aplRenderSafetyHint(cid);
  const hasM=typeof clientMetricsContextForAI==='function'&&!!clientMetricsContextForAI(cid);
  const hasS=typeof clientSafetyContextForAI==='function'&&!!clientSafetyContextForAI(cid,{
    weight:document.getElementById('apl-weight')?.value,
    height:document.getElementById('apl-height')?.value,
    injuries:document.getElementById('apl-injuries')?.value
  });
  if(typeof aplRefreshRationale==='function')aplRefreshRationale();
  if(typeof aplSyncClientDupUi==='function')aplSyncClientDupUi();
  notify(hasS||hasM?`✓ Dane ${c.name} + bezpieczeństwo/pomiary wczytane`:`✓ Dane ${c.name} wczytane do formularza`);
  if(typeof plivOnClientPicked==='function')plivOnClientPicked(c.id);
}

function aplRenderMetricsHint(clientId){
  let el=document.getElementById('apl-metrics-hint');
  if(!el){
    const anchor=document.getElementById('apl-weight');
    const field=anchor&&anchor.closest('.form-field');
    const parent=field&&field.parentElement;
    if(!parent)return;
    el=document.createElement('div');
    el.id='apl-metrics-hint';
    el.style.cssText='font-size:11px;line-height:1.5;padding:8px 10px;border-radius:8px;margin:8px 0;border:1px solid var(--border2);background:var(--s3);color:var(--muted);';
    parent.insertAdjacentElement('afterend',el);
  }
  const ctx=typeof clientMetricsContextForAI==='function'?clientMetricsContextForAI(clientId):'';
  if(!ctx){
    el.style.display='none';
    el.textContent='';
    return;
  }
  el.style.display='block';
  el.style.borderColor='rgba(62,207,178,0.35)';
  el.style.background='rgba(62,207,178,0.08)';
  el.style.color='var(--text)';
  const short=ctx.split('\n').filter(l=>l&&!l.startsWith('===')&&!l.startsWith('UWAGA')).slice(0,3).join(' · ');
  el.innerHTML='<strong style="color:var(--teal);">📏 Pomiary z karty klienta</strong> trafią do AI.<br><span style="font-size:10px;color:var(--muted);">'+escHtml(short)+'</span>';
}
window.aplRenderMetricsHint=aplRenderMetricsHint;

function aplRenderSafetyHint(clientId){
  let el=document.getElementById('apl-safety-hint');
  if(!el){
    const anchor=document.getElementById('apl-injuries');
    const field=anchor&&anchor.closest('.form-field');
    if(!field||!field.parentElement)return;
    el=document.createElement('div');
    el.id='apl-safety-hint';
    el.style.cssText='font-size:11px;line-height:1.5;padding:8px 10px;border-radius:8px;margin:8px 0;border:1px solid var(--border2);background:var(--s3);color:var(--muted);';
    field.insertAdjacentElement('afterend',el);
  }
  const w=document.getElementById('apl-weight')?.value;
  const h=document.getElementById('apl-height')?.value;
  const inj=document.getElementById('apl-injuries')?.value;
  const ctx=typeof clientSafetyContextForAI==='function'?clientSafetyContextForAI(clientId,{weight:w,height:h,injuries:inj}):'';
  if(!ctx){
    el.style.display='none';
    el.textContent='';
    return;
  }
  el.style.display='block';
  el.style.borderColor='rgba(230,0,0,0.28)';
  el.style.background='rgba(230,0,0,0.06)';
  el.style.color='var(--text)';
  const short=ctx.split('\n').filter(l=>l&&!l.startsWith('===')&&!l.startsWith('PRIORYTET')&&!l.startsWith('- Preferuj')&&!l.startsWith('- Unikaj')&&!l.startsWith('- Nogi')&&!l.startsWith('- Core')&&!l.startsWith('- Dłuższa')).slice(0,4).join(' · ');
  el.innerHTML='<strong style="color:var(--accent);">🛡 Bezpieczeństwo (waga, postawa, kontuzje)</strong> trafi do AI — plan ma nie szkodzić.<br><span style="font-size:10px;color:var(--muted);">'+escHtml(short)+'</span>';
}
window.aplRenderSafetyHint=aplRenderSafetyHint;

function aplGetVal(groupId){
  const active=document.querySelector(`#${groupId} .apl-opt.active`);
  return active?.dataset?.val||'';
}
function aplSetVal(groupId,val){
  const btn=document.querySelector('#'+groupId+' .apl-opt[data-val="'+String(val)+'"]');
  if(btn&&typeof aplToggleOpt==='function')aplToggleOpt(btn,groupId);
}
window.aplSetVal=aplSetVal;

function aplGetMulti(groupId){
  return [...document.querySelectorAll(`#${groupId} .apl-opt-multi.active`)].map(b=>b.dataset.val);
}

function aplSetEquipment(vals){
  const wanted=(vals||[]).map(v=>String(v));
  const mapped=typeof mapStoredEquipmentToApl==='function'?mapStoredEquipmentToApl(wanted):wanted;
  const set=new Set(mapped.map(v=>String(v)));
  document.querySelectorAll('#apl-equipment .apl-opt-multi').forEach(b=>{
    b.classList.toggle('active',set.has(b.dataset.val));
  });
}

function aplToggleMulti(btn){
  if(!btn)return;
  btn.classList.toggle('active');
  if(typeof aplPersistClientForm==='function')aplPersistClientForm();
}

function aplPersistClientForm(){
  const cid=document.getElementById('apl-client')?.value;
  if(!cid)return;
  const c=(window.CL||[]).find(x=>x&&x.id===cid);
  if(!c)return;
  const g=typeof normalizeClientGender==='function'?normalizeClientGender(document.getElementById('apl-gender')?.value):'';
  if(g)c.gender=g;
  const eq=aplGetMulti('apl-equipment');
  c.availableEquipment=eq;
  if(typeof readSportBackgroundFrom==='function'){
    const bg=readSportBackgroundFrom('apl');
    c.priorSports=bg.priorSports||[];
    c.additional_activities=bg.additional_activities||[];
  }
  const actEl=document.getElementById('apl-activity');
  if(actEl&&actEl.value)c.activityLevel=actEl.value;
  const snEl=document.getElementById('apl-sport-notes');
  if(snEl)c.sportNotes=snEl.value;
  if(typeof persistById==='function')persistById('clients',c);
}

function aplPlanTokenBudget(dayCount,withPlanHeader){
  // Pierwsza część niesie też nagłówek planu (podsumowanie, schemat tygodni) — za mały budżet ucinał dzień 1 w połowie.
  return Math.min((withPlanHeader?2400:500)+Math.max(1,dayCount)*1500,7000);
}
/** Objętość wg stażu i czasu sesji: liczba ćwiczeń głównych, serie, tygodniowe serie na partię. */
function aplVolumeTarget(level,duration,pharma){
  const lv=String(level||'').toLowerCase();
  const adv=/zaaw|advanced/.test(lv),beg=/pocz|beginner/.test(lv);
  const enh=false,trt=false; // Status farmakologiczny nie wyznacza tolerancji objętości.
  const dur=parseInt(duration,10)||60;
  let ex=adv?6:(beg?4:5);
  if(dur<=45)ex-=1;else if(dur>=75)ex+=1;
  if(enh&&!beg&&dur>=75)ex+=1;
  ex=Math.max(3,ex);
  // Serie tygodniowo na główną partię wg książek: 10–20 (Schoenfeld P2, Helms P4), początkujący 10–12 (Helms R1),
  // zaawansowani bliżej górnej granicy (Schoenfeld P2 — wniosek: 14–20).
  let lo=adv?14:10,hi=adv?20:(beg?12:20),min=adv?12:10;
  if(enh&&!beg){lo=Math.round(lo*1.3);hi=Math.round(hi*1.3);min=Math.round(min*1.3);}
  else if(trt&&!beg){lo+=2;hi+=2;min+=2;}
  // Początkujący: 3 serie na ćwiczenie (Schoenfeld R1, Boyle PR5).
  const sets=enh&&!beg?'3–5':(adv?(dur>=75?'3–5':'3–4'):(beg?'3':'3–4'));
  const label=(adv?'zaawansowany':(beg?'początkujący':'średni'))+(enh?', wspomagany':(trt?', TRT':''));
  const refs=beg?['piramida-treningu-helms R1','hipertrofia-schoenfeld R1']:['hipertrofia-schoenfeld P2','piramida-treningu-helms P4'];
  return{exMin:ex,exMax:ex+1,sets,weekly:lo+'–'+hi,weeklyMin:min,weeklyMax:hi,label,enhanced:enh,refs};
}
window.aplVolumeTarget=aplVolumeTarget;
/** Odpowiedź AI ucięta albo niepełna: brakujące dni, ćwiczenia bez nazwy. */
/** Dni z części odpowiedzi AI bez powtórek: AI potrafi oddać dni już istniejące (np. „Dzień 2–4” zamiast „Dzień 4”)
 *  albo więcej dni niż prosiliśmy. Zostają tylko nowe dni, po numerze z dayName; bez numerów — tyle, ile brakuje. */
function aplTakeChunkDays(days,have,totalDays){
  const list=(days||[]).filter(Boolean),room=Math.max(0,totalDays-have);
  const num=d=>{const m=String(d&&(d.dayName||d.day)||'').match(/dzie[nń]\s*(\d+)/i);return m?parseInt(m[1],10):null;};
  const nums=list.map(num);
  if(list.length&&nums.every(n=>n!=null)&&new Set(nums).size===nums.length){
    const fresh=list.filter((d,i)=>nums[i]>have&&nums[i]<=totalDays);
    if(fresh.length)return fresh.slice(0,room);
  }
  return list.slice(0,room);
}
window.aplTakeChunkDays=aplTakeChunkDays;
function aplChunkProblem(chunkPlan,expectDays,truncated){
  if(truncated)return'ucięta odpowiedź';
  const days=(chunkPlan&&chunkPlan.days)||[];
  if(days.length<expectDays)return'brak dni ('+days.length+'/'+expectDays+')';
  for(const d of days){
    const exs=(d&&d.exercises)||[];
    if(!exs.length)return'dzień bez ćwiczeń';
    if(exs.some(e=>!e||!String(e.name||'').trim()))return'ćwiczenie bez nazwy';
  }
  return'';
}
window.aplChunkProblem=aplChunkProblem;
/* Redundancja wzorców ruchowych w jednej jednostce (exerciseBiomech / exercisePatternKey z biblioteki ćwiczeń).
 * Domyślnie 1 ćwiczenie na wzorzec w dniu; 2 przy świadomej specjalizacji (słowo „specjalizacja” w uwagach trenera
 * przy danej partii albo w notes ćwiczenia). Chwyt, przyrząd czy maszyna nie są różnicą wzorca. */
const APL_PATTERN_INFO={
  vertical_pull:['przyciąganie pionowe',/plec|szerok|najszersz|\blat/],
  horizontal_pull:['przyciąganie poziome',/plec|grubo|srodk/],
  scapular_rear_delt:['łopatka / tył barku',/tyl.*bark|rear|lopatk/],
  shoulder_extension:['wyprost ramienia',/plec|najszersz/],
  press_flat:['wyciskanie na ławce płaskiej',/klat/],
  press_incline:['wyciskanie na skosie',/klat|gorn/],
  press_decline:['wyciskanie na skosie ujemnym',/klat|doln/],
  chest_fly:['rozpiętki / przywodzenie',/klat/],
  vertical_push:['wyciskanie nad głowę',/bark/],
  shoulder_abduction:['odwodzenie ramienia (bok barku)',/bark|bok/],
  elbow_flexion:['zgięcie łokcia (biceps)',/biceps|ramion/],
  elbow_extension:['wyprost łokcia (triceps)',/triceps|ramion/],
  knee_bilateral:['przysiad / wypychanie obunóż',/nog|czworog|ud/],
  knee_unilateral:['wykrok / ruch jednonóż',/nog|czworog|ud|poslad/],
  knee_extension:['wyprost kolana (izolacja)',/nog|czworog/],
  knee_flexion:['zgięcie kolana',/dwuglow|tyl.*ud|nog/],
  hip_hinge:['zawias biodrowy',/dwuglow|poslad|tyl.*ud/],
  hip_bridge:['wyprost biodra (hip thrust)',/poslad/],
  hip_ab_adduction:['odwodzenie / przywodzenie uda',/poslad|ud/],
  calf:['łydki',/lyd/],
  scapular_elevation:['unoszenie barków (kaptur)',/kaptur|trapez|czworoboczn/]
};
let _aplLibIndex=null,_aplLibIndexSrc=null;
function aplLibraryExercise(name){
  const norm=typeof exBiomechNorm==='function'?exBiomechNorm:s=>String(s||'').toLowerCase().trim();
  const lib=typeof allExercises==='function'?allExercises():[];
  if(!_aplLibIndex||_aplLibIndexSrc!==lib.length){
    _aplLibIndex=new Map();_aplLibIndexSrc=lib.length;
    lib.forEach(ex=>{
      if(!ex||!ex.name)return;
      [ex.name].concat(String(ex.aka||'').split(',')).forEach(n=>{const k=norm(n);if(k&&!_aplLibIndex.has(k))_aplLibIndex.set(k,ex);});
    });
  }
  const k=norm(name);
  return _aplLibIndex.get(k)||_aplLibIndex.get(norm(String(name||'').replace(/\([^)]*\)/g,'')))||null;
}
function aplExercisePatternKey(ex){
  if(!ex||!ex.name||typeof exercisePatternKey!=='function')return '';
  const lib=aplLibraryExercise(ex.name);
  return exercisePatternKey(lib?{name:ex.name,cat:lib.cat,eq:lib.eq,muscle:lib.muscle}:{name:ex.name,cat:ex.muscleGroup||'',muscle:ex.muscleGroup||''});
}
function aplDayPatternRedundancy(day,ctx){
  ctx=ctx||{};
  const norm=typeof exBiomechNorm==='function'?exBiomechNorm:s=>String(s||'').toLowerCase();
  const notes=norm(ctx.notes||'');
  const groups={};
  ((day&&day.exercises)||[]).forEach(ex=>{
    const key=aplExercisePatternKey(ex);
    if(!key||!APL_PATTERN_INFO[key])return;
    (groups[key]=groups[key]||[]).push(ex);
  });
  const out=[];
  Object.keys(groups).forEach(key=>{
    const list=groups[key];
    const info=APL_PATTERN_INFO[key];
    const spec=(/specjaliz/.test(notes)&&info[1].test(notes))||list.some(e=>/specjaliz/.test(norm(e.notes||'')));
    const allowed=spec?2:1;
    if(list.length>allowed)out.push({key,label:info[0],allowed,names:list.map(e=>e.name)});
  });
  return out;
}
function aplPlanPatternRedundancy(plan,ctx){
  const out=[];
  ((plan&&plan.days)||[]).forEach((d,i)=>{
    aplDayPatternRedundancy(d,ctx).forEach(r=>out.push(Object.assign({day:i,dayName:(d&&d.dayName)||('Dzień '+(i+1))},r)));
  });
  return out;
}
function aplPatternRedundancyText(list){
  const alternatives={
    vertical_pull:'wiosło poziome, wyprost ramienia albo tył barku',
    horizontal_pull:'przyciąganie pionowe, wyprost ramienia albo tył barku',
    press_flat:'skos, rozpiętki albo pracę barków',
    press_incline:'wyciskanie płaskie, rozpiętki albo pracę barków',
    press_decline:'wyciskanie płaskie, rozpiętki albo pracę barków',
    chest_fly:'wyciskanie płaskie lub skos',
    knee_bilateral:'ruch jednonóż, wyprost kolana albo hinge',
    knee_unilateral:'ruch obunóż, wyprost kolana albo hinge',
    knee_extension:'przysiad/wypychanie, ruch jednonóż albo zgięcie kolana',
    hip_hinge:'zgięcie kolana, przysiad albo hip thrust',
    hip_bridge:'hinge, ruch jednonóż albo zgięcie kolana',
    elbow_flexion:'wariant o innym ustawieniu barku albo usuń nadmiar serii',
    elbow_extension:'wariant nad głowę albo usuń nadmiar serii',
    shoulder_abduction:'tył barku, wyciskanie albo usuń nadmiar serii'
  };
  return list.map(r=>{
    const next=alternatives[r.key]||'inny wzorzec dla tej samej partii';
    return String(r.dayName).split(/[—–]/)[0].trim()+': '+r.names.length+'× '+r.label+' ('+r.names.join(', ')+') — zostaw '+r.allowed+', nadmiar zamień na '+next;
  }).join('; ');
}
window.aplExercisePatternKey=aplExercisePatternKey;
window.aplDayPatternRedundancy=aplDayPatternRedundancy;
window.aplPlanPatternRedundancy=aplPlanPatternRedundancy;
function aplBiomechTips(plan){
  const messages={
    vertical_pull:'Przyciąganie pionowe: utrzymaj kontrolowane wydłużenie ramion u góry, a następnie prowadź łokcie w dół — bez zamieniania ruchu w odchylenie tułowia.',
    horizontal_pull:'Wiosłowanie: pozwól łopatce kontrolowanie sięgnąć w przód, potem przyciągnij łokieć; nie nadrabiaj przeprostem lędźwi.',
    press_flat:'Wyciskanie: wybierz chwyt i głębokość pozwalające utrzymać nadgarstek nad łokciem oraz komfort barku. Nie ma jednej obowiązkowej szerokości chwytu.',
    press_incline:'Wyciskanie na skosie: umiarkowany skos zwykle pozwala zachować udział klatki; zbyt stromy przenosi więcej pracy na przedni bark.',
    vertical_push:'Wyciskanie nad głowę: prowadź ramię w płaszczyźnie łopatki i nie wymuszaj końca zakresu, jeśli żebra lub bark tracą kontrolę.',
    knee_bilateral:'Ruch kolanowy: utrzymaj pełny kontakt stopy i prowadź kolano w kierunku palców w zakresie tolerowanym — samo wyjście kolana przed palce nie jest błędem.',
    hip_hinge:'Hinge/RDL: cofaj biodra i kończ zakres, zanim utracisz kontrolę miednicy lub tułowia. Niższe zejście nie jest automatycznie lepsze.',
    knee_flexion:'Uginanie nóg: utrzymuj miednicę przy podporze; odrywanie bioder skraca ruch i często przenosi zadanie na inne segmenty.',
    calf:'Wspięcia: kontroluj dół bez odbijania. Wariant z prostszym i zgiętym kolanem różnicuje zadanie dla mięśni łydki.'
  };
  const seen=new Set(),out=[];
  ((plan&&plan.days)||[]).forEach(day=>((day&&day.exercises)||[]).forEach(ex=>{
    const key=aplExercisePatternKey(ex);
    if(messages[key]&&!seen.has(key)){seen.add(key);out.push(messages[key]);}
  }));
  return out.slice(0,3);
}
window.aplBiomechTips=aplBiomechTips;
/** Dokłada serie, gdy tygodniowa objętość dużej partii jest poniżej minimum dla stażu (AI często zaniża). */
function aplEnforceWeeklyVolume(plan,vt){
  const cats={klatka:'klatka',plecy:'plecy',nogi:'nogi',barki:'barki'};
  const byCat={};
  (plan&&plan.days||[]).forEach(d=>(d.exercises||[]).forEach(e=>{
    if(!e||!/^\d+$/.test(String(e.sets||'').trim()))return;
    const c=typeof aplNormalizeMuscleCategory==='function'?aplNormalizeMuscleCategory(e):'';
    if(cats[c])(byCat[c]=byCat[c]||[]).push(e);
  }));
  const out=[];
  Object.keys(byCat).forEach(c=>{
    const list=byCat[c];
    const sum=()=>list.reduce((a,e)=>a+(parseInt(e.sets,10)||0),0);
    const from=sum();
    let guard=0;
    while(sum()<vt.weeklyMin&&guard++<40){
      const e=list.filter(x=>(parseInt(x.sets,10)||0)<5).sort((a,b)=>(parseInt(a.sets,10)||0)-(parseInt(b.sets,10)||0))[0];
      if(!e)break;
      e.sets=String((parseInt(e.sets,10)||0)+1);
    }
    if(sum()>from)out.push({cat:cats[c],from,to:sum()});
  });
  return out;
}
window.aplEnforceWeeklyVolume=aplEnforceWeeklyVolume;

/* Częstotliwość partii: trener prosi w „Dodatkowych uwagach” o tę samą partię w 2 (3) treningach,
 * albo metoda FBW (całe ciało w każdej sesji). Książki: każda partia co najmniej 2× w tygodniu
 * (Helms P7, Chandler P6, Bompa G13, NSCA G02), najwyżej 3× (Głuchowski P19). */
const APL_FREQ_GROUPS={
  klatka:{label:'klatka',cats:['klatka'],re:/klat/},
  plecy:{label:'plecy',cats:['plecy'],re:/plec|grzbiet|najszersz/},
  nogi:{label:'uda (czworogłowe / dwugłowe)',cats:['nogi'],re:/\bnog|\bnóg|\bud(a|o|ach)?\b|czworog|dwuglow|dwugłow/},
  barki:{label:'barki',cats:['barki'],re:/bark/},
  biceps:{label:'biceps',cats:['biceps'],re:/biceps|dwuglowy ramien|dwugłowy ramien/},
  triceps:{label:'triceps',cats:['triceps'],re:/triceps|trojglow|trójgłow/},
  posladki:{label:'pośladki',cats:['posladki'],re:/poslad|pośladk/},
  lydki:{label:'łydki',cats:['lydki'],re:/lydk|łydk/},
  core:{label:'core',cats:['core'],re:/brzuch|\bcore\b/}
};
const APL_FREQ_MAJOR=['klatka','plecy','nogi','barki'];
function aplFrequencyRequest(notes,method,days){
  const n=parseInt(days,10)||0;
  if(n<2)return null;
  const t=String(notes||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/ł/g,'l');
  const word='(?:treningach|sesjach|dniach|jednostkach|razy|x\\b|×)';
  let min=0;
  if(new RegExp('(?:\\b3|trzy|trzech|trzykrotn)\\s*'+word).test(t)||/trzykrotn|3\s*x\s*w\s*tyg/.test(t))min=3;
  else if(new RegExp('(?:\\b2|dwa|dwoch|dwu|obu|obydwu)\\s*'+word).test(t)||/dwukrotn|\b2\s*x\b|2×|dwa razy|w kazdym treningu|kazda sesj|kazdym dniu/.test(t))min=2;
  const fromNotes=min>0&&(/parti|miesn|cwicz|stymul|trenow|czestotliw|kazd|tydz|tygodn/.test(t)||Object.keys(APL_FREQ_GROUPS).some(k=>APL_FREQ_GROUPS[k].re.test(t)));
  if(!fromNotes){
    // Filozofia trenera (Progress Studio): KAŻDA partia przepracowana 2× w tygodniu — w każdym planie i każdej metodzie
    // (FBW, Upper/Lower, PPL, split). Zgodne z książkami: co najmniej 2× (Helms P7, Chandler P6, Bompa G13).
    min=2;
  }
  min=Math.min(min||2,n,3);
  let groups=fromNotes?Object.keys(APL_FREQ_GROUPS).filter(k=>APL_FREQ_GROUPS[k].re.test(t)):[];
  // Bez wskazanych partii: każda partia ćwiczona w planie (duże zawsze, mniejsze — ramiona, core, łydki — jeśli są w planie).
  const all=!groups.length;
  if(all)groups=Object.keys(APL_FREQ_GROUPS);
  const fbw=/^fbw|full ?body/i.test(String(method||''));
  // retry: osobna prośba do AI o poprawkę (uwagi trenera, FBW, 2 dni). Przy splitach 3+ dni brakującą sesję
  // dokłada sama aplikacja (inny wariant z biblioteki) — bez dodatkowego czekania na AI.
  return{min,groups,all,source:fromNotes?'notes':(fbw?'method':'trainer'),retry:fromNotes||fbw||n===2};
}
function aplExerciseFreqGroups(ex){
  const c=typeof aplNormalizeMuscleCategory==='function'?aplNormalizeMuscleCategory(ex):'inne';
  return Object.keys(APL_FREQ_GROUPS).filter(k=>APL_FREQ_GROUPS[k].cats.includes(c));
}
/** Partie z prośby, które w planie są w mniejszej liczbie dni niż trzeba. */
function aplFrequencyGaps(plan,req){
  if(!req)return[];
  const days=(plan&&plan.days)||[];
  return req.groups.filter(g=>!req.all||APL_FREQ_MAJOR.includes(g)||days.some(d=>(d.exercises||[]).some(e=>e&&aplExerciseFreqGroups(e).includes(g)))).map(g=>{
    const present=[],missing=[];
    days.forEach((d,i)=>((d.exercises||[]).some(e=>e&&aplExerciseFreqGroups(e).includes(g))?present:missing).push(i));
    return{group:g,label:APL_FREQ_GROUPS[g].label,present,missing};
  }).filter(x=>x.present.length<Math.min(req.min,days.length));
}
function aplFrequencyPrompt(req,bookCtx){
  if(!req)return'';
  const k=bookCtx&&typeof bookCtx.key==='function'?bookCtx.key:()=>'';
  const refs=[k('piramida-treningu-helms P7'),k('conditioning-for-strength-chandler-brown P6'),k('periodyzacja-bompa G13'),k('hipertrofia-schoenfeld P3')].filter(Boolean).join('');
  const who=req.source==='notes'?'wybór trenera w „Dodatkowych uwagach”':req.source==='method'?'metoda FBW — całe ciało w każdej sesji':'filozofia trenera Progress — każda partia przepracowana 2× w tygodniu, w każdej metodzie';
  return `\n\nCZĘSTOTLIWOŚĆ PARTII (OBOWIĄZKOWE — ${who}): ${req.all?'KAŻDA partia ćwiczona w planie (klatka, plecy, uda, pośladki, barki, a także biceps, triceps, core i łydki, jeśli są w planie) ma mieć':'partie '+req.groups.map(g=>APL_FREQ_GROUPS[g].label).join(', ')+' mają mieć'} ćwiczenia bezpośrednie w co najmniej ${req.min} RÓŻNYCH dniach tygodnia (każda z nich w ${req.min} sesjach). Podziel tygodniową objętość partii między te dni (np. 8 serii = 4 + 4), nie podwajaj jej. Druga (i kolejna) sesja tej samej partii ma być UROZMAICONA: inne ćwiczenie niż w pierwszej — inny sprzęt (sztanga ↔ hantle ↔ maszyna / wyciąg) albo inna płaszczyzna / kąt (np. klatka: dzień 1 wyciskanie sztangi na płaskiej, dzień 2 wyciskanie hantli na skosie; plecy: dzień 1 przyciąganie pionowe, dzień 2 wiosłowanie poziome; uda: dzień 1 przysiad ze sztangą, dzień 2 suwnica lub wykroki z hantlami). Nie powtarzaj tego samego ćwiczenia dwa razy w tygodniu. Przy splicie (PPL, góra/dół, split) dołóż w innym dniu krótszy blok tej partii, żeby każda była 2× w tygodniu. Podstawa w książkach: każda partia co najmniej 2× w tygodniu${refs?' '+refs:''}. "weeklyVolume" opisuje TYLKO ćwiczenia, które naprawdę są w "days" — nie zapowiadaj ćwiczeń, których nie ma w planie.`;
}
/** Krótki opis już wygenerowanych dni dla kolejnej części planu — żeby nie zgubić zapowiedzianej pracy. */
function aplPlanDaysDigest(plan){
  return((plan&&plan.days)||[]).map((d,i)=>(String(d.dayName||('Dzień '+(i+1))).split(/[—–]/)[0].trim())+': '+(d.exercises||[]).map(e=>e.name+' ('+(e.muscleGroup||'?')+', '+(e.sets||'?')+' s.)').join('; ')).join('\n');
}
function aplFrequencyHint(gaps,dayOffset,plan){
  return gaps.map(g=>{
    const miss=g.missing.filter(i=>i>=dayOffset).map(i=>String(((plan.days||[])[i]||{}).dayName||('Dzień '+(i+1))).split(/[—–]/)[0].trim());
    return miss.length?(miss.join(', ')+': dodaj ćwiczenie na '+g.label):'';
  }).filter(Boolean).join('; ');
}
/** Sprzęt ćwiczenia: sztanga / hantle / maszyna / wyciąg / kettlebell / masa ciała. */
function aplExEquipClass(ex){
  const n=(String(ex&&ex.name||'')+' '+String(ex&&(ex.eq||ex.equipment)||'')).toLowerCase();
  if(/smith|suwnic|maszyn|hack|leg press|butterfly|pec ?deck|machine/.test(n))return'maszyna';
  if(/wyci[aą]g|link[aęi]|\blin[aąy]\b|bram|cable|face ?pull/.test(n))return'wyciag';
  if(/hantl|hantel|dumbbell/.test(n))return'hantle';
  if(/sztang|gryf|barbell|landmine/.test(n))return'sztanga';
  if(/kettl|odważnik|odwaznik/.test(n))return'kettlebell';
  return'masa';
}
/** Płaszczyzna / kąt: skos dodatni, skos ujemny, pionowo, poziomo, płasko. */
function aplExPlane(ex){
  const n=String(ex&&ex.name||'').toLowerCase();
  if(/skos.*ujemn|ujemn|decline/.test(n))return'ujemny';
  if(/skos|skośn|incline|dodatn/.test(n))return'skos';
  if(/ściąg|sciag|podciąg|podciag|nad głow|nad glow|żołniersk|zolniersk|arnold|overhead|stojąc.*wycisk/.test(n))return'pion';
  if(/wiosł|wiosl|row\b|przyciąg.*pozi|przyciag.*pozi/.test(n))return'poziom';
  if(/płask|plask|flat/.test(n))return'plasko';
  return'';
}
/** Wzorzec ruchu (ten sam wzorzec = sensowny zamiennik: przysiad → suwnica / wykrok, nie martwy ciąg). */
function aplExPattern(ex){
  const n=String(ex&&ex.name||'').toLowerCase();
  if(/martwy|rdl|rumu[nń]|good morning|sk[łl]on|hip thrust|wypychanie bioder|mostek|uginanie n[oó]g|pull-through/.test(n))return'hinge';
  if(/przysiad|wykrok|zakrok|wyciskanie nogami|suwnic|leg press|hack|wej[sś]ci|bu[łl]gar|wyprost.*n[oó]g/.test(n))return'squat';
  if(/[sś]ci[aą]g|podci[aą]g|pullover/.test(n))return'pull-v';
  if(/wios[łl]|row\b|t-bar/.test(n))return'pull-h';
  if(/wyciskan|pompk|dip/.test(n))return'press';
  return'';
}
/** Inny wariant tej samej partii z biblioteki: inny sprzęt lub inna płaszczyzna, bez ćwiczeń już obecnych w planie. */
function aplPickFrequencyVariant(src,group,plan){
  const lib=typeof allExercises==='function'?allExercises():[].concat(window.EX||[],window.DEF_EX||[]);
  if(!src||!lib||!lib.length)return null;
  const used=new Set();
  ((plan&&plan.days)||[]).forEach(d=>(d.exercises||[]).forEach(e=>{if(e&&e.name)used.add(String(e.name).trim().toLowerCase());}));
  const srcEq=aplExEquipClass(src),srcPlane=aplExPlane(src);
  // Izolacja ↔ izolacja, wielostawowe ↔ wielostawowe (żołnierskie → inne wyciskanie, nie unoszenia).
  const isoRe=/rozpi[eę]t|\bfly|uginan|wyprost|prostowan|wznos|unosz|kickback|face ?pull|abdukc|odwodz|przywodz|wspi[eę]c|butterfly|pec ?deck|przeno[sś]/i;
  const srcIso=isoRe.test(String(src.name||''));
  const fits=e=>{
    if(!e||!e.name||used.has(String(e.name).trim().toLowerCase()))return false;
    if(/taśm|tasm|piłka lekarsk|pilka lekarsk|skakank/i.test(String(e.eq||'')))return false;
    if(/cardio|mobil|rozgrzew|rozciąg|rozciag|olimpij/i.test(String(e.cat||'')))return false;
    const c=aplNormalizeMuscleCategory({muscleGroup:e.cat,name:e.name});
    if(group==='lydki')return/łydk|lydk|calf|wspięci|wspieci/i.test(e.name);
    // Partia z nazwy (jak w kolumnach biblioteki): własne karty bywają w złej kategorii,
    // np. „Wyciskanie hantli nad głowę” zapisane jako Klatka piersiowa to barki.
    if(typeof exBodyPart==='function'){const bp=exBodyPart(e);if(bp&&bp!=='inne')return bp===group;}
    return APL_FREQ_GROUPS[group].cats.includes(c);
  };
  const srcPattern=aplExPattern(src);
  // Kolejność w bibliotece Progress = najpierw podstawowe ćwiczenia danej partii.
  const rank=new Map();const perCat={};
  lib.forEach(e=>{if(!e||!e.name)return;const c=String(e.cat||'');perCat[c]=(perCat[c]||0)+1;if(!rank.has(e.name))rank.set(e.name,perCat[c]);});
  let usage=null;
  try{usage=typeof exPlanUsage==='function'?exPlanUsage():null;}catch(_){usage=null;}
  let best=null,bestScore=-Infinity;
  lib.filter(fits).forEach(e=>{
    const eq=aplExEquipClass(e),plane=aplExPlane(e);
    let sc=0;
    if(eq!==srcEq)sc+=3;
    if(plane&&plane!==srcPlane&&['klatka','plecy','barki'].includes(group))sc+=2;
    if(eq==='masa')sc-=3;
    if(eq==='kettlebell')sc-=1;
    sc+=isoRe.test(String(e.name||''))===srcIso?3:-3;
    const pat=aplExPattern(e);
    // Plecy: druga sesja w drugiej płaszczyźnie (pionowo ↔ poziomo) — tak, jak w przykładzie trenera.
    if(group==='plecy'&&/^pull/.test(srcPattern)&&/^pull/.test(pat))sc+=pat!==srcPattern?3:0;
    else if(srcPattern)sc+=pat===srcPattern?3:-2;
    const r=rank.get(e.name)||99;
    sc+=r<=8?3:r<=16?1:0;
    if(/swiss|pi[łl]ce|combo|drop and catch|renegade|russian|jednon[oó][żz]|z pauz|mini band/i.test(e.name))sc-=3;
    if(typeof studioMuscleOverlap==='function'&&src.muscle&&studioMuscleOverlap(src,e))sc+=1;
    const u=usage&&typeof usage.get==='function'?usage.get(e.name):null;
    if(u&&u.plans)sc+=Math.min(2,u.plans);
    if(sc>bestScore||(sc===bestScore&&best&&String(e.name).localeCompare(best.name,'pl')<0)){best=e;bestScore=sc;}
  });
  return best&&bestScore>=2?best:null;
}
window.aplPickFrequencyVariant=aplPickFrequencyVariant;
/** Gdy AI nie rozłożyło partii na wymaganą liczbę dni: inny wariant tej partii (inny sprzęt / płaszczyzna) z biblioteki,
 * a gdy biblioteka nic nie ma — kopia ćwiczenia z innego dnia; serie podzielone (suma bez zmian). */
function aplEnforceFrequency(plan,req){
  const out=[];
  if(!req)return out;
  const days=(plan&&plan.days)||[];
  aplFrequencyGaps(plan,req).forEach(g=>{
    let need=Math.min(req.min,days.length)-g.present.length;
    g.missing.forEach(di=>{
      if(need<=0)return;
      let src=null,srcDay=-1;
      g.present.forEach(pi=>((days[pi].exercises||[]).forEach(e=>{
        if(aplExerciseFreqGroups(e).includes(g.group)&&(!src||(parseInt(e.sets,10)||0)>(parseInt(src.sets,10)||0))){src=e;srcDay=pi;}
      })));
      if(!src)return;
      const sets=parseInt(src.sets,10)||3;
      const copySets=Math.max(2,Math.floor(sets/2));
      const copy=JSON.parse(JSON.stringify(src));
      const variant=aplPickFrequencyVariant(src,g.group,plan);
      if(variant){
        copy.name=variant.name;
        if(variant.eq)copy.equipment=variant.eq;
        if(variant.tip)copy.tip=variant.tip;else delete copy.tip;
        delete copy.alt;
        // Inny sprzęt = inny ciężar: trener dobiera go na pierwszym treningu.
        if(aplExEquipClass(variant)!==aplExEquipClass(src))copy.kg='';
        Object.keys(copy).forEach(k=>{if(/^w\d+$/.test(k))delete copy[k];});
      }
      copy.sets=String(copySets);
      copy.notes=(variant?'Druga sesja tej partii — inny wariant niż „'+src.name+'”':'Druga sesja tej partii')+' (częstotliwość '+req.min+'×/tydz.)';
      delete copy.intensification;
      if(sets-copySets>=2)src.sets=String(sets-copySets);
      const target=days[di].exercises=days[di].exercises||[];
      const coreAt=target.findIndex(e=>typeof aplNormalizeMuscleCategory==='function'&&aplNormalizeMuscleCategory(e)==='core');
      target.splice(coreAt>=0?coreAt:target.length,0,copy);
      need--;
      out.push({group:g.label,from:String(days[srcDay].dayName||('Dzień '+(srcDay+1))).split(/[—–]/)[0].trim(),to:String(days[di].dayName||('Dzień '+(di+1))).split(/[—–]/)[0].trim(),exercise:copy.name,sets:copySets,variant:!!variant});
    });
  });
  return out;
}
/** Objętość tygodniowa liczona z ćwiczeń, które są w planie (zamiast opisu z odpowiedzi AI). */
const APL_VOLUME_LABELS={klatka:'Klatka',plecy:'Plecy',nogi:'Nogi (uda)',posladki:'Pośladki',barki:'Barki',biceps:'Biceps',triceps:'Triceps',lydki:'Łydki',core:'Core'};
function aplComputeWeeklyVolume(plan){
  const wk=plan&&(plan.currentWeek||(plan.weekKeys||[])[0]);
  const days=(plan&&plan.days)||[];
  const acc={};
  days.forEach((d,i)=>(d.exercises||[]).forEach(e=>{
    if(!e||!e.name)return;
    const c=typeof aplNormalizeMuscleCategory==='function'?aplNormalizeMuscleCategory(e):'inne';
    if(!APL_VOLUME_LABELS[c])return;
    const w=(wk&&e[wk])||{};
    const s=parseInt(w.s||e.sets,10)||0;
    if(!s)return;
    const a=acc[c]=acc[c]||{total:0,byDay:{}};
    a.total+=s;a.byDay[i]=(a.byDay[i]||0)+s;
  }));
  const res={};
  Object.keys(APL_VOLUME_LABELS).forEach(c=>{
    const a=acc[c];if(!a)return;
    const per=Object.keys(a.byDay).map(i=>'D'+(+i+1)+': '+a.byDay[i]).join(', ');
    const freq=Object.keys(a.byDay).length;
    const n=a.total,word=n===1?'seria':(n%10>=2&&n%10<=4&&(n%100<12||n%100>14))?'serie':'serii';
    res[APL_VOLUME_LABELS[c]]=n+' '+word+' · '+freq+'×/tydz. ('+per+')';
  });
  return res;
}
window.aplFrequencyRequest=aplFrequencyRequest;
window.aplExEquipClass=aplExEquipClass;
window.aplExPlane=aplExPlane;
window.aplFrequencyGaps=aplFrequencyGaps;
window.aplEnforceFrequency=aplEnforceFrequency;
window.aplComputeWeeklyVolume=aplComputeWeeklyVolume;

function aplExtractJsonObject(text){
  const s=String(text||'');
  const start=s.search(/[\[{]/);
  if(start<0)return s.trim();
  let depth=0,inStr=false,esc=false;
  for(let i=start;i<s.length;i++){
    const c=s[i];
    if(inStr){
      if(esc){esc=false;continue;}
      if(c==='\\'){esc=true;continue;}
      if(c==='"')inStr=false;
      continue;
    }
    if(c==='"'){inStr=true;continue;}
    if(c==='{'||c==='[')depth++;
    else if(c==='}'||c===']'){
      depth--;
      if(depth===0)return s.slice(start,i+1);
    }
  }
  return s.slice(start);
}

function aplEscapeInnerQuotes(s){
  let out='';
  let i=0;
  let inStr=false;
  let esc=false;
  while(i<s.length){
    const c=s[i];
    if(inStr){
      if(esc){out+=c;esc=false;i++;continue;}
      if(c==='\\'){out+=c;esc=true;i++;continue;}
      if(c!=='"'){out+=c;i++;continue;}
      let j=i+1;
      while(j<s.length&&/[\s\n\r\t]/.test(s[j]))j++;
      const n=s[j];
      if(!n||n===','||n===':'||n==='}'||n===']'){
        inStr=false;
        out+=c;
        i++;
        continue;
      }
      out+='\\"';
      i++;
      continue;
    }
    out+=c;
    if(c==='"')inStr=true;
    i++;
  }
  if(inStr)out+='"';
  return out;
}

/** Zamień '...' na "..." poza stringami JSON (Claude czasem daje JS-owy styl). */
function aplNormalizeSingleQuotes(input){
  let s=String(input||'');
  let out='';
  let inDbl=false,inSgl=false,esc=false;
  for(let i=0;i<s.length;i++){
    const c=s[i];
    if(inDbl){
      out+=c;
      if(esc){esc=false;continue;}
      if(c==='\\'){esc=true;continue;}
      if(c==='"')inDbl=false;
      continue;
    }
    if(inSgl){
      if(esc){out+=c;esc=false;continue;}
      if(c==='\\'){out+='\\';esc=true;continue;}
      if(c==="'"){out+='"';inSgl=false;continue;}
      if(c==='"'){out+='\\"';continue;}
      out+=c;
      continue;
    }
    if(c==='"'){inDbl=true;out+=c;continue;}
    if(c==="'"){inSgl=true;out+='"';continue;}
    out+=c;
  }
  if(inSgl)out+='"';
  return out;
}

/** Dopisz cudzysłowy do niecytowanych kluczy: {planName: → {"planName": */
function aplQuoteBareKeys(input){
  let s=String(input||'');
  let out='';
  let inStr=false,esc=false;
  for(let i=0;i<s.length;i++){
    const c=s[i];
    if(inStr){
      out+=c;
      if(esc){esc=false;continue;}
      if(c==='\\'){esc=true;continue;}
      if(c==='"')inStr=false;
      continue;
    }
    if(c==='"'){inStr=true;out+=c;continue;}
    if((c==='{'||c===','||c==='[') ){
      out+=c;
      let j=i+1;
      while(j<s.length&&/[\s\n\r\t]/.test(s[j])){out+=s[j];j++;}
      if(j<s.length&&/[A-Za-z_$]/.test(s[j])){
        const start=j;
        j++;
        while(j<s.length&&/[A-Za-z0-9_$]/.test(s[j]))j++;
        let k=j;
        while(k<s.length&&/[\s\n\r\t]/.test(s[k]))k++;
        if(s[k]===':'){
          out+='"'+s.slice(start,j)+'"';
          i=j-1;
          continue;
        }
      }
      i=j-1;
      continue;
    }
    out+=c;
  }
  return out;
}

function aplRepairJsonText(input){
  let s=String(input||'')
    .replace(/```(?:json)?/gi,'')
    .replace(/[\u201C\u201D\u00AB\u00BB]/g,'"')
    .replace(/[\u2018\u2019]/g,"'")
    .trim();
  s=aplExtractJsonObject(s);
  s=aplNormalizeSingleQuotes(s);
  s=aplQuoteBareKeys(s);
  s=aplEscapeInnerQuotes(s);

  let inStr=false,esc=false;
  for(let i=0;i<s.length;i++){
    const c=s[i];
    if(inStr){
      if(esc){esc=false;continue;}
      if(c==='\\'){esc=true;continue;}
      if(c==='"')inStr=false;
    }else if(c==='"')inStr=true;
  }
  if(inStr)s+='"';

  const isWs=c=>c===' '||c==='\n'||c==='\r'||c==='\t';
  let out='';
  inStr=false;esc=false;
  let lastSig='';
  let lit='';
  const flushLit=()=>{
    if(!lit)return;
    out+=lit;
    lastSig=lit[lit.length-1];
    lit='';
  };
  const maybeComma=()=>{
    if(lastSig==='}'||lastSig===']'||lastSig==='"'||(lastSig>='0'&&lastSig<='9')||lastSig==='e'||lastSig==='l'){
      // e/l tylko po pełnym true/false/null
      if(lastSig==='e'||lastSig==='l'){
        const tail=out.slice(-5);
        if(!/(true|false|null)$/.test(tail))return;
      }
      out+=',';
    }
  };
  for(let i=0;i<s.length;i++){
    const c=s[i];
    if(inStr){
      flushLit();
      out+=c;
      if(esc){esc=false;continue;}
      if(c==='\\'){esc=true;continue;}
      if(c==='"'){inStr=false;lastSig='"';}
      continue;
    }
    if(isWs(c)){flushLit();out+=c;continue;}
    if(c===','){
      flushLit();
      out=out.replace(/,(\s*)$/,'$1');
      out+=c;
      lastSig=',';
      continue;
    }
    if(c==='"'){
      flushLit();
      maybeComma();
      inStr=true;
      out+=c;
      lastSig='"';
      continue;
    }
    if(c==='}'||c===']'){
      flushLit();
      out=out.replace(/,(\s*)$/,'$1');
      out+=c;
      lastSig=c;
      continue;
    }
    if(c==='{'||c==='['){
      flushLit();
      maybeComma();
      out+=c;
      lastSig=c;
      continue;
    }
    if(c===':'){
      flushLit();
      out+=c;
      lastSig=':';
      continue;
    }
    if(c==='-'||(c>='0'&&c<='9')||c==='.'||c==='e'||c==='E'||c==='+'||/[a-zA-Z_$]/.test(c)){
      if(!lit)maybeComma();
      lit+=c;
      continue;
    }
    flushLit();
    out+=c;
    lastSig=c;
  }
  flushLit();

  inStr=false;esc=false;
  const stack=[];
  for(let i=0;i<out.length;i++){
    const c=out[i];
    if(inStr){
      if(esc){esc=false;continue;}
      if(c==='\\'){esc=true;continue;}
      if(c==='"')inStr=false;
      continue;
    }
    if(c==='"'){inStr=true;continue;}
    if(c==='{')stack.push('}');
    else if(c==='[')stack.push(']');
    else if(c==='}'||c===']')stack.pop();
  }
  while(stack.length)out+=stack.pop();
  return out.replace(/,(\s*[}\]])/g,'$1').replace(/,\s*,+/g,',');
}

function aplParsePlanJson(raw){
  const attempts=[
    ()=>JSON.parse(aplRepairJsonText(raw)),
    ()=>JSON.parse(aplEscapeInnerQuotes(aplExtractJsonObject(String(raw||'').replace(/```(?:json)?/gi,'').trim()))),
    ()=>{
      const clean=String(raw||'').replace(/```(?:json)?/gi,'').trim();
      const m=clean.match(/\{[\s\S]*\}/);
      if(!m)throw new Error('Brak JSON w odpowiedzi AI');
      return JSON.parse(aplRepairJsonText(m[0]));
    }
  ];
  let lastErr=null;
  for(const tryParse of attempts){
    try{return aplNormalizeGeneratedPlan(tryParse());}catch(e){lastErr=e;}
  }
  throw lastErr||new Error('Nie udało się sparsować planu AI');
}
function aplNormalizeGeneratedPlan(plan){
  if(!plan||typeof plan!=='object')return plan;
  if((!Array.isArray(plan.days)||!plan.days.length)&&Array.isArray(plan.workout_plan))plan.days=plan.workout_plan;
  if(!plan.mezocycle_overview&&plan.summary)plan.mezocycle_overview=plan.summary;
  if(!plan.summary&&plan.mezocycle_overview)plan.summary=plan.mezocycle_overview;
  const notes=plan.adaptation_notes||plan.adaptationNotes||'';
  if(notes)plan.adaptation_notes=notes;
  if(!Array.isArray(plan.weekly_progression_schema)&&plan.weeklyProgressionSchema)plan.weekly_progression_schema=plan.weeklyProgressionSchema;
  // Starsze odpowiedzi AI opisywały drop set wyłącznie w notes. Migrujemy je do
  // pól, które potrafi wykonać i pokazać aplikacja klienta.
  (plan.days||[]).forEach(day=>(day.exercises||[]).forEach(ex=>{
    if(!ex||typeof ex!=='object')return;
    const text=String(ex.notes||ex.note||'').toLowerCase();
    if(!ex.drop&&!/drop[ -]?set/.test(text))return;
    ex.drop=Math.min(2,Math.max(1,parseInt(ex.drop,10)||1));
    if(!ex.dropStep)ex.dropStep='25%';
  }));
  (plan.days||[]).forEach(day=>(day.exercises||[]).forEach(ex=>{
    if(!ex||typeof ex!=='object')return;
    const methods=typeof exerciseIntensificationMethods==='function'?exerciseIntensificationMethods(ex):[];
    if(methods.length)ex.intensification=methods;
    if(methods.some(m=>m.type==='drop_set')){ex.drop=Math.min(2,Math.max(1,parseInt(ex.drop,10)||1));if(!ex.dropStep)ex.dropStep='25%';}
    if(methods.some(m=>m.type==='rest_pause')&&!ex.rp)ex.rp=1;
    if(methods.some(m=>m.type==='cluster_set')&&!ex.cluster)ex.cluster=1;
  }));
  return plan;
}
window.aplNormalizeGeneratedPlan=aplNormalizeGeneratedPlan;
window.aplExtractJsonObject=aplExtractJsonObject;
window.aplEscapeInnerQuotes=aplEscapeInnerQuotes;
window.aplNormalizeSingleQuotes=aplNormalizeSingleQuotes;
window.aplQuoteBareKeys=aplQuoteBareKeys;
window.aplRepairJsonText=aplRepairJsonText;
window.aplParsePlanJson=aplParsePlanJson;

async function aplAnthropicRequest(payload,maxRetries=3){
  const url=typeof W!=='undefined'?W:'https://anthropic-proxy.teamprogress2018.workers.dev/';
  let lastStatus=0;
  let lastBody='';
  for(let attempt=0;attempt<=maxRetries;attempt++){
    if(attempt>0){
      await new Promise(r=>setTimeout(r,attempt*4000));
      if((lastStatus===524||lastStatus===503||lastStatus===429)&&payload.max_tokens>2800){
        payload.max_tokens=Math.max(2800,payload.max_tokens-800);
      }
      if(lastStatus===400&&payload.max_tokens>2400){
        payload.max_tokens=Math.max(2400,Math.floor(payload.max_tokens*0.75));
      }
    }
    const resp=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
    lastStatus=resp.status;
    if(resp.ok){
      const data=await resp.json();
      if(data?.error)throw new Error(data.error.message||String(data.error));
      return data;
    }
    try{lastBody=await resp.text();}catch(e){lastBody='';}
    try{console.warn('aplAnthropicRequest fail',lastStatus,String(lastBody||'').slice(0,240));}catch(e){}
    const retryable=lastStatus===429||lastStatus===503||lastStatus===524||lastStatus===502||lastStatus===400;
    if(attempt===maxRetries||!retryable){
      if(lastStatus===400)throw new Error('Żądanie AI odrzucone (status 400). Spróbuj krótszego planu lub mniejszej liczby dni.');
      if(lastStatus===429||lastStatus===503||lastStatus===524)throw new Error('Serwer AI przeciążony (status '+lastStatus+') po '+(attempt+1)+' próbach.');
      throw new Error('Błąd API AI (status '+lastStatus+')'+(lastBody?' — '+String(lastBody).slice(0,120):''));
    }
  }
}

function aplSetGenProgress(msg){
  const el=document.getElementById('apl-gen-status');
  if(el)el.textContent=msg;
  if(typeof plivProgress==='function')plivProgress(msg);
}

// Twarda, programistyczna gwarancja poprawnej kolejności ćwiczeń — niezależna od tego,
// czy model AI zastosował się do instrukcji w prompcie. Grupuje ćwiczenia tej samej
// partii razem (stabilnie, wg kolejności pierwszego wystąpienia), zachowując ćwiczenia
// priorytetowe na początku sesji.
function aplNormalizeMuscleCategory(ex){
  // Najpierw partia z pola muscleGroup, nazwa dopiero, gdy partii nie rozpoznano:
  // „Wiosłowanie (klatka piersiowa na ławce)” czy „Ściąganie drążka do klatki” to plecy, nie klatka.
  const group=String(ex.muscleGroup||'').toLowerCase();
  if(group.trim()){
    // „Triceps / klatka” = triceps: liczy się partia wymieniona pierwsza.
    const byGroup=aplMuscleCategoryOf(group,true);
    if(byGroup!=='inne')return byGroup;
  }
  return aplMuscleCategoryOf((group+' '+String(ex.name||'')).toLowerCase());
}
function aplMuscleCategoryOf(blob,firstMention){
  const categories=[
    ['klatka',/klatk|piersiow|^chest\b/],
    ['plecy',/plec|grzbiet|najszersz|^back\b|\blats?\b/],
    ['barki',/bark|naramien|shoulder|delt/],
    ['biceps',/biceps|dwug[łl]ow[ya]? ramien/],
    ['triceps',/triceps|tr[óo]jg[łl]ow/],
    ['posladki',/po[śs]ladk|hip thrust|glute/],
    ['nogi',/\bnog|\bnóg|czworog[łl]ow|dwug[łl]ow.*uda|\buda\b|udow|kulszow|przysiad|wykrok|leg press|quad|hamstring|^legs?\b/],
    ['lydki',/[łl]ydk|calf/],
    ['core',/brzuch|\bcore\b|skos.*brzuch|abs\b/],
  ];
  if(firstMention){
    let best='inne',at=Infinity;
    for(const [key,re] of categories){ const m=re.exec(blob); if(m&&m.index<at){at=m.index;best=key;} }
    return best;
  }
  for(const [key,re] of categories){ if(re.test(blob))return key; }
  return 'inne';
}

function aplRegroupExercisesByMuscle(plan,client){
  (plan.days||[]).forEach(day=>{
    const exs=day.exercises||[];
    if(exs.length<3)return;

    const seenOrder=[],groups={};
    exs.forEach(ex=>{
      const cat=aplNormalizeMuscleCategory(ex);
      if(!groups[cat]){groups[cat]=[];seenOrder.push(cat);}
      groups[cat].push(ex);
    });
    day.exercises=seenOrder.flatMap(cat=>groups[cat]);
  });
}

/** Reguły z książek (knowledge/books) dobrane do parametrów planu i ograniczeń klienta — ze wszystkich książek treningowych, z oznaczeniami [K1…]. */
function aplBooksContext(p){
  const empty={all:'',training:'',sources:[],sel:null,key:()=>''};
  if(typeof booksKbPlanSelect!=='function'||typeof booksKbPlanPrompt!=='function')return empty;
  const levelWords={poczatkujacy:'początkujący',sredni:'średnio zaawansowany',zaawansowany:'zaawansowany'};
  const ageNum=parseInt(p.age,10);
  const w=parseFloat(p.weight),h=parseFloat(p.height);
  const bmi=w>0&&h>0?w/Math.pow(h/100,2):0;
  const query=[p.goal,levelWords[p.level]||p.level,p.method,p.days?p.days+' dni treningi w tygodniu':'',p.progression,
    (p.equipment||[]).join(' '),(p.intensify||[]).join(' '),p.notes,p.client&&p.client.goal].filter(Boolean).join(' ');
  const safetyQuery=[p.injuries,/kobiet/i.test(p.gender||'')?'kobiety':'',
    ageNum>=50?'starsi wiek osoby starsze':'',ageNum&&ageNum<18?'młodzież dzieci':'',
    bmi>=30?'otyłość nadwaga BMI':bmi>=25?'nadwaga':'',
    p.level==='poczatkujacy'?'początkujący':''].filter(Boolean).join(' ');
  const sel=booksKbPlanSelect({query,safetyQuery,progression:p.progression,level:p.level,
    nutritionQuery:p.goal+' '+(p.notes||'')+' białko kalorie',maxChars:16000});
  if(!sel.rules.length)return empty;
  const text=booksKbPlanPrompt(sel);
  const keyOf={};sel.rules.forEach(r=>{keyOf[r.ref]=r.key;});
  const byBook=new Map();
  sel.rules.forEach(r=>{
    const label=r.cite.replace(/, s\. .*$/,'').replace(/^Progress Live, reguła ostrożności \(nie z książki\); temat: /,'');
    if(!byBook.has(label))byBook.set(label,[]);
    byBook.get(label).push(r.id);
  });
  const sources=Array.from(byBook.entries()).map(([label,ids])=>label+' (reguły: '+ids.slice(0,8).join(', ')+(ids.length>8?'…':'')+')');
  return{all:text,training:text,sources,sel,key:ref=>keyOf[ref]?'['+keyOf[ref]+']':''};
}

/** Skąd biorą się zasady progresji: reguły z książek albo metoda spoza bazy (Smolov, 5/3/1). */
function aplProgressionBookNote(bookCtx,prog,method){
  if(prog==='smolov'||method==='Smolov'||method==='531')
    return ' (Metoda spoza bazy książek — schemat ustawiony w aplikacji na wybór trenera. Zapisz to w "rationale.uncertainties"; objętość pozostałych partii, przerwy i bezpieczeństwo opieraj na regułach z książek.)';
  const anchors=(typeof PLAN_ANCHORS!=='undefined'&&PLAN_ANCHORS[prog])||[];
  const keys=anchors.map(r=>bookCtx.key(r)).filter(Boolean).join('');
  return keys?' Podstawa w książkach: '+keys+'.':'';
}

/** Sprawdza oznaczenia reguł w planie i zapisuje, na których regułach z książek plan się opiera. */
function aplApplyBookRefs(plan,bookCtx){
  if(!plan||!bookCtx||!bookCtx.sel||typeof booksKbValidatePlanRefs!=='function')return;
  const check=booksKbValidatePlanRefs(plan,bookCtx.sel);
  if(!plan.rationale||typeof plan.rationale!=='object'||Array.isArray(plan.rationale))plan.rationale={};
  ['sources','reasoning','clientData','uncertainties','reviewTriggers'].forEach(k=>{
    if(Array.isArray(plan.rationale[k]))plan.rationale[k]=plan.rationale[k].filter(x=>typeof x==='string'&&x.trim());
  });
  plan.rationale.bookSources=bookCtx.sources;
  plan.bookRules=check.used.map(r=>({label:r.label,ref:r.ref,cite:r.cite,status:r.status,topic:r.topic,text:String(r.text).slice(0,260)}));
  const training=check.used.filter(r=>r.topic!=='żywienie');
  plan.bookCoverage={
    offered:bookCtx.sel.books.length,
    total:bookCtx.sel.trainingBooks.length,
    used:Array.from(new Set(training.map(r=>r.book))).length,
    removedRefs:check.removed
  };
}

async function aplGenerate(){
  if(aplGenerating)return;
  if(typeof gwbGenerating==='function')gwbGenerating();
  const goal=aplGetVal('apl-goals');
  const level=aplGetVal('apl-levels');
  const method=aplGetVal('apl-methods');
  const days=aplGetVal('apl-days');
  const duration=aplGetVal('apl-duration');
  const weeks=aplGetVal('apl-weeks');
  const equipment=aplGetMulti('apl-equipment');
  const intensify=aplGetMulti('apl-intensify');
  const age=document.getElementById('apl-age').value;
  const weight=document.getElementById('apl-weight').value;
  const height=document.getElementById('apl-height').value;
  const gender=document.getElementById('apl-gender').value;
  const injuries=document.getElementById('apl-injuries').value;
  const pharmaStatus=document.getElementById('apl-pharma-status')?.value||'';
  const pharmaDetails=document.getElementById('apl-pharma-details')?.value||'';
  const notesRaw=document.getElementById('apl-notes')?.value||'';
  const notes=String(notesRaw).replace(/<!--\/?APL-AUTO-STRUCT-->/g,'').replace(/\n{3,}/g,'\n\n').trim()+(typeof gwbRulesPrompt==='function'?gwbRulesPrompt():'');
  const freqReq=typeof aplFrequencyRequest==='function'?aplFrequencyRequest(notesRaw,method,days):null;
  const cid=document.getElementById('apl-client').value;
  const client=cid?CL.find(x=>x.id===cid):null;
  const sportBg=typeof readSportBackgroundFrom==='function'?readSportBackgroundFrom('apl'):null;
  if(typeof aplPersistClientForm==='function')aplPersistClientForm();

  // anatomia i biomechanika
  const femur=document.getElementById('apl-femur')?.value||'';
  const wingspan=document.getElementById('apl-wingspan')?.value||'';
  const ankle=document.getElementById('apl-ankle')?.value||'';
  const pelvis=document.getElementById('apl-pelvis')?.value||'';
  const asymmetry=document.getElementById('apl-asymmetry')?.value||'';

  // styl zycia
  const job=document.getElementById('apl-job')?.value||'';
  const standingPattern=document.getElementById('apl-standing-pattern')?.value||'';
  const jobDetail=document.getElementById('apl-job-detail')?.value||'';
  const sleepLabels=['fatalna','słaba','średnia','dobra','świetna'];
  const stressLabels=['niski','lekki','średni','wysoki','bardzo wysoki'];
  const sleep=sleepLabels[(document.getElementById('apl-sleep')?.value||3)-1];
  const stress=stressLabels[(document.getElementById('apl-stress')?.value||3)-1];

  // progresja
  const progression=aplGetVal('apl-progression')||'ai';

  const weeksNum = parseInt(weeks)||8;
  const weekKeys = ['w1','w2','w3','w4','w5','w6','w7','w8','w9','w10','w11','w12'].slice(0,weeksNum);
  const phasesMap=typeof aplPhasesForPlan==='function'?aplPhasesForPlan(method,weeksNum,weekKeys,goal):{};
  const hypertrophyGoal=typeof aplIsHypertrophyGoal==='function'&&aplIsHypertrophyGoal(goal);
  const vt=aplVolumeTarget(level,duration,document.getElementById('apl-pharma-status')?.value||'');
  // Wywiad przed planem: objętość startowa z rekomendacji (np. niższa przy słabym śnie / wysokim stresie).
  if(typeof plivVolumeOverride==='function')plivVolumeOverride(vt);

  if(!goal||!level||!method||!days){
    notify('⚠ Uzupełnij wymagane pola!');return;
  }

  aplGenerating=true;
  ['apl-gen-btn2'].forEach(id=>{
    const b=document.getElementById(id);
    if(b){b.disabled=true;b.textContent='⏳ Generuję...';}
  });

  const res=document.getElementById('apl-result');
  res.innerHTML=`<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:400px;gap:20px;">
    <div style="width:56px;height:56px;border-radius:16px;background:var(--adim);display:flex;align-items:center;justify-content:center;">
      <div class="ai-dot" style="width:16px;height:16px;"></div>
    </div>
    <div style="font-family:'Bebas Neue',sans-serif;font-size:20px;letter-spacing:2px;color:var(--accent);">AI generuje plan...</div>
    <div id="apl-gen-status" style="font-size:12px;color:var(--muted);max-width:320px;text-align:center;line-height:1.7;">Analizuję parametry i tworzę plan ${method} na ${weeks} tygodni… To zwykle trwa 60–90 sekund.</div>
    <div style="display:flex;gap:6px;">${[0,1,2].map(i=>`<div style="width:8px;height:8px;border-radius:50%;background:var(--accent);animation:pulse 1s ${i*0.2}s infinite;"></div>`).join('')}</div>
  </div>`;

  const progressionInstructions={
    linear:'PROGRESJA LINIOWA: każdy tydzień +2.5-5kg przy tych samych seriach i powtórzeniach.',
    dup:hypertrophyGoal
      ?'DUP w STREFIE HIPERTROFII: A 6–8 (złożone), B 8–12, C 12–15 (izolacje). ZAKAZ 1–5 powtórzeń i faz siły maksymalnej.'
      :'DUP (Daily Undulating Periodization): każda sesja inne zakresy — A: 4-6 powt. (siła), B: 8-12 (hipertrofia), C: 15-20 (wytrzymałość).',
    wave:'FALUJĄCA TYGODNIOWA: tygodnie nieparzyste = wyższa objętość RPE 7-8, parzyste = wyższa intensywność RPE 8-9.',
    block:hypertrophyGoal
      ?'BLOK HIPERTROFII: tyg. 1–3 Akumulacja I (RIR 2–3, 8–12 powt.), tyg. 4–6 Akumulacja II (RIR 1–2, drop-set/rest-pause na izolacjach), tyg. 7 Pik objętości (RIR 0–1), tyg. 8 Deload (objętość −40–50%, RIR 3–4). Bez faz 1–3 powt.'
      :'BLOKOWA: pierwsze tygodnie Akumulacja (10-15 powt. RPE 6-7), środkowe Intensyfikacja (6-8 powt. RPE 8-9), ostatni tydzień Deload, potem Realizacja.',
    double:'PODWÓJNA PROGRESJA: dodawaj 1 powt./tydzień do górnego zakresu, potem +2.5-5kg i reset do dolnego zakresu powtórzeń.',
    smolov:'SMOLOV (przysiad): cykl bazowy 3 tyg., w KAŻDYM tygodniu 4 dni przysiadu — 4×9 @70%, 5×7 @75%, 7×5 @80%, 10×3 @85% 1RM; tydz. 2 i 3 po +5 kg; tydz. 4 lżej i test 1RM (dostosuj do długości planu). Reszta ciała: utrzymanie, bez dokładania objętości nóg poza przysiadami Smolova. Deload po cyklu.',
  };
  const methodDefaultProg=APL_METHOD_PROGRESSION[method]||'linear';
  const effectiveProg=progression==='ai'?methodDefaultProg:progression;
  const progressionInstruction = progression==='ai'
    ? ('AI dobiera progresję — dla metody „'+method+'” domyślnie: '+progressionInstructions[effectiveProg||'linear']+'. Uzasadnij wybór w polu "periodization".')
    : progressionInstructions[effectiveProg]||progressionInstructions.linear;
  const structureHint=typeof aplMethodStructureHint==='function'?aplMethodStructureHint(method):'';

  const wuEx = `[{"name":"Krążenia ramion","emoji":"🔄","sets":"2x","reps":"15","note":"mobilizacja"},{"name":"Aktywacja pośladków z gumą","emoji":"🍑","sets":"2x","reps":"12","note":"aktywacja"}]`;

  if(typeof kbPrepareResearch==='function')await kbPrepareResearch();
  if(typeof booksKbLoad==='function')await booksKbLoad();
  const bookCtx=aplBooksContext({goal,level,method,days,duration,progression:effectiveProg,equipment,intensify,notes,injuries,age,gender,weight,height,pharmaStatus,client});
  const systemPrompt=`Jesteś trenerem personalnym, który programuje trening na podstawie książek z bazy wiedzy trenera (sekcja WIEDZA Z KSIĄŻEK TRENERA — PODSTAWA PLANU na końcu). Tworzysz szczegółowe plany treningowe w języku polskim.
KOLEJNOŚĆ WAŻNOŚCI: 1) bezpieczeństwo klienta, poufność i wybory trenera (metoda, liczba dni, sprzęt, metody intensyfikacji); 2) reguły z książek z oznaczeniem [K…]; 3) domyślne ustawienia aplikacji. Każdą liczbę w planie (serie, powtórzenia, RIR/RPE, przerwy, częstotliwość, progresja) opieraj w miarę możliwości na regule z książki i podaj jej oznaczenie.

WAŻNE — odpowiedz TYLKO w formacie JSON (bez żadnego dodatkowego tekstu, bez markdown, bez \`\`\`):
{
  "planName": "Nazwa planu",
  "summary": "3–5 zdań dla trenera początkującego: dlaczego ta metoda, dlaczego taka objętość serii, dlaczego ten RPE/zakres powtórzeń dla poziomu klienta — z oznaczeniami reguł z książek [K…]",
  "rationale": {
    "clientData": ["Wyłącznie fakty podane w danych klienta, istotne dla wyboru planu"],
    "reasoning": ["Krótko: jaka decyzja, na podstawie którego faktu lub reguły z książki [K…] i dlaczego"],
    "uncertainties": ["Brakujące dane i założenia, które trener powinien sprawdzić"],
    "reviewTriggers": ["Kiedy ponownie ocenić plan na podstawie realizacji i informacji od klienta"],
    "sources": ["Tylko źródła faktycznie dostarczone w kontekście: reguła z książki jako krótki opis z oznaczeniem, np. 'Objętość 10–20 serii na partię tygodniowo [K1]', albo badanie (tytuł i PMID, DOI lub adres). Jeśli brak pasującego źródła, pusta lista."]
  },
  "method": "Nazwa metody",
  "weeks": ${weeksNum},
  "daysPerWeek": liczba,
  "sessionDuration": liczba_minut,
  "periodization": "Opis periodyzacji (np. progresja liniowa 2.5kg/tyg)",
  "mezocycle_overview": "Krótkie podsumowanie założeń 8-tygodniowego bloku hipertrofii (akumulacja → pik → deload, bez faz siły 1–3 powt.)",
  "weekly_progression_schema": [
    {"week":1,"phase":"Akumulacja I","rir":"2–3","reps":"8–12","volume":"100%","notes":"Baza objętości"}
  ],
  "deload": "Opis tygodnia deload (co ile tygodni i jak)",
  "warmup": "Ogólny protokół rozgrzewki 5-8 min (opis tekstowy, ponad sesjami)",
  "cooldown": "Protokół cool-down / schłodzenia",
  "nutritionTip": "Krótka wskazówka żywieniowa dopasowana do celu — tylko z reguł żywieniowych z książek (z oznaczeniem reguły); bez nich ogólna uwaga bez liczb",
  "days": [
    {
      "dayName": "Dzień 1 — Push / Klatka, barki, triceps",
      "focus": "Klatka piersiowa, barki, triceps",
      "warmupExercises": ${wuEx},
      "exercises": [
        {
          "name": "Wyciskanie sztangi leżąc (płaskie)",
          "notes": "Ćwiczenie bazowe — priorytet siłowy, uwaga techniczna",
          "muscleGroup": "Klatka",
          "sets": "4",
          "reps": "8-10",
          "rest": "90s",
          "rpe": "7",
          "rir": "3",
          "kg": "60",
          "tempo": "3-1-1-0",
          "drop": "1 albo pusty string — tylko gdy trener wybrał Drop-sety",
          "dropStep": "25% albo 10kg — pusty string bez drop setu",
          "intensification": [{"type":"drop_set","protocol":"Ostatnia seria: bez przerwy zmniejsz ciężar o 25% i wykonaj 8–12 powtórzeń","weeks":[5,6,7]}]
        }
      ]
    }
  ],
  "progressionRules": ["Regułą 1", "Reguła 2"],
  "keyExercises": ["Ćwiczenie kluczowe 1", "Ćwiczenie kluczowe 2"],
  "weeklyVolume": {"chest":"12 serii","back":"14 serii","legs":"16 serii","shoulders":"10 serii","arms":"8 serii"},
  "adaptation_notes": "Zmniejszono objętość nóg o ~25% przez 3× Nordic walking 8–10 km; dodano deskę kopenhaską i uginanie nordyckie pod mecz w niedzielę. Ciężkie nogi we wt/śr, nie w sobotę.",
  "workout_plan": "(alias opcjonalny — to samo co days)"
}

Podaj wartości TYLKO dla tygodnia 1 (bazowe). Pole "kg" podaj jako sam SUGEROWANY CIĘŻAR STARTOWY W KG (liczba, np. "60"), albo pusty string jeśli niemożliwe do oszacowania — resztę tygodni (progresję) obliczy aplikacja automatycznie na podstawie wybranej metody progresji.

WARMUP KAŻDEJ SESJI: "warmupExercises" to lista DOKŁADNIE 3 ćwiczeń mobilizacyjno-aktywacyjnych SPECYFICZNYCH dla tej sesji (nie ogólnikowych), z polami name/emoji/sets/reps/note.

FAZY TYGODNI (skopiuj do "weekly_progression_schema"; aplikacja liczy serie/RIR na tyg. 2+): ${JSON.stringify(phasesMap)}


METODA PROGRESJI (obowiązkowa): ${progressionInstruction}${aplProgressionBookNote(bookCtx,effectiveProg,method)}
${structureHint?`\nSTRUKTURA METODY (obowiązkowa): ${structureHint}`:''}

=== DOMYŚLNE USTAWIENIA APLIKACJI (nie z książek) ===
Poniższe zasady to ustawienia domyślne Progress Live. Stosuj je, gdy reguły z książek nie rozstrzygają sprawy. Słowa „obowiązkowe”, „STRICT” i „krytyczne” w tej sekcji znaczą: obowiązuje, chyba że reguła z książki [K…] mówi inaczej — wtedy wybierz regułę z książki i zapisz zmianę w "rationale.reasoning". Wyjątek: bezpieczeństwo klienta, poufność i format JSON obowiązują zawsze.

PPL PRZY 4 SESJACH (OBOWIĄZKOWE): nie resetuj splitu po niedzieli. Zapisz w "periodization" i "summary" kolejkę Push → Pull → Legs: tydzień 1 Push/Pull/Legs/Push, tydzień 2 Pull/Legs/Push/Pull, tydzień 3 Legs/Push/Pull/Legs. Nie dokładaj drugiego Pull i Legs w tym samym tygodniu kosztem nadmiernej objętości Push.
KONTROLA OBJĘTOŚCI DLA NATURALNEGO PLANU 4-SESYJNEGO / KLIENTA 50+: zacznij konserwatywnie. Klatka 12–16 serii bezpośrednich/tydzień, boczny bark jako priorytet 8–10, biceps 8–10, triceps 8–10, czworogłowe 8–12, tył uda 6–10, pośladki 8–12. Dzień nóg: maks. 6 głównych ćwiczeń plus core; akcesoria zwykle 2–3 serie. Nie używaj dwóch podobnych unoszeń bokiem ani trzech wyciskań klatki w jednym dniu bez jawnej specjalizacji.
LIMIT SESJI PUSH: maks. 5 ćwiczeń głównych plus opcjonalnie core. W typowym dniu Push daj najwyżej 2 wyciskania dla klatki i 1 rozpiętkę, łącznie zwykle 6–8 serii bezpośrednich klatki. Boczny bark: zwykle 4–6 serii bezpośrednich na sesję, nie dwa niemal identyczne warianty unoszeń. Priorytet oznacza lepszą kolejność, technikę i progresję — nie automatyczne dokładanie serii.
NAZEWNICTWO BIOMECHANICZNE: nie używaj jako celu mięśniowego określeń „wewnętrzna”, „środkowa”, „górna” ani „dolna klatka”. Używaj „piersiowy większy” i opisuj wariant przez kąt ławki, tor ramienia albo profil oporu. Nie twierdź, że jeden przyrząd daje zawsze „lepszą aktywację” — opisuj, co zmienia linka, maszyna lub hantle.
ZAKRESY POWTÓRZEŃ (wybór trenera przy budowie masy): zacznij od podobnych zakresów w całym planie — wielostawy 8–10, pozostałe ćwiczenia 10–12, a wyżej (12–15) tylko partie, które lubią więcej powtórzeń: łydki, bok i tył barku, brzuch. Powtórzenia rosną z progresją (aplikacja dolicza je w kolejnych tygodniach). Przy innych celach: wielostawy zwykle 6–12, stabilne maszyny 8–15, izolacje 12–20. Nie używaj wysokich powtórzeń jako powodu do nieograniczonego zwiększania liczby serii.

OBJĘTOŚĆ Z KSIĄŻEK (punkt odniesienia, nie obowiązkowe minimum): 10–20 trudnych serii na partię lub wzorzec ruchu tygodniowo ${bookCtx.key('hipertrofia-schoenfeld P2')}${bookCtx.key('piramida-treningu-helms P4')}; początkujący ok. 10–12 serii, 2–3× w tygodniu ${bookCtx.key('piramida-treningu-helms R1')}; zaawansowani bliżej górnej granicy ${bookCtx.key('hipertrofia-schoenfeld P2')}; większość serii RIR 1–2 ${bookCtx.key('hipertrofia-schoenfeld P5')}. Dla osoby 50+ i planu z czterema sesjami nadrzędne są niższe, konserwatywne zakresy podane wyżej.
POUFNOŚĆ: status farmakologiczny i szczegóły są wyłącznie kontekstem trenera. Nie umieszczaj ich w żadnym polu odpowiedzi JSON. Nie zwiększaj objętości, ciężaru ani częstotliwości na podstawie samego statusu. Dobieraj je według stażu, wykonania i regeneracji.

OBOWIĄZKOWA WERYFIKACJA PRZED ZWRÓCENIEM JSON: Dla każdej partii zsumuj w pamięci serie robocze ze wszystkich dni tygodnia (licz tylko ćwiczenia, gdzie ta partia jest głównym celem). Pole "weeklyVolume" musi odzwierciedlać faktyczną sumę, nie szacunek. Nie dodawaj ćwiczenia tylko po to, aby dobić do MEV: najpierw sprawdź czas sesji, staż, wiek, regenerację, priorytety oraz konserwatywne limity objętości.
SZCZEGÓLNA UWAGA przy podziałach Upper/Lower, Push/Pull/Legs: licz sumę tygodniową, ale nie próbuj wyrównywać nierównego układu czterech sesji przez przeładowanie pojedynczego dnia. Zachowaj rotację kolejki PPL między tygodniami.

METODY INTENSYFIKACJI DOSTĘPNE (zaznaczone przez trenera): ${intensify.length?intensify.join(', '):'brak — standardowe serie proste'}. To lista metod do wyboru, nie obowiązek użycia każdej. Dobierz zwykle 1–2 pasujące metody na trening i rozłóż je oszczędnie. Każdą używaną metodę MUSISZ zapisać w polu konkretnego ćwiczenia "intensification" jako listę obiektów {"type":"nazwa_typu","protocol":"dokładna instrukcja dla klienta","weeks":[numery tygodni]}. Pole "weeks" mówi, w których tygodniach planu metoda obowiązuje (np. [3,4,5,6,7]); metody mogą się zmieniać w trakcie cyklu (np. tydz. 1–3 bez metody, 4–5 rest-pause, 6–7 drop set), a w tygodniu deload nie stosuj żadnej metody. Użyj wyłącznie: drop_set, mechanical_drop_set, rest_pause, myo_reps, superset, combined_sets, giant_set, partial_reps, one_and_half, cluster_set, eccentric, hiit. "protocol" ma jasno wskazać co robi klient, w której serii i — gdy dotyczy — drugie ćwiczenie, czas lub liczbę powtórzeń. Gdy używasz drop_set, dodatkowo MUSISZ wpisać "drop":"1" oraz "dropStep":"25%"; przy rest_pause wpisz "rp":"1", a przy cluster_set "cluster":"1". Nie wpisuj metody wyłącznie w notes. Stosuj tylko metodę zaznaczoną przez trenera.
SCHEMATY METOD: Drop-set = po serii zmniejsz ciężar o ok. 20–30% i kontynuuj; najwyżej 1–2 zrzuty. Rest-pause = seria blisko upadku, 15–25 s przerwy, następnie 1–3 krótkie dogrywki po kilka powtórzeń. Myo-reps = seria aktywacyjna 12–20 powt. blisko upadku, 15–20 s przerwy, następnie 3–5 mini-serii po 3–5 powt.; zakończ, gdy nie utrzymasz celu lub techniki. Nie łącz rest-pause i myo-reps w jednym ćwiczeniu.
Drop-set mechaniczny = bez zmiany ciężaru przejdź do łatwiejszej dźwigni/ustawienia tego samego ruchu, zachowując kontrolę. Serie łączone / pre-exhaust = izolacja danej partii, po niej bezpośrednio ćwiczenie wielostawowe na tę samą partię; zmniejsz ciężar w drugim ćwiczeniu, jeśli technika lub wynik ucierpi. Seria gigant = 3 ćwiczenia tej samej partii kolejno; maksymalnie jeden taki blok na sesję. Powtórzenia częściowe w wydłużeniu = 4–8 kontrolowanych powtórzeń w bezbolesnym, wydłużonym fragmencie zakresu po pełnych powtórzeniach; tylko stabilne ćwiczenie i pełna kontrola. Powtórzenia 1,5 = pełne powtórzenie + połowa w wybranym zakresie, liczone jako jedno; odpowiednio zmniejsz ciężar. Serie klastrowe = podziel serię siłową na małe grupy (np. 4+4+4) z 15–30 s przerwy; zachowaj zapas i szybkość, nie doprowadzaj do upadku. Akcent ekscentryczny = opuszczanie przez 3–5 s; bez wymuszania pomocy partnera i bez dodatkowego przeciążenia ponad kontrolę ćwiczącego. Superseria antagonistyczna może łączyć partie przeciwstawne; HIIT/interwały dobieraj tylko do celu kondycja/atletyzm, a nie jako metodę hipertrofii.
OGRANICZENIA: techniki wydłużające serię (drop-set, rest-pause, myo-reps, gigant, częściowe) dawaj głównie w ostatniej serii stabilnej maszyny, wyciągu lub izolacji, nie w ciężkich przysiadach, martwym ciągu ani wyciskaniu bez asekuracji. Początkujący i osoby w rehabilitacji: nie planuj metod do upadku; jeśli ryzyko, ból lub ograniczenie techniki — pomiń metodę i zapisz zwykłą serię. Maksymalnie jedna metoda wydłużająca serię na ćwiczenie i nie stosuj ich na wszystkie ćwiczenia tej samej partii w jednej sesji. Serie klastrowe przypisuj głównie do celu siła/moc. W tygodniu deload usuń metody intensyfikacji. Nie zwiększaj nimi automatycznie tygodniowej objętości — zastępują standardową serię lub jej część. RPE/RIR to sposób dozowania wysiłku, nie technika do dopisania jako drop-set; umieść docelowe RIR w polu ćwiczenia.

UWZGLĘDNIJ ANATOMIĘ I BIOMECHANIKĘ KLIENTA przy doborze wariantów ćwiczeń (np. długa kość udowa → przysiad na maszynie hack/suwnicy zamiast klasycznego przysiadu ze sztangą; ograniczona mobilność skokowa → dodaj podkładki pod pięty lub zamień na wykroki; długie ramiona → węższy chwyt w wyciskaniu).

BEZPIECZEŃSTWO KLIENTA (OBOWIĄZKOWE ZAWSZE — ponad objętością i regułami z książek o objętości):
1. Uwzględnij WAŻĘ, BMI, kontuzje, wady postawy i analizę postawy z kontekstu użytkownika — plan NIE MOŻE szkodzić.
2. Przy wyższej masie ciała (≥95 kg lub BMI≥30): maszyny/stabilne warianty, bez plyometrii i skoków, konserwatywne kg i RPE.
3. Przy wadach postawy / bólu kręgosłupa / kolan / barków: stosuj zasady korekcyjne z kontekstu; unikaj ćwiczeń z ostrzeżeń analizy postawy.
4. W notes ćwiczeń dodaj krótką uwagę bezpieczeństwa, gdy wariant jest zmodyfikowany pod ograniczenie.

UWZGLĘDNIJ TŁO SPORTOWE: jeśli klient ma predyspozycję wytrzymałościową (bieganie, kolarstwo, pływanie, Nordic walking) — więcej pracy tlenowej, wyższe zakresy powtórzeń na start, mniejszy nacisk na maksymalne obciążenia siłowe. Jeśli dominacja siłowa (siłownia, kulturystyka) — szybsza progresja kg, niższe powtórzenia, mniej cardio.

AKTYWNOŚCI DODATKOWE (gdy podane w kontekście użytkownika): przeanalizuj każdą. Jeśli obciąża dane partie, zmniejsz na nie objętość na siłowni (serie / RIR) albo dodaj ćwiczenia kompensacyjne i prewencyjne. W polu "adaptation_notes" uzasadnij konkretnie (partie, %, ćwiczenia). Przy meczu w niedzielę nie planuj ciężkich nóg w sobotę ani w poniedziałek.

ZASADY HIPERTROFII (STRICT — obowiązują zawsze, zwłaszcza przy celu masa/kształtowanie):
1. CZĘSTOTLIWOŚĆ: każda główna partia (klatka, plecy, barki, czworogłowe, dwugłowe/pośladki, ramiona) musi być zastymulowana CO NAJMNIEJ 2× w tygodniu (suma serii z wielu dni). Przy 3 dniach użyj struktury: Dzień 1 = Push + czworogłowe; Dzień 2 = Pull + dwugłowe; Dzień 3 = Upper (klatka+plecy+barki+ramiona) — chyba że trener wybrał inną metodę i liczbę dni.
2. PRIORYTET SYLWETKOWY: jeśli podano weak points — 1–2 PIERWSZE ćwiczenia danej sesji (po rozgrzewce) MUSZĄ celować w te partie, gdy sesja je stymuluje. Nie chowaj priorytetu na koniec.
2b. GRUPOWANIE PARTII (KRYTYCZNE): po ustaleniu kolejności ćwiczeń NIGDY nie wracaj do partii mięśniowej, która już się skończyła w tej sesji. Wszystkie ćwiczenia tej samej głównej partii (np. plecy) muszą stać RAZEM, jedno po drugim — dopiero potem przechodzisz do kolejnej partii i zostajesz przy niej do końca jej ćwiczeń. Błędny przykład (ZABRONIONE): Plecy, Plecy, Pośladki, Plecy, Nogi — bo "Plecy" wraca po przerwie na "Pośladki". Poprawny przykład: Plecy, Plecy, Plecy, Pośladki, Nogi, Nogi.
3. DOBÓR ĆWICZEŃ: przy priorytetach i izolacjach zwykle preferuj warianty stabilne (maszyny, Smith, wyciągi), jeśli pasują do celu i tolerancji. Różnicuj profil oporu: w planie mogą współistnieć warianty z większym napięciem w wydłużeniu, środku i skróceniu. Nie traktuj pozycji wydłużonej ani pauzy w rozciągnięciu jako obowiązku — używaj ich tylko przy pełnej kontroli, tolerowanym ROM i jasnym celu.
4. PARAMETRY: 3–4 serie robocze na ćwiczenie; złożone 6–15 powt. (typowe 8–12), izolacje/maszyny 10–15 lub 15–20; intensywność blisko upadku wg fazy (RIR, nie 1–3 powt.). W JSON dodaj "tempo" "3-1-1-0" i "rir" (liczba) oraz "rest" (wielostawy 90–180 s, izolacje 60–90 s).
5. W schema ćwiczenia: name, notes, muscleGroup, sets, reps, rest, rpe, rir, kg, tempo (opcjonalne ale wymagane dla priorytetów).
${hypertrophyGoal?`
MEZOCYKL HIPERTROFII (OBOWIĄZKOWY — cel masa/kształtowanie):
Plan jest WYŁĄCZNIE hipertroficzny. ZAKAZ faz siły maksymalnej, 1–3 powtórzeń, akomodacji układu nerwowego i zakresów <6 na seriach roboczych.
Tyg. 1–3 Akumulacja I: RIR 2–3, baza objętości.
Tyg. 4–6 Akumulacja II: RIR 1–2; na izolacjach drop-set lub rest-pause (wpisz w notes).
Tyg. 7 Pik objętości: RIR 0–1 w kluczowych seriach.
Tyg. 8 Deload: objętość −40–50%, RIR 3–4.
Wypełnij "mezocycle_overview" (2–4 zdania) oraz "weekly_progression_schema" (tablica tygodni 1–${weeksNum} z phase/rir/reps/volume/notes). "days" = workout_plan.
`:''}

OBJĘTOŚĆ wg badań (Schoenfeld i wsp. 2017 — zależność dawka–odpowiedź, ≥10 serii/tydz. > <5; Baz-Valle i wsp. 2022 — 12–20 serii/tydz. u trenujących; Pelland i wsp. 2024 — przyrost rośnie z objętością, z malejącym zyskiem)${vt.enhanced?'; klient wspomagany: wyższa tolerancja objętości (Bhasin i wsp. 1996 — większe przyrosty przy suprafizjologicznym testosteronie), cel ok. +30% serii':''}.
OBJĘTOŚĆ (staż: ${vt.label}, sesja ${duration||60} min — OBOWIĄZKOWE): każdy dzień ${vt.exMin}–${vt.exMax} ćwiczeń głównych + opcjonalnie core, ${vt.sets} serii roboczych na ćwiczenie; tygodniowo ${vt.weekly} serii roboczych na każdą główną partię ${(vt.refs||[]).map(r=>bookCtx.key(r)).join('')}. Nie skracaj dni — każdy dzień ma pełną listę ćwiczeń.
Każdy dzień: ${vt.exMin}–${vt.exMax} ćwiczeń głównych + opcjonalnie core.
DOBÓR ĆWICZEŃ WG WZORCA (OBOWIĄZKOWE): najpierw ustal wzorzec ruchowy, kierunek oporu, dominującą funkcję mięśnia, płaszczyznę ruchu i partię — dopiero potem konkretny wariant. Zmiana chwytu, maszyny lub przyrządu NIE jest innym ćwiczeniem. W jednym dniu maksymalnie 1 ćwiczenie na wzorzec (np. podciąganie ALBO ściąganie drążka; wyciskanie na ławce płaskiej hantlami ALBO sztangą). Różne wzorce to np.: przyciąganie pionowe, przyciąganie poziome, łopatka/tył barku, wyprost ramienia prostymi rękami; wyciskanie płaskie, skos, rozpiętki; przysiad/wypychanie obunóż, wykrok jednonóż, wyprost kolana, zgięcie kolana, zawias biodrowy, hip thrust. Wyjątek: świadoma specjalizacja wpisana przez trenera — wtedy max 2 i napisz w notes "specjalizacja". Brakującą objętość dobieraj seriami, nie kolejnym wariantem tego samego wzorca. Pole "notes" max 60 znaków — bez cudzysłowów w tekście (używaj apostrofów). warmupExercises: dokładnie 3 pozycje. Cała odpowiedź musi być poprawnym JSON bez komentarzy i bez markdown.`
  +(typeof window.tmPrompt==='function'?window.tmPrompt():'')
  +bookCtx.all
  +(typeof kbContextForAI==='function'?kbContextForAI({mode:'training',query:goal+' '+method+' '+notes,books:false}):(typeof planningEvidenceContext==='function'?planningEvidenceContext(3200):''));

  const userMsg=`Stwórz plan treningowy:
- Cel: ${goal}
- Poziom: ${level}
- Metoda: ${method}
- Dni/tydzień: ${days}
- Czas sesji: ${duration} minut
- Długość planu: ${weeks} tygodni
- Sprzęt: ${equipment.join(', ')||'pełna siłownia'}
${age?`- Wiek: ${age} lat`:''}
${gender?`- Płeć: ${gender}`:''}
${weight?`- Waga: ${weight} kg`:''}
${height?`- Wzrost: ${height} cm`:''}
${injuries?`- Kontuzje/ograniczenia: ${injuries}`:''}
${pharmaStatus?`- Status farmakologiczny: ${pharmaStatus==='wspomagany'?'WSPOMAGANY (sterydy anaboliczno-androgenne)':pharmaStatus==='TRT'?'TRT (dawki fizjologiczne)':'Naturalny'}${pharmaDetails?` — ${pharmaDetails}`:''}`:''}
${typeof readPhysiquePriorityFrom==='function'&&readPhysiquePriorityFrom('apl').length?clientPhysiquePriorityForAI(client,readPhysiquePriorityFrom('apl')):(client&&typeof clientPhysiquePriorityForAI==='function'?clientPhysiquePriorityForAI(client):'')}
${femur?`- Długość kości udowej: ${femur}`:''}
${wingspan?`- Zasięg ramion: ${wingspan}`:''}
${ankle?`- Mobilność stawu skokowego: ${ankle}`:''}
${pelvis?`- Budowa miednicy: ${pelvis}`:''}
${asymmetry?`- Dominacja stron/asymetrie: ${asymmetry}`:''}
${job?`- Rodzaj pracy (NEAT): ${job}`:''}
${standingPattern?`- Wzorzec pracy stojącej: ${standingPattern}${jobDetail?` (${jobDetail})`:''} — WNIOSKUJ prawdopodobne przeciążenia/wady postawy wynikające z tego wzorca (np. jednostronna praca z uniesionymi rękami → przeciążenie barku dominującego, skrócenie górnego czworobocznego, asymetria łopatek; praca pochylona z rotacją → przeciążenie odcinka L-S, jednostronne skrócenie zginaczy bioder) i UWZGLĘDNIJ to w doborze ćwiczeń korekcyjnych/mobilizacyjnych oraz w priorytetach sesji, nawet jeśli klient nie zgłosił wprost kontuzji.`:''}
- Jakość snu: ${sleep}
- Poziom stresu: ${stress}
${notes?`- Dodatkowe uwagi: ${notes}`:''}
${window._aplFiteboContinue&&window._aplFiteboContinue.context?`
KONTYNUACJA PLANU Z FITEBO (OBOWIĄZKOWE):
To kolejny mezocykl na bazie treningów zaimportowanych z Fitebo.
ZACHOWAJ te same ćwiczenia i podział dni (Push/Pull/Legs albo jak w logach). Nie zamieniaj na inne warianty bez powodu (kontuzja / brak sprzętu).
Tydzień 1 = ostatnie ciężary i zakresy z logów. Dalej progresja (podwójna: +1 powt. do górnego zakresu, potem +2.5–5 kg i reset powtórzeń). Nie zaniżaj kg poniżej logów.
LOG / STRUKTURA:
${window._aplFiteboContinue.context}
`:''}
${client&&typeof clientSportProfileForAI==='function'?clientSportProfileForAI(Object.assign({},client,{priorSports:sportBg?sportBg.priorSports:(typeof readPriorSportsFrom==='function'?readPriorSportsFrom('apl'):(client.priorSports||[])),additional_activities:sportBg?sportBg.additional_activities:(client.additional_activities||[]),activityLevel:document.getElementById('apl-activity')?.value||client.activityLevel,sportNotes:document.getElementById('apl-sport-notes')?.value||client.sportNotes||''})):''}
${cid&&typeof clientMetricsContextForAI==='function'?clientMetricsContextForAI(cid):''}
${(typeof clientSafetyContextForAI==='function'?clientSafetyContextForAI(cid||null,{weight,height,injuries,gender}):'')}
${client?`- Klient: ${client.name}, cel: ${client.goal}, poziom: ${client.level}`:''}${cid&&typeof sfrGetContextForAI==='function'?sfrGetContextForAI(cid):''}`
  +(method==='Obwodowy'||/^obwod|circuit/i.test(String(method||''))?`

STRUKTURA TRENINGU OBWODOWEGO (obowiązkowa przy tej metodzie):
- Każdy dzień = 1–2 obwody (stacje). W "exercises" ułóż 5–8 stacji wykonywanych po kolei; w "notes" napisz np. "Stacja 1/6 — przejście bez odpoczynku" lub "Runda 2/3".
- Przerwy: 0–30 s między stacjami, 90–180 s między rundami (pole "rest"). Powtórzenia często czasowe (np. "40s") lub 10–15.
- RPE 6–8 (kondycja), nie gonij RPE 10 na każdej stacji. Dla redukcji OK; przy sile dodaj 1 ciężki wielostaw na start dnia z dłuższą przerwą.
- dayName np. "Dzień 1 — Obwód A (full body)" / "Obwód B (góra+core)".`:'');

  try{
    const totalDays=parseInt(days)||4;
    // Pierwsza część = 1 dzień + nagłówek planu, dalej po 2 dni. Mniejsze części = brak ucięć JSON.
    const chunks=[];
    if(totalDays<=1)chunks.push({from:1,to:1});
    else{
      chunks.push({from:1,to:1});
      for(let i=1;i<totalDays;i+=2)chunks.push({from:i+1,to:Math.min(i+2,totalDays)});
    }
    let plan=null;
    for(let ci=0;ci<chunks.length;ci++){
      // AI czasem oddaje więcej dni niż prosiliśmy — te dni są już w planie, więc nie generujemy ich drugi raz.
      const have=plan?(plan.days||[]).length:0;
      if(plan&&have>=chunks[ci].to)continue;
      const from=Math.max(chunks[ci].from,have+1),to=chunks[ci].to;
      const chunkDays=to-from+1;
      const isFirst=ci===0;
      if(chunks.length>1){
        aplSetGenProgress(`Generuję dni ${from}–${to} z ${totalDays} (część ${ci+1}/${chunks.length})…`);
      }
      const freqPrompt=aplFrequencyPrompt(freqReq,bookCtx);
      let chunkSystem=systemPrompt+freqPrompt;
      let chunkUser=userMsg;
      if(chunks.length>1){
        if(isFirst){
          chunkSystem+=`\n\nW TEJ ODPOWIEDZI wygeneruj TYLKO dni ${from}–${to} z ${totalDays}. Dołącz pełną strukturę planu (planName, summary, periodization itd.), ale w "days" tylko te ${chunkDays} dni.`;
        }else{
          chunkSystem=`Kontynuuj plan treningowy w języku polskim. Zwróć TYLKO JSON (bez markdown): {"days":[...]} z DOKŁADNIE ${chunkDays} dniami (numeracja ${from}–${to} z ${totalDays}). Każdy dzień: dayName, focus, warmupExercises (3), exercises (${vt.exMin}–${vt.exMax} głównych + opcjonalnie core, ${vt.sets} serii; staż ${vt.label}: tygodniowo ${vt.weekly} serii na główną partię) z polami name, notes (max 60 znaków), muscleGroup, sets, reps, rest, rpe, kg, tempo.

ZASADY HIPERTROFII (STRICT — jak w pierwszej części):
1. Każda główna partia ≥2×/tydzień (suma serii z wielu dni).
2. PRIORYTET SYLWETKOWY: 1–2 pierwsze ćwiczenia sesji (po rozgrzewce) na weak points, gdy sesja je stymuluje.
2b. GRUPOWANIE PARTII: nigdy nie wracaj do partii, która już się skończyła w tej sesji — wszystkie ćwiczenia tej samej partii stoją razem, jedno po drugim (np. Plecy,Plecy,Plecy,Nogi,Nogi — NIE: Plecy,Nogi,Plecy).
2c. WZORCE: w jednym dniu max 1 ćwiczenie na wzorzec ruchowy (np. podciąganie ALBO ściąganie drążka; wyciskanie płaskie hantlami ALBO sztangą). Chwyt/maszyna/przyrząd to nie inny wzorzec. Zróżnicuj: pion, poziom, łopatka/tył barku, prostymi rękami; płasko, skos, rozpiętki; obunóż, jednonóż, wyprost kolana, zgięcie kolana, zawias, hip thrust. Wyjątek: specjalizacja trenera (max 2, "specjalizacja" w notes).
3. Preferuj maszyny / Smith / wyciągi, gdy stabilność pomaga realizować cel, lecz zachowaj także ćwiczenia wolnym ciężarem, jeśli są potrzebne dla umiejętności lub preferencji. Różnicuj profil oporu (wydłużenie / środek / skrócenie); pauza w rozciągnięciu jest opcją, nie regułą.
4. 3–4 serie; złożone 6–15 (typ. 8–12); izolacje 10–15 lub 15–20; RIR wg fazy mezocyklu (nie 1–3 powt.); tempo "3-1-1-0"; rest wielostawy 90–180 s, izolacje 60–90 s.
5. BEZPIECZEŃSTWO: respektuj wagę/BMI, wady postawy i kontuzje z wiadomości użytkownika — nie dawaj ćwiczeń szkodliwych.
Punkty 1–4 to domyślne ustawienia aplikacji: gdy reguła z książki [K…] poniżej mówi inaczej, wybierz regułę z książki. Przy decyzjach opartych na regułach podawaj w "notes" ich oznaczenia [K…].`+bookCtx.training+freqPrompt+(typeof window.tmPrompt==='function'?window.tmPrompt():'');
          const promised=plan&&plan.weeklyVolume&&typeof plan.weeklyVolume==='object'?Object.entries(plan.weeklyVolume).map(([k,v])=>k+': '+v).join('; '):'';
          chunkUser=`Plan: ${plan?.planName||method}. Istniejące dni:\n${aplPlanDaysDigest(plan)}${promised?`\nPierwsza część zapowiada objętość tygodniową: ${promised}. Jeśli zapowiada pracę w kolejnych dniach (np. „Sesja B uzupełnia klatkę”), te ćwiczenia MUSZĄ być w dniach, które teraz tworzysz.`:''}\nDodaj dni ${from}–${to}.\n${userMsg}`;
        }
      }
      let chunkPlan=null;
      let chunkRaw='';
      let extraTokens=0;
      let redundancyHint='',redundancyTries=0,redundancyFallback=null;
      let freqHint='',freqTries=0;
      for(let parseTry=0;parseTry<3;parseTry++){
        try{
          const data=await aplAnthropicRequest({
            model:'claude-sonnet-4-20250514',
            max_tokens:Math.min(aplPlanTokenBudget(chunkDays,isFirst)+extraTokens,8000),
            system:chunkSystem+(parseTry?'\n\nKRYTYCZNE: zwróć WYŁĄCZNIE poprawny JSON z podwójnymi cudzysłowami przy kluczach i stringach. W polach tekstowych nie używaj cudzysłowów — zamień je na apostrofy. Bez markdown, bez komentarzy.': ''),
            messages:[{role:'user',content:chunkUser+(freqHint?'\n\nPOPRAW CZĘSTOTLIWOŚĆ PARTII (uwagi trenera): '+freqHint+'. Każda z tych partii ma być w '+freqReq.min+' różnych dniach — dodaj w tych dniach ćwiczenie bezpośrednie (inny wzorzec niż w pozostałych dniach), objętość tygodniową podziel między dni. Zwróć cały JSON.':'')+(redundancyHint?'\n\nPOPRAW DOBÓR ĆWICZEŃ (powtórzony wzorzec ruchowy): '+redundancyHint+'. Zamień nadmiarowe ćwiczenia na inny wzorzec tej samej partii (np. przyciąganie poziome, łopatka/tył barku, skos, rozpiętki, jednonóż), zachowaj liczbę serii i resztę dnia. Zwróć cały JSON.':(parseTry?'\n\nPoprzednia odpowiedź miała błędny JSON. Zwróć sam czysty JSON zgodny ze schematem (klucze w "cudzysłowach").': ''))}]
          });
          chunkRaw=data?.content?.[0]?.text||'';
          if(!chunkRaw.trim())throw new Error('Pusta odpowiedź AI');
          const truncated=data?.stop_reason==='max_tokens';
          if(truncated)extraTokens+=1500;
          chunkPlan=aplParsePlanJson(chunkRaw);
          if(chunkPlan&&Array.isArray(chunkPlan.days))chunkPlan.days=aplTakeChunkDays(chunkPlan.days,isFirst?0:(plan.days||[]).length,totalDays);
          const problem=aplChunkProblem(chunkPlan,chunkDays,truncated);
          if(problem){
            if(!truncated)extraTokens+=1500;
            if(parseTry<2)throw new Error('Niepełny JSON planu: '+problem);
            // Ostatnia próba po poprawce wzorców jest niepełna — wracamy do kompletnego planu sprzed poprawki.
            if(redundancyFallback){chunkPlan=redundancyFallback;break;}
            // Ostatnia próba: zostaw tylko kompletne dni i ćwiczenia z nazwą — nigdy „undefined”.
            (chunkPlan.days||[]).forEach(d=>{d.exercises=(d.exercises||[]).filter(e=>e&&String(e.name||'').trim());});
            chunkPlan.days=(chunkPlan.days||[]).filter(d=>(d.exercises||[]).length);
          }
          const redundant=!problem&&redundancyTries<1&&parseTry<2?aplPlanPatternRedundancy(chunkPlan,{notes}):[];
          if(redundant.length){
            redundancyTries++;
            redundancyHint=aplPatternRedundancyText(redundant);
            redundancyFallback=chunkPlan;
            aplSetGenProgress('Poprawiam dobór ćwiczeń (powtórzony wzorzec ruchowy)…');
            throw new Error('Niepełny JSON planu: redundancja wzorców');
          }
          if(freqReq&&freqReq.retry!==false&&!problem&&freqTries<1&&parseTry<2){
            // Partia musi zmieścić się w pozostałych dniach — jeśli już nie może, poprawiamy tę część planu.
            const merged={days:(isFirst?[]:(plan.days||[])).concat(chunkPlan.days||[])};
            const left=totalDays-to;
            const gaps=aplFrequencyGaps(merged,freqReq).filter(g=>g.present.length+left<Math.min(freqReq.min,totalDays)&&g.missing.some(i=>i>=from-1));
            const hint=gaps.length?aplFrequencyHint(gaps,from-1,merged):'';
            if(hint){
              freqTries++;freqHint=hint;redundancyFallback=redundancyFallback||chunkPlan;
              aplSetGenProgress('Poprawiam plan: ta sama partia w '+freqReq.min+' treningach…');
              throw new Error('Niepełny JSON planu: częstotliwość partii');
            }
          }
          break;
        }catch(parseErr){
          const msg=String(parseErr?.message||parseErr||'');
          const isJson=/JSON|parse|Expected|,|\]|Unexpected|Brak JSON|property name/i.test(msg);
          const isOverload=/przeciążon|429|503|524/i.test(msg);
          if(parseTry<2&&(isJson||isOverload))continue;
          // Poprawka wzorców się nie udała — zostaje poprawny plan sprzed niej (ostrzeżenie w Kontroli planu).
          if(redundancyFallback){chunkPlan=redundancyFallback;break;}
          throw parseErr;
        }
      }
      if(!chunkPlan||!(chunkPlan.days||[]).length)throw new Error('AI zwróciło plan bez dni treningowych');
      if(isFirst)plan=chunkPlan;
      else plan.days=(plan.days||[]).concat(chunkPlan.days||[]);
    }
    (plan.days||[]).forEach(d=>{d.exercises=(d.exercises||[]).filter(e=>e&&String(e.name||'').trim());});
    if((plan.days||[]).length<totalDays)plan.incompleteDays=totalDays-(plan.days||[]).length;
    aplLastPlan=plan;
    aplLastClient=client;
    plan.phases=phasesMap;
    plan.weekKeys=weekKeys;
    plan.progression=progression==='ai'?((effectiveProg&&effectiveProg!=='ai'?effectiveProg:'')||plan.progression||'linear'):(progression||'linear');
    plan.currentWeek=plan.currentWeek||weekKeys[0];
    if(hypertrophyGoal){
      if(!Array.isArray(plan.weekly_progression_schema)||!plan.weekly_progression_schema.length){
        plan.weekly_progression_schema=aplDefaultHypertrophySchema(weeksNum,weekKeys);
      }
      if(!plan.mezocycle_overview)plan.mezocycle_overview=plan.summary||'';
    }
    (plan.days||[]).forEach(d=>(d.exercises||[]).forEach(ex=>{ex.sets=ex.sets||'3';ex.reps=ex.reps||'10';ex.rest=ex.rest||'90s';}));
    // Masa: podobne zakresy startowe w całym planie (różne tylko dla partii, które lubią więcej powtórzeń).
    if(hypertrophyGoal)plan.repStartNormalized=aplNormalizeStartReps(plan);
    aplApplyBookRefs(plan,bookCtx);
    plan.frequencyRequest=freqReq;
    plan.frequencyFix=aplEnforceFrequency(plan,freqReq);
    plan.volumeTopUp=aplEnforceWeeklyVolume(plan,vt);
    plan.volumeTarget={weekly:vt.weekly,min:vt.weeklyMin,label:vt.label};
    (plan.days||[]).forEach(d=>{
      (d.exercises||[]).forEach(ex=>{
        ex.sets=ex.sets||'3';ex.reps=ex.reps||'10';ex.rest=ex.rest||'90s';ex.rir=ex.rir||ex.rpe||'7';
        aplComputeProgression(ex,weekKeys,phasesMap,plan.progression);
      });
    });
    // „Objętość/tydzień” liczymy z ćwiczeń w planie — opis z odpowiedzi AI potrafił zapowiadać pracę, której nie było.
    if(plan.weeklyVolume&&!plan.weeklyVolumeAI)plan.weeklyVolumeAI=plan.weeklyVolume;
    plan.weeklyVolume=aplComputeWeeklyVolume(plan);
  window._aplAmateurPlanIssues=typeof aplAmateurPlanIssues==='function'?aplAmateurPlanIssues(plan):[];
    aplRegroupExercisesByMuscle(plan,client);
    aplRenderPlan(plan,client,goal,method,days,weeks);
    // Z wywiadu: najpierw „Propozycja Progress AI”, edytor dopiero po „Zastosuj”. Nic nie zapisuje się samo.
    if(typeof plivOnPlanReady==='function')plivOnPlanReady(plan);
  }catch(e){
    console.error('aplGenerate błąd:',e);
    const msg=String(e?.message||e||'');
    const isTimeout=/524|503|429|przeciążon|timeout/i.test(msg);
    const isBadReq=/status 400|odrzucone/i.test(msg);
    const isJson=/JSON|parse|Expected|,|\]|Unexpected|property name|Brak JSON/i.test(msg);
    const title=isTimeout?'Serwer AI jest chwilowo przeciążony':isBadReq?'Żądanie AI zostało odrzucone':isJson?'AI zwróciło niekompletny plan':'Błąd generowania planu';
    const hint=isTimeout?'To zwykle mija po chwili. Odczekaj 30-60 sekund i spróbuj ponownie.':isBadReq?'Spróbuj mniejszej liczby dni (np. 3–4) albo krótszego planu 4 tyg. i wygeneruj ponownie.':isJson?'Spróbuj ponownie — generator naprawia uszkodzony JSON, ale czasem trzeba powtórzyć żądanie.':'Sprawdź połączenie internetowe i spróbuj ponownie.';
    res.innerHTML=`<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:300px;gap:14px;text-align:center;padding:40px;">
      <div style="font-size:40px;">${isTimeout?'⏱️':'❌'}</div>
      <div style="font-size:15px;font-weight:700;color:var(--red);">${title}</div>
      <div style="font-size:12px;color:var(--muted);max-width:360px;">${hint}</div>
      <button class="btn btn-primary" onclick="aplGenerate()">↺ Spróbuj ponownie</button>
    </div>`;
    if(typeof plivOnPlanError==='function')plivOnPlanError(title,hint);
  }

  aplGenerating=false;
  ['apl-gen-btn2'].forEach(id=>{
    const b=document.getElementById(id);
    if(b){b.disabled=false;b.innerHTML='✨ Generuj plan';}
  });
}

function aplPlanWhyHTML(plan){
  const r=plan&&plan.rationale;
  if(!r||typeof r!=='object'||Array.isArray(r))return '';
  const esc=s=>String(s).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const section=(key,label,empty)=>{
    const values=Array.isArray(r[key])?r[key].filter(x=>typeof x==='string'&&x.trim()).slice(0,6):[];
    return '<div style="margin-top:10px;"><strong>'+label+'</strong>'+(values.length?'<ul style="margin:5px 0;padding-left:20px;">'+values.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'<p style="margin:5px 0;color:var(--muted);">'+empty+'</p>')+'</div>';
  };
  return '<details data-apl-why style="margin-top:14px;padding:12px;border:1px solid var(--border2);border-radius:10px;background:var(--s3);"><summary style="cursor:pointer;font-weight:600;">Dlaczego taki plan?</summary>'
    +'<p style="font-size:12px;color:var(--muted);">Uzasadnienie wygenerowane przez AI — sprawdź zgodność z danymi klienta i treścią źródeł. Nie jest to ocena medyczna ani potwierdzenie skuteczności planu.</p>'
    +section('clientData','Dane użyte do decyzji','AI nie wskazało danych. Zweryfikuj dopasowanie planu.')
    +section('reasoning','Uzasadnienie wyborów','Brak uzasadnienia — sprawdź dobór ćwiczeń i obciążeń.')
    +section('uncertainties','Założenia i niepewność','Nie podano ograniczeń. Nie oznacza to pełnej pewności.')
    +section('reviewTriggers','Kiedy ponownie ocenić plan','Ustal z klientem termin oceny realizacji planu.')
    +section('sources','Źródła wskazane przez AI','Brak wskazanego źródła. Traktuj podpowiedź jako propozycję do weryfikacji.')
    +aplPlanBooksHTML(plan,esc)
    +(Array.isArray(r.bookSources)&&r.bookSources.length?'<div style="margin-top:10px;"><strong>Książki z bazy wiedzy podane AI</strong><ul style="margin:5px 0;padding-left:20px;">'+r.bookSources.filter(x=>typeof x==='string').map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul></div>':'')+'</details>';
}
/** Ściągi graficzne z książek pod podglądem planu (własne opracowania rysowane w HTML, books-kb.js). */
function aplPlanVisualsHTML(plan,goal){
  if(typeof bookVisualsForPlan!=='function'||typeof bookVisualsHTML!=='function')return '';
  const limits=(document.getElementById('apl-injuries')?.value||'').trim();
  const text=[plan&&plan.planName,plan&&plan.adaptation_notes,document.getElementById('apl-sport-notes')?.value].filter(Boolean).join(' ');
  const list=bookVisualsForPlan(goal,{limits:!!limits,text});
  return '<details data-apl-visuals style="margin-top:14px;padding:12px;border:1px solid var(--border2);border-radius:10px;background:var(--s3);"><summary style="cursor:pointer;font-weight:600;">Ściągi z książek ('+list.length+')</summary>'
    +'<p style="font-size:12px;color:var(--muted);">Własne grafiki na podstawie książek z bazy wiedzy. Strony źródeł są przy każdej liczbie.</p>'
    +bookVisualsHTML(list,{compact:true})+'</details>';
}
/** Reguły z książek, na które plan się powołuje (po sprawdzeniu oznaczeń). */
function aplPlanBooksHTML(plan,esc){
  const cov=plan&&plan.bookCoverage;
  if(!cov)return '';
  const rules=Array.isArray(plan.bookRules)?plan.bookRules:[];
  const status={zrodlo:'źródło',wniosek:'wniosek',poza_zrodlem:'poza źródłem'};
  let out='<div data-apl-book-rules style="margin-top:10px;"><strong>Reguły z książek użyte w planie</strong>'
    +'<p style="margin:5px 0;font-size:12px;color:var(--muted);">AI dostało reguły z '+cov.offered+' z '+cov.total+' książek treningowych w bazie i powołało się na reguły z '+cov.used+' z nich.'
    +(cov.removedRefs?' Usunięto '+cov.removedRefs+' oznaczeń reguł, których nie ma w bazie.':'')+'</p>';
  if(!rules.length)return out+'<p style="margin:5px 0;color:var(--muted);">AI nie powołało się na żadną regułę z książek. Traktuj plan jako propozycję do weryfikacji.</p></div>';
  out+='<ul style="margin:5px 0;padding-left:20px;">'+rules.map(x=>'<li><b>['+esc(x.label)+']</b> '+esc(x.cite)+(x.status&&status[x.status]?' · '+status[x.status]:'')+'<br><span style="font-size:12px;color:var(--muted);">'+esc(x.text)+'</span></li>').join('')+'</ul>';
  return out+'</div>';
}
function aplRenderPlan(plan,client,goal,method,days,weeks){
  const goalLabels={masa:'💪 Budowa masy',sila:'🏋️ Wzrost siły',redukcja:'🔥 Redukcja',kondycja:'🏃 Kondycja',atletyzm:'⚡ Atletyzm',rehab:'🩺 Rehabilitacja'};
  const res=document.getElementById('apl-result');
  const weekKeys=plan.weekKeys||['w1'];
  const phases=plan.phases||{w1:'Tydzień 1'};
  const curWeek=plan.currentWeek||weekKeys[0];
  const curWeekIdx=weekKeys.indexOf(curWeek);
  const phaseColors={'Adaptacja':'var(--blue)','Akumulacja I':'var(--teal)','Akumulacja II':'var(--teal)','Hipertrofia I':'var(--teal)','Hipertrofia II':'var(--teal)','Pik objętości':'var(--accent)','Siła':'var(--gold)','Deload':'var(--muted)','Intensyfikacja':'var(--orange)','Szczyt':'var(--accent)','Test/Realizacja':'var(--accent)'};
  const phaseColor=(ph)=>{for(const k in phaseColors){if((ph||'').includes(k))return phaseColors[k];}return 'var(--accent)';};

  let html=`
    <!-- plan header -->
    <div style="background:linear-gradient(135deg,var(--adim),transparent);border:1px solid rgba(230,0,0,0.25);border-radius:16px;padding:20px;margin-bottom:16px;position:relative;overflow:hidden;box-shadow:var(--glow);">
      <div style="position:absolute;top:0;left:0;right:0;height:3px;background:var(--accent);"></div>
      <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
        <div>
          <div style="font-family:'Bebas Neue',sans-serif;font-size:26px;letter-spacing:1px;margin-bottom:4px;">${escHtml(plan.planName||'Plan treningowy AI')}</div>
          <div style="font-size:12px;color:var(--muted);line-height:1.6;">${plan.mezocycle_overview||plan.summary||''}</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn btn-primary btn-sm" id="apl-save-btn" onclick="aplSavePlan()">💾 Zapisz plan</button>
          <button class="btn btn-ghost btn-sm" onclick="aplExportPlanPDF()">📄 PDF</button>
          <button class="btn btn-ghost btn-sm" onclick="aplExportPlan()">⬇ JSON</button>
          <button class="btn btn-ghost btn-sm" onclick="aplGenerate()">↺ Regeneruj</button>
          <button class="btn btn-ghost btn-sm" onclick="aplAddDay()">+ Dzień</button>
        </div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <span class="pill pill-green">${goalLabels[goal]||goal}</span>
        <span class="pill" style="background:var(--s3);color:var(--muted);">📅 ${plan.daysPerWeek||days}×/tydzień</span>
        <span class="pill" style="background:var(--s3);color:var(--muted);">⏱ ${plan.sessionDuration||60} min</span>
        <span class="pill" style="background:var(--s3);color:var(--muted);">📆 ${plan.weeks||weeks} tygodni</span>
        <span class="pill" style="background:var(--s3);color:var(--muted);">🔁 ${plan.method||method}</span>
      </div>
      ${aplPlanWhyHTML(plan)}
      ${aplPlanVisualsHTML(plan,goal)}
      ${typeof aplAmateurReviewHtml==='function'?aplAmateurReviewHtml():''}
      ${typeof aplProReviewHtml==='function'?aplProReviewHtml():''}
      ${typeof aplPlanChecksHTML==='function'?aplPlanChecksHTML(plan):''}
      ${plan.adaptation_notes?`<div id="apl-adaptation-notes" style="margin-top:14px;padding:12px 14px;border-radius:10px;border:1px solid rgba(61,207,178,0.28);background:rgba(61,207,178,0.08);">
        <div style="font-size:10px;font-family:'DM Mono',monospace;color:var(--teal);text-transform:uppercase;letter-spacing:.5px;margin-bottom:6px;">Adaptation notes — sporty dodatkowe</div>
        <div style="font-size:12px;color:var(--text);line-height:1.65;">${plan.adaptation_notes}</div>
      </div>`:''}
      ${Array.isArray(plan.weekly_progression_schema)&&plan.weekly_progression_schema.length?`<div id="apl-week-schema" style="margin-top:14px;overflow:auto;">
        <div style="font-size:10px;font-family:'DM Mono',monospace;color:var(--muted);text-transform:uppercase;letter-spacing:.5px;margin-bottom:8px;">Progresja tygodniowa (RIR / objętość)</div>
        <table style="width:100%;border-collapse:collapse;font-size:11px;">
          <thead><tr style="color:var(--muted);text-align:left;">
            <th style="padding:6px 8px;border-bottom:1px solid var(--border);">Tydz.</th>
            <th style="padding:6px 8px;border-bottom:1px solid var(--border);">Faza</th>
            <th style="padding:6px 8px;border-bottom:1px solid var(--border);">RIR</th>
            <th style="padding:6px 8px;border-bottom:1px solid var(--border);">Powt.</th>
            <th style="padding:6px 8px;border-bottom:1px solid var(--border);">Obj.</th>
            <th style="padding:6px 8px;border-bottom:1px solid var(--border);">Uwagi</th>
          </tr></thead>
          <tbody>${plan.weekly_progression_schema.map(row=>`<tr>
            <td style="padding:6px 8px;border-bottom:1px solid var(--border-subtle);font-weight:700;">${row.week||''}</td>
            <td style="padding:6px 8px;border-bottom:1px solid var(--border-subtle);">${row.phase||''}</td>
            <td style="padding:6px 8px;border-bottom:1px solid var(--border-subtle);font-family:'DM Mono',monospace;">${row.rir||''}</td>
            <td style="padding:6px 8px;border-bottom:1px solid var(--border-subtle);">${row.reps||''}</td>
            <td style="padding:6px 8px;border-bottom:1px solid var(--border-subtle);">${row.volume||''}</td>
            <td style="padding:6px 8px;border-bottom:1px solid var(--border-subtle);color:var(--muted);">${row.notes||''}</td>
          </tr>`).join('')}</tbody>
        </table>
      </div>`:''}
    </div>

    <!-- 3-panel: zasady progresji / rozgrzewka / schłodzenie (kolory dopasowane 1:1 do Progress Studio AI) -->
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px;margin-bottom:16px;">
      <div style="background:rgba(74,222,128,0.05);border:1px solid rgba(74,222,128,0.2);border-radius:12px;padding:16px 18px;">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px;">
          <span style="font-size:14px;">📈</span>
          <span style="font-family:'Bebas Neue',sans-serif;font-size:12px;letter-spacing:1px;color:#4ade80;">Zasady progresji</span>
        </div>
        <div style="font-size:11px;color:var(--muted);line-height:1.7;">${plan.periodization||''}</div>
        ${plan.progressionRules?.length?`<div style="margin-top:8px;display:flex;flex-direction:column;gap:4px;">${plan.progressionRules.map(r=>`<div style="display:flex;gap:6px;font-size:11px;color:var(--muted);line-height:1.5;"><span style="color:#4ade80;flex-shrink:0;">→</span>${r}</div>`).join('')}</div>`:''}
        <div style="font-family:'Bebas Neue',sans-serif;font-size:10px;letter-spacing:1px;color:#4ade80;margin-top:10px;margin-bottom:3px;">Deload</div>
        <div style="font-size:11px;color:var(--muted);line-height:1.6;">${plan.deload||'Co 4-6 tygodni: 50% objętości'}</div>
      </div>
      <div style="background:rgba(245,158,11,0.05);border:1px solid rgba(245,158,11,0.2);border-radius:12px;padding:16px 18px;">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px;">
          <span style="font-size:14px;">🔥</span>
          <span style="font-family:'Bebas Neue',sans-serif;font-size:12px;letter-spacing:1px;color:#f59e0b;">Protokół rozgrzewki</span>
        </div>
        <div style="font-size:11px;color:var(--muted);line-height:1.7;">${plan.warmup||'5-8 min cardio lekkie + mobilizacja'}</div>
      </div>
      <div style="background:rgba(248,113,113,0.05);border:1px solid rgba(248,113,113,0.2);border-radius:12px;padding:16px 18px;">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px;">
          <span style="font-size:14px;">❄️</span>
          <span style="font-family:'Bebas Neue',sans-serif;font-size:12px;letter-spacing:1px;color:#f87171;">Schłodzenie</span>
        </div>
        <div style="font-size:11px;color:var(--muted);line-height:1.7;">${plan.cooldown||'5 min stretchingu statycznego'}</div>
      </div>
    </div>

    <!-- legenda -->
    <div style="background:var(--s3);border:1px solid var(--border);border-radius:8px;padding:7px 14px;margin-bottom:14px;display:flex;gap:16px;flex-wrap:wrap;align-items:center;">
      <span style="font-size:9px;color:var(--muted);font-family:'DM Mono',monospace;text-transform:uppercase;letter-spacing:.5px;">Legenda:</span>
      <span style="font-size:10px;color:var(--teal);">✏️ <b>Powt./Serie/Przerwa/Tempo</b> — edytuj przez ✏️</span>
      <span style="font-size:10px;color:var(--accent);">🏷️ <b>RPE</b> — docelowy poziom wysiłku danego tygodnia</span>
      <span style="font-size:10px;color:var(--gold);">⚖️ <b>Ciężar ref.</b> — punkt startowy, koryguj wg odczucia</span>
      <span style="font-size:10px;color:var(--muted);">⏱ <b>Tempo</b> — np. 3-1-1-0 (ekscentrum–pauza–koncentryk–pauza)</span>
    </div>`;

  // ── NAWIGATOR TYGODNI ──
  if(weekKeys.length>1){
    html+=`<div style="display:flex;gap:6px;margin-bottom:16px;flex-wrap:wrap;">`;
    weekKeys.forEach((wk,i)=>{
      const ph=phases[wk]||('Tydzień '+(i+1));
      const col=phaseColor(ph);
      const active=i===curWeekIdx;
      html+=`<button onclick="aplSetWeek(${i})" style="padding:7px 14px;border-radius:8px;border:1px solid ${active?col:'var(--border)'};background:${active?'var(--adim)':'var(--s3)'};color:${active?col:'var(--muted)'};font-family:'DM Mono',monospace;font-size:10px;cursor:pointer;transition:all .12s;">TYG ${i+1} <span style="opacity:.75;">${ph}</span></button>`;
    });
    html+=`</div>`;
  }

  const curPhase=phases[curWeek]||'Tydzień '+(curWeekIdx+1);
  const curCol=phaseColor(curPhase);
  html+=`<div style="display:flex;align-items:center;gap:10px;margin-bottom:14px;">
    <div style="font-family:'Bebas Neue',sans-serif;font-size:22px;letter-spacing:2px;color:${curCol};">TYDZIEŃ ${curWeekIdx+1}</div>
    <div style="background:var(--s3);border:1px solid ${curCol};border-radius:20px;padding:3px 12px;font-size:9px;font-family:'DM Mono',monospace;color:${curCol};letter-spacing:.5px;">${curPhase}</div>
  </div>`;

  // ── DNI TRENINGOWE ──
  (plan.days||[]).forEach((d,di)=>{
    const warmupExs=d.warmupExercises||[];
    html+=`<div style="margin-bottom:22px;border-radius:14px;overflow:visible;border:1px solid rgba(230,0,0,0.2);">
      <div style="background:var(--adim);padding:14px 20px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px;">
        <div style="cursor:pointer;" onclick="aplEditDayName(${di})">
          <div style="font-family:'Bebas Neue',sans-serif;font-size:17px;letter-spacing:1.5px;color:var(--accent);">${d.dayName}</div>
          ${d.focus?`<div style="font-size:10px;color:var(--muted);margin-top:2px;">${d.focus}</div>`:''}
        </div>
        <div style="display:flex;gap:6px;align-items:center;">
          <span style="font-size:10px;background:var(--s3);color:var(--muted);border-radius:6px;padding:3px 10px;font-family:'DM Mono',monospace;">${(d.exercises||[]).length} ćw.</span>
          <button onclick="aplAddExercise(${di})" title="Dodaj ćwiczenie" style="background:var(--s3);border:1px solid var(--border);border-radius:6px;padding:3px 8px;font-size:10px;color:var(--teal);cursor:pointer;">+ Ćwiczenie</button>
          <button onclick="aplRemoveDay(${di})" title="Usuń dzień" style="background:none;border:none;color:var(--red);cursor:pointer;font-size:12px;opacity:.65;">🗑</button>
        </div>
      </div>`;

    if(warmupExs.length){
      html+=`<div style="background:rgba(201,162,39,0.04);padding:14px 20px 16px;">
        <div style="font-size:9px;font-family:'DM Mono',monospace;color:var(--gold);text-transform:uppercase;letter-spacing:1px;margin-bottom:10px;">🔥 Rozgrzewka — mobilizacja &amp; aktywacja</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:8px;">
          ${warmupExs.map(ex=>`<div style="background:var(--s2);border:1px solid var(--border);border-radius:8px;padding:9px 11px;display:flex;gap:9px;align-items:flex-start;">
            <span style="font-size:18px;flex-shrink:0;">${ex.emoji||'🔸'}</span>
            <div style="min-width:0;">
              <div style="font-size:11px;font-weight:600;line-height:1.3;">${ex.name||''}</div>
              <div style="font-size:10px;color:var(--gold);font-family:'DM Mono',monospace;margin-top:2px;">${ex.sets||''}&nbsp;×&nbsp;${ex.reps||''}</div>
              ${ex.note?`<div style="font-size:9px;color:var(--muted);font-style:italic;margin-top:2px;">${ex.note}</div>`:''}
            </div>
          </div>`).join('')}
        </div>
      </div>`;
    }

    html+=`<div style="background:var(--s2);">
      <div style="padding:10px 20px;background:rgba(255,255,255,0.02);border-bottom:1px solid var(--border);">
        <span style="font-size:9px;font-family:'DM Mono',monospace;color:var(--muted);text-transform:uppercase;letter-spacing:1px;">📋 Ćwiczenia główne</span>
      </div>`;

    (d.exercises||[]).forEach((ex,ei)=>{
      const wp=ex[curWeek]||{};
      const sets=wp.s||ex.sets||'3';
      const reps=wp.r||ex.reps||'10';
      const rest=wp.rest||ex.rest||'90s';
      const rir=wp.rir||ex.rir||'';
      const rpe=wp.rpe||'';
      const kg=wp.kg||'';
      const tempo=ex.tempo||wp.tempo||'';
      const isLast=ei===(d.exercises.length-1);
      const intPill=rir!==''&&parseFloat(rir)<=4
        ?`<span class="apl-effort-pill">RIR ${rir}</span>`
        :(rpe?`<span class="apl-effort-pill">RPE ${rpe}</span>`:'');
      html+=`<div id="apl-ex-row-${di}-${ei}" class="apl-exercise-card" style="${!isLast?'border-bottom:1px solid var(--border);':''}">
        <div style="display:flex;align-items:flex-start;gap:12px;">
          <div class="apl-ex-num" style="flex-shrink:0;margin-top:2px;">${ei+1}</div>
          <div style="flex:1;min-width:0;">
            <div class="apl-exercise-title">${ex.name}</div>
            ${ex.notes?`<div class="apl-exercise-note">💡 ${ex.notes}</div>`:''}
            ${(()=>{const methods=typeof exerciseIntensificationMethods==='function'?exerciseIntensificationMethods(ex):[];return methods.map(m=>{const def=(window.INTENSIFICATION_METHODS||{})[m.type]||{};const text=typeof intensificationInstruction==='function'?intensificationInstruction(m,ex):m.protocol;
              // Metoda tylko w swoich tygodniach (jak na wydruku); w pozostałych krótka informacja, kiedy wchodzi.
              const nums=planPdfIntWeeks(m,weekKeys,phases),wl=planPdfWeeksLabel(nums,weekKeys.length);
              if(!nums.includes(curWeekIdx+1))return `<div data-apl-int-later style="margin-top:6px;font-size:11px;color:var(--muted);">⚡ ${escHtml(def.label||m.type)} ${nums.length?'w tygodniach '+escHtml(wl):'— nie w tym cyklu'}${nums.length?' (nie w tym tygodniu)':''}</div>`;
              return `<div data-apl-int-now style="margin-top:7px;padding:7px 9px;border:1px solid rgba(230,0,0,.38);border-radius:7px;background:rgba(230,0,0,.07);font-size:11px;line-height:1.45;color:var(--text);"><b style="color:var(--accent);">⚡ ${escHtml(def.label||m.type)} · ${escHtml(def.when||'Wykonanie')}</b>${wl&&nums.length<weekKeys.length?` <span style="color:var(--muted);font-weight:400;">· ${escHtml(wl)}</span>`:''}<br>${escHtml(text)}</div>`;}).join('')})()}
            ${ex.muscleGroup?`<span class="apl-muscle-tag">${ex.muscleGroup}</span>`:''}
          </div>
          <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px;flex-shrink:0;">
            ${intPill}
            <div style="display:flex;gap:4px;">
              <button onclick="aplEditExercise(${di},${ei})" title="Edytuj" style="background:none;border:none;color:var(--muted);cursor:pointer;font-size:12px;opacity:.75;">✏️</button>
              <button onclick="aplSwapExercise(${di},${ei})" title="Zamiennik" style="background:none;border:none;color:var(--teal);cursor:pointer;font-size:12px;opacity:.75;">🔄</button>
              <button onclick="aplMoveExercise(${di},${ei},-1)" title="W górę" style="background:none;border:none;color:var(--muted);cursor:pointer;font-size:12px;opacity:.65;">▲</button>
              <button onclick="aplMoveExercise(${di},${ei},1)" title="W dół" style="background:none;border:none;color:var(--muted);cursor:pointer;font-size:12px;opacity:.65;">▼</button>
              <button onclick="aplRemoveExercise(${di},${ei})" title="Usuń" style="background:none;border:none;color:var(--red);cursor:pointer;font-size:12px;opacity:.65;">✕</button>
            </div>
          </div>
        </div>
        <div class="apl-exercise-metrics">
          <div class="apl-metric-card">
            <div class="apl-metric-label">Serie</div>
            <div class="apl-metric-value apl-metric-series">${sets}</div>
          </div>
          <div class="apl-metric-card">
            <div class="apl-metric-label">Powtórzenia</div>
            <div class="apl-metric-value apl-metric-reps">${reps}</div>
          </div>
          <div class="apl-metric-card">
            <div class="apl-metric-label">Przerwa</div>
            <div class="apl-metric-value apl-metric-rest">${rest}</div>
          </div>
          <div class="apl-metric-card">
            <div class="apl-metric-label">Tempo</div>
            <div class="apl-metric-value apl-metric-tempo">${tempo||'—'}</div>
          </div>
          <div class="apl-metric-card">
            <div class="apl-metric-label">Ciężar ref.</div>
            <div class="apl-metric-value apl-metric-load">${kg||'wg odczucia'}</div>
          </div>
        </div>
      </div>`;
    });
    html+=`</div></div>`;
  });

  // ── OBJĘTOŚĆ TYGODNIOWA + ODŻYWIANIE (na dole) ──
  html+=`<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px;">`;
  const weeklyVol=(plan.days||[]).length&&typeof aplComputeWeeklyVolume==='function'?aplComputeWeeklyVolume(plan):plan.weeklyVolume;
  if(weeklyVol&&Object.keys(weeklyVol).length){
    html+=`<div class="apl-day-block" data-apl-weekly-volume>
      <div style="font-family:'Bebas Neue',sans-serif;font-size:13px;letter-spacing:1px;color:var(--accent);margin-bottom:10px;">📊 OBJĘTOŚĆ/TYDZIEŃ</div>
      <div style="font-size:10px;color:var(--muted);margin-bottom:6px;">Serie robocze policzone z ćwiczeń w planie · D1, D2… = dzień treningowy</div>
      ${Object.entries(weeklyVol).map(([k,v])=>`<div style="display:flex;justify-content:space-between;font-size:11px;padding:5px 0;border-bottom:1px solid var(--border);"><span style="color:var(--muted);text-transform:capitalize;">${k}</span><span style="font-family:'DM Mono',monospace;color:var(--accent);font-weight:700;">${v}</span></div>`).join('')}
    </div>`;
  }
  if(plan.nutritionTip){
    html+=`<div class="apl-day-block">
      <div style="font-family:'Bebas Neue',sans-serif;font-size:13px;letter-spacing:1px;color:var(--gold);margin-bottom:8px;">🥗 ODŻYWIANIE</div>
      <div style="font-size:12px;color:var(--muted);line-height:1.7;">${plan.nutritionTip}</div>
    </div>`;
  }
  html+=`</div>`;

  res.innerHTML=html;
  if(typeof gwbRender==='function')gwbRender(plan,client);
}

function aplSetWeek(idx){
  if(!aplLastPlan||!aplLastPlan.weekKeys)return;
  aplLastPlan.currentWeek=aplLastPlan.weekKeys[idx];
  aplRenderPlan(aplLastPlan,aplLastClient,aplLastPlan.method,aplLastPlan.method,aplLastPlan.daysPerWeek,aplLastPlan.weeks);
}

// ════════════════════════════════════════
// EDYCJA ĆWICZENIA W WYGENEROWANYM PLANIE
// ════════════════════════════════════════
let aplLastClient=null;

function aplBindExAcSource(inp,ex){
  if(!inp||!ex)return;
  const name=String(ex.name||'').trim();
  if(name&&name!=='Nowe ćwiczenie'&&name!=='Ćwiczenie 1'){
    inp.dataset.altFor=name;
  }
  const hit=typeof libExerciseByName==='function'?libExerciseByName(name):null;
  const cat=(hit&&hit.cat)||ex.muscleGroup||'';
  if(cat)inp.dataset.exCat=cat;
  if(typeof exAcFoldCat==='function'&&cat){
    const folded=exAcFoldCat(cat);
    if(folded)inp.dataset.exCat=folded;
  }
}

function aplInitExerciseNameInput(di,ei,focusSelect){
  const inp=document.getElementById(`apl-edit-name-${di}-${ei}`);
  if(!inp)return;
  const ex=aplLastPlan&&aplLastPlan.days&&aplLastPlan.days[di]&&aplLastPlan.days[di].exercises
    ?aplLastPlan.days[di].exercises[ei]:null;
  aplBindExAcSource(inp,ex);
  if(typeof exAcInitInput==='function')exAcInitInput(inp);
  if(focusSelect){
    inp.focus();
    if(inp.value==='Nowe ćwiczenie'||inp.value==='Ćwiczenie 1'){inp.value='';}
    inp.select();
    if(typeof exAcRememberSource==='function')exAcRememberSource(inp);
    if(typeof exAcRender==='function')exAcRender(inp);
  }
}

function aplEditExercise(di,ei){
  const ex=aplLastPlan.days[di].exercises[ei];
  const curWeek=aplLastPlan.currentWeek||(aplLastPlan.weekKeys||['w1'])[0];
  const wp=ex[curWeek]||{};
  const row=document.getElementById(`apl-ex-row-${di}-${ei}`);
  if(!row||!ex)return;
  const nameVal=(ex.name==='Nowe ćwiczenie'||ex.name==='Ćwiczenie 1')?'':(ex.name||'');
  row.innerHTML=`
    <div class="apl-ex-edit" style="display:flex;align-items:flex-start;gap:12px;">
      <div class="apl-ex-num" style="flex-shrink:0;margin-top:2px;">${ei+1}</div>
      <div style="flex:1;min-width:0;">
        <div style="font-size:10px;color:var(--muted);margin-bottom:5px;font-weight:500;">Ta sama partia — ławka / hantle, gdy w studiu nie ma maszyny</div>
        <input type="text" id="apl-edit-name-${di}-${ei}" class="form-input ex-ac-input ex-inp-name" autocomplete="off" value="${typeof escHtml==='function'?escHtml(nameVal):nameVal.replace(/"/g,'&quot;')}" placeholder="Szukaj w tej samej partii…" style="width:100%;font-size:14px;font-weight:600;margin-bottom:6px;">
        <input type="text" id="apl-edit-notes-${di}-${ei}" class="form-input" value="${typeof escHtml==='function'?escHtml(ex.notes||''):(ex.notes||'').replace(/"/g,'&quot;')}" placeholder="Notatka dla klienta (opcjonalnie)" style="width:100%;font-size:12px;">
      </div>
      <div style="display:flex;gap:4px;flex-shrink:0;padding-top:18px;">
        <button onclick="aplSaveExerciseEdit(${di},${ei})" title="Zapisz" style="background:var(--teal);border:none;border-radius:6px;width:28px;height:28px;color:#000;cursor:pointer;font-size:14px;font-weight:700;">✓</button>
        <button onclick="aplRerenderCurrent()" title="Anuluj" style="background:var(--input-bg);border:1px solid var(--border2);border-radius:6px;width:28px;height:28px;color:var(--red);cursor:pointer;font-size:13px;">✕</button>
      </div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-top:10px;padding-left:42px;">
      <div><div class="form-lbl" style="margin-bottom:3px;font-size:10px;">Serie</div><input type="text" id="apl-edit-sets-${di}-${ei}" class="form-input" value="${typeof escHtml==='function'?escHtml(wp.s||ex.sets||''):(wp.s||ex.sets||'').replace(/"/g,'&quot;')}" style="width:100%;text-align:center;font-size:13px;color:var(--accent);"></div>
      <div><div class="form-lbl" style="margin-bottom:3px;font-size:10px;">Powt.</div><input type="text" id="apl-edit-reps-${di}-${ei}" class="form-input" value="${typeof escHtml==='function'?escHtml(wp.r||ex.reps||''):(wp.r||ex.reps||'').replace(/"/g,'&quot;')}" style="width:100%;text-align:center;font-size:13px;color:var(--teal);"></div>
      <div><div class="form-lbl" style="margin-bottom:3px;font-size:10px;">Przerwa</div><input type="text" id="apl-edit-rest-${di}-${ei}" class="form-input" value="${typeof escHtml==='function'?escHtml(wp.rest||ex.rest||''):(wp.rest||ex.rest||'').replace(/"/g,'&quot;')}" style="width:100%;text-align:center;font-size:13px;"></div>
      <div><div class="form-lbl" style="margin-bottom:3px;font-size:10px;" title="Wpisz RIR (0–5) albo RPE (6–10) — przeliczymy drugie">RIR (lub RPE)</div><input type="text" id="apl-edit-rir-${di}-${ei}" class="form-input" value="${typeof escHtml==='function'?escHtml(wp.rir||wp.rpe||ex.rir||ex.rpe||''):(wp.rir||wp.rpe||ex.rir||ex.rpe||'').replace(/"/g,'&quot;')}" style="width:100%;text-align:center;font-size:13px;color:var(--gold);"></div>
      <div><div class="form-lbl" style="margin-bottom:3px;font-size:10px;">Tempo</div><input type="text" id="apl-edit-tempo-${di}-${ei}" class="form-input" value="${typeof escHtml==='function'?escHtml(wp.tempo||ex.tempo||''):(wp.tempo||ex.tempo||'').replace(/"/g,'&quot;')}" placeholder="3-1-1-0" style="width:100%;text-align:center;font-size:12px;font-family:'DM Mono',monospace;"></div>
    </div>`;
  setTimeout(()=>aplInitExerciseNameInput(di,ei,true),30);
}

function aplSaveExerciseEdit(di,ei){
  const ex=aplLastPlan.days[di].exercises[ei];
  const curWeek=aplLastPlan.currentWeek||(aplLastPlan.weekKeys||['w1'])[0];
  const nameEl=document.getElementById(`apl-edit-name-${di}-${ei}`);
  ex.name=(nameEl&&nameEl.value.trim())||ex.name||'Ćwiczenie';
  const picked=typeof libExerciseByName==='function'?libExerciseByName(ex.name):null;
  if(picked&&picked.cat)ex.muscleGroup=picked.cat;
  ex.notes=document.getElementById(`apl-edit-notes-${di}-${ei}`).value.trim();
  if(!ex[curWeek])ex[curWeek]={};
  ex[curWeek].s=document.getElementById(`apl-edit-sets-${di}-${ei}`).value.trim();
  ex[curWeek].r=document.getElementById(`apl-edit-reps-${di}-${ei}`).value.trim();
  ex[curWeek].rest=document.getElementById(`apl-edit-rest-${di}-${ei}`).value.trim();
  // Pole przyjmuje RIR (0–5) albo RPE (6–10); zapisujemy oba spójnie: RIR ≈ 10 − RPE.
  const intensity=document.getElementById(`apl-edit-rir-${di}-${ei}`).value.trim().replace(',','.');
  const iv=parseFloat(intensity);
  if(intensity===''){ex[curWeek].rir='';ex[curWeek].rpe='';}
  else if(Number.isFinite(iv)&&iv<=5){ex[curWeek].rir=String(iv);ex[curWeek].rpe=String(10-iv);}
  else if(Number.isFinite(iv)){ex[curWeek].rpe=String(iv);ex[curWeek].rir=String(Math.max(0,10-iv));}
  else{ex[curWeek].rpe=intensity;}
  const tempoEl=document.getElementById(`apl-edit-tempo-${di}-${ei}`);
  const tempoVal=tempoEl?tempoEl.value.trim():'';
  ex.tempo=tempoVal;
  ex[curWeek].tempo=tempoVal;
  // zachowaj kompatybilność wsteczną (tydzień 1 = pola płaskie)
  if(curWeek===(aplLastPlan.weekKeys||['w1'])[0]){
    ex.sets=ex[curWeek].s;ex.reps=ex[curWeek].r;ex.rest=ex[curWeek].rest;ex.rir=ex[curWeek].rir||'';ex.rpe=ex[curWeek].rpe;
  }
  notify('✓ Ćwiczenie zaktualizowane');
  aplRerenderCurrent();
}

function aplRerenderCurrent(){
  if(!aplLastPlan)return;
  aplRenderPlan(aplLastPlan,aplLastClient,aplLastPlan.method,aplLastPlan.method,aplLastPlan.daysPerWeek,aplLastPlan.weeks);
}

function aplAddExercise(di){
  if(!aplLastPlan||!aplLastPlan.days[di])return;
  if(typeof aplAmateurMayAddExercise==='function'&&!aplAmateurMayAddExercise(aplLastPlan,di)){notify('Plan Amator może mieć maksymalnie 5 ćwiczeń na sesję.');return;}
  aplLastPlan.days[di].exercises.push({name:'Nowe ćwiczenie',sets:'3',reps:'10',rest:'90s',rir:'7',kg:'',notes:''});
  aplRerenderCurrent();
  const ei=aplLastPlan.days[di].exercises.length-1;
  setTimeout(()=>aplEditExercise(di,ei),80);
}
function aplRemoveExercise(di,ei){
  if(!aplLastPlan||!aplLastPlan.days[di])return;
  aplLastPlan.days[di].exercises.splice(ei,1);
  aplRerenderCurrent();
  notify('Ćwiczenie usunięte');
}
function aplMoveExercise(di,ei,dir){
  if(!aplLastPlan||!aplLastPlan.days[di])return;
  const exs=aplLastPlan.days[di].exercises;
  const ni=ei+dir;
  if(ni<0||ni>=exs.length)return;
  [exs[ei],exs[ni]]=[exs[ni],exs[ei]];
  aplRerenderCurrent();
}
function aplSwapExercise(di,ei){
  if(typeof gwbSwap==='function'&&gwbSwap(di,ei))return;
  const ex=aplLastPlan?.days[di]?.exercises[ei];
  if(!ex)return;
  aplEditExercise(di,ei);
  setTimeout(()=>{
    const inp=document.getElementById(`apl-edit-name-${di}-${ei}`);
    if(!inp)return;
    aplBindExAcSource(inp,ex);
    inp.dataset.altFor=ex.name||inp.dataset.altFor||'';
    inp.value='';
    const part=inp.dataset.exCat||'tej samej partii';
    inp.placeholder='Szukaj w '+part+' — sztanga / hantle / brama / ławka';
    if(typeof exAcRender==='function')exAcRender(inp);
    inp.focus();
  },60);
  notify('Wybierz z tej samej partii: maszyna albo ławka / hantle');
}
function aplAddDay(){
  if(!aplLastPlan)return;
  if(typeof aplAmateurMayAddDay==='function'&&!aplAmateurMayAddDay(aplLastPlan)){notify('Plan Amator może mieć tylko tyle sesji, ile zadeklarowano w formularzu.');return;}
  const n=(aplLastPlan.days||[]).length+1;
  aplLastPlan.days.push({dayName:'Dzień '+n+' — Nowy',focus:'',warmupExercises:[],exercises:[{name:'Ćwiczenie 1',sets:'3',reps:'10',rest:'90s',rir:'7',kg:'',notes:''}]});
  aplLastPlan.daysPerWeek=aplLastPlan.days.length;
  aplRerenderCurrent();
}
function aplRemoveDay(di){
  if(!aplLastPlan||!aplLastPlan.days[di])return;
  if(!confirm('Usunąć dzień '+(di+1)+'?'))return;
  aplLastPlan.days.splice(di,1);
  aplLastPlan.daysPerWeek=aplLastPlan.days.length;
  aplRerenderCurrent();
  notify('Dzień usunięty');
}
function aplEditDayName(di){
  const d=aplLastPlan?.days[di];if(!d)return;
  const v=prompt('Nazwa dnia:',d.dayName);
  if(v&&v.trim()){d.dayName=v.trim();aplRerenderCurrent();}
}
function aplCreateBlankPlan(){
  const cid=(document.getElementById('apl-client')||{}).value||'';
  const client=cid?CL.find(x=>x.id===cid):null;
  aplLastPlan={
    planName:'Nowy plan ręczny',
    summary:'Plan tworzony od podstaw przez trenera.',
    method:'Custom',
    weeks:4,
    daysPerWeek:3,
    sessionDuration:60,
    periodization:'Ustaw własne zasady progresji.',
    deload:'',warmup:'',cooldown:'',nutritionTip:'',
    weekKeys:['w1'],phases:{w1:'Tydzień 1'},currentWeek:'w1',
    days:[
      {dayName:'Dzień 1',focus:'',warmupExercises:[],exercises:[{name:'Ćwiczenie 1',sets:'3',reps:'10',rest:'90s',rir:'7',kg:'',notes:''}]},
      {dayName:'Dzień 2',focus:'',warmupExercises:[],exercises:[{name:'Ćwiczenie 1',sets:'3',reps:'10',rest:'90s',rir:'7',kg:'',notes:''}]},
      {dayName:'Dzień 3',focus:'',warmupExercises:[],exercises:[{name:'Ćwiczenie 1',sets:'3',reps:'10',rest:'90s',rir:'7',kg:'',notes:''}]},
    ]
  };
  aplLastClient=client;
  const goal=(document.querySelector('#apl-goals .active')||{}).dataset?.val||'masa';
  aplRenderPlan(aplLastPlan,client,goal,'Custom','3','4');
  notify('Pusty plan gotowy — kliknij ✏️ przy ćwiczeniu i wybierz z listy');
  setTimeout(()=>{
    if(aplLastPlan?.days?.[0]?.exercises?.[0])aplEditExercise(0,0);
  },120);
}
window.aplBindExAcSource=aplBindExAcSource;
window.aplInitExerciseNameInput=aplInitExerciseNameInput;
window.aplAddExercise=aplAddExercise;
window.aplRemoveExercise=aplRemoveExercise;
window.aplMoveExercise=aplMoveExercise;
window.aplSwapExercise=aplSwapExercise;
window.aplAddDay=aplAddDay;
window.aplRemoveDay=aplRemoveDay;
window.aplEditDayName=aplEditDayName;
window.aplCreateBlankPlan=aplCreateBlankPlan;

/** Plan do zapisu: bieżący tydzień jako wartości bazowe + pełna progresja tygodniowa (w1…wN), żeby Live i podgląd szły tydzień po tygodniu. */
function aplBuildSavedPlan(src,cid,client,id){
  const weekKeys=Array.isArray(src.weekKeys)&&src.weekKeys.length?src.weekKeys.slice():['w1'];
  const curWeek=src.currentWeek||weekKeys[0];
  const rirOf=(wp,e)=>{
    if(wp&&wp.rir!=null&&wp.rir!=='')return String(wp.rir);
    const n=parseFloat(e&&e.rir);
    return Number.isFinite(n)&&n<=5?String(e.rir):'';
  };
  return withTrainer({
    id:id,
    ...(typeof gwbSaveMetadata==='function'?gwbSaveMetadata(src):{}),
    name:src.planName||'Plan AI',
    rationale:src.rationale||null,
    bookRules:Array.isArray(src.bookRules)?src.bookRules:null,
    bookCoverage:src.bookCoverage||null,
    clientId:cid||null,
    clientName:client?client.name:'',
    method:src.method||'Custom',
    duration:src.weeks||8,
    progression:src.progression||'',
    amateurIntake:window._aplAmateurIntake?JSON.parse(JSON.stringify(window._aplAmateurIntake)):null,
    // Tylko ślad wywiadu (bez danych zdrowotnych — plan czyta też klient).
    planInterview:src.planInterview?{at:src.planInterview.at||'',method:src.planInterview.method||'',needsTrainerReview:!!src.planInterview.needsTrainerReview}:null,
    proIntake:window._aplProIntake?JSON.parse(JSON.stringify(window._aplProIntake)):null,
    weekKeys:weekKeys,
    currentWeek:curWeek,
    phases:src.phases||null,
    days:(src.days||[]).map(d=>({
      day:d.dayName,
      muscles:d.focus||'',
      exercises:(d.exercises||[]).map(e=>{
        const wp=e[curWeek]||{};
        const name=e.name||'Ćwiczenie';
        const out={
          name,
          ...(e.exerciseId?{exerciseId:e.exerciseId}:{}),
          ...(e.id?{id:e.id}:{}),
          ...(e.muscleGroup?{muscleGroup:e.muscleGroup}:{}),
          ...(e.cat?{cat:e.cat}:{}),
          ...(e.loadUnit?{loadUnit:e.loadUnit}:{}),
          sets:wp.s||e.sets||'3',
          reps:wp.r||e.reps||'10',
          rest:wp.rest||e.rest||'90s',
          rpe:wp.rpe||e.rpe||'',
          rir:rirOf(wp,e),
          tempo:e.tempo||wp.tempo||'',
          kg:wp.kg||e.kg||'',
          drop:wp.drop!=null?wp.drop:(e.drop||''),
          dropStep:wp.dropStep!=null?wp.dropStep:(e.dropStep||''),
          intensification:typeof exerciseIntensificationMethods==='function'?exerciseIntensificationMethods(e):[],
          note:e.notes||e.note||'',
          alt:e.alt||(typeof altsForExercise==='function'?altsForExercise(name).join(', '):'')
        };
        weekKeys.forEach(wk=>{
          const w=e[wk];
          if(w&&typeof w==='object')out[wk]={s:w.s||'',r:w.r||'',rest:w.rest||'',rpe:w.rpe!=null?String(w.rpe):'',rir:rirOf(w,{}),kg:w.kg||'',drop:w.drop!=null?w.drop:out.drop,dropStep:w.dropStep!=null?w.dropStep:out.dropStep};
        });
        return out;
      })
    })),
    source:'ai',
    createdAt:new Date().toISOString()
  });
}
window.aplBuildSavedPlan=aplBuildSavedPlan;
let aplSaveState=null;
/** Zapis planu AI potwierdzany przez bazę; ponowienie używa tego samego id (bez duplikatów). */
async function aplSavePlan(){
  if(!aplLastPlan){notify('Brak planu do zapisania!');return null;}
  if(typeof gwbBeforeSave==='function'&&!gwbBeforeSave(aplLastPlan))return null;
  if(window._aplAmateurIntake&&typeof aplAmateurPlanIssues==='function'){
    const issues=aplAmateurPlanIssues(aplLastPlan);window._aplAmateurPlanIssues=issues;
    if(issues.length){notify('Popraw plan Amator przed zapisem: '+issues[0]);return null;}
  }
  if(window._aplAmateurIntake&&typeof aplAmateurConfirmReview==='function'&&!aplAmateurConfirmReview())return null;
  const cid=document.getElementById('apl-client').value;
  const client=cid?CL.find(x=>x.id===cid):null;
  if(aplSaveState&&aplSaveState.src===aplLastPlan&&aplSaveState.cid===cid){
    if(aplSaveState.pending)return aplSaveState.promise;
  }else aplSaveState={src:aplLastPlan,cid,id:newId('p'),pending:false,saved:null,savedSig:'',promise:null};
  const state=aplSaveState;
  const newPlan=aplBuildSavedPlan(aplLastPlan,cid,client,state.id);
  const sig=JSON.stringify({...newPlan,createdAt:''});
  if(state.saved&&state.savedSig===sig){notify('Ten plan jest już zapisany.');return state.saved;}
  if(state.saved)newPlan.createdAt=state.saved.createdAt;
  const firstSave=!state.saved;
  const btn=document.getElementById('apl-save-btn');
  if(btn){btn.disabled=true;btn.textContent='Zapisywanie…';}
  state.pending=true;
  state.promise=(async()=>{
    let saved=null;
    try{saved=await persistById('plans',newPlan);}catch(e){saved=null;}
    state.pending=false;
    if(!saved){
      if(btn){btn.disabled=false;btn.textContent='💾 Zapisz ponownie';}
      notify('⚠ Plan nie został zapisany — sprawdź internet i kliknij „Zapisz ponownie”.');
      return null;
    }
    state.saved=newPlan;state.savedSig=sig;
    if(typeof gwbAfterSave==='function')gwbAfterSave(state.src,newPlan);
    if(btn){btn.disabled=false;btn.textContent='✓ Zapisany';}
    const ix=PL.findIndex(p=>p&&p.id===newPlan.id);
    if(ix>=0)PL[ix]=newPlan;else PL.push(newPlan);
    if(!firstSave){notify('✅ Zmiany w planie „'+newPlan.name+'” zapisane');return newPlan;}
    addNotification('system','Plan AI zapisany!','"'+newPlan.name+'" dodany do planów'+(client?' klienta '+client.name:''),'plans');
    notify(`✅ Plan "${newPlan.name}" zapisany${client?' dla '+client.name:''}!`);
    if(cid&&client&&typeof maybeSchedulePlanToCalendar==='function'){
      maybeSchedulePlanToCalendar(newPlan.id,{weeks:4});
    }else if(cid&&client&&confirm('Dodać dni planu do kalendarza na najbliższe 4 tygodnie?')){
      if(typeof schedulePlanToCalendar==='function')schedulePlanToCalendar(newPlan.id,{weeks:4});
    }
    if(cid&&typeof maybeResumeOnboard==='function'){
      if(window._onboardResumeAfterApl===cid){
        window._onboardResumeAfterApl=null;
        if(typeof renderOnboardAplBanner==='function')renderOnboardAplBanner();
      }
      maybeResumeOnboard(cid);
    }
    return newPlan;
  })();
  return state.promise;
}

/** Kontrola wygenerowanego planu: ograniczenia klienta, czas sesji, brak zakresu/RIR/przerwy. Tylko podpowiedzi — decyduje trener. */
function aplRestSec(v){
  const s=String(v==null?'':v).toLowerCase().replace(',','.');
  const n=parseFloat(s);if(!Number.isFinite(n))return 90;
  if(/min|'/.test(s))return Math.round(n*60);
  if(/s/.test(s))return Math.round(n);
  return n<=5?Math.round(n*60):Math.round(n);
}
window.aplRestSec=aplRestSec;
function aplPlanChecks(plan,ctx){
  ctx=ctx||{};
  const out=[];
  const wk=plan&&(plan.currentWeek||(plan.weekKeys||[])[0]);
  const days=(plan&&plan.days)||[];
  const names=[];
  days.forEach(d=>(d.exercises||[]).forEach(e=>{if(e&&e.name)names.push(String(e.name));}));
  const limitSrc={injuries:String(ctx.injuries||'').trim()};
  const limits=limitSrc.injuries&&typeof cpClientLimitConflicts==='function'?cpClientLimitConflicts(limitSrc,names):[];
  if(limits.length)out.push({tone:'act',kind:'limit',text:'Ćwiczenia sprzeczne z ograniczeniem ('+limits[0].area+'): '+limits.map(x=>x.exercise).slice(0,4).join(', ')+' — zamień przed zapisem.'});
  const target=parseFloat(ctx.duration);
  days.forEach((d,i)=>{
    let sec=8*60;
    (d.exercises||[]).forEach(e=>{
      const w=(wk&&e[wk])||{};
      const sets=parseInt(w.s||e.sets,10)||3;
      sec+=sets*(40+aplRestSec(w.rest||e.rest));
    });
    const min=Math.round(sec/60);
    if(Number.isFinite(target)&&target>0&&min>target*1.15)out.push({tone:'watch',kind:'time',text:(d.dayName||('Dzień '+(i+1)))+': ok. '+min+' min przy założonych '+target+' min — usuń serię lub ćwiczenie.'});
  });
  const missing=[];
  days.forEach(d=>(d.exercises||[]).forEach(e=>{
    const w=(wk&&e[wk])||{};
    const reps=String(w.r||e.reps||'');
    const rir=String(w.rir!=null&&w.rir!==''?w.rir:(parseFloat(e.rir)<=5?e.rir:''));
    if(!reps||(!rir&&!(w.rpe||e.rpe)))missing.push(e.name);
  }));
  if(missing.length)out.push({tone:'watch',kind:'fields',text:'Bez zakresu powtórzeń albo RIR: '+missing.slice(0,4).join(', ')+(missing.length>4?' i '+(missing.length-4)+' inne':'')+'.'});
  if(!plan||!plan.progression)out.push({tone:'watch',kind:'progression',text:'Brak zasady progresji — wybierz ją przed zapisem.'});
  if(typeof aplPlanPatternRedundancy==='function'){
    const red=aplPlanPatternRedundancy(plan,{notes:ctx.notes||''});
    if(red.length)out.push({tone:'watch',kind:'pattern',text:'Powtórzony wzorzec ruchowy — '+aplPatternRedundancyText(red)+'. Zamień przyciskiem 🔄.'});
  }
  if(plan&&plan.frequencyRequest&&typeof aplFrequencyGaps==='function'){
    const gaps=aplFrequencyGaps(plan,plan.frequencyRequest);
    if(gaps.length)out.push({tone:'act',kind:'frequency',text:'Partia w mniej niż '+plan.frequencyRequest.min+' treningach ('+(plan.frequencyRequest.source==='notes'?'prośba z uwag':plan.frequencyRequest.source==='method'?'FBW':'zasada: każda partia 2× w tygodniu')+'): '+gaps.map(g=>g.label+' '+g.present.length+'×').join(', ')+' — dodaj ćwiczenie w drugim dniu.'});
  }
  if(plan&&Array.isArray(plan.frequencyFix)&&plan.frequencyFix.length)out.push({tone:'watch',kind:'frequency-fix',text:'Rozłożono partie na '+plan.frequencyRequest.min+' treningi: '+plan.frequencyFix.map(x=>x.group+' → '+x.to+' ('+x.exercise+', '+x.sets+' s.)').join('; ')+'. Możesz zamienić ćwiczenie na inny wariant przyciskiem 🔄.'});
  if(plan&&plan.incompleteDays>0)out.push({tone:'act',kind:'days',text:'AI nie wygenerowało '+plan.incompleteDays+' '+(plan.incompleteDays===1?'dnia':'dni')+' planu — wygeneruj plan ponownie albo dodaj dzień ręcznie.'});
  if(plan&&Array.isArray(plan.volumeTopUp)&&plan.volumeTopUp.length)out.push({tone:'watch',kind:'volume-topup',text:'Dołożono serie do minimum tygodniowego ('+(plan.volumeTarget&&plan.volumeTarget.label||'')+'): '+plan.volumeTopUp.map(x=>x.cat+' '+x.from+'→'+x.to).join(', ')+'.'});
  if(ctx.level&&typeof aplVolumeTarget==='function'&&days.length){
    const vt=aplVolumeTarget(ctx.level,ctx.duration,ctx.pharma);
    if(typeof plivVolumeOverride==='function')plivVolumeOverride(vt);
    const isCore=e=>typeof aplNormalizeMuscleCategory==='function'&&aplNormalizeMuscleCategory(e)==='core';
    const shortDays=[];
    const weekly={};
    days.forEach((d,i)=>{
      const main=(d.exercises||[]).filter(e=>e&&!isCore(e));
      if(main.length<vt.exMin)shortDays.push((d.dayName||('Dzień '+(i+1))).split(/[—–-]/)[0].trim()+' ('+main.length+' ćw.)');
      main.forEach(e=>{
        const cat=typeof aplNormalizeMuscleCategory==='function'?aplNormalizeMuscleCategory(e):'inne';
        if(cat==='inne')return;
        const w=(wk&&e[wk])||{};
        weekly[cat]=(weekly[cat]||0)+(parseInt(w.s||e.sets,10)||3);
      });
    });
    if(shortDays.length)out.push({tone:'watch',kind:'volume',text:'Za mało ćwiczeń jak na staż '+vt.label+' (cel '+vt.exMin+'–'+vt.exMax+' głównych): '+shortDays.join(', ')+'.'});
    const names={klatka:'klatka',plecy:'plecy',nogi:'nogi',barki:'barki',posladki:'pośladki'};
    const low=Object.keys(names).filter(k=>weekly[k]>0&&weekly[k]<vt.weeklyMin).map(k=>names[k]+' '+weekly[k]);
    if(low.length)out.push({tone:'watch',kind:'volume-week',text:'Mała objętość tygodniowa (cel '+vt.weekly+' serii): '+low.join(', ')+'.'});
    const high=Object.keys(names).filter(k=>weekly[k]>vt.weeklyMax).map(k=>names[k]+' '+weekly[k]);
    if(high.length)out.push({tone:'watch',kind:'volume-high',text:'Duża objętość bezpośrednia (powyżej startowego zakresu '+vt.weekly+' serii): '+high.join(', ')+'. Utrzymaj ją tylko przy dobrej regeneracji i celowej specjalizacji; w innym przypadku zmniejsz najpierw serie, nie dokładaj kolejnych ćwiczeń.'});
  }
  return out;
}
window.aplPlanChecks=aplPlanChecks;
function aplPlanChecksHTML(plan){
  const injuries=[document.getElementById('apl-injuries')?.value||''];
  const cid=document.getElementById('apl-client')?.value||'';
  const c=cid?(window.CL||[]).find(x=>x&&x.id===cid):null;
  if(c&&typeof clientInjuriesText==='function')injuries.push(clientInjuriesText(c));
  const checks=aplPlanChecks(plan,{injuries:injuries.filter(Boolean).join(' · '),duration:(typeof aplGetVal==='function'?aplGetVal('apl-duration'):'')||plan.sessionDuration||'',level:(typeof aplGetVal==='function'?aplGetVal('apl-levels'):'')||(c&&c.level)||'',pharma:document.getElementById('apl-pharma-status')?.value||'',notes:document.getElementById('apl-notes')?.value||''});
  const esc=s=>String(s).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const labels={progression:{linear:'liniowa (ciężar co tydzień)',double:'podwójna (najpierw powtórzenia, potem ciężar)',dup:'falowa dzienna (DUP)',wave:'falowa tygodniowa',block:'blokowa'}};
  const prog=plan&&plan.progression?(labels.progression[plan.progression]||plan.progression):'';
  const tips=typeof aplBiomechTips==='function'?aplBiomechTips(plan):[];
  return '<div data-apl-checks style="margin-top:12px;padding:12px;border:1px solid var(--border2);border-radius:10px;background:var(--s3);font-size:12px;">'
    +'<strong>Kontrola planu</strong>'
    +(prog?'<div style="margin-top:6px;">Zasada progresji: <b>'+esc(prog)+'</b> — w Live sugestie liczone tą samą zasadą.</div>':'')
    +(plan&&plan.volumeTarget?'<div data-apl-volume-target style="margin-top:4px;">Cel objętości: <b>'+esc(plan.volumeTarget.weekly)+' serii/tydz.</b> na główną partię ('+esc(plan.volumeTarget.label)+')'+(/wspomagany|TRT/.test(plan.volumeTarget.label)?'':' — status farmakologiczny nieustawiony, liczone jak dla naturalnego')+'. Źródła: Schoenfeld 2017, Baz-Valle 2022, Pelland 2024.</div>':'')
    +(checks.length?'<ul style="margin:6px 0 0;padding-left:18px;">'+checks.map(c=>'<li data-apl-check="'+esc(c.kind)+'" style="color:'+(c.tone==='act'?'var(--accent)':'var(--text)')+';">'+esc(c.text)+'</li>').join('')+'</ul>'
      :'<div data-apl-check="ok" style="margin-top:6px;color:var(--teal);">✓ Bez kolizji z ograniczeniami, sesje mieszczą się w czasie, każde ćwiczenie ma zakres i RIR.</div>')
    +(tips.length?'<div data-apl-biomech-tips style="margin-top:10px;padding:9px 10px;border-left:3px solid var(--teal);background:rgba(61,207,178,.07);"><b style="color:var(--teal);">Wskazówka biomechaniczna</b><ul style="margin:5px 0 0;padding-left:18px;">'+tips.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul></div>':'')
    +'</div>';
}
window.aplPlanChecksHTML=aplPlanChecksHTML;

function aplStripAutoStructureNotes(raw){
  const text=String(raw||'');
  if(!text)return'';
  // Usuń auto-wstawione bloki presetu (stare i z markerem), zostaw ręczne uwagi trenera.
  return text
    .replace(/\n?<!--APL-AUTO-STRUCT-->[\s\S]*?<!--\/APL-AUTO-STRUCT-->/g,'')
    .split(/\n/)
    .filter(line=>{
      const t=line.trim();
      if(!t)return true;
      if(/^STRUKTURA 3 DNI:/i.test(t))return false;
      if(/Push\+czworogłowe|Pull\+dwugłowe|D3 Upper \(klatka\+plecy\+barki\+ramiona\)/i.test(t))return false;
      return true;
    })
    .join('\n')
    .replace(/\n{3,}/g,'\n\n')
    .trim();
}
function aplAutoStructureNoteBlock(){
  return'<!--APL-AUTO-STRUCT-->\nSTRUKTURA 3 DNI: D1 Push+czworogłowe; D2 Pull+dwugłowe; D3 Upper (klatka+plecy+barki+ramiona). Priorytet sylwetkowy na start sesji. Stretch-mediated + maszyny/wyciągi. Serie 3-4, RIR 0-2, tempo 3-1-1-0.\n<!--/APL-AUTO-STRUCT-->';
}
function aplSyncAutoStructureNotes(){
  const notes=document.getElementById('apl-notes');
  if(!notes)return;
  const method=typeof aplGetVal==='function'?String(aplGetVal('apl-methods')||''):'';
  const days=typeof aplGetVal==='function'?parseInt(aplGetVal('apl-days'),10):0;
  const cleaned=aplStripAutoStructureNotes(notes.value);
  // Preset PPL 3-dniowy tylko gdy faktycznie wybrano PPL + 3 dni — inaczej nie trzymaj starej struktury w uwagach.
  if(method==='PPL'&&days===3){
    if(/STRUKTURA 3 DNI:/i.test(notes.value)||/<!--APL-AUTO-STRUCT-->/.test(notes.value)){
      notes.value=cleaned?(cleaned+'\n'+aplAutoStructureNoteBlock()):aplAutoStructureNoteBlock();
    }
    return;
  }
  if(cleaned!==String(notes.value||'').trim()){
    notes.value=cleaned;
  }
}
window.aplStripAutoStructureNotes=aplStripAutoStructureNotes;
window.aplSyncAutoStructureNotes=aplSyncAutoStructureNotes;

function aplApplyHypertrophy3DayPreset(){
  document.querySelectorAll('#apl-days .apl-opt').forEach(b=>b.classList.toggle('active',b.dataset.val==='3'));
  document.querySelectorAll('#apl-methods .apl-opt').forEach(b=>b.classList.toggle('active',b.dataset.val==='PPL'));
  const notes=document.getElementById('apl-notes');
  if(notes){
    const manual=aplStripAutoStructureNotes(notes.value);
    notes.value=manual?(manual+'\n'+aplAutoStructureNoteBlock()):aplAutoStructureNoteBlock();
  }
  if(typeof aplRefreshRationale==='function')aplRefreshRationale();
  notify('✓ Preset 3 dni hipertrofii (PPL) — zmiana metody/dni usunie auto-strukturę z uwag');
}
window.aplApplyHypertrophy3DayPreset=aplApplyHypertrophy3DayPreset;

function aplExportPlan(){
  if(!aplLastPlan){notify('Brak planu!');return;}
  const txt=JSON.stringify(aplLastPlan,null,2);
  const blob=new Blob([txt],{type:'application/json'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download=`plan-${aplLastPlan.planName?.replace(/\s/g,'-')||'ai'}.json`;
  a.click();
  notify('⬇ Plan wyeksportowany jako JSON');
}

// ════════════════════════════════════════
// EKSPORT PLANU DO PDF (przez istniejący #report-overlay)
// ════════════════════════════════════════
function showPlanPDFOverlay(html,title){
  const box=document.getElementById('report-container');
  const ov=document.getElementById('report-overlay');
  const t=document.getElementById('report-overlay-title');
  if(!box||!ov){if(typeof notify==='function')notify('Brak podglądu PDF');return;}
  box.innerHTML=html;
  if(t)t.textContent=title||'PLAN TRENINGOWY';
  ov.style.display='flex';
}
function aplExportPlanPDF(){
  if(!aplLastPlan){notify('Brak planu!');return;}
  const cid=document.getElementById('apl-client')?.value;
  const client=cid?CL.find(x=>x.id===cid):null;
  const html=buildPlanPDFHTML(aplLastPlan,client);
  showPlanPDFOverlay(html,'PLAN TRENINGOWY — '+(aplLastPlan.planName||'AI').toUpperCase());
}
function exportSavedPlanPDF(planId){
  const plan=(window.PL||[]).find(p=>p&&p.id===planId);
  if(!plan){if(typeof notify==='function')notify('Nie znaleziono planu');return;}
  const client=(window.CL||[]).find(c=>c&&c.id===plan.clientId)||(plan.clientName?{name:plan.clientName}:null);
  try{
    const model=planToPdfModel(plan);
    const html=buildPlanPDFHTML(model,client);
    showPlanPDFOverlay(html,'PLAN TRENINGOWY — '+String(model.planName||plan.name||'').toUpperCase());
  }catch(e){
    console.error('exportSavedPlanPDF',e);
    if(typeof notify==='function')notify('⚠ Nie udało się przygotować PDF: '+((e&&e.message)||e));
  }
}

function planPdfEsc(s){
  if(typeof escHtml==='function')return escHtml(s);
  return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function planPdfSplitLabel(plan){
  const days=plan.days||[];
  const parts=days.map(d=>{
    const focus=String(d.focus||'').trim();
    if(focus)return focus;
    return String(d.dayName||'').replace(/^dzień\s*\d+\s*[—–-]\s*/i,'').trim();
  }).filter(Boolean);
  if(parts.length)return parts.join(' / ');
  return plan.method||'—';
}
function planPdfProgressionLabel(plan){
  const raw=String(plan.progression||plan.progressionType||'').toLowerCase();
  const map={linear:'linear',dup:'DUP',wave:'falowa',block:'blokowa',double:'podwójna',ai:'AI'};
  if(map[raw])return map[raw];
  if(/liniow/.test(String(plan.periodization||'')))return 'linear';
  return raw||'linear';
}
function planPdfIsPriority(ex,client){
  if(!ex)return false;
  if(ex.priority===true||ex.priorytet===true)return true;
  if(/priorytet/i.test(String(ex.notes||ex.note||'')))return true;
  const pri=(client&&client.physiquePriority)||[];
  if(!pri.length)return false;
  const blob=(String(ex.muscleGroup||'')+' '+String(ex.name||'')).toLowerCase();
  return pri.some(p=>p&&blob.includes(String(p).toLowerCase().slice(0,4)));
}
function planPdfWeekArrow(ex,wk,prevWk){
  if(!prevWk||!ex)return '';
  const cur=ex[wk]||{},prev=ex[prevWk]||{};
  const kg=parseFloat(cur.kg),pkg=parseFloat(prev.kg);
  const rpe=parseFloat(cur.rpe),prpe=parseFloat(prev.rpe);
  let dir=0;
  if(!isNaN(kg)&&!isNaN(pkg)&&kg!==pkg)dir=kg>pkg?1:-1;
  else if(!isNaN(rpe)&&!isNaN(prpe)&&rpe!==prpe)dir=rpe>prpe?1:-1;
  if(dir>0)return '<span class="plan-pdf-arrow-up">▲</span>';
  if(dir<0)return '<span class="plan-pdf-arrow-dn">▼</span>';
  return '';
}
function planPdfWeekCell(ex,wk,prevWk,ints){
  const w=(ex&&ex[wk])||{};
  const s=w.s||ex.sets||'3';
  const r=w.r||ex.reps||'10';
  const rpe=w.rpe||ex.rpe||ex.rir||'';
  const kg=w.kg!=null&&w.kg!==''?String(w.kg):'';
  return `<div class="plan-pdf-wk"><div class="plan-pdf-wk-sr">${planPdfEsc(s)}×${planPdfEsc(r)}${planPdfWeekArrow(ex,wk,prevWk)}</div>${rpe?`<div class="plan-pdf-wk-rpe">RPE ${planPdfEsc(rpe)}</div>`:''}${kg?`<div class="plan-pdf-wk-kg">${planPdfEsc(kg)} kg</div>`:''}${(ints||[]).length&&typeof planPdfIntTag==='function'?`<div class="plan-pdf-wk-ints">${ints.map(planPdfIntTag).join('')}</div>`:''}</div>`;
}

/** Zapisany plan z biblioteki / profilu → model PDF (jak generator AI). */
function planPdfBareEx(ex){
  if(typeof ex!=='string')return null;
  const raw=String(ex).trim();
  const m=raw.match(/^(.*?)(?:\s+(\d+)\s*[x×]\s*(\d+(?:\s*-\s*\d+)?))?(?:\s*@\s*(\d+(?:[.,]\d+)?)\s*(%|kg)?)?\s*$/i);
  const amt=m&&m[4]?String(m[4]).replace(',','.'):'';
  const unit=((m&&m[5])||'').toLowerCase();
  return{
    name:(m&&m[1]?m[1]:raw).trim()||'Ćwiczenie',
    sets:(m&&m[2])||'3',
    reps:((m&&m[3])||'10').replace(/\s/g,''),
    kg:unit==='kg'?amt:'',
    rest:'90s'
  };
}
function planPdfIntensity(src,w){
  const rpe=(w&&w.rpe)||src.rpe||'';
  if(rpe!==''&&rpe!=null)return String(rpe);
  const rir=parseFloat((w&&w.rir)!=null&&(w&&w.rir)!==''?w.rir:src.rir);
  if(!isNaN(rir))return String(Math.max(0,10-rir));
  return '';
}
function planToPdfModel(plan){
  plan=plan||{};
  const weekKeys=(Array.isArray(plan.weekKeys)&&plan.weekKeys.length)?plan.weekKeys.slice():['w1'];
  const days=(plan.days||[]).filter(d=>d&&!d.rest).map((d,di)=>{
    const exercises=(d.exercises||[]).map(ex=>{
      const src=planPdfBareEx(ex)||(ex&&typeof ex==='object'?ex:{name:'Ćwiczenie'});
      const sets=String(src.sets||src.s||'3');
      const reps=String(src.reps||src.r||'10');
      const rest=String(src.rest||src.rs||'90s');
      const kg=src.kg!=null&&src.kg!==''?String(src.kg):'';
      const rpe=planPdfIntensity(src,null);
      const notes=[src.notes,src.note,src.tempo].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join(' · ');
      const out={
        name:src.name||src.n||'Ćwiczenie',
        sets,reps,rest,kg,
        rir:src.rir||'',
        rpe,
        notes,note:src.note||src.notes||'',
        tempo:src.tempo||'',
        priority:src.priority===true||src.priorytet===true,
        intensification:src.intensification||src.intensificationMethods||'',
        drop:src.drop||'',dropStep:src.dropStep||'',rp:src.rp||'',cluster:src.cluster||'',
        muscleGroup:src.muscleGroup||d.muscles||d.focus||''
      };
      weekKeys.forEach(wk=>{
        const w=src[wk];
        const cell=w&&typeof w==='object'?w:null;
        out[wk]={
          s:(cell&&(cell.s||cell.sets))||sets,
          r:(cell&&(cell.r||cell.reps))||reps,
          kg:cell&&cell.kg!=null&&cell.kg!==''?String(cell.kg):kg,
          rpe:planPdfIntensity(src,cell),
          rest:(cell&&cell.rest)||rest
        };
      });
      return out;
    });
    const dayLabel=d.dayName||d.day||('Dzień '+(di+1));
    const focus=d.focus||d.muscles||d.name||'';
    const dayName=(d.dayName||(focus&&d.day&&!String(d.day).includes(focus)?d.day+' — '+focus:dayLabel));
    return{dayName,focus,exercises};
  });
  return{
    planName:plan.planName||plan.name||'Plan treningowy',
    method:plan.method||'',
    daysPerWeek:plan.daysPerWeek||days.length||'—',
    weeks:plan.weeks||plan.duration||weekKeys.length||'—',
    progression:plan.progression||plan.progressionType||'',
    periodization:plan.periodization||'',
    deload:plan.deload||'',
    warmup:plan.warmup||'',
    nutritionTip:plan.nutritionTip||'',
    weeklyVolume:plan.weeklyVolume,
    adaptation_notes:plan.adaptation_notes||plan.adaptationNotes||'',
    mezocycle_overview:plan.mezocycle_overview||'',
    weekly_progression_schema:plan.weekly_progression_schema||[],
    progressionRules:plan.progressionRules,
    weekKeys,
    phases:plan.phases||{},
    days
  };
}

function planPdfBiomechTip(ex){
  if(!ex||!ex.name)return '';
  let source=ex;
  try{
    const lib=typeof allExercises==='function'?allExercises():[].concat(window.DEF_EX||[],window.EX||[]);
    source=lib.find(x=>String(x&&x.name||'').toLowerCase()===String(ex.name||'').toLowerCase())||ex;
  }catch(_){ /* plan pozostaje czytelny także bez biblioteki */ }
  if(typeof exerciseBiomech!=='function')return '';
  const b=exerciseBiomech(source);
  const n=String(ex.name||'').toLowerCase();
  const cues={
    vertical_pull:'Pozwól ramionom wydłużyć się u góry, potem prowadź łokcie w dół; nie odchylaj tułowia, aby zamienić ruch w wiosło.',
    horizontal_pull:'Najpierw kontroluj sięgnięcie łopatki, potem prowadź łokieć do tułowia; nie nadrabiaj przeprostem lędźwi.',
    horizontal_push:'Nadgarstek utrzymuj nad łokciem, a tor łokcia dobierz do komfortu barku; pełny ROM tylko przy kontroli.',
    vertical_push:'Prowadź ramię w płaszczyźnie łopatki i nie wypychaj żeber do przodu, gdy tracisz kontrolę tułowia.',
    knee_dominant:'Utrzymaj pełny kontakt stopy; kolano może iść w kierunku palców, jeśli ruch jest kontrolowany i tolerowany.',
    hip_dominant:'Cofaj biodra przy stabilnym tułowiu; zakończ zakres zanim ruch przejmie przeprost lędźwi.',
    shoulder_abduction:'Prowadź ruchem łokcia przy lekkim ugięciu; nie szarp tułowiem ani nie unoś barku bez potrzeby.',
    elbow_flexion:'Zginaj łokieć bez kołysania tułowiem; wybierz chwyt, który nie drażni nadgarstka.',
    elbow_extension:'Ustal ramię i prostuj łokieć w tolerowanym zakresie; nie wymuszaj bolesnego końca ruchu.',
    core:'Oddychaj za napiętym tułowiem; celem jest kontrola ruchu, a nie maksymalne wciąganie brzucha.'
  };
  if(/wspiec|calf|lydk/.test(n))return 'Opuść piętę w kontrolowanym, tolerowanym zakresie i nie odbijaj od dołu.';
  if(/rozpiet|fly|peck|butterfly|crossover/.test(n))return 'Kontroluj rozciągnięcie klatki bez wypychania barków do przodu; dobierz zakres do komfortu barku.';
  return cues[b.pattern]||'';
}

// ── Widok planu dla klienta: jeden tydzień na ekranie, cały cykl w wydruku ──
function planPdfIsDeload(phase){return /deload|rozład/i.test(String(phase||''));}
function planPdfDash(v){return String(v==null?'':v).replace(/\s*-\s*/g,'–');}
function planPdfRestLabel(rest){
  const raw=String(rest==null?'':rest).trim();
  const m=raw.match(/^(\d+)\s*s(ek)?\.?$/i);
  if(!m)return raw||'—';
  const sec=parseInt(m[1],10);
  if(sec<60)return sec+' s';
  const min=Math.floor(sec/60),r=sec%60;
  return r?min+':'+String(r).padStart(2,'0')+' min':min+' min';
}
function planPdfCleanTip(tip){
  // „PRIORYTET:” jest już znaczkiem nad nazwą — nie powtarzamy go w tekście.
  const t=String(tip||'').replace(/^\s*PRIORYTET\s*:?\s*/i,'').trim();
  return t?t.charAt(0).toUpperCase()+t.slice(1):'';
}
function planPdfFirstSentence(tip){
  const t=String(tip||'').trim();
  const m=t.match(/^(.{12,}?[.!?])(\s|$)/);
  const first=m?m[1]:t;
  return first.length>90?first.slice(0,87).replace(/\s+\S*$/,'')+'…':first;
}
function planPdfStartWeek(plan,count){
  let wk=0;
  try{
    const key='pl_plan_week_'+String(plan.planName||'').slice(0,60);
    const v=parseInt((typeof localStorage!=='undefined'&&localStorage.getItem(key))||'',10);
    if(!isNaN(v)&&v>=0&&v<count)wk=v;
  }catch(_){ /* bez pamięci przeglądarki zaczynamy od tygodnia 1 */ }
  return wk;
}
function planPdfSetWeek(btn,i){
  const root=btn&&btn.closest?btn.closest('.plan-pdf'):null;
  if(!root)return;
  root.querySelectorAll('.plan-pdf-wtab').forEach(b=>{const on=+b.dataset.wk===i;b.classList.toggle('is-on',on);b.setAttribute('aria-selected',on);});
  root.querySelectorAll('.plan-pdf-dose').forEach(d=>d.classList.toggle('is-on',+d.dataset.wk===i));
  root.querySelectorAll('.plan-pdf-day-wk b').forEach(b=>{b.textContent=String(i+1);});
  try{const name=root.getAttribute('data-plan')||'';localStorage.setItem('pl_plan_week_'+name.slice(0,60),String(i));}catch(_){}
  if(btn.scrollIntoView)try{btn.scrollIntoView({block:'nearest',inline:'center'});}catch(_){}
}
function planPdfSetDay(btn,i){
  const root=btn&&btn.closest?btn.closest('.plan-pdf'):null;
  if(!root)return;
  root.querySelectorAll('.plan-pdf-dtab').forEach(b=>b.classList.toggle('is-on',+b.dataset.day===i));
  root.querySelectorAll('.plan-pdf-day').forEach(d=>d.classList.toggle('is-on',+d.dataset.day===i));
}
function planPdfToggleCycle(btn){
  const root=btn&&btn.closest?btn.closest('.plan-pdf'):null;
  if(!root)return;
  const on=root.classList.toggle('show-cycle');
  btn.textContent=on?'Ukryj tabelę cyklu':'Pokaż cały cykl w tabeli';
}

// ── Metody intensyfikacji na planie: wyraźny znaczek + proste wyjaśnienie dla klienta ──
const PLAN_PDF_INT_SIMPLE={
  myo_reps:{label:'MYO-REPS',color:'#1d4ed8',bg:'#eff4ff',when:'ostatnia seria',simple:'Zrób serię prawie do upadku. Odłóż ciężar na 3–5 głębokich oddechów (ok. 15 s) i zrób 3–5 powtórzeń. Powtórz takie mini-serie 3–4 razy tym samym ciężarem.'},
  drop_set:{label:'DROP SET',color:'#c81e1e',bg:'#fff1f1',when:'ostatnia seria',simple:'Zrób serię prawie do upadku, od razu zmniejsz ciężar o ok. 25% i bez odpoczynku rób dalej, aż zostaną 1–2 powtórzenia w zapasie.'},
  mechanical_drop_set:{label:'DROP SET MECHANICZNY',color:'#9f1239',bg:'#fff1f5',when:'ostatnia seria',simple:'Gdy kończą się siły, bez odpoczynku przejdź na łatwiejszą wersję tego ruchu tym samym ciężarem i rób dalej.'},
  rest_pause:{label:'REST-PAUSE',color:'#b54708',bg:'#fff7ed',when:'ostatnia seria',simple:'Zrób serię prawie do upadku, odpocznij 15–20 s i dorób ile się da (zwykle 2–4 powtórzenia). Możesz to powtórzyć jeszcze raz.'},
  superset:{label:'SUPER-SERIA',color:'#0f766e',bg:'#effcf9',when:'z następnym ćwiczeniem',simple:'Zrób to ćwiczenie i od razu, bez przerwy, drugie wskazane. Odpoczywasz dopiero po obu.'},
  combined_sets:{label:'SERIE ŁĄCZONE',color:'#0e7490',bg:'#ecfeff',when:'blok ćwiczeń',simple:'Zrób wskazane ćwiczenia jedno po drugim, bez przerw. Odpoczywasz dopiero po całym bloku.'},
  giant_set:{label:'SERIA GIGANT',color:'#155e75',bg:'#ecfeff',when:'blok ćwiczeń',simple:'Zrób cały blok ćwiczeń po kolei, bez przerw. Odpoczywasz po całej rundzie.'},
  partial_reps:{label:'POWTÓRZENIA CZĘŚCIOWE',color:'#4d7c0f',bg:'#f7fee7',when:'koniec serii',simple:'Gdy nie dasz rady zrobić pełnego powtórzenia, dorób 3–5 krótszych ruchów w zakresie, który nie boli.'},
  one_and_half:{label:'POWTÓRZENIA 1,5',color:'#3f6212',bg:'#f7fee7',when:'każde powtórzenie',simple:'Pełny ruch w dół, połowa w górę, znowu w dół i dopiero cały ruch w górę. To jedno powtórzenie.'},
  cluster_set:{label:'CLUSTER SET',color:'#067647',bg:'#ecfdf3',when:'w trakcie serii',simple:'Podziel serię na małe porcje (np. po 3 powtórzenia) z 15–30 s przerwy, tym samym ciężarem.'},
  eccentric:{label:'WOLNE OPUSZCZANIE',color:'#854d0e',bg:'#fefce8',when:'każde powtórzenie',simple:'Opuszczaj ciężar powoli, licząc do 3–5. W górę normalnym tempem.'},
  hiit:{label:'INTERWAŁY',color:'#475569',bg:'#f1f5f9',when:'po treningu siłowym',simple:'Krótko bardzo mocno, potem spokojnie, według czasów z planu.'}
};
const PLAN_PDF_INT_RE=[['mechanical_drop_set','drop[ -]?set mechaniczn'],['drop_set','drop[ -]?set|drop[ -]?sety'],['rest_pause','rest[ -]?pause'],['myo_reps','myo[ -]?rep'],['superset','super[ -]?seri'],['giant_set','seri[ae] gigant'],['cluster_set','klast|cluster'],['one_and_half','1[,.]5 powt|powtórzeni[ae] 1[,.]5'],['partial_reps','częściow[ey]? powt|partial'],['eccentric','ekscentrycz'],['hiit','hiit|interwał']];
function planPdfIntMethods(ex){
  if(!ex)return [];
  let list=[];
  try{if(typeof exerciseIntensificationMethods==='function')list=exerciseIntensificationMethods(ex)||[];}catch(_){list=[];}
  if(!list.length){
    // Bez 01-core (np. w teście): czytamy pole intensification i flagi drop/rp/cluster wprost.
    let raw=ex.intensification||[];if(!Array.isArray(raw))raw=raw?[raw]:[];
    raw.forEach(x=>{const t=String(x&&typeof x==='object'?(x.type||x.name||''):x).toLowerCase().replace(/[\s-]+/g,'_');if(PLAN_PDF_INT_SIMPLE[t])list.push({type:t,protocol:x&&typeof x==='object'?(x.protocol||''):'',weeks:x&&typeof x==='object'&&Array.isArray(x.weeks)?x.weeks:null});});
    if(ex.drop&&!list.some(m=>m.type==='drop_set'))list.push({type:'drop_set',protocol:''});
    if(ex.rp&&!list.some(m=>m.type==='rest_pause'))list.push({type:'rest_pause',protocol:''});
    if(ex.cluster&&!list.some(m=>m.type==='cluster_set'))list.push({type:'cluster_set',protocol:''});
  }
  const seen=new Set(list.map(m=>m.type));
  const notes=String(ex.notes||ex.note||'');
  PLAN_PDF_INT_RE.forEach(([type,re])=>{if(!seen.has(type)&&new RegExp(re,'i').test(notes)&&!(type==='drop_set'&&seen.has('mechanical_drop_set'))){seen.add(type);list.push({type,protocol:''});}});
  return list.filter(m=>PLAN_PDF_INT_SIMPLE[m.type]).map(m=>{
    const d=PLAN_PDF_INT_SIMPLE[m.type];
    const weeks=Array.isArray(m.weeks)?m.weeks.map(n=>parseInt(n,10)).filter(n=>n>0):null;
    return{type:m.type,label:d.label,color:d.color,bg:d.bg,when:d.when,protocol:String(m.protocol||'').trim(),simple:d.simple,weeks:weeks&&weeks.length?weeks:null};
  });
}
function planPdfStripIntNote(tip,methods){
  if(!tip||!methods||!methods.length)return tip;
  // „Ostatnia seria: myo-reps.” znika z opisu, bo metoda ma własny, wyraźny opis.
  const parts=String(tip).split(/(?<=[.!?])\s+/);
  const out=parts.filter(sen=>!(sen.length<70&&PLAN_PDF_INT_RE.some(([type,re])=>methods.some(m=>m.type===type)&&new RegExp(re,'i').test(sen))));
  return out.join(' ').trim();
}
// Tygodnie, w których metoda obowiązuje: z pola weeks albo wszystkie poza deloadem.
function planPdfIntWeeks(m,weekKeys,phases){
  const all=(weekKeys||[]).map((wk,i)=>i+1);
  if(m.weeks)return all.filter(n=>m.weeks.includes(n));
  return all.filter((n,i)=>!planPdfIsDeload((phases||{})[weekKeys[i]]));
}
function planPdfWeeksLabel(nums,total){
  if(!nums.length)return '';
  if(nums.length===total)return 'każdy tydzień';
  const parts=[];let a=nums[0],b=nums[0];
  nums.slice(1).concat([null]).forEach(n=>{if(n===b+1){b=n;return;}parts.push(a===b?'T'+a:'T'+a+'–T'+b);a=b=n;});
  return parts.join(', ');
}
function planPdfWeekInts(ex,wk,wi,weekKeys,phases,methods){
  const cell=ex&&ex[wk];
  if(cell&&typeof cell==='object'&&cell.intensification!=null){
    let raw=cell.intensification;if(!Array.isArray(raw))raw=raw?[raw]:[];
    return raw.map(x=>String(x&&typeof x==='object'?(x.type||x.name||''):x).toLowerCase().replace(/[\s-]+/g,'_')).filter(t=>PLAN_PDF_INT_SIMPLE[t]).map(t=>({type:t,label:PLAN_PDF_INT_SIMPLE[t].label}));
  }
  return (methods||[]).filter(m=>planPdfIntWeeks(m,weekKeys,phases).includes(wi+1));
}
function planPdfIntTag(m){
  const d=PLAN_PDF_INT_SIMPLE[m.type]||{};
  return `<span class="plan-pdf-wk-int" data-int="${planPdfEsc(m.type)}" style="color:${d.color||'#c81e1e'};border-color:${d.color||'#c81e1e'};background:${d.bg||'#fff1f1'}">⚡ ${planPdfEsc(d.label||m.label||m.type)}</span>`;
}
function planPdfIntBlock(methods,cls,weekKeys,phases){
  return methods.map(m=>{
    const wl=weekKeys&&weekKeys.length>1?planPdfWeeksLabel(planPdfIntWeeks(m,weekKeys,phases),weekKeys.length):'';
    return `<div class="${cls}" data-int="${planPdfEsc(m.type)}" style="border-color:${m.color};border-left-color:${m.color};background:${m.bg}"><b style="color:${m.color}">⚡ ${planPdfEsc(m.label)}</b> <small>${planPdfEsc(m.when)}${wl?' · '+planPdfEsc(wl):''}</small><span>${planPdfEsc(m.simple)}</span>${m.protocol&&m.protocol!==m.simple?`<em>Plan: ${planPdfEsc(m.protocol)}</em>`:''}</div>`;
  }).join('');
}

// ── Wydruk / PDF planu: osobny, zwarty dokument (tabela całego cyklu), bez ekranu aplikacji w tle ──
const PLAN_PDF_PRINT_CSS=`
@page{size:A4 landscape;margin:9mm 8mm;}
*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
html,body{margin:0;background:#fff;color:#111827;font-family:Inter,system-ui,-apple-system,'Segoe UI',Arial,sans-serif;font-size:9pt;}
.pp-head{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;border-bottom:2px solid #e11f2e;padding-bottom:5px;margin-bottom:6px;}
.pp-title{font-family:'Bebas Neue',Impact,sans-serif;font-size:20pt;letter-spacing:1px;color:#e11f2e;line-height:1;}
.pp-sub{font-size:9pt;color:#374151;margin-top:2px;}
.pp-meta{font-size:8.5pt;color:#374151;text-align:right;line-height:1.45;}
.pp-meta b{color:#111827;}
.pp-info{display:grid;grid-template-columns:1fr 1fr;gap:4px 16px;font-size:8pt;color:#374151;line-height:1.4;margin:0 0 6px;}
.pp-info b{color:#111827;}
.pp-info ul{margin:0;padding-left:14px;}
.pp-day{margin-top:7px;break-inside:auto;}
.pp-day-h{background:#16181f;color:#fff;font-weight:800;font-size:10pt;letter-spacing:0.3px;padding:4px 8px;border-radius:4px 4px 0 0;break-after:avoid;}
table{width:100%;border-collapse:collapse;table-layout:fixed;}
th,td{border:0.6pt solid #cbd5e1;padding:2.5pt 3pt;vertical-align:top;}
thead th{background:#f1f5f9;font-size:7.5pt;font-weight:800;color:#111827;text-align:center;line-height:1.2;}
thead th small{display:block;font-weight:500;color:#6b7280;font-size:6.8pt;}
th.pp-n,td.pp-n{width:18pt;text-align:center;color:#6b7280;font-weight:700;}
th.pp-ex{width:24%;text-align:left;}
th.pp-rest,td.pp-rest{width:42pt;text-align:center;white-space:nowrap;}
td.pp-exc .pp-name{font-weight:800;font-size:8.8pt;line-height:1.25;}
td.pp-exc .pp-pri{display:inline-block;background:#e11f2e;color:#fff;font-size:6pt;font-weight:800;border-radius:6pt;padding:0 4pt;margin-right:3pt;vertical-align:1pt;}
td.pp-exc .pp-tip{font-size:7pt;color:#4b5563;line-height:1.3;margin-top:1.5pt;}
td.pp-wk{text-align:center;line-height:1.2;}
td.pp-wk b{display:block;font-size:9.5pt;font-weight:800;white-space:nowrap;}
td.pp-wk span{display:block;font-size:7pt;color:#4b5563;white-space:nowrap;}
.is-deload{background:#ecfdf3;}
tr{break-inside:avoid;}
tbody tr:nth-child(even) td{background-color:#fafbfc;}
tbody tr:nth-child(even) td.is-deload{background:#e3f8ea;}
.pp-int{margin-top:2.5pt;border:0.8pt solid #e11f2e;border-left:3pt solid #e11f2e;background:#fff1f2;border-radius:3pt;padding:2pt 4pt;font-size:7.4pt;line-height:1.3;color:#111827;break-inside:avoid;}
.pp-int b{color:#b4151f;font-size:8pt;letter-spacing:0.2px;}
.pp-int i{font-style:normal;color:#6b7280;font-size:7pt;}
.pp-int span{display:block;}
.pp-int .pp-int-plan{color:#374151;margin-top:1pt;}
.pp-wint{display:block;margin:1.5pt auto 0;font-style:normal;font-weight:800;font-size:6.3pt;line-height:1.15;letter-spacing:0.2px;border:0.6pt solid;border-radius:5pt;padding:0.5pt 2pt;white-space:normal;overflow-wrap:anywhere;max-width:100%;width:fit-content;}
.pp-legend{margin-top:8px;border:0.8pt solid #cbd5e1;border-radius:4pt;padding:5pt 7pt;break-inside:avoid;}
.pp-legend-h{font-weight:800;font-size:9.5pt;margin-bottom:4pt;}
.pp-legend-i{border-left:4pt solid;border-radius:2pt;padding:2.5pt 6pt;margin-bottom:3pt;font-size:8pt;line-height:1.35;}
.pp-legend-i b{display:inline-block;min-width:105pt;font-size:8.3pt;}
.pp-legend-note{font-size:7.5pt;color:#4b5563;margin-top:2pt;}
.pp-up{color:#067647;font-size:6.5pt;}.pp-dn{color:#b42318;font-size:6.5pt;}
.pp-foot{margin-top:6px;font-size:7pt;color:#6b7280;display:flex;justify-content:space-between;gap:14px;}
.pp-foot span:last-child{white-space:nowrap;}
.pp-dense th.pp-ex{width:19%;}
.pp-dense th.pp-rest,.pp-dense td.pp-rest{width:32pt;white-space:normal;font-size:7.6pt;}
.pp-dense th.pp-n,.pp-dense td.pp-n{width:14pt;}
.pp-dense thead th{font-size:7pt;padding:2pt 1pt;}
.pp-dense thead th small{font-size:5.9pt;line-height:1.1;overflow-wrap:anywhere;hyphens:auto;}
.pp-dense td.pp-wk{padding:2pt 1pt;}
.pp-dense td.pp-wk b{font-size:8.4pt;letter-spacing:-0.15px;}
.pp-dense td.pp-wk span{font-size:6.6pt;line-height:1.25;}
.pp-dense td.pp-exc .pp-name{font-size:8.2pt;}
.pp-dense td.pp-exc .pp-tip{font-size:6.6pt;}
.pp-xdense td.pp-wk b{font-size:7.8pt;letter-spacing:-0.25px;}
.pp-xdense td.pp-wk span{font-size:6.3pt;}
.pp-xdense .pp-up,.pp-xdense .pp-dn{font-size:5.5pt;}
`;
function planPdfPrintHTML(root){
  if(!root)return '';
  const txt=el=>el?String(el.textContent||'').trim():'';
  const esc=planPdfEsc;
  const title=txt(root.querySelector('.plan-pdf-sub'));
  const kpis=[...root.querySelectorAll('.plan-pdf-kpi')].map(k=>`${esc(txt(k.querySelector('.plan-pdf-kpi-lbl')))}: <b>${esc(txt(k.querySelector('.plan-pdf-kpi-val')))}</b>`).join('<br>');
  const boxes=[...root.querySelectorAll('.plan-pdf-cols .plan-pdf-box')].map(b=>{
    const h=txt(b.querySelector('.plan-pdf-box-h')).replace(/^[^\p{L}]+/u,'');
    const lis=[...b.querySelectorAll('li')].map(li=>`<li>${esc(txt(li))}</li>`).join('');
    return `<div><b>${esc(h)}:</b> ${lis?`<ul>${lis}</ul>`:esc(txt(b.querySelector('p')))}</div>`;
  }).join('');
  const used=new Map();
  // Liczba tygodni decyduje o gęstości: do 8 kolumn jak dotąd, 9–10 i 11–12 coraz ciaśniej (RPE i kg w osobnych liniach),
  // powyżej 12 tabela dnia dzieli się na bloki tygodni (kolumna ćwiczeń powtarza się w każdym bloku).
  const weekCount=Math.max(0,...[...root.querySelectorAll('.plan-pdf-day')].map(day=>Math.max(0,day.querySelectorAll('.plan-pdf-cycle thead th').length-1)));
  const density=weekCount>10?' pp-dense pp-xdense':(weekCount>8?' pp-dense':'');
  const chunkSize=weekCount>12?Math.ceil(weekCount/Math.ceil(weekCount/10)):Math.max(1,weekCount);
  const days=[...root.querySelectorAll('.plan-pdf-day')].map(day=>{
    const head=txt(day.querySelector('.plan-pdf-day-h')?.firstChild);
    const ths=[...day.querySelectorAll('.plan-pdf-cycle thead th')].slice(1);
    const colLabels=[];
    const cols=ths.map(th=>{
      const ph=txt(th.querySelector('.plan-pdf-phase'));
      const label=txt(th).replace(ph,'').replace(/Tydzień\s*/i,'T').trim();
      colLabels.push(label);
      return `<th class="pp-wkh${th.classList.contains('is-deload')?' is-deload':''}">${esc(label)}${ph?`<small>${esc(ph)}</small>`:''}</th>`;
    });
    const rowData=[...day.querySelectorAll('.plan-pdf-cycle tr.plan-pdf-row')].map((tr,i)=>{
      const tds=[...tr.children];
      const exTd=tds[0];
      const tipRow=tr.nextElementSibling&&tr.nextElementSibling.classList.contains('plan-pdf-tiprow')?tr.nextElementSibling:null;
      const tipSpan=tipRow?[...tipRow.querySelectorAll('span')].find(sp=>/^Wskazówka:/.test(txt(sp))):null;
      const tip=tipSpan?txt(tipSpan).replace(/^Wskazówka:\s*/,''):'';
      const ints=tipRow?[...tipRow.querySelectorAll('.plan-pdf-int')].map(el=>{
        const type=el.getAttribute('data-int')||'';const d=PLAN_PDF_INT_SIMPLE[type]||{};
        used.set(type,{label:d.label||txt(el.querySelector('b')).replace(/^⚡\s*/,''),color:d.color||'#c81e1e',bg:d.bg||'#fff1f1',simple:d.simple||txt(el.querySelector('span'))});
        return `<div class="pp-int" style="border-color:${d.color||'#c81e1e'};background:${d.bg||'#fff1f1'}"><b style="color:${d.color||'#c81e1e'}">⚡ ${esc(d.label||'')}</b> <i>${esc(txt(el.querySelector('small')))}</i>${el.querySelector('em')?`<span class="pp-int-plan">${esc(txt(el.querySelector('em')))}</span>`:''}</div>`;
      }).join(''):'';
      const rest=txt(exTd.querySelector('.plan-pdf-rest')).replace(/^⏱\s*/,'');
      const pri=!!exTd.querySelector('.plan-pdf-pri');
      const wks=tds.slice(1).map(td=>{
        const sr=td.querySelector('.plan-pdf-wk-sr');
        const arrow=sr&&sr.querySelector('.plan-pdf-arrow-up')?'<i class="pp-up">▲</i>':(sr&&sr.querySelector('.plan-pdf-arrow-dn')?'<i class="pp-dn">▼</i>':'');
        const srTxt=txt(sr).replace(/[▲▼]/g,'').replace(/-/g,'–');
        const extraParts=[txt(td.querySelector('.plan-pdf-wk-rpe')),txt(td.querySelector('.plan-pdf-wk-kg'))].filter(Boolean);
        // Gęsty wydruk: RPE i ciężar w osobnych liniach, żeby nie wchodziły na sąsiednią kolumnę.
        const extra=density?extraParts.map(esc).join('<br>'):esc(extraParts.join(' · '));
        const tags=[...td.querySelectorAll('.plan-pdf-wk-int')].map(t=>{const d=PLAN_PDF_INT_SIMPLE[t.getAttribute('data-int')]||{};return `<em class="pp-wint" style="color:${d.color||'#c81e1e'};border-color:${d.color||'#c81e1e'};background:${d.bg||'#fff1f1'}">${esc(d.label||txt(t).replace(/^⚡\s*/,''))}</em>`;}).join('');
        const first=td.querySelector('.plan-pdf-wk-int');const fd=first?(PLAN_PDF_INT_SIMPLE[first.getAttribute('data-int')]||{}):null;
        return `<td class="pp-wk${td.classList.contains('is-deload')?' is-deload':''}"${fd?` style="box-shadow:inset 0 -2.5pt 0 ${fd.color};background:${fd.bg}"`:''}><b>${esc(srTxt)}${arrow}</b>${extra?`<span>${extra}</span>`:''}${tags}</td>`;
      });
      const lead=`<td class="pp-n">${i+1}</td><td class="pp-exc"><div class="pp-name">${pri?'<span class="pp-pri">PRIORYTET</span>':''}${esc(txt(exTd.querySelector('.plan-pdf-ex-name')))}</div>${tip?`<div class="pp-tip">${esc(tip)}</div>`:''}${ints}</td><td class="pp-rest">${esc(rest)}</td>`;
      return{lead,wks};
    });
    const parts=[];
    for(let a=0;a<Math.max(1,cols.length);a+=chunkSize)parts.push([a,Math.min(cols.length,a+chunkSize)]);
    return parts.map(([a,b],pi)=>{
      const range=parts.length>1?` · ${colLabels[a]}–${colLabels[b-1]}`:'';
      const rows=rowData.map(r=>`<tr>${r.lead}${r.wks.slice(a,b).join('')}</tr>`).join('');
      return `<section class="pp-day"><div class="pp-day-h">${esc(head)}${esc(range)}</div><table><thead><tr><th class="pp-n">#</th><th class="pp-ex">Ćwiczenie</th><th class="pp-rest">Pauza</th>${cols.slice(a,b).join('')}</tr></thead><tbody>${rows}</tbody></table></section>`;
    }).join('');
  }).join('');
  const foot=txt(root.querySelector('.plan-pdf-foot'));
  return `<!doctype html><html lang="pl"><head><meta charset="utf-8"><title>${esc(title||'Plan treningowy')}</title><style>${PLAN_PDF_PRINT_CSS}</style></head><body>
<div class="pp-doc${density}">
<div class="pp-head"><div><div class="pp-title">PLAN TRENINGOWY</div><div class="pp-sub">${esc(title)}</div></div><div class="pp-meta">${kpis}</div></div>
${boxes?`<div class="pp-info">${boxes}</div>`:''}
${days}
${used.size?`<section class="pp-legend"><div class="pp-legend-h">⚡ Metody intensyfikacji — jak je wykonać</div>${[...used.values()].map(u=>`<div class="pp-legend-i" style="border-left-color:${u.color};background:${u.bg}"><b style="color:${u.color}">${esc(u.label)}</b><span>${esc(u.simple)}</span></div>`).join('')}<div class="pp-legend-note">Kolorowa kratka w tygodniu = w tym tygodniu robisz tę metodę (zwykle w ostatniej serii). Kratka bez koloru = zwykłe serie.</div></section>`:''}
<div class="pp-foot"><span>W komórce: serie × powtórzenia, pod spodem RPE i ciężar. ▲ ▼ zmiana względem poprzedniego tygodnia. Zielona kolumna = deload. Kolor i ⚡ = metoda intensyfikacji (objaśnienie na końcu).</span><span>${esc(foot)}</span></div>
</div>
</body></html>`;
}
function planPdfPrint(){
  const root=document.querySelector('#report-container .plan-pdf');
  if(!root){window.print();return;}
  const html=planPdfPrintHTML(root);
  let fr=document.getElementById('plan-pdf-print-frame');
  if(fr)fr.remove();
  fr=document.createElement('iframe');
  fr.id='plan-pdf-print-frame';
  fr.setAttribute('aria-hidden','true');
  fr.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
  document.body.appendChild(fr);
  const doc=fr.contentWindow.document;
  doc.open();doc.write(html);doc.close();
  setTimeout(()=>{
    try{fr.contentWindow.focus();fr.contentWindow.print();}
    catch(_){window.print();}
  },250);
}

// Pobierz PDF: ten sam zwarty dokument co wydruk, zapisany jako plik (do wysłania klientowi).
let planPdfLibLoading=null;
function planPdfLibReady(){
  if(window.html2pdf)return Promise.resolve();
  if(!planPdfLibLoading)planPdfLibLoading=new Promise((resolve,reject)=>{
    const s=document.createElement('script');s.src='assets/vendor/html2pdf.bundle.min.js';
    s.onload=resolve;s.onerror=()=>{planPdfLibLoading=null;s.remove();reject(new Error('lib'));};
    document.head.appendChild(s);
  });
  return planPdfLibLoading;
}
function planPdfFileName(root){
  const sub=String(root&&root.querySelector('.plan-pdf-sub')?.textContent||'').trim();
  // Nazwa pliku bez polskich znaków i symboli — część przeglądarek inaczej odrzuca nazwę i zapisuje „download”.
  const who=sub.split(/\s+·\s+/)[0].normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ł/g,'l').replace(/Ł/g,'L')
    .replace(/[^A-Za-z0-9 ._-]+/g,' ').replace(/\s+/g,' ').trim().slice(0,60);
  return 'Plan treningowy'+(who?' - '+who:'')+'.pdf';
}
// Strona A4 poziomo minus marginesy (7 mm po bokach, 8 mm góra/dół) w px przy 96 dpi — tak liczy html2pdf.
const PLAN_PDF_DL_W=Math.floor((297-14)*96/25.4);
const PLAN_PDF_DL_H=Math.floor((210-16)*96/25.4);
/** Łamanie stron przed renderem: wiersz tabeli nie jest cięty, tabela dnia przechodzi na kolejną stronę
 *  z nagłówkiem „(cd.)” i kolumnami T1–T8, nagłówek dnia nie zostaje sam na dole strony. */
function planPdfPaginate(box,pageH){
  if(!box||!pageH)return 0;
  const base=()=>box.getBoundingClientRect().top;
  const topOf=el=>el.getBoundingClientRect().top-base();
  const crosses=(t,b)=>Math.floor(t/pageH)!==Math.floor((b-1)/pageH);
  const atPageTop=t=>t%pageH<3;
  const brk=()=>{const d=document.createElement('div');d.className='html2pdf__page-break';return d;};
  let breaks=0;
  for(let guard=0;guard<300;guard++){
    let changed=false;
    for(const el of box.querySelectorAll('.pp-head,.pp-info,.pp-day,.pp-legend,.pp-foot')){
      if(el.classList.contains('pp-day')){
        const head=el.querySelector('.pp-day-h'),rows=[...el.querySelectorAll('tbody > tr')];
        const t=topOf(el);
        const firstEnd=rows[0]?rows[0].getBoundingClientRect().bottom-base():t+el.offsetHeight;
        if(crosses(t,firstEnd)&&!atPageTop(t)){el.before(brk());changed=true;break;}
        const cut=rows.findIndex((r,i)=>i>0&&crosses(topOf(r),topOf(r)+r.offsetHeight));
        if(cut>0){
          const cont=el.cloneNode(false),table=el.querySelector('table');
          const h=head.cloneNode(true);if(!/\(cd\.\)\s*$/.test(h.textContent))h.textContent=h.textContent+' (cd.)';
          const t2=table.cloneNode(false),tb=document.createElement('tbody');
          t2.appendChild(table.querySelector('thead').cloneNode(true));t2.appendChild(tb);
          rows.slice(cut).forEach(r=>tb.appendChild(r));
          cont.appendChild(h);cont.appendChild(t2);
          el.after(cont);el.after(brk());
          changed=true;break;
        }
      }else{
        const t=topOf(el);
        if(crosses(t,t+el.offsetHeight)&&!atPageTop(t)&&el.offsetHeight<pageH){el.before(brk());changed=true;break;}
      }
    }
    if(!changed){
      // html2pdf sam dopełnia stronę za każdym łamaniem — zostawiamy puste znaczniki.
      box.querySelectorAll('.html2pdf__page-break').forEach(d=>{d.style.height='';});
      break;
    }
    breaks++;
    // Wstawione łamanie wypełnia resztę strony, tak jak zrobi to html2pdf.
    box.querySelectorAll('.html2pdf__page-break').forEach(d=>{d.style.height='0px';});
    box.querySelectorAll('.html2pdf__page-break').forEach(d=>{const t=topOf(d);d.style.height=(Math.ceil((t+0.5)/pageH)*pageH-t)+'px';});
  }
  return breaks;
}
window.planPdfPaginate=planPdfPaginate;
function planPdfScopedCSS(){
  return PLAN_PDF_PRINT_CSS.replace(/@page\{[^}]*\}/g,'').split('}').map(rule=>{
    const i=rule.indexOf('{');if(i<0)return rule;
    const sel=rule.slice(0,i).trim(),decl=rule.slice(i);
    const scoped=sel.split(',').map(x=>{x=x.trim();if(x==='html'||x==='body')return '.pp-root';if(x==='*')return '.pp-root, .pp-root *';return '.pp-root '+x;}).join(',');
    return scoped+decl;
  }).join('}')+'.pp-root{width:'+PLAN_PDF_DL_W+'px;padding:0;margin:0;line-height:normal;text-align:left;}';
}
async function planPdfDownload(){
  const root=document.querySelector('#report-container .plan-pdf');
  const say=m=>{if(typeof notify==='function')notify(m);};
  if(!root){say('Otwórz plan treningowy, aby pobrać PDF.');return null;}
  const btn=document.getElementById('plan-pdf-dl-btn');
  const label=btn?btn.textContent:'';
  if(btn){btn.disabled=true;btn.textContent='Przygotowuję PDF…';}
  let fr=null;
  try{
    await planPdfLibReady();
    const filename=planPdfFileName(root);
    // html2pdf rysuje element w głównym dokumencie, więc style wydruku zawężamy do .pp-root.
    const html=planPdfPrintHTML(root);
    const body=(html.match(/<body>([\s\S]*)<\/body>/)||[])[1]||'';
    fr=document.createElement('div');
    fr.className='pp-root';
    fr.innerHTML='<style>'+planPdfScopedCSS()+'</style>'+body;
    document.body.appendChild(fr);
    try{if(document.fonts&&document.fonts.ready)await document.fonts.ready;}catch(_){}
    planPdfPaginate(fr,PLAN_PDF_DL_H);
    const blob=await window.html2pdf().set({
      margin:[8,7,8,7],filename,
      image:{type:'jpeg',quality:0.95},
      html2canvas:{scale:2,backgroundColor:'#ffffff',logging:false},
      jsPDF:{unit:'mm',format:'a4',orientation:'landscape',compress:true},
      // Podział stron robi planPdfPaginate (tabela dzielona z powtórzonym nagłówkiem), html2pdf tylko wstawia łamania.
      pagebreak:{mode:['legacy']}
    }).from(fr).outputPdf('blob');
    const file=typeof File==='function'?new File([blob],filename,{type:'application/pdf'}):null;
    // Na telefonie od razu „Udostępnij” (WhatsApp, mail); na komputerze zwykłe pobranie pliku.
    const mobile=window.matchMedia&&window.matchMedia('(pointer:coarse)').matches;
    if(mobile&&file&&navigator.canShare&&navigator.canShare({files:[file]})){
      try{await navigator.share({files:[file],title:filename.replace(/\.pdf$/,'')});return blob;}
      catch(e){if(e&&e.name==='AbortError')return blob;}
    }
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');a.href=url;a.download=filename;a.style.display='none';
    document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    say('✅ PDF zapisany: '+filename);
    return blob;
  }catch(e){
    console.warn('planPdfDownload',e);
    say('⚠ Nie udało się przygotować PDF. Użyj „Drukuj / PDF” i wybierz „Zapisz jako PDF”.');
    return null;
  }finally{
    if(fr)fr.remove();
    if(btn){btn.disabled=false;btn.textContent=label||'⬇ Pobierz PDF';}
  }
}
window.planPdfDownload=planPdfDownload;

function buildPlanPDFHTML(plan,client){
  plan=plan||{};
  const today=new Date().toLocaleDateString('pl',{day:'numeric',month:'long',year:'numeric'});
  const weekKeys=plan.weekKeys||['w1'];
  const phases=plan.phases||{};
  const split=planPdfSplitLabel(plan);
  const sessions=plan.daysPerWeek||(plan.days||[]).length||'—';
  const weeks=plan.weeks||weekKeys.length||'—';
  const prog=planPdfProgressionLabel(plan);
  const rules=(plan.progressionRules&&plan.progressionRules.length)?plan.progressionRules:(
    plan.periodization?String(plan.periodization).split(/[.;]\s+/).map(s=>s.trim()).filter(s=>s.length>8):[
      'Podwójna progresja: w zakresie powtórzeń dokładaj powtórzenia przy tym samym ciężarze; gdy zrobisz górę zakresu we wszystkich seriach, zwiększ ciężar.',
      'Skok ciężaru wg sprzętu: sztanga i Smith +2,5 kg, hantle +1–2 kg, wyciąg i maszyny najmniejszy skok stosu (2,5–5 kg).',
      (plan.deload||'Deload co 4–6 tygodni: 50–70% objętości, RPE 5–6.')
    ]
  );
  const warmupBits=[];
  if(plan.warmup)warmupBits.push(plan.warmup);
  const wuEx=((plan.days||[])[0]||{}).warmupExercises||[];
  if(wuEx.length)warmupBits.push(wuEx.map(w=>w.name+(w.note?' — '+w.note:'')).join('; '));
  const warmupText=warmupBits.join(' ')||'5 min rower stacjonarny + mobilizacja barków/bioder + 2 serie rozjazdowe na pierwszym wielostawie.';

  let html=`<div class="plan-pdf" data-plan="${planPdfEsc(String(plan.planName||'').slice(0,60))}">
    <div class="plan-pdf-brand">
      <img class="plan-pdf-logo" src="assets/brand/progress-logo.jpg" alt="">
      <div>
        <div class="plan-pdf-title">PLAN TRENINGOWY</div>
        <div class="plan-pdf-sub">${client&&client.name?planPdfEsc(client.name)+' · ':''}${planPdfEsc(plan.planName||'Progress Live')} · ${today}</div>
      </div>
    </div>
    <div class="plan-pdf-kpis">
      <div class="plan-pdf-kpi"><div class="plan-pdf-kpi-lbl">Split</div><div class="plan-pdf-kpi-val is-red">${planPdfEsc(split)}</div></div>
      <div class="plan-pdf-kpi"><div class="plan-pdf-kpi-lbl">Sesje / tydzień</div><div class="plan-pdf-kpi-val">${planPdfEsc(sessions)}</div></div>
      <div class="plan-pdf-kpi"><div class="plan-pdf-kpi-lbl">Tygodnie</div><div class="plan-pdf-kpi-val">${planPdfEsc(weeks)}</div></div>
      <div class="plan-pdf-kpi"><div class="plan-pdf-kpi-lbl">Progresja</div><div class="plan-pdf-kpi-val">${planPdfEsc(prog)}</div></div>
    </div>
    ${plan.mezocycle_overview?`<div class="plan-pdf-box" style="margin-bottom:16px;"><div class="plan-pdf-box-h">Mezocykl</div><p>${planPdfEsc(plan.mezocycle_overview)}</p></div>`:''}
    ${Array.isArray(plan.weekly_progression_schema)&&plan.weekly_progression_schema.length?`<div class="plan-pdf-box" style="margin-bottom:16px;"><div class="plan-pdf-box-h">Progresja tygodniowa</div><table class="plan-pdf-tbl"><thead><tr><th>Tydz.</th><th>Faza</th><th>RIR</th><th>Powt.</th><th>Obj.</th></tr></thead><tbody>${plan.weekly_progression_schema.map(row=>`<tr><td>${planPdfEsc(row.week||'')}</td><td>${planPdfEsc(row.phase||'')}</td><td>${planPdfEsc(row.rir||'')}</td><td>${planPdfEsc(row.reps||'')}</td><td>${planPdfEsc(row.volume||'')}</td></tr>`).join('')}</tbody></table></div>`:''}
    <div class="plan-pdf-cols">
      <div class="plan-pdf-box">
        <div class="plan-pdf-box-h">📓 Zasady progresji</div>
        <ul>${rules.map(r=>`<li>${planPdfEsc(r)}</li>`).join('')}</ul>
      </div>
      <div class="plan-pdf-box">
        <div class="plan-pdf-box-h">🔥 Rozgrzewka</div>
        <p>${planPdfEsc(warmupText)}</p>
      </div>
    </div>`;

  const startWk=planPdfStartWeek(plan,weekKeys.length);
  const fmtPhase=wk=>phases[wk]?planPdfEsc(phases[wk]):'';
  // Przełącznik tygodni (ekran). Wydruk pokazuje zawsze pełną tabelę cyklu.
  if(weekKeys.length>1){
    html+=`<div class="plan-pdf-weeknav" role="tablist" aria-label="Tydzień planu">
      ${weekKeys.map((wk,i)=>`<button type="button" role="tab" class="plan-pdf-wtab${i===startWk?' is-on':''}${planPdfIsDeload(phases[wk])?' is-deload':''}" data-wk="${i}" aria-selected="${i===startWk}" onclick="planPdfSetWeek(this,${i})"><b>T${i+1}</b>${phases[wk]?`<span>${fmtPhase(wk)}</span>`:''}</button>`).join('')}
    </div>`;
  }
  const days=(plan.days||[]);
  if(days.length>1){
    html+=`<div class="plan-pdf-daynav">${days.map((day,di)=>`<button type="button" class="plan-pdf-dtab${di===0?' is-on':''}" data-day="${di}" onclick="planPdfSetDay(this,${di})">Dzień ${di+1}${day.focus?`<span>${planPdfEsc(day.focus)}</span>`:''}</button>`).join('')}</div>`;
  }

  days.forEach((day,di)=>{
    const title=day.dayName||('Dzień '+(di+1));
    const exs=day.exercises||[];
    const cards=exs.map((e,ei)=>{
      const pri=planPdfIsPriority(e,client)||ei===0;
      const rest=e.rest||((e.w1||{}).rest)||'90s';
      const ints=planPdfIntMethods(e);
      const tip=planPdfStripIntNote(planPdfCleanTip(e.notes||e.note||e.tempo||''),ints);
      const biomechTip=planPdfBiomechTip(e);
      const doses=weekKeys.map((wk,wi)=>{
        const w=e[wk]||{};
        const sets=w.s||e.sets||'3',reps=w.r||e.reps||'10',rpe=w.rpe||e.rpe||'';
        const wrest=w.rest||rest;
        const kg=w.kg!=null&&w.kg!==''?String(w.kg):'';
        return `<div class="plan-pdf-dose${wi===startWk?' is-on':''}" data-wk="${wi}">
          <div class="plan-pdf-dose-sr"><b>${planPdfEsc(sets)}</b><i>×</i><b>${planPdfEsc(planPdfDash(reps))}</b>${planPdfWeekArrow(e,wk,wi?weekKeys[wi-1]:'')}</div>
          <div class="plan-pdf-chips">${rpe?`<span class="plan-pdf-chip"><small>RPE</small> <b>${planPdfEsc(rpe)}</b></span>`:''}${kg?`<span class="plan-pdf-chip"><small>Ciężar</small> <b>${planPdfEsc(kg)} kg</b></span>`:''}<span class="plan-pdf-chip"><small>Pauza</small> <b>${planPdfEsc(planPdfRestLabel(wrest))}</b></span>${planPdfWeekInts(e,wk,wi,weekKeys,phases,ints).map(planPdfIntTag).join('')}</div>
        </div>`;
      }).join('');
      const hint=planPdfFirstSentence(tip);
      const tipMore=hint&&tip.startsWith(hint)?tip.slice(hint.length).trim():tip;
      const how=(tipMore||biomechTip)?`<details class="plan-pdf-how"><summary>Jak wykonać</summary>${tipMore?`<div class="plan-pdf-how-h">Wskazówka</div><p>${planPdfEsc(tipMore)}</p>`:''}${biomechTip?`<div class="plan-pdf-how-h">Biomechanika</div><p>${planPdfEsc(biomechTip)}</p>`:''}</details>`:'';
      return `<div class="plan-pdf-card${pri?' is-pri':''}">
        <div class="plan-pdf-card-top"><span class="plan-pdf-num">${ei+1}</span><div>${pri?'<span class="plan-pdf-pri">PRIORYTET</span>':''}<div class="plan-pdf-ex-name">${planPdfEsc(e.name||'Ćwiczenie')}</div>${hint?`<div class="plan-pdf-hint">${planPdfEsc(hint)}</div>`:''}</div></div>
        ${doses}
        ${ints.length?`<div class="plan-pdf-ints">${planPdfIntBlock(ints,'plan-pdf-int',weekKeys,phases)}</div>`:''}
        ${how}
      </div>`;
    }).join('');
    const rows=exs.map((e,ei)=>{
      const pri=planPdfIsPriority(e,client)||ei===0;
      const rest=e.rest||((e.w1||{}).rest)||'90s';
      const ints=planPdfIntMethods(e);
      const tip=planPdfStripIntNote(planPdfCleanTip(e.notes||e.note||e.tempo||''),ints);
      const biomechTip=planPdfBiomechTip(e);
      return `<tr class="plan-pdf-row">
            <td class="plan-pdf-ex">${pri?'<div class="plan-pdf-pri">PRIORYTET</div>':''}<div class="plan-pdf-ex-name">${planPdfEsc(e.name||'Ćwiczenie')}</div><div class="plan-pdf-rest">⏱ ${planPdfEsc(planPdfRestLabel(rest))}</div></td>
            ${weekKeys.map((wk,wi)=>`<td class="${planPdfIsDeload(phases[wk])?'is-deload':''}">${planPdfWeekCell(e,wk,wi?weekKeys[wi-1]:'',planPdfWeekInts(e,wk,wi,weekKeys,phases,ints))}</td>`).join('')}
          </tr>${(tip||biomechTip||ints.length)?`<tr class="plan-pdf-tiprow"><td colspan="${weekKeys.length+1}">${planPdfIntBlock(ints,'plan-pdf-int is-row',weekKeys,phases)}${tip?`<span><b>Wskazówka:</b> ${planPdfEsc(tip)}</span>`:''}${biomechTip?`<span><b>Biomechanika:</b> ${planPdfEsc(biomechTip)}</span>`:''}</td></tr>`:''}`;
    }).join('');
    html+=`<div class="plan-pdf-day${di===0?' is-on':''}" data-day="${di}">
      <div class="plan-pdf-day-h">${planPdfEsc(String(title).toUpperCase())}<span class="plan-pdf-day-wk">${weekKeys.length>1?`Tydzień <b>${startWk+1}</b> z ${weekKeys.length}`:''}</span></div>
      <div class="plan-pdf-cards">${cards}</div>
      <div class="plan-pdf-cycle">
        <div class="plan-pdf-cycle-h">Cały cykl — ${weekKeys.length} ${weekKeys.length===1?'tydzień':(weekKeys.length<5?'tygodnie':'tygodni')}</div>
        <div class="plan-pdf-cycle-scroll"><table class="plan-pdf-tbl">
        <thead><tr>
          <th class="plan-pdf-ex">Ćwiczenie</th>
          ${weekKeys.map((wk,i)=>`<th class="${planPdfIsDeload(phases[wk])?'is-deload':''}">Tydzień ${i+1}${phases[wk]?`<span class="plan-pdf-phase">${fmtPhase(wk)}</span>`:''}</th>`).join('')}
        </tr></thead>
        <tbody>${rows}</tbody>
      </table></div>
      </div>
    </div>`;
  });
  if(weekKeys.length>1&&days.length){
    html+=`<button type="button" class="plan-pdf-cycle-btn" onclick="planPdfToggleCycle(this)">Pokaż cały cykl w tabeli</button>`;
  }

  const pdfVol=(plan.days||[]).length&&typeof aplComputeWeeklyVolume==='function'?aplComputeWeeklyVolume(plan):plan.weeklyVolume;
  if(pdfVol&&typeof pdfVol==='object'&&Object.keys(pdfVol).length){
    html+=`<div class="plan-pdf-box" style="margin-bottom:16px;"><div class="plan-pdf-box-h">📊 Objętość tygodniowa</div><div class="plan-pdf-vol">${Object.entries(pdfVol).map(([k,v])=>`<span>${planPdfEsc(k)}: <b>${planPdfEsc(v)}</b></span>`).join('')}</div></div>`;
  }
  if(plan.adaptation_notes){
    html+=`<div class="plan-pdf-box" style="margin-bottom:16px;"><div class="plan-pdf-box-h">🏃 Sporty dodatkowe</div><p>${planPdfEsc(plan.adaptation_notes)}</p></div>`;
  }
  if(plan.nutritionTip){
    html+=`<div class="plan-pdf-box"><p><b style="color:#e11f2e;">Wskazówka żywieniowa:</b> ${planPdfEsc(plan.nutritionTip)}</p></div>`;
  }
  html+=`<div class="plan-pdf-foot">Plan wygenerowany przez Progress Live · ${today}</div></div>`;
  return html;
}

function aplReset(){
  if(typeof gwbGenerating==='function')gwbGenerating();
  aplLastPlan=null;
  window._aplAmateurIntake=null;
  window._aplProIntake=null;
  aplShowWelcome();
}

window.initAplangen=initAplangen;window.aplToggleOpt=aplToggleOpt;
window.aplToggleMulti=aplToggleMulti;window.aplSetEquipment=aplSetEquipment;window.aplPersistClientForm=aplPersistClientForm;
window.aplFillFromClient=aplFillFromClient;window.aplGenerate=aplGenerate;
window.aplClientCardSummaryHtml=aplClientCardSummaryHtml;window.aplSyncClientDupUi=aplSyncClientDupUi;
window.aplEditClientFromCard=aplEditClientFromCard;window.aplRefreshFromSavedClient=aplRefreshFromSavedClient;
window.aplSavePlan=aplSavePlan;window.aplExportPlan=aplExportPlan;window.aplExportPlanPDF=aplExportPlanPDF;window.aplReset=aplReset;
window.buildPlanPDFHTML=buildPlanPDFHTML;window.planPdfSetWeek=planPdfSetWeek;window.planPdfSetDay=planPdfSetDay;window.planPdfToggleCycle=planPdfToggleCycle;window.planPdfPrint=planPdfPrint;window.planPdfPrintHTML=planPdfPrintHTML;window.planToPdfModel=planToPdfModel;window.exportSavedPlanPDF=exportSavedPlanPDF;window.showPlanPDFOverlay=showPlanPDFOverlay;
window.aplEditExercise=aplEditExercise;window.aplSaveExerciseEdit=aplSaveExerciseEdit;window.aplRerenderCurrent=aplRerenderCurrent;

// ════════════════════════════════════════
// STATYSTYKI BIZNESOWE
// ════════════════════════════════════════
var bizPeriod=30;

function setBizPeriod(p,btn){
  bizPeriod=p;
  document.querySelectorAll('#bst-p-30,#bst-p-90,#bst-p-365').forEach(b=>b?.classList.remove('active'));
  btn?.classList.add('active');
  renderBizStats();
}

function initBizStats(){renderBizStats();}

function renderBizStats(){
  const el=document.getElementById('biz-content');if(!el)return;
  const D=bizGenerateData(bizPeriod);
  el.innerHTML=`
    <!-- KPI ROW -->
    <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:14px;margin-bottom:24px;">
      ${bizKPI('💰','Przychód',D.revenue,'PLN',D.revenueGrowth)}
      ${bizKPI('👥','Aktywni klienci',D.activeClients,'os.',D.clientsGrowth)}
      ${bizKPI('📅','Sesji w okresie',D.sessions,'',D.sessionsGrowth)}
      ${bizKPI('🔄','Retencja',D.retention,'%',D.retentionDiff,'pp')}
      ${bizKPI('💎','Śr. wartość klienta',D.ltv,'PLN',D.ltvGrowth)}
    </div>

    <!-- dwie kolumny -->
    <div style="display:grid;grid-template-columns:1.6fr 1fr;gap:16px;margin-bottom:16px;">
      <!-- wykres przychodów -->
      <div class="stat-card">
        <div class="stat-card-hdr">
          <div>
            <div class="stat-card-title">Przychody miesięczne</div>
            <div class="stat-card-sub">Faktyczne vs prognozowane</div>
          </div>
          <div style="font-family:'Bebas Neue',sans-serif;font-size:22px;color:var(--accent);">${D.revenue.toLocaleString('pl')} PLN</div>
        </div>
        ${bizRevenueChart(D)}
      </div>

      <!-- podział przychodów pie-like -->
      <div class="stat-card">
        <div class="stat-card-hdr"><div class="stat-card-title">Podział przychodów</div></div>
        ${bizRevenueBreakdown(D)}
      </div>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:16px;margin-bottom:16px;">
      <!-- retencja -->
      <div class="stat-card">
        <div class="stat-card-hdr"><div class="stat-card-title">Retencja klientów</div><div class="stat-card-sub">Cohort view</div></div>
        ${bizRetentionChart(D)}
      </div>

      <!-- akwizycja -->
      <div class="stat-card">
        <div class="stat-card-hdr"><div class="stat-card-title">Nowi vs odchodzący</div></div>
        ${bizAcquisitionChart(D)}
      </div>

      <!-- sesje per klient -->
      <div class="stat-card">
        <div class="stat-card-hdr"><div class="stat-card-title">Aktywność klientów</div></div>
        ${bizActivityChart(D)}
      </div>
    </div>

    <div style="display:grid;grid-template-columns:1.2fr 1fr;gap:16px;margin-bottom:16px;">
      <!-- top klienci -->
      <div class="stat-card">
        <div class="stat-card-hdr"><div class="stat-card-title">Top klienci wg przychodu</div></div>
        ${bizTopClients(D)}
      </div>

      <!-- metryki biznesowe -->
      <div class="stat-card">
        <div class="stat-card-hdr"><div class="stat-card-title">Kluczowe wskaźniki</div></div>
        ${bizMetrics(D)}
      </div>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:24px;">
      <!-- godziny sesji heatmap -->
      <div class="stat-card">
        <div class="stat-card-hdr"><div class="stat-card-title">Popularność godzin sesji</div></div>
        ${bizHeatmap(D)}
      </div>

      <!-- prognoza -->
      <div class="stat-card">
        <div class="stat-card-hdr"><div class="stat-card-title">Prognoza na kolejne 3 miesiące</div></div>
        ${bizForecast(D)}
      </div>
    </div>`;
}

function bizGenerateData(period){
  /* Statystyki liczone WYŁĄCZNIE z danych trenera: opłacone pakiety (PACKAGES, payStatus 'paid', pole date),
   * odbyte sesje (SE + sessionHappened) i daty dołączenia klientów. Brak danych = null (UI pokazuje „brak danych”). */
  const DAY=86400000;
  const now=new Date();now.setHours(23,59,59,999);
  const nowMs=now.getTime();
  const toMs=v=>{if(!v)return NaN;const d=new Date(String(v).length<=10?String(v)+'T12:00:00':v);return d.getTime();};
  const pctChange=(cur,prev)=>prev>0?Math.round((cur-prev)/prev*100):null;
  const clients=(window.CL||[]).filter(c=>c&&!c.archived&&c.status!=='archived');
  const sessions=(window.SE||[]).filter(s=>s&&s.date);
  const done=sessions.filter(s=>typeof sessionHappened==='function'?sessionHappened(s,sessions):(s.source==='live'||s.source==='client'))
    .map(s=>({s,ms:toMs(s.date)})).filter(x=>isFinite(x.ms)&&x.ms<=nowMs);
  const paid=(window.PACKAGES||[]).filter(p=>p&&p.payStatus==='paid'&&!p.deleted&&Number.isFinite(Number(p.price)))
    .map(p=>({p,ms:toMs(p.date||p.paidAt||p.createdAt),price:Number(p.price)})).filter(x=>isFinite(x.ms));
  const inRange=(ms,a,b)=>ms>a&&ms<=b;
  const curStart=nowMs-period*DAY, prevStart=curStart-period*DAY;
  const sum=(arr,a,b)=>arr.filter(x=>inRange(x.ms,a,b)).reduce((t,x)=>t+x.price,0);
  const activeIds=(a,b)=>new Set(done.filter(x=>inRange(x.ms,a,b)).map(x=>x.s.clientId).filter(Boolean));

  const revenue=Math.round(sum(paid,curStart,nowMs)), prevRevenue=Math.round(sum(paid,prevStart,curStart));
  const activeCur=activeIds(curStart,nowMs), activePrev=activeIds(prevStart,curStart);
  const sessCur=done.filter(x=>inRange(x.ms,curStart,nowMs)).length, sessPrev=done.filter(x=>inRange(x.ms,prevStart,curStart)).length;
  const retained=[...activePrev].filter(id=>activeCur.has(id)).length;
  const retention=activePrev.size?Math.round(retained/activePrev.size*100):null;
  const payingIds=new Set(paid.map(x=>x.p.clientId).filter(Boolean));
  const ltv=payingIds.size?Math.round(paid.reduce((t,x)=>t+x.price,0)/payingIds.size):null;

  // Przedziały wykresów: 30 dni → 4 tygodnie, 90 dni → 3 miesiące, dłużej → 12 miesięcy
  const MONTHS=['Sty','Lut','Mar','Kwi','Maj','Cze','Lip','Sie','Wrz','Paź','Lis','Gru'];
  const buckets=[];
  if(period<=30){
    for(let i=3;i>=0;i--){const b=nowMs-i*7*DAY;buckets.push({a:b-7*DAY,b,label:new Date(b).toLocaleDateString('pl-PL',{day:'numeric',month:'numeric'})});}
  }else{
    const n=period<=90?3:12;
    for(let i=n-1;i>=0;i--){const d=new Date(now.getFullYear(),now.getMonth()-i,1);const e=new Date(d.getFullYear(),d.getMonth()+1,1);buckets.push({a:d.getTime()-1,b:Math.min(e.getTime()-1,nowMs),label:MONTHS[d.getMonth()]});}
  }
  const months=buckets.map(x=>x.label);
  const revSeries=buckets.map(x=>Math.round(sum(paid,x.a,x.b)));
  const last=revSeries.slice(-3), avg=last.length?Math.round(last.reduce((t,v)=>t+v,0)/last.length):0;
  const forecastSeries=[avg,avg,avg];
  const joinMs=c=>toMs(c.joinDate||c.createdAt);
  const newClients=buckets.map(x=>clients.filter(c=>inRange(joinMs(c),x.a,x.b)).length);
  const lastDone=new Map();done.forEach(x=>{const id=x.s.clientId;if(id&&(!lastDone.has(id)||lastDone.get(id)<x.ms))lastDone.set(id,x.ms);});
  const isLost=ms=>ms<nowMs-30*DAY; // brak odbytej sesji od 30+ dni
  const lostClients=buckets.map(x=>[...lastDone.values()].filter(ms=>isLost(ms)&&inRange(ms,x.a,x.b)).length);

  const byType={};paid.filter(x=>inRange(x.ms,curStart,nowMs)).forEach(x=>{const k=x.p.type||x.p.title||'Inne';byType[k]=(byType[k]||0)+x.price;});
  const COLS=['var(--accent)','var(--blue)','var(--purple)','var(--teal)','var(--orange)','var(--muted)'];
  const breakdown=revenue>0?Object.entries(byType).sort((a,b)=>b[1]-a[1]).slice(0,6).map(([label,v],i)=>({label,pct:Math.round(v/revenue*100),col:COLS[i]})):[];

  const cohorts=[];
  for(let k=1;k<=6;k++){
    const elig=clients.filter(c=>{const j=joinMs(c);return isFinite(j)&&j<=nowMs-k*30*DAY;});
    if(!elig.length)break;
    const kept=elig.filter(c=>{const j=joinMs(c);return done.some(x=>x.s.clientId===c.id&&x.ms>j+(k-1)*30*DAY&&x.ms<=j+k*30*DAY);}).length;
    cohorts.push(Math.round(kept/elig.length*100));
  }

  const revByClient={};paid.filter(x=>inRange(x.ms,curStart,nowMs)).forEach(x=>{revByClient[x.p.clientId]=(revByClient[x.p.clientId]||0)+x.price;});
  const sessByClient={};done.filter(x=>inRange(x.ms,curStart,nowMs)).forEach(x=>{sessByClient[x.s.clientId]=(sessByClient[x.s.clientId]||0)+1;});
  const topClients=clients.map(c=>({name:c.name,rev:Math.round(revByClient[c.id]||0),sessions:sessByClient[c.id]||0}))
    .filter(c=>c.rev>0||c.sessions>0).sort((a,b)=>b.rev-a.rev||b.sessions-a.sessions).slice(0,6);

  const hourDist=Array(24).fill(0);done.filter(x=>inRange(x.ms,curStart,nowMs)).forEach(x=>{const h=parseInt(String(x.s.time||'').split(':')[0],10);if(h>=0&&h<24)hourDist[h]++;});
  const durs=done.filter(x=>inRange(x.ms,curStart,nowMs)).map(x=>Number(x.s.duration)).filter(v=>v>0&&v<300);
  const lostInPeriod=[...lastDone.entries()].filter(([id,ms])=>activePrev.has(id)&&!activeCur.has(id)&&isLost(ms)).length;

  return{
    revenue,revenueGrowth:pctChange(revenue,prevRevenue),
    activeClients:activeCur.size,clientsGrowth:pctChange(activeCur.size,activePrev.size),
    sessions:sessCur,sessionsGrowth:pctChange(sessCur,sessPrev),
    retention,retentionDiff:null,
    ltv,ltvGrowth:null,
    months,revSeries,forecastSeries,newClients,lostClients,
    breakdown,cohorts,topClients,hourDist,
    churnRate:activePrev.size?Math.round(lostInPeriod/activePrev.size*100):null,
    nps:null,avgSessionLength:durs.length?Math.round(durs.reduce((t,v)=>t+v,0)/durs.length):null,utilizationRate:null,
  };
}

function bizKPI(icon,label,val,unit,growth,growthUnit='%'){
  const hasVal=val!==null&&val!==undefined&&!(typeof val==='number'&&!isFinite(val));
  const disp=!hasVal?'—':(typeof val==='number'&&val>1000?val.toLocaleString('pl'):val);
  const hasGrowth=typeof growth==='number'&&isFinite(growth);
  const pos=hasGrowth&&growth>=0;
  return `<div class="stat-kpi">
    <div style="font-size:20px;margin-bottom:6px;">${icon}</div>
    <div class="stat-kpi-val">${disp}${hasVal?`<span style="font-size:13px;font-weight:400;color:var(--muted);margin-left:3px;">${unit}</span>`:''}</div>
    <div class="stat-kpi-label">${label}</div>
    ${hasGrowth?`<div class="stat-kpi-growth ${pos?'pos':'neg'}">${pos?'↑':'↓'} ${Math.abs(growth)}${growthUnit} vs poprzedni okres</div>`:`<div class="stat-kpi-growth" style="color:var(--muted);">${hasVal?'brak danych do porównania':'brak danych'}</div>`}
  </div>`;
}

function bizRevenueChart(D){
  const max=Math.max(...D.revSeries,...D.forecastSeries)*1.15||1;
  const W=480,H=140,pad=30;
  const iW=W-pad*2,iH=H-pad;
  const n=D.revSeries.length;
  const pts=D.revSeries.map((v,i)=>[pad+i*(iW/(n-1)),H-pad-Math.round(v/max*iH)]);
  const fStart=pts[pts.length-1];
  const fPts=[fStart,...D.forecastSeries.map((v,i)=>[pad+(n+i)*(iW/(n+D.forecastSeries.length-1)),H-pad-Math.round(v/max*iH)])];
  const poly=pts.map(([x,y])=>`${x},${y}`).join(' ');
  const fPoly=fPts.map(([x,y])=>`${x},${y}`).join(' ');
  const area=`${pts[0][0]},${H-pad} ${poly} ${pts[pts.length-1][0]},${H-pad}`;
  const fArea=`${fPts[0][0]},${H-pad} ${fPoly} ${fPts[fPts.length-1][0]},${H-pad}`;
  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="width:100%">
    <defs>
      <linearGradient id="rg1" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="var(--accent)" stop-opacity=".25"/><stop offset="100%" stop-color="var(--accent)" stop-opacity="0"/></linearGradient>
      <linearGradient id="rg2" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="var(--blue)" stop-opacity=".15"/><stop offset="100%" stop-color="var(--blue)" stop-opacity="0"/></linearGradient>
    </defs>
    <polygon points="${area}" fill="url(#rg1)"/>
    <polygon points="${fArea}" fill="url(#rg2)"/>
    <polyline points="${poly}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <polyline points="${fPoly}" fill="none" stroke="var(--blue)" stroke-width="2" stroke-dasharray="5,4" stroke-linejoin="round" stroke-linecap="round"/>
    ${pts.map(([x,y],i)=>i%Math.ceil(n/6)===0?`<text x="${x}" y="${H-4}" font-size="9" fill="rgba(255,255,255,0.3)" text-anchor="middle">${D.months[i]}</text>`:'' ).join('')}
    ${pts[pts.length-1]?`<circle cx="${pts[pts.length-1][0]}" cy="${pts[pts.length-1][1]}" r="4" fill="var(--accent)" stroke="var(--bg)" stroke-width="1.5"/>`:''}
  </svg>
  <div style="display:flex;gap:14px;margin-top:6px;">
    <div style="display:flex;align-items:center;gap:5px;font-size:10px;color:var(--muted);"><div style="width:16px;height:2px;background:var(--accent);"></div>Faktyczne</div>
    <div style="display:flex;align-items:center;gap:5px;font-size:10px;color:var(--muted);"><div style="width:16px;height:2px;background:var(--blue);border-top:2px dashed var(--blue);"></div>Prognoza</div>
  </div>`;
}

function bizRevenueBreakdown(D){
  let cum=0;
  const slices=D.breakdown.map(b=>{
    const start=cum;cum+=b.pct;
    return{...b,start};
  });
  // donut SVG
  const r=60,cx=80,cy=80,stroke=22;
  function arc(pct,offset){
    const c=2*Math.PI*r;
    return `stroke-dasharray="${pct/100*c} ${c}" stroke-dashoffset="${-offset/100*c}"`;
  }
  return `<div style="display:flex;align-items:center;gap:20px;">
    <svg viewBox="0 0 160 160" style="width:120px;flex-shrink:0;">
      ${slices.map(s=>`<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${s.col}" stroke-width="${stroke}" ${arc(s.pct,s.start)} transform="rotate(-90 ${cx} ${cy})" opacity="0.85"/>`).join('')}
      <text x="${cx}" y="${cy-8}" text-anchor="middle" font-size="10" fill="rgba(255,255,255,0.4)">Łącznie</text>
      <text x="${cx}" y="${cy+8}" text-anchor="middle" font-family="'Bebas Neue',sans-serif" font-size="18" fill="var(--accent)">${D.activeClients}</text>
      <text x="${cx}" y="${cy+22}" text-anchor="middle" font-size="9" fill="rgba(255,255,255,0.3)">klientów</text>
    </svg>
    <div style="flex:1;display:flex;flex-direction:column;gap:8px;">
      ${D.breakdown.map(b=>`<div>
        <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:3px;">
          <span style="color:var(--muted);">${b.label}</span>
          <span style="color:${b.col};font-weight:700;">${b.pct}%</span>
        </div>
        <div style="height:3px;background:var(--s3);border-radius:99px;"><div style="height:100%;background:${b.col};width:${b.pct}%;border-radius:99px;"></div></div>
      </div>`).join('')}
    </div>
  </div>`;
}

function bizRetentionChart(D){
  const labels=['M1','M2','M3','M4','M5','M6'];
  return `<div style="display:flex;flex-direction:column;gap:6px;margin-top:4px;">
    ${D.cohorts.length?'':'<div style="font-size:11px;color:var(--muted);padding:8px 0;">Za mało danych — retencja pojawi się po pierwszym miesiącu pracy z klientami.</div>'}
    ${D.cohorts.map((pct,i)=>`<div style="display:flex;align-items:center;gap:8px;">
      <div style="width:24px;font-size:10px;font-family:'DM Mono',monospace;color:var(--muted);text-align:right;">${labels[i]}</div>
      <div style="flex:1;height:22px;background:var(--s3);border-radius:5px;overflow:hidden;position:relative;">
        <div style="height:100%;background:${pct>80?'var(--teal)':pct>70?'var(--accent)':'var(--orange)'};width:${pct}%;border-radius:5px;"></div>
        <span style="position:absolute;left:8px;top:50%;transform:translateY(-50%);font-size:10px;font-weight:700;font-family:'DM Mono',monospace;color:#000;">${pct}%</span>
      </div>
    </div>`).join('')}
    <div style="font-size:10px;color:var(--muted);margin-top:4px;">Retencja po kolejnych miesiącach od startu</div>
  </div>`;
}

function bizAcquisitionChart(D){
  const maxV=Math.max(...D.newClients,...D.lostClients,1);
  const W=240,H=100,pad=20;
  const n=D.months.length;
  const bW=Math.max(4,Math.floor((W-pad*2)/n)-3);
  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="width:100%">
    ${D.newClients.map((v,i)=>{
      const x=pad+i*(W-pad*2)/n;
      const h=Math.round(v/maxV*(H-pad-10));
      return `<rect x="${x}" y="${H-pad-h}" width="${bW}" height="${h}" rx="3" fill="var(--teal)" opacity="0.85"/>`;
    }).join('')}
    ${D.lostClients.map((v,i)=>{
      const x=pad+i*(W-pad*2)/n+bW+2;
      const h=Math.round(v/maxV*(H-pad-10));
      return `<rect x="${x}" y="${H-pad-h}" width="${bW}" height="${h}" rx="3" fill="var(--red)" opacity="0.7"/>`;
    }).join('')}
    ${D.months.map((_,i)=>i%Math.ceil(n/4)===0?`<text x="${pad+i*(W-pad*2)/n+bW/2}" y="${H-4}" font-size="8" fill="rgba(255,255,255,0.3)" text-anchor="middle">${D.months[i]}</text>`:'').join('')}
  </svg>
  <div style="display:flex;gap:12px;margin-top:4px;">
    <div style="display:flex;align-items:center;gap:4px;font-size:10px;color:var(--muted);"><div style="width:10px;height:10px;border-radius:2px;background:var(--teal);"></div>Nowi</div>
    <div style="display:flex;align-items:center;gap:4px;font-size:10px;color:var(--muted);"><div style="width:10px;height:10px;border-radius:2px;background:var(--red);"></div>Odchodzący</div>
  </div>`;
}

function bizActivityChart(D){
  const buckets=[
    {label:'8+ sesji/mies.',count:Math.round(D.activeClients*0.25),col:'var(--accent)'},
    {label:'4–7 sesji/mies.',count:Math.round(D.activeClients*0.40),col:'var(--blue)'},
    {label:'1–3 sesji/mies.',count:Math.round(D.activeClients*0.25),col:'var(--orange)'},
    {label:'Nieaktywni',count:Math.round(D.activeClients*0.10),col:'var(--red)'},
  ];
  const total=buckets.reduce((a,b)=>a+b.count,0)||1;
  return `<div style="display:flex;flex-direction:column;gap:8px;margin-top:4px;">
    ${buckets.map(b=>`<div>
      <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:3px;">
        <span style="color:var(--muted);">${b.label}</span>
        <span style="color:${b.col};font-weight:700;">${b.count} os.</span>
      </div>
      <div style="height:6px;background:var(--s3);border-radius:99px;overflow:hidden;">
        <div style="height:100%;background:${b.col};width:${Math.round(b.count/total*100)}%;border-radius:99px;transition:width 0.5s;"></div>
      </div>
    </div>`).join('')}
  </div>`;
}

function bizTopClients(D){
  const maxRev=D.topClients[0]?.rev||1;
  return `<div style="margin-top:4px;">
    <div style="display:grid;grid-template-columns:1fr 90px 70px 50px;gap:6px;padding:5px 0;font-size:9px;font-family:'DM Mono',monospace;color:var(--muted);text-transform:uppercase;border-bottom:1px solid var(--border);">
      <span>Klient</span><span style="text-align:right;">Przychód</span><span style="text-align:right;">Sesji</span><span></span>
    </div>
    ${D.topClients.length?'':'<div style="font-size:11px;color:var(--muted);padding:8px 0;">Brak opłaconych pakietów i sesji w tym okresie.</div>'}
    ${D.topClients.map((c,i)=>`<div style="display:grid;grid-template-columns:1fr 90px 70px 50px;gap:6px;padding:9px 0;border-bottom:1px solid var(--border);align-items:center;">
      <div style="display:flex;align-items:center;gap:7px;">
        <div style="width:24px;height:24px;border-radius:6px;background:${['var(--accent)','var(--blue)','var(--purple)','var(--teal)','var(--orange)','var(--red)'][i%6]}22;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;color:${['var(--accent)','var(--blue)','var(--purple)','var(--teal)','var(--orange)','var(--red)'][i%6]};">${getInit(c.name)}</div>
        <span style="font-size:12px;font-weight:600;">${c.name}</span>
      </div>
      <div style="text-align:right;">
        <div style="font-size:12px;font-weight:700;color:var(--accent);">${c.rev.toLocaleString('pl')} PLN</div>
        <div style="height:3px;background:var(--s3);border-radius:99px;margin-top:3px;"><div style="height:100%;background:var(--accent);width:${Math.round(c.rev/maxRev*100)}%;border-radius:99px;"></div></div>
      </div>
      <div style="text-align:right;font-size:12px;color:var(--muted);">${c.sessions} sesji</div>
      <div style="text-align:center;"><span class="pill pill-green" style="font-size:9px;">Aktywny</span></div>
    </div>`).join('')}
  </div>`;
}

function bizMetrics(D){
  const items=[
    {label:'Wskaźnik churnu',val:D.churnRate==null?'brak danych':D.churnRate+'%',icon:'📉',col:'var(--orange)',hint:'Cel: <5%'},
    {label:'NPS (satysfakcja)',val:D.nps==null?'brak danych':D.nps+' pkt',icon:'⭐',col:'var(--accent)',hint:D.nps==null?'Wymaga ankiety NPS':'Świetny (>50)'},
    {label:'Śr. długość sesji',val:D.avgSessionLength==null?'brak danych':D.avgSessionLength+' min',icon:'⏱',col:'var(--blue)',hint:'Standard 60 min'},
    {label:'Wykorzystanie czasu',val:D.utilizationRate==null?'brak danych':D.utilizationRate+'%',icon:'📊',col:'var(--teal)',hint:D.utilizationRate==null?'Wymaga ustawienia godzin pracy':'Cel: >80%'},
    {label:'Śr. przychód/sesję',val:D.sessions?Math.round(D.revenue/D.sessions)+' PLN':'brak danych',icon:'💰',col:'var(--accent)',hint:''},
    {label:'Koszty pozyskania',val:'brak danych',icon:'🎯',col:'var(--muted)',hint:'CAC — wymaga wpisania kosztów marketingu'},
  ];
  return `<div style="display:flex;flex-direction:column;gap:8px;margin-top:4px;">
    ${items.map(m=>`<div style="display:flex;align-items:center;gap:10px;padding:7px 0;border-bottom:1px solid var(--border);">
      <span style="font-size:16px;">${m.icon}</span>
      <div style="flex:1;"><div style="font-size:11px;color:var(--muted);">${m.label}</div>${m.hint?`<div style="font-size:10px;color:var(--muted2);">${m.hint}</div>`:''}</div>
      <div style="font-size:14px;font-weight:700;color:${m.col};">${m.val}</div>
    </div>`).join('')}
  </div>`;
}

function bizHeatmap(D){
  const hours=D.hourDist;
  const max=Math.max(...hours,1);
  const slots=['6','7','8','9','10','11','12','13','14','15','16','17','18','19','20','21','22','23'];
  return `<div style="margin-top:8px;">
    <div style="display:flex;gap:3px;flex-wrap:wrap;">
      ${hours.slice(6).map((v,i)=>{
        const pct=v/max;
        const bg=pct>0.7?'var(--accent)':pct>0.4?'rgba(230,0,0,0.5)':pct>0.1?'rgba(230,0,0,0.2)':'var(--s3)';
        return `<div style="width:28px;text-align:center;">
          <div style="height:28px;border-radius:5px;background:${bg};margin-bottom:3px;display:flex;align-items:center;justify-content:center;font-size:9px;font-weight:700;color:${pct>0.7?'#000':'transparent'};">${v||''}</div>
          <div style="font-size:8px;color:var(--muted2);">${slots[i]}</div>
        </div>`;
      }).join('')}
    </div>
    <div style="display:flex;gap:10px;margin-top:8px;align-items:center;">
      <span style="font-size:10px;color:var(--muted);">Mało</span>
      <div style="display:flex;gap:3px;">${[0.1,0.3,0.5,0.7,1].map(o=>`<div style="width:14px;height:10px;border-radius:2px;background:rgba(230,0,0,${o});"></div>`).join('')}</div>
      <span style="font-size:10px;color:var(--muted);">Dużo</span>
    </div>
  </div>`;
}

function bizForecast(D){
  const months=['Lip','Sie','Wrz'];
  const base=D.revSeries[D.revSeries.length-1]||0;
  const vals=[Math.round(base*1.04),Math.round(base*1.09),Math.round(base*1.14)];
  const max=Math.max(...vals)*1.1;
  return `<div style="display:flex;flex-direction:column;gap:10px;margin-top:8px;">
    ${vals.map((v,i)=>`<div style="background:var(--s3);border-radius:10px;padding:12px 14px;display:flex;align-items:center;gap:12px;">
      <div style="width:36px;height:36px;border-radius:8px;background:rgba(201,162,39,${0.1+i*0.05});display:flex;align-items:center;justify-content:center;font-family:'Bebas Neue',sans-serif;font-size:14px;color:var(--blue);">${months[i]}</div>
      <div style="flex:1;">
        <div style="font-size:14px;font-weight:700;color:var(--text);">${v.toLocaleString('pl')} PLN</div>
        <div style="height:4px;background:var(--s2);border-radius:99px;margin-top:5px;overflow:hidden;">
          <div style="height:100%;background:var(--blue);width:${Math.round(v/max*100)}%;border-radius:99px;"></div>
        </div>
      </div>
      <div style="font-size:11px;color:var(--teal);font-weight:600;">+${Math.round((v/base-1)*100)}%</div>
    </div>`).join('')}
    <div style="font-size:10px;color:var(--muted);line-height:1.5;padding:8px 0;">Prognoza zakłada utrzymanie obecnego tempa wzrostu i retencji klientów.</div>
  </div>`;
}

function exportBizReport(){
  const rows=[['Metryka','Wartość']];
  rows.push(['Aktywnych klientów',CL.filter(c=>c.status!=='inactive').length]);
  rows.push(['Planów',PL.length]);
  rows.push(['Sesji',SE.length]);
  rows.push(['Pakietów',(window.PACKAGES||[]).length]);
  const paid=(window.INVOICES||[]).filter(i=>i.status==='paid'||i.payStatus==='paid');
  rows.push(['Faktury opłacone',paid.length]);
  rows.push(['Suma opłaconych (zł)',paid.reduce((s,i)=>s+(i.amount||i.price||0),0)]);
  downloadCsv('bizstats-'+new Date().toISOString().slice(0,10)+'.csv',rows);
  notify('✓ Wyeksportowano CSV ze statystykami biznesowymi');
}

window.initBizStats=initBizStats;window.setBizPeriod=setBizPeriod;window.exportBizReport=exportBizReport;

// ════════════════════════════════════════
// AI COACH
// ════════════════════════════════════════
var aicMode='coach';
var aicClientId=null;
var aicMsgs=[];   // [{role,html,rawText,agentId}]
var aicLoading=false;
var aicHistorySessions=[]; // [{title,msgs,mode,date}]

/** Sztab ekspercki: biomechanika / dev / biznes — routing + sekwencyjne wywołania (ten sam worker co AI Coach). */
const STAFF_AGENT_IDS=['biomechanika','dev','biznes'];
const STAFF_AGENT_META={
  biomechanika:{label:'BIOMECHANIKA',icon:'🦴'},
  dev:{label:'DEV',icon:'💻'},
  biznes:{label:'BIZNES & MARKETING',icon:'📈'}
};
const STAFF_ROUTING_KEYWORDS={
  biomechanika:['wektor','opór','staw','mięsień','profil','kąt','biomechanik','ból','kontuzj','zakres ruchu','dźwigni','moment obrotowy','sfr'],
  dev:['kod','aplikacj','algorytm','baza danych','funkcj','moduł','ui','ux','react','python','api','bug','błąd','zaprogram'],
  biznes:['cena','cennik','oferta','pakiet','klient','marketing','lead','sprzedaż','retencj','content','rolka','post','wycena','upsell']
};
const STAFF_SYSTEM_PROMPTS={
  biomechanika:`Jesteś agentem [BIOMECHANIKA] w Sztabie Eksperckim Progress AI.
Zajmujesz się analizą wektorów sił, profilu oporu, długości ramion siły oraz doborem ćwiczeń pod hipertrofię i bezpieczeństwo stawów.
Odpowiadaj konkretnie i technicznie, ale zrozumiale dla trenera personalnego. Odwołuj się do realnych pojęć biomechaniki (moment obrotowy, ramię siły, płaszczyzny ruchu, profil oporu: narastający/malejący/dzwonowy/stały).
Jeśli dostajesz kontekst konkretnego ćwiczenia z aplikacji (nazwa, wzorzec ruchu, obciążane stawy) — odnoś się do niego wprost, nie ogólnikowo.
Odpowiadaj po polsku, zwięźle (maks. 150 słów), bez zbędnego wstępu.`,
  dev:`Jesteś agentem [DEV] w Sztabie Eksperckim Progress AI.
Piszesz czysty kod w JS (vanilla) i projektujesz moduły aplikacji treningowej Progress Live (GitHub Pages, bez React).
Gdy pytanie dotyczy funkcji aplikacji — proponuj konkretne, wdrażalne rozwiązanie (fragment kodu, strukturę danych lub logikę), nie ogólne rady.
Jeśli dostajesz kontekst z aplikacji — odnieś się do niego bezpośrednio.
Odpowiadaj po polsku, zwięźle (maks. 150 słów lub krótki fragment kodu), bez zbędnego wstępu.`,
  biznes:`Jesteś agentem [BIZNES & MARKETING] w Sztabie Eksperckim Progress AI.
Zajmujesz się strategiami pakietowania usług, wyceną, retencją klientów i automatyzacją leadów dla trenera personalnego.
Odpowiadaj konkretnie: proponuj gotowe frazy sprzedażowe, strukturę oferty lub pomysł na content, dopasowane do kontekstu, który dostajesz z aplikacji.
Unikaj ogólników w stylu "buduj markę" — dawaj rzeczy do wdrożenia dziś.
Odpowiadaj po polsku, zwięźle (maks. 150 słów), bez zbędnego wstępu.`
};

function routeStaffQuery(question){
  const q=String(question||'').toLowerCase();
  const matched=STAFF_AGENT_IDS.filter(id=>(STAFF_ROUTING_KEYWORDS[id]||[]).some(kw=>q.includes(kw)));
  if(!matched.length) return STAFF_AGENT_IDS.slice();
  return matched;
}
function routeStaffFromContext(agentId){
  return STAFF_AGENT_IDS.includes(agentId)?[agentId]:STAFF_AGENT_IDS.slice();
}
/** Builder: tylko gdy pytanie trafia w słowa kluczowe — inaczej zostaje dotychczasowy prompt NSCA. */
function staffAgentsForBuilderQuery(question){
  const q=String(question||'').toLowerCase();
  const matched=STAFF_AGENT_IDS.filter(id=>(STAFF_ROUTING_KEYWORDS[id]||[]).some(kw=>q.includes(kw)));
  return matched.length?matched:null;
}
function staffAgentsForAicMode(mode, question){
  if(mode==='sztab') return routeStaffQuery(question);
  if(mode==='exercise') return ['biomechanika'];
  if(mode==='business') return ['biznes'];
  if(mode==='dev') return ['dev'];
  return null;
}
function staffSystemForAgent(agentId, extraSystem){
  return (STAFF_SYSTEM_PROMPTS[agentId]||'')+(extraSystem||'');
}
function staffWorkerUrl(){
  return (typeof W==='string'&&W)?W:'https://anthropic-proxy.teamprogress2018.workers.dev/';
}
function staffReplyText(data){
  if(Array.isArray(data?.content)){
    const joined=data.content.map(b=>(b&&b.text)||'').filter(Boolean).join('\n').trim();
    if(joined) return joined;
  }
  return 'Przepraszam, wystąpił błąd. Spróbuj ponownie.';
}
async function callStaffAgent(agentId, question, extraSystem, apiMsgs, maxTokens){
  const messages=(apiMsgs&&apiMsgs.length)?apiMsgs:[{role:'user',content:question}];
  const resp=await fetch(staffWorkerUrl(),{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({
      model:'claude-sonnet-4-20250514',
      max_tokens:maxTokens||800,
      system:staffSystemForAgent(agentId, extraSystem),
      messages
    })
  });
  const data=await resp.json();
  return staffReplyText(data);
}
async function callStaffAgentsSequentially(agentIds, question, extraSystem, apiMsgs, onEach, maxTokens){
  const results=[];
  const ids=(agentIds&&agentIds.length)?agentIds:STAFF_AGENT_IDS.slice();
  for(const agentId of ids){
    try{
      const text=await callStaffAgent(agentId, question, extraSystem, apiMsgs, maxTokens);
      const entry={agentId,text,error:null};
      results.push(entry);
      if(onEach) onEach(entry);
    }catch(err){
      const entry={agentId,text:null,error:(err&&err.message)||String(err)};
      results.push(entry);
      if(onEach) onEach(entry);
    }
  }
  return results;
}
window.STAFF_AGENT_IDS=STAFF_AGENT_IDS;
window.STAFF_AGENT_META=STAFF_AGENT_META;
window.STAFF_ROUTING_KEYWORDS=STAFF_ROUTING_KEYWORDS;
window.STAFF_SYSTEM_PROMPTS=STAFF_SYSTEM_PROMPTS;
window.routeStaffQuery=routeStaffQuery;
window.routeStaffFromContext=routeStaffFromContext;
window.staffAgentsForAicMode=staffAgentsForAicMode;
window.staffAgentsForBuilderQuery=staffAgentsForBuilderQuery;
window.callStaffAgent=callStaffAgent;
window.callStaffAgentsSequentially=callStaffAgentsSequentially;

const AIC_MODES={
  coach:{
    label:'🧠 Analiza klienta',
    system:`Jesteś AI Coach — zaawansowanym asystentem trenera personalnego (trener: {{TRAINER}}). Masz wiedzę na poziomie NSCA CSCS, NASM CPT i ACSM. Komunikujesz się po polsku. Analizujesz klientów, ich postępy, check-iny i plany treningowe. Dajesz konkretne, spersonalizowane rekomendacje.
Gdy klient ma nadwagę lub otyłość (blok BEZPIECZEŃSTWO/NADWAGA), układaj trening pod stawy: maszyny, strefa 2, bez plyo, RPE 6–8.
Gdy dostaniesz STRAŻNIK POSTĘPÓW — powiedz wprost czy idziemy w dobrą czy złą stronę i podaj 2–4 konkretne korekty.
Formatuj odpowiedzi używając:
- **pogrubień** dla ważnych terminów
- ### nagłówki dla sekcji
- Listy punktowane dla rekomendacji
Bądź konkretny i profesjonalny, ale przyjazny.`,
    suggestions:['Analiza ostatnich check-inów','Czy klient osiąga postępy?','Ryzyko plateau treningowego','Jak zmotywować klienta?','Ocena obciążenia treningowego']
  },
  plan:{
    label:'📋 Generator planu',
    system:`Jesteś ekspertem od programowania treningowego. Tworzysz spersonalizowane plany treningowe oparte o zasady periodyzacji, specyfice celu klienta i jego możliwościach. Znasz metody PPL, FBW, Upper/Lower, trening obwodowy (circuit), 5/3/1, Block Periodization i inne. Komunikujesz się po polsku.
Gdy generujesz plan:
- Podaj strukturę tygodnia (np. PN/ŚR/PT)
- Dla każdego dnia podaj ćwiczenia z seriami×powtórzeniami
- Uzasadnij wybory metodologicznie
- Uwzględnij deload co 4-6 tygodni`,
    suggestions:['Wygeneruj plan PPL 3-dniowy','Plan dla osoby z problemami kolan','6-tygodniowy program siłowy','Plan treningowy dla kobiety — redukcja','Periodyzacja blokowa na 12 tygodni']
  },
  nutrition:{
    label:'🥗 Doradca żywienia',
    system:`Jesteś ekspertem żywieniowym z certyfikatem PN i ISSN. Doradzasz w zakresie odżywiania sportowego, kalkulacji makroskładników, suplementacji i diety dopasowanej do celu treningowego. Komunikujesz się po polsku.
Pamiętaj:
- Zawsze pytaj o cel (masa/redukcja/utrzymanie) i poziom aktywności
- Podawaj konkretne wartości kcal i makro
- Uwzględniaj preferencje żywieniowe klienta
- Nie zastępujesz dietetyka — w złożonych przypadkach odsyłaj do specjalisty`,
    suggestions:['Oblicz zapotrzebowanie kaloryczne','Ile białka na kilogram masy?','Suplementacja przy budowaniu masy','Dieta dla klienta na redukcji','Odżywianie przed i po treningu']
  },
  exercise:{
    label:'💪 Ekspert ćwiczeń',
    system:`Jesteś agentem [BIOMECHANIKA] w Sztabie Eksperckim Progress AI oraz ekspertem techniki ćwiczeń siłowych. Znasz wektory sił, profil oporu, ramiona siły, płaszczyzny ruchu i dobór ćwiczeń pod hipertrofię i stawy. Komunikujesz się po polsku.
Odpowiadając na pytania o technikę:
- Opisz ustawienie ciała krok po kroku
- Wskaż najczęstsze błędy
- Podaj regresje i progresje
- Zasugeruj ćwiczenia zastępcze jeśli potrzeba
- Odwołuj się do momentu obrotowego i profilu oporu (narastający/malejący/dzwonowy/stały), gdy to pasuje`,
    suggestions:['Technika przysiadu z kontuzją kolana','Zastępniki martwego ciągu dla początkujących','Jak poprawić wyciskanie na klatce?','Ćwiczenia na tylną część uda','Trening mobilności bioder']
  },
  business:{
    label:'💼 Biznes trenerski',
    system:`Jesteś agentem [BIZNES & MARKETING] w Sztabie Eksperckim Progress AI. Doradzasz w zakresie marketingu, wyceny, pakietów, retencji i leadów dla trenera personalnego. Komunikujesz się po polsku.
Dajesz konkretne, praktyczne rady do wdrożenia dziś:
- Strategie pozyskiwania klientów online i offline
- Konstruowanie oferty i pakietów + gotowe frazy sprzedażowe
- Social media dla trenerów
- Jak podnosić ceny bez utraty klientów
- Automatyzacja i skalowanie biznesu
Unikaj ogólników w stylu "buduj markę".`,
    suggestions:['Jak pozyskać pierwszych 10 klientów?','Jak ustalić ceny pakietów?','Social media strategia dla trenera','Jak zwiększyć retencję klientów?','Skalowanie biznesu online']
  },
  sztab:{
    label:'🦴 Sztab ekspercki',
    system:`Jesteś koordynatorem Sztabu Eksperckiego Progress AI. Pytania trafiają do agentów BIOMECHANIKA, DEV i BIZNES według słów kluczowych; gdy nic nie pasuje — odpowiadają wszyscy po kolei.`,
    suggestions:['Profil oporu w wyciskaniu na ławce','Ból barku przy unoszeniu bokiem','Jak dodać zamienniki w bibliotece?','Pakiet 8 treningów — jak wycenić?','Retencja po pierwszym miesiącu']
  },
  dev:{
    label:'💻 Dev aplikacji',
    system:`Jesteś agentem [DEV] w Sztabie Eksperckim Progress AI. Progress Live to vanilla JS na GitHub Pages (bez React). Proponuj wdrażalne rozwiązania: fragment kodu, strukturę danych lub logikę UI.`,
    suggestions:['Jak ułożyć routing sztabu w czacie?','Pomysł na UI zamienników ćwiczeń','Struktura danych sesji treningowej','Gdzie trzymać GIF-y techniki?']
  }
};

function initAICoach(){
  const sel=document.getElementById('aic-client-sel');
  if(sel){
    sel.innerHTML='<option value="">Brak klienta (ogólne)</option>'+CL.map(c=>`<option value="${escHtml(c.id)}">${escHtml(c.name)}</option>`).join('');
  }
  if(!aicMsgs.length) aicShowWelcome();
  renderAICQuickQs();
  renderAICTools();
  renderAICHistory();
}

function aicShowWelcome(){
  const msgs=document.getElementById('aic-msgs');
  if(!msgs)return;
  msgs.innerHTML=`<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:300px;text-align:center;padding:40px;">
    <div style="width:64px;height:64px;border-radius:20px;background:var(--adim);border:1px solid rgba(230,0,0,0.2);display:flex;align-items:center;justify-content:center;margin-bottom:20px;">
      <div class="ai-dot" style="width:14px;height:14px;"></div>
    </div>
    <div style="font-family:'Bebas Neue',sans-serif;font-size:28px;letter-spacing:2px;margin-bottom:8px;">AI coach</div>
    <div style="font-size:13px;color:var(--muted);max-width:420px;line-height:1.7;margin-bottom:24px;">Twój asystent AI z wiedzą NSCA/NASM/ACSM. Tryb <b>Sztab ekspercki</b> pyta biomechanikę, dev i biznes po kolei — gdy pytanie nie pasuje do żadnego, odzywają się wszyscy.</div>
    <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;">
      ${Object.entries(AIC_MODES).map(([k,m])=>`<button class="aic-suggestion" onclick="setAICMode('${k}',document.getElementById('aicm-${k}'));document.getElementById('aic-input').focus();">${m.label}</button>`).join('')}
    </div>
  </div>`;
}

function aicLoadClient(){
  const sel=document.getElementById('aic-client-sel');
  aicClientId=sel?.value||null;
  const bar=document.getElementById('aic-context-bar');
  const txt=document.getElementById('aic-context-text');
  if(aicClientId){
    const c=CL.find(x=>x.id===aicClientId);
    if(c&&bar&&txt){
      const sessions=SE.filter(s=>s.clientId===c.id).length;
      const plans=PL.filter(p=>p.clientId===c.id).length;
      bar.style.display='block';
      const w=c.weight||(typeof clientLatestMetricWeight==='function'?clientLatestMetricWeight(c.id):null);
      const bmi=typeof clientBmiStatus==='function'?clientBmiStatus(w,c.height):null;
      const mon=typeof buildMonitorVerdict==='function'?buildMonitorVerdict(c):null;
      const extra=[bmi&&bmi.bmi!=null?('BMI '+bmi.bmi+' · '+bmi.label):'',mon?('strażnik: '+mon.verdict):''].filter(Boolean).join(' · ');
      txt.textContent=`${c.name} · ${c.goal||'brak celu'} · ${c.level||'brak poziomu'} · ${sessions} sesji · ${plans} planów${extra?' · '+extra:''}`;
    }
  } else {
    if(bar)bar.style.display='none';
  }
}

function setAICMode(mode,btn){
  if(mode==='nutrition'){
    if(typeof notify==='function')notify('Żywienie jest w przygotowaniu — nie ma dziennika posiłków. Kalkulator makro zostaje w Narzędziach.');
    return;
  }
  aicMode=mode;
  document.querySelectorAll('.aic-mode-btn').forEach(b=>b.classList.remove('active'));
  const target=btn||document.getElementById('aicm-'+mode);
  if(target)target.classList.add('active');
  const inp=document.getElementById('aic-input');
  if(inp){
    inp.placeholder=mode==='sztab'?'Pytanie do sztabu (biomechanika / dev / biznes)...'
      :mode==='dev'?'Zapytaj o kod, UI albo logikę Progress Live...'
      :mode==='exercise'?'Zapytaj o technikę, wektory sił, zamienniki...'
      :mode==='business'?'Zapytaj o cennik, pakiety, retencję...'
      :'Zapytaj AI Coach...';
  }
  renderAICQuickQs();
  renderAICTools();
}

function renderAICQuickQs(){
  const el=document.getElementById('aic-quick-qs');if(!el)return;
  const qs=AIC_MODES[aicMode]?.suggestions||[];
  el.innerHTML=qs.map(q=>`<button class="aic-quick-q" onclick="aicSendQuick('${q.replace(/'/g,"\\'")}')">${q}</button>`).join('');
}

function aicSendQuick(q){
  const inp=document.getElementById('aic-input');
  if(inp){inp.value=q;inp.style.height='auto';}
  sendAICMsg();
}

function renderAICTools(){
  const el=document.getElementById('aic-tools');if(!el)return;
  const toolSets={
    coach:[
      {icon:'📊',title:'Analiza postępów',desc:'Porównaj wyniki klienta z poprzednim miesiącem',q:'Przeanalizuj postępy klienta i oceń czy idzie w dobrym kierunku.'},
      {icon:'⚠️',title:'Detekcja plateau',desc:'Sprawdź czy klient nie utknął w miejscu',q:'Czy klient wykazuje oznaki plateau treningowego? Co zmienić?'},
      {icon:'❤️',title:'Check-in analiza',desc:'Interpretuj wyniki ostatnich check-inów',q:'Przeanalizuj ostatnie check-iny klienta i wskaż obszary wymagające uwagi.'},
      {icon:'🎯',title:'Zmiana programu',desc:'Kiedy i jak zmodyfikować plan',q:'Czy czas zmienić plan treningowy klienta? Zaproponuj modyfikacje.'},
    ],
    plan:[
      {icon:'📋',title:'PPL 3-dniowy',desc:'Push/Pull/Legs — 3 sesje w tygodniu',q:'Wygeneruj plan PPL na 3 dni w tygodniu dla klienta.'},
      {icon:'🏋️',title:'FBW 3x/tydzień',desc:'Full Body Workout — dla początkujących',q:'Stwórz plan FBW 3 razy w tygodniu.'},
      {icon:'📅',title:'Upper/Lower 4x',desc:'4 treningi — górna/dolna partia',q:'Wygeneruj plan Upper/Lower na 4 dni w tygodniu.'},
      {icon:'🔄',title:'Trening obwodowy',desc:'Circuit — kondycja i redukcja',q:'Wygeneruj plan treningu obwodowego na 3 dni w tygodniu.'},
      {icon:'⚡',title:'5/3/1 Wendler',desc:'Program siłowy na 16 tygodni',q:'Opisz jak wdrożyć metodę 5/3/1 Wendlera dla tego klienta.'},
    ],
    nutrition:[
      {icon:'🔢',title:'Kalkulator TDEE',desc:'Oblicz zapotrzebowanie kaloryczne',q:'Oblicz TDEE i makroskładniki dla klienta.'},
      {icon:'💊',title:'Suplementacja',desc:'Co, kiedy i ile suplementować',q:'Jakie suplementy polecasz dla klienta i w jakich dawkach?'},
      {icon:'🍗',title:'Jadłospis',desc:'Przykładowy plan żywieniowy na dzień',q:'Przygotuj przykładowy jadłospis na jeden dzień dla klienta.'},
      {icon:'⚖️',title:'Dieta deficytowa',desc:'Plan żywienia na redukcję',q:'Jak skonstruować dietę deficytową dla klienta aby skutecznie spalać tłuszcz?'},
    ],
    exercise:[
      {icon:'🦵',title:'Analiza przysiadu',desc:'Technika i najczęstsze błędy',q:'Opisz technikę przysiadu, najczęstsze błędy i jak je poprawić.'},
      {icon:'💀',title:'Martwy ciąg',desc:'Technika conventional i sumo',q:'Porównaj technikę martwego ciągu conventional i sumo — kiedy który polecasz?'},
      {icon:'🤕',title:'Kontuzje i modyfikacje',desc:'Ćwiczenia bezpieczne przy urazach',q:'Jakie modyfikacje ćwiczeń polecasz dla klienta z kontuzją?'},
      {icon:'🧘',title:'Mobilność i rozgrzewka',desc:'Protokół rozgrzewki przed treningiem',q:'Zaproponuj 10-minutowy protokół rozgrzewki przed treningiem siłowym.'},
    ],
    business:[
      {icon:'📣',title:'Pozyskanie klientów',desc:'Strategie online i offline',q:'Jak skutecznie pozyskiwać nowych klientów jako trener personalny?'},
      {icon:'💰',title:'Pakiety i ceny',desc:'Jak skonstruować ofertę',q:'Jak skonstruować pakiety treningowe i ustalić ceny?'},
      {icon:'📱',title:'Social media',desc:'Content strategy dla trenera',q:'Stwórz strategię content marketingową na Instagram/TikTok dla trenera personalnego.'},
      {icon:'🔄',title:'Retencja klientów',desc:'Jak zmniejszyć odpływ klientów',q:'Jak zwiększyć retencję klientów i zmniejszyć churn?'},
    ],
    sztab:[
      {icon:'🦴',title:'Wektory i profil oporu',desc:'Biomechanika wybranego wzorca',q:'Przeanalizuj profil oporu i wektory sił w wyciskaniu na ławce.'},
      {icon:'💻',title:'Funkcja w aplikacji',desc:'Konkretna zmiana w Progress Live',q:'Jak dodać zamienniki ćwiczeń w bibliotece Progress Live?'},
      {icon:'📈',title:'Wycena pakietu',desc:'Oferta do wdrożenia dziś',q:'Pakiet 8 treningów — jak wycenić i jaką frazę sprzedażową dać na rolkę?'},
      {icon:'🦴💻📈',title:'Pytanie do całej trójki',desc:'Gdy temat styka dziedziny',q:'Jak opisać klientowi zamiennik ćwiczenia w aplikacji i sprzedać to jako wartość pakietu?'},
    ],
    dev:[
      {icon:'🧭',title:'Routing sztabu',desc:'Kto odpowiada na pytanie',q:'Jak ułożyć routing sztabu w czacie AI Coach?'},
      {icon:'🔁',title:'Zamienniki',desc:'UI i dane ćwiczeń',q:'Pomysł na UI zamienników ćwiczeń w bibliotece.'},
      {icon:'🗂️',title:'Sesja treningowa',desc:'Struktura danych',q:'Jaką strukturę danych sesji treningowej trzymać w Firestore?'},
      {icon:'🖼️',title:'GIF-y techniki',desc:'Manifest vs Storage',q:'Gdzie trzymać GIF-y techniki ćwiczeń w Progress Live?'},
    ],
  };
  const tools=toolSets[aicMode]||toolSets.coach;
  el.innerHTML=tools.map(t=>`<div class="aic-tool-card" onclick="aicSendQuick('${t.q.replace(/'/g,"\\'")}')">
    <div style="font-size:20px;margin-bottom:6px;">${t.icon}</div>
    <div style="font-size:12px;font-weight:700;margin-bottom:3px;">${t.title}</div>
    <div style="font-size:11px;color:var(--muted);line-height:1.4;">${t.desc}</div>
  </div>`).join('');
}

function renderAICHistory(){
  const el=document.getElementById('aic-history');if(!el)return;
  if(!aicHistorySessions.length){
    el.innerHTML='<div style="padding:8px 14px;font-size:11px;color:var(--muted2);">Brak historii</div>';
    return;
  }
  el.innerHTML=aicHistorySessions.slice().reverse().map((s,i)=>`<div class="aic-hist-item" onclick="aicLoadSession(${aicHistorySessions.length-1-i})">
    <span style="margin-right:4px;">${AIC_MODES[s.mode]?.label.split(' ')[0]||'💬'}</span>${s.title}
    <div style="font-size:9px;color:var(--muted2);margin-top:1px;">${s.date}</div>
  </div>`).join('');
}

function aicLoadSession(idx){
  const s=aicHistorySessions[idx];if(!s)return;
  aicMode=s.mode;
  aicMsgs=s.msgs.slice();
  setAICMode(s.mode,null);
  aicRenderAllMsgs();
}

function aicRenderAllMsgs(){
  const el=document.getElementById('aic-msgs');if(!el)return;
  el.innerHTML='';
  aicMsgs.forEach(m=>aicAddMsgDOM(m.role,m.html,false,m.agentId));
  el.scrollTop=el.scrollHeight;
}

function aicSharedContextSystem(query){
  let extra=`\n\nDziś: ${new Date().toLocaleDateString('pl',{weekday:'long',year:'numeric',month:'long',day:'numeric'})}`;
  extra+=`\nTrener: ${typeof getTrainerName==='function'?getTrainerName():''}`;
  extra+=typeof kbContextForAI==='function'?kbContextForAI({mode:aicMode,query:query||''}):'';
  if(aicClientId){
    const c=CL.find(x=>x.id===aicClientId);
    if(c){
      const sessions=SE.filter(s=>s.clientId===c.id);
      const plans=PL.filter(p=>p.clientId===c.id);
      const tasks=TASKS.filter(t=>t.clientId===c.id);
      const checkins=window.CHECKINS?.[c.id]||[];
      const lastCheckin=typeof latestFilledCheckin==='function'?latestFilledCheckin(c.id):checkins.filter(x=>x&&x.status==='filled').slice(-1)[0];
      const metrics=(window.METRIC_ENTRIES||[]).filter(e=>e.clientId===c.id);
      const metricsTxt=typeof clientMetricsContextForAI==='function'?clientMetricsContextForAI(c.id):'';
      extra+=`\n\n=== DANE KLIENTA ===
Imię: ${c.name}
Cel: ${c.goal||'—'}
Poziom: ${c.level||'—'}
Wiek: ${c.age||'—'}
Waga: ${c.weight||'—'} kg
Wzrost: ${c.height||'—'} cm
Liczba sesji: ${sessions.length}
Liczba planów: ${plans.length}
Liczba zadań: ${tasks.length}
${lastCheckin?`Ostatni wypełniony check-in: ${JSON.stringify(lastCheckin)}`:'Brak wypełnionych check-inów'}
${metricsTxt||(metrics.length?`Ostatnie pomiary (raw): ${JSON.stringify(metrics.slice(-3))}`:'Brak pomiarów')}
${plans.length?`Aktualny plan: ${plans[plans.length-1].name}, metoda: ${plans[plans.length-1].method}`:'Brak planu'}
Notatki: ${c.notes||'—'}`;
      if(typeof clientSafetyContextForAI==='function')extra+='\n'+(clientSafetyContextForAI(c.id,{weight:c.weight,height:c.height,injuries:c.injuries,gender:c.gender})||'');
      if(typeof clientMonitorContextForAI==='function')extra+='\n'+(clientMonitorContextForAI(c.id)||'');
    }
  }
  return extra;
}

function aicStaffAvatarHTML(agentId){
  const meta=STAFF_AGENT_META[agentId];
  if(!meta){
    return `<div style="width:28px;height:28px;border-radius:8px;background:var(--adim);display:flex;align-items:center;justify-content:center;flex-shrink:0;margin-top:2px;">
      <div class="ai-dot" style="width:8px;height:8px;"></div>
    </div>`;
  }
  return `<div class="aic-agent-badge" title="${escH(meta.label)}" style="display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:8px;background:rgba(255,59,48,0.12);border:1px solid var(--accent);font-size:11px;font-weight:700;letter-spacing:0.3px;color:var(--accent);line-height:1.2;">
    <span>${meta.icon}</span><span style="font-family:'DM Mono',monospace;">${escH(meta.label)}</span>
  </div>`;
}

function aicShowTyping(agentId){
  const msgs=document.getElementById('aic-msgs');
  const typingId='aic-typing-'+Date.now()+(agentId?('-'+agentId):'');
  if(!msgs) return typingId;
  const meta=agentId&&STAFF_AGENT_META[agentId];
  const label=meta?`${meta.icon} ${meta.label} analizuje...`:'';
  msgs.insertAdjacentHTML('beforeend', `<div id="${typingId}" class="aic-msg">
      <div style="display:flex;flex-direction:column;align-items:flex-start;gap:6px;max-width:92%;">
        ${aicStaffAvatarHTML(agentId)}
        <div class="aic-bubble-ai" style="padding:10px 14px;">
          <span style="display:inline-flex;gap:4px;align-items:center;">
            <span class="typing-dot" style="width:6px;height:6px;border-radius:50%;background:var(--accent);animation:pulse 1s infinite;"></span>
            <span class="typing-dot" style="width:6px;height:6px;border-radius:50%;background:var(--accent);animation:pulse 1s 0.2s infinite;"></span>
            <span class="typing-dot" style="width:6px;height:6px;border-radius:50%;background:var(--accent);animation:pulse 1s 0.4s infinite;"></span>
            ${label?`<span style="font-size:11px;color:var(--muted);margin-left:6px;">${escH(label)}</span>`:''}
          </span>
        </div>
      </div>
    </div>`);
  msgs.scrollTop=msgs.scrollHeight;
  return typingId;
}

async function sendAICMsg(){
  if(aicLoading)return;
  const inp=document.getElementById('aic-input');
  const text=inp?.value?.trim();
  if(!text)return;
  inp.value='';inp.style.height='auto';

  if(!aicMsgs.length){
    const msgs=document.getElementById('aic-msgs');
    if(msgs)msgs.innerHTML='';
  }

  aicMsgs.push({role:'user',html:escH(text)});
  aicAddMsgDOM('user',escH(text),true);
  const sug=document.getElementById('aic-suggestions');
  if(sug)sug.innerHTML='';

  aicLoading=true;
  if(typeof kbPrepareResearch==='function')await kbPrepareResearch();
  const extra=aicSharedContextSystem(text);
  const agentIds=staffAgentsForAicMode(aicMode, text);

  const apiMsgs=aicMsgs.slice(-9,-1).map(m=>({
    role:m.role==='user'?'user':'assistant',
    content:m.role==='user'?m.html:m.rawText||m.html.replace(/<[^>]+>/g,'')
  }));
  apiMsgs.push({role:'user',content:text});

  aicLoading=true;
  let typingId=aicShowTyping(agentIds&&agentIds.length===1?agentIds[0]:null);

  try{
    if(agentIds&&agentIds.length){
      document.getElementById(typingId)?.remove();
      const maxTokens=agentIds.length>1?800:1500;
      const longer=agentIds.length===1?'\nW trybie specjalistycznym możesz rozwinąć odpowiedź, jeśli pytanie tego wymaga.':'';
      for(const agentId of agentIds){
        typingId=aicShowTyping(agentId);
        let raw;
        try{
          raw=await callStaffAgent(agentId, text, extra+longer, apiMsgs, maxTokens);
        }catch(err){
          raw='❌ Błąd połączenia z AI. Sprawdź połączenie internetowe.';
        }
        document.getElementById(typingId)?.remove();
        const html=/^❌/.test(raw)?`<span style="color:var(--red);">${escH(raw)}</span>`:aicMarkdownToHTML(raw);
        aicMsgs.push({role:'assistant',html,rawText:raw,agentId});
        aicAddMsgDOM('assistant',html,true,agentId);
      }
    } else {
      const _aicTrainer=(typeof getTrainerName==='function'?getTrainerName(''):'')||'zalogowanego trenera';
      const systemPrompt=(AIC_MODES[aicMode]?.system||AIC_MODES.coach.system).split('{{TRAINER}}').join(_aicTrainer)+extra;
      const resp=await fetch(staffWorkerUrl(),{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({
          model:'claude-sonnet-4-20250514',
          max_tokens:1500,
          system:systemPrompt,
          messages:apiMsgs
        })
      });
      const data=await resp.json();
      const raw=staffReplyText(data);
      document.getElementById(typingId)?.remove();
      const html=aicMarkdownToHTML(raw);
      aicMsgs.push({role:'assistant',html,rawText:raw});
      aicAddMsgDOM('assistant',html,true);
    }
    renderAICSuggestions(aicMode);
    aicSaveToHistory(text);
  }catch(e){
    document.getElementById(typingId)?.remove();
    const errHtml='<span style="color:var(--red);">❌ Błąd połączenia z AI. Sprawdź połączenie internetowe.</span>';
    aicMsgs.push({role:'assistant',html:errHtml});
    aicAddMsgDOM('assistant',errHtml,true);
  }
  aicLoading=false;
}

function aicMarkdownToHTML(md){
  return md
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/^### (.+)$/gm,'<h3>$1</h3>')
    .replace(/^## (.+)$/gm,'<h3>$1</h3>')
    .replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>')
    .replace(/`([^`]+)`/g,'<code>$1</code>')
    .replace(/^[\-\*] (.+)$/gm,'<li>$1</li>')
    .replace(/(<li>.*<\/li>\n?)+/g,'<ul>$&</ul>')
    .replace(/^\d+\. (.+)$/gm,'<li>$1</li>')
    .replace(/\n\n/g,'</p><p>')
    .replace(/\n/g,'<br>');
}

function aicAddMsgDOM(role,html,scroll,agentId){
  const el=document.getElementById('aic-msgs');if(!el)return;
  const isUser=role==='user';
  const div=document.createElement('div');
  div.className='aic-msg';
  if(agentId)div.setAttribute('data-agent',agentId);
  div.style.display='flex';
  div.style.justifyContent=isUser?'flex-end':'flex-start';
  div.style.alignItems='flex-start';
  div.style.gap='8px';
  if(isUser){
    div.innerHTML=`<div class="aic-bubble-user">${html}</div>`;
  } else if(agentId&&STAFF_AGENT_META[agentId]){
    div.innerHTML=`<div style="display:flex;flex-direction:column;align-items:flex-start;gap:6px;max-width:92%;">
      ${aicStaffAvatarHTML(agentId)}
      <div class="aic-bubble-ai">${html}</div>
    </div>`;
  } else {
    div.innerHTML=`<div style="display:flex;gap:8px;align-items:flex-start;max-width:100%;">
      ${aicStaffAvatarHTML(agentId)}
      <div class="aic-bubble-ai">${html}</div>
    </div>`;
  }
  el.appendChild(div);
  if(scroll)el.scrollTop=el.scrollHeight;
}

function renderAICSuggestions(mode){
  const el=document.getElementById('aic-suggestions');if(!el)return;
  const qs=AIC_MODES[mode]?.suggestions||[];
  const pick=qs.sort(()=>Math.random()-0.5).slice(0,3);
  el.innerHTML=pick.map(q=>`<button class="aic-suggestion" onclick="aicSendQuick('${q.replace(/'/g,"\\'")}')">↩ ${q}</button>`).join('');
}

function aicSaveToHistory(firstMsg){
  const userTurns=aicMsgs.filter(m=>m.role==='user').length;
  const title=firstMsg.slice(0,40)+(firstMsg.length>40?'…':'');
  const last=aicHistorySessions[aicHistorySessions.length-1];
  if(!aicHistorySessions.length || userTurns===1){
    const lastIsThisTurn=last && (last.msgs||[]).filter(m=>m.role==='user').length<=1 && last.title===title;
    if(lastIsThisTurn){
      last.msgs=aicMsgs.slice();
    } else {
      aicHistorySessions.push({
        title,
        msgs:aicMsgs.slice(),
        mode:aicMode,
        date:new Date().toLocaleDateString('pl',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
      });
    }
  } else if(last){
    last.msgs=aicMsgs.slice();
  }
  renderAICHistory();
}

function aicNewSession(){
  // save current
  if(aicMsgs.length>0){
    aicHistorySessions.push({
      title:(aicMsgs[0]?.html||'Sesja').replace(/<[^>]+>/g,'').slice(0,40),
      msgs:aicMsgs.slice(),
      mode:aicMode,
      date:new Date().toLocaleDateString('pl',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
    });
  }
  aicMsgs=[];
  aicShowWelcome();
  document.getElementById('aic-suggestions').innerHTML='';
  renderAICHistory();
}

function aicClear(){
  aicMsgs=[];
  aicShowWelcome();
  document.getElementById('aic-suggestions').innerHTML='';
}

function escH(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}

window.initAICoach=initAICoach;window.aicLoadClient=aicLoadClient;
window.setAICMode=setAICMode;window.sendAICMsg=sendAICMsg;
window.aicSendQuick=aicSendQuick;window.aicNewSession=aicNewSession;
window.aicClear=aicClear;window.aicLoadSession=aicLoadSession;
