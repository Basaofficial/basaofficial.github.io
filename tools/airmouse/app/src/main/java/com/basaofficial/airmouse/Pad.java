package com.basaofficial.airmouse;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.text.TextPaint;
import android.text.TextUtils;
import android.view.HapticFeedbackConstants;
import android.view.InputDevice;
import android.view.MotionEvent;
import android.view.View;

/** Zajednički dio ekrana miša i daljinskog: prsten po rubu, bezel i kratka potvrda. */
abstract class Pad extends View {
    interface Actions {
        void bezel(int steps);
        /** Prst je na ekranu ili se upravo digao: trzaj nije pucanje prstima. */
        void touching(boolean down);
        void settings();
        void back();
    }

    final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    final Handler h = new Handler(Looper.getMainLooper());
    final Path path = new Path();
    private final Actions act;
    private final RingTracker ring = new RingTracker();
    private final RectF box = new RectF();

    private float rotary;
    private long lastRotary;
    private String flash;
    int flashColor;
    private long flashAt = -10000, ringAt = -10000;
    private float ringAngle = -90;
    int ringDir;

    Pad(Context c, Actions a) {
        super(c);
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

    private void turn(int n) {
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
                turn(n);
            }
            return true;
        }
        return super.onGenericMotionEvent(e);
    }

    final void ringStart(float x, float y) { ring.start(x, y, getWidth()); }

    /** Prst kruži po rubu. Sistemski touch bezel već javlja isto okretanje: ne broji dvaput. */
    final void ringMove(float x, float y) {
        float w = getWidth();
        int n = ring.move(x, y, w);
        if (n != 0 && SystemClock.uptimeMillis() - lastRotary > 400) {
            ringAngle = (float) Math.toDegrees(Math.atan2(y - w / 2, x - w / 2));
            turn(n);
        }
    }

    final float flashGlow(long now) { return Math.max(0, 1 - (now - flashAt) / 700f); }
    final float ringGlow(long now) { return Math.max(0, 1 - (now - ringAt) / 900f); }

    @Override protected void onDetachedFromWindow() {
        h.removeCallbacksAndMessages(null);
        super.onDetachedFromWindow();
    }

    // ---------- crtanje ----------

    /** Tanka crtica po rubu, svijetli dok okrećeš. */
    final void drawRing(Canvas c, long now) {
        float w = getWidth(), u = w / 225f, in = 7 * u, rg = ringGlow(now);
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
    }

    /** Šta piše: zadnja potvrda, promjena na bezelu ili stalni tekst. Usput postavi boju. */
    final String status(long now, String idle, int idleColor, String turning) {
        if (flashGlow(now) > 0 && flashAt >= ringAt) { p.setColor(flashColor); return flash; }
        if (ringGlow(now) > 0) { p.setColor(ringDir > 0 ? Ui.LIME : Ui.VIOLET); return turning; }
        p.setColor(idleColor);
        return idle;
    }

    /** Podebljan tekst u sredini, skraćen da stane u zadanu širinu. Boja je već postavljena. */
    final void label(Canvas c, String s, float cx, float y, float size, float max) {
        p.setStyle(Paint.Style.FILL);
        p.setTextAlign(Paint.Align.CENTER);
        p.setTypeface(Ui.BOLD);
        p.setTextSize(size);
        c.drawText(TextUtils.ellipsize(s, new TextPaint(p), max, TextUtils.TruncateAt.END).toString(), cx, y, p);
    }

    /** Okruglo tamno dugme s tankim rubom. Poslije njega se crta ikona, bijelom linijom. */
    final void disc(Canvas c, float x, float y, float r, float u, int fill) {
        p.setStyle(Paint.Style.FILL);
        p.setColor(fill);
        c.drawCircle(x, y, r, p);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(u);
        p.setColor(0x29FFFFFF);
        c.drawCircle(x, y, r, p);
        p.setColor(Ui.TEXT);
        p.setStrokeCap(Paint.Cap.ROUND);
        p.setStrokeJoin(Paint.Join.ROUND);
    }

    /** Tri klizača: postavke. */
    final void sliders(Canvas c, float x, float y, float u) {
        for (int k = -1; k <= 1; k++) {
            float ly = y + k * 6 * u, kx = x + (k == 0 ? 3 : -3) * u;
            p.setStrokeWidth(1.8f * u);
            c.drawLine(x - 8 * u, ly, x + 8 * u, ly, p);
            p.setStrokeWidth(5.4f * u);
            c.drawPoint(kx, ly, p);
        }
    }
}
