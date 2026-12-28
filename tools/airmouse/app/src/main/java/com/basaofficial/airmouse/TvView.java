package com.basaofficial.airmouse;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.os.SystemClock;
import android.view.HapticFeedbackConstants;
import android.view.MotionEvent;

/**
 * Daljinski za TV. Velika dugmad gore i dolje mijenjaju kanal, u sredini su strelice i OK,
 * lijevo je nazad, desno zvuk. Klizanje prstom je strelica, krug po rubu ili bezel glasnoća.
 * S lijevog ruba udesno = lista uređaja, s desnog ruba ulijevo = miš.
 */
final class TvView extends Pad {
    interface Actions extends Pad.Actions {
        /** Jedan pritisak tipke daljinskog. */
        void key(int usage);
        /** Tipka se drži pa je TV sam ponavlja; 0 = pusti je. */
        void hold(int usage);
        void mouse();
    }

    static final int SETTINGS = -1;

    private static final int NONE = 0, RING = 1, SWIPE = 2, BACK = 3, HOLD = 4, MOUSE = 5;
    private static final long HOLD_MS = 350, PRESS_MS = 260;

    // Mjere su od sredine ekrana, u 1/225 širine.
    private static final float PILL_Y = 56.5f, PILL_W = 47, PILL_H = 14.5f, PAD_R = 37, OK_R = 15,
        SIDE_X = 77, SIDE_R = 17, LOW_X = 20, LOW_Y = 87, LOW_R = 12.5f;

    private final Actions act;
    private final String device;
    private int mode, downOn, hot;
    private long hotUntil;
    private float downX, downY, lastX, lastY;
    private boolean ringDown;
    /** Bezel mijenja kanale umjesto glasnoće, ili je glasnoća obrnuta. */
    boolean bezelChannels, bezelFlipped;

    TvView(Context c, String device, Actions a) {
        super(c, a);
        this.device = device;
        act = a;
    }

    /** Šta je na tom mjestu: tipka (kod iz Hid), SETTINGS ili 0. Zone su malo veće od crteža. */
    static int at(float x, float y, float w) {
        float u = w / 225f, X = x / u - 112.5f, Y = y / u - 112.5f;
        if (Y > PILL_Y + PILL_H + 2) {
            if (Math.hypot(X + LOW_X, Y - LOW_Y) < LOW_R + 4 && X < 0) return Hid.HOME;
            if (Math.hypot(X - LOW_X, Y - LOW_Y) < LOW_R + 4) return SETTINGS;
            return 0;
        }
        if (Math.abs(X) < PILL_W + 7 && Math.abs(Math.abs(Y) - PILL_Y) < PILL_H + 2)
            return Y < 0 ? Hid.CH_UP : Hid.CH_DOWN;
        if (Math.hypot(Math.abs(X) - SIDE_X, Y) < SIDE_R + 5) return X < 0 ? Hid.BACK : Hid.MUTE;
        double d = Math.hypot(X, Y);
        if (d < OK_R + 2) return Hid.OK;
        if (d > PAD_R + 3) return 0;
        return Math.abs(X) > Math.abs(Y) ? (X < 0 ? Hid.LEFT : Hid.RIGHT) : (Y < 0 ? Hid.UP : Hid.DOWN);
    }

    /** Strelice, OK i nazad se mogu držati; kanali ne, da ne prelete deset odjednom. */
    private static boolean holdable(int k) {
        return k == Hid.UP || k == Hid.DOWN || k == Hid.LEFT || k == Hid.RIGHT || k == Hid.OK || k == Hid.BACK;
    }

    /** Potvrda na ekranu za tipku koju je poslao dodir ili pokret ruke. */
    void pressed(int key) {
        hot = key;
        hotUntil = SystemClock.uptimeMillis() + PRESS_MS;
        String s = key == Hid.CH_UP ? "Kanal +" : key == Hid.CH_DOWN ? "Kanal −" : key == Hid.OK ? "OK"
            : key == Hid.BACK ? "Nazad" : key == Hid.HOME ? "Početna" : key == Hid.MUTE ? "Zvuk" : null;
        if (s != null) flash(s, key == Hid.CH_DOWN ? Ui.VIOLET : Ui.LIME);
        invalidate();
    }

    private void send(int key) {
        performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
        act.key(key);
        pressed(key);
    }

    private final Runnable hold = this::startHold;

