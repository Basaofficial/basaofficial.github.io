"""Windows mis preko SendInput (bez dodatnih biblioteka)."""
import ctypes
from ctypes import wintypes as w

U = ctypes.WinDLL("user32", use_last_error=True)

MOVE, LDOWN, LUP, RDOWN, RUP, WHEEL, VDESK, ABS = 0x1, 0x2, 0x4, 0x8, 0x10, 0x800, 0x4000, 0x8000


class MOUSEINPUT(ctypes.Structure):
    _fields_ = [("dx", w.LONG), ("dy", w.LONG), ("mouseData", w.DWORD), ("dwFlags", w.DWORD),
                ("time", w.DWORD), ("dwExtraInfo", ctypes.c_size_t)]


class INPUT(ctypes.Structure):
    # MOUSEINPUT je najveci clan unije, pa je velicina strukture ispravna
    _fields_ = [("type", w.DWORD), ("mi", MOUSEINPUT)]


U.SendInput.argtypes = (w.UINT, ctypes.POINTER(INPUT), ctypes.c_int)
U.SendInput.restype = w.UINT
U.keybd_event.argtypes = (w.BYTE, w.BYTE, w.DWORD, ctypes.c_size_t)


def dpi():
    """Prave tacke ekrana i kad je Windows skaliran na 125% ili 150%."""
    try:
        ctypes.WinDLL("shcore").SetProcessDpiAwareness(2)
    except OSError:
        U.SetProcessDPIAware()


def _salji(*dogadjaji):
    niz = (INPUT * len(dogadjaji))(*(INPUT(0, MOUSEINPUT(dx, dy, data & 0xFFFFFFFF, fl, 0, 0))
                                     for dx, dy, data, fl in dogadjaji))
    return U.SendInput(len(niz), niz, ctypes.sizeof(INPUT))


class Mis:
    def visina(self):
        return U.GetSystemMetrics(1)

    def pos(self):
        p = w.POINT()
        U.GetCursorPos(ctypes.byref(p))
        return p.x, p.y

    def pomjeri(self, x, y):
        vx, vy, vw, vh = (U.GetSystemMetrics(i) for i in (76, 77, 78, 79))    # svi monitori
        x, y = min(max(x, vx), vx + vw - 1), min(max(y, vy), vy + vh - 1)
        _salji((round((x - vx) * 65535 / max(vw - 1, 1)), round((y - vy) * 65535 / max(vh - 1, 1)), 0,
                MOVE | ABS | VDESK))
        return x, y

    def klik(self, koji):
        a, b = (LDOWN, LUP) if koji == "lijevi" else (RDOWN, RUP)
        _salji((0, 0, 0, a), (0, 0, 0, b))

    def drzi(self):
        _salji((0, 0, 0, LDOWN))

    def pusti(self):
        _salji((0, 0, 0, LUP))

    def tocak(self, n):
        _salji((0, 0, n, WHEEL))

    def zvuk(self, n):
        """Tipke za jacinu zvuka: svaki pritisak je 2%, a Windows sam pokaze jacinu na ekranu."""
        tipka = 0xAF if n > 0 else 0xAE
        for _ in range(min(abs(n), 50)):
            U.keybd_event(tipka, 0, 1, 0)
            U.keybd_event(tipka, 0, 1 | 2, 0)
