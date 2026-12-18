package com.basa.bashtonal.data

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.URLEncoder

/** Tekst pjesme s LRCLIB (besplatno, bez ključa). Sinhronizovan tekst ima vrijeme za svaki red. */
object Lyrics {
    data class Line(val ms: Long, val text: String)
    data class Result(val synced: List<Line>, val plain: String) {
        val empty get() = synced.isEmpty() && plain.isBlank()
    }

    private lateinit var dir: File
    fun init(ctx: Context) { dir = File(ctx.filesDir, "lyrics").apply { mkdirs() } }

    /** "Pjesma (Official Video) [4K]" → "Pjesma" */
    fun cleanTitle(s: String): String = s
        .replace(Regex("""\s*[\(\[][^\)\]]*(official|video|audio|lyric|lyrics|visualizer|hd|4k|remaster|explicit|clip|spot)[^\)\]]*[\)\]]""", RegexOption.IGNORE_CASE), "")
        .replace(Regex("""\s+(ft\.?|feat\.?)\s+.*$""", RegexOption.IGNORE_CASE), "")
        .replace(Regex("""\s*\|.*$"""), "")
        .trim()

    private fun cleanArtist(s: String) = s.replace(" - Topic", "").replace("VEVO", "")
        .split(",", "&", " x ", " feat", " ft.").first().trim()

    private fun file(key: String) = File(dir, key.replace(Regex("[^A-Za-z0-9_-]"), "_") + ".json")

    private fun parse(lrc: String): List<Line> {
        val out = mutableListOf<Line>()
        val tag = Regex("""\[(\d+):(\d+(?:\.\d+)?)]""")
        lrc.lines().forEach { raw ->
            val times = tag.findAll(raw).toList()
            if (times.isEmpty()) return@forEach
            val text = raw.substring(times.last().range.last + 1).trim()
            times.forEach { m ->
                val ms = m.groupValues[1].toLong() * 60_000 + (m.groupValues[2].toDouble() * 1000).toLong()
                out += Line(ms, text)
            }
        }
        return out.sortedBy { it.ms }
    }

    private fun fromJson(o: JSONObject) =
        Result(parse(o.optString("syncedLyrics").takeIf { it != "null" } ?: ""),
            o.optString("plainLyrics").takeIf { it != "null" } ?: "")

    private fun call(url: String): String? {
        val req = okhttp3.Request.Builder().url(url).header("User-Agent", "BashTonal (bashlab)").build()
        return http.newCall(req).execute().use { r -> if (r.isSuccessful) r.body?.string() else null }
    }

    suspend fun get(t: Track): Result? = withContext(Dispatchers.IO) {
        val f = file(t.key)
        if (f.exists()) return@withContext runCatching { fromJson(JSONObject(f.readText())) }.getOrNull()
        val title = cleanTitle(t.title)
        val artist = cleanArtist(t.artist)
        val enc = { s: String -> URLEncoder.encode(s, "UTF-8") }
        var o: JSONObject? = runCatching {
            call("https://lrclib.net/api/get?artist_name=${enc(artist)}&track_name=${enc(title)}" +
                if (t.seconds > 0) "&duration=${t.seconds}" else "")?.let { JSONObject(it) }
        }.getOrNull()
        if (o == null || (o.optString("syncedLyrics").let { it.isEmpty() || it == "null" } &&
                o.optString("plainLyrics").let { it.isEmpty() || it == "null" })) {
            // pretraga: prednost onome što ima vrijeme po redovima i slično trajanje
            o = runCatching {
                val a = JSONArray(call("https://lrclib.net/api/search?q=${enc("$artist $title")}") ?: "[]")
                (0 until a.length()).map { a.getJSONObject(it) }
                    .sortedWith(compareBy(
                        { if (it.optString("syncedLyrics").let { s -> s.isNotEmpty() && s != "null" }) 0 else 1 },
                        { if (t.seconds > 0) kotlin.math.abs(it.optDouble("duration", 0.0) - t.seconds) else 0.0 },
                    )).firstOrNull()
            }.getOrNull()
        }
        val res = o?.let(::fromJson) ?: Result(emptyList(), "")
        // spremi i prazan rezultat, da se ne traži svaki put (radi i bez interneta)
        runCatching {
            f.writeText(JSONObject().put("syncedLyrics", o?.optString("syncedLyrics") ?: "")
                .put("plainLyrics", o?.optString("plainLyrics") ?: "").toString())
        }
        res
    }
}
