# W04 tesztdokumentáció

Ez a dokumentum a W04 „Két megbeszélés összehasonlítása” fejlesztés tesztjeit írja le: a három kötelező tesztet (T1–T3), a hibahelyzeteket (H1–H5) és az automatikus teszteket (A1–A4).

## Végrehajtási környezet

| Tétel | Érték |
|---|---|
| Végrehajtás dátuma | 2026.11.18 |
| Kliens | `MeetingNotes_HTML5`, verzió `v1.7.4-rc2-single-key-ui3-w04-2` (a kliens utolsó módosítása: `40b548f`) |
| Háttér | **Fejlesztői teszt-API (mock)**, `devtools/mock-api/`, mintaadatokkal. **Nem valódi AI-kimenet.** Az időformátumok a valódi szerződést követik: lista `time` naiv UTC 7 tizedesjeggyel, `created_at_utc` `+00:00` eltolással, `started_at` naiv helyi idő. |
| Böngésző | Chromium 153 (Python Playwright 1.63.0), 1440×900 @2x, mobil: 390×844 @2x, `hu-HU`, Europe/Budapest |
| Node.js | 22.23.4 (`node --test`; az időzóna-tesztek `Europe/Budapest` és `America/New_York` időzónában) |
| Tesztfelhasználók (mock) | `teszt.a@example.com` (Teszt Anna), `teszt.b@example.com` (Teszt Béla), jelszó: `Teszt1234!` |
| Napló | [teszt_kimenet_bongeszo.txt](teszt_kimenet_bongeszo.txt), [teszt_kimenet_node.txt](teszt_kimenet_node.txt) |

**Fontos:** a T1–T3 és H1–H5 eseteket eddig a fejlesztői teszt-API-val hajtottuk végre (automatikusan, a `devtools/after_screenshots.py`, a `devtools/e2e_fo.py` és a `devtools/e2e_hibaagak.py` szkripttel). A beadás előtt **legalább a T1–T3 és egy hibahelyzet** kézi végrehajtása a valódi MeetingNotesAPI + OmegaAI rendszeren is kötelező; ennek eredményét a „Valós rendszeren” oszlopban kell jelölni, és a képeket a valódi rendszerről kell újra elkészíteni.

### A mock mintaadatai (Teszt Anna megbeszélései)

| Jel | Azonosító | Cím | Állapot | Szerep a tesztekben |
|---|---|---|---|---|
| a | `7894f5b751eb78dc3e44390cc2eebb24` | Projektindító megbeszélés | kész | alap („A” oldal) |
| b | `732b537c7a6d46054840de1708db844a` | Projektindító megbeszélés (ismételt feltöltés) | kész | átirata azonos az a-éval (T1) |
| c | `93e8176b26e6dfb06058efd8ed04dec3` | Heti státuszegyeztetés | kész | eltérő átirat és összesítő (T2) |
| d | `05c3dd49212195aa638c848661548846` | Biztonsági teszt `<img src=x onerror=alert(1)>` | kész | a **címe** és az átirata is HTML-nek látszik: `<img src=x onerror=alert(1)>`, `<script>alert('XSS')</script>`, `<b>…</b>` (T3) |
| e | `427501c3199c667e12718fb25b8d5fa2` | Feldolgozás alatt | `running` | H1 |
| f | `6dc72106235230e78b915da079a8fecb` | Hibás feldolgozás | `failed` | H5 |

Teszt Béla megbeszélése: `c990c931d9d20e760c18a40262facd5b` „Béla saját megbeszélése” (H4).

## Áttekintés

