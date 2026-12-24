package com.basaofficial.airmouse;

import static org.junit.Assert.*;
import static org.robolectric.Shadows.shadowOf;

import android.Manifest;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothHidDevice;
import android.bluetooth.BluetoothHidDeviceAppQosSettings;
import android.bluetooth.BluetoothHidDeviceAppSdpSettings;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.PorterDuff;
import android.graphics.PorterDuffXfermode;
import android.os.Looper;
import android.os.SystemClock;
import android.view.InputDevice;
import android.view.MotionEvent;
import android.view.View;
import java.io.File;
import java.io.FileOutputStream;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.concurrent.Executor;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.android.controller.ActivityController;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.GraphicsMode;
import org.robolectric.annotation.Implementation;
import org.robolectric.annotation.Implements;
import org.robolectric.shadow.api.Shadow;
import org.robolectric.shadows.ShadowBluetoothDevice;

@RunWith(RobolectricTestRunner.class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = 34, qualifiers = "w225dp-h225dp-round-watch-340dpi", shadows = ScreenTest.FakeHid.class)
public class ScreenTest {
    private BluetoothAdapter adapter;

    /** Lažni Bluetooth miš: pamti šta je poslano i odmah odgovara na spajanje. */
    @Implements(BluetoothHidDevice.class)
    public static class FakeHid {
        static BluetoothHidDevice.Callback cb;
        static BluetoothDevice on;
        static boolean app, answer = true;
        static final List<String> log = new ArrayList<>();

        static void reset() { cb = null; on = null; app = false; answer = true; log.clear(); }

        @Implementation protected boolean registerApp(BluetoothHidDeviceAppSdpSettings s, BluetoothHidDeviceAppQosSettings i,
                BluetoothHidDeviceAppQosSettings o, Executor e, BluetoothHidDevice.Callback c) {
            if (app) return false;
            app = true; cb = c;
            c.onAppStatusChanged(null, true);
            return true;
        }
        @Implementation protected boolean unregisterApp() { app = false; log.add("odjava"); return true; }
        @Implementation protected boolean connect(BluetoothDevice d) {
            log.add("spoji " + d.getName());
            if (answer) { on = d; cb.onConnectionStateChanged(d, 2); }
            return true;
        }
        @Implementation protected boolean disconnect(BluetoothDevice d) {
            log.add("prekini " + d.getName());
            if (d.equals(on)) { on = null; cb.onConnectionStateChanged(d, 0); }
            return true;
        }
        @Implementation protected List<BluetoothDevice> getConnectedDevices() { return on == null ? List.of() : List.of(on); }
        @Implementation protected int getConnectionState(BluetoothDevice d) { return d.equals(on) ? 2 : 0; }
        @Implementation protected boolean sendReport(BluetoothDevice d, int id, byte[] r) {
            log.add(id + ":" + Arrays.toString(r));
            return true;
        }
        /** Sistem ugasi miša kad aplikacija nije na ekranu. */
        static void systemDrop() {
            BluetoothDevice d = on;
            app = false; on = null;
            if (d != null) cb.onConnectionStateChanged(d, 0);
            cb.onAppStatusChanged(null, false);
        }
    }

    private static void tapRow(MainActivity a, String text) {
        ArrayList<View> out = new ArrayList<>();
        root(a).findViewsWithText(out, text, View.FIND_VIEWS_WITH_TEXT);
        assertFalse("nema reda: " + text, out.isEmpty());
        ((View) out.get(0).getParent()).performClick();
    }

    private void rotate(MainActivity a, double angle) throws Exception {
        java.lang.reflect.Field f = MainActivity.class.getDeclaredField("engine");
        f.setAccessible(true);
        LogicTest.feed((MouseEngine) f.get(a), 0, 0, 1, angle, SystemClock.uptimeMillis());
    }

