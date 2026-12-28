package com.basaofficial.airmouse;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.os.SystemClock;
import android.view.HapticFeedbackConstants;
import android.view.MotionEvent;

/**
 * Ekran miša. Dodir = klik, držanje = prevlačenje, klizanje gore/dolje = skrol,
 * krug po rubu ili bezel = glasnoća, povlačenje ulijevo = daljinski za TV,
 * povlačenje udesno = nazad na listu.
 */
final class MouseView extends Pad {
    interface Actions extends Pad.Actions {
        void tap();
        void drag(boolean down);
        void scroll(float steps);
        void pause();
        void tv();
    }

    private static final int NONE = 0, RING = 1, SCROLL = 2, BACK = 3, DRAG = 4, BUTTON = 5, TV = 6;
    private static final long HOLD_MS = 450;
    /** Dugmad pri dnu: pauza, TV, postavke. */
    private static final float[] BX = { 0.29f, 0.5f, 0.71f }, BY = { 0.785f, 0.84f, 0.785f };

    private final Actions act;
    private final String device;

    private int mode;
    private float downX, downY, lastY;
    private boolean ringDown;

    boolean paused;
    boolean bezelScrolls, bezelFlipped;

    MouseView(Context c, String device, Actions a) {
        super(c, a);
        this.device = device;
        act = a;
    }

    private final Runnable hold = this::startDrag;

    private void startDrag() {
        mode = DRAG;
        performHapticFeedback(HapticFeedbackConstants.LONG_PRESS);
        act.drag(true);
        invalidate();
    }

    /** 0 = ništa, 1 = pauza, 2 = TV, 3 = postavke */
    private int buttonAt(float x, float y) {
        float w = getWidth();
        for (int i = 0; i < 3; i++)
            if (Math.hypot(x - w * BX[i], y - w * BY[i]) < w * 0.095f) return i + 1;
        return 0;
    }

    @Override public boolean onTouchEvent(MotionEvent e) {
        float x = e.getX(), y = e.getY(), w = getWidth(), slop = w * 0.05f;
        switch (e.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
                act.touching(true);
                downX = x; downY = lastY = y;
                mode = NONE;
                ringDown = RingTracker.inRing(x, y, w);
                if (buttonAt(x, y) != 0) mode = BUTTON;
                else {
                    if (ringDown) ringStart(x, y);
                    h.postDelayed(hold, HOLD_MS);
                }
                return true;

            case MotionEvent.ACTION_MOVE:
                if (mode == BUTTON || mode == DRAG) return true;
                float dx = x - downX, dy = y - downY;
                if (mode == NONE && Math.hypot(dx, dy) > slop) {
                    h.removeCallbacks(hold);
                    boolean side = Math.abs(dx) > Math.abs(dy) * 1.5f;
                    // s bočnog ruba prema sredini je povlačenje, inače prst na rubu kruži
                    boolean inward = side && (dx > 0 ? downX < w * 0.3f : downX > w * 0.7f);
                    if (ringDown && !inward) mode = RING;
                    else if (side) mode = dx > 0 ? BACK : TV;
                    else if (Math.abs(dy) > Math.abs(dx)) { mode = SCROLL; lastY = y; }
                }
                if (mode == RING) {
                    ringMove(x, y);
                } else if (mode == SCROLL) {
                    act.scroll((y - lastY) / (w * 0.07f));
                    lastY = y;
                }
                return true;

            case MotionEvent.ACTION_UP:
            case MotionEvent.ACTION_CANCEL:
                h.removeCallbacks(hold);
                act.touching(false);
                int m = mode;
                mode = NONE;
                if (m == DRAG) act.drag(false);
                invalidate();
                if (e.getActionMasked() == MotionEvent.ACTION_CANCEL) return true;
                if (m == NONE) {
                    performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
                    act.tap();
                } else if (m == BUTTON) {
                    int b = buttonAt(x, y);
                    if (b == 1) act.pause();
                    if (b == 2) act.tv();
                    if (b == 3) act.settings();
                } else if (m == BACK && x - downX > w * 0.3f) {
                    act.back();
                } else if (m == TV && downX - x > w * 0.3f) {
                    act.tv();
                }
                return true;
        }
        return true;
    }

    @Override protected void onDetachedFromWindow() {
        if (mode == DRAG) act.drag(false);
        super.onDetachedFromWindow();
    }

    @Override protected void onDraw(Canvas c) {
        long now = SystemClock.uptimeMillis();
        float w = getWidth(), u = w / 225f, cx = w / 2, fl = flashGlow(now);

        drawRing(c, now);
        if (fl > 0) {
            p.setColor(flashColor);
            p.setAlpha((int) (200 * fl));
            c.drawCircle(cx, w * 0.44f, (30 + 12 * (1 - fl)) * u, p);
        }

        // strelica kursora
        boolean drag = mode == DRAG;
        float s = 30 * u, ay = w * 0.44f;
        path.reset();
        path.moveTo(cx - s * 0.55f, ay - s * 0.55f);
        path.lineTo(cx + s * 0.62f, ay - s * 0.08f);
        path.lineTo(cx + s * 0.12f, ay + s * 0.12f);
        path.lineTo(cx - s * 0.08f, ay + s * 0.62f);
        path.close();
        p.setStrokeJoin(Paint.Join.ROUND);
        p.setStrokeWidth(3 * u);
        p.setColor(paused ? 0xFF55585C : drag ? Ui.LIME : Ui.TEXT);
        p.setStyle(drag ? Paint.Style.FILL_AND_STROKE : Paint.Style.STROKE);
        c.drawPath(path, p);

        p.setColor(Ui.TEXT);
        label(c, device, cx, w * 0.19f, 14 * u, w * 0.55f);
        String turning = bezelScrolls ? (ringDir > 0 ? "Skrol dolje" : "Skrol gore")
            : ringDir > 0 != bezelFlipped ? "Glasnije" : "Tiše";
        label(c, status(now, paused ? "Pauza" : drag ? "Prevlačenje" : "Povezano", paused ? Ui.DIM : Ui.LIME, turning),
            cx, w * 0.655f, 13 * u, w * 0.8f);

        for (int i = 0; i < 3; i++) {
            float bx = w * BX[i], by = w * BY[i];
            disc(c, bx, by, 18 * u, u, 0xFF1A1B1D);
            p.setStrokeWidth(2.6f * u);
            if (i == 2) {
                sliders(c, bx, by, u);
            } else if (i == 1) {        // TV: ekran na nožicama
                p.setStrokeWidth(2 * u);
                c.drawRoundRect(bx - 8.5f * u, by - 6.5f * u, bx + 8.5f * u, by + 4 * u, 2.4f * u, 2.4f * u, p);
                c.drawLine(bx - 4 * u, by + 7.5f * u, bx + 4 * u, by + 7.5f * u, p);
            } else if (!paused) {
                c.drawLine(bx - 3.6f * u, by - 6 * u, bx - 3.6f * u, by + 6 * u, p);
                c.drawLine(bx + 3.6f * u, by - 6 * u, bx + 3.6f * u, by + 6 * u, p);
            } else {
                path.reset();
                path.moveTo(bx - 4 * u, by - 6.5f * u);
                path.lineTo(bx + 6.5f * u, by);
                path.lineTo(bx - 4 * u, by + 6.5f * u);
                path.close();
                p.setStyle(Paint.Style.FILL_AND_STROKE);
                c.drawPath(path, p);
            }
        }
        if (fl > 0 || ringGlow(now) > 0) postInvalidateOnAnimation();
    }
}
