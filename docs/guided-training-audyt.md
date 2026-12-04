# Progress Guided Training — audyt specyfikacji vs. kod (4.12.2026)

Audyt kodu (nie testy z użytkownikami). Persony z §3 specyfikacji to **symulacje**, nie prawdziwi ludzie.

| § | Wymaganie | Stan w kodzie | Gdzie |
|---|---|---|---|
| 5 | 3 poziomy prowadzenia w jednym interfejsie, zmiana przez trenera i klienta | jest | `coach-guide.js` (Prowadź mnie / Tylko najważniejsze / Samodzielnie), `client.guideMode`, `client.guidePrefs` |
| 6 | Dzisiaj: jeden przycisk, wiadomość trenera, zadania, spotkanie, regularność, 5 zakładek | jest | `client-today.js` (wariant C) |
| 6 | „Kontynuuj trening” po rozpoczęciu | jest (od 4.12 „Kontynuuj trening”) | `csTodayState` |
| 7 | Ekran ćwiczenia: głośnik, mikrofon, historia, duży film, seria k z n, ciężar, powtórzenia, jedno CTA, auto-przerwa | jest | `cwSimpleExerciseHTML` (`.cs-ex-film`) |
| 8 | Przerwa: odliczanie, następna seria z ciężarem i powtórzeniami, ±15 s, pomiń, 5 s głosem, bez auto-zaliczenia serii | jest | `csRestHTML`, `cwRestNextDelay`, `pvCountdown` |
| 9 | Progress Voice: wyciszenie 1 klik, same wibracje, częstotliwość, mniej motywacji, zapamiętanie | jest | `client-voice.js` (`PV_FREQS`, `motivation`), `csRestSignalToggle` |
| 10 | Offline, synchronizacja, wznowienie, ostatni ciężar, zamienniki, cofnij serię, nie wygaszaj ekranu | jest | `client-offline.js`, `cwUndoLastSet`, `cwPickSet`, `csAwakeToggle` |
| 11 | Adaptacja: pełne instrukcje na początku, mniej później, nowe ćwiczenie = znów instrukcja | jest | `cgSettings`, `pl_guide_seen_v1` |
| 12 | Sytuacje problemowe | **częściowo → uzupełnione** | `client-help.js` (ten PR) |

## Co dodaje ten PR (§12)
„Pomoc i opcje” → **„Mam problem — pomóż mi”**: 9 sytuacji, każda z 1 główną akcją, bez nowej logiki zapisu:

- nie wiem, jak → Technika;
- **nie wiem, jaki ciężar** (nowe): ostatni wynik, propozycja trenera, zasada „2–3 w zapasie”, „Zacznij lżej” (tylko bieżąca seria);
- sprzęt zajęty → zamiana / „zrób najpierw następne” / pomiń z powodem;
- **za trudne** (nowe): zmniejsz ciężar pozostałych serii, mniej powtórzeń, zamiana, pomiń „Za trudne”, przy bólu — „Zgłoś ból”;
- ból → istniejący panel „Zgłoś ból” (bez zachęty do kontynuowania);
- pomyłka w zapisie → cofnij / popraw serię k;
- muszę przerwać → zapis do wznowienia;
- bez internetu → wyjaśnienie, liczba wiadomości w kolejce;
- **potrzebuję trenera** (nowe): pytanie do czatu przez kolejkę telefonu (`msg_help_…`), bez sieci wyśle się samo.

Zmiany ciężaru i pytania zapisują się w `cw.helpLog` (lokalnie, nie wysyłane osobno).

## Czego NIE zrobiono / do decyzji
- Etap 5–6 specyfikacji (3 warianty wizualne) — ekran ćwiczenia i Dzisiaj przeszły już tę ścieżkę (warianty A/B/C, makieta 3.12); bez nowych wariantów.
- Testy UI (`test_client_help_ui.js`) uruchamia CI — lokalnie nie było można postawić serwera.
- `cw.helpLog` nie trafia jeszcze do podsumowania dla trenera.
- Push „pytanie z treningu” dla trenera korzysta z ogólnego `trainerMessagePush` (typ „wiadomość”).
