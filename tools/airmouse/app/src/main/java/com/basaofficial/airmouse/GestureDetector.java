package com.basaofficial.airmouse;

/**
 * Prepoznaje dva kratka udarca na akcelerometru sata:
 *  - PUCANJE prstima (pinch): slab, kratak trzaj tetiva na zglobu
 *  - KUCANJE: jak udarac (prstima o sto, ili drugom rukom po kućištu sata)
 * Spori pokreti ruke se izbace visokopropusnim filterom, a dugi trzaji (mahanje) po trajanju.
 */
final class GestureDetector {
    static final int PINCH = 1, KNOCK = 2;

    interface Listener {
        /** Počeo je mogući trzaj: kursor treba zamrznuti. */
        void onCandidate();
        void onGesture(int type, float peak);
    }

    static final float DEFAULT_PINCH = 1.1f, DEFAULT_KNOCK = 9f;

    private static final float CUTOFF_HZ = 18;
    private static final float ENV_DECAY_S = 0.012f;    // koliko brzo ovojnica pada
    private static final float DECIDE_S = 0.09f;        // odluka tek nakon ovoga (stigne i dodir ekrana)
    private static final float MAX_BURST_S = 0.17f;     // duže od ovoga je pokret, ne udarac
    private static final float REFRACTORY_S = 0.13f;
    private static final float MAX_GYRO = 3.5f;         // rad/s: ruka maše, ne slušaj

    private final Listener listener;
    private float pinchThr = DEFAULT_PINCH, knockThr = DEFAULT_KNOCK;

    private final float[] low = new float[3];
    private boolean primed;
    private long lastNs;
    private float env, noise = 0.1f, gyro;
    private float t, startT, quietT, peak, blockedUntil;
    private boolean active, tooLong;

    GestureDetector(Listener l) { listener = l; }

    synchronized void setThresholds(float pinch, float knock) {
        pinchThr = pinch;
        knockThr = Math.max(knock, pinch * 1.3f);
    }

    synchronized void onGyro(float x, float y, float z) {
        float g = (float) Math.sqrt(x * x + y * y + z * z);
        gyro = Math.max(g, gyro * 0.9f);
    }

    /** Dodir ekrana i sam zatrese sat: poništi sve u toku i ne slušaj neko vrijeme. */
    synchronized void block(float seconds) {
        active = false;
        blockedUntil = t + seconds;
    }

    synchronized void onAccel(float x, float y, float z, long ns) {
        if (!primed || ns - lastNs > 200_000_000L || ns <= lastNs) {
            low[0] = x; low[1] = y; low[2] = z;
            primed = true;
            active = false;
            env = 0;
            lastNs = ns;
            return;
        }
        float dt = (ns - lastNs) / 1e9f;
        lastNs = ns;
        t += dt;

        float a = dt / (dt + 1 / (2 * (float) Math.PI * CUTOFF_HZ));
        low[0] += a * (x - low[0]);
        low[1] += a * (y - low[1]);
        low[2] += a * (z - low[2]);
        float hx = x - low[0], hy = y - low[1], hz = z - low[2];
        float mag = (float) Math.sqrt(hx * hx + hy * hy + hz * hz);
        env = Math.max(mag, env * (float) Math.exp(-dt / ENV_DECAY_S));

        if (t < blockedUntil) { active = false; return; }

        // prag raste kad se ruka inače trese (hodanje, vožnja)
        float thr = Math.max(pinchThr, noise * 4);
        if (!active) {
            if (env > thr && gyro < MAX_GYRO) {
                active = true;
                tooLong = false;
                startT = t;
                peak = env;
                quietT = -1;
                listener.onCandidate();
            } else {
                noise += (Math.min(mag, pinchThr) - noise) * Math.min(1, dt / 0.4f);
            }
            return;
        }

        peak = Math.max(peak, env);
        boolean quiet = env < Math.max(peak * 0.35f, pinchThr * 0.5f);
        if (!quiet) quietT = -1; else if (quietT < 0) quietT = t;
        if (t - startT > MAX_BURST_S && quietT < 0) tooLong = true;

        if (tooLong) {
            // čekaj da se ruka smiri prije sljedećeg slušanja
            if (quiet) { active = false; blockedUntil = t + REFRACTORY_S; }
            return;
        }
        if (quietT >= 0 && t - quietT >= 0.02f && t - startT >= DECIDE_S) {
            active = false;
            blockedUntil = t + REFRACTORY_S - 0.09f;
            if (gyro < MAX_GYRO) listener.onGesture(peak >= knockThr ? KNOCK : PINCH, peak);
        }
    }

    /** Prag između izmjerenih udaraca: [pinch, knock], ili null ako se ne mogu razlikovati. */
    static float[] calibrate(float[] pinches, float[] knocks) {
        float p = median(pinches), k = median(knocks);
        if (k < p * 1.6f) return null;
        return new float[] { Math.max(0.5f, p * 0.5f), (float) Math.sqrt(p * k) };
    }

    static float median(float[] v) {
        float[] s = v.clone();
        java.util.Arrays.sort(s);
        return s[s.length / 2];
    }
}
