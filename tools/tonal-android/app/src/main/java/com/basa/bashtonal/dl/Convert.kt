package com.basa.bashtonal.dl

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.media.AudioFormat
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import java.io.BufferedOutputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.io.OutputStream
import java.io.RandomAccessFile
import java.nio.ByteBuffer
import java.nio.ByteOrder

/** LAME MP3 enkoder (C kod u app/src/main/cpp). */
object Lame {
    init { System.loadLibrary("tonallame") }

    @JvmStatic external fun init(sampleRate: Int, channels: Int, kbps: Int, quality: Int): Long
    @JvmStatic external fun encode(handle: Long, pcm: ShortArray, samplesPerChannel: Int, channels: Int, out: ByteArray): Int
    @JvmStatic external fun flush(handle: Long, out: ByteArray): Int
    /** LAME/Info zaglavlje (trajanje, encoder delay) – za reprodukciju bez pauze između pjesama. */
    @JvmStatic external fun lametag(handle: Long, out: ByteArray): Int
    @JvmStatic external fun close(handle: Long)
}

data class Tags(val title: String, val artist: String, val album: String, val cover: ByteArray?)

/** Rezultat pretvaranja / analize: frekvencija, kanali, broj uzoraka, glasnoća (LUFS). */
data class ConvResult(val sr: Int, val ch: Int, val frames: Long, val lufs: Float)

/**
 * Glasnoća po standardu EBU R128 / ITU-R BS.1770 (K-filter, blokovi od 400 ms, gating).
 * Provjereno: daje isto kao ffmpeg ebur128 (na 0.1 LU).
 */
class Loudness(sr: Int, private val ch: Int) {
    private val f1: DoubleArray
    private val f2: DoubleArray
    private val st = Array(ch) { DoubleArray(8) }
    private val sub = maxOf(1, sr / 10)
    private var n = 0
    private val acc = DoubleArray(ch)
    private val subs = ArrayList<Double>()

    init {
        // 1) visoka polica +4 dB na 1500 Hz
        var A = Math.pow(10.0, 4.0 / 40); var w0 = 2 * Math.PI * 1500.0 / sr
        var al = Math.sin(w0) / (2 / Math.sqrt(2.0)); var c = Math.cos(w0); val sA = Math.sqrt(A)
        var a0 = (A + 1) - (A - 1) * c + 2 * sA * al
        f1 = doubleArrayOf(
            A * ((A + 1) + (A - 1) * c + 2 * sA * al) / a0, -2 * A * ((A - 1) + (A + 1) * c) / a0,
            A * ((A + 1) + (A - 1) * c - 2 * sA * al) / a0, 2 * ((A - 1) - (A + 1) * c) / a0,
            ((A + 1) - (A - 1) * c - 2 * sA * al) / a0,
        )
        // 2) visokopropusni na 38 Hz
        w0 = 2 * Math.PI * 38.0 / sr; al = Math.sin(w0) / (2 * 0.5); c = Math.cos(w0); a0 = 1 + al
        f2 = doubleArrayOf((1 + c) / 2 / a0, -(1 + c) / a0, (1 + c) / 2 / a0, -2 * c / a0, (1 - al) / a0)
    }

    fun add(pcm: ShortArray, count: Int) {
        val frames = count / ch
        for (f in 0 until frames) {
            for (k in 0 until ch) {
                val x = pcm[f * ch + k] / 32768.0
                val s = st[k]
                val y1 = f1[0] * x + f1[1] * s[0] + f1[2] * s[1] - f1[3] * s[2] - f1[4] * s[3]
                s[1] = s[0]; s[0] = x; s[3] = s[2]; s[2] = y1
                val y2 = f2[0] * y1 + f2[1] * s[4] + f2[2] * s[5] - f2[3] * s[6] - f2[4] * s[7]
                s[5] = s[4]; s[4] = y1; s[7] = s[6]; s[6] = y2
                acc[k] += y2 * y2
            }
            if (++n == sub) {
                var sum = 0.0
                for (k in 0 until ch) { sum += acc[k] / sub; acc[k] = 0.0 }
                subs += sum; n = 0
            }
        }
    }

