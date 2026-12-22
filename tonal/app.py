"""Bash Tonal — muzički plejer i downloader (YouTube, YouTube Music, Spotify, SoundCloud).

yt-dlp nađe audio, aplikacija ga skine u komadima preko više veza u privremeni folder,
a ffmpeg ga u jednom prolazu pretvori u MP3/M4A/OPUS/FLAC s omotom i oznakama. Tek gotova
pjesma ide u folder za muziku, pa prekinuto skidanje nikad ne ostavi polovičan fajl.
Sa SoundClouda se skida samo originalni lossless fajl koji je izvođač dozvolio (uz prijavu).
Za Spotify linkove uzima se samo spisak pjesama (naziv + izvođač) sa Spotifyjeve
embed stranice, a svaka pjesma se onda traži i skida s YouTubea.

Pokretanje: python app.py          (otvara prozor preko pywebview)
            python app.py --browser (otvara u pregledniku, za testiranje)
"""
from __future__ import annotations

import base64
import hashlib
import http.client
import json
import os
import re
import secrets
import shutil
import subprocess
import sys
import threading
import time
import traceback
import urllib.error
import urllib.parse
import unicodedata
import urllib.request
import zipfile
from concurrent.futures import ThreadPoolExecutor
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import obavijesti
import prenos

APP_NAME = "Bash Tonal"
VERSION = "1.6.0"
IS_WIN = os.name == "nt"
FROZEN = getattr(sys, "frozen", False)
BASE = getattr(sys, "_MEIPASS", os.path.dirname(os.path.abspath(__file__)))
UI_DIR = os.path.join(BASE, "ui")

if IS_WIN:
    DATA_DIR = os.path.join(os.environ.get("LOCALAPPDATA") or os.path.expanduser("~"), "BashTonal")
else:
    DATA_DIR = os.path.join(os.path.expanduser("~"), ".bashtonal")
BIN_DIR = os.path.join(DATA_DIR, "bin")
SETTINGS_FILE = os.path.join(DATA_DIR, "settings.json")
QUEUE_FILE = os.path.join(DATA_DIR, "queue.json")
STATS_FILE = os.path.join(DATA_DIR, "stats.json")
FOLLOW_FILE = os.path.join(DATA_DIR, "follow.json")
NEWS_FILE = os.path.join(DATA_DIR, "news.json")
LYRICS_DIR = os.path.join(DATA_DIR, "lyrics")
LOG_FILE = os.path.join(DATA_DIR, "tonal.log")
os.makedirs(BIN_DIR, exist_ok=True)

AUDIO_EXT = {".mp3", ".m4a", ".opus", ".flac", ".ogg", ".wav", ".aac", ".webm"}
INSTANCE_FILE = os.path.join(DATA_DIR, "instance.json")
INDEX_NAME = ".tonal.json"
TMP_ROOT = os.path.join(DATA_DIR, "tmp")
TMP_DIR = os.path.join(TMP_ROOT, str(os.getpid()))
# ostaci starih, prekinutih skidanja (verzije do 1.1.1)
JUNK_RE = re.compile(r"\.(tagtmp|temp)\.[a-z0-9]+$|\.f\d+\.[a-z0-9]+$", re.I)
MIME = {".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".aac": "audio/aac", ".opus": "audio/ogg", ".ogg": "audio/ogg",
        ".flac": "audio/flac", ".wav": "audio/wav", ".webm": "audio/webm"}
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
NO_WINDOW = 0x08000000 if IS_WIN else 0

TOOL_URLS = {
    # "win" zip (folder) se pokreće puno brže od yt-dlp.exe (onefile se raspakuje pri svakom pokretanju)
    "yt-dlp": "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_win.zip",
    "ffmpeg": "https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-win64-lgpl-shared.zip",
    "deno": "https://github.com/denoland/deno/releases/latest/download/deno-x86_64-pc-windows-msvc.zip",
}


def log(*a):
    try:
        with open(LOG_FILE, "a", encoding="utf-8") as f:
            f.write(time.strftime("%Y-%m-%d %H:%M:%S ") + " ".join(str(x) for x in a) + "\n")
    except Exception:
        pass
    if sys.stdout and not FROZEN:
        try:
            print(*a, flush=True)
        except Exception:
            pass


# ---------------------------------------------------------------- settings

DEFAULTS = {
    "music_dir": os.path.join(os.path.expanduser("~"), "Music", APP_NAME),
    "format": "mp3",          # mp3 | m4a | opus | flac
    "quality": "320",         # kbps za mp3
    "parallel": 4,
    "cookies_browser": "",    # "" | chrome | edge | firefox | brave | opera
    "sc_browser": "",         # preglednik u kojem je korisnik prijavljen na SoundCloud
    "auto_update": True,      # sam ažuriraj yt-dlp
    "notify": True,           # obavijesti od autora
    "volume": 0.8,
    "normalize": True,        # ista glasnoća svih pjesama
    "radio": True,            # poslije pjesme iz pretrage idu slične
    "crossfade": 3,           # sekundi pretapanja, 0 = bez
    "eq_on": False,
    "eq": [0, 0, 0, 0, 0],    # dB za 60 Hz, 230 Hz, 910 Hz, 3.6 kHz, 14 kHz
    "eq_preset": "ravno",
}
_settings_lock = threading.Lock()


def load_settings() -> dict:
    s = dict(DEFAULTS)
    try:
        with open(SETTINGS_FILE, encoding="utf-8") as f:
            s.update({k: v for k, v in json.load(f).items() if k in DEFAULTS})
    except Exception:
        pass
    return s


SETTINGS = load_settings()


def save_settings():
    with _settings_lock:
        tmp = SETTINGS_FILE + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(SETTINGS, f, indent=1, ensure_ascii=False)
        os.replace(tmp, SETTINGS_FILE)


def write_json(path: str, obj):
    tmp = f"{path}.{threading.get_ident()}.tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False)
    os.replace(tmp, path)


def read_json(path: str, default):
    try:
        with open(path, encoding="utf-8") as f:
            v = json.load(f)
        return v if isinstance(v, type(default)) else default
    except (OSError, ValueError):
        return default


def music_dir() -> str:
    """Folder za muziku. Ako je na USB-u ili disku koji nije spojen, privremeno se koristi onaj u Muzika."""
    d = SETTINGS["music_dir"]
    try:
        os.makedirs(d, exist_ok=True)
    except OSError:
        d = DEFAULTS["music_dir"]
        os.makedirs(d, exist_ok=True)
    return d


def music_missing() -> str:
    """Izabrani folder ako trenutno nije dostupan, inače prazno."""
    d = SETTINGS["music_dir"]
    return "" if d == music_dir() else d


# ---------------------------------------------------------------- alati (yt-dlp, ffmpeg, deno)

def exe(name: str) -> str:
    return name + (".exe" if IS_WIN else "")


YTDLP_DIR = os.path.join(BIN_DIR, "ytdlp")
MAX_PARALLEL = 6


def tool_path(name: str) -> str | None:
    if name == "yt-dlp" and os.path.isfile(os.path.join(YTDLP_DIR, exe("yt-dlp"))):
        return os.path.join(YTDLP_DIR, exe("yt-dlp"))
    local = os.path.join(BIN_DIR, exe(name))
    if os.path.isfile(local):
        return local
    return shutil.which(name)


def tools_status() -> dict:
    return {n: bool(tool_path(n)) for n in ("yt-dlp", "ffmpeg", "deno")}


def tools_ready() -> bool:
    st = tools_status()
    return st["yt-dlp"] and st["ffmpeg"]


def sub_env() -> dict:
    env = dict(os.environ)
    env["PATH"] = BIN_DIR + os.pathsep + env.get("PATH", "")
    env["PYTHONIOENCODING"] = "utf-8"
    return env


class Cancelled(Exception):
    """Korisnik je prekinuo preuzimanje."""


_current = threading.local()            # pjesma na kojoj radi ova nit
_procs: dict[int, subprocess.Popen] = {}


def check_cancel(job: dict | None = None):
    job = job or getattr(_current, "job", None)
    if job and job.get("cancelled"):
        raise Cancelled()


def spawn(cmd: list[str], stdin=subprocess.DEVNULL) -> subprocess.Popen:
    return subprocess.Popen(cmd, stdin=stdin, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,
                            encoding="utf-8", errors="replace", env=sub_env(), creationflags=NO_WINDOW)


def run_proc(cmd: list[str], timeout: float, ready: subprocess.Popen | None = None, text: str | None = None) -> subprocess.CompletedProcess:
    """Kao subprocess.run, ali ga "Prekini" može zaustaviti. ready: već pokrenut proces koji čeka text."""
    job = getattr(_current, "job", None)
    try:
        check_cancel(job)
    except Cancelled:
        if ready:
            ready.kill()
        raise
    with ready or spawn(cmd) as p:
        if job:
            _procs[job["id"]] = p
            if job.get("cancelled"):
                p.kill()
        try:
            out, err = p.communicate(text, timeout=timeout)
        except subprocess.TimeoutExpired:
            p.kill()
            raise
        finally:
            if job:
                _procs.pop(job["id"], None)
    check_cancel(job)
    return subprocess.CompletedProcess(cmd, p.returncode, out, err)


TOOLS_JOB = {"running": False, "step": "", "pct": 0, "error": ""}


def _zip_ok(path: str) -> bool:
    """Cijeli i ispravan zip (prekinuto skidanje nema kraj arhive)."""
    try:
        with zipfile.ZipFile(path) as zf:
            return bool(zf.namelist())
    except Exception:
        return False


def _dl_urllib(url: str, part: str):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=20) as r, open(part, "wb") as f:
        total = int(r.headers.get("Content-Length") or 0)
        got = 0
        while True:
            chunk = r.read(1 << 16)
            if not chunk:
                break
            f.write(chunk)
            got += len(chunk)
            TOOLS_JOB["pct"] = round(got * 100 / total, 1) if total else 0


def _sys_exe(*parts: str) -> str | None:
    p = os.path.join(os.environ.get("SystemRoot") or r"C:\Windows", "System32", *parts)
    return p if os.path.isfile(p) else None


def _run_dl(cmd: list[str], env=None):
    r = subprocess.run(cmd, capture_output=True, text=True, errors="replace", env=env,
                       creationflags=NO_WINDOW, timeout=1800)
    if r.returncode != 0:
        raise RuntimeError((r.stderr or "").strip()[-300:] or f"izlazni kod {r.returncode}")


def _dl_curl(url: str, part: str):
    """curl.exe koji dolazi uz Windows 10/11."""
    c = _sys_exe("curl.exe")
    if not c:
        raise RuntimeError("nema curl.exe")
    _run_dl([c, "-fsSL", "--connect-timeout", "20", "--retry", "2", "-o", part, url])


def _dl_powershell(url: str, part: str):
    """PowerShell koristi proxy postavke Windowsa (i automatsku skriptu), što urllib ne zna."""
    ps = _sys_exe("WindowsPowerShell", "v1.0", "powershell.exe")
    if not ps:
        raise RuntimeError("nema powershell.exe")
    script = ("$ErrorActionPreference='Stop';$ProgressPreference='SilentlyContinue';"
              "[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12;"
              "Invoke-WebRequest -UseBasicParsing -Uri $env:TONAL_URL -OutFile $env:TONAL_OUT")
    _run_dl([ps, "-NoProfile", "-NonInteractive", "-Command", script],
            env=dict(os.environ, TONAL_URL=url, TONAL_OUT=part))


def _from_downloads(url: str) -> str | None:
    """Isti zip koji je korisnik sam skinuo u folder Downloads."""
    name = url.rsplit("/", 1)[-1]
    p = os.path.join(os.path.expanduser("~"), "Downloads", name)
    return p if os.path.isfile(p) and _zip_ok(p) else None


def _download(url: str, dest: str, label: str):
    """Skini zip: prvo Downloads folder, pa urllib, curl i PowerShell redom dok jedan ne uspije."""
    TOOLS_JOB.update(step=label, pct=0)
    part = f"{dest}.{os.getpid()}.part"
    ready = _from_downloads(url)
    if ready:
        log("iz Downloads foldera:", ready)
        shutil.copyfile(ready, part)
        os.replace(part, dest)
        return
    for fn in (_dl_urllib, _dl_curl, _dl_powershell):
        try:
            TOOLS_JOB["pct"] = 0
            fn(url, part)
            if not _zip_ok(part):
                raise RuntimeError("skidanje je prekinuto (fajl nije cijeli)")
            os.replace(part, dest)
            return
        except Exception as e:
            log(fn.__name__, url, repr(e))
            try:
                os.remove(part)
            except OSError:
                pass
    raise RuntimeError(f"Ovaj računar se ne može povezati na GitHub ({label.lower()}). Probaj drugu mrežu "
                       f"(npr. hotspot s telefona), ili u pregledniku skini {url} u folder Downloads "
                       "i ponovo klikni Instaliraj alate.")


def install_tools():
    if TOOLS_JOB["running"]:
        return
    TOOLS_JOB.update(running=True, error="", pct=0, step="Pripremam…")
    try:
        if not IS_WIN:
            raise RuntimeError("Automatska instalacija alata radi samo na Windowsu. Instaliraj yt-dlp, ffmpeg i deno ručno.")
        if not os.path.isfile(os.path.join(YTDLP_DIR, "yt-dlp.exe")):
            _install_ytdlp()
        if not os.path.isfile(os.path.join(BIN_DIR, "ffmpeg.exe")):
            z = os.path.join(BIN_DIR, "ffmpeg.zip")
            _download(TOOL_URLS["ffmpeg"], z, "Skidam ffmpeg")
            TOOLS_JOB["step"] = "Raspakujem ffmpeg"
            with zipfile.ZipFile(z) as zf:
                for m in zf.namelist():
                    parts = m.split("/")
                    if len(parts) >= 2 and parts[-2] == "bin" and parts[-1] and not parts[-1].startswith("ffplay"):
                        with zf.open(m) as src, open(os.path.join(BIN_DIR, parts[-1]), "wb") as dst:
                            shutil.copyfileobj(src, dst)
            os.remove(z)
        if not os.path.isfile(os.path.join(BIN_DIR, "deno.exe")):
            z = os.path.join(BIN_DIR, "deno.zip")
            _download(TOOL_URLS["deno"], z, "Skidam deno (za YouTube)")
            TOOLS_JOB["step"] = "Raspakujem deno"
            with zipfile.ZipFile(z) as zf:
                zf.extract("deno.exe", BIN_DIR)
            os.remove(z)
        TOOLS_JOB.update(step="Gotovo", pct=100)
    except Exception as e:
        log("install_tools", traceback.format_exc())
        TOOLS_JOB["error"] = str(e)
    finally:
        TOOLS_JOB["running"] = False