    @Test public void cijeliPut() throws Exception {
        ActivityController<MainActivity> ac = Robolectric.buildActivity(MainActivity.class).setup();
        MainActivity a = ac.get();
        idle(2500);
        assertEquals(MainActivity.Screen.LIST, a.screen);
        tapRow(a, "Moj laptop");
        idle(10);
        assertEquals(MainActivity.Screen.DIRECTION, a.screen);     // prvi put traži smjer
        tapRow(a, "Preskoči");
        assertEquals(MainActivity.Screen.MOUSE, a.screen);
        FakeHid.log.clear();
        rotate(a, 0); idle(20); rotate(a, -0.05); idle(20);
        assertEquals(List.of("2:[0, 65, 0, 0]"), FakeHid.log);
        FakeHid.log.clear();
        a.tap();                                    // dodir = desni klik
        for (int i = 0; i < 8; i++) { idle(20); rotate(a, -0.05); }
        assertEquals(List.of("2:[2, 0, 0, 0]", "2:[0, 0, 0, 0]"), FakeHid.log);
        FakeHid.log.clear();
        a.bezel(2); a.bezel(-1);                    // promjena smjera poništi red
        idle(500); shadowOf(volumeLooper(a)).idleFor(Duration.ofMillis(500));
        assertTrue(FakeHid.log.toString(), FakeHid.log.contains("3:[-23, 0]") || FakeHid.log.contains("3:[-22, 0]"));
        assertEquals("3:[0, 0]", FakeHid.log.get(FakeHid.log.size() - 1));

        // okret bezela kroz aktivnost, kako stiže na satu
        FakeHid.log.clear();
        idle(700);
        a.dispatchGenericMotionEvent(rotary(-1));
        shadowOf(volumeLooper(a)).idleFor(Duration.ofMillis(200));
        assertEquals(List.of("3:[-23, 0]", "3:[0, 0]"), FakeHid.log);

        // drugi uređaj: nazad pa izaberi TV
        a.back();
        idle(10);
        assertNull(FakeHid.on);
        tapRow(a, "TV dnevna soba");
        idle(10);
        assertEquals("TV dnevna soba", FakeHid.on.getName());

        // ekran se ugasi, sistem prekine vezu, pa se sat sam vrati na isti uređaj
        shadowOf(a.getSystemService(android.os.PowerManager.class)).turnScreenOn(false);
        ac.pause().stop();
        FakeHid.systemDrop();
        idle(5000);
        assertFalse(a.isFinishing());
        shadowOf(a.getSystemService(android.os.PowerManager.class)).turnScreenOn(true);
        ac.restart().start().resume();
        idle(100);
        assertEquals(MainActivity.Screen.MOUSE, a.screen);
        assertEquals("TV dnevna soba", FakeHid.on.getName());

        // izlaz: veza prekinuta i miš odjavljen
        FakeHid.log.clear();
        ac.pause().stop();
        assertTrue(a.isFinishing());
        assertEquals(List.of("prekini TV dnevna soba", "odjava"), FakeHid.log);
        ac.destroy();
    }

    private static Looper volumeLooper(MainActivity a) throws Exception {
        java.lang.reflect.Field l = MainActivity.class.getDeclaredField("link");
        l.setAccessible(true);
        java.lang.reflect.Field m = HidLink.class.getDeclaredField("media");
        m.setAccessible(true);
        return ((android.os.Handler) m.get(l.get(a))).getLooper();
    }

    @Test public void uredjajKojiSeNeJavlja() {
        MainActivity a = Robolectric.buildActivity(MainActivity.class).setup().get();
        idle(2500);
        FakeHid.answer = false;
        tapRow(a, "Moj laptop");
        idle(10_000);
        assertEquals(MainActivity.Screen.CONNECTING, a.screen);
        idle(11_000);
        assertEquals(MainActivity.Screen.LIST, a.screen);
    }

    @Test public void prekidVezeVracaListu() {
        MainActivity a = Robolectric.buildActivity(MainActivity.class).setup().get();
        idle(2500);
        tapRow(a, "Moj laptop");
        idle(10);
        FakeHid.cb.onConnectionStateChanged(FakeHid.on, 0);
        idle(10);
        assertEquals(MainActivity.Screen.LIST, a.screen);
    }

    @Before public void bluetooth() {
        shadowOf(RuntimeEnvironment.getApplication()).grantPermissions(Manifest.permission.BLUETOOTH_CONNECT,
            Manifest.permission.BLUETOOTH_SCAN, Manifest.permission.BLUETOOTH_ADVERTISE);
        adapter = RuntimeEnvironment.getApplication().getSystemService(BluetoothManager.class).getAdapter();
        shadowOf(adapter).setEnabled(true);
        FakeHid.reset();
        shadowOf(adapter).setProfileProxy(BluetoothProfile.HID_DEVICE, Shadow.newInstanceOf(BluetoothHidDevice.class));
        shadowOf(adapter).setBondedDevices(Set.of(dev("00:11:22:33:44:01", "Moj laptop", 12),
            dev("00:11:22:33:44:02", "TV dnevna soba", 12)));
    }

