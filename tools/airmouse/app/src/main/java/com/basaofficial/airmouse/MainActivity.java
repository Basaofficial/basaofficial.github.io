package com.basaofficial.airmouse;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothClass;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.HapticFeedbackConstants;
import android.view.MotionEvent;
import android.view.Surface;
import android.view.View;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Jedan ekran, bez servisa u pozadini: kad izađeš, veza se prekida i proces se gasi. */
@SuppressLint("MissingPermission")
public class MainActivity extends Activity implements HidLink.Listener, MouseView.Actions, TvView.Actions {

    enum Screen { SPLASH, MESSAGE, LIST, CONNECTING, MOUSE, TV, SETTINGS, CALIBRATE, DIRECTION }

    private static final String[] PERMS = {
        Manifest.permission.BLUETOOTH_CONNECT, Manifest.permission.BLUETOOTH_SCAN,
        Manifest.permission.BLUETOOTH_ADVERTISE };
    private static final long CONNECT_TIMEOUT = 20_000, DIM_AFTER = 12_000;
    private static final java.util.regex.Pattern TV_NAME = java.util.regex.Pattern.compile(
        "\\btv\\b|bravia|shield|chromecast|mi ?box|mi ?tv|androidtv|googletv", java.util.regex.Pattern.CASE_INSENSITIVE);

    private static final Handler MAIN = new Handler(Looper.getMainLooper());
    private static final Runnable KILL = () -> android.os.Process.killProcess(android.os.Process.myPid());

    private final Handler h = new Handler(Looper.getMainLooper());
    Prefs prefs;
    private Root root;
    Screen screen = Screen.SPLASH;
    private Screen settingsFrom = Screen.LIST;     // odakle su otvorene postavke: LIST, MOUSE ili TV
    private Pad pad;                                // miš ili daljinski, ako je na ekranu
    private ScrollView scroll;

    private BluetoothAdapter adapter;
    private HidLink link;
    private MouseEngine engine;
    private GestureDetector gestures;
    private Motion motion;
    private BluetoothDevice device, bonding;
    private String deviceName = "";
    private final Map<String, BluetoothDevice> found = new LinkedHashMap<>();
    private String note;
    private boolean systemDialog, receiverOn, stopped, incoming;
    private long pairingUntil;          // dok je sat vidljiv, sistem može otvoriti prozor za uparivanje
    private static int alive;