    /** Integrisana glasnoća u LUFS, ili 0 ako je pjesma prekratka. */
    fun lufs(): Float {
        if (subs.size < 4) return 0f
        val blocks = DoubleArray(subs.size - 3) { i -> (subs[i] + subs[i + 1] + subs[i + 2] + subs[i + 3]) / 4 }
        fun l(x: Double) = -0.691 + 10 * Math.log10(x + 1e-20)
        val abs = blocks.filter { l(it) > -70 }
        if (abs.isEmpty()) return 0f
        val rel = l(abs.average()) - 10
        val g = abs.filter { l(it) > rel }
        return if (g.isEmpty()) 0f else l(g.average()).toFloat()
    }
}

/** Zajedničko za MP3 / WAV / FLAC izlaz. */
private interface PcmSink {
    fun write(pcm: ShortArray, count: Int)
    fun finish()
}

object Convert {

    val formats = setOf("mp3", "flac", "wav")

    fun mime(fmt: String) = when (fmt) {
        "mp3" -> "audio/mpeg"
        "flac" -> "audio/flac"
        "wav" -> "audio/x-wav"
        else -> "audio/mpeg"
    }

    /** Omot s YouTubea je 16:9, za muziku se isječe kvadrat u sredini. */
    fun squareCover(bytes: ByteArray?): ByteArray? {
        if (bytes == null || bytes.isEmpty()) return null
        return runCatching {
            val b = BitmapFactory.decodeByteArray(bytes, 0, bytes.size) ?: return null
            val s = minOf(b.width, b.height)
            val sq = Bitmap.createBitmap(b, (b.width - s) / 2, (b.height - s) / 2, s, s)
            val out = if (s > 600) Bitmap.createScaledBitmap(sq, 600, 600, true) else sq
            ByteArrayOutputStream().also { out.compress(Bitmap.CompressFormat.JPEG, 90, it) }.toByteArray()
        }.getOrNull()
    }

    /**
     * Dekodira [src] (m4a/webm) u PCM i upisuje u [dst] kao mp3, flac ili wav.
     * [progress] dobija 0..1.
     */
    /** Samo izmjeri glasnoću skinutog fajla (bez pretvaranja). */
    fun analyze(src: File): ConvResult = convert(src, src, "", Tags("", "", "", null)) {}

    /** Izmjeri glasnoću direktno iz content:// fajla, bez kopiranja. */
    fun analyze(ctx: android.content.Context, uri: android.net.Uri): ConvResult =
        ctx.contentResolver.openFileDescriptor(uri, "r")!!.use { pfd ->
            convert(File(""), File(""), "", Tags("", "", "", null), pfd.fileDescriptor) {}
        }

