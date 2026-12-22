package com.basa.bashtonal.data

import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import org.schabi.newpipe.extractor.Image
import org.schabi.newpipe.extractor.InfoItem
import org.schabi.newpipe.extractor.MediaFormat
import org.schabi.newpipe.extractor.NewPipe
import org.schabi.newpipe.extractor.Page
import org.schabi.newpipe.extractor.ServiceList
import org.schabi.newpipe.extractor.downloader.Downloader
import org.schabi.newpipe.extractor.downloader.Request
import org.schabi.newpipe.extractor.downloader.Response
import org.schabi.newpipe.extractor.exceptions.ReCaptchaException
import org.schabi.newpipe.extractor.localization.ContentCountry
import org.schabi.newpipe.extractor.localization.Localization
import org.schabi.newpipe.extractor.playlist.PlaylistInfo
import org.schabi.newpipe.extractor.playlist.PlaylistInfoItem
import org.schabi.newpipe.extractor.search.SearchInfo
import org.schabi.newpipe.extractor.services.youtube.YoutubeParsingHelper
import org.schabi.newpipe.extractor.services.youtube.linkHandler.YoutubeSearchQueryHandlerFactory
import org.schabi.newpipe.extractor.services.youtube.linkHandler.YoutubeStreamLinkHandlerFactory
import org.schabi.newpipe.extractor.stream.DeliveryMethod
import org.schabi.newpipe.extractor.stream.StreamInfo
import org.schabi.newpipe.extractor.stream.StreamInfoItem
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit
import java.util.concurrent.locks.ReentrantLock

const val DESKTOP_UA =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:128.0) Gecko/20100101 Firefox/128.0"

val http: OkHttpClient = OkHttpClient.Builder()
    .connectTimeout(20, TimeUnit.SECONDS)
    .readTimeout(40, TimeUnit.SECONDS)
    .retryOnConnectionFailure(true)
    .build()

/** OkHttp downloader za NewPipe Extractor. */
private object NpDownloader : Downloader() {
    override fun execute(request: Request): Response {
        val data = request.dataToSend()
        val body = when {
            data != null -> data.toRequestBody()
            request.httpMethod() == "POST" -> ByteArray(0).toRequestBody()
            else -> null
        }
        val b = okhttp3.Request.Builder()
            .method(request.httpMethod(), body)
            .url(request.url())
            .addHeader("User-Agent", DESKTOP_UA)
        request.headers().forEach { (name, values) ->
            b.removeHeader(name)
            values.forEach { b.addHeader(name, it) }
        }
        http.newCall(b.build()).execute().use { r ->
            if (r.code == 429) throw ReCaptchaException("YouTube traži provjeru (429)", request.url())
            return Response(r.code, r.message, r.headers.toMultimap(), r.body?.string(), r.request.url.toString())
        }
    }
}

/** Rezultat linka / pretrage. */
data class Resolved(
    val kind: String,
    val title: String,
    val subtitle: String,
    val cover: String,
    val source: String,
    val tracks: List<Track>,
    val note: String = "",
)

data class PlItem(val url: String, val name: String, val uploader: String, val count: Long, val thumb: String)

/** Audio stream za pjesmu. */
data class AudioPick(
    val url: String,
    val ext: String,
    val mime: String,
    val length: Long,
    val headers: Map<String, String>,
    val at: Long = System.currentTimeMillis(),
    /** Naziv kodeka izvora (OPUS / AAC) i bitrate u kbps. */
    val codec: String = "",
    val kbps: Int = 0,
    val sr: Int = 0,
)

object Yt {
    private val yt get() = ServiceList.YouTube
    private val streamCache = ConcurrentHashMap<String, AudioPick>()

    fun init() {
        NewPipe.init(NpDownloader, Localization("en", "US"), ContentCountry("DE"))
    }

    // ---------- pomoćne ----------

    private fun bestThumb(images: List<Image>?): String {
        if (images.isNullOrEmpty()) return ""
        val pick = images.filter { it.width in 1..1280 }.maxByOrNull { it.width } ?: images.last()
        return pick.url.let { if (it.startsWith("//")) "https:$it" else it }
    }

    fun ytThumb(id: String) = "https://i.ytimg.com/vi/$id/mqdefault.jpg"

    fun videoId(url: String): String? =
        runCatching { YoutubeStreamLinkHandlerFactory.getInstance().getId(url) }.getOrNull()

    /** "Izvođač - Naziv" -> (naziv, izvođač), kao u Tonal za Windows. */
    fun splitArtist(title: String, uploader: String): Pair<String, String> {
        val up = uploader.replace(" - Topic", "").replace("VEVO", "").trim()
        val m = Regex("^(.+?)\\s+[-–—]\\s+(.+)$").find(title)
        return if (m != null) m.groupValues[2].trim() to m.groupValues[1].trim() else title to up
    }

