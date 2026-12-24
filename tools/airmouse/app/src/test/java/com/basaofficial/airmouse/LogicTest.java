package com.basaofficial.airmouse;

import static org.junit.Assert.*;

import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import org.junit.Test;

public class LogicTest {
    // ---------- kursor ----------
    static class Out implements MouseEngine.Sender {
        int x, y, w; final List<Integer> buttons = new ArrayList<>();
        public void sendMouse(int b, int dx, int dy, int wheel) {
            assertTrue(Math.abs(dx) <= 127 && Math.abs(dy) <= 127);
            x += dx; y += dy; w += wheel;
            if (buttons.isEmpty() || buttons.get(buttons.size() - 1) != b) buttons.add(b);
        }
    }

    /** Okret oko ose (ax,ay,az) za ugao a. */
    static void feed(MouseEngine e, double ax, double ay, double az, double a, long ms) {
        double s = Math.sin(a / 2);
        e.onOrientation(ax * s, ay * s, az * s, Math.cos(a / 2), ms);
    }

    static Out sweep(int hand, double ax, double ay, double az, double to) {
        Out o = new Out();
        MouseEngine e = new MouseEngine(o);
        e.configure(hand, 1, false, false);
        for (int i = 0; i <= 100; i++) feed(e, ax, ay, az, to * i / 100, i * 11);
        for (int i = 0; i < 20; i++) feed(e, ax, ay, az, to, 1100 + i * 11);
        return o;
    }

    @Test public void okretUdesnoIdeDesno1024Piksela() {
        Out o = sweep(MouseEngine.HAND_CENTER, 0, 0, 1, -Math.PI / 4);
        assertEquals(1024, o.x, 2);
        assertEquals(0, o.y, 1);
    }

    @Test public void dizanjeRukeIdeGore() {
        // u ruci: naprijed je +Y, dizanje je okret oko +X; na lijevoj ruci ruka pokazuje duž +X
        assertEquals(-512, sweep(MouseEngine.HAND_CENTER, 1, 0, 0, Math.PI / 8).y, 2);
        Out l = sweep(MouseEngine.HAND_LEFT, 0, -1, 0, Math.PI / 8);
        assertEquals(-512, l.y, 2);
        assertEquals(0, l.x, 1);
        assertEquals(-512, sweep(MouseEngine.HAND_RIGHT, 0, 1, 0, Math.PI / 8).y, 2);
    }

    @Test public void klikSePritisneIPusti() {
        Out o = new Out();
        MouseEngine e = new MouseEngine(o);
        feed(e, 0, 0, 1, 0, 0);
        e.click(MouseEngine.LEFT);
        e.click(MouseEngine.RIGHT);
        long down = -1, up = -1;
        for (long t = 100; t < 400; t += 11) {
            feed(e, 0, 0, 1, 0, t);
            int last = o.buttons.get(o.buttons.size() - 1);
            if (last == 1 && down < 0) down = t;
            if (last == 0 && down > 0 && up < 0) up = t;
        }
        assertEquals(List.of(0, 1, 0, 2, 0), o.buttons);
        assertTrue(up - down >= MouseEngine.MIN_HOLD_MS);
    }

    @Test public void zamrzavanjeIPauzaNePomjeraju() {
        Out o = new Out();
        MouseEngine e = new MouseEngine(o);
        feed(e, 0, 0, 1, 0, 0);
        e.freezeUntil(200);
        for (int i = 1; i < 18; i++) feed(e, 0, 0, 1, i * 0.01, i * 11);
        assertEquals(0, o.x);
        feed(e, 0, 0, 1, 0.17, 210);
        assertEquals(0, o.x);
        feed(e, 0, 0, 1, 0.18, 221);
        assertEquals(-13, o.x, 1);
        e.setPaused(true);
        feed(e, 0, 0, 1, 0.5, 232);
        e.setPaused(false);
        feed(e, 0, 0, 1, 0.6, 243);
        assertEquals(-13, o.x, 1);
    }

    // ---------- kalibracija smjera ----------
    static double[] mul(double[] a, double[] b) {   // x y z w
        return new double[] {
            a[3]*b[0] + a[0]*b[3] + a[1]*b[2] - a[2]*b[1], a[3]*b[1] - a[0]*b[2] + a[1]*b[3] + a[2]*b[0],
            a[3]*b[2] + a[0]*b[1] - a[1]*b[0] + a[2]*b[3], a[3]*b[3] - a[0]*b[0] - a[1]*b[1] - a[2]*b[2] };
    }
    static double[] rot(double x, double y, double z, double a) {
        double s = Math.sin(a / 2);
        return new double[] { x * s, y * s, z * s, Math.cos(a / 2) };
    }

