package com.basaofficial.bashplay;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.DocumentsContract;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.webkit.WebViewAssetLoader;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.InputStream;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Iterator;
import java.util.Locale;
import java.util.Set;

/**
 * Bash Play — launcher u stilu SteamOS-a.
 * UI je u assets/ (HTML/CSS/JS), a ova klasa je "most" prema Androidu:
 * odabir foldera, skeniranje igara, pokretanje emulatora, kontroler.
 */
public class MainActivity extends Activity {

    private static final int REQ_FOLDER = 4201;
    private static final int MAX_FILES = 6000;

    private WebView web;
    private static final String HOME = "https://appassets.androidplatform.net/assets/index.html";
    private WebViewAssetLoader loader;
    /** true dok je otvoren ugrađeni emulator (player.html): tipke kontrolera idu u igru */
    private volatile boolean playerMode = false;
    private boolean selDown = false, startDown = false;
    private String pendingSystem = null;
    private final Handler ui = new Handler(Looper.getMainLooper());

    // analogna palica -> smjer sa ponavljanjem
    private String stickDir = null;
    private final Runnable stickRepeat = new Runnable() {
        @Override public void run() {
            if (stickDir != null) {
                js("window.pad&&pad('" + stickDir + "',1)");
                ui.postDelayed(this, 120);
            }
        }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }

