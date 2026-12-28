package com.basaofficial.airmouse;

import android.content.Context;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.SystemClock;

/** Senzori sata: rotacija ide u kursor, akcelerometar u prepoznavanje pucanja i kucanja. */
final class Motion implements SensorEventListener {
    private static final int ROTATION_US = 11250;   // isti takt kao WearMouse (~89 Hz)
    private static final int ACCEL_US = 5000;       // 200 Hz, najviše bez posebne dozvole

    private final SensorManager sm;
    private final MouseEngine engine;
    private final GestureDetector gestures;
    private HandlerThread thread;
    private SensorFusion fusion;
    private boolean cursor;

    interface Rotation { void onRotation(double x, double y, double z, double w, long now); }
    /** Dodatni slušalac dok traje kalibracija smjera. */
    volatile Rotation tap;

    Motion(Context c, MouseEngine e, GestureDetector g) {
        sm = c.getSystemService(SensorManager.class);
        engine = e;
        gestures = g;
    }

    /** Daljinskom treba samo prepoznavanje pokreta: bez računanja kursora sat troši manje. */
    void start(boolean cursor) {
        if (thread != null) {
            if (this.cursor == cursor) return;
            stop();
        }
        this.cursor = cursor;
        thread = new HandlerThread("senzori", android.os.Process.THREAD_PRIORITY_URGENT_DISPLAY);
        thread.start();
        Handler h = new Handler(thread.getLooper());
        // Samsungov gotovi senzor rotacije je samo rezerva, isto kao što ga WearMouse ne koristi
        if (cursor && SensorFusion.AVAILABLE) fusion = new SensorFusion(ROTATION_US, this::rotation);
        else if (cursor) listen(Sensor.TYPE_GAME_ROTATION_VECTOR, ROTATION_US, h);
        listen(Sensor.TYPE_ACCELEROMETER, ACCEL_US, h);
        listen(Sensor.TYPE_GYROSCOPE, ROTATION_US, h);
    }

    private void listen(int type, int us, Handler h) {
        Sensor s = sm.getDefaultSensor(type);
        if (s != null) sm.registerListener(this, s, us, 0, h);
    }

    boolean running() { return thread != null; }

    void stop() {
        if (thread == null) return;
        if (fusion != null) { fusion.destroy(); fusion = null; }
        sm.unregisterListener(this);
        thread.quitSafely();
        thread = null;
    }

    private void rotation(double x, double y, double z, double w) {
        long now = SystemClock.uptimeMillis();
        Rotation r = tap;
        if (r != null) r.onRotation(x, y, z, w, now);
        engine.onOrientation(x, y, z, w, now);
    }

    @Override public void onSensorChanged(SensorEvent e) {
        float[] v = e.values;
        switch (e.sensor.getType()) {
            case Sensor.TYPE_GAME_ROTATION_VECTOR:
                double w = v.length > 3 ? v[3]
                    : Math.sqrt(Math.max(0, 1 - v[0] * v[0] - v[1] * v[1] - v[2] * v[2]));
                rotation(v[0], v[1], v[2], w);
                break;
            case Sensor.TYPE_ACCELEROMETER:
                gestures.onAccel(v[0], v[1], v[2], e.timestamp);
                break;
            case Sensor.TYPE_GYROSCOPE:
                gestures.onGyro(v[0], v[1], v[2]);
                break;
        }
    }

    @Override public void onAccuracyChanged(Sensor s, int a) { }
}
