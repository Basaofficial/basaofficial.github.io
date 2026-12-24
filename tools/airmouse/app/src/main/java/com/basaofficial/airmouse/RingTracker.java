package com.basaofficial.airmouse;

/** Klizanje prstom ukrug po rubu ekrana pretvara u korake glasnoće (udesno +, ulijevo −). */
final class RingTracker {
    static final float INNER = 0.74f;                    // unutrašnji rub prstena, dio poluprečnika
    private static final double STEP = Math.toRadians(12);

    private double last, acc;
    private boolean tracking;
    boolean moved;

    static boolean inRing(float x, float y, float size) {
        float c = size / 2;
        return Math.hypot(x - c, y - c) > c * INNER;
    }

    void start(float x, float y, float size) {
        last = angle(x, y, size);
        acc = 0;
        moved = false;
        tracking = true;
    }

    /** @return broj koraka od zadnjeg poziva */
    int move(float x, float y, float size) {
        if (!tracking || Math.hypot(x - size / 2, y - size / 2) < size * 0.18f) return 0;
        double a = angle(x, y, size), d = a - last;
        if (d > Math.PI) d -= 2 * Math.PI;
        if (d < -Math.PI) d += 2 * Math.PI;
        last = a;
        acc += d;
        int steps = (int) (acc / STEP);
        acc -= steps * STEP;
        if (steps != 0) moved = true;
        return steps;
    }

    private static double angle(float x, float y, float size) {
        return Math.atan2(y - size / 2, x - size / 2);   // y ide nadolje, pa je + u smjeru kazaljke
    }
}
