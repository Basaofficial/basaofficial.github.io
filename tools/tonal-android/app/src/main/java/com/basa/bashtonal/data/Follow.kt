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

/** Praćene playliste: nove pjesme se same pronađu i skinu. */
object Follow {
    private const val EVERY = 3 * 3600_000L
    private val lock = Mutex()
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    /** Zove se kad se aplikacija otvori. */
    fun onAppOpen(ctx: Context) {
        val app = ctx.applicationContext
        schedule(app)
        scope.launch { check(app) }
    }

    fun schedule(ctx: Context) {
        val js = ctx.getSystemService(JobScheduler::class.java)
        if (Library.playlists.value.none { it.follow }) { js.cancel(7); return }
        if (js.getPendingJob(7) != null) return
        js.schedule(JobInfo.Builder(7, ComponentName(ctx, FollowJob::class.java))
            .setPeriodic(6 * 3600_000L).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).build())
    }

    suspend fun check(ctx: Context, notify: Boolean = false) = lock.withLock {
        val now = System.currentTimeMillis()
        var n = 0
        val names = mutableListOf<String>()
        Library.playlists.value.filter { it.follow && now - it.checked > EVERY }.forEach { pl ->
            runCatching { Refresh.playlist(ctx, pl) }.onSuccess { if (it > 0) { n += it; names += pl.name } }
        }
        if (n > 0 && notify) {
            val nm = ctx.getSystemService(NotificationManager::class.java)
            nm.createNotificationChannel(NotificationChannel("follow", "Nove pjesme", NotificationManager.IMPORTANCE_DEFAULT))
            nm.notify(77, NotificationCompat.Builder(ctx, "follow").setSmallIcon(R.drawable.ic_notif)
                .setContentTitle("Nove pjesme: $n").setContentText(names.joinToString(", ") + ". Dodirni da se skinu.").setAutoCancel(true)
                .setContentIntent(PendingIntent.getActivity(ctx, 77, Intent(ctx, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)).build())
        }
    }
}

class FollowJob : JobService() {
    private var job: Job? = null
    override fun onStartJob(params: JobParameters): Boolean {
        job = CoroutineScope(Dispatchers.IO).launch {
            runCatching { Follow.check(applicationContext, notify = true) }
            jobFinished(params, false)
        }
        return true
    }

    override fun onStopJob(params: JobParameters): Boolean { job?.cancel(); return false }
}