    private void startHold() {
        mode = HOLD;
        performHapticFeedback(HapticFeedbackConstants.LONG_PRESS);
        act.hold(downOn);
        invalidate();
    }

    @Override public boolean onTouchEvent(MotionEvent e) {
        float x = e.getX(), y = e.getY(), w = getWidth(), step = w * 0.16f;
        switch (e.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
                act.touching(true);
                downX = lastX = x; downY = lastY = y;
                mode = NONE;
                downOn = at(x, y, w);
                ringDown = downOn == 0 && RingTracker.inRing(x, y, w);
                if (ringDown) ringStart(x, y);
                if (holdable(downOn)) h.postDelayed(hold, HOLD_MS);
                invalidate();
                return true;

            case MotionEvent.ACTION_MOVE:
                if (mode == HOLD) return true;
                float dx = x - downX, dy = y - downY;
                if (mode == NONE && Math.hypot(dx, dy) > w * 0.06f) {
                    h.removeCallbacks(hold);
                    boolean side = Math.abs(dx) > Math.abs(dy) * 1.5f;
                    // s ruba ekrana prema sredini se izlazi, svuda drugdje je klizanje strelica
                    if (side && dx > 0 && downX < w * 0.14f) mode = BACK;
                    else if (side && dx < 0 && downX > w * 0.86f) mode = MOUSE;
                    else if (ringDown) mode = RING;
                    else { mode = SWIPE; downOn = 0; arrow(dx, dy); lastX = x; lastY = y; }
                }
                if (mode == RING) {
                    ringMove(x, y);
                } else if (mode == SWIPE && Math.hypot(x - lastX, y - lastY) > step) {
                    arrow(x - lastX, y - lastY);
                    lastX = x; lastY = y;
                }
                return true;

            case MotionEvent.ACTION_UP:
            case MotionEvent.ACTION_CANCEL:
                h.removeCallbacks(hold);
                act.touching(false);
                int m = mode, k = downOn;
                mode = NONE;
                downOn = 0;
                if (m == HOLD) act.hold(0);
                invalidate();
                if (e.getActionMasked() == MotionEvent.ACTION_CANCEL) return true;
                if (m == NONE && k == SETTINGS) act.settings();
                else if (m == NONE && k != 0) send(k);
                else if (m == BACK && x - downX > w * 0.3f) act.back();
                else if (m == MOUSE && downX - x > w * 0.3f) act.mouse();
                return true;
        }
        return true;
    }

