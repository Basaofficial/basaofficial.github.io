"""Bash Tonal — muzički plejer i downloader (YouTube, YouTube Music, Spotify).

Pjesme se skidaju s YouTubea preko yt-dlp, a ffmpeg ih pretvara u MP3/M4A/OPUS/FLAC.
Za Spotify linkove uzima se samo spisak pjesama (naziv + izvođač) sa Spotifyjeve
embed stranice, a svaka pjesma se onda traži i skida s YouTubea.

Pokretanje: python app.py          (otvara prozor preko pywebview)
            python app.py --browser (otvara u pregledniku, za testiranje)
"""
from __future__ import annotations

import io
import json
import mimetypes
import os
import re
import secrets
import shutil
import subprocess
import sys
import threading
import time
import traceback
import urllib.parse
import urllib.request
import zipfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

APP_NAME = "Bash Tonal"
VERSION = "1.1.1"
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
LOG_FILE = os.path.join(DATA_DIR, "tonal.log")
os.makedirs(BIN_DIR, exist_ok=True)

AUDIO_EXT = {".mp3", ".m4a", ".opus", ".flac", ".ogg", ".wav", ".aac", ".webm"}
INDEX_NAME = ".tonal.json"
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
    "volume": 0.8,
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


def music_dir() -> str:
    d = SETTINGS["music_dir"]
    os.makedirs(d, exist_ok=True)
    return d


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
    part = dest + ".part"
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
    old = YTDLP_DIR + ".old"
    shutil.rmtree(old, ignore_errors=True)
    if os.path.isdir(YTDLP_DIR):
        os.replace(YTDLP_DIR, old)
    os.replace(new, YTDLP_DIR)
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
    if any(j["status"] in ("skida", "obrada", "počinje", "traži") for j in JOBS):
        return "Sačekaj da se završe preuzimanja pa ažuriraj."
    before = ytdlp_version()
    TOOLS_JOB.update(running=True, error="", pct=0, step="Ažuriram yt-dlp")
    try:
        _install_ytdlp()
    finally:
        TOOLS_JOB.update(running=False, step="Gotovo", pct=100)
    after = ytdlp_version()
    return f"yt-dlp je već najnoviji ({after})." if before == after else f"yt-dlp ažuriran: {before or '?'} → {after}"


def auto_setup():
    """Na Windowsu sam skini alate koji fale (i zamijeni staru sporu yt-dlp.exe verziju)."""
    if IS_WIN and (not os.path.isfile(os.path.join(YTDLP_DIR, "yt-dlp.exe")) or not tool_path("ffmpeg") or not tool_path("deno")):
        install_tools()


def ytdlp_base() -> list[str]:
    p = tool_path("yt-dlp")
    if not p:
        raise RuntimeError("yt-dlp nije instaliran — klikni 'Instaliraj alate'.")
    cmd = [p, "--no-warnings", "--ignore-config", "--no-colors", "--socket-timeout", "20", "--retries", "5"]
    ff = tool_path("ffmpeg")
    if ff:
        cmd += ["--ffmpeg-location", os.path.dirname(ff)]
    if SETTINGS.get("cookies_browser"):
        cmd += ["--cookies-from-browser", SETTINGS["cookies_browser"]]
    return cmd


def run_ytdlp(args: list[str], timeout=120) -> str:
    r = subprocess.run(ytdlp_base() + args, capture_output=True, text=True, encoding="utf-8",
                       errors="replace", env=sub_env(), creationflags=NO_WINDOW, timeout=timeout)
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
    return msg[:400]


# ---------------------------------------------------------------- izvori

def fmt_dur(sec) -> str:
    try:
        sec = int(sec)
    except Exception:
        return ""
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


