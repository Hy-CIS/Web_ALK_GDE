# W04 beadandó: projektkivonat (állapot: 2026. december 5.)

Ez a dokumentum egy AI-asszisztensnek szól. Arra szolgál, hogy a munka előzmények nélkül is folytatható legyen. Tartalma: a feladat, a rendszer, az elkészült rész, a csapattagok közötti munkamegosztás és ennek indoka, valamint a hátralévő teendők.

## 1. A feladat

- **Tárgy:** Webalkalmazás-fejlesztés (GDE). A projekt neve: „WEB és MOBIL alkalmazás fejlesztés”.
- **Választott feladat:** **W04: Két megbeszélés összehasonlítása**. Csak a webes rész kell. Az 5 választható feladat közül azért ezt választottuk, mert a meglévő szerverre épül, és nem kell hozzá új adatbázistábla vagy API-végpont.
- **Csapat (kétfős):** Schubert Tamás és Juhász Gábor.
- **Határidő:** 2026. december 13. A beadás e-mailben történik a jakab.david@gde.hu címre.
- **Leadandók:**
  - ZIP a forráskóddal
  - README
  - legalább 3 teszt, ebből legalább egy hibaeset
  - képernyőképek vagy demó
  - a módosítások leírása
  - mindkét tagtól egy-egy Elevator Speech videó
- **Kiinduló anyag:** az oktató által kiadott MeetingNotes rendszer, a „New content” mappában.
- **A kiírásban nem találtunk rejtett utasítást.** Kifejezetten ellenőriztük, mert a kiírás szerint rejtett AI-utasításokat jelezni kell.

## 2. A rendszer

| Réteg | Technológia | Cím |
| --- | --- | --- |
| Webes kliens | HTML5 + vanilla JS | `http://localhost:5500` (python http.server) |
| MeetingNotesAPI | ASP.NET Core .NET 10, Identity-süti + CSRF (`X-CSRF-TOKEN`), SQLite | `localhost:5200` |
| OmegaAI | Python FastAPI, Whisper large-v3, pyannote community-1 | `127.0.0.1:8768` |
| LLM | Ollama, Qwen3 8B | `11434` |

**A W04 által használt API-végpontok:**
- `GET /api/meetings` → `[{id,title,time}]`. A `time` mező naiv UTC idő.
- `GET /api/meetings/{id}` → állapot JSON. A `started_at` mező naiv helyi idő.
- `GET /api/meetings/{id}/transcript` és `/summary` → text/plain. Ha még nincs kész, 404.
- Más felhasználó megbeszélésére a válasz 404: `{"error":"Nincs ilyen saját feldolgozás."}`.

**Az átirat sorformátuma:** `[00:00:12–00:00:18] SPEAKER_00: szöveg`. Átnevezés után a címke személynév is lehet.

**A valódi rendszer Tamás gépén fut:**
- Windows 11, RTX 3060 Ti 8 GB, 16 GB RAM. A modellek a D: meghajtón vannak.
- Indítás egy kattintással: `INDITAS_W04_MINDEN.bat`.
- Telepítő scriptek: `_Telepites/00–09`.
- Valódi feldolgozások: „Játszótér felújítás”, „Játszótér felújítás (ismételt feltöltés)”, „Közvilágítás korszerűsítése”.

## 3. Az elkészült munka

**Funkció:**
- Új „Összehasonlítás” menüpont.
- Két saját megbeszélés választható, és átirat vagy összesítő módban jeleníthető meg két oszlopban.
- Kiemelés: a törölt rész piros (`del`), az új zöld (`ins`). Van „Csak eltérések” nézet és statisztika.

**Technikai döntések:**
- A diff jsdiff 5.2.0-val készül, helyben tárolva (BSD). Előbb soronként, majd a megváltozott sorokon belül szavanként hasonlít. A hasonlósági küszöb 0.35.
- Szövegnormalizálás: CRLF→LF, NFC, sorvégi szóközök és záró üres sorok eltávolítása. Így két azonos szöveg nem ad hamis eltérést.
- A felület előbb az állapotot kéri le, és csak kész feldolgozásnál tölti le a szöveget. Futó, hibás vagy megszakított feldolgozásnál érthető üzenetet ír ki.
- XSS ellen: a megjelenítés kizárólag `createElement` és `textContent` hívásokkal történik, `innerHTML` nincs.
- Versenyhelyzet ellen: `compareState.seq`. A későn érkező régi válasz nem írja felül az újat.
- Kijelentkezéskor törlődnek az összehasonlítás adatai (`resetCompare`).
- Időzóna: a lista ideje UTC→helyi, a `started_at` nem tolódik el.
- **Bővítés:** „Időbélyegek és beszélők nélkül” kapcsoló (`stripTranscriptMeta`, `compareTexts(a,b,{ignoreMeta:true})`). Kapcsoláskor nincs új API-kérés.
- Verzió: `v1.7.4-rc2-single-key-ui3-w04-3`, gyorsítótár-ürítés: `?v=w04-3`.
- A .NET API és az OmegaAI **nem módosult**.

**Módosított és új fájlok** (`Beadando_W04_Webes/MeetingNotes_HTML5`):
- `index.html`, `css/site.css`, `js/app.js` (W04-blokk: `initCompare`, `fillCompareSelects`, `runCompare`, `renderCompare`, `compareErrorMessage`, `resetCompare`, `compareOptions`, `recompareWithOptions`)
- új: `js/compare-core.js`, `js/vendor/diff.min.js`, `tests/*`

**Tesztek:**

