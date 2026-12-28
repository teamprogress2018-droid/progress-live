/* Progress Live — obraz i film ćwiczenia, gdy plan używa innej nazwy niż biblioteka
 * (np. „Prostowanie ramion na wyciągu (linka, uchwyt V)” = „Prostowanie tricepsa wyciąg”).
 * Działa TYLKO dla miniatury i filmu i dopiero, gdy ćwiczenie nie ma własnego materiału — progresja, historia
 * i dopasowanie do biblioteki (libExerciseByName) zostają bez zmian. Na liście są wyłącznie te same ruchy na tym samym sprzęcie. */
(function(){
'use strict';
const MAP={
  'Prostowanie tricepsa wyciąg':['Prostowanie ramion na wyciągu','Prostowanie ramion na wyciągu górnym','Prostowanie ramion wyciąg','Prostowanie przedramion na wyciągu','Prostowanie przedramion na wyciągu górnym','Prostowanie ramion na wyciągu (linka, uchwyt V)'],
  'Wyprosty nóg maszyna':['Prostowanie nóg na maszynie','Prostowanie nóg maszyna','Prostowanie nóg siedząc','Prostowanie nóg na maszynie siedząc','Prostowanie nóg w siadzie na maszynie'],
  'Wyciskanie nogami':['Wyciskanie na suwnicy','Wyciskanie nogami na suwnicy','Wypychanie nóg na suwnicy','Wypychanie na suwnicy','Wyciskanie nóg na suwnicy'],
  'Przysiad hack maszyna':['Hack przysiad','Hack squat','Przysiad hack','Przysiad na suwnicy hack','Przysiad na hack maszynie'],
  'Ściąganie drążka wyciąg':['Ściąganie drążka do klatki','Ściąganie drążka do klatki piersiowej'],
  'Wiosłowanie wyciągiem siedząc':['Przyciąganie uchwytu do brzucha na wyciągu dolnym','Przyciąganie wyciągu dolnego do brzucha','Przyciąganie wyciągu dolnego siedząc','Przyciąganie drążka do brzucha na wyciągu dolnym'],
  'Unoszenie wyciągiem bokiem':['Wznosy bokiem na wyciągu','Wznosy ramion bokiem na wyciągu','Unoszenie ramion bokiem na wyciągu'],
  'Unoszenie bokiem':['Wznosy hantli bokiem','Wznosy bokiem z hantlami','Wznosy hantlami bokiem','Wznosy bokiem hantlami','Wznosy ramion bokiem z hantlami'],
  'Abdukcja biodra maszyna':['Odwodzenie nóg na maszynie','Odwodzenie bioder na maszynie','Odwodzenie biodra na maszynie','Odwodzenie ud na maszynie'],
  'Przywodzenie biodra maszyna':['Przywodzenie nóg na maszynie','Przywodzenie bioder na maszynie','Przywodzenie biodra na maszynie','Przywodzenie ud na maszynie'],
  'Ściąganie do twarzy (face pull)':['Przyciąganie liny do twarzy','Przyciąganie linki do twarzy','Face pull na wyciągu (linka z uchwytami)','Face pull na wyciągu (lina)','Face pull na wyciągu (linka z rozgałęzieniem)','Face pull na wyciągu (linka)','Face pull na wyciągu'],
  'Uginanie nóg leżąc':['Uginanie nóg w leżeniu na maszynie','Uginanie nóg w leżeniu na brzuchu (maszyna)'],
  'Uginanie gryfem łamanym':['Uginanie ramion ze sztangą EZ (stojąc)','Uginanie ramion ze sztangą łamaną stojąc'],
  'Wypychanie bioder na maszynie':['Hip thrust na maszynie'],
  'Brzuszki na wyciągu':['Spięcia brzucha na wyciągu','Allahy','Allachy'],
  'Rozpiętki na wyciągu':['Rozpiętki na bramie'],
  'Butterfly (peck deck)':['Butterfly','Pec deck','Peck deck','Rozpiętki na maszynie','Rozpiętki na maszynie (Butterfly / Pec Deck)','Rozpiętki na maszynie (Pec Deck)','Rozpiętki na maszynie (Butterfly)','Rozpiętki maszyna'],
  'Martwy ciąg klasyczny':['Martwy ciąg','Martwy ciąg ze sztangą'],
  'Wyciskanie żołnierskie OHP':['OHP ze sztangą','OHP'],
  'Wyciskanie hantli siedząc':['Wyciskanie hantli nad głowę siedząc','Wyciskanie hantli nad głowę siedząc z oparciem','Wyciskanie hantli nad głowę siedząc (przód barku)','Wyciskanie żołnierskie hantli siedząc','Wyciskanie żołnierskie hantlami (siedząc)']
};
const norm=s=>String(s||'').toLowerCase().replace(/[–—]/g,'-').replace(/\s+/g,' ').trim();
const IDX=new Map();
Object.keys(MAP).forEach(lib=>MAP[lib].forEach(a=>IDX.set(norm(a),lib)));
/** Nazwa z biblioteki dla nazwy z planu; dopisek w nawiasie pomijamy, chyba że zmienia ruch (jednorącz, nad głową, leżąc…). */
function exMediaAlias(name){
  const k=norm(name);if(!k)return '';
  if(IDX.has(k))return IDX.get(k);
  const notes=(k.match(/\([^)]*\)/g)||[]).join(' ');
  if(!notes||/jedno|nad gł|za gł|zza gł|leż|skos|opad|hantl|gum|taśm|kettl/.test(notes))return '';
  const found=IDX.get(norm(k.replace(/\s*\([^)]*\)/g,' ')))||'';
  // Pec deck z nieznanym dopiskiem może oznaczać inny wariant. Tylko jawne aliasy.
  return found==='Butterfly (peck deck)'?'':found;
}
/* Zewnętrzna baza zdjęć (free-exercise-db) ma dla części ćwiczeń zdjęcie INNEGO ruchu (np. hollow hold → zwis na drążku,
 * brzuszki rowerowe → wioślarz). Klucz = zdjęcie, wzorzec = nazwy, do których naprawdę pasuje; null = do żadnej z naszych nazw.
 * Niepasujące zdjęcie nie jest pokazywane — brak obrazu jest lepszy niż mylący (Piotr 25.12). */
