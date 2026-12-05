#!/usr/bin/env python3
"""
Kiinduló állapot ("előtte") képernyőképei és füstteszt a fejlesztői teszt-API-val (mock).

A szkript az EREDETI, módosítatlan klienssel dolgozik. Alapértelmezésben a kiinduló commitból
(746adb8) bontja ki egy ideiglenes mappába (`git archive`), így nem kell külön másolat;
másik mappa az --original-client kapcsolóval adható meg. A mock API-t (:5200) és a statikus
szervert (:5500) maga indítja és a végén leállítja.

Futtatás (a tároló gyökeréből):
    python3 devtools/baseline_screenshots.py [--out docs/screenshots/elotte] [--original-client MAPPA]

Lépések:
  1. bejelentkező képernyő (01), 2. bejelentkezés a valódi űrlapon (teszt.a@example.com),
  áttekintés (02), 3. minden oldalsáv-nézet bejárása, 4. a "Projektindító megbeszélés"
  megnyitása: átirat (03) és összesítő (04), 5. mobil nézet nyitott menüvel (05).
Közben gyűjti a konzolhibákat, a sikertelen kéréseket és a >=400-as API-válaszokat.
Az egyetlen elvárt hiba a bejelentkezés ELŐTTI GET /api/auth/me 401-es válasza
(a valódi API is így jelzi, hogy nincs munkamenet). Minden más hiba esetén 1-es kóddal lép ki.

A képek a fejlesztői teszt-API mintaadataival készülnek, NEM valódi AI-kimenettel.
"""
import argparse
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

import devserver
from devserver import ROOT

EMAIL, PASSWORD = devserver.EMAIL_A, devserver.PASSWORD
MEETING_A_TITLE = "Projektindító megbeszélés"
MEETING_A_ID = "7894f5b751eb78dc3e44390cc2eebb24"
SIDEBAR_VIEWS = ["dashboard", "new", "results", "people", "system"]


class Monitor:
    """Konzolhibák, sikertelen kérések és HTTP-hibák gyűjtése egy oldalon."""

    def __init__(self, page, label):
        self.label = label
        self.logged_in = False
        self.console_errors, self.failed, self.http_errors = [], [], []
        page.on("console", self._console)
        page.on("pageerror", lambda exc: self.console_errors.append(f"pageerror: {exc}"))
        page.on("requestfailed", lambda r: self.failed.append(f"{r.method} {r.url} {r.failure}"))
        page.on("response", self._response)

    def _console(self, msg):
        if msg.type in ("error", "warning"):
            loc = msg.location.get("url", "") if msg.location else ""
            self.console_errors.append(f"{msg.type}: {msg.text} @ {loc}")

    def _response(self, resp):
        if resp.status >= 400:
            self.http_errors.append((resp.request.method, resp.url, resp.status, self.logged_in))

    def problems(self):
        out = []
        expected_401 = [e for e in self.http_errors
                        if e[1].endswith("/api/auth/me") and e[2] == 401 and not e[3]]
        other_http = [e for e in self.http_errors if e not in expected_401]
        out += [f"HTTP {s} {m} {u}" for (m, u, s, _) in other_http]
        out += self.failed
        for c in self.console_errors:
            # A pre-login /api/auth/me 401 böngészős "Failed to load resource" naplósora elvárt.
            if expected_401 and "status of 401" in c and "/api/auth/me" in c:
                continue
            out.append(c)
        return out, len(expected_401)


def wait_toasts_gone(page):
    page.wait_for_function("document.querySelectorAll('#toastContainer .toast').length === 0", timeout=10000)


def login(page):
    page.wait_for_selector("#loginForm", state="visible")
    page.fill("#loginEmail", EMAIL)
    page.fill("#loginPassword", PASSWORD)
    page.click("#loginButton")
    page.wait_for_selector("#loginBackdrop", state="hidden")
    page.wait_for_function("document.getElementById('tenantName').textContent.includes('teszt.a@example.com')")
    page.wait_for_selector("#dashboardJobs .job-row")
    page.wait_for_function("document.getElementById('connectionText').textContent === 'OmegaAI elérhető'")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=str(ROOT / "docs" / "screenshots" / "elotte"))
    ap.add_argument("--base", default=devserver.BASE)
    ap.add_argument("--original-client", default=None,
                    help="az eredeti kliens mappája (alapértelmezés: kibontás a 746adb8 commitból)")
    args = ap.parse_args()
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    if args.original_client:
        client, cleanup = Path(args.original_client), (lambda: None)
    else:
        client, cleanup = devserver.extract_original_client()
    print(f"Eredeti kliens: {'commit ' + devserver.BASELINE_COMMIT if not args.original_client else devserver.rel(client)}")
    print(devserver.start(client))
    print(f"Mock alaphelyzet: HTTP {devserver.reset()}")
    try:
        return run(args, out)
    finally:
        print(devserver.stop())
        cleanup()


