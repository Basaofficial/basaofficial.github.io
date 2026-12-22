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
    app.write_index_entry(os.path.join(app.music_dir(), fmt), "x", {})     # upis u skriveni fajl
    app.delete_track(j["file"])
    return j["status"]


threading.Thread(target=app.worker, daemon=True).start()
korak("alati", alati)
korak("pretraga", pretraga)
korak("soundcloud", soundcloud)
for f in ("mp3", "m4a"):
    korak("skidanje " + f, lambda: skidanje(f))
print(open(app.LOG_FILE, encoding="utf-8").read()[-6000:])
sys.exit(1 if bad else 0)
