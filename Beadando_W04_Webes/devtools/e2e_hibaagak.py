#!/usr/bin/env python3
"""
W04 hibaágak E2E tesztje a fejlesztői teszt-API-val (mock, NEM valódi AI).

A hálózati válaszok szándékos módosításával (Playwright route) ellenőrzi: versenyhelyzet lassú
régi válasszal, idegen azonosító (404), 503/504, kész státusz mellett 404-et adó szöveg,
401 (lejárt munkamenet), újrabejelentkezés az Összehasonlítás nézetben (a választók
automatikusan újratöltődnek), másik felhasználó csak a saját listáját látja.

A szkript maga indítja és állítja le a mockot és a statikus szervert.
Futtatás a tároló gyökeréből:  python3 devtools/e2e_hibaagak.py
Kilépési kód: 0, ha minden ellenőrzés sikeres.
"""
import json
import sys
import time

from playwright.sync_api import sync_playwright

import devserver
from devserver import BASE

P, H = "7894f5b751eb78dc3e44390cc2eebb24", "93e8176b26e6dfb06058efd8ed04dec3"
X, BELA = "05c3dd49212195aa638c848661548846", "c990c931d9d20e760c18a40262facd5b"
CORS = {"Access-Control-Allow-Origin": "http://localhost:5500", "Access-Control-Allow-Credentials": "true"}
IDLE = "!document.getElementById('compareBtn').disabled"
results = []


def fake(code, body):
    return lambda route, request=None: route.fulfill(status=code, content_type="application/json", headers=CORS, body=json.dumps(body))


def ok(name, cond, info=""):
    results.append((name, bool(cond)))
    print(("PASS " if cond else "FAIL ") + name + (f"  [{info}]" if info != "" else ""), flush=True)


def login(pg, email):
    pg.fill("#loginEmail", email); pg.fill("#loginPassword", devserver.PASSWORD); pg.click("#loginButton")
    pg.wait_for_selector("#loginBackdrop", state="hidden")


