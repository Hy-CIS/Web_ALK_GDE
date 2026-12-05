# Bemutató forgatókönyv

## A) Közös funkcióbemutató videó (kb. 2 perc)

**Előkészítés a felvétel előtt (nem kerül a videóba):**

- Fut az OmegaAI, a MeetingNotesAPI (`http://localhost:5200`) és a kliens (`START_HTML5.bat`, `http://localhost:5500`). A **valódi rendszert** vesszük fel, nem a fejlesztői teszt-API-t.
- A tesztfiókban legalább ezek a kész feldolgozások vannak: ugyanaz a felvétel kétszer (T1), két hasonló, de eltérő felvétel (T2), egy rövid teszt-MP3 feltöltése HTML-nek látszó címmel: `Biztonsági teszt <img src=x onerror=alert(1)>` (T3).
- A „kiinduló alkalmazás” részhez az eredeti, módosítatlan kliens is fut egy másik lapon vagy porton. **[CSAPAT DÖNTI EL]** Az eredeti kliens kibontható a tárolóból: `git archive --format=zip -o ..\eredeti_kliens.zip 746adb8 MeetingNotes_HTML5`, majd a ZIP kicsomagolása egy külön mappába; ügyeljünk arra, hogy ugyanazon a hostnéven fusson, mint az API (lásd README 4. fejezet), és az API CORS-beállítása engedje az eredetét.
- Böngésző 100%-os nagyítással, teljes képernyőn; a felugró értesítések eltűnése után váltsunk jelenetet.
- Egy terminál kész a `node --test` futtatására, és a `tests/compare.test.html` meg van nyitva egy lapon.

| Idő | Mit mutatunk, mire kattintunk | Mit mondunk |
|---|---|---|
| 0:00–0:12 | Az **eredeti** kliens Áttekintés oldala; az egér végigmegy az öt menüponton, majd egy megbeszélés megnyitása. | „Ez a kiinduló MeetingNotes webkliens. Egyszerre csak egy megbeszélés átiratát vagy összesítőjét lehet megnézni, összehasonlító nézet nincs.” |
| 0:12–0:22 | Váltás a **saját** kliensre. Az oldalsávban az új **Összehasonlítás** menüpont, kattintás rá. | „A mi fejlesztésünk, a W04, egy új Összehasonlítás képernyő. A választólistákban csak a bejelentkezett felhasználó saját megbeszélései vannak, címmel és dátummal.” |
| 0:22–0:40 | **T1:** „A” és „B”: ugyanannak a felvételnek a két feldolgozása, Átirat, **Összehasonlítás**. Rámutatás az összesítő sávra. | „Első kötelező teszt: két azonos átirat. A rendszer kiírja, hogy a két szöveg azonos, és sehol nincs hamis kiemelés, mert összehasonlítás előtt egységesítjük a sorvégeket, a szóközöket és az ékezetek kódolását.” |
| 0:40–1:05 | **T2:** „B” átállítása a hasonló, de eltérő megbeszélésre, **Összehasonlítás**. Rámutatás egy piros és egy zöld kiemelésre, majd a számokra. **Csak eltérések** bekapcsolása, majd kikapcsolása. Kapcsoló: **Összesítő**. | „Második teszt: eltérő szövegek. Bal oldalon pirosan áthúzva az, ami csak az A-ban van, jobb oldalon zölden az új rész. Előbb soronként, majd a módosult sorokon belül szavanként hasonlítunk, ezért csak a ténylegesen megváltozott szavak színesek. A Csak eltérések kapcsoló elrejti az azonos sorokat, és ugyanez működik az összesítőkre is.” |
| 1:05–1:22 | **T3:** „B”: a HTML-nek látszó című megbeszélés, **Összehasonlítás**. Ránagyítás a választóra és az oszlopfejlécre, ahol a `<img …>` szöveg betű szerint látszik. | „Harmadik teszt: HTML-nek látszó tartalom. A cím és a szöveg csak sima szövegként kerül az oldalra, textContent-tel, innerHTML-t nem használunk. Látszik a kód, de nem fut le, és nem jelenik meg felugró ablak.” |
| 1:22–1:38 | **Hibahelyzet (egy választandó):** „A” és „B” ugyanaz a megbeszélés, **Összehasonlítás** (figyelmeztetés). Alternatíva: egy éppen feldolgozás alatt álló felvétel kiválasztása. | „Hibakezelés: ha mindkét oldalon ugyanazt választjuk, a nézet figyelmeztet, és kérést sem küld. Ha az egyik eredmény még készül, ezt barátságos üzenet jelzi, a másik oldal pedig olvasható marad. A szerver 404-et ad, ha valaki más felhasználó azonosítóját próbálja lekérni.” |
| 1:38–1:55 | Terminál: `node --test` (25/25 sikeres). Majd a `tests/compare.test.html` lap: „Mind a 11 teszt sikeres.” | „A logikát 25 automatikus egységteszt ellenőrzi, köztük a három kötelező teszt és az időzóna-kezelés, és van egy szerver nélkül megnyitható böngészős tesztoldal is. Minden teszt zöld.” |
| 1:55–2:05 | Vissza az Összehasonlítás képernyőre. | „Összefoglalva: két saját megbeszélés egymás mellett, kiemelt eltérésekkel, biztonságos megjelenítéssel és kulturált hibakezeléssel, a meglévő API-ra építve.” |