    private void arrow(float dx, float dy) {
        send(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? Hid.LEFT : Hid.RIGHT) : (dy < 0 ? Hid.UP : Hid.DOWN));
    }

    @Override protected void onDetachedFromWindow() {
        if (mode == HOLD) act.hold(0);
        super.onDetachedFromWindow();
    }

    // ---------- crtanje ----------

    private boolean lit(int key) {
        return downOn == key && mode != RING || hot == key && SystemClock.uptimeMillis() < hotUntil;
    }

    @Override protected void onDraw(Canvas c) {
        long now = SystemClock.uptimeMillis();
        float w = getWidth(), u = w / 225f, m = w / 2;

        drawRing(c, now);
        String turning = bezelChannels ? (ringDir > 0 ? "Kanal +" : "Kanal −")
            : ringDir > 0 != bezelFlipped ? "Glasnije" : "Tiše";
        label(c, status(now, device, Ui.TEXT, turning), m, m - 81 * u, 13 * u, w * 0.46f);

        pill(c, m, m - PILL_Y * u, u, Hid.CH_UP);
        pill(c, m, m + PILL_Y * u, u, Hid.CH_DOWN);

        // strelice i OK
        disc(c, m, m, PAD_R * u, u, 0xFF141517);
        for (int i = 0; i < 4; i++) {
            int key = i == 0 ? Hid.UP : i == 1 ? Hid.RIGHT : i == 2 ? Hid.DOWN : Hid.LEFT;
            c.save();
            c.rotate(90 * i, m, m);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(2.6f * u);
            p.setColor(lit(key) ? Ui.LIME : Ui.TEXT);
            chevron(c, m, m - 25.5f * u, 5 * u, -3.4f * u);
            c.restore();
        }
        boolean ok = lit(Hid.OK);
        disc(c, m, m, OK_R * u, u, ok ? Ui.LIME : 0xFF2A2C2F);
        p.setColor(ok ? 0xFF0B0F0C : Ui.TEXT);
        label(c, "OK", m, m + 4 * u, 11.5f * u, w);

        // nazad i zvuk
        for (int s = -1; s <= 1; s += 2) {
            float x = m + s * SIDE_X * u;
            boolean on = lit(s < 0 ? Hid.BACK : Hid.MUTE);
            disc(c, x, m, SIDE_R * u, u, on ? Ui.LIME : 0xFF1A1B1D);
            if (on) p.setColor(0xFF0B0F0C);
            p.setStrokeWidth(2.4f * u);
            if (s < 0) {
                path.reset();
                path.moveTo(x + 2.5f * u, m - 5.5f * u);
                path.lineTo(x - 3 * u, m);
                path.lineTo(x + 2.5f * u, m + 5.5f * u);
                c.drawPath(path, p);
            } else {
                p.setStrokeWidth(1.8f * u);
                path.reset();
                path.moveTo(x - 8 * u, m - 2.4f * u);
                path.lineTo(x - 4.8f * u, m - 2.4f * u);
                path.lineTo(x - 0.6f * u, m - 6 * u);
                path.lineTo(x - 0.6f * u, m + 6 * u);
                path.lineTo(x - 4.8f * u, m + 2.4f * u);
                path.lineTo(x - 8 * u, m + 2.4f * u);
                path.close();
                c.drawPath(path, p);
                c.drawLine(x + 3.2f * u, m - 2.7f * u, x + 8.6f * u, m + 2.7f * u, p);
                c.drawLine(x + 8.6f * u, m - 2.7f * u, x + 3.2f * u, m + 2.7f * u, p);
            }
        }

        // početna i postavke
        float hx = m - LOW_X * u, ly = m + LOW_Y * u;
        boolean home = lit(Hid.HOME);
        disc(c, hx, ly, LOW_R * u, u, home ? Ui.LIME : 0xFF1A1B1D);
        if (home) p.setColor(0xFF0B0F0C);
        p.setStrokeWidth(1.8f * u);
        path.reset();
        path.moveTo(hx - 6 * u, ly - 0.4f * u);
        path.lineTo(hx, ly - 5.8f * u);
        path.lineTo(hx + 6 * u, ly - 0.4f * u);
        path.moveTo(hx - 4 * u, ly - 1.6f * u);
        path.lineTo(hx - 4 * u, ly + 5 * u);
        path.lineTo(hx + 4 * u, ly + 5 * u);
        path.lineTo(hx + 4 * u, ly - 1.6f * u);
        c.drawPath(path, p);
        disc(c, m + LOW_X * u, ly, LOW_R * u, u, 0xFF1A1B1D);
        sliders(c, m + LOW_X * u, ly, 0.72f * u);

        if (flashGlow(now) > 0 || ringGlow(now) > 0 || now < hotUntil) postInvalidateOnAnimation();
    }

    /** Dugme za kanal: strelica i riječ. */
    private void pill(Canvas c, float x, float y, float u, int key) {
        boolean up = key == Hid.CH_UP, on = lit(key);
        p.setStyle(Paint.Style.FILL);
        p.setColor(on ? (up ? Ui.LIME : Ui.VIOLET) : 0xFF1A1B1D);
        c.drawRoundRect(x - PILL_W * u, y - PILL_H * u, x + PILL_W * u, y + PILL_H * u, PILL_H * u, PILL_H * u, p);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(u);
        p.setColor(0x29FFFFFF);
        c.drawRoundRect(x - PILL_W * u, y - PILL_H * u, x + PILL_W * u, y + PILL_H * u, PILL_H * u, PILL_H * u, p);
        int ink = on && up ? 0xFF0B0F0C : Ui.TEXT;
        p.setColor(on ? ink : up ? Ui.LIME : Ui.VIOLET);
        p.setStrokeWidth(3 * u);
        p.setStrokeCap(Paint.Cap.ROUND);
        p.setStrokeJoin(Paint.Join.ROUND);
        chevron(c, x - 27 * u, y + (up ? 2 : -2) * u, 6 * u, (up ? -4.4f : 4.4f) * u);
        p.setColor(ink);
        label(c, "Kanal", x + 8 * u, y + 5 * u, 14 * u, 100 * u);
    }

    /** Strelica: vrh je pomaknut za tip od (x, y). */
    private void chevron(Canvas c, float x, float y, float half, float tip) {
        path.reset();
        path.moveTo(x - half, y);
        path.lineTo(x, y + tip);
        path.lineTo(x + half, y);
        c.drawPath(path, p);
    }
}
