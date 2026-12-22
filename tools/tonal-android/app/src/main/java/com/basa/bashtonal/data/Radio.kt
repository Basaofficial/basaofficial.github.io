package com.basa.bashtonal.data

import android.util.Log
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject

/**
 * Pametni red: slične i srodne pjesme, isti izvor kao "radio" na YouTube Musicu.
 * Od jedne pjesme (ex-yu, narodno, rock…) dobije se lista istog stila, bez drugih verzija iste pjesme.
 */
object Radio {
    private const val PAGE = 25

    /** Do 25 pjesama sličnih [seed], bez onih koje su već u redu ([have]). Prazno ako nema interneta. */
    suspend fun similar(seed: Track, have: List<Track>): List<Track> = withContext(Dispatchers.IO) {
        val id = runCatching { Yt.idFor(seed) }.getOrDefault("")
        val sources = listOf<suspend () -> List<Track>>(
            { if (id.isEmpty()) emptyList() else next("https://music.youtube.com", "WEB_REMIX", "1.20261215.01.00", id, "RDAMVM$id") },
            { if (id.isEmpty()) emptyList() else next("https://www.youtube.com", "WEB", "2.20261221.00.00", id, "RD$id") },
            // zadnja rezerva: ostale pjesme istog izvođača
            { if (seed.artist.isBlank()) emptyList() else Yt.searchSongs(seed.artist).first },
        )
        for (s in sources) {
            val l = runCatching { pick(s(), have + seed) }.onFailure { Log.w("Radio", it) }.getOrDefault(emptyList())
            if (l.isNotEmpty()) return@withContext l
        }
        emptyList()
    }

    private fun next(host: String, client: String, version: String, id: String, list: String): List<Track> {
        val body = JSONObject()
            .put("context", JSONObject().put("client", JSONObject()
                .put("clientName", client).put("clientVersion", version).put("hl", "en")))
            .put("videoId", id).put("playlistId", list).put("isAudioOnly", true)
        val req = okhttp3.Request.Builder().url("$host/youtubei/v1/next?prettyPrint=false")
            .header("User-Agent", DESKTOP_UA).header("Origin", host)
            .post(body.toString().toRequestBody("application/json".toMediaType())).build()
        val txt = http.newCall(req).execute().use { r ->
            if (!r.isSuccessful) throw java.io.IOException("YouTube ${r.code}")
            r.body?.string() ?: ""
        }
        val out = mutableListOf<Track>()
        walk(JSONObject(txt), out)
        return out
    }

    private fun walk(o: Any?, out: MutableList<Track>) {
        when (o) {
            is JSONObject -> for (k in o.keys()) {
                val v = o.opt(k)
                if (k == "playlistPanelVideoRenderer" && v is JSONObject) parse(v)?.let { out += it } else walk(v, out)
            }
            is JSONArray -> for (i in 0 until o.length()) walk(o.opt(i), out)
        }
    }

    private fun text(o: JSONObject?): String {
        if (o == null) return ""
        o.optString("simpleText").takeIf { it.isNotEmpty() }?.let { return it }
        val runs = o.optJSONArray("runs") ?: return ""
        return (0 until runs.length()).joinToString("") { runs.optJSONObject(it)?.optString("text") ?: "" }
    }

    private fun parse(v: JSONObject): Track? {
        val id = v.optString("videoId")
        val name = text(v.optJSONObject("title"))
        if (id.isEmpty() || name.isEmpty()) return null
        val sec = text(v.optJSONObject("lengthText")).split(":").fold(0L) { n, p -> n * 60 + (p.trim().toLongOrNull() ?: 0L) }
        // "Izvođač • Album • 2004" ili "Izvođač • 12M views"
        val by = text(v.optJSONObject("longBylineText")).ifEmpty { text(v.optJSONObject("shortBylineText")) }.substringBefore(" • ")
        val (t, a) = Yt.splitArtist(name, by)
        return Track(key = id, title = t, artist = a, seconds = sec, thumb = Yt.ytThumb(id), ytId = id)
    }

    /** Izbaci duple, druge verzije iste pjesme (uživo, remix, cover) i mikseve od sat vremena. */
    private fun pick(list: List<Track>, have: List<Track>): List<Track> {
        val keys = have.flatMap { listOf(it.key, it.ytId) }.toMutableSet()
        val seen = have.map { it to base(it.title) }.toMutableList()
        val out = mutableListOf<Track>()
        for (t in list) {
            if (t.key in keys || t.seconds !in 60..720) continue
            val b = base(t.title)
            if (seen.any { (h, hb) -> same(t, b, h, hb) }) continue
            keys += t.key
            seen += t to b
            out += t
            if (out.size == PAGE) break
        }
        return out
    }

    private fun base(title: String): String {
        val short = Stats.clean(title.replace(Regex("""[(\[][^)\]]*[)\]]"""), " ").substringBefore("|"))
        return short.ifEmpty { Stats.clean(title) }
    }

    /** Isto ime, ili je ime sadržano u naslovu pjesme istog izvođača ("Halid Beslic Miljacka uzivo"). */
    private fun same(a: Track, ab: String, b: Track, bb: String): Boolean {
        if (ab == bb) return true
        if (ab.isEmpty() || bb.isEmpty()) return false
        fun inside(x: Track, xb: String, y: Track, yb: String): Boolean {
            val artist = Stats.clean(x.artist.split(",", "&").first())
            return artist.isNotEmpty() && " $yb ".contains(" $xb ") && " $yb ${Stats.clean(y.artist)} ".contains(" $artist ")
        }
        return inside(a, ab, b, bb) || inside(b, bb, a, ab)
    }
}
