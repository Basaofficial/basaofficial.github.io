package com.basa.bashtonal.data

import android.webkit.CookieManager
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.sync.Semaphore
import kotlinx.coroutines.sync.withPermit
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import org.schabi.newpipe.extractor.services.soundcloud.SoundcloudParsingHelper
import java.io.IOException
import java.net.URLEncoder

/**
 * SoundCloud: skida se SAMO originalni fajl koji je izvođač dozvolio za preuzimanje,
 * i to samo ako je lossless (WAV, FLAC, AIFF). Inače se pjesma ne skida.
 */
object SoundCloud {
    private const val API = "https://api-v2.soundcloud.com"

    enum class State { CHECKING, LOSSLESS, LOSSY, NO_DOWNLOAD, LOGIN, ERROR }

    data class Check(
        val state: State,
        val fmt: String = "",
        val sr: Int = 0,
        val bits: Int = 0,
        val ch: Int = 0,
        val kbps: Int = 0,
        val size: Long = 0,
    ) {
        val label: String
            get() = when (state) {
                State.CHECKING -> "provjeravam…"
                State.LOSSLESS -> {
                    val khz = if (sr % 1000 == 0) "${sr / 1000}" else "%.1f".format(sr / 1000f)
                    "$fmt $bits/$khz · ${kbps}k"
                }
                State.LOSSY -> "$fmt · nije lossless"
                State.NO_DOWNLOAD -> "nema originala"
                State.LOGIN -> "treba prijava"
                State.ERROR -> "greška pri provjeri"
            }
    }

    /** Rezultati provjere po ključu pjesme ("sc:<id>"), UI ih prati uživo. */
    val checks = mutableStateMapOf<String, Check>()

    private var cid: String? = null
    private fun clientId(): String = cid ?: SoundcloudParsingHelper.clientId().also { cid = it }

    /** Prijavljen na SoundCloud (UI prati uživo). SoundCloud originale daje samo prijavljenima. */
    var loggedIn by mutableStateOf(false)
        private set

    class LoginNeeded : IOException("Prijavi se na SoundCloud: Postavke → SoundCloud")

    /** Prijava ostaje u kolačićima WebViewa; lozinku aplikacija ne vidi i ne čuva. */
    private fun token(): String? = runCatching {
        CookieManager.getInstance().getCookie("https://soundcloud.com")?.split(';')
            ?.map { it.trim() }?.firstOrNull { it.startsWith("oauth_token=") }?.substringAfter('=')?.takeIf { it.isNotBlank() }
    }.getOrNull()

    fun refreshLogin(): Boolean {
        val now = token() != null
        if (now != loggedIn) {
            loggedIn = now
            // stare provjere bez prijave više ne važe
            checks.keys.filter { checks[it]?.state == State.LOGIN || checks[it]?.state == State.ERROR }.forEach { checks.remove(it) }
        }
        return now
    }

    fun logout() {
        CookieManager.getInstance().apply {
            listOf("https://soundcloud.com", "https://secure.soundcloud.com").forEach { u ->
                getCookie(u)?.split(';')?.forEach { c ->
                    val n = c.substringBefore('=').trim()
                    setCookie(u, "$n=; Max-Age=0; Path=/; Domain=.soundcloud.com")
                    setCookie(u, "$n=; Max-Age=0; Path=/")
                }
            }
            flush()
        }
        loggedIn = false
    }

    private fun getJson(url: String, auth: Boolean = false): Any {
        val full = url + (if (url.contains('?')) "&" else "?") + "client_id=" + clientId()
        val rb = okhttp3.Request.Builder().url(full).header("User-Agent", DESKTOP_UA)
        if (auth) rb.header("Authorization", "OAuth " + (token() ?: throw LoginNeeded()))
        val req = rb.build()
        http.newCall(req).execute().use { r ->
            if (auth && r.code == 401) throw LoginNeeded()
            if (r.code == 401 || r.code == 403) { cid = null; throw IOException("SoundCloud ${r.code}") }
            if (!r.isSuccessful) throw IOException("SoundCloud HTTP ${r.code}")
            val body = r.body?.string() ?: ""
            return if (body.trimStart().startsWith("[")) JSONArray(body) else JSONObject(body)
        }
    }

    private fun bigArt(o: JSONObject): String {
        val a = o.optString("artwork_url").takeIf { it.isNotEmpty() && it != "null" }
            ?: o.optJSONObject("user")?.optString("avatar_url") ?: ""
        return a.replace("-large.", "-t500x500.")
    }

