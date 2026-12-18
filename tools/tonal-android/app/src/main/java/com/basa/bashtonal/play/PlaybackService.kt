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
import androidx.media3.datasource.ResolvingDataSource
import androidx.media3.datasource.okhttp.OkHttpDataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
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
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.guava.future
import kotlinx.coroutines.launch

class PlaybackService : MediaLibraryService() {

    private lateinit var player: ExoPlayer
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

        player = ExoPlayer.Builder(this)
            .setMediaSourceFactory(DefaultMediaSourceFactory(resolving))
            .setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(C.USAGE_MEDIA)
                    .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
                    .build(), true
            )
            .setHandleAudioBecomingNoisy(true)
            .setWakeMode(C.WAKE_MODE_NETWORK)
            .build()

        player.addListener(object : Player.Listener {
            private var retried = ""
            override fun onPlayerError(error: PlaybackException) {
                // Istekao link (403) ili mrežna greška: obnovi link jednom, inače preskoči pjesmu
                val item = player.currentMediaItem ?: return
                val key = Items.trackKey(item.mediaId)
                val t = Library.track(key)
                if (t != null) Yt.invalidate(Library.track(key)?.ytId ?: t.ytId)
                if (retried != key) {
                    retried = key
                    player.prepare()
                    player.play()
                } else if (player.hasNextMediaItem()) {
                    player.seekToNextMediaItem()
                    player.prepare()
                    player.play()
                }
            }

            override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) {
                prefetchNext()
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

        session = MediaLibrarySession.Builder(this, player, Callback())
            .setSessionActivity(open)
            .build()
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
        if (t.file.isNotEmpty() || t.isSoundCloud) return
        scope.launch(Dispatchers.IO) { runCatching { Yt.audioFor(t) } }
    }

    override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaLibrarySession? = session

    override fun onTaskRemoved(rootIntent: Intent?) {
        val p = session?.player
        if (p == null || !p.playWhenReady || p.mediaItemCount == 0) stopSelf()
    }

    override fun onDestroy() {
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

        private fun children(parentId: String): List<MediaItem> = when {
            parentId == Items.ROOT -> buildList {
                val all = Library.allTracks()
                add(Items.folder(Items.SHUFFLE, "Nasumično", "${all.size} pjesama", all.firstOrNull()?.thumb, true,
                    MediaMetadata.MEDIA_TYPE_PLAYLIST))
                add(Items.folder(Items.ALL, "Sve pjesme", "${all.size} pjesama", all.getOrNull(1)?.thumb, true,
                    MediaMetadata.MEDIA_TYPE_PLAYLIST))
                Library.playlists.value.forEach { pl ->
                    add(Items.folder("pl:${pl.id}", pl.name, "${pl.keys.size} pjesama", pl.cover, true,
                        MediaMetadata.MEDIA_TYPE_PLAYLIST))
                }
            }
            parentId == Items.ALL -> Library.allTracks().map { Items.track(it, "t|all|${it.key}") }
            parentId.startsWith("pl:") -> {
                val pl = Library.playlist(parentId.removePrefix("pl:"))
                pl?.let { p -> Library.tracksOf(p).map { Items.track(it, "t|${p.id}|${it.key}") } } ?: emptyList()
            }
            else -> emptyList()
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

        // -------- pretraga glasom / tastaturom u autu --------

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
            session.notifySearchResultChanged(browser, query, searchLib(query).size, params)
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
            Futures.immediateFuture(LibraryResult.ofItemList(ImmutableList.copyOf(searchLib(query)), params))

        // -------- šta pustiti --------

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
                        val res = searchLib(q).mapNotNull { Items.fromId(it.mediaId) }
                        if (res.isNotEmpty()) return@future MediaSession.MediaItemsWithStartPosition(res, 0, C.TIME_UNSET)
                    }
                    id == Items.SHUFFLE || id == Items.ALL -> {
                        val list = Library.allTracks().let { if (id == Items.SHUFFLE) it.shuffled() else it }
                        return@future MediaSession.MediaItemsWithStartPosition(list.map { Items.track(it) }, 0, C.TIME_UNSET)
                    }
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
