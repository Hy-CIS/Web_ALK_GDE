# W04: Két megbeszélés összehasonlítása (MeetingNotes HTML5 kliens)

Webalkalmazás-fejlesztés beadandó, 2026. A kiinduló Omega MeetingNotes HTML5 webklienst egy új **Összehasonlítás** nézettel bővítettük: a bejelentkezett felhasználó két saját megbeszélésének átirata vagy összesítője két párhuzamos oszlopban jelenik meg, sor- és szószintű különbségjelöléssel, biztonságos (`textContent` alapú) megjelenítéssel és magyar nyelvű hibakezeléssel. A fejlesztés csak a klienst érinti; a MeetingNotesAPI és az OmegaAI változatlan.

## A tároló felépítése

| Mappa / fájl | Tartalom |
|---|---|
| `MeetingNotes_HTML5/` | A módosított kliens (build nélküli statikus webalkalmazás), benne a tesztek (`tests/`). |
| `docs/` | A beadandó dokumentációja, a tesztkimenetek és az előtte/utána képek. |
| `devtools/` | Fejlesztői eszközök: fejlesztői teszt-API (mock, **nem valódi AI**), E2E- és képkészítő szkriptek. Nem része az értékelt funkciónak. |

A kiinduló állapot az első commit (`746adb8`, az eredeti kliens); a saját fejlesztés: `git diff 746adb8 HEAD -- MeetingNotes_HTML5`.

## Dokumentáció

- [docs/README_W04.md](docs/README_W04.md): a részletes leírás (követelmények, telepítés és indítás a valódi rendszeren, API-konfiguráció, használat, tesztelés, biztonság, ismert korlátok).
- [docs/MODOSITOTT_FAJLOK.md](docs/MODOSITOTT_FAJLOK.md): a módosított és új fájlok, tervezési döntések.
- [docs/TESZTEK_W04.md](docs/TESZTEK_W04.md): tesztdokumentáció (T1–T3, H1–H5, automatikus tesztek).
- [docs/ELOTTE_UTANA.md](docs/ELOTTE_UTANA.md): a kiinduló és a bővített kliens összevetése képekkel.
- [docs/BEMUTATO_FORGATOKONYV.md](docs/BEMUTATO_FORGATOKONYV.md): a videós bemutató forgatókönyve.
- [docs/LEADASI_ELLENORZO.md](docs/LEADASI_ELLENORZO.md): leadási ellenőrzőlista.

## Gyors indítás

Valódi rendszeren (Windows): OmegaAI és MeetingNotesAPI a [docs/README_W04.md 4. fejezete](docs/README_W04.md#4-telepítés-és-indítás-a-valódi-rendszeren) szerint, majd a `MeetingNotes_HTML5` mappában `START_HTML5.bat`, és a böngészőben <http://localhost:5500>.

Tesztek:

```bash
cd MeetingNotes_HTML5 && node --test          # 25 egységteszt (Node 18+, külső csomag nélkül)
# böngészős tesztoldal: MeetingNotes_HTML5/tests/compare.test.html megnyitása dupla kattintással
python3 devtools/e2e_fo.py                     # E2E a fejlesztői teszt-API-val (Python Playwright kell)
```
