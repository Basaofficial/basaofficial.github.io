package com.basa.bashtonal.data

import android.content.Context
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.io.File
import java.util.concurrent.ConcurrentHashMap

/** Omiljene, broj slušanja i zadnje slušanje, i liste koje se od toga same prave. */
object Stats {
    private data class S(val fav: Long = 0, val plays: Int = 0, val last: Long = 0)

    private val map = ConcurrentHashMap<String, S>()
    private lateinit var file: File
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var job: Job? = null

    private val _version = MutableStateFlow(0L)
    val version: StateFlow<Long> = _version

    fun init(ctx: Context) {
        file = File(ctx.filesDir, "stats.json")
        runCatching {
            if (!file.exists()) return
            val o = JSONObject(file.readText())
            o.keys().forEach { k ->
                val s = o.getJSONObject(k)
                map[k] = S(s.optLong("f"), s.optInt("p"), s.optLong("l"))
            }
        }
    }

    private fun changed() {
        _version.value++
        job?.cancel()
        job = scope.launch {
            delay(500)
            val o = JSONObject()
            map.forEach { (k, s) -> o.put(k, JSONObject().put("f", s.fav).put("p", s.plays).put("l", s.last)) }
            val tmp = File(file.path + ".tmp")
            tmp.writeText(o.toString())
            tmp.renameTo(file)
        }
    }

    fun isFav(key: String?) = key != null && (map[key]?.fav ?: 0) > 0
    fun plays(key: String) = map[key]?.plays ?: 0

    fun setFav(key: String, on: Boolean) {
        // pjesma iz pretrage mora prvo u biblioteku, inače bi nestala
        if (on && Library.tracks[key] == null) Library.track(key)?.let { Library.addToMySongs(listOf(it)) }
        map[key] = (map[key] ?: S()).copy(fav = if (on) System.currentTimeMillis() else 0)
        changed()
    }

    fun played(key: String) {
        val s = map[key] ?: S()
        map[key] = s.copy(plays = s.plays + 1, last = System.currentTimeMillis())
        changed()
    }

    const val FAV = "sm:fav"
    const val TOP = "sm:top"
    const val RECENT = "sm:rec"
    const val DUP = "sm:dup"
    val kinds = listOf(FAV to "Omiljene", TOP to "Najslušanije", RECENT to "Nedavno slušane", DUP to "Duple pjesme")
    fun title(id: String) = kinds.firstOrNull { it.first == id }?.second ?: ""

    fun list(id: String): List<Track> {
        val all = Library.allTracks()
        return when (id) {
            FAV -> all.filter { isFav(it.key) }.sortedByDescending { map[it.key]?.fav ?: 0 }
            TOP -> all.filter { plays(it.key) > 0 }
                .sortedWith(compareByDescending<Track> { plays(it.key) }.thenByDescending { map[it.key]?.last ?: 0 }).take(100)
            RECENT -> all.filter { (map[it.key]?.last ?: 0) > 0 }.sortedByDescending { map[it.key]?.last ?: 0 }.take(100)
            DUP -> duplicates(all)
            else -> emptyList()
        }
    }

    private val junk = Regex("""\s*[(\[][^)\]]*(official|video|audio|lyrics?|visualizer|hd|4k|remaster|explicit|spot)[^)\]]*[)\]]""", RegexOption.IGNORE_CASE)
    internal fun clean(s: String) = java.text.Normalizer.normalize(
        s.lowercase().replace(junk, "").replace(Regex("""\s+(ft\.?|feat\.?)\s.*$"""), "").replace("đ", "dj"),
        java.text.Normalizer.Form.NFD).replace(Regex("""\p{M}+"""), "").replace(Regex("""[^\p{L}\p{N}]+"""), " ").trim()

    /** Ista pjesma = isto ime i izvođač, a trajanje se razlikuje najviše 5 s (uživo i remix nisu duple). */
    private fun duplicates(all: List<Track>): List<Track> {
        val out = mutableListOf<Track>()
        all.groupBy { clean(it.title) + "|" + clean(it.artist.split(",")[0]) }.values.filter { it.size > 1 }.forEach { g ->
            val l = g.sortedBy { it.seconds }
            var run = mutableListOf(l[0])
            for (i in 1..l.size) {
                if (i < l.size && l[i].seconds - l[i - 1].seconds <= 5) { run += l[i]; continue }
                if (run.size > 1) out += run.sortedByDescending { it.downloaded }
                if (i < l.size) run = mutableListOf(l[i])
            }
        }
        return out
    }
}