    // ---------- život aplikacije ----------

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        alive++;
        MAIN.removeCallbacks(KILL);         // ponovo otvorena prije nego se stari proces ugasio
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        prefs = new Prefs(this);
        BluetoothManager bm = getSystemService(BluetoothManager.class);
        adapter = bm == null ? null : bm.getAdapter();
        engine = new MouseEngine((bt, dx, dy, w) -> { if (link != null) link.sendMouse(bt, dx, dy, w); });
        gestures = new GestureDetector(new GestureDetector.Listener() {
            @Override public void onCandidate() { engine.freezeUntil(SystemClock.uptimeMillis() + 200); }
            @Override public void onGesture(int type, float peak) { gesture(type, peak); }
        });
        motion = new Motion(this, engine, gestures);
        root = new Root(this);
        setContentView(root);
        show(Screen.SPLASH, new Ui.Loader(this, "AirMouse", "bashlab", this::begin));
    }

    @Override protected void onStart() {
        super.onStart();
        stopped = false;
        h.removeCallbacks(sleepExit);
        if (link != null) link.ensureRegistered();
        if (screen == Screen.TV) awake();
        else if (needsSensors(screen)) motion.start(true);
    }

    @Override protected void onStop() {
        super.onStop();
        stopped = true;
        engine.reset();
        motion.stop();
        if (isFinishing()) return;
        if (systemDialog || bonding != null || SystemClock.elapsedRealtime() < pairingUntil) {
            h.postDelayed(sleepExit, 120_000);          // preko nas je sistemski prozor, to nije izlaz
            return;
        }
        PowerManager pm = getSystemService(PowerManager.class);
        if (pm.isInteractive()) shutdown();             // izašao si: ugasi sve
        else h.postDelayed(sleepExit, 60_000);          // samo se ugasio ekran: sačekaj minut
    }

    private final Runnable sleepExit = this::shutdown;

    /** Izlaz: pusti dugmad, prekini vezu, odjavi miša i ugasi proces. */
    void shutdown() {
        if (isFinishing()) return;
        release();
        finishAndRemoveTask();
    }

    private void release() {
        h.removeCallbacksAndMessages(null);
        motion.stop();
        engine.reset();
        if (receiverOn) {
            receiverOn = false;
            unregisterReceiver(receiver);
            if (adapter != null) adapter.cancelDiscovery();
        }
        if (link != null) { link.close(); link = null; }
    }

    @Override protected void onDestroy() {
        release();
        super.onDestroy();
        if (--alive == 0) MAIN.postDelayed(KILL, 800);   // malo vremena da Bluetooth stigne prekinuti vezu
    }

    /** Bezel uvijek stigne do miša, i kad sistem fokus drži negdje drugo. */
    @Override public boolean dispatchGenericMotionEvent(MotionEvent e) {
        if (pad != null && pad.onGenericMotionEvent(e)) return true;
        return super.dispatchGenericMotionEvent(e);
    }

    @Override public void onBackPressed() { back(); }

    @Override public void back() {
        switch (screen) {
            case CONNECTING:
            case MOUSE:
            case TV:
                if (link != null) { engine.reset(); link.disconnect(); }
                showList();
                break;
            case SETTINGS:
                if (fromPad() && link != null && link.isConnected()) showPad();
                else showList();
                break;
            case DIRECTION:
                leaveDirection();
                break;
            case CALIBRATE:
                showSettings();
                break;
            default:
                shutdown();
        }
    }

    // ---------- dozvole i Bluetooth ----------

    private boolean allowed() {
        for (String p : PERMS)
            if (checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) return false;
        return true;
    }

    private void begin() {
        if (adapter == null) {
            message("Nema Bluetootha", "Ovaj uređaj ne podržava Bluetooth.", null, null);
        } else if (!allowed()) {
            message("Dozvola", "Za spajanje na računar ili TV treba dozvola za uređaje u blizini.", "Dozvoli", () -> {
                systemDialog = true;
                requestPermissions(PERMS, 1);
            });
        } else if (!adapter.isEnabled()) {
            message("Bluetooth je isključen", "Uključi ga da se sat može spojiti.", "Uključi", () ->
                system(new Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE), 2));
        } else {
            if (link == null) link = new HidLink(this, this);
            if (!receiverOn) {
                IntentFilter f = new IntentFilter(BluetoothDevice.ACTION_FOUND);
                f.addAction(BluetoothDevice.ACTION_BOND_STATE_CHANGED);
                f.addAction(BluetoothDevice.ACTION_NAME_CHANGED);
                f.addAction(BluetoothAdapter.ACTION_DISCOVERY_STARTED);
                f.addAction(BluetoothAdapter.ACTION_DISCOVERY_FINISHED);
                registerReceiver(receiver, f, Context.RECEIVER_EXPORTED);   // šalje ih Bluetooth sistem
                receiverOn = true;
            }
            showList();
        }
    }

    /** Sistemski prozor prekrije aplikaciju: to nije izlaz, pa se ne gasi. */
    private void system(Intent i, int code) {
        systemDialog = true;
        try {
            startActivityForResult(i, code);
        } catch (RuntimeException e) {
            systemDialog = false;
            note = "Sat ovo ne podržava";
            if (screen == Screen.LIST) showList();
        }
    }

    @Override public void onRequestPermissionsResult(int code, String[] p, int[] r) {
        systemDialog = false;
        if (r.length == 0) return;
        if (allowed()) begin();
        else message("Bez dozvole ne može", "Uključi je u postavkama sata: Aplikacije → Bash AirMouse → Dozvole.",
            "Postavke", () -> system(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                android.net.Uri.fromParts("package", getPackageName(), null)), 3));
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        systemDialog = false;
        if (code == 4) {
            if (result != RESULT_CANCELED) pairingUntil = SystemClock.elapsedRealtime() + 120_000;
            note = result == RESULT_CANCELED ? "Sat nije vidljiv" : "Sat je vidljiv, dodaj ga na računaru";
            if (screen == Screen.LIST) showList();
        } else {
            begin();
        }
    }

    private final BroadcastReceiver receiver = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) {
            BluetoothDevice d = i.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE, BluetoothDevice.class);
            String a = String.valueOf(i.getAction());
            if (a.equals(BluetoothDevice.ACTION_BOND_STATE_CHANGED) && d != null) {
                int st = i.getIntExtra(BluetoothDevice.EXTRA_BOND_STATE, 0);
                if (st == BluetoothDevice.BOND_BONDING && bonding == null) {
                    bonding = d;                // uparivanje je pokrenuo računar
                    incoming = true;
                } else if (d.equals(bonding) && incoming && st != BluetoothDevice.BOND_BONDING) {
                    bonding = null;
                    incoming = false;
                    // računar se obično sam spoji; ako ne, spajamo se mi
                    if (st == BluetoothDevice.BOND_BONDED) h.postDelayed(() -> {
                        if (screen == Screen.LIST && link != null && !link.isConnected()) connect(d);
                    }, 3000);
                } else if (d.equals(bonding)) {
                    if (st == BluetoothDevice.BOND_BONDED) { bonding = null; connect(d); return; }
                    if (st == BluetoothDevice.BOND_NONE) {
                        bonding = null;
                        note = "Uparivanje nije uspjelo";
                        showList();
                        return;
                    }
                }
            } else if (d != null) {
                if (d.getBondState() == BluetoothDevice.BOND_BONDED || d.getName() == null || !HidLink.canUseMouse(d)) return;
                if (found.put(d.getAddress(), d) != null && a.equals(BluetoothDevice.ACTION_FOUND)) return;
            }
            if (screen == Screen.LIST) showList();
        }
    };

    // ---------- spajanje ----------

    private void pick(BluetoothDevice d) {
        adapter.cancelDiscovery();
        note = null;
        if (d.getBondState() == BluetoothDevice.BOND_BONDED) { connect(d); return; }
        bonding = d;
        incoming = false;
        connecting(d, "Potvrdi kod na oba uređaja");
        if (!d.createBond()) {
            bonding = null;
            note = "Uparivanje nije uspjelo";
            showList();
        }
    }

    private void connect(BluetoothDevice d) {
        connecting(d, "Povezujem…");
        h.removeCallbacks(timeout);
        h.postDelayed(timeout, CONNECT_TIMEOUT);
        if (link != null) link.connect(d);
    }

    private void connecting(BluetoothDevice d, String sub) {
        device = d;
        deviceName = name(d);
        show(Screen.CONNECTING, new Ui.Loader(this, deviceName, sub, null));
    }

    private final Runnable timeout = this::timedOut;

    private void timedOut() {
        if (screen != Screen.CONNECTING) return;
        if (stopped) { h.postDelayed(timeout, CONNECT_TIMEOUT); return; }   // ekran je ugašen
        if (link != null) link.disconnect();
        failed();
    }

    private void failed() {
        note = deviceName + " se ne javlja. Provjeri mu Bluetooth, ili ga ukloni i upari ponovo.";
        showList();
    }

    @Override public void onConnected(BluetoothDevice d) {
        h.removeCallbacks(timeout);
        device = d;
        bonding = null;
        deviceName = name(d);
        prefs.setLast(d.getAddress());
        note = null;
        buzz(40);
        settingsFrom = prefs.tv(d.getAddress(), looksLikeTv(d)) ? Screen.TV : Screen.MOUSE;
        showPad();
    }

    @Override public void onDisconnected(BluetoothDevice d) {
        h.removeCallbacks(timeout);
        engine.reset();
        // sistem sam prekine vezu dok je ekran ugašen: poveži se opet kad se upali
        if (screen == Screen.CONNECTING) failed();
        else if (screen == Screen.MOUSE || screen == Screen.TV || fromPad()
            && (screen == Screen.SETTINGS || screen == Screen.CALIBRATE || screen == Screen.DIRECTION)) {
            if (stopped && link != null) connect(d);
            else { note = "Veza je prekinuta"; buzz(120); showList(); }
        }
    }

    @Override public void onUnavailable() {
        message("Miš nije dostupan", "Zatvori druge aplikacije za miš (npr. WearMouse) i pokušaj ponovo.",
            "Pokušaj ponovo", () -> {
                if (link != null) { link.close(); link = null; }
                begin();
            });
    }

    private static String name(BluetoothDevice d) {
        String n = d.getAlias();
        return n == null ? d.getAddress() : n;
    }

    /** Prvo spajanje: TV otvara daljinski, sve ostalo miša. Poslije se pamti šta si zadnje koristio. */
    static boolean looksLikeTv(BluetoothDevice d) { return kind(d).equals("TV"); }

    private static String kind(BluetoothDevice d) {
        if (TV_NAME.matcher(name(d)).find()) return "TV";
        BluetoothClass c = d.getBluetoothClass();
        switch (c == null ? -1 : c.getMajorDeviceClass()) {
            case BluetoothClass.Device.Major.COMPUTER: return "Računar";
            case BluetoothClass.Device.Major.PHONE: return "Telefon";
            case BluetoothClass.Device.Major.AUDIO_VIDEO: return "TV";
            default: return "Uređaj";
        }
    }

    // ---------- ekrani ----------

    private boolean needsSensors(Screen s) {
        if (s == Screen.TV) return Prefs.TV_PINCH[prefs.pinchTv()] != 0 || Prefs.TV_KNOCK[prefs.knockTv()] != 0;
        return s == Screen.MOUSE || s == Screen.CALIBRATE || s == Screen.DIRECTION;
    }

    private boolean fromPad() { return settingsFrom == Screen.MOUSE || settingsFrom == Screen.TV; }

    /** Ekran za spojeni uređaj: daljinski, ili miš (koji prvi put traži smjer). */
    private void showPad() {
        if (settingsFrom == Screen.TV) showTv();
        else if (prefs.directionDone()) showMouse();
        else startDirection();
    }

    private void show(Screen s, View v) {
        screen = s;
        pad = v instanceof Pad ? (Pad) v : null;
        h.removeCallbacks(dim);
        brightness(WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE);
        if (s != Screen.DIRECTION) motion.tap = null;
        if (needsSensors(s) && !stopped) motion.start(s != Screen.TV); else motion.stop();
        root.removeAllViews();
        root.addView(v, new FrameLayout.LayoutParams(-1, -1));
        v.requestFocus();
    }

    /** Lista koja se skrola i bezelom, s razmakom da redovi ne upadnu u oblinu ekrana. */
    private LinearLayout list(Screen s, String title, String sub) {
        int keep = scroll != null && screen == s ? scroll.getScrollY() : 0;
        ScrollView sv = new ScrollView(this);
        sv.setVerticalScrollBarEnabled(false);
        sv.setFocusable(true);
        sv.setFocusableInTouchMode(true);
        sv.setDefaultFocusHighlightEnabled(false);
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        int w = getResources().getDisplayMetrics().widthPixels;
        l.setPadding(w * 8 / 100, w * 11 / 100, w * 8 / 100, w * 24 / 100);
        l.addView(Ui.text(this, title, 17, Ui.TEXT, true));
        if (sub != null) {
            TextView t = Ui.text(this, sub, 12, Ui.DIM, false);
            t.setPadding(w * 9 / 100, Ui.dp(this, 5), w * 9 / 100, 0);
            l.addView(t);
        }
        View gap = new View(this);
        l.addView(gap, new LinearLayout.LayoutParams(1, Ui.dp(this, 10)));
        sv.addView(l);
        show(s, sv);
        scroll = sv;
        if (keep > 0) sv.post(() -> sv.scrollTo(0, keep));
        return l;
    }

    private void message(String title, String text, String button, Runnable click) {
        LinearLayout l = list(Screen.MESSAGE, title, text);
        if (button != null) l.addView(Ui.row(this, button, null, 0, click));
        l.addView(Ui.row(this, "Zatvori", null, 0, this::shutdown));
    }

    private void showList() {
        h.removeCallbacks(timeout);
        List<BluetoothDevice> paired = new ArrayList<>();
        String last = prefs.last();
        for (BluetoothDevice d : adapter.getBondedDevices()) {
            if (!HidLink.canUseMouse(d)) continue;
            if (d.getAddress().equals(last)) paired.add(0, d); else paired.add(d);
        }
        renderList(paired, new ArrayList<>(found.values()), adapter.isDiscovering());
    }

    void renderList(List<BluetoothDevice> paired, List<BluetoothDevice> fresh, boolean searching) {
        LinearLayout l = list(Screen.LIST, "Uređaji", note != null ? note : "Izaberi šta želiš upravljati");
        for (BluetoothDevice d : paired) {
            boolean last = d.getAddress().equals(prefs.last());
            l.addView(Ui.row(this, name(d), kind(d) + (last ? " · zadnji korišten" : ""),
                last ? Ui.LIME : Ui.DIM, () -> pick(d)));
        }
        for (BluetoothDevice d : fresh) {
            if (d.getBondState() == BluetoothDevice.BOND_BONDED) continue;
            l.addView(Ui.row(this, name(d), kind(d) + " · novi, dodirni za uparivanje", Ui.VIOLET, () -> pick(d)));
        }
        l.addView(Ui.row(this, searching ? "Tražim…" : "Traži nove uređaje",
            searching ? "Uključi Bluetooth na računaru" : null, Ui.DIM, () -> {
                if (adapter.isDiscovering()) return;
                note = null;
                found.clear();
                adapter.startDiscovery();
            }));
        l.addView(Ui.row(this, "Učini sat vidljivim", "Pa ga dodaj s računara ili TV-a", Ui.DIM, () ->
            system(new Intent(BluetoothAdapter.ACTION_REQUEST_DISCOVERABLE)
                .putExtra(BluetoothAdapter.EXTRA_DISCOVERABLE_DURATION, 120), 4)));
        l.addView(Ui.row(this, "Postavke", null, 0, () -> { settingsFrom = Screen.LIST; showSettings(); }));
    }

    void showMouse() {
        engine.configure(prefs.hand(), Prefs.SPEEDS[prefs.speed()], prefs.steady() == 1,
            upsideDown());
        engine.setDirection(prefs.swap(), prefs.flipX() == 1, prefs.flipY() == 1);
        engine.setPaused(false);
        gestures.setThresholds(prefs.pinchThr(), prefs.knockThr());
        gestures.block(0.5f);
        MouseView v = new MouseView(this, deviceName, this);
        v.bezelScrolls = prefs.bezel() == 1;
        v.bezelFlipped = prefs.bezel() == 2;
        show(Screen.MOUSE, v);
    }

    /** Kao WearMouse. Poslije kalibracije se ne gleda, jer je položaj sata već uračunat. */
    private boolean upsideDown() {
        return !prefs.calibrated() && android.provider.Settings.System.getInt(getContentResolver(),
            android.provider.Settings.System.USER_ROTATION, Surface.ROTATION_0) == Surface.ROTATION_180;
    }

    // ---------- daljinski za TV ----------

    void showTv() {
        engine.reset();
        engine.setPaused(true);
        gestures.setThresholds(prefs.pinchThr(), prefs.knockThr());
        gestures.block(0.5f);
        TvView v = new TvView(this, deviceName, this);
        v.bezelChannels = prefs.bezelTv() == 1;
        v.bezelFlipped = prefs.bezelTv() == 2;
        bezelLeft = 0;
        show(Screen.TV, v);
        awake();
    }

    private int bezelLeft;
    private final Runnable dim = this::dimmed;

    /** Dok gledaš TV, ekran sata potamni i senzori miruju: štedi bateriju i ne mijenja kanal slučajno. */
    private void dimmed() {
        brightness(0.01f);
        if (prefs.gesturesTv() == 0) motion.stop();
    }

    /** Dodir, bezel ili pokret vrate svjetlinu i ponovo uključe pokrete. */
    private void awake() {
        if (screen != Screen.TV) return;
        brightness(WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE);
        if (needsSensors(screen) && !stopped) motion.start(false);
        h.removeCallbacks(dim);
        h.postDelayed(dim, DIM_AFTER);
    }

    private void brightness(float b) {
        WindowManager.LayoutParams p = getWindow().getAttributes();
        if (p.screenBrightness == b) return;
        p.screenBrightness = b;
        getWindow().setAttributes(p);
    }

    @Override public void key(int usage) { if (link != null) link.key(usage); }
    @Override public void hold(int usage) { if (link != null) link.hold(usage); }
    @Override public void tv() { switchPad(Screen.TV); }
    @Override public void mouse() { switchPad(Screen.MOUSE); }

    private void switchPad(Screen s) {
        engine.reset();
        settingsFrom = s;
        if (device != null) prefs.setTv(device.getAddress(), s == Screen.TV);
        buzz(25);
        showPad();
    }

    private void showTvSettings() {
        LinearLayout l = list(Screen.SETTINGS, "Daljinski", null);
        option(l, "Pucanje prstima", "pucanjeTv", prefs.pinchTv(), "Sljedeći kanal", "OK", "Isključeno");
        option(l, "Kucanje", "kucanjeTv", prefs.knockTv(), "Prethodni kanal", "Nazad", "Isključeno");
        option(l, "Bezel", "bezelTv", prefs.bezelTv(), "Glasnoća", "Kanali", "Glasnoća, obrnuto");
        option(l, "Pokreti ruke", "pokretiTv", prefs.gesturesTv(), "Dok ekran svijetli", "Uvijek");
        l.addView(Ui.row(this, "Ugasi ili upali TV", "Pali ga samo dok je veza živa", Ui.DIM, () -> key(Hid.POWER)));
        pinchRow(l);
        l.addView(Ui.row(this, "Otvori miša", "Ili povuci s desnog ruba ulijevo", Ui.VIOLET, this::mouse));
        l.addView(Ui.row(this, "Nazad", null, 0, this::back));
    }

    // ---------- kalibracija smjera ----------

    private Direction direction;

    void startDirection() {
        engine.reset();
        engine.setPaused(true);
        Direction d = direction = new Direction();
        showDirection();
        motion.tap = (x, y, z, w, now) -> {
            if (d.onRotation(x, y, z, w, now)) {
                Direction.Step s = d.step;
                h.post(() -> { if (screen == Screen.DIRECTION && direction == d) directionStep(s); });
            }
        };
    }

    private void directionStep(Direction.Step s) {
        buzz(s == Direction.Step.DONE ? 90 : 35);
        if (s == Direction.Step.DONE) {
            Direction.Result r = direction.result;
            prefs.setDirection(r.hand, r.swap, r.flipX, r.flipY);
            android.widget.Toast.makeText(this, "Smjer je podešen", android.widget.Toast.LENGTH_SHORT).show();
            leaveDirection();
        } else {
            showDirection();
        }
    }

    private void leaveDirection() {
        prefs.setDirectionDone();
        if (fromPad() && link != null && link.isConnected()) showPad();
        else showSettings();
    }

    void showDirection() {
        Direction.Step s = direction.step;
        String big, sub;
        switch (s) {
            case RIGHT: big = "→"; sub = "Pomjeri ruku DESNO"; break;
            case UP: big = "↑"; sub = "Pomjeri ruku GORE"; break;
            case HOLD_UP: big = "•"; sub = "Vrati ruku u sredinu i drži mirno"; break;
            case FAILED: big = "?"; sub = "Pokreti su bili preslični. Prvo desno, pa gore."; break;
            default: big = "•"; sub = "Uperi ruku u ekran kao daljinski i drži mirno";
        }
        LinearLayout l = list(Screen.DIRECTION, "Smjer", sub);
        TextView t = Ui.text(this, big, 52, Ui.LIME, true);
        t.setPadding(0, 0, 0, Ui.dp(this, 8));
        l.addView(t);
        if (s == Direction.Step.FAILED) l.addView(Ui.row(this, "Ponovi", null, 0, this::startDirection));
        l.addView(Ui.row(this, "Preskoči", null, 0, this::leaveDirection));
    }

    void showSettings() {
        if (settingsFrom == Screen.TV) { showTvSettings(); return; }
        LinearLayout l = list(Screen.SETTINGS, "Postavke", null);
        String[] click = { "Lijevi klik", "Desni klik", "Isključeno" };
        l.addView(Ui.row(this, "Kalibriši smjer", "Pomjeriš desno pa gore", Ui.VIOLET, this::startDirection));
        option(l, "Lijevo i desno", "obrniX", prefs.flipX(), "Normalno", "Obrnuto");
        option(l, "Gore i dolje", "obrniY", prefs.flipY(), "Normalno", "Obrnuto");
        option(l, "Sat nosim", "ruka", prefs.hand(), "Na lijevoj ruci", "U ruci", "Na desnoj ruci");
        option(l, "Brzina kursora", "brzina", prefs.speed(), "Vrlo spora", "Spora", "Normalna", "Brza", "Vrlo brza");
        option(l, "Pucanje prstima", "pucanje", prefs.pinch(), click);
        option(l, "Kucanje", "kucanje", prefs.knock(), click);
        option(l, "Dodir ekrana", "dodir", prefs.tap(), click);
        option(l, "Bezel", "bezel", prefs.bezel(), "Glasnoća", "Skrol", "Glasnoća, obrnuto");
        if (link != null && link.isConnected())
            l.addView(Ui.row(this, "Proba glasnoće", "Pošalje 5 × glasnije", Ui.DIM, () -> {
                link.volume(5);
                h.postDelayed(() -> android.widget.Toast.makeText(this, link != null && link.volumeSent
                    ? "Poslano. Ako se zvuk nije promijenio, ukloni sat iz Bluetootha na računaru i upari ponovo."
                    : "Bluetooth nije poslao tipku", android.widget.Toast.LENGTH_LONG).show(), 500);
            }));
        option(l, "Smirivanje kursora", "smirivanje", prefs.steady(), "Isključeno", "Uključeno");
        pinchRow(l);
        if (settingsFrom == Screen.MOUSE)
            l.addView(Ui.row(this, "Daljinski za TV", "Ili povuci ulijevo na ekranu miša", Ui.VIOLET, this::tv));
        l.addView(Ui.row(this, "Nazad", null, 0, this::back));
    }

    private void pinchRow(LinearLayout l) {
        l.addView(Ui.row(this, "Podesi pucanje", "Sat nauči tvoj pokret", Ui.DIM, () -> {
            samples.clear();
            pinchPeaks = null;
            showCalibration(null);
        }));
    }

    private void option(LinearLayout l, String title, String key, int value, String... names) {
        l.addView(Ui.row(this, title, names[value], Ui.LIME, () -> {
            int next = (value + 1) % names.length;
            // nova ruka: stara kalibracija smjera više ne važi
            if (key.equals("ruka")) prefs.setHand(next);
            else prefs.set(key, next);
            showSettings();
        }));
    }

    // ---------- podešavanje pucanja ----------

    private static final int PINCHES = 6, KNOCKS = 4;
    private final List<Float> samples = new ArrayList<>();
    private float[] pinchPeaks;

    void showCalibration(String warn) {
        gestures.setThresholds(0.5f, 9f);       // niski prag, da uhvati i slabo pucanje
        gestures.block(0.5f);
        boolean knocking = pinchPeaks != null;
        int need = knocking ? KNOCKS : PINCHES;
        String sub = warn != null ? warn : knocking
            ? "Kucni jako prstima o sto, ili drugom rukom po satu, " + need + " puta"
            : "Drži ruku mirno i pucni prstima " + need + " puta";
        LinearLayout l = list(Screen.CALIBRATE, knocking ? "Kucanje" : "Pucanje", sub);
        TextView n = Ui.text(this, samples.size() + " / " + need, 34, Ui.LIME, true);
        n.setPadding(0, 0, 0, Ui.dp(this, 10));
        l.addView(n);
        if (knocking) l.addView(Ui.row(this, "Preskoči kucanje", "Desni klik je dodir ekrana", Ui.DIM, () -> {
            prefs.setThresholds(Math.max(0.5f, GestureDetector.median(pinchPeaks) * 0.5f), 1000);
            prefs.set("kucanje", Prefs.OFF);
            calibrated("Podešeno bez kucanja");
        }));
        l.addView(Ui.row(this, "Odustani", null, 0, this::showSettings));
    }

    private void calibrated(String msg) {
        buzz(60);
        android.widget.Toast.makeText(this, msg, android.widget.Toast.LENGTH_SHORT).show();
        showSettings();
    }

    private void sample(float peak) {
        samples.add(peak);
        root.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK);
        if (samples.size() < (pinchPeaks == null ? PINCHES : KNOCKS)) { showCalibration(null); return; }
        float[] v = new float[samples.size()];
        for (int i = 0; i < v.length; i++) v[i] = samples.get(i);
        samples.clear();
        if (pinchPeaks == null) { pinchPeaks = v; buzz(60); showCalibration(null); return; }
        float[] t = GestureDetector.calibrate(pinchPeaks, v);
        if (t == null) { showCalibration("Kucanje je preslabo, kucni jače"); return; }
        prefs.setThresholds(t[0], t[1]);
        if (prefs.knock() == Prefs.OFF) prefs.set("kucanje", Prefs.RIGHT_CLICK);
        calibrated("Podešeno");
    }

    // ---------- akcije miša i daljinskog ----------

    /** Dolazi s niti senzora. */
    void gesture(int type, float peak) {
        if (screen == Screen.CALIBRATE) {
            h.post(() -> { if (screen == Screen.CALIBRATE) sample(peak); });
            return;
        }
        if (screen == Screen.TV) {
            int k = type == GestureDetector.KNOCK ? Prefs.TV_KNOCK[prefs.knockTv()] : Prefs.TV_PINCH[prefs.pinchTv()];
            if (k == 0) return;
            key(k);
            h.post(() -> { awake(); if (pad instanceof TvView) ((TvView) pad).pressed(k); });
            return;
        }
        if (screen != Screen.MOUSE || engine.isPaused()) return;
        int a = type == GestureDetector.KNOCK ? prefs.knock() : prefs.pinch();
        click(a);
        if (a != Prefs.OFF) h.post(() -> flash(a));
    }

    private void click(int action) {
        if (action != Prefs.OFF) engine.click(action == Prefs.LEFT_CLICK ? MouseEngine.LEFT : MouseEngine.RIGHT);
    }

    private void flash(int action) {
        if (pad != null && action != Prefs.OFF)
            pad.flash(action == Prefs.LEFT_CLICK ? "Lijevi klik" : "Desni klik",
                action == Prefs.LEFT_CLICK ? Ui.LIME : Ui.VIOLET);
    }

    @Override public void tap() { click(prefs.tap()); flash(prefs.tap()); }
    @Override public void drag(boolean down) { engine.button(MouseEngine.LEFT, down); }
    @Override public void scroll(float steps) { engine.wheel(steps); }
    @Override public void touching(boolean down) { gestures.block(down ? 3600 : 0.35f); awake(); }

    @Override public void bezel(int steps) {
        gestures.block(0.35f);          // vibracija bezela trese sat
        if (screen == Screen.TV) { tvBezel(steps); return; }
        if (prefs.bezel() == 1) engine.wheel(-steps);
        else if (link != null) link.volume(prefs.bezel() == 2 ? -steps : steps);
    }

    private void tvBezel(int steps) {
        awake();
        if (link == null) return;
        if (prefs.bezelTv() != 1) { link.volume(prefs.bezelTv() == 2 ? -steps : steps); return; }
        // tri koraka za jedan kanal, da jedan okret ne preleti pola liste
        if (bezelLeft * steps < 0) bezelLeft = 0;
        bezelLeft += steps;
        for (; Math.abs(bezelLeft) >= 3; bezelLeft -= 3 * Integer.signum(bezelLeft)) key(bezelLeft > 0 ? Hid.CH_UP : Hid.CH_DOWN);
    }

    @Override public void pause() {
        engine.setPaused(!engine.isPaused());
        if (pad instanceof MouseView) { ((MouseView) pad).paused = engine.isPaused(); pad.invalidate(); }
    }

    @Override public void settings() {
        engine.reset();
        settingsFrom = screen;          // MOUSE ili TV
        showSettings();
    }

    /** Vibracija trese i akcelerometar, pa se u tom trenutku ne slušaju pokreti. */
    private void buzz(int ms) {
        gestures.block(ms / 1000f + 0.3f);
        Vibrator v = getSystemService(Vibrator.class);
        if (v != null) v.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE));
    }

    // ---------- povlačenje udesno = nazad (miš i daljinski to rješavaju sami) ----------

    private final class Root extends FrameLayout {
        private float x0, y0;
        private boolean swiping;

        Root(Context c) { super(c); setBackgroundColor(0xFF000000); }

        @Override public boolean onInterceptTouchEvent(MotionEvent e) {
            if (pad != null) return false;
            if (e.getActionMasked() == MotionEvent.ACTION_DOWN) { x0 = e.getX(); y0 = e.getY(); swiping = false; }
            if (e.getActionMasked() == MotionEvent.ACTION_MOVE) {
                float dx = e.getX() - x0;
                if (dx > getWidth() * 0.08f && dx > 1.5f * Math.abs(e.getY() - y0)) swiping = true;
            }
            return swiping;
        }

        @Override public boolean onTouchEvent(MotionEvent e) {
            // prazan dio ekrana (npr. loader) nema dijete koje prima dodir
            if (e.getActionMasked() == MotionEvent.ACTION_UP && e.getX() - x0 > getWidth() * 0.3f
                && e.getX() - x0 > Math.abs(e.getY() - y0)) back();
            return true;
        }
    }
}
