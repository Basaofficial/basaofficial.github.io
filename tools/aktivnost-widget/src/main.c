/*
 * Aktivnost Widget - mali widget iznad sata na Windows 11.
 * Prikazuje koliko si danas aktivan za računarom i stanje/potrošnju baterije.
 *
 * Native Win32 (bez .NET, bez PowerShella) -> troši ~1-3 MB RAM-a.
 *  - aktivnost se mjeri svakih 30 s (samo jedan poziv sistemu, bez crtanja)
 *  - prikaz se osvježava svakih 5 min (ili klikom na widget)
 *  - sam se sakrije kad igraš igricu / gledaš video preko cijelog ekrana
 */
#ifndef UNICODE
#define UNICODE
#endif
#define _UNICODE
#define WINVER 0x0A00
#define _WIN32_WINNT 0x0A00
#include <windows.h>
#include <commctrl.h>
#include <dwmapi.h>
#include <setupapi.h>
#include <batclass.h>
#include <tlhelp32.h>
#include <shlobj.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <wchar.h>

#define APP_CLASS   L"AktivnostWidgetClass"
#define APP_NAME    L"Aktivnost Widget"
#define RUN_KEY     L"Software\\Microsoft\\Windows\\CurrentVersion\\Run"
#define RUN_VALUE   L"AktivnostWidget"

#define TIMER_SAMPLE   1
#define TIMER_REFRESH  2
#define TIMER_FULLSCR  3
#define SAMPLE_MS      30000      /* mjerenje aktivnosti */
#define REFRESH_MS     300000     /* osvježavanje prikaza: 5 min */
#define FULLSCR_MS     3000       /* provjera full-screen prozora */

#define IDLE_GRACE   60.0   /* bez miša/tastature duže od ovoga = neaktivan */
#define BREAK_RESET  300.0  /* pauza duža od 5 min resetuje "bez pauze" */

#define BASE_W 228
#define BASE_H 58

enum { ID_REFRESH = 100, ID_AUTOSTART, ID_RESET, ID_EXIT };

static const GUID kBatteryClass =
    {0x72631e54, 0x78a4, 0x11d0, {0xbc, 0xf7, 0x00, 0xaa, 0x00, 0xb7, 0xb3, 0x2a}};

typedef struct { BOOL has, ac, charging; int pct; int mw; int minutes; } Bat; /* mw: + troši, - puni */
typedef struct { DWORD pid; ULONGLONG create, cpu; WCHAR name[40]; } PInfo;
typedef struct { COLORREF bg, border, text, sub, track, trackHi, green, yellow, red, blue, gray; } Pal;

static HINSTANCE g_inst;
static HWND g_hwnd, g_tip;
static UINT g_dpi = 96, g_msgTaskbar;
static HFONT g_fBold, g_fSmall;
static BOOL g_light, g_hidden, g_ownBorder, g_activeNow = TRUE;
static WCHAR g_dataPath[MAX_PATH], g_tipText[1024], g_topName[40];
static int g_day, g_topPct = -1;
static double g_active, g_streak, g_hours[24];
static ULONGLONG g_lastSample;
static Bat g_bat;
static PInfo *g_prev;
static int g_prevN;
static ULONGLONG g_prevWall;
static SYSTEMTIME g_lastRefresh;

/* ------------------------------------------------------------ pomoćne */

static int S(int v) { return MulDiv(v, (int)g_dpi, 96); }

static int Today(void) {
    SYSTEMTIME t; GetLocalTime(&t);
    return t.wYear * 10000 + t.wMonth * 100 + t.wDay;
}

static double IdleSec(void) {
    LASTINPUTINFO li = { sizeof li };
    if (!GetLastInputInfo(&li)) return 0;
    return (DWORD)(GetTickCount() - li.dwTime) / 1000.0;
}

static void FmtDur(double sec, WCHAR *b, int n) {
    int s = sec < 0 ? 0 : (int)sec, h = s / 3600, m = (s % 3600) / 60;
    if (h > 0) swprintf(b, n, L"%dh %02dm", h, m);
    else       swprintf(b, n, L"%d min", m);
}

static void FmtWatts(int mw, WCHAR *b, int n) {
    int t = (abs(mw) + 50) / 100;
    swprintf(b, n, L"%d,%d W", t / 10, t % 10);
}

static ULONGLONG FtU(FILETIME f) { return ((ULONGLONG)f.dwHighDateTime << 32) | f.dwLowDateTime; }

