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
VERSION = "1.1"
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
                if os.path.isfile(pth) or not IS_WIN:
                    t["gpu:" + pth] = ("GpuPreference=2;", "RTX grafika: " + os.path.basename(pth))
    return t


def apply_mode(mode: str) -> dict:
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
            if key in targets or key == "brightness":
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
    want = {os.path.normcase(g) for g in SETTINGS["games"]}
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
                 REG_BGAPPS: "Store aplikacije u pozadini"}
        gpu = 0
        for key, orig in b.get("values", {}).items():
            try:
                ok = kset(key, orig) if kget(key) != orig else True
            except Exception:
                ok = False
            if key.startswith("gpu:"):
                gpu += 1
                continue
            label = names.get(key, key)
            if key == "brightness" and orig is not None:
                label = f"Svjetlina {orig}%"
            elif key == "hz" and orig:
                label = f"Ekran {orig} Hz"
            steps.append({"t": label + " kao prije", "ok": bool(ok)})
        if gpu:
            steps.append({"t": f"Izbor grafike za {gpu} aplikacija kao prije", "ok": True})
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
        threading.Thread(target=apply_mode, args=("eco",), daemon=True).start()
    elif not prev.get("plugged") and p.get("plugged"):
        target = SETTINGS["auto_ac"] if SETTINGS["auto_ac"] in ("normal", "gaming") else "normal"
        log("auto: punjač priključen ->", target)
        threading.Thread(target=apply_mode, args=(target,), daemon=True).start()


def monitor():
    """Pozadinska petlja. Kad je prozor skriven, čita rjeđe da sama ne troši bateriju."""
    prev = None
    last_hist = last_save = last_info = last_scheme = last_prio = 0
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
            if SETTINGS["mode"] == "gaming" and tw("g_prio") and now - last_prio >= 5:
                boost_games()
                last_prio = now
            if now - last_hist >= 60:
                add_history(p)
                last_hist = now
            if now - last_save >= 600:
                write_json(HISTORY_FILE, HISTORY)
                last_save = now
            if STATE["visible"] and now - last_info > 120:
                refresh_info()
                last_info = now
            prev = p
        except Exception:
            log("monitor", traceback.format_exc())
        QUIT.wait(3 if STATE["visible"] else 30)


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
    try:
        write_json(HISTORY_FILE, HISTORY)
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
    TRAY = pystray.Icon("BashBattery", _icon_image(), "Bash Battery", menu)
    threading.Thread(target=TRAY.run, daemon=True).start()

    def ticker():
        while not QUIT.wait(30):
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
    }


LISTS = ("games", "eco_apps", "eco_kill", "gaming_kill")


def api(name, body):
    body = body or {}
    if name == "state":
        b = read_json(BACKUP_FILE, None)
        return {
            "power": dict(STATE["power"]), "info": INFO, "mode": current_mode(),
            "chosen": SETTINGS["mode"], "applied": STATE["applied"], "alarm": STATE["alarm"],
            "backup": {"time": b.get("time"), "count": len(b.get("values", {}))} if b else None,
            "version": VERSION, "build": BUILD,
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
