package com.basa.bashtonal.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.basa.bashtonal.BuildConfigInfo
import com.basa.bashtonal.data.Settings
import com.basa.bashtonal.data.Updater
import kotlinx.coroutines.launch

@Composable
fun SettingsScreen() {
    val ctx = LocalContext.current
    val format by Settings.format.collectAsState()
    val parallel by Settings.parallel.collectAsState()
    val autoSave by Settings.autoSave.collectAsState()
    val radio by Settings.radio.collectAsState()
    val normalize by Settings.normalize.collectAsState()

    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).statusBarsPadding()
            .padding(start = 16.dp, end = 16.dp, top = 18.dp, bottom = 16.dp)
    ) {
        Text("Postavke", color = Color.White, fontSize = 34.sp, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(16.dp))

        Group("Ažuriranje") {
            val scope = androidx.compose.runtime.rememberCoroutineScope()
            val upd = Updater.available
            Column(Modifier.padding(14.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text("Bash Tonal ${BuildConfigInfo.version(ctx)}", color = Color.White, fontSize = 15.sp)
                        Text(
                            when {
                                Updater.progress >= 0f -> "Skidam novu verziju… ${(Updater.progress * 100).toInt()}%"
                                Updater.checking -> "Provjeravam GitHub…"
                                else -> Updater.lastResult ?: "Nove verzije se objavljuju na GitHubu"
                            },
                            color = if (upd != null) C.mint else C.dim, fontSize = 12.sp
                        )
                    }
                    if (Updater.checking || Updater.progress >= 0f) TonalLoader(26.dp)
                }
                Spacer(Modifier.height(10.dp))
                GlassButton(
                    if (upd != null) "Instaliraj ${upd.name}" else "Ažuriraj",
                    Ic.download, filled = upd != null,
                ) {
                    scope.launch {
                        val rel = upd ?: Updater.check(ctx)
                        if (rel != null) Updater.downloadAndInstall(ctx, rel)
                    }
                }
            }
        }

        Group("Obavijesti") {
            val news = com.basa.bashtonal.data.News
            Row(Modifier.fillMaxWidth().padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("Poruke od autora", color = Color.White, fontSize = 15.sp)
                    Text("Nove verzije i važne informacije", color = C.dim, fontSize = 12.sp)
                }
                Switch(
                    checked = news.enabled, onCheckedChange = { news.setEnabled(ctx, it) },
                    colors = SwitchDefaults.colors(checkedTrackColor = C.mint, checkedThumbColor = Color.White)
                )
            }
            Row(Modifier.fillMaxWidth().tap { Nav.push(Screen.News) }.padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("Sve obavijesti", color = Color.White, fontSize = 15.sp)
                    Text("Kod uređaja: ${news.code}", color = C.dim, fontSize = 12.sp)
                }
                if (news.unread) Box(Modifier.size(8.dp).clip(CircleShape).background(C.pink))
            }
        }

        Group("Format skidanja") {
            Choice("MP3 · 320 kbps", "Radi svugdje: auto, zvučnik, USB. S omotom i nazivom", format == "mp3") { Settings.setFormat("mp3") }
            Choice("M4A (AAC)", "Bez pretvaranja, najbrže skidanje", format == "m4a") { Settings.setFormat("m4a") }
            Choice("OPUS", "Original s YouTubea, najmanji fajl", format == "opus") { Settings.setFormat("opus") }
            Choice("FLAC", "Bez gubitka pri pretvaranju, s omotom. Oko 5x veći od MP3", format == "flac") { Settings.setFormat("flac") }
            Choice("WAV", "Nekomprimovan zvuk za DJ programe. Najveći fajl", format == "wav") { Settings.setFormat("wav") }
            Text(
                "YouTube šalje zvuk do ~160 kbps, pa FLAC i WAV ne zvuče bolje od originala, samo su veći.",
                color = C.faint, fontSize = 12.sp, modifier = Modifier.padding(start = 14.dp, end = 14.dp, bottom = 12.dp)
            )
        }

        Group("SoundCloud") {
            androidx.compose.runtime.LaunchedEffect(Unit) { com.basa.bashtonal.data.SoundCloud.refreshLogin() }
            val on = com.basa.bashtonal.data.SoundCloud.loggedIn
            Column(Modifier.padding(14.dp)) {
                Text(if (on) "Prijavljen" else "Nisi prijavljen", color = if (on) C.mint else Color.White, fontSize = 15.sp)
                Text("SoundCloud daje originalne WAV i FLAC fajlove samo prijavljenima. Lozinku upisuješ na njihovoj stranici, Bash Tonal je ne čuva.",
                    color = C.dim, fontSize = 12.sp, lineHeight = 16.sp)
                Spacer(Modifier.height(10.dp))
                if (on) GlassButton("Odjavi se", Ic.close) { com.basa.bashtonal.data.SoundCloud.logout() }
                else GlassButton("Prijavi se", Ic.link, filled = true) { Nav.push(Screen.ScLogin) }
            }
        }

        Group("Istovremeno skidanje") {
            Row(Modifier.fillMaxWidth().padding(12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                (1..6).forEach { n ->
                    val on = n == parallel
                    Box(
                        Modifier.weight(1f).height(42.dp).clip(RoundedCornerShape(12.dp))
                            .background(if (on) Color.White else Color(0x14FFFFFF)).tap { Settings.setParallel(n) },
                        contentAlignment = Alignment.Center
                    ) { Text("$n", color = if (on) Color.Black else Color.White, fontWeight = FontWeight.SemiBold) }
                }
            }
        }

        Group("Slušanje") {
            val eq by Settings.eq.collectAsState()
            val cf by Settings.crossfade.collectAsState()
            Row(Modifier.fillMaxWidth().tap { Nav.push(Screen.Sound) }.padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("Ekvilajzer i pretapanje", color = Color.White, fontSize = 15.sp)
                    Text((if (eq.on) "Ekvilajzer: " + (com.basa.bashtonal.play.Eq.presets[eq.preset]?.first ?: "Svoje") else "Ekvilajzer isključen") +
                        " · " + if (cf > 0) "pretapanje $cf s" else "bez pretapanja", color = C.dim, fontSize = 12.sp)
                }
                Icon(Ic.tune, null, tint = C.mint, modifier = Modifier.size(22.dp))
            }
            Row(Modifier.fillMaxWidth().padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("Pametni red", color = Color.White, fontSize = 15.sp)
                    Text("Poslije pjesme iz pretrage idu slične i srodne, kao na YouTubeu", color = C.dim, fontSize = 12.sp)
                }
                Switch(
                    checked = radio, onCheckedChange = { Settings.setRadio(it) },
                    colors = SwitchDefaults.colors(checkedTrackColor = C.mint, checkedThumbColor = Color.White)
                )
            }
            Row(Modifier.fillMaxWidth().padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("Ista glasnoća svih pjesama", color = Color.White, fontSize = 15.sp)
                    Text("Glasne pjesme se stišaju na nivo kao Spotify (-14 LUFS), bez skokova u autu", color = C.dim, fontSize = 12.sp)
                }
                Switch(
                    checked = normalize, onCheckedChange = { Settings.setNormalize(it) },
                    colors = SwitchDefaults.colors(checkedTrackColor = C.mint, checkedThumbColor = Color.White)
                )
            }
            Row(Modifier.fillMaxWidth().padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("Skini dok slušam", color = Color.White, fontSize = 15.sp)
                    Text("Pjesma iz biblioteke se sama skine kad je pustiš", color = C.dim, fontSize = 12.sp)
                }
                Switch(
                    checked = autoSave, onCheckedChange = { Settings.setAutoSave(it) },
                    colors = SwitchDefaults.colors(checkedTrackColor = C.mint, checkedThumbColor = Color.White)
                )
            }
        }

        Group("Android Auto") {
            Column(Modifier.padding(14.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Ic.car, null, tint = C.mint, modifier = Modifier.size(22.dp))
                    Spacer(Modifier.width(10.dp))
                    Text("Bash Tonal radi u autu kao YouTube Music", color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Medium)
                }
                Spacer(Modifier.height(10.dp))
                listOf(
                    "Na telefonu otvori Postavke → Android Auto",
                    "Dodirni \"Verzija\" 10 puta da uključiš opcije za programere",
                    "Gore desno ⋮ → Postavke za programere → uključi \"Nepoznati izvori\"",
                    "Ponovo spoji telefon s autom: Bash Tonal je u meniju za muziku",
                    "Volan i dugmad u autu: sljedeća / prethodna / pauza",
                ).forEachIndexed { i, s ->
                    Row(Modifier.padding(vertical = 3.dp)) {
                        Box(Modifier.size(20.dp).clip(CircleShape).background(Color(0x22FFFFFF)), contentAlignment = Alignment.Center) {
                            Text("${i + 1}", color = Color.White, fontSize = 11.sp)
                        }
                        Spacer(Modifier.width(10.dp))
                        Text(s, color = C.dim, fontSize = 13.sp, lineHeight = 18.sp)
                    }
                }
            }
        }

        Group("Prenos s računara") {
            Column(Modifier.padding(14.dp)) {
                Text("Bez kabla, preko Wi-Fi-ja", color = Color.White, fontSize = 15.sp)
                Text("Na računaru u Bash Tonalu otvori playlistu i klikni \"Na telefon\". Skeniraj kod kamerom telefona i dodirni \"Otvori u Bash Tonalu\".",
                    color = C.dim, fontSize = 12.sp, lineHeight = 17.sp)
            }
        }

        Group("Fajlovi") {
            Column(Modifier.padding(14.dp)) {
                Text("Muzika se sprema u Music/Bash Tonal/<playlista>", color = Color.White, fontSize = 14.sp)
                Text("Vidi se i u drugim plejerima i ostaje i ako obrišeš aplikaciju.", color = C.dim, fontSize = 12.sp)
            }
        }

        Spacer(Modifier.height(10.dp))
        Text(
            "Bash Tonal ${BuildConfigInfo.version(ctx)} · bashlab\nSkidaj samo sadržaj za koji imaš pravo (lična upotreba gdje je zakonom dozvoljena).",
            color = C.faint, fontSize = 12.sp, lineHeight = 17.sp
        )
    }
}

@Composable
internal fun Group(title: String, content: @Composable () -> Unit) {
    Text(title.uppercase(), color = C.dim, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, letterSpacing = 1.sp,
        modifier = Modifier.padding(start = 6.dp, bottom = 6.dp, top = 10.dp))
    GlassBox(Modifier.fillMaxWidth()) { Column { content() } }
}

@Composable
private fun Choice(title: String, sub: String, on: Boolean, onClick: () -> Unit) {
    Row(Modifier.fillMaxWidth().tap(onClick).padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text(title, color = Color.White, fontSize = 15.sp)
            Text(sub, color = C.dim, fontSize = 12.sp)
        }
        if (on) Icon(Ic.check, null, tint = C.mint, modifier = Modifier.size(22.dp))
    }
}
