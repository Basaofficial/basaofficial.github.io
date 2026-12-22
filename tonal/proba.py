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


def skriveni_indeks():
    d = os.path.join(app.music_dir(), "indeks")
    os.makedirs(d)
    open(os.path.join(d, "a.mp3"), "wb").close()
    app.write_index_entry(d, "a.mp3", {"title": "a"})
    app.delete_track("indeks/a.mp3")
    return app.read_index(d)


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
korak("playliste", playliste)
korak("prijedlozi", prijedlozi)
korak("ažuriranje yt-dlp", azuriranje)
korak("soundcloud", soundcloud)
korak("skriveni indeks", skriveni_indeks)
korak("red", red)
for f in ("mp3", "m4a"):
    korak("skidanje " + f, lambda: skidanje(f))
print(open(app.LOG_FILE, encoding="utf-8").read()[-6000:])
sys.exit(1 if bad else 0)