    /**
     * Dekodira [src] i upisuje u [dst] kao mp3/flac/wav ([fmt] = "" samo mjeri glasnoću).
     */
    fun convert(
        src: File, dst: File, fmt: String, tags: Tags,
        srcFd: java.io.FileDescriptor? = null, progress: (Float) -> Unit,
    ): ConvResult {
        val ex = MediaExtractor()
        var codec: MediaCodec? = null
        var sink: PcmSink? = null
        try {
            if (srcFd != null) ex.setDataSource(srcFd) else ex.setDataSource(src.path)
            val ti = (0 until ex.trackCount).firstOrNull {
                ex.getTrackFormat(it).getString(MediaFormat.KEY_MIME)?.startsWith("audio/") == true
            } ?: throw IOException("Nema audio zapisa u fajlu")
            ex.selectTrack(ti)
            val inFmt = ex.getTrackFormat(ti)
            val mime = inFmt.getString(MediaFormat.KEY_MIME)!!
            val durUs = if (inFmt.containsKey(MediaFormat.KEY_DURATION)) inFmt.getLong(MediaFormat.KEY_DURATION) else 0L
            inFmt.setInteger(MediaFormat.KEY_PCM_ENCODING, AudioFormat.ENCODING_PCM_16BIT)

            val c = MediaCodec.createDecoderByType(mime)
            codec = c
            c.configure(inFmt, null, null, 0)
            c.start()

            var sr = inFmt.getInteger(MediaFormat.KEY_SAMPLE_RATE)
            var ch = inFmt.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
            var enc = AudioFormat.ENCODING_PCM_16BIT
            val info = MediaCodec.BufferInfo()
            var inDone = false
            var outDone = false
            var pcm = ShortArray(0)
            var lastP = 0f
            var frameCount = 0L
            var meter: Loudness? = null

            while (!outDone) {
                if (Thread.currentThread().isInterrupted) throw InterruptedException()
                if (!inDone) {
                    val i = c.dequeueInputBuffer(10_000)
                    if (i >= 0) {
                        val buf = c.getInputBuffer(i)!!
                        val n = ex.readSampleData(buf, 0)
                        if (n < 0) {
                            c.queueInputBuffer(i, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
                            inDone = true
                        } else {
                            c.queueInputBuffer(i, 0, n, ex.sampleTime, 0)
                            ex.advance()
                        }
                    }
                }
                val o = c.dequeueOutputBuffer(info, 10_000)
                if (o == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                    val of = c.outputFormat
                    sr = of.getInteger(MediaFormat.KEY_SAMPLE_RATE)
                    ch = of.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
                    enc = if (of.containsKey(MediaFormat.KEY_PCM_ENCODING)) of.getInteger(MediaFormat.KEY_PCM_ENCODING)
                    else AudioFormat.ENCODING_PCM_16BIT
                } else if (o >= 0) {
                    val outCh = minOf(ch, 2)
                    if (meter == null && info.size > 0) meter = Loudness(sr, outCh)
                    if (sink == null && info.size > 0 && fmt.isNotEmpty()) {
                        sink = when (fmt) {
                            "mp3" -> Mp3Sink(dst, sr, outCh, tags)
                            "wav" -> WavSink(dst, sr, outCh, tags)
                            "flac" -> FlacSink(dst, sr, outCh, tags)
                            else -> throw IOException("Nepoznat format $fmt")
                        }
                    }
                    if (info.size > 0) {
                        val ob = c.getOutputBuffer(o)!!
                        ob.position(info.offset)
                        ob.limit(info.offset + info.size)
                        ob.order(ByteOrder.LITTLE_ENDIAN)
                        val frames: Int
                        if (enc == AudioFormat.ENCODING_PCM_FLOAT) {
                            val fb = ob.asFloatBuffer()
                            frames = fb.remaining() / ch
                            if (pcm.size < frames * outCh) pcm = ShortArray(frames * outCh)
                            for (f in 0 until frames) for (k in 0 until outCh) {
                                val v = fb.get(f * ch + k).coerceIn(-1f, 1f)
                                pcm[f * outCh + k] = (v * 32767f).toInt().toShort()
                            }
                        } else {
                            val sb = ob.asShortBuffer()
                            frames = sb.remaining() / ch
                            if (pcm.size < frames * outCh) pcm = ShortArray(frames * outCh)
                            if (ch == outCh) sb.get(pcm, 0, frames * ch)
                            else for (f in 0 until frames) for (k in 0 until outCh) pcm[f * outCh + k] = sb.get(f * ch + k)
                        }
                        sink?.write(pcm, frames * outCh)
                        meter?.add(pcm, frames * outCh)
                        frameCount += frames
                        if (durUs > 0) {
                            val p = (info.presentationTimeUs.toFloat() / durUs).coerceIn(0f, 1f)
                            if (p - lastP > 0.02f) { lastP = p; progress(p) }
                        }
                    }
                    c.releaseOutputBuffer(o, false)
                    if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) outDone = true
                }
            }
            if (fmt.isNotEmpty()) sink?.finish() ?: throw IOException("Dekoder nije dao zvuk")
            sink = null
            progress(1f)
            return ConvResult(sr, minOf(ch, 2), frameCount, meter?.lufs() ?: 0f)
        } finally {
            runCatching { codec?.stop() }
            runCatching { codec?.release() }
            runCatching { ex.release() }
        }
    }
}

