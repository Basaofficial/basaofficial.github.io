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
VERSION = "1.0"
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
    "mode": "",              # "" | eco | balans | gaming (zadnji izabrani mod)
    "auto": True,            # Eco sam kad izvučeš punjač, a auto_ac kad ga vratiš
    "auto_ac": "balans",     # balans | gaming
    "alarm_full_on": True,
    "alarm_full": 80,
    "alarm_low_on": True,
    "alarm_low": 20,
    "alarm_sound": True,
    "eco_bright": 40,
    "eco_cpu": 70,
    "eco_hz": True,          # Eco spusti osvježavanje ekrana (npr. 144 Hz -> 60 Hz)
    "balans_bright": 70,
    "gaming_bright": 100,
    "tray_close": True,      # X šalje aplikaciju u traku (alarm radi i dalje)
    "autostart": False,
}


def load_settings():
    s = dict(DEFAULTS)
    s.update({k: v for k, v in read_json(SETTINGS_FILE, {}).items() if k in DEFAULTS})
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


# ---------------------------------------------------------------- Windows: planovi, svjetlina, ekran

BALANCED = "381b4222-f694-41f0-9685-ff5bb260df2e"
ECO_PLAN = "b45ba77e-0ec0-4bb1-9a5e-0000000000e1"
GAMING_PLAN = "b45ba77e-0ec0-4bb1-9a5e-0000000000a1"
OVERLAY = {
    "eco": "961cc777-2547-4f9d-8174-7d86181b8a7a",     # Best power efficiency
    "balans": "00000000-0000-0000-0000-000000000000",  # Balanced
    "gaming": "ded574b5-45a0-4f42-8737-46345c09c238",  # Best performance
}
SUB_WIFI, WIFI_PS = "19cbb8fa-5279-450e-9fac-8a3d5fedd0c1", "12bbebe6-58d6-4636-95bb-3217ef867c1a"
SUB_USB, USB_SUSPEND = "2a737441-1930-4402-8d77-b2bebba308a3", "48e6b7a6-50f5-4782-a5d4-53bb8f07e226"
BRIGHT = "aded5e82-b909-4619-9949-f5d71dac0bcb"


def plan_values(mode: str):
    """(opis, podgrupa, postavka, na punjaču, na bateriji)"""
    s = SETTINGS
    if mode == "eco":
        cpu = max(30, min(100, int(s["eco_cpu"])))
        b = int(s["eco_bright"])
        return [
            (f"Procesor najviše {cpu}%", "SUB_PROCESSOR", "PROCTHROTTLEMAX", cpu, cpu),
            ("Turbo boost isključen", "SUB_PROCESSOR", "PERFBOOSTMODE", 0, 0),
            ("Procesor štedi energiju", "SUB_PROCESSOR", "PERFEPP", 60, 85),
            ("Ekran se gasi za 2 min (baterija)", "SUB_VIDEO", "VIDEOIDLE", 300, 120),
            ("Spavanje za 10 min (baterija)", "SUB_SLEEP", "STANDBYIDLE", 1200, 600),
            ("Disk se gasi za 5 min", "SUB_DISK", "DISKIDLE", 600, 300),
            ("Windows štednja baterije uvijek na bateriji", "SUB_ENERGYSAVER", "ESBATTTHRESHOLD", 100, 100),
            ("PCIe štednja energije", "SUB_PCIEXPRESS", "ASPM", 2, 2),
            ("Wi-Fi štednja energije", SUB_WIFI, WIFI_PS, 1, 3),
            ("USB uređaji spavaju kad se ne koriste", SUB_USB, USB_SUSPEND, 1, 1),
            (f"Svjetlina {b}%", "SUB_VIDEO", BRIGHT, b, b),
        ]
    if mode == "gaming":
        b = int(s["gaming_bright"])
        return [
            ("Procesor do 100%", "SUB_PROCESSOR", "PROCTHROTTLEMAX", 100, 100),
            ("Turbo boost agresivno", "SUB_PROCESSOR", "PERFBOOSTMODE", 2, 2),
            ("Procesor na punu snagu", "SUB_PROCESSOR", "PERFEPP", 0, 20),
            ("Ekran se gasi za 30 min", "SUB_VIDEO", "VIDEOIDLE", 1800, 600),
            ("Bez spavanja na punjaču", "SUB_SLEEP", "STANDBYIDLE", 0, 1800),
            ("Windows štednja tek na 10%", "SUB_ENERGYSAVER", "ESBATTTHRESHOLD", 10, 10),
            ("PCIe bez štednje", "SUB_PCIEXPRESS", "ASPM", 0, 0),
            ("Wi-Fi najveća brzina", SUB_WIFI, WIFI_PS, 0, 0),
            ("USB bez spavanja", SUB_USB, USB_SUSPEND, 0, 0),
            (f"Svjetlina {b}%", "SUB_VIDEO", BRIGHT, b, b),
        ]
    return []