def _install_ytdlp():
    """Skini yt-dlp_win.zip i zamijeni folder bin/ytdlp."""
    z = os.path.join(BIN_DIR, "ytdlp.zip")
    _download(TOOL_URLS["yt-dlp"], z, "Skidam yt-dlp")
    TOOLS_JOB["step"] = "Raspakujem yt-dlp"
    new = YTDLP_DIR + ".new"
    shutil.rmtree(new, ignore_errors=True)
    with zipfile.ZipFile(z) as zf:
        zf.extractall(new)
    os.remove(z)
    if not os.path.isfile(os.path.join(new, "yt-dlp.exe")):
        raise RuntimeError("yt-dlp zip nema yt-dlp.exe")
    warm_drop()         # Windows ne da zamijeniti .exe koji radi
    old = YTDLP_DIR + ".old"
    shutil.rmtree(old, ignore_errors=True)
    if os.path.isdir(YTDLP_DIR):
        os.replace(YTDLP_DIR, old)
    try:
        os.replace(new, YTDLP_DIR)
    except OSError:
        if os.path.isdir(old) and not os.path.isdir(YTDLP_DIR):
            os.replace(old, YTDLP_DIR)   # vrati staru verziju da aplikacija ne ostane bez yt-dlp-a
        raise
    shutil.rmtree(old, ignore_errors=True)
    legacy = os.path.join(BIN_DIR, "yt-dlp.exe")   # stara (sporija) onefile verzija
    if os.path.isfile(legacy):
        try:
            os.remove(legacy)
        except OSError:
            pass


def ytdlp_version() -> str:
    p = tool_path("yt-dlp")
    if not p:
        return ""
    try:
        r = subprocess.run([p, "--version"], capture_output=True, text=True, env=sub_env(),
                           creationflags=NO_WINDOW, timeout=60)
        return r.stdout.strip()
    except Exception:
        return ""


def update_ytdlp() -> str:
    p = tool_path("yt-dlp")
    if p and not p.startswith(BIN_DIR):
        return "yt-dlp je instaliran izvan aplikacije — ažuriraj ga sam (pip install -U yt-dlp)."
    if not IS_WIN:
        return "Ažuriranje radi samo na Windowsu."
    if any(j["status"] in ACTIVE for j in JOBS):
        return "Sačekaj da se završe preuzimanja pa ažuriraj."
    before = ytdlp_version()
    TOOLS_JOB.update(running=True, error="", pct=0, step="Ažuriram yt-dlp")
    try:
        _install_ytdlp()
    finally:
        TOOLS_JOB.update(running=False, step="Gotovo", pct=100)
    after = ytdlp_version()
    return f"yt-dlp je već najnoviji ({after})." if before == after else f"yt-dlp ažuriran: {before or '?'} → {after}"


def _ver(v: str) -> tuple:
    return tuple(int(x) for x in re.findall(r"\d+", v))


def latest_ytdlp() -> str:
    """Oznaka najnovijeg izdanja, iz adrese na koju GitHub preusmjeri."""
    req = urllib.request.Request("https://github.com/yt-dlp/yt-dlp/releases/latest", headers={"User-Agent": UA}, method="HEAD")
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.geturl().rstrip("/").rsplit("/", 1)[-1]


_update_lock = threading.Lock()


def auto_update_ytdlp() -> bool:
    """Ako postoji noviji yt-dlp, sačekaj da se završe preuzimanja i zamijeni ga. True ako je ažuriran."""
    p = tool_path("yt-dlp")
    if not IS_WIN or not SETTINGS.get("auto_update") or not p or not p.startswith(YTDLP_DIR):
        return False
    if not _update_lock.acquire(blocking=False):
        return False
    try:
        new, cur = latest_ytdlp(), ytdlp_version()
        if not cur or _ver(new) <= _ver(cur):
            return False
        with _job_cv:
            while TOOLS_JOB["running"] or any(j["status"] in ACTIVE for j in JOBS):
                _job_cv.wait(2)
            TOOLS_JOB.update(running=True, error="", pct=0, step="Ažuriram yt-dlp")
        try:
            _install_ytdlp()
        finally:
            TOOLS_JOB.update(running=False, step="Gotovo", pct=100)
        log("yt-dlp ažuriran", cur, "->", new)
        return True
    except Exception as e:      # nije hitno: aplikacija radi i sa starom verzijom
        log("auto_update_ytdlp", repr(e))
        return False
    finally:
        _update_lock.release()


def update_after_error():
    """YouTube je odbio skidanje: ako ima novi yt-dlp, ažuriraj ga i sam ponovi te pjesme."""
    if auto_update_ytdlp():
        with _job_cv:
            for j in JOBS:
                if j["status"] == "greška" and "Ažuriraj yt-dlp" in j["error"]:
                    j.update(status="čeka", pct=0, error="", speed="")
            _job_cv.notify_all()


def auto_loop():
    auto_setup()
    while True:
        auto_update_ytdlp()
        time.sleep(12 * 3600)


def auto_setup():
    """Na Windowsu sam skini alate koji fale (i zamijeni staru sporu yt-dlp.exe verziju)."""
    if IS_WIN and (not os.path.isfile(os.path.join(YTDLP_DIR, "yt-dlp.exe")) or not tool_path("ffmpeg") or not tool_path("deno")):
        install_tools()


def ytdlp_base(browser: str | None = None, warnings=False) -> list[str]:
    p = tool_path("yt-dlp")
    if not p:
        raise RuntimeError("yt-dlp nije instaliran — klikni 'Instaliraj alate'.")
    cmd = [p] + ([] if warnings else ["--no-warnings"]) + ["--ignore-config", "--no-colors", "--socket-timeout", "20", "--retries", "5"]
    ff = tool_path("ffmpeg")
    if ff:
        cmd += ["--ffmpeg-location", os.path.dirname(ff)]
    browser = SETTINGS.get("cookies_browser") if browser is None else browser
    if browser:
        cmd += ["--cookies-from-browser", browser]
    return cmd


def run_ytdlp(args: list[str], timeout=120) -> str:
    r = run_proc(ytdlp_base() + args, timeout)
    if r.returncode != 0:
        raise RuntimeError(clean_err(r.stderr) or "yt-dlp greška")
    return r.stdout


# yt-dlp se na Windowsu pokreće i po sekundu-dvije. Zato jedan uvijek stoji pokrenut i čeka link na ulazu (-a -):
# kad klikneš pjesmu, taj dio je već gotov. Ako se aplikacija ugasi, ulaz se zatvori i on se ugasi sam.
_warm: list = [None, None]          # komanda, proces
_warm_lock = threading.Lock()


def warm_start(args: list[str]):
    try:
        cmd = ytdlp_base() + args + ["-a", "-"]
        with _warm_lock:
            if TOOLS_JOB["running"] or (_warm[0] == cmd and _warm[1].poll() is None):
                return
            if _warm[1]:
                _warm[1].kill()
            _warm[:] = [cmd, spawn(cmd, subprocess.PIPE)]
    except Exception as e:
        log("warm_start", repr(e))


def warm_drop():
    with _warm_lock:
        p, _warm[:] = _warm[1], [None, None]
    if p:
        p.kill()
        p.wait(5)


def run_ytdlp_warm(args: list[str], source: str, timeout: float) -> str:
    """run_ytdlp za jedan link, preko već pokrenutog procesa ako ga ima."""
    base = ytdlp_base() + args
    p = None
    if source.isascii():
        with _warm_lock:
            if _warm[0] == base + ["-a", "-"] and _warm[1].poll() is None:
                p, _warm[:] = _warm[1], [None, None]
    threading.Thread(target=warm_start, args=(args,), daemon=True).start()
    r = run_proc(base, timeout, p, source.splitlines()[0] + "\n") if p else run_proc(base + ["--", source], timeout)
    if r.returncode != 0:
        raise RuntimeError(clean_err(r.stderr) or "yt-dlp greška")
    return r.stdout


def clean_err(s: str) -> str:
    lines = [l for l in (s or "").splitlines() if l.startswith("ERROR")]
    msg = (lines[-1] if lines else (s or "").strip().splitlines()[-1:] or [""])
    msg = msg if isinstance(msg, str) else msg[0]
    msg = re.sub(r"^ERROR:\s*", "", msg)
    if "Sign in to confirm" in msg:
        msg = ("YouTube traži prijavu (provjera da nisi bot). U Postavkama odaberi preglednik "
               "u kojem si prijavljen na YouTube (Firefox najbolje radi).")
    elif "HTTP Error 403" in msg or "Requested format is not available" in msg or "nsig" in msg:
        msg = "YouTube je odbio skidanje. Postavke → Ažuriraj yt-dlp, pa klikni Ponovo."
    elif "cookies" in msg.lower() and ("database" in msg.lower() or "decrypt" in msg.lower()):
        msg = "Ne mogu pročitati prijavu iz preglednika. Zatvori ga pa pokušaj ponovo, ili odaberi Firefox."
    return msg[:400]


# ---------------------------------------------------------------- izvori

def fmt_dur(sec) -> str:
    try:
        sec = int(sec)
    except Exception:
        return ""
    if sec >= 3600:
        return f"{sec // 3600}:{sec // 60 % 60:02d}:{sec % 60:02d}"
    return f"{sec // 60}:{sec % 60:02d}"


SPOTIFY_RE = re.compile(r"(?:open\.spotify\.com/(?:intl-[a-z]{2}/)?(?:embed/)?|spotify:)(track|album|playlist)[/:]([A-Za-z0-9]+)")


def http_get(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "en"})
    with urllib.request.urlopen(req, timeout=25) as r:
        return r.read().decode("utf-8", "replace")


def find_image(obj) -> str:
    """Pronađi Spotify cover (~300px) u JSON-u."""
    best = ""
    stack = [obj]
    while stack:
        o = stack.pop()
        if isinstance(o, dict):
            if isinstance(o.get("url"), str) and re.search(r"(i\.scdn\.co|spotifycdn\.com)/image", o["url"]):
                w = o.get("width") or o.get("maxWidth") or 0
                if not best or (w and w >= 300):
                    best = o["url"]
                    if w and w >= 300:
                        return best
            stack.extend(o.values())
        elif isinstance(o, list):
            stack.extend(o)
    return best


def resolve_spotify(kind: str, sid: str) -> dict:
    html = http_get(f"https://open.spotify.com/embed/{kind}/{sid}")
    m = re.search(r'<script id="__NEXT_DATA__" type="application/json">(.*?)</script>', html, re.S)
    if not m:
        raise RuntimeError("Ne mogu pročitati Spotify stranicu (možda je playlista privatna).")
    ent = json.loads(m.group(1))["props"]["pageProps"]["state"]["data"]["entity"]
    cover = find_image(ent.get("coverArt") or ent.get("visualIdentity") or ent) or find_image(ent)
    tracks = []
    if kind == "track":
        artists = ", ".join(a["name"] for a in ent.get("artists", []))
        items = [{"title": ent.get("title") or ent.get("name"), "subtitle": artists,
                  "duration": ent.get("duration"), "uri": ent.get("uri")}]
    else:
        items = ent.get("trackList") or []
    album = ent.get("name") if kind == "album" else ""
    for i, t in enumerate(items):
        title = (t.get("title") or "").strip()
        artist = (t.get("subtitle") or "").replace("\xa0", " ").strip()
        main_artist = artist.split(",")[0].strip()
        dur = (t.get("duration") or 0) / 1000
        tracks.append({
            "key": (t.get("uri") or f"sp{i}"),
            "title": title, "artist": artist, "duration": fmt_dur(dur) if dur else "",
            "seconds": int(dur), "thumb": cover, "album": album,
            "source": f"ytsearch1:{main_artist} - {title} audio",
            "spotify": True,
        })
    return {"kind": f"spotify-{kind}", "title": ent.get("name") or ent.get("title") or "Spotify",
            "subtitle": ent.get("subtitle") or (tracks[0]["artist"] if kind == "track" and tracks else ""),
            "cover": cover, "tracks": tracks,
            "note": "Spotify: pjesme se traže i skidaju s YouTubea." +
                    (" Spotify embed pokazuje najviše 100 pjesama po playlisti." if len(tracks) >= 100 else "")}


def yt_thumb(e: dict) -> str:
    vid = e.get("id")
    th = e.get("thumbnails") or []
    if th:
        url = th[-1].get("url", "")
        if url.startswith("//"):
            url = "https:" + url
        if url:
            return url
    return f"https://i.ytimg.com/vi/{vid}/mqdefault.jpg" if vid else ""


def split_artist(title: str, uploader: str):
    t = title or ""
    m = re.match(r"^(.+?)\s+[-–—]\s+(.+)$", t)
    up = (uploader or "").replace(" - Topic", "").replace("VEVO", "").strip()
    if m:
        return m.group(2).strip(), m.group(1).strip()
    return t, up


def yt_entry(e: dict) -> dict | None:
    vid = e.get("id")
    if not vid or e.get("_type") == "playlist":
        return None
    url = e.get("url") or e.get("webpage_url") or f"https://www.youtube.com/watch?v={vid}"
    if not url.startswith("http"):
        url = f"https://www.youtube.com/watch?v={vid}"
    title, artist = split_artist(e.get("title") or "", e.get("channel") or e.get("uploader") or "")
    if e.get("track"):
        title = e["track"]
        artist = e.get("artist") or (", ".join(e.get("artists") or []) or artist)
    return {"key": vid, "title": title, "artist": artist, "duration": fmt_dur(e.get("duration")) if e.get("duration") else "",
            "seconds": int(e.get("duration") or 0), "thumb": yt_thumb(e), "source": url, "album": ""}


# ---------------------------------------------------------------- YouTube pretraga (stranica po stranica)

YT_SEARCH = "https://www.youtube.com/youtubei/v1/search?prettyPrint=false"
YT_CLIENT = {"clientName": "WEB", "clientVersion": "2.20261221.00.00", "hl": "en"}
PAGE = 20


