package com.basaofficial.airmouse;

import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothClass;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothHidDevice;
import android.bluetooth.BluetoothHidDeviceAppQosSettings;
import android.bluetooth.BluetoothHidDeviceAppSdpSettings;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.content.Context;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.Looper;

import java.util.ArrayDeque;

/** Bluetooth veza: sat se predstavi kao miš i šalje izvještaje izabranom uređaju. */
@SuppressLint("MissingPermission")   // MainActivity ga pravi tek kad su dozvole date
final class HidLink implements MouseEngine.Sender {
    interface Listener {
        void onConnected(BluetoothDevice d);
        void onDisconnected(BluetoothDevice d);
        /** HID se ne može pokrenuti (druga aplikacija ga drži, ili ga sat nema). */
        void onUnavailable();
    }

    private final Context ctx;
    private final BluetoothAdapter adapter;
    private final Listener listener;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final HandlerThread mediaThread = new HandlerThread("glasnoca");
    private final Handler media;

    private BluetoothHidDevice hid;
    private boolean registered, registering, closed;
    private BluetoothDevice wanted;
    private volatile BluetoothDevice connected;
    private final ArrayDeque<Integer> keys = new ArrayDeque<>();
    private int volQueue;
    private boolean sending;
    private final byte[] lastMouse = new byte[4];

    HidLink(Context c, Listener l) {
        ctx = c.getApplicationContext();
        listener = l;
        adapter = ctx.getSystemService(BluetoothManager.class).getAdapter();
        mediaThread.start();
        media = new Handler(mediaThread.getLooper());
        boolean ok = adapter.getProfileProxy(ctx, new BluetoothProfile.ServiceListener() {
            @Override public void onServiceConnected(int p, BluetoothProfile proxy) {
                if (closed) { adapter.closeProfileProxy(p, proxy); return; }
                hid = (BluetoothHidDevice) proxy;
                register();
            }
            @Override public void onServiceDisconnected(int p) {
                hid = null;
                registered = registering = false;
                lost();
            }
        }, BluetoothProfile.HID_DEVICE);
        if (!ok) main.post(l::onUnavailable);
    }

    /** Sistem odjavi miš kad se ekran ugasi, pa se po povratku mora ponovo prijaviti. */
    void ensureRegistered() { if (hid != null && !registered && !registering) register(); }

    private void register() {
        registering = true;
        boolean ok = hid.registerApp(
            new BluetoothHidDeviceAppSdpSettings("Bash AirMouse", "Air mouse", "bashlab",
                BluetoothHidDevice.SUBCLASS1_COMBO, Hid.DESCRIPTOR),
            null,
            new BluetoothHidDeviceAppQosSettings(BluetoothHidDeviceAppQosSettings.SERVICE_BEST_EFFORT,
                800, 9, 0, 11250, BluetoothHidDeviceAppQosSettings.MAX),
            Runnable::run, callback);
        if (!ok) { registering = false; listener.onUnavailable(); }
    }

    private final BluetoothHidDevice.Callback callback = new BluetoothHidDevice.Callback() {
        @Override public void onAppStatusChanged(BluetoothDevice d, boolean reg) {
            main.post(() -> {
                if (closed) return;
                registering = false;
                registered = reg;
                if (reg && wanted != null) startConnect();
                if (!reg) lost();
            });
        }

        @Override public void onConnectionStateChanged(BluetoothDevice d, int state) {
            main.post(() -> {
                if (closed) return;
                if (state == BluetoothProfile.STATE_CONNECTED) {
                    // čekamo drugi uređaj: ovaj se javio sam, odbij ga
                    if (wanted != null && !wanted.equals(d)) { hid.disconnect(d); return; }
                    wanted = null;
                    connected = d;
                    listener.onConnected(d);
                } else if (state == BluetoothProfile.STATE_DISCONNECTED) {
                    if (d.equals(connected)) {
                        lost();
                        if (wanted != null) startConnect();
                    } else if (d.equals(wanted)) {
                        wanted = null;
                        listener.onDisconnected(d);
                    } else if (wanted != null) {
                        startConnect();
                    }
                }
            });
        }

        @Override public void onGetReport(BluetoothDevice d, byte type, byte id, int size) {
            BluetoothHidDevice h = hid;
            if (h == null) return;
            if (type != BluetoothHidDevice.REPORT_TYPE_INPUT)
                h.reportError(d, BluetoothHidDevice.ERROR_RSP_UNSUPPORTED_REQ);
            else if (id == Hid.ID_MOUSE) h.replyReport(d, type, id, new byte[] { lastMouse[0], 0, 0, 0 });
            else if (id == Hid.ID_MEDIA) h.replyReport(d, type, id, new byte[2]);
            else h.reportError(d, BluetoothHidDevice.ERROR_RSP_INVALID_RPT_ID);
        }

        @Override public void onSetReport(BluetoothDevice d, byte type, byte id, byte[] data) {
            if (hid != null) hid.reportError(d, BluetoothHidDevice.ERROR_RSP_SUCCESS);
        }
    };

    private void lost() {
        BluetoothDevice d = connected;
        connected = null;
        if (d != null) listener.onDisconnected(d);
    }

