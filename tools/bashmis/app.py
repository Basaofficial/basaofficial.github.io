"""Bash Mis: upravljanje Windows misem pokretima ruke ispred kamere."""
import atexit
import base64
import ctypes
import json
import os
import sys
import threading
import time
import traceback

import geste

VERSION = "1.1.0"
IME = "Bash Miš"
TU = getattr(sys, "_MEIPASS", os.path.dirname(os.path.abspath(__file__)))
PODACI = os.path.join(os.environ.get("APPDATA") or os.path.expanduser("~"), "BashMis")
FAJL = os.path.join(PODACI, "postavke.json")
# ime: (pocetno, najmanje, najvece) ili (pocetno, dozvoljene vrijednosti)
POSTAVKE = {"kamera": (0, 0, 9), "brzina": (1.0, 0.3, 2.5), "mirnoca": (0.5, 0.0, 1.0),
            "klik": (0.28, 0.18, 0.42), "saka": ("drzi", ("drzi", "tocak")), "slika": (True, (True, False))}


def ispravna(k, v):
    d = POSTAVKE[k]
    if isinstance(d[1], tuple):
        return v if v in d[1] else d[0]
    try:
        return type(d[0])(min(max(float(v), d[1]), d[2]))
    except (TypeError, ValueError):
        return d[0]


def ucitaj():
    try:
        with open(FAJL, encoding="utf-8") as f:
            s = json.load(f)
    except (OSError, ValueError):
        s = {}
    if not isinstance(s, dict):
        s = {}
    return {k: ispravna(k, s.get(k, d[0])) for k, d in POSTAVKE.items()}


class Pratilac:
    """Nit koja cita kameru, prepoznaje ruku i pomjera mis."""

    def __init__(self, mis):
        self.p = ucitaj()
        self.u = geste.Upravljac(mis)
        self.nit = None
        self.kraj = threading.Event()
        self.brava = threading.RLock()
        self.pogled = {}
        self.greska = ""

    def radi(self):
        return bool(self.nit and self.nit.is_alive() and not self.kraj.is_set())

    def pokreni(self):
        with self.brava:
            if self.radi():
                return
            if self.nit:
                self.nit.join(10)       # prethodna nit mora pustiti kameru
                if self.nit.is_alive():
                    self.greska = "Kamera se još gasi. Pokušaj ponovo za koji trenutak."
                    return
            self.kraj.clear()
            self.greska = ""
            self.nit = threading.Thread(target=self._nit, daemon=True)
            self.nit.start()

    def zaustavi(self):
        self.kraj.set()
        nit = self.nit
        if nit and nit is not threading.current_thread():
            nit.join(3)
        self.u.otpusti()

    def _nit(self):
        try:
            self._petlja()
        except Exception as e:
            traceback.print_exc()
            self.greska = str(e) or type(e).__name__
        finally:
            self.kraj.set()
            self.u.stop()
            self.pogled = {}

    def _petlja(self):
        import cv2
        kam = cv2.VideoCapture(self.p["kamera"], cv2.CAP_DSHOW if os.name == "nt" else cv2.CAP_ANY)
        try:
            if not kam.isOpened():
                raise RuntimeError("Kamera se ne može otvoriti. Provjeri da li je koristi druga aplikacija "
                                   "(Teams, Zoom, Discord) i da li je dozvoljena u Windows postavkama privatnosti.")
            kam.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
            kam.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
            kam.set(cv2.CAP_PROP_BUFFERSIZE, 1)
            with napravi_model() as model:
                self._kadrovi(cv2, kam, model)
        finally:
            kam.release()

    def _kadrovi(self, cv2, kam, model):
        import mediapipe as mp
        pocetak, zadnji_ms, promasaji, fps, proslo = time.perf_counter(), -1, 0, 0.0, None
        while not self.kraj.is_set():
            ok, slika = kam.read()
            t = time.perf_counter()
            if not ok:
                promasaji += 1
                if promasaji > 30:
                    raise RuntimeError("Kamera je prestala slati sliku.")
                time.sleep(0.03)
                continue
            promasaji = 0
            slika = cv2.flip(slika, 1)          # kao ogledalo
            v, s = slika.shape[:2]
            zadnji_ms = max(zadnji_ms + 1, int((t - pocetak) * 1000))
            r = model.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB,
                                                data=cv2.cvtColor(slika, cv2.COLOR_BGR2RGB)), zadnji_ms)
            if self.kraj.is_set():
                return
            p = self.p
            self.u.podesi(p["brzina"], p["mirnoca"], p["saka"])
            tacke, poza, vrh, zglob = [], geste.NEMA, None, None
            if r.hand_landmarks:
                tacke = [(a.x, a.y) for a in r.hand_landmarks[0]]
                poza = geste.prepoznaj([(a.x, a.y, a.z) for a in r.hand_world_landmarks[0]], p["klik"],
                                       self.u.kandidat == geste.SPOJENI)
                vrh, zglob = ((tacke[i][0] * s / v, tacke[i][1]) for i in (8, 5))
            stanje = self.u.korak(poza, vrh, zglob, t)
            if proslo:
                fps += 0.1 * (1 / max(t - proslo, 1e-3) - fps)
            proslo = t
            jpg = ""
            if p["slika"]:
                jpg = base64.b64encode(cv2.imencode(".jpg", slika, [cv2.IMWRITE_JPEG_QUALITY, 60])[1]).decode()
            self.pogled = {"tacke": tacke, "stanje": stanje, "fps": round(fps), "slika": jpg, "odnos": s / v}


