"""Bash Mis: prepoznavanje gesta i logika misa. Bez kamere i bez Windowsa, da se moze testirati."""
import math
from collections import deque

NEMA, KAZIPRST, SPOJENI, L_OBLIK, SAKA, PAUZA, V_ZNAK = "nema", "kaziprst", "spojeni", "l", "saka", "pauza", "v"

# koliko dugo (s) gesta mora trajati prije nego sto se prihvati
TRAJANJE = {NEMA: 0.35, KAZIPRST: 0.06, SPOJENI: 0.05, L_OBLIK: 0.25, SAKA: 0.09, PAUZA: 0.10, V_ZNAK: 0.30}
ZVUK_KORAK = 0.01      # pomak ruke (u visinama slike) za jedan korak zvuka, tj. 2% u Windowsu


def _d(a, b):
    return math.dist(a, b)


def _ugao(u, v):
    n = math.hypot(*u) * math.hypot(*v)
    if n == 0:
        return 0.0
    return math.degrees(math.acos(max(-1.0, min(1.0, sum(a * b for a, b in zip(u, v)) / n))))


def prepoznaj(p, prag_klika=0.28, vec_spojeni=False):
    """p: 21 tacka sake (x, y, z) u metrima (MediaPipe world landmarks). Sve mjere su u odnosu na dlan."""
    dlan = _d(p[0], p[9]) or 1e-6
    kaz, sre, dom, mali = (_d(p[m + 3], p[m]) / dlan for m in (5, 9, 13, 17))
    palac_van = _d(p[4], p[5]) / dlan
    ostali_skupljeni = sre < 0.6 and dom < 0.6 and mali < 0.6

    if kaz < 0.45 and ostali_skupljeni:
        # palac gore (ispruzen palac) nije saka
        return SAKA if palac_van < 0.6 else PAUZA
    # jednom spojeni prsti se smatraju spojenim dok se jasno ne razdvoje
    if _d(p[4], p[8]) / dlan < prag_klika + (0.12 if vec_spojeni else 0):
        return SPOJENI
    if kaz >= 0.6 and ostali_skupljeni:
        palac = [a - b for a, b in zip(p[4], p[2])]
        prst = [a - b for a, b in zip(p[8], p[5])]
        return L_OBLIK if palac_van > 0.7 and _ugao(palac, prst) > 50 else KAZIPRST
    if kaz >= 0.6 and sre >= 0.75 and dom < 0.65 and mali < 0.6:
        return V_ZNAK
    return PAUZA


class OneEuro:
    """Filter: smiruje drhtanje kad ruka miruje, a ne kasni kad se brzo krece."""

    def __init__(self, mincut=1.2, beta=6.0):
        self.mincut, self.beta = mincut, beta
        self.reset()

    def reset(self):
        self.x = self.t = None
        self.dx = 0.0

    @staticmethod
    def _alfa(cut, dt):
        r = 2 * math.pi * cut * dt
        return r / (r + 1)

    def __call__(self, x, t):
        if self.x is None or t <= self.t:
            self.x, self.t = x, t
            return x
        dt = t - self.t
        a = self._alfa(1.0, dt)
        self.dx += a * ((x - self.x) / dt - self.dx)
        self.x += self._alfa(self.mincut + self.beta * abs(self.dx), dt) * (x - self.x)
        self.t = t
        return self.x


