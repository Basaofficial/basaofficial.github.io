/* Prema SensorFusionJni iz projekta WearMouse, Copyright 2018 Google LLC, Apache 2.0. */
package com.basaofficial.airmouse;

/** Isti izvorni C++ proračun rotacije koji koristi WearMouse (žiroskop + akcelerometar). */
final class SensorFusion {
    interface Listener { void onRotation(double x, double y, double z, double w); }

    static final boolean AVAILABLE = load();

    private final Listener listener;
    private final double[] orientation = new double[4];
    private long ptr;

    private static boolean load() {
        try {
            System.loadLibrary("sensor_fusion_jni");
            return true;
        } catch (UnsatisfiedLinkError e) {
            return false;
        }
    }

    SensorFusion(int periodUs, Listener l) {
        listener = l;       // prije nativeInit: prvi podatak može stići odmah
        ptr = nativeInit(new double[3], periodUs);
    }

    void destroy() {
        if (ptr != 0) nativeDestroy(ptr);
        ptr = 0;
    }

    /** Zove se iz C++ niti pri svakom podatku žiroskopa. */
    void onOrientation() { listener.onRotation(orientation[0], orientation[1], orientation[2], orientation[3]); }

    private native long nativeInit(double[] calibration, int periodUs);
    private native void nativeDestroy(long ptr);
}