    /**
     * Sat proizvoljno okrenut na ruci (spin), rotiran zglob (roll), senzor po želji daje obrnut kvaternion.
     * Ruka gleda prema +Y svijeta. Poslije kalibracije desno mora biti desno, a gore gore.
     */
    static double[] pose(double yawRight, double up, double roll, double spin, double heading, boolean inverted) {
        double[] q = mul(rot(0, 0, 1, heading - yawRight), mul(rot(1, 0, 0, up), mul(rot(0, 1, 0, roll), rot(0, 0, 1, spin))));
        return inverted ? new double[] { -q[0], -q[1], -q[2], q[3] } : q;
    }

    @Test public void kalibracijaIspraviSvakiPolozaj() {
        for (boolean inv : new boolean[] { false, true })
            for (int spin = 0; spin < 360; spin += 90)
                for (double roll : new double[] { -0.3, 0, 0.3 }) {
                    // obrnut senzor zavisi i od smjera u kojem gledaš, zato ga provjeravamo samo za osnovni
                    for (double head : inv ? new double[] { 0 } : new double[] { 0, 1, 2.5, -2 }) {
                        if (inv && roll != 0) continue;
                        String c = "obrnut=" + inv + " spin=" + spin + " roll=" + roll + " smjer=" + head;
                        double sp = Math.toRadians(spin);
                        Direction d = new Direction();
                        long t = 0;
                        for (int i = 0; i < 80; i++) feed(d, pose(0, 0, roll, sp, head, inv), t += 11);
                        assertEquals(c, Direction.Step.RIGHT, d.step);
                        for (int i = 0; i < 40; i++) feed(d, pose(i * 0.012, i * 0.001, roll, sp, head, inv), t += 11);
                        assertEquals(c, Direction.Step.HOLD_UP, d.step);
                        for (int i = 40; i > 0; i--) feed(d, pose(i * 0.012, 0, roll, sp, head, inv), t += 11);
                        for (int i = 0; i < 80; i++) feed(d, pose(0, 0, roll, sp, head, inv), t += 11);
                        assertEquals(c, Direction.Step.UP, d.step);
                        for (int i = 0; i < 40; i++) feed(d, pose(i * 0.001, i * 0.012, roll, sp, head, inv), t += 11);
                        assertEquals(c, Direction.Step.DONE, d.step);

                        Out o = new Out();
                        MouseEngine e = new MouseEngine(o);
                        e.configure(d.result.hand, 1, false, false);
                        e.setDirection(d.result.swap, d.result.flipX, d.result.flipY);
                        for (int i = 0; i <= 30; i++) at(e, pose(i * 0.01, 0, roll, sp, head, inv), t += 11);
                        for (int i = 0; i < 9; i++) at(e, pose(0.3, 0, roll, sp, head, inv), t += 11);
                        assertTrue(c + " desno: " + o.x, o.x > 250);
                        assertTrue(c + " desno, y: " + o.y, Math.abs(o.y) < 130);
                        o = new Out();
                        e = new MouseEngine(o);
                        e.configure(d.result.hand, 1, false, false);
                        e.setDirection(d.result.swap, d.result.flipX, d.result.flipY);
                        for (int i = 0; i <= 30; i++) at(e, pose(0, i * 0.01, roll, sp, head, inv), t += 11);
                        for (int i = 0; i < 9; i++) at(e, pose(0, 0.3, roll, sp, head, inv), t += 11);
                        assertTrue(c + " gore: " + o.y, o.y < -250);
                        assertTrue(c + " gore, x: " + o.x, Math.abs(o.x) < 130);
                    }
                }
    }

    static void feed(Direction d, double[] q, long t) { d.onRotation(q[0], q[1], q[2], q[3], t); }
    static void at(MouseEngine e, double[] q, long t) { e.onOrientation(q[0], q[1], q[2], q[3], t); }

    @Test public void dvaIstaPokretaNisuKalibracija() {
        double[][] r = { { 0.4, 0 }, { 0.4, 0 } };
        assertNull(Direction.solve(r, r));
    }

    // ---------- pucanje i kucanje ----------
    static class Wrist {
        final List<Integer> got = new ArrayList<>();
        final List<Float> peaks = new ArrayList<>(), at = new ArrayList<>();
        final GestureDetector d = new GestureDetector(new GestureDetector.Listener() {
            public void onCandidate() { }
            public void onGesture(int t, float p) { got.add(t); peaks.add(p); at.add(now); }
        });
        final Random r = new Random(7);
        float now;
        long ns = 1;

