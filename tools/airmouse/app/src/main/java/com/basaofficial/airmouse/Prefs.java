package com.basaofficial.airmouse;

import android.content.Context;
import android.content.SharedPreferences;

final class Prefs {
    static final int LEFT_CLICK = 0, RIGHT_CLICK = 1, OFF = 2;
    static final double[] SPEEDS = { 0.5, 0.75, 1, 1.5, 2 };
    private final SharedPreferences p;

    Prefs(Context c) { p = c.getSharedPreferences("airmouse", Context.MODE_PRIVATE); }

    int hand() { return p.getInt("ruka", MouseEngine.HAND_LEFT); }
    int speed() { return p.getInt("brzina", 2); }
    int pinch() { return p.getInt("pucanje", LEFT_CLICK); }
    int knock() { return p.getInt("kucanje", RIGHT_CLICK); }
    int tap() { return p.getInt("dodir", RIGHT_CLICK); }
    int steady() { return p.getInt("smirivanje", 0); }
    boolean swap() { return p.getInt("zamjena", 0) == 1; }
    int flipX() { return p.getInt("obrniX", 0); }
    int flipY() { return p.getInt("obrniY", 0); }
    boolean directionDone() { return p.getBoolean("smjer", false); }
    void setDirectionDone() { p.edit().putBoolean("smjer", true).apply(); }
    boolean calibrated() { return p.getBoolean("kalibrisan", false); }
    void setHand(int hand) { setDirection(hand, false, false, false); p.edit().putBoolean("kalibrisan", false).apply(); }
    void setDirection(int hand, boolean swap, boolean fx, boolean fy) {
        p.edit().putInt("ruka", hand).putInt("zamjena", swap ? 1 : 0).putInt("obrniX", fx ? 1 : 0)
            .putInt("obrniY", fy ? 1 : 0).putBoolean("smjer", true).putBoolean("kalibrisan", true).apply();
    }
    int bezel() { return p.getInt("bezel", 0); }       // 0 glasnoća, 1 skrol, 2 glasnoća obrnuto
    void set(String k, int v) { p.edit().putInt(k, v).apply(); }

    // Daljinski: šta pošalje pokret, istim redom kao natpisi u postavkama (0 = ništa).
    static final int[] TV_PINCH = { Hid.CH_UP, Hid.OK, 0 }, TV_KNOCK = { Hid.CH_DOWN, Hid.BACK, 0 };
    int pinchTv() { return p.getInt("pucanjeTv", 0); }
    int knockTv() { return p.getInt("kucanjeTv", 0); }
    int bezelTv() { return p.getInt("bezelTv", 0); }   // 0 glasnoća, 1 kanali, 2 glasnoća obrnuto
    /** Kad daljinski sluša pokrete: 0 samo dok ekran svijetli, da slučajan trzaj ne mijenja kanal, 1 uvijek. */
    int gesturesTv() { return p.getInt("pokretiTv", 0); }
    /** Pamti se za svaki uređaj: hoće li se otvoriti daljinski ili miš. */
    boolean tv(String addr, boolean def) { return p.getBoolean("tv " + addr, def); }
    void setTv(String addr, boolean on) { p.edit().putBoolean("tv " + addr, on).apply(); }

    float pinchThr() { return p.getFloat("pragPucanja", GestureDetector.DEFAULT_PINCH); }
    float knockThr() { return p.getFloat("pragKucanja", GestureDetector.DEFAULT_KNOCK); }
    void setThresholds(float a, float b) {
        p.edit().putFloat("pragPucanja", a).putFloat("pragKucanja", b).apply();
    }

    String last() { return p.getString("zadnji", ""); }
    void setLast(String addr) { p.edit().putString("zadnji", addr).apply(); }
}