def walk(o, key: str, out: list | None = None) -> list:
    """Sve vrijednosti pod ključem `key`, redom kako idu u JSON-u."""
    out = [] if out is None else out
    if isinstance(o, dict):
        for k, v in o.items():
            if k == key:
                out.append(v)
            else:
                walk(v, key, out)
    elif isinstance(o, list):
        for v in o:
            walk(v, key, out)
    return out


def _text(o) -> str:
    if not isinstance(o, dict):
        return ""
    return o.get("simpleText") or o.get("content") or "".join(r.get("text", "") for r in o.get("runs") or [])


def _secs(t: str) -> int:
    n = 0
    for p in (t or "").split(":"):
        if not p.strip().isdigit():
            return 0
        n = n * 60 + int(p)
    return n


def parse_yt_search(data: dict) -> tuple[list[dict], str]:
    entries = []
    for v in walk(data, "videoRenderer"):
        sec = _secs(_text(v.get("lengthText")))
        if not v.get("videoId") or not sec:      # bez trajanja = prenos uživo
            continue
        entries.append({"id": v["videoId"], "title": _text(v.get("title")), "duration": sec,
                        "channel": _text(v.get("ownerText") or v.get("longBylineText"))})
    if not entries:     # noviji izgled rezultata
        for v in walk(data, "lockupViewModel"):
            if v.get("contentType") != "LOCKUP_CONTENT_TYPE_VIDEO" or not v.get("contentId"):
                continue
            meta = (v.get("metadata") or {}).get("lockupMetadataViewModel") or {}
            rows = walk(meta.get("metadata"), "text")
            sec = next((x for x in (_secs(b) for b in walk(v.get("contentImage"), "text") if isinstance(b, str)) if x), 0)
            entries.append({"id": v["contentId"], "title": _text(meta.get("title")), "duration": sec,
                            "channel": _text(rows[0]) if rows else ""})
    for e in entries:
        e["thumbnails"] = [{"url": f"https://i.ytimg.com/vi/{e['id']}/mqdefault.jpg"}]
    return [t for t in (yt_entry(e) for e in entries) if t], _next_token(data)


def yt_search_raw(q: str, token: str, params: str) -> dict:
    body = {"context": {"client": YT_CLIENT}}
    body.update({"continuation": token} if token else {"query": q, "params": params})
    req = urllib.request.Request(YT_SEARCH, data=json.dumps(body).encode(), headers={
        "Content-Type": "application/json", "User-Agent": UA, "Origin": "https://www.youtube.com"})
    with urllib.request.urlopen(req, timeout=15) as r:
        return json.loads(r.read().decode("utf-8", "replace"))


def yt_search(q: str, token: str = "") -> tuple[list[dict], str]:
    """Jedna stranica pretrage (oko 20 pjesama) i oznaka za sljedeću. Bez pokretanja yt-dlp-a."""
    return parse_yt_search(yt_search_raw(q, token, "EgIQAQ=="))


def _next_token(data: dict) -> str:
    tok = [t for t in walk(walk(data, "continuationItemRenderer"), "token") if isinstance(t, str)]
    return tok[-1] if tok else ""


def parse_yt_playlists(data: dict) -> list[dict]:
    out = []
    for v in walk(data, "lockupViewModel"):
        if v.get("contentType") not in ("LOCKUP_CONTENT_TYPE_PLAYLIST", "LOCKUP_CONTENT_TYPE_ALBUM"):
            continue
        meta = (v.get("metadata") or {}).get("lockupMetadataViewModel") or {}
        rows = [_text(t) for t in walk(meta.get("metadata"), "text") if isinstance(t, dict)]
        img = v.get("contentImage") or {}
        badge = next((t for t in walk(img, "text") if isinstance(t, str) and re.search(r"\d", t)), "")
        src = next((x for x in walk(img, "sources") if isinstance(x, list) and x and x[-1].get("url")), [{}])
        out.append({"id": v.get("contentId") or "", "title": _text(meta.get("title")), "by": rows[0] if rows else "",
                    "count": badge, "thumb": src[-1].get("url", "")})
    for v in walk(data, "playlistRenderer"):        # stariji izgled
        th = next((x for x in walk(v, "thumbnails") if isinstance(x, list) and x and "url" in x[-1]), [{}])
        out.append({"id": v.get("playlistId") or "", "title": _text(v.get("title")), "by": _text(v.get("shortBylineText")),
                    "count": str(v.get("videoCount") or ""), "thumb": th[-1].get("url", "")})
    for p in out:
        m = re.search(r"[\d.,]+", p["count"])
        p["count"] = int(re.sub(r"\D", "", m.group()) or 0) if m else 0
        p["thumb"] = "https:" + p["thumb"] if p["thumb"].startswith("//") else p["thumb"]
    return [p for p in out if re.match(r"(PL|OL)[\w-]+$", p["id"]) and p["title"]]


def playlist_page(q: str, nxt: str = "") -> dict:
    try:
        d = yt_search_raw(q, nxt, "EgIQAw==")
    except (OSError, ValueError) as e:
        log("playlist_page", repr(e))
        raise RuntimeError("Ne mogu pretražiti playliste. Provjeri internet pa pokušaj ponovo.")
    return {"lists": parse_yt_playlists(d), "next": _next_token(d)}


def suggest(q: str) -> dict:
    """YouTube prijedlozi dok korisnik kuca."""
    q = q.strip()
    if len(q) < 2 or re.match(r"https?:|spotify:", q):
        return {"items": []}
    try:
        d = json.loads(http_get("https://suggestqueries.google.com/complete/search?client=firefox&ds=yt&ie=utf-8&oe=utf-8&q="
                                + urllib.parse.quote(q)))
        return {"items": [x for x in d[1] if isinstance(x, str)][:8]}
    except Exception as e:
        log("suggest", repr(e))
        return {"items": []}


def search_page(q: str, nxt: str = "") -> dict:
    """`nxt`: "" prva stranica, "yt:<oznaka>" ili "dl:<od>" (rezerva preko yt-dlp-a)."""
    if not nxt.startswith("dl:"):
        try:
            tracks, tok = yt_search(q, nxt[3:])
            if tracks or tok or nxt:
                return {"tracks": tracks, "next": "yt:" + tok if tok else ""}
        except Exception as e:
            log("yt_search", repr(e))
            if nxt:
                raise RuntimeError("Ne mogu učitati još pjesama. Provjeri internet pa pokušaj ponovo.")
    start = int(nxt[3:]) if nxt.startswith("dl:") else 1
    end = start + PAGE - 1
    data = json.loads(run_ytdlp(["-J", "--flat-playlist", "-I", f"{start}:{end}", "--", f"ytsearch{end}:{q}"], timeout=90))
    ent = data.get("entries") or []
    tracks = [t for t in (yt_entry(e) for e in ent) if t]
    return {"tracks": tracks, "next": f"dl:{end + 1}" if len(ent) >= PAGE and end < 300 else ""}


# ---------------------------------------------------------------- pametni red (slične pjesme)

RADIO_SOURCES = (
    ("https://music.youtube.com", {"clientName": "WEB_REMIX", "clientVersion": "1.20261215.01.00", "hl": "en"}, "RDAMVM"),
    ("https://www.youtube.com", YT_CLIENT, "RD"),
)


def _plain(s: str) -> str:
    """Mala slova, bez kvačica i znakova: 'Đurđevdan!' -> 'djurdjevdan'."""
    s = unicodedata.normalize("NFD", (s or "").lower().replace("đ", "dj"))
    return " ".join(re.findall(r"[^\W_]+", "".join(c for c in s if not unicodedata.combining(c))))


def _base(title: str) -> str:
    t = re.sub(r"[(\[][^)\]]*[)\]]", " ", title or "").split("|")[0]
    return _plain(re.sub(r"\s(ft|feat)\b.*$", "", t, flags=re.I)) or _plain(title)


def same_song(a: dict, b: dict) -> bool:
    """Isto ime, ili je ime sadržano u naslovu pjesme istog izvođača ('Halid Beslic Miljacka uzivo')."""
    x, y = _base(a.get("title")), _base(b.get("title"))
    if not x or not y:
        return False

    def inside(p, pt, q, qt):
        art = _plain(re.split(r"[,&]", p.get("artist") or "")[0])
        return bool(art) and f" {pt} " in f" {qt} " and f" {art} " in f" {qt} {_plain(q.get('artist'))} "
    return x == y or inside(a, x, b, y) or inside(b, y, a, x)


def parse_radio(data: dict) -> list[dict]:
    out = []
    for v in walk(data, "playlistPanelVideoRenderer"):
        if not v.get("videoId"):
            continue
        by = _text(v.get("longBylineText") or v.get("shortBylineText")).split(" • ")[0]
        t = yt_entry({"id": v["videoId"], "title": _text(v.get("title")), "channel": by,
                      "duration": _secs(_text(v.get("lengthText"))),
                      "thumbnails": [{"url": f"https://i.ytimg.com/vi/{v['videoId']}/mqdefault.jpg"}]})
        if t:
            out.append(t)
    return out


def yt_radio(vid: str, host: str, client: dict, prefix: str) -> list[dict]:
    body = {"context": {"client": client}, "videoId": vid, "playlistId": prefix + vid, "isAudioOnly": True}
    req = urllib.request.Request(host + "/youtubei/v1/next?prettyPrint=false", data=json.dumps(body).encode(), headers={
        "Content-Type": "application/json", "User-Agent": UA, "Origin": host})
    with urllib.request.urlopen(req, timeout=15) as r:
        return parse_radio(json.loads(r.read().decode("utf-8", "replace")))


def pick_similar(found: list[dict], have: list[dict], limit=25) -> list[dict]:
    """Bez duplih, drugih verzija iste pjesme (uživo, remix, cover) i mikseva od sat vremena."""
    have, out = list(have), []
    keys = {t.get("key") for t in have}
    for t in found:
        if t["key"] in keys or not 60 <= t["seconds"] <= 720 or any(same_song(t, h) for h in have):
            continue
        keys.add(t["key"])
        have.append(t)
        out.append(t)
        if len(out) == limit:
            break
    return out


def radio(seed: dict, have: list[dict]) -> dict:
    """Pjesme slične onoj koja svira: isti izvor kao 'radio' na YouTube Musicu."""
    have = [seed] + [h for h in have if isinstance(h, dict)]
    m = re.search(r"(?:v=|youtu\.be/)([\w-]{11})", seed.get("source") or "")
    vid = m.group(1) if m else ""
    artist = (seed.get("artist") or "").strip()
    try:
        if not vid:         # Spotify ili SoundCloud pjesma: nađi je prvo na YouTubeu
            hits = yt_search(f"{artist} - {seed.get('title', '')}")[0]
            vid = hits[0]["key"] if hits else ""
    except Exception as e:
        log("radio, traženje", repr(e))
    tries = [lambda s=s: yt_radio(vid, *s) for s in RADIO_SOURCES] if vid else []
    if artist:              # zadnja rezerva: ostale pjesme istog izvođača
        tries.append(lambda: yt_search(artist)[0])
    for f in tries:
        try:
            out = pick_similar(f(), have)
            if out:
                return {"tracks": out}
        except Exception as e:
            log("radio", repr(e))
    return {"tracks": []}


def find_on_youtube(job: dict) -> str:
    """Spotify pjesma -> YouTube video čije je trajanje najbliže originalu."""
    artist = job["artist"].split(",")[0].strip()
    try:
        cand = yt_search(f"{artist} - {job['title']} audio")[0][:6]
        want = job.get("seconds") or 0
        if cand and want:
            near = [t for t in cand if abs(t["seconds"] - want) <= 4]
            return (near[0] if near else min(cand[:5], key=lambda t: abs(t["seconds"] - want)))["source"]
        if cand:
            return cand[0]["source"]
    except Exception as e:
        log("find_on_youtube", repr(e))
    return job["source"]


# ---------------------------------------------------------------- SoundCloud

SC_API = "https://api-v2.soundcloud.com"
_sc_cid = ""
_sc_info: dict[str, tuple[float, dict]] = {}


def is_sc(url: str) -> bool:
    host = (urllib.parse.urlsplit(url).hostname or "").lower()
    return host == "soundcloud.com" or host.endswith(".soundcloud.com")


def sc_client_id() -> str:
    global _sc_cid
    if _sc_cid:
        return _sc_cid
    html = http_get("https://soundcloud.com/")
    m = re.search(r'"hydratable":"apiClient","data":\{"id":"([0-9A-Za-z]{32})"', html)
    if not m:
        for src in reversed(re.findall(r'<script[^>]+src="(https://[^"]+)"', html)):
            m = re.search(r'client_id\s*:\s*"([0-9A-Za-z]{32})"', http_get(src))
            if m:
                break
    if not m:
        raise RuntimeError("SoundCloud trenutno nije dostupan.")
    _sc_cid = m.group(1)
    return _sc_cid


def sc_get(url: str):
    global _sc_cid
    if not url.startswith(SC_API + "/"):
        raise RuntimeError("Neispravan SoundCloud zahtjev.")
    for again in (False, True):
        full = url + ("&" if "?" in url else "?") + "client_id=" + sc_client_id()
        try:
            return json.loads(http_get(full))
        except urllib.error.HTTPError as e:
            if e.code in (401, 403) and not again:
                _sc_cid = ""        # ključ se promijenio, uzmi novi
                continue
            raise RuntimeError("SoundCloud: ne mogu naći taj link." if e.code == 404 else f"SoundCloud greška ({e.code}).")


def sc_track(o: dict) -> dict:
    user = (o.get("user") or {}).get("username") or ""
    pub = ((o.get("publisher_metadata") or {}).get("artist") or "").strip()
    title, artist = (o.get("title") or "", pub) if pub else split_artist(o.get("title") or "", user)
    art = (o.get("artwork_url") or (o.get("user") or {}).get("avatar_url") or "").replace("-large.", "-t500x500.")
    sec = int((o.get("full_duration") or o.get("duration") or 0) / 1000)
    return {"key": f"sc:{o['id']}", "title": title, "artist": artist, "duration": fmt_dur(sec) if sec else "",
            "seconds": sec, "thumb": art, "source": o.get("permalink_url") or "", "album": "", "sc": True,
            "original": bool(o.get("downloadable")) and o.get("has_downloads_left") is not False}


