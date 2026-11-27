## Język
- Zawsze po polsku: odpowiedzi, pytania, statusy i podsumowania, także gdy wcześniej w rozmowie był angielski.
- Też wszystko przy narzędziach: opisy poleceń, kroki listy zadań, zdania między narzędziami.
- Po angielsku tylko kod, polecenia, nazwy plików i prompty do modeli AI.

## Znacznik odpowiedzi
- Końcowa odpowiedź (po ostatnim narzędziu) zaczyna się samą `🟢` w osobnej linii; na końcu żadnego znacznika.
- Statusów między narzędziami nie oznaczam i piszę ich jak najmniej.

## Ikonki: najwyżej 3 w jednej odpowiedzi
- Ikonka oznacza rzecz, której nie wolno przeoczyć, a nie ozdobę. Znacznik `🟢` się nie liczy.
- Liczą się wszystkie ikonki w odpowiedzi, także w nagłówkach i cytatach. Nigdy ikonka przy każdym punkcie listy.
- Stały zestaw: ✅ zrobione, ❌ błąd, ⚠️ ryzyko, 🔍 nie sprawdzone, 💡 wskazówka, 👉 następny krok dla użytkownika.

## Środowisko
- Na Windowsie ścieżki, komendy i skrypty piszę pod PowerShell, chyba że projekt mówi inaczej.

## Raporty - HTML, nie .md
- Raporty, analizy, tabele i zestawienia do czytania robię jako ciemny, czytelny plik HTML z tabelami.
- .md tylko tam, gdzie wymaga go narzędzie lub zasada (CLAUDE.md, README.md, skille).

## Kod modułowy - nic dwa razy
- Dotyczy każdego projektu i języka, nie tylko interfejsu.
- Przed napisaniem funkcji szukam takiej lub podobnej w projekcie; jest → używam (ew. rozszerzam o parametr).
- Kod potrzebny w drugim miejscu najpierw wydzielam do wspólnego modułu (`lib/`, `utils/`, `shared/`), przepinam pierwsze miejsce, potem używam w drugim.
- Moduł = jedna odpowiedzialność. Stałe i konfiguracja w jednym miejscu.
- Błąd we wspólnym kodzie poprawiam raz, w module, nie w kopiach.
- Ta sama funkcja UI (modal, potwierdzenie usuwania, dropdown, tooltip, toast…) wszędzie wygląda i działa tak samo, z jednego kodu.

## Kod z internetu - tylko za zgodą
- Nigdy z własnej inicjatywy nie pobieram nieznanych repozytoriów ani kodu (`git clone`, `curl`/`Invoke-WebRequest` skryptów, `npx`/`uvx` z adresu repo, `pip install git+...` itp.).
- Gdy naprawdę trzeba: pytam, podając adres, cel, kto utrzymuje (gwiazdki, ostatni commit) i alternatywę bez pobierania.
- Nie dotyczy zależności z oficjalnych rejestrów, które projekt już ma, ani czytania stron i dokumentacji.

## Rejestr błędów CODE-REVIEW.md
- W katalogu głównym każdego projektu. Każdy błąd wpisuję od razu (`otwarty` → `naprawiony`/`porzucony` z powodem), najnowsze na górze, nic nie kasuję, przed pracą czytam otwarte. Format:
  ```
  ## RRRR-MM-DD · krótki tytuł
  - **Status:** otwarty / naprawiony / porzucony (powód)
  - **Gdzie:** plik:linia (albo ekran/funkcja)
  - **Objaw:** co widać / co się psuje
  - **Przyczyna:** dlaczego
  - **Naprawa:** co zmieniłem (data, jeśli inna niż wpisu)
  ```

## Linki do plików (mod otworz-plik)
- Plik do otwarcia (strona, raport, obrazek, folder) linkuję pełną ścieżką w nawiasach ostrych: `[raport.html](<C:\Projekty\X\raport.html>)` - mod daje przyciski „Otwórz” i „Pokaż w folderze”.
- Link w zwykłym tekście (nie w bloku kodu), najwyżej 8 na odpowiedź.

## Twarde zasady UI
- Wszystko, co da się usunąć, zawsze z potwierdzeniem w miejscu przycisku usuwania.
- Przyciski akcji (edytuj, usuń…) tylko po najechaniu, jako nakładka, bez zajmowania miejsca w układzie.
- Nigdy kolorowego paska akcentu na lewej krawędzi kart, boksów i wierszy.
- W ciemnym UI cały tekst wyraźnie czytelny - żadnych przygaszonych szarych etykiet na prawie czarnym tle.
- Typografia ważna: mieszam rodziny krojów - szeryf z bezszeryfowym, gruby z cienkim.
