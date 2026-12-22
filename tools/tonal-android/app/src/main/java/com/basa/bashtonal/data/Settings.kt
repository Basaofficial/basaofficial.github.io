package com.basa.bashtonal.data

import android.content.Context
import android.content.SharedPreferences
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow

object Settings {
    private lateinit var p: SharedPreferences

    /** Format skinutih pjesama: mp3, m4a, opus, flac ili wav. */
    private val _format = MutableStateFlow("mp3")
    val format: StateFlow<String> = _format

    private val _parallel = MutableStateFlow(3)
    val parallel: StateFlow<Int> = _parallel

    /** Pri slušanju pjesme iz biblioteke koja nije skinuta, skini je u pozadini. */
    private val _autoSave = MutableStateFlow(false)
    val autoSave: StateFlow<Boolean> = _autoSave

    /** Ista glasnoća svih pjesama (EBU R128, cilj -14 LUFS kao Spotify). */
    private val _normalize = MutableStateFlow(true)
    val normalize: StateFlow<Boolean> = _normalize
    fun setNormalize(v: Boolean) { _normalize.value = v; p.edit().putBoolean("normalize", v).apply() }

    /** Pametni red: poslije pjesme iz pretrage idu slične pjesme, a ne ostali rezultati s istim imenom. */
    private val _radio = MutableStateFlow(true)
    val radio: StateFlow<Boolean> = _radio
    fun setRadio(v: Boolean) { _radio.value = v; p.edit().putBoolean("radio", v).apply() }

    /** Pretapanje u sekundama, 0 = isključeno. */
    private val _crossfade = MutableStateFlow(3)
    val crossfade: StateFlow<Int> = _crossfade
    fun setCrossfade(v: Int) { _crossfade.value = v.coerceIn(0, 12); p.edit().putInt("crossfade", _crossfade.value).apply() }

    data class EqCfg(val on: Boolean = false, val bands: List<Int> = List(5) { 0 }, val preset: String = "ravno")
    private val _eq = MutableStateFlow(EqCfg())
    val eq: StateFlow<EqCfg> = _eq
    fun setEq(v: EqCfg) {
        _eq.value = v
        p.edit().putBoolean("eqOn", v.on).putString("eqBands", v.bands.joinToString(",")).putString("eqPreset", v.preset).apply()
    }

    /** Zadnje pretrage (najnovija prva). */
    private val _history = MutableStateFlow<List<String>>(emptyList())
    val history: StateFlow<List<String>> = _history

    fun addHistory(q: String) {
        val v = q.trim(); if (v.isEmpty() || v.startsWith("http")) return
        _history.value = (listOf(v) + _history.value.filter { !it.equals(v, true) }).take(15)
        p.edit().putString("history", org.json.JSONArray(_history.value).toString()).apply()
    }
    fun removeHistory(q: String) {
        _history.value = _history.value - q
        p.edit().putString("history", org.json.JSONArray(_history.value).toString()).apply()
    }

    fun init(ctx: Context) {
        p = ctx.getSharedPreferences("tonal", Context.MODE_PRIVATE)
        _format.value = p.getString("format", "mp3") ?: "mp3"
        _parallel.value = p.getInt("parallel", 3)
        _autoSave.value = p.getBoolean("autoSave", false)
        _normalize.value = p.getBoolean("normalize", true)
        _radio.value = p.getBoolean("radio", true)
        _crossfade.value = p.getInt("crossfade", 3)
        val bands = p.getString("eqBands", "")!!.split(",").mapNotNull { it.toIntOrNull()?.coerceIn(-12, 12) }
        _eq.value = EqCfg(p.getBoolean("eqOn", false), if (bands.size == 5) bands else List(5) { 0 }, p.getString("eqPreset", "ravno")!!)
        _history.value = runCatching {
            val a = org.json.JSONArray(p.getString("history", "[]"))
            List(a.length()) { a.getString(it) }
        }.getOrDefault(emptyList())
    }

    fun setFormat(v: String) { _format.value = v; p.edit().putString("format", v).apply() }
    fun setParallel(v: Int) { _parallel.value = v.coerceIn(1, 6); p.edit().putInt("parallel", _parallel.value).apply() }
    fun setAutoSave(v: Boolean) { _autoSave.value = v; p.edit().putBoolean("autoSave", v).apply() }
}
