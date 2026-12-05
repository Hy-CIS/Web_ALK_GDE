# Előtte és utána: mi változott a felhasználó számára

Ez az összevetés az „Önálló újdonság” követelményhez készült: a kiinduló alkalmazás és a saját fejlesztés különbségét mutatja. Az „előtte” képek az eredeti, módosítatlan kliensről, az „utána” képek a W04-gyel bővített kliensről készültek, azonos ablakmérettel (1440×900, mobilon 390×844) és ugyanazokkal a mintaadatokkal.

> A képek a fejlesztői teszt-API (mock) mintaadataival készültek, nem valódi AI-kimenettel. A végleges beadandóban ugyanezeket a párokat a valódi rendszerről kell elkészíteni.

## 1. Új menüpont

| Előtte | Utána |
|---|---|
| ![Előtte: áttekintés](screenshots/elotte/02_attekintes.png) | ![Utána: áttekintés új menüponttal](screenshots/utana/01_menu_uj_menuponttal.png) |

Előtte az oldalsávban öt menüpont van (Áttekintés, Új megbeszélés, Átiratok és összesítők, Beszélőprofilok, Rendszerállapot). Utána egy hatodik, saját ikonnal ellátott **Összehasonlítás** menüpont jelenik meg az „Átiratok és összesítők” alatt. Az oldal többi része változatlan: a meglévő funkciókhoz nem nyúltunk.

## 2. Egy megbeszélés helyett kettő, egymás mellett

| Előtte | Utána |
|---|---|
| ![Előtte: egy átirat](screenshots/elotte/03_megbeszeles_atirat.png) | ![Utána: két átirat, kiemelt eltérésekkel](screenshots/utana/04_teszt2_eltero.png) |

Előtte egyszerre egy megbeszélés átirata olvasható; két megbeszélés összevetéséhez kézzel kellett váltogatni. Utána két választóval két saját megbeszélés választható ki, és a két átirat párhuzamos oszlopokban jelenik meg. A csak az „A”-ban szereplő szöveg pirosan áthúzva, a csak a „B”-ben szereplő zöld kiemeléssel látszik, felül pedig összesítő sáv mutatja, hány szó és sor változott („80 új szó, 61 törölt szó, 10 módosult sor”). Az üres kiinduló nézet: [utana/02_osszehasonlitas_ures.png](screenshots/utana/02_osszehasonlitas_ures.png).

## 3. Összesítők összevetése

| Előtte | Utána |
|---|---|
| ![Előtte: egy összesítő](screenshots/elotte/04_megbeszeles_osszesito.png) | ![Utána: két összesítő összevetése](screenshots/utana/05_teszt2_osszesito.png) |

Előtte az összesítő formázott szövegként, egyenként olvasható. Utána az Átirat/Összesítő kapcsolóval a két összesítő nyers szövege vethető össze, így például az új feladatok, a módosult határidők és az új résztvevők azonnal kiemelve látszanak.

## 4. Új kezelési lehetőségek, amelyek előtte nem voltak

- **Azonos szövegek felismerése** ([utana/03_teszt1_azonos.png](screenshots/utana/03_teszt1_azonos.png)): „A két szöveg azonos, nincs eltérés.”, egyetlen hamis kiemelés nélkül.
- **Csak eltérések** szűrő ([utana/10_csak_elteresek.png](screenshots/utana/10_csak_elteresek.png)): az azonos sorok elrejthetők.
- **A és B felcserélése** egy gombbal, **lista frissítése** újratöltés nélkül.
- **Biztonságos megjelenítés** ([utana/06_teszt3_xss.png](screenshots/utana/06_teszt3_xss.png)): a `<script>` és `<img onerror>` szöveg betű szerint látszik, nem fut le; a HTML-nek látszó cím a „B” választóban és az oszlopfejlécben is szövegként jelenik meg.
- **Időpontok**: a választóban és a fejlécben a feltöltés ideje helyi időben, a megbeszélés megadott időpontja („Időpont”) eltolás nélkül látszik. Az eredeti Áttekintés lista ugyanazt a feltöltési időt 1 órával korábbinak mutatja (09:41 a választó 10:41-ével szemben), mert időzóna-jelölés nélkül helyi időként értelmezi; ezt a meglévő nézetet nem módosítottuk (README_W04.md, 9. fejezet).

## 5. Hibahelyzetek kezelése az új nézetben

| Helyzet | Kép | Amit a felhasználó lát |
|---|---|---|
| Az egyik megbeszélés még feldolgozás alatt áll | [07_hiba_feldolgozas_alatt.png](screenshots/utana/07_hiba_feldolgozas_alatt.png) | Sárga figyelmeztetés, a másik oldal olvasható marad. |
| Ugyanaz a megbeszélés mindkét oldalon | [08_hiba_ugyanaz_ketszer.png](screenshots/utana/08_hiba_ugyanaz_ketszer.png) | Figyelmeztetés, nem indul kérés. |
| Az API nem érhető el | [09_hiba_api_nem_elerheto.png](screenshots/utana/09_hiba_api_nem_elerheto.png) | Piros hibaüzenet, a felület használható marad. |
| Másik felhasználó megbeszélése | [13_jogosultsag_404.png](screenshots/utana/13_jogosultsag_404.png) | A szerver 404-et ad, a nézet: „nem található, vagy nem a te fiókodhoz tartozik”. |

## 6. Mobil nézet

| Előtte | Utána |
|---|---|
| ![Előtte: mobil menü](screenshots/elotte/05_mobil_menu.png) | ![Utána: összehasonlítás mobilon](screenshots/utana/11_mobil.png) |

Mobilon (390 px széles) az új nézetben a választók, a gombok és a két oszlop egymás alá rendeződnek; a csere gomb elfordul, a kiemelések ugyanúgy olvashatók.

## Ami nem változott

A bejelentkezés, a feltöltés, a meglévő átirat- és összesítőnézet, a beszélőprofilok és a rendszerállapot változatlanok. A MeetingNotesAPI-n és az OmegaAI-n nem módosítottunk; az új nézet a meglévő olvasó végpontokat használja.
