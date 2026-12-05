# Kiinduló állapot („előtte”) képernyőképei

Az eredeti, módosítatlan MeetingNotes HTML5 kliensről készültek (1440×900, 2× felbontás; a mobil kép 390×844).

- `01_bejelentkezes.png`: a bejelentkező képernyő az e-mail- és jelszómezővel.
- `02_attekintes.png`: az Áttekintés oldal bejelentkezés után. A teljes oldalsávon csak öt menüpont van (Áttekintés, Új megbeszélés, Átiratok és összesítők, Beszélőprofilok, Rendszerállapot), „Összehasonlítás” menüpont nincs.
- `03_megbeszeles_atirat.png`: a „Projektindító megbeszélés” megnyitva, az Átirat fül a beszélőnként időbélyegzett szöveggel.
- `04_megbeszeles_osszesito.png`: ugyanennek a megbeszélésnek az Összesítő füle a formázott összefoglalóval.
- `05_mobil_menu.png`: mobil nézet (390×844), a menügombbal megnyitott oldalsávval.

Megjegyzés: a képek a fejlesztői teszt-API (mock) mintaadataival készültek, NEM valódi AI-kimenettel. A végleges beadandóba ugyanezeket a nézeteket a valódi rendszerről (MeetingNotesAPI + OmegaAI) készült képekkel kell beletenni.
Újra elkészíthetők a tároló gyökeréből: `python3 devtools/baseline_screenshots.py`. A szkript az eredeti klienst a kiinduló commitból (`746adb8`) bontja ki egy ideiglenes mappába (másik mappa: `--original-client MAPPA`), és maga indítja, majd leállítja a fejlesztői teszt-API-t.

A `02_attekintes.png` listájában a „Projektindító megbeszélés” ideje „2026.11.03 09:41”: az eredeti kliens a lista időzóna-jelölés nélküli UTC idejét helyi időként jeleníti meg (lásd README_W04.md, 9. fejezet). A „Biztonsági teszt” mintamegbeszélés címe szándékosan HTML-nek látszik; az eredeti lista is szövegként mutatja.
