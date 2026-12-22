@file:OptIn(androidx.media3.common.util.UnstableApi::class)

package com.basa.bashtonal.play

import android.app.PendingIntent
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.datasource.DataSpec
import androidx.media3.datasource.DefaultDataSource
import androidx.media3.datasource.HttpDataSource
import androidx.media3.datasource.ResolvingDataSource
import androidx.media3.datasource.okhttp.OkHttpDataSource
import androidx.media3.exoplayer.DefaultLoadControl
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.exoplayer.upstream.DefaultLoadErrorHandlingPolicy
import androidx.media3.exoplayer.upstream.LoadErrorHandlingPolicy
import androidx.media3.session.LibraryResult
import androidx.media3.session.MediaLibraryService
import androidx.media3.session.MediaLibraryService.LibraryParams
import androidx.media3.session.MediaLibraryService.MediaLibrarySession
import androidx.media3.session.MediaSession
import com.basa.bashtonal.MainActivity
import com.basa.bashtonal.data.DESKTOP_UA
import com.basa.bashtonal.data.Library
import com.basa.bashtonal.data.Settings
import com.basa.bashtonal.data.Yt
import com.basa.bashtonal.data.http
import com.basa.bashtonal.dl.DownloadService
import com.google.common.collect.ImmutableList
import org.schabi.newpipe.extractor.exceptions.ContentNotAvailableException
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.guava.future
import kotlinx.coroutines.launch

class PlaybackService : MediaLibraryService() {

    companion object {
        /** Živi servis u istom procesu (za widget). */
        var instance: PlaybackService? = null
            private set
    }

    fun currentKey(): String? = player.currentMediaItem?.mediaId?.let(Items::trackKey)
    fun playing() = player.isPlaying

    fun widgetAction(a: String) {
        when (a) {
            "next" -> player.seekToNextMediaItem()
            "prev" -> if (player.currentPosition > 4000) player.seekTo(0) else player.seekToPreviousMediaItem()
            else -> if (player.isPlaying) player.pause() else {
                if (player.playbackState == Player.STATE_IDLE) player.prepare()
                if (player.playbackState == Player.STATE_ENDED) player.seekToDefaultPosition(0)   // lista je došla do kraja: ispočetka
                player.play()
            }
        }
    }

    private var widgetKey: Pair<String?, Boolean>? = null
    private fun updateWidget() {
        val k = currentKey() to player.isPlaying
        if (k == widgetKey) return
        widgetKey = k
        scope.launch(Dispatchers.IO) { runCatching { TonalWidget.update(this@PlaybackService, k.first, k.second) } }
    }

