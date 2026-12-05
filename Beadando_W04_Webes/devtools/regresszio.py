#!/usr/bin/env python3
"""
Regressziós füstteszt a MÓDOSÍTOTT (W04) kliensen a fejlesztői teszt-API-val (mock, NEM valódi AI):
a meglévő funkciók változatlanul működnek-e.

Lépések: bejelentkezés, Áttekintés (lista), minden oldalsáv-nézet bejárása, egy megbeszélés
megnyitása (átirat és összesítő), Beszélőprofilok, Rendszerállapot, kijelentkezés utáni állapot.
Közben gyűjti a konzolhibákat, a sikertelen kéréseket és a >=400-as API-válaszokat (az egyetlen
elvárt hiba a bejelentkezés előtti GET /api/auth/me 401-es válasza).

Futtatás a tároló gyökeréből:  python3 devtools/regresszio.py
Kilépési kód: 0, ha minden ellenőrzés sikeres.
"""
import sys

from playwright.sync_api import sync_playwright

import devserver
from baseline_screenshots import Monitor, login, wait_toasts_gone
from devserver import BASE

results = []


def ok(name, cond, info=""):
    results.append((name, bool(cond)))
    print(("PASS " if cond else "FAIL ") + name + (f"  [{info}]" if info != "" else ""), flush=True)


def run(p):
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 1440, "height": 900}, locale="hu-HU", timezone_id="Europe/Budapest")
    pg = ctx.new_page()
    mon = Monitor(pg, "regresszio")
    dialogs = []
    pg.on("dialog", lambda d: (dialogs.append(d.message), d.dismiss()))
    pg.goto(BASE)
    pg.wait_for_selector("#loginForm", state="visible")
    ok("bejelentkező képernyő megjelenik", pg.is_visible("#loginEmail") and pg.is_visible("#loginPassword"))
    mon.logged_in = True
    login(pg)
    wait_toasts_gone(pg)
    ok("bejelentkezés: a fejlécben a felhasználó e-mail-címe", devserver.EMAIL_A in pg.inner_text("#tenantName"))
    ok("verziójelölés (RELEASE)", pg.inner_text("#releaseStamp") == "HTML v1.7.4-rc2-single-key-ui3-w04-3", pg.inner_text("#releaseStamp"))
    rows = pg.locator("#dashboardJobs .job-row").count()
    ok("Áttekintés: a saját megbeszélések listája", rows == 6, f"{rows} sor")
    titles = pg.locator("#dashboardJobs .job-row b").all_inner_texts()
    ok("Áttekintés: a HTML-nek látszó cím a meglévő listában is szövegként látszik",
       "Biztonsági teszt <img src=x onerror=alert(1)>" in titles and pg.locator("#dashboardJobs img").count() == 0)
    nav = pg.locator(".sidebar [data-nav]").all_inner_texts()
    ok("oldalsáv: az öt eredeti menüpont és az új Összehasonlítás",
       nav == ["Áttekintés", "Új megbeszélés", "Átiratok és összesítők", "Összehasonlítás", "Beszélőprofilok", "Rendszerállapot"], str(nav))
    for view in ["dashboard", "new", "results", "compare", "people", "system"]:
        pg.click(f".sidebar [data-nav='{view}']")
        pg.wait_for_selector(f"section[data-view='{view}'].is-visible")
        pg.wait_for_load_state("networkidle")
        print(f"  nézet: {view} ({pg.inner_text('#breadcrumbCurrent')})")
    # Megbeszélés megnyitása a meglévő listából (Átiratok és összesítők nézet)
    pg.click(".sidebar [data-nav='dashboard']")
    row = pg.locator("#dashboardJobs .job-row", has_text="Projektindító megbeszélés").filter(has_not_text="ismételt").first
    row.locator("[data-open-job]").click()
    pg.wait_for_selector("section[data-view='results'].is-visible")
    pg.wait_for_function("document.getElementById('detailTitle').textContent === 'Projektindító megbeszélés'")
    pg.wait_for_function("document.getElementById('transcriptContent').textContent.includes('SPEAKER_00')")
    ok("Átiratok és összesítők: a megbeszélés átirata megnyílik", "Jó reggelt" in pg.inner_text("#transcriptContent"))
    pg.click("[data-result-tab='summary']")
    pg.wait_for_selector("[data-result-pane='summary']:not([hidden])")
    ok("Átiratok és összesítők: az összesítő formázva (címsorok)", pg.locator("#summaryContent h1, #summaryContent h2").count() > 0)
    # Beszélőprofilok
    pg.click(".sidebar [data-nav='people']")
    pg.wait_for_selector("section[data-view='people'].is-visible")
    pg.wait_for_load_state("networkidle")
    ok("Beszélőprofilok nézet betöltődik", pg.is_visible("section[data-view='people'] h1"))
    # Rendszerállapot
    pg.click(".sidebar [data-nav='system']")
    pg.wait_for_selector("section[data-view='system'].is-visible")
    pg.wait_for_function("document.getElementById('connectionText').textContent === 'OmegaAI elérhető'")
    ok("Rendszerállapot: OmegaAI elérhető", pg.inner_text("#connectionText") == "OmegaAI elérhető")
    problems, n401 = mon.problems()
    ok("nincs konzolhiba, sikertelen kérés vagy váratlan HTTP-hiba", not problems, f"elvárt pre-login 401: {n401} db; egyéb: {problems}")
    ok("nem nyílt párbeszédablak", not dialogs, str(dialogs))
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
    print(f"ÖSSZESEN (regresszio): {passed} / {len(results)} ellenőrzés sikeres")
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    sys.exit(main())