| Azonosító | Cél | Státusz (mock) | Bizonyíték | Valós rendszeren |
|---|---|---|---|---|
| T1 | Azonos szövegeknél nincs hamis eltérés | Sikeres | `utana/03_teszt1_azonos.png` | ☐ |
| T2 | Eltérő szövegeknél a változás olvashatóan kiemelt | Sikeres | `utana/04_teszt2_eltero.png`, `05_teszt2_osszesito.png`, `10_csak_elteresek.png` | ☐ |
| T3 | HTML-nek látszó tartalom nem hajtódik végre | Sikeres | `utana/06_teszt3_xss.png` | ☐ |
| U1 | Időbélyegek és beszélők nélkül: csak tartalmi eltérés | Sikeres (a vs c: 80/61/10 → 42/25/8) | `utana/14_idobelyegek_nelkul.png` | ☐ |
| H1 | Feldolgozás alatt álló eredmény kulturált kezelése | Sikeres | `utana/07_hiba_feldolgozas_alatt.png` | ☐ |
| H2 | Ugyanaz a megbeszélés mindkét oldalon | Sikeres | `utana/08_hiba_ugyanaz_ketszer.png` | ☐ |
| H3 | Az API nem érhető el | Sikeres | `utana/09_hiba_api_nem_elerheto.png` | ☐ |
| H4 | Másik felhasználó adata: 404 | Sikeres | `utana/13_jogosultsag_404.png` | ☐ |
| H5 | Sikertelen feldolgozás | Sikeres | napló (kép nélkül) | ☐ |
| A1 | Egységtesztek (`node --test`) | 25/25 sikeres | `teszt_kimenet_node.txt` | nem szükséges |
| A2 | Böngészős tesztoldal | 11/11 sikeres | `utana/12_tesztoldal.png` | ☐ (a bemutató gépén megnyitni) |
| A3 | E2E-tesztek (`e2e_fo.py`, `e2e_hibaagak.py`) | 31/31 és 12/12 sikeres | `teszt_kimenet_bongeszo.txt` | nem szükséges |
| A4 | Regresszió: meglévő nézetek (`regresszio.py`) | 12/12 sikeres | `teszt_kimenet_bongeszo.txt` | ☐ kézi átnézés |

A képek helye: `docs/screenshots/utana/`.

## Kötelező tesztek

### T1: Azonos szövegek esetén nincs hamis eltérés

| Mező | Tartalom |
|---|---|
| Azonosító | T1 |
| Cél | Ha a két szöveg tartalma azonos, a nézet ne jelezzen eltérést (sorvég, sorvégi szóköz, Unicode-ábrázolás miatt sem). |
| Előfeltétel | Bejelentkezve Teszt Annaként; két kész megbeszélés azonos átirattal (a és b). |
| Lépések | 1. Oldalsáv: Összehasonlítás. 2. „A”: Projektindító megbeszélés. 3. „B”: Projektindító megbeszélés (ismételt feltöltés). 4. Átirat mód. 5. Összehasonlítás gomb. |
| Elvárt eredmény | Az összesítő sáv: „A két szöveg azonos, nincs eltérés.” Egyik oszlopban sincs piros vagy zöld kiemelés. Mindkét oszlop fejlécében látszik a cím és a dátum. |
| Tényleges eredmény | „A két szöveg azonos, nincs eltérés.”; kiemelt szakaszok száma: 0; fejléc A: „Projektindító megbeszélés”, „Időpont: 2026.11.03 09:00 · Feltöltve: 2026.11.03 10:41” (a `started_at` `2026-11-03T09:00` eltolás nélkül, a `created_at_utc` 09:41 UTC budapesti időben); fejléc B: „Projektindító megbeszélés (ismételt feltöltés)”. A választó felirata: „Projektindító megbeszélés · 2026.11.03 10:41” (a lista naiv UTC ideje helyi időben). |
| Státusz | Sikeres (mock) |
| Bizonyíték | `utana/03_teszt1_azonos.png`; egységtesztek: 1–4. (CRLF/LF, sorvégi szóközök, NFC, üres szövegek) |
| Valós rendszeren | ☐ Ugyanazt a saját felvételt kétszer feltöltve. |

### T2: Különböző szövegeknél a változás olvashatóan kiemelt

