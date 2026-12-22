package com.basa.bashtonal.dl

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.Uri
import android.os.IBinder
import android.provider.MediaStore
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import com.basa.bashtonal.MainActivity
import com.basa.bashtonal.R
import com.basa.bashtonal.data.Library
import com.basa.bashtonal.data.Settings
import com.basa.bashtonal.data.SoundCloud
import com.basa.bashtonal.data.Track
import com.basa.bashtonal.data.Yt
import com.basa.bashtonal.data.http
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import java.io.IOException
import java.util.concurrent.ConcurrentLinkedDeque
import kotlin.coroutines.coroutineContext

/** Stanje skidanja jedne pjesme. progress 0..1, -1 = čeka u redu. */
data class DlState(val progress: Float = -1f, val error: String? = null)

class DownloadService : Service() {

    companion object {
        private const val CH = "downloads"
        private const val NOTIF_ID = 42
        private const val EXTRA_KEYS = "keys"
        private const val EXTRA_PL = "pl"
        private const val ACTION_CANCEL = "cancel"

        /** Koje pjesme su u redu ili s greškom (mijenja se samo kad se promijeni status, ne pri napretku). */
        private val _state = MutableStateFlow<Map<String, DlState>>(emptyMap())
        val state: StateFlow<Map<String, DlState>> = _state

        /** Napredak po pjesmi: osvježava se samo red te pjesme u listi, ne cijeli ekran. */
        private val perKey = java.util.concurrent.ConcurrentHashMap<String, androidx.compose.runtime.MutableState<DlState?>>()
        fun stateOf(key: String): androidx.compose.runtime.State<DlState?> =
            perKey.getOrPut(key) { androidx.compose.runtime.mutableStateOf(null) }

        private val queue = ConcurrentLinkedDeque<Pair<String, String>>() // key, playlistId
        private val retries = java.util.concurrent.ConcurrentHashMap<String, Int>()
        private var queueFile: java.io.File? = null

        fun enqueue(ctx: Context, keys: List<String>, playlistId: String) {
            val i = Intent(ctx, DownloadService::class.java)
                .putExtra(EXTRA_KEYS, keys.toTypedArray())
                .putExtra(EXTRA_PL, playlistId)
            ctx.startForegroundService(i)
        }

        /** Iz pozadine Android ne da pokrenuti skidanje: tada pjesme čekaju sljedeće otvaranje aplikacije. */
        fun enqueueOrLater(ctx: Context, keys: List<String>, playlistId: String) {
            try {
                enqueue(ctx, keys, playlistId)
            } catch (e: IllegalStateException) {
                val f = java.io.File(ctx.filesDir, "dl_queue.json")
                val a = runCatching { org.json.JSONArray(f.readText()) }.getOrDefault(org.json.JSONArray())
                keys.forEach { a.put(org.json.JSONArray().put(it).put(playlistId)) }
                f.writeText(a.toString())
            }
        }

        fun cancelAll(ctx: Context) {
            queue.clear()
            ctx.startService(Intent(ctx, DownloadService::class.java).setAction(ACTION_CANCEL))
        }

        /** Pjesme koje su pale: pokušaj ponovo. */
        fun failedKeys(keys: Collection<String>) = keys.filter { _state.value[it]?.error != null }

        /**
         * Nastavi skidanje koje je prekinuto (Android ugasio aplikaciju, telefon restartovan).
         * Zove se kad se aplikacija otvori.
         */
        fun resumePending(ctx: Context) {
            val f = java.io.File(ctx.filesDir, "dl_queue.json")
            if (!f.exists()) return
            val pending = runCatching {
                val a = org.json.JSONArray(f.readText())
                List(a.length()) { a.getJSONArray(it).let { p -> p.getString(0) to p.getString(1) } }
            }.getOrDefault(emptyList()).filter { (k, _) -> Library.tracks[k]?.downloaded == false }
            if (pending.isEmpty()) { f.delete(); return }
            pending.groupBy { it.second }.forEach { (pl, list) ->
                runCatching { enqueue(ctx, list.map { it.first }, pl) }
            }
        }

        private fun saveQueue() {
            val f = queueFile ?: return
            runCatching {
                val items = queue.toList() + inFlight.toList()
                if (items.isEmpty()) f.delete()
                else f.writeText(org.json.JSONArray().apply { items.forEach { put(org.json.JSONArray().put(it.first).put(it.second)) } }.toString())
            }
        }
        private val inFlight = java.util.concurrent.ConcurrentLinkedQueue<Pair<String, String>>()

        private fun set(key: String, s: DlState?) {
            (perKey.getOrPut(key) { androidx.compose.runtime.mutableStateOf(null) }).value = s
            val cur = _state.value[key]
            val statusChanged = (cur == null) != (s == null) || (cur?.error != s?.error)
            if (statusChanged) _state.value = _state.value.toMutableMap().apply { if (s == null) remove(key) else put(key, s) }
        }

        private fun safe(s: String) = s.replace(Regex("[\\\\/:*?\"<>|\\n\\r\\t]"), " ").replace(Regex("\\s+"), " ").trim().take(90)
    }

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val workers: MutableList<Job> = java.util.Collections.synchronizedList(mutableListOf())
    private val lock = Mutex()
    private var done = 0
    private var failed = 0
    private lateinit var nm: NotificationManager

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(CH, "Skidanje muzike", NotificationManager.IMPORTANCE_LOW))
        queueFile = java.io.File(filesDir, "dl_queue.json")
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        ServiceCompat.startForeground(
            this, NOTIF_ID, notif("Pripremam skidanje…", 0, 0),
            ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC
        )
        if (intent?.action == ACTION_CANCEL) {
            synchronized(workers) { workers.forEach { it.cancel() }; workers.clear() }
            _state.value = emptyMap()
            perKey.values.forEach { it.value = null }
            inFlight.clear()
            saveQueue()
            stopSelfNow()
            return START_NOT_STICKY
        }
        val keys = intent?.getStringArrayExtra(EXTRA_KEYS) ?: emptyArray()
        val pl = intent?.getStringExtra(EXTRA_PL) ?: ""
        keys.forEach { k ->
            val t = Library.tracks[k]
            val cur = _state.value[k]
            // i pjesme koje su ranije pale mogu ponovo (ranije ih je greška blokirala)
            if (t != null && !t.downloaded && (cur == null || cur.error != null)) {
                retries.remove(k)
                queue.add(k to pl)
                set(k, DlState())
            }
        }
        saveQueue()
        startWorkers()
        if (queue.isEmpty() && synchronized(workers) { workers.none { it.isActive } }) stopSelfNow()
        return START_NOT_STICKY
    }

    private fun startWorkers() {
        synchronized(workers) { workers.removeAll { !it.isActive } }
        val want = Settings.parallel.value
        while (workers.size < want && queue.isNotEmpty()) {
            workers += scope.launch { work() }
        }
    }

    private suspend fun work() {
        while (coroutineContext.isActive) {
            val item = queue.poll() ?: break
            val (key, pl) = item
            val t = Library.tracks[key] ?: continue
            inFlight.add(item)
            try {
                downloadOne(t, pl)
                set(key, null)
                lock.withLock { done++ }
            } catch (e: kotlinx.coroutines.CancellationException) {
                throw e
            } catch (e: Exception) {
                val msg = e.message ?: "greška"
                val permanent = msg.contains("nije lossless") || msg.contains("Nema lossless") || e is SoundCloud.LoginNeeded
                val n = retries.merge(key, 1, Int::plus) ?: 1
                if (!permanent && n <= 1) {
                    // automatski još jedan pokušaj, na kraju reda
                    set(key, DlState())
                    queue.add(item)
                } else {
                    set(key, DlState(0f, msg))
                    lock.withLock { failed++ }
                }
            } finally {
                inFlight.remove(item)
                saveQueue()
            }
            updateNotif()
        }
        lock.withLock {
            val active = synchronized(workers) { workers.count { it.isActive } }
            if (queue.isEmpty() && active <= 1) {
                finish()
            }
        }
    }

    private fun finish() {
        val msg = if (failed > 0) "Skinuto: $done · Greške: $failed" else "Skinuto: $done pjesama"
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
        nm.notify(NOTIF_ID + 1, NotificationCompat.Builder(this, CH)
            .setSmallIcon(R.drawable.ic_notif).setContentTitle("Bash Tonal").setContentText(msg)
            .setContentIntent(openApp()).setAutoCancel(true).build())
        done = 0; failed = 0
        stopSelf()
    }

    private fun stopSelfNow() {
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    private var lastNotif = 0L
    private fun updateNotif() {
        val now = System.currentTimeMillis()
        if (now - lastNotif < 700) return
        lastNotif = now
        val active = _state.value.count { it.value.error == null }
        val total = done + failed + active
        nm.notify(NOTIF_ID, notif("Skidam: ${done + failed}/$total", total, done + failed))
    }

    private fun openApp() = PendingIntent.getActivity(
        this, 1, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE
    )

    private fun notif(text: String, max: Int, prog: Int): Notification {
        val cancel = PendingIntent.getService(
            this, 2, Intent(this, DownloadService::class.java).setAction(ACTION_CANCEL), PendingIntent.FLAG_IMMUTABLE
        )
        return NotificationCompat.Builder(this, CH)
            .setSmallIcon(R.drawable.ic_notif)
            .setContentTitle("Bash Tonal")
            .setContentText(text)
            .setOnlyAlertOnce(true)
            .setOngoing(true)
            .setProgress(max, prog, max == 0)
            .setContentIntent(openApp())
            .addAction(0, "Prekini", cancel)
            .build()
    }

    /**
     * Skini jednu pjesmu u Music/Bash Tonal/<playlista>/ (vidljivo i u drugim plejerima).
     * M4A/OPUS se spremaju direktno, a MP3/FLAC/WAV se prvo skinu pa pretvore na telefonu.
     */
    private suspend fun downloadOne(t: Track, plId: String) {
        if (t.isSoundCloud) { downloadSoundCloud(t, plId); return }
        val target = Settings.format.value
        val convert = target in Convert.formats
        val pick = Yt.audioFor(t)
        val folderName = Library.playlist(plId)?.name
            ?: Library.playlists.value.firstOrNull { it.keys.contains(t.key) }?.name ?: "Moje pjesme"
        val display = safe(if (t.artist.isNotBlank()) "${t.artist} - ${t.title}" else t.title).ifEmpty { t.key }
        val ext = if (convert) target else pick.ext
        val mime = if (convert) Convert.mime(target) else pick.mime
        val album = t.album.ifEmpty { folderName }

        // 1) skidanje (kod pretvaranja ide u privremeni fajl)
        val tmpDir = java.io.File(cacheDir, "dl").apply { mkdirs() }
        val safeKey = t.key.replace(Regex("[^A-Za-z0-9_-]"), "_")
        val src = java.io.File(tmpDir, "$safeKey.src.${pick.ext}")
        val out = java.io.File(tmpDir, "$safeKey.out.$ext")
        val cr = contentResolver
        var uri: Uri? = null
        var outInfo = Triple(pick.sr, 0, pick.kbps)
        var measured = 0f
        try {
            if (convert) {
                src.outputStream().buffered(256 * 1024).use { os ->
                    var shown = 0f
                    fetch(pick.url, pick.headers, pick.length) { buf, n, pos, total ->
                        os.write(buf, 0, n)
                        if (total > 0) {
                            val p = pos.toFloat() / total * 0.5f
                            if (p - shown >= 0.02f) { shown = p; set(t.key, DlState(p)) }
                        }
                    }
                }
                // 2) omot i pretvaranje
                val cover = Convert.squareCover(runCatching {
                    if (t.thumb.isEmpty()) null
                    else http.newCall(okhttp3.Request.Builder().url(t.thumb).build()).execute().use { it.body?.bytes() }
                }.getOrNull())
                com.basa.bashtonal.data.Covers.saveBytes(t.key, cover)
                val res = Convert.convert(src, out, target, Tags(t.title, t.artist, album, cover)) { p ->
                    set(t.key, DlState(0.5f + p * 0.5f))
                }
                val sr = res.sr; val frames = res.frames
                measured = res.lufs
                src.delete()
                val secs = if (sr > 0) frames.toDouble() / sr else t.seconds.toDouble()
                outInfo = Triple(sr, if (target == "mp3") 0 else 16,
                    if (target == "mp3") 320 else if (secs > 0) (out.length() * 8 / secs / 1000).toInt() else 0)
            }

            // 3) upis u Music/Bash Tonal/<playlista>
            val values = ContentValues().apply {
                put(MediaStore.Audio.Media.DISPLAY_NAME, "$display.$ext")
                put(MediaStore.Audio.Media.MIME_TYPE, mime)
                put(MediaStore.Audio.Media.RELATIVE_PATH, "Music/Bash Tonal/${safe(folderName)}")
                put(MediaStore.Audio.Media.TITLE, t.title)
                put(MediaStore.Audio.Media.ARTIST, t.artist)
                put(MediaStore.Audio.Media.ALBUM, album)
                put(MediaStore.Audio.Media.IS_MUSIC, 1)
                put(MediaStore.Audio.Media.IS_PENDING, 1)
            }
            val u: Uri = cr.insert(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, values)
                ?: throw IOException("Ne mogu napraviti fajl")
            uri = u
            cr.openOutputStream(u)?.use { os ->
                if (convert) {
                    out.inputStream().use { it.copyTo(os, 256 * 1024) }
                } else {
                    var shown = 0f
                    fetch(pick.url, pick.headers, pick.length) { buf, n, pos, total ->
                        os.write(buf, 0, n)
                        if (total > 0) {
                            val p = pos.toFloat() / total
                            if (p - shown >= 0.02f || p >= 1f) { shown = p; set(t.key, DlState(p)) }
                        }
                    }
                }
            } ?: throw IOException("Ne mogu pisati fajl")
            cr.update(u, ContentValues().apply { put(MediaStore.Audio.Media.IS_PENDING, 0) }, null, null)
            if (!convert) measured = measureLoudness(u)
            runCatching { com.basa.bashtonal.data.Covers.save(t) }
            val fmtName = if (convert) target.uppercase() else pick.codec
            Library.update(t.key) {
                it.copy(
                    file = u.toString(), fmt = fmtName, sr = outInfo.first, bits = outInfo.second, kbps = outInfo.third,
                    // za pretvorene fajlove pamti izvor, da se vidi stvarni kvalitet
                    srcFmt = pick.codec, srcKbps = if (convert) pick.kbps else 0, lufs = measured,
                )
            }
        } catch (e: Exception) {
            uri?.let { uu -> runCatching { cr.delete(uu, null, null) } }
            if (e is IOException && e.message?.contains("403") == true) Yt.invalidate(Library.track(t.key)?.ytId ?: t.ytId)
            throw e
        } finally {
            src.delete()
            out.delete()
            java.io.File(out.path + ".frames").delete()
        }
    }

    /** Izmjeri glasnoću skinutog fajla (za istu glasnoću svih pjesama). */
    private fun measureLoudness(u: Uri): Float = runCatching { Convert.analyze(this, u).lufs }.getOrDefault(0f)

    /**
     * SoundCloud: skida se samo originalni lossless fajl (WAV/FLAC/AIFF) bez ikakvog pretvaranja.
     * Ako original nije lossless, pjesma se NE skida.
     */
    private suspend fun downloadSoundCloud(t: Track, plId: String) {
        val chk = SoundCloud.check(t.key)
        if (chk.state != SoundCloud.State.LOSSLESS) {
            if (chk.state == SoundCloud.State.LOGIN) throw SoundCloud.LoginNeeded()
            throw IOException(if (chk.state == SoundCloud.State.LOSSY) "Original je ${chk.fmt}, nije lossless, ne skidam"
            else "Nema lossless originala, ne skidam")
        }
        val url = SoundCloud.originalUrl(t.key)
        val folderName = Library.playlist(plId)?.name
            ?: Library.playlists.value.firstOrNull { it.keys.contains(t.key) }?.name ?: "SoundCloud Hi-Fi"
        val display = safe(if (t.artist.isNotBlank()) "${t.artist} - ${t.title}" else t.title).ifEmpty { t.key.removePrefix("sc:") }
        val values = ContentValues().apply {
            put(MediaStore.Audio.Media.DISPLAY_NAME, "$display.${SoundCloud.extFor(chk.fmt)}")
            put(MediaStore.Audio.Media.MIME_TYPE, SoundCloud.mimeFor(chk.fmt))
            put(MediaStore.Audio.Media.RELATIVE_PATH, "Music/Bash Tonal/${safe(folderName)}")
            put(MediaStore.Audio.Media.TITLE, t.title)
            put(MediaStore.Audio.Media.ARTIST, t.artist)
            put(MediaStore.Audio.Media.ALBUM, t.album.ifEmpty { folderName })
            put(MediaStore.Audio.Media.IS_MUSIC, 1)
            put(MediaStore.Audio.Media.IS_PENDING, 1)
        }
        val cr = contentResolver
        val u: Uri = cr.insert(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, values) ?: throw IOException("Ne mogu napraviti fajl")
        try {
            var bytes = 0L
            cr.openOutputStream(u)?.use { os ->
                var shown = 0f
                fetch(url, mapOf("User-Agent" to com.basa.bashtonal.data.DESKTOP_UA), chk.size) { buf, n, pos, total ->
                    os.write(buf, 0, n)
                    bytes = pos
                    if (total > 0) {
                        val p = pos.toFloat() / total
                        if (p - shown >= 0.02f || p >= 1f) { shown = p; set(t.key, DlState(p)) }
                    }
                }
            } ?: throw IOException("Ne mogu pisati fajl")
            cr.update(u, ContentValues().apply { put(MediaStore.Audio.Media.IS_PENDING, 0) }, null, null)
            // FLAC je komprimovan: stvarni bitrate iz veličine fajla
            val kbps = if (chk.fmt == "FLAC" && t.seconds > 0) (bytes * 8 / t.seconds / 1000).toInt() else chk.kbps
            val lu = measureLoudness(u)
            runCatching { com.basa.bashtonal.data.Covers.save(t) }
            Library.update(t.key) {
                it.copy(file = u.toString(), fmt = chk.fmt, sr = chk.sr, bits = chk.bits, kbps = kbps, srcFmt = "", srcKbps = 0, lufs = lu)
            }
        } catch (e: Exception) {
            runCatching { cr.delete(u, null, null) }
            throw e
        }
    }

    /**
     * Skidanje u komadima od 1 MB (parametar range=), jer YouTube usporava
     * kad se cijeli fajl traži jednim zahtjevom.
     */
    private suspend fun fetch(
        url: String,
        headers: Map<String, String>,
        knownLength: Long,
        sink: (ByteArray, Int, Long, Long) -> Unit,
    ) {
        val chunk = 1L shl 20
        var total = knownLength
        var pos = 0L
        val buf = ByteArray(64 * 1024)
        val ranged = url.contains("googlevideo.com")
        outer@ while (coroutineContext.isActive) {
            if (total in 1..pos) break
            val end = if (total > 0) minOf(pos + chunk, total) - 1 else pos + chunk - 1
            val u = if (ranged) "$url&range=$pos-$end" else url
            var attempt = 0
            var got = 0L
            while (true) {
                try {
                    val rb = okhttp3.Request.Builder().url(u)
                    headers.forEach { (k, v) -> rb.header(k, v) }
                    if (!ranged && pos > 0) rb.header("Range", "bytes=$pos-")
                    http.newCall(rb.build()).execute().use { r ->
                        if (!r.isSuccessful) throw IOException("HTTP ${r.code}")
                        if (total <= 0 && !ranged) total = r.body?.contentLength() ?: -1L
                        val ins = r.body?.byteStream() ?: throw IOException("Prazan odgovor")
                        while (true) {
                            val n = ins.read(buf)
                            if (n < 0) break
                            got += n
                            sink(buf, n, pos + got, total)
                        }
                    }
                    break
                } catch (e: IOException) {
                    if (e.message?.startsWith("HTTP 4") == true || ++attempt >= 5) throw e
                    if (got > 0 && !ranged) throw e
                    // nastavi od mjesta gdje je veza pukla, ne ispočetka
                    if (got > 0) { pos += got; continue@outer }
                    delay(800L * attempt)
                }
            }
            pos += got
            if (!ranged) break
            if (got == 0L || (total <= 0 && got < chunk)) break
        }
    }

    override fun onDestroy() {
        scope.cancel()
        super.onDestroy()
    }
}
