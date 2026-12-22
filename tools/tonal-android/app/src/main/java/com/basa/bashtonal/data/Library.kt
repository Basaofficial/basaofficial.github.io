package com.basa.bashtonal.data

import android.content.Context
import android.net.Uri
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.concurrent.ConcurrentHashMap

/** Jedna pjesma. [key] je YouTube ID, ili "sp:..." za Spotify pjesmu koja se traži na YouTubeu. */
data class Track(
    val key: String,
    val title: String,
    val artist: String,
    val seconds: Long = 0,
    val thumb: String = "",
    val album: String = "",
    /** Za Spotify: šta tražiti na YouTubeu. */
    val query: String = "",
    /** YouTube ID (za YouTube pjesme isto što i key). */
    val ytId: String = "",
    /** content:// adresa skinutog fajla, prazno ako nije skinuta. */
    val file: String = "",
    /** Format fajla (MP3, FLAC, WAV…) ili izvora ako pjesma nije skinuta. */
    val fmt: String = "",
    /** Bitrate u kbps (za skinuti fajl stvarni, inače izvora). */
    val kbps: Int = 0,
    /** Frekvencija uzorkovanja u Hz. */
    val sr: Int = 0,
    /** Bitna dubina (16/24) samo za lossless, inače 0. */
    val bits: Int = 0,
    /** Bitrate izvora s kojeg je pretvoreno (YouTube), 0 = original bez pretvaranja. */
    val srcKbps: Int = 0,
    val srcFmt: String = "",
    /** Izmjerena glasnoća (LUFS), 0 = nije izmjereno. */
    val lufs: Float = 0f,
) {
    val downloaded get() = file.isNotEmpty()
    val isSoundCloud get() = key.startsWith("sc:")

    /** Tekst kvaliteta pored naziva, npr. "FLAC 24-bit/96 kHz · 4608k" ili "MP3 320k · izvor OPUS 160k". */
    val quality: String
        get() {
            if (fmt.isEmpty() && srcFmt.isEmpty()) return ""
            val khz = if (sr > 0) (if (sr % 1000 == 0) "${sr / 1000}" else "%.1f".format(sr / 1000f)) + " kHz" else ""
            if (!downloaded) {
                return if (srcFmt.isNotEmpty()) "$srcFmt ${srcKbps}k" else if (bits > 0) "$fmt $bits-bit/$khz" else "$fmt ${kbps}k"
            }
            val base = when {
                bits > 0 -> "$fmt $bits-bit/$khz" + if (kbps > 0) " · ${kbps}k" else ""
                else -> "$fmt ${kbps}k"
            }
            return if (srcKbps > 0) "$base · izvor $srcFmt ${srcKbps}k" else base
        }

    /** Kratka oznaka za liste, npr. "WAV 24/48 · 2304k" ili "MP3 320k · iz 160k". */
    val qualityShort: String
        get() {
            if (fmt.isEmpty() && srcFmt.isEmpty()) return ""
            val khz = if (sr <= 0) "" else if (sr % 1000 == 0) "${sr / 1000}" else "%.1f".format(sr / 1000f)
            if (!downloaded) return if (srcFmt.isNotEmpty()) "$srcFmt ${srcKbps}k" else if (bits > 0) "$fmt $bits/$khz" else "$fmt ${kbps}k"
            val base = if (bits > 0) "$fmt $bits/$khz" + (if (kbps > 0) " · ${kbps}k" else "") else "$fmt ${kbps}k"
            return if (srcKbps > 0) "$base · iz ${srcKbps}k" else base
        }

    /** Pravi hi-fi: lossless original bez pretvaranja iz lošijeg izvora. */
    val hifi get() = bits > 0 && srcKbps == 0 && fmt.isNotEmpty()
    val duration: String
        get() = if (seconds <= 0) "" else "%d:%02d".format(seconds / 60, seconds % 60)

    fun toJson() = JSONObject().apply {
        put("k", key); put("t", title); put("a", artist); put("s", seconds); put("th", thumb)
        put("al", album); put("q", query); put("y", ytId); put("f", file)
        put("fm", fmt); put("kb", kbps); put("sr", sr); put("bi", bits); put("skb", srcKbps); put("sfm", srcFmt); put("lu", lufs.toDouble())
    }

    companion object {
        fun fromJson(o: JSONObject) = Track(
            key = o.getString("k"), title = o.optString("t"), artist = o.optString("a"),
            seconds = o.optLong("s"), thumb = o.optString("th"), album = o.optString("al"),
            query = o.optString("q"), ytId = o.optString("y"), file = o.optString("f"),
            fmt = o.optString("fm"), kbps = o.optInt("kb"), sr = o.optInt("sr"), bits = o.optInt("bi"),
            srcKbps = o.optInt("skb"), srcFmt = o.optString("sfm"), lufs = o.optDouble("lu", 0.0).toFloat(),
        )
    }
}

