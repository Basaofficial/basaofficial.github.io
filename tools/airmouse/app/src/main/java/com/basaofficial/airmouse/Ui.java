package com.basaofficial.airmouse;

import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Boje, dugmad i bashlab logo. */
final class Ui {
    static final int LIME = 0xFF7CFF01, VIOLET = 0xFFA25CFF, TEXT = 0xFFF5F5F7, DIM = 0xFFA1A1A6;
    static final Typeface BOLD = Typeface.create("sans-serif", Typeface.BOLD);

    static int dp(Context c, float v) { return Math.round(v * c.getResources().getDisplayMetrics().density); }

    static TextView text(Context c, CharSequence s, float sp, int color, boolean bold) {
        TextView t = new TextView(c);
        t.setText(s);
        t.setTextSize(sp);
        t.setTextColor(color);
        t.setGravity(Gravity.CENTER);
        t.setIncludeFontPadding(false);
        if (bold) t.setTypeface(BOLD);
        return t;
    }

    /** Red u listi: naslov i mali opis u staklenoj kartici. */
    static LinearLayout row(Context c, CharSequence title, CharSequence sub, int subColor, Runnable click) {
        LinearLayout r = new LinearLayout(c);
        r.setOrientation(LinearLayout.VERTICAL);
        r.setGravity(Gravity.CENTER_VERTICAL);
        r.setMinimumHeight(dp(c, 50));
        r.setPadding(dp(c, 14), dp(c, 8), dp(c, 14), dp(c, 8));
        GradientDrawable g = new GradientDrawable();
        g.setColor(0xFF1A1B1D);
        g.setStroke(dp(c, 1), 0x29FFFFFF);
        g.setCornerRadius(dp(c, 25));
        r.setBackground(new RippleDrawable(ColorStateList.valueOf(0x33FFFFFF), g, null));
        TextView t = text(c, title, 15, TEXT, true);
        t.setMaxLines(1);
        t.setEllipsize(TextUtils.TruncateAt.END);
        r.addView(t);
        if (sub != null) {
            TextView s = text(c, sub, 12, subColor, false);
            s.setPadding(0, dp(c, 3), 0, 0);
            r.addView(s);
        }
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2);
        lp.bottomMargin = dp(c, 6);
        r.setLayoutParams(lp);
        if (click != null) r.setOnClickListener(v -> click.run());
        return r;
    }

    /** bashlab logo (tikvica s ">_"), iste putanje kao na sajtu. Crta u polje 64×64. */
    static final class Logo {
        private final Path body = new Path(), prompt = new Path();
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);

        Logo() {
            body.addRoundRect(new RectF(4, 4, 60, 60), 15, 15, Path.Direction.CW);
            body.moveTo(29, 20); body.lineTo(29, 29); body.lineTo(19.5f, 46.5f);
            body.quadTo(17.6f, 52, 23, 52); body.lineTo(41, 52);
            body.quadTo(46.4f, 52, 44.5f, 46.5f); body.lineTo(35, 29); body.lineTo(35, 20);
            body.moveTo(26.5f, 20); body.lineTo(37.5f, 20);
            prompt.moveTo(25.5f, 39.5f); prompt.lineTo(29.5f, 42.5f); prompt.lineTo(25.5f, 45.5f);
            prompt.moveTo(31, 45.3f); prompt.lineTo(38, 45.3f);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(3.2f);
            p.setStrokeCap(Paint.Cap.ROUND);
            p.setStrokeJoin(Paint.Join.ROUND);
        }

        void draw(Canvas c, float cx, float cy, float size, float rot, float alpha) {
            c.save();
            c.translate(cx, cy);
            c.rotate(rot);
            c.scale(size / 64, size / 64);
            c.translate(-32, -32);
            p.setColor(TEXT); p.setAlpha((int) (255 * alpha));
            c.drawPath(body, p);
            p.setColor(LIME); p.setAlpha((int) (255 * alpha));
            c.drawPath(prompt, p);
            c.restore();
        }
    }

    /**
     * Loader: logo se pojavi i jednom zavrti (kao na ostalim bashlab aplikacijama),
     * a dok traje spajanje vrti se stalno.
     */
    static final class Loader extends View {
        private final Logo logo = new Logo();
        private final Paint tp = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final String title, sub;
        private final Runnable done;    // null = vrti se bez kraja
        private long start = -1;
        Long fixedTime;                 // samo za slike ekrana

        Loader(Context c, String title, String sub, Runnable done) {
            super(c);
            this.title = title;
            this.sub = sub;
            this.done = done;
        }

        @Override protected void onAttachedToWindow() {
            super.onAttachedToWindow();
            if (done != null) postDelayed(done, 1500);
        }

        @Override protected void onDetachedFromWindow() {
            if (done != null) removeCallbacks(done);
            super.onDetachedFromWindow();
        }

        private static float ease(float x) {
            x = Math.max(0, Math.min(1, x));
            return x * x * (3 - 2 * x);
        }

        @Override protected void onDraw(Canvas c) {
            long now = android.os.SystemClock.uptimeMillis();
            if (start < 0) start = now;
            float t = fixedTime != null ? fixedTime : now - start;
            float w = getWidth(), h = getHeight(), u = w / 225f;
            float in = ease(t / 450);
            float rot = done != null ? 360 * ease((t - 450) / 900) : 360 * (((int) t) / 1400 + ease((t % 1400) / 1400));
            logo.draw(c, w / 2, h * 0.39f, 76 * u * (0.6f + 0.4f * in), rot, in);

            tp.setTextAlign(Paint.Align.CENTER);
            tp.setTypeface(BOLD);
            tp.setTextSize((title.length() > 14 ? 17 : 27) * u);
            String s = TextUtils.ellipsize(title, new android.text.TextPaint(tp), w * 0.8f, TextUtils.TruncateAt.END).toString();
            float tw = tp.measureText(s);
            tp.setColor(TEXT);
            tp.setShader(new LinearGradient(w / 2 - tw / 2, 0, w / 2 + tw / 2, 0, VIOLET, LIME, Shader.TileMode.CLAMP));
            tp.setAlpha((int) (255 * in));
            c.drawText(s, w / 2, h * 0.70f + (1 - in) * 15 * u, tp);
            tp.setShader(null);
            tp.setTypeface(Typeface.DEFAULT);
            tp.setTextSize(12 * u);
            tp.setColor(DIM);
            tp.setAlpha((int) (255 * in));
            c.drawText(sub, w / 2, h * 0.79f, tp);

            if (fixedTime != null) return;
            if (done == null || t < 1500) postInvalidateOnAnimation();
        }
    }
}
