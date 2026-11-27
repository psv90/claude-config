# otworz-plik

Mod do Claude Code (aplikacja desktopowa, zakładka Code, i terminal). Gdy ostatnia odpowiedź Claude'a linkuje pliki lokalne w markdownie, np. `[cv-2-strony.html](cv-2-strony.html)`, nad polem wpisywania stoi pasek z wierszem dla każdego pliku i dwoma przyciskami:

- **Otwórz** - plik w domyślnym programie Windows (HTML w przeglądarce, PDF w czytniku, folder w Eksploratorze),
- **Pokaż w folderze** - Eksplorator z zaznaczonym plikiem (`explorer.exe /select,<pełna ścieżka>`).

## Jak działa

- `turn.complete` zbiera pliki z odpowiedzi, a `ui.render` na `AbovePrompt` rysuje pasek (znika, gdy Claude pracuje). Pod samą odpowiedzią przyciski się nie trzymały, bo cc-stretch rysuje odpowiedzi ze stretchami sam i nie przekazuje ich dalej.
- Ścieżki względne liczone są od folderu sesji (root, potem cwd), a gdy tam pliku nie ma - od folderów ze ścieżek, które padły w rozmowie (folder dodany do sesji); obsługuje też ścieżki bezwzględne, `file:///`, `%20`, `<ścieżka ze spacjami>` i numery linii (`plik.ts:42`).
- Pomija linki do stron (`http`), kotwice aplikacji (`#terminal/…`), obrazki `![...]` i pliki, których nie ma na dysku.
- Najwyżej 8 plików na blok odpowiedzi.
- Nie zużywa tokenów, niczego nie zapisuje.

## Ograniczenia

- Pasek pokazuje pliki z ostatniej wiadomości, która miała pliki (najnowsze na dole). Wcześniejsze są schowane pod przyciskiem „▸ Stare pliki (n)” (najwyżej 20). Odpowiedź bez plików niczego nie zmienia, a pasek stoi także w trakcie pracy Claude'a. Po przeładowaniu modów lista zaczyna się od nowa.

## Testy

```bash
claude plugin test .
```

Ikona: `python ikona.py` rysuje `.claude-plugin/icon.png` i `ikona-podglad.png`.