// ---------------- MP3 (LAME 320 kbps + ID3v2.3 s omotom) ----------------

private class Mp3Sink(private val file: File, sr: Int, private val ch: Int, tags: Tags) : PcmSink {
    private val os = BufferedOutputStream(FileOutputStream(file), 256 * 1024)
    private val h = Lame.init(sr, ch, 320, 3)
    private var buf = ByteArray(16 * 1024)
    private var tagOffset = 0L

    init {
        if (h == 0L) throw IOException("MP3 enkoder se nije pokrenuo")
        val id3 = id3(tags)
        os.write(id3)
        tagOffset = id3.size.toLong()
    }

    override fun write(pcm: ShortArray, count: Int) {
        val spc = count / ch
        val need = (spc * 1.25 + 7200).toInt()
        if (buf.size < need) buf = ByteArray(need)
        val n = Lame.encode(h, pcm, spc, ch, buf)
        if (n < 0) throw IOException("MP3 greška $n")
        os.write(buf, 0, n)
    }

    override fun finish() {
        if (buf.size < 7200) buf = ByteArray(7200)
        val n = Lame.flush(h, buf)
        if (n > 0) os.write(buf, 0, n)
        // LAME zaglavlje na mjesto prvog (praznog) okvira: plejer zna tačan početak i kraj = bez pauze
        val tag = ByteArray(2880)
        val tn = Lame.lametag(h, tag)
        Lame.close(h)
        os.close()
        if (tn in 1..tag.size) RandomAccessFile(file, "rw").use { it.seek(tagOffset); it.write(tag, 0, tn) }
    }

    private fun id3(t: Tags): ByteArray {
        val frames = ByteArrayOutputStream()
        fun frame(id: String, body: ByteArray) {
            frames.write(id.toByteArray(Charsets.ISO_8859_1))
            frames.write(ByteBuffer.allocate(4).putInt(body.size).array())
            frames.write(byteArrayOf(0, 0))
            frames.write(body)
        }
        fun text(id: String, v: String) {
            if (v.isBlank()) return
            frame(id, byteArrayOf(1) + v.toByteArray(Charsets.UTF_16)) // UTF-16 s BOM
        }
        text("TIT2", t.title)
        text("TPE1", t.artist)
        text("TALB", t.album)
        text("TSSE", "Bash Tonal")
        t.cover?.let { img ->
            val head = byteArrayOf(0) + "image/jpeg".toByteArray(Charsets.ISO_8859_1) + byteArrayOf(0, 3, 0)
            frame("APIC", head + img)
        }
        val body = frames.toByteArray()
        val s = body.size
        val size = byteArrayOf(((s shr 21) and 0x7F).toByte(), ((s shr 14) and 0x7F).toByte(), ((s shr 7) and 0x7F).toByte(), (s and 0x7F).toByte())
        return "ID3".toByteArray() + byteArrayOf(3, 0, 0) + size + body
    }
}

// ---------------- WAV (PCM 16-bit + LIST/INFO oznake) ----------------

private class WavSink(private val file: File, private val sr: Int, private val ch: Int, private val tags: Tags) : PcmSink {
    private val os = BufferedOutputStream(FileOutputStream(file), 256 * 1024)
    private var dataBytes = 0L
    private var bb = ByteArray(0)

    init { os.write(ByteArray(44)) }

    override fun write(pcm: ShortArray, count: Int) {
        if (bb.size < count * 2) bb = ByteArray(count * 2)
        for (i in 0 until count) {
            val v = pcm[i].toInt()
            bb[2 * i] = (v and 0xFF).toByte()
            bb[2 * i + 1] = ((v shr 8) and 0xFF).toByte()
        }
        os.write(bb, 0, count * 2)
        dataBytes += count * 2
    }

