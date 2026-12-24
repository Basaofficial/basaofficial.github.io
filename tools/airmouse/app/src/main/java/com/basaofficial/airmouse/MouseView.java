package com.basaofficial.airmouse;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.text.TextUtils;
import android.view.HapticFeedbackConstants;
import android.view.InputDevice;
import android.view.MotionEvent;
import android.view.View;

/**
 * Ekran miša. Dodir = klik, držanje = prevlačenje, klizanje gore/dolje = skrol,
 * krug po rubu ili bezel = glasnoća, povlačenje udesno = nazad na listu.
 */
final class MouseView extends View {
    interface Actions {
        void tap();
        void drag(boolean down);
        void scroll(float steps);
        void bezel(int steps);
        /** Prst je na ekranu ili se upravo digao: trzaj nije pucanje prstima. */
        void touching(boolean down);
        void pause();
        void settings();
        void back();
    }

    private static final int NONE = 0, RING = 1, SCROLL = 2, BACK = 3, DRAG = 4, BUTTON = 5;
    private static final long HOLD_MS = 450;

    private final Actions act;
    private final String device;
    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RingTracker ring = new RingTracker();
    private final Handler h = new Handler(Looper.getMainLooper());
    private final RectF box = new RectF();
    private final Path arrow = new Path();

    private int mode;
    private float downX, downY, lastY, rotary;
    private boolean ringDown;
    private long lastRotary;

    boolean paused;
    boolean bezelScrolls, bezelFlipped;
    private String flash;
    private int flashColor;
    private long flashAt = -10000, ringAt = -10000;
    private float ringAngle = -90;
    private int ringDir;

    MouseView(Context c, String device, Actions a) {
        super(c);
        this.device = device;
        act = a;
        setFocusable(true);
        setFocusableInTouchMode(true);
        setDefaultFocusHighlightEnabled(false);
    }

    /** Kratka potvrda na ekranu, npr. "Lijevi klik". */
    void flash(String s, int color) {
        flash = s;
        flashColor = color;
        flashAt = SystemClock.uptimeMillis();
        invalidate();
    }

