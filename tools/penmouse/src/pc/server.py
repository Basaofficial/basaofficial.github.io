#!/usr/bin/env python3
"""PenMouse - telefon + olovka kao mis / graficki tablet za Windows PC.

Pokreni:  py server.py
Pa na telefonu otvori link koji se ispise (telefon i PC na istom Wi-Fi-ju).
Bez dodatnih biblioteka - samo standardni Python 3.8+.
"""
import asyncio
import base64
import ctypes
import hashlib
import json
import os
import secrets
import socket
import struct
import sys
import time
from urllib.parse import urlparse, parse_qs

PORT = int(os.environ.get("PENMOUSE_PORT", "8777"))
if getattr(sys, "frozen", False):  # portable .exe (PyInstaller)
    HERE = os.path.dirname(sys.executable)          # token.txt pored .exe-a
    ASSETS = getattr(sys, "_MEIPASS", HERE)         # index.html ugradjen u .exe
else:
    HERE = ASSETS = os.path.dirname(os.path.abspath(__file__))
WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC11B85"

if sys.platform != "win32":
    sys.exit("Ovaj server radi samo na Windowsu.")

# ---------------------------------------------------------------- Windows mis
user32 = ctypes.windll.user32
try:
    ctypes.windll.shcore.SetProcessDpiAwareness(2)  # tacni pikseli na 4K/skaliranim ekranima
except Exception:
    user32.SetProcessDPIAware()


class MOUSEINPUT(ctypes.Structure):
    _fields_ = [("dx", ctypes.c_long), ("dy", ctypes.c_long),
                ("mouseData", ctypes.c_long), ("dwFlags", ctypes.c_ulong),
                ("time", ctypes.c_ulong), ("dwExtraInfo", ctypes.c_size_t)]


class INPUT(ctypes.Structure):
    _fields_ = [("type", ctypes.c_ulong), ("mi", MOUSEINPUT)]


class RECT(ctypes.Structure):
    _fields_ = [("l", ctypes.c_long), ("t", ctypes.c_long),
                ("r", ctypes.c_long), ("b", ctypes.c_long)]


user32.SendInput.argtypes = [ctypes.c_uint, ctypes.POINTER(INPUT), ctypes.c_int]
MONENUMPROC = ctypes.WINFUNCTYPE(ctypes.c_int, ctypes.c_void_p, ctypes.c_void_p,
                                 ctypes.POINTER(RECT), ctypes.c_void_p)
user32.EnumDisplayMonitors.argtypes = [ctypes.c_void_p, ctypes.c_void_p, MONENUMPROC, ctypes.c_void_p]

MOVE, ABS, VDESK, WHEEL, HWHEEL = 0x1, 0x8000, 0x4000, 0x800, 0x1000
BUTTONS = {"l": (0x2, 0x4), "r": (0x8, 0x10), "m": (0x20, 0x40)}


def send_mouse(flags, dx=0, dy=0, data=0):
    inp = INPUT(0, MOUSEINPUT(dx, dy, data, flags, 0, 0))
    user32.SendInput(1, ctypes.byref(inp), ctypes.sizeof(INPUT))


def monitors():
    found = []

    def cb(_h, _dc, rect, _lp):
        r = rect.contents
        found.append([r.l, r.t, r.r - r.l, r.b - r.t])
        return 1

    user32.EnumDisplayMonitors(None, None, MONENUMPROC(cb), None)
    found.sort(key=lambda m: (not (m[0] == 0 and m[1] == 0), m[0], m[1]))  # glavni prvi
    return found or [[0, 0, user32.GetSystemMetrics(0), user32.GetSystemMetrics(1)]]


def virtual_screen():
    g = user32.GetSystemMetrics
    return g(76), g(77), max(2, g(78)), max(2, g(79))