    private fun fromItem(it: StreamInfoItem): Track? {
        val id = videoId(it.url) ?: return null
        val (t, a) = splitArtist(it.name ?: "", it.uploaderName ?: "")
        return Track(
            key = id, title = t, artist = a, seconds = maxOf(0L, it.duration),
            thumb = bestThumb(it.thumbnails).ifEmpty { ytThumb(id) }, ytId = id,
        )
    }

    private fun normalize(url: String) = url.trim()
        .replace("music.youtube.com", "www.youtube.com")
        .replace("m.youtube.com", "www.youtube.com")

    // ---------- pretraga ----------

    /** Prijedlozi dok kucaš (kao na YouTubeu). */
    suspend fun suggestions(q: String): List<String> = withContext(Dispatchers.IO) {
        runCatching { yt.suggestionExtractor.suggestionList(q) }.getOrDefault(emptyList()).take(7)
    }

    /** Jedna stranica pretrage (oko 20 rezultata) i oznaka sljedeće; null = nema više. */
    private fun searchPage(q: String, filter: String, page: Page?): Pair<List<InfoItem>, Page?> {
        val h = yt.searchQHFactory.fromQuery(q, listOf(filter), "")
        if (page == null) {
            val info = SearchInfo.getInfo(yt, h)
            return info.relatedItems.toList() to info.nextPage?.takeIf { Page.isValid(it) }
        }
        val more = SearchInfo.getMoreItems(yt, h, page)
        return more.items.toList() to more.nextPage?.takeIf { Page.isValid(it) }
    }

    suspend fun searchSongs(q: String, page: Page? = null): Pair<List<Track>, Page?> = withContext(Dispatchers.IO) {
        val (items, next) = searchPage(q, YoutubeSearchQueryHandlerFactory.VIDEOS, page)
        items.filterIsInstance<StreamInfoItem>().mapNotNull { fromItem(it) }.distinctBy { it.key } to next
    }

    suspend fun searchPlaylists(q: String, page: Page? = null): Pair<List<PlItem>, Page?> = withContext(Dispatchers.IO) {
        val (items, next) = searchPage(q, YoutubeSearchQueryHandlerFactory.PLAYLISTS, page)
        items.filterIsInstance<PlaylistInfoItem>().map {
            PlItem(it.url, it.name ?: "", it.uploaderName ?: "", it.streamCount, bestThumb(it.thumbnails))
        }.distinctBy { it.url } to next
    }

    // ---------- link ----------

    private val spotifyRe =
        Regex("(?:open\\.spotify\\.com/(?:intl-[a-z]{2}/)?(?:embed/)?|spotify:)(track|album|playlist)[/:]([A-Za-z0-9]+)")

    fun isLink(s: String) = s.trim().let { it.startsWith("http") || it.startsWith("spotify:") }

    /** Iz teksta (npr. podijeljenog iz YouTube aplikacije) izvuci link. */
    fun extractLink(text: String): String? =
        Regex("(https?://\\S+|spotify:\\S+)").find(text)?.value

    suspend fun resolve(input: String, onProgress: (Int) -> Unit = {}): Resolved = withContext(Dispatchers.IO) {
        val q = input.trim()
        spotifyRe.find(q)?.let { return@withContext resolveSpotify(it.groupValues[1], it.groupValues[2]) }
        val url = normalize(q)
        val isPlaylist = Regex("[?&]list=").containsMatchIn(url) &&
            (url.contains("/playlist") || !url.contains("watch?v="))
        if (isPlaylist || (url.contains("list=") && yt.playlistLHFactory.acceptUrl(url) && !url.contains("v="))) {
            val info = PlaylistInfo.getInfo(yt, url)
            val list = info.relatedItems.mapNotNull { fromItem(it) }.toMutableList()
            onProgress(list.size)
            var page = info.nextPage
            var guard = 0
            while (page != null && guard++ < 60) {
                val more = PlaylistInfo.getMoreItems(yt, url, page)
                list += more.items.mapNotNull { fromItem(it) }
                onProgress(list.size)
                page = more.nextPage
            }
            val uniq = list.distinctBy { it.key }
            return@withContext Resolved(
                "playlist", info.name ?: "Playlista", info.uploaderName ?: "",
                bestThumb(info.thumbnails).ifEmpty { uniq.firstOrNull()?.thumb ?: "" }, url, uniq,
            )
        }
        val id = videoId(url) ?: throw IllegalArgumentException("Ne prepoznajem link.")
        val info = StreamInfo.getInfo(yt, "https://www.youtube.com/watch?v=$id")
        val (t, a) = splitArtist(info.name ?: "", info.uploaderName ?: "")
        val tr = Track(id, t, a, info.duration, bestThumb(info.thumbnails).ifEmpty { ytThumb(id) }, ytId = id)
        Resolved("video", t, a, tr.thumb, "", listOf(tr))
    }

