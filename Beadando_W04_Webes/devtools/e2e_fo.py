#!/usr/bin/env python3
"""
W04 fő végponttól végpontig tartó (E2E) teszt a fejlesztői teszt-API-val (mock, NEM valódi AI).

Ellenőrzi: lista (csak saját tételek), időpontok a valódi adatszerződés szerint (Europe/Budapest),
T1 azonos, T2 eltérő (átirat és összesítő, <del>/<ins> jelölés), Csak eltérések, T3 HTML-nek látszó
tartalom a szövegben ÉS a címben (választó, oszlopfejléc), feldolgozás alatt / hibás, azonos választás,
csere, gyors egymás utáni választás, billentyűzet, keskeny nézet, API leállítása.

A szkript maga indítja és állítja le a mockot és a statikus szervert (a tároló MeetingNotes_HTML5 kliensével).
Futtatás a tároló gyökeréből:  python3 devtools/e2e_fo.py
Kilépési kód: 0, ha minden ellenőrzés sikeres.
"""
import json
import sys
import time

from playwright.sync_api import sync_playwright

import devserver
from devserver import BASE

IDS = dict(proj="7894f5b751eb78dc3e44390cc2eebb24", proj2="732b537c7a6d46054840de1708db844a",
           heti="93e8176b26e6dfb06058efd8ed04dec3", xss="05c3dd49212195aa638c848661548846",
           running="427501c3199c667e12718fb25b8d5fa2", failed="6dc72106235230e78b915da079a8fecb",
           bela="c990c931d9d20e760c18a40262facd5b")
XSS_TITLE = "Biztonsági teszt <img src=x onerror=alert(1)>"
DONE = "!document.getElementById('compareBtn').disabled && /Kész|szükséges|Ugyanazt|nem sikerült|nem található|kapcsolódni/.test(document.getElementById('compareStatus').textContent)"
results = []


def ok(name, cond, info=""):
    results.append((name, bool(cond)))
    print(("PASS " if cond else "FAIL ") + name + (f"  [{info}]" if info != "" else ""), flush=True)


