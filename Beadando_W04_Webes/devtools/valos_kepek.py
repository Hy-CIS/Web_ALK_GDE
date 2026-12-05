"""
Képernyőképek a VALÓDI rendszeren (OmegaAI + MeetingNotesAPI + W04 webkliens).

A gépre telepített Microsoft Edge-et vezérli (Playwright, channel="msedge"), végigkattintja
a W04 teszteket, és a képeket a docs/screenshots/valos/ mappába menti. A futás eredményét
a docs/teszt_kimenet_valos.txt naplóba írja. A jelszót rejtett beírással kéri, nem menti.

Előfeltétel: fut az OmegaAI, a MeetingNotesAPI (localhost:5200) és a W04 weboldal
(localhost:5500), például az INDITAS_W04_MINDEN.bat indítóval.
"""
import getpass, json, os, pathlib, sys, time, urllib.request
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'docs' / 'screenshots' / 'valos'
LOG = ROOT / 'docs' / 'teszt_kimenet_valos.txt'
BASE = 'http://localhost:5500/'
API = 'http://localhost:5200/api'
# A címek felülírhatók környezeti változóval (a fejlesztői teszt-API-s próbafuttatáshoz).
T1_A = os.environ.get('W04_T1_A', 'Játszótér felújítás')
T1_B = os.environ.get('W04_T1_B', 'Játszótér felújítás (ismételt feltöltés)')
T2_B = os.environ.get('W04_T2_B', 'Közvilágítás korszerűsítése')
T3_TITLE = 'Biztonsági teszt <img src=x onerror=alert(1)>'
T3_FILE_CANDIDATES = [ROOT.parent / 'New content' / 'Hangok' / 'teszt3.mp3', ROOT.parent / 'New content' / 'Hangok' / 'teszt4.mp3']
IDLE = "!document.getElementById('compareBtn').disabled"
lines = []

def log(msg):
    print(msg); lines.append(msg)

def check_up(url):
    try:
        urllib.request.urlopen(url, timeout=3); return True
    except urllib.error.HTTPError:
        return True
    except Exception:
        return False

def wait_toasts(page):
    try: page.wait_for_function("document.querySelectorAll('#toastContainer .toast').length === 0", timeout=15000)
    except Exception: pass

def shot(page, name):
    wait_toasts(page)
    page.evaluate("window.scrollTo(0,0)"); page.wait_for_timeout(600)
    original = page.viewport_size; last = None
    for _ in range(10):
        h = page.evaluate("document.documentElement.scrollHeight")
        if h == last: break
        last = h
        page.set_viewport_size({'width': original['width'], 'height': max(original['height'], min(h, 6000))})
        page.wait_for_timeout(300)
    page.screenshot(path=str(OUT / name))
    page.set_viewport_size(original); page.wait_for_timeout(200)
    log(f'  kép mentve: {name}')

def select_meeting(page, select_id, title):
    value = page.evaluate("""([id, title]) => {
        const opt = [...document.getElementById(id).options].find(o => o.textContent.startsWith(title + ' ·'));
        return opt ? opt.value : null; }""", [select_id, title])
    if not value: raise RuntimeError(f'Nem található a listában: {title}')
    page.select_option('#' + select_id, value)
    return value

def compare(page, a, b, pattern='Kész|szükséges|nem sikerült|Ugyanazt|különböző|feldolgozás'):
    select_meeting(page, 'compareA', a); select_meeting(page, 'compareB', b)
    page.click('#compareBtn')
    page.wait_for_function(f"{IDLE} && /{pattern}/.test(document.getElementById('compareStatus').textContent)", timeout=60000)
    page.wait_for_timeout(400)
    status = page.inner_text('#compareStatus').strip()
    stats = page.inner_text('#compareStatsText').strip() if page.is_visible('#compareStatsText') else ''
    log(f'  állapot: {status}' + (f' | számláló: {stats}' if stats else ''))
    return status, stats

def set_kind(page, kind):
    page.click(f"[data-compare-kind='{kind}']")
    page.wait_for_function(f"{IDLE} && /Kész|szükséges/.test(document.getElementById('compareStatus').textContent)", timeout=60000)
    page.wait_for_timeout(400)

def open_compare(page):
    page.click(".sidebar [data-nav='compare']")
    page.wait_for_selector("section[data-view='compare'].is-visible")
    page.wait_for_function("document.querySelectorAll('#compareA option').length > 2", timeout=30000)

