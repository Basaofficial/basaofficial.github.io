@file:OptIn(androidx.media3.common.util.UnstableApi::class)

package com.basa.bashtonal.play

import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import com.basa.bashtonal.data.Settings
import com.basa.bashtonal.data.Stats
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

/**
 * Pretapanje: zadnje sekunde stare pjesme odsvira pomoćni plejer dok se stišava, a glavni
 * (onaj koji vide auto i zaključan ekran) već pusti sljedeću i pojačava je.
 */
class Crossfade(
    private val main: ExoPlayer,
    private val scope: CoroutineScope,
    private val makeTail: () -> ExoPlayer,
    private val volumeFor: (String?) -> Float,
) {
    /** Množi se s glasnoćom glavnog plejera. */
    var gain = 1f
        private set
    private var tail: ExoPlayer? = null
    private var tailItem: MediaItem? = null
    private var fade: Job? = null
    private var ours = false
    private var heard = 0L
    private var counted = false

    fun start() {
        main.addListener(object : Player.Listener {
            override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) {
                heard = 0; counted = false
                if (!ours) stop()
            }
            override fun onPositionDiscontinuity(o: Player.PositionInfo, n: Player.PositionInfo, reason: Int) {
                if (!ours && reason == Player.DISCONTINUITY_REASON_SEEK) stop()
            }
            override fun onPlayWhenReadyChanged(playWhenReady: Boolean, reason: Int) { if (!playWhenReady) stop() }
        })
        scope.launch {
            while (true) {
                delay(step())
            }
        }
    }

    private fun apply() { main.volume = volumeFor(main.currentMediaItem?.mediaId?.let(Items::trackKey)) * gain }

    /** Jedan korak praćenja; vraća kad treba ponovo pogledati. */
    private suspend fun step(): Long {
        val dur = main.duration
        if (!main.isPlaying || dur == C.TIME_UNSET || dur <= 0) return 400
        val item = main.currentMediaItem ?: return 400
        heard += 200
        if (!counted && heard >= minOf(30_000L, dur / 2)) { counted = true; Stats.played(Items.trackKey(item.mediaId)) }

        val cf = minOf(Settings.crossfade.value * 1000L, dur / 4)
        if (fade?.isActive == true) return 200
        if (cf < 500 || SleepTimer.endOfTrack || main.repeatMode == Player.REPEAT_MODE_ONE || !main.hasNextMediaItem()) {
            if (tail != null) stop()
            return 200
        }
        val left = dur - main.currentPosition
        if (left < cf + 7000 && left > cf + 300 && tailItem != item) prepare(item, dur - cf)
        val t = tail ?: return 200
        if (tailItem != item || left > cf + 220) return 200
        if (left > cf) delay(left - cf)
        if (main.currentMediaItem != item || !main.isPlaying) return 200
        if (t.playbackState == Player.STATE_READY) go(t, item, minOf(cf, dur - main.currentPosition))
        return 200
    }

    private fun prepare(item: MediaItem, at: Long) {
        stop()
        tail = makeTail().apply { setMediaItem(item, at); playWhenReady = false; prepare() }
        tailItem = item
    }

    private suspend fun go(t: ExoPlayer, item: MediaItem, ms: Long) {
        if (ms < 400) return
        val v0 = volumeFor(Items.trackKey(item.mediaId))
        t.volume = v0
        t.play()
        var w = 0
        while (!t.isPlaying && w < 300) { delay(20); w += 20 }
        if (!t.isPlaying || main.currentMediaItem != item || !main.isPlaying) { stop(); return }
        gain = 0f
        ours = true
        main.volume = 0f
        main.seekToNextMediaItem()
        ours = false
        fade = scope.launch {
            val steps = (ms / 40).toInt().coerceAtLeast(1)
            for (i in 1..steps) {
                val x = i.toDouble() / steps * PI / 2
                gain = sin(x).toFloat()
                t.volume = v0 * cos(x).toFloat()
                apply()
                delay(40)
            }
            fade = null
            stop()
        }
    }

    fun stop() {
        fade?.cancel(); fade = null
        tail?.release(); tail = null; tailItem = null
        if (gain != 1f) { gain = 1f; apply() }
    }
}