const PHOTO_ONLY={
  'Hanging_Pike':/do drążka|toes to bar/,'Running_Treadmill':/bieżni|bieznia|treadmill/,'Walking_Treadmill':null,
  'Rowing_Stationary':/^wio[śs]larz|ergometr wio/,'Recumbent_Bike':/poziom|recumbent/,'Spider_Crawl':null,'Box_Skip':null,
  'Barbell_Curl':/biceps sztang|21|ramion ze sztang/,'Standing_Two-Arm_Overhead_Throw':null,
  'The_Straddle':/rozciąganie w rozkroku|pancake|szeroki rozkrok/,'Crunches':/^brzuszki/,'Standing_Military_Press':/żołniersk|ohp/,
  'Dumbbell_Step_Ups':/skrzyni/,'Worlds_Greatest_Stretch':/greatest|spiderman/,'Ankle_Circles':/kółka stawem/,'Arm_Circles':/kółka ramionami/,
  'One-Legged_Cable_Kickback':/kickback/,'Linear_Acceleration_Wall_Drill':null,'Flutter_Kicks':/nożyce/,'Frog_Hops':/żabk/,
  'Superman':/superman/,'Barbell_Squat':/sztang|low bar|piętami na podwyższeniu/,'Glute_Kickback':/kickback|donkey/,'Thigh_Abductor':/maszyn/,
  'Barbell_Hip_Thrust':/wypychanie bioder|hip thrust/,'Hamstring_Stretch':/skłon|dwugłow/,'Goblet_Squat':/goblet/,'Front_Incline_Dumbbell_Raise':/unoszenie/,
  'Kettlebell_Thruster':/thruster|wyciskanie z przysiadu/,'Isometric_Wipers':null,'Cross_Body_Hammer_Curl':/uginanie/,'Lying_Dumbbell_Tricep_Extension':/hantl/,
  'Overhead_Slam':/znad głowy|o podłogę|slam/,'Russian_Twist':/rosyjski|rotacja tułowia/,'Shoulder_Press_-_With_Bands':/wyciskanie/,'Hack_Squat':/hack/,
  'Cable_Rear_Delt_Fly':/wyciąg/,'90_90_Hamstring':/90/,'Kettlebell_One-Legged_Deadlift':/jednonóż/,'Barbell_Ab_Rollout':/kółkiem/,
  'Plank':/^deska/,'Medicine_Ball_Chest_Pass':/z klatki|o ścianę|do partnera/,'Kettlebell_Pistol_Squat':/pistol/
};
/* Własne, proste grafiki pozycji (rysowane dla Progress Live). */
const OWN={'hollow hold':'assets/guide/start/hollow-hold.svg'};
function libName(ex){
  const n=typeof ex==='string'?ex:(ex&&ex.name)||'';
  const l=typeof libExerciseByName==='function'?libExerciseByName(n):null;
  return norm((l&&l.name)||n);
}
function exPhotoFits(url,ex){
  const m=/free-exercise-db\/main\/exercises\/([^/]+)\//.exec(String(url||''));if(!m)return true;
  const id=decodeURIComponent(m[1]);if(!Object.prototype.hasOwnProperty.call(PHOTO_ONLY,id))return true;
  return !!PHOTO_ONLY[id]&&PHOTO_ONLY[id].test(libName(ex));
}
window.exPhotoFits=exPhotoFits;
function wrap(fn){
  const orig=window[fn];if(typeof orig!=='function'||orig._alias)return;
  const w=function(ex){
    const own=orig.apply(this,arguments);if(own&&exPhotoFits(own,ex))return own;
    if(fn==='exThumbUrl'){const o=OWN[libName(ex)];if(o)return o;}
    const lib=exMediaAlias(typeof ex==='string'?ex:ex&&ex.name);
    // Zachowaj istniejący materiał pod aliasem; nowa fotografia wymaga dokładnej nazwy wariantu.
    const alt=lib?orig.call(this,lib,fn==='exThumbUrl'?{legacyPhoto:true}:undefined):'';
    return alt&&exPhotoFits(alt,lib)?alt:'';
  };
  w._alias=true;window[fn]=w;
}
wrap('exGifUrl');wrap('exThumbUrl');
window.exMediaAlias=exMediaAlias;
// Sprzęt musi pasować do całej nazwy. Nie usuwaj dowolnych dopisków w nawiasach.
window.exMediaExactAlias=name=>IDX.get(norm(name))||'';
})();
