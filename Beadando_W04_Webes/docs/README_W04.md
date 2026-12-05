# W04: Két megbeszélés összehasonlítása

Webalkalmazás-fejlesztés beadandó, 2026. Választott feladat: **W04 Két megbeszélés összehasonlítása** (Omega Meeting Notes HTML5 webkliens bővítése).

> **[CSAPAT KITÖLTI]** Tantárgy és kurzus (pl. LA60), csapatnév, leadás dátuma.

## Tartalom

1. [Rövid leírás](#1-rövid-leírás)
2. [Kiinduló állapot és saját fejlesztés](#2-kiinduló-állapot-és-saját-fejlesztés)
3. [Rendszerkövetelmények és programverziók](#3-rendszerkövetelmények-és-programverziók)
4. [Telepítés és indítás a valódi rendszeren](#4-telepítés-és-indítás-a-valódi-rendszeren)
5. [API-konfiguráció](#5-api-konfiguráció)
6. [Használat](#6-használat)
7. [Tesztelés](#7-tesztelés)
8. [Biztonság és adatvédelem](#8-biztonság-és-adatvédelem)
9. [Ismert korlátok](#9-ismert-korlátok)
10. [Csapat és hozzájárulás](#10-csapat-és-hozzájárulás)
12. [A beadott anyagok jegyzéke](#12-a-beadott-anyagok-jegyzéke)

## 1. Rövid leírás

A kiinduló MeetingNotes webkliensben egyszerre csak egy megbeszélés átirata vagy összesítője nyitható meg. Ha a felhasználó két megbeszélést akar összevetni (például egy heti egyeztetést az előzőhöz, vagy ugyanannak a felvételnek két feldolgozását), két ablakban kell kézzel keresgélnie az eltéréseket.

A W04 fejlesztés egy új **Összehasonlítás** menüpontot és képernyőt ad a klienshez:

- két választólista a bejelentkezett felhasználó **saját** megbeszéléseivel (cím és dátum);
- az **átirat** vagy az **összesítő** megjelenítése két párhuzamos oszlopban, a cím, az időpont és a feldolgozási állapot jól látható fejlécével;
- **szövegszintű különbségjelölés**: előbb soralapú, majd a módosult sorokon belül szószintű diff; a csak „A”-ban szereplő szöveg pirosan áthúzva, a csak „B”-ben szereplő zöld kiemeléssel látszik;
- összesítő sáv („N új szó, M törölt szó, K módosult sor”, illetve „A két szöveg azonos, nincs eltérés.”) és jelmagyarázat;
- „Csak eltérések” szűrő, A és B felcserélése, lista frissítése;
- „Időbélyegek és beszélők nélkül” kapcsoló: az átirat sorainak elején álló időbélyeg és beszélőcímke nem számít eltérésnek;
- kulturált hibakezelés: feldolgozás alatt álló, sikertelen vagy hiányzó eredmény, ugyanaz a megbeszélés mindkét oldalon, 401/404/503/504 és hálózati hiba;
- biztonságos megjelenítés: minden szöveg `textContent`-tel kerül az oldalra, a HTML-nek látszó tartalom nem hajtódik végre.

Mire jó? Gyorsan látható, mi változott két megbeszélés között (új feladatok, módosult határidők, új résztvevők), és ellenőrizhető, hogy ugyanannak a felvételnek az újrafeldolgozása eltér-e az előzőtől.

A fejlesztés **csak a HTML5 klienst** érinti. A MeetingNotesAPI-n, az OmegaAI-n és az adatbázisokon nem változtattunk (indoklás: [5. fejezet](#5-api-konfiguráció)).

## 2. Kiinduló állapot és saját fejlesztés

A kiinduló állapot az eredeti, kiadott HTML5 kliens (a Git-tárolóban az első, `746adb8` commit: „Kiinduló állapot: eredeti HTML5 kliens (ui3)”). A saját fejlesztés különbsége a kliensben: `git diff --stat 746adb8 HEAD -- MeetingNotes_HTML5`:

- a helyben tárolt jsdiff könyvtárral együtt: **10 fájl, 1247 beszúrt és 8 törölt sor**;
- a `js/vendor/` mappa nélkül (`git diff --stat 746adb8 HEAD -- MeetingNotes_HTML5 ':!MeetingNotes_HTML5/js/vendor'`): **8 fájl, 1217 beszúrt és 8 törölt sor**, ebből tesztkód (`tests/`) 416 sor. A `js/vendor/` két fájlja: `diff.min.js` (1 sor, 17 479 bájt, minimalizált jsdiff 5.2.0) és `diff.LICENSE.txt` (29 sor).

A tároló többi része (dokumentáció: `docs/`, fejlesztői eszközök: `devtools/`) nem a kliens része. A módosított és új fájlok leírása: [MODOSITOTT_FAJLOK.md](MODOSITOTT_FAJLOK.md). A képpárok rövid magyarázata: [ELOTTE_UTANA.md](ELOTTE_UTANA.md).

| Nézet | Előtte (eredeti kliens) | Utána (W04) | Különbség |
|---|---|---|---|
| Oldalsáv a bejelentkezés után | [elotte/02_attekintes.png](screenshots/elotte/02_attekintes.png) | [utana/01_menu_uj_menuponttal.png](screenshots/utana/01_menu_uj_menuponttal.png) | Új „Összehasonlítás” menüpont a negyedik helyen. |
| Megbeszélés megtekintése | [elotte/03_megbeszeles_atirat.png](screenshots/elotte/03_megbeszeles_atirat.png) | [utana/02_osszehasonlitas_ures.png](screenshots/utana/02_osszehasonlitas_ures.png) | Előtte egyszerre egy átirat; utána két választó és saját nézet. |
| Átirat | [elotte/03_megbeszeles_atirat.png](screenshots/elotte/03_megbeszeles_atirat.png) | [utana/04_teszt2_eltero.png](screenshots/utana/04_teszt2_eltero.png) | Két átirat egymás mellett, kiemelt eltérésekkel és számokkal. |
| Összesítő | [elotte/04_megbeszeles_osszesito.png](screenshots/elotte/04_megbeszeles_osszesito.png) | [utana/05_teszt2_osszesito.png](screenshots/utana/05_teszt2_osszesito.png) | Két összesítő nyers szövegének összevetése. |
| Mobil nézet | [elotte/05_mobil_menu.png](screenshots/elotte/05_mobil_menu.png) | [utana/11_mobil.png](screenshots/utana/11_mobil.png) | Az új nézet mobilon: a két oszlop egymás alatt. |

További „utána” képek (tesztek és hibahelyzetek): [TESZTEK_W04.md](TESZTEK_W04.md).

> **Fontos:** az összes fenti kép a fejlesztői teszt-API (mock) mintaadataival készült, nem valódi AI-kimenettel. A végleges beadandóba a valódi rendszerről készült képek kerülnek (lásd [LEADASI_ELLENORZO.md](LEADASI_ELLENORZO.md)).

## 3. Rendszerkövetelmények és programverziók

| Összetevő | Verzió | Mire kell |
|---|---|---|
| Operációs rendszer | Windows 10 vagy 11, x64 | A kiadott rendszer (OmegaAI, MeetingNotesAPI, BAT-fájlok) futtatása. |
| Python | 3.12, x64 | OmegaAI; a `START_HTML5.bat` is Pythonnal (`http.server`) szolgálja ki a klienst. |
| Ollama | a `qwen3:8b` modellel, `http://127.0.0.1:11434` | Az összesítő (Qwen) elkészítése. |
| OmegaAI | v1.7.4-rc2 | Hangfeldolgozás (Whisper, pyannote, Qwen), a kiadott csomag szerint. |
| .NET SDK | 10 | A MeetingNotesAPI (ASP.NET Core) fordítása és futtatása. |
| Böngésző | Chrome, Edge vagy Firefox aktuális verziója | A HTML5 kliens. |
| Node.js | 18 vagy újabb (mi 22.23.4-gyel futtattuk) | **Csak** az automatikus egységtesztekhez és a fejlesztői teszt-API-hoz. A kliens futtatásához nem kell. |
| Python Playwright | 1.63.0 (Chromium) | **Csak** a képernyőképek és böngészős tesztek automatikus elkészítéséhez (`devtools/`). |
| Git | aktuális verzió | A tároló letöltése; a `devtools/baseline_screenshots.py` ezzel bontja ki az eredeti klienst. |
| Hugging Face fiók | olvasási (read) token | A pyannote modell letöltése az OmegaAI telepítésekor. |

A kliensnek nincs build lépése és nincs npm-függősége. A diff könyvtár (jsdiff 5.2.0, BSD-3 licenc) helyben van: `js/vendor/diff.min.js`, CDN-t nem használunk.

## 4. Telepítés és indítás a valódi rendszeren

Az alábbi sorrendet a csapat Windows-gépén végigjártuk; ezzel indult el a teljes rendszer (OmegaAI, MeetingNotesAPI, HTML5 kliens). A MeetingNotesAPI-t és az OmegaAI-t a W04 nem módosítja.

### 4.1 Előfeltételek

- Windows 10 vagy 11, x64.
- Python 3.12, x64.
- Ollama a `qwen3:8b` modellel (`ollama pull qwen3:8b`). Mi a modelleket a `D:\OmegaAI_Data\ollama` mappában tároltuk az `OLLAMA_MODELS` környezeti változóval, mert a C: meghajtón kevés volt a hely. Ez nem kötelező.
- .NET 10 SDK.
- Git.
- Hugging Face fiók olvasási (read) tokennel, és a modell feltételeinek elfogadása itt: <https://huggingface.co/pyannote/speaker-diarization-community-1>. A token csak a helyi gépen, a telepítő PowerShell-ablakában szerepel; nem kerül a forráskódba, a tárolóba vagy a beadott csomagba.

### 4.2 OmegaAI telepítése

Tipp: a kiadott csomagot először másoljuk egy ékezet és szóköz nélküli útvonalra, például `C:\OmegaAI_Csomag`.

PowerShellben, a csomag `OmegaAI_Install_API` mappájában:

```powershell
cd C:\OmegaAI_Csomag\OmegaAI_Install_API
$env:HF_TOKEN = "hf_..."          # saját read token; ugyanebben az ablakban fusson a telepítés
.\TELEPITES.bat CHECK              # a gép ellenőrzése
.\TELEPITES.bat INSTALL            # telepítés
```

Az `INSTALL` a `C:\OmegaAI` mappába telepít: Python virtuális környezet (`.venv`), Whisper large-v3, pyannote speaker-diarization-community-1, FFmpeg. A Qwen modellt az Ollamán keresztül (`http://127.0.0.1:11434`) ellenőrzi.

### 4.3 OmegaAI indítása

Az `OmegaAI_Install_API` csomagmappa gyökeréből:

```powershell
.\INDITAS_QWEN_8B.bat
```

Az ablakot hagyjuk nyitva, amíg a rendszert használjuk. Ellenőrzés: a Swagger felület a <http://127.0.0.1:8768/docs> címen nyílik meg.

### 4.4 MeetingNotesAPI

1. **Másolás.** A csomag `MeetingNotesAPI` mappáját másoljuk például a `C:\OmegaAI_Csomag\MeetingNotesAPI` helyre, a csomagban lévő `private\` mappa **nélkül**. Az a kiadó saját titkait tartalmazza; nekünk saját kulcs és saját adatbázis kell.
2. **Közös API-kulcs.** A `MeetingNotesAPI` mappa gyökerében lévő `KULCS_BEALLITAS.bat` menüjében a **2.** pont az OmegaAI kulcsát (`C:\OmegaAI\config\api-key.txt`) bemásolja a MeetingNotesAPI `private\meetingnotes.secrets.json` fájljába (`MeetingNotes` → `OmegaAi` → `ApiKey`). Így a két oldalon egyetlen, azonos `X-Api-Key` kulcs van. A kulcs csak a szerver `private\` mappájába kerül, a böngészős kliensbe soha.
3. **Fordítás:** a `MeetingNotesAPI` mappában `dotnet build MeetingNotesAPI.csproj -c Debug`. A sikeres fordítás végén „Build succeeded” üzenet jelenik meg.
4. **Tesztfelhasználó:** a `MeetingNotesAPI` mappa gyökerében lévő `09_UJ_FELHASZNALO.bat`. Bekéri az e-mail-címet és a jelszót, és létrehozza a fiókot a helyi SQLite adatbázisban (a `Program.cs` `--create-user` módja, HTTP-szerver indítása nélkül). Jelszószabály: legalább 10 karakter, kisbetű, nagybetű, számjegy és speciális karakter. Tesztcímet használjunk (például `teszt.anna@example.com`), hogy a képernyőképeken ne legyen személyes adat. A jogosultsági teszthez (H4) hozzunk létre egy második fiókot is.
5. **Indítás:** `scripts\03_INDITAS.bat` (`dotnet run` a launch profillal). Az API címe: `http://localhost:5200`. Az ablakot hagyjuk nyitva.

### 4.5 A HTML5 kliens

A beadott `MeetingNotes_HTML5` mappában:

```powershell
.\START_HTML5.bat
```

Ez a `127.0.0.1:5500` címen indít statikus webszervert (Python `http.server`, a `C:\OmegaAI\.venv` Pythonjával, ennek hiányában a `py -3` vagy `python` paranccsal). Az ablakot hagyjuk nyitva, majd a böngészőben nyissuk meg a **<http://localhost:5500>** címet. Bejelentkezés a 4.4 pontban létrehozott fiókkal, majd az oldalsávban az **Összehasonlítás** menüpont.

**A hostnévnek egyeznie kell.** A `js/config.js` a kliens hostnevéhez igazítja az API címét (`localhost` → `http://localhost:5200`, `127.0.0.1` → `http://127.0.0.1:5200`). A bejelentkezési süti (`MeetingNotes.Identity`, HttpOnly, SameSite=Lax) csak akkor működik, ha a kliens és az API ugyanazt a hostnevet használja: `localhost` a `localhost`-tal.

Frissítés után Ctrl+F5 tölti be biztosan az új fájlokat. A W04 verziójelölése: `RELEASE = 'v1.7.4-rc2-single-key-ui3-w04-2'` (az `app.js`-ben, a bal alsó sarokban is látszik), a szkriptek és a stíluslap `?v=w04-2` gyorsítótár-azonosítót kapnak.

### 4.6 Hibaelhárítás

- **Bejelentkezés után azonnal visszadob a belépő ablakra, mintha lejárt volna a munkamenet.** Ok: eltér a két oldal API-kulcsa. Az OmegaAI `require_key` függvénye (`main.py`, 93–96. sor) ilyenkor 401-et ad; a MeetingNotesAPI `ForwardAsync` metódusa (`OmegaAiGateway.cs`, 110–111. sor) ezt a státuszkódot változatlanul továbbadja; a kliens `api()` függvénye (`app.js`, 100. sor) minden nem `/auth/` útvonalon érkező 401-re kijelentkeztet. Megoldás: `KULCS_BEALLITAS.bat`, **2.** menüpont, majd az OmegaAI és a MeetingNotesAPI újraindítása.
- **A bejelentkezés nem marad meg, vagy a kérések CORS-hibát adnak.** A kliens és az API hostneve eltér (például a kliens `http://127.0.0.1:5500`, az API `localhost`). Mindkettőt ugyanazon a néven nyissuk meg: <http://localhost:5500>. Ha a kliens más eredetről fut, azt a MeetingNotesAPI `api-frontend-cors.json` fájljában (`MeetingNotes:AllowedFrontendOrigins`) engedélyezni kell; hitelesített, sütis kérésnél `*` nem használható.
- **A `09_UJ_FELHASZNALO.bat` jelszóhibát ír.** A jelszó nem felel meg a szabálynak: legalább 10 karakter, kisbetű, nagybetű, számjegy és speciális karakter.
- **„No XML encryptor configured” figyelmeztetés a MeetingNotesAPI indításakor.** Helyi futtatásnál normális: a Data Protection kulcsai titkosítás nélkül kerülnek a `private\` mappába. Teendő nincs.

## 5. API-konfiguráció

**Kliensoldali beállítás.** Az API címe a `js/config.js` fájlban van (nem módosítottuk). Ide soha nem kerül API-kulcs, jelszó vagy kapcsolati adat: a kliens csak a MeetingNotesAPI-t hívja, a böngésző a HttpOnly sütivel azonosítja magát (`fetch` + `credentials: 'include'`).

**Felhasznált végpontok.** A W04 kizárólag a már létező, olvasó végpontokat használja, a meglévő `api()` segédfüggvényen keresztül:

| Végpont | Válasz | Mire használjuk |
|---|---|---|
| `GET /api/meetings` | JSON tömb: `[{id, title, time}]` | A két választólista feltöltése a saját megbeszélésekkel. |
| `GET /api/meetings/{id}` | JSON (a feldolgozás állapota: `status`, `has_transcript`, `has_summary`, `summary_requested`, `title`, `started_at`, `created_at_utc` stb.) | Először ezt kérjük le, és ebből döntjük el, elérhető-e a kért eredmény (`classifyAvailability`). |
| `GET /api/meetings/{id}/transcript` | `text/plain` | Az átirat, csak ha az állapot szerint kész. |
| `GET /api/meetings/{id}/summary` | `text/plain` (Markdown) | Az összesítő, csak ha az állapot szerint kész. |

A két oldal lekérése párhuzamosan fut (oldalanként: állapot, majd szöveg). Módosító kérést nem küldünk, ezért CSRF-token sem kell.

**HTTP-hibák kezelése** (`compareErrorMessage` az `app.js`-ben):

| Kód | Jelentés | Mit lát a felhasználó |
|---|---|---|
| 401 | Nincs vagy lejárt a munkamenet | A meglévő `api()` a bejelentkező ablakot nyitja; a `resetCompare()` törli az előző összehasonlítást és listát. |
| 404 | A megbeszélés nem létezik, vagy nem a bejelentkezett felhasználóé | „…: nem található, vagy nem a te fiókodhoz tartozik.” Ha az állapot szerint kész szöveg 404-et ad: „…jelenleg nem érhető el (lehet, hogy éppen frissül).” |
| 503 | Az OmegaAI vagy a háttérszolgáltatás nem érhető el | „…a feldolgozó szolgáltatás átmenetileg nem érhető el (503).” |
| 504 | Időtúllépés | „…a szerver nem válaszolt időben (504).” |
| nincs válasz | Hálózati hiba, az API nem fut | „…nem sikerült kapcsolódni az API-hoz.” |

A hibaüzenet a nézet állapotsávjában (`role="status"`, `aria-live`) és felugró értesítésben is megjelenik; a szerver szövege legfeljebb 200 karakterre rövidítve, szövegként kerül ki.

**Miért nem kellett új végpont?** A feladat két *saját* megbeszélés összevetése. Ehhez minden adat elérhető a meglévő végpontokon, és a tulajdonjog ellenőrzése már a szerveren megtörténik: a MeetingNotesAPI `ClientKeyMiddleware` osztálya minden `/api/meetings/{id}/…` kérésnél ellenőrzi az SQLite `MeetingJobs` táblában, hogy az azonosító a bejelentkezett felhasználóé-e, és ha nem, 404-et ad (`{"error":"Nincs ilyen saját feldolgozás."}`). A `GET /api/meetings` lista is csak a saját tételeket adja vissza. Egy külön „összehasonlító” végpont ugyanezt az ellenőrzést duplikálná, és a diff kiszámítása a szerveren nem adna többletet, mert a szövegek kicsik, a kliensen gyorsan összevethetők. Így a fejlesztés nem érinti az API-t, és a kiadott szerver változtatás nélkül használható.

## 6. Használat

1. Bejelentkezés után kattints az oldalsávban az **Összehasonlítás** menüpontra. A nézet betölti a saját megbeszéléseidet („N saját megbeszélés közül választhatsz.”). Ha kettőnél kevesebb van, a nézet figyelmeztet.
2. Válassz egy megbeszélést az **„A”** és egyet a **„B”** listában (cím és feltöltési idő látszik).
3. Válaszd ki, mit hasonlítasz össze: **Átirat** vagy **Összesítő**.
4. Kattints az **Összehasonlítás** gombra. Betöltés közben a gomb tiltott.
5. Az eredmény:
   - felül az összesítő sáv a számokkal és a jelmagyarázattal;
   - alatta két oszlop: fejlécben cím, „Időpont” (a megadott megbeszélés-időpont), „Feltöltve” és a feldolgozási állapot; alatta a sorszámozott szöveg;
   - **piros, áthúzott**: csak az „A”-ban szereplő szöveg; **zöld, félkövér**: csak a „B”-ben szereplő szöveg; jelöletlen: közös.
6. **Csak eltérések**: elrejti az azonos sorokat („… N azonos sor elrejtve”), újratöltés nélkül.
7. **Időbélyegek és beszélők nélkül**: a már letöltött szövegeket új API-kérés nélkül hasonlítja újra úgy, hogy a sorok elején álló időbélyeg (`[00:00:12–00:00:18]`) és beszélőcímke (`SPEAKER_00:` vagy személynév) kimarad. Így csak a tartalmi eltérések látszanak.
8. **Csere gomb** (a két lista között): felcseréli A-t és B-t, és ha volt eredmény, újra összehasonlít.
9. **Lista frissítése**: újra lekéri a megbeszéléslistát (például új feltöltés után).

Ha az egyik oldal még feldolgozás alatt áll vagy hibás, a nézet ezt az oszlopban és az állapotsávban jelzi, a másik oldal pedig jelölés nélkül olvasható marad.

## 7. Tesztelés

A tesztek részletes leírása, elvárt és tényleges eredménye: [TESZTEK_W04.md](TESZTEK_W04.md).

### 7.1 Egységtesztek (Node, külső csomag nélkül)

```bash
cd MeetingNotes_HTML5
node --test
```

25 teszt fut két fájlból: `tests/compare-core.test.js` (19 teszt, köztük a három kötelező és 4 teszt az időbélyeg-kihagyásra) és `tests/compare-time.test.js` (6 időzóna-teszt). Az utóbbi a Date első használata előtt `Europe/Budapest` időzónát állít be (`process.env.TZ`), ezért a sima `node --test` is budapesti időzónában ellenőriz, külön környezeti változó nélkül; egy tesztje gyermekfolyamatban `America/New_York` időzónában is fut. Utolsó futásunk: `# tests 21`, `# pass 21`, `# fail 0` (teljes kimenet: [teszt_kimenet_node.txt](teszt_kimenet_node.txt)).

### 7.2 Böngészős tesztoldal (szerver nélkül)

Nyisd meg dupla kattintással a `MeetingNotes_HTML5/tests/compare.test.html` fájlt. Az oldal a valódi `compare-core.js` és `diff.min.js` fájlokat tölti be, és 11 ellenőrzést futtat (köztük a biztonságos megjelenítést, a `<del>`/`<ins>` jelölést, az időpontok kezelését és azt, hogy nem fut `alert()`). Siker esetén zöld sáv: „Mind a 11 teszt sikeres.” Automatikusan: `python3 devtools/run_html_test.py`. Kép: [utana/12_tesztoldal.png](screenshots/utana/12_tesztoldal.png).

### 7.3 Kézi tesztek a valódi rendszeren

A kötelező T1–T3 tesztet és legalább egy hibahelyzetet a beadás előtt a valódi MeetingNotesAPI + OmegaAI rendszeren is el kell végezni (lépések: [TESZTEK_W04.md](TESZTEK_W04.md)). Ehhez javasolt tesztadat:

- T1: ugyanazt a rövid, saját tesztfelvételt kétszer feltölteni (két külön feldolgozás, várhatóan azonos átirattal; ha a Whisper mégis eltérést ad, az valódi eltérés, nem hamis jelölés);
- T2: két hasonló, de néhány mondatban eltérő saját felvétel;
- T3: a valódi beszédfelismerés hangból ritkán ír ki szó szerinti `<script>` szöveget, ezért egy rövid teszt-MP3 feltöltésekor a **Megbeszélés címe** mezőbe írjunk HTML-nek látszó szöveget (például `Biztonsági teszt <img src=x onerror=alert(1)>`). A cím a választólistában és az oszlop fejlécében is megjelenik, és ott betű szerint kell látszania (részletek: [TESZTEK_W04.md](TESZTEK_W04.md), T3).

### 7.4 Fejlesztői teszt-API (mock), csak fejlesztéshez

> **Figyelem:** a fejlesztői teszt-API (`devtools/mock-api/`) **NEM a valódi rendszer, és NEM ad valódi AI-kimenetet.** Előre megírt mintaadatokkal utánozza a MeetingNotesAPI HTTP-szerződését (süti, CORS, CSRF, 401, tulajdonosi 404, `text/plain` átirat). Azért készült, hogy a klienst olyan gépen is fejleszteni és automatikusan tesztelni lehessen, ahol a nagy modellek nem futnak. **Nem része az értékelt funkciónak**, és nem helyettesíti a valódi rendszeren végzett bemutatót.

A tároló gyökeréből:

```bash
devtools/mock-api/start-dev.sh      # mock API :5200, a tároló kliense :5500
# böngészőben: http://localhost:5500/  belépés: teszt.a@example.com / Teszt1234!
devtools/mock-api/stop-dev.sh
```

Tesztfiókok: `teszt.a@example.com` és `teszt.b@example.com`, jelszó: `Teszt1234!` (csak a mockban létező tesztadat). A `POST /__mock/reset` visszaállítja a mintaadatokat. A mock a valódi szerződés szerinti időformátumokat küldi (lásd [9. fejezet](#9-ismert-korlátok)), és a „Biztonsági teszt” mintamegbeszélés címe HTML-nek látszik.

Automatikus böngészős tesztek (Python Playwright és Chromium kell; mindegyik szkript maga indítja és állítja le a mockot, a böngésző `hu-HU` és `Europe/Budapest`):

```bash
python3 devtools/after_screenshots.py     # 13 „utána” kép (docs/screenshots/utana/) és 30 ellenőrzés
python3 devtools/e2e_fo.py                # fő E2E-teszt: 31 ellenőrzés
python3 devtools/e2e_hibaagak.py          # hibaágak (404, 503, 504, 401, újrabejelentkezés, versenyhelyzet): 12 ellenőrzés
python3 devtools/regresszio.py            # a meglévő nézetek regressziója: 12 ellenőrzés
python3 devtools/run_html_test.py         # a böngészős tesztoldal: 11 ellenőrzés
python3 devtools/baseline_screenshots.py  # 5 „előtte” kép az EREDETI klienssel (a 746adb8 commitból kibontva)
```

Utolsó futás (2026.11.18): 30/30, 31/31, 12/12, 12/12 és 11/11 sikeres ellenőrzés; az „előtte” futás konzolhiba és sikertelen kérés nélkül. A teljes napló: [teszt_kimenet_bongeszo.txt](teszt_kimenet_bongeszo.txt).

## 8. Biztonság és adatvédelem

- **Nincs HTML-értelmezés.** Az új kód minden felhasználói és szerveroldali szöveget `textContent`-tel, `document.createElement`-tel vagy `new Option()`-nel tesz az oldalra. A W04 kódban (`compare-core.js`, az `app.js` W04 része) `innerHTML` nincs, csak megjegyzésben említjük. A `<script>` vagy `<img onerror=…>` tartalmú átirat és a HTML-nek látszó cím (választó, oszlopfejléc) betű szerint, szövegként látszik (T3).
- **Akadálymentes jelölés.** A törölt szakasz `<del>`, az új szakasz `<ins>` elembe kerül (szintén csak `textContent`-tel), így a változás nem csak színnel jelölt; a megjelenés a stíluslap szerint ugyanaz, mint korábban.
- **Nyers szöveg összevetése.** Az összesítőnél a nyers Markdown szöveget hasonlítjuk össze, nem a megjelenített HTML-t, így a diff nem állít elő HTML-t.
- **Csak saját adat.** A választólista a `GET /api/meetings` saját tételeiből áll; kézzel beírt idegen azonosítóra a szerver 404-et ad (H4). Az azonosítókat a kliens is ellenőrzi (`^[a-f0-9]{32}$`), és `encodeURIComponent`-tel teszi az URL-be.
- **Kijelentkezéskor törlés.** A `resetCompare()` a `showLogin()`-ból hívódik: törli a listát, az eredményt és érvényteleníti a folyamatban lévő kéréseket, így a következő felhasználó nem látja az előző összehasonlítását.
- **Versenyhelyzet.** Sorszámos védelem (`compareState.seq`, `listSeq`): egy lassan érkező régi válasz nem írhatja felül az újabbat.
- **Nincs titok a kliensben és a tárolóban.** A kliens nem tartalmaz API-kulcsot, jelszót vagy kapcsolati adatot. A MeetingNotesAPI `private/` mappája (`meetingnotes.secrets.json`, `meetingnotes.auth.json`, SQLite adatbázis, Data Protection kulcsok) és az OmegaAI kulcsai, valamint a Hugging Face token **soha nem kerülnek** a beadott tárolóba vagy ZIP-be.
- **Csak tesztadat.** Fejlesztéshez és a képekhez kizárólag kitalált mintaadatot (mock) használtunk. A valódi bemutatóhoz saját, nem bizalmas tesztfelvételt használunk; valódi bizalmas hangfelvétel vagy személyes adat nem kerül a beadandóba.

## 9. Ismert korlátok

- **Időpontok és időzónák.** Három időadat érkezik, eltérő formában:
  - *A lista `time` mezője* (`GET /api/meetings`) a MeetingNotesAPI `CreatedAtUtc` értéke. Ezt a `MeetingsController.cs` (93. sor) `DateTime.UtcNow`-val írja. Az EF Core SQLite-szolgáltatója a `DateTime`-ot szövegként (`TEXT`) tárolja, és visszaolvasáskor `Kind=Unspecified` értéket ad, ezért a System.Text.Json eltolás nélkül írja ki (például `2026-11-03T09:41:12.1234567`). Az érték tehát UTC, csak a jelölés hiányzik: a `formatDateTime(value, {naive: 'utc'})` `Z`-t fűz hozzá, és a böngésző helyi idejére vált (budapesti téli időben +1 óra). Ez jelenik meg a választólistában.
  - *A státusz `created_at_utc` mezője* (OmegaAI, Python `isoformat()`) `+00:00` eltolást tartalmaz, ezért egyértelmű; ebből készül a fejléc „Feltöltve” értéke, helyi időben.
  - *A státusz `started_at` mezője* a feltöltéskor a kliens `datetime-local` mezőjéből jön (`app.js`, 372. sor; alapértéke a helyi idő szerinti „most”, 1471. sor), vagyis a felhasználó helyi faliórája szerinti idő, időzóna nélkül (például `2026-11-03T09:00`). Ezt a `formatDateTime(value, {naive: 'local'})` változtatás nélkül, eltolás nélkül írja ki a fejléc „Időpont” mezőjébe. Ha szabad szöveg (például „Nincs megadva”), a fejlécben „Időpont: nincs megadva” áll; ha a státusz le sem kérhető, az időpont nem jelenik meg.

  Az **eredeti** lista- és áttekintőnézet `dateTime` függvénye (`app.js`, 32. sor) a `time` mezőt `new Date(value)`-val, `Z` nélkül dolgozza fel, ezért helyi időként értelmezi, és budapesti téli időben 1 órával korábbi időt mutat, mint az Összehasonlítás nézet (a mintaadatokkal: Áttekintés „2026.11.03 09:41”, választó „2026.11.03 10:41”). Ezt a viselkedést nem módosítottuk, mert a W04 feladat az új nézetre vonatkozik, és a meglévő nézetek változatlansága is cél volt (regressziós teszt: `devtools/regresszio.py`). Az időzóna-kezelést egységtesztek ellenőrzik `Europe/Budapest` és `America/New_York` időzónában (`tests/compare-time.test.js`), a mock pedig a valódi formátumokat küldi.
- **Nagyon hosszú átiratok.** A soralapú diff legfeljebb 4 másodpercig futhat; ha ez lejár, a nézet egyszerűsített összevetést mutat (a teljes szöveg egy módosult blokként), és ezt jelzi. 20 000 karakternél hosszabb sorpáron nincs szószintű bontás, a sor egészében jelölt. Az egységteszt 20 000 soros átiratot is ellenőriz.
- **A diff szöveges, nem tartalmi.** Az eltérés betűk és szavak szintjén értendő: egy átfogalmazott, de azonos jelentésű mondat eltérésként jelenik meg, és a módszer nem ismeri fel az áthelyezett bekezdéseket. Ha két sor 35%-nál kevésbé hasonló, a teljes sort jelöljük, mert a szavankénti jelölés ilyenkor nehezen olvasható.
- **Időbélyegek.** Az átiratok időbélyegei (`[00:00:12–00:00:18]`) és a beszélőcímkék (`SPEAKER_00:`, átnevezés után személynév) alapból a szöveg részei, ezért eltérésként jelennek meg akkor is, ha csak az időzítés más. Az „Időbélyegek és beszélők nélkül” kapcsolóval ezek kihagyhatók; ilyenkor viszont az sem látszik, ha ugyanazt a mondatot más beszélő mondta.
- **Helyben elrejtett tételek.** Azokat a régi tételeket, amelyeket az eredeti kliens Törlés funkciója csak a böngészőben rejtett el, a választólista sem mutatja (ugyanaz a szűrés, mint a listanézetben).

## 10. Csapat és hozzájárulás

| Név | Neptun-kód | Felelős terület |
|---|---|---|
| Schubert Tamás | [NEPTUN] | Felület és API-kapcsolat (`index.html`, `app.js` W04 része, `site.css` W04 blokk); a valódi rendszer (OmegaAI, MeetingNotesAPI) telepítése és üzemeltetése; T1 és hibaesetek a valódi rendszeren; közös bemutató felvétele |
| Juhász Gábor | [NEPTUN] | Összehasonlító logika (`compare-core.js`, időbélyeg-kihagyás opció) és automata tesztek (`tests/`); T2 és T3 a valódi rendszeren; tesztdokumentáció |

## 11. A beadott anyagok jegyzéke

| Anyag | Hely |
|---|---|
| Teljes forráskód (módosított kliens) | `MeetingNotes_HTML5/` (a Git-tároló gyökeréből) |
| Áttekintő README | [../README.md](../README.md) |
| Módosított és új fájlok leírása | [MODOSITOTT_FAJLOK.md](MODOSITOTT_FAJLOK.md) |
| Tesztdokumentáció | [TESZTEK_W04.md](TESZTEK_W04.md) |
| Tesztkimenetek | [teszt_kimenet_node.txt](teszt_kimenet_node.txt), [teszt_kimenet_bongeszo.txt](teszt_kimenet_bongeszo.txt) |
| Előtte és utána képek | `screenshots/elotte/` (5 kép), `screenshots/utana/` (13 kép), összevetés: [ELOTTE_UTANA.md](ELOTTE_UTANA.md) |
| Bemutató forgatókönyve | [BEMUTATO_FORGATOKONYV.md](BEMUTATO_FORGATOKONYV.md) |
| Leadási ellenőrzőlista | [LEADASI_ELLENORZO.md](LEADASI_ELLENORZO.md) |
| Fejlesztői eszközök (nem értékelt rész) | `devtools/mock-api/` (leírás: `devtools/mock-api/README_HU.md`), `devtools/after_screenshots.py`, `devtools/baseline_screenshots.py`, `devtools/e2e_fo.py`, `devtools/e2e_hibaagak.py`, `devtools/regresszio.py`, `devtools/run_html_test.py`, `devtools/devserver.py` |
