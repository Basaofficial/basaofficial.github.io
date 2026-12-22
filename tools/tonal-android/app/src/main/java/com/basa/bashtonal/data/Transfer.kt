package com.basa.bashtonal.data

import android.content.ContentValues
import android.content.Context
import android.net.Uri
import android.provider.MediaStore
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.Closeable
import java.io.IOException
import java.io.InputStream
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.Socket

/**
 * Prenos s računara preko Wi-Fi-ja. Link dolazi iz QR koda (bashtonal://prenos?h=…&p=…&t=…).
 * Prihvata se samo adresa u kućnoj mreži, a pjesme se povlače tek kad korisnik potvrdi.
 */
object Transfer {
    data class Item(val i: Int, val track: Track, val playlist: String, val ext: String, val size: Long)

    var name by mutableStateOf("")
    var items by mutableStateOf<List<Item>>(emptyList())
    var loading by mutableStateOf(false)
    var running by mutableStateOf(false)
    var done by mutableStateOf(0)
    var bytes by mutableStateOf(0L)
    var error by mutableStateOf<String?>(null)
    var finished by mutableStateOf(false)

    private var host = ""
    private var port = 0
    private var token = ""
    private var job: Job? = null
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    /** true ako je link ispravan i ekran prenosa treba otvoriti. */
    fun open(u: Uri): Boolean {
        val h = u.getQueryParameter("h") ?: return false
        val p = u.getQueryParameter("p")?.toIntOrNull() ?: return false
        val t = u.getQueryParameter("t") ?: return false
        val ip = Regex("""\d{1,3}(\.\d{1,3}){3}""").matches(h) && runCatching { InetAddress.getByName(h).isSiteLocalAddress }.getOrDefault(false)
        if (!ip || p !in 1024..65535 || !Regex("[A-Za-z0-9_-]{8,64}").matches(t)) return false
        if (running) return true
        host = h; port = p; token = t
        load()
        return true
    }

    fun load() {
        job?.cancel()
        items = emptyList(); error = null; finished = false; done = 0; bytes = 0; loading = true
        job = scope.launch {
            try {
                val o = get("list.json").use { r -> JSONObject(r.body.readBytes().toString(Charsets.UTF_8)) }
                name = o.optString("name")
                val a = o.getJSONArray("tracks")
                items = List(a.length()) { parse(a.getJSONObject(it)) }
            } catch (e: Exception) {
                error = "Ne mogu naći računar. Provjeri da su oba na istom Wi-Fi-ju i da je prozor s kodom otvoren."
            } finally { loading = false }
        }
    }

    private fun parse(o: JSONObject): Item {
        val src = o.optString("source")
        val title = o.optString("title"); val artist = o.optString("artist"); val sec = o.optLong("seconds")
        val yt = if (src.startsWith("http")) Yt.videoId(src) ?: "" else ""
        val ext = o.optString("ext").lowercase().filter { it.isLetterOrDigit() }
        val size = o.optLong("size")
        return Item(
            o.getInt("i"),
            Track(
                key = yt.ifEmpty { "pc:" + Integer.toHexString("$title|$artist|$sec".lowercase().hashCode()) },
                title = title, artist = artist, seconds = sec, thumb = o.optString("thumb"), ytId = yt,
                fmt = ext.uppercase(), kbps = if (sec > 0) (size * 8 / sec / 1000).toInt() else 0,
                lufs = o.optDouble("lufs", 0.0).toFloat(),
            ),
            o.optString("playlist"), ext, size,
        )
    }

    private fun have(it: Item) = Library.tracks[it.track.key]?.downloaded == true
    val missing get() = items.filterNot(::have)

    fun start(ctx: Context) {
        if (running) return
        val app = ctx.applicationContext
        val list = missing
        // pjesme koje su već na telefonu samo dodaj u njihove playliste
        items.filter(::have).forEach { Library.importTo(it.playlist.ifEmpty { "Moje pjesme" }, listOf(it.track)) }
        running = true; error = null; done = 0; bytes = 0; finished = false
        job = scope.launch {
            var failed = 0
            try {
                for (it in list) {
                    ensureActive()
                    val before = bytes
                    try {
                        one(app, it)
                    } catch (e: IOException) {
                        failed++
                        bytes = before
                        if (failed >= 3 && done == 0) throw e
                    }
                    if (failed == 0 || bytes > before) done++
                }
                finished = true
                if (failed > 0) error = "Nije prebačeno: $failed. Pokušaj ponovo, prebacuje se samo ono što fali."
            } catch (e: IOException) {
                error = "Veza s računarom je prekinuta. Prebačeno: $done."
            } finally {
                running = false
                Library.fillMissingCovers()
            }
        }
    }

