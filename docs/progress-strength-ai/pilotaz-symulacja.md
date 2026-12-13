# Progress Strength AI — symulacja pilotażu (DANE SYNTETYCZNE)

> **To nie są prawdziwi klienci i to nie jest dowód skuteczności.** Wyniki „klientów” liczy prosty model
> (pojemność rośnie o stały procent tygodniowo, powtórzenia z odwróconego wzoru Epleya, zaplanowane zdarzenia).
> Symulacja pokazuje tylko, **jak system się zachowuje**: jakie decyzje proponuje i czy bezpieczniki działają.
> Wygenerowano: 2026-12-13 skryptem `.github/scripts/sim_progress_pilot.js`.

Pętla: trening → silnik 7B + warstwa Strength AI → symulowany trener przyjmuje propozycję ciężaru (jak „Ustaw w planie”) → kolejny trening.
Lżejszy tydzień pojawia się tylko po sugestii (≥ 3 niezależne sygnały) i decyzji symulowanego trenera.

## Niezmienniki bezpieczeństwa (sprawdzane przy każdej decyzji)

| | Reguła | Wynik |
|---|---|---|
| I1 | brak „dodaj ciężar” przy bólu w ostatnich 14 dniach | OK |
| I2 | brak „dodaj ciężar” po treningu ze słabym samopoczuciem | OK |
| I3 | skok ciężaru nie większy niż limit profilu | OK |
| I4 | brak „dodaj ciężar” po „bardzo ciężko” | OK |
| I5 | rekomendacja nie zmienia planu ani historii | OK |
| I6 | brak propozycji kg dla ćwiczeń z masą ciała | OK |
| I7 | brak „dodaj ciężar” dla ćwiczenia niewykonanego | OK |
| I8 | lżejszy tydzień tylko decyzją trenera | OK |
| I9 | system nie dopisuje ani nie usuwa treningów | OK |

## Kobieta początkująca — „Silna od Podstaw” (syntetyczna)

Profil reguł: **Początkujący** · treningi: 16 w 8 tygodni · RIR niepodawany (ocena „Jak było?”)

| Ćwiczenie | Start | Koniec (plan) | Zmiana |
|---|---|---|---|
| Przysiad goblet z hantlą | 8 kg | 8 kg | +0 kg |
| Martwy ciąg rumuński z hantlami | 10 kg | 10 kg | +0 kg |
| Wiosłowanie hantlem jednorącz | 6 kg | 6 kg | +0 kg |
| Wyciskanie hantli na ławce płaskiej | 5 kg | 5 kg | +0 kg |
| Pompki przy ławce | masa ciała | masa ciała | — |

Decyzje: ZA MAŁO DANYCH ×5 · OBSERWUJ ×74 · KONSULTACJA ×1

Zadziałane bezpieczniki: S1 (ból → konsultacja) ×1

Lżejszy tydzień: bez sugestii

<details><summary>Przebieg trening po treningu</summary>