def napravi_model():
    import mediapipe as mp
    V = mp.tasks.vision
    # model se cita u memoriju: putanje s č, š, ž u korisnickom imenu tako ne smetaju
    with open(os.path.join(TU, "hand_landmarker.task"), "rb") as f:
        model = f.read()
    return V.HandLandmarker.create_from_options(V.HandLandmarkerOptions(
        base_options=mp.tasks.BaseOptions(model_asset_buffer=model), running_mode=V.RunningMode.VIDEO, num_hands=1,
        min_hand_detection_confidence=0.6, min_hand_presence_confidence=0.6, min_tracking_confidence=0.6))


class Api:
    def __init__(self, pratilac):
        self._p = pratilac

    def pocetak(self):
        return {"postavke": self._p.p, "verzija": VERSION}

    def prekidac(self):
        prebaci(self._p)

    def stanje(self):
        return {"radi": self._p.radi(), "greska": self._p.greska, **self._p.pogled}

    def postavi(self, ime, vrijednost):
        if ime not in POSTAVKE:
            return
        p = self._p
        p.p = {**p.p, ime: ispravna(ime, vrijednost)}
        os.makedirs(PODACI, exist_ok=True)
        with open(FAJL, "w", encoding="utf-8") as f:
            json.dump(p.p, f)
        if ime == "kamera" and p.radi():
            p.zaustavi()
            p.pokreni()


def prebaci(p):
    p.zaustavi() if p.radi() else p.pokreni()


def precica(p):
    """Ctrl+Alt+M pali i gasi upravljanje iz bilo kojeg programa."""
    from ctypes import wintypes
    u = ctypes.WinDLL("user32")
    if not u.RegisterHotKey(None, 1, 0x1 | 0x2 | 0x4000, ord("M")):
        return
    msg = wintypes.MSG()
    while u.GetMessageW(ctypes.byref(msg), None, 0, 0) > 0:
        if msg.message == 0x0312:
            prebaci(p)


def selftest(izvjestaj):
    """Provjera gotovog .exe fajla na GitHubu: model, mis i prozor se moraju ucitati."""
    try:
        import cv2
        import numpy as np
        import mediapipe as mp
        import webview  # noqa: F401
        from mis_win import Mis, U
        with napravi_model() as m:
            r = m.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB,
                                            data=np.zeros((480, 640, 3), np.uint8)), 1)
            assert not r.hand_landmarks
        assert cv2.imencode(".jpg", np.zeros((9, 9, 3), np.uint8))[0]
        assert os.path.exists(os.path.join(TU, "ui", "index.html"))
        mis = Mis()
        for cilj in ((200, 150), (333, 271)):
            mis.pomjeri(*cilj)
            time.sleep(0.1)
            x, y = mis.pos()
            assert abs(x - cilj[0]) <= 1 and abs(y - cilj[1]) <= 1, f"mis je na {x},{y}, a treba {cilj}"
        U.GetAsyncKeyState.restype = ctypes.c_short
        mis.drzi()
        time.sleep(0.1)
        dolje = U.GetAsyncKeyState(1) < 0
        mis.pusti()
        time.sleep(0.1)
        assert dolje and U.GetAsyncKeyState(1) >= 0, "drzanje lijevog klika ne radi"
        mis.zvuk(1)
        mis.zvuk(-1)
        tekst, kod = "OK", 0
    except Exception:
        tekst, kod = traceback.format_exc(), 1
    with open(izvjestaj, "w", encoding="utf-8") as f:
        f.write(tekst)
    return kod


def main():
    if os.name != "nt":
        sys.exit("Bash Mis radi samo na Windowsu.")
    import mis_win
    mis_win.dpi()
    if "--selftest" in sys.argv:
        sys.exit(selftest(sys.argv[-1]))
    import webview
    p = Pratilac(mis_win.Mis())
    atexit.register(p.u.otpusti)
    threading.Thread(target=precica, args=(p,), daemon=True).start()
    webview.create_window(IME, os.path.join(TU, "ui", "index.html"), js_api=Api(p), width=1060, height=760,
                          min_size=(760, 600), background_color="#000000")
    try:
        webview.start()
    finally:
        p.zaustavi()


if __name__ == "__main__":
    main()