Tipp: ha a videó hosszabb lenne 2 percnél, a T2 összesítő részét és a Csak eltérések kapcsolót lehet rövidíteni. A hibahelyzetből elég egy.

## B) Egyéni Elevator Speech videók (60–90 másodperc, tagonként)

Minden csapattag külön videót készít. Javasolt felépítés:

| Idő | Rész | Tartalom |
|---|---|---|
| 0:00–0:15 | **Cél** | Mi a probléma, és mit old meg a W04 (két saját megbeszélés összevetése egymás mellett, kiemelt eltérésekkel). |
| 0:15–0:40 | **Eredmény** | A működő funkció egy-két mondatban, lehetőleg egy rövid képernyőrészlettel (például a T2 eredménye). |
| 0:40–1:15 | **Saját hozzájárulás** | Konkrétan mit csináltál: melyik fájl vagy rész, milyen döntés, milyen teszt. Mi volt a legnehezebb, és hogyan oldottad meg. |
| 1:15–1:30 | **Zárás** | Mit tanultál, vagy mit fejlesztenél tovább. |

### Tag 1: [NÉV, NEPTUN-KÓD]

- Cél: [1–2 mondat]
- Eredmény: [mit mutatsz]
- Saját hozzájárulás: [például: a diff logika és az egységtesztek, `js/compare-core.js`, `tests/compare-core.test.js`]
- Zárás: [1 mondat]

### Tag 2: [NÉV, NEPTUN-KÓD]

- Cél: [1–2 mondat]
- Eredmény: [mit mutatsz]
- Saját hozzájárulás: [például: a felület és az API-bekötés, `js/app.js` W04 része, `index.html`]
- Zárás: [1 mondat]

### Tag 3: [NÉV, NEPTUN-KÓD]

- Cél: [1–2 mondat]
- Eredmény: [mit mutatsz]
- Saját hozzájárulás: [például: stílusok és mobil nézet, `css/site.css` W04 blokk; akadálymentesség]
- Zárás: [1 mondat]

### Tag 4: [NÉV, NEPTUN-KÓD]

- Cél: [1–2 mondat]
- Eredmény: [mit mutatsz]
- Saját hozzájárulás: [például: tesztelés a valódi rendszeren, képernyőképek, README és tesztdokumentáció]
- Zárás: [1 mondat]

A fenti feladatfelosztás csak minta: mindenki a valóban általa végzett munkát mondja el.
