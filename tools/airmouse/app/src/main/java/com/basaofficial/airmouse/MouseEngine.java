/*
 * Pretvaranje rotacije sata u pomak kursora. Matematika je prenesena iz projekta WearMouse
 * (MouseSensorListener), Copyright 2018 Google LLC, licenca Apache 2.0 (vidi NOTICE).
 * Izmjene: red klikova s minimalnim trajanjem, brzina, pauza i zamrzavanje kursora pri kliku.
 */
package com.basaofficial.airmouse;

import java.util.ArrayDeque;

final class MouseEngine {
    static final int HAND_LEFT = 0, HAND_CENTER = 1, HAND_RIGHT = 2;
    static final int LEFT = 1, RIGHT = 2;   // bitovi dugmadi u HID izvještaju

    /** Koliko najmanje dugme ostaje pritisnuto (i pušteno), da ga računar sigurno vidi. */
    static final long MIN_HOLD_MS = 30;

    interface Sender { void sendMouse(int buttons, int dx, int dy, int wheel); }

    private static final double CURSOR_SPEED = 1024.0 / (Math.PI / 4);
    private static final double STABILIZE_BIAS = 16.0;

    private final Sender sender;
    /** Pozitivno = pritisni to dugme, negativno = pusti ga. */
    private final ArrayDeque<Integer> pending = new ArrayDeque<>();
    private long lastButtonAt = -1000;
    private int buttons;

    private double yaw, pitch, dYaw, dPitch, dWheel;
    private boolean firstRead = true, stabilize, upsideDown, paused, swap, flipX, flipY;
    private int hand = HAND_LEFT;
    private double speed = 1;
    private long frozenUntil;

    MouseEngine(Sender sender) { this.sender = sender; }

    synchronized void configure(int hand, double speed, boolean stabilize, boolean upsideDown) {
        this.hand = hand;
        this.speed = speed;
        this.stabilize = stabilize;
        this.upsideDown = upsideDown;
        firstRead = true;
    }

    /** Rezultat kalibracije smjera. */
    synchronized void setDirection(boolean swap, boolean flipX, boolean flipY) {
        this.swap = swap;
        this.flipX = flipX;
        this.flipY = flipY;
        firstRead = true;
    }

    static double[] map(double x, double y, boolean swap, boolean flipX, boolean flipY) {
        double a = swap ? y : x, b = swap ? x : y;
        return new double[] { flipX ? -a : a, flipY ? -b : b };
    }

    /** Skretanje i nagib ose sata koja pokazuje naprijed (WearMouse, MouseSensorListener). */
    static double[] angles(double q1, double q2, double q3, double q0, int hand, boolean upsideDown) {
        if (upsideDown) { q1 = -q1; q2 = -q2; }
        if (hand == HAND_LEFT) {
            double x = q1; q1 = -q2; q2 = x;
        } else if (hand == HAND_RIGHT) {
            double x = q1; q1 = q2; q2 = -x;
        }
        return new double[] {
            Math.atan2(2 * (q0 * q3 - q1 * q2), 1 - 2 * (q1 * q1 + q3 * q3)),
            Math.asin(Math.max(-1, Math.min(1, 2 * (q0 * q1 + q2 * q3)))) };
    }

    synchronized void setPaused(boolean p) { paused = p; firstRead = true; }
    synchronized boolean isPaused() { return paused; }

    /** Kursor stoji do datog trenutka, da trzaj pri pucanju prstima ne pomjeri metu. */
    synchronized void freezeUntil(long ms) { frozenUntil = ms; }

    synchronized void button(int button, boolean down) { pending.add(down ? button : -button); }
    synchronized void click(int button) { button(button, true); button(button, false); }
    synchronized void wheel(double steps) { dWheel += steps; }

    /** Zaboravi sve i javi računaru da nijedno dugme nije pritisnuto. */
    synchronized void reset() {
        pending.clear();
        buttons = 0;
        dYaw = dPitch = dWheel = 0;
        firstRead = true;
        sender.sendMouse(0, 0, 0, 0);
    }

    /** Kvaternion (x, y, z, w) iz Game Rotation Vector senzora. */
    synchronized void onOrientation(double q1, double q2, double q3, double q0, long now) {
        double[] ang = angles(q1, q2, q3, q0, hand, upsideDown);
        double newYaw = ang[0], newPitch = ang[1];
        if (!Double.isNaN(newYaw) && !Double.isNaN(newPitch)) {
            if (firstRead || paused || now < frozenUntil) {
                yaw = newYaw;
                pitch = newPitch;
                firstRead = false;
            } else {
                newYaw = highpass(yaw, newYaw);
                newPitch = highpass(pitch, newPitch);
                double[] d = map(wrap(yaw - newYaw), pitch - newPitch, swap, flipX, flipY);
                dYaw += d[0];
                dPitch += d[1];
                yaw = newYaw;
                pitch = newPitch;
            }
        }
        flush(now);
    }

    private double highpass(double oldVal, double newVal) {
        if (!stabilize) return newVal;
        double delta = wrap(oldVal - newVal);
        double alpha = Math.max(0, 1 - Math.pow(Math.abs(delta) * CURSOR_SPEED / STABILIZE_BIAS, 3));
        return newVal + alpha * delta;
    }

    static double wrap(double v) {
        while (v <= -Math.PI) v += 2 * Math.PI;
        while (v >= Math.PI) v -= 2 * Math.PI;
        return v;
    }

    private void flush(long now) {
        double k = CURSOR_SPEED * speed;
        double dx = dYaw * k, dy = dPitch * k;
        // smanji pomak da stane u jedan bajt, ostatak ide u sljedeći izvještaj
        double big = Math.max(Math.abs(dx), Math.abs(dy));
        if (big > 127) { dx *= 127 / big; dy *= 127 / big; }
        int x = (int) Math.round(dx), y = (int) Math.round(dy);
        int w = (int) Math.max(-127, Math.min(127, (double) (long) dWheel));
        dYaw -= x / k;
        dPitch -= y / k;
        dWheel -= w;

        if (!pending.isEmpty() && now - lastButtonAt >= MIN_HOLD_MS) {
            int e = pending.remove();
            buttons = e > 0 ? buttons | e : buttons & ~-e;
            lastButtonAt = now;
        }
        sender.sendMouse(buttons, x, y, w);
    }
}
