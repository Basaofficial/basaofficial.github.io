package com.basa.bashtonal.data

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings as AndroidSettings
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.core.content.FileProvider
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File
import java.io.IOException

/** Provjera i instalacija nove verzije s GitHuba (isto izdanje koje skida sajt). */
object Updater {
    private const val API = "https://api.github.com/repos/Basaofficial/basaofficial.github.io/releases/tags/bashtonal-apk"

    data class Release(val build: Int, val name: String, val apkUrl: String, val sizeMb: Float, val date: String)

    /** Nova verzija ako postoji (UI pokazuje tačku na Postavkama). */
    var available by mutableStateOf<Release?>(null)
    var checking by mutableStateOf(false)
    var lastResult by mutableStateOf<String?>(null)
    var progress by mutableFloatStateOf(-1f)

    fun currentBuild(ctx: Context): Int = runCatching {
        ctx.packageManager.getPackageInfo(ctx.packageName, 0).longVersionCode.toInt()
    }.getOrDefault(0)

    suspend fun check(ctx: Context): Release? = withContext(Dispatchers.IO) {
        checking = true
        try {
            val req = okhttp3.Request.Builder().url(API)
                .header("User-Agent", "BashTonal-Android")
                .header("Accept", "application/vnd.github+json").build()
            val o = http.newCall(req).execute().use { r ->
                if (!r.isSuccessful) throw IOException("GitHub ${r.code}")
                JSONObject(r.body?.string() ?: "{}")
            }
            val name = o.optString("name")
            // naziv izdanja: "Bash Tonal Android 1.0.<build>"
            val build = Regex("(\\d+)\\.(\\d+)\\.(\\d+)").find(name)?.groupValues?.get(3)?.toIntOrNull() ?: 0
            val assets = o.optJSONArray("assets")
            var url = ""; var size = 0L
            if (assets != null) for (i in 0 until assets.length()) {
                val a = assets.getJSONObject(i)
                if (a.optString("name").endsWith(".apk")) { url = a.optString("browser_download_url"); size = a.optLong("size") }
            }
            val rel = Release(build, name.removePrefix("Bash Tonal Android ").ifEmpty { "1.0.$build" }, url, size / 1048576f,
                o.optString("published_at").take(10))
            val newer = build > currentBuild(ctx) && url.isNotEmpty()
            available = if (newer) rel else null
            lastResult = if (newer) "Nova verzija ${rel.name} (${"%.1f".format(rel.sizeMb)} MB)" else "Imaš najnoviju verziju"
            if (newer) rel else null
        } catch (e: Exception) {
            lastResult = "Ne mogu provjeriti: ${e.message ?: "greška"}"
            null
        } finally {
            checking = false
        }
    }

    /** Skine APK i otvori Androidov instaler (isti potpis, pa se samo ažurira). */
    suspend fun downloadAndInstall(ctx: Context, rel: Release) {
        if (!ctx.packageManager.canRequestPackageInstalls()) {
            withContext(Dispatchers.Main) {
                ctx.startActivity(
                    Intent(AndroidSettings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${ctx.packageName}"))
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                )
            }
            lastResult = "Dozvoli instaliranje iz Bash Tonala pa pritisni Ažuriraj ponovo"
            return
        }
        val file = withContext(Dispatchers.IO) {
            val dir = File(ctx.cacheDir, "update").apply { mkdirs() }
            val f = File(dir, "BashTonal.apk")
            progress = 0f
            try {
                val req = okhttp3.Request.Builder().url(rel.apkUrl).header("User-Agent", "BashTonal-Android").build()
                http.newCall(req).execute().use { r ->
                    if (!r.isSuccessful) throw IOException("HTTP ${r.code}")
                    val total = r.body?.contentLength() ?: -1L
                    r.body!!.byteStream().use { ins ->
                        f.outputStream().use { out ->
                            val buf = ByteArray(64 * 1024); var done = 0L
                            while (true) {
                                val n = ins.read(buf); if (n < 0) break
                                out.write(buf, 0, n); done += n
                                if (total > 0) progress = done.toFloat() / total
                            }
                        }
                    }
                }
                f
            } finally {
                progress = -1f
            }
        }
        val uri = FileProvider.getUriForFile(ctx, "${ctx.packageName}.files", file)
        withContext(Dispatchers.Main) {
            ctx.startActivity(
                Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
            )
        }
    }
}