static void UpdateDpi(HMONITOR mon) {
    typedef HRESULT (WINAPI *PFN)(HMONITOR, int, UINT *, UINT *);
    static PFN f; static BOOL tried;
    if (!tried) {
        HMODULE sh = LoadLibraryW(L"shcore.dll");
        tried = TRUE;
        if (sh) f = (PFN)(void *)GetProcAddress(sh, "GetDpiForMonitor");
    }
    UINT x = 0, y = 0;
    if (f && SUCCEEDED(f(mon, 0 /* MDT_EFFECTIVE_DPI */, &x, &y)) && x) g_dpi = x;
    else { HDC dc = GetDC(NULL); g_dpi = GetDeviceCaps(dc, LOGPIXELSX); ReleaseDC(NULL, dc); }
    if (!g_dpi) g_dpi = 96;
}

/* ------------------------------------------------------------ tema */

static void ReadTheme(void) {
    DWORD v = 0, sz = sizeof v;
    g_light = RegGetValueW(HKEY_CURRENT_USER,
                           L"Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize",
                           L"SystemUsesLightTheme", RRF_RT_REG_DWORD, NULL, &v, &sz) == ERROR_SUCCESS && v;
}

static Pal GetPal(void) {
    Pal p;
    if (g_light) {
        p.bg = RGB(243, 243, 243); p.border = RGB(214, 214, 214); p.text = RGB(26, 26, 26);
        p.sub = RGB(96, 96, 96);   p.track = RGB(222, 222, 222);  p.trackHi = RGB(196, 196, 196);
        p.green = RGB(16, 150, 72); p.yellow = RGB(196, 136, 0); p.red = RGB(206, 44, 44);
        p.blue = RGB(0, 103, 192);  p.gray = RGB(150, 150, 150);
    } else {
        p.bg = RGB(32, 32, 32);     p.border = RGB(62, 62, 62);   p.text = RGB(255, 255, 255);
        p.sub = RGB(170, 170, 170); p.track = RGB(52, 52, 52);    p.trackHi = RGB(80, 80, 80);
        p.green = RGB(61, 220, 132); p.yellow = RGB(245, 197, 66); p.red = RGB(255, 92, 92);
        p.blue = RGB(96, 172, 255);  p.gray = RGB(120, 120, 120);
    }
    return p;
}

static void ApplyTheme(void) {
    int pref = 2; /* DWMWCP_ROUND */
    g_ownBorder = FAILED(DwmSetWindowAttribute(g_hwnd, 33 /* DWMWA_WINDOW_CORNER_PREFERENCE */, &pref, sizeof pref));
    if (!g_ownBorder) {
        COLORREF bc = GetPal().border;
        DwmSetWindowAttribute(g_hwnd, 34 /* DWMWA_BORDER_COLOR */, &bc, sizeof bc);
    }
}

static void MakeFonts(void) {
    if (g_fBold) DeleteObject(g_fBold);
    if (g_fSmall) DeleteObject(g_fSmall);
    g_fBold = CreateFontW(-S(15), 0, 0, 0, FW_SEMIBOLD, 0, 0, 0, DEFAULT_CHARSET, OUT_DEFAULT_PRECIS,
                          CLIP_DEFAULT_PRECIS, CLEARTYPE_QUALITY, DEFAULT_PITCH, L"Segoe UI");
    g_fSmall = CreateFontW(-S(12), 0, 0, 0, FW_NORMAL, 0, 0, 0, DEFAULT_CHARSET, OUT_DEFAULT_PRECIS,
                           CLIP_DEFAULT_PRECIS, CLEARTYPE_QUALITY, DEFAULT_PITCH, L"Segoe UI");
}

/* ------------------------------------------------------------ podaci */

static void InitDataPath(void) {
    WCHAR dir[MAX_PATH];
    if (SUCCEEDED(SHGetFolderPathW(NULL, CSIDL_APPDATA, NULL, 0, dir))) {
        wcscat(dir, L"\\AktivnostWidget");
        CreateDirectoryW(dir, NULL);
        swprintf(g_dataPath, MAX_PATH, L"%ls\\podaci.txt", dir);
    }
}

static void Load(void) {
    g_day = Today();
    FILE *f = g_dataPath[0] ? _wfopen(g_dataPath, L"r") : NULL;
    if (!f) return;
    int day = 0; double a = 0, s = 0, h[24] = {0};
    if (fscanf(f, "%d %lf %lf", &day, &a, &s) == 3) {
        for (int i = 0; i < 24; i++) if (fscanf(f, "%lf", &h[i]) != 1) break;
        if (day == g_day) { g_active = a; memcpy(g_hours, h, sizeof h); }
    }
    fclose(f);
}

static void Save(void) {
    FILE *f = g_dataPath[0] ? _wfopen(g_dataPath, L"w") : NULL;
    if (!f) return;
    fprintf(f, "%d %.0f %.0f", g_day, g_active, g_streak);
    for (int i = 0; i < 24; i++) fprintf(f, " %.0f", g_hours[i]);
    fprintf(f, "\n");
    fclose(f);
}

static void CheckDay(void) {
    int t = Today();
    if (t != g_day) { g_day = t; g_active = 0; g_streak = 0; ZeroMemory(g_hours, sizeof g_hours); }
}