| Mező | Tartalom |
|---|---|
| Azonosító | T2 |
| Cél | Eltérő szövegeknél a törölt és az új részek jól elkülönülve, oszlopon belül a megfelelő oldalon jelenjenek meg, számszerű összesítővel. |
| Előfeltétel | Két kész, eltérő tartalmú megbeszélés (a és c). |
| Lépések | 1. „A”: Projektindító megbeszélés, „B”: Heti státuszegyeztetés. 2. Átirat mód, Összehasonlítás. 3. Összesítő mód. 4. Vissza Átirat módra, „Csak eltérések” bekapcsolása. |
| Elvárt eredmény | Az „A” oszlopban csak törölt (piros, áthúzott), a „B” oszlopban csak új (zöld, félkövér) jelölés. A hasonló sorokon belül csak a megváltozott szavak jelöltek, a teljesen lecserélt sorok egészében. Összesítő: „N új szó, M törölt szó, K módosult sor”. „Csak eltérések” módban az azonos sorok rejtve, „… N azonos sor elrejtve” jelzéssel. |
| Tényleges eredmény | Átirat: „80 új szó, 61 törölt szó, 10 módosult sor”; törölt szakasz az A oldalon: 16 (mind `<del>` elem), új szakasz a B oldalon: 17 (mind `<ins>` elem); az A oldalon nincs „új”, a B oldalon nincs „törölt” jelölés. Összesítő mód: „71 új szó, 72 törölt szó, 16 módosult sor”, a nyers Markdown szöveg (`**…**`) összevetve. Csak eltérések: 10 sorból 9 látszik, 1 blokk „… 1 azonos sor elrejtve”. |
| Státusz | Sikeres (mock) |
| Bizonyíték | `utana/04_teszt2_eltero.png`, `utana/05_teszt2_osszesito.png`, `utana/10_csak_elteresek.png`; egységtesztek: 5–8. |
| Valós rendszeren | ☐ Két hasonló, néhány mondatban eltérő saját felvétel. |

### T3: HTML-kódnak látszó tartalom nem hajtódik végre

| Mező | Tartalom |
|---|---|
| Azonosító | T3 |
| Cél | A szövegben és a címben lévő `<script>`, `<img onerror>`, `<b>` és hasonló részletek betű szerint, szövegként jelenjenek meg; ne jöjjön létre belőlük elem, és ne fusson kód. |
| Előfeltétel | Kész megbeszélés HTML-nek látszó címmel és szöveggel (d: „Biztonsági teszt `<img src=x onerror=alert(1)>`”). |
| Lépések | 1. „A”: Projektindító megbeszélés, „B”: Biztonsági teszt `<img …>`. 2. Átirat mód, Összehasonlítás. 3. (`e2e_fo.py`: Összesítő mód is.) |
| Elvárt eredmény | A „B” választóban és az oszlopfejlécben a cím betű szerint: `Biztonsági teszt <img src=x onerror=alert(1)>`. A „B” oszlopban olvasható például: `<img src=x onerror=alert(1)>`, `<script>alert('XSS')</script>`, `<b>vastag</b>` (a címkékkel együtt, betű szerint). Az Összehasonlítás nézetben nincs `img`, `script` vagy `iframe` elem; nem nyílik `alert` párbeszédablak. |
| Tényleges eredmény | Választó: „Biztonsági teszt <img src=x onerror=alert(1)> · 2026.11.12 15:02”; fejléc: „Biztonsági teszt <img src=x onerror=alert(1)>”; a szöveg betű szerint látszik; a nézetben `img`/`script`/`iframe` elem: 0; párbeszédablak: nem nyílt; JavaScript-kivétel: nincs. Összesítő módban is 0 veszélyes elem (`e2e_fo.py`). A meglévő Áttekintés lista is szövegként mutatja a címet (`regresszio.py`). |
| Státusz | Sikeres (mock) |
| Bizonyíték | `utana/06_teszt3_xss.png` (a „B” választó és az oszlopfejléc a címmel); egységteszt: „3. kötelező teszt” és „formatDateTime és meetingLabel”; böngészős tesztoldal: 7. és 11. ellenőrzés |
| Valós rendszeren | ☐ Lásd alább: „T3 a valódi rendszeren”. |

**T3 a valódi rendszeren (HTML-nek látszó cím).** A beszédfelismerés hangból ritkán ír ki szó szerinti HTML-t, ezért a valódi rendszeren a címmel teszteljük:

