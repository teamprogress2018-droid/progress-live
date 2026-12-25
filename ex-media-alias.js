/* Progress Live — obraz i film ćwiczenia, gdy plan używa innej nazwy niż biblioteka
 * (np. „Prostowanie ramion na wyciągu (linka, uchwyt V)” = „Prostowanie tricepsa wyciąg”).
 * Działa TYLKO dla miniatury i filmu i dopiero, gdy ćwiczenie nie ma własnego materiału — progresja, historia
 * i dopasowanie do biblioteki (libExerciseByName) zostają bez zmian. Na liście są wyłącznie te same ruchy na tym samym sprzęcie. */
(function(){
'use strict';
const MAP={
  'Prostowanie tricepsa wyciąg':['Prostowanie ramion na wyciągu','Prostowanie ramion na wyciągu górnym','Prostowanie ramion wyciąg','Prostowanie przedramion na wyciągu','Prostowanie przedramion na wyciągu górnym'],
  'Wyprosty nóg maszyna':['Prostowanie nóg na maszynie','Prostowanie nóg maszyna','Prostowanie nóg siedząc','Prostowanie nóg na maszynie siedząc','Prostowanie nóg w siadzie na maszynie'],
  'Wyciskanie nogami':['Wyciskanie na suwnicy','Wyciskanie nogami na suwnicy','Wypychanie nóg na suwnicy','Wypychanie na suwnicy','Wyciskanie nóg na suwnicy'],
  'Przysiad hack maszyna':['Hack przysiad','Hack squat','Przysiad hack','Przysiad na suwnicy hack','Przysiad na hack maszynie'],
  'Ściąganie drążka wyciąg':['Ściąganie drążka do klatki','Ściąganie drążka do klatki piersiowej'],
  'Wiosłowanie wyciągiem siedząc':['Przyciąganie uchwytu do brzucha na wyciągu dolnym','Przyciąganie wyciągu dolnego do brzucha','Przyciąganie wyciągu dolnego siedząc','Przyciąganie drążka do brzucha na wyciągu dolnym'],
  'Unoszenie wyciągiem bokiem':['Wznosy bokiem na wyciągu','Wznosy ramion bokiem na wyciągu','Unoszenie ramion bokiem na wyciągu'],
  'Unoszenie bokiem':['Wznosy hantli bokiem','Wznosy bokiem z hantlami','Wznosy hantlami bokiem','Wznosy bokiem hantlami','Wznosy ramion bokiem z hantlami'],
  'Abdukcja biodra maszyna':['Odwodzenie nóg na maszynie','Odwodzenie bioder na maszynie','Odwodzenie biodra na maszynie','Odwodzenie ud na maszynie'],
  'Przywodzenie biodra maszyna':['Przywodzenie nóg na maszynie','Przywodzenie bioder na maszynie','Przywodzenie biodra na maszynie','Przywodzenie ud na maszynie'],
  'Ściąganie do twarzy (face pull)':['Przyciąganie liny do twarzy','Przyciąganie linki do twarzy'],
  'Wypychanie bioder na maszynie':['Hip thrust na maszynie'],
  'Brzuszki na wyciągu':['Spięcia brzucha na wyciągu','Allahy','Allachy'],
  'Rozpiętki na wyciągu':['Rozpiętki na bramie'],
  'Martwy ciąg klasyczny':['Martwy ciąg','Martwy ciąg ze sztangą'],
  'Wyciskanie żołnierskie OHP':['OHP ze sztangą','OHP']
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
  return IDX.get(norm(k.replace(/\s*\([^)]*\)/g,' ')))||'';
}
function wrap(fn){
  const orig=window[fn];if(typeof orig!=='function'||orig._alias)return;
  const w=function(ex){
    const own=orig.apply(this,arguments);if(own)return own;
    const lib=exMediaAlias(typeof ex==='string'?ex:ex&&ex.name);
    return lib?orig.call(this,lib):own;
  };
  w._alias=true;window[fn]=w;
}
wrap('exGifUrl');wrap('exThumbUrl');
window.exMediaAlias=exMediaAlias;
})();