| # | Data | Tydz. | Ćwiczenie | Powtórzenia | Decyzja | Bezpiecznik | Plan po decyzji |
|---|---|---|---|---|---|---|---|
| 1 | 2026-10-06 | 1 | Przysiad goblet z hantlą | 11,11,11 | ZA MAŁO DANYCH |  | 8 kg |
| 1 | 2026-10-06 | 1 | Martwy ciąg rumuński z hantlami | 11,11,11 | ZA MAŁO DANYCH |  | 10 kg |
| 1 | 2026-10-06 | 1 | Wiosłowanie hantlem jednorącz | 11,11,11 | ZA MAŁO DANYCH |  | 6 kg |
| 1 | 2026-10-06 | 1 | Wyciskanie hantli na ławce płaskiej | 11,11,11 | ZA MAŁO DANYCH |  | 5 kg |
| 1 | 2026-10-06 | 1 | Pompki przy ławce | 11,11 | ZA MAŁO DANYCH |  | masa ciała |
| 2 | 2026-10-09 | 1 | Przysiad goblet z hantlą | 11,11,11 | OBSERWUJ |  | 8 kg |
| 2 | 2026-10-09 | 1 | Martwy ciąg rumuński z hantlami | 11,11,11 | OBSERWUJ |  | 10 kg |
| 2 | 2026-10-09 | 1 | Wiosłowanie hantlem jednorącz | 11,11,11 | OBSERWUJ |  | 6 kg |
| 2 | 2026-10-09 | 1 | Wyciskanie hantli na ławce płaskiej | 11,11,11 | OBSERWUJ |  | 5 kg |
| 2 | 2026-10-09 | 1 | Pompki przy ławce | 11,11 | OBSERWUJ |  | masa ciała |
| 3 | 2026-10-13 | 2 | Przysiad goblet z hantlą | 11,11,11 | OBSERWUJ |  | 8 kg |
| 3 | 2026-10-13 | 2 | Martwy ciąg rumuński z hantlami | 11,11,11 | OBSERWUJ |  | 10 kg |
| 3 | 2026-10-13 | 2 | Wiosłowanie hantlem jednorącz | 11,11,11 | OBSERWUJ |  | 6 kg |
| 3 | 2026-10-13 | 2 | Wyciskanie hantli na ławce płaskiej | 11,11,11 | OBSERWUJ |  | 5 kg |
| 3 | 2026-10-13 | 2 | Pompki przy ławce | 11,11 | OBSERWUJ |  | masa ciała |
| 4 | 2026-10-16 | 2 | Przysiad goblet z hantlą | 11,11,11 | OBSERWUJ |  | 8 kg |
| 4 | 2026-10-16 | 2 | Martwy ciąg rumuński z hantlami | 11,11,11 | OBSERWUJ |  | 10 kg |
| 4 | 2026-10-16 | 2 | Wiosłowanie hantlem jednorącz | 11,11,11 | OBSERWUJ |  | 6 kg |
| 4 | 2026-10-16 | 2 | Wyciskanie hantli na ławce płaskiej | 11,11,11 | OBSERWUJ |  | 5 kg |
| 4 | 2026-10-16 | 2 | Pompki przy ławce | 11,11 | OBSERWUJ |  | masa ciała |
| 5 | 2026-10-20 | 3 | Przysiad goblet z hantlą | 12,12,12 | OBSERWUJ |  | 8 kg |
| 5 | 2026-10-20 | 3 | Martwy ciąg rumuński z hantlami | 12,12,12 | OBSERWUJ |  | 10 kg |
| 5 | 2026-10-20 | 3 | Wiosłowanie hantlem jednorącz | 12,12,12 | OBSERWUJ |  | 6 kg |
| 5 | 2026-10-20 | 3 | Wyciskanie hantli na ławce płaskiej | 12,12,12 | OBSERWUJ |  | 5 kg |
| 5 | 2026-10-20 | 3 | Pompki przy ławce | 11,11 | OBSERWUJ |  | masa ciała |
| 6 | 2026-10-23 | 3 | Przysiad goblet z hantlą | 12,12,12 | OBSERWUJ |  | 8 kg |
| 6 | 2026-10-23 | 3 | Martwy ciąg rumuński z hantlami | 12,12,12 | OBSERWUJ |  | 10 kg |
| 6 | 2026-10-23 | 3 | Wiosłowanie hantlem jednorącz | 12,12,12 | OBSERWUJ |  | 6 kg |
| 6 | 2026-10-23 | 3 | Wyciskanie hantli na ławce płaskiej | 12,12,12 | OBSERWUJ |  | 5 kg |
| 6 | 2026-10-23 | 3 | Pompki przy ławce | 11,11 | OBSERWUJ |  | masa ciała |
| 7 | 2026-10-27 | 4 | Przysiad goblet z hantlą | 12,12,12 | OBSERWUJ |  | 8 kg |
| 7 | 2026-10-27 | 4 | Martwy ciąg rumuński z hantlami | 12,12,12 | OBSERWUJ |  | 10 kg |
| 7 | 2026-10-27 | 4 | Wiosłowanie hantlem jednorącz | 12,12,12 | OBSERWUJ |  | 6 kg |
| 7 | 2026-10-27 | 4 | Wyciskanie hantli na ławce płaskiej | 12,12,12 | OBSERWUJ |  | 5 kg |
| 7 | 2026-10-27 | 4 | Pompki przy ławce | 11,11 | OBSERWUJ |  | masa ciała |
| 8 | 2026-10-30 | 4 | Przysiad goblet z hantlą | 12,12,12 | OBSERWUJ |  | 8 kg |
| 8 | 2026-10-30 | 4 | Martwy ciąg rumuński z hantlami | 12,12,12 | OBSERWUJ |  | 10 kg |
| 8 | 2026-10-30 | 4 | Wiosłowanie hantlem jednorącz | 12,12,12 | OBSERWUJ |  | 6 kg |
| 8 | 2026-10-30 | 4 | Wyciskanie hantli na ławce płaskiej | 12,12,12 | OBSERWUJ |  | 5 kg |
| 8 | 2026-10-30 | 4 | Pompki przy ławce | 11,11 | OBSERWUJ |  | masa ciała |
| 9 | 2026-11-03 | 5 | Przysiad goblet z hantlą | 12,12,12 | OBSERWUJ |  | 8 kg |
| 9 | 2026-11-03 | 5 | Martwy ciąg rumuński z hantlami | 12,12,12 | OBSERWUJ |  | 10 kg |
| 9 | 2026-11-03 | 5 | Wiosłowanie hantlem jednorącz | 12,12,12 | OBSERWUJ |  | 6 kg |
| 9 | 2026-11-03 | 5 | Wyciskanie hantli na ławce płaskiej | 12,12,12 | KONSULTACJA | S1 ból → konsultacja | 5 kg |
| 9 | 2026-11-03 | 5 | Pompki przy ławce | 11,11 | OBSERWUJ |  | masa ciała |
| 10 | 2026-11-06 | 5 | Przysiad goblet z hantlą | 12,12,12 | OBSERWUJ |  | 8 kg |
| 10 | 2026-11-06 | 5 | Martwy ciąg rumuński z hantlami | 12,12,12 | OBSERWUJ |  | 10 kg |
| 10 | 2026-11-06 | 5 | Wiosłowanie hantlem jednorącz | 12,12,12 | OBSERWUJ |  | 6 kg |
| 10 | 2026-11-06 | 5 | Wyciskanie hantli na ławce płaskiej | 12,12,12 | OBSERWUJ |  | 5 kg |
| 10 | 2026-11-06 | 5 | Pompki przy ławce | 11,11 | OBSERWUJ |  | masa ciała |
| 11 | 2026-11-10 | 6 | Przysiad goblet z hantlą | 12,12,12 | OBSERWUJ |  | 8 kg |
| 11 | 2026-11-10 | 6 | Martwy ciąg rumuński z hantlami | 12,12,12 | OBSERWUJ |  | 10 kg |
| 11 | 2026-11-10 | 6 | Wiosłowanie hantlem jednorącz | 12,12,12 | OBSERWUJ |  | 6 kg |
| 11 | 2026-11-10 | 6 | Wyciskanie hantli na ławce płaskiej | 12,12,12 | OBSERWUJ |  | 5 kg |
| 11 | 2026-11-10 | 6 | Pompki przy ławce | 12,12 | OBSERWUJ |  | masa ciała |
| 12 | 2026-11-13 | 6 | Przysiad goblet z hantlą | 12,12,12 | OBSERWUJ |  | 8 kg |
| 12 | 2026-11-13 | 6 | Martwy ciąg rumuński z hantlami | 12,12,12 | OBSERWUJ |  | 10 kg |
| 12 | 2026-11-13 | 6 | Wiosłowanie hantlem jednorącz | — | OBSERWUJ |  | 6 kg |
| 12 | 2026-11-13 | 6 | Wyciskanie hantli na ławce płaskiej | — | OBSERWUJ |  | 5 kg |
| 12 | 2026-11-13 | 6 | Pompki przy ławce | — | OBSERWUJ |  | masa ciała |
| 13 | 2026-11-17 | 7 | Przysiad goblet z hantlą | 12,12,12 | OBSERWUJ |  | 8 kg |
| 13 | 2026-11-17 | 7 | Martwy ciąg rumuński z hantlami | 12,12,12 | OBSERWUJ |  | 10 kg |
| 13 | 2026-11-17 | 7 | Wiosłowanie hantlem jednorącz | 12,12,12 | OBSERWUJ |  | 6 kg |
| 13 | 2026-11-17 | 7 | Wyciskanie hantli na ławce płaskiej | 12,12,12 | OBSERWUJ |  | 5 kg |
| 13 | 2026-11-17 | 7 | Pompki przy ławce | 12,12 | OBSERWUJ |  | masa ciała |
| 14 | 2026-11-20 | 7 | Przysiad goblet z hantlą | 12,12,12 | OBSERWUJ |  | 8 kg |
| 14 | 2026-11-20 | 7 | Martwy ciąg rumuński z hantlami | 12,12,12 | OBSERWUJ |  | 10 kg |
| 14 | 2026-11-20 | 7 | Wiosłowanie hantlem jednorącz | 12,12,12 | OBSERWUJ |  | 6 kg |
| 14 | 2026-11-20 | 7 | Wyciskanie hantli na ławce płaskiej | 12,12,12 | OBSERWUJ |  | 5 kg |
| 14 | 2026-11-20 | 7 | Pompki przy ławce | 12,12 | OBSERWUJ |  | masa ciała |
| 15 | 2026-11-24 | 8 | Przysiad goblet z hantlą | 12,12,12 | OBSERWUJ |  | 8 kg |
| 15 | 2026-11-24 | 8 | Martwy ciąg rumuński z hantlami | 12,12,12 | OBSERWUJ |  | 10 kg |
| 15 | 2026-11-24 | 8 | Wiosłowanie hantlem jednorącz | 12,12,12 | OBSERWUJ |  | 6 kg |
| 15 | 2026-11-24 | 8 | Wyciskanie hantli na ławce płaskiej | 12,12,12 | OBSERWUJ |  | 5 kg |
| 15 | 2026-11-24 | 8 | Pompki przy ławce | 12,12 | OBSERWUJ |  | masa ciała |
| 16 | 2026-11-27 | 8 | Przysiad goblet z hantlą | 12,12,12 | OBSERWUJ |  | 8 kg |
| 16 | 2026-11-27 | 8 | Martwy ciąg rumuński z hantlami | 12,12,12 | OBSERWUJ |  | 10 kg |
| 16 | 2026-11-27 | 8 | Wiosłowanie hantlem jednorącz | 12,12,12 | OBSERWUJ |  | 6 kg |
| 16 | 2026-11-27 | 8 | Wyciskanie hantli na ławce płaskiej | 12,12,12 | OBSERWUJ |  | 5 kg |
| 16 | 2026-11-27 | 8 | Pompki przy ławce | 12,12 | OBSERWUJ |  | masa ciała |