def run(p):
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 1400, "height": 1000}, locale="hu-HU", timezone_id="Europe/Budapest")
    pg = ctx.new_page()
    errs, dialogs = [], []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("dialog", lambda d: (dialogs.append(d.message), d.dismiss()))
    pg.goto(BASE)
    login(pg, devserver.EMAIL_A)
    pg.click('.nav-link[data-nav="compare"]'); pg.wait_for_function("document.querySelectorAll('#compareA option').length>2")

    def st():
        return pg.inner_text("#compareStatus")

    # 1. valódi versenyhelyzet: a régi (lassú) válasz később érkezik
    def slow(route):
        time.sleep(1.5); route.continue_()
    pg.route(f"**/api/meetings/{X}*", slow)
    pg.select_option("#compareA", P); pg.select_option("#compareB", X); pg.click("#compareBtn")
    ok("betöltés közben az Összehasonlítás gomb tiltva", pg.is_disabled("#compareBtn"))
    pg.wait_for_timeout(100)
    pg.select_option("#compareB", H); pg.click("#compareBtn")
    pg.wait_for_function(IDLE + " && /Kész/.test(document.getElementById('compareStatus').textContent)")
    pg.wait_for_timeout(4000)
    ok("versenyhelyzet: a lassú régi válasz nem írja felül az újat", pg.inner_text("#compareNameB") == "Heti státuszegyeztetés", pg.inner_text("#compareNameB"))
    pg.unroute(f"**/api/meetings/{X}*")
    # 2. 404: manipulált azonosító (másik felhasználó megbeszélése)
    pg.evaluate(f"""()=>{{const s=document.getElementById('compareB');s.add(new Option('idegen','{BELA}'));s.value='{BELA}';}}""")
    pg.click("#compareBtn"); pg.wait_for_function(IDLE + " && document.getElementById('compareStatus').textContent.length>0 && !/folyamatban/.test(document.getElementById('compareStatus').textContent)")
    ok("404: idegen megbeszélés", "nem található, vagy nem a te fiókodhoz tartozik" in st(), st())
    # 3. 503 / 504 a szöveg lekérésekor
    for code in (503, 504):
        pg.route(f"**/api/meetings/{H}/transcript", fake(code, {"error": "Teszt hiba"}))
        pg.select_option("#compareA", P); pg.select_option("#compareB", H); pg.click("#compareBtn")
        pg.wait_for_function(IDLE + " && !/folyamatban/.test(document.getElementById('compareStatus').textContent) && document.getElementById('compareStatus').textContent.length>0")
        ok(f"{code} kezelése: üzenet és felugró értesítés", f"({code})" in st() and pg.locator(".toast.error").count() > 0, st())
        pg.unroute(f"**/api/meetings/{H}/transcript")
    # 4. 404 a szövegnél (státusz szerint kész, de időközben eltűnt)
    pg.route(f"**/api/meetings/{H}/transcript", fake(404, {"detail": "Az átirat még nincs kész."}))
    pg.click("#compareBtn"); pg.wait_for_function(IDLE + " && !/folyamatban/.test(document.getElementById('compareStatus').textContent)")
    ok("szöveg 404 kész státusz mellett: kulturált üzenet", "jelenleg nem érhető el" in pg.inner_text("#compareBodyB"), pg.inner_text("#compareBodyB"))
    pg.unroute(f"**/api/meetings/{H}/transcript")
    # 5. 401 lejárt munkamenet -> bejelentkező ablak, adatok törölve
    pg.click("#compareBtn"); pg.wait_for_function(IDLE + " && /Kész/.test(document.getElementById('compareStatus').textContent)")
    pg.route("**/api/meetings/*", fake(401, {"error": "Bejelentkezés szükséges."}))
    pg.click("#compareBtn"); pg.wait_for_selector("#loginBackdrop", state="visible")
    pg.wait_for_timeout(300)
    ok("401: bejelentkező ablak, az összehasonlítás és a lista törölve",
       pg.is_hidden("#compareGrid") and pg.locator("#compareA option").count() == 1 and pg.inner_text("#compareBodyA") == "",
       f"{pg.locator('#compareA option').count()} elem a választóban")
    pg.unroute("**/api/meetings/*")
    # 6. újrabejelentkezés ugyanazzal a felhasználóval, a nézet váltása NÉLKÜL: a választók újratöltődnek
    ok("a bejelentkező ablak mögött továbbra is az Összehasonlítás nézet aktív",
       pg.is_visible("section[data-view='compare']") or pg.locator("section[data-view='compare'].is-visible").count() == 1)
    login(pg, devserver.EMAIL_A)
    pg.wait_for_function("document.querySelectorAll('#compareA option').length>2", timeout=5000)
    ok("újrabejelentkezés után a választók menükattintás nélkül feltöltődnek",
       pg.locator("#compareA option").count() == 7 and pg.locator("#compareB option").count() == 7,
       f"A: {pg.locator('#compareA option').count()}, B: {pg.locator('#compareB option').count()}")
    pg.select_option("#compareA", P); pg.select_option("#compareB", H); pg.click("#compareBtn")
    pg.wait_for_function(IDLE + " && /Kész/.test(document.getElementById('compareStatus').textContent)")
    ok("újrabejelentkezés után az összehasonlítás azonnal használható", pg.inner_text("#compareNameB") == "Heti státuszegyeztetés")
    # 7. kijelentkezés (401) után másik felhasználó, szintén nézetváltás nélkül: csak a saját listája
    pg.route("**/api/meetings/*", fake(401, {"error": "Bejelentkezés szükséges."}))
    pg.click("#compareBtn"); pg.wait_for_selector("#loginBackdrop", state="visible")
    pg.unroute("**/api/meetings/*")
    login(pg, devserver.EMAIL_B)
    pg.wait_for_function("document.querySelectorAll('#compareA option').length===2", timeout=5000)
    pg.wait_for_timeout(300)
    vals = pg.eval_on_selector_all("#compareA option", "e=>e.map(x=>x.value)")
    ok("másik felhasználó csak a sajátját látja, és figyelmeztetést kap (<2 megbeszélés)",
       vals == ["", BELA] and "legalább két" in st(), st())
    ok("nincs JavaScript-kivétel és párbeszédablak", not errs and not dialogs, str(errs) + str(dialogs))
    b.close()


def main():
    print(devserver.start())
    print(f"Mock alaphelyzet: HTTP {devserver.reset()}")
    try:
        with sync_playwright() as p:
            run(p)
    finally:
        print(devserver.stop())
    passed = sum(r[1] for r in results)
    print(f"ÖSSZESEN (e2e_hibaagak): {passed} / {len(results)} ellenőrzés sikeres")
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    sys.exit(main())
