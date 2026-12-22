@file:OptIn(androidx.media3.common.util.UnstableApi::class)

package com.basa.bashtonal.play

import android.content.Context
import androidx.media3.common.C
import androidx.media3.common.audio.AudioProcessor
import androidx.media3.common.audio.BaseAudioProcessor
import androidx.media3.exoplayer.DefaultRenderersFactory
import androidx.media3.exoplayer.audio.AudioSink
import androidx.media3.exoplayer.audio.DefaultAudioSink
import com.basa.bashtonal.data.Settings
import java.nio.ByteBuffer
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt

object Eq {
    val freqs = doubleArrayOf(60.0, 230.0, 910.0, 3600.0, 14000.0)
    val labels = listOf("60 Hz", "230 Hz", "910 Hz", "3,6 kHz", "14 kHz")

    /** Iste postavke kao na Windowsu. */
    val presets = linkedMapOf(
        "ravno" to ("Ravno" to listOf(0, 0, 0, 0, 0)), "auto" to ("Auto" to listOf(5, 2, -1, 2, 4)),
        "slus" to ("Slušalice" to listOf(3, 1, 0, 1, 3)), "zvuc" to ("Zvučnik" to listOf(-3, 3, 2, 3, 1)),
        "bas" to ("Jači bas" to listOf(7, 4, 0, 0, 0)), "glas" to ("Glas" to listOf(-4, -1, 3, 4, 1)),
        "tiho" to ("Noću" to listOf(-6, -3, 1, 1, -2)),
    )

    /** Koeficijenti filtera (RBJ): b0, b1, b2, a1, a2 za svaki opseg. */
    fun coefs(gains: List<Int>, sr: Int): Array<DoubleArray> = Array(5) { i ->
        val a = 10.0.pow(gains[i] / 40.0)
        val w = 2 * PI * minOf(freqs[i], sr * 0.45) / sr
        val c = cos(w)
        if (i == 0 || i == 4) {
            val k = 2 * sqrt(a) * sin(w) / sqrt(2.0)
            val s = if (i == 0) 1 else -1       // donja ili gornja polica
            val a0 = (a + 1) + s * (a - 1) * c + k
            doubleArrayOf(
                a * ((a + 1) - s * (a - 1) * c + k) / a0, s * 2 * a * ((a - 1) - s * (a + 1) * c) / a0,
                a * ((a + 1) - s * (a - 1) * c - k) / a0, -s * 2 * ((a - 1) + s * (a + 1) * c) / a0,
                ((a + 1) + s * (a - 1) * c - k) / a0,
            )
        } else {
            val al = sin(w) / (2 * 0.9)
            val a0 = 1 + al / a
            doubleArrayOf((1 + al * a) / a0, -2 * c / a0, (1 - al * a) / a0, -2 * c / a0, (1 - al / a) / a0)
        }
    }
}

/** Ekvilajzer u samom plejeru: radi isto na svakom telefonu, u autu i preko Bluetootha. */
class EqProcessor : BaseAudioProcessor() {
    private var used: Any? = null
    private var co: Array<DoubleArray>? = null
    private var pre = 1.0
    private var st = Array(0) { DoubleArray(0) }

    override fun onConfigure(f: AudioProcessor.AudioFormat): AudioProcessor.AudioFormat {
        if (f.encoding != C.ENCODING_PCM_16BIT) throw AudioProcessor.UnhandledAudioFormatException(f)
        return f
    }

    override fun onFlush() {
        st = Array(inputAudioFormat.channelCount.coerceAtLeast(0)) { DoubleArray(10) }
        used = null
    }

    override fun queueInput(input: ByteBuffer) {
        val n = input.remaining()
        if (n == 0) return
        val out = replaceOutputBuffer(n)
        val cfg = Settings.eq.value
        if (cfg !== used) {
            used = cfg
            co = if (cfg.on && cfg.bands.any { it != 0 }) Eq.coefs(cfg.bands, inputAudioFormat.sampleRate) else null
            pre = 10.0.pow(-maxOf(0, cfg.bands.max()) / 20.0)      // da pojačan bas ne krči
        }
        val k = co
        if (k == null) {
            out.put(input)
        } else {
            val ch = inputAudioFormat.channelCount
            var c = 0
            while (input.remaining() >= 2) {
                var x = input.short * pre
                val s = st[c]
                for (b in 0 until 5) {
                    val q = k[b]
                    val y = q[0] * x + s[b * 2]
                    s[b * 2] = q[1] * x - q[3] * y + s[b * 2 + 1]
                    s[b * 2 + 1] = q[2] * x - q[4] * y
                    x = y
                }
                out.putShort(x.coerceIn(-32768.0, 32767.0).toInt().toShort())
                if (++c == ch) c = 0
            }
        }
        out.flip()
    }
}

class EqRenderers(ctx: Context) : DefaultRenderersFactory(ctx) {
    override fun buildAudioSink(context: Context, enableFloatOutput: Boolean, enableAudioTrackPlaybackParams: Boolean): AudioSink =
        DefaultAudioSink.Builder(context)
            .setEnableFloatOutput(false)
            .setEnableAudioTrackPlaybackParams(enableAudioTrackPlaybackParams)
            .setAudioProcessors(arrayOf<AudioProcessor>(EqProcessor()))
            .build()
}
