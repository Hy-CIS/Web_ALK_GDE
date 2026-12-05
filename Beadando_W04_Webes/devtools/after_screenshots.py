#!/usr/bin/env python3
"""
W04 "utána" képernyőképek és böngészős tesztfuttatás a fejlesztői teszt-API-val (mock).

A szkript maga indítja a mock API-t (:5200) és a statikus szervert (:5500) a MÓDOSÍTOTT
klienssel (a tároló MeetingNotes_HTML5 mappája), a végén leállítja őket.

Futtatás (a tároló gyökeréből):
    python3 devtools/after_screenshots.py [--out docs/screenshots/utana]

Képek: 1440x900 @2x (mobil: 390x844 @2x), hu-HU, Europe/Budapest időzóna. Minden kép előtt
megvárjuk, hogy a felugró értesítések (toast) eltűnjenek, így átmeneti értesítés nem kerül a képekre.
A képek a mock mintaadataival készülnek, NEM valódi AI-kimenettel.
Kilépési kód: 0, ha minden ellenőrzés sikeres; különben 1.
"""
import argparse
import datetime
import html
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

import devserver
from devserver import API, BASE, CLIENT, ROOT

EMAIL, PASSWORD = devserver.EMAIL_A, devserver.PASSWORD
IDS = dict(a="7894f5b751eb78dc3e44390cc2eebb24", b="732b537c7a6d46054840de1708db844a",
           c="93e8176b26e6dfb06058efd8ed04dec3", d="05c3dd49212195aa638c848661548846",
           e="427501c3199c667e12718fb25b8d5fa2", f="6dc72106235230e78b915da079a8fecb",
           bela="c990c931d9d20e760c18a40262facd5b")
IDLE = "!document.getElementById('compareBtn').disabled"

results = []


def log(msg):
    print(msg, flush=True)


def check(name, cond, info=""):
    results.append((name, bool(cond)))
    log(("PASS " if cond else "FAIL ") + name + (f"  [{info}]" if info else ""))


def wait_toasts_gone(page):
    page.wait_for_function("document.querySelectorAll('#toastContainer .toast').length === 0", timeout=12000)


def login(page):
    page.goto(BASE)
    page.wait_for_selector("#loginForm", state="visible")
    page.fill("#loginEmail", EMAIL)
    page.fill("#loginPassword", PASSWORD)
    page.click("#loginButton")
    page.wait_for_selector("#loginBackdrop", state="hidden")
    page.wait_for_function("document.getElementById('tenantName').textContent.includes('teszt.a@example.com')")
    page.wait_for_selector("#dashboardJobs .job-row")
    page.wait_for_function("document.getElementById('connectionText').textContent === 'OmegaAI elérhető'")


def open_compare(page):
    page.click(".sidebar [data-nav='compare']")
    page.wait_for_selector("section[data-view='compare'].is-visible")
    page.wait_for_function("document.querySelectorAll('#compareA option').length > 2")


def compare(page, a, b, pattern="Kész|szükséges|nem sikerült|nem található|kapcsolódni"):
    page.select_option("#compareA", a)
    page.select_option("#compareB", b)
    page.click("#compareBtn")
    page.wait_for_function(
        f"{IDLE} && /{pattern}/.test(document.getElementById('compareStatus').textContent)", timeout=10000)


def set_kind(page, kind, pattern="Kész|szükséges"):
    page.click(f"[data-compare-kind='{kind}']")
    page.wait_for_function(
        f"{IDLE} && /{pattern}/.test(document.getElementById('compareStatus').textContent)", timeout=10000)