    private fun toTrack(o: JSONObject): Track {
        val id = o.getLong("id")
        val pub = o.optJSONObject("publisher_metadata")
        val artist = pub?.optString("artist")?.takeIf { it.isNotBlank() && it != "null" }
            ?: o.optJSONObject("user")?.optString("username") ?: ""
        val title = o.optString("title")
        val (t, a) = if (title.contains(" - ") && pub?.optString("artist").isNullOrBlank()) Yt.splitArtist(title, artist)
        else title to artist
        val key = "sc:$id"
        val downloadable = o.optBoolean("downloadable") && o.optBoolean("has_downloads_left", true)
        if (!downloadable) checks[key] = Check(State.NO_DOWNLOAD)
        return Track(
            key = key, title = t, artist = a, seconds = o.optLong("full_duration", o.optLong("duration")) / 1000,
            thumb = bigArt(o), album = "",
        )
    }

    fun isLink(s: String) = s.contains("soundcloud.com")

    /** Jedna stranica pretrage i adresa sljedeće (prazno = nema više). Samo pjesme kojima je original dozvoljen. */
    suspend fun search(q: String, next: String = ""): Pair<List<Track>, String> = withContext(Dispatchers.IO) {
        val url = next.takeIf { it.startsWith("$API/") }
            ?: "$API/search/tracks?q=${URLEncoder.encode(q, "UTF-8")}&limit=50&linked_partitioning=1"
        val o = getJson(url) as JSONObject
        val arr = o.optJSONArray("collection") ?: JSONArray()
        val list = (0 until arr.length()).map { toTrack(arr.getJSONObject(it)) }.distinctBy { it.key }
            .filter { checks[it.key]?.state != State.NO_DOWNLOAD }
        list to o.optString("next_href").takeIf { it.startsWith("$API/") }.orEmpty()
    }

    /** SoundCloud link (pjesma, playlista ili album). */
    suspend fun resolve(url: String): Resolved = withContext(Dispatchers.IO) {
        val o = getJson("$API/resolve?url=${URLEncoder.encode(url.trim(), "UTF-8")}") as JSONObject
        when (o.optString("kind")) {
            "track" -> {
                val t = toTrack(o)
                Resolved("soundcloud", t.title, t.artist, t.thumb, "", listOf(t))
            }
            "playlist", "system-playlist" -> {
                val arr = o.optJSONArray("tracks") ?: JSONArray()
                val full = mutableListOf<JSONObject>()
                val missing = mutableListOf<Long>()
                for (i in 0 until arr.length()) {
                    val t = arr.getJSONObject(i)
                    if (t.has("title")) full += t else missing += t.getLong("id")
                }
                missing.chunked(50).forEach { ids ->
                    val more = getJson("$API/tracks?ids=${ids.joinToString(",")}") as JSONArray
                    for (i in 0 until more.length()) full += more.getJSONObject(i)
                }
                val order = (0 until arr.length()).map { arr.getJSONObject(it).getLong("id") }
                val byId = full.associateBy { it.getLong("id") }
                val tracks = order.mapNotNull { byId[it]?.let(::toTrack) }.distinctBy { it.key }
                Resolved("soundcloud", o.optString("title", "SoundCloud"),
                    o.optJSONObject("user")?.optString("username") ?: "", bigArt(o), o.optString("permalink_url", url), tracks)
            }
            else -> throw IllegalArgumentException("Ne prepoznajem SoundCloud link")
        }
    }

    /** Direktan link na originalni fajl (važi kratko, traži se svaki put). */
    fun originalUrl(key: String): String {
        val id = key.removePrefix("sc:")
        val o = getJson("$API/tracks/$id/download", auth = true) as JSONObject
        return o.optString("redirectUri").takeIf { it.isNotEmpty() } ?: throw IOException("Nema originala za preuzimanje")
    }

    /** Provjeri sve pjesme koje imaju original (najviše 4 odjednom). */
    suspend fun checkAll(list: List<Track>) = coroutineScope {
        val sem = Semaphore(4)
        list.filter { checks[it.key] == null }.map { t ->
            async(Dispatchers.IO) { sem.withPermit { check(t.key) } }
        }.awaitAll()
    }

    /** Pročita prvih 64 KB originala i iz zaglavlja odredi format, kHz i bitnu dubinu. */
    fun check(key: String): Check {
        checks[key]?.let { if (it.state != State.CHECKING && it.state != State.ERROR && it.state != State.LOGIN) return it }
        checks[key] = Check(State.CHECKING)
        val res = try {
            val url = originalUrl(key)
            val req = okhttp3.Request.Builder().url(url).header("Range", "bytes=0-65535").build()
            http.newCall(req).execute().use { r ->
                if (!r.isSuccessful) throw IOException("HTTP ${r.code}")
                val total = r.header("Content-Range")?.substringAfter('/')?.toLongOrNull() ?: r.body?.contentLength() ?: 0L
                val head = r.body?.byteStream()?.use { s -> s.readNBytesCompat(65536) } ?: ByteArray(0)
                parse(head, total)
            }
        } catch (e: LoginNeeded) {
            Check(State.LOGIN)
        } catch (e: IOException) {
            if (e.message?.contains("Nema originala") == true || e.message?.contains("404") == true) Check(State.NO_DOWNLOAD)
            else Check(State.ERROR)
        } catch (e: Exception) {
            Check(State.ERROR)
        }
        checks[key] = res
        if (res.state == State.LOSSLESS) {
            Library.update(key) { it.copy(fmt = res.fmt, sr = res.sr, bits = res.bits, kbps = res.kbps) }
            Library.temp[key]?.let { Library.temp[key] = it.copy(fmt = res.fmt, sr = res.sr, bits = res.bits, kbps = res.kbps) }
        }
        return res
    }