    override fun finish() {
        if (dataBytes % 2 == 1L) os.write(0)
        // LIST/INFO: naziv, izvođač, album
        val info = ByteArrayOutputStream()
        fun sub(id: String, v: String) {
            if (v.isBlank()) return
            val b = v.toByteArray(Charsets.UTF_8) + 0.toByte()
            info.write(id.toByteArray()); info.write(le32(b.size)); info.write(b)
            if (b.size % 2 == 1) info.write(0)
        }
        sub("INAM", tags.title); sub("IART", tags.artist); sub("IPRD", tags.album); sub("ISFT", "Bash Tonal")
        val list = info.toByteArray()
        if (list.isNotEmpty()) {
            os.write("LIST".toByteArray()); os.write(le32(list.size + 4)); os.write("INFO".toByteArray()); os.write(list)
        }
        os.close()
        RandomAccessFile(file, "rw").use { raf ->
            val total = raf.length()
            val h = ByteBuffer.allocate(44).order(ByteOrder.LITTLE_ENDIAN)
            h.put("RIFF".toByteArray()).putInt((total - 8).toInt()).put("WAVE".toByteArray())
            h.put("fmt ".toByteArray()).putInt(16).putShort(1).putShort(ch.toShort()).putInt(sr)
                .putInt(sr * ch * 2).putShort((ch * 2).toShort()).putShort(16)
            h.put("data".toByteArray()).putInt(dataBytes.toInt())
            raf.seek(0)
            raf.write(h.array())
        }
    }

    private fun le32(v: Int) = ByteBuffer.allocate(4).order(ByteOrder.LITTLE_ENDIAN).putInt(v).array()
}

// ---------------- FLAC (Android enkoder + Vorbis oznake i omot) ----------------

private class FlacSink(private val file: File, private val sr: Int, private val ch: Int, private val tags: Tags) : PcmSink {
    private val framesFile = File(file.path + ".frames")
    private val frames = BufferedOutputStream(FileOutputStream(framesFile), 256 * 1024)
    private val codec: MediaCodec
    private var csd: ByteArray? = null
    private var samples = 0L
    private val info = MediaCodec.BufferInfo()