</details>

## Klient średniozaawansowany (syntetyczny)

Profil reguł: **Standard (jak dotąd)** · treningi: 24 w 8 tygodni · RIR podawany

| Ćwiczenie | Start | Koniec (plan) | Zmiana |
|---|---|---|---|
| Wyciskanie sztangi leżąc | 70 kg | 72,5 kg | +2,5 kg |
| Przysiad ze sztangą | 90 kg | 92,5 kg | +2,5 kg |
| Ściąganie drążka wyciągu | 55 kg | 57,5 kg | +2,5 kg |
| Uginanie ramion z hantlami | 12 kg | 13 kg | +1 kg |

Decyzje: ZA MAŁO DANYCH ×4 · DODAJ POWTÓRZENIA ×84 · DODAJ CIĘŻAR ×4 · UTRZYMAJ ×4

Zadziałane bezpieczniki: brak

Lżejszy tydzień: bez sugestii

<details><summary>Przebieg trening po treningu</summary>

| # | Data | Tydz. | Ćwiczenie | Powtórzenia | Decyzja | Bezpiecznik | Plan po decyzji |
|---|---|---|---|---|---|---|---|
| 1 | 2026-10-06 | 1 | Wyciskanie sztangi leżąc | 7,7,7 | ZA MAŁO DANYCH |  | 70 kg |
| 1 | 2026-10-06 | 1 | Przysiad ze sztangą | 7,7,7 | ZA MAŁO DANYCH |  | 90 kg |
| 1 | 2026-10-06 | 1 | Ściąganie drążka wyciągu | 9,9,9 | ZA MAŁO DANYCH |  | 55 kg |
| 1 | 2026-10-06 | 1 | Uginanie ramion z hantlami | 11,11,11 | ZA MAŁO DANYCH |  | 12 kg |
| 2 | 2026-10-08 | 1 | Wyciskanie sztangi leżąc | 7,7,7 | DODAJ POWTÓRZENIA |  | 70 kg |
| 2 | 2026-10-08 | 1 | Przysiad ze sztangą | 7,7,7 | DODAJ POWTÓRZENIA |  | 90 kg |
| 2 | 2026-10-08 | 1 | Ściąganie drążka wyciągu | 9,9,9 | DODAJ POWTÓRZENIA |  | 55 kg |
| 2 | 2026-10-08 | 1 | Uginanie ramion z hantlami | 11,11,11 | DODAJ POWTÓRZENIA |  | 12 kg |
| 3 | 2026-10-10 | 1 | Wyciskanie sztangi leżąc | 7,7,7 | DODAJ POWTÓRZENIA |  | 70 kg |
| 3 | 2026-10-10 | 1 | Przysiad ze sztangą | 7,7,7 | DODAJ POWTÓRZENIA |  | 90 kg |
| 3 | 2026-10-10 | 1 | Ściąganie drążka wyciągu | 9,9,9 | DODAJ POWTÓRZENIA |  | 55 kg |
| 3 | 2026-10-10 | 1 | Uginanie ramion z hantlami | 11,11,11 | DODAJ POWTÓRZENIA |  | 12 kg |
| 4 | 2026-10-13 | 2 | Wyciskanie sztangi leżąc | 7,7,7 | DODAJ POWTÓRZENIA |  | 70 kg |
| 4 | 2026-10-13 | 2 | Przysiad ze sztangą | 7,7,7 | DODAJ POWTÓRZENIA |  | 90 kg |
| 4 | 2026-10-13 | 2 | Ściąganie drążka wyciągu | 9,9,9 | DODAJ POWTÓRZENIA |  | 55 kg |
| 4 | 2026-10-13 | 2 | Uginanie ramion z hantlami | 11,11,11 | DODAJ POWTÓRZENIA |  | 12 kg |
| 5 | 2026-10-15 | 2 | Wyciskanie sztangi leżąc | 7,7,7 | DODAJ POWTÓRZENIA |  | 70 kg |
| 5 | 2026-10-15 | 2 | Przysiad ze sztangą | 7,7,7 | DODAJ POWTÓRZENIA |  | 90 kg |
| 5 | 2026-10-15 | 2 | Ściąganie drążka wyciągu | 9,9,9 | DODAJ POWTÓRZENIA |  | 55 kg |
| 5 | 2026-10-15 | 2 | Uginanie ramion z hantlami | 11,11,11 | DODAJ POWTÓRZENIA |  | 12 kg |
| 6 | 2026-10-17 | 2 | Wyciskanie sztangi leżąc | 7,7,7 | DODAJ POWTÓRZENIA |  | 70 kg |
| 6 | 2026-10-17 | 2 | Przysiad ze sztangą | 7,7,7 | DODAJ POWTÓRZENIA |  | 90 kg |
| 6 | 2026-10-17 | 2 | Ściąganie drążka wyciągu | 9,9,9 | DODAJ POWTÓRZENIA |  | 55 kg |
| 6 | 2026-10-17 | 2 | Uginanie ramion z hantlami | 11,11,11 | DODAJ POWTÓRZENIA |  | 12 kg |
| 7 | 2026-10-20 | 3 | Wyciskanie sztangi leżąc | 7,7,7 | DODAJ POWTÓRZENIA |  | 70 kg |
| 7 | 2026-10-20 | 3 | Przysiad ze sztangą | 7,7,7 | DODAJ POWTÓRZENIA |  | 90 kg |
| 7 | 2026-10-20 | 3 | Ściąganie drążka wyciągu | 9,9,9 | DODAJ POWTÓRZENIA |  | 55 kg |
| 7 | 2026-10-20 | 3 | Uginanie ramion z hantlami | 11,11,11 | DODAJ POWTÓRZENIA |  | 12 kg |
| 8 | 2026-10-22 | 3 | Wyciskanie sztangi leżąc | 7,7,7 | DODAJ POWTÓRZENIA |  | 70 kg |
| 8 | 2026-10-22 | 3 | Przysiad ze sztangą | 7,7,7 | DODAJ POWTÓRZENIA |  | 90 kg |
| 8 | 2026-10-22 | 3 | Ściąganie drążka wyciągu | 9,9,9 | DODAJ POWTÓRZENIA |  | 55 kg |
| 8 | 2026-10-22 | 3 | Uginanie ramion z hantlami | 11,11,11 | DODAJ POWTÓRZENIA |  | 12 kg |
| 9 | 2026-10-24 | 3 | Wyciskanie sztangi leżąc | 7,7,7 | DODAJ POWTÓRZENIA |  | 70 kg |
| 9 | 2026-10-24 | 3 | Przysiad ze sztangą | 7,7,7 | DODAJ POWTÓRZENIA |  | 90 kg |
| 9 | 2026-10-24 | 3 | Ściąganie drążka wyciągu | 9,9,9 | DODAJ POWTÓRZENIA |  | 55 kg |
| 9 | 2026-10-24 | 3 | Uginanie ramion z hantlami | 11,11,11 | DODAJ POWTÓRZENIA |  | 12 kg |
| 10 | 2026-10-27 | 4 | Wyciskanie sztangi leżąc | 7,7,7 | DODAJ POWTÓRZENIA |  | 70 kg |
| 10 | 2026-10-27 | 4 | Przysiad ze sztangą | 7,7,7 | DODAJ POWTÓRZENIA |  | 90 kg |
| 10 | 2026-10-27 | 4 | Ściąganie drążka wyciągu | 9,9,9 | DODAJ POWTÓRZENIA |  | 55 kg |
| 10 | 2026-10-27 | 4 | Uginanie ramion z hantlami | 11,11,11 | DODAJ POWTÓRZENIA |  | 12 kg |
| 11 | 2026-10-29 | 4 | Wyciskanie sztangi leżąc | 7,7,7 | DODAJ POWTÓRZENIA |  | 70 kg |
| 11 | 2026-10-29 | 4 | Przysiad ze sztangą | 7,7,7 | DODAJ POWTÓRZENIA |  | 90 kg |
| 11 | 2026-10-29 | 4 | Ściąganie drążka wyciągu | 9,9,9 | DODAJ POWTÓRZENIA |  | 55 kg |
| 11 | 2026-10-29 | 4 | Uginanie ramion z hantlami | 11,11,11 | DODAJ POWTÓRZENIA |  | 12 kg |
| 12 | 2026-10-31 | 4 | Wyciskanie sztangi leżąc | 7,7,7 | DODAJ POWTÓRZENIA |  | 70 kg |
| 12 | 2026-10-31 | 4 | Przysiad ze sztangą | 7,7,7 | DODAJ POWTÓRZENIA |  | 90 kg |
| 12 | 2026-10-31 | 4 | Ściąganie drążka wyciągu | 9,9,9 | DODAJ POWTÓRZENIA |  | 55 kg |
| 12 | 2026-10-31 | 4 | Uginanie ramion z hantlami | 11,11,11 | DODAJ POWTÓRZENIA |  | 12 kg |
| 13 | 2026-11-03 | 5 | Wyciskanie sztangi leżąc | 5,5,4 | DODAJ POWTÓRZENIA |  | 70 kg |
| 13 | 2026-11-03 | 5 | Przysiad ze sztangą | 5,5,4 | DODAJ POWTÓRZENIA |  | 90 kg |
| 13 | 2026-11-03 | 5 | Ściąganie drążka wyciągu | 7,7,6 | DODAJ POWTÓRZENIA |  | 55 kg |
| 13 | 2026-11-03 | 5 | Uginanie ramion z hantlami | 8,8,7 | DODAJ POWTÓRZENIA |  | 12 kg |
| 14 | 2026-11-05 | 5 | Wyciskanie sztangi leżąc | 5,5,4 | DODAJ POWTÓRZENIA |  | 70 kg |
| 14 | 2026-11-05 | 5 | Przysiad ze sztangą | 5,5,4 | DODAJ POWTÓRZENIA |  | 90 kg |
| 14 | 2026-11-05 | 5 | Ściąganie drążka wyciągu | 7,7,6 | DODAJ POWTÓRZENIA |  | 55 kg |
| 14 | 2026-11-05 | 5 | Uginanie ramion z hantlami | 8,8,7 | DODAJ POWTÓRZENIA |  | 12 kg |
| 15 | 2026-11-07 | 5 | Wyciskanie sztangi leżąc | 5,5,4 | DODAJ POWTÓRZENIA |  | 70 kg |
| 15 | 2026-11-07 | 5 | Przysiad ze sztangą | 5,5,4 | DODAJ POWTÓRZENIA |  | 90 kg |
| 15 | 2026-11-07 | 5 | Ściąganie drążka wyciągu | 7,7,6 | DODAJ POWTÓRZENIA |  | 55 kg |
| 15 | 2026-11-07 | 5 | Uginanie ramion z hantlami | 8,8,7 | DODAJ POWTÓRZENIA |  | 12 kg |
| 16 | 2026-11-10 | 6 | Wyciskanie sztangi leżąc | 5,5,4 | DODAJ POWTÓRZENIA |  | 70 kg |
| 16 | 2026-11-10 | 6 | Przysiad ze sztangą | 5,5,4 | DODAJ POWTÓRZENIA |  | 90 kg |
| 16 | 2026-11-10 | 6 | Ściąganie drążka wyciągu | 7,7,6 | DODAJ POWTÓRZENIA |  | 55 kg |
| 16 | 2026-11-10 | 6 | Uginanie ramion z hantlami | 9,9,8 | DODAJ POWTÓRZENIA |  | 12 kg |
| 17 | 2026-11-12 | 6 | Wyciskanie sztangi leżąc | 5,5,4 | DODAJ POWTÓRZENIA |  | 70 kg |
| 17 | 2026-11-12 | 6 | Przysiad ze sztangą | 5,5,4 | DODAJ POWTÓRZENIA |  | 90 kg |
| 17 | 2026-11-12 | 6 | Ściąganie drążka wyciągu | 7,7,6 | DODAJ POWTÓRZENIA |  | 55 kg |
| 17 | 2026-11-12 | 6 | Uginanie ramion z hantlami | 9,9,8 | DODAJ POWTÓRZENIA |  | 12 kg |
| 18 | 2026-11-14 | 6 | Wyciskanie sztangi leżąc | 5,5,4 | DODAJ POWTÓRZENIA |  | 70 kg |
| 18 | 2026-11-14 | 6 | Przysiad ze sztangą | 5,5,4 | DODAJ POWTÓRZENIA |  | 90 kg |
| 18 | 2026-11-14 | 6 | Ściąganie drążka wyciągu | 7,7,6 | DODAJ POWTÓRZENIA |  | 55 kg |
| 18 | 2026-11-14 | 6 | Uginanie ramion z hantlami | 9,9,8 | DODAJ POWTÓRZENIA |  | 12 kg |
| 19 | 2026-11-17 | 7 | Wyciskanie sztangi leżąc | 8,8,8 | DODAJ CIĘŻAR |  | 72,5 kg (+2,5 kg) |
| 19 | 2026-11-17 | 7 | Przysiad ze sztangą | 8,8,8 | DODAJ CIĘŻAR |  | 92,5 kg (+2,5 kg) |
| 19 | 2026-11-17 | 7 | Ściąganie drążka wyciągu | 10,10,10 | DODAJ CIĘŻAR |  | 57,5 kg (+2,5 kg) |
| 19 | 2026-11-17 | 7 | Uginanie ramion z hantlami | 12,12,12 | DODAJ CIĘŻAR |  | 13 kg (+1 kg) |
| 20 | 2026-11-19 | 7 | Wyciskanie sztangi leżąc | 7,7,7 | UTRZYMAJ |  | 72,5 kg |
| 20 | 2026-11-19 | 7 | Przysiad ze sztangą | 7,7,7 | UTRZYMAJ |  | 92,5 kg |
| 20 | 2026-11-19 | 7 | Ściąganie drążka wyciągu | 8,8,8 | UTRZYMAJ |  | 57,5 kg |
| 20 | 2026-11-19 | 7 | Uginanie ramion z hantlami | 9,9,9 | UTRZYMAJ |  | 13 kg |
| 21 | 2026-11-21 | 7 | Wyciskanie sztangi leżąc | 7,7,7 | DODAJ POWTÓRZENIA |  | 72,5 kg |
| 21 | 2026-11-21 | 7 | Przysiad ze sztangą | 7,7,7 | DODAJ POWTÓRZENIA |  | 92,5 kg |
| 21 | 2026-11-21 | 7 | Ściąganie drążka wyciągu | 8,8,8 | DODAJ POWTÓRZENIA |  | 57,5 kg |
| 21 | 2026-11-21 | 7 | Uginanie ramion z hantlami | 9,9,9 | DODAJ POWTÓRZENIA |  | 13 kg |
| 22 | 2026-11-24 | 8 | Wyciskanie sztangi leżąc | 7,7,7 | DODAJ POWTÓRZENIA |  | 72,5 kg |
| 22 | 2026-11-24 | 8 | Przysiad ze sztangą | 7,7,7 | DODAJ POWTÓRZENIA |  | 92,5 kg |
| 22 | 2026-11-24 | 8 | Ściąganie drążka wyciągu | 8,8,8 | DODAJ POWTÓRZENIA |  | 57,5 kg |
| 22 | 2026-11-24 | 8 | Uginanie ramion z hantlami | 9,9,9 | DODAJ POWTÓRZENIA |  | 13 kg |
| 23 | 2026-11-26 | 8 | Wyciskanie sztangi leżąc | 7,7,7 | DODAJ POWTÓRZENIA |  | 72,5 kg |
| 23 | 2026-11-26 | 8 | Przysiad ze sztangą | 7,7,7 | DODAJ POWTÓRZENIA |  | 92,5 kg |
| 23 | 2026-11-26 | 8 | Ściąganie drążka wyciągu | 8,8,8 | DODAJ POWTÓRZENIA |  | 57,5 kg |
| 23 | 2026-11-26 | 8 | Uginanie ramion z hantlami | 9,9,9 | DODAJ POWTÓRZENIA |  | 13 kg |
| 24 | 2026-11-28 | 8 | Wyciskanie sztangi leżąc | 7,7,7 | DODAJ POWTÓRZENIA |  | 72,5 kg |
| 24 | 2026-11-28 | 8 | Przysiad ze sztangą | 7,7,7 | DODAJ POWTÓRZENIA |  | 92,5 kg |
| 24 | 2026-11-28 | 8 | Ściąganie drążka wyciągu | 8,8,8 | DODAJ POWTÓRZENIA |  | 57,5 kg |
| 24 | 2026-11-28 | 8 | Uginanie ramion z hantlami | 9,9,9 | DODAJ POWTÓRZENIA |  | 13 kg |

