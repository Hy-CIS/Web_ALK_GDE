# Leadási ellenőrzőlista (W04)

Határidő: **2026. december 13. (vasárnap)**. Beküldés e-mailben: jakab.david@gde.hu.

Jelölés: ☑ kész, ☐ a csapatnak még el kell végeznie.

## 1. Kötelező leadandók

| # | Követelmény (forrás) | Állapot | Hol teljesül | Teendő |
|---|---|---|---|---|
| 1 | Teljes, fordítható forráskód: Git URL vagy ZIP (teljesítési feltételek 3.; katalógus „Leadás és értékelés”) | ☑ forrás kész / ☐ csomagolás | A Git-tároló gyökere: `MeetingNotes_HTML5/` (build nem kell, statikus kliens), `docs/`, `devtools/`, gyökér `README.md`, `.gitignore` (titkok, build-kimenet, naplók, SQLite, hangfájlok kizárva) | ☐ Git URL vagy ZIP elkészítése (ZIP: `git archive --format=zip -o w04.zip HEAD`). ☐ Leadás előtt `git ls-files` átnézése: nincs benne titok (`private/`, kulcs, token, SQLite, hangfájl). |
| 2 | README: telepítés, indítás, API-konfiguráció, tesztelés, programverziók | ☑ | Gyökér [README.md](../README.md) és [README_W04.md](README_W04.md) 3–7. fejezet; a 4. fejezet a csapat gépén végigjárt telepítési sorrendet írja le, hibaelhárítással | Nincs. |
| 3 | Legalább 3 bemutatott teszteset, köztük egy hibás működési helyzet (a W04-ben a 3 kötelező teszt) | ☑ mockon / ☐ valódi rendszeren | [TESZTEK_W04.md](TESZTEK_W04.md): T1–T3, H1–H5, A1–A2 | ☐ T1–T3 és legalább egy H-eset kézi végrehajtása a valódi rendszeren, a „Valós rendszeren” oszlop kitöltése. |
| 4 | 2–4 képernyőkép vagy rövid funkcióbemutató | ☑ mockon / ☐ valódi rendszeren | `screenshots/elotte/` (5 kép), `screenshots/utana/` (13 kép), [ELOTTE_UTANA.md](ELOTTE_UTANA.md) | ☐ A legfontosabb képek (legalább: új menüpont, T1, T2, T3, egy hibaeset) újrakészítése a valódi rendszerről, mert a mostaniak mintaadattal (mock) készültek. ☐ Funkcióbemutató videó felvétele a [BEMUTATO_FORGATOKONYV.md](BEMUTATO_FORGATOKONYV.md) A) része szerint. |
| 5 | A saját módosítások rövid összefoglalása, módosított fájlok leírása | ☑ | [MODOSITOTT_FAJLOK.md](MODOSITOTT_FAJLOK.md); README 2. fejezet; `git diff 746adb8 HEAD` | Nincs. |
| 6 | „Önálló újdonság”: a bemutatóban a kiinduló alkalmazás és a saját fejlesztés különbsége | ☑ dokumentálva / ☐ videóban | [ELOTTE_UTANA.md](ELOTTE_UTANA.md); forgatókönyv 0:00–0:22 | ☐ A videóban az eredeti kliensről indulni. |
| 7 | Egyéni Elevator Speech videó minden tagtól (cél, eredmény, saját hozzájárulás) | ☐ | Vázlat: [BEMUTATO_FORGATOKONYV.md](BEMUTATO_FORGATOKONYV.md) B) rész | ☐ Tagonként 60–90 s videó; a forráskóddal együtt elküldeni. |
| 8 | Előzetes jelentkezés e-mailben (tantárgy, kurzus, feladatkód és cím, nevek, Neptun-kódok) | ☐ | | ☐ Ha még nem ment el: „W04: Két megbeszélés összehasonlítása”, kurzus (pl. LA60), tagok neve és Neptun-kódja. |
| 9 | A megoldás értése és megvédése | ☐ | Útmutatók tagonként | ☐ Minden tag nézze át a `compare-core.js` és az `app.js` W04 részét, hogy kérdésre el tudja magyarázni. |
| 10 | Adatvédelem: nincs éles API-kulcs, jelszó, bizalmas hangfelvétel, személyes adat a nyilvános tárolóban | ☑ a tárolóban jelenleg nincs ilyen fájl | README 8. fejezet | ☐ Leadás előtt `git ls-files` átnézése. ☐ A valódi bemutatóhoz csak saját, nem bizalmas tesztfelvétel. ☐ A mock tesztjelszava (`Teszt1234!`) csak a mockban létező kitalált fiókhoz tartozik; a valódi fiók jelszava ne kerüljön a dokumentációba. |