1. Új megbeszélés: egy rövid (10–30 másodperces), saját, nem bizalmas teszt-MP3 feltöltése. **Megbeszélés címe:** `Biztonsági teszt <img src=x onerror=alert(1)>`. Az Összesítő kérhető, de nem szükséges.
2. Megvárni, amíg a feldolgozás elkészül (Átiratok és összesítők nézet, „Elkészült”).
3. Összehasonlítás: „A”: bármelyik másik kész megbeszélés, „B”: a most feltöltött. Átirat mód, Összehasonlítás gomb.
4. Elvárt: a „B” választóban és a „B” oszlop fejlécében a cím betű szerint látszik a `<img …>` résszel együtt; nem jelenik meg törött kép ikon; nem nyílik `alert` ablak. Böngésző fejlesztői eszközök, Elements fül: a fejléc `h2#compareNameB` eleme csak szöveget tartalmaz, `img` gyermekelem nincs.
5. Képernyőkép a választóról és a fejlécről (a T3 valódi bizonyítéka).

## Hibahelyzetek

### H1: Feldolgozás alatt álló megbeszélés

| Mező | Tartalom |
|---|---|
| Azonosító | H1 |
| Cél | Ha az egyik eredmény még nem kész, a nézet ne dobjon hibát, hanem érthetően jelezze; a másik oldal olvasható maradjon. |
| Előfeltétel | Egy `running` állapotú megbeszélés (e). |
| Lépések | „A”: Projektindító megbeszélés, „B”: Feldolgozás alatt; Átirat; Összehasonlítás. |
| Elvárt eredmény | Sárga figyelmeztetés: mindkét oldalon kész átirat szükséges, és mi a gond a „B” oldallal. A „B” oszlopban magyar üzenet, az állapotjelvény „Feldolgozás”. Az „A” oszlop jelölés nélkül olvasható. A kliens nem kéri le a még nem kész szöveget. |
| Tényleges eredmény | „Az összehasonlításhoz mindkét oldalon kész átirat szükséges. B: Az átirat még feldolgozás alatt áll. Próbáld újra néhány perc múlva.” Az „A” oszlopban 10 sor, 0 kiemelés. |
| Státusz | Sikeres (mock) |
| Bizonyíték | `utana/07_hiba_feldolgozas_alatt.png` |
| Valós rendszeren | ☐ Egy éppen feldolgozás alatt álló feltöltéssel. |

### H2: Ugyanaz a megbeszélés mindkét oldalon

| Mező | Tartalom |
|---|---|
| Azonosító | H2 |
| Cél | Értelmetlen összehasonlítás megakadályozása. |
| Előfeltétel | Legalább egy megbeszélés a listában. |
| Lépések | „A” és „B”: Heti státuszegyeztetés; Összehasonlítás gomb. |
| Elvárt eredmény | Figyelmeztetés már a választáskor és a gombnyomáskor is; eredmény nem jelenik meg; API-kérés nem indul; a fókusz a „B” választóra kerül. |
| Tényleges eredmény | „Ugyanazt a megbeszélést választottad mindkét oldalon. Válassz két különböző megbeszélést.”; az eredményrács rejtett; `/api/meetings/{id}` kérés: 0. |
| Státusz | Sikeres (mock) |
| Bizonyíték | `utana/08_hiba_ugyanaz_ketszer.png` |
| Valós rendszeren | ☐ |

### H3: A MeetingNotesAPI nem érhető el