class Session:
    """Stanje jednog povezanog telefona."""

    def __init__(self, mons):
        self.mons = mons
        self.held = set()
        self.fx = self.fy = 0.0  # ostatak za relativno pomjeranje
        self.last = time.monotonic()

    def handle(self, msg):
        p = msg.split(",")
        c = p[0]
        if c == "m":  # apsolutno: x, y u [0..1], index monitora
            x = min(1.0, max(0.0, float(p[1])))
            y = min(1.0, max(0.0, float(p[2])))
            idx = int(p[3]) if len(p) > 3 else 0
            ml, mt, mw, mh = self.mons[idx if 0 <= idx < len(self.mons) else 0]
            vx, vy, vw, vh = virtual_screen()
            px, py = ml + x * (mw - 1), mt + y * (mh - 1)
            send_mouse(MOVE | ABS | VDESK,
                       round((px - vx) * 65535 / (vw - 1)),
                       round((py - vy) * 65535 / (vh - 1)))
        elif c == "r":  # relativno
            self.fx += float(p[1])
            self.fy += float(p[2])
            dx, dy = int(self.fx), int(self.fy)
            if dx or dy:
                self.fx -= dx
                self.fy -= dy
                send_mouse(MOVE, dx, dy)
        elif c == "d" and p[1] in BUTTONS and p[1] not in self.held:
            self.held.add(p[1])
            send_mouse(BUTTONS[p[1]][0])
        elif c == "u" and p[1] in BUTTONS and p[1] in self.held:
            self.held.discard(p[1])
            send_mouse(BUTTONS[p[1]][1])
        elif c == "s":
            send_mouse(WHEEL, data=int(p[1]))
        elif c == "h":
            send_mouse(HWHEEL, data=int(p[1]))
        elif c == "mons":
            self.mons = monitors()

    def feed(self, text):
        self.last = time.monotonic()
        for msg in text.split(";"):
            if msg:
                try:
                    self.handle(msg)
                except (ValueError, IndexError):
                    pass

    def release_all(self):
        for b in list(self.held):
            send_mouse(BUTTONS[b][1])
        self.held.clear()


# ---------------------------------------------------------------- mreza
def load_token():
    path = os.path.join(HERE, "token.txt")
    try:
        with open(path, encoding="utf-8") as f:
            t = f.read().strip()
            if t:
                return t
    except OSError:
        pass
    t = secrets.token_urlsafe(6)
    with open(path, "w", encoding="utf-8") as f:
        f.write(t)
    return t


TOKEN = load_token()


def ws_frame(payload, op=1):
    if isinstance(payload, str):
        payload = payload.encode()
    n = len(payload)
    if n < 126:
        head = bytes([0x80 | op, n])
    elif n < 65536:
        head = bytes([0x80 | op, 126]) + struct.pack(">H", n)
    else:
        head = bytes([0x80 | op, 127]) + struct.pack(">Q", n)
    return head + payload


def http(writer, code, text, body=b"", ctype="text/plain; charset=utf-8"):
    writer.write(f"HTTP/1.1 {code} {text}\r\nContent-Type: {ctype}\r\n"
                 f"Content-Length: {len(body)}\r\nCache-Control: no-store\r\n"
                 f"Connection: keep-alive\r\n\r\n".encode() + body)


# Rezervni nacin bez WebSocketa (ako antivirus/proxy blokira ws://): HTTP POST /in
HTTP_SESSION = None


async def http_watchdog():
    # ako telefon nestane usred povlacenja, pusti dugmad da mis ne ostane "zakljucan"
    while True:
        await asyncio.sleep(1)
        s = HTTP_SESSION
        if s and s.held and time.monotonic() - s.last > 2.5:
            s.release_all()


async def ws_session(reader, writer, key, peer):
    accept = base64.b64encode(hashlib.sha1((key + WS_GUID).encode()).digest()).decode()
    writer.write(("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\n"
                  f"Connection: Upgrade\r\nSec-WebSocket-Accept: {accept}\r\n\r\n").encode())
    mons = monitors()
    writer.write(ws_frame(json.dumps({"type": "hello", "monitors": mons})))
    await writer.drain()
    s = Session(mons)
    print(f"[+] Telefon povezan: {peer}")
    try:
        while True:
            b1, b2 = await reader.readexactly(2)
            op, n = b1 & 0x0F, b2 & 0x7F
            if n == 126:
                n = struct.unpack(">H", await reader.readexactly(2))[0]
            elif n == 127:
                n = struct.unpack(">Q", await reader.readexactly(8))[0]
            if n > 65536:
                break
            mask = await reader.readexactly(4) if b2 & 0x80 else b"\0\0\0\0"
            data = bytearray(await reader.readexactly(n))
            for i in range(n):
                data[i] ^= mask[i & 3]
            if op == 8:
                break
            if op == 9:
                writer.write(ws_frame(bytes(data), 0xA))
                continue
            if op == 1:
                s.feed(data.decode(errors="ignore"))
    except (asyncio.IncompleteReadError, ConnectionError, OSError):
        pass
    except Exception as e:
        print("[!] Greska:", repr(e))
    finally:
        s.release_all()
        print(f"[-] Telefon odspojen: {peer}")