/* ------------------------------------------------------------ aktivnost */

static void Sample(void) {
    ULONGLONG now = GetTickCount64();
    double elapsed = (now - g_lastSample) / 1000.0;
    g_lastSample = now;
    if (elapsed < 0) elapsed = 0;
    if (elapsed > 2 * SAMPLE_MS / 1000.0) elapsed = 2 * SAMPLE_MS / 1000.0; /* npr. nakon sleep-a */
    CheckDay();

    double idle = IdleSec(), act;
    if (idle < IDLE_GRACE)                act = elapsed;
    else if (idle < elapsed + IDLE_GRACE) act = elapsed + IDLE_GRACE - idle;
    else                                  act = 0;

    SYSTEMTIME st; GetLocalTime(&st);
    g_active += act;
    g_hours[st.wHour] += act;
    if (g_hours[st.wHour] > 3600) g_hours[st.wHour] = 3600;
    if (idle >= BREAK_RESET) g_streak = 0; else g_streak += act;
    g_activeNow = idle < IDLE_GRACE;
}

/* ------------------------------------------------------------ baterija */

static void ReadBattery(Bat *b) {
    SYSTEM_POWER_STATUS ps;
    ZeroMemory(b, sizeof *b);
    b->minutes = -1;
    if (!GetSystemPowerStatus(&ps)) return;
    b->ac = ps.ACLineStatus == 1;
    b->has = !(ps.BatteryFlag & 128) && ps.BatteryLifePercent <= 100;
    if (!b->has) return;
    b->pct = ps.BatteryLifePercent;
    b->charging = (ps.BatteryFlag & 8) != 0;
    if (!b->ac && ps.BatteryLifeTime != (DWORD)-1) b->minutes = (int)(ps.BatteryLifeTime / 60);

    /* tačna potrošnja u mW direktno od drajvera baterije */
    LONG rate = 0; ULONGLONG cap = 0, full = 0; BOOL okRate = FALSE, relative = FALSE;
    HDEVINFO dev = SetupDiGetClassDevsW(&kBatteryClass, NULL, NULL, DIGCF_PRESENT | DIGCF_DEVICEINTERFACE);
    if (dev == INVALID_HANDLE_VALUE) return;
    for (DWORD i = 0; i < 4; i++) {
        SP_DEVICE_INTERFACE_DATA did = { sizeof did };
        if (!SetupDiEnumDeviceInterfaces(dev, NULL, &kBatteryClass, i, &did)) break;
        DWORD need = 0;
        SetupDiGetDeviceInterfaceDetailW(dev, &did, NULL, 0, &need, NULL);
        if (!need) continue;
        PSP_DEVICE_INTERFACE_DETAIL_DATA_W det = (PSP_DEVICE_INTERFACE_DETAIL_DATA_W)LocalAlloc(LPTR, need);
        if (!det) continue;
        det->cbSize = sizeof(*det);
        if (SetupDiGetDeviceInterfaceDetailW(dev, &did, det, need, NULL, NULL)) {
            HANDLE h = CreateFileW(det->DevicePath, GENERIC_READ | GENERIC_WRITE,
                                   FILE_SHARE_READ | FILE_SHARE_WRITE, NULL, OPEN_EXISTING,
                                   FILE_ATTRIBUTE_NORMAL, NULL);
            if (h != INVALID_HANDLE_VALUE) {
                BATTERY_QUERY_INFORMATION q; DWORD wait = 0, out = 0;
                ZeroMemory(&q, sizeof q);
                if (DeviceIoControl(h, IOCTL_BATTERY_QUERY_TAG, &wait, sizeof wait, &q.BatteryTag,
                                    sizeof q.BatteryTag, &out, NULL) && q.BatteryTag) {
                    BATTERY_INFORMATION bi; ZeroMemory(&bi, sizeof bi);
                    q.InformationLevel = BatteryInformation;
                    if (DeviceIoControl(h, IOCTL_BATTERY_QUERY_INFORMATION, &q, sizeof q, &bi, sizeof bi, &out, NULL)) {
                        if (bi.Capabilities & BATTERY_CAPACITY_RELATIVE) relative = TRUE;
                        full += bi.FullChargedCapacity;
                    }
                    BATTERY_WAIT_STATUS ws; ZeroMemory(&ws, sizeof ws); ws.BatteryTag = q.BatteryTag;
                    BATTERY_STATUS bs; ZeroMemory(&bs, sizeof bs);
                    if (DeviceIoControl(h, IOCTL_BATTERY_QUERY_STATUS, &ws, sizeof ws, &bs, sizeof bs, &out, NULL)) {
                        if (bs.Capacity != BATTERY_UNKNOWN_CAPACITY) cap += bs.Capacity;
                        if (bs.Rate != (LONG)BATTERY_UNKNOWN_RATE && bs.Rate != 0) { rate += bs.Rate; okRate = TRUE; }
                        if (bs.PowerState & BATTERY_CHARGING) b->charging = TRUE;
                    }
                }
                CloseHandle(h);
            }
        }
        LocalFree(det);
    }
    SetupDiDestroyDeviceInfoList(dev);

    if (okRate && !relative) {
        b->mw = -rate;
        if (rate < 0 && !b->ac && cap) b->minutes = (int)(cap * 60 / (ULONGLONG)(-rate));
        if (rate > 0) {
            b->charging = TRUE;
            b->minutes = full > cap ? (int)((full - cap) * 60 / (ULONGLONG)rate) : -1;
        }
    }
}