def run(args, out):
    all_problems, report = [], []

    with sync_playwright() as p:
        browser = p.chromium.launch()

        # ---------------- asztali nézet, 1440x900 @2x
        ctx = browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=2, locale="hu-HU",
                                  timezone_id="Europe/Budapest")
        page = ctx.new_page()
        mon = Monitor(page, "desktop")
        page.goto(args.base)
        page.wait_for_selector("#loginForm", state="visible")
        page.wait_for_load_state("networkidle")
        page.screenshot(path=str(out / "01_bejelentkezes.png"))

        mon.logged_in = True  # innentől minden HTTP-hiba számít
        login(page)
        wait_toasts_gone(page)
        page.wait_for_load_state("networkidle")
        nav_items = page.locator(".sidebar [data-nav]").all_inner_texts()
        report.append(f"Oldalsáv menüpontjai: {nav_items}")
        if any("Összehasonlítás" in x for x in nav_items):
            all_problems.append("Váratlan: van 'Összehasonlítás' menüpont az eredeti kliensben.")
        page.screenshot(path=str(out / "02_attekintes.png"))

        # minden oldalsáv-nézet
        for view in SIDEBAR_VIEWS:
            page.click(f".sidebar [data-nav='{view}']")
            page.wait_for_selector(f"section[data-view='{view}'].is-visible")
            page.wait_for_load_state("networkidle")
            page.wait_for_timeout(300)
            report.append(f"Nézet bejárva: {view} ({page.inner_text('#breadcrumbCurrent')})")

        # (a) megbeszélés megnyitása a listából
        page.click(".sidebar [data-nav='dashboard']")
        row = page.locator("#dashboardJobs .job-row", has_text=MEETING_A_TITLE).filter(
            has_not_text="ismételt").first
        row.locator("[data-open-job]").click()
        page.wait_for_selector("section[data-view='results'].is-visible")
        page.wait_for_function("document.getElementById('detailTitle').textContent === 'Projektindító megbeszélés'")
        page.wait_for_function("document.getElementById('transcriptContent').textContent.includes('SPEAKER_00')")
        page.wait_for_function("document.getElementById('summaryContent').querySelector('h1,h2') !== null")
        page.wait_for_load_state("networkidle")
        wait_toasts_gone(page)
        page.evaluate("document.getElementById('detailTitle').scrollIntoView({block:'start'}); window.scrollBy(0,-90)")
        page.wait_for_timeout(400)
        page.screenshot(path=str(out / "03_megbeszeles_atirat.png"))
        report.append("Átirat eleje: " + page.inner_text("#transcriptContent")[:80].replace("\n", " | "))

        page.click("[data-result-tab='summary']")
        page.wait_for_selector("[data-result-pane='summary']:not([hidden])")
        page.evaluate("document.querySelector('.content-tabs').scrollIntoView({block:'start'}); window.scrollBy(0,-90)")
        page.wait_for_timeout(400)
        page.screenshot(path=str(out / "04_megbeszeles_osszesito.png"))
        report.append("Összesítő címsorai: " + str(page.locator("#summaryContent h1, #summaryContent h2").all_inner_texts()[:4]))

        problems, n401 = mon.problems()
        report.append(f"Asztali munkamenet: elvárt pre-login /api/auth/me 401: {n401} db; egyéb hiba: {len(problems)}")
        all_problems += problems
        ctx.close()

        # ---------------- mobil nézet, 390x844 @2x, nyitott menüvel
        mctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="hu-HU",
                                   timezone_id="Europe/Budapest", is_mobile=True, has_touch=True)
        mpage = mctx.new_page()
        mmon = Monitor(mpage, "mobile")
        mpage.goto(args.base)
        mpage.wait_for_selector("#loginForm", state="visible")
        mpage.wait_for_load_state("networkidle")
        mmon.logged_in = True
        login(mpage)
        wait_toasts_gone(mpage)
        mpage.wait_for_load_state("networkidle")
        if mpage.is_visible("#menuBtn"):
            mpage.click("#menuBtn")
            mpage.wait_for_selector("#sidebar.is-open")
            mpage.wait_for_timeout(500)  # 0.25 s-os CSS-átmenet
            mpage.screenshot(path=str(out / "05_mobil_menu.png"))
            report.append("Mobil menü megnyitva, képernyőkép kész.")
        else:
            report.append("A felületen nincs mobil menügomb; 05 kihagyva.")
        problems, n401 = mmon.problems()
        report.append(f"Mobil munkamenet: elvárt pre-login /api/auth/me 401: {n401} db; egyéb hiba: {len(problems)}")
        all_problems += problems
        mctx.close()
        browser.close()

    print("\n".join(report))
    if all_problems:
        print("\nHIBÁK:")
        print("\n".join(" - " + x for x in all_problems))
        return 1
    print(f"\nRendben: nincs konzolhiba és sikertelen kérés. Képek: {devserver.rel(out)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