    private fun java.io.InputStream.readNBytesCompat(n: Int): ByteArray {
        val buf = ByteArray(n); var off = 0
        while (off < n) { val k = read(buf, off, n - off); if (k < 0) break; off += k }
        return buf.copyOf(off)
    }

    private fun str(b: ByteArray, off: Int, len: Int) =
        if (b.size >= off + len) String(b, off, len, Charsets.ISO_8859_1) else ""

    private fun le16(b: ByteArray, o: Int) = (b[o].toInt() and 0xFF) or ((b[o + 1].toInt() and 0xFF) shl 8)
    private fun le32(b: ByteArray, o: Int) = le16(b, o) or (le16(b, o + 2) shl 16)
    private fun be16(b: ByteArray, o: Int) = ((b[o].toInt() and 0xFF) shl 8) or (b[o + 1].toInt() and 0xFF)
    private fun be32(b: ByteArray, o: Int) = (be16(b, o) shl 16) or be16(b, o + 2)

    fun parse(b: ByteArray, size: Long): Check {
        fun lossless(fmt: String, sr: Int, bits: Int, ch: Int) =
            Check(State.LOSSLESS, fmt, sr, bits, ch, sr.toLong().times(bits).times(ch).div(1000).toInt(), size)
        return when {
            str(b, 0, 4) == "RIFF" && str(b, 8, 4) == "WAVE" -> {
                var o = 12
                while (o + 8 <= b.size) {
                    val id = str(b, o, 4); val len = le32(b, o + 4)
                    if (id == "fmt " && o + 24 <= b.size) {
                        return lossless("WAV", le32(b, o + 12), le16(b, o + 22), le16(b, o + 10))
                    }
                    o += 8 + len + (len and 1)
                }
                Check(State.LOSSY, "WAV")
            }
            str(b, 0, 4) == "fLaC" && b.size >= 26 -> {
                val x = 8 + 10
                val sr = ((b[x].toInt() and 0xFF) shl 12) or ((b[x + 1].toInt() and 0xFF) shl 4) or ((b[x + 2].toInt() and 0xFF) shr 4)
                val ch = ((b[x + 2].toInt() shr 1) and 7) + 1
                val bits = (((b[x + 2].toInt() and 1) shl 4) or ((b[x + 3].toInt() and 0xFF) shr 4)) + 1
                val c = lossless("FLAC", sr, bits, ch)
                // za FLAC je stvarni bitrate manji (kompresija): procjena iz veličine i trajanja se radi poslije
                c
            }
            str(b, 0, 4) == "FORM" && (str(b, 8, 4) == "AIFF" || str(b, 8, 4) == "AIFC") -> {
                var o = 12
                while (o + 8 <= b.size) {
                    val id = str(b, o, 4); val len = be32(b, o + 4)
                    if (id == "COMM" && o + 26 <= b.size) {
                        val ch = be16(b, o + 8); val bits = be16(b, o + 14)
                        val exp = be16(b, o + 16) - 16383
                        val mant = (be32(b, o + 18).toLong() and 0xFFFFFFFFL)
                        val sr = (mant.toDouble() * Math.pow(2.0, (exp - 31).toDouble())).toInt()
                        return lossless("AIFF", sr, bits, ch)
                    }
                    o += 8 + len + (len and 1)
                }
                Check(State.LOSSY, "AIFF")
            }
            str(b, 0, 3) == "ID3" || (b.size > 1 && (b[0].toInt() and 0xFF) == 0xFF && (b[1].toInt() and 0xE0) == 0xE0) ->
                Check(State.LOSSY, "MP3")
            str(b, 4, 4) == "ftyp" -> Check(State.LOSSY, "M4A")
            str(b, 0, 4) == "OggS" -> Check(State.LOSSY, "OGG")
            else -> Check(State.LOSSY, "?")
        }
    }

    fun extFor(fmt: String) = when (fmt) { "FLAC" -> "flac"; "AIFF" -> "aiff"; else -> "wav" }
    fun mimeFor(fmt: String) = when (fmt) { "FLAC" -> "audio/flac"; "AIFF" -> "audio/x-aiff"; else -> "audio/x-wav" }
}