    private void bezelSteps(int n) {
        act.bezel(n);
        ringDir = n > 0 ? 1 : -1;
        ringAt = SystemClock.uptimeMillis();
        performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK);
        invalidate();
    }

    @Override public boolean onGenericMotionEvent(MotionEvent e) {
        if (e.getAction() == MotionEvent.ACTION_SCROLL && e.isFromSource(InputDevice.SOURCE_ROTARY_ENCODER)) {
            long now = SystemClock.uptimeMillis();
            float v = -e.getAxisValue(MotionEvent.AXIS_SCROLL);     // + = u smjeru kazaljke
            if (now - lastRotary > 600 || v * rotary < 0) rotary = 0;
            lastRotary = now;
            rotary += v;
            int n = (int) rotary;
            if (n != 0) {
                rotary -= n;
                ringAngle += n * 15;
                bezelSteps(n);
            }
            return true;
        }
        return super.onGenericMotionEvent(e);
    }

    private final Runnable hold = this::startDrag;

    private void startDrag() {
        mode = DRAG;
        performHapticFeedback(HapticFeedbackConstants.LONG_PRESS);
        act.drag(true);
        invalidate();
    }

    /** 0 = ništa, 1 = pauza, 2 = postavke */
    private int buttonAt(float x, float y) {
        float w = getWidth(), r = w * 0.095f;
        if (Math.hypot(x - w * 0.36f, y - w * 0.80f) < r) return 1;
        if (Math.hypot(x - w * 0.64f, y - w * 0.80f) < r) return 2;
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
                    if (ringDown) ring.start(x, y, w);
                    h.postDelayed(hold, HOLD_MS);
                }
                return true;

            case MotionEvent.ACTION_MOVE:
                if (mode == BUTTON || mode == DRAG) return true;
                float dx = x - downX, dy = y - downY;
                if (mode == NONE && Math.hypot(dx, dy) > slop) {
                    h.removeCallbacks(hold);
                    boolean right = dx > Math.abs(dy) * 1.5f;
                    // s lijevog ruba udesno je povratak, inače prst na rubu kruži
                    if (ringDown && !(right && downX < w * 0.3f)) mode = RING;
                    else if (right) mode = BACK;
                    else if (Math.abs(dy) > Math.abs(dx)) { mode = SCROLL; lastY = y; }
                }
                if (mode == RING) {
                    // sistemski touch bezel već javlja isto okretanje: ne broji dvaput
                    int n = ring.move(x, y, w);
                    if (n != 0 && SystemClock.uptimeMillis() - lastRotary > 400) {
                        ringAngle = (float) Math.toDegrees(Math.atan2(y - w / 2, x - w / 2));
                        bezelSteps(n);
                    }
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
                    if (b == 2) act.settings();
                } else if (m == BACK && x - downX > w * 0.3f) {
                    act.back();
                }
                return true;
        }
        return true;
    }

    @Override protected void onDetachedFromWindow() {
        h.removeCallbacksAndMessages(null);
        if (mode == DRAG) act.drag(false);
        super.onDetachedFromWindow();
    }

    @Override protected void onDraw(Canvas c) {
        long now = SystemClock.uptimeMillis();
        float w = getWidth(), u = w / 225f, cx = w / 2;
        float fl = Math.max(0, 1 - (now - flashAt) / 700f), rg = Math.max(0, 1 - (now - ringAt) / 900f);

        // prsten: tanka crtica po rubu, svijetli dok mijenjaš glasnoću
        float in = 7 * u;
        box.set(in, in, w - in, w - in);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeCap(Paint.Cap.ROUND);
        p.setStrokeWidth(4 * u);
        p.setColor(0x24FFFFFF);
        c.drawArc(box, 0, 360, false, p);
        if (rg > 0) {
            p.setColor(ringDir > 0 ? Ui.LIME : Ui.VIOLET);
            p.setAlpha((int) (255 * Math.min(1, rg * 2)));
            c.drawArc(box, ringAngle - 22, 44, false, p);
        }
        if (fl > 0) {
            p.setColor(flashColor);
            p.setAlpha((int) (200 * fl));
            c.drawCircle(cx, w * 0.44f, (30 + 12 * (1 - fl)) * u, p);
        }

        // strelica kursora
        boolean drag = mode == DRAG;
        float s = 30 * u, ax = cx, ay = w * 0.44f;
        arrow.reset();
        arrow.moveTo(ax - s * 0.55f, ay - s * 0.55f);
        arrow.lineTo(ax + s * 0.62f, ay - s * 0.08f);
        arrow.lineTo(ax + s * 0.12f, ay + s * 0.12f);
        arrow.lineTo(ax - s * 0.08f, ay + s * 0.62f);
        arrow.close();
        p.setStrokeJoin(Paint.Join.ROUND);
        p.setStrokeWidth(3 * u);
        p.setColor(paused ? 0xFF55585C : drag ? Ui.LIME : Ui.TEXT);
        p.setStyle(drag ? Paint.Style.FILL_AND_STROKE : Paint.Style.STROKE);
        c.drawPath(arrow, p);

        p.setStyle(Paint.Style.FILL);
        p.setTextAlign(Paint.Align.CENTER);
        p.setTypeface(Ui.BOLD);
        p.setTextSize(14 * u);
        p.setColor(Ui.TEXT);
        String name = TextUtils.ellipsize(device, new android.text.TextPaint(p), w * 0.55f, TextUtils.TruncateAt.END).toString();
        c.drawText(name, cx, w * 0.19f, p);

        String msg = paused ? "Pauza" : drag ? "Prevlačenje" : "Povezano";
        int col = paused ? Ui.DIM : Ui.LIME;
        if (rg > 0) {
            msg = bezelScrolls ? (ringDir > 0 ? "Skrol dolje" : "Skrol gore") : (ringDir > 0 != bezelFlipped ? "Glasnije" : "Tiše");
            col = ringDir > 0 ? Ui.LIME : Ui.VIOLET;
        }
        if (fl > 0 && flashAt >= ringAt) { msg = flash; col = flashColor; }
        p.setTextSize(13 * u);
        p.setColor(col);
        c.drawText(msg, cx, w * 0.655f, p);

        // pauza i postavke
        for (int i = 0; i < 2; i++) {
            float bx = w * (i == 0 ? 0.36f : 0.64f), by = w * 0.80f;
            p.setStyle(Paint.Style.FILL);
            p.setColor(0xFF1A1B1D);
            c.drawCircle(bx, by, 19 * u, p);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(u);
            p.setColor(0x29FFFFFF);
            c.drawCircle(bx, by, 19 * u, p);
            p.setStrokeWidth(2.6f * u);
            p.setColor(Ui.TEXT);
            if (i == 0 && !paused) {
                c.drawLine(bx - 3.6f * u, by - 6 * u, bx - 3.6f * u, by + 6 * u, p);
                c.drawLine(bx + 3.6f * u, by - 6 * u, bx + 3.6f * u, by + 6 * u, p);
            } else if (i == 0) {
                arrow.reset();
                arrow.moveTo(bx - 4 * u, by - 6.5f * u);
                arrow.lineTo(bx + 6.5f * u, by);
                arrow.lineTo(bx - 4 * u, by + 6.5f * u);
                arrow.close();
                p.setStyle(Paint.Style.FILL_AND_STROKE);
                c.drawPath(arrow, p);
            } else {
                for (int k = -1; k <= 1; k++) {
                    float ly = by + k * 6 * u, kx = bx + (k == 0 ? 3 : -3) * u;
                    p.setStrokeWidth(1.8f * u);
                    c.drawLine(bx - 8 * u, ly, bx + 8 * u, ly, p);
                    p.setStrokeWidth(5.4f * u);
                    c.drawPoint(kx, ly, p);
                }
            }
        }
        if (fl > 0 || rg > 0) postInvalidateOnAnimation();
    }
}