    suspend fun playlistFromItem(p: PlItem, onProgress: (Int) -> Unit = {}): Resolved = resolve(p.url, onProgress)

    // ---------- Spotify (samo spisak pjesama, kao u Tonal za Windows) ----------

    private fun findImage(root: Any?): String {
        var best = ""
        val stack = ArrayDeque<Any?>().apply { add(root) }
        while (stack.isNotEmpty()) {
            when (val o = stack.removeLast()) {
                is JSONObject -> {
                    val u = o.optString("url")
                    if (Regex("(i\\.scdn\\.co|spotifycdn\\.com)/image").containsMatchIn(u)) {
                        val w = o.optInt("width", o.optInt("maxWidth", 0))
                        if (best.isEmpty() || w >= 300) { best = u; if (w >= 300) return best }
                    }
                    o.keys().forEach { stack.add(o.opt(it)) }
                }
                is JSONArray -> for (i in 0 until o.length()) stack.add(o.opt(i))
            }
        }
        return best
    }

    private fun resolveSpotify(kind: String, sid: String): Resolved {
        val req = okhttp3.Request.Builder().url("https://open.spotify.com/embed/$kind/$sid")
            .header("User-Agent", DESKTOP_UA).header("Accept-Language", "en").build()
        val html = http.newCall(req).execute().use { it.body?.string() ?: "" }
        val m = Regex("<script id=\"__NEXT_DATA__\" type=\"application/json\">(.*?)</script>", RegexOption.DOT_MATCHES_ALL)
            .find(html) ?: throw IllegalStateException("Ne mogu pročitati Spotify stranicu (možda je privatna).")
        val ent = JSONObject(m.groupValues[1]).getJSONObject("props").getJSONObject("pageProps")
            .getJSONObject("state").getJSONObject("data").getJSONObject("entity")
        val cover = findImage(ent.opt("coverArt") ?: ent.opt("visualIdentity") ?: ent).ifEmpty { findImage(ent) }
        val items = mutableListOf<JSONObject>()
        if (kind == "track") {
            val arts = ent.optJSONArray("artists")
            val names = if (arts == null) "" else (0 until arts.length()).joinToString(", ") { arts.getJSONObject(it).optString("name") }
            items += JSONObject().put("title", ent.optString("title", ent.optString("name")))
                .put("subtitle", names).put("duration", ent.optLong("duration")).put("uri", ent.optString("uri"))
        } else {
            ent.optJSONArray("trackList")?.let { a -> for (i in 0 until a.length()) items += a.getJSONObject(i) }
        }
        val album = if (kind == "album") ent.optString("name") else ""
        val tracks = items.mapIndexed { i, t ->
            val title = t.optString("title").trim()
            val artist = t.optString("subtitle").replace('\u00a0', ' ').trim()
            val main = artist.split(",").first().trim()
            Track(
                key = "sp:" + (t.optString("uri").ifEmpty { "$sid-$i" }),
                title = title, artist = artist, seconds = t.optLong("duration") / 1000,
                thumb = cover, album = album, query = "$main - $title audio",
            )
        }.distinctBy { it.key }
        return Resolved(
            "spotify-$kind", ent.optString("name", ent.optString("title", "Spotify")),
            ent.optString("subtitle", tracks.firstOrNull()?.artist ?: ""), cover,
            "https://open.spotify.com/$kind/$sid", tracks,
            if (tracks.size >= 100) "Spotify pokazuje najviše 100 pjesama po playlisti." else "",
        )
    }

    // ---------- stream ----------

    /** Za Spotify pjesmu nađi YouTube ID (prvi rezultat pretrage). Blokirajuće. */
    fun ensureYtId(t: Track): String {
        if (t.ytId.isNotEmpty()) return t.ytId
        val id = findYtId(t)
        Library.update(t.key) { it.copy(ytId = id) }
        return id
    }

    /** YouTube ID i za SoundCloud pjesmu, bez upisivanja u biblioteku (za slične pjesme). Blokirajuće. */
    fun idFor(t: Track): String = if (t.isSoundCloud) t.ytId.ifEmpty { findYtId(t) } else ensureYtId(t)

    private fun findYtId(t: Track): String {
        val h = yt.searchQHFactory.fromQuery(t.query.ifEmpty { "${t.artist} - ${t.title}" },
            listOf(YoutubeSearchQueryHandlerFactory.VIDEOS), "")
        val items = SearchInfo.getInfo(yt, h).relatedItems.filterIsInstance<StreamInfoItem>()
        // prednost: trajanje blizu Spotify trajanja
        val best = items.take(5).minByOrNull { if (t.seconds > 0) kotlin.math.abs(it.duration - t.seconds) else 0 }
            ?: throw IllegalStateException("Nema rezultata na YouTubeu")
        return videoId(best.url) ?: throw IllegalStateException("Nema rezultata")
    }

