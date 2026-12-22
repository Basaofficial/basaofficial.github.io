"""Proba uživo na Windowsu (GitHub Actions): alati, pretraga, SoundCloud i jedno pravo skidanje."""
import os
import sys
import tempfile
import threading
import time
import traceback

os.environ["LOCALAPPDATA"] = tempfile.mkdtemp()
import app  # noqa: E402

app.SETTINGS["music_dir"] = tempfile.mkdtemp()
bad = 0


def korak(naziv, fn):
    global bad
    t = time.time()
    try:
        print(f"OK   {naziv}: {fn()} ({time.time() - t:.1f} s)", flush=True)
    except Exception as e:
        bad += 1
        print(f"PAD  {naziv}: {e!r}", flush=True)
        traceback.print_exc()


def alati():
    app.install_tools()
    assert not app.TOOLS_JOB["error"], app.TOOLS_JOB["error"]
    return app.ytdlp_version()


def pretraga():
    a = app.search_page("halid beslic")
    b = app.search_page("halid beslic", a["next"])
    assert a["next"].startswith("yt:") and b["tracks"]
    return len(a["tracks"]), len(b["tracks"])


def slicne():
    """Pametni red mora dati druge pjesme, a ne verzije iste."""
    for q in ("halid beslic miljacka", "bijelo dugme djurdjevdan", "metallica nothing else matters"):
        s = app.search_page(q)["tracks"][0]
        for izvor in app.RADIO_SOURCES:
            try:
                print("  ", izvor[2], len(app.yt_radio(s["key"], *izvor)))
            except Exception as e:
                print("  ", izvor[2], repr(e))
        a = app.radio(s, [])["tracks"]
        print(q, "->", [f"{t['artist']} - {t['title']} ({t['duration']})" for t in a])
        assert len(a) > 5 and not any(app.same_song(s, t) for t in a)
        assert len({t["artist"] for t in a}) > 2, "samo jedan izvođač"
        b = app.radio(a[0], [s] + a)["tracks"]
        assert b and not {t["key"] for t in a} & {t["key"] for t in b}
    return len(a), len(b)


def playliste():
    a = app.playlist_page("halid beslic")
    b = app.playlist_page("halid beslic", a["next"])
    assert len(a["lists"]) > 5 and b["lists"], a
    print(a["lists"][:2])
    r = app.resolve("https://www.youtube.com/playlist?list=" + a["lists"][0]["id"])
    return len(a["lists"]), len(b["lists"]), a["lists"][0]["count"], len(r["tracks"])


def prijedlozi():
    r = app.suggest("šaban šau")["items"]
    assert len(r) > 2
    return r


def azuriranje():
    v = app.latest_ytdlp()
    assert app._ver(v) >= (2026,), v
    old, app.ytdlp_version = app.ytdlp_version, lambda: "2025.01.01"
    try:
        assert app.auto_update_ytdlp()
    finally:
        app.ytdlp_version = old
    return v, app.ytdlp_version()


def soundcloud():
    d = app.sc_get(app.SC_API + "/search/tracks?q=techno&limit=50&linked_partitioning=1")
    return len([app.sc_track(o) for o in d["collection"]]), bool(d.get("next_href"))


def skidanje(fmt):
    app.SETTINGS["format"] = fmt
    app.enqueue([{"title": "Big Buck Bunny", "artist": "Blender", "seconds": 0,       # CC BY film
                  "source": "https://www.youtube.com/watch?v=aqz-KE-bpKQ"}], fmt)
    j = app.JOBS[-1]
    t = time.time()
    while j["status"] not in ("gotovo", "greška"):
        time.sleep(0.2)
        assert time.time() - t < 300, j
    assert j["status"] == "gotovo", j["error"]
    app.delete_track(j["file"])
    return j["status"]