def api_json(page, path):
    return page.evaluate("""async p => { const r = await fetch('http://localhost:5200/api' + p, {credentials:'include', cache:'no-store'});
        let body; try { body = await r.json(); } catch { body = null; } return {status: r.status, body}; }""", path)

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    log('=== W04 képek a VALÓDI rendszeren, ' + time.strftime('%Y-%m-%d %H:%M'))
    for name, url in [('MeetingNotesAPI', API + '/health/live'), ('W04 weboldal', BASE)]:
        if not check_up(url):
            log(f'[HIBA] Nem fut: {name} ({url}). Indítsd el az INDITAS_W04_MINDEN.bat fájlt, majd futtasd újra.'); return 1
    email = os.environ.get('W04_EMAIL') or input('Bejelentkezési e-mail: ').strip()
    password = os.environ.get('W04_PASSWORD') or getpass.getpass('Jelszó (gépeléskor nem látszik): ')
    dialogs = []
    with sync_playwright() as p:
        browser = p.chromium.launch(channel=os.environ.get('W04_BROWSER', 'msedge') or None, headless=os.environ.get('W04_HEADLESS') == '1')
        ctx = browser.new_context(viewport={'width': 1440, 'height': 900}, device_scale_factor=2, locale='hu-HU')
        page = ctx.new_page()
        page.on('dialog', lambda d: (dialogs.append(d.message), d.dismiss()))
        page.goto(BASE)
        page.wait_for_selector('#loginForm', state='visible')
        page.fill('#loginEmail', email); page.fill('#loginPassword', password); password = None
        page.click('#loginButton')
        page.wait_for_selector('#loginBackdrop', state='hidden', timeout=30000)
        page.wait_for_timeout(2500)
        log('Bejelentkezés sikeres.')

        log('V01 Áttekintés, a menüben az új Összehasonlítás menüponttal')
        shot(page, 'V01_attekintes_uj_menuponttal.png')

        open_compare(page)
        log('V02 T1: azonos szövegek (átirat)')
        compare(page, T1_A, T1_B); shot(page, 'V02_T1_azonos.png')

        log('V03 T2: eltérő szövegek (átirat)')
        compare(page, T1_A, T2_B); shot(page, 'V03_T2_eltero_atirat.png')
        log('V04 T2: eltérő szövegek (összesítő)')
        set_kind(page, 'summary'); log('  állapot: ' + page.inner_text('#compareStatus').strip()); shot(page, 'V04_T2_eltero_osszesito.png')
        set_kind(page, 'transcript')
        log('V05 Időbélyegek és beszélők nélkül')
        page.check('#compareIgnoreMeta')
        page.wait_for_function("/Kész/.test(document.getElementById('compareStatus').textContent)", timeout=30000); page.wait_for_timeout(400)
        log('  állapot: ' + page.inner_text('#compareStatus').strip()); shot(page, 'V05_idobelyegek_nelkul.png')
        page.uncheck('#compareIgnoreMeta'); page.wait_for_timeout(600)
        log('V06 Csak eltérések')
        page.check('#compareOnlyChanged'); page.wait_for_timeout(500); shot(page, 'V06_csak_elteresek.png')
        page.uncheck('#compareOnlyChanged')

        log('V07 Hibaeset: ugyanaz a megbeszélés mindkét oldalon')
        compare(page, T1_A, T1_A); shot(page, 'V07_H2_ugyanaz_ketszer.png')

        log('Jogosultság: nem saját (nem létező) azonosító lekérése')
        r = api_json(page, '/meetings/ffffffffffffffffffffffffffffffff/transcript')
        log(f'  HTTP {r["status"]}: {json.dumps(r["body"], ensure_ascii=False)}')

        # T3: HTML-nek látszó cím. Ha még nincs ilyen megbeszélés, feltöltjük.
        meetings = api_json(page, '/meetings')['body'] or []
        existing = [m for m in meetings if m.get('title') == T3_TITLE]
        if not existing:
            audio = next((f for f in T3_FILE_CANDIDATES if f.exists()), None)
            if not audio:
                log('[HIBA] Nem találom a teszt3.mp3 fájlt a New content\\Hangok mappában.'); return 1
            log(f'T3 feltöltés: {audio.name}, cím: {T3_TITLE}')
            page.click(".sidebar [data-nav='new']"); page.wait_for_selector('#uploadForm', state='visible')
            page.set_input_files('#meetingFile', str(audio))
            page.fill('#meetingTitle', T3_TITLE)
            page.click('#submitMeeting'); page.wait_for_timeout(4000)
            meetings = api_json(page, '/meetings')['body'] or []
            existing = [m for m in meetings if m.get('title') == T3_TITLE]
        job_id = existing[0]['id']
        log(f'T3 megbeszélés azonosító: {job_id}')

        page.reload(); page.wait_for_timeout(2500); open_compare(page)
        st = api_json(page, f'/meetings/{job_id}')['body'] or {}
        if st.get('status') != 'completed':
            log('V08 Hibaeset: feldolgozás alatt álló megbeszélés')
            compare(page, T1_A, T3_TITLE); shot(page, 'V08_H1_feldolgozas_alatt.png')
            log('Várakozás a T3 feldolgozására (legfeljebb 30 perc)...')
            deadline = time.time() + 1800
            while time.time() < deadline:
                st = api_json(page, f'/meetings/{job_id}')['body'] or {}
                if st.get('status') in ('completed', 'failed', 'canceled'): break
                print(f"  {time.strftime('%H:%M:%S')} {st.get('status')} / {st.get('stage')} {st.get('stage_percent', '')}%", flush=True)
                time.sleep(20)
            log(f'  T3 végállapot: {st.get("status")}')
            page.reload(); page.wait_for_timeout(2500); open_compare(page)
        log('V09 T3: HTML-nek látszó cím és tartalom nem fut le')
        compare(page, T1_A, T3_TITLE); shot(page, 'V09_T3_html_nem_fut.png')
        imgs = page.evaluate("document.querySelectorAll('#compareGrid img, #compareGrid script').length")
        log(f'  a rácsban img/script elem: {imgs}; felugró ablak: {dialogs or "nem volt"}')
        browser.close()
    log('=== Kész. Képek: docs/screenshots/valos/')
    return 0

if __name__ == '__main__':
    rc = 1
    try:
        rc = main()
    except Exception as e:
        log(f'[HIBA] {type(e).__name__}: {e}')
    finally:
        LOG.write_text('\n'.join(lines) + '\n', encoding='utf-8')
    sys.exit(rc)