def resolve(q: str) -> dict:
    q = (q or "").strip()
    if not q:
        raise RuntimeError("Upiši link ili naziv pjesme.")
    m = SPOTIFY_RE.search(q)
    if m:
        return resolve_spotify(m.group(1), m.group(2))
    if re.match(r"^https?://", q):
        url = q
        # music.youtube.com/watch?v=..&list=.. -> uzmi samo pjesmu ako nema "playlist"
        data = json.loads(run_ytdlp(["-J", "--flat-playlist", url], timeout=180))
        if data.get("_type") == "playlist":
            tracks = [t for t in (yt_entry(e) for e in data.get("entries") or []) if t]
            return {"kind": "youtube-playlist", "title": data.get("title") or "Playlista",
                    "subtitle": data.get("channel") or data.get("uploader") or "",
                    "cover": tracks[0]["thumb"] if tracks else "", "tracks": tracks, "note": ""}
        t = yt_entry(data)
        return {"kind": "youtube-video", "title": t["title"], "subtitle": t["artist"], "cover": t["thumb"],
                "tracks": [t], "note": ""}
    data = json.loads(run_ytdlp(["-J", "--flat-playlist", f"ytsearch20:{q}"], timeout=90))
    tracks = [t for t in (yt_entry(e) for e in data.get("entries") or []) if t]
    return {"kind": "search", "title": f"Rezultati: {q}", "subtitle": "YouTube", "cover": "", "tracks": tracks, "note": ""}


_stream_cache: dict[str, tuple[float, str]] = {}


def stream_url(source: str) -> str:
    now = time.time()
    c = _stream_cache.get(source)
    if c and now - c[0] < 3 * 3600:
        return c[1]
    out = run_ytdlp(["-f", "bestaudio[ext=m4a]/bestaudio/best", "-g", "--no-playlist", source], timeout=90)
    url = out.strip().splitlines()[0]
    _stream_cache[source] = (now, url)
    return url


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


def write_index_entry(folder: str, filename: str, meta: dict):
    with _index_lock:
        idx = read_index(folder)
        idx[filename] = meta
        p = os.path.join(folder, INDEX_NAME)
        with open(p + ".tmp", "w", encoding="utf-8") as f:
            json.dump(idx, f, ensure_ascii=False, indent=0)
        os.replace(p + ".tmp", p)
        if IS_WIN:
            try:
                subprocess.run(["attrib", "+h", p], creationflags=NO_WINDOW, capture_output=True)
            except Exception:
                pass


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
            meta = idx.get(n) or {}
            base = os.path.splitext(n)[0]
            title, artist = meta.get("title"), meta.get("artist")
            if not title:
                title, artist = split_artist(base, "")
            rel = os.path.relpath(p, root).replace("\\", "/")
            out.append({"key": "lib:" + rel, "file": rel, "title": title, "artist": artist or "",
                        "thumb": meta.get("thumb", ""), "duration": meta.get("duration", ""),
                        "playlist": plname, "added": meta.get("added") or os.path.getmtime(p)})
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


def delete_track(rel: str):
    root = os.path.realpath(music_dir())
    p = os.path.realpath(os.path.join(root, rel))
    if not p.startswith(root + os.sep) or not os.path.isfile(p):
        raise RuntimeError("Fajl ne postoji.")
    os.remove(p)
    folder, name = os.path.split(p)
    with _index_lock:
        idx = read_index(folder)
        if name in idx:
            del idx[name]
            with open(os.path.join(folder, INDEX_NAME), "w", encoding="utf-8") as f:
                json.dump(idx, f, ensure_ascii=False)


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


def enqueue(tracks: list[dict], playlist: str):
    global _job_seq
    playlist = safe_name(playlist, 80) if playlist else ""
    with _job_cv:
        for t in tracks:
            _job_seq += 1
            JOBS.append({"id": _job_seq, "title": t.get("title", ""), "artist": t.get("artist", ""),
                         "thumb": t.get("thumb", ""), "source": t["source"], "album": t.get("album", ""),
                         "spotify": bool(t.get("spotify")), "duration": t.get("duration", ""),
                         "playlist": playlist, "status": "čeka", "pct": 0, "speed": "", "error": "", "file": ""})
        _job_cv.notify_all()


def retry_job(jid: int):
    with _job_cv:
        for j in JOBS:
            if j["id"] == jid and j["status"] == "greška":
                j.update(status="čeka", pct=0, error="")
        _job_cv.notify_all()