/* ------------------------------------------------------------ ko najviše troši */

static void SampleCpu(void) {
    HANDLE snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
    if (snap == INVALID_HANDLE_VALUE) return;
    int capN = 512, n = 0;
    PInfo *cur = (PInfo *)malloc(capN * sizeof(PInfo));
    if (!cur) { CloseHandle(snap); return; }
    PROCESSENTRY32W pe; pe.dwSize = sizeof pe;
    DWORD self = GetCurrentProcessId();
    for (BOOL ok = Process32FirstW(snap, &pe); ok; ok = Process32NextW(snap, &pe)) {
        if (pe.th32ProcessID == 0 || pe.th32ProcessID == self) continue;
        HANDLE h = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, pe.th32ProcessID);
        if (!h) continue;
        FILETIME c, e, k, u;
        if (GetProcessTimes(h, &c, &e, &k, &u)) {
            if (n == capN) {
                PInfo *t = (PInfo *)realloc(cur, capN * 2 * sizeof(PInfo));
                if (!t) { CloseHandle(h); break; }
                cur = t; capN *= 2;
            }
            PInfo *p = &cur[n++];
            p->pid = pe.th32ProcessID; p->create = FtU(c); p->cpu = FtU(k) + FtU(u);
            lstrcpynW(p->name, pe.szExeFile, 40);
            WCHAR *dot = wcsrchr(p->name, L'.');
            if (dot && _wcsicmp(dot, L".exe") == 0) *dot = 0;
        }
        CloseHandle(h);
    }
    CloseHandle(snap);

    FILETIME nf; GetSystemTimeAsFileTime(&nf);
    ULONGLONG wall = FtU(nf);
    if (g_prev && wall > g_prevWall && n > 0) {
        ULONGLONG *delta = (ULONGLONG *)calloc(n, sizeof *delta);
        if (delta) {
            for (int i = 0; i < n; i++) {
                BOOL found = FALSE;
                for (int j = 0; j < g_prevN; j++)
                    if (g_prev[j].pid == cur[i].pid && g_prev[j].create == cur[i].create) {
                        found = TRUE;
                        if (cur[i].cpu > g_prev[j].cpu) delta[i] = cur[i].cpu - g_prev[j].cpu;
                        break;
                    }
                if (!found && cur[i].create >= g_prevWall) delta[i] = cur[i].cpu;
            }
            ULONGLONG best = 0; int bi = -1;
            for (int i = 0; i < n; i++) {
                BOOL first = TRUE;
                for (int j = 0; j < i && first; j++) if (_wcsicmp(cur[j].name, cur[i].name) == 0) first = FALSE;
                if (!first) continue;
                ULONGLONG sum = 0;
                for (int j = i; j < n; j++) if (_wcsicmp(cur[j].name, cur[i].name) == 0) sum += delta[j];
                if (sum > best) { best = sum; bi = i; }
            }
            free(delta);
            SYSTEM_INFO si; GetSystemInfo(&si);
            if (bi >= 0) {
                g_topPct = (int)(best * 100 / ((wall - g_prevWall) * (si.dwNumberOfProcessors ? si.dwNumberOfProcessors : 1)));
                lstrcpynW(g_topName, cur[bi].name, 40);
            } else { g_topPct = 0; g_topName[0] = 0; }
        }
    }
    free(g_prev);
    g_prev = cur; g_prevN = n; g_prevWall = wall;
}

/* ------------------------------------------------------------ autostart */

static BOOL IsAutostart(void) {
    return RegGetValueW(HKEY_CURRENT_USER, RUN_KEY, RUN_VALUE, RRF_RT_REG_SZ, NULL, NULL, NULL) == ERROR_SUCCESS;
}

static void SetAutostart(BOOL on) {
    HKEY k;
    if (RegOpenKeyExW(HKEY_CURRENT_USER, RUN_KEY, 0, KEY_SET_VALUE, &k) != ERROR_SUCCESS) return;
    if (on) {
        WCHAR exe[MAX_PATH], val[MAX_PATH + 4];
        GetModuleFileNameW(NULL, exe, MAX_PATH);
        swprintf(val, MAX_PATH + 4, L"\"%ls\"", exe);
        RegSetValueExW(k, RUN_VALUE, 0, REG_SZ, (const BYTE *)val, (DWORD)((wcslen(val) + 1) * sizeof(WCHAR)));
    } else {
        RegDeleteValueW(k, RUN_VALUE);
    }
    RegCloseKey(k);
}