| Mező | Tartalom |
|---|---|
| Azonosító | H3 |
| Cél | Hálózati hiba esetén érthető üzenet, a felület használható marad. |
| Előfeltétel | Bejelentkezve, a nézet betöltve; ezután az API leállítva. |
| Lépések | 1. Az API (mock) folyamat leállítása. 2. „A”: Projektindító megbeszélés, „B”: Heti státuszegyeztetés; Összehasonlítás. 3. (Kiegészítő futásban: Lista frissítése.) |
| Elvárt eredmény | Piros hibaüzenet az állapotsávban és mindkét oszlopban; felugró értesítés; az Összehasonlítás gomb újra használható. |
| Tényleges eredmény | „A megbeszélés állapota: nem sikerült kapcsolódni az API-hoz. Ellenőrizd a hálózatot, vagy próbáld újra később.”; jelvények: „Hiba”; a fejlécben csak a lista szerinti „Feltöltve: 2026.11.03 10:41” (az időpont ismeretlen, ezért nem jelenik meg); a gomb nem tiltott. Lista frissítésekor: „A megbeszéléslista: nem sikerült kapcsolódni az API-hoz. …” (`e2e_fo.py`). |
| Státusz | Sikeres (mock) |
| Bizonyíték | `utana/09_hiba_api_nem_elerheto.png` (a felugró értesítés eltűnése után készült) |
| Valós rendszeren | ☐ A MeetingNotesAPI ablakának bezárása a nézet megnyitása után. |

### H4: Másik felhasználó megbeszélése nem olvasható

| Mező | Tartalom |
|---|---|
| Azonosító | H4 |
| Cél | Kimutatni, hogy az összehasonlítás csak saját adatot ér el, és ezt a szerver kényszeríti ki (a funkció erre a meglévő ellenőrzésre épít). |
| Előfeltétel | Két felhasználó; Teszt Anna bejelentkezve; Teszt Béla megbeszélésének azonosítója ismert. |
| Lépések | 1. A választólista ellenőrzése (Béla tétele nincs benne). 2. Anna munkamenetéből: `fetch('http://localhost:5200/api/meetings/c990c931d9d20e760c18a40262facd5b/transcript', {credentials:'include'})`, valamint ugyanez az állapotra és kontrollként Anna saját átiratára. 3. Az idegen azonosító kézzel a „B” választóba téve: Összehasonlítás. |
| Elvárt eredmény | A lista csak Anna 6 megbeszélését tartalmazza. Az idegen átirat és állapot: HTTP 404 `{"error":"Nincs ilyen saját feldolgozás."}`. A saját átirat: 200. A felületen: „…nem található, vagy nem a te fiókodhoz tartozik.” |
| Tényleges eredmény | Lista: 6 saját tétel + üres elem, Béla tétele nincs benne. `GET /api/auth/me` 200 (Teszt Anna); idegen `/transcript` 404 és idegen állapot 404, törzs: `{"error":"Nincs ilyen saját feldolgozás."}`; saját `/transcript` 200. Felület: „A megbeszélés állapota: nem található, vagy nem a te fiókodhoz tartozik.” Kiegészítő futás (`e2e_hibaagak.py`): Béla bejelentkezve csak a saját egy tételét látja, és figyelmeztetést kap, hogy legalább két megbeszélés kell. |
| Státusz | Sikeres (mock) |
| Bizonyíték | `utana/13_jogosultsag_404.png` (a fenti kérések státusza és törzse egy bizonyító oldalra kiírva) |
| Valós rendszeren | ☐ Két saját fiókkal (`09_UJ_FELHASZNALO.bat`), a böngésző fejlesztői eszközeinek Network vagy Console fülén. |

Megjegyzés: a mock a valódi `ClientKeyMiddleware` viselkedését utánozza. A valódi szerveren ugyanezt a választ a `ClientKeyMiddleware` adja, amely minden `/api/meetings/{id}/…` kérésnél ellenőrzi az SQLite `MeetingJobs` táblában a tulajdonost.

### H5: Sikertelen feldolgozás

| Mező | Tartalom |
|---|---|
| Azonosító | H5 |
| Cél | Hibával leállt feldolgozás kulturált jelzése. |
| Előfeltétel | Egy `failed` állapotú megbeszélés (f). |
| Lépések | „A”: Projektindító megbeszélés, „B”: Hibás feldolgozás; Összehasonlítás (átirat, majd összesítő). |
| Elvárt eredmény | A „B” oszlopban: a feldolgozás hibával leállt, ezért az eredmény nem érhető el. |
| Tényleges eredmény | Átirat: „A feldolgozás hibával leállt, ezért az átirat nem érhető el.”; összesítő (`e2e_fo.py`): „A feldolgozás hibával leállt, ezért az összesítő nem érhető el.” |
| Státusz | Sikeres (mock) |
| Bizonyíték | [teszt_kimenet_bongeszo.txt](teszt_kimenet_bongeszo.txt), `[H5]` szakasz |
| Valós rendszeren | ☐ Ha van megszakított vagy hibás feldolgozás. |