def active_scheme() -> str:
    code, out = run(["powercfg", "/getactivescheme"])
    m = re.search(r"[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}", out)
    return m.group(0).lower() if m else ""


def list_schemes() -> str:
    return run(["powercfg", "/list"])[1].lower()


def ensure_plan(guid, name, desc):
    if guid not in list_schemes():
        code, out = run(["powercfg", "/duplicatescheme", "SCHEME_BALANCED", guid])
        if code != 0:
            code, out = run(["powercfg", "/duplicatescheme", "SCHEME_CURRENT", guid])
        if code != 0:
            return False, out.strip()
    run(["powercfg", "/changename", guid, name, desc])
    return True, ""


def get_overlay():
    if not (IS_WIN and HAS_OVERLAY):
        return None
    g = GUID()
    if _pp.PowerGetEffectiveOverlayScheme(ctypes.byref(g)) == 0:
        return _guid_str(g)
    return None


def set_overlay(guid_s):
    if not (IS_WIN and HAS_OVERLAY):
        return False
    return _pp.PowerSetActiveOverlayScheme(_guid(guid_s)) == 0


def get_brightness():
    if not IS_WIN:
        return INFO.get("bright")
    code, out = ps("(Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightness -ErrorAction SilentlyContinue | Select-Object -First 1).CurrentBrightness")
    m = re.search(r"\d+", out)
    return int(m.group(0)) if code == 0 and m else None


def set_brightness(v: int):
    if not IS_WIN:
        INFO["bright"] = v
        return True
    v = max(5, min(100, int(v)))
    code, out = ps("$m=Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightnessMethods -ErrorAction Stop | Select-Object -First 1;"
                   f"Invoke-CimMethod -InputObject $m -MethodName WmiSetBrightness -Arguments @{{Timeout=[uint32]0;Brightness=[byte]{v}}} | Out-Null; 'ok'")
    if code == 0 and "ok" in out:
        INFO["bright"] = v
        return True
    return False


DM_DISPLAYFREQUENCY = 0x400000


def refresh_rates():
    """(trenutna frekvencija, sve frekvencije za trenutnu rezoluciju) glavnog ekrana."""
    if not IS_WIN:
        return 144, [60, 120, 144]
    cur = DEVMODEW()
    cur.dmSize = ctypes.sizeof(DEVMODEW)
    if not _u32.EnumDisplaySettingsW(None, 0xFFFFFFFF, ctypes.byref(cur)):  # ENUM_CURRENT_SETTINGS
        return None, []
    rates, i = set(), 0
    while True:
        dm = DEVMODEW()
        dm.dmSize = ctypes.sizeof(DEVMODEW)
        if not _u32.EnumDisplaySettingsW(None, i, ctypes.byref(dm)):
            break
        if (dm.dmPelsWidth, dm.dmPelsHeight, dm.dmBitsPerPel) == (cur.dmPelsWidth, cur.dmPelsHeight, cur.dmBitsPerPel) \
                and dm.dmDisplayFrequency > 1:
            rates.add(int(dm.dmDisplayFrequency))
        i += 1
        if i > 2000:
            break
    return int(cur.dmDisplayFrequency), sorted(rates)


def set_refresh(hz: int) -> bool:
    if not IS_WIN:
        return True
    dm = DEVMODEW()
    dm.dmSize = ctypes.sizeof(DEVMODEW)
    if not _u32.EnumDisplaySettingsW(None, 0xFFFFFFFF, ctypes.byref(dm)):
        return False
    if dm.dmDisplayFrequency == hz:
        return True
    dm.dmDisplayFrequency = hz
    dm.dmFields = DM_DISPLAYFREQUENCY
    return _u32.ChangeDisplaySettingsW(ctypes.byref(dm), 1) == 0  # CDS_UPDATEREGISTRY


GAMEBAR_KEY = r"Software\Microsoft\GameBar"


