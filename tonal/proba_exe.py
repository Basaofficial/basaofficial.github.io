"""Proba gotovog .exe-a na Windowsu (GitHub Actions): pokreće li se, mali plejer i ažuriranje dok radi."""
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time

exe = os.path.abspath(sys.argv[1])
tmp = tempfile.mkdtemp()
os.environ["LOCALAPPDATA"] = tmp
os.environ["WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS"] = "--disable-gpu"
import app  # noqa: E402

LOG = app.LOG_FILE


def cekaj(txt, n, sec=90):
    t = time.time()
    while time.time() - t < sec:
        try:
            s = open(LOG, encoding="utf-8").read()
        except OSError:
            s = ""
        if s.count(txt) >= n:
            return round(time.time() - t, 1)
        time.sleep(0.5)
    print(s)
    raise SystemExit(f"PAD  nema '{txt}' u logu")


if len(sys.argv) > 2:       # mali plejer, u posebnom procesu jer prozor mora imati glavnu nit
    def mini():
        cekaj("prozor spreman", int(sys.argv[2]))
        time.sleep(2)
        app.set_mini(True)
        time.sleep(1.5)
        w = app.WINDOW
        a = (w.width, w.height, w.on_top, w.evaluate_js("getComputedStyle(document.querySelector('main')).display + ' ' + innerWidth"))
        app.set_mini(False)
        time.sleep(1.5)
        b = (w.width, w.height, w.on_top)
        print("mali plejer", a, "nazad", b, flush=True)
        os._exit(0 if a[3].startswith("none") and a[2] and not b[2] and b[0] >= 900 else 1)
    threading.Thread(target=mini, daemon=True).start()
    app.main()

copy = os.path.join(tmp, "BashTonal.exe")
shutil.copyfile(exe, copy)
prvi = subprocess.Popen([copy])
print("OK   prvi start", cekaj("prozor spreman", 1), "s", flush=True)
subprocess.Popen([copy])
print("OK   druga kopija se ugasila", cekaj("gasim drugu kopiju", 1), "s", flush=True)
app.swap_exe(copy, exe)
print("OK   zamjena dok radi:", sorted(f for f in os.listdir(tmp) if f.startswith("BashTonal.exe")), flush=True)
app.start_exe(copy)
time.sleep(0.7)
subprocess.run(["taskkill", "/F", "/T", "/PID", str(prvi.pid)], capture_output=True)
print("OK   nova verzija pokrenuta", cekaj("prozor spreman", 2), "s", flush=True)
subprocess.run(["taskkill", "/F", "/IM", "BashTonal.exe"], capture_output=True)
time.sleep(2)
r = subprocess.run([sys.executable, os.path.abspath(__file__), exe, "1"], env=dict(os.environ, PYTHONIOENCODING="utf-8"), timeout=120)
print("OK   mali plejer" if r.returncode == 0 else "PAD  mali plejer")
sys.exit(r.returncode)
