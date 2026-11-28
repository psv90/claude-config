# Mody Claude Code

Moje mody do Claude Code (marketplace `mody-olka`), styl odpowiedzi `punkty` i globalny `CLAUDE.md`.

## Instalacja jednym poleceniem

Wklej do Claude Code (pole wpisywania w aplikacji albo w terminalu):

```
/plugin install wszystkie --marketplace psv90/claude-config
```

- Claude zapyta, czy dodać ten katalog modów, i pokaże okno instalacji: wybierz „user” (wszystkie projekty) i zatwierdź.
- Z terminala bez pytań: `claude plugin install wszystkie --marketplace psv90/claude-config`.
- Po instalacji otwórz nową sesję.

## Co instaluje „wszystkie”

| Mod | Co robi |
|---|---|
| `swieta` | Świąteczny wygląd zakładki Code: zimowa noc z padającym śniegiem i choinkami, złota bombka i plakietka „Ho ho ho!” na początku odpowiedzi Claude'a, pod Twoim dymkiem zaspa z soplami lodu i prezentem, a po włączeniu dźwięku motywu dzwoneczek na koniec odpowiedzi. Terminal nie rysuje motywów. |
| `pasek-boczny` | Jeden panel w prawym pasku: pamięć projektu, cache i limity, postęp zadania, agenci, prompty na później i „Co dalej?”. Od 16 listopada do 14 grudnia sam robi się świąteczny (girlanda z lampkami na gwoździach, sekcje na kartach, na dole dzieci rzucające się śnieżkami), a od 28 grudnia sylwestrowy (opcja `motyw`). |
| `otworz-plik` | Nad polem wpisywania pliki z ostatniej odpowiedzi z przyciskami „Otwórz” i „Pokaż w folderze” (Windows). |
| `zasady` | Przy starcie sesji wpisuje do Twojego globalnego `~/.claude/CLAUDE.md` uniwersalne zasady pracy: odpowiedzi po polsku, znacznik 🟢 na początku odpowiedzi, najwyżej 3 ikonki w odpowiedzi, kod bez powtórzeń, rejestr błędów `CODE-REVIEW.md`, linki do plików i zasady wyglądu. Twoja treść pliku zostaje; zasady leżą w bloku między znacznikami `mody-olka:zasady` i nowa wersja moda go podmienia. Działają od kolejnej sesji. Po odinstalowaniu moda usuń ten blok ręcznie. |
| `stretch-zasady` + `cc-stretch` | Krótkie odpowiedzi, które rozwijasz kliknięciem. `cc-stretch` to mod autorstwa pro-vi (licencja MIT, github.com/pro-vi/cc-stretch), doinstalowuje się sam, prosto z jego repozytorium. |

## Mody do zainstalowania osobno

Robią to samo co części prawego panelu, tylko w innym miejscu, więc nie łącz ich z `pasek-boczny`. Każdy instaluje się poleceniem `/plugin install <mod> --marketplace psv90/claude-config`.

| Mod | Co robi |
|---|---|
| `cache-bar` | Linia nad promptem: odliczanie cache, zajęty kontekst, limity 5h/7d. |
| `cache-tax` | W przerwach podtrzymuje ciepły cache i raz zatrzymuje zimne wysłanie, pokazując jego koszt. |
| `progres-bar` | Pasek ładowania z listy zadań Claude'a: procent, etap X z Y, krok w toku. |
| `co-dalej` | Pod zakończonym zadaniem trzy propozycje usprawnień, klawisze 1-3 je wysyłają. |
| `later` | `/later` - notatnik promptów na później, osobny dla każdego projektu. |

## Ustawienia

- `ustawienia/output-styles/punkty.md` - styl odpowiedzi w punktach. Wrzuć go do `~/.claude/output-styles/` i wybierz styl `punkty`.