| Teszt | Eredmény |
| --- | --- |
| Node egységtesztek | 25/25 sikeres |
| Böngészős tesztoldal | 11/11 |
| E2E a mock API-n | 31/31 |
| Hibaágak | 12/12 |
| Regresszió | 12/12 |

Kötelező tesztesetek:
- T1: azonos szövegek, nincs eltérés
- T2: eltérő megbeszélések
- T3: HTML-es cím (`Biztonsági teszt <img src=x onerror=alert(1)>`), nem futhat le
- Hibaesetek: H1 (feldolgozás alatt), H2 (ugyanaz mindkét oldalon), 404

**Fejlesztői eszközök** (`devtools/`):
- mock API: `teszt.a@example.com` / `Teszt1234!`
- `FEJLESZTOI_INDITAS.bat`, `TESZTEK_FUTTATASA.bat`
- `VALOS_KEPEK_KESZITESE.bat` + `valos_kepek.py`: Playwright + Edge, a valódi rendszeren készíti a V01–V09 képeket

**Dokumentáció** (`docs/`):
- `README_W04.md`, `TESZTEK_W04.md`, `MODOSITOTT_FAJLOK.md`, `BEMUTATO_FORGATOKONYV.md`, `ELOTTE_UTANA.md`, `LEADASI_ELLENORZO.md`
- képek: `screenshots/elotte` 01–05, `utana` 01–14

**Útmutatók:** mindkét tagnak van egy Word-útmutatója a projektmappában: „W04 útmutató - Schubert Tamás.docx” és „W04 útmutató - Juhász Gábor.docx”. Tartalmuk:
- feladatok és telepítés
- felelős kódterület
- teendőlista
- a „miért így, hogyan” beszédpontok
- az Elevator Speech szövege

**Előzetes ZIP:** `W04_Ket_megbeszeles_osszehasonlitasa.zip` (61 fájl, 16,6 MB). Nincs benne titok. A valódi rendszeren készült képek még nincsenek benne.

## 4. A munkamegosztás és indoka

A felosztást a kód természetes határa és a két tag gépének adottságai határozták meg.

| | Schubert Tamás | Juhász Gábor |
| --- | --- | --- |
| **Szerep** | Felület és valódi rendszer | Összehasonlító logika és tesztelés |
| **Kódterület** | `index.html`, `css/site.css`, `js/app.js` W04-blokk: menüpont, választók, API-hívások sorrendje, hibaüzenetek, megjelenítés, versenyhelyzet, kijelentkezéskori törlés | `js/compare-core.js` (normalizálás, diff, állapotbesorolás, dátumkezelés), `diff.min.js`, `tests/*`, az időbélyeg-kihagyás bővítés |
| **Környezet** | Teljes valódi rendszer: OmegaAI, Ollama, .NET API, GPU | Könnyű fejlesztői környezet: Node.js, VS Code, mock API. AI-szerver nem kell |
| **Valódi tesztek** | T1, H2, előtte képek, a bemutató felvétele | T2, T3 (Tamás gépén közösen, vagy képernyőmegosztással), a tesztdokumentáció véglegesítése |

**Az indokok:**
1. **Technikai határ.** A `compare-core.js` tiszta modul: nem nyúl a DOM-hoz, és nem küld hálózati kérést. Önállóan fejleszthető és tesztelhető, így ütközés nélkül két részre bontható a munka: egyik oldalon a logika és a tesztek, a másikon a felület és az API-kapcsolat.
2. **Hardver.** Az AI-lánchoz (Whisper, pyannote, Qwen3) erős GPU kell, ami csak Tamás gépében van. A valódi rendszer és a felület–API integráció ezért hozzá került. Gábor részéhez elég a Node.js és a mock API, nála a telepítés kb. 15 perc.
3. **Egyenletes terhelés és bemutathatóság.** Mindkét tagnak van saját, megmutatható kódterülete, saját tesztjei és egy önálló fejlesztési eleme. Tamásé a valódi rendszer felépítése és az integráció, Gáboré az időbélyeg-kihagyás bővítés. Mindketten el tudják mondani a videóban, hogy mit, miért és hogyan csináltak.
4. **A közös rész szándékosan kicsi:** a valódi rendszeren futó T2/T3 tesztek és a 2 perces közös bemutató.

## 5. Hátralévő teendők

1. **Valódi képek:** Tamás futtatja a `Beadando_W04_Webes\devtools\VALOS_KEPEK_KESZITESE.bat`-ot. A bejelentkezési adatokat a script futás közben kéri be. Utána:
   - át kell nézni a képeket és a `docs/teszt_kimenet_valos.txt`-t
   - be kell építeni őket a `TESZTEK_W04.md` „Valós rendszeren” oszlopába, a README-be és az `ELOTTE_UTANA.md`-be
   - újra kell építeni a ZIP-et
2. Neptun-kódok beírása a README csapattáblázatába (jelenleg `[NEPTUN]` helyőrzők).
3. Gábor: környezet telepítése, tesztek futtatása, a bővítés átnézése, T2/T3 a valódi rendszeren.
4. A 2 perces közös bemutató és a két Elevator Speech videó felvétele.
5. Beküldés december 13-ig.

## 6. Szabályok a további munkához

- A `private/` mappa és a valódi kulcsok, a felhasználói adatbázis, a Hugging Face token és a jelszavak **soha** nem kerülhetnek a ZIP-be, repóba vagy dokumentumba.
- Személyes hanganyag nem kerülhet nyilvános tárba.
- A dokumentáció a csapat hangján szól. Minden munkarész annak a tagnak a nevén szerepeljen, aki azt ténylegesen elvégzi, és ne kerüljön bele valótlan szerzőségi állítás.
- Stílus: gondolatjelet (—) ne használj.
