# W04: Két megbeszélés összehasonlítása, változások

A kiinduló állapot az eredeti HTML5 kliens (ui3), lásd az első git commitot (`746adb8`). A kliens teljes különbsége: `git diff 746adb8 HEAD -- MeetingNotes_HTML5` (10 fájl, 1247 beszúrt és 8 törölt sor; a `js/vendor/` nélkül 8 fájl, 1217 beszúrt és 8 törölt sor). Ez a fájl a tároló egyetlen változásleírása (a korábbi gyökérbeli `W04_VALTOZASOK.md` ide olvadt be).

## Új fájlok

| Fájl | Szerepe |
|---|---|
| `MeetingNotes_HTML5/js/vendor/diff.min.js` | jsdiff 5.2.0 böngészős build, helyben tárolva (nincs CDN). |
| `MeetingNotes_HTML5/js/vendor/diff.LICENSE.txt` | A jsdiff BSD-3 licence. |
| `MeetingNotes_HTML5/js/compare-core.js` | Tiszta modul (`window.OmegaCompare` és `module.exports`): normalizálás, diff, elérhetőség, formázás, biztonságos megjelenítés. |
| `MeetingNotes_HTML5/tests/compare-core.test.js` | Node-os egységtesztek (`node --test`), köztük a három kötelező teszt (15 teszt). |
| `MeetingNotes_HTML5/tests/compare-time.test.js` | Időzóna-tesztek `Europe/Budapest` időzónában (a fájl maga állítja be), egy `America/New_York` gyermekfolyamattal (6 teszt). |
| `MeetingNotes_HTML5/tests/compare.test.html` | Önálló böngészős tesztoldal, közvetlenül megnyitható (file://). |
| `MeetingNotes_HTML5/tests/compare-browser-checks.js` | A böngészős tesztoldal ellenőrzései (külön fájlban, inline script nélkül). |
| `README.md` (gyökér) | Rövid áttekintés, hivatkozások a `docs/` dokumentumaira. |
| `.gitignore` | Titkok (`private/`), build-kimenet, naplók, SQLite, hangfájlok és ideiglenes mappák kizárása. |
| `docs/` | Dokumentáció, tesztkimenetek, előtte/utána képek (ez a fájl is). |
| `devtools/` | Fejlesztői teszt-API (mock) és a Playwright-szkriptek; nem része az értékelt funkciónak (leírás: `devtools/mock-api/README_HU.md`). |

## Módosított fájlok

| Fájl | Változás |
|---|---|
| `MeetingNotes_HTML5/index.html` | Új menüpont („Összehasonlítás”), `i-compare` és `i-swap` ikon, új `compare` nézet, két új `defer` script az `app.js` előtt, `?v=w04-2` gyorsítótár-azonosítók. |
| `MeetingNotes_HTML5/js/app.js` | `titles.compare`, saját `compareState`, `initCompare()` a `nav('compare')` és (aktív Összehasonlítás nézetnél) a `hideLogin()` hívásból, `resetCompare()` a `showLogin()`-ban, eseménykezelők, API-hívások és hibakezelés; a három azonos azonosító-ellenőrző literál helyett egy közös `JOB_ID_RE` konstans; `RELEASE = 'v1.7.4-rc2-single-key-ui3-w04-2'`. |
| `MeetingNotes_HTML5/css/site.css` | A fájl végén elkülönített `/* ===== W04: ... ===== */` blokk, csak új `cmp-*` osztályokkal, a meglévő változókra és színekre építve (a `<ins>` alapértelmezett aláhúzása kikapcsolva). |

## Javítások a második körben (w04-2)

| Terület | Változás |
|---|---|
| Időzóna | `formatDateTime(value, {naive: 'utc' \| 'local'})`: a lista naiv UTC `time` mezője helyi időre vált, a `started_at` (a kliens `datetime-local` értéke) eltolás nélkül jelenik meg; szabad szövegnél „Időpont: nincs megadva”, státusz hiányában az időpont elmarad. Új tesztfájl: `tests/compare-time.test.js`. |
| Újrabejelentkezés | `hideLogin()`: ha az Összehasonlítás nézet aktív (`state.view === 'compare'`), az `initCompare()` újratölti a választókat (korábban üresek maradtak). |
| Akadálymentesség | A törölt szakasz `<del>`, az új `<ins>` elembe kerül (csak `textContent`), a megjelenés változatlan. |
| Hibaág | Ha a `compareTexts()` kivételt dob, csak a hibaállapot látszik, félig kirajzolt oszlopok nem. |
| Kódtisztítás | Törölve: a `createdAtUtc` tartalék, a dupla `summarizeStats` hívás, a kettős `identical` jelző (csak `result.identical` maradt; a `summarizeStats` az eredményt kapja). A `compareErrorMessage` 401-es ága megjegyzéssel indokolt védekező ág (az `api()` 401-nél már kijelentkeztet). |
| Mock | A valódi időformátumok (lista `time`: naiv UTC 7 tizedesjeggyel, `created_at_utc`: `+00:00`, `started_at`: naiv helyi idő); a „Biztonsági teszt” címe HTML-nek látszik. |
| Tároló | `docs/`, `devtools/`, gyökér `README.md`, `.gitignore`; a szkriptek tárolóhoz relatív útvonalakat használnak. |

## Bővítés a harmadik körben (w04-3): időbélyegek és beszélők nélkül

- `js/compare-core.js`: új `stripTranscriptMeta()` függvény és `compareTexts(a, b, {ignoreMeta})` opció. A valódi OmegaAI sorformátumot (`[00:00:12–00:00:18] SPEAKER_00: …`, átnevezés után személynévvel) és a rövid `[mm:ss]` alakot is kezeli; időbélyeg nélkül csak a gépi `SPEAKER_xx:` címke kerül le, így a „Döntés: …” típusú mondatok érintetlenek.
- `js/app.js`: `compareOptions()` és `recompareWithOptions()`; a kapcsoló váltásakor a már letöltött szövegek új API-kérés nélkül hasonlítódnak újra, az állapotsor jelzi az opciót.
- `index.html`: „Időbélyegek és beszélők nélkül” jelölőnégyzet; `?v=w04-3`. `css/site.css`: két jelölőnégyzet egymás mellett.
- `tests/compare-core.test.js`: 4 új teszt (formátumok, érintetlen mondatok, azonosság csak időbélyeg-eltérésnél, valódi tartalmi eltérés megmarad).

## Működés röviden

1. A nézet megnyitásakor a `GET /api/meetings` feltölti a két választót (cím és dátum, `new Option()`). A helyileg elrejtett bejegyzések itt sem jelennek meg.
2. Az „Összehasonlítás” gomb ellenőrzi, hogy mindkét oldal ki van-e választva, és nem ugyanaz-e a megbeszélés.
3. A két oldal párhuzamosan töltődik: először `GET /api/meetings/{id}` (státusz), majd csak kész eredménynél `GET /api/meetings/{id}/transcript` vagy `/summary`.
4. A `compare-core.js` kiszámolja az eltéréseket, a felület két oszlopban mutatja őket, felül az összesítő sávval („N új szó, M törölt szó, K módosult sor” vagy „A két szöveg azonos, nincs eltérés.”) és jelmagyarázattal.
5. További lehetőségek: Átirat/Összesítő kapcsoló, A és B felcserélése, „Csak eltérések” szűrő (újratöltés nélkül), lista frissítése.

## Tervezési döntések

**Tiszta mag és UI-bekötés szétválasztása.** A `compare-core.js` nem nyúl a globális DOM-hoz és nem indít hálózati kérést, ezért ugyanaz a kód fut Node alatt (egységtesztek) és a böngészőben. A jsdiff könyvtárat paraméterként kapja. A megjelenítő `renderLines(doc, lines)` is itt van, de a `document` objektumot a hívó adja át, így a böngészős teszt külön ellenőrizheti. Az `app.js` csak a DOM-ot, az API-hívásokat és a hibakezelést végzi, a meglévő mintákat követve (`api()`, `toast()`, `$()`, `nav()`).

**Előbb soralapú, utána szószintű diff.** A teljes szövegen csak `diffLines` fut (időkorláttal), a szószintű `diffWordsWithSpace` pedig kizárólag a módosult sorpárokon belül. Így egy hosszú átiratnál sem kell a teljes szöveget szavanként összevetni (a teszt 20 000 soros átiratot is ellenőriz). Ha két sor szinte teljesen eltér (35%-nál kevesebb közös karakter), a teljes sort jelöljük, mert a szavanként „szétszabdalt” kiemelés nehezen olvasható. Az összesítőnél a nyers Markdown szöveget hasonlítjuk össze, nem a megjelenített HTML-t.

**Normalizálás.** Összehasonlítás előtt: BOM eltávolítása, `\r\n` és `\r` cseréje `\n`-re, Unicode NFC, sorvégi szóközök levágása, záró üres sorok elhagyása. Ezért azonos tartalomnál nincs hamis eltérés (1. kötelező teszt).

**Miért textContent?** Minden felhasználói vagy szerveroldali szöveg `textContent`-tel, `new Option()`-nel vagy `createElement`-tel kerül az oldalra, `innerHTML` az új kódban nincs. Egy `<img src=x onerror=alert(1)>` vagy `<script>` tartalmú átirat így betű szerint, szövegként jelenik meg, és nem fut le (3. kötelező teszt). A szerver hibaüzenete is csak szövegként, rövidítve kerül ki.

**Elérhetőség eldöntése.** A `/transcript` és `/summary` 404-es válasza azt is jelentheti, hogy „még nincs kész”, ezért először a státusz-JSON-t kérjük le. A `classifyAvailability(job, kind)` eredménye:
- `ready`: van eredmény (`has_transcript` / `has_summary`), akár megszakadt munkánál is;
- `not_requested`: összesítőt nem kértek (`summary_requested: false`);
- `processing`: `queued` vagy `running`;
- `failed`, `canceled`: hibás vagy megszakított feldolgozás;
- `missing`: minden más eset (pl. kész, de nincs eredmény).

Csak `ready` esetén kérjük le a szöveget. Ha az egyik oldal nem kész, a másik oldal jelölés nélkül olvasható marad, és mindkét oszlopban érthető magyar üzenet jelenik meg.

**Időpontok.** A lista `time` mezője a .NET `CreatedAtUtc` értéke: UTC, de az EF Core SQLite miatt időzóna-jelölés nélkül érkezik, ezért `Z`-t fűzünk hozzá. A státusz `started_at` mezője a felhasználó helyi faliórája szerinti idő (a feltöltő űrlap `datetime-local` mezője), ezt változtatás nélkül írjuk ki. Részletesen: README_W04.md, 9. fejezet.

**Hibakezelés.** 401: az `api()` a bejelentkező ablakot nyitja, a `resetCompare()` törli az előző felhasználó adatait; újrabejelentkezéskor a `hideLogin()` az aktív Összehasonlítás nézet választóit újratölti. 404: „nem található, vagy nem a te fiókodhoz tartozik”. 503, 504 és hálózati hiba: külön magyar üzenet a nézetben (aria-live régió) és felugró értesítésben (toast).

**Versenyhelyzet elleni védelem.** Minden összehasonlítás növeli a `compareState.seq` sorszámot, és a válasz csak akkor jelenik meg, ha a sorszám még a legfrissebb. A választó módosítása és a kijelentkezés is növeli a sorszámot, így egy lassan érkező régi válasz nem írhatja felül az újat. Betöltés közben az „Összehasonlítás” gomb tiltva van. A megbeszéléslistánál ugyanez a `listSeq` sorszámmal működik.

**Akadálymentesség és mobil nézet.** A törölt és az új szakasz `<del>`, illetve `<ins>` elemben van, így a változás nem csak színnel jelölt. A választóknak címkéjük van, az állapotüzenet `role="status"` / `aria-live` régióban jelenik meg, a kapcsoló gombok `aria-pressed` állapotot kapnak, és az új elemeken jól látható fókuszkeret van. 920 px alatt a két oszlop egymás alá kerül, 640 px alatt a választók is.

## Tesztek futtatása

```bash
cd MeetingNotes_HTML5
node --test                      # 25 egységteszt (19 + 6 időzóna-teszt), külső csomag nélkül
# böngészős teszt: a tests/compare.test.html megnyitása dupla kattintással (11 ellenőrzés)
```

Fejlesztői mock API-val (nem valódi AI-kimenet), a tároló gyökeréből:

```bash
devtools/mock-api/start-dev.sh   # kliens: http://localhost:5500/, belépés: teszt.a@example.com / Teszt1234!
devtools/mock-api/stop-dev.sh
python3 devtools/e2e_fo.py       # és: e2e_hibaagak.py, regresszio.py, after_screenshots.py (lásd TESZTEK_W04.md)
```

A beadandó végleges bemutatóját a valódi MeetingNotesAPI + OmegaAI rendszerrel kell elkészíteni.
