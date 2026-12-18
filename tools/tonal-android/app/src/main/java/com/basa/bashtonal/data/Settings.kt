package com.basa.bashtonal.data

import android.content.Context
import android.content.SharedPreferences
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow

object Settings {
    private lateinit var p: SharedPreferences

    /** "m4a" (AAC, radi svugdje) ili "opus" (malo bolji zvuk, manji fajl). */
    private val _format = MutableStateFlow("m4a")
    val format: StateFlow<String> = _format

    private val _parallel = MutableStateFlow(3)
    val parallel: StateFlow<Int> = _parallel

    /** Pri slušanju pjesme iz biblioteke koja nije skinuta, skini je u pozadini. */
    private val _autoSave = MutableStateFlow(false)
    val autoSave: StateFlow<Boolean> = _autoSave

    fun init(ctx: Context) {
        p = ctx.getSharedPreferences("tonal", Context.MODE_PRIVATE)
        _format.value = p.getString("format", "m4a") ?: "m4a"
        _parallel.value = p.getInt("parallel", 3)
        _autoSave.value = p.getBoolean("autoSave", false)
    }

    fun setFormat(v: String) { _format.value = v; p.edit().putString("format", v).apply() }
    fun setParallel(v: Int) { _parallel.value = v.coerceIn(1, 6); p.edit().putInt("parallel", _parallel.value).apply() }
    fun setAutoSave(v: Boolean) { _autoSave.value = v; p.edit().putBoolean("autoSave", v).apply() }
}
