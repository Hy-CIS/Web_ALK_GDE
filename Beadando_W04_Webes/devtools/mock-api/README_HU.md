# Fejlesztői teszt-API (mock) a MeetingNotes HTML5 klienshez

**Ez NEM a valódi rendszer, és NEM ad valódi AI-kimenetet.** A `server.js` egy fejlesztői teszt-API (mock), amely a MeetingNotesAPI (.NET 10) és az OmegaAI (Python) HTTP-szerződését utánozza előre megírt mintaadatokkal (`seed.json`). Kizárólag fejlesztésre és automatikus tesztekre szolgál olyan gépen, ahol a valódi backend és a nagy méretű modellek nem futtathatók.

A beadandó **végleges bemutatóját a valódi MeetingNotesAPI + OmegaAI rendszerrel kell elkészíteni.**

## Indítás és leállítás

A tároló gyökeréből:

```bash
devtools/mock-api/start-dev.sh                 # mock API: http://localhost:5200, kliens: http://localhost:5500/
devtools/mock-api/start-dev.sh /út/a/klienshez # másik kliensmappa kiszolgálása
devtools/mock-api/stop-dev.sh
```

Alapértelmezésben a tároló `MeetingNotes_HTML5` mappáját (a W04 klienst) szolgálja ki. Külön is indítható: `node server.js` és `node static.js [mappa] [port]`. Csak Node 22 kell, külső csomag nem. A futási naplók és PID-fájlok a `.run/` mappába kerülnek (a `.gitignore` kizárja).

## Automatikus szkriptek (a tároló gyökeréből, Python Playwright + Chromium)

Mindegyik maga indítja és állítja le a mockot és a statikus szervert (a közös segéd: `devtools/devserver.py`), a böngésző `hu-HU` nyelvű és `Europe/Budapest` időzónájú.

| Szkript | Mit csinál |
|---|---|
| `python3 devtools/after_screenshots.py` | Az „utána” képek (`docs/screenshots/utana/`) és a T1–T3, H1–H5, A2 ellenőrzések. |
| `python3 devtools/baseline_screenshots.py` | Az „előtte” képek (`docs/screenshots/elotte/`) az EREDETI klienssel: alapértelmezésben a `746adb8` commitból bontja ki (`git archive`), vagy `--original-client MAPPA`. |
| `python3 devtools/e2e_fo.py` | Fő E2E-teszt: lista, időpontok, T1–T3 (a címben is), H1–H5, csere, billentyűzet, keskeny nézet. |
| `python3 devtools/e2e_hibaagak.py` | Hibaágak: versenyhelyzet, 404, 503, 504, 401, újrabejelentkezés az Összehasonlítás nézetben, másik felhasználó. |
| `python3 devtools/regresszio.py` | A meglévő nézetek regressziós füsttesztje a W04 klienssel. |
| `python3 devtools/run_html_test.py` | A `tests/compare.test.html` böngészős tesztoldal futtatása (`file://`). |

## Tesztfiókok

| Felhasználó | E-mail | Jelszó |
|---|---|---|
| Teszt Anna | teszt.a@example.com | Teszt1234! |
| Teszt Béla | teszt.b@example.com | Teszt1234! |

## Mit utánoz hűen

- Identity süti (`MeetingNotes.Identity`, HttpOnly, SameSite=Lax, Path=/api), CORS hitelesítéssel csak a `http://localhost:5500` és `http://127.0.0.1:5500` eredetre.
- CSRF: `GET /api/auth/csrf` → `{csrfToken}`, módosító kérésnél `X-CSRF-TOKEN` fejléc; a token felhasználóhoz kötött, hiba esetén 400.
- Bejelentkezés nélkül 401; más felhasználó megbeszélése 404 `{"error":"Nincs ilyen saját feldolgozás."}`.
- Nem kész átirat, összesítő vagy szakasz: 404 `{"detail": "..."}`.
- Időformátumok, ahogy a valódi rendszer küldi: a `GET /api/meetings` lista `time` mezője időzóna-jelölés nélküli, 7 tizedesjegyes UTC érték (C# `CreatedAtUtc`, pl. `2026-11-03T09:41:12.6644754`); a státusz `created_at_utc` mezője Python `isoformat()` alakú, `+00:00` eltolással; a `started_at` a kliens `datetime-local` mezőjének értéke változatlanul (helyi idő, pl. `2026-11-03T09:00`).

## Eltérések a valódi rendszertől

- Az adatok memóriában vannak; újraindításkor vagy `POST /__mock/reset` hívásra visszaáll a `seed.json` állapota.
- Nincs belépési sebességkorlát és fiókzárolás; a regisztráció ki van kapcsolva (403, mint az alapbeállításban).
- Az új feltöltés kb. 18 másodperc alatt „feldolgozódik”, és rögzített minta-átiratot ad. A hangrészletek egyszerű sípolások.
- A beszélőazonosítás sosem javasol személyt.
- A „Biztonsági teszt” mintamegbeszélés címe szándékosan HTML-nek látszik (`<img src=x onerror=alert(1)>`), hogy a cím biztonságos megjelenítése (választó, oszlopfejléc, lista) is ellenőrizhető legyen.
