#!/usr/bin/env python3
"""
A böngészős tesztoldal (MeetingNotes_HTML5/tests/compare.test.html) futtatása fej nélküli
Chromiumban, file:// alatt (szerver nem kell). Kiírja az eredménysávot és az egyes ellenőrzéseket.
Futtatás a tároló gyökeréből:  python3 devtools/run_html_test.py
Kilépési kód: 0, ha minden ellenőrzés sikeres.
"""
import sys

from playwright.sync_api import sync_playwright

from devserver import CLIENT


def main():
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page()
        errs, dialogs = [], []
        pg.on("console", lambda m: m.type == "error" and errs.append(m.text))
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.on("dialog", lambda d: (dialogs.append(d.message), d.dismiss()))
        pg.goto((CLIENT / "tests" / "compare.test.html").as_uri())
        pg.wait_for_function("!document.getElementById('summary').textContent.includes('futnak')", timeout=8000)
        print(pg.title())
        print(pg.inner_text("#summary"))
        for line in pg.locator("#results li").all_inner_texts():
            print(" - " + line.replace("\n", " | "))
        failed = pg.locator("#results li.fail").count()
        print("Konzolhibák:", errs, "Párbeszédablakok:", dialogs)
        b.close()
    return 0 if failed == 0 and not errs and not dialogs else 1


if __name__ == "__main__":
    sys.exit(main())