def clear_done():
    with _job_cv:
        JOBS[:] = [j for j in JOBS if j["status"] not in ("gotovo", "postoji")]


def target_name(job: dict) -> str:
    if job["artist"] and job["title"]:
        return safe_name(f"{job['artist'].split(',')[0].strip()} - {job['title']}")
    return safe_name(job["title"] or "Pjesma")


def tag_file(path: str, job: dict):
    """Upiši naziv/izvođača/album (bitno za Spotify pjesme)."""
    ff = tool_path("ffmpeg")
    if not ff:
        return
    root, ext = os.path.splitext(path)
    tmp = root + ".tagtmp" + ext
    cmd = [ff, "-y", "-loglevel", "error", "-i", path, "-map", "0", "-c", "copy", "-id3v2_version", "3",
           "-metadata", f"title={job['title']}", "-metadata", f"artist={job['artist']}"]
    if job.get("album"):
        cmd += ["-metadata", f"album={job['album']}"]
    elif job.get("playlist"):
        cmd += ["-metadata", f"album={job['playlist']}"]
    cmd.append(tmp)
    r = subprocess.run(cmd, capture_output=True, env=sub_env(), creationflags=NO_WINDOW, timeout=120)
    if r.returncode == 0 and os.path.isfile(tmp):
        os.replace(tmp, path)
    elif os.path.exists(tmp):
        os.remove(tmp)


def run_job(job: dict):
    folder = os.path.join(music_dir(), job["playlist"]) if job["playlist"] else music_dir()
    os.makedirs(folder, exist_ok=True)
    fmt = SETTINGS.get("format", "mp3")
    name = target_name(job)
    for e in AUDIO_EXT:
        if os.path.isfile(os.path.join(folder, name + e)):
            job.update(status="postoji", pct=100, file=os.path.relpath(os.path.join(folder, name + e), music_dir()).replace("\\", "/"))
            return
    # --print sam po sebi uključi --quiet i onda nema progresa -> --no-quiet
    args = ["--no-quiet", "--no-playlist", "--newline", "-f", "bestaudio/best", "-x", "--audio-format", fmt,
            "--concurrent-fragments", "4",
            "--embed-metadata", "--windows-filenames", "--no-mtime",
            "--progress-template", "download:TONALP|%(progress._percent_str)s|%(progress._speed_str)s",
            "--print", "after_move:TONALFILE|%(filepath)s",
            "-o", os.path.join(folder, name.replace("%", "%%") + ".%(ext)s")]
    if fmt == "mp3":
        args += ["--audio-quality", f"{SETTINGS.get('quality', '320')}K"]
    else:
        args += ["--audio-quality", "0"]
    if fmt in ("mp3", "m4a", "flac", "opus"):
        args += ["--embed-thumbnail", "--convert-thumbnails", "jpg"]
    args.append(job["source"])
    cmd = ytdlp_base() + args
    job["status"] = "traži" if job["source"].startswith("ytsearch") else "čita"
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8",
                         errors="replace", env=sub_env(), creationflags=NO_WINDOW, bufsize=1)
    tail = []
    final = ""
    for line in p.stdout:
        line = line.rstrip()
        m = PROGRESS_RE.search(line)
        if m:
            job["status"] = "skida"
            try:
                job["pct"] = min(99.0, float(m.group(1)))
            except ValueError:
                pass
            job["speed"] = m.group(2).strip()
            continue
        if line.startswith("TONALFILE|"):
            final = line.split("|", 1)[1].strip()
            continue
        if "[ExtractAudio]" in line:
            job["status"] = "pretvara"
        elif "[EmbedThumbnail]" in line or "[Metadata]" in line or "[ThumbnailsConvertor]" in line:
            job["status"] = "obrada"
        elif line.startswith("[youtube]") and job["status"] == "traži":
            job["status"] = "čita"
        tail.append(line)
        tail = tail[-30:]
    p.wait()
    if p.returncode != 0 or not final or not os.path.isfile(final):
        log("job failed", job["source"], "\n".join(tail))
        raise RuntimeError(clean_err("\n".join(tail)) or "Skidanje nije uspjelo.")
    if job["spotify"]:
        job["status"] = "obrada"
        try:
            tag_file(final, job)
        except Exception:
            log("tag", traceback.format_exc())
    write_index_entry(folder, os.path.basename(final), {
        "title": job["title"], "artist": job["artist"], "thumb": job["thumb"],
        "duration": job["duration"], "source": job["source"], "added": time.time()})
    job.update(status="gotovo", pct=100, speed="", file=os.path.relpath(final, music_dir()).replace("\\", "/"))