    private lateinit var player: ExoPlayer
    private lateinit var crossfade: Crossfade
    private var session: MediaLibrarySession? = null
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)

    override fun onCreate() {
        super.onCreate()

        val httpFactory = OkHttpDataSource.Factory(http).setUserAgent(DESKTOP_UA)
        val base = DefaultDataSource.Factory(this, httpFactory)
        // bt://t/<key> → pravi YouTube audio URL (tek kad pjesma stvarno krene)
        val resolving = ResolvingDataSource.Factory(base, ResolvingDataSource.Resolver { spec: DataSpec ->
            resolveSpec(spec)
        })

        fun builder() = ExoPlayer.Builder(this, EqRenderers(this))
            .setMediaSourceFactory(DefaultMediaSourceFactory(resolving).setLoadErrorHandlingPolicy(FreshLink))
            // kreni čim ima pola sekunde zvuka (inače se čeka 2,5 s)
            .setLoadControl(DefaultLoadControl.Builder().setBufferDurationsMs(
                DefaultLoadControl.DEFAULT_MIN_BUFFER_MS, DefaultLoadControl.DEFAULT_MAX_BUFFER_MS, 500, 1500).build())
        val music = AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MUSIC).build()
        player = builder()
            .setAudioAttributes(music, true)
            .setHandleAudioBecomingNoisy(true)
            .setWakeMode(C.WAKE_MODE_NETWORK)
            .build()
        instance = this
        crossfade = Crossfade(player, scope, { builder().setAudioAttributes(music, false).build() }, ::volumeFor).also { it.start() }

        player.addListener(object : Player.Listener {
            private var retried = ""
            private var retriedAt = 0L
            override fun onPlayerError(error: PlaybackException) {
                // Istekao link (403) ili mrežna greška: obnovi link jednom, inače preskoči pjesmu
                val item = player.currentMediaItem ?: return
                val key = Items.trackKey(item.mediaId)
                val t = Library.track(key)
                if (t != null) Yt.invalidate(Library.track(key)?.ytId ?: t.ytId)
                val now = android.os.SystemClock.elapsedRealtime()
                if (retried != key || now - retriedAt > 60_000) {
                    retried = key
                    retriedAt = now
                    player.prepare()
                    player.play()
                } else if (player.hasNextMediaItem()) {
                    player.seekToNextMediaItem()
                    player.prepare()
                    player.play()
                }
            }

            override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) {
                if (reason == Player.MEDIA_ITEM_TRANSITION_REASON_PLAYLIST_CHANGED) retried = ""   // korisnik je sam pustio
                prefetchNext()
                extendRadio()
                updateCarButtons()      // srce za novu pjesmu
                applyVolume()
                updateWidget()
                saveState()
                val key = mediaItem?.let { Items.trackKey(it.mediaId) } ?: return
                if (Settings.autoSave.value) {
                    val t = Library.tracks[key]
                    if (t != null && !t.downloaded && !t.isSoundCloud) DownloadService.enqueue(this@PlaybackService, listOf(key), "")
                }
            }
        })

        val open = PendingIntent.getActivity(
            this, 0, Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )

        player.addListener(object : Player.Listener {
            override fun onIsPlayingChanged(isPlaying: Boolean) { saveState(); updateWidget(); extendRadio() }
            override fun onShuffleModeEnabledChanged(shuffleModeEnabled: Boolean) { updateCarButtons(); saveState() }
            override fun onRepeatModeChanged(repeatMode: Int) { updateCarButtons(); saveState() }
        })
        // spremaj mjesto u pjesmi svakih 10 s, da auto nastavi tačno gdje je stalo
        scope.launch {
            while (true) {
                kotlinx.coroutines.delay(10_000)
                if (player.isPlaying) saveState()
                extendRadio()      // ako prošli put nije bilo interneta
            }
        }
        restoreState()
        launchSettingsWatch()

        session = MediaLibrarySession.Builder(this, player, Callback())
            .setSessionActivity(open)
            .build()
        updateCarButtons()
    }

    /** Istekao link (403) se obnovi odmah, umjesto da se isti link proba još tri puta. */
    private object FreshLink : DefaultLoadErrorHandlingPolicy() {
        override fun getRetryDelayMsFor(info: LoadErrorHandlingPolicy.LoadErrorInfo): Long {
            val e = info.exception
            if (generateSequence<Throwable>(e) { it.cause }.any { it is ContentNotAvailableException }) return C.TIME_UNSET
            val uri = info.loadEventInfo.dataSpec.uri
            if (e is HttpDataSource.InvalidResponseCodeException && e.responseCode in listOf(401, 403, 404, 410) &&
                info.errorCount <= 2 && uri.scheme == Items.SCHEME) {
                Library.track(Uri.decode(uri.lastPathSegment ?: ""))?.let { Yt.invalidate(it.ytId) }
                return 0
            }
            return super.getRetryDelayMsFor(info)
        }
    }

    private fun resolveSpec(spec: DataSpec): DataSpec {
        if (spec.uri.scheme != Items.SCHEME) return spec
        val key = Uri.decode(spec.uri.lastPathSegment ?: "")
        val t = Library.track(key) ?: throw java.io.IOException("Nepoznata pjesma")
        if (t.file.isNotEmpty()) return spec.withUri(Uri.parse(t.file))
        if (t.isSoundCloud) {
            // originalni lossless fajl direktno sa SoundClouda
            val url = try { com.basa.bashtonal.data.SoundCloud.originalUrl(t.key) } catch (e: Exception) {
                throw java.io.IOException(e.message ?: "SoundCloud greška", e)
            }
            return spec.withUri(Uri.parse(url))
        }
        val pick = try {
            Yt.audioFor(t)
        } catch (e: Exception) {
            throw java.io.IOException(e.message ?: "YouTube greška", e)
        }
        return spec.buildUpon().setUri(Uri.parse(pick.url)).setHttpRequestHeaders(pick.headers).build()
    }

    /**
     * Unaprijed pripremi link sljedeće pjesme (YouTube/SoundCloud), da preskakanje
     * u autu krene odmah umjesto da se čeka par sekundi.
     */
    private fun prefetchNext() {
        val idx = player.nextMediaItemIndex
        if (idx == C.INDEX_UNSET) return
        val key = Items.trackKey(player.getMediaItemAt(idx).mediaId)
        val t = Library.track(key) ?: return
        // skinuta pjesma bez izmjerene glasnoće: izmjeri je dok svira trenutna
        if (t.file.isNotEmpty() && t.lufs == 0f) {
            scope.launch(Dispatchers.IO) {
                runCatching {
                    val lu = com.basa.bashtonal.dl.Convert.analyze(this@PlaybackService, Uri.parse(t.file)).lufs
                    if (lu != 0f) Library.update(key) { it.copy(lufs = lu) }
                }
            }
            return
        }
        if (t.file.isNotEmpty() || t.isSoundCloud) return
        scope.launch(Dispatchers.IO) { runCatching { Yt.audioFor(t) } }
    }

    // ---------------- pametni red ----------------

    private var radioJob: kotlinx.coroutines.Job? = null
    private var radioFirst = ""
    private var radioRetryAt = 0L

    /** Koliko pjesama još ima do kraja reda (broji najviše do 5), i kad je uključeno nasumično. */
    private fun songsLeft(): Int {
        var i = player.currentMediaItemIndex
        var n = 0
        while (n < 5) {
            i = player.currentTimeline.getNextWindowIndex(i, Player.REPEAT_MODE_OFF, player.shuffleModeEnabled)
            if (i == C.INDEX_UNSET) break
            n++
        }
        return n
    }

    /**
     * Red pokrenut iz pretrage: kad ostane manje od 5 pjesama, dodaj slične onoj koja svira.
     * Radi u servisu, pa se red puni i kad je ekran ugašen i u autu.
     */
    private fun extendRadio() {
        if (!Settings.radio.value || !player.playWhenReady || player.mediaItemCount == 0) return
        val first = player.getMediaItemAt(0).mediaId
        if (!Items.isRadio(first)) return
        if (player.repeatMode != Player.REPEAT_MODE_OFF && player.mediaItemCount > 1) return
        if (songsLeft() >= 5) return
        val now = android.os.SystemClock.elapsedRealtime()
        if (first == radioFirst) { if (radioJob?.isActive == true || now < radioRetryAt) return } else radioJob?.cancel()
        radioFirst = first
        val seed = currentKey()?.let { Library.track(it) } ?: return
        fun queued() = (0 until player.mediaItemCount).mapNotNull { Library.track(Items.trackKey(player.getMediaItemAt(it).mediaId)) }
        val have = queued()
        radioJob = scope.launch {
            val more = com.basa.bashtonal.data.Radio.similar(seed, have)
            // u međuvremenu je mogao krenuti drugi red
            if (player.mediaItemCount == 0 || player.getMediaItemAt(0).mediaId != first) return@launch
            val keys = queued().map { it.key }.toSet()
            val add = more.filter { it.key !in keys }
            if (add.isEmpty()) { radioRetryAt = android.os.SystemClock.elapsedRealtime() + 30_000; return@launch }
            radioRetryAt = 0
            Library.putTemp(add)
            val ended = player.playbackState == Player.STATE_ENDED && player.playWhenReady
            player.addMediaItems(add.map { Items.radio(it) })
            saveState()
            if (ended && player.hasNextMediaItem()) { player.seekToNextMediaItem(); player.play() } else prefetchNext()
        }
    }

    // ---------------- dugmad Nasumično / Ponavljanje na ekranu auta ----------------

    private val cmdShuffle = androidx.media3.session.SessionCommand("tonal.shuffle", Bundle.EMPTY)
    private val cmdFav = androidx.media3.session.SessionCommand("tonal.fav", Bundle.EMPTY)
    private val cmdRepeat = androidx.media3.session.SessionCommand("tonal.repeat", Bundle.EMPTY)

    private fun carButtons(): ImmutableList<androidx.media3.session.CommandButton> {
        val sh = player.shuffleModeEnabled
        val rep = player.repeatMode
        val fav = com.basa.bashtonal.data.Stats.isFav(currentKey())
        return ImmutableList.of(
            androidx.media3.session.CommandButton.Builder()
                .setDisplayName(if (fav) "Ukloni iz omiljenih" else "Dodaj u omiljene")
                .setIconResId(if (fav) com.basa.bashtonal.R.drawable.ic_fav_on else com.basa.bashtonal.R.drawable.ic_fav)
                .setSessionCommand(cmdFav).build(),
            androidx.media3.session.CommandButton.Builder()
                .setDisplayName(if (sh) "Nasumično: uključeno" else "Nasumično")
                .setIconResId(if (sh) com.basa.bashtonal.R.drawable.ic_shuffle_on else com.basa.bashtonal.R.drawable.ic_shuffle)
                .setSessionCommand(cmdShuffle).build(),
            androidx.media3.session.CommandButton.Builder()
                .setDisplayName(when (rep) { Player.REPEAT_MODE_ALL -> "Ponavljanje: sve"; Player.REPEAT_MODE_ONE -> "Ponavljanje: jedna"; else -> "Ponavljanje" })
                .setIconResId(when (rep) {
                    Player.REPEAT_MODE_ALL -> com.basa.bashtonal.R.drawable.ic_repeat_on
                    Player.REPEAT_MODE_ONE -> com.basa.bashtonal.R.drawable.ic_repeat_one_on
                    else -> com.basa.bashtonal.R.drawable.ic_repeat
                })
                .setSessionCommand(cmdRepeat).build(),
        )
    }

    private fun updateCarButtons() { session?.setCustomLayout(carButtons()) }

    // ---------------- ista glasnoća ----------------

    /** Glasnoća pjesme: cilj -14 LUFS. Glasne pjesme se stišaju, tihe ostaju na 100 %. */
    private fun volumeFor(key: String?): Float {
        if (!Settings.normalize.value || key == null) return 1f
        val t = Library.track(key)
        // nepoznato (stream koji još nije izmjeren): YouTube pjesme su obično oko -9 LUFS
        val lufs = t?.lufs?.takeIf { it < -1f } ?: -9f
        val gainDb = -14f - lufs
        return Math.pow(10.0, gainDb / 20.0).toFloat().coerceIn(0.1f, 1f)
    }

    private fun applyVolume() {
        player.volume = volumeFor(player.currentMediaItem?.mediaId?.let(Items::trackKey)) * crossfade.gain
    }

    private fun launchSettingsWatch() {
        scope.launch { Settings.normalize.collect { applyVolume() } }
        // srce, Nedavno i playliste na ekranu auta prate promjene
        scope.launch { com.basa.bashtonal.data.Stats.version.collect { updateCarButtons(); refreshCar() } }
        scope.launch { Library.playlists.collect { refreshCar() } }
    }

    private fun refreshCar() {
        for (id in listOf(Items.HOME, Items.RECENT, Items.LIBRARY)) session?.notifyChildrenChanged(id, Int.MAX_VALUE, null)
    }

    // ---------------- nastavak slušanja (i u autu) ----------------

    private val stateFile by lazy { java.io.File(filesDir, "last_queue.json") }

    private fun saveState() {
        if (player.mediaItemCount == 0) return
        val keys = org.json.JSONArray()
        for (i in 0 until player.mediaItemCount) player.getMediaItemAt(i).mediaId.let { keys.put(if (Items.isRadio(it)) it else Items.trackKey(it)) }
        val o = org.json.JSONObject()
            .put("keys", keys).put("index", player.currentMediaItemIndex)
            .put("pos", player.currentPosition.coerceAtLeast(0)).put("shuffle", player.shuffleModeEnabled)
            .put("repeat", player.repeatMode)
        val txt = o.toString()
        scope.launch(Dispatchers.IO) { runCatching { stateFile.writeText(txt) } }
    }

    private fun savedItems(): MediaSession.MediaItemsWithStartPosition? = runCatching {
        if (!stateFile.exists()) return null
        val o = org.json.JSONObject(stateFile.readText())
        val a = o.getJSONArray("keys")
        val savedIndex = o.optInt("index")
        var index = 0
        val items = mutableListOf<MediaItem>()
        for (i in 0 until a.length()) {
            val mi = Items.fromId(a.getString(i)) ?: continue
            if (i == savedIndex) index = items.size
            items += mi
        }
        if (items.isEmpty()) null
        else MediaSession.MediaItemsWithStartPosition(items, index, o.optLong("pos"))
    }.getOrNull()

    /** Pri pokretanju vrati zadnji red pjesama (pauzirano), da auto i plejer pokažu gdje si stao. */
    private fun restoreState() {
        val s = savedItems() ?: return
        runCatching {
            val o = org.json.JSONObject(stateFile.readText())
            player.shuffleModeEnabled = o.optBoolean("shuffle")
            player.repeatMode = o.optInt("repeat")
        }
        player.setMediaItems(s.mediaItems, s.startIndex, s.startPositionMs)
        applyVolume()
    }

    override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaLibrarySession? = session

    override fun onTaskRemoved(rootIntent: Intent?) {
        val p = session?.player
        if (p == null || !p.playWhenReady || p.mediaItemCount == 0) stopSelf()
    }

    override fun onDestroy() {
        saveState()
        instance = null
        crossfade.stop()
        runCatching { TonalWidget.update(this, currentKey(), false) }
        session?.run {
            player.release()
            release()
        }
        session = null
        scope.cancel()
        super.onDestroy()
    }

    // ---------------- stablo za Android Auto ----------------

    private inner class Callback : MediaLibrarySession.Callback {

        private val gridExtras = Bundle().apply {
            putInt("android.media.browse.CONTENT_STYLE_BROWSABLE_HINT", 2) // mreža (grid)
            putInt("android.media.browse.CONTENT_STYLE_PLAYABLE_HINT", 1)  // lista
            putBoolean("android.media.browse.SEARCH_SUPPORTED", true)
        }

        override fun onGetLibraryRoot(
            session: MediaLibrarySession,
            browser: MediaSession.ControllerInfo,
            params: LibraryParams?,
        ): ListenableFuture<LibraryResult<MediaItem>> {
            val root = MediaItem.Builder().setMediaId(Items.ROOT).setMediaMetadata(
                MediaMetadata.Builder().setTitle("Bash Tonal").setIsBrowsable(true).setIsPlayable(false)
                    .setMediaType(MediaMetadata.MEDIA_TYPE_FOLDER_MIXED).build()
            ).build()
            return Futures.immediateFuture(LibraryResult.ofItem(root, LibraryParams.Builder().setExtras(gridExtras).build()))
        }

        private fun icon(res: Int) =
            "android.resource://$packageName/drawable/${resources.getResourceEntryName(res)}"

        private fun style(browsable: Int, playable: Int) = Bundle().apply {
            putInt("android.media.browse.CONTENT_STYLE_BROWSABLE_HINT", browsable)
            putInt("android.media.browse.CONTENT_STYLE_PLAYABLE_HINT", playable)
        }

        private fun count(n: Int) = "$n " + when {
            n % 10 == 1 && n % 100 != 11 -> "pjesma"
            n % 10 in 2..4 && n % 100 !in 12..14 -> "pjesme"
            else -> "pjesama"
        }

        private fun list(id: String, title: String, tracks: List<com.basa.bashtonal.data.Track>, group: String?, cover: String? = null) =
            Items.folder(id, title, count(tracks.size), cover?.takeIf { it.isNotEmpty() } ?: tracks.firstOrNull()?.thumb, true,
                MediaMetadata.MEDIA_TYPE_PLAYLIST, group)

        private fun smart(ids: List<String>, group: String?) = ids.mapNotNull { id ->
            com.basa.bashtonal.data.Stats.list(id).takeIf { it.isNotEmpty() }
                ?.let { list(id, com.basa.bashtonal.data.Stats.title(id), it, group) }
        }

        private fun playlists(group: String?, max: Int = Int.MAX_VALUE) = Library.playlists.value.take(max).map { pl ->
            Items.folder("pl:${pl.id}", pl.name, count(pl.keys.size), pl.cover, true, MediaMetadata.MEDIA_TYPE_PLAYLIST, group)
        }

        /** Miks po izvođaču: od pjesama koje najviše slušaš, svaki drugi izvođač. */
        private fun mixes(): List<MediaItem> {
            if (!Settings.radio.value) return emptyList()
            val st = com.basa.bashtonal.data.Stats
            fun artist(t: com.basa.bashtonal.data.Track) = t.artist.split(",", "&").first().trim()
            return (st.list(st.TOP) + st.list(st.FAV) + st.list(st.RECENT) + Library.allTracks())
                .filter { artist(it).isNotEmpty() }.distinctBy { st.clean(artist(it)) }.take(6)
                .map { Items.folder(Items.MIX + it.key, "${artist(it)} miks", "Slično kao ${it.title}", it.thumb, true,
                    MediaMetadata.MEDIA_TYPE_PLAYLIST, "Miksevi za tebe") }
        }

        /** Pjesme jedne liste: all, sm:<vrsta> ili pl:<id>. */
        private fun tracksIn(id: String): List<com.basa.bashtonal.data.Track> = when {
            id == Items.ALL -> Library.allTracks()
            id.startsWith("sm:") -> com.basa.bashtonal.data.Stats.list(id)
            id.startsWith("pl:") -> Library.playlist(id.removePrefix("pl:"))?.let { Library.tracksOf(it) } ?: emptyList()
            else -> emptyList()
        }

        private fun rows(id: String): List<MediaItem> {
            val l = tracksIn(id)
            val pre = "t|${id.removePrefix("pl:")}|"
            return buildList {
                if (l.size > 1) add(Items.folder("${Items.SHUFFLE}:$id", "Pusti nasumično", count(l.size),
                    icon(com.basa.bashtonal.R.drawable.ic_shuffle_on), true, MediaMetadata.MEDIA_TYPE_PLAYLIST))
                l.forEach { add(Items.track(it, pre + it.key)) }
            }
        }

        private fun children(parentId: String): List<MediaItem> = when (parentId) {
            // kartice na vrhu ekrana, kao Spotify
            Items.ROOT -> listOf(
                Items.folder(Items.HOME, "Početna", null, icon(com.basa.bashtonal.R.drawable.ic_tab_home), false,
                    MediaMetadata.MEDIA_TYPE_FOLDER_MIXED, extras = style(2, 2)),
                Items.folder(Items.RECENT, "Nedavno", null, icon(com.basa.bashtonal.R.drawable.ic_tab_recent), false,
                    MediaMetadata.MEDIA_TYPE_FOLDER_MIXED, extras = style(1, 1)),
                Items.folder(Items.LIBRARY, "Biblioteka", null, icon(com.basa.bashtonal.R.drawable.ic_tab_library), false,
                    MediaMetadata.MEDIA_TYPE_FOLDER_PLAYLISTS, extras = style(1, 1)),
            )
            Items.HOME -> buildList {
                val st = com.basa.bashtonal.data.Stats
                val all = Library.allTracks()
                add(Items.folder(Items.SHUFFLE, "Nasumično", count(all.size), all.firstOrNull()?.thumb, true,
                    MediaMetadata.MEDIA_TYPE_PLAYLIST, "Brzi izbor"))
                addAll(smart(listOf(st.FAV, st.TOP), "Brzi izbor"))
                addAll(mixes())
                addAll(playlists("Tvoje playliste", 8))
            }
            Items.RECENT -> rows(com.basa.bashtonal.data.Stats.RECENT)
            Items.LIBRARY -> buildList {
                val st = com.basa.bashtonal.data.Stats
                add(list(Items.ALL, "Sve pjesme", Library.allTracks(), null))
                addAll(smart(listOf(st.FAV, st.TOP), null))
                addAll(playlists(null))
            }
            else -> rows(parentId)
        }

        override fun onGetChildren(
            session: MediaLibrarySession,
            browser: MediaSession.ControllerInfo,
            parentId: String,
            page: Int,
            pageSize: Int,
            params: LibraryParams?,
        ): ListenableFuture<LibraryResult<ImmutableList<MediaItem>>> {
            val all = children(parentId)
            val from = (page * pageSize).coerceAtMost(all.size)
            val to = (from + pageSize).coerceAtMost(all.size)
            val slice = if (pageSize <= 0 || pageSize == Int.MAX_VALUE) all else all.subList(from, to)
            return Futures.immediateFuture(LibraryResult.ofItemList(ImmutableList.copyOf(slice), params))
        }

        override fun onGetItem(
            session: MediaLibrarySession,
            browser: MediaSession.ControllerInfo,
            mediaId: String,
        ): ListenableFuture<LibraryResult<MediaItem>> {
            val item = Items.fromId(mediaId)
                ?: return Futures.immediateFuture(LibraryResult.ofError(LibraryResult.RESULT_ERROR_BAD_VALUE))
            return Futures.immediateFuture(LibraryResult.ofItem(item, null))
        }

        override fun onConnect(
            session: MediaSession,
            controller: MediaSession.ControllerInfo,
        ): MediaSession.ConnectionResult {
            val base = super.onConnect(session, controller)
            val cmds = base.availableSessionCommands.buildUpon().add(cmdFav).add(cmdShuffle).add(cmdRepeat).build()
            return MediaSession.ConnectionResult.accept(cmds, base.availablePlayerCommands)
        }

        override fun onPostConnect(session: MediaSession, controller: MediaSession.ControllerInfo) {
            session.setCustomLayout(controller, carButtons())
        }

        override fun onCustomCommand(
            session: MediaSession,
            controller: MediaSession.ControllerInfo,
            customCommand: androidx.media3.session.SessionCommand,
            args: Bundle,
        ): ListenableFuture<androidx.media3.session.SessionResult> {
            when (customCommand.customAction) {
                cmdFav.customAction -> currentKey()?.let {
                    com.basa.bashtonal.data.Stats.setFav(it, !com.basa.bashtonal.data.Stats.isFav(it))
                }
                cmdShuffle.customAction -> player.shuffleModeEnabled = !player.shuffleModeEnabled
                cmdRepeat.customAction -> player.repeatMode = when (player.repeatMode) {
                    Player.REPEAT_MODE_OFF -> Player.REPEAT_MODE_ALL
                    Player.REPEAT_MODE_ALL -> Player.REPEAT_MODE_ONE
                    else -> Player.REPEAT_MODE_OFF
                }
            }
            return Futures.immediateFuture(androidx.media3.session.SessionResult(androidx.media3.session.SessionResult.RESULT_SUCCESS))
        }

        // -------- pretraga glasom / tastaturom u autu --------

        private val searchCache = java.util.concurrent.ConcurrentHashMap<String, List<MediaItem>>()

        /** Biblioteka + YouTube (ako u biblioteci nema dovoljno). */
        private suspend fun searchAll(q: String): List<MediaItem> {
            val lib = searchLib(q)
            if (lib.size >= 8) return lib
            val yt = runCatching { Yt.searchSongs(q).first.take(15) }.getOrDefault(emptyList())
            Library.putTemp(yt)
            return lib + yt.filter { t -> lib.none { Items.trackKey(it.mediaId) == t.key } }.map { Items.radio(it) }
        }

        private fun searchLib(q: String): List<MediaItem> {
            val words = q.lowercase().split(" ").filter { it.isNotBlank() }
            return Library.allTracks().filter { t ->
                val s = "${t.title} ${t.artist} ${t.album}".lowercase()
                words.all { s.contains(it) }
            }.map { Items.track(it, "t|all|${it.key}") }
        }

        override fun onSearch(
            session: MediaLibrarySession,
            browser: MediaSession.ControllerInfo,
            query: String,
            params: LibraryParams?,
        ): ListenableFuture<LibraryResult<Void>> {
            scope.launch {
                val res = searchAll(query)
                searchCache[query] = res
                session.notifySearchResultChanged(browser, query, res.size, params)
            }
            return Futures.immediateFuture(LibraryResult.ofVoid())
        }

        override fun onGetSearchResult(
            session: MediaLibrarySession,
            browser: MediaSession.ControllerInfo,
            query: String,
            page: Int,
            pageSize: Int,
            params: LibraryParams?,
        ): ListenableFuture<LibraryResult<ImmutableList<MediaItem>>> =
            Futures.immediateFuture(LibraryResult.ofItemList(ImmutableList.copyOf(searchCache[query] ?: searchLib(query)), params))

        // -------- šta pustiti --------

        /** Android Auto / Bluetooth "play" nakon gašenja: nastavi zadnju pjesmu. */
        override fun onPlaybackResumption(
            mediaSession: MediaSession,
            controller: MediaSession.ControllerInfo,
        ): ListenableFuture<MediaSession.MediaItemsWithStartPosition> {
            val s = savedItems() ?: MediaSession.MediaItemsWithStartPosition(
                Library.allTracks().shuffled().take(100).map { Items.track(it) }, 0, 0L)
            return Futures.immediateFuture(s)
        }

        override fun onAddMediaItems(
            mediaSession: MediaSession,
            controller: MediaSession.ControllerInfo,
            mediaItems: MutableList<MediaItem>,
        ): ListenableFuture<MutableList<MediaItem>> {
            val out = mediaItems.mapNotNull { mi ->
                if (mi.localConfiguration != null) mi else Items.fromId(mi.mediaId)
            }.toMutableList()
            return Futures.immediateFuture(out)
        }

        override fun onSetMediaItems(
            mediaSession: MediaSession,
            controller: MediaSession.ControllerInfo,
            mediaItems: MutableList<MediaItem>,
            startIndex: Int,
            startPositionMs: Long,
        ): ListenableFuture<MediaSession.MediaItemsWithStartPosition> = scope.future {
            // Jedna stavka iz auta: proširi na cijelu playlistu
            if (mediaItems.size == 1) {
                val mi = mediaItems[0]
                val id = mi.mediaId
                val q = mi.requestMetadata.searchQuery
                when {
                    !q.isNullOrBlank() && mi.localConfiguration == null -> {
                        // "Hey Google, pusti … na Bash Tonal": prvo biblioteka, pa YouTube
                        // (pametni red: tražena pjesma, pa slične, umjesto 15 verzija iste)
                        val res = if (Settings.radio.value)
                            searchLib(q).ifEmpty { searchAll(q).take(1) }
                                .mapNotNull { mi -> Library.track(Items.trackKey(mi.mediaId))?.let { Items.radio(it) } }
                        else searchAll(q).mapNotNull { Items.fromId(Items.trackKey(it.mediaId)) }
                        if (res.isNotEmpty()) return@future MediaSession.MediaItemsWithStartPosition(res, 0, C.TIME_UNSET)
                    }
                    id.startsWith(Items.MIX) -> Library.track(id.removePrefix(Items.MIX))?.let {
                        return@future MediaSession.MediaItemsWithStartPosition(listOf(Items.radio(it)), 0, C.TIME_UNSET)
                    }
                    id.startsWith(Items.SHUFFLE) || id == Items.ALL -> {
                        val list = if (id == Items.ALL) Library.allTracks()
                        else tracksIn(id.removePrefix(Items.SHUFFLE).removePrefix(":").ifEmpty { Items.ALL }).shuffled()
                        return@future MediaSession.MediaItemsWithStartPosition(list.map { Items.track(it) }, 0, C.TIME_UNSET)
                    }
                    id.startsWith("sm:") -> return@future MediaSession.MediaItemsWithStartPosition(
                        com.basa.bashtonal.data.Stats.list(id).map { Items.track(it) }, 0, C.TIME_UNSET)
                    id.startsWith("pl:") -> {
                        val pl = Library.playlist(id.removePrefix("pl:"))
                        if (pl != null) return@future MediaSession.MediaItemsWithStartPosition(
                            Library.tracksOf(pl).map { Items.track(it) }, 0, C.TIME_UNSET)
                    }
                    id.startsWith("t|") -> {
                        val parts = id.split("|")
                        val plId = parts.getOrNull(1) ?: ""
                        val key = parts.last()
                        val list = if (plId == "all") Library.allTracks()
                        else if (plId.startsWith("sm:")) com.basa.bashtonal.data.Stats.list(plId)
                        else Library.playlist(plId)?.let { Library.tracksOf(it) } ?: emptyList()
                        val idx = list.indexOfFirst { it.key == key }
                        if (idx >= 0) return@future MediaSession.MediaItemsWithStartPosition(
                            list.map { Items.track(it) }, idx, startPositionMs)
                    }
                }
            }
            val resolved = mediaItems.mapNotNull { if (it.localConfiguration != null) it else Items.fromId(it.mediaId) }
            MediaSession.MediaItemsWithStartPosition(resolved, startIndex.coerceIn(0, maxOf(0, resolved.size - 1)), startPositionMs)
        }
    }
}