### További, automatikusan ellenőrzött hibakezelés (mock)

A `devtools/e2e_hibaagak.py` futása (12/12 sikeres) a hálózati válaszok szándékos módosításával ellenőrzi:

- betöltés közben az Összehasonlítás gomb tiltott;
- versenyhelyzet: egy mesterségesen lassított régi válasz nem írja felül az újabb választást;
- idegen azonosító: „…nem található, vagy nem a te fiókodhoz tartozik.”;
- 503 és 504 a szöveg lekérésekor: „…a feldolgozó szolgáltatás átmenetileg nem érhető el (503)…”, illetve „…a szerver nem válaszolt időben (504)…”, felugró értesítéssel;
- az állapot szerint kész, de 404-et adó szöveg: „Az átirat jelenleg nem érhető el (lehet, hogy éppen frissül). Próbáld újra később.”;
- 401 (lejárt munkamenet): bejelentkező ablak, az összehasonlítás és a lista törölve;
- **újrabejelentkezés az Összehasonlítás nézetben:** a belépés után a két választó menükattintás nélkül újra feltöltődik (7–7 elem), és az összehasonlítás azonnal használható;
- másik felhasználó (Teszt Béla) belépése ugyanebben a nézetben: csak a saját egy tételét látja, és figyelmeztetést kap, hogy legalább két megbeszélés kell.

A `devtools/e2e_fo.py` futása (31/31 sikeres) ezen felül ellenőrzi az időpontokat (választó és fejléc, `Europe/Budapest`), a `<del>`/`<ins>` jelölést és a változatlan megjelenést (`<ins>` aláhúzás nélkül, `<del>` áthúzva), a HTML-nek látszó címet a választóban és a fejlécben, a csere gombot, a gyors egymás utáni választást, a billentyűzetes fókuszsorrendet és a 920 px alatti egyoszlopos elrendezést.

## Automatikus tesztek

### A1: Egységtesztek (`node --test`)

| Mező | Tartalom |
|---|---|
| Azonosító | A1 |
| Cél | A tiszta logika (`js/compare-core.js`) ellenőrzése böngésző nélkül. |
| Előfeltétel | Node.js 18 vagy újabb; külső csomag nem kell. |
| Lépések | `cd MeetingNotes_HTML5` majd `node --test` (a `tests/compare-time.test.js` maga állítja be az `Europe/Budapest` időzónát) |
| Elvárt eredmény | Minden teszt sikeres. |
| Tényleges eredmény | `# tests 25`, `# pass 25`, `# fail 0` |
| Státusz | Sikeres |
| Bizonyíték | [teszt_kimenet_node.txt](teszt_kimenet_node.txt) |

A `tests/compare-core.test.js` 15 tesztje: 1. kötelező teszt (azonos szövegek); CRLF/LF, sorvégi szóközök és záró üres sorok; Unicode NFC; két üres szöveg; 2. kötelező teszt (eltérő szövegek szakaszai); a szakaszokból visszaáll a szöveg; teljesen lecserélt sor egészében jelölt; magyar ékezetek; 3. kötelező teszt (HTML-nek látszó tartalom szövegként marad); 20 000 soros átirat 4 másodpercen belül, egy módosult sorral; `classifyAvailability` átiratra és összesítőre; `availabilityMessage`; `formatDateTime` és `meetingLabel` (időzónától független esetek, HTML-nek látszó cím); `normalizeText`.

A `tests/compare-time.test.js` 6 tesztje (`Europe/Budapest`): a folyamat valóban budapesti időzónában fut (téli +1, nyári +2 óra); a lista naiv UTC `time` értéke helyi időre vált („2026-11-03T09:41:12.1234567” → „2026.11.03 10:41”, napváltással is); a `started_at` naiv helyi idő változatlan („2026-11-03T09:00” → „2026.11.03 09:00”); a `+00:00` és `Z` eltolású érték helyi időre vált; szabad szöveg („Nincs megadva”) és érvénytelen érték: `null`; gyermekfolyamatban `America/New_York` időzónában a `started_at` szintén nem tolódik el.