    init {
        val f = MediaFormat.createAudioFormat(MediaFormat.MIMETYPE_AUDIO_FLAC, sr, ch)
        f.setInteger(MediaFormat.KEY_FLAC_COMPRESSION_LEVEL, 5)
        f.setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, 64 * 1024)
        codec = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_AUDIO_FLAC)
        codec.configure(f, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
        codec.start()
    }

    override fun write(pcm: ShortArray, count: Int) {
        var off = 0
        while (off < count) {
            val i = codec.dequeueInputBuffer(10_000)
            if (i >= 0) {
                val buf = codec.getInputBuffer(i)!!
                buf.clear()
                buf.order(ByteOrder.LITTLE_ENDIAN)
                val cap = (buf.capacity() / 2 / ch) * ch
                val n = minOf(cap, count - off)
                buf.asShortBuffer().put(pcm, off, n)
                val ptsUs = samples * 1_000_000L / sr
                codec.queueInputBuffer(i, 0, n * 2, ptsUs, 0)
                samples += n / ch
                off += n
            }
            drain(false)
        }
    }

    private fun drain(untilEos: Boolean) {
        while (true) {
            val o = codec.dequeueOutputBuffer(info, if (untilEos) 10_000 else 0)
            if (o == MediaCodec.INFO_TRY_AGAIN_LATER) { if (untilEos) continue else return }
            if (o < 0) continue
            val ob = codec.getOutputBuffer(o)!!
            val b = ByteArray(info.size)
            ob.position(info.offset); ob.get(b)
            if (info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG != 0) {
                if (csd == null) csd = b
            } else if (b.isNotEmpty()) frames.write(b)
            codec.releaseOutputBuffer(o, false)
            if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) return
        }
    }

    override fun finish() {
        var queued = false
        while (!queued) {
            val i = codec.dequeueInputBuffer(10_000)
            if (i >= 0) {
                codec.queueInputBuffer(i, 0, 0, samples * 1_000_000L / sr, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
                queued = true
            } else drain(false)
        }
        drain(true)
        runCatching { codec.stop() }; codec.release()
        frames.close()

        // Ako enkoder u prvim podacima pošalje cijeli zaglavlje "fLaC", preskoči ga
        val si = streamInfo()
        val out = BufferedOutputStream(FileOutputStream(file), 256 * 1024)
        out.use { os ->
            os.write("fLaC".toByteArray())
            os.write(block(0, false, si))
            val pic = tags.cover?.let { picture(it) }
            os.write(block(4, pic == null, vorbis()))
            if (pic != null) os.write(block(6, true, pic))
            framesFile.inputStream().use { it.copyTo(os, 256 * 1024) }
        }
        framesFile.delete()
    }

    private fun streamInfo(): ByteArray {
        val c = csd
        val si: ByteArray = when {
            c != null && c.size >= 42 && String(c, 0, 4, Charsets.ISO_8859_1) == "fLaC" -> c.copyOfRange(8, 42)
            c != null && c.size >= 38 && (c[0].toInt() and 0x7F) == 0 -> c.copyOfRange(4, 38)
            c != null && c.size == 34 -> c.copyOf()
            else -> {
                // napravi STREAMINFO sam (veličine blokova nepoznate)
                val b = ByteArray(34)
                b[0] = 0; b[1] = 16; b[2] = 0xFF.toByte(); b[3] = 0xFF.toByte()
                b[10] = ((sr shr 12) and 0xFF).toByte()
                b[11] = ((sr shr 4) and 0xFF).toByte()
                b[12] = (((sr and 0x0F) shl 4) or ((ch - 1) shl 1) or 0).toByte()
                b[13] = (15 shl 4).toByte()
                b
            }
        }
        // upiši ukupan broj uzoraka (36 bita) da plejeri znaju trajanje
        si[13] = ((si[13].toInt() and 0xF0) or ((samples shr 32).toInt() and 0x0F)).toByte()
        si[14] = ((samples shr 24) and 0xFF).toByte()
        si[15] = ((samples shr 16) and 0xFF).toByte()
        si[16] = ((samples shr 8) and 0xFF).toByte()
        si[17] = (samples and 0xFF).toByte()
        return si
    }

    private fun block(type: Int, last: Boolean, data: ByteArray): ByteArray {
        val h = byteArrayOf(
            ((if (last) 0x80 else 0) or type).toByte(),
            ((data.size shr 16) and 0xFF).toByte(), ((data.size shr 8) and 0xFF).toByte(), (data.size and 0xFF).toByte()
        )
        return h + data
    }

    private fun vorbis(): ByteArray {
        val b = ByteArrayOutputStream()
        fun le(v: Int) = b.write(ByteBuffer.allocate(4).order(ByteOrder.LITTLE_ENDIAN).putInt(v).array())
        val vendor = "Bash Tonal".toByteArray()
        le(vendor.size); b.write(vendor)
        val list = listOf("TITLE" to tags.title, "ARTIST" to tags.artist, "ALBUM" to tags.album).filter { it.second.isNotBlank() }
        le(list.size)
        list.forEach { (k, v) -> val e = "$k=$v".toByteArray(Charsets.UTF_8); le(e.size); b.write(e) }
        return b.toByteArray()
    }

    private fun picture(img: ByteArray): ByteArray {
        val opts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeByteArray(img, 0, img.size, opts)
        val mime = "image/jpeg".toByteArray()
        return ByteBuffer.allocate(32 + mime.size + img.size)
            .putInt(3).putInt(mime.size).put(mime).putInt(0)
            .putInt(maxOf(0, opts.outWidth)).putInt(maxOf(0, opts.outHeight)).putInt(24).putInt(0)
            .putInt(img.size).put(img).array()
    }
}