    fun cancel() { job?.cancel() }

    private fun safe(s: String) = s.replace(Regex("[\\\\/:*?\"<>|\\n\\r\\t]"), " ").replace(Regex("\\s+"), " ").trim().trimEnd('.').take(90)

    private val mimes = mapOf("mp3" to "audio/mpeg", "m4a" to "audio/mp4", "opus" to "audio/ogg", "ogg" to "audio/ogg",
        "flac" to "audio/flac", "wav" to "audio/x-wav", "aac" to "audio/aac", "webm" to "audio/webm")

    private suspend fun one(ctx: Context, it: Item) {
        val mime = mimes[it.ext] ?: throw IOException("Nepoznat format ${it.ext}")
        val t = it.track
        val folder = it.playlist.ifEmpty { "Moje pjesme" }
        val cr = ctx.contentResolver
        val u = cr.insert(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, ContentValues().apply {
            put(MediaStore.Audio.Media.DISPLAY_NAME, safe(if (t.artist.isNotBlank()) "${t.artist} - ${t.title}" else t.title).ifEmpty { "Pjesma" } + "." + it.ext)
            put(MediaStore.Audio.Media.MIME_TYPE, mime)
            put(MediaStore.Audio.Media.RELATIVE_PATH, "Music/Bash Tonal/${safe(folder)}")
            put(MediaStore.Audio.Media.IS_PENDING, 1)
        }) ?: throw IOException("Ne mogu napraviti fajl")
        try {
            get("f/${it.i}").use { r ->
                var got = 0L
                cr.openOutputStream(u)!!.use { os ->
                    val buf = ByteArray(128 * 1024)
                    while (true) {
                        kotlin.coroutines.coroutineContext.ensureActive()
                        val n = r.body.read(buf)
                        if (n < 0) break
                        os.write(buf, 0, n)
                        got += n
                        bytes += n
                    }
                }
                if (got != r.length) throw IOException("Fajl nije stigao cijeli")
            }
            cr.update(u, ContentValues().apply { put(MediaStore.Audio.Media.IS_PENDING, 0) }, null, null)
        } catch (e: Throwable) {
            runCatching { cr.delete(u, null, null) }
            throw e
        }
        Library.importTo(folder, listOf(t.copy(file = u.toString())))
    }

    private class Resp(private val s: Socket, val length: Long, val body: InputStream) : Closeable {
        override fun close() = s.close()
    }

    /** Aplikacija inače ne dozvoljava nešifrovan HTTP; ovaj mali klijent je izuzetak samo za računar iz QR koda. */
    private fun get(path: String): Resp {
        val s = Socket()
        try {
            s.connect(InetSocketAddress(host, port), 6000)
            s.soTimeout = 20_000
            s.getOutputStream().apply {
                write("GET /p/$token/$path HTTP/1.1\r\nHost: $host:$port\r\nConnection: close\r\n\r\n".toByteArray())
                flush()
            }
            val ins = BufferedInputStream(s.getInputStream(), 128 * 1024)
            fun line(): String {
                val sb = StringBuilder()
                while (true) {
                    val c = ins.read()
                    if (c < 0 || c == '\n'.code) break
                    if (c != '\r'.code) sb.append(c.toChar())
                    if (sb.length > 8192) throw IOException("Neispravan odgovor")
                }
                return sb.toString()
            }
            if (line().split(" ").getOrNull(1) != "200") throw IOException("Računar je odbio zahtjev")
            var len = -1L
            while (true) {
                val h = line()
                if (h.isEmpty()) break
                if (h.startsWith("content-length:", true)) len = h.substringAfter(':').trim().toLongOrNull() ?: -1
            }
            return Resp(s, len, Limited(ins, len))
        } catch (e: Throwable) {
            s.close()
            throw e
        }
    }

    /** Čita tačno onoliko koliko je najavljeno, pa ne čeka da računar zatvori vezu. */
    private class Limited(private val i: InputStream, private var left: Long) : InputStream() {
        override fun read(): Int = if (left <= 0) -1 else i.read().also { if (it >= 0) left-- }
        override fun read(b: ByteArray, off: Int, len: Int): Int {
            if (left <= 0) return -1
            return i.read(b, off, minOf(len.toLong(), left).toInt()).also { if (it > 0) left -= it }
        }
    }
}
