package com.basa.bashtonal.data

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.net.Uri
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.core.app.NotificationCompat
import com.basa.bashtonal.MainActivity
import com.basa.bashtonal.R
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import okhttp3.HttpUrl.Companion.toHttpUrl
import org.json.JSONArray
import java.io.IOException
import java.time.OffsetDateTime

/** Obavijesti koje autor ručno pošalje iz Bash Dev-a. Telefon ih sam provjerava, bez naloga i bez podataka o korisniku. */
object News {
    private const val URL = "https://etxoabyafpkpdcrbxvon.supabase.co/rest/v1/app_messages"
    private const val KEY = "sb_publishable_2xwzv2J9KM2CGuUI8aAjqQ_zAsQfV3f"   // javni ključ, isti kao na sajtu
    private const val JOB = 8
    private const val CHANNEL = "news"
    private const val TAG = "news"

    data class Msg(val id: Int, val kind: String, val title: String, val body: String, val url: String, val at: Long)

    private lateinit var p: SharedPreferences
    private val lock = Mutex()
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    var list by mutableStateOf<List<Msg>>(emptyList())
        private set
    var enabled by mutableStateOf(true)
        private set
    var unread by mutableStateOf(false)
        private set

    /** Kod ovog telefona, samo za probne poruke. */
    lateinit var code: String
        private set

    fun init(ctx: Context) {
        p = ctx.getSharedPreferences("news", Context.MODE_PRIVATE)
        code = p.getString("code", null) ?: run {
            val r = java.security.SecureRandom()
            String(CharArray(6) { "ABCDEFGHJKLMNPQRSTUVWXYZ23456789".let { c -> c[r.nextInt(c.length)] } })
                .also { p.edit().putString("code", it).apply() }
        }
        enabled = p.getBoolean("on", true)
        list = runCatching { parse(p.getString("list", "[]")!!) }.getOrDefault(emptyList())
        unread = list.any { it.id > p.getInt("read", 0) }
        schedule(ctx)
    }

    fun setEnabled(ctx: Context, on: Boolean) {
        enabled = on
        p.edit().putBoolean("on", on).apply()
        schedule(ctx)
        if (on) onAppOpen(ctx)
    }

    fun markRead() {
        unread = false
        p.edit().putInt("read", maxOf(p.getInt("read", 0), list.maxOfOrNull { it.id } ?: 0)).apply()
    }

    fun onAppOpen(ctx: Context) {
        val app = ctx.applicationContext
        scope.launch { runCatching { check(app) } }
    }

    private fun schedule(ctx: Context) {
        val js = ctx.getSystemService(JobScheduler::class.java)
        if (!enabled) { js.cancel(JOB); return }
        if (js.getPendingJob(JOB) != null) return
        js.schedule(JobInfo.Builder(JOB, ComponentName(ctx, NewsJob::class.java))
            .setPeriodic(15 * 60_000L).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).build())
    }

    private fun parse(txt: String): List<Msg> {
        val a = JSONArray(txt)
        return List(a.length()) { a.getJSONObject(it) }.map { o ->
            Msg(o.getInt("id"), o.optString("kind", "info"), o.getString("title"), o.optString("body"),
                (if (o.isNull("url")) "" else o.optString("url")).takeIf { it.startsWith("https://") } ?: "",
                OffsetDateTime.parse(o.getString("created_at")).toInstant().toEpochMilli())
        }
    }

    suspend fun check(ctx: Context) = lock.withLock {
        if (!enabled) return@withLock
        val url = URL.toHttpUrl().newBuilder()
            .addQueryParameter("select", "id,kind,title,body,url,created_at")
            .addQueryParameter("app", "in.(all,tonal)").addQueryParameter("platform", "in.(all,android)")
            .addQueryParameter("or", "(device.is.null,device.eq.$code)")
            .addQueryParameter("order", "id.desc").addQueryParameter("limit", "20").build()
        val txt = http.newCall(okhttp3.Request.Builder().url(url).header("apikey", KEY).build()).execute().use { r ->
            if (!r.isSuccessful) throw IOException("HTTP ${r.code}")
            r.body?.string() ?: "[]"
        }
        val rows = parse(txt)
        // nova instalacija ne dobija stare poruke, samo one iz zadnja 24 sata
        val last = if (p.contains("last")) p.getInt("last", 0)
        else rows.filter { System.currentTimeMillis() - it.at > 86_400_000L }.maxOfOrNull { it.id } ?: 0
        val e = p.edit().putString("list", txt).putInt("last", maxOf(last, rows.maxOfOrNull { it.id } ?: 0))
        if (!p.contains("read")) e.putInt("read", last)
        e.apply()
        list = rows
        unread = rows.any { it.id > p.getInt("read", 0) }

        val nm = ctx.getSystemService(NotificationManager::class.java)
        // povučene i obrisane poruke nestaju i iz trake s obavijestima
        nm.activeNotifications.filter { n -> n.tag == TAG && rows.none { it.id == n.id } }.forEach { nm.cancel(TAG, it.id) }
        rows.filter { it.id > last }.take(3).reversed().forEach { show(ctx, nm, it) }
    }

    private fun show(ctx: Context, nm: NotificationManager, m: Msg) {
        nm.createNotificationChannel(NotificationChannel(CHANNEL, "Obavijesti od autora", NotificationManager.IMPORTANCE_HIGH))
        val open = if (m.url.isNotEmpty()) Intent(Intent.ACTION_VIEW, Uri.parse(m.url))
        else Intent(ctx, MainActivity::class.java).setAction("news").addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)
        nm.notify(TAG, m.id, NotificationCompat.Builder(ctx, CHANNEL).setSmallIcon(R.drawable.ic_notif)
            .setContentTitle(m.title).setContentText(m.body).setStyle(NotificationCompat.BigTextStyle().bigText(m.body))
            .setPriority(NotificationCompat.PRIORITY_HIGH).setAutoCancel(true)
            .setContentIntent(PendingIntent.getActivity(ctx, 1000 + m.id, open, PendingIntent.FLAG_IMMUTABLE)).build())
    }
}

class NewsJob : JobService() {
    private var job: Job? = null
    override fun onStartJob(params: JobParameters): Boolean {
        job = CoroutineScope(Dispatchers.IO).launch {
            runCatching { News.check(applicationContext) }
            jobFinished(params, false)
        }
        return true
    }

    override fun onStopJob(params: JobParameters): Boolean { job?.cancel(); return false }
}