## 2. W04 elfogadási feltételek

| Feltétel (katalógus, W04) | Állapot | Hol teljesül |
|---|---|---|
| Új Összehasonlítás képernyő két kiválasztóval | ☑ | `index.html` `data-view="compare"`; kép: `utana/02` |
| Két lekérdezés, párhuzamos oszlopok | ☑ | `app.js` `fetchCompareSide`, `Promise.all`; képek: `utana/03`, `04` |
| Két külön megbeszélés kiválasztása, címe/dátuma jól látható | ☑ | Választó: „Cím · dátum”; fejléc: cím, „Időpont”, „Feltöltve”, állapot; H2 tiltja az azonosat |
| Szövegszintű eltérések jelzése (sor- és szószintű diff) | ☑ | `compare-core.js` `compareTexts` (jsdiff 5.2.0, helyben) |
| Biztonságos HTML-megjelenítés | ☑ | `renderLines`: `createElement` + `textContent`; T3, A1, A2 |
| Hiányzó vagy feldolgozás alatt álló eredmény kulturált kezelése | ☑ | `classifyAvailability`, `availabilityMessage`; H1, H5 |
| Kötelező teszt 1: azonos szövegeknél nincs hamis eltérés | ☑ mock / ☐ valódi | T1 |
| Kötelező teszt 2: változás olvashatóan kiemelt | ☑ mock / ☐ valódi | T2 |
| Kötelező teszt 3: HTML-kód nem hajtódik végre | ☑ mock / ☐ valódi | T3 |

## 3. A 100 pontos értékelési szempontok

| Terület | Pont | Mivel támasztjuk alá | Teendő |
|---|---|---|---|
| Működő új funkció | 40 | Összehasonlítás nézet; T1–T3; `utana/` képek; Playwright-futások: 30/30 (képek), 31/31 (`e2e_fo.py`), 12/12 (`e2e_hibaagak.py`), 12/12 (regresszió) | ☐ Bemutatás a valódi rendszeren (videó). |
| Helyes HTTP/API-szerződés | 20 | Csak létező végpontok (`GET /api/meetings`, `/{id}`, `/{id}/transcript`, `/{id}/summary`); előbb állapot, csak kész eredménynél szöveg; `text/plain` ellenőrzése; `credentials: 'include'`; azonosító-ellenőrzés és `encodeURIComponent`; README 5. fejezet | ☐ A valódi API-val egyszer végignézni a Network fülön a kéréseket. |
| Hibakezelés és adatvédelem | 15 | 401/404/503/504/hálózati hiba magyar üzenettel; H1–H5; versenyhelyzet-védelem; `resetCompare()` kijelentkezéskor, újratöltés újrabejelentkezéskor; tulajdonosi 404 (H4, `utana/13`); README 8. fejezet | ☐ H4 megismétlése két valódi fiókkal. |
| Kódminőség, kommentek | 15 | Tiszta modul és UI-bekötés szétválasztva; magyar kommentek a döntéseknél; nincs `innerHTML` az új kódban; külön CSS-blokk; `<del>`/`<ins>` szemantikus jelölés; 21 egységteszt (időzóna-tesztekkel); 12 tematikus, magyar üzenetű W04-commit a kiinduló commit után | ☐ Döntés a Git-szerzőről (lásd alább). |
| README, tesztek, bemutató | 10 | README_W04.md, TESZTEK_W04.md, tesztkimenetek, képek, forgatókönyv | ☐ Videó és Elevator Speech; valódi képek. |

## 4. A csapat egyéb teendői

- ☐ **Nevek és Neptun-kódok**: README 10. fejezet táblázata, Elevator Speech vázlatok, e-mail.
- ☐ **Leadási forma**: ZIP a teljes forráskóddal és a `docs/` mappával (a kiírás szerint a ZIP elfogadott), a `private/`, adatbázis- és hangfájlok nélkül.
- ☐ **Valós rendszeres képek**: legalább 2–4 kép a valódi MeetingNotesAPI + OmegaAI rendszerről; a mockos képeket vagy cseréljük, vagy egyértelműen „fejlesztői mintaadat” felirattal hagyjuk meg.
- ☐ **Videók**: funkcióbemutató (kb. 2 perc) és tagonként egy Elevator Speech.
- ☐ **E-mail**: tárgyban a tantárgy, a feladatkód (W04) és a csapat; a levélben a Git URL vagy a ZIP, a videók (vagy letöltési linkjük), a tagok neve és Neptun-kódja. Határidő: 2026.12.13.
- ☑ **Fejlesztői segédletek**: a `devtools/` (mock, E2E- és képkészítő szkriptek) a tárolóban van; a README 7.4 fejezete jelzi, hogy nem része az értékelt funkciónak.
