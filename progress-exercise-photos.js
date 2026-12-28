/* Progress Live: 92 zatwierdzone ilustracje ćwiczeń. Dokładne nazwy, bez dopasowania podobnych wariantów. */
(function(root){'use strict';
const rows=[{"name":"Abdukcja biodra maszyna","id":"seated-hip-abduction","type":"movement","thumb":"assets/guide/progress-photos/seated-hip-abduction-thumb.webp","pair":"assets/guide/progress-photos/seated-hip-abduction-pair.webp"},{"name":"Biodra 90/90","id":"hip-90-90-static","type":"static_hold","thumb":"assets/guide/progress-photos/hip-90-90-static-thumb.webp","pair":"assets/guide/progress-photos/hip-90-90-static-pair.webp"},{"name":"Bird dog","id":"bird-dog","type":"movement","thumb":"assets/guide/progress-photos/bird-dog-thumb.webp","pair":"assets/guide/progress-photos/bird-dog-pair.webp"},{"name":"Brzuszki klasyczne","id":"basic-crunch","type":"movement","thumb":"assets/guide/progress-photos/basic-crunch-thumb.webp","pair":"assets/guide/progress-photos/basic-crunch-pair.webp"},{"name":"Brzuszki na wyciągu","id":"kneeling-cable-crunch","type":"movement","thumb":"assets/guide/progress-photos/kneeling-cable-crunch-thumb.webp","pair":"assets/guide/progress-photos/kneeling-cable-crunch-pair.webp"},{"name":"Brzuszki odwrotne","id":"reverse-crunch","type":"movement","thumb":"assets/guide/progress-photos/reverse-crunch-thumb.webp","pair":"assets/guide/progress-photos/reverse-crunch-pair.webp"},{"name":"Butterfly (peck deck)","id":"pec-deck-forearm-pad","type":"movement","thumb":"assets/guide/progress-photos/pec-deck-forearm-pad-thumb.webp","pair":"assets/guide/progress-photos/pec-deck-forearm-pad-pair.webp"},{"name":"Cat-cow (kot-krowa)","id":"cat-cow","type":"movement","thumb":"assets/guide/progress-photos/cat-cow-thumb.webp","pair":"assets/guide/progress-photos/cat-cow-pair.webp"},{"name":"Deska","id":"forearm-plank","type":"static_hold","thumb":"assets/guide/progress-photos/forearm-plank-thumb.webp","pair":"assets/guide/progress-photos/forearm-plank-pair.webp"},{"name":"Deska boczna","id":"side-plank","type":"static_hold","thumb":"assets/guide/progress-photos/side-plank-thumb.webp","pair":"assets/guide/progress-photos/side-plank-pair.webp"},{"name":"Deska z unoszeniem ramienia","id":"plank-shoulder-tap","type":"movement","thumb":"assets/guide/progress-photos/plank-shoulder-tap-thumb.webp","pair":"assets/guide/progress-photos/plank-shoulder-tap-pair.webp"},{"name":"Kickback pośladki","id":"standing-cable-glute-kickback","type":"movement","thumb":"assets/guide/progress-photos/standing-cable-glute-kickback-thumb.webp","pair":"assets/guide/progress-photos/standing-cable-glute-kickback-pair.webp"},{"name":"Kickback triceps","id":"db-triceps-kickback","type":"movement","thumb":"assets/guide/progress-photos/db-triceps-kickback-thumb.webp","pair":"assets/guide/progress-photos/db-triceps-kickback-pair.webp"},{"name":"Martwy ciąg RDL","id":"romanian-deadlift","type":"movement","thumb":"assets/guide/progress-photos/romanian-deadlift-thumb.webp","pair":"assets/guide/progress-photos/romanian-deadlift-pair.webp"},{"name":"Martwy ciąg kettlebell","id":"kettlebell-deadlift","type":"movement","thumb":"assets/guide/progress-photos/kettlebell-deadlift-thumb.webp","pair":"assets/guide/progress-photos/kettlebell-deadlift-pair.webp"},{"name":"Martwy ciąg sumo","id":"barbell-sumo-deadlift","type":"movement","thumb":"assets/guide/progress-photos/barbell-sumo-deadlift-thumb.webp","pair":"assets/guide/progress-photos/barbell-sumo-deadlift-pair.webp"},{"name":"Martwy robak","id":"dead-bug","type":"movement","thumb":"assets/guide/progress-photos/dead-bug-thumb.webp","pair":"assets/guide/progress-photos/dead-bug-pair.webp"},{"name":"Monster walk (chód)","id":"lateral-miniband-walk","type":"cycle_positions","thumb":"assets/guide/progress-photos/lateral-miniband-walk-thumb.webp","pair":"assets/guide/progress-photos/lateral-miniband-walk-pair.webp"},{"name":"Mostek biodrowy","id":"glute-bridge-bodyweight","type":"movement","thumb":"assets/guide/progress-photos/glute-bridge-bodyweight-thumb.webp","pair":"assets/guide/progress-photos/glute-bridge-bodyweight-pair.webp"},{"name":"Muszla (clamshell)","id":"bodyweight-clamshell","type":"movement","thumb":"assets/guide/progress-photos/bodyweight-clamshell-thumb.webp","pair":"assets/guide/progress-photos/bodyweight-clamshell-pair.webp"},{"name":"Odwodzenie biodra leżąc","id":"side-lying-hip-abduction","type":"movement","thumb":"assets/guide/progress-photos/side-lying-hip-abduction-thumb.webp","pair":"assets/guide/progress-photos/side-lying-hip-abduction-pair.webp"},{"name":"Odwodzenie biodra na wyciągu","id":"standing-cable-hip-abduction","type":"movement","thumb":"assets/guide/progress-photos/standing-cable-hip-abduction-thumb.webp","pair":"assets/guide/progress-photos/standing-cable-hip-abduction-pair.webp"},{"name":"Odwrotne rozpiętki maszyna","id":"rear-delt-machine","type":"movement","thumb":"assets/guide/progress-photos/rear-delt-machine-thumb.webp","pair":"assets/guide/progress-photos/rear-delt-machine-pair.webp"},{"name":"Odwrotne rozpiętki na wyciągu","id":"reverse-cable-fly","type":"movement","thumb":"assets/guide/progress-photos/reverse-cable-fly-thumb.webp","pair":"assets/guide/progress-photos/reverse-cable-fly-pair.webp"},{"name":"Open book","id":"open-book-supported-head","type":"movement","thumb":"assets/guide/progress-photos/open-book-supported-head-thumb.webp","pair":"assets/guide/progress-photos/open-book-supported-head-pair.webp"},{"name":"Podciąganie z gumą","id":"band-assisted-pullup","type":"movement","thumb":"assets/guide/progress-photos/band-assisted-pullup-thumb.webp","pair":"assets/guide/progress-photos/band-assisted-pullup-pair.webp"},{"name":"Pompki","id":"floor-pushups","type":"movement","thumb":"assets/guide/progress-photos/floor-pushups-thumb.webp","pair":"assets/guide/progress-photos/floor-pushups-pair.webp"},{"name":"Pompki z dłońmi na podwyższeniu","id":"incline-pushup-fixed-support","type":"movement","thumb":"assets/guide/progress-photos/incline-pushup-fixed-support-thumb.webp","pair":"assets/guide/progress-photos/incline-pushup-fixed-support-pair.webp"},{"name":"Prostowanie jednorącz wyciąg","id":"one-arm-cable-pushdown","type":"movement","thumb":"assets/guide/progress-photos/one-arm-cable-pushdown-thumb.webp","pair":"assets/guide/progress-photos/one-arm-cable-pushdown-pair.webp"},{"name":"Prostowanie linką","id":"rope-pushdown","type":"movement","thumb":"assets/guide/progress-photos/rope-pushdown-thumb.webp","pair":"assets/guide/progress-photos/rope-pushdown-pair.webp"},{"name":"Prostowanie tricepsa wyciąg","id":"straight-bar-pushdown","type":"movement","thumb":"assets/guide/progress-photos/straight-bar-pushdown-thumb.webp","pair":"assets/guide/progress-photos/straight-bar-pushdown-pair.webp"},{"name":"Prostowanie za głowę (skull crusher)","id":"ez-skull-crusher","type":"movement","thumb":"assets/guide/progress-photos/ez-skull-crusher-thumb.webp","pair":"assets/guide/progress-photos/ez-skull-crusher-pair.webp"},{"name":"Prostowanie za głowę hantlem","id":"overhead-db-triceps","type":"movement","thumb":"assets/guide/progress-photos/overhead-db-triceps-thumb.webp","pair":"assets/guide/progress-photos/overhead-db-triceps-pair.webp"},{"name":"Przysiad Goblet","id":"goblet-squat","type":"movement","thumb":"assets/guide/progress-photos/goblet-squat-thumb.webp","pair":"assets/guide/progress-photos/goblet-squat-pair.webp"},{"name":"Przysiad bułgarski","id":"bulgarian-split-squat","type":"movement","thumb":"assets/guide/progress-photos/bulgarian-split-squat-thumb.webp","pair":"assets/guide/progress-photos/bulgarian-split-squat-pair.webp"},{"name":"Przysiad hack maszyna","id":"hack-squat-sled","type":"movement","thumb":"assets/guide/progress-photos/hack-squat-sled-thumb.webp","pair":"assets/guide/progress-photos/hack-squat-sled-pair.webp"},{"name":"Przysiad w bramie Smith","id":"smith-machine-squat","type":"movement","thumb":"assets/guide/progress-photos/smith-machine-squat-thumb.webp","pair":"assets/guide/progress-photos/smith-machine-squat-pair.webp"},{"name":"Przysiad ze sztangą","id":"barbell-back-squat","type":"movement","thumb":"assets/guide/progress-photos/barbell-back-squat-thumb.webp","pair":"assets/guide/progress-photos/barbell-back-squat-pair.webp"},{"name":"Przywodzenie biodra maszyna","id":"seated-hip-adduction","type":"movement","thumb":"assets/guide/progress-photos/seated-hip-adduction-thumb.webp","pair":"assets/guide/progress-photos/seated-hip-adduction-pair.webp"},{"name":"Pull-through wyciąg","id":"cable-pull-through-rope","type":"movement","thumb":"assets/guide/progress-photos/cable-pull-through-rope-thumb.webp","pair":"assets/guide/progress-photos/cable-pull-through-rope-pair.webp"},{"name":"RDL jednonóż","id":"single-leg-rdl-two-dumbbells","type":"movement","thumb":"assets/guide/progress-photos/single-leg-rdl-two-dumbbells-thumb.webp","pair":"assets/guide/progress-photos/single-leg-rdl-two-dumbbells-pair.webp"},{"name":"Rotacja zewnętrzna na wyciągu","id":"cable-external-rotation","type":"movement","thumb":"assets/guide/progress-photos/cable-external-rotation-thumb.webp","pair":"assets/guide/progress-photos/cable-external-rotation-pair.webp"},{"name":"Rower stacjonarny","id":"upright-exercise-bike","type":"equipment_views","thumb":"assets/guide/progress-photos/upright-exercise-bike-thumb.webp","pair":"assets/guide/progress-photos/upright-exercise-bike-pair.webp"},{"name":"Rozciąganie taśmy","id":"band-pull-apart","type":"movement","thumb":"assets/guide/progress-photos/band-pull-apart-thumb.webp","pair":"assets/guide/progress-photos/band-pull-apart-pair.webp"},{"name":"Rozpiętki hantlami","id":"flat-dumbbell-fly","type":"movement","thumb":"assets/guide/progress-photos/flat-dumbbell-fly-thumb.webp","pair":"assets/guide/progress-photos/flat-dumbbell-fly-pair.webp"},{"name":"Rozpiętki na wyciągu w poziomie","id":"standing-horizontal-cable-fly","type":"movement","thumb":"assets/guide/progress-photos/standing-horizontal-cable-fly-thumb.webp","pair":"assets/guide/progress-photos/standing-horizontal-cable-fly-pair.webp"},{"name":"Spacer farmera","id":"farmers-walk-dumbbells","type":"movement","thumb":"assets/guide/progress-photos/farmers-walk-dumbbells-thumb.webp","pair":"assets/guide/progress-photos/farmers-walk-dumbbells-pair.webp"},{"name":"Swing kettlebell","id":"russian-kettlebell-swing","type":"movement","thumb":"assets/guide/progress-photos/russian-kettlebell-swing-thumb.webp","pair":"assets/guide/progress-photos/russian-kettlebell-swing-pair.webp"},{"name":"Uginanie Bayesian","id":"bayesian-curl","type":"movement","thumb":"assets/guide/progress-photos/bayesian-curl-thumb.webp","pair":"assets/guide/progress-photos/bayesian-curl-pair.webp"},{"name":"Uginanie biceps sztangą","id":"barbell-biceps-curl","type":"movement","thumb":"assets/guide/progress-photos/barbell-biceps-curl-thumb.webp","pair":"assets/guide/progress-photos/barbell-biceps-curl-pair.webp"},{"name":"Uginanie hantlami naprzemiennie","id":"alternating-db-curl","type":"movement","thumb":"assets/guide/progress-photos/alternating-db-curl-thumb.webp","pair":"assets/guide/progress-photos/alternating-db-curl-pair.webp"},{"name":"Uginanie młotkowe","id":"hammer-curl","type":"movement","thumb":"assets/guide/progress-photos/hammer-curl-thumb.webp","pair":"assets/guide/progress-photos/hammer-curl-pair.webp"},{"name":"Uginanie młotkowe na wyciągu","id":"rope-hammer-curl","type":"movement","thumb":"assets/guide/progress-photos/rope-hammer-curl-thumb.webp","pair":"assets/guide/progress-photos/rope-hammer-curl-pair.webp"},{"name":"Uginanie na modlitewniku","id":"ez-preacher-curl","type":"movement","thumb":"assets/guide/progress-photos/ez-preacher-curl-thumb.webp","pair":"assets/guide/progress-photos/ez-preacher-curl-pair.webp"},{"name":"Uginanie na skosie","id":"incline-db-curl","type":"movement","thumb":"assets/guide/progress-photos/incline-db-curl-thumb.webp","pair":"assets/guide/progress-photos/incline-db-curl-pair.webp"},{"name":"Unoszenie bokiem","id":"lateral-raise","type":"movement","thumb":"assets/guide/progress-photos/lateral-raise-thumb.webp","pair":"assets/guide/progress-photos/lateral-raise-pair.webp"},{"name":"Unoszenie bokiem na wyciągu jednorącz","id":"single-arm-cable-lateral-raise","type":"movement","thumb":"assets/guide/progress-photos/single-arm-cable-lateral-raise-thumb.webp","pair":"assets/guide/progress-photos/single-arm-cable-lateral-raise-pair.webp"},{"name":"Unoszenie bokiem w opadzie","id":"bent-over-rear-delt-raise","type":"movement","thumb":"assets/guide/progress-photos/bent-over-rear-delt-raise-thumb.webp","pair":"assets/guide/progress-photos/bent-over-rear-delt-raise-pair.webp"},{"name":"Unoszenie przodem","id":"db-front-raise","type":"movement","thumb":"assets/guide/progress-photos/db-front-raise-thumb.webp","pair":"assets/guide/progress-photos/db-front-raise-pair.webp"},{"name":"Unoszenie talerza przodem","id":"plate-front-raise","type":"movement","thumb":"assets/guide/progress-photos/plate-front-raise-thumb.webp","pair":"assets/guide/progress-photos/plate-front-raise-pair.webp"},{"name":"Wejścia na skrzynię","id":"step-up-dumbbells","type":"movement","thumb":"assets/guide/progress-photos/step-up-dumbbells-thumb.webp","pair":"assets/guide/progress-photos/step-up-dumbbells-pair.webp"},{"name":"Wiosłowanie hantlem","id":"one-arm-dumbbell-row","type":"movement","thumb":"assets/guide/progress-photos/one-arm-dumbbell-row-thumb.webp","pair":"assets/guide/progress-photos/one-arm-dumbbell-row-pair.webp"},{"name":"Wiosłowanie odwrócone","id":"inverted-row-fixed-bar","type":"movement","thumb":"assets/guide/progress-photos/inverted-row-fixed-bar-thumb.webp","pair":"assets/guide/progress-photos/inverted-row-fixed-bar-pair.webp"},{"name":"Wiosłowanie sztangą","id":"bent-over-barbell-row","type":"movement","thumb":"assets/guide/progress-photos/bent-over-barbell-row-thumb.webp","pair":"assets/guide/progress-photos/bent-over-barbell-row-pair.webp"},{"name":"Wiosłowanie wyciągiem jednorącz","id":"single-arm-cable-row","type":"movement","thumb":"assets/guide/progress-photos/single-arm-cable-row-thumb.webp","pair":"assets/guide/progress-photos/single-arm-cable-row-pair.webp"},{"name":"Wiosłowanie wyciągiem siedząc","id":"seated-cable-row","type":"movement","thumb":"assets/guide/progress-photos/seated-cable-row-thumb.webp","pair":"assets/guide/progress-photos/seated-cable-row-pair.webp"},{"name":"Wiosłowanie z oparciem klatki","id":"chest-supported-db-row","type":"movement","thumb":"assets/guide/progress-photos/chest-supported-db-row-thumb.webp","pair":"assets/guide/progress-photos/chest-supported-db-row-pair.webp"},{"name":"Wioślarz","id":"rowing-ergometer","type":"cycle","thumb":"assets/guide/progress-photos/rowing-ergometer-thumb.webp","pair":"assets/guide/progress-photos/rowing-ergometer-pair.webp"},{"name":"Woodchop wyciąg","id":"high-to-low-woodchop","type":"movement","thumb":"assets/guide/progress-photos/high-to-low-woodchop-thumb.webp","pair":"assets/guide/progress-photos/high-to-low-woodchop-pair.webp"},{"name":"World’s greatest stretch","id":"worlds-greatest-stretch-kneeling","type":"movement","thumb":"assets/guide/progress-photos/worlds-greatest-stretch-kneeling-thumb.webp","pair":"assets/guide/progress-photos/worlds-greatest-stretch-kneeling-pair.webp"},{"name":"Wspięcia na palce siedząc","id":"seated-calf-raise-machine","type":"movement","thumb":"assets/guide/progress-photos/seated-calf-raise-machine-thumb.webp","pair":"assets/guide/progress-photos/seated-calf-raise-machine-pair.webp"},{"name":"Wyciskanie Arnolda","id":"arnold-press","type":"movement","thumb":"assets/guide/progress-photos/arnold-press-thumb.webp","pair":"assets/guide/progress-photos/arnold-press-pair.webp"},{"name":"Wyciskanie Pallofa","id":"pallof-press","type":"movement","thumb":"assets/guide/progress-photos/pallof-press-thumb.webp","pair":"assets/guide/progress-photos/pallof-press-pair.webp"},{"name":"Wyciskanie barków maszyna","id":"shoulder-press-machine","type":"movement","thumb":"assets/guide/progress-photos/shoulder-press-machine-thumb.webp","pair":"assets/guide/progress-photos/shoulder-press-machine-pair.webp"},{"name":"Wyciskanie hantli leżąc","id":"dumbbell-bench-press","type":"movement","thumb":"assets/guide/progress-photos/dumbbell-bench-press-thumb.webp","pair":"assets/guide/progress-photos/dumbbell-bench-press-pair.webp"},{"name":"Wyciskanie hantli na ławce skośnej","id":"incline-dumbbell-press","type":"movement","thumb":"assets/guide/progress-photos/incline-dumbbell-press-thumb.webp","pair":"assets/guide/progress-photos/incline-dumbbell-press-pair.webp"},{"name":"Wyciskanie hantli siedząc","id":"seated-dumbbell-press","type":"movement","thumb":"assets/guide/progress-photos/seated-dumbbell-press-thumb.webp","pair":"assets/guide/progress-photos/seated-dumbbell-press-pair.webp"},{"name":"Wyciskanie na maszynie","id":"seated-machine-chest-press","type":"movement","thumb":"assets/guide/progress-photos/seated-machine-chest-press-thumb.webp","pair":"assets/guide/progress-photos/seated-machine-chest-press-pair.webp"},{"name":"Wyciskanie na maszynie skos+","id":"incline-machine-chest-press","type":"movement","thumb":"assets/guide/progress-photos/incline-machine-chest-press-thumb.webp","pair":"assets/guide/progress-photos/incline-machine-chest-press-pair.webp"},{"name":"Wyciskanie nogami","id":"leg-press-45","type":"movement","thumb":"assets/guide/progress-photos/leg-press-45-thumb.webp","pair":"assets/guide/progress-photos/leg-press-45-pair.webp"},{"name":"Wyciskanie sztangi leżąc","id":"barbell-bench-press","type":"movement","thumb":"assets/guide/progress-photos/barbell-bench-press-thumb.webp","pair":"assets/guide/progress-photos/barbell-bench-press-pair.webp"},{"name":"Wyciskanie żołnierskie OHP","id":"barbell-overhead-press","type":"movement","thumb":"assets/guide/progress-photos/barbell-overhead-press-thumb.webp","pair":"assets/guide/progress-photos/barbell-overhead-press-pair.webp"},{"name":"Wykrok wsteczny","id":"reverse-lunge-dumbbell","type":"movement","thumb":"assets/guide/progress-photos/reverse-lunge-dumbbell-thumb.webp","pair":"assets/guide/progress-photos/reverse-lunge-dumbbell-pair.webp"},{"name":"Wyprosty nóg maszyna","id":"seated-leg-extension","type":"movement","thumb":"assets/guide/progress-photos/seated-leg-extension-thumb.webp","pair":"assets/guide/progress-photos/seated-leg-extension-pair.webp"},{"name":"Wypychanie bioder (hip thrust)","id":"barbell-hip-thrust","type":"movement","thumb":"assets/guide/progress-photos/barbell-hip-thrust-thumb.webp","pair":"assets/guide/progress-photos/barbell-hip-thrust-pair.webp"},{"name":"Wypychanie bioder B-stance","id":"barbell-b-stance-hip-thrust","type":"movement","thumb":"assets/guide/progress-photos/barbell-b-stance-hip-thrust-thumb.webp","pair":"assets/guide/progress-photos/barbell-b-stance-hip-thrust-pair.webp"},{"name":"Wypychanie bioder jednonóż","id":"single-leg-bodyweight-hip-thrust","type":"movement","thumb":"assets/guide/progress-photos/single-leg-bodyweight-hip-thrust-thumb.webp","pair":"assets/guide/progress-photos/single-leg-bodyweight-hip-thrust-pair.webp"},{"name":"Wypychanie bioder na maszynie","id":"belt-machine-hip-thrust","type":"movement","thumb":"assets/guide/progress-photos/belt-machine-hip-thrust-thumb.webp","pair":"assets/guide/progress-photos/belt-machine-hip-thrust-pair.webp"},{"name":"Ściąganie do twarzy (face pull)","id":"face-pull-rope","type":"movement","thumb":"assets/guide/progress-photos/face-pull-rope-thumb.webp","pair":"assets/guide/progress-photos/face-pull-rope-pair.webp"},{"name":"Ściąganie drążka wyciąg","id":"lat-pulldown","type":"movement","thumb":"assets/guide/progress-photos/lat-pulldown-thumb.webp","pair":"assets/guide/progress-photos/lat-pulldown-pair.webp"},{"name":"Ściąganie drążka wąskim chwytem","id":"close-grip-pulldown","type":"movement","thumb":"assets/guide/progress-photos/close-grip-pulldown-thumb.webp","pair":"assets/guide/progress-photos/close-grip-pulldown-pair.webp"},{"name":"Ściąganie prostymi rękami","id":"straight-arm-pulldown","type":"movement","thumb":"assets/guide/progress-photos/straight-arm-pulldown-thumb.webp","pair":"assets/guide/progress-photos/straight-arm-pulldown-pair.webp"}];
const norm=name=>String(name||'').trim().toLocaleLowerCase('pl-PL').replace(/\s+/g,' ');
const exact=new Map(rows.map(row=>[norm(row.name),Object.freeze(row)]));

// Additional exercise photo candidates, exact equipment-checked names only.
const additionalRows=[{"name":"Krzyżowanie wyciągów góra–dół","id":"crossover-high-to-low","type":"movement","eq":"Wyciąg","canonical":true,"aliases":["Cable crossover góra–dół"],"thumb":"assets/guide/progress-photos-20261228/crossover-high-to-low-thumb.webp","pair":"assets/guide/progress-photos-20261228/crossover-high-to-low-pair.webp"},{"name":"Wyciskanie z wybiciem","id":"barbell-push-press","type":"movement","eq":"Sztanga","canonical":true,"aliases":["Push press"],"thumb":"assets/guide/progress-photos-20261228/barbell-push-press-thumb.webp","pair":"assets/guide/progress-photos-20261228/barbell-push-press-pair.webp"},{"name":"Podciąganie szerokim chwytem","id":"wide-pronated-pullup","type":"movement","eq":"Własna masa","canonical":true,"aliases":["Podciąganie szerokim nachwytem"],"thumb":"assets/guide/progress-photos-20261228/wide-pronated-pullup-thumb.webp","pair":"assets/guide/progress-photos-20261228/wide-pronated-pullup-pair.webp"},{"name":"Podciąganie podchwytem","id":"supinated-chinup-v3","type":"movement","eq":"Własna masa","canonical":true,"aliases":["Chin-up"],"thumb":"assets/guide/progress-photos-20261228/supinated-chinup-v3-thumb.webp","pair":"assets/guide/progress-photos-20261228/supinated-chinup-v3-pair.webp"},{"name":"Unoszenie barków hantlami","id":"dumbbell-shrug","type":"movement","eq":"Hantle","canonical":true,"aliases":["Szrugsy z hantlami","Szrugsy hantlami"],"thumb":"assets/guide/progress-photos-20261228/dumbbell-shrug-thumb.webp","pair":"assets/guide/progress-photos-20261228/dumbbell-shrug-pair.webp"},{"name":"Unoszenie barków sztangą","id":"barbell-shrug","type":"movement","eq":"Sztanga","canonical":true,"aliases":["Szrugsy ze sztangą","Szrugsy sztangą"],"thumb":"assets/guide/progress-photos-20261228/barbell-shrug-thumb.webp","pair":"assets/guide/progress-photos-20261228/barbell-shrug-pair.webp"},{"name":"Prostowanie tułowia","id":"roman-chair-extension","type":"movement","eq":"Własna masa","canonical":true,"aliases":["Wyprost tułowia na ławce rzymskiej"],"thumb":"assets/guide/progress-photos-20261228/roman-chair-extension-thumb.webp","pair":"assets/guide/progress-photos-20261228/roman-chair-extension-pair.webp"},{"name":"Wiosłowanie T-bar z podparciem klatki","id":"tbar-row-chest-supported","type":"movement","eq":"Maszyna","canonical":false,"aliases":["Wiosłowanie T-bar z podparciem klatki"],"thumb":"assets/guide/progress-photos-20261228/tbar-row-chest-supported-thumb.webp","pair":"assets/guide/progress-photos-20261228/tbar-row-chest-supported-pair.webp"},{"name":"Wiosłowanie landmine jednorącz","id":"landmine-single-arm-row","type":"movement","eq":"Sztanga","canonical":true,"aliases":[],"thumb":"assets/guide/progress-photos-20261228/landmine-single-arm-row-thumb.webp","pair":"assets/guide/progress-photos-20261228/landmine-single-arm-row-pair.webp"},{"name":"Wiosłowanie na wyciągu siedząc szerokim nachwytem","id":"seated-wide-pronated-cable-row","type":"movement","eq":"Wyciąg","canonical":false,"aliases":["Wiosłowanie na wyciągu siedząc szerokim nachwytem"],"thumb":"assets/guide/progress-photos-20261228/seated-wide-pronated-cable-row-thumb.webp","pair":"assets/guide/progress-photos-20261228/seated-wide-pronated-cable-row-pair.webp"},{"name":"Ściąganie drążka podchwytem","id":"underhand-lat-pulldown","type":"movement","eq":"Wyciąg","canonical":true,"aliases":[],"thumb":"assets/guide/progress-photos-20261228/underhand-lat-pulldown-thumb.webp","pair":"assets/guide/progress-photos-20261228/underhand-lat-pulldown-pair.webp"},{"name":"Podciąganie wspomagane na maszynie","id":"machine-assisted-pullup","type":"movement","eq":"Maszyna","canonical":false,"aliases":["Podciąganie wspomagane na maszynie"],"thumb":"assets/guide/progress-photos-20261228/machine-assisted-pullup-thumb.webp","pair":"assets/guide/progress-photos-20261228/machine-assisted-pullup-pair.webp"},{"name":"Wiosłowanie Yatesa","id":"yates-row","type":"movement","eq":"Sztanga","canonical":true,"aliases":[],"thumb":"assets/guide/progress-photos-20261228/yates-row-thumb.webp","pair":"assets/guide/progress-photos-20261228/yates-row-pair.webp"},{"name":"Wiosłowanie sztangą szerokim nachwytem","id":"wide-barbell-row","type":"movement","eq":"Sztanga","canonical":false,"aliases":["Wiosłowanie sztangą szerokim nachwytem"],"thumb":"assets/guide/progress-photos-20261228/wide-barbell-row-thumb.webp","pair":"assets/guide/progress-photos-20261228/wide-barbell-row-pair.webp"},{"name":"Wiosłowanie TRX","id":"trx-row","type":"movement","eq":"Taśmy","canonical":true,"aliases":[],"thumb":"assets/guide/progress-photos-20261228/trx-row-thumb.webp","pair":"assets/guide/progress-photos-20261228/trx-row-pair.webp"},{"name":"Ściąganie drążka jednorącz","id":"single-arm-lat-pulldown","type":"movement","eq":"Wyciąg","canonical":true,"aliases":[],"thumb":"assets/guide/progress-photos-20261228/single-arm-lat-pulldown-thumb.webp","pair":"assets/guide/progress-photos-20261228/single-arm-lat-pulldown-pair.webp"},{"name":"Wiosłowanie T-bar","id":"unsupported-tbar-landmine-row","type":"movement","eq":"Sztanga","canonical":true,"aliases":[],"thumb":"assets/guide/progress-photos-20261228/unsupported-tbar-landmine-row-thumb.webp","pair":"assets/guide/progress-photos-20261228/unsupported-tbar-landmine-row-pair.webp"},{"name":"Wiosłowanie stojąc na wyciągu","id":"standing-bilateral-cable-row","type":"movement","eq":"Wyciąg","canonical":false,"aliases":["Wiosłowanie stojąc na wyciągu"],"thumb":"assets/guide/progress-photos-20261228/standing-bilateral-cable-row-thumb.webp","pair":"assets/guide/progress-photos-20261228/standing-bilateral-cable-row-pair.webp"},{"name":"Wiosłowanie w klęku jednorącz na wyciągu","id":"half-kneeling-one-arm-cable-row","type":"movement","eq":"Wyciąg","canonical":false,"aliases":["Wiosłowanie w klęku jednorącz na wyciągu"],"thumb":"assets/guide/progress-photos-20261228/half-kneeling-one-arm-cable-row-thumb.webp","pair":"assets/guide/progress-photos-20261228/half-kneeling-one-arm-cable-row-pair.webp"},{"name":"Wiosłowanie z taśmą siedząc","id":"seated-resistance-band-row","type":"movement","eq":"Taśmy","canonical":true,"aliases":["Wiosłowanie z gumą siedząc"],"thumb":"assets/guide/progress-photos-20261228/seated-resistance-band-row-thumb.webp","pair":"assets/guide/progress-photos-20261228/seated-resistance-band-row-pair.webp"},{"name":"Ściąganie taśmy klęcząc","id":"tall-kneeling-band-lat-pulldown","type":"movement","eq":"Taśmy","canonical":true,"aliases":[],"thumb":"assets/guide/progress-photos-20261228/tall-kneeling-band-lat-pulldown-thumb.webp","pair":"assets/guide/progress-photos-20261228/tall-kneeling-band-lat-pulldown-pair.webp"},{"name":"Ściąganie liny wyciągu prostymi rękami","id":"straight-arm-rope-pulldown","type":"movement","eq":"Wyciąg","canonical":false,"aliases":["Ściąganie liny wyciągu prostymi rękami"],"thumb":"assets/guide/progress-photos-20261228/straight-arm-rope-pulldown-thumb.webp","pair":"assets/guide/progress-photos-20261228/straight-arm-rope-pulldown-pair.webp"},{"name":"Wiosłowanie sztangą w opadzie na suwnicy Smitha","id":"smith-bent-over-row","type":"movement","eq":"Maszyna","canonical":false,"aliases":["Wiosłowanie sztangą w opadzie na suwnicy Smitha"],"thumb":"assets/guide/progress-photos-20261228/smith-bent-over-row-thumb.webp","pair":"assets/guide/progress-photos-20261228/smith-bent-over-row-pair.webp"},{"name":"Wiosłowanie siedząc na wyciągu podchwytem","id":"underhand-seated-cable-row","type":"movement","eq":"Wyciąg","canonical":false,"aliases":["Wiosłowanie siedząc na wyciągu podchwytem"],"thumb":"assets/guide/progress-photos-20261228/underhand-seated-cable-row-thumb.webp","pair":"assets/guide/progress-photos-20261228/underhand-seated-cable-row-pair.webp"},{"name":"Good morning (skłon)","id":"good-morning-barbell","type":"movement","eq":"Sztanga","canonical":true,"aliases":["Dzień dobry ze sztangą"],"thumb":"assets/guide/progress-photos-20261228/good-morning-barbell-thumb.webp","pair":"assets/guide/progress-photos-20261228/good-morning-barbell-pair.webp"},{"name":"Uginanie nóg na wyciągu","id":"standing-cable-leg-curl","type":"movement","eq":"Wyciąg","canonical":false,"aliases":["Uginanie nóg na wyciągu","Uginanie nogi na wyciągu stojąc"],"thumb":"assets/guide/progress-photos-20261228/standing-cable-leg-curl-thumb.webp","pair":"assets/guide/progress-photos-20261228/standing-cable-leg-curl-pair.webp"},{"name":"Przysiad jednonóż (pistol)","id":"pistol-squat","type":"movement","eq":"Własna masa","canonical":true,"aliases":["Pistol squat"],"thumb":"assets/guide/progress-photos-20261228/pistol-squat-thumb.webp","pair":"assets/guide/progress-photos-20261228/pistol-squat-pair.webp"},{"name":"Przysiad boczny","id":"lateral-squat","type":"movement","eq":"Własna masa","canonical":false,"aliases":["Przysiad boczny"],"thumb":"assets/guide/progress-photos-20261228/lateral-squat-thumb.webp","pair":"assets/guide/progress-photos-20261228/lateral-squat-pair.webp"},{"name":"Przysiad na skrzynię bez obciążenia","id":"bodyweight-box-squat","type":"movement","eq":"Własna masa","canonical":false,"aliases":["Przysiad na skrzynię bez obciążenia"],"thumb":"assets/guide/progress-photos-20261228/bodyweight-box-squat-thumb.webp","pair":"assets/guide/progress-photos-20261228/bodyweight-box-squat-pair.webp"},{"name":"Przysiad na wyciągu","id":"low-cable-squat","type":"movement","eq":"Wyciąg","canonical":false,"aliases":["Przysiad na wyciągu","Przysiad na wyciągu dolnym z drążkiem"],"thumb":"assets/guide/progress-photos-20261228/low-cable-squat-thumb.webp","pair":"assets/guide/progress-photos-20261228/low-cable-squat-pair.webp"},{"name":"Wyprosty nóg jednonóż","id":"single-leg-extension","type":"movement","eq":"Maszyna","canonical":true,"aliases":["Prostowanie jednej nogi na maszynie"],"thumb":"assets/guide/progress-photos-20261228/single-leg-extension-thumb.webp","pair":"assets/guide/progress-photos-20261228/single-leg-extension-pair.webp"},{"name":"Przywodzenie nogi na wyciągu","id":"standing-cable-adduction","type":"movement","eq":"Wyciąg","canonical":false,"aliases":["Przywodzenie nogi na wyciągu","Przywodzenie na wyciągu","Przywodzenie jednej nogi na wyciągu"],"thumb":"assets/guide/progress-photos-20261228/standing-cable-adduction-thumb.webp","pair":"assets/guide/progress-photos-20261228/standing-cable-adduction-pair.webp"},{"name":"Przysiad sumo","id":"barbell-sumo-squat","type":"movement","eq":"Sztanga","canonical":true,"aliases":["Przysiad sumo ze sztangą"],"thumb":"assets/guide/progress-photos-20261228/barbell-sumo-squat-thumb.webp","pair":"assets/guide/progress-photos-20261228/barbell-sumo-squat-pair.webp"},{"name":"Wykrok z hantlami","id":"forward-db-lunge","type":"movement","eq":"Hantle","canonical":true,"aliases":[],"thumb":"assets/guide/progress-photos-20261228/forward-db-lunge-thumb.webp","pair":"assets/guide/progress-photos-20261228/forward-db-lunge-pair.webp"},{"name":"Przysiad na skrzynię","id":"barbell-box-squat","type":"movement","eq":"Sztanga","canonical":true,"aliases":["Przysiad na skrzynię ze sztangą"],"thumb":"assets/guide/progress-photos-20261228/barbell-box-squat-thumb.webp","pair":"assets/guide/progress-photos-20261228/barbell-box-squat-pair.webp"},{"name":"Przysiad ze wspięciem na palce","id":"barbell-squat-calf-raise","type":"movement","eq":"Sztanga","canonical":false,"aliases":["Przysiad ze wspięciem na palce","Przysiad ze wspięciem na palce ze sztangą"],"thumb":"assets/guide/progress-photos-20261228/barbell-squat-calf-raise-thumb.webp","pair":"assets/guide/progress-photos-20261228/barbell-squat-calf-raise-pair.webp"}];

const additionalCanonical=new Map(),additionalByName=new Map();
for(const row of additionalRows){
  const frozen=Object.freeze(row);
  if(row.canonical)additionalCanonical.set(norm(row.name),frozen);
  for(const name of [row.name,...row.aliases])additionalByName.set(norm(name),frozen);
}
function additionalPhotoFor(ex,libraryOnly=false){
  const name=typeof ex==='object'&&ex?ex.name:ex;
  const key=norm(name);
  if(!key)return null;
  const row=libraryOnly?additionalByName.get(key):additionalCanonical.get(key);
  if(!row)return null;
  // Custom aliases require explicit equipment, not resemblance or assumptions.
  if(ex&&typeof ex==='object'){
    if(ex.eq&&norm(ex.eq)!==norm(row.eq))return null;
    if(!ex.eq&&!additionalCanonical.has(key))return null;
  }else if(!additionalCanonical.has(key))return null;
  return row;
}

function ownPreview(name){
 const key=norm(name);
 // Własne zdjęcia i opublikowane poradniki trenera zachowują pierwszeństwo.
 for(const list of [root.EX_GUIDES,root.EX_CUES]){
  if(Array.isArray(list)&&list.some(d=>d&&norm(d.name)===key&&d.guide&&d.guide.status==='published'&&(d.guide.img||d.guide.startImg||d.guide.endImg||d.guide.studioImg||d.guide.setupImg)))return true;
 }
 if(root.EX_PREVIEW_REMOTE&&typeof root.mediaMapGet==='function'&&root.mediaMapGet(root.EX_PREVIEW_REMOTE,name))return true;
 if(Array.isArray(root.EX)&&root.EX.some(d=>d&&norm(d.name)===key))return true;
 return false;
}
function progressPhotoFor(ex){
 const n=typeof ex==='object'&&ex?ex.name:ex;
 const row=exact.get(norm(n))||additionalPhotoFor(ex);return row&&!ownPreview(n)?row:null;
}
function progressPhotoLabel(row){
 if(row.type==='static_hold')return 'Ilustracja: dwa ujęcia pozycji';
 if(row.type==='equipment_views')return 'Ilustracja: dwa ujęcia sprzętu';
 if(row.type==='cycle')return 'Ilustracja: chwyt i zakończenie pociągnięcia';
 if(row.type==='cycle_positions')return 'Ilustracja: dwie pozycje w ruchu';
 return 'Ilustracja ruchu: START / KONIEC';
}

/* Nazwy z planów → zdjęcie tego samego ruchu z zestawu powyżej i grafika maszyny (Piotr 27.12). Tylko dokładne nazwy, sprawdzone
 * ręcznie; pusty pierwszy element = mamy samą maszynę. Używa tego ekran treningu klienta, biblioteka i panel trenera bez zmian. */
const LOOK=[
["Przysiad hack maszyna","EQ014",["Hack squat","Hack przysiad","Przysiad hack","Hack squat (maszyna)","Hack squat (maszyna) — wąski rozstaw","Hack squat / suwnica (wąski stance, czworogłowe)","Hack squat na suwnicy","Przysiad na maszynie hack"]],
["Wyciskanie nogami","EQ003",["Wypychanie nóg na suwnicy (pośladki, szerszy stance)","Wypychanie nóg na suwnicy (suwnica 45°)","Wypychanie na suwnicy 45° (obunóż, wąski rozstaw)","Wypychanie na suwnicy (stopy średnio)","Leg press (maszyna) — stopy na szerokość bioder"]],
["Ściąganie drążka wyciąg","EQ004",["Ściąganie drążka szerokim chwytem","Ściąganie wyciągu górnego szerokim chwytem (maszyna)","Ściąganie wyciągu szerokim chwytem (drążek prosty)","Ściąganie wyciągu szerokim chwytem (Lat Pulldown)","Ściąganie drążka szerokim chwytem (lat pulldown)","Ściąganie drążka wyciągu szerokim chwytem (Lat pulldown)","Ściąganie drążka wyciągu górnego nachwytem (Lat Pulldown)","Ściąganie wyciągu górnego nachwytem szerokim (lat pulldown)","Ściąganie drążka wyciągu górnego (chwyt szeroki)","Ściąganie drążka wyciągu górnego do klatki na szerokość barków (nachwyt)","Ściąganie drążka wyciągu górnego"]],
["Wiosłowanie wyciągiem siedząc","EQ005",["Wiosłowanie na wyciągu poziomym (siedzące, rączka V)","Wiosłowanie wyciągiem poziomym — chwyt neutralny V-bar","Wiosłowanie siedząc na wyciągu dolnym","Wiosłowanie siedząc na wyciągu dolnym (chwyt neutralny)","Wiosłowanie na wyciągu siedząc (chwyt neutralny)","Wiosłowanie na maszynie poziomej (seated cable row — wąski uchwyt)","Wiosło na maszynie siedząc (cable seated row — chwyt neutralny)"]],
["","EQ016",["Wiosłowanie na maszynie Hammer (siedząc)","Wiosłowanie na maszynie Hammer Strength (siedząc)","Wiosłowanie na maszynie z oparciem na klatce"]],
["Wyciskanie na maszynie","EQ009",["Wyciskanie na maszynie Hammera (klatka, tor poziomy)","Wyciskanie na maszynie siedząc (neutralny chwyt)"]],
["Wyciskanie barków maszyna","EQ010",["Wyciskanie żołnierskie na maszynie (siedząc)"]],
["Wyprosty nóg maszyna","EQ001",["Prostowanie nóg na maszynie","Prostowanie nóg na maszynie (Leg Extension)"]],
["","EQ015",["Uginanie nóg w leżeniu (maszyna)","Uginanie nóg w leżeniu na maszynie","Uginanie nóg w leżeniu na maszynie (Leg Curl)","Leg curl na maszynie leżąc (dwugłowe ud)","Uginanie nóg leżąc na maszynie"]],
["Butterfly (peck deck)","EQ008",["Rozpiętki na maszynie (Pec Deck)","Rozpiętki na maszynie (pec-deck / motyl)"]],
["Odwrotne rozpiętki maszyna","EQ008",["Odwrotne rozpiętki na maszynie","Odwrotne rozpiętki na maszynie (tył barku)","Odwrotne rozpiętki na maszynie (Pec Deck odwrócony)","Odwrotne butterfly na maszynie (Reverse Pec Deck)"]],
["","EQ020",["Unoszenie ramion bokiem na maszynie (boczny bark)"]],
["Prostowanie linką","EQ006",["Prostowanie ramion na wyciągu górnym — linka (triceps pushdown)","Prostowanie ramion na wyciągu (triceps pushdown, linka)","Prostowanie ramion na wyciągu (triceps, linka prosta)"]],
["Prostowanie tricepsa wyciąg","EQ006",["Prostowanie ramion na wyciągu (uchwyt prosty)","Prostowanie ramion na wyciągu prostym drążkiem"]],
["Rozpiętki na wyciągu w poziomie","EQ006",["Rozpiętki na wyciągu stojąc (kable skrzyżowane, chwyt neutralny)","Rozpiętki na wyciągu — kąt środkowy (cable crossover)"]],
["Ściąganie do twarzy (face pull)","EQ006",["Face pull na wyciągu (lina, uchwyt na wysokości twarzy)","Facepull na wyciągu (lina, uchwyt na wysokości twarzy)","Face pull na wyciągu (linka z uchwytem)","Face pull na wyciągu (linka + uchwyty)","Face pull na wyciągu (lina, wysokość głowy)","Face pull na wyciągu linowym","Przyciąganie linki wyciągu górnego do twarzy stojąc (Face Pull)"]],
["Wyciskanie Pallofa","EQ006",["Pallof press na wyciągu"]],
["Unoszenie bokiem na wyciągu jednorącz","EQ006",["Unoszenie bokiem na wyciągu (jednorącz)"]],
["Brzuszki na wyciągu","EQ006",["Allahy na wyciągu","Skłony tułowia z linką na wyciągu (klęcząc, brzuszki z liną)"]],
["","EQ007",["Wspięcia na palce na suwnicy Smitha","Wspięcia na palce na suwnicy Smitha (jednonóż)","Wyciskanie na suwnicy Smitha — skos dodatni 30°"]],
["Przysiad w bramie Smith","EQ007",["Przysiad ze sztangą (suwnica Smitha)","Przysiad na suwnicy Smitha"]],
["","EQ003",["Wspięcia na palce na suwnicy (jednonóż naprzemiennie)"]],
["Uginanie na skosie","",["Uginanie ramion z hantlami na ławce skośnej 45° (stretch)","Uginanie ramion z hantlami siedząc (ławka skośna ~45°)"]],
["Deska z unoszeniem ramienia","",["Plank z uniesieniem ramienia (naprzemiennie)","Plank z uniesieniem ramienia naprzemiennie","Plank ze wzniesieniem ramienia (naprzemiennie)","Plank z uniesieniem ramienia (core asymetryczny)"]],
["Deska","",["Plank (deska)","Plank na łokciach (deska)","Plank na łokciach (deska izometryczna)","Plank na przedramionach","Plank przedni na łokciach (statyczny)"]],
["Wyciskanie hantli na ławce skośnej","",["Wyciskanie hantli na skosie dodatnim (30°)","Wyciskanie hantli na ławce skośnej (30°)","Wyciskanie hantli na ławce skośnej (30–45°)","Wyciskanie hantli na ławce skośnej dodatniej","Wyciskanie hantli na ławce skośnej dodatniej (30–45°)","Wyciskanie hantli na ławce skośnej w górę (incline press)"]],
["Wyciskanie hantli siedząc","",["Wyciskanie hantli nad głowę siedząc","Wyciskanie hantli nad głowę siedząc z oparciem","Wyciskanie hantli nad głowę siedząc (przód barku)","Wyciskanie żołnierskie hantlami (siedząc)","Wyciskanie żołnierskie hantli siedząc"]],
["Unoszenie bokiem","",["Unoszenie hantli bokiem","Unoszenie hantli bokiem (Lateral Raise)","Unoszenie hantli bokiem stojąc (boczny akton barku)"]],
["Wypychanie bioder (hip thrust)","",["Hip thrust ze sztangą (barbell hip thrust)","Hip thrust ze sztangą na ławce","Hip thrust na ławce ze sztangą","Mostek biodrowy ze sztangą (Barbell Hip Thrust)","Mostek biodrowy ze sztangą (Hip Thrust na ławce)"]],
["Martwy ciąg RDL","",["Martwy ciąg rumuński ze sztangą","Rumuński martwy ciąg ze sztangą","Rumuński martwy ciąg ze sztangą (z dotykaniem ud)"]],
["Wiosłowanie hantlem","",["Wiosłowanie hantlem jednorącz (oparcie o ławkę)","Wiosłowanie hantlem jednorącz (podpór na ławce)","Wiosłowanie hantlem jednoręcz (z podparciem o ławkę)"]],
["Wiosłowanie sztangą","",["Wiosłowanie sztangą w opadzie","Wiosłowanie sztangą w opadzie tułowia"]],
["Uginanie na modlitewniku","",["Uginanie ramion na modlitewniku"]],
["Wyciskanie hantli leżąc","",["Wyciskanie hantli leżąc płasko","Wyciskanie hantli na ławce płaskiej"]],
["Martwy robak","",["Martwy robak (dead bug)","Dead Bug (robaczek martwy)","Dead Bug (naprzemienne ramię/noga)"]]
];
const LOOK_IDX=new Map();LOOK.forEach(([photo,eq,list])=>list.forEach(n=>LOOK_IDX.set(norm(n),{photo,eq})));
/** {photo,eq}: zdjęcie ruchu (dokładna nazwa albo nazwa z planu) i id maszyny. */
function progressLook(name){
 const hit=LOOK_IDX.get(norm(name))||null;
 return {photo:exact.get(norm(hit&&hit.photo||name))||(!ownPreview(name)?additionalPhotoFor(name):null),eq:hit?hit.eq:''};
}

// Miniatury Biblioteki mają pokazywać zatwierdzoną ilustrację Progress,
// nawet gdy starszy rekord własnego ćwiczenia nadal przechowuje dawny podgląd.
// Nie zmieniamy ani danych ćwiczenia, ani opublikowanych poradników i filmów.
// Celowo nie korzystamy z szerszego LOOK: warianty chwytu/maszyny nie są zamienne.
const LIBRARY_ALIASES={
  "Rozpiętki na wyciągu w poziomie": [
    "Rozpiętki na wyciągu",
    "Rozpiętki na wyciągu — kąt środkowy (cable crossover)",
    "Rozpiętki na wyciągu stojąc (kable skrzyżowane, chwyt neutralny)",
    "Cable fly poziome"
  ],
  "Butterfly (peck deck)": [
    "Rozpiętki na maszynie (Pec Deck)",
    "Rozpiętki na maszynie",
    "Pec Deck",
    "Peck deck",
    "Pec-Deck"
  ],
  "Ściąganie drążka wyciąg": [
    "Ściąganie drążka szerokim chwytem",
    "Ściąganie wyciągu górnego szerokim chwytem (maszyna)",
    "Ściąganie wyciągu szerokim chwytem (drążek prosty)",
    "Ściąganie drążka szerokim chwytem (lat pulldown)",
    "Ściąganie wyciągu szerokim chwytem (Lat Pulldown)",
    "Wide grip lat pulldown"
  ],
  "Ściąganie drążka wąskim chwytem": [
    "Ściąganie drążka wyciągu górnego wąsko",
    "Ściąganie drążka wyciągu górnego wąskim chwytem",
    "Ściąganie wyciągu górnego wąskim chwytem"
  ],
  "Ściąganie prostymi rękami": [
    "Ściąganie wyciągu prostymi rękami",
    "Straight arm pulldown"
  ],
  "Wiosłowanie wyciągiem siedząc": [
    "Wiosłowanie siedząc na wyciągu dolnym",
    "Wiosłowanie siedząc na wyciągu dolnym (chwyt neutralny)",
    "Wiosłowanie na wyciągu siedząc (chwyt neutralny)",
    "Wiosłowanie na wyciągu poziomym (siedzące, rączka V)",
    "Wiosłowanie wyciągiem poziomym — chwyt neutralny V-bar"
  ],
  "Wiosłowanie odwrócone": [
    "Wiosłowanie australijskie",
    "Wiosłowanie australijskie nachwytem",
    "Wiosłowanie odwrócone nachwytem",
    "Inverted row"
  ],
  "Wiosłowanie hantlem": [
    "Wiosłowanie hantlem jednorącz (oparcie o ławkę)",
    "Wiosłowanie hantlem jednorącz (podpór na ławce)",
    "Wiosłowanie hantlem jednoręcz (z podparciem o ławkę)",
    "Wiosłowanie hantlem z podparciem",
    "Wiosłowanie hantlem z podparciem o ławkę",
    "Wiosłowanie hantlem jednorącz z podparciem o ławkę"
  ],
  "Wiosłowanie sztangą": [
    "Wiosłowanie sztangą w opadzie",
    "Wiosłowanie sztangą w opadzie tułowia",
    "Wiosłowanie sztangą nachwytem"
  ],
  "Wiosłowanie z oparciem klatki": [
    "Wiosłowanie hantlami z oparciem klatki",
    "Wiosłowanie hantlami z podparciem klatki na ławce",
    "Chest supported dumbbell row"
  ],
  "Wiosłowanie wyciągiem jednorącz": [
    "Wiosłowanie jednorącz na wyciągu",
    "Single-arm cable row"
  ],
  "Wyciskanie hantli leżąc": [
    "Wyciskanie hantli na ławce płaskiej",
    "Wyciskanie hantli leżąc płasko",
    "DB Bench Press"
  ],
  "Wyciskanie hantli na ławce skośnej": [
    "Wyciskanie hantli na ławce skośnej dodatniej",
    "Wyciskanie hantli skos+",
    "Incline Dumbbell Press",
    "Incline DB Press"
  ],
  "Wyciskanie sztangi leżąc": [
    "Wyciskanie sztangi na ławce płaskiej",
    "Barbell bench press"
  ],
  "Pompki": [
    "Push-up",
    "Pushups"
  ],
  "Podciąganie z gumą": [
    "Podciąganie z gumą (asysta)",
    "Band-assisted pull-up"
  ],
  "Ściąganie do twarzy (face pull)": [
    "Face pull na wyciągu linowym",
    "Face pull na wyciągu (linka z rozgałęzieniem)"
  ],
  "Przysiad hack maszyna": [
    "Przysiad hack",
    "Przysiad na maszynie hack",
    "Hack squat na suwnicy"
  ],
  "Wyciskanie nogami": [
    "Suwnica 45",
    "Suwnica 45°"
  ],
  "Wyprosty nóg maszyna": [
    "Prostowanie nóg na maszynie",
    "Prostowanie nóg na maszynie (Leg Extension)"
  ],
  "Przywodzenie biodra maszyna": [
    "Przywodzenie na maszynie"
  ],
  "Martwy ciąg RDL": [
    "Rumuński martwy ciąg ze sztangą",
    "Martwy ciąg rumuński ze sztangą"
  ],
  "RDL jednonóż": [
    "Martwy ciąg na jednej nodze z hantlami"
  ],
  "Przysiad w bramie Smith": [
    "Przysiad na suwnicy Smitha"
  ]
};
const libraryNames=new Map();
for(const [canonical,aliases] of Object.entries(LIBRARY_ALIASES)){
  const row=exact.get(norm(canonical));
  if(row)for(const alias of aliases)libraryNames.set(norm(alias),row);
}
let libraryDefsRef=null,libraryDefsSize=-1,libraryDefsByName=new Map();
function progressLibraryPhotoFor(ex){
  const n=typeof ex==='object'&&ex?ex.name:ex;
  const added=additionalPhotoFor(ex,true);
  if(added)return added;
  const row=exact.get(norm(n))||libraryNames.get(norm(n))||null;
  // A custom exercise with the same title but different equipment is not equivalent.
  if(row&&ex&&typeof ex==='object'&&ex.eq&&Array.isArray(root.DEF_EX)){
    if(libraryDefsRef!==root.DEF_EX||libraryDefsSize!==root.DEF_EX.length){
      libraryDefsRef=root.DEF_EX;libraryDefsSize=root.DEF_EX.length;
      libraryDefsByName=new Map(root.DEF_EX.filter(d=>d&&d.name).map(d=>[norm(d.name),d]));
    }
    const def=libraryDefsByName.get(norm(row.name));
    if(def&&def.eq&&norm(def.eq)!==norm(ex.eq))return null;
  }
  return row;
}
root.progressLibraryPhotoFor=progressLibraryPhotoFor;
root.progressLook=progressLook;root.progressPhotoFor=progressPhotoFor;root.progressPhotoLabel=progressPhotoLabel;
})(typeof window!=='undefined'?window:globalThis);