data class Playlist(
    val id: String,
    val name: String,
    val cover: String = "",
    val source: String = "",
    val keys: List<String> = emptyList(),
    val created: Long = System.currentTimeMillis(),
    /** Prati izvor: nove pjesme se same dodaju i skinu. */
    val follow: Boolean = false,
    /** Kad je izvor zadnji put pogledan. */
    val checked: Long = 0,
    /** Pjesme koje su već viđene na izvoru (da se uklonjene ne vraćaju). */
    val seen: Set<String> = emptySet(),
) {
    fun toJson() = JSONObject().apply {
        put("id", id); put("n", name); put("c", cover); put("src", source); put("cr", created)
        put("k", JSONArray(keys))
        put("fo", follow); put("ch", checked); put("se", JSONArray(seen))
    }

    companion object {
        fun fromJson(o: JSONObject) = Playlist(
            id = o.getString("id"), name = o.optString("n"), cover = o.optString("c"),
            source = o.optString("src"), created = o.optLong("cr"),
            keys = o.optJSONArray("k")?.let { a -> List(a.length()) { a.getString(it) } } ?: emptyList(),
            follow = o.optBoolean("fo"), checked = o.optLong("ch"),
            seen = o.optJSONArray("se")?.let { a -> (0 until a.length()).map { a.getString(it) }.toSet() } ?: emptySet(),
        )
    }
}

/** Biblioteka: playliste i pjesme, spremljene u library.json. */
object Library {
    const val MY_SONGS = "moje"
    const val HIFI = "hifi"

    private lateinit var file: File
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var saveJob: Job? = null

    val tracks = ConcurrentHashMap<String, Track>()
    /** Pjesme iz pretrage koje nisu u biblioteci (da se mogu pustiti i u autu). */
    val temp = ConcurrentHashMap<String, Track>()

    private val _playlists = MutableStateFlow<List<Playlist>>(emptyList())
    val playlists: StateFlow<List<Playlist>> = _playlists

    /** Mijenja se pri svakoj promjeni, da se UI osvježi. */
    private val _version = MutableStateFlow(0L)
    val version: StateFlow<Long> = _version

    fun init(ctx: Context) {
        file = File(ctx.filesDir, "library.json")
        if (!file.exists()) return
        runCatching {
            val o = JSONObject(file.readText())
            o.optJSONArray("tracks")?.let { a ->
                for (i in 0 until a.length()) Track.fromJson(a.getJSONObject(i)).let { tracks[it.key] = it }
            }
            val pls = mutableListOf<Playlist>()
            o.optJSONArray("playlists")?.let { a ->
                for (i in 0 until a.length()) pls += Playlist.fromJson(a.getJSONObject(i))
            }
            _playlists.value = pls
        }
    }

    private fun changed() {
        _version.value = _version.value + 1
        saveJob?.cancel()
        saveJob = scope.launch {
            delay(400)
            saveNow()
        }
    }