def shot(page, path, full=True):
    wait_toasts_gone(page)
    page.evaluate("window.scrollTo(0,0)")
    page.wait_for_timeout(500)  # a smooth scroll és CSS-átmenetek befejeződése
    if not full:
        page.screenshot(path=str(path))
    else:
        # A teljes oldalt a nézetablak magasításával fotózzuk (nem full_page módban), így a
        # 100vh magas oldalsáv is a kép aljáig ér, és nem marad alatta üres sáv.
        original = page.viewport_size
        # A .cmp-body max-height:70vh, ezért a magasítás után a tartalom is nőhet: addig
        # ismételjük, amíg a dokumentum magassága nem változik.
        last = None
        for _ in range(10):
            height = page.evaluate("document.documentElement.scrollHeight")
            if height == last:
                break
            last = height
            page.set_viewport_size({"width": original["width"], "height": max(original["height"], height)})
            page.wait_for_timeout(300)
        page.screenshot(path=str(path))
        page.set_viewport_size(original)
        page.wait_for_timeout(200)
    log(f"  kép: {path.name}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=str(ROOT / "docs" / "screenshots" / "utana"))
    args = ap.parse_args()
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    log(f"Futás ideje: {datetime.datetime.now().isoformat(timespec='seconds')}")
    log(f"Kliens: {devserver.rel(CLIENT)}")
    log("Szerverek indítása (fejlesztői teszt-API, NEM valódi AI):")
    log(devserver.start(CLIENT))
    log(f"Mock alaphelyzet: HTTP {devserver.reset()}")

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            log(f"Böngésző: Chromium {browser.version}")
            ctx = browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=2,
                                      locale="hu-HU", timezone_id="Europe/Budapest")
            page = ctx.new_page()
            errors, dialogs = [], []
            page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
            page.on("dialog", lambda d: (dialogs.append(d.message), d.dismiss()))

            # ---- 01: Áttekintés, ugyanaz a keret, mint elotte/02
            log("\n[01] Áttekintés az új menüponttal")
            login(page)
            page.wait_for_load_state("networkidle")
            nav = page.locator(".sidebar [data-nav]").all_inner_texts()
            check("az oldalsávban megjelent az 'Összehasonlítás' menüpont", "Összehasonlítás" in nav, str(nav))
            shot(page, out / "01_menu_uj_menuponttal.png", full=False)

            # ---- 02: üres összehasonlító nézet
            log("\n[02] Az új nézet összehasonlítás előtt")
            open_compare(page)
            opts = page.eval_on_selector_all("#compareA option", "e=>e.map(x=>x.value)")
            check("a választóban csak a saját 6 megbeszélés van (+ üres elem)", len(opts) == 7 and IDS["bela"] not in opts, f"{len(opts)} elem")
            label_a = page.inner_text(f"#compareA option[value='{IDS['a']}']")
            check("választó felirata: a lista naiv UTC ideje (09:41:12.x) budapesti időben", label_a == "Projektindító megbeszélés · 2026.11.03 10:41", label_a)
            check("a morzsamenü: Összehasonlítás", page.inner_text("#breadcrumbCurrent") == "Összehasonlítás")
            check("eredmény még nincs", page.is_hidden("#compareGrid"))
            shot(page, out / "02_osszehasonlitas_ures.png")

            # ---- 03: T1 azonos szövegek
            log("\n[03] T1: azonos átiratok (a vs b)")
            compare(page, IDS["a"], IDS["b"])
            stats = page.inner_text("#compareStatsText")
            marks = page.locator("#compareGrid .cmp-removed, #compareGrid .cmp-added").count()
            check("T1: 'A két szöveg azonos, nincs eltérés.' és 0 kiemelés",
                  stats == "A két szöveg azonos, nincs eltérés." and marks == 0, f"{stats} / kiemelés: {marks}")
            check("T1: mindkét oszlop címe látszik",
                  page.inner_text("#compareNameA") == "Projektindító megbeszélés" and "ismételt" in page.inner_text("#compareNameB"))
            # started_at "2026-11-03T09:00" (helyi falióra) változatlanul; created_at_utc 09:41:12+00:00 -> 10:41 (Budapest).
            check("T1: időpontok a fejlécben (started_at eltolás nélkül, feltöltés helyi időben)",
                  page.inner_text("#compareDateA") == "Időpont: 2026.11.03 09:00 · Feltöltve: 2026.11.03 10:41",
                  page.inner_text("#compareDateA"))
            shot(page, out / "03_teszt1_azonos.png")

            # ---- 04: T2 eltérő szövegek
            log("\n[04] T2: eltérő átiratok (a vs c)")
            compare(page, IDS["a"], IDS["c"])
            stats = page.inner_text("#compareStatsText")
            rem = page.locator("#compareBodyA .cmp-removed").count()
            add = page.locator("#compareBodyB .cmp-added").count()
            check("T2: összesítő számok és kiemelések mindkét oldalon",
                  "új szó" in stats and "törölt szó" in stats and rem > 0 and add > 0
                  and page.locator("#compareBodyA .cmp-added").count() == 0
                  and page.locator("#compareBodyB .cmp-removed").count() == 0,
                  f"{stats} / A törölt: {rem}, B új: {add}")
            check("T2: a törölt szakaszok <del>, az új szakaszok <ins> elemek",
                  page.locator("#compareBodyA del.cmp-removed").count() == rem and page.locator("#compareBodyB ins.cmp-added").count() == add)
            shot(page, out / "04_teszt2_eltero.png")

            # ---- 05: összesítő mód
            log("\n[05] T2: összesítő mód (a vs c)")
            set_kind(page, "summary")
            check("összesítő mód kiválasztva, nyers Markdown szöveg összevetése",
                  page.get_attribute("[data-compare-kind='summary']", "aria-pressed") == "true"
                  and "**" in page.inner_text("#compareBodyA"), page.inner_text("#compareStatsText"))
            shot(page, out / "05_teszt2_osszesito.png")

            # ---- 10: csak eltérések (összesítő módban vagyunk: vissza átiratra)
            log("\n[10] 'Csak eltérések' szűrő (a vs c, átirat)")
            set_kind(page, "transcript")
            total = page.locator("#compareBodyA .cmp-line").count()
            page.check("#compareOnlyChanged")
            same = page.locator("#compareBodyA .cmp-line.is-same").count()
            gaps = page.locator("#compareBodyA .cmp-gap").count()
            shown = page.locator("#compareBodyA .cmp-line").count()
            check("csak eltérések: nincs azonos sor, elrejtett sorok jelölve",
                  same == 0 and shown < total and gaps > 0, f"összes sor: {total}, látható: {shown}, rejtett blokk: {gaps}")
            shot(page, out / "10_csak_elteresek.png")
            page.uncheck("#compareOnlyChanged")

            # ---- 06: T3 XSS
            log("\n[06] T3: HTML-nek látszó tartalom (a vs d)")
            page.evaluate("window.__xss = 0")
            compare(page, IDS["a"], IDS["d"])
            body_b = page.inner_text("#compareBodyB")
            page.wait_for_timeout(800)
            check("T3: a <script>/<img> szöveg betű szerint látszik, nem lett belőle elem",
                  ("<script" in body_b or "<img" in body_b) and page.locator("#compareGrid img, #compareGrid script, #compareGrid iframe").count() == 0,
                  body_b.replace("\n", " | ")[:160])
            name_b = page.inner_text("#compareNameB")
            sel_b = page.evaluate("document.getElementById('compareB').selectedOptions[0].textContent")
            check("T3: a HTML-nek látszó cím a választóban és az oszlopfejlécben betű szerint látszik",
                  name_b == "Biztonsági teszt <img src=x onerror=alert(1)>" and sel_b.startswith(name_b + " · ")
                  and page.locator("section[data-view='compare'] img, section[data-view='compare'] script").count() == 0,
                  f"fejléc: {name_b} / választó: {sel_b}")
            check("T3: nem nyílt párbeszédablak (alert)", not dialogs, str(dialogs))
            shot(page, out / "06_teszt3_xss.png")

            # ---- 07: H1 feldolgozás alatt
            log("\n[07] H1: feldolgozás alatt álló megbeszélés (a vs e)")
            compare(page, IDS["a"], IDS["e"])
            check("H1: kulturált üzenet a B oldalon, a státusz 'Feldolgozás'",
                  "feldolgozás alatt áll" in page.inner_text("#compareBodyB")
                  and "szükséges" in page.inner_text("#compareStatus"),
                  page.inner_text("#compareStatus"))
            check("H1: az A oldal jelölés nélkül olvasható marad",
                  page.locator("#compareBodyA .cmp-line").count() > 0
                  and page.locator("#compareGrid .cmp-removed, #compareGrid .cmp-added").count() == 0)
            shot(page, out / "07_hiba_feldolgozas_alatt.png")

            # ---- H5: sikertelen feldolgozás (kép nélkül, csak napló)
            log("\n[H5] sikertelen feldolgozás (a vs f), kép nélkül")
            compare(page, IDS["a"], IDS["f"])
            check("H5: 'A feldolgozás hibával leállt' üzenet a B oldalon",
                  "hibával leállt" in page.inner_text("#compareBodyB"), page.inner_text("#compareBodyB"))

            # ---- 08: H2 ugyanaz kétszer
            log("\n[08] H2: ugyanaz a megbeszélés mindkét oldalon")
            page.select_option("#compareA", IDS["c"])
            page.select_option("#compareB", IDS["c"])
            requests = []
            page.on("request", lambda r: "/api/meetings/" in r.url and requests.append(r.url))
            page.click("#compareBtn")
            page.wait_for_timeout(500)
            check("H2: figyelmeztetés, nincs eredmény és nincs API-kérés",
                  "Ugyanazt a megbeszélést" in page.inner_text("#compareStatus") and page.is_hidden("#compareGrid") and not requests,
                  page.inner_text("#compareStatus"))
            shot(page, out / "08_hiba_ugyanaz_ketszer.png")

            # ---- 13: H4 másik felhasználó adata (szerveroldali tulajdonos-ellenőrzés)
            log("\n[13] H4: A felhasználó kéri B felhasználó megbeszélését")
            probe = page.evaluate("""async ([api, bela, own]) => {
                const get = async path => {
                    const r = await fetch(api + path, {credentials: 'include', cache: 'no-store'});
                    return {path, status: r.status, type: r.headers.get('content-type') || '', body: (await r.text()).slice(0, 160)};
                };
                return [await get('/api/auth/me'), await get('/api/meetings/' + bela + '/transcript'),
                        await get('/api/meetings/' + bela), await get('/api/meetings/' + own + '/transcript')];
            }""", [API, IDS["bela"], IDS["a"]])
            me, foreign_tr, foreign_st, own_tr = probe
            for r in probe:
                log(f"  GET {r['path']} -> {r['status']} {r['body'][:90]!r}")
            check("H4: idegen átirat 404 'Nincs ilyen saját feldolgozás.'",
                  foreign_tr["status"] == 404 and "Nincs ilyen saját feldolgozás." in foreign_tr["body"])
            check("H4: idegen státusz is 404", foreign_st["status"] == 404)
            check("H4 (kontroll): saját átirat 200", own_tr["status"] == 200)
            # Felületen: az idegen azonosító manipulált választóval
            page.evaluate(f"""() => {{ const s = document.getElementById('compareB');
                s.add(new Option('(kézzel beírt idegen azonosító)', '{IDS['bela']}')); s.value = '{IDS['bela']}'; }}""")
            page.select_option("#compareA", IDS["a"])
            page.evaluate(f"document.getElementById('compareB').value = '{IDS['bela']}'")
            page.click("#compareBtn")
            page.wait_for_function(f"{IDLE} && /nem található/.test(document.getElementById('compareStatus').textContent)")
            ui_msg = page.inner_text("#compareStatus")
            check("H4: a felületen kulturált hibaüzenet", "nem a te fiókodhoz tartozik" in ui_msg, ui_msg)
            wait_toasts_gone(page)
            page.click("#compareReload")  # a kézzel hozzáadott idegen elem eltávolítása a választóból
            page.wait_for_timeout(500)

            rows = "".join(
                f"<tr><td>GET</td><td><code>{html.escape(r['path'])}</code></td>"
                f"<td class='s{r['status']}'>{r['status']}</td><td><code>{html.escape(r['body'])}</code></td></tr>"
                for r in probe)
            ev = ctx.new_page()
            ev.set_content(f"""<!doctype html><html lang="hu"><head><meta charset="utf-8"><title>H4 bizonyíték</title>
<style>body{{font-family:'Segoe UI',Inter,system-ui,sans-serif;margin:36px;color:#18332a;background:#f6f8f5}}
h1{{font-size:24px;margin:0 0 8px}} p{{font-size:14px;color:#53685c;max-width:1150px;line-height:1.6}}
table{{border-collapse:collapse;background:#fff;width:100%;font-size:14px;margin:18px 0}}
td,th{{border:1px solid #e2ebe2;padding:10px 12px;text-align:left;vertical-align:top}} th{{background:#eef5ee}}
code{{font-family:Consolas,monospace;font-size:13px;word-break:break-all}}
.s404{{background:#fff0ee;color:#b7483e;font-weight:800}} .s200{{background:#e7f8e8;color:#157740;font-weight:800}}
.box{{background:#fff;border:1px solid #e2ebe2;border-radius:12px;padding:14px 18px;font-size:14px}}
.warn{{background:#fff3df;border:1px solid #f6e2bd;border-radius:12px;padding:10px 16px;font-size:13px;margin-top:18px}}</style></head>
<body><h1>H4: másik felhasználó megbeszélése nem olvasható (szerveroldali tulajdonos-ellenőrzés)</h1>
<p>A kéréseket a bejelentkezett <b>{html.escape(EMAIL)}</b> (Teszt Anna) böngészős munkamenetéből indítottuk
<code>fetch(..., {{credentials:'include'}})</code> hívással, a MeetingNotes oldal (<code>{BASE}</code>) kontextusában.
A <code>{IDS['bela']}</code> azonosítójú megbeszélés a <b>teszt.b@example.com</b> (Teszt Béla) felhasználóé.
Az utolsó sor kontroll: A felhasználó saját megbeszélése.</p>
<table><tr><th>Metódus</th><th>Útvonal ({API})</th><th>HTTP</th><th>Válasz törzse (első 160 karakter)</th></tr>{rows}</table>
<div class="box"><b>Az Összehasonlítás nézet üzenete</b> ugyanerre az azonosítóra (kézzel a választóba írva):<br><code>{html.escape(ui_msg)}</code></div>
<div class="warn">Fejlesztői teszt-API (mock) futás, {datetime.datetime.now().strftime('%Y.%m.%d %H:%M')}. A mock a valódi
ClientKeyMiddleware viselkedését utánozza (404 <code>{{"error":"Nincs ilyen saját feldolgozás."}}</code>).
A valódi rendszeren ugyanezt meg kell ismételni.</div></body></html>""")
            ev.set_viewport_size({"width": 1440, "height": 900})
            ev.screenshot(path=str(out / "13_jogosultsag_404.png"), full_page=True)
            log("  kép: 13_jogosultsag_404.png")
            ev.close()

            # ---- 11: mobil nézet
            log("\n[11] Mobil nézet (390x844)")
            mctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="hu-HU",
                                       timezone_id="Europe/Budapest", is_mobile=True, has_touch=True)
            m = mctx.new_page()
            m.on("pageerror", lambda e: errors.append(f"mobile pageerror: {e}"))
            login(m)
            wait_toasts_gone(m)
            m.click("#menuBtn")
            m.wait_for_selector("#sidebar.is-open")
            m.wait_for_timeout(400)
            m.click(".sidebar [data-nav='compare']")
            m.wait_for_selector("section[data-view='compare'].is-visible")
            m.wait_for_function("document.querySelectorAll('#compareA option').length > 2")
            m.wait_for_timeout(400)
            compare(m, IDS["a"], IDS["c"])
            cols = m.evaluate("getComputedStyle(document.getElementById('compareGrid')).gridTemplateColumns")
            check("mobil: a két oszlop egymás alatt (1 rácsoszlop)", len(cols.split()) == 1, cols)
            ya = m.evaluate("document.getElementById('compareBodyA').getBoundingClientRect().top")
            yb = m.evaluate("document.getElementById('compareBodyB').getBoundingClientRect().top")
            check("mobil: B oszlop az A alatt", yb > ya, f"A: {ya:.0f}px, B: {yb:.0f}px")
            shot(m, out / "11_mobil.png", full=True)
            mctx.close()

            # ---- 09: H3 API nem elérhető (utolsó, mert leállítjuk a mock API-t)
            log("\n[09] H3: a MeetingNotesAPI nem érhető el")
            pid = devserver.kill_api()
            time.sleep(0.8)
            log(f"  mock API leállítva (PID {pid})")
            compare(page, IDS["a"], IDS["c"], pattern="kapcsolódni")
            st = page.inner_text("#compareStatus")
            check("H3: hálózati hibaüzenet a nézetben, a felület használható marad",
                  "nem sikerült kapcsolódni az API-hoz" in st and not page.is_disabled("#compareBtn"), st)
            check("H3: státusz hiányában a fejlécben csak a lista szerinti feltöltési idő látszik",
                  page.inner_text("#compareDateA") == "Feltöltve: 2026.11.03 10:41", page.inner_text("#compareDateA"))
            shot(page, out / "09_hiba_api_nem_elerheto.png")

            check("nem volt JavaScript-kivétel (pageerror)", not errors, str(errors))
            check("nem nyílt párbeszédablak", not dialogs, str(dialogs))
            ctx.close()

            # ---- 12: böngészős tesztoldal file:// alatt
            log("\n[12] tests/compare.test.html (file://)")
            tctx = browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=2)
            t = tctx.new_page()
            terr = []
            t.on("pageerror", lambda e: terr.append(str(e)))
            t.goto((CLIENT / "tests" / "compare.test.html").as_uri())
            t.wait_for_function("!document.getElementById('summary').textContent.includes('futnak')", timeout=8000)
            summary = t.inner_text("#summary")
            n_pass = t.locator("#results li.pass").count()
            n_fail = t.locator("#results li.fail").count()
            log("  " + summary)
            for line in t.locator("#results li").all_inner_texts():
                log("   - " + line.replace("\n", " "))
            check("böngészős tesztoldal: minden zöld", n_fail == 0 and n_pass > 0 and not terr
                  and "ok" in (t.get_attribute("#summary", "class") or ""), f"{n_pass} sikeres, {n_fail} hibás")
            t.screenshot(path=str(out / "12_tesztoldal.png"), full_page=True)
            log("  kép: 12_tesztoldal.png")
            tctx.close()
            browser.close()
    finally:
        log("\nSzerverek leállítása:")
        log(devserver.stop())

    ok = sum(r[1] for r in results)
    log(f"\nÖSSZESEN: {ok} / {len(results)} ellenőrzés sikeres")
    return 0 if ok == len(results) else 1


if __name__ == "__main__":
    sys.exit(main())
