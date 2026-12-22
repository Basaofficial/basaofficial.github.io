package com.basa.bashtonal.play

import android.net.Uri
import android.os.Bundle
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import com.basa.bashtonal.data.Library
import com.basa.bashtonal.data.Track

/**
 * ID-jevi u stablu za Android Auto:
 *  root            → korijen
 *  tab:home / tab:recent / tab:library → kartice na vrhu (raspored kao Spotify)
 *  all             → sve pjesme
 *  shuffle         → nasumično sve; shuffle:<lista> → nasumično ta lista (all, sm:…, pl:…)
 *  mix:<key>       → miks: ta pjesma, pa slične
 *  pl:<id>         → playlista
 *  t|<plId>|<key>  → pjesma u playlisti (klik pusti cijelu playlistu od te pjesme)
 *  t|radio|<key>   → pjesma u pametnom redu (servis sam dodaje slične)
 *  <key>           → pjesma
 */
object Items {
    const val ROOT = "root"
    const val ALL = "all"
    const val SHUFFLE = "shuffle"
    const val HOME = "tab:home"
    const val RECENT = "tab:recent"
    const val LIBRARY = "tab:library"
    const val MIX = "mix:"
    const val SCHEME = "bt"

    private const val RADIO = "t|radio|"

    fun isRadio(mediaId: String) = mediaId.startsWith(RADIO)

    /** Pjesma iz pretrage: ako je pametni red uključen, poslije nje idu slične. */
    fun radio(t: Track): MediaItem = track(t, if (com.basa.bashtonal.data.Settings.radio.value) RADIO + t.key else t.key)

    fun trackKey(mediaId: String): String =
        if (mediaId.startsWith("t|")) mediaId.substringAfterLast('|') else mediaId

    fun uriFor(t: Track): Uri =
        if (t.file.isNotEmpty()) Uri.parse(t.file) else Uri.parse("$SCHEME://t/${Uri.encode(t.key)}")

    fun track(t: Track, mediaId: String = t.key): MediaItem {
        val md = MediaMetadata.Builder()
            .setTitle(t.title)
            .setArtist(t.artist)
            .setAlbumTitle(t.album.ifEmpty { null })
            .setDisplayTitle(t.title)
            .setSubtitle(t.artist)
            .setArtworkUri(
                if (com.basa.bashtonal.data.Covers.has(t.key)) com.basa.bashtonal.data.Covers.uri(t.key)
                else t.thumb.takeIf { it.isNotEmpty() }?.let(Uri::parse)
            )
            .setIsPlayable(true)
            .setIsBrowsable(false)
            .setMediaType(MediaMetadata.MEDIA_TYPE_MUSIC)
            .setExtras(Bundle().apply { putString("key", t.key); putBoolean("dl", t.downloaded) })
            .build()
        return MediaItem.Builder()
            .setMediaId(mediaId)
            .setUri(uriFor(t))
            .setMediaMetadata(md)
            .build()
    }

    fun folder(id: String, title: String, subtitle: String?, art: String?, playable: Boolean, type: Int,
               group: String? = null, extras: Bundle = Bundle()): MediaItem {
        // naslov grupe na ekranu auta ("Miksevi za tebe"…)
        if (group != null) extras.putString("android.media.browse.CONTENT_STYLE_GROUP_TITLE_HINT", group)
        val md = MediaMetadata.Builder()
            .setTitle(title)
            .setDisplayTitle(title)
            .setSubtitle(subtitle)
            .setArtworkUri(art?.takeIf { it.isNotEmpty() }?.let(Uri::parse))
            .setIsPlayable(playable)
            .setIsBrowsable(!id.startsWith(SHUFFLE) && !id.startsWith(MIX))
            .setExtras(extras)
            .setMediaType(type)
            .build()
        return MediaItem.Builder().setMediaId(id).setMediaMetadata(md).build()
    }

    /** Pretvori mediaId (iz auta ili iz aplikacije) u stvarnu pjesmu za plejer. */
    fun fromId(mediaId: String): MediaItem? {
        val key = trackKey(mediaId)
        val t = Library.track(key) ?: return null
        return track(t, if (isRadio(mediaId)) mediaId else key)
    }
}
