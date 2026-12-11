package com.penmouse.app;

import android.app.Activity;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.net.SocketTimeoutException;
import java.net.URLEncoder;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * PenMouse: crni (AMOLED) ekran koji olovku/prste salje PC-u kao mis.
 * Sama povrsina je web stranica sa PC servera (PenMouse.exe) u WebView-u;
 * aplikacija dodaje: automatsko pronalazenje PC-a, pamcenje koda,
 * pravi fullscreen i ekran koji se ne gasi.
 */
public class MainActivity extends Activity {
    private static final int DEFAULT_PORT = 8777;
    private static final int DISCOVERY_PORT = 8778;

    private final Handler ui = new Handler(Looper.getMainLooper());
    private SharedPreferences prefs;
    private WebView web;
    private ScrollView formScroll;
    private TextView status;
    private EditText codeIn, ipIn;
    private Button connectBtn;
    private int attempt = 0;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        prefs = getSharedPreferences("penmouse", MODE_PRIVATE);

        Window w = getWindow();
        w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        w.getDecorView().setBackgroundColor(Color.BLACK);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams lp = w.getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            w.setAttributes(lp);
        }

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        web = buildWebView();
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        formScroll = buildForm();
        root.addView(formScroll, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        immersive();

        if (!prefs.getString("code", "").isEmpty()) connect();
        else showForm("Upiši kod koji piše u PenMouse prozoru na PC-u.");
    }

    // ------------------------------------------------------------------ UI
    private WebView buildWebView() {
        WebView v = new WebView(this);
        v.setBackgroundColor(Color.BLACK);
        v.setVisibility(View.GONE);
        v.setOverScrollMode(View.OVER_SCROLL_NEVER);
        v.setVerticalScrollBarEnabled(false);
        v.setHorizontalScrollBarEnabled(false);
        WebSettings s = v.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        s.setUserAgentString(s.getUserAgentString() + " PenMouseApp/1.0");
        v.setWebViewClient(new WebViewClient() {
            @Override
            public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError err) {
                if (req.isForMainFrame())
                    showForm("Ne mogu do PC-a. Je li PenMouse.exe upaljen i jeste li na istom Wi-Fi-ju?");
            }

            @Override
            public void onReceivedHttpError(WebView view, WebResourceRequest req, WebResourceResponse r) {
                if (req.isForMainFrame() && r.getStatusCode() == 403) {
                    prefs.edit().remove("code").apply();
                    codeIn.setText("");
                    showForm("Pogrešan kod. Upiši kod koji piše u PenMouse prozoru na PC-u.");
                }
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                return true; // nikad ne napustaj PenMouse stranicu
            }
        });
        return v;
    }

    private ScrollView buildForm() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER_HORIZONTAL);
        int p = dp(24);
        box.setPadding(p, p, p, p);

        TextView title = new TextView(this);
        title.setText("PenMouse");
        title.setTextColor(0xFF33AA66);
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 26);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setGravity(Gravity.CENTER);
        box.addView(title);

        status = new TextView(this);
        status.setTextColor(0xFF888888);
        status.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        status.setGravity(Gravity.CENTER);
        status.setPadding(0, dp(10), 0, dp(16));
        box.addView(status);

        codeIn = field("Kod sa PC-a (npr. gVpsA2bd)");
        codeIn.setText(prefs.getString("code", ""));
        box.addView(codeIn, fieldLp());

        ipIn = field("IP adresa PC-a (prazno = automatski)");
        ipIn.setText(prefs.getString("manualip", ""));
        ipIn.setImeOptions(EditorInfo.IME_ACTION_GO);
        ipIn.setOnEditorActionListener((v, id, e) -> { connectFromForm(); return true; });
        box.addView(ipIn, fieldLp());

        connectBtn = new Button(this);
        connectBtn.setText("Poveži");
        connectBtn.setAllCaps(false);
        connectBtn.setTextColor(0xFFCCFFDD);
        connectBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17);
        connectBtn.setBackground(rounded(0xFF153322, 0xFF2C5A3C));
        connectBtn.setOnClickListener(v -> connectFromForm());
        LinearLayout.LayoutParams blp = fieldLp();
        blp.topMargin = dp(16);
        box.addView(connectBtn, blp);

        TextView help = new TextView(this);
        help.setText("Na PC-u pokreni PenMouse.exe. Telefon i PC moraju biti na istom Wi-Fi-ju.\n"
                + "Tipka Nazad u aplikaciji = prekini vezu / promijeni PC.");
        help.setTextColor(0xFF555555);
        help.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        help.setGravity(Gravity.CENTER);
        help.setPadding(0, dp(18), 0, 0);
        box.addView(help);

        ScrollView sv = new ScrollView(this);
        sv.setFillViewport(true);
        sv.setBackgroundColor(Color.BLACK);
        FrameLayout center = new FrameLayout(this);
        center.addView(box, new FrameLayout.LayoutParams(dp(420), ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER));
        sv.addView(center, new ViewGroup.LayoutParams(-1, -1));
        return sv;
    }

    private EditText field(String hint) {
        EditText e = new EditText(this);
        e.setHint(hint);
        e.setSingleLine(true);
        e.setTextColor(0xFFDDDDDD);
        e.setHintTextColor(0xFF444444);
        e.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17);
        // "visible password" = bez autocorrecta i velikih slova
        e.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD);
        e.setBackground(rounded(0xFF0E0E0E, 0xFF262626));
        e.setPadding(dp(14), dp(12), dp(14), dp(12));
        return e;
    }

    private LinearLayout.LayoutParams fieldLp() {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(8);
        return lp;
    }

    private GradientDrawable rounded(int fill, int stroke) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(fill);
        g.setStroke(dp(1), stroke);
        g.setCornerRadius(dp(10));
        return g;
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private void showForm(String msg) {
        web.stopLoading();
        web.loadUrl("about:blank");
        web.setVisibility(View.GONE);
        formScroll.setVisibility(View.VISIBLE);
        connectBtn.setEnabled(true);
        status.setText(msg);
        immersive();
    }

    private void immersive() {
        getWindow().getDecorView().setSystemUiVisibility(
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
        if (hasFocus) immersive();
    }

    @Override
    public void onBackPressed() {
        if (web.getVisibility() == View.VISIBLE) showForm("Veza prekinuta. Dodirni Poveži.");
        else super.onBackPressed();
    }

    @Override
    protected void onPause() {
        super.onPause();
        web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        immersive();
    }

    // ------------------------------------------------------------------ veza
    private void connectFromForm() {
        String code = codeIn.getText().toString().trim();
        if (code.isEmpty()) {
            status.setText("Prvo upiši kod sa PC-a.");
            return;
        }
        prefs.edit().putString("code", code)
                .putString("manualip", ipIn.getText().toString().trim()).apply();
        InputMethodManager imm = (InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
        if (imm != null) imm.hideSoftInputFromWindow(ipIn.getWindowToken(), 0);
        connect();
    }

    private void connect() {
        final String code = prefs.getString("code", "");
        final String manual = prefs.getString("manualip", "");
        final int myAttempt = ++attempt;
        formScroll.setVisibility(View.VISIBLE);
        connectBtn.setEnabled(false);
        status.setText(manual.isEmpty() ? "Tražim PC na Wi-Fi mreži…" : "Povezujem se na " + manual + "…");
        new Thread(() -> {
            String host = null;
            int port = DEFAULT_PORT;
            if (!manual.isEmpty()) {
                String[] hp = manual.split(":");
                host = hp[0];
                if (hp.length > 1) try { port = Integer.parseInt(hp[1]); } catch (NumberFormatException ignored) { }
            } else {
                String[] found = discover();
                if (found != null) {
                    host = found[0];
                    try { port = Integer.parseInt(found[1]); } catch (NumberFormatException ignored) { }
                } else {
                    host = prefs.getString("lastip", null); // probaj zadnji poznati PC
                    port = prefs.getInt("lastport", DEFAULT_PORT);
                }
            }
            final String h = host;
            final int pt = port;
            ui.post(() -> {
                if (myAttempt != attempt) return;
                if (h == null) {
                    showForm("PC nije pronađen. Je li PenMouse.exe upaljen? Ako jeste, upiši IP adresu iz prozora na PC-u.");
                    return;
                }
                prefs.edit().putString("lastip", h).putInt("lastport", pt).apply();
                openSurface(h, pt, code);
            });
        }).start();
    }

    private void openSurface(String host, int port, String code) {
        String url;
        try {
            url = "http://" + host + ":" + port + "/?t=" + URLEncoder.encode(code, "UTF-8");
        } catch (Exception e) {
            url = "http://" + host + ":" + port + "/?t=" + code;
        }
        formScroll.setVisibility(View.GONE);
        web.setVisibility(View.VISIBLE);
        web.loadUrl(url);
        web.requestFocus();
        immersive();
    }

    /** UDP broadcast "PENMOUSE?" -> PC odgovara "PENMOUSE <port> <ime>". Vraca {ip, port} ili null. */
    private String[] discover() {
        byte[] q = "PENMOUSE?".getBytes();
        try (DatagramSocket ds = new DatagramSocket()) {
            ds.setBroadcast(true);
            ds.setSoTimeout(600);
            List<InetAddress> targets = broadcastAddresses();
            for (int round = 0; round < 4; round++) {
                for (InetAddress a : targets) {
                    try { ds.send(new DatagramPacket(q, q.length, a, DISCOVERY_PORT)); } catch (Exception ignored) { }
                }
                long end = System.currentTimeMillis() + 600;
                while (System.currentTimeMillis() < end) {
                    byte[] buf = new byte[256];
                    DatagramPacket p = new DatagramPacket(buf, buf.length);
                    try {
                        ds.receive(p);
                    } catch (SocketTimeoutException t) {
                        break;
                    }
                    String r = new String(p.getData(), 0, p.getLength(), "UTF-8");
                    if (r.startsWith("PENMOUSE ")) {
                        String[] parts = r.split(" ");
                        return new String[]{p.getAddress().getHostAddress(), parts.length > 1 ? parts[1] : "" + DEFAULT_PORT};
                    }
                }
            }
        } catch (Exception ignored) { }
        return null;
    }

    private List<InetAddress> broadcastAddresses() {
        List<InetAddress> out = new ArrayList<>();
        try {
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                for (InterfaceAddress ia : ni.getInterfaceAddresses()) {
                    InetAddress b = ia.getBroadcast();
                    if (b != null && !out.contains(b)) out.add(b);
                }
            }
        } catch (Exception ignored) { }
        try { out.add(InetAddress.getByName("255.255.255.255")); } catch (Exception ignored) { }
        return out;
    }
}