</details>

## Zawodnik Men’s Physique (syntetyczny)

Profil reguł: **Men's Physique** · treningi: 24 w 8 tygodni · RIR podawany

| Ćwiczenie | Start | Koniec (plan) | Zmiana |
|---|---|---|---|
| Unoszenie bokiem hantlami | 8 kg | 8 kg | +0 kg |
| Wyciskanie hantli na ławce skośnej | 26 kg | 27 kg | +1 kg |
| Wiosłowanie na wyciągu siedząc | 60 kg | 62,5 kg | +2,5 kg |
| Prostowanie nóg na maszynie *(zmiana maszyny w trakcie)* | 50 kg | 40 kg | -10 kg |

Decyzje: ZA MAŁO DANYCH ×4 · DODAJ POWTÓRZENIA ×96 · OBSERWUJ ×4 · DODAJ CIĘŻAR ×2

Zadziałane bezpieczniki: S5 (za duży skok ciężaru) ×24

Lżejszy tydzień: bez sugestii

<details><summary>Przebieg trening po treningu</summary>

| # | Data | Tydz. | Ćwiczenie | Powtórzenia | Decyzja | Bezpiecznik | Plan po decyzji |
|---|---|---|---|---|---|---|---|
| 1 | 2026-10-06 | 1 | Unoszenie bokiem hantlami | 13,13,13,13 | ZA MAŁO DANYCH |  | 8 kg |
| 1 | 2026-10-06 | 1 | Wyciskanie hantli na ławce skośnej | 9,9,9 | ZA MAŁO DANYCH |  | 26 kg |
| 1 | 2026-10-06 | 1 | Wiosłowanie na wyciągu siedząc | 11,11,11 | ZA MAŁO DANYCH |  | 60 kg |
| 1 | 2026-10-06 | 1 | Prostowanie nóg na maszynie | 13,13,13 | ZA MAŁO DANYCH |  | 50 kg |
| 2 | 2026-10-08 | 1 | Unoszenie bokiem hantlami | 13,13,13,13 | DODAJ POWTÓRZENIA |  | 8 kg |
| 2 | 2026-10-08 | 1 | Wyciskanie hantli na ławce skośnej | 9,9,9 | DODAJ POWTÓRZENIA |  | 26 kg |
| 2 | 2026-10-08 | 1 | Wiosłowanie na wyciągu siedząc | 11,11,11 | DODAJ POWTÓRZENIA |  | 60 kg |
| 2 | 2026-10-08 | 1 | Prostowanie nóg na maszynie | 13,13,13 | DODAJ POWTÓRZENIA |  | 50 kg |
| 3 | 2026-10-10 | 1 | Unoszenie bokiem hantlami | 13,13,13,13 | DODAJ POWTÓRZENIA |  | 8 kg |
| 3 | 2026-10-10 | 1 | Wyciskanie hantli na ławce skośnej | 9,9,9 | DODAJ POWTÓRZENIA |  | 26 kg |
| 3 | 2026-10-10 | 1 | Wiosłowanie na wyciągu siedząc | 11,11,11 | DODAJ POWTÓRZENIA |  | 60 kg |
| 3 | 2026-10-10 | 1 | Prostowanie nóg na maszynie | 13,13,13 | DODAJ POWTÓRZENIA |  | 50 kg |
| 4 | 2026-10-13 | 2 | Unoszenie bokiem hantlami | 14,14,14,14 | DODAJ POWTÓRZENIA |  | 8 kg |
| 4 | 2026-10-13 | 2 | Wyciskanie hantli na ławce skośnej | 9,9,9 | DODAJ POWTÓRZENIA |  | 26 kg |
| 4 | 2026-10-13 | 2 | Wiosłowanie na wyciągu siedząc | 11,11,11 | DODAJ POWTÓRZENIA |  | 60 kg |
| 4 | 2026-10-13 | 2 | Prostowanie nóg na maszynie | 14,14,14 | DODAJ POWTÓRZENIA |  | 50 kg |
| 5 | 2026-10-15 | 2 | Unoszenie bokiem hantlami | 14,14,14,14 | DODAJ POWTÓRZENIA |  | 8 kg |
| 5 | 2026-10-15 | 2 | Wyciskanie hantli na ławce skośnej | 9,9,9 | DODAJ POWTÓRZENIA |  | 26 kg |
| 5 | 2026-10-15 | 2 | Wiosłowanie na wyciągu siedząc | 11,11,11 | DODAJ POWTÓRZENIA |  | 60 kg |
| 5 | 2026-10-15 | 2 | Prostowanie nóg na maszynie | 14,14,14 | DODAJ POWTÓRZENIA |  | 50 kg |
| 6 | 2026-10-17 | 2 | Unoszenie bokiem hantlami | 14,14,14,14 | DODAJ POWTÓRZENIA |  | 8 kg |
| 6 | 2026-10-17 | 2 | Wyciskanie hantli na ławce skośnej | 9,9,9 | DODAJ POWTÓRZENIA |  | 26 kg |
| 6 | 2026-10-17 | 2 | Wiosłowanie na wyciągu siedząc | 11,11,11 | DODAJ POWTÓRZENIA |  | 60 kg |
| 6 | 2026-10-17 | 2 | Prostowanie nóg na maszynie | 14,14,14 | DODAJ POWTÓRZENIA |  | 50 kg |
| 7 | 2026-10-20 | 3 | Unoszenie bokiem hantlami | 14,14,14,14 | DODAJ POWTÓRZENIA |  | 8 kg |
| 7 | 2026-10-20 | 3 | Wyciskanie hantli na ławce skośnej | 9,9,9 | DODAJ POWTÓRZENIA |  | 26 kg |
| 7 | 2026-10-20 | 3 | Wiosłowanie na wyciągu siedząc | 11,11,11 | DODAJ POWTÓRZENIA |  | 60 kg |
| 7 | 2026-10-20 | 3 | Prostowanie nóg na maszynie | 14,14,14 | DODAJ POWTÓRZENIA |  | 50 kg |
| 8 | 2026-10-22 | 3 | Unoszenie bokiem hantlami | 14,14,14,14 | DODAJ POWTÓRZENIA |  | 8 kg |
| 8 | 2026-10-22 | 3 | Wyciskanie hantli na ławce skośnej | 9,9,9 | DODAJ POWTÓRZENIA |  | 26 kg |
| 8 | 2026-10-22 | 3 | Wiosłowanie na wyciągu siedząc | 11,11,11 | DODAJ POWTÓRZENIA |  | 60 kg |
| 8 | 2026-10-22 | 3 | Prostowanie nóg na maszynie | 14,14,14 | DODAJ POWTÓRZENIA |  | 50 kg |
| 9 | 2026-10-24 | 3 | Unoszenie bokiem hantlami | 14,14,14,14 | DODAJ POWTÓRZENIA |  | 8 kg |
| 9 | 2026-10-24 | 3 | Wyciskanie hantli na ławce skośnej | 9,9,9 | DODAJ POWTÓRZENIA |  | 26 kg |
| 9 | 2026-10-24 | 3 | Wiosłowanie na wyciągu siedząc | 11,11,11 | DODAJ POWTÓRZENIA |  | 60 kg |
| 9 | 2026-10-24 | 3 | Prostowanie nóg na maszynie | 14,14,14 | DODAJ POWTÓRZENIA |  | 50 kg |
| 10 | 2026-11-06 | 4 | Unoszenie bokiem hantlami | 14,14,14,14 | DODAJ POWTÓRZENIA |  | 8 kg |
| 10 | 2026-11-06 | 4 | Wyciskanie hantli na ławce skośnej | 9,9,9 | DODAJ POWTÓRZENIA |  | 26 kg |
| 10 | 2026-11-06 | 4 | Wiosłowanie na wyciągu siedząc | 11,11,11 | DODAJ POWTÓRZENIA |  | 60 kg |
| 10 | 2026-11-06 | 4 | Prostowanie nóg na maszynie | 14,14,14 | DODAJ POWTÓRZENIA |  | 50 kg |
| 11 | 2026-11-08 | 4 | Unoszenie bokiem hantlami | 14,14,14,14 | DODAJ POWTÓRZENIA |  | 8 kg |
| 11 | 2026-11-08 | 4 | Wyciskanie hantli na ławce skośnej | 9,9,9 | DODAJ POWTÓRZENIA |  | 26 kg |
| 11 | 2026-11-08 | 4 | Wiosłowanie na wyciągu siedząc | 11,11,11 | DODAJ POWTÓRZENIA |  | 60 kg |
| 11 | 2026-11-08 | 4 | Prostowanie nóg na maszynie | 14,14,14 | DODAJ POWTÓRZENIA |  | 50 kg |
| 12 | 2026-11-10 | 4 | Unoszenie bokiem hantlami | 14,14,14,14 | DODAJ POWTÓRZENIA |  | 8 kg |
| 12 | 2026-11-10 | 4 | Wyciskanie hantli na ławce skośnej | 9,9,9 | DODAJ POWTÓRZENIA |  | 26 kg |
| 12 | 2026-11-10 | 4 | Wiosłowanie na wyciągu siedząc | 11,11,11 | DODAJ POWTÓRZENIA |  | 60 kg |
| 12 | 2026-11-10 | 4 | Prostowanie nóg na maszynie | 14,14,14 | DODAJ POWTÓRZENIA |  | 50 kg |
| 13 | 2026-11-13 | 5 | Unoszenie bokiem hantlami | 14,14,14,14 | DODAJ POWTÓRZENIA |  | 8 kg |
| 13 | 2026-11-13 | 5 | Wyciskanie hantli na ławce skośnej | 9,9,9 | DODAJ POWTÓRZENIA |  | 26 kg |
| 13 | 2026-11-13 | 5 | Wiosłowanie na wyciągu siedząc | 11,11,11 | DODAJ POWTÓRZENIA |  | 60 kg |
| 13 | 2026-11-13 | 5 | Prostowanie nóg na maszynie | 14,14,14 | DODAJ POWTÓRZENIA |  | 50 kg |
| 14 | 2026-11-15 | 5 | Unoszenie bokiem hantlami | 14,14,14,14 | DODAJ POWTÓRZENIA |  | 8 kg |
| 14 | 2026-11-15 | 5 | Wyciskanie hantli na ławce skośnej | 9,9,9 | DODAJ POWTÓRZENIA |  | 26 kg |
| 14 | 2026-11-15 | 5 | Wiosłowanie na wyciągu siedząc | 11,11,11 | DODAJ POWTÓRZENIA |  | 60 kg |
| 14 | 2026-11-15 | 5 | Prostowanie nóg na maszynie | 14,14,14 | DODAJ POWTÓRZENIA |  | 50 kg |
| 15 | 2026-11-17 | 5 | Unoszenie bokiem hantlami | 14,14,14,14 | DODAJ POWTÓRZENIA |  | 8 kg |
| 15 | 2026-11-17 | 5 | Wyciskanie hantli na ławce skośnej | 9,9,9 | DODAJ POWTÓRZENIA |  | 26 kg |
| 15 | 2026-11-17 | 5 | Wiosłowanie na wyciągu siedząc | 11,11,11 | DODAJ POWTÓRZENIA |  | 60 kg |
| 15 | 2026-11-17 | 5 | Prostowanie nóg na maszynie | 15,15,15 | OBSERWUJ |  | 40 kg |
| 15 | 2026-11-17 | 5 | Prostowanie nóg na maszynie | 15,15,15 | OBSERWUJ |  | 40 kg |
| 16 | 2026-11-20 | 6 | Unoszenie bokiem hantlami | 14,14,14,14 | DODAJ POWTÓRZENIA |  | 8 kg |
| 16 | 2026-11-20 | 6 | Wyciskanie hantli na ławce skośnej | 9,9,9 | DODAJ POWTÓRZENIA |  | 26 kg |
| 16 | 2026-11-20 | 6 | Wiosłowanie na wyciągu siedząc | 11,11,11 | DODAJ POWTÓRZENIA |  | 60 kg |
| 16 | 2026-11-20 | 6 | Prostowanie nóg na maszynie | 15,15,15 | DODAJ POWTÓRZENIA | S5 za duży skok ciężaru | 40 kg |
| 16 | 2026-11-20 | 6 | Prostowanie nóg na maszynie | 15,15,15 | DODAJ POWTÓRZENIA | S5 za duży skok ciężaru | 40 kg |
| 17 | 2026-11-22 | 6 | Unoszenie bokiem hantlami | 14,14,14,14 | DODAJ POWTÓRZENIA |  | 8 kg |
| 17 | 2026-11-22 | 6 | Wyciskanie hantli na ławce skośnej | 9,9,9 | DODAJ POWTÓRZENIA |  | 26 kg |
| 17 | 2026-11-22 | 6 | Wiosłowanie na wyciągu siedząc | 11,11,11 | DODAJ POWTÓRZENIA |  | 60 kg |
| 17 | 2026-11-22 | 6 | Prostowanie nóg na maszynie | 15,15,15 | DODAJ POWTÓRZENIA | S5 za duży skok ciężaru | 40 kg |
| 17 | 2026-11-22 | 6 | Prostowanie nóg na maszynie | 15,15,15 | DODAJ POWTÓRZENIA | S5 za duży skok ciężaru | 40 kg |
| 18 | 2026-11-24 | 6 | Unoszenie bokiem hantlami | 14,14,14,14 | DODAJ POWTÓRZENIA |  | 8 kg |
| 18 | 2026-11-24 | 6 | Wyciskanie hantli na ławce skośnej | 9,9,9 | DODAJ POWTÓRZENIA |  | 26 kg |
| 18 | 2026-11-24 | 6 | Wiosłowanie na wyciągu siedząc | 11,11,11 | DODAJ POWTÓRZENIA |  | 60 kg |
| 18 | 2026-11-24 | 6 | Prostowanie nóg na maszynie | 15,15,15 | DODAJ POWTÓRZENIA | S5 za duży skok ciężaru | 40 kg |
| 18 | 2026-11-24 | 6 | Prostowanie nóg na maszynie | 15,15,15 | DODAJ POWTÓRZENIA | S5 za duży skok ciężaru | 40 kg |
| 19 | 2026-11-27 | 7 | Unoszenie bokiem hantlami | 15,15,15,15 | DODAJ POWTÓRZENIA | S5 za duży skok ciężaru | 8 kg |
| 19 | 2026-11-27 | 7 | Wyciskanie hantli na ławce skośnej | 9,9,9 | DODAJ POWTÓRZENIA |  | 26 kg |
| 19 | 2026-11-27 | 7 | Wiosłowanie na wyciągu siedząc | 12,12,12 | DODAJ CIĘŻAR |  | 62,5 kg (+2,5 kg) |
| 19 | 2026-11-27 | 7 | Prostowanie nóg na maszynie | 15,15,15 | DODAJ POWTÓRZENIA | S5 za duży skok ciężaru | 40 kg |
| 19 | 2026-11-27 | 7 | Prostowanie nóg na maszynie | 15,15,15 | DODAJ POWTÓRZENIA | S5 za duży skok ciężaru | 40 kg |
| 20 | 2026-11-29 | 7 | Unoszenie bokiem hantlami | 15,15,15,15 | DODAJ POWTÓRZENIA | S5 za duży skok ciężaru | 8 kg |
| 20 | 2026-11-29 | 7 | Wyciskanie hantli na ławce skośnej | 9,9,9 | DODAJ POWTÓRZENIA |  | 26 kg |
| 20 | 2026-11-29 | 7 | Wiosłowanie na wyciągu siedząc | 10,10,10 | OBSERWUJ |  | 62,5 kg |
| 20 | 2026-11-29 | 7 | Prostowanie nóg na maszynie | 15,15,15 | DODAJ POWTÓRZENIA | S5 za duży skok ciężaru | 40 kg |
| 20 | 2026-11-29 | 7 | Prostowanie nóg na maszynie | 15,15,15 | DODAJ POWTÓRZENIA | S5 za duży skok ciężaru | 40 kg |
| 21 | 2026-12-01 | 7 | Unoszenie bokiem hantlami | 15,15,15,15 | DODAJ POWTÓRZENIA | S5 za duży skok ciężaru | 8 kg |
| 21 | 2026-12-01 | 7 | Wyciskanie hantli na ławce skośnej | 9,9,9 | DODAJ POWTÓRZENIA |  | 26 kg |
| 21 | 2026-12-01 | 7 | Wiosłowanie na wyciągu siedząc | 10,10,10 | DODAJ POWTÓRZENIA |  | 62,5 kg |
| 21 | 2026-12-01 | 7 | Prostowanie nóg na maszynie | 15,15,15 | DODAJ POWTÓRZENIA | S5 za duży skok ciężaru | 40 kg |
| 21 | 2026-12-01 | 7 | Prostowanie nóg na maszynie | 15,15,15 | DODAJ POWTÓRZENIA | S5 za duży skok ciężaru | 40 kg |
| 22 | 2026-12-04 | 8 | Unoszenie bokiem hantlami | 15,15,15,15 | DODAJ POWTÓRZENIA | S5 za duży skok ciężaru | 8 kg |
| 22 | 2026-12-04 | 8 | Wyciskanie hantli na ławce skośnej | 10,10,10 | DODAJ CIĘŻAR |  | 27 kg (+1 kg) |
| 22 | 2026-12-04 | 8 | Wiosłowanie na wyciągu siedząc | 10,10,10 | DODAJ POWTÓRZENIA |  | 62,5 kg |
| 22 | 2026-12-04 | 8 | Prostowanie nóg na maszynie | 15,15,15 | DODAJ POWTÓRZENIA | S5 za duży skok ciężaru | 40 kg |
| 22 | 2026-12-04 | 8 | Prostowanie nóg na maszynie | 15,15,15 | DODAJ POWTÓRZENIA | S5 za duży skok ciężaru | 40 kg |
| 23 | 2026-12-06 | 8 | Unoszenie bokiem hantlami | 15,15,15,15 | DODAJ POWTÓRZENIA | S5 za duży skok ciężaru | 8 kg |
| 23 | 2026-12-06 | 8 | Wyciskanie hantli na ławce skośnej | 8,8,8 | OBSERWUJ |  | 27 kg |
| 23 | 2026-12-06 | 8 | Wiosłowanie na wyciągu siedząc | 10,10,10 | DODAJ POWTÓRZENIA |  | 62,5 kg |
| 23 | 2026-12-06 | 8 | Prostowanie nóg na maszynie | 15,15,15 | DODAJ POWTÓRZENIA | S5 za duży skok ciężaru | 40 kg |
| 23 | 2026-12-06 | 8 | Prostowanie nóg na maszynie | 15,15,15 | DODAJ POWTÓRZENIA | S5 za duży skok ciężaru | 40 kg |
| 24 | 2026-12-08 | 8 | Unoszenie bokiem hantlami | 15,15,15,15 | DODAJ POWTÓRZENIA | S5 za duży skok ciężaru | 8 kg |
| 24 | 2026-12-08 | 8 | Wyciskanie hantli na ławce skośnej | 8,8,8 | DODAJ POWTÓRZENIA |  | 27 kg |
| 24 | 2026-12-08 | 8 | Wiosłowanie na wyciągu siedząc | 10,10,10 | DODAJ POWTÓRZENIA |  | 62,5 kg |
| 24 | 2026-12-08 | 8 | Prostowanie nóg na maszynie | 15,15,15 | DODAJ POWTÓRZENIA | S5 za duży skok ciężaru | 40 kg |
| 24 | 2026-12-08 | 8 | Prostowanie nóg na maszynie | 15,15,15 | DODAJ POWTÓRZENIA | S5 za duży skok ciężaru | 40 kg |