def sc_search(q: str, nxt: str = "") -> dict:
    """Pjesme za koje je izvođač dozvolio skidanje originala. Ostale se ne prikazuju (kao na telefonu)."""
    if not SETTINGS.get("sc_browser"):
        return {"tracks": [], "next": "", "login": True}
    d = sc_get(nxt or f"{SC_API}/search/tracks?q={urllib.parse.quote(q)}&limit=50&linked_partitioning=1")
    tracks = [sc_track(o) for o in d.get("collection") or [] if o.get("id")]
    return {"tracks": [t for t in tracks if t["original"] and t["source"]], "next": d.get("next_href") or ""}


def resolve_sc(url: str) -> dict:
    o = sc_get(f"{SC_API}/resolve?url={urllib.parse.quote(url, safe='')}")
    if o.get("kind") == "track":
        t = sc_track(o)
        tracks, title, sub, cover = [t], t["title"], t["artist"], t["thumb"]
    elif o.get("kind") in ("playlist", "system-playlist"):
        raw = o.get("tracks") or []
        full = {t["id"]: t for t in raw if t.get("title")}
        miss = [t["id"] for t in raw if not t.get("title")]
        for i in range(0, len(miss), 50):
            for t in sc_get(f"{SC_API}/tracks?ids=" + ",".join(map(str, miss[i:i + 50]))):
                full[t["id"]] = t
        tracks = [sc_track(full[t["id"]]) for t in raw if t["id"] in full]
        title, sub = o.get("title") or "SoundCloud", (o.get("user") or {}).get("username") or ""
        cover = (o.get("artwork_url") or "").replace("-large.", "-t500x500.") or (tracks[0]["thumb"] if tracks else "")
    else:
        raise RuntimeError("Zalijepi link na SoundCloud pjesmu ili playlistu.")
    note = "SoundCloud: skida se samo originalni lossless fajl koji je izvođač dozvolio."
    if not SETTINGS.get("sc_browser"):
        note += " Za to u Postavkama odaberi preglednik u kojem si prijavljen na SoundCloud."
    return {"kind": "soundcloud", "title": title, "subtitle": sub, "cover": cover, "tracks": tracks, "note": note,
            "login": not SETTINGS.get("sc_browser")}


def parse_audio_head(b: bytes) -> dict:
    """Iz početka fajla odredi pravi format, kHz i bitnu dubinu (ne vjeruje nastavku u imenu)."""
    def le(o, n):
        return int.from_bytes(b[o:o + n], "little")

    def be(o, n):
        return int.from_bytes(b[o:o + n], "big")

    def ok(fmt, ext, sr, bits, ch):
        return {"lossless": True, "fmt": fmt, "ext": ext, "sr": sr, "bits": bits, "kbps": sr * bits * ch // 1000}

    if b[:4] == b"RIFF" and b[8:12] == b"WAVE":
        o = 12
        while o + 24 <= len(b):
            if b[o:o + 4] == b"fmt ":
                tag = le(o + 8, 2)
                if tag == 0xFFFE:
                    tag = le(o + 32, 2)
                if tag in (1, 3):       # PCM ili float; ostalo je komprimovan zvuk u WAV omotu
                    return ok("WAV", "wav", le(o + 12, 4), le(o + 22, 2), le(o + 10, 2))
                break
            n = le(o + 4, 4)
            o += 8 + n + (n & 1)
        return {"lossless": False, "fmt": "WAV"}
    if b[:4] == b"fLaC" and len(b) >= 26:
        x = be(18, 8)
        return ok("FLAC", "flac", x >> 44, (x >> 36 & 31) + 1, (x >> 41 & 7) + 1)
    if b[:4] == b"FORM" and b[8:12] in (b"AIFF", b"AIFC"):
        o = 12
        while o + 26 <= len(b):
            if b[o:o + 4] == b"COMM":
                if b[8:12] == b"AIFC" and b[o + 26:o + 30] not in (b"NONE", b"sowt", b"fl32", b"FL32"):
                    break
                sr = int(be(o + 18, 4) * 2.0 ** (be(o + 16, 2) - 16383 - 31))
                return ok("AIFF", "aiff", sr, be(o + 14, 2), be(o + 8, 2))
            n = be(o + 4, 4)
            o += 8 + n + (n & 1)
        return {"lossless": False, "fmt": "AIFF"}
    fmt = "MP3" if b[:3] == b"ID3" or (len(b) > 1 and b[0] == 0xFF and b[1] & 0xE0 == 0xE0) else \
        "M4A" if b[4:8] == b"ftyp" else "OGG" if b[:4] == b"OggS" else "?"
    return {"lossless": False, "fmt": fmt}


def _sc_head(url: str) -> dict:
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Range": "bytes=0-65535"})
    with urllib.request.urlopen(req, timeout=20) as r:
        size = int((r.headers.get("Content-Range") or "/0").rsplit("/", 1)[-1] or 0) if r.status == 206 \
            else int(r.headers.get("Content-Length") or 0)
        return dict(parse_audio_head(r.read(65536)), size=size, url=url)


def _sc_originals(urls: list[str]) -> dict:
    """Jednim pokretanjem yt-dlp-a uzmi linkove originala za više pjesama (yt-dlp koristi prijavu iz preglednika)."""
    cmd = ytdlp_base(SETTINGS.get("sc_browser") or "", warnings=True) + [
        "-j", "-i", "--no-playlist", "-f", "download", "--extractor-args", "soundcloud:formats=none", "--"] + urls
    r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace", env=sub_env(),
                       creationflags=NO_WINDOW, timeout=60 + 15 * len(urls))
    found = {}
    for line in r.stdout.splitlines():
        try:
            d = json.loads(line)
            found[str(d["id"])] = d["url"]
        except (ValueError, KeyError):
            pass
    if not found:
        if "registered users" in r.stderr or "token is invalid" in r.stderr:
            raise RuntimeError("Nisi prijavljen na SoundCloud u odabranom pregledniku. Prijavi se na soundcloud.com pa pokušaj ponovo.")
        if "cookie" in r.stderr.lower() and "ERROR" in r.stderr:
            raise RuntimeError(clean_err(r.stderr))
    return found


def sc_check(tracks: list[dict]) -> dict:
    """{ključ: podaci o originalu}; pamti se 10 minuta jer link kratko važi."""
    now = time.time()
    need = [t for t in tracks if is_sc(t["source"]) and now - _sc_info.get(t["key"], (0,))[0] > 600]
    if need and not SETTINGS.get("sc_browser"):
        raise RuntimeError("SoundCloud daje originale samo prijavljenima. U Postavkama odaberi preglednik u kojem si prijavljen.")
    if need:
        found = {}
        parts = [need[i::3] for i in range(3) if need[i::3]]
        with ThreadPoolExecutor(3) as ex:
            for f in ex.map(_sc_originals, [[t["source"] for t in p] for p in parts]):
                found.update(f)

        def one(t):
            url = found.get(t["key"][3:])
            if not url:
                return
            try:
                _sc_info[t["key"]] = (now, _sc_head(url))
            except Exception as e:
                log("sc_head", t["source"], repr(e))
        with ThreadPoolExecutor(4) as ex:
            list(ex.map(one, need))
    return {t["key"]: _sc_info[t["key"]][1] for t in tracks if t["key"] in _sc_info}


def quality_label(i: dict) -> str:
    khz = f"{i['sr'] / 1000:g}"
    return f"{i['fmt']} {i['bits']}/{khz} · {i['kbps']}k"


def sc_check_ui(tracks: list[dict]) -> dict:
    res = sc_check(tracks)
    return {"tracks": {k: {"lossless": v["lossless"], "label": quality_label(v) if v["lossless"] else v["fmt"]}
                       for k, v in res.items()}}


def resolve(q: str) -> dict:
    q = (q or "").strip()
    if not q:
        raise RuntimeError("Upiši link ili naziv pjesme.")
    m = SPOTIFY_RE.search(q)
    if m:
        return resolve_spotify(m.group(1), m.group(2))
    if re.match(r"^https?://", q):
        if is_sc(q):
            return resolve_sc(q)
        data = json.loads(run_ytdlp(["-J", "--flat-playlist", "--", q], timeout=180))
        if data.get("_type") == "playlist":
            tracks = [t for t in (yt_entry(e) for e in data.get("entries") or []) if t]
            return {"kind": "youtube-playlist", "title": data.get("title") or "Playlista",
                    "subtitle": data.get("channel") or data.get("uploader") or "",
                    "cover": tracks[0]["thumb"] if tracks else "", "tracks": tracks, "note": ""}
        t = yt_entry(data)
        if not t:
            raise RuntimeError("Na ovom linku nema pjesme.")
        return {"kind": "youtube-video", "title": t["title"], "subtitle": t["artist"], "cover": t["thumb"],
                "tracks": [t], "note": ""}
    return {"kind": "search", "title": f"Rezultati: {q}", "subtitle": "YouTube", "cover": "", "note": "", "q": q,
            **search_page(q)}


_info_cache: dict[tuple, tuple[float, dict]] = {}
_info_err: dict[tuple, tuple[float, str]] = {}
_locks: dict[tuple, threading.Lock] = {}
_locks_lock = threading.Lock()
_fast_off = 0.0
_fast_bad = 0


def key_lock(key) -> threading.Lock:
    """Isti link se traži samo jednom, i kad ga plejer, priprema i skidanje zatraže u isto vrijeme."""
    with _locks_lock:
        return _locks.setdefault(key, threading.Lock())


def audio_sel(fmt: str) -> str:
    return "bestaudio[ext=m4a]/bestaudio/best" if fmt == "m4a" else "bestaudio/best"


def info_args(sel: str, mode: str) -> list[str]:
    """brzo: jedan YouTube klijent, bez skidanja i rješavanja JS plejera. obično: bez spiskova koji za audio ne trebaju. puno: sve."""
    extra = {"brzo": "youtube:player_client=visionos;skip=hls,dash,translated_subs", "obično": "youtube:skip=hls,dash,translated_subs"}.get(mode)
    return ["-J", "--no-playlist", "-f", sel] + (["--extractor-args", extra] if extra else [])


def fast_ok() -> bool:      # brzi klijent ne radi s prijavom iz preglednika
    return not SETTINGS.get("cookies_browser") and time.time() > _fast_off


def _extract(source: str, sel: str, mode: str) -> dict:
    d = json.loads(run_ytdlp_warm(info_args(sel, mode), source, 30 if mode == "brzo" else 90))
    if d.get("_type") == "playlist":
        d = next((e for e in d.get("entries") or [] if e), None)
        if not d:
            raise RuntimeError("Nema rezultata na YouTubeu.")
    if d.get("is_live"):
        raise RuntimeError("Prenos uživo se ne može skinuti.")
    if not d.get("url"):
        raise RuntimeError("YouTube nije dao audio za ovu pjesmu.")
    keep = ("id", "url", "ext", "protocol", "acodec", "abr", "filesize", "http_headers", "duration", "thumbnail", "webpage_url")
    return {k: d.get(k) for k in keep}


def audio_info(source: str, fmt: str = "", fresh=False) -> dict:
    """Direktan link na audio. Isti rezultat koriste i slušanje i skidanje, pa se preslušana pjesma skida odmah."""
    global _fast_off, _fast_bad
    sel = audio_sel(fmt)
    key, asked = (source, sel), time.time()
    with key_lock(key):
        c, now = _info_cache.get(key), time.time()
        if c and (c[0] > asked or not fresh and now - c[0] < 2 * 3600):
            return c[1]
        e = _info_err.get(key)
        if e and not fresh and now - e[0] < 4:      # plejer odmah pita ponovo da sazna grešku
            raise RuntimeError(e[1])
        modes = ["puno"] if fresh else ["brzo", "obično"] if fast_ok() else ["obično"]
        for i, mode in enumerate(modes):
            try:
                info = _extract(source, sel, mode)
                if len(modes) > 1:
                    _fast_bad = _fast_bad + 1 if i else 0
                    if _fast_bad >= 2:      # brzi put trenutno ne radi, ne gubi vrijeme na njega
                        _fast_off, _fast_bad = time.time() + 1800, 0
                break
            except Cancelled:
                raise
            except Exception as x:
                log("audio_info", mode, source, repr(x))
                if i == len(modes) - 1:
                    msg = "YouTube ne odgovara. Provjeri internet." if isinstance(x, subprocess.TimeoutExpired) else str(x)
                    _info_err[key] = (time.time(), msg)
                    raise RuntimeError(msg)
        _info_cache[key] = (time.time(), info)
        return info


_sc_stream: dict[str, tuple[float, str]] = {}


def stream_url(source: str, fresh=False) -> tuple[str, dict]:
    """Direktan link i zaglavlja za slušanje bez skidanja."""
    if is_sc(source):
        asked = time.time()
        with key_lock((source, "sc")):
            c = _sc_stream.get(source)
            if not c or time.time() - c[0] > 300 or fresh and c[0] < asked:
                out = run_ytdlp(["-f", "bestaudio[protocol=https]/bestaudio[protocol=http]", "-g", "--no-playlist", "--", source], timeout=60)
                c = _sc_stream[source] = (time.time(), out.strip().splitlines()[0])
        return c[1], {"User-Agent": UA}
    i = audio_info(source, SETTINGS.get("format", ""), fresh)
    return i["url"], dict(i.get("http_headers") or {"User-Agent": UA})


# Priprema: link pjesme na koju si stavio miš, prvih rezultata i sljedeće u redu nađe se prije klika.
_pre: list[str] = []
_pre_cv = threading.Condition()


def prefetch(sources: list[str]):
    with _pre_cv:
        for s in sources[:3]:
            if isinstance(s, str) and re.match(r"https?://|ytsearch1:", s):
                if s in _pre:
                    _pre.remove(s)
                _pre.append(s)
        del _pre[:-4]           # važne su samo zadnje
        _pre_cv.notify_all()


def prefetch_loop():
    while True:
        with _pre_cv:
            while not _pre:
                _pre_cv.wait()
            s = _pre.pop()
        try:
            if tools_ready() and not TOOLS_JOB["running"]:
                stream_url(s)
        except Exception as e:
            log("prefetch", s, repr(e))


