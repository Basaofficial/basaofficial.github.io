"""Testovi gesta i logike misa: python proba.py (ne treba kamera ni Windows)."""
import unittest

import geste as g

# 21 tacka prave ruke, izmjerene modelom
KAZIPRST = [[0.0169, 0.0863, 0.0358], [0.0419, 0.0567, 0.0195], [0.0504, 0.0318, 0.0023], [0.0433, 0.009, -0.025], [0.016, 0.005, -0.0369], [0.0245, -0.0135, 0.0041], [0.0248, -0.0413, -0.0029], [0.0259, -0.0619, -0.0102], [0.0231, -0.0797, -0.0315], [0.0007, -0.006, 0.0049], [0.0077, -0.017, -0.0297], [0.0175, 0.009, -0.0369], [0.0145, 0.0175, -0.0113], [-0.0181, 0.0061, -0.0027], [-0.0102, 0.0053, -0.0347], [0.0044, 0.0284, -0.033], [0.0039, 0.0361, -0.0075], [-0.0318, 0.0299, -0.0089], [-0.024, 0.0215, -0.0276], [-0.0085, 0.0319, -0.0324], [-0.0129, 0.0387, -0.0172]]
SAKA = [[-0.0086, 0.0817, 0.0061], [0.0273, 0.0619, -0.0087], [0.0499, 0.0354, -0.0167], [0.0503, 0.0052, -0.0289], [0.0156, -0.0063, -0.0317], [0.0292, -0.0025, 0.0012], [0.0345, -0.0176, -0.0208], [0.034, -0.0059, -0.0257], [0.0287, 0.0111, -0.0094], [0.0015, -0.0048, 0.0056], [0.0105, -0.0197, -0.027], [0.0132, 0.0071, -0.0348], [0.014, 0.0117, -0.004], [-0.0199, -0.0007, -0.0003], [-0.0109, -0.0085, -0.0287], [-0.0053, 0.0127, -0.0342], [-0.0027, 0.0217, -0.0117], [-0.0388, 0.0119, -0.0076], [-0.0308, 0.0011, -0.0227], [-0.0183, 0.0139, -0.0328], [-0.0242, 0.0225, -0.0236]]

V_ZNAK = [[0.013, 0.0916, 0.0112], [0.0373, 0.0638, -0.01], [0.0398, 0.0371, -0.0291], [0.0188, 0.0124, -0.0487], [-0.0129, 0.001, -0.0445], [0.0257, -0.008, -0.0058], [0.028, -0.0381, -0.0104], [0.0301, -0.0599, -0.0146], [0.0273, -0.078, -0.0327], [0.0013, -0.005, 0.0056], [-0.0024, -0.0446, -0.0038], [-0.0092, -0.0663, -0.0216], [-0.0093, -0.0893, -0.0374], [-0.0175, 0.0037, 0.0047], [-0.022, -0.01, -0.0237], [-0.0129, 0.0083, -0.0377], [-0.0002, 0.0268, -0.0373], [-0.0349, 0.0223, -0.0003], [-0.0359, 0.0107, -0.0173], [-0.0236, 0.0187, -0.0284], [-0.0137, 0.0335, -0.026]]


def palac(p, vrh):
    """Ista ruka, a palac ispruzen prema zadatoj tacki."""
    p = [list(a) for a in p]
    p[4] = list(vrh)
    p[3] = [(a + b) / 2 for a, b in zip(p[2], vrh)]
    return p


SPOJENI = palac(KAZIPRST, [KAZIPRST[8][0] + 0.012, KAZIPRST[8][1] + 0.008, KAZIPRST[8][2]])
L = palac(KAZIPRST, [KAZIPRST[2][0] + 0.055, KAZIPRST[2][1] - 0.01, KAZIPRST[2][2]])
PALAC_GORE = palac(SAKA, [SAKA[2][0] + 0.03, SAKA[2][1] - 0.075, SAKA[2][2]])


class LazniMis:
    def __init__(self):
        self.x, self.y, self.log = 500, 500, []

    def visina(self):
        return 1000

    def pos(self):
        return round(self.x), round(self.y)

    def pomjeri(self, x, y):
        self.x, self.y = min(max(x, 0), 1919), min(max(y, 0), 999)
        return self.x, self.y

    def klik(self, k):
        self.log.append(k)

    def drzi(self):
        self.log.append("dolje")

    def pusti(self):
        self.log.append("gore")

    def tocak(self, n):
        self.log.append(n)

    def zvuk(self, n):
        self.log.append(("zvuk", n))


class Poze(unittest.TestCase):
    def test_poze(self):
        for tacke, ocekivano in ((KAZIPRST, g.KAZIPRST), (SAKA, g.SAKA), (SPOJENI, g.SPOJENI), (L, g.L_OBLIK),
                                 (PALAC_GORE, g.PAUZA), (V_ZNAK, g.V_ZNAK)):
            self.assertEqual(g.prepoznaj(tacke), ocekivano)