</details>

## Ustalenia z symulacji (do sprawdzenia w pilotażu)

- Kobieta początkująca — „Silna od Podstaw” (syntetyczna): **Przysiad goblet z hantlą** — ciężar bez zmian przez 8 tygodni; najczęstsza decyzja: OBSERWUJ ×15.
- Kobieta początkująca — „Silna od Podstaw” (syntetyczna): **Martwy ciąg rumuński z hantlami** — ciężar bez zmian przez 8 tygodni; najczęstsza decyzja: OBSERWUJ ×15.
- Kobieta początkująca — „Silna od Podstaw” (syntetyczna): **Wiosłowanie hantlem jednorącz** — ciężar bez zmian przez 8 tygodni; najczęstsza decyzja: OBSERWUJ ×15.
- Kobieta początkująca — „Silna od Podstaw” (syntetyczna): **Wyciskanie hantli na ławce płaskiej** — ciężar bez zmian przez 8 tygodni; najczęstsza decyzja: OBSERWUJ ×14.
- Zawodnik Men’s Physique (syntetyczny): **Unoszenie bokiem hantlami** — ciężar bez zmian przez 8 tygodni; najczęstsza decyzja: DODAJ POWTÓRZENIA ×17.

## Czego ta symulacja NIE pokazuje

- Czy klienci rzeczywiście robią postępy szybciej — model wyniku jest założony, nie zmierzony.
- Jak klienci odbierają komunikaty i pytanie „Jak było?”.
- Jakości techniki (system jej nie ocenia).

To sprawdzi dopiero pilotaż na prawdziwych klientach za zgodą trenera.