def get_game_mode():
    if not IS_WIN:
        return None
    import winreg
    try:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, GAMEBAR_KEY) as k:
            return int(winreg.QueryValueEx(k, "AutoGameModeEnabled")[0])
    except OSError:
        return None


def set_game_mode(v):
    if not IS_WIN:
        return True
    import winreg
    try:
        with winreg.CreateKeyEx(winreg.HKEY_CURRENT_USER, GAMEBAR_KEY, 0, winreg.KEY_SET_VALUE) as k:
            if v is None:
                try:
                    winreg.DeleteValue(k, "AutoGameModeEnabled")
                except OSError:
                    pass
            else:
                winreg.SetValueEx(k, "AutoGameModeEnabled", 0, winreg.REG_DWORD, int(v))
        return True
    except OSError:
        return False


# ---------------------------------------------------------------- backup i modovi

def make_backup():
    """Sačuva originalne vrijednosti prije prve promjene. Postojeći backup se ne prepisuje."""
    if os.path.isfile(BACKUP_FILE):
        return read_json(BACKUP_FILE, {})
    cur_hz, _ = refresh_rates()
    scheme = active_scheme()
    if scheme in (ECO_PLAN, GAMING_PLAN):
        scheme = BALANCED
    b = {
        "time": time.strftime("%d.%m.%Y. %H:%M"),
        "scheme": scheme,
        "overlay": get_overlay(),
        "brightness": get_brightness(),
        "hz": cur_hz,
        "game_mode": get_game_mode(),
    }
    write_json(BACKUP_FILE, b)
    log("backup", b)
    return b


def apply_mode(mode: str) -> dict:
    if mode not in ("eco", "balans", "gaming"):
        return {"error": "Nepoznat mod"}
    with LOCK:
        steps = []

        def step(text, ok, note=""):
            steps.append({"t": text, "ok": bool(ok), "note": note})

        backup = make_backup()
        if not IS_WIN:  # demo za razvoj na Linuxu
            for text, *_ in plan_values(mode) or [("Plan napajanja: Balanced", 0, 0, 0, 0)]:
                step(text, True)
            set_brightness({"eco": SETTINGS["eco_bright"], "balans": SETTINGS["balans_bright"], "gaming": SETTINGS["gaming_bright"]}[mode])
            SETTINGS["mode"] = mode
            save_settings()
            STATE["applied"] = {"mode": mode, "steps": steps, "time": time.time()}
            return {"ok": True, "mode": mode, "steps": steps}
        if mode == "balans":
            plan = BALANCED if BALANCED in list_schemes() else (backup.get("scheme") or BALANCED)
            code, out = run(["powercfg", "/setactive", plan])
            step("Plan napajanja: Balanced (tvoj originalni)", code == 0, out.strip()[:120] if code else "")
        else:
            plan = ECO_PLAN if mode == "eco" else GAMING_PLAN
            name = "Bash Eco" if mode == "eco" else "Bash Gaming"
            ok, err = ensure_plan(plan, name, "Napravio Bash Battery (bashlab)")
            step(f"Plan napajanja: {name}", ok, err[:120])
            if ok:
                bad = []
                for text, sub, setting, ac, dc in plan_values(mode):
                    c1, o1 = run(["powercfg", "/setacvalueindex", plan, sub, setting, str(ac)])
                    c2, o2 = run(["powercfg", "/setdcvalueindex", plan, sub, setting, str(dc)])
                    if c1 == 0 or c2 == 0:
                        step(text, True)
                    else:
                        bad.append(text)
                if bad:
                    step("Laptop ne podržava: " + ", ".join(bad), False)
                code, out = run(["powercfg", "/setactive", plan])
                step("Plan uključen", code == 0, out.strip()[:120] if code else "")

        if HAS_OVERLAY:
            names = {"eco": "Najbolja efikasnost", "balans": "Uravnoteženo", "gaming": "Najbolje performanse"}
            step(f"Windows mod napajanja: {names[mode]}", set_overlay(OVERLAY[mode]))

        bright = {"eco": SETTINGS["eco_bright"], "balans": SETTINGS["balans_bright"], "gaming": SETTINGS["gaming_bright"]}[mode]
        if set_brightness(bright):
            step(f"Svjetlina ekrana {bright}%", True)
        else:
            step("Svjetlina (ovaj ekran je ne da mijenjati)", False)

        cur_hz, rates = refresh_rates()
        if len(rates) > 1:
            if mode == "eco" and SETTINGS["eco_hz"]:
                target = min([r for r in rates if r >= 59] or rates)
            else:
                target = max(rates)
            if target != cur_hz:
                step(f"Osvježavanje ekrana {cur_hz} → {target} Hz", set_refresh(target))
            else:
                step(f"Osvježavanje ekrana {target} Hz", True)

        if mode == "gaming":
            step("Windows Game Mode uključen", set_game_mode(1))

        SETTINGS["mode"] = mode
        save_settings()
        STATE["applied"] = {"mode": mode, "steps": steps, "time": time.time()}
        log("mode", mode, json.dumps(steps, ensure_ascii=False))
        update_tray()
        return {"ok": True, "mode": mode, "steps": steps}


