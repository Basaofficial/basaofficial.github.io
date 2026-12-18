package com.basa.bashtonal.play

import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/** Tajmer za spavanje: muzika se tiho utiša i stane nakon X minuta ili na kraju pjesme. */
object SleepTimer {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private var job: Job? = null

    /** Kad tajmer ističe (ms), null = isključen. */
    var endsAt by mutableStateOf<Long?>(null)
        private set
    var endOfTrack by mutableStateOf(false)
        private set

    val active get() = endsAt != null || endOfTrack

    fun start(ctx: Context, minutes: Int) {
        cancel()
        val app = ctx.applicationContext
        endsAt = System.currentTimeMillis() + minutes * 60_000L
        job = scope.launch {
            delay(minutes * 60_000L - 8_000L)
            fadeAndPause(app)
        }
    }

    fun atEndOfTrack() {
        cancel()
        endOfTrack = true
    }

    fun cancel() {
        job?.cancel(); job = null
        endsAt = null; endOfTrack = false
    }

    /** Zove PlayerHub kad pjesma sama pređe na sljedeću. */
    internal fun onTrackEnded() {
        if (!endOfTrack) return
        PlayerHub.controller?.let { it.pause(); it.seekTo(0) }
        cancel()
    }

    private suspend fun fadeAndPause(ctx: Context) {
        if (PlayerHub.controller == null) PlayerHub.connect(ctx)
        var waited = 0
        while (PlayerHub.controller == null && waited < 5000) { delay(100); waited += 100 }
        val c = PlayerHub.controller ?: return cancel()
        // 8 s polagano stišavanje, pa pauza i vraćanje jačine
        val start = c.volume
        for (i in 1..40) { c.volume = start * (1f - i / 40f); delay(200) }
        c.pause()
        c.volume = start
        cancel()
    }

    fun remainingLabel(): String {
        if (endOfTrack) return "kraj pjesme"
        val e = endsAt ?: return ""
        val min = ((e - System.currentTimeMillis()) / 60_000L).coerceAtLeast(0) + 1
        return "$min min"
    }
}