    void connect(BluetoothDevice d) {
        if (d.equals(connected)) { listener.onConnected(d); return; }
        wanted = d;
        if (registered) startConnect(); else ensureRegistered();
    }

    private void startConnect() {
        if (hid == null || wanted == null) return;
        boolean busy = false;
        for (BluetoothDevice o : hid.getConnectedDevices())
            if (!o.equals(wanted)) { hid.disconnect(o); busy = true; }
        if (busy) return;                       // nastavlja se u onConnectionStateChanged
        if (hid.getConnectionState(wanted) == BluetoothProfile.STATE_CONNECTED) {
            connected = wanted;
            wanted = null;
            listener.onConnected(connected);
        } else {
            hid.connect(wanted);
        }
    }

    void disconnect() {
        BluetoothDevice w = wanted, c = connected;
        wanted = null;
        connected = null;
        if (hid == null) return;
        if (w != null) hid.disconnect(w);
        if (c != null) hid.disconnect(c);
    }

    boolean isConnected() { return connected != null; }

    @Override public void sendMouse(int buttons, int dx, int dy, int wheel) {
        BluetoothDevice d = connected;
        BluetoothHidDevice h = hid;
        if (d == null || h == null) return;
        byte[] r = { (byte) buttons, (byte) dx, (byte) dy, (byte) wheel };
        // prazan izvještaj šalje se samo ako se dugme promijenilo (štedi bateriju)
        if (dx == 0 && dy == 0 && wheel == 0 && lastMouse[0] == r[0]) return;
        lastMouse[0] = r[0];
        h.sendReport(d, Hid.ID_MOUSE, r);
    }

    /** Koraci glasnoće idu u red: svaki je jedan pritisak i puštanje tipke. */
    void volume(int steps) {
        media.post(() -> {
            if (volQueue != 0 && (volQueue > 0) != (steps > 0)) volQueue = 0;   // promijenjen smjer
            volQueue = Math.max(-12, Math.min(12, volQueue + steps));
            pump();
        });
    }

    /** Jedan pritisak tipke daljinskog. Tipke idu u red, da se brzi pritisci ne pregaze. */
    void key(int usage) {
        media.post(() -> {
            if (keys.size() < 8) keys.add(usage);
            pump();
        });
    }

    /** Tipka ostaje pritisnuta dok se ne pozove s 0; ponavlja je sam TV. */
    void hold(int usage) { media.post(() -> sendMedia(usage)); }

    private void pump() { if (!sending) { sending = true; step(); } }

    /** Prvo tipke, pa glasnoća: svaka se pritisne i pusti. */
    private void step() {
        if (connected == null) { keys.clear(); volQueue = 0; }
        int key;
        if (!keys.isEmpty()) {
            key = keys.remove();
        } else if (volQueue != 0) {
            boolean up = volQueue > 0;
            volQueue += up ? -1 : 1;
            key = up ? Hid.VOL_UP : Hid.VOL_DOWN;
        } else {
            sending = false;
            return;
        }
        sendMedia(key);
        media.postDelayed(() -> {
            sendMedia(0);
            media.postDelayed(this::step, 20);
        }, 20);
    }

    /** Je li Bluetooth prihvatio zadnju tipku. */
    volatile boolean volumeSent = true;

    private void sendMedia(int key) {
        BluetoothDevice d = connected;
        BluetoothHidDevice h = hid;
        if (d != null && h != null) volumeSent = h.sendReport(d, Hid.ID_MEDIA, new byte[] { (byte) key, (byte) (key >> 8) });
    }

    /** Potpuno gašenje: prekini vezu i odjavi miša iz sistema. */
    void close() {
        if (closed) return;
        closed = true;
        disconnect();
        if (hid != null) {
            try { hid.unregisterApp(); } catch (RuntimeException ignored) { }
            adapter.closeProfileProxy(BluetoothProfile.HID_DEVICE, hid);
            hid = null;
        }
        mediaThread.quitSafely();
    }

    /** Slušalice, satovi i miševi ne mogu primiti miša, pa ih ne nudimo. */
    static boolean canUseMouse(BluetoothDevice d) {
        BluetoothClass c = d.getBluetoothClass();
        if (c == null) return true;
        int m = c.getMajorDeviceClass();
        if (m == BluetoothClass.Device.Major.AUDIO_VIDEO) {
            // TV i soundbar s ekranom su isto audio/video: sakrij samo slušalice i zvučnike
            switch (c.getDeviceClass()) {
                case BluetoothClass.Device.AUDIO_VIDEO_WEARABLE_HEADSET:
                case BluetoothClass.Device.AUDIO_VIDEO_HANDSFREE:
                case BluetoothClass.Device.AUDIO_VIDEO_HEADPHONES:
                case BluetoothClass.Device.AUDIO_VIDEO_LOUDSPEAKER:
                case BluetoothClass.Device.AUDIO_VIDEO_PORTABLE_AUDIO:
                case BluetoothClass.Device.AUDIO_VIDEO_CAR_AUDIO:
                    return false;
                default: return true;
            }
        }
        return m != BluetoothClass.Device.Major.WEARABLE && m != BluetoothClass.Device.Major.PERIPHERAL
            && m != BluetoothClass.Device.Major.HEALTH;
    }
}
