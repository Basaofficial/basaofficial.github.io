"""Obavijesti koje autor ručno pošalje iz Bash Dev-a.

Aplikacija ih sama čita (bez prijave i bez slanja podataka o korisniku); server ne može pokrenuti ništa na računaru.
"""
import base64
import json
import os
import re
import secrets
import subprocess
import time
import urllib.parse
import urllib.request
from datetime import datetime
from xml.sax.saxutils import escape, quoteattr

URL = "https://etxoabyafpkpdcrbxvon.supabase.co/rest/v1/app_messages"
KEY = "sb_publishable_2xwzv2J9KM2CGuUI8aAjqQ_zAsQfV3f"      # javni ključ, isti kao na sajtu
APP, PLATFORM = "tonal", "windows"
COLS = "id,platform,device,kind,title,body,url,created_at"
LINK_RE = re.compile(r'https://[^\s"<>]+$')
CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def new_code() -> str:
    return "".join(secrets.choice(CODE_CHARS) for _ in range(6))


def fetch(code: str) -> list[dict]:
    q = urllib.parse.urlencode({"select": COLS, "app": f"in.(all,{APP})", "platform": f"in.(all,{PLATFORM})",
                                "or": f"(device.is.null,device.eq.{code})", "order": "id.desc", "limit": "20"})
    with urllib.request.urlopen(urllib.request.Request(f"{URL}?{q}", headers={"apikey": KEY}), timeout=20) as r:
        return clean(json.load(r))


def clean(rows) -> list[dict]:
    out = []
    for m in rows:
        url = str(m.get("url") or "")
        out.append({"id": int(m["id"]), "kind": m.get("kind") if m.get("kind") in ("update", "warn") else "info",
                    "title": str(m["title"])[:80], "body": str(m.get("body") or "")[:600],
                    "url": url if LINK_RE.match(url) else "",
                    "at": datetime.fromisoformat(str(m["created_at"]).replace("Z", "+00:00")).timestamp()})
    return out


def merge(st: dict, rows: list[dict], now: float) -> list[dict]:
    """Upiši novo stanje i vrati poruke koje treba prikazati. Nova instalacija ne dobija stare poruke."""
    if "last" not in st:
        old = [m["id"] for m in rows if now - m["at"] > 86400]
        st["last"] = st["read"] = max(old, default=0)
    fresh = [m for m in rows if m["id"] > st["last"]]
    st["last"] = max([st["last"]] + [m["id"] for m in rows])
    st["list"] = rows
    return fresh[::-1]


PS = """$ErrorActionPreference='Stop'
[void][Windows.UI.Notifications.ToastNotificationManager,Windows.UI.Notifications,ContentType=WindowsRuntime]
[void][Windows.Data.Xml.Dom.XmlDocument,Windows.Data.Xml.Dom,ContentType=WindowsRuntime]
$x=New-Object Windows.Data.Xml.Dom.XmlDocument
$x.LoadXml([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($env:TONAL_TOAST)))
[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('Bash.Tonal').Show((New-Object Windows.UI.Notifications.ToastNotification $x))"""


def toast_xml(m: dict) -> str:
    link = f" activationType=\"protocol\" launch={quoteattr(m['url'])}" if m["url"] else ""
    ok = lambda s: escape(re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\ud800-\udfff\ufffe\uffff]", "", s))
    return (f"<toast{link}><visual><binding template=\"ToastGeneric\"><text>{ok(m['title'])}</text>"
            f"<text>{ok(m['body'])}</text></binding></visual></toast>")


def toast(m: dict):
    """Windows obavijest u uglu ekrana. Tekst ide kroz okolinu, nikad kao dio komande."""
    import winreg
    with winreg.CreateKey(winreg.HKEY_CURRENT_USER, r"Software\Classes\AppUserModelId\Bash.Tonal") as k:
        winreg.SetValueEx(k, "DisplayName", 0, winreg.REG_SZ, "Bash Tonal")
    env = dict(os.environ, TONAL_TOAST=base64.b64encode(toast_xml(m).encode()).decode())
    r = subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-Command", PS], env=env, capture_output=True, text=True,
                       errors="replace", stdin=subprocess.DEVNULL, creationflags=0x08000000, timeout=30)
    if r.returncode:
        raise RuntimeError(r.stderr.strip()[:300])