    private BluetoothDevice dev(String addr, String name, int bond) {
        BluetoothDevice d = ShadowBluetoothDevice.newInstance(addr);
        ShadowBluetoothDevice s = Shadow.extract(d);
        s.setName(name);
        s.setAlias(name);
        s.setBondState(bond);
        return d;
    }

    /** Slika okruglog ekrana 480×480, kao na Galaxy Watch Ultra. */
    private static void shot(View v, String name) throws Exception {
        int s = 480;
        v.measure(View.MeasureSpec.makeMeasureSpec(s, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(s, View.MeasureSpec.EXACTLY));
        v.layout(0, 0, s, s);
        Bitmap b = Bitmap.createBitmap(s, s, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        c.drawColor(Color.BLACK);
        v.draw(c);
        Bitmap m = Bitmap.createBitmap(s, s, Bitmap.Config.ARGB_8888);
        Canvas mc = new Canvas(m);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        mc.drawCircle(s / 2f, s / 2f, s / 2f, p);
        p.setXfermode(new PorterDuffXfermode(PorterDuff.Mode.SRC_IN));
        mc.drawBitmap(b, 0, 0, p);
        File f = new File("build/shots/" + name + ".png");
        f.getParentFile().mkdirs();
        try (FileOutputStream o = new FileOutputStream(f)) { m.compress(Bitmap.CompressFormat.PNG, 100, o); }
    }

    private static void idle(int ms) { shadowOf(Looper.getMainLooper()).idleFor(Duration.ofMillis(ms)); }
    private static View root(MainActivity a) { return ((android.view.ViewGroup) a.findViewById(android.R.id.content)).getChildAt(0); }

    @Test public void ekrani() throws Exception {
        ActivityController<MainActivity> ac = Robolectric.buildActivity(MainActivity.class).setup();
        MainActivity a = ac.get();
        assertEquals(MainActivity.Screen.SPLASH, a.screen);
        for (int t : new int[] { 700, 850, 1500 }) {
            Ui.Loader l = new Ui.Loader(a, "AirMouse", "bashlab", () -> { });
            l.fixedTime = (long) t;
            shot(l, "loader-" + t);
        }
        idle(2500);
        shot(root(a), "poslije-loadera");
        assertEquals(MainActivity.Screen.LIST, a.screen);
        BluetoothDevice pc = dev("00:11:22:33:44:01", "Moj laptop", 12);
        a.prefs.setLast(pc.getAddress());
        a.renderList(List.of(pc, dev("00:11:22:33:44:02", "TV dnevna soba", 12)),
            List.of(dev("00:11:22:33:44:03", "Tablet", 10)), false);
        shot(root(a), "lista");
        Ui.Loader l = new Ui.Loader(a, "Moj laptop", "Povezujem…", null);
        l.fixedTime = 700L;
        shot(l, "povezivanje");
        a.showSettings();
        shot(root(a), "postavke");
        a.showCalibration(null);
        shot(root(a), "podesavanje");
        a.startDirection();
        shot(root(a), "smjer");
        a.prefs.setDirectionDone();
        a.onConnected(pc);
        assertEquals(MainActivity.Screen.MOUSE, a.screen);
        shot(root(a), "mis");
        MouseView mv = (MouseView) ((android.view.ViewGroup) root(a)).getChildAt(0);
        idle(1000);
        mv.flash("Lijevi klik", Ui.LIME);
        idle(150);
        shot(mv, "mis-klik");
        idle(2000);
        mv.onGenericMotionEvent(rotary(-1));
        shot(mv, "mis-glasnoca");
    }

    @Test public void izlazGasiAplikaciju() {
        ActivityController<MainActivity> ac = Robolectric.buildActivity(MainActivity.class).setup();
        idle(2500);
        ac.pause().stop();
        assertTrue(ac.get().isFinishing());
        ac.destroy();
    }

    @Test public void ugasenEkranNijeOdmahIzlaz() {
        ActivityController<MainActivity> ac = Robolectric.buildActivity(MainActivity.class).setup();
        idle(2500);
        shadowOf(ac.get().getSystemService(android.os.PowerManager.class)).turnScreenOn(false);
        ac.pause().stop();
        assertFalse(ac.get().isFinishing());
        idle(61_000);
        assertTrue(ac.get().isFinishing());
    }

    @Test public void nazadSaMisaVodiNaListu() {
        MainActivity a = Robolectric.buildActivity(MainActivity.class).setup().get();
        idle(2500);
        a.prefs.setDirectionDone();
        a.onConnected(adapter.getRemoteDevice("00:11:22:33:44:01"));
        a.onBackPressed();
        assertEquals(MainActivity.Screen.LIST, a.screen);
        assertFalse(a.isFinishing());
        a.onBackPressed();
        assertTrue(a.isFinishing());
    }

    // ---------- dodiri na ekranu miša ----------
    static class Rec implements MouseView.Actions {
        final List<String> log = new ArrayList<>();
        int bezel; float scroll;
        public void tap() { log.add("klik"); }
        public void drag(boolean d) { log.add(d ? "drži" : "pusti"); }
        public void scroll(float s) { scroll += s; }
        public void bezel(int s) { bezel += s; }
        public void touching(boolean d) { }
        public void pause() { log.add("pauza"); }
        public void settings() { log.add("postavke"); }
        public void back() { log.add("nazad"); }
    }

    private static MotionEvent rotary(float v) {
        MotionEvent.PointerProperties pp = new MotionEvent.PointerProperties();
        MotionEvent.PointerCoords pc = new MotionEvent.PointerCoords();
        pc.setAxisValue(MotionEvent.AXIS_SCROLL, v);
        long t = SystemClock.uptimeMillis();
        return MotionEvent.obtain(t, t, MotionEvent.ACTION_SCROLL, 1, new MotionEvent.PointerProperties[] { pp },
            new MotionEvent.PointerCoords[] { pc }, 0, 0, 1, 1, 0, 0, InputDevice.SOURCE_ROTARY_ENCODER, 0);
    }

    private static void touch(View v, int action, float x, float y) {
        long t = SystemClock.uptimeMillis();
        MotionEvent e = MotionEvent.obtain(t, t, action, x, y, 0);
        v.onTouchEvent(e);
        e.recycle();
    }

    private static void line(View v, float x0, float y0, float x1, float y1) {
        touch(v, 0, x0, y0);
        for (int i = 1; i <= 10; i++) touch(v, 2, x0 + (x1 - x0) * i / 10, y0 + (y1 - y0) * i / 10);
        touch(v, 1, x1, y1);
    }

    @Test public void dodiri() {
        idle(5000);
        Rec r = new Rec();
        MouseView v = new MouseView(RuntimeEnvironment.getApplication(), "PC", r);
        v.layout(0, 0, 480, 480);
        touch(v, 0, 240, 200); touch(v, 1, 240, 200);
        assertEquals(List.of("klik"), r.log); r.log.clear();
        touch(v, 0, 240, 200); idle(600); touch(v, 1, 240, 200);
        assertEquals(List.of("drži", "pusti"), r.log); r.log.clear();
        line(v, 240, 150, 240, 300);
        assertTrue(r.scroll > 3); assertEquals(List.of(), r.log);
        line(v, 150, 240, 400, 240);
        assertEquals(List.of("nazad"), r.log); r.log.clear();
        line(v, 10, 240, 300, 245);
        assertEquals(List.of("nazad"), r.log); r.log.clear();
        line(v, 0.36f * 480, 384, 0.36f * 480, 384);
        line(v, 0.64f * 480, 384, 0.64f * 480, 384);
        assertEquals(List.of("pauza", "postavke"), r.log); r.log.clear();

        // krug po rubu od vrha udesno 90° = glasnije, nazad = tiše
        touch(v, 0, 240, 20);
        for (int d = 3; d <= 90; d += 3) touch(v, 2, 240 + 220 * (float) Math.sin(Math.toRadians(d)), 240 - 220 * (float) Math.cos(Math.toRadians(d)));
        assertEquals(7, r.bezel);
        for (int d = 90; d >= 0; d -= 3) touch(v, 2, 240 + 220 * (float) Math.sin(Math.toRadians(d)), 240 - 220 * (float) Math.cos(Math.toRadians(d)));
        touch(v, 1, 240, 20);
        assertEquals(0, r.bezel, 1);
        assertEquals(List.of(), r.log);

        int before = r.bezel;
        v.onGenericMotionEvent(rotary(-1));     // sistemski bezel u smjeru kazaljke
        assertEquals(before + 1, r.bezel);
    }
}