class Logika(unittest.TestCase):
    def setUp(self):
        self.mis, self.t, self.p = LazniMis(), 0.0, [0.5, 0.5]
        self.u = g.Upravljac(self.mis)

    def radi(self, poza, sek, dx=0.0, dy=0.0):
        n = round(sek * 30)
        for _ in range(n):
            self.t += 1 / 30
            self.p[0] += dx / n
            self.p[1] += dy / n
            self.u.korak(poza, tuple(self.p), tuple(self.p), self.t)

    def test_pomjeranje(self):
        self.radi(g.KAZIPRST, 0.8, dx=0.2)
        self.assertGreater(self.mis.x, 600)
        self.assertAlmostEqual(self.mis.y, 500, delta=1)

    def test_pauza_ne_pomjera(self):
        self.radi(g.PAUZA, 0.5, dx=0.3)
        self.assertEqual(self.mis.pos(), (500, 500))

    def test_jedan_klik_koliko_god_drzao(self):
        self.radi(g.KAZIPRST, 0.5)
        self.radi(g.SPOJENI, 2)
        self.radi(g.KAZIPRST, 0.5)
        self.assertEqual(self.mis.log, ["lijevi"])

    def test_dupli_klik_na_istom_mjestu(self):
        self.radi(g.KAZIPRST, 0.5)
        self.radi(g.SPOJENI, 0.1)
        prvi = self.mis.pos()
        self.radi(g.KAZIPRST, 0.2, dx=0.01)
        self.radi(g.SPOJENI, 0.1)
        self.assertEqual(self.mis.log, ["lijevi", "lijevi"])
        self.assertEqual(self.mis.pos(), prvi)

    def test_klik_vraca_kursor(self):
        self.radi(g.KAZIPRST, 1)
        mjesto = self.mis.pos()
        self.radi(g.KAZIPRST, 0.07, dy=0.02)
        self.radi(g.SPOJENI, 0.1)
        self.assertAlmostEqual(self.mis.pos()[1], mjesto[1], delta=2)

    def test_desni_klik_jednom(self):
        self.radi(g.KAZIPRST, 0.5)
        self.radi(g.L_OBLIK, 1.5)
        self.assertEqual(self.mis.log, ["desni"])

    def test_kratak_l_nije_desni_klik(self):
        self.radi(g.KAZIPRST, 0.5)
        self.radi(g.L_OBLIK, 0.15)
        self.radi(g.KAZIPRST, 0.3)
        self.assertEqual(self.mis.log, [])

    def test_odvajanje_palca_poslije_klika_nije_desni(self):
        self.radi(g.KAZIPRST, 0.5)
        self.radi(g.SPOJENI, 0.2)
        self.radi(g.L_OBLIK, 0.35)
        self.assertEqual(self.mis.log, ["lijevi"])

    def test_saka_drzi_i_vuce(self):
        self.radi(g.KAZIPRST, 0.5)
        self.radi(g.SAKA, 0.8, dy=0.2)
        self.assertEqual(self.mis.log, ["dolje"])
        self.assertGreater(self.mis.y, 550)
        self.radi(g.PAUZA, 0.3)
        self.assertEqual(self.mis.log, ["dolje", "gore"])

    def test_otvaranje_sake_nije_klik(self):
        self.radi(g.SAKA, 0.5)
        self.radi(g.SPOJENI, 0.1)
        self.assertEqual(self.mis.log, ["dolje", "gore"])

    def test_izgubljena_ruka_pusta_klik(self):
        self.radi(g.SAKA, 0.5)
        self.radi(g.NEMA, 0.2)
        self.assertEqual(self.mis.log, ["dolje"])      # kratak prekid ne ispusta
        self.radi(g.NEMA, 0.4)
        self.assertEqual(self.mis.log, ["dolje", "gore"])

    def test_gasenje_pusta_klik(self):
        self.radi(g.SAKA, 0.5)
        self.u.stop()
        self.assertEqual(self.mis.log, ["dolje", "gore"])

    def test_saka_kao_tocak(self):
        self.u.podesi(1, 0.5, "tocak")
        self.radi(g.SAKA, 0.8, dy=-0.2)
        self.assertLess(sum(self.mis.log), -100)     # ruka gore = sadrzaj ide gore, kao na telefonu
        self.assertNotIn("dolje", self.mis.log)

    def zbir_zvuka(self):
        self.assertTrue(all(z[0] == "zvuk" for z in self.mis.log))
        return sum(z[1] for z in self.mis.log)

    def test_v_gore_pojacava_dolje_stisava(self):
        self.radi(g.V_ZNAK, 0.5)
        self.radi(g.V_ZNAK, 0.6, dy=-0.2)
        self.radi(g.V_ZNAK, 0.3)
        gore = self.zbir_zvuka()
        self.assertAlmostEqual(gore, 20, delta=2)
        self.radi(g.V_ZNAK, 0.6, dy=0.2)
        self.radi(g.V_ZNAK, 0.3)
        self.assertAlmostEqual(self.zbir_zvuka(), 0, delta=2)
        self.assertEqual(self.mis.pos(), (500, 500))

    def test_kratak_v_ne_dira_zvuk(self):
        self.radi(g.KAZIPRST, 0.5)
        self.radi(g.V_ZNAK, 0.25, dy=-0.2)
        self.radi(g.PAUZA, 0.5, dy=-0.2)
        self.assertEqual(self.mis.log, [])

    def test_zvuk_stoji_kad_se_prsti_skupe(self):
        self.radi(g.V_ZNAK, 0.8, dy=-0.1)
        prije = self.zbir_zvuka()
        self.radi(g.KAZIPRST, 0.5, dy=0.3)
        self.assertEqual(self.zbir_zvuka(), prije)


if __name__ == "__main__":
    unittest.main()