    @Synchronized
    private fun saveNow() {
        val o = JSONObject()
        o.put("tracks", JSONArray().apply { tracks.values.forEach { put(it.toJson()) } })
        o.put("playlists", JSONArray().apply { _playlists.value.forEach { put(it.toJson()) } })
        val tmp = File(file.parentFile, "library.json.tmp")
        tmp.writeText(o.toString())
        tmp.renameTo(file)
    }

    fun track(key: String): Track? = tracks[key] ?: temp[key]

    fun playlist(id: String): Playlist? = _playlists.value.firstOrNull { it.id == id }

    fun tracksOf(pl: Playlist): List<Track> = pl.keys.mapNotNull { tracks[it] }

    fun allTracks(): List<Track> {
        val seen = LinkedHashSet<String>()
        _playlists.value.forEach { seen.addAll(it.keys) }
        return seen.mapNotNull { tracks[it] }
    }

    fun putTemp(list: List<Track>) = list.forEach { if (!tracks.containsKey(it.key)) temp[it.key] = it }

    /** Sačuvaj playlistu (ili dopuni postojeću s istim izvorom). Vraća ID playliste. */
    fun savePlaylist(name: String, cover: String, source: String, list: List<Track>): String {
        list.forEach { t -> tracks[t.key] = mergeTrack(tracks[t.key], t) }
        val cur = _playlists.value
        val existing = cur.firstOrNull { source.isNotEmpty() && it.source == source }
        val id: String
        _playlists.value = if (existing != null) {
            id = existing.id
            val keys = LinkedHashSet(existing.keys).apply { addAll(list.map { it.key }) }.toList()
            cur.map { if (it.id == existing.id) it.copy(keys = keys, cover = cover.ifEmpty { it.cover }) else it }
        } else {
            id = "p" + System.currentTimeMillis().toString(36)
            cur + Playlist(id, name.ifBlank { "Playlista" }, cover, source, list.map { it.key }.distinct())
        }
        changed()
        return id
    }

    /** Dodaj pjesme u "Moje pjesme". */
    fun addToMySongs(list: List<Track>): String = addTo(MY_SONGS, "Moje pjesme", list)

    /** Dodaj pjesme u "SoundCloud Hi-Fi". */
    fun addToHifi(list: List<Track>): String = addTo(HIFI, "SoundCloud Hi-Fi", list)

    private fun addTo(id: String, name: String, list: List<Track>): String {
        list.forEach { t -> tracks[t.key] = mergeTrack(tracks[t.key], t) }
        val cur = _playlists.value
        val pl = cur.firstOrNull { it.id == id }
        _playlists.value = if (pl == null) {
            listOf(Playlist(id, name, list.firstOrNull()?.thumb ?: "", "", list.map { it.key })) + cur
        } else {
            cur.map {
                if (it.id == id) it.copy(keys = (list.map { t -> t.key } + it.keys).distinct(),
                    cover = list.firstOrNull()?.thumb ?: it.cover) else it
            }
        }
        changed()
        return id
    }

    private fun mergeTrack(old: Track?, new: Track): Track =
        if (old == null) new else old.copy(
            thumb = old.thumb.ifEmpty { new.thumb },
            ytId = old.ytId.ifEmpty { new.ytId },
            album = old.album.ifEmpty { new.album },
            fmt = old.fmt.ifEmpty { new.fmt }, kbps = if (old.kbps > 0) old.kbps else new.kbps,
            sr = if (old.sr > 0) old.sr else new.sr, bits = if (old.bits > 0) old.bits else new.bits,
        )

    fun update(key: String, f: (Track) -> Track) {
        tracks[key]?.let { tracks[key] = f(it); changed() } ?: temp[key]?.let { temp[key] = f(it) }
    }

    fun setFollow(id: String, on: Boolean) {
        _playlists.value = _playlists.value.map { if (it.id == id) it.copy(follow = on, seen = it.seen + it.keys) else it }
        changed()
    }