        /** Sintetički zglob: gravitacija + spora kretnja + šum + prigušeni udarci (vrijeme, jačina). */
        Wrist run(float secs, float sway, float swayHz, float noise, float... hits) {
            float t0 = now;
            for (float t = 0; t < secs; t += 0.005f) {
                now = t0 + t; ns += 5_000_000;
                float s = (float) (sway * Math.sin(2 * Math.PI * swayHz * t));
                float v = 0;
                for (int i = 0; i + 1 < hits.length; i += 2) {
                    float q = t - hits[i];
                    if (q >= 0 && q < 0.2f) v += hits[i + 1] * Math.exp(-q / 0.018) * Math.cos(2 * Math.PI * 45 * q);
                }
                d.onAccel(s + v * 0.5f + n(noise), s * 0.6f + n(noise), 9.81f + v + n(noise), ns);
            }
            return this;
        }
        float n(float a) { return (float) r.nextGaussian() * a; }
    }

    @Test public void mirnaRukaNeKlika() {
        assertEquals(List.of(), new Wrist().run(20, 0, 1, 0.08f).got);
    }

    @Test public void mahanjeRukomNeKlika() {
        assertEquals(List.of(), new Wrist().run(20, 6, 2, 0.12f).got);
    }

    @Test public void svakoPucanjeJeJedanKlik() {
        Wrist w = new Wrist().run(6, 0.8f, 0.7f, 0.08f, 1, 3, 2, 4, 3, 3.5f, 4, 5);
        assertEquals(List.of(1, 1, 1, 1), w.got);
        assertTrue("kasni " + (w.at.get(0) - 1), w.at.get(0) - 1 < 0.13f);
    }

    @Test public void duploPucanjeSuDvaKlika() {
        assertEquals(List.of(1, 1), new Wrist().run(3, 0, 1, 0.08f, 1, 4, 1.25f, 4).got);
    }

    @Test public void kucanjeJeDrugiPokret() {
        assertEquals(List.of(2, 1, 2), new Wrist().run(5, 0.5f, 1, 0.08f, 1, 22, 2, 3.5f, 3, 30).got);
    }

    @Test public void dugoTresenjeNijeKlik() {
        float[] hits = new float[60];
        for (int i = 0; i < 30; i++) { hits[2 * i] = 1 + i * 0.03f; hits[2 * i + 1] = 6; }
        assertEquals(List.of(), new Wrist().run(4, 0, 1, 0.08f, hits).got);
    }

    @Test public void dodirEkranaPonistiTrzaj() {
        Wrist w = new Wrist();
        w.run(1.03f, 0, 1, 0.08f, 1, 20);       // udar, dodir stigne 30 ms kasnije
        w.d.block(3600);
        w.run(1, 0, 1, 0.08f);
        w.d.block(0.35f);                       // prst se digao
        w.run(2, 0, 1, 0.08f, 1, 4);
        assertEquals(List.of(1), w.got);
    }

    @Test public void podesavanjeRazdvojiPokrete() {
        float[] t = GestureDetector.calibrate(new float[] { 2, 2.4f, 1.8f }, new float[] { 12, 20, 15 });
        assertTrue(t[0] < 1.8f && t[1] > 2.4f && t[1] < 12);
        assertNull(GestureDetector.calibrate(new float[] { 5, 5 }, new float[] { 6, 6 }));
    }

    // ---------- bezel ----------
    @Test public void krugPoRubu() {
        RingTracker r = new RingTracker();
        float c = 240, R = 220;
        r.start(c, c - R, 480);
        int n = 0;
        for (int i = 1; i <= 360; i += 3)
            n += r.move(c + R * (float) Math.sin(Math.toRadians(i)), c - R * (float) Math.cos(Math.toRadians(i)), 480);
        assertEquals(29, n, 1);
        r.start(c, c - R, 480);
        n = 0;
        for (int i = 1; i <= 90; i += 3)
            n += r.move(c - R * (float) Math.sin(Math.toRadians(i)), c - R * (float) Math.cos(Math.toRadians(i)), 480);
        assertEquals(-7, n, 1);
        assertTrue(RingTracker.inRing(c, 10, 480));
        assertFalse(RingTracker.inRing(c, 80, 480));
    }

    // ---------- HID opis: veličina izvještaja mora odgovarati onome što šaljemo ----------
    @Test public void opisUredjaja() {
        java.util.Map<Integer, Integer> bits = new java.util.HashMap<>();
        int id = 0, size = 0, count = 0, depth = 0;
        byte[] d = Hid.DESCRIPTOR;
        for (int i = 0; i < d.length; ) {
            int p = d[i] & 0xFF, len = p & 3;
            if (len == 3) len = 4;
            int v = len > 0 ? d[i + 1] & 0xFF : 0;
            switch (p & 0xFC) {
                case 0x84: id = v; break;
                case 0x74: size = v; break;
                case 0x94: count = v; break;
                case 0x80: bits.merge(id, size * count, Integer::sum); break;
                case 0xA0: depth++; break;
                case 0xC0: depth--; break;
            }
            i += 1 + len;
        }
        assertEquals(0, depth);
        assertEquals(32, (int) bits.get((int) Hid.ID_MOUSE));
        assertEquals(16, (int) bits.get((int) Hid.ID_MEDIA));
    }
}