def run(p):
    b = p.chromium.launch()
    print(f"Böngésző: Chromium {b.version}, időzóna: Europe/Budapest")
    ctx = b.new_context(viewport={"width": 1400, "height": 1000}, locale="hu-HU", timezone_id="Europe/Budapest")
    pg = ctx.new_page()
    errs, dialogs = [], []
    pg.on("console", lambda m: m.type == "error" and errs.append(m.text))
    pg.on("pageerror", lambda e: errs.append("PAGEERROR " + str(e)))
    pg.on("dialog", lambda d: (dialogs.append(d.message), d.dismiss()))
    pg.goto(BASE)
    pg.fill("#loginEmail", devserver.EMAIL_A); pg.fill("#loginPassword", devserver.PASSWORD)
    pg.click("#loginButton")
    pg.wait_for_selector("#loginBackdrop", state="hidden")
    pre_login = list(errs); errs.clear()
    print("Bejelentkezés előtti konzolsor (az eredeti kliens /auth/me 401-e, elvárt):", pre_login)
    pg.click('.nav-link[data-nav="compare"]')
    pg.wait_for_function("document.querySelectorAll('#compareA option').length>2")
    opts = pg.eval_on_selector_all("#compareA option", "els=>els.map(e=>[e.value,e.textContent])")
    labels = dict(opts)
    ok("lista betöltve, Béla megbeszélése nincs benne", IDS["bela"] not in labels and len(opts) == 7, f"{len(opts)} elem")
    ok("breadcrumb: Összehasonlítás", pg.inner_text("#breadcrumbCurrent") == "Összehasonlítás")
    # Időpontok: a lista "time" mezője naiv UTC (pl. 2026-11-03T09:41:12.6644754) -> budapesti idő (+1 óra).
    ok("választó felirata: a lista UTC ideje helyi időre váltva",
       labels.get(IDS["proj"]) == "Projektindító megbeszélés · 2026.11.03 10:41", labels.get(IDS["proj"]))
    # T3 a címben: a felirat betű szerint, elem nem jön létre a választóban.
    ok("T3 cím a választóban: betű szerint látszik",
       labels.get(IDS["xss"]) == f"{XSS_TITLE} · 2026.11.12 15:02", labels.get(IDS["xss"]))
    ok("T3 cím a választóban: nincs img elem", pg.locator("#compareA img, #compareB img").count() == 0)

    def compare(a, bb):
        pg.select_option("#compareA", a); pg.select_option("#compareB", bb)
        pg.click("#compareBtn")
        pg.wait_for_function(DONE, timeout=8000)

    def status():
        return pg.inner_text("#compareStatus")

    # T1
    compare(IDS["proj"], IDS["proj2"])
    ok("T1 azonos pár: nincs eltérés", pg.inner_text("#compareStatsText") == "A két szöveg azonos, nincs eltérés."
       and pg.locator("#compareGrid .cmp-removed, #compareGrid .cmp-added").count() == 0, pg.inner_text("#compareStatsText"))
    ok("fejlécek címe", pg.inner_text("#compareNameA") == "Projektindító megbeszélés" and "ismételt" in pg.inner_text("#compareNameB"))
    # started_at "2026-11-03T09:00" (helyi falióra) változatlanul; created_at_utc (+00:00) helyi időre.
    ok("fejléc időpontjai: started_at eltolás nélkül, created_at_utc helyi időben",
       pg.inner_text("#compareDateA") == "Időpont: 2026.11.03 09:00 · Feltöltve: 2026.11.03 10:41", pg.inner_text("#compareDateA"))
    # T2
    compare(IDS["proj"], IDS["heti"])
    st = pg.inner_text("#compareStatsText")
    ok("sikeres eredmény: állapotsáv csak képernyőolvasónak", "is-sr" in pg.get_attribute("#compareStatus", "class") and status().startswith("Kész"))
    ok("T2 eltérő pár: számok és kiemelés a megfelelő oldalon", "új szó" in st and pg.locator("#compareBodyA .cmp-removed").count() > 0
       and pg.locator("#compareBodyB .cmp-added").count() > 0 and pg.locator("#compareBodyA .cmp-added").count() == 0, st)
    ok("T2 szemantikus jelölés: törölt = <del>, új = <ins>",
       pg.locator("#compareBodyA del.cmp-removed").count() == pg.locator("#compareBodyA .cmp-removed").count() > 0
       and pg.locator("#compareBodyB ins.cmp-added").count() == pg.locator("#compareBodyB .cmp-added").count() > 0,
       f"del: {pg.locator('#compareBodyA del').count()}, ins: {pg.locator('#compareBodyB ins').count()}")
    deco = pg.evaluate("[getComputedStyle(document.querySelector('#compareBodyB ins')).textDecorationLine, getComputedStyle(document.querySelector('#compareBodyA del')).textDecorationLine]")
    ok("<ins> nincs aláhúzva, <del> áthúzott (a megjelenés változatlan)", deco == ["none", "line-through"], str(deco))
    pg.check("#compareOnlyChanged")
    ok("Csak eltérések: nincs azonos sor", pg.locator("#compareBodyA .cmp-line.is-same").count() == 0,
       f"látható sor: {pg.locator('#compareBodyA .cmp-line').count()}")
    pg.uncheck("#compareOnlyChanged")
    pg.click('[data-compare-kind="summary"]')
    pg.wait_for_function("!document.getElementById('compareBtn').disabled && /Kész/.test(document.getElementById('compareStatus').textContent)")
    ok("összesítő mód: nyers Markdown diff", "**" in pg.inner_text("#compareBodyA")
       and pg.get_attribute('[data-compare-kind="summary"]', "aria-pressed") == "true", pg.inner_text("#compareStatsText"))
    pg.click('[data-compare-kind="transcript"]')
    pg.wait_for_function("!document.getElementById('compareBtn').disabled && /Kész/.test(document.getElementById('compareStatus').textContent)")
    # T3
    compare(IDS["proj"], IDS["xss"])
    body_b = pg.inner_text("#compareBodyB")
    ok("T3 szöveg: nincs img/script elem, betű szerint látszik",
       pg.locator("#compareGrid img, #compareGrid script, #compareGrid iframe").count() == 0 and "<img src=x onerror=alert(1)>" in body_b)
    ok("T3 cím az oszlopfejlécben: betű szerint", pg.inner_text("#compareNameB") == XSS_TITLE, pg.inner_text("#compareNameB"))
    ok("T3: az egész nézetben nincs img/script/iframe elem",
       pg.locator("section[data-view='compare'] img, section[data-view='compare'] script, section[data-view='compare'] iframe").count() == 0)
    pg.click('[data-compare-kind="summary"]')
    pg.wait_for_function("!document.getElementById('compareBtn').disabled && /Kész/.test(document.getElementById('compareStatus').textContent)")
    ok("T3 összesítő módban sincs elem", pg.locator("#compareGrid img, #compareGrid script, #compareGrid iframe").count() == 0)
    pg.click('[data-compare-kind="transcript"]'); pg.wait_for_function("!document.getElementById('compareBtn').disabled")
    pg.wait_for_timeout(500)
    # H1 feldolgozás alatt
    compare(IDS["running"], IDS["proj"])
    ok("H1 feldolgozás alatt: üzenet az A oldalon, jelvény 'Feldolgozás'", "feldolgozás alatt" in pg.inner_text("#compareBodyA")
       and "B:" not in status() and pg.inner_text("#compareStateA") == "Feldolgozás", status())
    # H5 hibás
    compare(IDS["proj"], IDS["failed"])
    ok("H5 hibás feldolgozás (átirat)", "hibával" in pg.inner_text("#compareBodyB"), status())
    pg.click('[data-compare-kind="summary"]')
    pg.wait_for_function("!document.getElementById('compareBtn').disabled && /szükséges/.test(document.getElementById('compareStatus').textContent)")
    ok("H5 hibás feldolgozás (összesítő)", "hibával" in pg.inner_text("#compareBodyB"), pg.inner_text("#compareBodyB"))
    pg.click('[data-compare-kind="transcript"]'); pg.wait_for_function("!document.getElementById('compareBtn').disabled"); pg.wait_for_timeout(300)
    # H2 azonos választás
    pg.select_option("#compareA", IDS["heti"]); pg.select_option("#compareB", IDS["heti"])
    ok("H2 azonos választás: figyelmeztetés már a választáskor", "Ugyanazt" in status())
    pg.click("#compareBtn"); pg.wait_for_timeout(300)
    ok("H2 azonos választás: nincs eredmény", "Ugyanazt" in status() and pg.is_hidden("#compareGrid"), status())
    # csere
    compare(IDS["proj"], IDS["heti"])
    pg.click("#compareSwap")
    pg.wait_for_function("!document.getElementById('compareBtn').disabled && /Kész/.test(document.getElementById('compareStatus').textContent)")
    ok("csere gomb", pg.input_value("#compareA") == IDS["heti"] and pg.inner_text("#compareNameA") == "Heti státuszegyeztetés")
    # gyors egymás utáni választás
    pg.select_option("#compareA", IDS["proj"]); pg.select_option("#compareB", IDS["xss"])
    pg.click("#compareBtn")
    pg.select_option("#compareB", IDS["heti"]); pg.click("#compareBtn")
    pg.wait_for_function("!document.getElementById('compareBtn').disabled && /Kész/.test(document.getElementById('compareStatus').textContent)")
    pg.wait_for_timeout(800)
    ok("gyors választásváltás: a legutolsó választás látszik", pg.inner_text("#compareNameB") == "Heti státuszegyeztetés", pg.inner_text("#compareNameB"))
    # billentyűzet
    pg.focus("#compareA"); pg.keyboard.press("Tab")
    ok("billentyűzet: Tab az A választóról a csere gombra", pg.evaluate("document.activeElement.id") == "compareSwap")
    # keskeny nézet
    pg.set_viewport_size({"width": 800, "height": 1000}); pg.wait_for_timeout(300)
    cols = pg.evaluate("getComputedStyle(document.getElementById('compareGrid')).gridTemplateColumns")
    ok("<=920px: oszlopok egymás alatt", len(cols.split()) == 1, cols)
    pg.set_viewport_size({"width": 1400, "height": 1000})
    errs_before = list(errs)
    # H3: API leállítva
    devserver.kill_api()
    time.sleep(0.5)
    compare(IDS["proj"], IDS["heti"])
    ok("H3 API leállítva: hálózati hibaüzenet", status().startswith("A megbeszélés állapota: nem sikerült kapcsolódni")
       and pg.locator(".toast.error").count() > 0, status())
    pg.click("#compareReload"); pg.wait_for_timeout(800)
    ok("H3 lista frissítése API nélkül: hibaüzenet", "kapcsolódni" in status(), status())
    ok("nincs konzolhiba (az API leállítása előtt)", not errs_before, json.dumps(errs_before, ensure_ascii=False))
    print("Konzolhibák az API leállítása után (elvárt hálózati hibák):", errs[len(errs_before):])
    ok("nem nyílt párbeszédablak (alert)", not dialogs, str(dialogs))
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
    print(f"ÖSSZESEN (e2e_fo): {passed} / {len(results)} ellenőrzés sikeres")
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    sys.exit(main())
