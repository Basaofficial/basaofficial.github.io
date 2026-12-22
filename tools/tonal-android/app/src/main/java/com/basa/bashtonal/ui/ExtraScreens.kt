package com.basa.bashtonal.ui

import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.basa.bashtonal.data.Library
import com.basa.bashtonal.data.Settings
import com.basa.bashtonal.data.Transfer
import com.basa.bashtonal.play.Eq
import kotlin.math.roundToInt

@Composable
private fun Pill(text: String, on: Boolean, onClick: () -> Unit) = Box(
    Modifier.clip(RoundedCornerShape(50)).background(if (on) Color.White else Color(0x1AFFFFFF)).tap(onClick)
        .padding(horizontal = 16.dp, vertical = 9.dp)
) { Text(text, color = if (on) Color.Black else Color.White, fontSize = 13.sp, fontWeight = FontWeight.SemiBold) }

/** Ekvilajzer i pretapanje. */
@Composable
fun SoundScreen() {
    val eq by Settings.eq.collectAsState()
    val cf by Settings.crossfade.collectAsState()
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).statusBarsPadding().padding(16.dp)) {
        RoundIcon(Ic.back) { Nav.pop() }
        Spacer(Modifier.height(14.dp))
        Text("Zvuk", color = Color.White, fontSize = 30.sp, fontWeight = FontWeight.Bold)
        Group("Ekvilajzer") {
            Row(Modifier.fillMaxWidth().padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                Text("Uključen", color = Color.White, fontSize = 15.sp, modifier = Modifier.weight(1f))
                Switch(eq.on, { Settings.setEq(eq.copy(on = it)) },
                    colors = SwitchDefaults.colors(checkedTrackColor = C.mint, checkedThumbColor = Color.White))
            }
            Row(Modifier.horizontalScroll(rememberScrollState()).padding(horizontal = 14.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Eq.presets.forEach { (id, p) ->
                    Pill(p.first, eq.on && eq.preset == id) { Settings.setEq(Settings.EqCfg(true, p.second, id)) }
                }
            }
            Spacer(Modifier.height(8.dp))
            Eq.labels.forEachIndexed { i, l ->
                Row(Modifier.fillMaxWidth().padding(horizontal = 14.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(l, color = C.dim, fontSize = 13.sp, modifier = Modifier.width(62.dp))
                    Slider(
                        value = eq.bands[i].toFloat(), valueRange = -12f..12f,
                        onValueChange = { v ->
                            val n = v.roundToInt()
                            if (n != eq.bands[i]) Settings.setEq(Settings.EqCfg(true, eq.bands.toMutableList().also { it[i] = n }, "svoje"))
                        },
                        colors = SliderDefaults.colors(thumbColor = Color.White, activeTrackColor = C.mint, inactiveTrackColor = Color(0x33FFFFFF)),
                        modifier = Modifier.weight(1f),
                    )
                    Text((if (eq.bands[i] > 0) "+" else "") + eq.bands[i], color = Color.White, fontSize = 13.sp,
                        modifier = Modifier.width(34.dp).padding(start = 8.dp))
                }
            }
            Spacer(Modifier.height(8.dp))
        }
        Group("Pretapanje") {
            Column(Modifier.padding(14.dp)) {
                Text("Kraj jedne pjesme prelazi u početak druge, bez tišine.", color = C.dim, fontSize = 12.sp)
                Spacer(Modifier.height(10.dp))
                Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf(0, 2, 3, 5, 8, 12).forEach { s -> Pill(if (s == 0) "Isključeno" else "$s s", cf == s) { Settings.setCrossfade(s) } }
                }
            }
        }
    }
}

private fun mb(b: Long) = "%.0f MB".format(b / 1048576f)

/** Prenos s računara: prvo se vidi šta stiže, pa korisnik potvrdi. */
@Composable
fun TransferScreen() {
    val ctx = LocalContext.current
    val ver by Library.version.collectAsState()
    val t = Transfer
    val missing = remember(ver, t.items, t.running) { t.missing }
    DisposableEffect(t.running) {
        val w = (ctx as? ComponentActivity)?.window
        if (t.running) w?.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        onDispose { w?.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) }
    }
    LazyColumn(Modifier.fillMaxSize().statusBarsPadding(), contentPadding = PaddingValues(bottom = 16.dp)) {
        item {
            Column(Modifier.padding(16.dp)) {
                RoundIcon(Ic.back) { Nav.pop() }
                Spacer(Modifier.height(14.dp))
                Text("Prenos s računara", color = Color.White, fontSize = 28.sp, fontWeight = FontWeight.Bold)
                if (t.items.isNotEmpty()) Text("${t.name} · ${t.items.size} pjesama", color = C.dim, fontSize = 14.sp)
                Spacer(Modifier.height(16.dp))
                when {
                    t.loading -> Row(verticalAlignment = Alignment.CenterVertically) {
                        TonalLoader(28.dp); Spacer(Modifier.width(12.dp)); Text("Spajam se s računarom…", color = C.dim, fontSize = 14.sp)
                    }
                    t.running -> {
                        Text("Prebačeno ${t.done} · ${mb(t.bytes)}", color = Color.White, fontSize = 15.sp)
                        Spacer(Modifier.height(10.dp))
                        LinearProgressIndicator(
                            progress = { val all = t.done + missing.size; if (all == 0) 0f else t.done.toFloat() / all },
                            modifier = Modifier.fillMaxWidth(), color = C.mint, trackColor = Color(0x22FFFFFF))
                        Spacer(Modifier.height(14.dp))
                        GlassButton("Prekini", Ic.close) { t.cancel() }
                    }
                    t.finished && missing.isEmpty() -> {
                        Text("Sve je na telefonu", color = C.mint, fontSize = 17.sp, fontWeight = FontWeight.SemiBold)
                        Spacer(Modifier.height(12.dp))
                        GlassButton("Otvori biblioteku", Ic.library, filled = true) { Nav.go(Screen.Library) }
                    }
                    missing.isNotEmpty() -> GlassButton("Prebaci ${missing.size} (${mb(missing.sumOf { it.size })})", Ic.download, filled = true) { t.start(ctx) }
                    t.items.isNotEmpty() -> GlassButton("Sve već imaš, složi u playliste", Ic.check, filled = true) { t.start(ctx) }
                    t.error != null -> GlassButton("Pokušaj ponovo", Ic.retry) { t.load() }
                }
                t.error?.let { Spacer(Modifier.height(12.dp)); Text(it, color = C.pink, fontSize = 13.sp, lineHeight = 18.sp) }
            }
        }
        items(t.items, key = { it.i }) { it2 ->
            val have = missing.none { it.i == it2.i }
            Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 7.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text(it2.track.title, color = Color.White, fontSize = 15.sp, maxLines = 1)
                    Text(listOf(it2.track.artist, it2.playlist).filter { s -> s.isNotBlank() }.joinToString(" · "), color = C.dim, fontSize = 12.sp, maxLines = 1)
                }
                Text(if (have) "✓" else mb(it2.size), color = if (have) C.mint else C.faint, fontSize = 13.sp)
            }
        }
    }
}