### A2: Böngészős tesztoldal

| Mező | Tartalom |
|---|---|
| Azonosító | A2 |
| Cél | Ugyanannak a modulnak és a biztonságos DOM-megjelenítésnek (`renderLines`) az ellenőrzése valódi böngészőben, szerver nélkül. |
| Előfeltétel | Modern böngésző. |
| Lépések | A `MeetingNotes_HTML5/tests/compare.test.html` megnyitása dupla kattintással (`file://`). |
| Elvárt eredmény | Zöld sáv: „Mind a 11 teszt sikeres.”, nincs piros sor. |
| Tényleges eredmény | „Mind a 11 teszt sikeres.”; köztük: a `<script>` és `<img onerror>` szöveg betű szerint jelent meg (csak `span`/`del`/`ins` elemek), a törölt szakasz `<del>`, az új `<ins>`, az időpontok helyesek, nem futott `alert()`. Automatikusan: `python3 devtools/run_html_test.py`. |
| Státusz | Sikeres |
| Bizonyíték | `utana/12_tesztoldal.png` |

### A3: E2E-tesztek

| Mező | Tartalom |
|---|---|
| Azonosító | A3 |
| Cél | A teljes nézet működése valódi böngészőben, a mock API-val (T1–T3, H1–H5 és a fenti hibaágak). |
| Lépések | A tároló gyökeréből: `python3 devtools/e2e_fo.py` és `python3 devtools/e2e_hibaagak.py` (a szerverek indítása és leállítása automatikus). |
| Tényleges eredmény | `ÖSSZESEN (e2e_fo): 31 / 31 ellenőrzés sikeres`; `ÖSSZESEN (e2e_hibaagak): 12 / 12 ellenőrzés sikeres` |
| Státusz | Sikeres (mock) |
| Bizonyíték | [teszt_kimenet_bongeszo.txt](teszt_kimenet_bongeszo.txt), 2. és 3. szakasz |

### A4: Regresszió (meglévő funkciók)

| Mező | Tartalom |
|---|---|
| Azonosító | A4 |
| Cél | A W04 nem rontotta el a meglévő nézeteket. |
| Lépések | `python3 devtools/regresszio.py`: bejelentkezés, Áttekintés lista, minden menüpont bejárása, megbeszélés megnyitása (átirat, összesítő), Beszélőprofilok, Rendszerállapot; konzolhibák, sikertelen kérések és HTTP-hibák gyűjtése. |
| Tényleges eredmény | `ÖSSZESEN (regresszio): 12 / 12 ellenőrzés sikeres`; egyetlen HTTP-hiba a bejelentkezés előtti, elvárt `GET /api/auth/me` 401. |
| Státusz | Sikeres (mock) |
| Bizonyíték | [teszt_kimenet_bongeszo.txt](teszt_kimenet_bongeszo.txt), 4. szakasz |

## Újrafuttatás

A tároló gyökeréből:

```bash
(cd MeetingNotes_HTML5 && node --test)    # A1: 25 teszt
python3 devtools/run_html_test.py         # A2: 11 ellenőrzés
python3 devtools/after_screenshots.py     # T1–T3, H1–H5, A2 és a 13 „utána” kép: 30 ellenőrzés
python3 devtools/e2e_fo.py                # A3: 31 ellenőrzés
python3 devtools/e2e_hibaagak.py          # A3: 12 ellenőrzés
python3 devtools/regresszio.py            # A4: 12 ellenőrzés
python3 devtools/baseline_screenshots.py  # az 5 „előtte” kép az eredeti klienssel (746adb8)
```

A Python-szkriptekhez Python Playwright és Chromium kell; mindegyik maga indítja és állítja le a fejlesztői teszt-API-t és a statikus szervert (az 5200-as és 5500-as portnak szabadnak kell lennie).