        web = new WebView(this);
        web.setBackgroundColor(0xFF070B14);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setWebChromeClient(new WebChromeClient());
        // Sve iz assets/ ide preko https://appassets.androidplatform.net/assets/...
        // a ROM-ovi iz odabranih foldera preko .../rom/<base64 content uri>/<ime>
        loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .addPathHandler("/rom/", path -> {
                    try {
                        int slash = path.indexOf('/');
                        String b64 = slash < 0 ? path : path.substring(0, slash);
                        String uri = new String(Base64.decode(b64, Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING), "UTF-8");
                        InputStream in = getContentResolver().openInputStream(Uri.parse(uri));
                        Map<String, String> h = new HashMap<>();
                        h.put("Access-Control-Allow-Origin", "*");
                        h.put("Cache-Control", "no-store");
                        return new WebResourceResponse("application/octet-stream", null, 200, "OK", h, in);
                    } catch (Exception e) {
                        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not found", null, null);
                    }
                })
                .build();
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return loader.shouldInterceptRequest(r.getUrl());
            }
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if ("appassets.androidplatform.net".equals(u.getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (Exception ignored) { }
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(), "Bash");
        setContentView(web);
        hideBars();
        web.loadUrl(HOME);
    }

    // ---------- fullscreen ----------
    @SuppressWarnings("deprecation")
    private void hideBars() {
        web.setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                        | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideBars();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) {
            hideBars();
            js("window.onAppResume&&onAppResume()");
        }
    }

    private void js(final String code) {
        ui.post(() -> { if (web != null) web.evaluateJavascript(code, null); });
    }

    // ---------- kontroler ----------
    private static String mapKey(int code) {
        switch (code) {
            case KeyEvent.KEYCODE_DPAD_UP: return "up";
            case KeyEvent.KEYCODE_DPAD_DOWN: return "down";
            case KeyEvent.KEYCODE_DPAD_LEFT: return "left";
            case KeyEvent.KEYCODE_DPAD_RIGHT: return "right";
            case KeyEvent.KEYCODE_DPAD_CENTER:
            case KeyEvent.KEYCODE_BUTTON_A: return "a";
            case KeyEvent.KEYCODE_BUTTON_B:
            case KeyEvent.KEYCODE_BACK: return "b";
            case KeyEvent.KEYCODE_BUTTON_X: return "x";
            case KeyEvent.KEYCODE_BUTTON_Y: return "y";
            case KeyEvent.KEYCODE_BUTTON_L1:
            case KeyEvent.KEYCODE_BUTTON_L2: return "l";
            case KeyEvent.KEYCODE_BUTTON_R1:
            case KeyEvent.KEYCODE_BUTTON_R2: return "r";
            case KeyEvent.KEYCODE_BUTTON_START:
            case KeyEvent.KEYCODE_MENU: return "start";
            case KeyEvent.KEYCODE_BUTTON_SELECT:
            case KeyEvent.KEYCODE_BUTTON_MODE: return "select";
            default: return null;
        }
    }

    /** Kontroler -> tastatura za EmulatorJS (vidi EJS_defaultControls u player.js) */
    private static int gameKey(int code) {
        switch (code) {
            case KeyEvent.KEYCODE_BUTTON_A: return KeyEvent.KEYCODE_X;      // donje dugme -> B (RetroPad)
            case KeyEvent.KEYCODE_BUTTON_B: return KeyEvent.KEYCODE_Z;      // desno -> A
            case KeyEvent.KEYCODE_BUTTON_X: return KeyEvent.KEYCODE_S;      // lijevo -> Y
            case KeyEvent.KEYCODE_BUTTON_Y: return KeyEvent.KEYCODE_A;      // gore -> X
            case KeyEvent.KEYCODE_BUTTON_L1: return KeyEvent.KEYCODE_Q;
            case KeyEvent.KEYCODE_BUTTON_R1: return KeyEvent.KEYCODE_E;
            case KeyEvent.KEYCODE_BUTTON_L2: return KeyEvent.KEYCODE_TAB;
            case KeyEvent.KEYCODE_BUTTON_R2: return KeyEvent.KEYCODE_R;
            case KeyEvent.KEYCODE_BUTTON_START: return KeyEvent.KEYCODE_ENTER;
            case KeyEvent.KEYCODE_BUTTON_SELECT: return KeyEvent.KEYCODE_V;
            case KeyEvent.KEYCODE_DPAD_UP:
            case KeyEvent.KEYCODE_DPAD_DOWN:
            case KeyEvent.KEYCODE_DPAD_LEFT:
            case KeyEvent.KEYCODE_DPAD_RIGHT: return code;
            default: return 0;
        }
    }

    private void sendGameKey(int action, int code, KeyEvent src) {
        long t = src == null ? android.os.SystemClock.uptimeMillis() : src.getEventTime();
        long d = src == null ? t : src.getDownTime();
        web.dispatchKeyEvent(new KeyEvent(d, t, action, code, 0));
    }

    private boolean playerKey(KeyEvent e) {
        int code = e.getKeyCode();
        boolean down = e.getAction() == KeyEvent.ACTION_DOWN;
        if (code == KeyEvent.KEYCODE_BACK || code == KeyEvent.KEYCODE_BUTTON_MODE) {
            if (down && e.getRepeatCount() == 0) js("window.pad&&pad('b',0)");
            return true;
        }
        if (code == KeyEvent.KEYCODE_BUTTON_SELECT) selDown = down;
        if (code == KeyEvent.KEYCODE_BUTTON_START) startDown = down;
        if (selDown && startDown && down) { js("window.pad&&pad('menu',0)"); return true; }
        int g = gameKey(code);
        if (g == 0) return false;
        if (e.getRepeatCount() > 0) return true;
        sendGameKey(e.getAction(), g, e);
        return true;
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        if (playerMode && playerKey(e)) return true;
        String k = mapKey(e.getKeyCode());
        if (k != null) {
            if (e.getAction() == KeyEvent.ACTION_DOWN) {
                js("window.pad&&pad('" + k + "'," + e.getRepeatCount() + ")");
            }
            return true;
        }
        return super.dispatchKeyEvent(e);
    }

    @Override
    public boolean onGenericMotionEvent(MotionEvent ev) {
        int src = ev.getSource();
        if (((src & InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK
                || (src & InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD)
                && ev.getAction() == MotionEvent.ACTION_MOVE) {
            float x = ev.getAxisValue(MotionEvent.AXIS_HAT_X);
            float y = ev.getAxisValue(MotionEvent.AXIS_HAT_Y);
            if (Math.abs(x) < 0.5f && Math.abs(y) < 0.5f) {
                x = ev.getAxisValue(MotionEvent.AXIS_X);
                y = ev.getAxisValue(MotionEvent.AXIS_Y);
            }
            String dir = null;
            if (Math.abs(x) > Math.abs(y)) {
                if (x > 0.55f) dir = "right"; else if (x < -0.55f) dir = "left";
            } else {
                if (y > 0.55f) dir = "down"; else if (y < -0.55f) dir = "up";
            }
            if (playerMode) {
                if (dir == null ? stickDir != null : !dir.equals(stickDir)) {
                    if (stickDir != null) sendGameKey(KeyEvent.ACTION_UP, dirKey(stickDir), null);
                    stickDir = dir;
                    if (dir != null) sendGameKey(KeyEvent.ACTION_DOWN, dirKey(dir), null);
                }
                return true;
            }
            if (dir == null ? stickDir != null : !dir.equals(stickDir)) {
                ui.removeCallbacks(stickRepeat);
                stickDir = dir;
                if (dir != null) {
                    js("window.pad&&pad('" + dir + "',0)");
                    ui.postDelayed(stickRepeat, 380);
                }
            }
            return true;
        }
        return super.onGenericMotionEvent(ev);
    }

    private static int dirKey(String d) {
        switch (d) {
            case "up": return KeyEvent.KEYCODE_DPAD_UP;
            case "down": return KeyEvent.KEYCODE_DPAD_DOWN;
            case "left": return KeyEvent.KEYCODE_DPAD_LEFT;
            default: return KeyEvent.KEYCODE_DPAD_RIGHT;
        }
    }

    // ---------- odabir foldera ----------
    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != REQ_FOLDER) return;
        String sys = pendingSystem;
        pendingSystem = null;
        if (resultCode != RESULT_OK || data == null || data.getData() == null || sys == null) {
            js("window.onFolder&&onFolder(" + JSONObject.quote(sys == null ? "" : sys) + ",null,null)");
            return;
        }
        Uri tree = data.getData();
        try {
            getContentResolver().takePersistableUriPermission(tree,
                    Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        } catch (Exception ignored) {
            try {
                getContentResolver().takePersistableUriPermission(tree, Intent.FLAG_GRANT_READ_URI_PERMISSION);
            } catch (Exception ignored2) { }
        }
        String label = docIdToPath(DocumentsContract.getTreeDocumentId(tree));
        js("window.onFolder&&onFolder(" + JSONObject.quote(sys) + "," + JSONObject.quote(tree.toString())
                + "," + JSONObject.quote(label) + ")");
    }

    /** "primary:ROMs/psp" -> "/storage/emulated/0/ROMs/psp" */
    static String docIdToPath(String docId) {
        if (docId == null) return "";
        if (docId.startsWith("raw:")) return docId.substring(4);
        int i = docId.indexOf(':');
        if (i < 0) return docId;
        String vol = docId.substring(0, i);
        String rest = docId.substring(i + 1);
        String base = "primary".equalsIgnoreCase(vol) ? "/storage/emulated/0" : "/storage/" + vol;
        return rest.isEmpty() ? base : base + "/" + rest;
    }

    private static String ext(String name) {
        int d = name.lastIndexOf('.');
        return d < 0 ? "" : name.substring(d + 1).toLowerCase(Locale.ROOT);
    }

    private void walk(Uri tree, String docId, int depth, Set<String> exts, JSONArray out) {
        if (depth > 5 || out.length() >= MAX_FILES) return;
        Uri children = DocumentsContract.buildChildDocumentsUriUsingTree(tree, docId);
        String[] proj = {
                DocumentsContract.Document.COLUMN_DOCUMENT_ID,
                DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                DocumentsContract.Document.COLUMN_MIME_TYPE,
                DocumentsContract.Document.COLUMN_SIZE,
                DocumentsContract.Document.COLUMN_LAST_MODIFIED
        };
        try (Cursor c = getContentResolver().query(children, proj, null, null, null)) {
            if (c == null) return;
            while (c.moveToNext() && out.length() < MAX_FILES) {
                String id = c.getString(0);
                String name = c.getString(1);
                String mime = c.getString(2);
                if (name == null || name.startsWith(".")) continue;
                if (DocumentsContract.Document.MIME_TYPE_DIR.equals(mime)) {
                    walk(tree, id, depth + 1, exts, out);
                } else if (exts.contains(ext(name))) {
                    JSONObject o = new JSONObject();
                    o.put("n", name);
                    o.put("u", DocumentsContract.buildDocumentUriUsingTree(tree, id).toString());
                    o.put("p", docIdToPath(id));
                    o.put("s", c.isNull(3) ? 0 : c.getLong(3));
                    o.put("m", c.isNull(4) ? 0 : c.getLong(4));
                    out.put(o);
                }
            }
        } catch (Exception ignored) { }
    }

    // ---------- pokretanje ----------
    private boolean tryStart(Intent i, Uri grant, String pkg) {
        try {
            if (grant != null) {
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                i.setClipData(ClipData.newRawUri("rom", grant));
                try { grantUriPermission(pkg, grant, Intent.FLAG_GRANT_READ_URI_PERMISSION); } catch (Exception ignored) { }
            }
            startActivity(i);
            return true;
        } catch (ActivityNotFoundException | SecurityException e) {
            return false;
        } catch (Exception e) {
            return false;
        }
    }

    private String launch(JSONObject spec) throws Exception {
        String pkg = spec.optString("pkg", "");
        String act = spec.optString("act", "");
        String action = spec.optString("action", Intent.ACTION_VIEW);
        String data = spec.optString("data", "");
        String type = spec.optString("type", "");
        String grantStr = spec.optString("grant", "");
        Uri grant = grantStr.isEmpty() ? null : Uri.parse(grantStr);
        boolean launchOnly = spec.optBoolean("launchOnly", false);
        int flags = Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_CLEAR_TASK;

        if (pkg.isEmpty()) return "missing";
        PackageManager pm = getPackageManager();

        if (!launchOnly) {
            // 1) tačan poziv (komponenta + extras)
            Intent i = new Intent(action);
            if (!act.isEmpty()) i.setClassName(pkg, act); else i.setPackage(pkg);
            if (!data.isEmpty()) {
                if (!type.isEmpty()) i.setDataAndType(Uri.parse(data), type); else i.setData(Uri.parse(data));
            }
            JSONObject ex = spec.optJSONObject("extras");
            if (ex != null) for (Iterator<String> it = ex.keys(); it.hasNext(); ) {
                String k = it.next(); i.putExtra(k, ex.optString(k));
            }
            JSONObject ints = spec.optJSONObject("ints");
            if (ints != null) for (Iterator<String> it = ints.keys(); it.hasNext(); ) {
                String k = it.next(); i.putExtra(k, ints.optInt(k));
            }
            JSONObject arrs = spec.optJSONObject("arrays");
            if (arrs != null) for (Iterator<String> it = arrs.keys(); it.hasNext(); ) {
                String k = it.next();
                JSONArray a = arrs.optJSONArray(k);
                String[] v = new String[a == null ? 0 : a.length()];
                for (int n = 0; n < v.length; n++) v[n] = a.optString(n);
                i.putExtra(k, v);
            }
            i.addFlags(flags);
            if (tryStart(i, grant, pkg)) return "ok";

            // 2) rezerva: samo "otvori ovaj fajl" u tom paketu
            if (grant != null) {
                Intent v = new Intent(Intent.ACTION_VIEW);
                v.setPackage(pkg);
                v.setDataAndType(grant, "application/octet-stream");
                v.addFlags(flags);
                if (tryStart(v, grant, pkg)) return "fallback";
                Intent v2 = new Intent(Intent.ACTION_VIEW);
                v2.setPackage(pkg);
                v2.setData(grant);
                v2.addFlags(flags);
                if (tryStart(v2, grant, pkg)) return "fallback";
            }
        }
        // 3) zadnja rezerva: samo otvori emulator
        Intent l = pm.getLaunchIntentForPackage(pkg);
        if (l == null) l = pm.getLeanbackLaunchIntentForPackage(pkg);
        if (l != null) {
            l.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            if (tryStart(l, null, pkg)) return "opened";
        }
        return "missing";
    }

    // ---------- JS most ----------
    public class Bridge {

        @JavascriptInterface
        public String installed(String csv) {
            JSONObject o = new JSONObject();
            PackageManager pm = getPackageManager();
            for (String p : csv.split(",")) {
                p = p.trim();
                if (p.isEmpty()) continue;
                boolean has;
                try { pm.getPackageInfo(p, 0); has = true; } catch (Exception e) { has = false; }
                try { o.put(p, has); } catch (Exception ignored) { }
            }
            return o.toString();
        }

        @JavascriptInterface
        public void pickFolder(String sys) {
            pendingSystem = sys;
            ui.post(() -> {
                try {
                    Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
                    i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION
                            | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                            | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
                    startActivityForResult(i, REQ_FOLDER);
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "Nema file managera za odabir foldera", Toast.LENGTH_LONG).show();
                }
            });
        }

        @JavascriptInterface
        public void scan(final String sys, final String treeStr, final String extsCsv) {
            new Thread(() -> {
                JSONArray out = new JSONArray();
                try {
                    Set<String> exts = new HashSet<>();
                    for (String e : extsCsv.split(",")) exts.add(e.trim().toLowerCase(Locale.ROOT));
                    Uri tree = Uri.parse(treeStr);
                    walk(tree, DocumentsContract.getTreeDocumentId(tree), 0, exts, out);
                } catch (Exception ignored) { }
                js("window.onScan&&onScan(" + JSONObject.quote(sys) + "," + out.toString() + ")");
            }).start();
        }

        @JavascriptInterface
        public String launch(String json) {
            try {
                return MainActivity.this.launch(new JSONObject(json));
            } catch (Exception e) {
                return "error:" + e.getMessage();
            }
        }

        @JavascriptInterface
        public String readText(String uri) {
            try (InputStream in = getContentResolver().openInputStream(Uri.parse(uri))) {
                if (in == null) return "";
                byte[] buf = new byte[16384];
                int n = in.read(buf);
                return n <= 0 ? "" : new String(buf, 0, n, "UTF-8");
            } catch (Exception e) {
                return "";
            }
        }

        @JavascriptInterface
        public void openUrl(String url) {
            ui.post(() -> {
                try {
                    Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(i);
                } catch (Exception ignored) { }
            });
        }

        @JavascriptInterface
        public String battery() {
            try {
                BatteryManager bm = (BatteryManager) getSystemService(BATTERY_SERVICE);
                int pct = bm.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY);
                Intent b = registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
                int st = b == null ? -1 : b.getIntExtra(BatteryManager.EXTRA_STATUS, -1);
                boolean chg = st == BatteryManager.BATTERY_STATUS_CHARGING || st == BatteryManager.BATTERY_STATUS_FULL;
                return pct + "," + (chg ? 1 : 0);
            } catch (Exception e) {
                return "-1,0";
            }
        }

        @JavascriptInterface
        @SuppressWarnings("deprecation")
        public void vibrate(int ms) {
            try {
                Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE);
                if (v == null || !v.hasVibrator()) return;
                v.vibrate(VibrationEffect.createOneShot(Math.max(5, ms), VibrationEffect.DEFAULT_AMPLITUDE));
            } catch (Exception ignored) { }
        }

        @JavascriptInterface
        public void toast(String msg) {
            ui.post(() -> Toast.makeText(MainActivity.this, msg, Toast.LENGTH_SHORT).show());
        }

        @JavascriptInterface
        public String version() {
            try {
                PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0);
                return pi.versionName;
            } catch (Exception e) {
                return "1.0";
            }
        }

        @JavascriptInterface
        public void setPlayer(boolean on) {
            playerMode = on;
            selDown = startDown = false;
            ui.post(() -> { ui.removeCallbacks(stickRepeat); stickDir = null; });
        }

        @JavascriptInterface
        public void exitApp() {
            ui.post(() -> finishAndRemoveTask());
        }
    }
}
