"""Bash Battery — optimizator baterije za Windows laptop.

Stanje baterije (procenat, snaga u vatima, zdravlje, ciklusi, napon), tri moda
(Eco, Balans, Gaming), alarm punjenja, lista najvećih potrošača i rad iz trake
pored sata. Prije prve promjene sačuva originalne postavke, pa se sve može vratiti.

Modovi ne diraju tvoje planove napajanja: aplikacija napravi svoja dva plana
("Bash Eco" i "Bash Gaming") kao kopiju Balanced plana i mijenja samo njih.

Pokretanje: python app.py            (prozor preko pywebview)
            python app.py --browser  (u pregledniku, za testiranje)
            python app.py --tray     (odmah u traku, koristi se za autostart)
            python app.py --selftest (provjera Windows funkcija, za CI)
"""
from __future__ import annotations

import json
import os
import re
import secrets
import subprocess
import sys
import threading
import time
import traceback
import urllib.parse
import urllib.request
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

APP_NAME = "Bash Battery"
VERSION = "1.3"
IS_WIN = os.name == "nt"
FROZEN = getattr(sys, "frozen", False)
BASE = getattr(sys, "_MEIPASS", os.path.dirname(os.path.abspath(__file__)))
UI_DIR = os.path.join(BASE, "ui")
NO_WINDOW = 0x08000000 if IS_WIN else 0
RELEASE_API = "https://api.github.com/repos/Basaofficial/basaofficial.github.io/releases/tags/bashbattery-exe"
DOWNLOAD_PAGE = "https://basaofficial.github.io/battery/"

try:
    with open(os.path.join(BASE, "build.txt"), encoding="utf-8") as _f:
        BUILD = int(_f.read().strip() or 0)
except Exception:
    BUILD = 0

if IS_WIN:
    DATA_DIR = os.path.join(os.environ.get("LOCALAPPDATA") or os.path.expanduser("~"), "BashBattery")
else:
    DATA_DIR = os.path.join(os.path.expanduser("~"), ".bashbattery")
os.makedirs(DATA_DIR, exist_ok=True)
SETTINGS_FILE = os.path.join(DATA_DIR, "settings.json")
BACKUP_FILE = os.path.join(DATA_DIR, "backup.json")
HISTORY_FILE = os.path.join(DATA_DIR, "history.json")
LOCK_FILE = os.path.join(DATA_DIR, "instance.json")
LOG_FILE = os.path.join(DATA_DIR, "battery.log")
REPORT_HTML = os.path.join(DATA_DIR, "battery-report.html")
REPORT_XML = os.path.join(DATA_DIR, "battery-report.xml")

TOKEN = secrets.token_urlsafe(24)
WINDOW = None
TRAY = None
QUIT = threading.Event()
LOCK = threading.RLock()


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


def read_json(path, default):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return default


def write_json(path, data):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    os.replace(tmp, path)


# ---------------------------------------------------------------- postavke

DEFAULTS = {
    "mode": "",              # "" | eco | normal | gaming (zadnji izabrani mod)
    "auto": True,            # Eco sam kad izvučeš punjač, a auto_ac kad ga vratiš
    "auto_ac": "gaming",     # normal | gaming
    "alarm_full_on": True,
    "alarm_full": 80,
    "alarm_low_on": True,
    "alarm_low": 20,
    "alarm_sound": True,
    "eco_bright": 40,
    "eco_cpu": 70,
    "normal_bright": 70,
    "gaming_bright": 100,
    "tray_close": True,      # X šalje aplikaciju u traku (alarm radi i dalje)
    "autostart": False,
    "tw": {},                # prekidači optimizacija {id: True/False}, prazno = zadano
    "games": [],             # pune putanje do .exe igara (RTX + prioritet)
    "eco_apps": ["chrome.exe", "msedge.exe", "firefox.exe", "brave.exe", "opera.exe", "claude.exe",
                 "Discord.exe", "Spotify.exe", "Code.exe"],
    "eco_kill": ["steam.exe", "EpicGamesLauncher.exe", "Battle.net.exe", "EADesktop.exe", "upc.exe"],
    "gaming_kill": ["OneDrive.exe", "ms-teams.exe", "Teams.exe", "PhoneExperienceHost.exe", "Widgets.exe"],
    "eco_eff_apps": ["Discord.exe", "Spotify.exe", "OneDrive.exe", "ms-teams.exe", "Teams.exe", "WhatsApp.exe", "Telegram.exe"],
    "auto_game": True,       # Gaming sam kad se pokrene igra s liste
    "hotkeys": True,         # Ctrl+Alt+E / N / G
    "taskbar_text": True,    # trajanje baterije lijevo dole na traci
    "taskbar_x": 12,         # pomak od lijeve ivice trake (px)
    "gopt": {},              # opcije po igri {exe: {rtx, prio, auto, fso}}
    "gdone": {},             # štiklirane postavke u igri {id igre: [postavke]}
}


def load_settings(raw=None):
    s = json.loads(json.dumps(DEFAULTS))
    raw = read_json(SETTINGS_FILE, {}) if raw is None else raw
    for k, v in (raw or {}).items():
        if k not in DEFAULTS:
            continue
        d = DEFAULTS[k]
        if isinstance(d, bool):
            s[k] = bool(v)
        elif isinstance(d, int):
            try:
                s[k] = int(v)
            except (TypeError, ValueError):
                pass
        elif isinstance(d, list) and isinstance(v, list):
            s[k] = [str(x) for x in v if str(x).strip()][:200]
        elif k == "gopt" and isinstance(v, dict):
            s[k] = {str(a): {str(x): bool(y) for x, y in b.items()} for a, b in v.items() if isinstance(b, dict)}
        elif k == "gdone" and isinstance(v, dict):
            s[k] = {str(a): [str(x) for x in b][:80] for a, b in v.items() if isinstance(b, list)}
        elif isinstance(d, dict) and isinstance(v, dict):
            s[k] = {str(a): bool(b) for a, b in v.items()}
        elif isinstance(d, str):
            s[k] = str(v)
    # stara verzija je imala "balans"
    if s["mode"] == "balans":
        s["mode"] = "normal"
    if s["auto_ac"] not in ("normal", "gaming"):
        s["auto_ac"] = "normal"
    if "balans_bright" in (raw or {}):
        try:
            s["normal_bright"] = int(raw["balans_bright"])
        except (TypeError, ValueError):
            pass
    if "eco_hz" in (raw or {}) and "eco_hz" not in s["tw"]:
        s["tw"]["eco_hz"] = bool(raw["eco_hz"])
    return s


SETTINGS = load_settings()


def save_settings():
    with LOCK:
        write_json(SETTINGS_FILE, SETTINGS)


# ---------------------------------------------------------------- Windows: baterija

if IS_WIN:
    import ctypes
    import ctypes.wintypes as wt

    class SYSTEM_POWER_STATUS(ctypes.Structure):
        _fields_ = [
            ("ACLineStatus", ctypes.c_ubyte), ("BatteryFlag", ctypes.c_ubyte),
            ("BatteryLifePercent", ctypes.c_ubyte), ("SystemStatusFlag", ctypes.c_ubyte),
            ("BatteryLifeTime", wt.DWORD), ("BatteryFullLifeTime", wt.DWORD),
        ]

    class SYSTEM_BATTERY_STATE(ctypes.Structure):
        _fields_ = [
            ("AcOnLine", ctypes.c_ubyte), ("BatteryPresent", ctypes.c_ubyte),
            ("Charging", ctypes.c_ubyte), ("Discharging", ctypes.c_ubyte),
            ("Spare1", ctypes.c_ubyte * 3), ("Tag", ctypes.c_ubyte),
            ("MaxCapacity", wt.DWORD), ("RemainingCapacity", wt.DWORD),
            ("Rate", ctypes.c_long), ("EstimatedTime", wt.DWORD),
            ("DefaultAlert1", wt.DWORD), ("DefaultAlert2", wt.DWORD),
        ]

    class GUID(ctypes.Structure):
        _fields_ = [("Data1", wt.DWORD), ("Data2", wt.WORD), ("Data3", wt.WORD), ("Data4", ctypes.c_ubyte * 8)]

    class DEVMODEW(ctypes.Structure):
        _fields_ = [
            ("dmDeviceName", wt.WCHAR * 32), ("dmSpecVersion", wt.WORD), ("dmDriverVersion", wt.WORD),
            ("dmSize", wt.WORD), ("dmDriverExtra", wt.WORD), ("dmFields", wt.DWORD),
            ("dmPositionX", wt.LONG), ("dmPositionY", wt.LONG),
            ("dmDisplayOrientation", wt.DWORD), ("dmDisplayFixedOutput", wt.DWORD),
            ("dmColor", ctypes.c_short), ("dmDuplex", ctypes.c_short), ("dmYResolution", ctypes.c_short),
            ("dmTTOption", ctypes.c_short), ("dmCollate", ctypes.c_short),
            ("dmFormName", wt.WCHAR * 32), ("dmLogPixels", wt.WORD), ("dmBitsPerPel", wt.DWORD),
            ("dmPelsWidth", wt.DWORD), ("dmPelsHeight", wt.DWORD), ("dmDisplayFlags", wt.DWORD),
            ("dmDisplayFrequency", wt.DWORD), ("dmICMMethod", wt.DWORD), ("dmICMIntent", wt.DWORD),
            ("dmMediaType", wt.DWORD), ("dmDitherType", wt.DWORD), ("dmReserved1", wt.DWORD),
            ("dmReserved2", wt.DWORD), ("dmPanningWidth", wt.DWORD), ("dmPanningHeight", wt.DWORD),
        ]

    _k32 = ctypes.WinDLL("kernel32", use_last_error=True)
    _u32 = ctypes.WinDLL("user32", use_last_error=True)
    _pp = ctypes.WinDLL("powrprof", use_last_error=True)
    _k32.GetSystemPowerStatus.argtypes = [ctypes.POINTER(SYSTEM_POWER_STATUS)]
    _k32.GetSystemPowerStatus.restype = wt.BOOL
    _pp.CallNtPowerInformation.argtypes = [ctypes.c_int, ctypes.c_void_p, wt.ULONG, ctypes.c_void_p, wt.ULONG]
    _pp.CallNtPowerInformation.restype = ctypes.c_long
    _u32.EnumDisplaySettingsW.argtypes = [wt.LPCWSTR, wt.DWORD, ctypes.POINTER(DEVMODEW)]
    _u32.EnumDisplaySettingsW.restype = wt.BOOL
    _u32.ChangeDisplaySettingsW.argtypes = [ctypes.POINTER(DEVMODEW), wt.DWORD]
    _u32.ChangeDisplaySettingsW.restype = ctypes.c_long
    try:  # nedokumentovano (Windows 10 1709+): klizač "Power mode" u Postavkama
        _pp.PowerGetEffectiveOverlayScheme.argtypes = [ctypes.POINTER(GUID)]
        _pp.PowerGetEffectiveOverlayScheme.restype = wt.DWORD
        _pp.PowerSetActiveOverlayScheme.argtypes = [GUID]
        _pp.PowerSetActiveOverlayScheme.restype = wt.DWORD
        HAS_OVERLAY = True
    except AttributeError:
        HAS_OVERLAY = False

    def _guid(s: str) -> "GUID":
        g = GUID()
        ctypes.memmove(ctypes.byref(g), uuid.UUID(s).bytes_le, 16)
        return g

    def _guid_str(g) -> str:
        return str(uuid.UUID(bytes_le=bytes(g)))
else:
    HAS_OVERLAY = False


def power_now() -> dict:
    """Brzo čitanje (bez PowerShella): procenat, punjač, snaga u vatima, mWh."""
    if not IS_WIN:
        return _demo_power()
    sps = SYSTEM_POWER_STATUS()
    _k32.GetSystemPowerStatus(ctypes.byref(sps))
    sbs = SYSTEM_BATTERY_STATE()
    ok = _pp.CallNtPowerInformation(5, None, 0, ctypes.byref(sbs), ctypes.sizeof(sbs)) == 0
    pct = None if sps.BatteryLifePercent == 255 else int(sps.BatteryLifePercent)
    present = bool(sbs.BatteryPresent) if ok else not (sps.BatteryFlag & 128)
    rate = int(sbs.Rate) if ok else 0
    if rate in (-2147483648, 2147483647):  # "nepoznato"
        rate = 0
    d = {
        "present": present,
        "percent": pct,
        "plugged": sps.ACLineStatus == 1,
        "charging": bool(sbs.Charging) if ok else bool(sps.BatteryFlag & 8),
        "saver": sps.SystemStatusFlag == 1,
        "watts": round(rate / 1000.0, 1),
        "remaining_mwh": int(sbs.RemainingCapacity) if ok else None,
        "full_mwh": int(sbs.MaxCapacity) if ok else None,
        "secs": None,
    }
    if sps.BatteryLifeTime not in (0xFFFFFFFF, 0) and not d["plugged"]:
        d["secs"] = int(sps.BatteryLifeTime)
    return d


def _estimate(p: dict) -> dict:
    """Koliko još traje ili koliko do punog, iz trenutne snage."""
    rem, full, w = p.get("remaining_mwh"), p.get("full_mwh"), p.get("watts") or 0
    est = {"kind": "", "secs": None}
    if not p.get("present"):
        return est
    if p.get("charging") and w > 0.5 and rem and full and full > rem:
        est = {"kind": "full", "secs": int((full - rem) / (w * 1000) * 3600)}
    elif not p.get("plugged"):
        if w < -0.3 and rem:
            est = {"kind": "left", "secs": int(rem / (-w * 1000) * 3600)}
        elif p.get("secs"):
            est = {"kind": "left", "secs": p["secs"]}
    if est["secs"] is not None and est["secs"] > 48 * 3600:
        est["secs"] = None
    return est


def run(cmd, timeout=25):
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout,
                           creationflags=NO_WINDOW, encoding="utf-8", errors="replace")
        return r.returncode, (r.stdout or "") + (r.stderr or "")
    except Exception as e:
        return -1, str(e)