    fun markSeen(id: String, keys: List<String>) {
        _playlists.value = _playlists.value.map { if (it.id == id) it.copy(checked = System.currentTimeMillis(), seen = it.seen + keys) else it }
        changed()
    }

    /** Pjesme prebačene s računara: u playlistu istog imena, ili u novu. */
    @Synchronized
    fun importTo(name: String, list: List<Track>) {
        list.forEach { t ->
            val old = tracks[t.key]
            tracks[t.key] = if (old == null) t else if (old.downloaded || !t.downloaded) old
            else mergeTrack(old, t).copy(file = t.file, fmt = t.fmt, kbps = t.kbps, sr = 0, bits = 0, srcFmt = "", srcKbps = 0, lufs = t.lufs)
        }
        val keys = list.map { it.key }
        val pl = _playlists.value.firstOrNull { it.name.equals(name, true) }
        _playlists.value = if (pl != null) _playlists.value.map { if (it.id == pl.id) it.copy(keys = (it.keys + keys).distinct()) else it }
        else {
            val id = if (name == "Moje pjesme") MY_SONGS else "p" + System.nanoTime().toString(36)
            _playlists.value + Playlist(id, name, list.firstOrNull()?.thumb ?: "", "", keys.distinct())
        }
        changed()
    }

    fun renamePlaylist(id: String, name: String) {
        _playlists.value = _playlists.value.map { if (it.id == id) it.copy(name = name) else it }
        changed()
    }

    fun removeFromPlaylist(id: String, key: String) {
        _playlists.value = _playlists.value.map { if (it.id == id) it.copy(keys = it.keys - key) else it }
        changed()
    }

    /** Briše playlistu. Pjesme koje nisu ni u jednoj drugoj playlisti brišu se i s telefona ako [deleteFiles]. */
    fun deletePlaylist(ctx: Context, id: String, deleteFiles: Boolean) {
        val pl = playlist(id) ?: return
        _playlists.value = _playlists.value.filter { it.id != id }
        val still = _playlists.value.flatMap { it.keys }.toSet()
        pl.keys.filter { it !in still }.forEach { k ->
            val t = tracks.remove(k)
            if (deleteFiles && t != null && t.file.isNotEmpty()) {
                runCatching { ctx.contentResolver.delete(Uri.parse(t.file), null, null) }
            }
        }
        changed()
    }

    /** Ukloni pjesmu iz svih playlista i obriši fajl (duple pjesme). */
    fun removeTrack(ctx: Context, key: String) {
        val t = tracks.remove(key) ?: return
        _playlists.value = _playlists.value.map { if (key in it.keys) it.copy(keys = it.keys - key, seen = it.seen + key) else it }
        if (t.file.isNotEmpty()) runCatching { ctx.contentResolver.delete(Uri.parse(t.file), null, null) }
        changed()
    }

    fun deleteFile(ctx: Context, key: String) {
        val t = tracks[key] ?: return
        if (t.file.isNotEmpty()) runCatching { ctx.contentResolver.delete(Uri.parse(t.file), null, null) }
        update(key) { it.copy(file = "") }
    }

    /** Omoti pjesama koje su skinute, a još nemaju omot na telefonu (za auto bez interneta). */
    fun fillMissingCovers() {
        scope.launch {
            tracks.values.filter { it.downloaded && !Covers.has(it.key) }.forEach { runCatching { Covers.save(it) } }
            _version.value = _version.value + 1
        }
    }

    /** Provjeri da li skinuti fajlovi još postoje (korisnik ih je mogao obrisati). */
    fun verifyFiles(ctx: Context) {
        scope.launch {
            var any = false
            tracks.values.filter { it.file.isNotEmpty() }.forEach { t ->
                val ok = runCatching {
                    ctx.contentResolver.openFileDescriptor(Uri.parse(t.file), "r")?.use { true } ?: false
                }.getOrDefault(false)
                if (!ok) { tracks[t.key] = t.copy(file = ""); any = true }
            }
            if (any) changed()
        }
    }
}
