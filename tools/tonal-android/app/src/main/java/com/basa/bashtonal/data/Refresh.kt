package com.basa.bashtonal.data

import android.content.Context
import com.basa.bashtonal.dl.DownloadService

/** Osvježi playlistu s izvora (YouTube, Spotify, SoundCloud): dodaj nove pjesme i skini samo njih. */
object Refresh {
    suspend fun playlist(ctx: Context, pl: Playlist): Int {
        val src = pl.source
        if (src.isEmpty()) return 0
        val fresh = if (SoundCloud.isLink(src)) {
            val r = SoundCloud.resolve(src)
            SoundCloud.checkAll(r.tracks)
            // sa SoundClouda samo lossless originali, kao i pri prvom skidanju
            r.tracks.filter { SoundCloud.checks[it.key]?.state == SoundCloud.State.LOSSLESS }
        } else Yt.resolve(src).tracks
        // pjesma koju je korisnik uklonio iz playliste se ne vraća
        val news = fresh.filter { it.key !in pl.keys && it.key !in pl.seen }
        Library.markSeen(pl.id, fresh.map { it.key })
        if (news.isEmpty()) return 0
        val id = Library.savePlaylist(pl.name, pl.cover, src, news)
        DownloadService.enqueueOrLater(ctx, news.map { it.key }, id)
        return news.size
    }
}