ACTIVE = ("počinje", "traži", "čita", "skida", "pretvara", "obrada")


def worker():
    while True:
        with _job_cv:
            while True:
                active = sum(1 for j in JOBS if j["status"] in ACTIVE)
                nxt = next((j for j in JOBS if j["status"] == "čeka"), None)
                if nxt and active < min(MAX_PARALLEL, max(1, int(SETTINGS.get("parallel", 4)))) and tools_ready() \
                        and not TOOLS_JOB["running"]:
                    nxt["status"] = "počinje"
                    break
                _job_cv.wait(1.0)
        try:
            run_job(nxt)
        except Exception as e:
            nxt.update(status="greška", error=str(e)[:400], speed="")
        with _job_cv:
            _job_cv.notify_all()


# ---------------------------------------------------------------- HTTP server

TOKEN = secrets.token_urlsafe(16)
WINDOW = None


def api(method: str, body: dict):
    if method == "state":
        return {"settings": SETTINGS, "tools": tools_status(), "tools_job": TOOLS_JOB,
                "version": VERSION, "windows": IS_WIN, "music_dir": music_dir()}
    if method == "jobs":
        with _jobs_lock:
            return {"jobs": [dict(j) for j in JOBS], "tools_job": TOOLS_JOB, "tools": tools_status()}
    if method == "install_tools":
        threading.Thread(target=install_tools, daemon=True).start()
        return {"ok": True}
    if method == "update_ytdlp":
        return {"msg": update_ytdlp()}
    if method == "resolve":
        return resolve(body.get("q", ""))
    if method == "stream":
        return {"url": stream_url(body["source"])}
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
        for k, v in (body or {}).items():
            if k in DEFAULTS:
                SETTINGS[k] = type(DEFAULTS[k])(v) if not isinstance(DEFAULTS[k], str) else str(v)
        save_settings()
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
        self._send(404, b"Not found", "text/plain")

    def _media(self, rel):
        root = os.path.realpath(music_dir())
        p = os.path.realpath(os.path.join(root, rel))
        if not p.startswith(root + os.sep) or not os.path.isfile(p):
            return self._send(404, b"Not found", "text/plain")
        size = os.path.getsize(p)
        ctype = mimetypes.guess_type(p)[0] or "audio/mpeg"
        if p.endswith(".opus"):
            ctype = "audio/ogg"
        start, end = 0, size - 1
        rng = self.headers.get("Range")
        code = 200
        if rng:
            m = re.match(r"bytes=(\d*)-(\d*)", rng)
            if m:
                if m.group(1):
                    start = int(m.group(1))
                    end = int(m.group(2)) if m.group(2) else size - 1
                else:
                    start = max(0, size - int(m.group(2)))
                end = min(end, size - 1)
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


def main():
    global WINDOW
    log(f"{APP_NAME} {VERSION} start, data={DATA_DIR}")
    port = start_server(int(os.environ.get("TONAL_PORT", "0")))
    for _ in range(MAX_PARALLEL):
        threading.Thread(target=worker, daemon=True).start()
    threading.Thread(target=auto_setup, daemon=True).start()
    url = f"http://127.0.0.1:{port}/?t={TOKEN}"
    if "--browser" not in sys.argv:
        try:
            import webview
            WINDOW = webview.create_window(APP_NAME, url, width=1240, height=800, min_size=(900, 600),
                                           background_color="#0a0a0f", text_select=False)
            webview.start(private_mode=False, storage_path=os.path.join(DATA_DIR, "web"))
            return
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