    fun headersFor(url: String): Map<String, String> = when {
        YoutubeParsingHelper.isVisionOsStreamingUrl(url) -> mapOf("User-Agent" to YoutubeParsingHelper.getVisionOsUserAgent(null))
        else -> mapOf(
            "User-Agent" to DESKTOP_UA,
            "Origin" to "https://www.youtube.com",
            "Referer" to "https://www.youtube.com/",
        )
    }

    fun invalidate(ytId: String) { streamCache.keys.filter { it.startsWith("$ytId:") }.forEach { streamCache.remove(it) } }

    /** Za M4A se uzima AAC, za sve ostalo (OPUS, MP3, FLAC, WAV) najbolji izvor je Opus. */
    fun sourcePref(): String = if (Settings.format.value == "m4a") "m4a" else "opus"

    /** Najbolji audio stream. [prefer] je "m4a" ili "opus". Blokirajuće, keš 3 sata. */
    fun audioFor(t: Track, prefer: String = sourcePref()): AudioPick {
        // plejer, priprema i skidanje često traže istu pjesmu u isto vrijeme: nek je nađe jedan, ostali sačekaju
        val lock = locks.getOrPut("${t.key}:$prefer") { ReentrantLock() }
        lock.lockInterruptibly()
        try { return findAudio(Library.track(t.key) ?: t, prefer) } finally { lock.unlock() }
    }

    private val locks = ConcurrentHashMap<String, ReentrantLock>()
    private val preScope = CoroutineScope(SupervisorJob() + Dispatchers.IO.limitedParallelism(2))

    /** Nađi linkove prije nego što korisnik dodirne pjesmu (prvi rezultati pretrage), da krene odmah. */
    fun prefetch(list: List<Track>) = list.filter { it.file.isEmpty() && !it.isSoundCloud }.forEach { t ->
        preScope.launch { runCatching { audioFor(t) } }
    }

    private fun findAudio(t: Track, prefer: String): AudioPick {
        val id = ensureYtId(t)
        val key = "$id:$prefer"
        streamCache[key]?.let { if (System.currentTimeMillis() - it.at < 3 * 3600_000L) return it }
        val info = StreamInfo.getInfo(yt, "https://www.youtube.com/watch?v=$id")
        val streams = info.audioStreams.filter { it.deliveryMethod == DeliveryMethod.PROGRESSIVE_HTTP && it.isUrl }
        if (streams.isEmpty()) throw IllegalStateException("YouTube nije dao audio za ovu pjesmu")
        // originalni jezik (ne dub), pa format, pa bitrate
        fun score(s: org.schabi.newpipe.extractor.stream.AudioStream): Int {
            val fmtOk = when (prefer) {
                "opus" -> s.format == MediaFormat.WEBMA_OPUS || s.format == MediaFormat.WEBMA || s.format == MediaFormat.OPUS
                else -> s.format == MediaFormat.M4A
            }
            val orig = s.audioTrackType == null ||
                s.audioTrackType == org.schabi.newpipe.extractor.stream.AudioTrackType.ORIGINAL
            return (if (orig) 100_000 else 0) + (if (fmtOk) 10_000 else 0) + maxOf(s.averageBitrate, s.bitrate / 1000)
        }
        val s = streams.maxByOrNull { score(it) }!!
        val fmt = s.format
        val ext = when (fmt) { MediaFormat.M4A -> "m4a"; null -> "m4a"; else -> if (fmt.suffix == "webm") "webm" else fmt.suffix }
        val mime = when (ext) { "m4a" -> "audio/mp4"; "webm" -> "audio/webm"; else -> fmt?.mimeType ?: "audio/mp4" }
        val len = runCatching { s.itagItem?.contentLength ?: -1L }.getOrDefault(-1L)
        val codec = if (ext == "m4a") "AAC" else "OPUS"
        val kbps = when {
            s.averageBitrate > 0 -> s.averageBitrate
            s.bitrate > 0 -> s.bitrate / 1000
            len > 0 && t.seconds > 0 -> (len * 8 / t.seconds / 1000).toInt()
            else -> 0
        }
        val sr = runCatching { s.itagItem?.sampleRate ?: 0 }.getOrDefault(0)
        val pick = AudioPick(s.content, ext, mime, len, headersFor(s.content), codec = codec, kbps = kbps, sr = sr)
        streamCache[key] = pick
        // zapamti kvalitet izvora da se vidi pored naziva i prije skidanja
        Library.update(t.key) { it.copy(srcFmt = codec, srcKbps = kbps, sr = if (it.sr > 0) it.sr else sr) }
        return pick
    }
}
