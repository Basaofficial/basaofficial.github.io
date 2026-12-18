package com.basa.bashtonal.data

import android.content.ContentProvider
import android.content.ContentValues
import android.content.Context
import android.database.Cursor
import android.net.Uri
import android.os.ParcelFileDescriptor
import com.basa.bashtonal.dl.Convert
import java.io.File
import java.io.FileNotFoundException

/**
 * Omoti se čuvaju na telefonu (600x600 JPG), da se vide i u autu bez interneta.
 * Android Auto ih čita preko [CoverProvider] (content://…covers/<pjesma>.jpg).
 */
object Covers {
    private lateinit var dir: File
    private lateinit var authority: String

    fun init(ctx: Context) {
        dir = File(ctx.filesDir, "covers").apply { mkdirs() }
        authority = "${ctx.packageName}.covers"
    }

    private fun name(key: String) = key.replace(Regex("[^A-Za-z0-9_-]"), "_") + ".jpg"
    fun file(key: String) = File(dir, name(key))
    fun has(key: String) = file(key).let { it.exists() && it.length() > 0 }
    fun uri(key: String): Uri = Uri.parse("content://$authority/${name(key)}")

    /** Slika za prikaz: lokalni fajl ako postoji, inače link. */
    fun model(t: Track): Any = file(t.key).takeIf { it.exists() && it.length() > 0 } ?: t.thumb

    fun saveBytes(key: String, jpg: ByteArray?) {
        if (jpg == null || jpg.isEmpty()) return
        val tmp = File(dir, name(key) + ".tmp")
        tmp.writeBytes(jpg)
        tmp.renameTo(file(key))
    }

    /** Skini omot s interneta i isijeci kvadrat (blokirajuće). */
    fun save(t: Track) {
        if (t.thumb.isEmpty() || has(t.key)) return
        val bytes = http.newCall(okhttp3.Request.Builder().url(t.thumb).build()).execute().use { it.body?.bytes() }
        saveBytes(t.key, Convert.squareCover(bytes))
    }
}

class CoverProvider : ContentProvider() {
    override fun onCreate() = true

    override fun openFile(uri: Uri, mode: String): ParcelFileDescriptor {
        val name = uri.lastPathSegment ?: throw FileNotFoundException()
        if (name.contains("/") || name.contains("..")) throw FileNotFoundException()
        val f = File(File(context!!.filesDir, "covers"), name)
        if (!f.exists()) throw FileNotFoundException(name)
        return ParcelFileDescriptor.open(f, ParcelFileDescriptor.MODE_READ_ONLY)
    }

    override fun getType(uri: Uri) = "image/jpeg"
    override fun query(u: Uri, p: Array<out String>?, s: String?, a: Array<out String>?, o: String?): Cursor? = null
    override fun insert(uri: Uri, values: ContentValues?): Uri? = null
    override fun delete(uri: Uri, s: String?, a: Array<out String>?) = 0
    override fun update(uri: Uri, v: ContentValues?, s: String?, a: Array<out String>?) = 0
}