def ps(script, timeout=25):
    return run(["powershell", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", script], timeout)


INFO = {"design_mwh": None, "full_mwh": None, "cycles": None, "maker": "", "name": "", "chem": "",
        "volt": None, "temp": None, "bright": None, "updated": 0}


def battery_report() -> dict:
    """Projektovani i stvarni kapacitet + ciklusi iz `powercfg /batteryreport` (ne traži admin)."""
    if not IS_WIN:
        return {}
    code, out = run(["powercfg", "/batteryreport", "/xml", "/output", REPORT_XML], 40)
    if code != 0 or not os.path.isfile(REPORT_XML):
        log("batteryreport", code, out[:300])
        return {}
    import xml.etree.ElementTree as ET
    try:
        root = ET.parse(REPORT_XML).getroot()
    except Exception:
        return {}

    def local(t):
        return t.rsplit("}", 1)[-1]
    for el in root.iter():
        if local(el.tag) == "Battery":
            v = {local(c.tag): (c.text or "").strip() for c in el}

            def num(k):
                try:
                    n = int(v.get(k) or 0)
                    return n if n > 0 else None
                except ValueError:
                    return None
            return {"design_mwh": num("DesignCapacity"), "full_mwh": num("FullChargeCapacity"),
                    "cycles": num("CycleCount"), "maker": v.get("Manufacturer", ""),
                    "name": v.get("Id", ""), "chem": v.get("Chemistry", "")}
    return {}


WMI_SCRIPT = r"""
$ErrorActionPreference='SilentlyContinue'
$st=Get-CimInstance -Namespace root/wmi -ClassName BatteryStatus | Select-Object -First 1
$t=Get-CimInstance -Namespace root/wmi -ClassName MSAcpi_ThermalZoneTemperature | Select-Object -First 1
$b=Get-CimInstance -Namespace root/wmi -ClassName WmiMonitorBrightness | Select-Object -First 1
[pscustomobject]@{volt=$st.Voltage; temp=$t.CurrentTemperature; bright=$b.CurrentBrightness} | ConvertTo-Json -Compress
"""


def refresh_info(full=False):
    """Sporo čitanje (PowerShell/powercfg): radi se rijetko, ne svakih par sekundi."""
    if not IS_WIN:
        INFO.update(_demo_info())
        INFO["updated"] = time.time()
        return INFO
    if full or not INFO["design_mwh"]:
        rep = battery_report()
        for k, v in rep.items():
            if v:
                INFO[k] = v
    code, out = ps(WMI_SCRIPT)
    try:
        m = re.search(r"\{.*\}", out, re.S)
        d = json.loads(m.group(0)) if m else {}
    except Exception:
        d = {}
    v = d.get("volt")
    INFO["volt"] = round(v / 1000.0, 2) if isinstance(v, (int, float)) and v > 0 else None
    t = d.get("temp")
    INFO["temp"] = round(t / 10.0 - 273.15, 1) if isinstance(t, (int, float)) and t > 2000 else None
    b = d.get("bright")
    INFO["bright"] = int(b) if isinstance(b, (int, float)) else None
    INFO["updated"] = time.time()
    return INFO


# ---------------------------------------------------------------- Windows: planovi, svjetlina, ekran, registar

BALANCED = "381b4222-f694-41f0-9685-ff5bb260df2e"
ECO_PLAN = "b45ba77e-0ec0-4bb1-9a5e-0000000000e1"
GAMING_PLAN = "b45ba77e-0ec0-4bb1-9a5e-0000000000a1"
OVERLAY = {
    "eco": "961cc777-2547-4f9d-8174-7d86181b8a7a",     # Best power efficiency
    "normal": "00000000-0000-0000-0000-000000000000",  # Balanced
    "gaming": "ded574b5-45a0-4f42-8737-46345c09c238",  # Best performance
}
SUB_WIFI, WIFI_PS = "19cbb8fa-5279-450e-9fac-8a3d5fedd0c1", "12bbebe6-58d6-4636-95bb-3217ef867c1a"
SUB_USB, USB_SUSPEND = "2a737441-1930-4402-8d77-b2bebba308a3", "48e6b7a6-50f5-4782-a5d4-53bb8f07e226"
BRIGHT = "aded5e82-b909-4619-9949-f5d71dac0bcb"
GPU_KEY = r"Software\Microsoft\DirectX\UserGpuPreferences"
HAGS_KEY = r"SYSTEM\CurrentControlSet\Control\GraphicsDrivers"
REG_TRANSP = r"reg:Software\Microsoft\Windows\CurrentVersion\Themes\Personalize:EnableTransparency"
REG_GAMEMODE = r"reg:Software\Microsoft\GameBar:AutoGameModeEnabled"
REG_DVR1 = r"reg:System\GameConfigStore:GameDVR_Enabled"
REG_DVR2 = r"reg:Software\Microsoft\Windows\CurrentVersion\GameDVR:AppCaptureEnabled"
REG_BGAPPS = r"reg:Software\Microsoft\Windows\CurrentVersion\BackgroundAccessApplications:GlobalUserDisabled"

# Sve optimizacije koje korisnik pali i gasi. (id, mod, uključeno, naslov, opis, dodatno)
TWEAKS = [
    ("eco_cpu", "eco", True, "Ograniči procesor", "Procesor radi najviše do ovog procenta. Manje toplote, duže trajanje.",
     {"slider": "eco_cpu", "min": 30, "max": 100}),
    ("eco_boost", "eco", True, "Bez turbo boosta", "Procesor ne skače na najveći takt. Browser i Claude rade glatko i bez njega."),
    ("eco_epp", "eco", True, "Procesor bira štednju", "Windows daje prednost bateriji, a ne brzini."),
    ("eco_overlay", "eco", True, "Windows mod: najbolja efikasnost", "Isto kao klizač Power mode u Postavkama Windowsa."),
    ("eco_saver", "eco", True, "Windows štednja baterije uvijek", "Čim radi na bateriji: manje pozadinskog posla i sinhronizacije."),
    ("eco_hz", "eco", True, "Spusti Hz ekrana", "Npr. 144 → 60 Hz. Jedna od najvećih ušteda na gaming laptopu."),
    ("eco_bright", "eco", True, "Svjetlina", "Ekran troši najviše struje.", {"slider": "eco_bright", "min": 10, "max": 100}),
    ("eco_radio", "eco", True, "Wi-Fi, USB i PCIe štede", "Wi-Fi kartica, USB uređaji i PCIe veze štede kad miruju."),
    ("eco_sleep", "eco", True, "Brže gašenje ekrana", "Na bateriji: ekran se gasi za 2 min, spavanje za 10 min."),
    ("eco_transp", "eco", True, "Bez prozirnosti Windowsa", "Isključi providne efekte na taskbaru i menijima."),
    ("eco_bg", "eco", False, "Store aplikacije ne rade u pozadini", "Mail, Kalendar, Xbox i ostale Store aplikacije miruju dok ih ne otvoriš."),
    ("eco_gpu", "eco", True, "Aplikacije na štedljivoj grafici", "Browser, Claude i ostali s liste idu na integrisanu grafiku, a RTX spava.",
     {"list": "eco_apps", "kind": "names"}),
    ("eco_kill", "eco", True, "Zatvori launchere igrica", "Steam, Epic i slični drže RTX budnim i troše bateriju.",
     {"list": "eco_kill", "kind": "names"}),
    ("eco_eff", "eco", True, "Efficiency mode za pozadinske programe", "Programi s liste rade dalje, ali štedljivo, kao „Efficiency mode” u Task Manageru.",
     {"list": "eco_eff_apps", "kind": "names"}),
    ("eco_bt", "eco", False, "Isključi Bluetooth", "Štedi bateriju. Pazi: isključi i Bluetooth slušalice i miš."),
    ("normal_bright", "normal", False, "Postavi svjetlinu", "Ako je isključeno, ostaje svjetlina koju imaš.",
     {"slider": "normal_bright", "min": 10, "max": 100}),
    ("g_cpu", "gaming", True, "Procesor uvijek na punom taktu", "Na punjaču procesor ne spušta takt, pa nema naglih padova FPS-a."),
    ("g_boost", "gaming", True, "Turbo boost agresivno", "Procesor odmah skače na najveći takt."),
    ("g_cores", "gaming", True, "Sva jezgra budna", "Bez core parkinga: nijedno jezgro ne spava dok igraš."),
    ("g_overlay", "gaming", True, "Windows mod: najbolje performanse", "Isto kao klizač Power mode na maksimumu."),
    ("g_hz", "gaming", True, "Najviši Hz ekrana", "Ekran na najvećem osvježavanju koje podržava (npr. 144 Hz)."),
    ("g_bright", "gaming", True, "Svjetlina", "", {"slider": "gaming_bright", "min": 10, "max": 100}),
    ("g_radio", "gaming", True, "Wi-Fi, USB i PCIe bez štednje", "Manji ping i bez kašnjenja miša i tastature."),
    ("g_sleep", "gaming", True, "Bez spavanja na punjaču", "Ekran i laptop ne idu na spavanje dok je punjač priključen."),
    ("g_gamemode", "gaming", True, "Windows Game Mode", "Windows daje prednost igri, a ne pozadinskim zadacima."),
    ("g_dvr", "gaming", True, "Bez Xbox snimanja u pozadini", "Isključen Game DVR koji stalno snima zadnje sekunde igre i jede FPS."),
    ("g_gpu", "gaming", True, "Igre na RTX grafici", "Svaka igra s liste radi na jačoj (NVIDIA) grafičkoj, ne na integrisanoj.",
     {"list": "games", "kind": "paths"}),
    ("g_prio", "gaming", True, "Igre na visokom prioritetu", "Dok igra s liste radi, Windows joj daje prednost nad ostalim programima."),
    ("g_kill", "gaming", True, "Zatvori pozadinske programe", "Programi s liste se zatvore kad uključiš Gaming.",
     {"list": "gaming_kill", "kind": "names"}),
    ("g_mouse", "gaming", False, "Bez ubrzanja miša", "Isključi „Enhance pointer precision” za precizniji nišan."),
    ("g_transp", "gaming", False, "Bez prozirnosti Windowsa", "Malo manje posla za grafičku."),
]
TWEAK = {t[0]: t for t in TWEAKS}


def tw(tid: str) -> bool:
    v = SETTINGS["tw"].get(tid)
    return TWEAK[tid][2] if v is None else bool(v)


def active_scheme() -> str:
    code, out = run(["powercfg", "/getactivescheme"])
    m = re.search(r"[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}", out)
    return m.group(0).lower() if m else ""


def list_schemes() -> str:
    return run(["powercfg", "/list"])[1].lower()


def fresh_plan(guid, name):
    """Svaki put nova kopija Balanced plana, pa isključene opcije stvarno ostanu kao u Windowsu."""
    schemes = list_schemes()
    if guid in schemes:
        if active_scheme() == guid:
            run(["powercfg", "/setactive", BALANCED if BALANCED in schemes else "SCHEME_BALANCED"])
        run(["powercfg", "/delete", guid])
    code, out = run(["powercfg", "/duplicatescheme", "SCHEME_BALANCED", guid])
    if code != 0:
        code, out = run(["powercfg", "/duplicatescheme", "SCHEME_CURRENT", guid])
    if code != 0:
        return False, out.strip()
    run(["powercfg", "/changename", guid, name, "Napravio Bash Battery (bashlab)"])
    return True, ""


def plan_values(mode: str):
    """[(tweak id, opis, podgrupa, postavka, na punjaču, na bateriji)] — None znači ne diraj."""
    S = SETTINGS
    if mode == "eco":
        cpu = max(30, min(100, int(S["eco_cpu"])))
        b = int(S["eco_bright"])
        return [
            ("eco_cpu", f"Procesor najviše {cpu}%", "SUB_PROCESSOR", "PROCTHROTTLEMAX", cpu, cpu),
            ("eco_boost", "Turbo boost isključen", "SUB_PROCESSOR", "PERFBOOSTMODE", 0, 0),
            ("eco_epp", "Procesor štedi energiju", "SUB_PROCESSOR", "PERFEPP", 60, 90),
            ("eco_saver", "Windows štednja baterije uvijek na bateriji", "SUB_ENERGYSAVER", "ESBATTTHRESHOLD", 100, 100),
            ("eco_radio", "PCIe štednja", "SUB_PCIEXPRESS", "ASPM", 2, 2),
            ("eco_radio", "Wi-Fi štednja", SUB_WIFI, WIFI_PS, 1, 3),
            ("eco_radio", "USB spava kad se ne koristi", SUB_USB, USB_SUSPEND, 1, 1),
            ("eco_sleep", "Ekran se gasi za 2 min (baterija)", "SUB_VIDEO", "VIDEOIDLE", 300, 120),
            ("eco_sleep", "Spavanje za 10 min (baterija)", "SUB_SLEEP", "STANDBYIDLE", 1200, 600),
            ("eco_sleep", "Disk se gasi za 5 min", "SUB_DISK", "DISKIDLE", 600, 300),
            ("eco_bright", f"Svjetlina u planu {b}%", "SUB_VIDEO", BRIGHT, b, b),
        ]
    if mode == "gaming":
        b = int(S["gaming_bright"])
        return [
            ("g_cpu", "Procesor najmanje 100% na punjaču", "SUB_PROCESSOR", "PROCTHROTTLEMIN", 100, None),
            ("g_cpu", "Procesor do 100%", "SUB_PROCESSOR", "PROCTHROTTLEMAX", 100, 100),
            ("g_boost", "Turbo boost agresivno", "SUB_PROCESSOR", "PERFBOOSTMODE", 2, 2),
            ("g_boost", "Procesor bira brzinu", "SUB_PROCESSOR", "PERFEPP", 0, 20),
            ("g_cores", "Sva jezgra budna", "SUB_PROCESSOR", "CPMINCORES", 100, None),
            ("g_radio", "PCIe bez štednje", "SUB_PCIEXPRESS", "ASPM", 0, 0),
            ("g_radio", "Wi-Fi najveća brzina", SUB_WIFI, WIFI_PS, 0, 0),
            ("g_radio", "USB bez spavanja", SUB_USB, USB_SUSPEND, 0, 0),
            ("g_sleep", "Ekran se ne gasi na punjaču", "SUB_VIDEO", "VIDEOIDLE", 0, 600),
            ("g_sleep", "Bez spavanja na punjaču", "SUB_SLEEP", "STANDBYIDLE", 0, 1800),
            ("g_bright", f"Svjetlina u planu {b}%", "SUB_VIDEO", BRIGHT, b, b),
        ]
    return []


def get_overlay():
    if not (IS_WIN and HAS_OVERLAY):
        return None
    g = GUID()
    if _pp.PowerGetEffectiveOverlayScheme(ctypes.byref(g)) == 0:
        return _guid_str(g)
    return None


def set_overlay(guid_s):
    if not (IS_WIN and HAS_OVERLAY) or not guid_s:
        return False
    return _pp.PowerSetActiveOverlayScheme(_guid(guid_s)) == 0


def get_brightness():
    if not IS_WIN:
        return INFO.get("bright")
    code, out = ps("(Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightness -ErrorAction SilentlyContinue | Select-Object -First 1).CurrentBrightness")
    m = re.search(r"\d+", out)
    return int(m.group(0)) if code == 0 and m else None


def set_brightness(v) -> bool:
    if v is None:
        return True
    if not IS_WIN:
        INFO["bright"] = int(v)
        return True
    v = max(5, min(100, int(v)))
    code, out = ps("$m=Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightnessMethods -ErrorAction Stop | Select-Object -First 1;"
                   f"Invoke-CimMethod -InputObject $m -MethodName WmiSetBrightness -Arguments @{{Timeout=[uint32]0;Brightness=[byte]{v}}} | Out-Null; 'ok'")
    if code == 0 and "ok" in out:
        INFO["bright"] = v
        return True
    return False


DM_DISPLAYFREQUENCY = 0x400000
_DEMO_HZ = [144]


def refresh_rates():
    """(trenutna frekvencija, sve frekvencije za trenutnu rezoluciju) glavnog ekrana."""
    if not IS_WIN:
        return _DEMO_HZ[0], [60, 120, 144]
    cur = DEVMODEW()
    cur.dmSize = ctypes.sizeof(DEVMODEW)
    if not _u32.EnumDisplaySettingsW(None, 0xFFFFFFFF, ctypes.byref(cur)):  # ENUM_CURRENT_SETTINGS
        return None, []
    rates, i = set(), 0
    while i < 2000:
        dm = DEVMODEW()
        dm.dmSize = ctypes.sizeof(DEVMODEW)
        if not _u32.EnumDisplaySettingsW(None, i, ctypes.byref(dm)):
            break
        if (dm.dmPelsWidth, dm.dmPelsHeight, dm.dmBitsPerPel) == (cur.dmPelsWidth, cur.dmPelsHeight, cur.dmBitsPerPel) \
                and dm.dmDisplayFrequency > 1:
            rates.add(int(dm.dmDisplayFrequency))
        i += 1
    return int(cur.dmDisplayFrequency), sorted(rates)


def set_refresh(hz) -> bool:
    if not hz:
        return False
    if not IS_WIN:
        _DEMO_HZ[0] = int(hz)
        return True
    dm = DEVMODEW()
    dm.dmSize = ctypes.sizeof(DEVMODEW)
    if not _u32.EnumDisplaySettingsW(None, 0xFFFFFFFF, ctypes.byref(dm)):
        return False
    if dm.dmDisplayFrequency == int(hz):
        return True
    dm.dmDisplayFrequency = int(hz)
    dm.dmFields = DM_DISPLAYFREQUENCY
    return _u32.ChangeDisplaySettingsW(ctypes.byref(dm), 1) == 0  # CDS_UPDATEREGISTRY


_DEMO_REG = {}


def reg_get(path, name, hive=None):
    if not IS_WIN:
        return _DEMO_REG.get(path + ":" + name)
    import winreg
    try:
        with winreg.OpenKey(hive or winreg.HKEY_CURRENT_USER, path) as k:
            return winreg.QueryValueEx(k, name)[0]
    except OSError:
        return None


def reg_set(path, name, value) -> bool:
    if not IS_WIN:
        if value is None:
            _DEMO_REG.pop(path + ":" + name, None)
        else:
            _DEMO_REG[path + ":" + name] = value
        return True
    import winreg
    try:
        with winreg.CreateKeyEx(winreg.HKEY_CURRENT_USER, path, 0, winreg.KEY_SET_VALUE) as k:
            if value is None:
                try:
                    winreg.DeleteValue(k, name)
                except OSError:
                    pass
            elif isinstance(value, int):
                winreg.SetValueEx(k, name, 0, winreg.REG_DWORD, int(value))
            else:
                winreg.SetValueEx(k, name, 0, winreg.REG_SZ, str(value))
        return True
    except OSError:
        return False


def broadcast_setting(area="ImmersiveColorSet"):
    if IS_WIN:
        try:
            res = wt.DWORD()
            _u32.SendMessageTimeoutW(0xFFFF, 0x001A, 0, area, 0x0002, 1500, ctypes.byref(res))
        except Exception:
            pass


def get_mouse():
    if not IS_WIN:
        return _DEMO_REG.get("mouse", [6, 10, 1])
    arr = (ctypes.c_int * 3)()
    if _u32.SystemParametersInfoW(0x0003, 0, arr, 0):  # SPI_GETMOUSE
        return [arr[0], arr[1], arr[2]]
    return None


def set_mouse(v) -> bool:
    if not v:
        return False
    if not IS_WIN:
        _DEMO_REG["mouse"] = list(v)
        return True
    arr = (ctypes.c_int * 3)(*[int(x) for x in v])
    return bool(_u32.SystemParametersInfoW(0x0004, 0, arr, 0x01 | 0x02))  # SPI_SETMOUSE, ini + broadcast


def kget(key):
    """Trenutna vrijednost jedne postavke Windowsa (za backup)."""
    if key == "overlay":
        return get_overlay()
    if key == "brightness":
        return get_brightness()
    if key == "hz":
        return refresh_rates()[0]
    if key == "mouse":
        return get_mouse()
    if key.startswith("reg:"):
        path, name = key[4:].rsplit(":", 1)
        return reg_get(path, name)
    if key.startswith("gpu:"):
        return reg_get(GPU_KEY, key[4:])
    if key.startswith("fso:"):
        return reg_get(FSO_KEY, key[4:])
    if key == "bt":
        return get_bt()
    raise KeyError(key)


def kset(key, val) -> bool:
    if key == "overlay":
        return set_overlay(val)
    if key == "brightness":
        return set_brightness(val)
    if key == "hz":
        return set_refresh(val)
    if key == "mouse":
        return set_mouse(val)
    if key.startswith("reg:"):
        path, name = key[4:].rsplit(":", 1)
        ok = reg_set(path, name, val)
        if "Personalize" in path:
            broadcast_setting()
        return ok
    if key.startswith("gpu:"):
        return reg_set(GPU_KEY, key[4:], val)
    if key.startswith("fso:"):
        return reg_set(FSO_KEY, key[4:], val)
    if key == "bt":
        return set_bt(val)
    raise KeyError(key)


# ---------------------------------------------------------------- HAGS (traži admin + restart)

def get_hags():
    if not IS_WIN:
        return _DEMO_REG.get("hags")
    import winreg
    return reg_get(HAGS_KEY, "HwSchMode", winreg.HKEY_LOCAL_MACHINE)


def set_hags(on) -> dict:
    """Upis u HKLM preko UAC prozora. on=None vraća originalno stanje (briše vrijednost)."""
    if not IS_WIN:
        _DEMO_REG["hags"] = None if on is None else (2 if on else 1)
        return {"ok": True}
    if on is None:
        args = f'delete "HKLM\\{HAGS_KEY}" /v HwSchMode /f'
    else:
        args = f'add "HKLM\\{HAGS_KEY}" /v HwSchMode /t REG_DWORD /d {2 if on else 1} /f'
    sh = ctypes.WinDLL("shell32")
    sh.ShellExecuteW.restype = ctypes.c_void_p
    r = sh.ShellExecuteW(None, "runas", "reg.exe", args, None, 0)
    if (r or 0) <= 32:
        return {"error": "Windows nije dao admin dozvolu."}
    return {"ok": True, "restart": True}


# ---------------------------------------------------------------- backup i modovi

def load_backup():
    b = read_json(BACKUP_FILE, None)
    if not b:
        scheme = active_scheme() if IS_WIN else BALANCED
        if scheme in (ECO_PLAN, GAMING_PLAN):
            scheme = BALANCED
        b = {"time": time.strftime("%d.%m.%Y. %H:%M"), "scheme": scheme, "values": {}}
        write_json(BACKUP_FILE, b)
        log("backup napravljen", b)
    if "values" not in b:  # backup iz verzije 1.0
        v = {}
        for k in ("overlay", "brightness", "hz"):
            if k in b:
                v[k] = b[k]
        if "game_mode" in b:
            v[REG_GAMEMODE] = b["game_mode"]
        b["values"] = v
        write_json(BACKUP_FILE, b)
    return b


def backup_key(b, key):
    """Prije prve promjene ključa sačuva njegovu originalnu vrijednost."""
    if key not in b["values"]:
        b["values"][key] = kget(key)
        write_json(BACKUP_FILE, b)


def app_paths(names):
    """Pune putanje za imena programa (chrome.exe ...): pokrenuti + poznata mjesta instalacije."""
    want = {n.lower() for n in names}
    found = set()
    try:
        import psutil
        for p in psutil.process_iter(["name", "exe"]):
            try:
                if (p.info["name"] or "").lower() in want and p.info["exe"]:
                    found.add(p.info["exe"])
            except Exception:
                pass
    except ImportError:
        pass
    if IS_WIN:
        import glob
        env = os.environ
        cand = [
            r"{ProgramFiles}\Google\Chrome\Application\chrome.exe",
            r"{ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
            r"{LOCALAPPDATA}\Google\Chrome\Application\chrome.exe",
            r"{ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
            r"{ProgramFiles}\Microsoft\Edge\Application\msedge.exe",
            r"{ProgramFiles}\Mozilla Firefox\firefox.exe",
            r"{ProgramFiles}\BraveSoftware\Brave-Browser\Application\brave.exe",
            r"{LOCALAPPDATA}\BraveSoftware\Brave-Browser\Application\brave.exe",
            r"{LOCALAPPDATA}\Programs\Opera\opera.exe",
            r"{LOCALAPPDATA}\Programs\Opera GX\opera.exe",
            r"{LOCALAPPDATA}\AnthropicClaude\claude.exe",
            r"{LOCALAPPDATA}\AnthropicClaude\app-*\claude.exe",
            r"{LOCALAPPDATA}\Discord\app-*\Discord.exe",
            r"{APPDATA}\Spotify\Spotify.exe",
            r"{LOCALAPPDATA}\Programs\Microsoft VS Code\Code.exe",
        ]
        for c in cand:
            try:
                pat = c.format(**{k: env.get(k, "") for k in ("ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA", "APPDATA")})
            except (KeyError, IndexError):
                continue
            for f in glob.glob(pat):
                if os.path.basename(f).lower() in want:
                    found.add(f)
    elif names:
        found = {"/demo/" + n for n in names}
    return sorted(found)


def close_apps(names):
    try:
        import psutil
    except ImportError:
        return []
    want = {n.lower() for n in names if n.lower() not in PROTECTED}
    closed = set()
    for p in psutil.process_iter(["name"]):
        try:
            n = (p.info["name"] or "")
            if n.lower() in want and p.pid != os.getpid():
                p.terminate()
                closed.add(re.sub(r"\.exe$", "", n, flags=re.I))
        except Exception:
            pass
    return sorted(closed)


MODE_NAMES = {"eco": "Eco", "normal": "Normal", "gaming": "Gaming"}


def mode_targets(mode):
    """Postavke Windowsa (osim plana) koje mod mijenja: {ključ: (vrijednost, opis)}."""
    t = {}
    S = SETTINGS
    hz, rates = refresh_rates()
    if mode == "eco":
        if tw("eco_overlay") and HAS_OVERLAY:
            t["overlay"] = (OVERLAY["eco"], "Windows mod: najbolja efikasnost")
        if tw("eco_bright"):
            t["brightness"] = (int(S["eco_bright"]), f"Svjetlina {S['eco_bright']}%")
        if tw("eco_hz") and len(rates) > 1:
            lo = min([r for r in rates if r >= 59] or rates)
            t["hz"] = (lo, f"Ekran {lo} Hz")
        if tw("eco_transp"):
            t[REG_TRANSP] = (0, "Prozirnost Windowsa isključena")
        if tw("eco_bg"):
            t[REG_BGAPPS] = (1, "Store aplikacije miruju u pozadini")
        if tw("eco_bt"):
            if kget("bt") is not None:
                t["bt"] = ("Off", "Bluetooth isključen")
        if tw("eco_gpu"):
            for pth in app_paths(S["eco_apps"]):
                t["gpu:" + pth] = ("GpuPreference=1;", "Štedljiva grafika: " + os.path.basename(pth))
    elif mode == "normal":
        if tw("normal_bright"):
            t["brightness"] = (int(S["normal_bright"]), f"Svjetlina {S['normal_bright']}%")
    elif mode == "gaming":
        if tw("g_overlay") and HAS_OVERLAY:
            t["overlay"] = (OVERLAY["gaming"], "Windows mod: najbolje performanse")
        if tw("g_bright"):
            t["brightness"] = (int(S["gaming_bright"]), f"Svjetlina {S['gaming_bright']}%")
        if tw("g_hz") and len(rates) > 1:
            t["hz"] = (max(rates), f"Ekran {max(rates)} Hz")
        if tw("g_gamemode"):
            t[REG_GAMEMODE] = (1, "Windows Game Mode uključen")
        if tw("g_dvr"):
            t[REG_DVR1] = (0, "Xbox Game DVR isključen")
            t[REG_DVR2] = (0, "Snimanje u pozadini isključeno")
        if tw("g_mouse"):
            t["mouse"] = ([0, 0, 0], "Ubrzanje miša isključeno")
        if tw("g_transp"):
            t[REG_TRANSP] = (0, "Prozirnost Windowsa isključena")
        if tw("g_gpu"):
            for pth in S["games"]:
                if (os.path.isfile(pth) or not IS_WIN) and gopt(pth)["rtx"]:
                    t["gpu:" + pth] = ("GpuPreference=2;", "RTX grafika: " + os.path.basename(pth))
    return t


def apply_mode(mode: str, source: str = "user") -> dict:
    if source == "user":
        GAME["prev"] = None  # ručna promjena: ne vraćaj mod kad se igra zatvori
    if mode == "balans":
        mode = "normal"
    if mode not in MODE_NAMES:
        return {"error": "Nepoznat mod"}
    with LOCK:
        steps = []

        def step(text, ok, note=""):
            steps.append({"t": text, "ok": ok, "note": note})

        b = load_backup()
        p = STATE.get("power") or {}
        if mode == "gaming" and p.get("present") and not p.get("plugged"):
            step("Na bateriji si: Gaming brzo prazni bateriju. Najbolje radi na punjaču.", None)

        # 1) plan napajanja
        if mode == "normal":
            schemes = list_schemes() if IS_WIN else BALANCED
            plan = b.get("scheme") if b.get("scheme") and b["scheme"] in schemes else BALANCED
            code, out = run(["powercfg", "/setactive", plan]) if IS_WIN else (0, "")
            step("Tvoj originalni plan napajanja", code == 0, out.strip()[:120] if code else "")
        elif IS_WIN:
            plan = ECO_PLAN if mode == "eco" else GAMING_PLAN
            name = "Bash Eco" if mode == "eco" else "Bash Gaming"
            ok, err = fresh_plan(plan, name)
            step(f"Plan napajanja: {name}", ok, err[:120])
            if ok:
                bad, done = [], []
                for tid, text, sub, setting, ac, dc in plan_values(mode):
                    if not tw(tid):
                        continue
                    r1 = run(["powercfg", "/setacvalueindex", plan, sub, setting, str(ac)])[0] if ac is not None else 0
                    r2 = run(["powercfg", "/setdcvalueindex", plan, sub, setting, str(dc)])[0] if dc is not None else 0
                    (done if r1 == 0 and r2 == 0 else bad).append(text)
                for d in done:
                    step(d, True)
                if bad:
                    step("Laptop ne podržava: " + ", ".join(bad), False)
                code, out = run(["powercfg", "/setactive", plan])
                step("Plan uključen", code == 0, out.strip()[:120] if code else "")
        else:  # demo na Linuxu
            for tid, text, *_ in plan_values(mode):
                if tw(tid):
                    step(text, True)

        # 2) ostale postavke: šta novi mod ne koristi vraća se na original
        targets = mode_targets(mode)
        restored = 0
        for key, orig in list(b["values"].items()):
            if key in targets or key == "brightness" or key.startswith("fso:"):
                continue  # svjetlinu ne vraćamo pri promjeni moda, samo kod "Vrati kako je bilo"
            try:
                if kget(key) != orig and kset(key, orig):
                    restored += 1
            except Exception:
                log("restore", key, traceback.format_exc())
        for key, (val, label) in targets.items():
            try:
                backup_key(b, key)
                step(label, bool(kset(key, val)) if kget(key) != val else True)
            except Exception:
                step(label, False)
                log("set", key, traceback.format_exc())
        if restored:
            step(f"Vraćeno na tvoje originalne vrijednosti: {restored}", True)

        # 3) zatvaranje programa
        kill_tid, kill_list = {"eco": ("eco_kill", "eco_kill"), "gaming": ("g_kill", "gaming_kill")}.get(mode, (None, None))
        if kill_tid and tw(kill_tid):
            closed = close_apps(SETTINGS[kill_list])
            step("Zatvoreno: " + ", ".join(closed) if closed else "Nijedan program s liste nije radio", True)
        if mode == "eco" and tw("eco_eff"):
            eff = eff_apply()
            step("Efficiency mode: " + ", ".join(eff) if eff else "Efficiency mode: nijedan program s liste ne radi (uključi se kad ga pokreneš)", True)
        else:
            eff_restore()
        if mode == "gaming" and tw("g_prio"):
            n = boost_games()
            step("Visok prioritet za igre s liste" + (f" (radi: {n})" if n else ", čim ih pokreneš"), True)

        SETTINGS["mode"] = mode
        save_settings()
        STATE["applied"] = {"mode": mode, "steps": steps, "time": time.time()}
        STATE["scheme"] = active_scheme() if IS_WIN else ""
        log("mode", mode, json.dumps(steps, ensure_ascii=False))
        update_tray()
        return {"ok": True, "mode": mode, "steps": steps}


def boost_games() -> int:
    """Igrama s liste daje visok prioritet (radi dok je Gaming uključen)."""
    if not SETTINGS["games"]:
        return 0
    try:
        import psutil
    except ImportError:
        return 0
    want = {os.path.normcase(g) for g in SETTINGS["games"] if gopt(g)["prio"]}
    n = 0
    for p in psutil.process_iter(["exe"]):
        try:
            if p.info["exe"] and os.path.normcase(p.info["exe"]) in want:
                if IS_WIN and p.nice() != psutil.HIGH_PRIORITY_CLASS:
                    p.nice(psutil.HIGH_PRIORITY_CLASS)
                n += 1
        except Exception:
            pass
    return n


def restore_original(delete_plans=True) -> dict:
    with LOCK:
        b = read_json(BACKUP_FILE, None)
        if not b:
            return {"error": "Nema sačuvanih originalnih postavki. Ništa još nije mijenjano."}
        steps = []
        scheme = b.get("scheme") or BALANCED
        if IS_WIN:
            if scheme not in list_schemes():
                scheme = BALANCED
            code, out = run(["powercfg", "/setactive", scheme])
            steps.append({"t": "Originalni plan napajanja", "ok": code == 0})
        names = {"overlay": "Windows mod napajanja", "brightness": "Svjetlina", "hz": "Hz ekrana", "mouse": "Miš",
                 REG_TRANSP: "Prozirnost", REG_GAMEMODE: "Game Mode", REG_DVR1: "Xbox Game DVR", REG_DVR2: "Snimanje u pozadini",
                 REG_BGAPPS: "Store aplikacije u pozadini", "bt": "Bluetooth"}
        gpu = 0
        for key, orig in b.get("values", {}).items():
            try:
                ok = kset(key, orig) if kget(key) != orig else True
            except Exception:
                ok = False
            if key.startswith("gpu:") or key.startswith("fso:"):
                gpu += 1
                continue
            label = names.get(key, key)
            if key == "brightness" and orig is not None:
                label = f"Svjetlina {orig}%"
            elif key == "hz" and orig:
                label = f"Ekran {orig} Hz"
            steps.append({"t": label + " kao prije", "ok": bool(ok)})
        if gpu:
            steps.append({"t": f"Postavke grafike i fullscreen za {gpu} programa kao prije", "ok": True})
        eff_restore()
        if "hags" in b and get_hags() != b["hags"]:
            r = set_hags(None if b["hags"] is None else b["hags"] == 2)
            steps.append({"t": "HAGS kao prije (restart)", "ok": bool(r.get("ok"))})
        if delete_plans and IS_WIN:
            for g in (ECO_PLAN, GAMING_PLAN):
                if g in list_schemes():
                    run(["powercfg", "/delete", g])
            steps.append({"t": "Planovi Bash Eco i Bash Gaming obrisani", "ok": True})
        try:
            os.remove(BACKUP_FILE)
        except OSError:
            pass
        SETTINGS["mode"] = ""
        save_settings()
        STATE["applied"] = {"mode": "", "steps": steps, "time": time.time()}
        STATE["scheme"] = active_scheme() if IS_WIN else ""
        update_tray()
        return {"ok": True, "steps": steps}


def current_mode() -> str:
    if not IS_WIN:
        return SETTINGS["mode"]
    s = STATE.get("scheme") or ""
    if s == ECO_PLAN:
        return "eco"
    if s == GAMING_PLAN:
        return "gaming"
    if SETTINGS["mode"] == "normal" and s not in (ECO_PLAN, GAMING_PLAN):
        return "normal"
    return ""


def running_apps(n=30):
    """Pokrenuti programi izvan Windows foldera, za dodavanje u listu igara."""
    try:
        import psutil
    except ImportError:
        return []
    win = os.path.normcase(os.environ.get("SystemRoot", r"C:\Windows"))
    seen = {}
    for p in psutil.process_iter(["name", "exe", "memory_info"]):
        try:
            exe = p.info["exe"]
            if not exe or os.path.normcase(exe).startswith(win) or p.pid == os.getpid():
                continue
            if (p.info["name"] or "").lower() in PROTECTED:
                continue
            mem = p.info["memory_info"].rss if p.info["memory_info"] else 0
            if exe not in seen or seen[exe]["mem"] < mem:
                seen[exe] = {"name": p.info["name"], "exe": exe, "mem": mem}
        except Exception:
            pass
    rows = sorted(seen.values(), key=lambda r: r["mem"], reverse=True)[:n]
    for r in rows:
        r["mem"] = int(r["mem"] / 1048576)
    if not rows and not IS_WIN:
        rows = [{"name": "cs2.exe", "exe": "/demo/Steam/cs2.exe", "mem": 3100},
                {"name": "FortniteClient-Win64-Shipping.exe", "exe": "/demo/Epic/Fortnite.exe", "mem": 4200}]
    return rows


# ---------------------------------------------------------------- dodaci: admin pokretanje, Efficiency mode, Bluetooth

if IS_WIN:
    class SHELLEXECUTEINFOW(ctypes.Structure):
        _fields_ = [
            ("cbSize", wt.DWORD), ("fMask", ctypes.c_ulong), ("hwnd", wt.HWND), ("lpVerb", wt.LPCWSTR),
            ("lpFile", wt.LPCWSTR), ("lpParameters", wt.LPCWSTR), ("lpDirectory", wt.LPCWSTR), ("nShow", ctypes.c_int),
            ("hInstApp", wt.HINSTANCE), ("lpIDList", ctypes.c_void_p), ("lpClass", wt.LPCWSTR), ("hkeyClass", wt.HKEY),
            ("dwHotKey", wt.DWORD), ("hIconOrMonitor", wt.HANDLE), ("hProcess", wt.HANDLE),
        ]

    class PROCESS_POWER_THROTTLING_STATE(ctypes.Structure):
        _fields_ = [("Version", wt.ULONG), ("ControlMask", wt.ULONG), ("StateMask", wt.ULONG)]

    _sh32 = ctypes.WinDLL("shell32", use_last_error=True)
    _sh32.ShellExecuteExW.argtypes = [ctypes.POINTER(SHELLEXECUTEINFOW)]
    _sh32.ShellExecuteExW.restype = wt.BOOL
    _k32.WaitForSingleObject.argtypes = [wt.HANDLE, wt.DWORD]
    _k32.WaitForSingleObject.restype = wt.DWORD
    _k32.GetExitCodeProcess.argtypes = [wt.HANDLE, ctypes.POINTER(wt.DWORD)]
    _k32.CloseHandle.argtypes = [wt.HANDLE]
    _k32.OpenProcess.argtypes = [wt.DWORD, wt.BOOL, wt.DWORD]
    _k32.OpenProcess.restype = wt.HANDLE
    _k32.SetProcessInformation.argtypes = [wt.HANDLE, ctypes.c_int, ctypes.c_void_p, wt.DWORD]
    _k32.SetProcessInformation.restype = wt.BOOL


def run_admin(exe, params, wait_ms=60000, show=0):
    """Pokrene program kao administrator (Windows pita za dozvolu). Vraća izlazni kod ili None."""
    if not IS_WIN:
        return 0
    sei = SHELLEXECUTEINFOW()
    sei.cbSize = ctypes.sizeof(SHELLEXECUTEINFOW)
    sei.fMask = 0x40 | 0x8000  # SEE_MASK_NOCLOSEPROCESS | SEE_MASK_NO_CONSOLE
    sei.lpVerb = "runas"
    sei.lpFile = exe
    sei.lpParameters = params
    sei.nShow = show
    if not _sh32.ShellExecuteExW(ctypes.byref(sei)):
        return None  # korisnik odbio ili greška
    if not sei.hProcess:
        return 0
    _k32.WaitForSingleObject(sei.hProcess, wait_ms)
    code = wt.DWORD()
    _k32.GetExitCodeProcess(sei.hProcess, ctypes.byref(code))
    _k32.CloseHandle(sei.hProcess)
    return int(code.value)


EFF_PIDS = {}


def _throttle(pid, on) -> bool:
    if not IS_WIN:
        return True
    h = _k32.OpenProcess(0x0200 | 0x1000, False, pid)  # PROCESS_SET_INFORMATION | QUERY_LIMITED
    if not h:
        return False
    st = PROCESS_POWER_THROTTLING_STATE(1, 1 if on else 0, 1 if on else 0)  # EXECUTION_SPEED
    ok = bool(_k32.SetProcessInformation(h, 4, ctypes.byref(st), ctypes.sizeof(st)))  # ProcessPowerThrottling
    _k32.CloseHandle(h)
    try:
        import psutil
        psutil.Process(pid).nice(psutil.IDLE_PRIORITY_CLASS if on else psutil.NORMAL_PRIORITY_CLASS)
    except Exception:
        pass
    return ok


def eff_apply() -> list:
    """Efficiency mode (EcoQoS + nizak prioritet) za programe s liste, kao u Task Manageru."""
    try:
        import psutil
    except ImportError:
        return []
    want = {n.lower() for n in SETTINGS["eco_eff_apps"] if n.lower() not in PROTECTED}
    names = set()
    for p in psutil.process_iter(["name"]):
        try:
            n = p.info["name"] or ""
            if n.lower() in want and p.pid not in EFF_PIDS and p.pid != os.getpid():
                if _throttle(p.pid, True):
                    EFF_PIDS[p.pid] = n
            if n.lower() in want:
                names.add(re.sub(r"\.exe$", "", n, flags=re.I))
        except Exception:
            pass
    return sorted(names)


def eff_restore():
    for pid in list(EFF_PIDS):
        try:
            _throttle(pid, False)
        except Exception:
            pass
        EFF_PIDS.pop(pid, None)


BT_PS = r"""
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$g = ([System.WindowsRuntimeSystemExtensions].GetMethods() | ? { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
Function Await($t, $r) { $a = $g.MakeGenericMethod($r); $n = $a.Invoke($null, @($t)); $n.Wait(-1) | Out-Null; $n.Result }
[Windows.Devices.Radios.Radio,Windows.System.Devices,ContentType=WindowsRuntime] | Out-Null
[Windows.Devices.Radios.RadioAccessStatus,Windows.System.Devices,ContentType=WindowsRuntime] | Out-Null
[Windows.Devices.Radios.RadioState,Windows.System.Devices,ContentType=WindowsRuntime] | Out-Null
Await ([Windows.Devices.Radios.Radio]::RequestAccessAsync()) ([Windows.Devices.Radios.RadioAccessStatus]) | Out-Null
$radios = Await ([Windows.Devices.Radios.Radio]::GetRadiosAsync()) ([System.Collections.Generic.IReadOnlyList[Windows.Devices.Radios.Radio]])
$bt = $radios | ? { $_.Kind -eq 'Bluetooth' } | Select-Object -First 1
if (-not $bt) { 'NONE'; exit }
WANT
'STATE=' + $bt.State
"""


def get_bt():
    if not IS_WIN:
        return _DEMO_REG.get("bt", "On")
    code, out = ps(BT_PS.replace("WANT", ""), 30)
    m = re.search(r"STATE=(\w+)", out)
    return m.group(1) if m else None


def set_bt(state) -> bool:
    if state not in ("On", "Off"):
        return False
    if not IS_WIN:
        _DEMO_REG["bt"] = state
        return True
    cmd = f"Await ($bt.SetStateAsync([Windows.Devices.Radios.RadioState]::{state})) ([Windows.Devices.Radios.RadioAccessStatus]) | Out-Null"
    code, out = ps(BT_PS.replace("WANT", cmd), 30)
    m = re.search(r"STATE=(\w+)", out)
    return bool(m and m.group(1) == state)


# ---------------------------------------------------------------- RTX (nvidia-smi)

_GPU = {"ts": 0, "data": None}


def nvidia_smi():
    if not IS_WIN:
        return "demo"
    import shutil
    for c in (shutil.which("nvidia-smi"), os.path.join(os.environ.get("SystemRoot", r"C:\Windows"), "System32", "nvidia-smi.exe"),
              r"C:\Program Files\NVIDIA Corporation\NVSMI\nvidia-smi.exe"):
        if c and os.path.isfile(c):
            return c
    return None


def gpu_info(force=False):
    """RTX podaci. Na bateriji (osim u Gaming modu) se ne čita, da se grafička ne budi."""
    p = STATE.get("power") or {}
    if not force and p.get("present") and not p.get("plugged") and SETTINGS["mode"] != "gaming":
        return {"sleep": True}
    if time.time() - _GPU["ts"] < 2 and _GPU["data"]:
        return _GPU["data"]
    smi = nvidia_smi()
    if not smi:
        return {"none": True}
    if smi == "demo":
        d = {"name": "NVIDIA GeForce RTX 4050 Laptop GPU", "temp": 63, "power": 74.6, "limit": 115, "util": 96,
             "clock": 2385, "mem": 4810, "memtotal": 6141, "pstate": "P0"}
    else:
        code, out = run([smi, "--query-gpu=name,temperature.gpu,power.draw,power.limit,utilization.gpu,clocks.gr,memory.used,memory.total,pstate",
                         "--format=csv,noheader,nounits"], 8)
        if code != 0 or not out.strip():
            return {"error": "nvidia-smi ne odgovara"}
        f = [x.strip() for x in out.strip().splitlines()[0].split(",")]

        def num(x):
            try:
                return float(x)
            except ValueError:
                return None
        f += [""] * (9 - len(f))
        d = {"name": f[0], "temp": num(f[1]), "power": num(f[2]), "limit": num(f[3]), "util": num(f[4]),
             "clock": num(f[5]), "mem": num(f[6]), "memtotal": num(f[7]), "pstate": f[8]}
    _GPU.update(ts=time.time(), data=d)
    return d


# ---------------------------------------------------------------- FPS mjerenje (PresentMon)

FPS_FILE = os.path.join(DATA_DIR, "fps.json")
FPS = read_json(FPS_FILE, [])
FPS_JOB = {"status": "", "game": "", "until": 0, "msg": ""}


def presentmon_path():
    for c in (os.path.join(BASE, "PresentMon.exe"), os.path.join(os.path.dirname(os.path.abspath(__file__)), "PresentMon.exe")):
        if os.path.isfile(c):
            return c
    return None


def parse_presentmon(path):
    """Prosječni FPS i 1% low iz PresentMon CSV-a (kolona MsBetweenPresents ili FrameTime)."""
    import csv
    vals = []
    with open(path, newline="", encoding="utf-8", errors="replace") as f:
        r = csv.DictReader(f)
        col = None
        for c in (r.fieldnames or []):
            if c.strip().lower() in ("msbetweenpresents", "frametime"):
                col = c
                break
        if not col:
            return None
        for row in r:
            try:
                v = float(row[col])
                if 0 < v < 1000:
                    vals.append(v)
            except (TypeError, ValueError):
                pass
    if len(vals) < 30:
        return None
    total = sum(vals)
    s = sorted(vals)
    p99 = s[min(len(s) - 1, int(len(s) * 0.99))]
    return {"avg": round(len(vals) * 1000.0 / total, 1), "low1": round(1000.0 / p99, 1), "frames": len(vals),
            "secs": round(total / 1000.0, 1)}


def measure_fps(game_path, secs=60):
    name = os.path.basename(game_path)
    mode = current_mode() or SETTINGS["mode"] or "normal"
    FPS_JOB.update(status="run", game=name, until=time.time() + secs + 8, msg="")
    out = os.path.join(DATA_DIR, "fps-capture.csv")
    try:
        if os.path.isfile(out):
            os.remove(out)
        if IS_WIN:
            pm = presentmon_path()
            if not pm:
                raise RuntimeError("PresentMon nije u aplikaciji")
            args = (f'--process_name "{name}" --output_file "{out}" --timed {int(secs)} --terminate_after_timed '
                    f'--v1_metrics --no_console_stats --session_name BashBattery --stop_existing_session')
            code = run_admin(pm, args, wait_ms=(secs + 60) * 1000)
            if code is None:
                raise RuntimeError("Windows nije dao admin dozvolu")
        else:  # demo
            import random
            time.sleep(min(secs, 3))
            base_ms = {"gaming": 7.2, "normal": 8.6, "eco": 15.8}.get(mode, 8.6)
            with open(out, "w") as f:
                f.write("Application,MsBetweenPresents\n")
                for _ in range(4000):
                    f.write(f"{name},{base_ms * random.uniform(0.85, 1.2) + (12 if random.random() < 0.01 else 0):.3f}\n")
        res = parse_presentmon(out) if os.path.isfile(out) else None
        if not res:
            raise RuntimeError("Nema podataka. Igra mora biti otvorena i u prvom planu dok traje mjerenje.")
        entry = {"game": game_path, "name": name, "mode": mode, "time": time.strftime("%d.%m. %H:%M"),
                 "plugged": bool((STATE.get("power") or {}).get("plugged")), **res}
        FPS.append(entry)
        del FPS[:-60]
        write_json(FPS_FILE, FPS)
        FPS_JOB.update(status="done", msg=f"{re.sub(r'.exe$', '', name, flags=re.I)}: {res['avg']} FPS u prosjeku, 1% low {res['low1']}")
        try:
            if TRAY is not None:
                TRAY.notify(FPS_JOB["msg"], "Bash Battery · FPS")
        except Exception:
            pass
    except Exception as e:
        FPS_JOB.update(status="error", msg=str(e))
        log("fps", traceback.format_exc())


# ---------------------------------------------------------------- statistika po modu

STATS_FILE = os.path.join(DATA_DIR, "stats.json")
STATS = read_json(STATS_FILE, {})


def stats_add(p, dt):
    if not p.get("present") or p.get("plugged") or not p.get("watts") or p["watts"] >= 0 or dt <= 0:
        return
    m = current_mode() or "none"
    s = STATS.setdefault(m, [0.0, 0.0])
    s[0] += dt
    s[1] += -p["watts"] * dt / 3600.0


def stats_view():
    full = INFO.get("full_mwh") or (STATE.get("power") or {}).get("full_mwh")
    rows = {}
    for m, (sec, wh) in STATS.items():
        if sec <= 0:
            continue
        w = wh / (sec / 3600.0)
        rows[m] = {"minutes": int(sec / 60), "watts": round(w, 1),
                   "full_secs": int(full / 1000.0 / w * 3600) if full and w > 0.5 else None}
    return {"rows": rows, "full_wh": round(full / 1000.0, 1) if full else None}


# ---------------------------------------------------------------- auto Gaming kad se igra pokrene

GAME = {"active": False, "prev": None, "game": "", "miss": 0}


def running_game():
    if not SETTINGS["games"]:
        return None
    try:
        import psutil
    except ImportError:
        return None
    want = {os.path.basename(g).lower(): os.path.normcase(g) for g in SETTINGS["games"] if gopt(g)["auto"]}
    for p in psutil.process_iter(["name"]):
        try:
            n = (p.info["name"] or "").lower()
            if n in want:
                exe = p.exe() if IS_WIN else want[n]
                if os.path.normcase(exe) == want[n]:
                    return p.info["name"]
        except Exception:
            pass
    return None


def running_game_path(path) -> bool:
    if not path:
        return False
    if not IS_WIN:
        return True
    try:
        import psutil
    except ImportError:
        return False
    want, base = os.path.normcase(path), os.path.basename(path).lower()
    for p in psutil.process_iter(["name"]):
        try:
            if (p.info["name"] or "").lower() == base and os.path.normcase(p.exe()) == want:
                return True
        except Exception:
            pass
    return False


def notify(text):
    try:
        if TRAY is not None:
            TRAY.notify(text, "Bash Battery")
    except Exception:
        pass


def check_game():
    if not SETTINGS["auto_game"]:
        GAME["active"] = False
        return
    g = running_game()
    if g:
        GAME["miss"] = 0
        if not GAME["active"]:
            GAME.update(active=True, game=g)
            if SETTINGS["mode"] != "gaming":
                GAME["prev"] = SETTINGS["mode"] or "normal"
                log("igra pokrenuta:", g, "-> gaming")
                apply_mode("gaming", source="game")
                notify(f"{re.sub(r'.exe$', '', g, flags=re.I)} je pokrenut: Gaming uključen.")
            else:
                GAME["prev"] = None
    elif GAME["active"]:
        GAME["miss"] += 1
        if GAME["miss"] >= 2:
            prev = GAME["prev"]
            GAME.update(active=False, prev=None, game="", miss=0)
            if prev and SETTINGS["mode"] == "gaming":
                log("igra zatvorena ->", prev)
                apply_mode(prev, source="game")
                notify(f"Igra zatvorena: vraćen {MODE_NAMES.get(prev, prev)}.")


# ---------------------------------------------------------------- prečice s tastature

HOTKEY = {"tid": 0, "status": "", "thread": None}
HOTKEYS = [(1, 0x45, "eco"), (2, 0x4E, "normal"), (3, 0x47, "gaming")]  # Ctrl+Alt+E / N / G


def _hotkey_loop():
    _u32.RegisterHotKey.argtypes = [wt.HWND, ctypes.c_int, wt.UINT, wt.UINT]
    _u32.GetMessageW.argtypes = [ctypes.POINTER(wt.MSG), wt.HWND, wt.UINT, wt.UINT]
    HOTKEY["tid"] = _k32.GetCurrentThreadId()
    bad = []
    for hid, vk, mode in HOTKEYS:
        if not _u32.RegisterHotKey(None, hid, 0x0001 | 0x0002 | 0x4000, vk):  # ALT | CONTROL | NOREPEAT
            bad.append(MODE_NAMES[mode])
    HOTKEY["status"] = ("Zauzeto: " + ", ".join(bad)) if bad else "ok"
    msg = wt.MSG()
    while _u32.GetMessageW(ctypes.byref(msg), None, 0, 0) > 0:
        if msg.message == 0x0312:  # WM_HOTKEY
            for hid, vk, mode in HOTKEYS:
                if msg.wParam == hid:
                    def go(m=mode):
                        apply_mode(m)
                        notify(f"{MODE_NAMES[m]} uključen (prečica)")
                    threading.Thread(target=go, daemon=True).start()
    for hid, _, _ in HOTKEYS:
        _u32.UnregisterHotKey(None, hid)
    HOTKEY.update(tid=0, status="", thread=None)


def hotkeys_start():
    if not IS_WIN or HOTKEY["thread"]:
        return
    t = threading.Thread(target=_hotkey_loop, daemon=True)
    HOTKEY["thread"] = t
    t.start()


def hotkeys_stop():
    if IS_WIN and HOTKEY["tid"]:
        _u32.PostThreadMessageW(HOTKEY["tid"], 0x0012, 0, 0)  # WM_QUIT


# ---------------------------------------------------------------- ažuriranje jednim klikom

EXE_URL = "https://github.com/Basaofficial/basaofficial.github.io/releases/download/bashbattery-exe/BashBattery.exe"
UPD = {"status": "", "pct": 0, "msg": ""}


def self_update():
    if not FROZEN:
        UPD.update(status="error", msg="Ažuriranje radi samo u .exe verziji.")
        return
    new = os.path.join(DATA_DIR, "BashBattery-new.exe")
    try:
        UPD.update(status="download", pct=0, msg="")
        req = urllib.request.Request(EXE_URL, headers={"User-Agent": "BashBattery"})
        with urllib.request.urlopen(req, timeout=30) as r, open(new, "wb") as f:
            total = int(r.headers.get("Content-Length") or 0)
            got = 0
            while True:
                b = r.read(262144)
                if not b:
                    break
                f.write(b)
                got += len(b)
                UPD["pct"] = int(got * 100 / total) if total else 0
        with open(new, "rb") as f:
            if f.read(2) != b"MZ" or os.path.getsize(new) < 5_000_000:
                raise RuntimeError("Preuzeti fajl nije ispravan.")
        exe = sys.executable
        bat = os.path.join(DATA_DIR, "update.cmd")
        with open(bat, "w", encoding="utf-8") as f:
            f.write(f'@echo off\r\nchcp 65001 >nul\r\n:w\r\ntasklist /FI "PID eq {os.getpid()}" | find "{os.getpid()}" >nul && (timeout /t 1 /nobreak >nul & goto w)\r\n'
                    f'move /y "{new}" "{exe}" >nul\r\nstart "" "{exe}"\r\ndel "%~f0"\r\n')
        UPD.update(status="restart", pct=100)
        subprocess.Popen(["cmd", "/c", bat], creationflags=0x00000008 | 0x00000200 | NO_WINDOW, close_fds=True)
        time.sleep(0.5)
        quit_app()
    except Exception as e:
        UPD.update(status="error", msg=str(e))
        log("update", traceback.format_exc())


# ---------------------------------------------------------------- ikona u traci: boja moda + procenat

MODE_COLORS = {"eco": (34, 211, 166), "normal": (124, 92, 255), "gaming": (255, 77, 141), "": (90, 92, 110)}


def tray_image(mode, pct):
    from PIL import Image, ImageDraw, ImageFont
    S = 64
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    c = MODE_COLORS.get(mode or "", MODE_COLORS[""])
    d.rounded_rectangle((0, 0, S - 1, S - 1), 16, fill=c + (255,))
    txt = "?" if pct is None else ("F" if pct >= 100 else str(pct))
    font = None
    for fn in ("segoeuib.ttf", "arialbd.ttf", "DejaVuSans-Bold.ttf"):
        try:
            font = ImageFont.truetype(fn, 40 if len(txt) < 2 else 36)
            break
        except OSError:
            pass
    if font is None:
        font = ImageFont.load_default()
    x0, y0, x1, y1 = d.textbbox((0, 0), txt, font=font)
    d.text(((S - (x1 - x0)) / 2 - x0, (S - (y1 - y0)) / 2 - y0), txt, font=font, fill="white")
    return im


# ---------------------------------------------------------------- vrijeme korištenja aplikacija

USAGE_FILE = os.path.join(DATA_DIR, "usage.json")
USAGE = read_json(USAGE_FILE, {})
APP_NAMES = {
    "chrome": "Chrome", "msedge": "Edge", "firefox": "Firefox", "brave": "Brave", "opera": "Opera", "claude": "Claude",
    "code": "VS Code", "discord": "Discord", "spotify": "Spotify", "explorer": "File Explorer", "winword": "Word",
    "excel": "Excel", "powerpnt": "PowerPoint", "outlook": "Outlook", "teams": "Teams", "ms-teams": "Teams",
    "whatsapp": "WhatsApp", "telegram": "Telegram", "steam": "Steam", "steamwebhelper": "Steam", "cs2": "Counter-Strike 2",
    "league of legends": "League of Legends", "leagueclientux": "LoL klijent", "gta5": "GTA V", "gta5_enhanced": "GTA V",
    "valorant-win64-shipping": "Valorant", "fortniteclient-win64-shipping": "Fortnite", "vlc": "VLC", "notepad": "Notepad",
    "bashbattery": "Bash Battery", "windowsterminal": "Terminal", "photoshop": "Photoshop", "obs64": "OBS",
    "applicationframehost": "Windows aplikacija", "systemsettings": "Postavke", "lockapp": None, "searchhost": None,
    "shellexperiencehost": None, "startmenuexperiencehost": None,
}

if IS_WIN:
    class LASTINPUTINFO(ctypes.Structure):
        _fields_ = [("cbSize", wt.UINT), ("dwTime", wt.DWORD)]
    _u32.GetForegroundWindow.restype = wt.HWND
    _u32.GetWindowThreadProcessId.argtypes = [wt.HWND, ctypes.POINTER(wt.DWORD)]


def app_label(proc_name):
    k = re.sub(r"\.exe$", "", proc_name or "", flags=re.I).lower()
    if k in APP_NAMES:
        return APP_NAMES[k]
    return re.sub(r"\.exe$", "", proc_name or "?", flags=re.I)[:1].upper() + re.sub(r"\.exe$", "", proc_name or "?", flags=re.I)[1:]


def idle_secs():
    if not IS_WIN:
        return 0
    li = LASTINPUTINFO(ctypes.sizeof(LASTINPUTINFO), 0)
    if not _u32.GetLastInputInfo(ctypes.byref(li)):
        return 0
    return max(0, (_k32.GetTickCount() - li.dwTime) / 1000.0)


def foreground_app():
    if not IS_WIN:
        return "chrome.exe"
    try:
        import psutil
        h = _u32.GetForegroundWindow()
        if not h:
            return None
        pid = wt.DWORD()
        _u32.GetWindowThreadProcessId(h, ctypes.byref(pid))
        return psutil.Process(pid.value).name() if pid.value else None
    except Exception:
        return None


def usage_add(dt):
    if dt <= 0 or dt > 60 or idle_secs() > 300:
        return
    name = foreground_app()
    if not name:
        return
    label = app_label(name)
    if not label:
        return
    day = time.strftime("%Y-%m-%d")
    d = USAGE.setdefault(day, {})
    d[label] = d.get(label, 0) + dt
    if len(USAGE) > 35:
        for k in sorted(USAGE)[:-35]:
            USAGE.pop(k, None)


def usage_view(days=1):
    keys = sorted(USAGE)[-days:] if days > 1 else [time.strftime("%Y-%m-%d")]
    tot = {}
    for k in keys:
        for a, s in USAGE.get(k, {}).items():
            tot[a] = tot.get(a, 0) + s
    rows = sorted(({"app": a, "secs": int(s)} for a, s in tot.items() if s >= 60), key=lambda r: -r["secs"])
    return {"rows": rows[:12], "total": int(sum(tot.values())), "days": days}


if not IS_WIN and not USAGE:
    USAGE[time.strftime("%Y-%m-%d")] = {"Chrome": 2 * 3600 + 940, "Claude": 1 * 3600 + 1730, "Counter-Strike 2": 1 * 3600 + 610,
                                        "VS Code": 2700, "Discord": 1450, "Spotify": 900, "File Explorer": 420}


# ---------------------------------------------------------------- tekst na Windows traci (lijevo dole, bez pozadine)

if IS_WIN:
    class _POINT(ctypes.Structure):
        _fields_ = [("x", wt.LONG), ("y", wt.LONG)]

    class _SIZE(ctypes.Structure):
        _fields_ = [("cx", wt.LONG), ("cy", wt.LONG)]

    class BLENDFUNCTION(ctypes.Structure):
        _fields_ = [("BlendOp", ctypes.c_ubyte), ("BlendFlags", ctypes.c_ubyte), ("SourceConstantAlpha", ctypes.c_ubyte), ("AlphaFormat", ctypes.c_ubyte)]

    class BITMAPINFOHEADER(ctypes.Structure):
        _fields_ = [("biSize", wt.DWORD), ("biWidth", wt.LONG), ("biHeight", wt.LONG), ("biPlanes", wt.WORD), ("biBitCount", wt.WORD),
                    ("biCompression", wt.DWORD), ("biSizeImage", wt.DWORD), ("biXPelsPerMeter", wt.LONG), ("biYPelsPerMeter", wt.LONG),
                    ("biClrUsed", wt.DWORD), ("biClrImportant", wt.DWORD)]

    class MONITORINFO(ctypes.Structure):
        _fields_ = [("cbSize", wt.DWORD), ("rcMonitor", wt.RECT), ("rcWork", wt.RECT), ("dwFlags", wt.DWORD)]


def fullscreen_foreground() -> bool:
    """Igra ili video preko cijelog ekrana: tada se tekst sakrije da ne smeta."""
    if not IS_WIN:
        return False
    h = _u32.GetForegroundWindow()
    if not h:
        return False
    cls = ctypes.create_unicode_buffer(64)
    _u32.GetClassNameW(h, cls, 64)
    if cls.value in ("Progman", "WorkerW", "Shell_TrayWnd", "Shell_SecondaryTrayWnd"):
        return False
    r = wt.RECT()
    _u32.GetWindowRect(h, ctypes.byref(r))
    _u32.MonitorFromWindow.restype = wt.HMONITOR
    _u32.MonitorFromWindow.argtypes = [wt.HWND, wt.DWORD]
    mon = _u32.MonitorFromWindow(h, 2)
    mi = MONITORINFO()
    mi.cbSize = ctypes.sizeof(MONITORINFO)
    _u32.GetMonitorInfoW.argtypes = [wt.HMONITOR, ctypes.POINTER(MONITORINFO)]
    if not _u32.GetMonitorInfoW(mon, ctypes.byref(mi)):
        return False
    m = mi.rcMonitor
    return r.left <= m.left and r.top <= m.top and r.right >= m.right and r.bottom >= m.bottom


def taskbar_text():
    p = STATE.get("power") or {}
    if not p.get("present") or p.get("percent") is None:
        return None
    pct = p["percent"]
    e = p.get("est") or {}

    def short(s):
        h, m = int(s // 3600), int(round(s % 3600 / 60))
        return f"{h} h {m} min" if h else f"{m} min"
    if p.get("charging"):
        return f"{pct}%  ·  puna za {short(e['secs'])}" if e.get("kind") == "full" and e.get("secs") else f"{pct}%  ·  puni se"
    if p.get("plugged"):
        return f"{pct}%  ·  na punjaču"
    return f"{pct}%  ·  još {short(e['secs'])}" if e.get("kind") == "left" and e.get("secs") else f"{pct}%"


def render_text_image(text, height, scale, light, mode):
    from PIL import Image, ImageDraw, ImageFont
    size = max(11, int(round(13.5 * scale)))
    font = None
    for fn in ("seguisb.ttf", "segoeui.ttf", "arial.ttf", "DejaVuSans.ttf"):
        try:
            font = ImageFont.truetype(fn, size)
            break
        except OSError:
            pass
    font = font or ImageFont.load_default()
    tmp = ImageDraw.Draw(Image.new("RGBA", (1, 1)))
    x0, y0, x1, y1 = tmp.textbbox((0, 0), text, font=font)
    dot = int(round(8 * scale))
    gap = int(round(8 * scale))
    w = dot + gap + (x1 - x0) + int(4 * scale)
    im = Image.new("RGBA", (max(w, 4), max(height, 4)), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    cy = height // 2
    c = MODE_COLORS.get(mode or "", MODE_COLORS[""])
    d.ellipse((0, cy - dot // 2, dot, cy - dot // 2 + dot), fill=c + (255,))
    col = (24, 24, 28, 255) if light else (240, 240, 245, 255)
    d.text((dot + gap - x0, cy - (y1 - y0) / 2 - y0), text, font=font, fill=col)
    return im


class TaskbarText:
    def __init__(self):
        self.hwnd = None
        self.tid = 0
        self.thread = None
        self.last = None
        self.shown = False
        self.err = ""

    def start(self):
        if not IS_WIN or self.thread:
            return
        self.thread = threading.Thread(target=self._run, daemon=True)
        self.thread.start()

    def _run(self):
        try:
            self._setup()
        except Exception:
            self.err = traceback.format_exc()
            log("traka", self.err)

    def _setup(self):
        u, k = _u32, _k32
        g = ctypes.WinDLL("gdi32")
        self.g = g
        WNDPROC = ctypes.WINFUNCTYPE(ctypes.c_ssize_t, wt.HWND, wt.UINT, wt.WPARAM, wt.LPARAM)
        u.DefWindowProcW.argtypes = [wt.HWND, wt.UINT, wt.WPARAM, wt.LPARAM]
        u.DefWindowProcW.restype = ctypes.c_ssize_t

        class WNDCLASSEXW(ctypes.Structure):
            _fields_ = [("cbSize", wt.UINT), ("style", wt.UINT), ("lpfnWndProc", WNDPROC), ("cbClsExtra", ctypes.c_int),
                        ("cbWndExtra", ctypes.c_int), ("hInstance", wt.HINSTANCE), ("hIcon", wt.HICON), ("hCursor", wt.HANDLE),
                        ("hbrBackground", wt.HBRUSH), ("lpszMenuName", wt.LPCWSTR), ("lpszClassName", wt.LPCWSTR), ("hIconSm", wt.HICON)]

        def proc(h, m, w, l):
            if m == 0x0113:  # WM_TIMER
                try:
                    self.tick()
                except Exception:
                    self.err = traceback.format_exc()
                return 0
            return u.DefWindowProcW(h, m, w, l)
        self._proc = WNDPROC(proc)
        k.GetModuleHandleW.restype = wt.HMODULE
        hinst = k.GetModuleHandleW(None)
        wc = WNDCLASSEXW()
        wc.cbSize = ctypes.sizeof(WNDCLASSEXW)
        wc.lpfnWndProc = self._proc
        wc.hInstance = hinst
        wc.lpszClassName = "BashBatteryTaskbarText"
        u.RegisterClassExW(ctypes.byref(wc))
        u.CreateWindowExW.argtypes = [wt.DWORD, wt.LPCWSTR, wt.LPCWSTR, wt.DWORD, ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_int,
                                      wt.HWND, wt.HMENU, wt.HINSTANCE, wt.LPVOID]
        u.CreateWindowExW.restype = wt.HWND
        ex = 0x00080000 | 0x00000080 | 0x00000008 | 0x00000020 | 0x08000000  # LAYERED|TOOLWINDOW|TOPMOST|TRANSPARENT|NOACTIVATE
        self.hwnd = u.CreateWindowExW(ex, "BashBatteryTaskbarText", "Bash Battery traka", 0x80000000, 0, 0, 10, 10, None, None, hinst, None)
        if not self.hwnd:
            raise OSError("CreateWindowEx nije uspio")
        u.SetTimer.argtypes = [wt.HWND, ctypes.c_size_t, wt.UINT, ctypes.c_void_p]
        u.SetTimer(self.hwnd, 1, 2000, None)
        u.FindWindowW.restype = wt.HWND
        u.GetDC.restype = wt.HDC
        u.GetDC.argtypes = [wt.HWND]
        u.ReleaseDC.argtypes = [wt.HWND, wt.HDC]
        g.CreateCompatibleDC.restype = wt.HDC
        g.CreateCompatibleDC.argtypes = [wt.HDC]
        g.CreateDIBSection.restype = wt.HBITMAP
        g.CreateDIBSection.argtypes = [wt.HDC, ctypes.c_void_p, wt.UINT, ctypes.POINTER(ctypes.c_void_p), wt.HANDLE, wt.DWORD]
        g.SelectObject.restype = wt.HGDIOBJ
        g.SelectObject.argtypes = [wt.HDC, wt.HGDIOBJ]
        g.DeleteObject.argtypes = [wt.HGDIOBJ]
        g.DeleteDC.argtypes = [wt.HDC]
        u.UpdateLayeredWindow.argtypes = [wt.HWND, wt.HDC, ctypes.POINTER(_POINT), ctypes.POINTER(_SIZE), wt.HDC,
                                          ctypes.POINTER(_POINT), wt.DWORD, ctypes.POINTER(BLENDFUNCTION), wt.DWORD]
        u.SetWindowPos.argtypes = [wt.HWND, wt.HWND, ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_int, wt.UINT]
        u.ShowWindow.argtypes = [wt.HWND, ctypes.c_int]
        u.GetMessageW.argtypes = [ctypes.POINTER(wt.MSG), wt.HWND, wt.UINT, wt.UINT]
        self.tid = k.GetCurrentThreadId()
        self.tick()
        msg = wt.MSG()
        while u.GetMessageW(ctypes.byref(msg), None, 0, 0) > 0:
            u.TranslateMessage(ctypes.byref(msg))
            u.DispatchMessageW(ctypes.byref(msg))

    def hide(self):
        if self.shown and self.hwnd:
            _u32.ShowWindow(self.hwnd, 0)
            self.shown = False
            self.last = None

    def tick(self):
        if not SETTINGS["taskbar_text"] or QUIT.is_set():
            return self.hide()
        if fullscreen_foreground():
            return self.hide()
        text = taskbar_text()
        if not text:
            return self.hide()
        u = _u32
        tb = u.FindWindowW("Shell_TrayWnd", None)
        if not tb:
            return self.hide()
        r = wt.RECT()
        u.GetWindowRect(tb, ctypes.byref(r))
        try:
            u.GetDpiForWindow.argtypes = [wt.HWND]
            dpi = u.GetDpiForWindow(tb) or 96
        except AttributeError:
            dpi = 96
        scale = dpi / 96.0
        horizontal = (r.right - r.left) > (r.bottom - r.top)
        height = (r.bottom - r.top) if horizontal else int(48 * scale)
        light = reg_get(r"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize", "SystemUsesLightTheme") == 1
        mode = current_mode() or SETTINGS["mode"]
        x = r.left + int(int(SETTINGS["taskbar_x"]) * scale)
        y = r.top if horizontal else r.bottom - height
        key = (text, x, y, height, light, mode)
        if key == self.last:
            u.SetWindowPos(self.hwnd, wt.HWND(-1), 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010)  # ostani iznad trake
            return
        im = render_text_image(text, height, scale, light, mode)
        self._paint(im, x, y)
        self.last = key

    def _paint(self, im, x, y):
        from PIL import Image, ImageChops
        u, g = _u32, self.g
        r, gg, b, a = im.split()
        r, gg, b = (ImageChops.multiply(ch, a) for ch in (r, gg, b))  # premultiplied alpha
        data = Image.merge("RGBA", (b, gg, r, a)).tobytes()  # BGRA
        w, h = im.size
        screen = u.GetDC(None)
        mem = g.CreateCompatibleDC(screen)
        bmi = BITMAPINFOHEADER()
        bmi.biSize = ctypes.sizeof(BITMAPINFOHEADER)
        bmi.biWidth, bmi.biHeight, bmi.biPlanes, bmi.biBitCount = w, -h, 1, 32
        bits = ctypes.c_void_p()
        hbmp = g.CreateDIBSection(mem, ctypes.byref(bmi), 0, ctypes.byref(bits), None, 0)
        ctypes.memmove(bits, data, len(data))
        old = g.SelectObject(mem, hbmp)
        blend = BLENDFUNCTION(0, 0, 255, 1)
        u.UpdateLayeredWindow(self.hwnd, screen, ctypes.byref(_POINT(x, y)), ctypes.byref(_SIZE(w, h)), mem,
                              ctypes.byref(_POINT(0, 0)), 0, ctypes.byref(blend), 2)
        g.SelectObject(mem, old)
        g.DeleteObject(hbmp)
        g.DeleteDC(mem)
        u.ReleaseDC(None, screen)
        u.SetWindowPos(self.hwnd, wt.HWND(-1), 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010 | 0x0040)  # TOPMOST, prikaži
        self.shown = True


TASKBAR = TaskbarText()


# ---------------------------------------------------------------- profi postavke za igre

def steam_libraries():
    libs = []
    p = None
    if IS_WIN:
        p = reg_get(r"Software\Valve\Steam", "SteamPath")
    if p:
        p = p.replace("/", "\\")
        libs.append(p)
        vdf = os.path.join(p, "steamapps", "libraryfolders.vdf")
        try:
            with open(vdf, encoding="utf-8", errors="replace") as f:
                for m in re.finditer(r'"path"\s+"([^"]+)"', f.read()):
                    libs.append(m.group(1).replace("\\\\", "\\"))
        except OSError:
            pass
    return list(dict.fromkeys(libs))


FSO_KEY = r"Software\Microsoft\Windows NT\CurrentVersion\AppCompatFlags\Layers"


def find_game(prof):
    found = []
    try:
        import psutil
        want = {e.lower() for e in prof["exe"]}
        for p in psutil.process_iter(["name", "exe"]):
            try:
                if (p.info["name"] or "").lower() in want and p.info["exe"]:
                    found.append(p.info["exe"])
            except Exception:
                pass
    except ImportError:
        pass
    for lib in steam_libraries():
        for rel in prof.get("find_steam", []):
            c = os.path.join(lib, "steamapps", "common", rel)
            if os.path.isfile(c):
                found.append(c)
    if IS_WIN:
        for drv in "CDEFG":
            for rel in prof.get("find_paths", []):
                c = f"{drv}:\\{rel}"
                if os.path.isfile(c):
                    found.append(c)
    elif not found:
        found = ["/demo/" + prof["exe"][0]]
    out = []
    for f in found:
        if os.path.normcase(f) not in (os.path.normcase(x) for x in out):
            out.append(f)
    return out


def apply_pro(gid, fso=True):
    prof = next((p for p in pro_games() if p["id"] == gid), None)
    if not prof:
        return {"error": "Nepoznata igra"}
    paths = find_game(prof)
    if not paths:
        return {"error": f"{prof['name']} nije pronađen. Pokreni igru pa probaj opet, ili je dodaj ručno pod Igre."}
    steps = []
    b = load_backup()
    for pth in paths:
        if pth.lower() not in (g.lower() for g in SETTINGS["games"]):
            SETTINGS["games"].append(pth)
        steps.append({"t": f"{os.path.basename(pth)} dodan u igre (RTX grafika + visok prioritet u Gamingu)", "ok": True})
        if fso:
            key = "fso:" + pth
            backup_key(b, key)
            steps.append({"t": "Fullscreen optimizacije isključene za " + os.path.basename(pth), "ok": kset(key, "~ DISABLEDXMAXIMIZEDWINDOWEDMODE")})
    save_settings()
    if SETTINGS["mode"] == "gaming":
        apply_mode("gaming")
        steps.append({"t": "Gaming ponovo primijenjen", "ok": True})
    return {"ok": True, "steps": steps, "paths": paths}




# ---------------------------------------------------------------- baza profi postavki (online, s provjerom novih)

PRO_URL = "https://basaofficial.github.io/battery/pro-settings.json"
PRO_LOCAL = os.path.join(DATA_DIR, "pro.json")


def _bundled_pro():
    for c in (os.path.join(BASE, "pro-settings.json"),
              os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "battery", "pro-settings.json")):
        d = read_json(c, None)
        if d:
            return d
    return {"version": "0", "games": [], "general": []}


def load_pro_db():
    b, l = _bundled_pro(), read_json(PRO_LOCAL, None)
    return l if l and str(l.get("version", "")) > str(b.get("version", "")) else b


PRO_DB = load_pro_db()


def pro_games():
    return PRO_DB.get("games", [])


def pro_check():
    """Skine najnoviju bazu sa sajta i kaže šta je novo, bez da išta mijenja."""
    req = urllib.request.Request(PRO_URL + "?t=" + str(int(time.time())), headers={"User-Agent": "BashBattery"})
    with urllib.request.urlopen(req, timeout=15) as r:
        remote = json.load(r)
    if not isinstance(remote, dict) or not isinstance(remote.get("games"), list):
        raise ValueError("Neispravna baza postavki")
    cur = {g["id"]: g for g in pro_games()}
    changes = []
    for g in remote["games"]:
        old = cur.get(g.get("id"))
        if not old:
            changes.append({"id": g["id"], "name": g.get("name"), "kind": "new", "verified": g.get("verified"), "rows": len(g.get("settings", []))})
            continue
        if str(g.get("verified", "")) > str(old.get("verified", "")) or g.get("settings") != old.get("settings") or g.get("launch") != old.get("launch"):
            od = {r[0]: r[1] for r in old.get("settings", [])}
            diff = [{"set": r[0], "old": od.get(r[0]), "new": r[1]} for r in g.get("settings", []) if od.get(r[0]) != r[1]]
            if g.get("launch") != old.get("launch"):
                diff.append({"set": "Launch options", "old": old.get("launch"), "new": g.get("launch")})
            changes.append({"id": g["id"], "name": g.get("name"), "kind": "update", "verified": g.get("verified"), "diff": diff})
    PRO_CHECK["remote"] = remote
    return {"version": remote.get("version"), "local": PRO_DB.get("version"), "changes": changes,
            "newer": bool(changes) or str(remote.get("version", "")) > str(PRO_DB.get("version", ""))}


PRO_CHECK = {"remote": None}


def pro_install():
    global PRO_DB
    remote = PRO_CHECK.get("remote")
    if not remote:
        pro_check()
        remote = PRO_CHECK["remote"]
    write_json(PRO_LOCAL, remote)
    PRO_DB = remote
    return {"ok": True, "version": remote.get("version")}


def pro_request(name, note=""):
    """Zahtjev za provjeren profil igre (stiže na mail bashlaba preko FormSubmit)."""
    data = json.dumps({"_subject": f"Bash Battery: zahtjev za FPS profil — {name}", "igra": name, "poruka": note or "-",
                       "verzija": f"{VERSION} build {BUILD}", "_template": "table"}).encode("utf-8")
    req = urllib.request.Request("https://formsubmit.co/ajax/wbash.dev@gmail.com", data=data, method="POST",
                                 headers={"Content-Type": "application/json", "Accept": "application/json", "User-Agent": "BashBattery"})
    with urllib.request.urlopen(req, timeout=15) as r:
        return {"ok": 200 <= r.status < 300}


# ---------------------------------------------------------------- biblioteka igara (Steam, Epic, Riot, GOG, Ubisoft, Rockstar, ručno)

LIB_FILE = os.path.join(DATA_DIR, "library.json")
LIB = read_json(LIB_FILE, {"games": [], "scanned": 0})
SKIP_EXE = re.compile(r"(unins|uninstall|crash|report|redist|vcredist|vc_redist|dxsetup|dxwebsetup|setup|install|prereq|launcher|"
                      r"easyanticheat|beservice|battleye|update|helper|cefprocess|ue4prereq|dotnet|physx|touchup|cleanup|config)", re.I)
STEAM_SKIP = {228980, 1070560, 1391110, 1493710, 1628350, 2180100, 250820, 1826330}  # redist, runtime, Proton, SteamVR…


def _hklm(path, name):
    if not IS_WIN:
        return None
    import winreg
    for view in (winreg.KEY_WOW64_32KEY, winreg.KEY_WOW64_64KEY):
        try:
            with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, path, 0, winreg.KEY_READ | view) as k:
                return winreg.QueryValueEx(k, name)[0]
        except OSError:
            pass
    return None


def _hklm_subkeys(path):
    if not IS_WIN:
        return []
    import winreg
    out = []
    for view in (winreg.KEY_WOW64_32KEY, winreg.KEY_WOW64_64KEY):
        try:
            with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, path, 0, winreg.KEY_READ | view) as k:
                i = 0
                while True:
                    try:
                        out.append(winreg.EnumKey(k, i))
                    except OSError:
                        break
                    i += 1
        except OSError:
            pass
    return list(dict.fromkeys(out))


def guess_exe(folder, name=""):
    """Najvjerovatniji .exe igre u folderu: bez instalera i launchera, sličan imenu, najveći."""
    if not folder or not os.path.isdir(folder):
        return ""
    want = re.sub(r"[^a-z0-9]", "", name.lower())
    best, best_score = "", -1
    base_depth = folder.rstrip("\\/").count(os.sep)
    for root, dirs, files in os.walk(folder):
        if root.count(os.sep) - base_depth >= 5:
            dirs[:] = []
        dirs[:] = [d for d in dirs if not re.search(r"(redist|_commonredist|directx|support|installer|__installer|prereq)", d, re.I)]
        for f in files:
            if not f.lower().endswith(".exe") or SKIP_EXE.search(f):
                continue
            p = os.path.join(root, f)
            try:
                size = os.path.getsize(p)
            except OSError:
                continue
            stem = re.sub(r"[^a-z0-9]", "", f[:-4].lower())
            score = size / 1e6
            if want and (stem in want or want in stem):
                score += 500
            if re.search(r"shipping|win64|x64", p, re.I):
                score += 40
            if score > best_score:
                best, best_score = p, score
    return best


def scan_steam():
    out = []
    for lib in steam_libraries():
        sa = os.path.join(lib, "steamapps")
        try:
            names = os.listdir(sa)
        except OSError:
            continue
        for fn in names:
            if not (fn.startswith("appmanifest_") and fn.endswith(".acf")):
                continue
            try:
                with open(os.path.join(sa, fn), encoding="utf-8", errors="replace") as f:
                    t = f.read()
            except OSError:
                continue
            g = dict(re.findall(r'"(appid|name|installdir|SizeOnDisk)"\s+"([^"]*)"', t))
            try:
                appid = int(g.get("appid") or 0)
            except ValueError:
                continue
            nm = g.get("name") or ""
            if not appid or appid in STEAM_SKIP or re.search(r"redistributable|proton|steamworks|runtime|soundtrack|dedicated server|sdk", nm, re.I):
                continue
            d = os.path.join(sa, "common", g.get("installdir", ""))
            out.append({"id": f"steam:{appid}", "store": "Steam", "name": nm, "appid": appid, "dir": d,
                        "size": int(g.get("SizeOnDisk") or 0), "launch": f"steam://rungameid/{appid}"})
    return out


def scan_epic():
    out = []
    md = os.path.join(os.environ.get("ProgramData", r"C:\ProgramData"), "Epic", "EpicGamesLauncher", "Data", "Manifests")
    try:
        files = os.listdir(md)
    except OSError:
        return out
    for fn in files:
        if not fn.endswith(".item"):
            continue
        d = read_json(os.path.join(md, fn), {})
        if not d or d.get("bIsIncompleteInstall") or "games" not in [c.lower() for c in d.get("AppCategories", ["games"])]:
            continue
        loc = d.get("InstallLocation", "")
        exe = os.path.join(loc, d.get("LaunchExecutable", "")) if d.get("LaunchExecutable") else ""
        out.append({"id": f"epic:{d.get('AppName')}", "store": "Epic", "name": d.get("DisplayName", "?"), "dir": loc,
                    "exe": exe if os.path.isfile(exe) else "", "size": int(d.get("InstallSize") or 0),
                    "launch": f"com.epicgames.launcher://apps/{d.get('CatalogNamespace','')}%3A{d.get('CatalogItemId','')}%3A{d.get('AppName','')}?action=launch&silent=true"})
    return out


def scan_riot():
    out = []
    rcs = None
    for drv in "CDEFG":
        c = f"{drv}:\\Riot Games\\Riot Client\\RiotClientServices.exe"
        if os.path.isfile(c):
            rcs = c
            break
    for gid, name, rel, product in (("riot:lol", "League of Legends", r"Riot Games\League of Legends\Game\League of Legends.exe", "league_of_legends"),
                                    ("riot:valorant", "VALORANT", r"Riot Games\VALORANT\live\ShooterGame\Binaries\Win64\VALORANT-Win64-Shipping.exe", "valorant")):
        for drv in "CDEFG":
            exe = f"{drv}:\\{rel}"
            if os.path.isfile(exe):
                out.append({"id": gid, "store": "Riot", "name": name, "dir": os.path.dirname(exe), "exe": exe,
                            "launch": f'"{rcs}" --launch-product={product} --launch-patchline=live' if rcs else exe})
                break
    return out


def scan_registry_stores():
    out = []
    for gid in _hklm_subkeys(r"SOFTWARE\GOG.com\Games"):
        k = r"SOFTWARE\GOG.com\Games" + "\\" + gid
        exe, name, path = _hklm(k, "exe"), _hklm(k, "gameName"), _hklm(k, "path")
        if exe and os.path.isfile(exe):
            out.append({"id": f"gog:{gid}", "store": "GOG", "name": name or os.path.basename(path or exe), "dir": path or os.path.dirname(exe),
                        "exe": exe, "launch": exe})
    for uid in _hklm_subkeys(r"SOFTWARE\Ubisoft\Launcher\Installs"):
        d = _hklm(r"SOFTWARE\Ubisoft\Launcher\Installs" + "\\" + uid, "InstallDir")
        if d and os.path.isdir(d):
            nm = os.path.basename(d.rstrip("\\/"))
            out.append({"id": f"ubi:{uid}", "store": "Ubisoft", "name": nm, "dir": d, "launch": f"uplay://launch/{uid}/0"})
    for title in _hklm_subkeys(r"SOFTWARE\Rockstar Games"):
        d = _hklm(r"SOFTWARE\Rockstar Games" + "\\" + title, "InstallFolder")
        if d and os.path.isdir(d) and "launcher" not in title.lower() and "social club" not in title.lower():
            out.append({"id": f"rockstar:{title}", "store": "Rockstar", "name": title, "dir": d, "launch": ""})
    return out


def scan_library():
    found = []
    for fn in (scan_steam, scan_epic, scan_riot, scan_registry_stores):
        try:
            found += fn()
        except Exception:
            log("scan", fn.__name__, traceback.format_exc())
    if not IS_WIN and not found:
        found = [
            {"id": "steam:730", "store": "Steam", "name": "Counter-Strike 2", "appid": 730, "dir": "/demo/cs2", "exe": "C:\\Steam\\cs2.exe", "size": 38e9, "launch": "steam://rungameid/730"},
            {"id": "steam:271590", "store": "Steam", "name": "Grand Theft Auto V", "appid": 271590, "dir": "/demo/gta", "exe": "C:\\Steam\\GTA5.exe", "size": 110e9, "launch": "steam://rungameid/271590"},
            {"id": "steam:1091500", "store": "Steam", "name": "Cyberpunk 2077", "appid": 1091500, "dir": "/demo/cp", "exe": "C:\\Steam\\Cyberpunk2077.exe", "size": 70e9, "launch": "steam://rungameid/1091500"},
            {"id": "steam:1245620", "store": "Steam", "name": "ELDEN RING", "appid": 1245620, "dir": "/demo/er", "exe": "C:\\Steam\\eldenring.exe", "size": 60e9, "launch": "steam://rungameid/1245620"},
            {"id": "steam:2357570", "store": "Steam", "name": "Overwatch 2", "appid": 2357570, "dir": "/demo/ow", "exe": "C:\\Steam\\Overwatch.exe", "size": 50e9, "launch": "steam://rungameid/2357570"},
            {"id": "steam:1172470", "store": "Steam", "name": "Apex Legends", "appid": 1172470, "dir": "/demo/apex", "exe": "C:\\Steam\\r5apex.exe", "size": 75e9, "launch": "steam://rungameid/1172470"},
            {"id": "riot:lol", "store": "Riot", "name": "League of Legends", "dir": "/demo/lol", "exe": "C:\\Riot Games\\League of Legends\\Game\\League of Legends.exe", "launch": ""},
            {"id": "riot:valorant", "store": "Riot", "name": "VALORANT", "dir": "/demo/val", "exe": "C:\\Riot Games\\VALORANT\\VALORANT-Win64-Shipping.exe", "launch": ""},
            {"id": "epic:Fortnite", "store": "Epic", "name": "Fortnite", "dir": "/demo/fn", "exe": "C:\\Epic\\FortniteClient-Win64-Shipping.exe", "size": 33e9, "launch": ""},
            {"id": "epic:RocketLeague", "store": "Epic", "name": "Rocket League", "dir": "/demo/rl", "exe": "C:\\Epic\\RocketLeague.exe", "size": 25e9, "launch": ""},
        ]
    old = {g["id"]: g for g in LIB.get("games", [])}
    out = []
    for g in found:
        o = old.get(g["id"], {})
        if o.get("exe_manual"):
            g["exe"], g["exe_manual"] = o["exe"], True
        if not g.get("exe"):
            g["exe"] = o.get("exe") if o.get("exe") and os.path.isfile(o.get("exe", "")) else guess_exe(g.get("dir"), g.get("name", ""))
        for k in ("cover", "appid_guess", "pcgw"):
            if k in o and k not in g:
                g[k] = o[k]
        out.append(g)
    for g in LIB.get("games", []):  # ručno dodane igre ostaju
        if g.get("store") == "Ručno" and g["id"] not in {x["id"] for x in out}:
            out.append(g)
    out.sort(key=lambda g: g["name"].lower())
    LIB["games"], LIB["scanned"] = out, int(time.time())
    write_json(LIB_FILE, LIB)
    return out


def lib_game(gid):
    return next((g for g in LIB.get("games", []) if g["id"] == gid), None)


def lib_add_manual(exe):
    nm = re.sub(r"[-_]", " ", os.path.basename(os.path.dirname(exe)) or os.path.basename(exe)[:-4]).strip()
    g = {"id": "manual:" + os.path.normcase(exe), "store": "Ručno", "name": nm or os.path.basename(exe), "dir": os.path.dirname(exe),
         "exe": exe, "exe_manual": True, "launch": exe}
    LIB["games"] = [x for x in LIB.get("games", []) if x["id"] != g["id"]] + [g]
    write_json(LIB_FILE, LIB)
    return g


def steam_cover_local(appid):
    """Korica iz Steamove keš memorije (radi i bez interneta)."""
    for lib in steam_libraries()[:1]:
        lc = os.path.join(lib, "appcache", "librarycache")
        for c in (os.path.join(lc, f"{appid}_library_600x900.jpg"), os.path.join(lc, str(appid), "library_600x900.jpg")):
            if os.path.isfile(c):
                return c
        d = os.path.join(lc, str(appid))
        if os.path.isdir(d):
            for root, _, files in os.walk(d):
                for f in files:
                    if f.startswith("library_600x900") and f.endswith((".jpg", ".png")):
                        return os.path.join(root, f)
    return None


def steam_search_appid(name):
    """Za igre koje nisu sa Steama: nađi Steam appid po imenu (za koricu i PCGamingWiki)."""
    q = urllib.parse.quote(name)
    req = urllib.request.Request(f"https://store.steampowered.com/api/storesearch/?term={q}&l=english&cc=US", headers={"User-Agent": "BashBattery"})
    with urllib.request.urlopen(req, timeout=10) as r:
        items = json.load(r).get("items", [])
    norm = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())
    for it in items:
        if norm(it.get("name", "")) == norm(name):
            return it.get("id")
    return items[0]["id"] if items else None


def cover_url(g):
    appid = g.get("appid") or g.get("appid_guess")
    if g.get("appid") and IS_WIN:
        local = steam_cover_local(g["appid"])
        if local:
            return "/img?p=" + urllib.parse.quote(local) + "&t=" + TOKEN
    if appid:
        return f"https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/{appid}/library_600x900.jpg"
    return ""


def lib_covers():
    """Pozadinski: za igre bez Steam appid-a potraži appid po imenu (samo jednom)."""
    changed = False
    for g in LIB.get("games", []):
        if g.get("appid") or "appid_guess" in g:
            continue
        try:
            g["appid_guess"] = steam_search_appid(g["name"])
        except Exception:
            g["appid_guess"] = None
        if not g["appid_guess"]:
            try:
                pcgw_lookup(g)  # PCGamingWiki zna Steam ID i za igre s drugih prodavnica
            except Exception:
                pass
        changed = True
        time.sleep(0.3)
    if changed:
        write_json(LIB_FILE, LIB)


# ---------------------------------------------------------------- PCGamingWiki: šta igra podržava i gdje čuva postavke

PCGW_API = "https://www.pcgamingwiki.com/w/api.php"


def _get(url, timeout=15):
    req = urllib.request.Request(url, headers={"User-Agent": "BashBattery/1.3 (bashlab; basaofficial.github.io)"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.geturl(), r.read().decode("utf-8", "replace")


def pcgw_title(g):
    appid = g.get("appid") or g.get("appid_guess")
    if appid:
        try:
            final, _ = _get(f"https://www.pcgamingwiki.com/api/appid.php?appid={appid}")
            m = re.search(r"/wiki/([^?#]+)", final)
            if m:
                return urllib.parse.unquote(m.group(1))
        except Exception:
            pass
    _, body = _get(f"{PCGW_API}?action=opensearch&format=json&limit=1&search=" + urllib.parse.quote(g["name"]))
    res = json.loads(body)
    return res[1][0] if len(res) > 1 and res[1] else None


def pcgw_parse(wikitext):
    feats = {}
    m = re.search(r"\{\{Video\s*\|(.*?)\n\}\}", wikitext, re.S)
    if m:
        for k, v in re.findall(r"\|\s*([a-z0-9 ]+?)\s*=\s*([^\n|]*)", m.group(1), re.I):
            feats[k.strip().lower()] = v.strip()
    low = wikitext.lower()
    yes = lambda v: str(v).strip().lower() in ("true", "limited", "hackable")
    fg_keys = [k for k in feats if "frame gen" in k or k in ("framegen", "frame generation")]
    tech = {
        "dlss": bool(re.search(r"\bdlss\b", low)), "fsr": bool(re.search(r"\bfsr\b|fidelityfx super resolution", low)),
        "xess": "xess" in low, "reflex": bool(re.search(r"nvidia reflex|\breflex\b", low)),
        "framegen": any(yes(feats[k]) for k in fg_keys) if fg_keys else bool(re.search(r"dlss frame generation|dlss 3|fsr 3|frame generation\s*=\s*true", low)),
        "raytracing": feats.get("ray tracing", "").lower() in ("true", "limited") or "ray tracing" in feats.get("ray tracing notes", "").lower(),
        "hfr": feats.get("120 fps", "").lower() in ("true", "limited"), "vsync": feats.get("vsync", "").lower() != "false",
        "borderless": feats.get("borderless windowed", "").lower() in ("true", "limited"),
        "upscaling": feats.get("upscaling", "").lower() in ("true", "limited"),
    }
    cfg = []
    for block in re.findall(r"\{\{Game data/config\|Windows\|(.*?)\}\}\s*\n", wikitext, re.S | re.I):
        for part in re.split(r"\|(?![^{]*\}\})", block):
            part = part.strip()
            if part and "{{p|hk" not in part.lower():
                cfg.append(part)
    m = re.search(r"\|\s*steam appid\s*=\s*(\d+)", wikitext, re.I)
    return {"features": feats, "tech": tech, "cfg": cfg, "steam_appid": int(m.group(1)) if m else None}


def pcgw_lookup(g, force=False):
    if g.get("pcgw") and not force and time.time() - g["pcgw"].get("ts", 0) < 14 * 86400:
        return g["pcgw"]
    title = pcgw_title(g)
    if not title:
        g["pcgw"] = {"title": None, "ts": time.time()}
    else:
        _, body = _get(f"{PCGW_API}?action=parse&format=json&prop=wikitext&redirects=1&page=" + urllib.parse.quote(title))
        wt_ = json.loads(body).get("parse", {}).get("wikitext", {}).get("*", "")
        g["pcgw"] = {"title": title, "url": "https://www.pcgamingwiki.com/wiki/" + urllib.parse.quote(title.replace(" ", "_")),
                     "ts": time.time(), **pcgw_parse(wt_)}
        if not g.get("appid") and not g.get("appid_guess") and g["pcgw"].get("steam_appid"):
            g["appid_guess"] = g["pcgw"]["steam_appid"]
    write_json(LIB_FILE, LIB)
    return g["pcgw"]


def expand_path(p, g):
    """PCGamingWiki / baza putanje -> stvarne putanje na disku (s *)."""
    home = os.path.expanduser("~")
    steam = (steam_libraries() or [""])[0]
    rep = {
        "game": g.get("dir", ""), "steam": steam, "uid": "*", "userprofile": home,
        "userprofile\\documents": os.path.join(home, "Documents"), "documents": os.path.join(home, "Documents"),
        "userprofile\\appdata\\locallow": os.path.join(home, "AppData", "LocalLow"),
        "localappdata": os.environ.get("LOCALAPPDATA", os.path.join(home, "AppData", "Local")),
        "appdata": os.environ.get("APPDATA", os.path.join(home, "AppData", "Roaming")),
        "programdata": os.environ.get("ProgramData", r"C:\ProgramData"), "public": os.environ.get("PUBLIC", r"C:\Users\Public"),
        "username": os.path.basename(home), "exedir": os.path.dirname(g.get("exe", "")),
    }
    s = re.sub(r"<ref[^>]*>.*?</ref>|<ref[^>]*/>|<[^>]+>", "", p, flags=re.S)
    s = re.sub(r"\{\{p\|([^}]+)\}\}", lambda m: rep.get(m.group(1).strip().lower(), "*"), s, flags=re.I)
    s = re.sub(r"\{([a-z\\]+)\}", lambda m: rep.get(m.group(1).lower(), m.group(0)), s)
    s = re.sub(r"\{\{[^}]*\}\}", "*", s)
    s = re.sub(r"<[^>]*>", "*", s).strip().rstrip("\\/")
    return os.path.normpath(s) if s else ""


def game_profile(g):
    """Provjeren profil iz baze ako postoji, inače univerzalni profil prilagođen igri (PCGamingWiki)."""
    exe = os.path.basename(g.get("exe", "")).lower()
    appid = g.get("appid") or g.get("appid_guess")
    for p in pro_games():
        if (appid and appid in p.get("appid", [])) or exe in [e.lower() for e in p.get("exe", [])] or p.get("name", "").lower() == g["name"].lower():
            return {"kind": "verified", **{k: v for k, v in p.items() if k not in ("find_steam", "find_paths")}}
    pw = g.get("pcgw") or {}
    t = pw.get("tech") or {}
    rows = [
        ["Display Mode", "Fullscreen" + (" (ili Borderless ako alt-tabaš)" if t.get("borderless") else ""), "Najmanji input lag."],
        ["V-Sync", "Off", "Dodaje kašnjenje. Uključi samo ako smeta kidanje slike."],
        ["Frame rate limit", "Hz ekrana ili Unlimited" if t.get("hfr", True) else "Najviše što igra dozvoljava", ""],
    ]
    if t.get("dlss"):
        rows.append(["Upscaling", "NVIDIA DLSS · Quality", "Na RTX 4050 najbolji odnos FPS-a i slike."])
    elif t.get("fsr") or t.get("xess"):
        rows.append(["Upscaling", ("AMD FSR" if t.get("fsr") else "Intel XeSS") + " · Quality", "Više FPS-a uz malo mekšu sliku."])
    if t.get("reflex"):
        rows.append(["NVIDIA Reflex", "On + Boost", "Manji input lag."])
    if t.get("framegen"):
        rows.append(["Frame Generation", "On u singleplayeru, Off u kompetitivnim", "Duplo više FPS-a, ali malo više kašnjenja."])
    rows += [
        ["Ray Tracing", "Off", "Najveći gubitak FPS-a na laptopu."] if t.get("raytracing") else None,
        ["Shadows", "Medium ili Low", "Sjene su skoro uvijek najskuplje."],
        ["Ambient Occlusion", "Low ili Off", ""],
        ["Volumetric / Fog / Clouds", "Low", ""],
        ["Motion Blur / Depth of Field / Film Grain", "Off", "Čišća slika i par FPS-a više."],
        ["Texture Quality", "High", "RTX 4050 ima 6 GB VRAM-a. Ako trza, spusti na Medium."],
        ["Anti-Aliasing", "Uz DLSS/FSR nije potreban" if (t.get("dlss") or t.get("fsr")) else "TAA ili FXAA", ""],
        ["Anisotropic Filtering", "8x ili 16x", "Skoro ne košta FPS."],
    ]
    rows = [r for r in rows if r]
    return {"kind": "generic", "id": g["id"], "name": g["name"], "intro": PRO_DB.get("generic", {}).get("intro", ""),
            "settings": rows, "tips": [], "launch": None, "cfg": pw.get("cfg", []), "pcgw": pw.get("url"),
            "verified": None, "sources": [pw["url"]] if pw.get("url") else []}


# ---------------------------------------------------------------- backup postavki igre

GBACK_DIR = os.path.join(os.path.expanduser("~"), "Documents", "Bash Battery", "Backup igara")


def game_cfg_paths(g):
    import glob
    prof = game_profile(g)
    out = []
    for raw in prof.get("cfg") or []:
        pth = expand_path(raw, g)
        if not pth:
            continue
        for m in glob.glob(pth):
            if os.path.exists(m) and m not in out:
                out.append(m)
    return out


def _safe(name):
    return re.sub(r'[\\/:*?"<>|]+', " ", name).strip() or "igra"


def game_backup(g, label=""):
    import shutil
    paths = game_cfg_paths(g)
    if not paths:
        return {"error": "Ne znam gdje ova igra čuva postavke (nema podataka u bazi ni na PCGamingWiki)."}
    stamp = time.strftime("%Y-%m-%d %H-%M-%S")
    dest = os.path.join(GBACK_DIR, _safe(g["name"]), stamp)
    os.makedirs(dest, exist_ok=True)
    manifest, total = [], 0
    for i, src in enumerate(paths):
        tgt = os.path.join(dest, f"{i}_" + os.path.basename(src.rstrip("\\/")))
        try:
            if os.path.isdir(src):
                size = sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(src) for f in fs)
                if total + size > 300 * 1048576:
                    continue
                shutil.copytree(src, tgt)
            else:
                size = os.path.getsize(src)
                shutil.copy2(src, tgt)
            total += size
            manifest.append({"src": src, "copy": os.path.basename(tgt), "dir": os.path.isdir(src)})
        except Exception:
            log("backup igre", src, traceback.format_exc())
    write_json(os.path.join(dest, "bashbattery.json"), {"game": g["name"], "id": g["id"], "time": stamp, "label": label, "files": manifest})
    return {"ok": True, "path": dest, "files": len(manifest), "size": total}


def game_backups(g):
    d = os.path.join(GBACK_DIR, _safe(g["name"]))
    out = []
    try:
        for n in sorted(os.listdir(d), reverse=True):
            m = read_json(os.path.join(d, n, "bashbattery.json"), None)
            if m:
                out.append({"name": n, "time": m.get("time"), "label": m.get("label", ""), "files": len(m.get("files", []))})
    except OSError:
        pass
    return out


def game_restore(g, name):
    import shutil
    src_dir = os.path.join(GBACK_DIR, _safe(g["name"]), name)
    m = read_json(os.path.join(src_dir, "bashbattery.json"), None)
    if not m:
        return {"error": "Backup nije pronađen."}
    game_backup(g, label="Automatski prije vraćanja")
    n = 0
    for f in m.get("files", []):
        c = os.path.join(src_dir, f["copy"])
        try:
            if f.get("dir"):
                if os.path.isdir(f["src"]):
                    shutil.rmtree(f["src"])
                shutil.copytree(c, f["src"])
            else:
                os.makedirs(os.path.dirname(f["src"]), exist_ok=True)
                shutil.copy2(c, f["src"])
            n += 1
        except Exception:
            log("restore igre", f, traceback.format_exc())
    return {"ok": True, "files": n}


# ---------------------------------------------------------------- opcije po igri (prekidači)

GOPT_DEF = {"list": True, "rtx": True, "prio": True, "auto": True, "fso": False}


def gopt(path):
    o = dict(GOPT_DEF)
    o.update(SETTINGS["gopt"].get(os.path.normcase(path), {}))
    o["list"] = any(os.path.normcase(x) == os.path.normcase(path) for x in SETTINGS["games"])
    return o


def gopt_set(g, key, val):
    exe = g.get("exe")
    if not exe:
        return {"error": "Ova igra nema .exe. Izaberi ga ručno."}
    k = os.path.normcase(exe)
    if key == "list":
        if val and not gopt(exe)["list"]:
            SETTINGS["games"].append(exe)
        if not val:
            SETTINGS["games"] = [x for x in SETTINGS["games"] if os.path.normcase(x) != k]
    elif key == "fso":
        b = load_backup()
        backup_key(b, "fso:" + exe)
        kset("fso:" + exe, "~ DISABLEDXMAXIMIZEDWINDOWEDMODE" if val else b["values"].get("fso:" + exe))
        SETTINGS["gopt"].setdefault(k, {})["fso"] = bool(val)
    elif key in GOPT_DEF:
        SETTINGS["gopt"].setdefault(k, {})[key] = bool(val)
    save_settings()
    return {"ok": True, "opt": gopt(exe)}


def launch_game(g):
    cmd = g.get("launch") or g.get("exe")
    if not cmd:
        return {"error": "Ne znam kako pokrenuti ovu igru."}
    exe = g.get("exe")
    if exe and gopt(exe)["list"] and gopt(exe)["auto"] and SETTINGS["mode"] != "gaming":
        GAME.update(active=True, game=os.path.basename(exe), prev=SETTINGS["mode"] or "normal", miss=-6)
        apply_mode("gaming", source="game")
    if IS_WIN:
        if cmd.startswith('"'):
            subprocess.Popen(cmd, creationflags=NO_WINDOW)
        else:
            os.startfile(cmd)
    return {"ok": True}


# ---------------------------------------------------------------- potrošači

PROTECTED = {
    "system", "system idle process", "idle", "registry", "smss.exe", "csrss.exe", "wininit.exe", "winlogon.exe",
    "services.exe", "lsass.exe", "svchost.exe", "dwm.exe", "explorer.exe", "fontdrvhost.exe", "memory compression",
    "msmpeng.exe", "audiodg.exe", "sihost.exe", "ctfmon.exe", "searchhost.exe", "startmenuexperiencehost.exe",
    "runtimebroker.exe", "taskhostw.exe", "secure system", "lsaiso.exe", "conhost.exe", "spoolsv.exe",
    "wudfhost.exe", "dllhost.exe", "shellexperiencehost.exe", "textinputhost.exe", "securityhealthservice.exe",
    "nissrv.exe", "smartscreen.exe", "powershell.exe", "msedgewebview2.exe",
}
_proc_lock = threading.Lock()


def top_processes(n=12):
    try:
        import psutil
    except ImportError:
        return _demo_procs() if not IS_WIN else []
    me = os.getpid()
    cpus = psutil.cpu_count() or 1
    groups = {}
    with _proc_lock:
        for p in psutil.process_iter(["name", "memory_info"]):
            try:
                if p.pid in (0, 4, me):
                    continue
                name = p.info["name"] or "?"
                cpu = p.cpu_percent(None) / cpus  # od prošlog poziva
                mem = (p.info["memory_info"].rss if p.info["memory_info"] else 0) / 1048576
            except Exception:
                continue
            g = groups.setdefault(name.lower(), {"name": name, "cpu": 0.0, "mem": 0.0, "count": 0})
            g["cpu"] += cpu
            g["mem"] += mem
            g["count"] += 1
    rows = []
    for k, g in groups.items():
        if k in ("bashbattery.exe",):
            continue
        g["cpu"] = round(g["cpu"], 1)
        g["mem"] = int(g["mem"])
        g["protected"] = k in PROTECTED
        g["label"] = re.sub(r"\.exe$", "", g["name"], flags=re.I)
        rows.append(g)
    rows.sort(key=lambda r: (r["cpu"], r["mem"] / 1000), reverse=True)
    if not IS_WIN and not rows:
        return _demo_procs()
    return rows[:n]


def kill_process(name: str) -> dict:
    key = (name or "").lower()
    if not key or key in PROTECTED:
        return {"error": "Ovaj proces je dio Windowsa i ne smije se gasiti."}
    try:
        import psutil
    except ImportError:
        return {"ok": True, "killed": 0}
    killed = 0
    for p in psutil.process_iter(["name"]):
        try:
            if (p.info["name"] or "").lower() == key and p.pid != os.getpid():
                p.terminate()
                killed += 1
        except Exception:
            pass
    if not killed:
        return {"error": "Proces više ne radi ili nema dozvolu za gašenje."}
    return {"ok": True, "killed": killed}


# ---------------------------------------------------------------- stanje, historija, alarm

STATE = {"power": {}, "scheme": "", "applied": None, "alarm": None, "visible": True, "ts": 0}
HISTORY = read_json(HISTORY_FILE, [])
_alarm_flags = {"full": False, "low": False}


def add_history(p):
    if p.get("percent") is None:
        return
    HISTORY.append([int(time.time()), p["percent"], 1 if p.get("plugged") else 0, p.get("watts") or 0])
    cutoff = time.time() - 26 * 3600
    while HISTORY and HISTORY[0][0] < cutoff:
        HISTORY.pop(0)


def fire_alarm(kind, text):
    STATE["alarm"] = {"kind": kind, "text": text, "ts": time.time()}
    log("alarm", kind, text)
    title = "Bash Battery"
    try:
        if TRAY is not None:
            TRAY.notify(text, title)
    except Exception:
        pass
    if SETTINGS["alarm_sound"] and IS_WIN:
        def beep():
            import winsound
            for _ in range(3):
                try:
                    winsound.PlaySound("SystemExclamation", winsound.SND_ALIAS)
                except Exception:
                    winsound.MessageBeep()
                time.sleep(0.6)
        threading.Thread(target=beep, daemon=True).start()


def check_alarms(p, prev):
    pct = p.get("percent")
    if pct is None or not p.get("present"):
        return
    plugged = p.get("plugged")
    if not plugged:
        _alarm_flags["full"] = False
    else:
        _alarm_flags["low"] = False
    if SETTINGS["alarm_full_on"] and plugged and pct >= int(SETTINGS["alarm_full"]) and not _alarm_flags["full"]:
        _alarm_flags["full"] = True
        fire_alarm("full", f"Baterija je na {pct}%. Izvuci punjač da čuvaš bateriju.")
    if SETTINGS["alarm_low_on"] and not plugged and pct <= int(SETTINGS["alarm_low"]) and not _alarm_flags["low"]:
        _alarm_flags["low"] = True
        fire_alarm("low", f"Baterija je na {pct}%. Priključi punjač.")


def auto_mode(p, prev):
    if not SETTINGS["auto"] or not prev or not p.get("present"):
        return
    if prev.get("plugged") and not p.get("plugged"):
        log("auto: punjač izvučen -> eco")
        threading.Thread(target=apply_mode, args=("eco", "auto"), daemon=True).start()
    elif not prev.get("plugged") and p.get("plugged"):
        target = SETTINGS["auto_ac"] if SETTINGS["auto_ac"] in ("normal", "gaming") else "normal"
        log("auto: punjač priključen ->", target)
        threading.Thread(target=apply_mode, args=(target, "auto"), daemon=True).start()


def monitor():
    """Pozadinska petlja. Kad je prozor skriven, čita rjeđe da sama ne troši bateriju."""
    prev = None
    last_hist = last_save = last_info = last_scheme = last_prio = last_game = 0
    last_t = time.time()
    while not QUIT.is_set():
        try:
            p = power_now()
            p["est"] = _estimate(p)
            STATE["power"] = p
            STATE["ts"] = time.time()
            now = time.time()
            if now - last_scheme > (10 if STATE["visible"] else 60):
                STATE["scheme"] = active_scheme() if IS_WIN else ""
                last_scheme = now
            check_alarms(p, prev)
            auto_mode(p, prev)
            dt = min(now - last_t, 60)
            last_t = now
            stats_add(p, dt)
            usage_add(dt)
            if SETTINGS["mode"] == "gaming" and tw("g_prio") and now - last_prio >= 5:
                boost_games()
                last_prio = now
            if SETTINGS["mode"] == "eco" and tw("eco_eff") and now - last_prio >= 5:
                eff_apply()
                last_prio = now
            if now - last_game >= 5:
                check_game()
                last_game = now
            if now - last_hist >= 60:
                add_history(p)
                last_hist = now
            if now - last_save >= 600:
                write_json(HISTORY_FILE, HISTORY)
                write_json(STATS_FILE, STATS)
                write_json(USAGE_FILE, USAGE)
                last_save = now
            if STATE["visible"] and now - last_info > 120:
                refresh_info()
                last_info = now
            prev = p
        except Exception:
            log("monitor", traceback.format_exc())
        QUIT.wait(3 if STATE["visible"] else 10)


# ---------------------------------------------------------------- autostart

RUN_KEY = r"Software\Microsoft\Windows\CurrentVersion\Run"


def set_autostart(on: bool) -> bool:
    if not IS_WIN:
        return True
    import winreg
    try:
        with winreg.CreateKeyEx(winreg.HKEY_CURRENT_USER, RUN_KEY, 0, winreg.KEY_SET_VALUE) as k:
            if on:
                exe = sys.executable if FROZEN else f'"{sys.executable}" "{os.path.abspath(__file__)}"'
                cmd = f'"{exe}" --tray' if FROZEN else f"{exe} --tray"
                winreg.SetValueEx(k, "BashBattery", 0, winreg.REG_SZ, cmd)
            else:
                try:
                    winreg.DeleteValue(k, "BashBattery")
                except OSError:
                    pass
        return True
    except OSError:
        return False


# ---------------------------------------------------------------- tray

def _icon_image():
    from PIL import Image, ImageDraw
    ico = os.path.join(BASE, "icon.ico")
    if os.path.isfile(ico):
        try:
            return Image.open(ico).convert("RGBA").resize((64, 64))
        except Exception:
            pass
    im = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((4, 4, 60, 60), 14, fill=(34, 211, 166, 255))
    d.rounded_rectangle((14, 22, 46, 42), 5, outline="white", width=4)
    d.rectangle((48, 28, 51, 36), fill="white")
    return im


def show_window():
    STATE["visible"] = True
    if WINDOW is not None:
        try:
            WINDOW.show()
            WINDOW.restore()
        except Exception:
            pass


def quit_app():
    QUIT.set()
    for f, d in ((HISTORY_FILE, HISTORY), (STATS_FILE, STATS), (USAGE_FILE, USAGE)):
        try:
            write_json(f, d)
        except Exception:
            pass
    try:
        eff_restore()
    except Exception:
        pass
    try:
        if TRAY is not None:
            TRAY.stop()
    except Exception:
        pass
    os._exit(0)


def update_tray():
    if TRAY is None:
        return
    try:
        p = STATE.get("power") or {}
        m = MODE_NAMES.get(current_mode() or SETTINGS["mode"], "—")
        pct = p.get("percent")
        TRAY.title = f"Bash Battery · {pct if pct is not None else '?'}% · {m}"
        key = (current_mode() or SETTINGS["mode"], pct)
        if getattr(update_tray, "last", None) != key:
            TRAY.icon = tray_image(*key)
            update_tray.last = key
        TRAY.update_menu()
    except Exception:
        pass


def start_tray():
    global TRAY
    try:
        import pystray
    except ImportError:
        return
    M = pystray.MenuItem

    def mode_item(label, key):
        return M(label, lambda: threading.Thread(target=apply_mode, args=(key,), daemon=True).start(),
                 checked=lambda _i: (current_mode() or SETTINGS["mode"]) == key, radio=True)

    menu = pystray.Menu(
        M("Otvori Bash Battery", lambda: show_window(), default=True),
        pystray.Menu.SEPARATOR,
        mode_item("Eco", "eco"), mode_item("Normal", "normal"), mode_item("Gaming", "gaming"),
        pystray.Menu.SEPARATOR,
        M("Izlaz", lambda: quit_app()),
    )
    p = STATE.get("power") or {}
    TRAY = pystray.Icon("BashBattery", tray_image(SETTINGS["mode"], p.get("percent")), "Bash Battery", menu)
    threading.Thread(target=TRAY.run, daemon=True).start()

    def ticker():
        while not QUIT.wait(15):
            update_tray()
    threading.Thread(target=ticker, daemon=True).start()


# ---------------------------------------------------------------- update

def check_update():
    try:
        req = urllib.request.Request(RELEASE_API, headers={"Accept": "application/vnd.github+json", "User-Agent": "BashBattery"})
        with urllib.request.urlopen(req, timeout=10) as r:
            rel = json.load(r)
        m = re.search(r"build (\d+)", rel.get("name") or "")
        latest = int(m.group(1)) if m else 0
        return {"build": BUILD, "latest": latest, "newer": bool(BUILD and latest > BUILD), "name": rel.get("name") or ""}
    except Exception as e:
        return {"build": BUILD, "error": str(e)}


def open_url(url):
    if IS_WIN:
        os.startfile(url)
    else:
        import webbrowser
        webbrowser.open(url)


# ---------------------------------------------------------------- API

def file_dialog(kind, **kw):
    """Windows dijalog za fajl (samo u prozoru aplikacije). Vraća putanju ili None."""
    if WINDOW is None:
        return None
    import webview
    fd = getattr(webview, "FileDialog", None)
    t = {"open": getattr(fd, "OPEN", 10) if fd else 10, "save": getattr(fd, "SAVE", 30) if fd else 30}[kind]
    r = WINDOW.create_file_dialog(t, **kw)
    if not r:
        return None
    return r if isinstance(r, str) else r[0]


def config():
    hz, rates = refresh_rates()
    return {
        "settings": SETTINGS,
        "tweaks": [{"id": t[0], "mode": t[1], "def": t[2], "title": t[3], "desc": t[4], **(t[5] if len(t) > 5 else {}),
                    "on": tw(t[0])} for t in TWEAKS],
        "hz": hz, "rates": rates, "hags": get_hags(), "window": WINDOW is not None, "overlay": HAS_OVERLAY,
        "hotkeys": HOTKEY["status"], "presentmon": bool(presentmon_path()) or not IS_WIN, "frozen": FROZEN,
    }


LISTS = ("games", "eco_apps", "eco_kill", "gaming_kill", "eco_eff_apps")


def api(name, body):
    body = body or {}
    if name == "state":
        b = read_json(BACKUP_FILE, None)
        return {
            "power": dict(STATE["power"]), "info": INFO, "mode": current_mode(),
            "chosen": SETTINGS["mode"], "applied": STATE["applied"], "alarm": STATE["alarm"],
            "backup": {"time": b.get("time"), "count": len(b.get("values", {}))} if b else None,
            "version": VERSION, "build": BUILD, "game": GAME, "fps_job": FPS_JOB, "upd": UPD,
        }
    if name == "config":
        return config()
    if name == "info":
        return refresh_info(full=bool(body.get("full")))
    if name == "history":
        return {"history": HISTORY}
    if name == "apply":
        return apply_mode(body.get("mode", ""))
    if name == "restore":
        return restore_original()
    if name == "procs":
        return {"procs": top_processes(int(body.get("n") or 12))}
    if name == "kill":
        return kill_process(body.get("name", ""))
    if name == "settings":
        return {"settings": SETTINGS}
    if name == "tweak":
        tid = body.get("id")
        if tid not in TWEAK:
            return {"error": "Nepoznata opcija"}
        SETTINGS["tw"][tid] = bool(body.get("on"))
        save_settings()
        return config()
    if name == "set":
        changed = {}
        for k, v in body.items():
            d = DEFAULTS.get(k)
            if d is None or isinstance(d, (list, dict)):
                continue
            if isinstance(d, bool):
                v = bool(v)
            elif isinstance(d, int):
                v = int(v)
            else:
                v = str(v)
            SETTINGS[k] = v
            changed[k] = v
        if "autostart" in changed and not set_autostart(changed["autostart"]):
            SETTINGS["autostart"] = False
            save_settings()
            return {"error": "Autostart nije uspio.", "settings": SETTINGS}
        if "hotkeys" in changed:
            hotkeys_start() if changed["hotkeys"] else hotkeys_stop()
        if any(k in changed for k in ("taskbar_text", "taskbar_x")):
            TASKBAR.last = None
        if any(k in changed for k in ("alarm_full", "alarm_full_on")):
            _alarm_flags["full"] = False
        if any(k in changed for k in ("alarm_low", "alarm_low_on")):
            _alarm_flags["low"] = False
        save_settings()
        return {"settings": SETTINGS}
    if name in ("list_add", "list_remove"):
        lst, val = body.get("list"), str(body.get("value") or "").strip()
        if lst not in LISTS or not val:
            return {"error": "Prazno"}
        cur = SETTINGS[lst]
        if name == "list_add":
            if lst != "games" and not val.lower().endswith(".exe"):
                val += ".exe"
            if val.lower() not in (x.lower() for x in cur):
                cur.append(val)
        else:
            SETTINGS[lst] = [x for x in cur if x.lower() != val.lower()]
        save_settings()
        return config()
    if name == "pick_game":
        if WINDOW is None:
            return {"error": "Izbor fajla radi samo u prozoru aplikacije."}
        start = os.environ.get("ProgramFiles(x86)", "") or os.environ.get("ProgramFiles", "")
        pth = file_dialog("open", directory=start, file_types=("Igre (*.exe)",))
        if not pth:
            return {"cancel": True}
        return api("list_add", {"list": "games", "value": pth})
    if name == "running":
        return {"apps": running_apps()}
    if name == "hags":
        b = load_backup()
        if "hags" not in b:
            b["hags"] = get_hags()
            write_json(BACKUP_FILE, b)
        return set_hags(bool(body.get("on")))
    if name == "export":
        data = {"app": "Bash Battery", "version": VERSION, "time": time.strftime("%Y-%m-%d %H:%M"),
                "settings": SETTINGS, "backup": read_json(BACKUP_FILE, None)}
        fname = "BashBattery postavke " + time.strftime("%Y-%m-%d") + ".json"
        docs = os.path.join(os.path.expanduser("~"), "Documents")
        pth = file_dialog("save", directory=docs, save_filename=fname) if WINDOW is not None else os.path.join(DATA_DIR, fname)
        if not pth:
            return {"cancel": True}
        write_json(pth, data)
        return {"ok": True, "path": pth}
    if name == "import":
        if WINDOW is None:
            return {"error": "Učitavanje radi samo u prozoru aplikacije."}
        pth = file_dialog("open", directory=os.path.join(os.path.expanduser("~"), "Documents"), file_types=("Bash Battery (*.json)",))
        if not pth:
            return {"cancel": True}
        data = read_json(pth, None)
        if not isinstance(data, dict) or not isinstance(data.get("settings"), dict):
            return {"error": "Ovo nije Bash Battery backup."}
        mode = SETTINGS["mode"]
        SETTINGS.clear()
        SETTINGS.update(load_settings(data["settings"]))
        SETTINGS["mode"] = mode
        save_settings()
        if data.get("backup") and not os.path.isfile(BACKUP_FILE):
            write_json(BACKUP_FILE, data["backup"])
        set_autostart(SETTINGS["autostart"])
        return {"ok": True, **config()}
    if name == "gpu":
        return gpu_info(force=bool(body.get("force")))
    if name == "stats":
        return stats_view()
    if name == "stats_reset":
        STATS.clear()
        write_json(STATS_FILE, STATS)
        return stats_view()
    if name == "usage":
        return usage_view(int(body.get("days") or 1))
    if name == "fps":
        return {"results": FPS[-40:], "job": FPS_JOB}
    if name == "fps_measure":
        if FPS_JOB["status"] == "run":
            return {"error": "Mjerenje već traje."}
        game = body.get("game") or ""
        if not running_game_path(game):
            return {"error": "Prvo pokreni igru, pa klikni Izmjeri FPS."}
        threading.Thread(target=measure_fps, args=(game, int(body.get("secs") or 60)), daemon=True).start()
        return {"ok": True}
    if name == "pro":
        return {"games": [{k: v for k, v in g.items() if k not in ("find_steam", "find_paths")} for g in pro_games()],
                "general": PRO_DB.get("general", []), "version": PRO_DB.get("version")}
    if name == "pro_check":
        return pro_check()
    if name == "pro_install":
        return pro_install()
    if name == "pro_request":
        return pro_request(str(body.get("name") or "")[:120], str(body.get("note") or "")[:500])
    if name == "lib":
        if body.get("scan") or not LIB.get("games"):
            scan_library()
            threading.Thread(target=lib_covers, daemon=True).start()
        rows = []
        for g in LIB["games"]:
            o = gopt(g["exe"]) if g.get("exe") else None
            prof = game_profile(g)
            rows.append({"id": g["id"], "name": g["name"], "store": g["store"], "cover": cover_url(g), "exe": g.get("exe", ""),
                         "size": g.get("size", 0), "list": bool(o and o["list"]), "verified": prof["kind"] == "verified"})
        return {"games": rows, "scanned": LIB.get("scanned"), "pro_version": PRO_DB.get("version")}
    if name.startswith("game_"):
        g = lib_game(body.get("id", ""))
        if not g:
            return {"error": "Igra nije pronađena. Skeniraj ponovo."}
        if name == "game_detail":
            if body.get("pcgw"):
                try:
                    pcgw_lookup(g, force=bool(body.get("force")))
                except Exception as e:
                    log("pcgw", traceback.format_exc())
                    g.setdefault("pcgw", {})["error"] = str(e)
            exe = g.get("exe", "")
            return {"game": {k: v for k, v in g.items() if k != "pcgw"}, "cover": cover_url(g), "opt": gopt(exe) if exe else None,
                    "profile": game_profile(g), "pcgw": {k: v for k, v in (g.get("pcgw") or {}).items() if k != "features"},
                    "cfg": game_cfg_paths(g), "backups": game_backups(g), "done": SETTINGS["gdone"].get(g["id"], []),
                    "fps": [r for r in FPS if exe and os.path.normcase(r["game"]) == os.path.normcase(exe)][-6:],
                    "running": running_game_path(exe) if exe else False}
        if name == "game_opt":
            return gopt_set(g, body.get("key"), bool(body.get("val")))
        if name == "game_done":
            lst = SETTINGS["gdone"].setdefault(g["id"], [])
            k = str(body.get("set"))
            if body.get("on") and k not in lst:
                lst.append(k)
            if not body.get("on") and k in lst:
                lst.remove(k)
            save_settings()
            return {"ok": True, "done": lst}
        if name == "game_exe":
            pth = file_dialog("open", directory=g.get("dir", ""), file_types=("Igra (*.exe)",)) if WINDOW is not None else None
            if not pth:
                return {"cancel": True}
            g["exe"], g["exe_manual"] = pth, True
            write_json(LIB_FILE, LIB)
            return {"ok": True}
        if name == "game_launch":
            return launch_game(g)
        if name == "game_backup":
            return game_backup(g, str(body.get("label") or ""))
        if name == "game_restore":
            return game_restore(g, str(body.get("name") or ""))
        if name == "game_open_backups":
            d = os.path.join(GBACK_DIR, _safe(g["name"]))
            os.makedirs(d, exist_ok=True)
            open_url(d)
            return {"ok": True}
        if name == "game_fps":
            if FPS_JOB["status"] == "run":
                return {"error": "Mjerenje već traje."}
            if not g.get("exe") or not running_game_path(g["exe"]):
                return {"error": "Prvo pokreni igru, pa klikni Izmjeri FPS."}
            threading.Thread(target=measure_fps, args=(g["exe"], 60), daemon=True).start()
            return {"ok": True}
        raise ValueError("Nepoznata komanda: " + name)
    if name == "open_link":
        url = str(body.get("url") or "")
        allowed = {u for g in pro_games() for u in g.get("sources", [])} | {(g.get("pcgw") or {}).get("url") for g in LIB.get("games", [])}
        if url.startswith("https://") and url in allowed:
            open_url(url)
            return {"ok": True}
        return {"error": "Link nije dozvoljen."}
    if name == "lib_add":
        pth = file_dialog("open", file_types=("Igra (*.exe)",)) if WINDOW is not None else body.get("path")
        if not pth:
            return {"cancel": True}
        g = lib_add_manual(pth)
        threading.Thread(target=lib_covers, daemon=True).start()
        return {"ok": True, "id": g["id"]}
    if name == "pro_find":
        prof = next((g for g in pro_games() if g["id"] == body.get("id")), None)
        return {"paths": find_game(prof) if prof else []}
    if name == "pro_apply":
        r = apply_pro(body.get("id"), bool(body.get("fso", True)))
        if r.get("ok"):
            r.update(config())
        return r
    if name == "clip":
        txt = str(body.get("text") or "")
        if IS_WIN:
            ps("Set-Clipboard -Value " + "'" + txt.replace("'", "''") + "'")
        return {"ok": True}
    if name == "self_update":
        if UPD["status"] == "download":
            return {"ok": True}
        threading.Thread(target=self_update, daemon=True).start()
        return {"ok": True}
    if name == "dismiss":
        STATE["alarm"] = None
        return {"ok": True}
    if name == "test_alarm":
        fire_alarm("test", "Ovako izgleda alarm punjenja.")
        return {"ok": True}
    if name == "report":
        if not IS_WIN:
            return {"error": "Izvještaj radi samo na Windowsu."}
        code, out = run(["powercfg", "/batteryreport", "/output", REPORT_HTML], 40)
        if code != 0:
            return {"error": "powercfg nije napravio izvještaj."}
        open_url(REPORT_HTML)
        return {"ok": True}
    if name == "usage":
        if IS_WIN:
            open_url("ms-settings:batterysaver-usagedetails")
        return {"ok": True}
    if name == "graphics":
        if IS_WIN:
            open_url("ms-settings:display-advancedgraphics")
        return {"ok": True}
    if name == "update":
        return check_update()
    if name == "download":
        open_url(DOWNLOAD_PAGE)
        return {"ok": True}
    if name == "visible":
        STATE["visible"] = bool(body.get("v", True))
        return {"ok": True}
    if name == "show":
        show_window()
        return {"ok": True}
    raise ValueError("Nepoznata komanda: " + name)


class Handler(BaseHTTPRequestHandler):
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

    def do_GET(self):
        u = urllib.parse.urlsplit(self.path)
        qs = urllib.parse.parse_qs(u.query)
        if u.path == "/img":
            p = (qs.get("p") or [""])[0]
            if (qs.get("t") or [""])[0] != TOKEN or "librarycache" not in p.lower() or not p.lower().endswith((".jpg", ".png")) or not os.path.isfile(p):
                return self._send(404, b"", "text/plain")
            with open(p, "rb") as f:
                return self._send(200, f.read(), "image/png" if p.lower().endswith(".png") else "image/jpeg", {"Cache-Control": "max-age=86400"})
        if u.path in ("/", "/index.html"):
            if (qs.get("t") or [""])[0] != TOKEN:
                return self._send(403, b"Forbidden", "text/plain")
            with open(os.path.join(UI_DIR, "index.html"), "rb") as f:
                return self._send(200, f.read(), "text/html; charset=utf-8")
        self._send(404, b"Not found", "text/plain")

    def do_POST(self):
        u = urllib.parse.urlsplit(self.path)
        if not u.path.startswith("/api/") or self.headers.get("X-Token") != TOKEN:
            return self._json({"error": "Forbidden"}, 403)
        n = int(self.headers.get("Content-Length") or 0)
        try:
            body = json.loads(self.rfile.read(n) or b"{}") if n else {}
            return self._json(api(u.path[5:], body))
        except Exception as e:
            log("api", u.path, traceback.format_exc())
            return self._json({"error": str(e)}, 500)


def start_server(port=0) -> int:
    srv = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    srv.daemon_threads = True
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv.server_address[1]


def other_instance() -> bool:
    """Ako Bash Battery već radi, pokaži njegov prozor i ugasi ovaj."""
    d = read_json(LOCK_FILE, None)
    if not d:
        return False
    try:
        req = urllib.request.Request(f"http://127.0.0.1:{d['port']}/api/show", data=b"{}", method="POST",
                                     headers={"X-Token": d["token"], "Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=2) as r:
            return r.status == 200
    except Exception:
        return False


# ---------------------------------------------------------------- demo podaci (Linux/Mac, samo za razvoj)

_demo = {"pct": 68.0, "plug": os.environ.get("BATTERY_DEMO_PLUG") == "1"}


def _demo_power():
    _demo["pct"] += 0.05 if _demo["plug"] else -0.02
    _demo["pct"] = max(5, min(100, _demo["pct"]))
    w = 38.5 if _demo["plug"] else -11.2
    full = 48200
    return {"present": True, "percent": int(_demo["pct"]), "plugged": _demo["plug"], "charging": _demo["plug"],
            "saver": False, "watts": w, "remaining_mwh": int(full * _demo["pct"] / 100), "full_mwh": full, "secs": None}


def _demo_info():
    return {"design_mwh": 52500, "full_mwh": 48200, "cycles": 143, "maker": "SMP", "name": "L21M4PC0",
            "chem": "LiP", "volt": 16.42, "temp": 41.5, "bright": INFO.get("bright") or 70}


def _demo_procs():
    rows = [("chrome.exe", 14.2, 1830, 24), ("Discord.exe", 4.1, 512, 6), ("Code.exe", 3.6, 940, 11),
            ("Spotify.exe", 2.2, 310, 5), ("steamwebhelper.exe", 1.4, 420, 7), ("OneDrive.exe", 0.9, 120, 1),
            ("Teams.exe", 0.7, 380, 4), ("dwm.exe", 0.6, 90, 1), ("explorer.exe", 0.4, 140, 1)]
    return [{"name": n, "label": re.sub(r"\.exe$", "", n), "cpu": c, "mem": m, "count": k,
             "protected": n.lower() in PROTECTED} for n, c, m, k in rows]


if not IS_WIN and not HISTORY:
    _t = int(time.time()) - 24 * 3600
    _p = 92.0
    for _i in range(24 * 60 // 5):
        _plug = 7 * 12 < _i < 9 * 12 or 17 * 12 < _i < 19 * 12
        _p = min(100, _p + 1.3) if _plug else max(8, _p - 0.33)
        HISTORY.append([_t + _i * 300, int(_p), 1 if _plug else 0, 38 if _plug else -11])
    _demo["pct"] = _p


# ---------------------------------------------------------------- selftest (CI)

def selftest():
    """Pokreće Windows funkcije jednu po jednu. Pada samo na greškama u kodu, ne na hardveru."""
    errors = []

    def t(name, fn):
        try:
            r = fn()
            print(f"[ok] {name}: {str(r)[:900]}", flush=True)
            return r
        except Exception:
            errors.append(name)
            print(f"[GREŠKA] {name}\n{traceback.format_exc()}", flush=True)

    def size_is(cls, n):
        got = ctypes.sizeof(cls)
        assert got == n, f"{cls.__name__}: {got} umjesto {n}"
        return got

    if IS_WIN:
        t("DEVMODEW size", lambda: size_is(DEVMODEW, 220))
        t("SYSTEM_BATTERY_STATE size", lambda: size_is(SYSTEM_BATTERY_STATE, 32))
        t("SYSTEM_POWER_STATUS size", lambda: size_is(SYSTEM_POWER_STATUS, 12))
    t("power_now", lambda: power_now())
    t("estimate", lambda: _estimate(power_now()))
    t("battery_report", battery_report)
    t("refresh_info", lambda: refresh_info(full=True))
    t("active_scheme", active_scheme)
    t("overlay", get_overlay)
    t("brightness", get_brightness)
    t("refresh_rates", refresh_rates)
    t("mouse", get_mouse)
    t("hags", get_hags)
    t("procs", lambda: top_processes()[:3])
    t("running apps", lambda: running_apps()[:3])
    t("eco app paths", lambda: app_paths(SETTINGS["eco_apps"]))
    # sve opcije uključene, jedna "igra" da se provjeri i izbor grafike
    for tid in TWEAK:
        SETTINGS["tw"][tid] = True
    game = os.path.join(os.environ.get("SystemRoot", r"C:\Windows"), "notepad.exe")
    SETTINGS["games"] = [game]
    keys = [REG_TRANSP, REG_GAMEMODE, REG_DVR1, REG_DVR2, REG_BGAPPS, "mouse", "gpu:" + game]
    before = {k: kget(k) for k in keys}
    print("prije:", before, flush=True)
    t("apply eco", lambda: apply_mode("eco"))
    t("scheme after eco", lambda: (active_scheme(), current_mode()))
    t("apply gaming", lambda: apply_mode("gaming"))
    t("scheme after gaming", lambda: (active_scheme(), {k: kget(k) for k in keys}))
    t("apply normal", lambda: apply_mode("normal"))
    t("apply gaming again", lambda: apply_mode("gaming")["steps"][:2])
    t("restore", restore_original)
    t("scheme after restore", active_scheme)

    def same():
        after = {k: kget(k) for k in keys}
        assert after == before, f"nije vraćeno: {after} != {before}"
        return after
    t("sve vraćeno kao prije", same)
    t("export", lambda: api("export", {}))
    if IS_WIN:
        t("SHELLEXECUTEINFOW size", lambda: size_is(SHELLEXECUTEINFOW, 112))
        t("POWER_THROTTLING size", lambda: size_is(PROCESS_POWER_THROTTLING_STATE, 12))
        t("BITMAPINFOHEADER size", lambda: size_is(BITMAPINFOHEADER, 40))
        t("MONITORINFO size", lambda: size_is(MONITORINFO, 40))
    t("gpu", lambda: gpu_info(force=True))
    t("bluetooth", get_bt)
    t("fullscreen", fullscreen_foreground)
    t("idle", idle_secs)
    t("foreground", foreground_app)
    t("usage", lambda: (usage_add(5), usage_view())[1])
    t("stats", lambda: (stats_add({"present": True, "plugged": False, "watts": -10.0}, 60), stats_view())[1])
    t("tray icon", lambda: tray_image("eco", 71).size)
    t("taskbar image", lambda: render_text_image("71%  ·  još 3 h 5 min", 48, 1.25, False, "eco").size)
    t("pro list", lambda: [g["id"] for g in pro_games()])
    t("steam libs", steam_libraries)
    t("find cs2", lambda: find_game(pro_games()[0]))
    t("pro db", lambda: (PRO_DB.get("version"), len(pro_games())))
    t("library scan", lambda: [(g["store"], g["name"], g.get("exe")) for g in scan_library()][:8])
    t("guess exe (Windows)", lambda: guess_exe(os.environ.get("SystemRoot", "/usr") + ("\\System32" if IS_WIN else "/bin"), "notepad"))
    for nm, appid in (("Counter-Strike 2", 730), ("Cyberpunk 2077", 1091500), ("League of Legends", None), ("Rocket League", None)):
        def look(nm=nm, appid=appid):
            g = {"id": "test:" + nm, "name": nm, "appid": appid, "dir": "C:\\Games\\X", "exe": "C:\\Games\\X\\x.exe"}
            pw = pcgw_lookup(g, force=True)
            return {"title": pw.get("title"), "tech": pw.get("tech"), "keys": sorted((pw.get("features") or {}).keys())[:60], "appid": pw.get("steam_appid"),
                    "cfg": pw.get("cfg"), "expanded": [expand_path(c, g) for c in pw.get("cfg", [])],
                    "profile_rows": len(game_profile(g)["settings"]), "kind": game_profile(g)["kind"]}
        try:
            print("[net] pcgw " + nm + ":", json.dumps(look(), ensure_ascii=False)[:1500], flush=True)
        except Exception:
            print("[net-greška] pcgw " + nm, traceback.format_exc()[-600:], flush=True)
    try:
        print("[net] steam search:", steam_search_appid("Rocket League"), flush=True)
    except Exception:
        print("[net-greška] steam search", traceback.format_exc()[-400:], flush=True)
    try:
        print("pro_check:", pro_check(), flush=True)
    except Exception as e:
        print("pro_check (sajt možda još nije objavljen):", e, flush=True)

    def csv_test():
        f = os.path.join(DATA_DIR, "t.csv")
        with open(f, "w") as fh:
            fh.write("Application,ProcessID,MsBetweenPresents\n" + "".join(f"x.exe,1,{7 + (i % 5) * 0.5}\n" for i in range(500)))
        r = parse_presentmon(f)
        assert r and 110 < r["avg"] < 130, r
        return r
    t("presentmon csv", csv_test)
    pm = presentmon_path()
    print("PresentMon:", pm, flush=True)
    if IS_WIN and pm:
        t("presentmon help", lambda: run([pm, "--help"], 20)[1][:200])

    def notepad_test():
        import subprocess as sp
        exe = os.path.join(os.environ.get("SystemRoot", r"C:\Windows"), "notepad.exe")
        pr = sp.Popen([exe])
        time.sleep(3)
        try:
            SETTINGS["eco_eff_apps"] = ["notepad.exe"]
            names = eff_apply()
            n_eff = len(EFF_PIDS)
            eff_restore()
            SETTINGS["games"] = [exe]
            SETTINGS["auto_game"] = True
            SETTINGS["mode"] = "normal"
            GAME.update(active=False, prev=None, game="", miss=0)
            check_game()
            m1 = SETTINGS["mode"]
            return {"eff": names, "eff_pids": n_eff, "running": running_game(), "mode_after_start": m1}
        finally:
            pr.kill()
            time.sleep(2)
            check_game()
            check_game()
            print("mode after close:", SETTINGS["mode"], flush=True)
    if IS_WIN:
        t("notepad: efficiency + auto gaming", notepad_test)

    def hk():
        hotkeys_start()
        time.sleep(1.5)
        st = HOTKEY["status"]
        hotkeys_stop()
        return st
    if IS_WIN:
        t("hotkeys", hk)

    def tb():
        TASKBAR.start()
        time.sleep(4)
        assert TASKBAR.hwnd, "nema prozora: " + TASKBAR.err
        TASKBAR._paint(render_text_image("71%  ·  još 3 h 5 min", 48, 1.0, False, "eco"), 20, 20)
        assert not TASKBAR.err, TASKBAR.err
        return {"hwnd": bool(TASKBAR.hwnd), "shown": TASKBAR.shown}
    if IS_WIN:
        t("taskbar overlay", tb)
    t("restore na kraju", restore_original)
    t("config", lambda: len(config()["tweaks"]))
    t("api state", lambda: list(api("state", {}).keys()))
    t("tray image", lambda: _icon_image().size)
    print("GREŠKE:", errors or "nema", flush=True)
    sys.exit(1 if errors else 0)


# ---------------------------------------------------------------- main

def main():
    global WINDOW
    if "--selftest" in sys.argv:
        return selftest()
    if other_instance():
        return
    log(f"{APP_NAME} {VERSION} build {BUILD} start, data={DATA_DIR}")
    port = start_server(int(os.environ.get("BATTERY_PORT", "0")))
    write_json(LOCK_FILE, {"port": port, "token": TOKEN, "pid": os.getpid()})
    hidden = "--tray" in sys.argv
    STATE["visible"] = not hidden
    threading.Thread(target=monitor, daemon=True).start()
    threading.Thread(target=lambda: refresh_info(full=True), daemon=True).start()
    if SETTINGS["autostart"]:
        set_autostart(True)  # osvježi putanju ako je .exe premješten
    if SETTINGS["hotkeys"]:
        hotkeys_start()
    TASKBAR.start()
    url = f"http://127.0.0.1:{port}/?t={TOKEN}"
    if "--browser" not in sys.argv:
        try:
            import webview
            start_tray()
            WINDOW = webview.create_window(APP_NAME, url, width=1240, height=820, min_size=(420, 600),
                                           background_color="#05060A", text_select=False, hidden=hidden)

            def on_closing():
                if QUIT.is_set():
                    return True
                if SETTINGS["tray_close"] and TRAY is not None and not QUIT.is_set():
                    STATE["visible"] = False
                    try:
                        WINDOW.hide()
                        TRAY.notify("Bash Battery radi u traci pored sata. Alarm i Auto Eco rade i dalje.", "Bash Battery")
                    except Exception:
                        pass
                    return False
                quit_app()
                return True

            def on_min():
                STATE["visible"] = False

            def on_restore():
                STATE["visible"] = True

            WINDOW.events.closing += on_closing
            WINDOW.events.minimized += on_min
            WINDOW.events.restored += on_restore
            webview.start(private_mode=False, storage_path=os.path.join(DATA_DIR, "web"))
            quit_app()
            return
        except Exception:
            log("webview nije dostupan, otvaram preglednik", traceback.format_exc())
    import webbrowser
    print("Bash Battery:", url) if sys.stdout else None
    if "--no-open" not in sys.argv:
        webbrowser.open(url)
    try:
        while True:
            time.sleep(3600)
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