def warm_loop():
    """Drži jedan yt-dlp spreman (i poslije instalacije, ažuriranja ili promjene postavki)."""
    while True:
        if tools_ready():
            warm_start(info_args(audio_sel(SETTINGS.get("format", "")), "brzo" if fast_ok() else "obično"))
        time.sleep(5)


LRC_API = "https://lrclib.net/api"


def clean_title(t: str) -> str:
    """"Pjesma (Official Video) [4K]" -> "Pjesma" """
    t = re.sub(r"\s*[(\[][^)\]]*(official|video|audio|lyrics?|visualizer|hd|4k|remaster|explicit|clip|spot)[^)\]]*[)\]]", "", t or "", flags=re.I)
    t = re.sub(r"\s+(ft\.?|feat\.?)\s+.*$", "", t, flags=re.I)
    return re.sub(r"\s*\|.*$", "", t).strip()


def clean_artist(a: str) -> str:
    return re.split(r",|&| x | feat| ft\.", (a or "").replace(" - Topic", "").replace("VEVO", ""))[0].strip()


def parse_lrc(txt: str) -> list[list]:
    out = []
    for raw in (txt or "").splitlines():
        times = list(re.finditer(r"\[(\d+):(\d+(?:\.\d+)?)\]", raw))
        if times:
            line = raw[times[-1].end():].strip()
            out += [[round(int(m[1]) * 60 + float(m[2]), 2), line] for m in times]
    return sorted(out, key=lambda x: x[0])


def lyrics(title: str, artist: str, seconds: int) -> dict:
    title, artist = clean_title(title), clean_artist(artist)
    path = os.path.join(LYRICS_DIR, hashlib.sha1(f"{artist}|{title}".lower().encode("utf-8")).hexdigest()[:20] + ".json")
    d = read_json(path, {})
    if not d:
        def get(url):
            req = urllib.request.Request(url, headers={"User-Agent": "BashTonal (bashlab)"})
            with urllib.request.urlopen(req, timeout=15) as r:
                return json.loads(r.read().decode("utf-8", "replace"))
        q = urllib.parse.quote
        full = lambda o: bool(o and (o.get("syncedLyrics") or o.get("plainLyrics")))
        try:
            o = get(f"{LRC_API}/get?artist_name={q(artist)}&track_name={q(title)}" + (f"&duration={seconds}" if seconds else ""))
        except urllib.error.HTTPError as e:
            if e.code != 404:
                raise RuntimeError("Tekstovi trenutno nisu dostupni.")
            o = None
        except OSError:
            raise RuntimeError("Nema interneta, tekst se ne može učitati.")
        if not full(o):
            try:
                found = [x for x in get(f"{LRC_API}/search?q={q(artist + ' ' + title)}") if full(x)]
            except (OSError, ValueError):
                found = []
            if seconds:     # tekst druge pjesme je gori nego nikakav
                found = [x for x in found if abs((x.get("duration") or 0) - seconds) <= 15]
            found.sort(key=lambda x: (not x.get("syncedLyrics"), abs((x.get("duration") or 0) - seconds)))
            o = found[0] if found else {}
        d = {"synced": o.get("syncedLyrics") or "", "plain": o.get("plainLyrics") or "", "t": time.time()}
        os.makedirs(LYRICS_DIR, exist_ok=True)
        write_json(path, d)
    elif not d.get("synced") and not d.get("plain") and time.time() - d.get("t", 0) > 14 * 86400:
        os.remove(path)     # možda je u međuvremenu dodan
    return {"synced": parse_lrc(d.get("synced")), "plain": d.get("plain") or ""}


# ---------------------------------------------------------------- biblioteka

def safe_name(s: str, maxlen=120) -> str:
    s = re.sub(r'[<>:"/\\|?*\x00-\x1f]', "", s or "").strip().rstrip(".")
    s = re.sub(r"\s+", " ", s)
    return (s[:maxlen].strip() or "Pjesma")


_index_lock = threading.Lock()


