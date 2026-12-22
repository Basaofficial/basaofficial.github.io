package com.basa.bashtonal.play

import android.content.ComponentName
import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.basa.bashtonal.data.Library
import com.basa.bashtonal.data.Track
import com.google.common.util.concurrent.MoreExecutors

/** Veza UI-a s plejerom u servisu (isti plejer koji vidi i Android Auto). */
object PlayerHub {
    var controller: MediaController? = null
        private set

    var current by mutableStateOf<MediaItem?>(null)
    var isPlaying by mutableStateOf(false)
    var buffering by mutableStateOf(false)
    var shuffle by mutableStateOf(false)
    var repeat by mutableStateOf(Player.REPEAT_MODE_OFF)
    var duration by mutableLongStateOf(0L)
    var queue by mutableStateOf<List<MediaItem>>(emptyList())
    var index by mutableStateOf(0)
    var error by mutableStateOf<String?>(null)

    val currentKey: String? get() = current?.mediaId?.let(Items::trackKey)

    private var app: Context? = null
    private var owner: Any? = null
    private var connecting = false
    /** Klik koji je stigao prije nego što se plejer povezao: izvrši se čim se poveže. */
    private var pending: ((MediaController) -> Unit)? = null

    fun connect(ctx: Context, by: Any? = null) {
        app = ctx.applicationContext
        if (by != null) owner = by
        controller?.let { if (it.isConnected) return; it.release(); controller = null }
        if (connecting) return
        connecting = true
        val token = SessionToken(ctx, ComponentName(ctx, PlaybackService::class.java))
        val f = MediaController.Builder(ctx, token).buildAsync()
        f.addListener({
            connecting = false
            val c = runCatching { f.get() }.getOrNull()
            if (c == null) {
                if (pending != null) { pending = null; buffering = false; error = "Plejer se nije pokrenuo. Pokušaj ponovo." }
                return@addListener
            }
            controller = c
            c.addListener(object : Player.Listener {
                override fun onEvents(player: Player, events: Player.Events) =
                    sync(queueChanged = events.contains(Player.EVENT_TIMELINE_CHANGED))
                override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) {
                    if (reason == Player.MEDIA_ITEM_TRANSITION_REASON_AUTO) SleepTimer.onTrackEnded()
                }
                override fun onPlayerError(e: androidx.media3.common.PlaybackException) {
                    error = "Ne mogu pustiti: ${e.cause?.message ?: e.errorCodeName}"
                }
            })
            sync(queueChanged = true)
            pending?.let { pending = null; it(c) }
        }, MoreExecutors.directExecutor())
    }

    private fun ready(block: (MediaController) -> Unit) {
        val c = controller
        if (c != null && c.isConnected) { block(c); return }
        pending = block
        app?.let { connect(it) }
    }

    /** Stari ekran se zna ugasiti tek kad je novi već otvoren, pa smije prekinuti samo svoju vezu. */
    fun release(by: Any) {
        if (owner !== by) return
        owner = null
        controller?.release()
        controller = null
    }

    /** Red pjesama se gradi samo kad se stvarno promijeni (ne pri svakom događaju plejera). */
    private fun sync(queueChanged: Boolean) {
        val c = controller ?: return
        current = c.currentMediaItem
        isPlaying = c.isPlaying
        if (isPlaying) error = null
        buffering = c.playbackState == Player.STATE_BUFFERING
        shuffle = c.shuffleModeEnabled
        repeat = c.repeatMode
        duration = c.duration.coerceAtLeast(0L)
        index = c.currentMediaItemIndex
        if (queueChanged || queue.size != c.mediaItemCount) queue = List(c.mediaItemCount) { c.getMediaItemAt(it) }
    }

    fun position(): Long = controller?.currentPosition ?: 0L

    fun play(list: List<Track>, start: Int = 0, shuffled: Boolean = false) {
        if (list.isEmpty()) return
        Library.putTemp(list)
        error = null
        val startIdx = if (shuffled && start == 0) (list.indices).random() else start
        val c = controller
        // ista pjesma se već učitava: još jedan dodir ne smije krenuti ispočetka
        if (!shuffled && c != null && c.isConnected && c.playWhenReady && c.playbackState == Player.STATE_BUFFERING &&
            currentKey == list.getOrNull(startIdx)?.key) return
        buffering = true
        ready { begin(it, list, startIdx, shuffled) }
    }

    /** Klik u pretrazi: pusti baš tu pjesmu, a servis iza nje dodaje slične i srodne. */
    fun playSearch(list: List<Track>, i: Int) {
        val t = list.getOrNull(i) ?: return
        if (!com.basa.bashtonal.data.Settings.radio.value) { play(list, i); return }
        Library.putTemp(listOf(t))
        error = null
        val c = controller
        if (c != null && c.isConnected && c.playWhenReady && c.playbackState == Player.STATE_BUFFERING && currentKey == t.key) return
        buffering = true
        ready { begin(it, listOf(Items.radio(t)), 0) }
    }

    private fun begin(c: MediaController, list: List<Track>, startIdx: Int, shuffled: Boolean) {
        c.shuffleModeEnabled = shuffled
        begin(c, list.map { Items.track(it) }, startIdx)
    }

    private fun begin(c: MediaController, items: List<MediaItem>, startIdx: Int) {
        c.setMediaItems(items, startIdx, 0L)
        c.prepare()
        c.play()
    }

    fun playNext(t: Track) {
        val c = controller ?: return
        Library.putTemp(listOf(t))
        if (c.mediaItemCount == 0) { play(listOf(t)); return }
        c.addMediaItem(c.currentMediaItemIndex + 1, Items.track(t))
    }

    fun toggle() { ready { if (it.isPlaying) it.pause() else { if (it.playbackState == Player.STATE_IDLE) it.prepare(); if (it.playbackState == Player.STATE_ENDED) it.seekToDefaultPosition(0); it.play() } } }
    fun next() { controller?.seekToNextMediaItem() }
    fun prev() { controller?.let { if (it.currentPosition > 4000) it.seekTo(0) else it.seekToPreviousMediaItem() } }
    fun seek(ms: Long) { controller?.seekTo(ms) }
    fun jump(i: Int) { controller?.let { it.seekTo(i, 0); it.play() } }
    fun toggleShuffle() { controller?.let { it.shuffleModeEnabled = !it.shuffleModeEnabled } }
    fun cycleRepeat() {
        controller?.let {
            it.repeatMode = when (it.repeatMode) {
                Player.REPEAT_MODE_OFF -> Player.REPEAT_MODE_ALL
                Player.REPEAT_MODE_ALL -> Player.REPEAT_MODE_ONE
                else -> Player.REPEAT_MODE_OFF
            }
        }
    }
}