/* ------------------------------------------------------------ prozor */

static void Place(void) {
    POINT origin = {0, 0};
    MONITORINFO mi = { sizeof mi };
    HMONITOR mon = MonitorFromPoint(origin, MONITOR_DEFAULTTOPRIMARY); /* monitor sa taskbarom */
    GetMonitorInfoW(mon, &mi);
    UpdateDpi(mon);
    MakeFonts();
    int w = S(BASE_W), h = S(BASE_H), m = S(12);
    SetWindowPos(g_hwnd, HWND_TOPMOST, mi.rcWork.right - w - m, mi.rcWork.bottom - h - m, w, h, SWP_NOACTIVATE);
    if (g_tip) SendMessageW(g_tip, TTM_SETMAXTIPWIDTH, 0, S(340));
    InvalidateRect(g_hwnd, NULL, FALSE);
}

static void Refresh(void) {
    Sample();
    ReadBattery(&g_bat);
    SampleCpu();
    GetLocalTime(&g_lastRefresh);
    Save();
    InvalidateRect(g_hwnd, NULL, FALSE);
    SetProcessWorkingSetSize(GetCurrentProcess(), (SIZE_T)-1, (SIZE_T)-1);
}

static void CheckFullscreen(void) {
    HWND fg = GetForegroundWindow();
    BOOL full = FALSE;
    if (fg && fg != g_hwnd && fg != g_tip && fg != GetDesktopWindow() && fg != GetShellWindow()) {
        WCHAR cls[32] = L"";
        GetClassNameW(fg, cls, 32);
        if (wcscmp(cls, L"WorkerW") && wcscmp(cls, L"Progman")) {
            HMONITOR mon = MonitorFromWindow(fg, MONITOR_DEFAULTTONEAREST);
            if (mon == MonitorFromWindow(g_hwnd, MONITOR_DEFAULTTONEAREST)) {
                MONITORINFO mi = { sizeof mi }; RECT r;
                if (GetMonitorInfoW(mon, &mi) && GetWindowRect(fg, &r))
                    full = r.left <= mi.rcMonitor.left && r.top <= mi.rcMonitor.top &&
                           r.right >= mi.rcMonitor.right && r.bottom >= mi.rcMonitor.bottom;
            }
        }
    }
    if (full != g_hidden) {
        g_hidden = full;
        if (full) ShowWindow(g_hwnd, SW_HIDE);
        else {
            SetWindowPos(g_hwnd, HWND_TOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
            ShowWindow(g_hwnd, SW_SHOWNOACTIVATE);
        }
    }
}

/* ------------------------------------------------------------ crtanje */

static void FillR(HDC dc, int l, int t, int r, int b, COLORREF c) {
    RECT rc = { l, t, r, b };
    SetDCBrushColor(dc, c);
    FillRect(dc, &rc, (HBRUSH)GetStockObject(DC_BRUSH));
}

static void Shape(HDC dc, int l, int t, int r, int b, int rad, COLORREF fill, COLORREF pen, BOOL ellipse) {
    SelectObject(dc, GetStockObject(DC_BRUSH));
    SelectObject(dc, GetStockObject(DC_PEN));
    SetDCBrushColor(dc, fill);
    SetDCPenColor(dc, pen);
    if (ellipse) Ellipse(dc, l, t, r, b); else RoundRect(dc, l, t, r, b, rad, rad);
}

static int TextWidth(HDC dc, const WCHAR *s) {
    SIZE sz; GetTextExtentPoint32W(dc, s, lstrlenW(s), &sz); return sz.cx;
}

static void Text(HDC dc, int x, int y, const WCHAR *s, HFONT f, COLORREF c, UINT align) {
    SelectObject(dc, f);
    SetTextColor(dc, c);
    SetTextAlign(dc, TA_BASELINE | align);
    TextOutW(dc, x, y, s, lstrlenW(s));
}

static void Draw(HDC dc, int W, int H) {
    Pal p = GetPal();
    WCHAR buf[64], t1[32], t2[32];
    int pad = S(12), y1 = S(25), y2 = S(46), right = W - pad;

    FillR(dc, 0, 0, W, H, p.bg);
    if (g_ownBorder) {
        SelectObject(dc, GetStockObject(NULL_BRUSH));
        SelectObject(dc, GetStockObject(DC_PEN));
        SetDCPenColor(dc, p.border);
        Rectangle(dc, 0, 0, W, H);
    }
    SetBkMode(dc, TRANSPARENT);

    /* red 1 lijevo: tačkica + vrijeme aktivnosti */
    COLORREF dotc = g_activeNow ? p.green : p.gray;
    int d = S(8);
    Shape(dc, pad, y1 - S(9), pad + d, y1 - S(9) + d, 0, dotc, dotc, TRUE);
    FmtDur(g_active, buf, 64);
    int x = pad + S(14);
    Text(dc, x, y1, buf, g_fBold, p.text, TA_LEFT);
    x += TextWidth(dc, buf) + S(5);
    Text(dc, x, y1, L"aktivno", g_fSmall, p.sub, TA_LEFT);

    /* red 1 desno: baterija */
    if (g_bat.has) {
        swprintf(buf, 64, L"%d%%", g_bat.pct);
        Text(dc, right, y1, buf, g_fBold, p.text, TA_RIGHT);
        int tw = TextWidth(dc, buf);
        int gw = S(20), gh = S(10), tip = S(2) < 1 ? 1 : S(2);
        int gl = right - tw - S(7) - tip - gw, gt = y1 - S(10);
        Shape(dc, gl, gt, gl + gw, gt + gh, S(3), p.bg, p.sub, FALSE);
        FillR(dc, gl + gw, gt + S(3), gl + gw + tip, gt + gh - S(3), p.sub);
        int in = S(2) < 1 ? 1 : S(2), innerW = gw - 2 * in;
        int fw = innerW * g_bat.pct / 100;
        if (fw < 1 && g_bat.pct > 0) fw = 1;
        COLORREF fc = g_bat.charging ? p.blue : g_bat.pct <= 20 ? p.red : g_bat.pct <= 50 ? p.yellow : p.green;
        FillR(dc, gl + in, gt + in, gl + in + fw, gt + gh - in, fc);
    } else {
        Text(dc, right, y1, L"Desktop PC", g_fSmall, p.sub, TA_RIGHT);
    }

    /* red 2 lijevo: mini grafik aktivnosti po satima (0-23h) */
    SYSTEMTIME st; GetLocalTime(&st);
    int per = S(96) / 24; if (per < 2) per = 2;
    int gap = per / 4 < 1 ? 1 : per / 4, bw = per - gap, maxh = S(13);
    for (int i = 0; i < 24; i++) {
        int bx = pad + i * per;
        FillR(dc, bx, y2 - maxh, bx + bw, y2, i == st.wHour ? p.trackHi : p.track);
        double fr = g_hours[i] / 3600.0; if (fr > 1) fr = 1;
        int bh = (int)(maxh * fr + 0.5);
        if (g_hours[i] > 0 && bh < 1) bh = 1;
        if (bh) FillR(dc, bx, y2 - bh, bx + bw, y2, p.green);
    }

    /* red 2 desno: potrošnja i preostalo vrijeme */
    buf[0] = 0;
    if (g_bat.has) {
        t2[0] = 0;
        if (g_bat.minutes > 0) FmtDur(g_bat.minutes * 60.0, t2, 32);
        if (g_bat.charging) {
            if (t2[0]) swprintf(buf, 64, L"Puni se \x00B7 %ls", t2); else wcscpy(buf, L"Puni se");
        } else if (g_bat.ac) {
            wcscpy(buf, L"Na struji");
        } else {
            t1[0] = 0;
            if (g_bat.mw > 0) FmtWatts(g_bat.mw, t1, 32);
            if (t1[0] && t2[0]) swprintf(buf, 64, L"%ls \x00B7 %ls", t1, t2);
            else if (t1[0])     wcscpy(buf, t1);
            else if (t2[0])     swprintf(buf, 64, L"~%ls", t2);
            else                wcscpy(buf, L"Na bateriji");
        }
    }
    if (buf[0]) Text(dc, right, y2, buf, g_fSmall, p.sub, TA_RIGHT);
}

static void BuildTip(void) {
    WCHAR a[32], s[32], t[32], w[32];
    WCHAR *o = g_tipText; int n = 1024, k;
#define PUT(...) do { k = swprintf(o, n, __VA_ARGS__); if (k > 0) { o += k; n -= k; } } while (0)
    double idle = IdleSec();
    FmtDur(g_active, a, 32); FmtDur(g_streak, s, 32);
    PUT(L"Aktivno danas: %ls\nBez pauze: %ls\n", a, s);
    if (idle < IDLE_GRACE) PUT(L"Sada: aktivan\n");
    else { FmtDur(idle, t, 32); PUT(L"Sada: neaktivan %ls\n", t); }

    if (g_bat.has) {
        PUT(L"\nBaterija: %d%% (%ls)\n", g_bat.pct,
            g_bat.charging ? L"puni se" : g_bat.ac ? L"na struji" : L"na bateriji");
        if (g_bat.mw > 0)      { FmtWatts(g_bat.mw, w, 32); PUT(L"Potrošnja: %ls\n", w); }
        else if (g_bat.mw < 0) { FmtWatts(g_bat.mw, w, 32); PUT(L"Punjenje: %ls\n", w); }
        if (g_bat.minutes > 0) {
            FmtDur(g_bat.minutes * 60.0, t, 32);
            if (g_bat.charging) PUT(L"Do punog: ~%ls\n", t);
            else if (!g_bat.ac) PUT(L"Preostalo: ~%ls\n", t);
        }
    } else {
        PUT(L"\nBaterija: nema (desktop PC)\n");
    }

    if (g_topPct < 0)        PUT(L"Najviše troši: računa se...\n");
    else if (g_topName[0])   PUT(L"Najviše troši: %ls (%d%% CPU)\n", g_topName, g_topPct);
    else                     PUT(L"Najviše troši: ništa posebno\n");

    PUT(L"\nOsvježeno u %02d:%02d \x00B7 klik = osvježi sada", g_lastRefresh.wHour, g_lastRefresh.wMinute);
#undef PUT
}

/* ------------------------------------------------------------ poruke */

static void ShowMenu(void) {
    HMENU m = CreatePopupMenu();
    AppendMenuW(m, MF_STRING, ID_REFRESH, L"Osvježi sada");
    AppendMenuW(m, MF_STRING | (IsAutostart() ? MF_CHECKED : 0), ID_AUTOSTART, L"Pokreći sa Windowsom");
    AppendMenuW(m, MF_STRING, ID_RESET, L"Resetuj današnje vrijeme");
    AppendMenuW(m, MF_SEPARATOR, 0, NULL);
    AppendMenuW(m, MF_STRING, ID_EXIT, L"Zatvori");
    POINT pt; GetCursorPos(&pt);
    SetForegroundWindow(g_hwnd);
    int cmd = TrackPopupMenu(m, TPM_RETURNCMD | TPM_RIGHTBUTTON | TPM_BOTTOMALIGN | TPM_RIGHTALIGN,
                             pt.x, pt.y, 0, g_hwnd, NULL);
    PostMessageW(g_hwnd, WM_NULL, 0, 0);
    DestroyMenu(m);
    switch (cmd) {
    case ID_REFRESH:   Refresh(); break;
    case ID_AUTOSTART: SetAutostart(!IsAutostart()); break;
    case ID_RESET:     g_active = 0; g_streak = 0; ZeroMemory(g_hours, sizeof g_hours); Save(); InvalidateRect(g_hwnd, NULL, FALSE); break;
    case ID_EXIT:      DestroyWindow(g_hwnd); break;
    }
}

static LRESULT CALLBACK WndProc(HWND hwnd, UINT msg, WPARAM wp, LPARAM lp) {
    if (msg == g_msgTaskbar && g_msgTaskbar) { Place(); return 0; }
    switch (msg) {
    case WM_PAINT: {
        PAINTSTRUCT ps; HDC dc = BeginPaint(hwnd, &ps);
        RECT rc; GetClientRect(hwnd, &rc);
        HDC mem = CreateCompatibleDC(dc);
        HBITMAP bmp = CreateCompatibleBitmap(dc, rc.right, rc.bottom);
        HGDIOBJ old = SelectObject(mem, bmp);
        HGDIOBJ oldFont = SelectObject(mem, g_fSmall);
        Draw(mem, rc.right, rc.bottom);
        BitBlt(dc, 0, 0, rc.right, rc.bottom, mem, 0, 0, SRCCOPY);
        SelectObject(mem, oldFont);
        SelectObject(mem, old);
        DeleteObject(bmp); DeleteDC(mem);
        EndPaint(hwnd, &ps);
        return 0;
    }
    case WM_ERASEBKGND: return 1;
    case WM_MOUSEACTIVATE: return MA_NOACTIVATE;
    case WM_LBUTTONUP: Refresh(); return 0;
    case WM_RBUTTONUP: ShowMenu(); return 0;
    case WM_TIMER:
        if (wp == TIMER_SAMPLE) Sample();
        else if (wp == TIMER_REFRESH) Refresh();
        else if (wp == TIMER_FULLSCR) CheckFullscreen();
        return 0;
    case WM_NOTIFY: {
        LPNMHDR h = (LPNMHDR)lp;
        if (h->hwndFrom == g_tip && h->code == TTN_GETDISPINFOW) {
            BuildTip();
            ((NMTTDISPINFOW *)lp)->lpszText = g_tipText;
        }
        return 0;
    }
    case WM_POWERBROADCAST:
        if (wp == PBT_APMPOWERSTATUSCHANGE) { ReadBattery(&g_bat); InvalidateRect(hwnd, NULL, FALSE); }
        else if (wp == PBT_APMSUSPEND) Save();
        else if (wp == PBT_APMRESUMEAUTOMATIC || wp == PBT_APMRESUMESUSPEND) {
            g_lastSample = GetTickCount64(); g_streak = 0; Refresh();
        }
        return TRUE;
    case WM_SETTINGCHANGE:
        ReadTheme(); ApplyTheme(); Place();
        return 0;
    case WM_DISPLAYCHANGE: Place(); return 0;
    case WM_DPICHANGED:    Place(); return 0;
    case WM_QUERYENDSESSION: Save(); return TRUE;
    case WM_ENDSESSION: if (wp) Save(); return 0;
    case WM_DESTROY:
        Save();
        PostQuitMessage(0);
        return 0;
    }
    return DefWindowProcW(hwnd, msg, wp, lp);
}

static void LowPower(void) {
    /* "Efficiency mode" u Task Manageru: niski prioritet + EcoQoS */
    typedef struct { ULONG Version, ControlMask, StateMask; } PPTS;
    typedef BOOL (WINAPI *PFN)(HANDLE, int, LPVOID, DWORD);
    PFN f = (PFN)(void *)GetProcAddress(GetModuleHandleW(L"kernel32.dll"), "SetProcessInformation");
    if (f) { PPTS s = { 1, 1, 1 }; f(GetCurrentProcess(), 4 /* ProcessPowerThrottling */, &s, sizeof s); }
    SetPriorityClass(GetCurrentProcess(), IDLE_PRIORITY_CLASS);
}

int WINAPI wWinMain(HINSTANCE hInst, HINSTANCE hPrev, PWSTR cmd, int show) {
    (void)hPrev; (void)cmd; (void)show;
    g_inst = hInst;

    CreateMutexW(NULL, TRUE, L"Local\\AktivnostWidget");
    if (GetLastError() == ERROR_ALREADY_EXISTS) return 0;

    LowPower();
    INITCOMMONCONTROLSEX icc = { sizeof icc, ICC_BAR_CLASSES };
    InitCommonControlsEx(&icc);

    InitDataPath();
    Load();
    ReadTheme();
    g_lastSample = GetTickCount64();
    g_msgTaskbar = RegisterWindowMessageW(L"TaskbarCreated");

    WNDCLASSEXW wc = { sizeof wc };
    wc.lpfnWndProc = WndProc;
    wc.hInstance = hInst;
    wc.hCursor = LoadCursorW(NULL, (LPCWSTR)IDC_ARROW);
    wc.hIcon = LoadIconW(hInst, MAKEINTRESOURCEW(1));
    wc.lpszClassName = APP_CLASS;
    RegisterClassExW(&wc);

    g_hwnd = CreateWindowExW(WS_EX_TOOLWINDOW | WS_EX_TOPMOST | WS_EX_NOACTIVATE, APP_CLASS, APP_NAME,
                             WS_POPUP, 0, 0, 1, 1, NULL, NULL, hInst, NULL);
    if (!g_hwnd) return 1;
    ApplyTheme();

    g_tip = CreateWindowExW(WS_EX_TOPMOST, TOOLTIPS_CLASSW, NULL, WS_POPUP | TTS_NOPREFIX | TTS_ALWAYSTIP,
                            CW_USEDEFAULT, CW_USEDEFAULT, CW_USEDEFAULT, CW_USEDEFAULT, g_hwnd, NULL, hInst, NULL);
    if (g_tip) {
        TOOLINFOW ti; ZeroMemory(&ti, sizeof ti);
        ti.cbSize = sizeof ti;
        ti.uFlags = TTF_IDISHWND | TTF_SUBCLASS;
        ti.hwnd = g_hwnd;
        ti.uId = (UINT_PTR)g_hwnd;
        ti.lpszText = LPSTR_TEXTCALLBACKW;
        SendMessageW(g_tip, TTM_ADDTOOLW, 0, (LPARAM)&ti);
        SendMessageW(g_tip, TTM_SETDELAYTIME, TTDT_AUTOPOP, 30000);
    }

    Place();
    Sample();
    ReadBattery(&g_bat);
    SampleCpu();
    GetLocalTime(&g_lastRefresh);
    ShowWindow(g_hwnd, SW_SHOWNOACTIVATE);
    UpdateWindow(g_hwnd);

    SetTimer(g_hwnd, TIMER_SAMPLE, SAMPLE_MS, NULL);
    SetTimer(g_hwnd, TIMER_REFRESH, REFRESH_MS, NULL);
    SetTimer(g_hwnd, TIMER_FULLSCR, FULLSCR_MS, NULL);
    SetProcessWorkingSetSize(GetCurrentProcess(), (SIZE_T)-1, (SIZE_T)-1);

    MSG m;
    while (GetMessageW(&m, NULL, 0, 0) > 0) {
        TranslateMessage(&m);
        DispatchMessageW(&m);
    }
    return 0;
}