class Upravljac:
    """Pretvara geste u pokrete misa. `mis` ima: pos, pomjeri, klik, drzi, pusti, tocak, zvuk, visina."""

    def __init__(self, mis, brzina=1.0, mirnoca=0.5, saka="drzi"):
        self.mis = mis
        self.fx, self.fy = OneEuro(), OneEuro()
        self.podesi(brzina, mirnoca, saka)
        self.stanje, self.kandidat, self.od, self.stanje_od = NEMA, NEMA, 0.0, 0.0
        self.zadnja = None          # zadnja filtrirana tacka ruke
        self.kursor = None          # polozaj s decimalama
        self.historija = deque(maxlen=60)
        self.drzim = False
        self.klik_spreman = self.desni_spreman = False
        self.zadnji_klik = None     # (vrijeme, x, y)
        self.tocak_ostatak = self.zvuk_ostatak = 0.0

    def podesi(self, brzina, mirnoca, saka):
        self.brzina, self.saka = brzina, saka
        self.fx.mincut = self.fy.mincut = 3.0 - 2.6 * mirnoca

    def otpusti(self):
        """Uvijek sigurno: pusta lijevi klik ako je drzan."""
        if self.drzim:
            self.drzim = False
            self.mis.pusti()

    def stop(self):
        self.otpusti()
        self.stanje = self.kandidat = NEMA
        self._sidro()

    def _sidro(self):
        self.zadnja = None
        self.fx.reset()
        self.fy.reset()

    def _vrati_kursor(self, t):
        """Pravljenje geste malo povuce kursor; vrati ga gdje je bio trenutak ranije."""
        for tt, x, y in reversed(self.historija):
            if tt <= t:
                self.mis.pomjeri(x, y)
                return
        if self.historija:
            self.mis.pomjeri(*self.historija[0][1:])

    def _pomak(self, tacka, t):
        x, y = self.fx(tacka[0], t), self.fy(tacka[1], t)
        if self.zadnja is None:
            self.zadnja = (x, y, t)
            return 0.0, 0.0
        dx, dy, dt = x - self.zadnja[0], y - self.zadnja[1], max(t - self.zadnja[2], 1e-3)
        self.zadnja = (x, y, t)
        # sporo = precizno, brzo = dalje (kao touchpad)
        ubrzanje = 0.6 + min(math.hypot(dx, dy) / dt, 1.5) * 0.9
        k = self.mis.visina() * 2.0 * self.brzina * ubrzanje
        return dx * k, dy * k

    def _pomjeri(self, tacka, t):
        dx, dy = self._pomak(tacka, t)
        px, py = self.mis.pos()
        # ako je pravi mis u medjuvremenu pomjeren, nastavi od njega
        if self.kursor is None or abs(self.kursor[0] - px) > 3 or abs(self.kursor[1] - py) > 3:
            self.kursor = (px, py)
        self.kursor = self.mis.pomjeri(self.kursor[0] + dx, self.kursor[1] + dy)
        self.historija.append((t, *self.kursor))

    def _tocak(self, tacka, t):
        _, dy = self._pomak(tacka, t)
        self.tocak_ostatak += dy * 1.5      # sadrzaj prati ruku, kao prst na telefonu
        n = int(self.tocak_ostatak)
        if n:
            self.tocak_ostatak -= n
            self.mis.tocak(n)

    def _zvuk(self, tacka, t):
        y = self.fy(tacka[1], t)
        if self.zadnja is not None:
            self.zvuk_ostatak += (self.zadnja[1] - y) / ZVUK_KORAK      # ruka gore = glasnije
        self.zadnja = (tacka[0], y, t)
        n = int(self.zvuk_ostatak)
        if n:
            self.zvuk_ostatak -= n
            self.mis.zvuk(n)

    def _prelaz(self, novo, t):
        staro, self.stanje, self.stanje_od = self.stanje, novo, t
        prije = self.od - 0.08
        if staro == SAKA:
            self.otpusti()
        self._sidro()
        if novo == SPOJENI and self.klik_spreman:
            z = self.zadnji_klik
            x, y = self.mis.pos()
            if z and t - z[0] < 0.7 and math.hypot(x - z[1], y - z[2]) < 60:
                self.mis.pomjeri(z[1], z[2])    # dupli klik mora pasti na isto mjesto
            else:
                self._vrati_kursor(prije)
            self.mis.klik("lijevi")
            self.zadnji_klik = (t, *self.mis.pos())
        elif novo == L_OBLIK and self.desni_spreman and not (self.zadnji_klik and t - self.zadnji_klik[0] < 0.6):
            self._vrati_kursor(prije)
            self.mis.klik("desni")
            self.desni_spreman = False
        elif novo == SAKA:
            self.klik_spreman = False
            self._vrati_kursor(prije)
            self.tocak_ostatak = 0.0
            if self.saka == "drzi":
                self.drzim = True
                self.mis.drzi()
        elif novo == V_ZNAK:
            self.zvuk_ostatak = 0.0
        elif novo == NEMA:
            self.klik_spreman = self.desni_spreman = False
        self.historija.clear()

    def korak(self, poza, vrh, zglob, t):
        """Jedan kadar. vrh = vrh kaziprsta, zglob = korijen kaziprsta (oba u visinama slike)."""
        if poza != self.kandidat:
            self.kandidat, self.od = poza, t
        if poza != self.stanje and t - self.od >= TRAJANJE[poza]:
            self._prelaz(poza, t)
        # klik i desni klik se naoruzaju tek kad je ruka mirno u drugoj pozi:
        # otvaranje sake ili odvajanje palca tako ne napravi slucajan klik
        if t - self.stanje_od > 0.15:
            if self.stanje in (KAZIPRST, PAUZA, L_OBLIK, V_ZNAK):
                self.klik_spreman = True
            if self.stanje == KAZIPRST:
                self.desni_spreman = True
        if poza != self.stanje:
            return self.stanje
        if poza == KAZIPRST:
            self._pomjeri(vrh, t)
        elif poza == SAKA:
            (self._pomjeri if self.saka == "drzi" else self._tocak)(zglob, t)
        elif poza == V_ZNAK:
            self._zvuk(zglob, t)
        return self.stanje
