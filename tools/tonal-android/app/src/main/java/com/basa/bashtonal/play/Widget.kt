package com.basa.bashtonal.play

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.BitmapFactory
import android.view.KeyEvent
import android.view.View
import android.widget.RemoteViews
import com.basa.bashtonal.MainActivity
import com.basa.bashtonal.R
import com.basa.bashtonal.data.Covers
import com.basa.bashtonal.data.Library

/** Widget za početni ekran: omot, naziv i dugmad. */
class TonalWidget : AppWidgetProvider() {

    override fun onUpdate(ctx: Context, m: AppWidgetManager, ids: IntArray) = update(ctx)

    override fun onReceive(ctx: Context, i: Intent) {
        super.onReceive(ctx, i)
        val a = i.action ?: return
        if (!a.startsWith(ACT)) return
        val s = PlaybackService.instance
        if (s != null) { s.widgetAction(a.removePrefix(ACT)); return }
        // plejer je ugašen: pokreni ga i nastavi zadnju pjesmu
        runCatching {
            ctx.startForegroundService(Intent(Intent.ACTION_MEDIA_BUTTON).setComponent(ComponentName(ctx, PlaybackService::class.java))
                .putExtra(Intent.EXTRA_KEY_EVENT, KeyEvent(KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_MEDIA_PLAY)))
        }.onFailure {
            runCatching { ctx.startActivity(Intent(ctx, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
        }
    }

    companion object {
        private const val ACT = "com.basa.bashtonal.widget."

        private fun act(ctx: Context, a: String, code: Int) = PendingIntent.getBroadcast(ctx, code,
            Intent(ctx, TonalWidget::class.java).setAction(ACT + a), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

        fun update(ctx: Context, key: String? = PlaybackService.instance?.currentKey(), playing: Boolean = PlaybackService.instance?.playing() == true) {
            val m = AppWidgetManager.getInstance(ctx) ?: return
            val ids = m.getAppWidgetIds(ComponentName(ctx, TonalWidget::class.java))
            if (ids.isEmpty()) return
            val t = key?.let(Library::track)
            val v = RemoteViews(ctx.packageName, R.layout.widget)
            v.setTextViewText(R.id.w_title, t?.title ?: "Bash Tonal")
            v.setTextViewText(R.id.w_artist, t?.artist ?: "Dodirni play da nastaviš")
            v.setImageViewResource(R.id.w_play, if (playing) R.drawable.w_pause else R.drawable.w_play)
            val bmp = t?.takeIf { Covers.has(it.key) }?.let {
                runCatching { BitmapFactory.decodeFile(Covers.file(it.key).path, BitmapFactory.Options().apply { inSampleSize = 2 }) }.getOrNull()
            }
            if (bmp != null) v.setImageViewBitmap(R.id.w_cover, bmp) else v.setImageViewResource(R.id.w_cover, R.drawable.ic_notif)
            v.setViewVisibility(R.id.w_cover, View.VISIBLE)
            v.setOnClickPendingIntent(R.id.w_prev, act(ctx, "prev", 11))
            v.setOnClickPendingIntent(R.id.w_play, act(ctx, "play", 12))
            v.setOnClickPendingIntent(R.id.w_next, act(ctx, "next", 13))
            v.setOnClickPendingIntent(R.id.w_root, PendingIntent.getActivity(ctx, 14, Intent(ctx, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE))
            m.updateAppWidget(ids, v)
        }
    }
}
