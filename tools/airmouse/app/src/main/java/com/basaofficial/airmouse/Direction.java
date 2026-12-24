package com.basaofficial.airmouse;

/**
 * Kalibracija smjera: korisnik pomjeri ruku DESNO pa GORE, a iz toga se odredi koja osa sata
 * pokazuje naprijed i treba li smjer zamijeniti ili obrnuti. Ne zavisi od ruke ni od položaja sata.
 */
final class Direction {
    enum Step { HOLD_RIGHT, RIGHT, HOLD_UP, UP, DONE, FAILED }

    static final class Result { int hand; boolean swap, flipX, flipY; }

    private static final int[] HANDS = { MouseEngine.HAND_LEFT, MouseEngine.HAND_CENTER };
    private static final double MOVE = 0.35;            // ~20° je dovoljan pokret
    private static final double STILL = 0.05;
    private static final long STILL_MS = 700;

    Step step = Step.HOLD_RIGHT;
    Result result;
    private final double[][] base = new double[2][], right = new double[2][], up = new double[2][];
    private long stillSince = -1;

    /** @return true kad se korak promijenio */
    boolean onRotation(double x, double y, double z, double w, long now) {
        if (step == Step.DONE || step == Step.FAILED) return false;
        double[][] a = new double[2][];
        double moved = 0;
        for (int i = 0; i < 2; i++) {
            a[i] = MouseEngine.angles(x, y, z, w, HANDS[i], false);
            if (Double.isNaN(a[i][0]) || Double.isNaN(a[i][1])) return false;
            if (base[i] != null) {
                double[] d = delta(base[i], a[i]);
                moved = Math.max(moved, Math.hypot(d[0], d[1]));
            }
        }
        if (step == Step.HOLD_RIGHT || step == Step.HOLD_UP) {
            if (stillSince < 0 || moved > STILL) {
                System.arraycopy(a, 0, base, 0, 2);
                stillSince = now;
            } else if (now - stillSince >= STILL_MS) {
                System.arraycopy(a, 0, base, 0, 2);
                step = step == Step.HOLD_RIGHT ? Step.RIGHT : Step.UP;
                return true;
            }
            return false;
        }
        if (moved < MOVE) return false;
        double[][] into = step == Step.RIGHT ? right : up;
        for (int i = 0; i < 2; i++) into[i] = delta(base[i], a[i]);
        stillSince = -1;
        if (step == Step.RIGHT) {
            step = Step.HOLD_UP;
        } else {
            result = solve(right, up);
            step = result == null ? Step.FAILED : Step.DONE;
        }
        return true;
    }

    /** Pomak kursora (x, y) koji bi osnovna računica dala između dva položaja. */
    private static double[] delta(double[] from, double[] to) {
        return new double[] { MouseEngine.wrap(from[0] - to[0]), from[1] - to[1] };
    }

    static Result solve(double[][] right, double[][] up) {
        Result best = null;
        double bestScore = 0;
        for (int i = 0; i < 2; i++) {
            for (int m = 0; m < 8; m++) {
                boolean swap = (m & 4) != 0, fx = (m & 2) != 0, fy = (m & 1) != 0;
                double[] r = MouseEngine.map(right[i][0], right[i][1], swap, fx, fy);
                double[] u = MouseEngine.map(up[i][0], up[i][1], swap, fx, fy);
                // desno mora dati +x, gore mora dati -y (ekran raste nadolje)
                if (r[0] < 0.15 || -u[1] < 0.15) continue;
                double score = Math.min(1, r[0]) - 0.5 * Math.min(1, Math.abs(r[1]))
                    + Math.min(1, -u[1]) - 0.5 * Math.min(1, Math.abs(u[0]));
                if (score > bestScore + 1e-3) {
                    bestScore = score;
                    best = new Result();
                    best.hand = HANDS[i];
                    best.swap = swap;
                    best.flipX = fx;
                    best.flipY = fy;
                }
            }
        }
        return best;
    }
}