def slusanje():
    """Koliko treba do prvog zvuka i radi li link do kraja pjesme, za brzi i obični put."""
    out = []
    app.warm_start(app.info_args("bestaudio/best", "brzo"))
    time.sleep(4)
    for mode in ("brzo", "obično"):
        t = time.time()
        try:
            i = app._extract("https://www.youtube.com/watch?v=aqz-KE-bpKQ", "bestaudio/best", mode)
            t1, n = time.time() - t, int(i["filesize"])
            for a in (0, n // 2, n - 70000):
                h = dict(i["http_headers"], Range=f"bytes={a}-{a + 65535}")
                with app.urllib.request.urlopen(app.urllib.request.Request(i["url"], headers=h), timeout=20) as r:
                    assert r.status == 206 and len(r.read()) == 65536
            out.append((mode, round(t1, 1), i["acodec"], i["abr"]))
        except Exception as e:
            out.append((mode, repr(e)))
    assert len(out[0]) == 4, out
    return out


def obavijest():
    m = {"title": "Proba <1> & \"2\"", "body": "Čćžšđ 🎵\nnovi red", "url": "https://basaofficial.github.io/?a=1&b=2"}
    app.obavijesti.toast(m)
    try:
        return "tabela radi", len(app.obavijesti.fetch("ABC234"))
    except app.urllib.error.HTTPError as e:
        assert e.code == 404, e          # tabela još nije napravljena
        return "tabele još nema", e.code


def tekst():
    r = app.lyrics("Shape of You (Official Video)", "Ed Sheeran", 234)
    assert len(r["synced"]) > 20
    return len(r["synced"])


def nova_verzija():
    old, app.VERSION = app.VERSION, "1.0.0"
    try:
        assert app.check_app_update()
    finally:
        app.VERSION = old
    u = dict(app.APP_UPDATE)
    assert u["url"].endswith("/BashTonal.exe") and len(u["sha"]) == 64, u
    app.APP_UPDATE.update(version="", url="")
    return u["version"], u["size"]


def prenos_i_glasnoca():
    d = app.music_dir()
    app.run_ffmpeg(["-f", "lavfi", "-i", "sine=d=8", "-b:a", "320k", os.path.join(d, "Proba - Čelik.mp3")])
    v = app.measure_lufs(os.path.join(d, "Proba - Čelik.mp3"))
    r = app.share_start("Proba", ["Proba - Čelik.mp3"])
    assert r["qr"].startswith("<svg") and v < -5, v
    t = app.json.loads(app.http_get(r["url"] + "list.json"))["tracks"][0]
    app.share_stop()
    return v, r["ips"], t["seconds"], t["size"]


def skriveni_indeks():
    d = os.path.join(app.music_dir(), "indeks")
    os.makedirs(d)
    open(os.path.join(d, "a.mp3"), "wb").close()
    app.write_index_entry(d, "a.mp3", {"title": "a"})
    app.delete_track("indeks/a.mp3")
    return app.read_index(d)


def disk():
    old = app.SETTINGS["music_dir"]
    app.SETTINGS["music_dir"] = "Q:\\"
    try:
        s = app.api("state", {})
        assert s["music_missing"] == "Q:\\" and os.path.isdir(s["music_dir"]), s
        return s["music_dir"]
    finally:
        app.SETTINGS["music_dir"] = old


def red():
    app.load_queue()
    assert app.QUEUE_OWNER
    app.JOBS.append(dict.fromkeys(app.SAVED, "") | {"id": 999, "status": "greška"})
    app.save_queue()
    app.JOBS.clear()
    return os.path.getsize(app.QUEUE_FILE)


threading.Thread(target=app.worker, daemon=True).start()
korak("alati", alati)
korak("pretraga", pretraga)
korak("slične pjesme", slicne)
korak("playliste", playliste)
korak("prijedlozi", prijedlozi)
korak("ažuriranje yt-dlp", azuriranje)
korak("soundcloud", soundcloud)
korak("slušanje", slusanje)
korak("tekst pjesme", tekst)
korak("obavijest", obavijest)
korak("nova verzija", nova_verzija)
korak("glasnoća i prenos", prenos_i_glasnoca)
korak("skriveni indeks", skriveni_indeks)
korak("red", red)
korak("disk nije spojen", disk)
for f in ("mp3", "m4a"):
    korak("skidanje " + f, lambda: skidanje(f))
print(open(app.LOG_FILE, encoding="utf-8").read()[-6000:])
sys.exit(1 if bad else 0)