def read_index(folder: str) -> dict:
    try:
        with open(os.path.join(folder, INDEX_NAME), encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {}


def _save_index(folder: str, idx: dict):
    """Uvijek preko novog fajla: Windows ne da pisati direktno u skriveni fajl."""
    p = os.path.join(folder, INDEX_NAME)
    with open(p + ".tmp", "w", encoding="utf-8") as f:
        json.dump(idx, f, ensure_ascii=False, indent=0)
    os.replace(p + ".tmp", p)
    if IS_WIN:
        try:
            import ctypes
            ctypes.windll.kernel32.SetFileAttributesW(p, 2)
        except Exception:
            pass


def inside_music(rel: str) -> str:
    """Puna putanja fajla iz biblioteke, ili greška ako izlazi iz foldera za muziku."""
    root = os.path.realpath(music_dir())
    p = os.path.realpath(os.path.join(root, rel))
    try:
        ok = p != root and os.path.commonpath([root, p]) == root
    except ValueError:
        ok = False
    if not ok or not os.path.isfile(p):
        raise FileNotFoundError("Fajl ne postoji.")
    return p


def write_index_entry(folder: str, filename: str, meta: dict):
    with _index_lock:
        idx = read_index(folder)
        idx[filename] = meta
        _save_index(folder, idx)


def library() -> dict:
    root = music_dir()
    playlists = []
    tracks = []

    def scan(folder, plname):
        idx = read_index(folder)
        out = []
        try:
            names = os.listdir(folder)
        except Exception:
            return out
        for n in names:
            p = os.path.join(folder, n)
            if not os.path.isfile(p) or os.path.splitext(n)[1].lower() not in AUDIO_EXT:
                continue
            if n not in idx and (JUNK_RE.search(n) or n.lower().endswith(".webm")):
                continue        # ostatak prekinutog skidanja
            meta = idx.get(n) or {}
            base = os.path.splitext(n)[0]
            title, artist = meta.get("title"), meta.get("artist")
            if not title:
                title, artist = split_artist(base, "")
            rel = os.path.relpath(p, root).replace("\\", "/")
            st = STATS.get(rel) or {}
            out.append({"fav": st.get("fav") or 0, "plays": st.get("plays", 0), "last": st.get("last", 0), "lufs": st.get("lufs", 0),
                        "size": os.path.getsize(p), "key": "lib:" + rel, "file": rel, "title": title, "artist": artist or "",
                        "thumb": meta.get("thumb", ""), "duration": meta.get("duration", ""),
                        "quality": meta.get("quality", ""), "playlist": plname, "added": meta.get("added") or os.path.getmtime(p)})
        out.sort(key=lambda t: t["added"])
        return out

    tracks += scan(root, "")
    for d in sorted(os.listdir(root), key=str.lower):
        p = os.path.join(root, d)
        if os.path.isdir(p) and not d.startswith("."):
            t = scan(p, d)
            playlists.append({"name": d, "count": len(t), "cover": next((x["thumb"] for x in t if x["thumb"]), "")})
            tracks += t
    return {"root": root, "playlists": playlists, "tracks": tracks}


# ---------------------------------------------------------------- omiljene, broj slušanja, glasnoća

STATS: dict[str, dict] = read_json(STATS_FILE, {})     # putanja u folderu za muziku -> podaci
_stats_lock = threading.Lock()


def set_stat(rel: str, **kv):
    with _stats_lock:
        s = STATS.setdefault(rel, {})
        s.update(kv)
        write_json(STATS_FILE, STATS)


def mark_played(rel: str):
    inside_music(rel)
    set_stat(rel, plays=STATS.get(rel, {}).get("plays", 0) + 1, last=time.time())


def measure_lufs(path: str) -> float:
    """Glasnoća po EBU R128. 0 = ne može se izmjeriti."""
    r = run_proc([tool_path("ffmpeg"), "-hide_banner", "-nostdin", "-i", path, "-map", "0:a:0", "-af",
                  "ebur128=framelog=verbose", "-f", "null", "-"], 300)
    m = re.findall(r"^\s+I:\s+(-?[\d.]+) LUFS", r.stderr, re.M)
    v = float(m[-1]) if m else 0.0
    return v if -69 < v < 0 else 0.0


def loudness_loop():
    """U pozadini, dok se ništa ne skida, izmjeri pjesme kojima glasnoća nije poznata."""
    while True:
        time.sleep(3)
        try:
            if not SETTINGS.get("normalize") or not tool_path("ffmpeg"):
                continue
            for t in library()["tracks"]:
                if "lufs" in STATS.get(t["file"], {}):
                    continue
                while any(j["status"] in ACTIVE for j in JOBS):
                    time.sleep(3)
                try:
                    v = measure_lufs(inside_music(t["file"]))
                except FileNotFoundError:
                    continue
                except Exception as e:
                    log("lufs", t["file"], repr(e))
                    v = 0.0
                set_stat(t["file"], lufs=v)
        except Exception as e:
            log("loudness_loop", repr(e))
        time.sleep(12)


def delete_track(rel: str):
    p = inside_music(rel)
    try:
        os.remove(p)
    except PermissionError:
        raise RuntimeError("Fajl je trenutno u upotrebi. Zaustavi pjesmu pa pokušaj ponovo.")
    folder, name = os.path.split(p)
    with _index_lock:
        idx = read_index(folder)
        if name in idx:
            del idx[name]
            _save_index(folder, idx)
    with _stats_lock:
        if STATS.pop(rel, None) is not None:
            write_json(STATS_FILE, STATS)
    with _job_cv:       # da se obrisana pjesma može ponovo skinuti
        JOBS[:] = [j for j in JOBS if not (j["file"] == rel and j["status"] in DONE)]


def open_folder(rel: str = ""):
    root = music_dir()
    p = os.path.realpath(os.path.join(root, rel or ""))
    if not os.path.isdir(p):
        p = root
    if IS_WIN:
        os.startfile(p)  # noqa
    elif sys.platform == "darwin":
        subprocess.Popen(["open", p])
    else:
        subprocess.Popen(["xdg-open", p])


# ---------------------------------------------------------------- red za skidanje

JOBS: list[dict] = []
_jobs_lock = threading.Lock()
_job_cv = threading.Condition(_jobs_lock)
_job_seq = 0
PROGRESS_RE = re.compile(r"TONALP\|\s*([\d.]+)%?\|(.*)")
LOADING = ("počinje", "traži", "čita", "skida")         # zauzima mjesto za skidanje
ACTIVE = LOADING + ("pretvara", "obrada")
DONE = ("gotovo", "postoji")
TRIES = 3
# pretvaranje opterećuje procesor pa ima svoj red i ne zaustavlja skidanje sljedećih pjesama
CONVERT = ThreadPoolExecutor(max(1, min(4, (os.cpu_count() or 2) - 1)), "pretvaranje")


class Permanent(RuntimeError):
    """Greška kod koje ponovni pokušaj nema smisla."""


def enqueue(tracks: list[dict], playlist: str):
    global _job_seq
    playlist = safe_name(playlist, 80) if playlist else ""
    with _job_cv:
        have = {(j["source"], j["playlist"]): j for j in JOBS}
        for t in tracks:
            old = have.get((t["source"], playlist))
            if old and old["status"] not in DONE:
                if old["status"] == "greška":
                    old.update(status="čeka", pct=0, error="", speed="")
                continue                # već je u redu: dva skidanja istog fajla bi se sudarila
            if old:
                JOBS.remove(old)
            _job_seq += 1
            job = {"id": _job_seq, "key": t.get("key", ""), "title": t.get("title", ""), "artist": t.get("artist", ""),
                   "thumb": t.get("thumb", ""), "source": t["source"], "album": t.get("album", ""),
                   "spotify": bool(t.get("spotify")), "sc": is_sc(t["source"]), "duration": t.get("duration", ""),
                   "seconds": int(t.get("seconds") or 0), "playlist": playlist, "status": "čeka", "pct": 0,
                   "speed": "", "error": "", "file": ""}
            JOBS.append(job)
            have[(t["source"], playlist)] = job
        _job_cv.notify_all()
    save_queue()


def retry_job(jid: int):
    """jid 0 = sve pjesme s greškom."""
    with _job_cv:
        for j in JOBS:
            if (j["id"] == jid or not jid) and j["status"] == "greška":
                j.update(status="čeka", pct=0, error="", speed="")
        _job_cv.notify_all()


def clear_done():
    with _job_cv:
        JOBS[:] = [j for j in JOBS if j["status"] not in DONE]


def cancel_job(jid: int):
    """Prekini i ukloni iz liste. jid 0 = sve što čeka ili je u toku."""
    with _job_cv:
        stop = [j for j in JOBS if j["id"] == jid or (not jid and j["status"] not in DONE + ("greška",))]
        for j in stop:
            j["cancelled"] = True
            JOBS.remove(j)
            p = _procs.get(j["id"])
            if p:
                p.kill()
        _job_cv.notify_all()
    save_queue()


QUEUE_OWNER = False         # samo prvi otvoreni prozor čuva i nastavlja red
_queue_lock = threading.Lock()
SAVED = ("key", "title", "artist", "thumb", "source", "album", "spotify", "sc", "duration", "seconds", "playlist", "error")


def save_queue():
    """Zapamti nezavršene pjesme, da se nastave poslije gašenja aplikacije."""
    if not QUEUE_OWNER:
        return
    with _queue_lock:
        with _jobs_lock:
            left = [dict({k: j.get(k) for k in SAVED}, failed=j["status"] == "greška") for j in JOBS if j["status"] not in DONE]
        try:
            with open(QUEUE_FILE + ".tmp", "w", encoding="utf-8") as f:
                json.dump(left, f, ensure_ascii=False)
            os.replace(QUEUE_FILE + ".tmp", QUEUE_FILE)
        except OSError as e:
            log("save_queue", repr(e))


def load_queue():
    global QUEUE_OWNER, _job_seq, _queue_guard
    try:
        _queue_guard = open(QUEUE_FILE + ".lock", "w")      # drži se otvoren dok aplikacija radi
        if IS_WIN:
            import msvcrt
            msvcrt.locking(_queue_guard.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl
            fcntl.flock(_queue_guard, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        return
    QUEUE_OWNER = True
    try:
        os.remove(INSTANCE_FILE)        # od ranijeg pokretanja
    except OSError:
        pass
    try:
        with open(QUEUE_FILE, encoding="utf-8") as f:
            old = json.load(f)
        with _job_cv:
            for t in old:
                _job_seq += 1
                JOBS.append(dict({k: t.get(k) or "" for k in SAVED}, id=_job_seq, seconds=int(t.get("seconds") or 0),
                                 status="greška" if t.get("failed") else "čeka", pct=0, speed="", file=""))
            _job_cv.notify_all()
    except FileNotFoundError:
        pass
    except Exception as e:
        log("load_queue", repr(e))


def target_name(job: dict) -> str:
    if job["artist"] and job["title"]:
        return safe_name(f"{job['artist'].split(',')[0].strip()} - {job['title']}")
    return safe_name(job["title"] or "Pjesma")


def probe_seconds(path: str) -> float:
    """Trajanje audio fajla, 0 ako se ne može pročitati."""
    ff = tool_path("ffmpeg")
    if not ff:
        return 0
    try:
        r = subprocess.run([ff, "-hide_banner", "-nostdin", "-i", path], capture_output=True, text=True,
                           errors="replace", env=sub_env(), creationflags=NO_WINDOW, timeout=30)
        m = re.search(r"Duration: (\d+):(\d+):([\d.]+)", r.stderr)
        return int(m[1]) * 3600 + int(m[2]) * 60 + float(m[3]) if m else 0
    except Exception:
        return 0


def complete(path: str, seconds: int) -> bool:
    got = probe_seconds(path)
    return got > 0 and (not seconds or got >= seconds * 0.95 - 3)


_target_lock = threading.Lock()


def pick_target(folder: str, job: dict, ext: str) -> tuple[str, str]:
    """(ime bez nastavka, postojeći fajl ili ""). Polovičan ostatak se ne računa kao skinuta pjesma."""
    base = target_name(job)
    idx = read_index(folder)
    exts = AUDIO_EXT if ext else {".wav", ".flac"}
    with _jobs_lock:        # imena koja upravo zauzimaju druge pjesme u toku
        taken = {j.get("target") for j in JOBS if j is not job and j["status"] in ACTIVE}
    for n in range(1, 50):
        name = base if n == 1 else f"{base} ({n})"
        other = os.path.join(folder, name).lower() in taken
        for e in exts:
            p = os.path.join(folder, name + e)
            if not os.path.isfile(p):
                continue
            meta = idx.get(name + e)
            if meta:
                if meta.get("source") == job["source"] or not job["seconds"] or not meta.get("duration") \
                        or abs(_secs(meta["duration"]) - job["seconds"]) <= 5:
                    if os.path.getsize(p) > 0:
                        return name, p
                else:
                    other = True        # druga pjesma s istim imenom (uživo, remix...)
            elif e == "." + ext and complete(p, job["seconds"]):
                return name, p
        if not other:
            return name, ""
    return f"{base} {job['id']}", ""


def fetch(url: str, headers: dict, dest: str, on_progress, conns=4):
    """Skini fajl u komadima preko više veza. Pukla veza se nastavlja tamo gdje je stala."""
    headers = {k: v for k, v in (headers or {}).items() if k.lower() not in ("range", "accept-encoding")}
    headers.setdefault("User-Agent", UA)

    def open_range(a, b):
        return urllib.request.urlopen(urllib.request.Request(url, headers=dict(headers, Range=f"bytes={a}-{b}")), timeout=15)

    with open_range(0, 0) as r:
        m = re.search(r"/(\d+)$", r.headers.get("Content-Range") or "")
        total = int(m.group(1)) if r.status == 206 and m else 0
    if not total:
        raise RuntimeError("server ne podržava nastavak skidanja")
    size = max(1 << 20, min(8 << 20, -(-total // conns)))
    todo = [(a, min(a + size, total) - 1) for a in range(0, total, size)][::-1]
    lock, got, errs = threading.Lock(), [0], []
    t0 = time.time()
    with open(dest, "wb") as f:
        f.truncate(total)

    job = getattr(_current, "job", None)

    def pull():
        with open(dest, "r+b") as f:
            while not errs:
                with lock:
                    if not todo:
                        return
                    pos, end = todo.pop()
                fails = 0
                while pos <= end and not errs:
                    try:
                        with open_range(pos, end) as r:
                            if r.status != 206:
                                raise RuntimeError("server je zanemario Range")
                            f.seek(pos)
                            while pos <= end:
                                check_cancel(job)
                                b = r.read(min(1 << 16, end - pos + 1))
                                if not b:
                                    raise ConnectionError("veza prekinuta")
                                f.write(b)
                                pos += len(b)
                                fails = 0
                                with lock:
                                    got[0] += len(b)
                                    on_progress(got[0], total, got[0] / max(0.2, time.time() - t0))
                    except Cancelled as e:
                        errs.append(e)
                        return
                    except Exception as e:
                        fails += 1
                        if fails >= 5 or (isinstance(e, urllib.error.HTTPError) and e.code in (401, 403, 404, 410)):
                            errs.append(e)
                            return
                        time.sleep(0.5 * fails)

    ts = [threading.Thread(target=pull, daemon=True) for _ in range(min(conns, len(todo)))]
    for t in ts:
        t.start()
    for t in ts:
        t.join()
    if errs:
        raise errs[0]
    if got[0] != total:
        raise RuntimeError("skidanje je prekinuto (fajl nije cijeli)")


def ytdlp_fetch(job: dict, source: str, sel: str, tmp: str) -> str:
    """Rezerva: skidanje kompletno preko yt-dlp-a (HLS, neobični serveri)."""
    cmd = ytdlp_base() + ["--no-quiet", "--no-playlist", "--newline", "-f", sel, "--concurrent-fragments", "4", "--no-mtime",
                          "--progress-template", "download:TONALP|%(progress._percent_str)s|%(progress._speed_str)s",
                          "-o", os.path.join(tmp, "src.%(ext)s").replace("\\", "/"), "--", source]
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8",
                         errors="replace", env=sub_env(), creationflags=NO_WINDOW, bufsize=1)
    _procs[job["id"]] = p
    last = [time.time()]

    def watchdog():
        while p.poll() is None:
            if job.get("cancelled") or time.time() - last[0] > 120:
                p.kill()
                return
            time.sleep(2)
    threading.Thread(target=watchdog, daemon=True).start()
    tail = []
    for line in p.stdout:
        last[0] = time.time()
        m = PROGRESS_RE.search(line)
        if m:
            job.update(status="skida", pct=min(99.0, float(m.group(1))), speed=m.group(2).strip())
        else:
            tail = (tail + [line.rstrip()])[-30:]
    p.wait()
    _procs.pop(job["id"], None)
    check_cancel(job)
    f = next((n for n in os.listdir(tmp) if n.startswith("src.") and not n.endswith((".part", ".ytdl"))), "")
    if p.returncode or not f:
        log("ytdlp_fetch", source, "\n".join(tail))
        raise RuntimeError(clean_err("\n".join(tail)) or "Skidanje nije uspjelo.")
    return os.path.join(tmp, f)


def _progress(job):
    def cb(got, total, speed):
        job["pct"] = min(99.0, round(got * 100 / total, 1))
        job["speed"] = f"{speed / 1048576:.1f} MB/s"
    return cb


def download_source(job: dict, fmt: str, tmp: str, fresh: bool) -> tuple[str, dict]:
    source = job["source"]
    if job["spotify"]:
        job["status"] = "traži"
        source = job.get("yt") or find_on_youtube(job)
        job["yt"] = source
    job["status"] = "čita"
    info = audio_info(source, fmt, fresh)
    job.update(status="skida", pct=0)
    if (info.get("protocol") or "").startswith("http") and "m3u8" not in info["protocol"] and "dash" not in info["protocol"]:
        dest = os.path.join(tmp, "src." + (info.get("ext") or "bin"))
        try:
            fetch(info["url"], info.get("http_headers"), dest, _progress(job))
            return dest, info
        except Cancelled:
            raise
        except Exception as e:
            log("fetch", source, repr(e))
            if os.path.exists(dest):
                os.remove(dest)
            _info_cache.clear()
    sel = "bestaudio[ext=m4a]/bestaudio/best" if fmt == "m4a" else "bestaudio/best"
    return ytdlp_fetch(job, source, sel, tmp), dict(info, acodec=None)


def make_cover(urls: list[str], tmp: str) -> str:
    """Kvadratni JPG omot do 600 px, ili "" ako slike nema."""
    raw, out = os.path.join(tmp, "cover.raw"), os.path.join(tmp, "cover.jpg")
    for u in urls:
        if not (u or "").startswith("http"):
            continue
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": UA}), timeout=10) as r, open(raw, "wb") as f:
                shutil.copyfileobj(r, f)
            run_ffmpeg(["-i", raw, "-frames:v", "1", "-vf", "crop='min(iw,ih)':'min(iw,ih)',scale='min(600,iw)':-2", "-q:v", "3", out], 30)
            return out
        except Cancelled:
            raise
        except Exception as e:
            log("cover", u, repr(e))
    return ""


def run_ffmpeg(args: list[str], timeout=900):
    ff = tool_path("ffmpeg")
    if not ff:
        raise Permanent("ffmpeg nije instaliran — klikni 'Instaliraj alate'.")
    r = run_proc([ff, "-y", "-hide_banner", "-nostdin", "-loglevel", "error"] + args, timeout)
    if r.returncode:
        raise RuntimeError("Pretvaranje nije uspjelo: " + ((r.stderr or "").strip().splitlines() or ["?"])[-1][:200])


def _meta_file(tmp: str, tags: dict, cover: str) -> str:
    esc = lambda v: re.sub(r"([=;#\\\n])", r"\\\1", str(v))
    if cover:       # OPUS nema posebno mjesto za omot, ide kao FLAC slika u base64
        with open(cover, "rb") as f:
            img = f.read()
        n = lambda x: x.to_bytes(4, "big")
        pic = n(3) + n(10) + b"image/jpeg" + n(0) + n(0) * 4 + n(len(img)) + img
        tags = dict(tags, METADATA_BLOCK_PICTURE=base64.b64encode(pic).decode())
    p = os.path.join(tmp, "meta.txt")
    with open(p, "w", encoding="utf-8", newline="\n") as f:
        f.write(";FFMETADATA1\n" + "".join(f"{k}={esc(v)}\n" for k, v in tags.items() if v))
    return p


def convert(src: str, dst: str, fmt: str, tags: dict, cover: str, acodec: str | None):
    """Pretvaranje, oznake i omot u jednom prolazu (prije su to bila 3-4)."""
    ac = acodec or ""
    meta = _meta_file(os.path.dirname(dst), tags, cover if fmt == "opus" else "")
    pic = cover if fmt != "opus" else ""
    cmd = ["-i", src, "-f", "ffmetadata", "-i", meta] + (["-i", pic] if pic else [])
    cmd += ["-map", "0:a:0"] + (["-map", "2:v:0", "-c:v", "copy", "-disposition:v:0", "attached_pic"] if pic else [])
    cmd += ["-map_metadata", "1", "-map_chapters", "-1"]
    if fmt == "mp3":
        cmd += ["-c:a", "libmp3lame", "-b:a", f"{SETTINGS.get('quality', '320')}k", "-compression_level", "5", "-id3v2_version", "3"]
    elif fmt == "m4a":
        cmd += (["-c:a", "copy"] if ac.startswith("mp4a") else ["-c:a", "aac", "-b:a", "256k"]) + ["-movflags", "+faststart"]
    elif fmt == "opus":
        cmd += ["-map_metadata:s:a", "1:g"] + (["-c:a", "copy"] if ac == "opus" else ["-c:a", "libopus", "-b:a", "160k"])
    elif fmt == "flac":
        cmd += ["-c:a", "flac"] + (["-sample_fmt", "s16"] if acodec != "original" else [])
    run_ffmpeg(cmd + [dst])


def publish(tmp_file: str, folder: str, name: str) -> str:
    """Gotov fajl prebaci u folder za muziku. Do zadnjeg koraka nosi nastavak .part."""
    dst = os.path.join(folder, name)
    part = os.path.join(folder, f".{secrets.token_hex(4)}.part")
    try:
        shutil.copyfile(tmp_file, part)
        os.replace(part, dst)
    except OSError as e:
        try:
            os.remove(part)
        except OSError:
            pass
        raise Permanent("Ne mogu spremiti u folder za muziku: " + ("disk je pun." if e.errno == 28 else str(e.strerror or e)))
    return dst


def finish_job(job: dict, folder: str, name: str, fmt: str, tmp: str, src: str, info: dict):
    _current.job = job
    try:
        check_cancel(job)
        job.update(status="pretvara", pct=100, speed="")
        tags = {"title": job["title"], "artist": job["artist"], "album": job["album"] or job["playlist"]}
        if job["sc"]:
            ext, quality = info["ext"], quality_label(info)
            out = src
            if ext == "aiff":       # plejer ne zna AIFF; FLAC je isti zvuk bit po bit
                ext, out = "flac", os.path.join(tmp, "out.flac")
                convert(src, out, "flac", tags, make_cover([job["thumb"]], tmp), "original")
        else:
            ext, out = fmt, os.path.join(tmp, "out." + fmt)
            cover = make_cover([job["thumb"], info.get("thumbnail")] if job["spotify"] else [info.get("thumbnail"), job["thumb"]], tmp)
            try:
                convert(src, out, fmt, tags, cover, info.get("acodec"))
            except Permanent:
                raise
            except RuntimeError as e:       # pokvarena slika ne smije srušiti pjesmu
                log("convert", repr(e))
                convert(src, out, fmt, tags, "", None)
            quality = f"MP3 {SETTINGS.get('quality', '320')}" if fmt == "mp3" else fmt.upper()
        if not complete(out, int(info.get("duration") or 0)):
            raise RuntimeError("Skinuti fajl nije cijeli.")
        check_cancel(job)
        job["status"] = "obrada"
        final = publish(out, folder, f"{name}.{ext}")
        write_index_entry(folder, os.path.basename(final), {
            "title": job["title"], "artist": job["artist"], "thumb": job["thumb"], "quality": quality,
            "duration": job["duration"] or fmt_dur(info.get("duration") or 0), "source": job["source"], "added": time.time()})
        job.update(status="gotovo", file=os.path.relpath(final, music_dir()).replace("\\", "/"))
    except Exception as e:
        job_failed(job, e)
    finally:
        _current.job = None
        shutil.rmtree(tmp, ignore_errors=True)
        with _job_cv:
            _job_cv.notify_all()
        save_queue()


def job_failed(job: dict, e: Exception):
    """Greška u vezi se sama ponovi (najviše 3 puta), ostalo se pokaže korisniku."""
    if job.get("cancelled"):
        return
    log("job failed", job["source"], traceback.format_exc())
    msg = "Isteklo vrijeme, veza je prespora." if isinstance(e, subprocess.TimeoutExpired) else str(e) or repr(e)
    final = isinstance(e, Permanent) or re.search(
        r"private|unavailable|removed|copyright|not available|age.restricted|confirm your age|traži prijavu|uživo|instaliran|Nema rezultata", msg, re.I)
    job["tries"] = job.get("tries", 0) + 1
    if final or job["tries"] >= TRIES:
        job.update(status="greška", error=msg[:400], speed="", tries=0)
        save_queue()
        if "Ažuriraj yt-dlp" in msg:
            threading.Thread(target=update_after_error, daemon=True).start()
    else:
        job.update(status="čeka", pct=0, speed="", error="")


def run_job(job: dict):
    folder = os.path.join(music_dir(), job["playlist"]) if job["playlist"] else music_dir()
    os.makedirs(folder, exist_ok=True)
    fmt = SETTINGS.get("format", "mp3")
    with _target_lock:      # odabir i zauzimanje imena moraju ići zajedno
        name, have = pick_target(folder, job, "" if job["sc"] else fmt)
        job["target"] = os.path.join(folder, name).lower()
    if have:
        job.update(status="postoji", pct=100, file=os.path.relpath(have, music_dir()).replace("\\", "/"))
        return
    tmp = os.path.join(TMP_DIR, str(job["id"]))
    shutil.rmtree(tmp, ignore_errors=True)
    os.makedirs(tmp, exist_ok=True)
    try:
        if job["sc"]:
            job["status"] = "čita"
            if job.get("tries"):
                _sc_info.pop(job["key"], None)
            info = sc_check([job]).get(job["key"])
            if not info:
                raise Permanent("Izvođač nije dozvolio skidanje originala.")
            if not info["lossless"]:
                raise Permanent(f"Original je {info['fmt']}, nije lossless, ne skidam.")
            job.update(status="skida", pct=0)
            src = os.path.join(tmp, "src." + info["ext"])
            fetch(info["url"], {}, src, _progress(job))
        else:
            src, info = download_source(job, fmt, tmp, fresh=bool(job.get("tries")))
    except BaseException:
        shutil.rmtree(tmp, ignore_errors=True)
        raise
    job.update(status="pretvara", pct=100, speed="")
    CONVERT.submit(finish_job, job, folder, name, fmt, tmp, src, info)


def worker():
    while True:
        with _job_cv:
            while True:
                active = sum(1 for j in JOBS if j["status"] in LOADING)
                nxt = next((j for j in JOBS if j["status"] == "čeka"), None)
                if nxt and active < min(MAX_PARALLEL, max(1, int(SETTINGS.get("parallel", 4)))) and tools_ready() \
                        and not TOOLS_JOB["running"]:
                    nxt["status"] = "počinje"
                    break
                _job_cv.wait(1.0)
        _current.job = nxt
        try:
            run_job(nxt)
        except Exception as e:
            job_failed(nxt, e)
        _current.job = None
        with _job_cv:
            _job_cv.notify_all()


def clean_tmp():
    """Obriši privremene foldere ranijih pokretanja (starije od dana, da ne dira drugi otvoren prozor)."""
    try:
        for d in os.listdir(TMP_ROOT):
            p = os.path.join(TMP_ROOT, d)
            if time.time() - os.path.getmtime(p) > 86400:
                shutil.rmtree(p, ignore_errors=True)
    except OSError:
        pass


# ---------------------------------------------------------------- praćenje playlista

FOLLOW: list[dict] = read_json(FOLLOW_FILE, [])
_follow_lock = threading.RLock()
FOLLOW_EVERY = 3 * 3600
FOLLOW_KINDS = ("youtube-playlist", "spotify-playlist", "spotify-album")


def follow_add(url: str, title: str, cover: str, playlist: str, keys: list[str]):
    with _follow_lock:
        FOLLOW[:] = [f for f in FOLLOW if f["url"] != url]
        FOLLOW.append({"url": url, "title": title, "cover": cover, "playlist": safe_name(playlist or title, 80),
                       "seen": list(dict.fromkeys(keys)), "checked": time.time(), "error": "", "found": 0})
        write_json(FOLLOW_FILE, FOLLOW)


def follow_del(url: str):
    with _follow_lock:
        FOLLOW[:] = [f for f in FOLLOW if f["url"] != url]
        write_json(FOLLOW_FILE, FOLLOW)


def follow_list() -> dict:
    with _follow_lock:
        return {"list": [{k: f[k] for k in ("url", "title", "cover", "playlist", "checked", "error", "found")} for f in FOLLOW]}


_follow_run = threading.Lock()


def follow_check(force=False) -> int:
    """Pogledaj praćene playliste i skini samo pjesme koje se ranije nisu pojavile."""
    total = 0
    with _follow_run:
        for f in list(FOLLOW):
            if not force and time.time() - f["checked"] < FOLLOW_EVERY:
                continue
            new, err = [], ""
            try:
                r = resolve(f["url"])
                seen = set(f["seen"])
                new = [t for t in r["tracks"] if t["key"] not in seen]
            except Exception as e:
                log("follow", f["url"], repr(e))
                err = str(e)[:200]
            with _follow_lock:
                if f not in FOLLOW:
                    continue            # u međuvremenu ukinuto praćenje
                f["seen"] += [t["key"] for t in new]
                f.update(checked=time.time(), error=err, found=f["found"] + len(new))
                write_json(FOLLOW_FILE, FOLLOW)
            if new:
                log("nove pjesme", f["title"], len(new))
                enqueue(new, f["playlist"])
                total += len(new)
    return total


def follow_loop():
    time.sleep(20)
    while True:
        if QUEUE_OWNER and tools_ready():
            try:
                follow_check()
            except Exception as e:
                log("follow_loop", repr(e))
        time.sleep(600)


# ---------------------------------------------------------------- nova verzija aplikacije

RELEASES = "https://api.github.com/repos/Basaofficial/basaofficial.github.io/releases?per_page=100"
APP_UPDATE = {"version": "", "url": "", "size": 0, "sha": "", "running": False, "pct": 0, "error": ""}


def newest_release(releases: list[dict]) -> dict:
    """Najnoviji BashTonal.exe među izdanjima (na istom mjestu su i druge aplikacije)."""
    best = {}
    for r in releases:
        m = re.match(r"tonal-v(\d+(?:\.\d+)+)-", r.get("tag_name") or "")
        a = next((a for a in r.get("assets") or [] if a.get("name") == "BashTonal.exe"), None)
        if m and a and not r.get("draft") and not r.get("prerelease") and _ver(m[1]) > _ver(best.get("version", "0")):
            best = {"version": m[1], "url": a["browser_download_url"], "size": a.get("size") or 0,
                    "sha": (a.get("digest") or "").removeprefix("sha256:")}
    return best


def check_app_update() -> bool:
    b = newest_release(json.loads(http_get(RELEASES)))
    if not b or _ver(b["version"]) <= _ver(VERSION):
        return False
    if not APP_UPDATE["running"]:
        APP_UPDATE.update(b, error="")
    return True


def app_update_loop():
    exe_path = sys.executable
    for _ in range(20):         # ostaci prošlog ažuriranja; stari proces se možda još gasi
        old = [f for f in (exe_path + ".old", exe_path + ".new") if FROZEN and os.path.exists(f)]
        if not old:
            break
        for f in old:
            try:
                os.remove(f)
            except OSError:
                pass
        time.sleep(1)
    while True:
        try:
            check_app_update()
        except Exception as e:
            log("check_app_update", repr(e))
        time.sleep(6 * 3600)


def swap_exe(exe_path: str, new: str):
    """Zamijeni .exe dok radi: Windows ne da obrisati pokrenut fajl, ali da ga preimenovati."""
    part, old = exe_path + ".new", exe_path + ".old"
    shutil.copyfile(new, part)
    if os.path.exists(old):
        os.remove(old)
    os.replace(exe_path, old)
    try:
        os.replace(part, exe_path)
    except OSError:
        os.replace(old, exe_path)
        raise


def start_exe(exe_path: str):
    env = dict(os.environ, PYINSTALLER_RESET_ENVIRONMENT="1")
    subprocess.Popen([exe_path, "--updated"], env=env, close_fds=True, cwd=os.path.dirname(exe_path),
                     creationflags=0x00000008 | 0x00000200 if IS_WIN else 0)


def install_app_update():
    u = APP_UPDATE
    if u["running"] or not u["url"]:
        return
    u.update(running=True, pct=0, error="")
    try:
        if not (FROZEN and IS_WIN):
            raise RuntimeError("Ažuriranje radi samo u BashTonal.exe.")
        d = os.path.join(DATA_DIR, "update")
        os.makedirs(d, exist_ok=True)
        new = os.path.join(d, "BashTonal.exe")
        fetch(u["url"], {}, new, lambda got, total, sp: u.update(pct=min(99, round(got * 100 / total))))
        with open(new, "rb") as f:
            data = f.read()
        if data[:2] != b"MZ" or (u["size"] and len(data) != u["size"]) or (u["sha"] and hashlib.sha256(data).hexdigest() != u["sha"]):
            raise RuntimeError("Nova verzija se nije skinula cijela. Pokušaj ponovo.")
        try:
            swap_exe(sys.executable, new)
        except OSError as e:
            log("swap_exe", repr(e))
            raise RuntimeError("Ne mogu zamijeniti BashTonal.exe. Premjesti ga u folder gdje smiješ pisati, npr. Preuzimanja.")
        os.remove(new)
        log("ažurirano na", u["version"])
        start_exe(sys.executable)
        threading.Timer(0.7, quit_app).start()
    except Exception as e:
        log("install_app_update", traceback.format_exc())
        u.update(running=False, error=str(e))


# ---------------------------------------------------------------- obavijesti od autora

NEWS = read_json(NEWS_FILE, {})
_news_lock = threading.Lock()
_news_go = threading.Event()


def news_state() -> dict:
    with _news_lock:
        if not NEWS.get("code"):
            NEWS["code"] = obavijesti.new_code()
            write_json(NEWS_FILE, NEWS)
        rows = NEWS.get("list", []) if SETTINGS.get("notify") else []
        return {"code": NEWS["code"], "list": rows, "unread": sum(m["id"] > NEWS.get("read", 0) for m in rows)}


def news_read():
    with _news_lock:
        NEWS["read"] = max([NEWS.get("read", 0)] + [m["id"] for m in NEWS.get("list", [])])
        write_json(NEWS_FILE, NEWS)


def news_check():
    rows = obavijesti.fetch(news_state()["code"])
    with _news_lock:
        fresh = obavijesti.merge(NEWS, rows, time.time())
        write_json(NEWS_FILE, NEWS)
    if any(m["kind"] == "update" for m in fresh):
        try:
            check_app_update()
        except Exception as e:
            log("check_app_update", repr(e))
    for m in fresh[-3:]:
        try:
            if IS_WIN:
                obavijesti.toast(m)
        except Exception as e:      # ostaje u aplikaciji pod Obavijesti
            log("toast", repr(e))


def news_loop():
    while True:
        if SETTINGS.get("notify"):
            try:
                news_check()
            except Exception as e:
                log("news_check", repr(e))
        _news_go.wait(300)
        _news_go.clear()


def quit_app():
    save_queue()
    if SHARE:
        SHARE.stop()
    for p in [*_procs.values(), _warm[1]]:
        if p:
            p.kill()
    os._exit(0)     # ne čekaj pretvaranje: nezavršene pjesme se nastave pri sljedećem otvaranju


# ---------------------------------------------------------------- prenos na telefon

SHARE: prenos.Share | None = None


def share_start(name: str, rels: list[str], host: str = "") -> dict:
    global SHARE
    by = {t["file"]: t for t in library()["tracks"]}
    files = []
    for rel in rels:
        t = by.get(rel)
        if not t:
            continue
        p = inside_music(rel)
        ext = os.path.splitext(p)[1].lower()
        sec = _secs(t["duration"]) or round(probe_seconds(p) if len(rels) <= 30 else 0)
        src = read_index(os.path.dirname(p)).get(os.path.basename(p), {}).get("source", "")
        files.append((p, {"title": t["title"], "artist": t["artist"], "playlist": t["playlist"], "thumb": t["thumb"],
                          "seconds": sec, "source": src, "quality": t["quality"], "lufs": t["lufs"], "ext": ext[1:],
                          "mime": MIME.get(ext, "audio/mpeg"), "size": t["size"], "file": os.path.basename(p)}))
    if not files:
        raise RuntimeError("Nema pjesama za prenos.")
    share_stop()
    SHARE = prenos.Share(name, files, host)
    return share_info()


def share_info() -> dict:
    if not SHARE:
        return {"alive": False}
    import segno
    i = SHARE.info()
    i["qr"] = segno.make(i["url"], error="m").svg_inline(scale=6, border=2, dark="#000", light="#fff")
    return i


def share_stop():
    global SHARE
    old, SHARE = SHARE, None
    if old:
        old.stop()


# ---------------------------------------------------------------- HTTP server

TOKEN = secrets.token_urlsafe(16)
WINDOW = None
_big_size = (1240, 800)


def set_mini(on: bool):
    """Mali plejer: isti prozor, samo smanjen i uvijek iznad ostalih."""
    global _big_size
    if WINDOW is None:
        raise RuntimeError("Mali plejer radi samo u prozoru aplikacije.")
    if on:
        _big_size = (max(900, WINDOW.width), max(600, WINDOW.height))
        WINDOW.resize(420, 190)
    else:
        WINDOW.resize(*_big_size)
    WINDOW.on_top = on


def api(method: str, body: dict):
    if method == "state":
        return {"settings": SETTINGS, "tools": tools_status(), "tools_job": TOOLS_JOB,
                "version": VERSION, "windows": IS_WIN, "music_dir": music_dir(), "music_missing": music_missing()}
    if method == "jobs":
        with _jobs_lock:
            return {"jobs": [dict(j) for j in JOBS], "tools_job": TOOLS_JOB, "tools": tools_status(), "app_update": APP_UPDATE,
                    "windows": IS_WIN, "music_missing": music_missing(), "news": news_state()}
    if method == "install_tools":
        threading.Thread(target=install_tools, daemon=True).start()
        return {"ok": True}
    if method == "update_ytdlp":
        return {"msg": update_ytdlp()}
    if method == "news_read":
        news_read()
        return news_state()
    if method == "news_open":
        url = next((m["url"] for m in news_state()["list"] if m["id"] == int(body["id"])), "")
        if url:
            import webbrowser
            webbrowser.open(url)
        return {"ok": bool(url)}
    if method == "prefetch":
        prefetch(body.get("sources") or [])
        return {"ok": True}
    if method == "radio":
        return radio(body.get("seed") or {}, body.get("have") or [])
    if method == "resolve":
        return resolve(body.get("q", ""))
    if method == "fav":
        inside_music(body["file"])
        set_stat(body["file"], fav=time.time() if body.get("on") else 0)
        return {"ok": True}
    if method == "played":
        mark_played(body["file"])
        return {"ok": True}
    if method == "lyrics":
        return lyrics(body.get("title", ""), body.get("artist", ""), int(body.get("seconds") or 0))
    if method == "follow":
        if body.get("kind") not in FOLLOW_KINDS:
            raise RuntimeError("Pratiti se mogu YouTube i Spotify playliste.")
        follow_add(body["url"], body.get("title", ""), body.get("cover", ""), body.get("playlist", ""), body.get("keys") or [])
        return follow_list()
    if method == "unfollow":
        follow_del(body["url"])
        return follow_list()
    if method == "follows":
        return follow_list()
    if method == "follow_check":
        n = follow_check(True)
        return dict(follow_list(), new=n)
    if method == "share_start":
        return share_start(body.get("name") or "Bash Tonal", body.get("files") or [], body.get("host") or "")
    if method == "share_info":
        return share_info()
    if method == "share_stop":
        share_stop()
        return {"ok": True}
    if method == "focus":
        focus_window()
        return {"ok": True}
    if method == "mini":
        set_mini(bool(body.get("on")))
        return {"ok": True}
    if method == "app_check":
        return {"new": check_app_update(), "app_update": APP_UPDATE}
    if method == "app_update":
        threading.Thread(target=install_app_update, daemon=True).start()
        return {"ok": True}
    if method == "suggest":
        return suggest(body.get("q", ""))
    if method == "playlists":
        return playlist_page(body.get("q", ""), body.get("next", ""))
    if method == "cancel":
        cancel_job(int(body["id"]))
        return {"ok": True}
    if method == "more":
        return search_page(body.get("q", ""), body.get("next", ""))
    if method == "sc_search":
        return sc_search(body.get("q", ""), body.get("next", ""))
    if method == "sc_check":
        return sc_check_ui(body.get("tracks") or [])
    if method == "download":
        enqueue(body.get("tracks") or [], body.get("playlist") or "")
        return {"ok": True}
    if method == "retry":
        retry_job(int(body["id"]))
        return {"ok": True}
    if method == "clear_done":
        clear_done()
        return {"ok": True}
    if method == "library":
        return library()
    if method == "delete":
        delete_track(body["file"])
        return {"ok": True}
    if method == "open_folder":
        open_folder(body.get("rel", ""))
        return {"ok": True}
    if method == "settings":
        new = {k: type(DEFAULTS[k])(v) for k, v in (body or {}).items() if k in DEFAULTS}
        if "music_dir" in new:
            d = new["music_dir"].strip()
            try:
                if not os.path.isabs(d):
                    raise OSError
                os.makedirs(d, exist_ok=True)
            except OSError:
                raise RuntimeError("Taj folder ne postoji i ne mogu ga napraviti.")
            new["music_dir"] = d
        if "eq" in new:
            new["eq"] = [max(-12.0, min(12.0, float(x))) for x in new["eq"][:5]]
            if len(new["eq"]) != 5:
                raise RuntimeError("Neispravan ekvilajzer.")
        if "crossfade" in new:
            new["crossfade"] = max(0, min(12, new["crossfade"]))
        if "sc_browser" in new:
            _sc_info.clear()
        SETTINGS.update(new)
        save_settings()
        if new.get("notify"):
            _news_go.set()
        with _job_cv:
            _job_cv.notify_all()
        return {"settings": SETTINGS}
    if method == "pick_folder":
        if WINDOW is not None:
            import webview  # noqa
            r = WINDOW.create_file_dialog(webview.FOLDER_DIALOG, directory=music_dir())
            if r:
                SETTINGS["music_dir"] = r[0] if isinstance(r, (list, tuple)) else r
                save_settings()
        return {"settings": SETTINGS}
    raise RuntimeError("Nepoznata akcija")


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *a):
        pass

    def _send(self, code, data: bytes, ctype="application/json; charset=utf-8", extra=None):
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    def _json(self, obj, code=200):
        self._send(code, json.dumps(obj, ensure_ascii=False).encode("utf-8"))

    def _authorized(self, qs) -> bool:
        return self.headers.get("X-Token") == TOKEN or (qs.get("t") or [""])[0] == TOKEN

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        u = urllib.parse.urlsplit(self.path)
        qs = urllib.parse.parse_qs(u.query)
        if u.path in ("/", "/index.html"):
            if not self._authorized(qs):
                return self._send(403, b"Forbidden", "text/plain")
            with open(os.path.join(UI_DIR, "index.html"), "rb") as f:
                return self._send(200, f.read(), "text/html; charset=utf-8")
        if u.path == "/icon.png":
            p = os.path.join(UI_DIR, "icon.png")
            if os.path.isfile(p):
                with open(p, "rb") as f:
                    return self._send(200, f.read(), "image/png", {"Cache-Control": "max-age=86400"})
        if u.path == "/media":
            if not self._authorized(qs):
                return self._send(403, b"Forbidden", "text/plain")
            return self._media((qs.get("f") or [""])[0])
        if u.path == "/stream":
            if not self._authorized(qs):
                return self._send(403, b"Forbidden", "text/plain")
            return self._stream((qs.get("s") or [""])[0])
        self._send(404, b"Not found", "text/plain")

    def _stream(self, source):
        """Slušanje bez skidanja ide kroz aplikaciju, da na njega rade ekvilajzer i pretapanje."""
        if not re.match(r"https?://|ytsearch1:", source):
            return self._send(404, b"Not found", "text/plain")
        m = re.match(r"bytes=(\d+)-(\d*)$", self.headers.get("Range") or "")
        pos, want = (int(m[1]), int(m[2]) if m[2] else None) if m else (0, None)
        chunk, sent_head = 1 << 20, False
        try:
            url, hd = stream_url(source)

            def part(a, b):
                h = {k: v for k, v in hd.items() if k.lower() not in ("range", "accept-encoding")}
                return urllib.request.urlopen(urllib.request.Request(url, headers=dict(h, Range=f"bytes={a}-{b}")), timeout=20)

            def open_part(a, b):
                """Istekao link se obnovi, a kratak prekid veze ponovi."""
                nonlocal url, hd
                for n in range(4):
                    try:
                        return part(a, b)
                    except urllib.error.HTTPError as e:
                        if n == 3 or e.code not in (401, 403, 404, 410, 429, 500, 502, 503):
                            raise
                        if e.code < 429 and n < 2:
                            url, hd = stream_url(source, True)
                        else:
                            time.sleep(0.5 * (n + 1))
                    except OSError:
                        if n == 3:
                            raise
                        time.sleep(0.3 * (n + 1))
            r = open_part(pos, pos + chunk - 1)
            total = int((r.headers.get("Content-Range") or "/0").rsplit("/", 1)[-1])
            if r.status != 206 or not total:
                raise RuntimeError("server ne podržava premotavanje")
            end = min(want, total - 1) if want is not None else total - 1
            self.send_response(206 if m else 200)
            self.send_header("Content-Type", r.headers.get("Content-Type") or "audio/webm")
            self.send_header("Accept-Ranges", "bytes")
            self.send_header("Content-Length", str(end - pos + 1))
            if m:
                self.send_header("Content-Range", f"bytes {pos}-{end}/{total}")
            self.end_headers()
            sent_head = True
            if self.command == "HEAD":
                return r.close()
            fails = 0
            while True:
                with r:
                    while pos <= end:
                        try:
                            b = r.read(min(1 << 16, end - pos + 1))
                        except (OSError, http.client.HTTPException):
                            b = b""             # veza s YouTubeom pukla: nastavi od istog mjesta
                        if not b:
                            break
                        self.wfile.write(b)
                        pos += len(b)
                        fails = 0
                if pos > end:
                    return
                fails += 1
                if fails > 4:
                    raise RuntimeError("veza prekinuta")
                r = open_part(pos, min(pos + chunk, end + 1) - 1)
                if not (r.headers.get("Content-Range") or "").endswith(f"/{total}"):
                    r.close()                   # novi link vodi na drugi fajl: plejer će učitati ispočetka
                    raise RuntimeError("link se promijenio")
        except (ConnectionResetError, BrokenPipeError, ConnectionAbortedError):
            self.close_connection = True
        except Exception as e:
            log("stream", source, repr(e))
            self.close_connection = True
            if not sent_head:
                self._send(502, (str(e) or "greška").encode("utf-8"), "text/plain; charset=utf-8")

    def _media(self, rel):
        try:
            p = inside_music(rel)
        except (OSError, ValueError):
            return self._send(404, b"Not found", "text/plain")
        size = os.path.getsize(p)
        ctype = MIME.get(os.path.splitext(p)[1].lower(), "audio/mpeg")
        start, end = 0, size - 1
        code = 200
        m = re.match(r"bytes=(\d*)-(\d*)$", self.headers.get("Range") or "")
        if m and (m.group(1) or m.group(2)):
            if m.group(1):
                start = int(m.group(1))
                end = min(int(m.group(2)), size - 1) if m.group(2) else size - 1
            else:
                start = max(0, size - int(m.group(2)))
            if start >= size or start > end:
                return self._send(416, b"", "text/plain", {"Content-Range": f"bytes */{size}"})
            code = 206
        length = max(0, end - start + 1)
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(length))
        if code == 206:
            self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.end_headers()
        if self.command == "HEAD":
            return
        try:
            with open(p, "rb") as f:
                f.seek(start)
                left = length
                while left > 0:
                    chunk = f.read(min(1 << 16, left))
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    left -= len(chunk)
        except (ConnectionResetError, BrokenPipeError, ConnectionAbortedError):
            pass

    def do_POST(self):
        u = urllib.parse.urlsplit(self.path)
        if not u.path.startswith("/api/") or self.headers.get("X-Token") != TOKEN:
            return self._json({"error": "Forbidden"}, 403)
        n = int(self.headers.get("Content-Length") or 0)
        try:
            body = json.loads(self.rfile.read(n) or b"{}") if n else {}
            return self._json(api(u.path[5:], body))
        except subprocess.TimeoutExpired:
            return self._json({"error": "Isteklo vrijeme — pokušaj ponovo."}, 500)
        except Exception as e:
            log("api", u.path, traceback.format_exc())
            return self._json({"error": str(e)}, 500)


def start_server(port=0) -> int:
    srv = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    srv.daemon_threads = True
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv.server_address[1]


def focus_window():
    """Pokaži već otvoren prozor (korisnik je ponovo pokrenuo aplikaciju)."""
    if WINDOW is not None:
        top = WINDOW.on_top
        WINDOW.restore()
        WINDOW.on_top = True
        WINDOW.on_top = top


def show_running() -> bool:
    """Aplikacija je već otvorena (ili se upravo otvara): pokaži nju umjesto druge kopije."""
    if IS_WIN:
        try:
            import ctypes
            ctypes.windll.user32.AllowSetForegroundWindow(-1)
        except Exception:
            pass
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    for _ in range(60):
        i = read_json(INSTANCE_FILE, {})
        if i:
            try:
                req = urllib.request.Request(f"http://127.0.0.1:{int(i['port'])}/api/focus", data=b"{}",
                                             headers={"X-Token": i["token"], "Content-Type": "application/json"})
                with opener.open(req, timeout=5):
                    return True
            except Exception as e:
                log("show_running", repr(e))
        time.sleep(0.5)
        load_queue()
        if QUEUE_OWNER:         # druga kopija se u međuvremenu ugasila
            return False
    return False


def main():
    global WINDOW
    log(f"{APP_NAME} {VERSION} start, data={DATA_DIR}")
    clean_tmp()
    load_queue()
    for _ in range(40):         # poslije ažuriranja stari prozor se još gasi i drži red
        if QUEUE_OWNER or "--updated" not in sys.argv:
            break
        time.sleep(0.25)
        load_queue()
    if not QUEUE_OWNER and "--browser" not in sys.argv and show_running():
        log("već je otvorena, gasim drugu kopiju")
        os._exit(0)
    port = start_server(int(os.environ.get("TONAL_PORT", "0")))
    for _ in range(MAX_PARALLEL):
        threading.Thread(target=worker, daemon=True).start()
    for loop in (warm_loop, prefetch_loop, prefetch_loop):
        threading.Thread(target=loop, daemon=True).start()
    if QUEUE_OWNER:
        write_json(INSTANCE_FILE, {"port": port, "token": TOKEN})
    # druga kopija (ako prva ne odgovara) ne dira alate ni praćene playliste
    for loop in (auto_loop, follow_loop, loudness_loop, app_update_loop, news_loop) if QUEUE_OWNER else (app_update_loop,):
        threading.Thread(target=loop, daemon=True).start()
    url = f"http://127.0.0.1:{port}/?t={TOKEN}"
    if "--browser" not in sys.argv:
        try:
            import webview
            WINDOW = webview.create_window(APP_NAME, url, width=1240, height=800, min_size=(360, 170),
                                           background_color="#0a0a0f", text_select=False)
            WINDOW.events.loaded += lambda: log("prozor spreman")
            webview.start(private_mode=False, storage_path=os.path.join(DATA_DIR, "web"))
            quit_app()
        except Exception:
            log("webview nije dostupan, otvaram preglednik", traceback.format_exc())
    import webbrowser
    print("Bash Tonal:", url) if sys.stdout else None
    webbrowser.open(url)
    try:
        while True:
            time.sleep(3600)
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
