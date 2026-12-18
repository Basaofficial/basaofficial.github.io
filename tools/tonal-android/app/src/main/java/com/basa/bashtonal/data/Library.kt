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
) {
    val downloaded get() = file.isNotEmpty()
    val duration: String
        get() = if (seconds <= 0) "" else "%d:%02d".format(seconds / 60, seconds % 60)

    fun toJson() = JSONObject().apply {
        put("k", key); put("t", title); put("a", artist); put("s", seconds); put("th", thumb)
        put("al", album); put("q", query); put("y", ytId); put("f", file)
    }

    companion object {
        fun fromJson(o: JSONObject) = Track(
            key = o.getString("k"), title = o.optString("t"), artist = o.optString("a"),
            seconds = o.optLong("s"), thumb = o.optString("th"), album = o.optString("al"),
            query = o.optString("q"), ytId = o.optString("y"), file = o.optString("f"),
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
) {
    fun toJson() = JSONObject().apply {
        put("id", id); put("n", name); put("c", cover); put("src", source); put("cr", created)
        put("k", JSONArray(keys))
    }

    companion object {
        fun fromJson(o: JSONObject) = Playlist(
            id = o.getString("id"), name = o.optString("n"), cover = o.optString("c"),
            source = o.optString("src"), created = o.optLong("cr"),
            keys = o.optJSONArray("k")?.let { a -> List(a.length()) { a.getString(it) } } ?: emptyList(),
        )
    }
}

/** Biblioteka: playliste i pjesme, spremljene u library.json. */
object Library {
    const val MY_SONGS = "moje"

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
    fun addToMySongs(list: List<Track>): String {
        list.forEach { t -> tracks[t.key] = mergeTrack(tracks[t.key], t) }
        val cur = _playlists.value
        val mine = cur.firstOrNull { it.id == MY_SONGS }
        _playlists.value = if (mine == null) {
            listOf(Playlist(MY_SONGS, "Moje pjesme", list.firstOrNull()?.thumb ?: "", "", list.map { it.key })) + cur
        } else {
            cur.map {
                if (it.id == MY_SONGS) it.copy(keys = (list.map { t -> t.key } + it.keys).distinct(),
                    cover = list.firstOrNull()?.thumb ?: it.cover) else it
            }
        }
        changed()
        return MY_SONGS
    }

    private fun mergeTrack(old: Track?, new: Track): Track =
        if (old == null) new else old.copy(
            thumb = old.thumb.ifEmpty { new.thumb },
            ytId = old.ytId.ifEmpty { new.ytId },
            album = old.album.ifEmpty { new.album },
        )

    fun update(key: String, f: (Track) -> Track) {
        tracks[key]?.let { tracks[key] = f(it); changed() } ?: temp[key]?.let { temp[key] = f(it) }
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

    fun deleteFile(ctx: Context, key: String) {
        val t = tracks[key] ?: return
        if (t.file.isNotEmpty()) runCatching { ctx.contentResolver.delete(Uri.parse(t.file), null, null) }
        update(key) { it.copy(file = "") }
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
