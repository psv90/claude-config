# Mody Claude Code

Moje mody do Claude Code (marketplace `mody-olka`), styl odpowiedzi `punkty` i globalny `CLAUDE.md`.

## Mody

| Mod | Co robi | Działa u każdego? |
|---|---|---|
| `swieta` | Świąteczny wygląd zakładki Code: zimowa noc, padający śnieg, choinki, lampki, a po włączeniu dźwięku motywu dzwoneczek na koniec odpowiedzi. | tak, w aplikacji (terminal nie rysuje motywów) |
| `pasek-boczny` | Jeden panel w prawym pasku: pamięć projektu, cache i limity, postęp zadania, agenci, prompty na później i „Co dalej?”. Od 16 listopada do 14 grudnia sam robi się świąteczny, a od 28 grudnia sylwestrowy (opcja `motyw`). | tak |
| `otworz-plik` | Nad polem wpisywania pliki z ostatniej odpowiedzi z przyciskami „Otwórz” i „Pokaż w folderze”. | Windows |
| `stretch-zasady` | Zasady pisania krótkich odpowiedzi, które rozwija się kliknięciem. Działa razem z modem `cc-stretch` (instalacja niżej). | tak, z `cc-stretch` |
| `cache-bar` | Linia nad promptem: odliczanie cache, zajęty kontekst, limity 5h/7d, przycisk handoff powyżej 50% kontekstu. | tak |
| `cache-tax` | W przerwach podtrzymuje ciepły cache i raz zatrzymuje zimne wysłanie, pokazując jego koszt. `/cache-tax` - dziennik. | tak |
| `progres-bar` | Pasek ładowania z listy zadań Claude'a: procent, etap X z Y, krok w toku, czas do końca. | tak |
| `co-dalej` | Pod zakończonym zadaniem trzy propozycje usprawnień, klawisze 1-3 je wysyłają. | tak |
| `later` | `/later` - notatnik promptów na później, osobny dla każdego projektu. Leży w `local-mods/later`. | tak |

## Instalacja

```bash
git clone https://github.com/psv90/claude-config.git
claude plugin marketplace add ./claude-config
claude plugin install cache-bar@mody-olka --scope user
```

- Każdy mod z `plugins/` instaluje się tak samo: `claude plugin install <mod>@mody-olka --scope user`.
- `later` ma osobny marketplace: `claude plugin marketplace add ./claude-config/local-mods/later`, potem `claude plugin install later@local-mods --scope user`.
- Krótkie odpowiedzi z rozwijaniem: `claude plugin marketplace add pro-vi/cc-stretch`, potem `claude plugin install cc-stretch@cc-stretch --scope user` i `claude plugin install stretch-zasady@mody-olka --scope user`. Mod `cc-stretch` jest autorstwa pro-vi (licencja MIT), dlatego nie ma go w tej paczce.
- Po instalacji uruchom nową sesję.

## Ustawienia

- `ustawienia/CLAUDE.md` - kopia `~/.claude/CLAUDE.md`.
- `ustawienia/output-styles/punkty.md` - kopia `~/.claude/output-styles/punkty.md`. Wrzuć ją do tego samego folderu u siebie i wybierz styl `punkty`.