async def handle(reader, writer):
    sock = writer.get_extra_info("socket")
    peer = writer.get_extra_info("peername")
    try:
        sock.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
    except Exception:
        pass
    global HTTP_SESSION
    try:
        while True:  # keep-alive: vise zahtjeva na istoj vezi
            head = await asyncio.wait_for(reader.readuntil(b"\r\n\r\n"), 60)
            lines = head.decode("latin-1").split("\r\n")
            _method, target, _ver = lines[0].split(" ", 2)
            hdr = {}
            for line in lines[1:]:
                if ":" in line:
                    k, v = line.split(":", 1)
                    hdr[k.strip().lower()] = v.strip()
            n = int(hdr.get("content-length", "0") or 0)
            if n > 65536:
                break
            body = await reader.readexactly(n) if n else b""
            url = urlparse(target)
            token_ok = secrets.compare_digest(parse_qs(url.query).get("t", [""])[0], TOKEN)

            if not token_ok and url.path in ("/", "/index.html", "/ws", "/in", "/hello"):
                http(writer, 403, "Forbidden",
                     "Pogresan ili nedostaje token. Otvori tacan link koji je ispisan na PC-u.".encode())
                await writer.drain()
                break
            if url.path == "/ws" and hdr.get("upgrade", "").lower() == "websocket":
                await ws_session(reader, writer, hdr.get("sec-websocket-key", ""), peer)
                break
            if url.path == "/in":
                if HTTP_SESSION is None:
                    HTTP_SESSION = Session(monitors())
                HTTP_SESSION.feed(body.decode(errors="ignore"))
                http(writer, 200, "OK")
            elif url.path == "/hello":
                mons = monitors()
                if HTTP_SESSION is None:
                    HTTP_SESSION = Session(mons)
                    print(f"[+] Telefon povezan (HTTP nacin): {peer}")
                HTTP_SESSION.mons = mons
                http(writer, 200, "OK", json.dumps({"type": "hello", "monitors": mons}).encode(),
                     "application/json")
            elif url.path in ("/", "/index.html"):
                with open(os.path.join(ASSETS, "index.html"), "rb") as f:
                    http(writer, 200, "OK", f.read(), "text/html; charset=utf-8")
            else:
                http(writer, 404, "Not Found")
            await writer.drain()
    except Exception:
        pass
    finally:
        try:
            writer.close()
        except Exception:
            pass


class Discovery(asyncio.DatagramProtocol):
    """Android app salje 'PENMOUSE?' broadcast na UDP PORT+1, a PC odgovara.
    Odgovor NE sadrzi tajni kod - njega korisnik upise jednom u aplikaciju."""

    def connection_made(self, transport):
        self.transport = transport

    def datagram_received(self, data, addr):
        if data.strip() == b"PENMOUSE?":
            self.transport.sendto(f"PENMOUSE {PORT} {socket.gethostname()}".encode(), addr)


def lan_ips():
    ips = []
    try:  # UDP "connect" ne salje nista, samo bira mreznu karticu
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("10.255.255.255", 1))
        ips.append(s.getsockname()[0])
        s.close()
    except OSError:
        pass
    try:
        for ip in socket.gethostbyname_ex(socket.gethostname())[2]:
            if ip not in ips and not ip.startswith("127."):
                ips.append(ip)
    except OSError:
        pass
    return ips or ["127.0.0.1"]


async def main():
    try:
        server = await asyncio.start_server(handle, "0.0.0.0", PORT)
    except OSError as e:
        sys.exit(f"Port {PORT} je zauzet ({e}). Pokreni sa drugim portom: set PENMOUSE_PORT=8790")
    try:
        await asyncio.get_running_loop().create_datagram_endpoint(
            Discovery, local_addr=("0.0.0.0", PORT + 1))
    except OSError as e:
        print(f"(Automatsko pronalazenje iskljuceno: UDP {PORT + 1} zauzet - {e})")
    urls = [f"http://{ip}:{PORT}/?t={TOKEN}" for ip in lan_ips()]
    print("=" * 60)
    print(f"  PenMouse radi.   KOD ZA APLIKACIJU:  {TOKEN}")
    print()
    print("  Android app: otvori PenMouse na telefonu (isti Wi-Fi), upisi kod.")
    print("  Ili u Chrome-u na telefonu otvori:")
    for u in urls:
        print("   ", u)
    print("  Ako Windows pita za Firewall -> dozvoli za Private mreze.")
    print("  Zatvaranje: Ctrl+C")
    print("=" * 60)
    try:
        import qrcode  # opcionalno: py -m pip install qrcode
        qr = qrcode.QRCode(border=1)
        qr.add_data(urls[0])
        qr.print_ascii(invert=True)
    except Exception:
        pass
    asyncio.ensure_future(http_watchdog())
    async with server:
        await server.serve_forever()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
    except SystemExit as e:
        print(e)
        if getattr(sys, "frozen", False):
            try:
                input("Pritisni Enter za izlaz...")
            except EOFError:
                pass
