"""
Közös segédfüggvények a devtools szkriptekhez: a fejlesztői teszt-API (mock, :5200) és a
statikus kliensszerver (:5500) indítása, leállítása, alaphelyzetbe állítása.

Minden útvonal a tároló gyökeréhez képest értendő (ROOT), abszolút gépfüggő útvonal nincs.
A mock NEM a valódi rendszer, és NEM ad valódi AI-kimenetet.
"""
import shutil
import socket
import subprocess
import tarfile
import tempfile
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent          # a Git-tároló gyökere
MOCK = ROOT / "devtools" / "mock-api"
CLIENT = ROOT / "MeetingNotes_HTML5"                  # a módosított (W04) kliens
BASELINE_COMMIT = "746adb8"                           # kiinduló állapot: eredeti kliens
API = "http://localhost:5200"
BASE = "http://localhost:5500/"
EMAIL_A, EMAIL_B, PASSWORD = "teszt.a@example.com", "teszt.b@example.com", "Teszt1234!"


def rel(path):
    """Útvonal a tároló gyökeréhez képest (a naplókba nem kerül gépfüggő abszolút útvonal)."""
    try:
        return str(Path(path).resolve().relative_to(ROOT))
    except ValueError:
        return str(path)


def _sh(*args):
    out = subprocess.run(args, capture_output=True, text=True)
    return (out.stdout + out.stderr).strip().replace(str(ROOT) + "/", "").replace(str(ROOT), ".")


def port_open(port):
    with socket.socket() as s:
        s.settimeout(0.3)
        return s.connect_ex(("127.0.0.1", port)) == 0


def start(client=CLIENT):
    """Elindítja a mockot és a statikus szervert a megadott kliensmappával."""
    for port in (5200, 5500):
        if port_open(port):
            raise SystemExit(f"A {port}-es port foglalt. Állítsd le a futó szervert: devtools/mock-api/stop-dev.sh")
    return _sh("bash", str(MOCK / "start-dev.sh"), str(Path(client).resolve()))


def stop():
    return _sh("bash", str(MOCK / "stop-dev.sh"))


def reset():
    req = urllib.request.Request(f"{API}/__mock/reset", method="POST")
    with urllib.request.urlopen(req, timeout=5) as r:
        return r.status


def kill_api():
    """Csak a mock API-t állítja le (a H3 „API nem érhető el” esethez); a statikus szerver fut tovább."""
    pid = (MOCK / ".run" / "mock-api.pid").read_text().strip()
    subprocess.run(["kill", pid])
    return pid


def extract_original_client():
    """Az eredeti, módosítatlan klienst a kiinduló commitból egy ideiglenes mappába bontja ki.
    Visszaad: (kliensmappa, takarító függvény)."""
    tmp = Path(tempfile.mkdtemp(prefix="w04_eredeti_"))
    archive = tmp / "eredeti.tar"
    subprocess.run(["git", "-C", str(ROOT), "archive", "--format=tar", "-o", str(archive),
                    BASELINE_COMMIT, "MeetingNotes_HTML5"], check=True)
    with tarfile.open(archive) as tar:
        tar.extractall(tmp, filter="data")
    archive.unlink()
    return tmp / "MeetingNotes_HTML5", lambda: shutil.rmtree(tmp, ignore_errors=True)