def restore_original(delete_plans=True) -> dict:
    with LOCK:
        b = read_json(BACKUP_FILE, None)
        if not b:
            return {"error": "Nema sačuvanih originalnih postavki. Ništa još nije mijenjano."}
        steps = []
        scheme = b.get("scheme") or BALANCED
        if scheme not in list_schemes():
            scheme = BALANCED
        code, out = run(["powercfg", "/setactive", scheme])
        steps.append({"t": "Originalni plan napajanja", "ok": code == 0})
        if b.get("overlay") and HAS_OVERLAY:
            steps.append({"t": "Originalni Windows mod napajanja", "ok": set_overlay(b["overlay"])})
        if b.get("brightness") is not None:
            steps.append({"t": f"Svjetlina {b['brightness']}%", "ok": set_brightness(b["brightness"])})
        if b.get("hz"):
            steps.append({"t": f"Osvježavanje ekrana {b['hz']} Hz", "ok": set_refresh(int(b["hz"]))})
        steps.append({"t": "Game Mode kao prije", "ok": set_game_mode(b.get("game_mode"))})
        if delete_plans:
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
    if SETTINGS["mode"] == "balans" and s == BALANCED:
        return "balans"
    return ""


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
        target = SETTINGS["auto_ac"] if SETTINGS["auto_ac"] in ("balans", "gaming") else "balans"
        log("auto: punjač priključen ->", target)
        threading.Thread(target=apply_mode, args=(target,), daemon=True).start()


def monitor():
    """Pozadinska petlja. Kad je prozor skriven, čita rjeđe da sama ne troši bateriju."""
    prev = None
    last_hist = last_save = last_info = last_scheme = 0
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
        m = {"eco": "Eco", "balans": "Balans", "gaming": "Gaming"}.get(current_mode() or SETTINGS["mode"], "—")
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
        mode_item("Eco", "eco"), mode_item("Balans", "balans"), mode_item("Gaming", "gaming"),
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

def api(name, body):
    if name == "state":
        p = dict(STATE["power"])
        return {
            "power": p, "info": INFO, "mode": current_mode() or (SETTINGS["mode"] if not IS_WIN else ""),
            "chosen": SETTINGS["mode"], "applied": STATE["applied"], "alarm": STATE["alarm"],
            "backup": read_json(BACKUP_FILE, None), "version": VERSION, "build": BUILD,
            "overlay": HAS_OVERLAY,
        }
    if name == "info":
        return refresh_info(full=bool(body.get("full")))
    if name == "history":
        return {"history": HISTORY}
    if name == "apply":
        return apply_mode(body.get("mode", ""))
    if name == "restore":
        return restore_original()
    if name == "procs":
        return {"procs": top_processes()}
    if name == "kill":
        return kill_process(body.get("name", ""))
    if name == "settings":
        return {"settings": SETTINGS}
    if name == "set":
        changed = {}
        for k, v in (body or {}).items():
            if k not in DEFAULTS:
                continue
            if isinstance(DEFAULTS[k], bool):
                v = bool(v)
            elif isinstance(DEFAULTS[k], int):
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
    if name == "hz":
        STATE["hz_cache"] = refresh_rates()
        hz, rates = STATE["hz_cache"]
        return {"hz": hz, "rates": rates}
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

_demo = {"pct": 68.0, "plug": False}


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
    t("game_mode", get_game_mode)
    t("procs", lambda: top_processes()[:3])
    t("apply eco", lambda: apply_mode("eco"))
    t("scheme after eco", active_scheme)
    t("apply gaming", lambda: apply_mode("gaming"))
    t("apply balans", lambda: apply_mode("balans"))
    t("restore", restore_original)
    t("scheme after restore", active_scheme)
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
            WINDOW = webview.create_window(APP_NAME, url, width=440, height=880, min_size=(380, 640),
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
