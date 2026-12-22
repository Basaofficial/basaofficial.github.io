"""Prenos pjesama s računara na telefon preko Wi-Fi-ja.

Server radi samo dok je otvoren prozor s QR kodom i daje isključivo izabrane pjesme,
i to samo onome ko ima nasumični kod iz QR-a.
"""
import html
import json
import os
import secrets
import socket
import threading
import time
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

IDLE = 30 * 60      # ugasi se sam poslije 30 min bez aktivnosti


def _private(ip: str) -> bool:
    a = ip.split(".")
    return len(a) == 4 and (a[0] == "10" or a[:2] == ["192", "168"] or (a[0] == "172" and 16 <= int(a[1]) <= 31))


def lan_ips() -> list[str]:
    """Adrese računara u kućnoj mreži; prva je ona preko koje ide internet."""
    out = []
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("192.0.2.1", 9))     # ništa se ne šalje, samo se vidi koja kartica bi se koristila
            out.append(s.getsockname()[0])
    except OSError:
        pass
    try:
        out += [i[4][0] for i in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET)]
    except OSError:
        pass
    return [ip for ip in dict.fromkeys(out) if _private(ip)]


PAGE = """<!DOCTYPE html><html lang="bs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Bash Tonal prenos</title><style>
body{margin:0;background:#0a0a0f;color:#f2f2f5;font:16px/1.45 system-ui,sans-serif;padding:26px 18px 60px;max-width:640px;margin:auto}
h1{font-size:26px;margin:0 0 4px}p{color:#9a9aab;margin:0 0 20px}
.b{display:block;text-align:center;background:linear-gradient(135deg,#7c5cff,#22d3a6);color:#fff;font-weight:700;padding:16px;border-radius:30px;text-decoration:none;margin:0 0 26px}
a.f{display:flex;justify-content:space-between;gap:12px;padding:12px 0;border-bottom:1px solid #2a2a35;color:inherit;text-decoration:none}
a.f small{color:#9a9aab;white-space:nowrap}a.f span{overflow:hidden;text-overflow:ellipsis}</style></head><body>
<h1>%(name)s</h1><p>%(count)s s računara</p>
<a class="b" href="intent://prenos?%(query)s#Intent;scheme=bashtonal;package=com.basa.bashtonal;end">Otvori u Bash Tonalu</a>
<p>Nemaš Bash Tonal na ovom telefonu? Dodirni pjesmu da je skineš.</p>%(rows)s</body></html>"""


class Share:
    def __init__(self, name: str, files: list[tuple[str, dict]], host: str = ""):
        """files: [(putanja, podaci o pjesmi)]"""
        self.name, self.files = name, files
        self.token = secrets.token_urlsafe(12)
        self.done: set[int] = set()
        self.seen = False
        self.ips = lan_ips()
        if not self.ips and not host:
            raise RuntimeError("Računar nije spojen na mrežu. Spoji ga na isti Wi-Fi kao telefon.")
        self.host = host or self.ips[0]
        self.last = time.time()
        share = self

        class Handler(_Handler):
            pass
        Handler.share = share
        self.srv = ThreadingHTTPServer(("0.0.0.0", 0), Handler)
        self.srv.daemon_threads = True
        self.port = self.srv.server_address[1]
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        threading.Thread(target=self._watch, daemon=True).start()

    alive = True

    def _watch(self):
        while self.alive:
            time.sleep(5)
            if time.time() - self.last > IDLE:
                self.stop()

    def stop(self):
        if self.alive:
            self.alive = False
            self.srv.shutdown()
            self.srv.server_close()

    def url(self, host="") -> str:
        return f"http://{host or self.host}:{self.port}/p/{self.token}/"

    def info(self) -> dict:
        return {"alive": self.alive, "url": self.url(), "ips": self.ips, "host": self.host, "name": self.name,
                "count": len(self.files), "done": len(self.done), "seen": self.seen,
                "size": sum(m["size"] for _, m in self.files)}


class _Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    timeout = 60
    share: Share

    def log_message(self, *a):
        pass

    def _send(self, code, data: bytes, ctype):
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Referrer-Policy", "no-referrer")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        s = self.share
        parts = urllib.parse.urlsplit(self.path).path.split("/")     # /p/<kod>/...
        if len(parts) < 4 or parts[1] != "p" or not secrets.compare_digest(parts[2].encode(), s.token.encode()):
            return self._send(404, b"Not found", "text/plain")
        s.last, s.seen = time.time(), True
        what = parts[3]
        if what == "":
            return self._send(200, self._page().encode("utf-8"), "text/html; charset=utf-8")
        if what == "list.json":
            data = {"name": s.name, "tracks": [dict(m, i=i) for i, (_, m) in enumerate(s.files)]}
            return self._send(200, json.dumps(data, ensure_ascii=False).encode("utf-8"), "application/json; charset=utf-8")
        if what == "f" and len(parts) == 5 and parts[4].isdigit() and int(parts[4]) < len(s.files):
            return self._file(int(parts[4]))
        self._send(404, b"Not found", "text/plain")

    def _page(self) -> str:
        s = self.share
        rows = "".join(f'<a class="f" href="f/{i}" download><span>{html.escape(os.path.basename(p))}</span>'
                       f'<small>{m["size"] / 1048576:.1f} MB</small></a>' for i, (p, m) in enumerate(s.files))
        q = urllib.parse.urlencode({"h": s.host, "p": s.port, "t": s.token})
        return PAGE % {"name": html.escape(s.name), "count": f"Pjesama: {len(s.files)}", "query": html.escape(q), "rows": rows}

    def _file(self, i: int):
        path, meta = self.share.files[i]
        try:
            f = open(path, "rb")
        except OSError:
            return self._send(404, b"Not found", "text/plain")
        with f:
            size = os.fstat(f.fileno()).st_size
            self.send_response(200)
            self.send_header("Content-Type", meta["mime"])
            self.send_header("Content-Length", str(size))
            self.send_header("Content-Disposition", "attachment; filename*=UTF-8''" + urllib.parse.quote(os.path.basename(path)))
            self.end_headers()
            try:
                while True:
                    b = f.read(1 << 18)
                    if not b:
                        break
                    self.wfile.write(b)
                    self.share.last = time.time()
                self.share.done.add(i)
            except OSError:
                self.close_connection = True
