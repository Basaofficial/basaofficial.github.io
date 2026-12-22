package com.basa.bashtonal.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.basa.bashtonal.play.PlayerHub
import kotlinx.coroutines.delay

/** Mala obavijest na vrhu ekrana. */
object Toast {
    var msg by mutableStateOf<String?>(null)
    private var n = 0
    var id by mutableStateOf(0)
    fun show(m: String) { msg = m; id = ++n }
}

sealed class Screen {
    data object Library : Screen()
    data object Search : Screen()
    data object Settings : Screen()
    data object ScLogin : Screen()
    data object Transfer : Screen()
    data object Sound : Screen()
    data object News : Screen()
    data class Smart(val id: String) : Screen()
    data class Playlist(val id: String) : Screen()
}

/** Zajednička navigacija (jednostavan stog). */
object Nav {
    var tab by mutableStateOf<Screen>(Screen.Library)
    var stack by mutableStateOf<List<Screen>>(emptyList())
    var playerOpen by mutableStateOf(false)
    var pendingLink by mutableStateOf<String?>(null)

    val top: Screen get() = stack.lastOrNull() ?: tab
    fun push(s: Screen) { stack = stack + s }
    fun pop(): Boolean = if (stack.isNotEmpty()) { stack = stack.dropLast(1); true } else false
    fun go(t: Screen) { tab = t; stack = emptyList() }
}

@Composable
fun TonalRoot() {
    BackHandler(enabled = Nav.playerOpen || Nav.stack.isNotEmpty() || Nav.tab != Screen.Library) {
        when {
            Nav.playerOpen -> Nav.playerOpen = false
            Nav.pop() -> Unit
            else -> Nav.go(Screen.Library)
        }
    }

    var splash by androidx.compose.runtime.saveable.rememberSaveable { mutableStateOf(true) }
    val ctx = androidx.compose.ui.platform.LocalContext.current
    // tiha provjera nove verzije pri pokretanju
    LaunchedEffect(Unit) {
        delay(2500)
        com.basa.bashtonal.data.Updater.check(ctx)?.let { Toast.show("Nova verzija ${it.name}: Postavke → Ažuriraj") }
    }

    Box(Modifier.fillMaxSize()) {
        AuroraBackground(animate = !Nav.playerOpen)

        androidx.compose.animation.AnimatedVisibility(visible = splash, enter = fadeIn(), exit = fadeOut(tween(350))) {
            Splash { splash = false }
        }
        if (!splash) Column(Modifier.fillMaxSize()) {
            Box(Modifier.weight(1f).fillMaxWidth()) {
                AnimatedContent(
                    targetState = Nav.top,
                    transitionSpec = { fadeIn(tween(220)) togetherWith fadeOut(tween(160)) },
                    label = "screen",
                ) { s ->
                    when (s) {
                        Screen.Library -> LibraryScreen()
                        Screen.Search -> SearchScreen()
                        Screen.Settings -> SettingsScreen()
                        Screen.ScLogin -> ScLoginScreen()
                        Screen.Transfer -> TransferScreen()
                        Screen.Sound -> SoundScreen()
                        Screen.News -> NewsScreen()
                        is Screen.Smart -> SmartScreen(s.id)
                        is Screen.Playlist -> PlaylistScreen(s.id)
                    }
                }
            }
            Column(Modifier.fillMaxWidth().navigationBarsPadding().padding(horizontal = 12.dp)) {
                if (PlayerHub.current != null) {
                    MiniPlayer()
                    Spacer(Modifier.height(8.dp))
                }
                BottomBar()
                Spacer(Modifier.height(8.dp))
            }
        }

        AnimatedVisibility(
            visible = Nav.playerOpen,
            enter = slideInVertically(tween(320)) { it } + fadeIn(),
            exit = slideOutVertically(tween(260)) { it } + fadeOut(),
        ) {
            NowPlayingScreen()
        }

        ToastHost(Modifier.align(Alignment.TopCenter))
    }
}

@Composable
private fun ToastHost(modifier: Modifier) {
    val id = Toast.id
    var visible by remember { mutableStateOf(false) }
    LaunchedEffect(id) {
        if (Toast.msg != null) {
            visible = true
            delay(2600)
            visible = false
        }
    }
    AnimatedVisibility(
        visible = visible, modifier = modifier.statusBarsPadding().padding(top = 8.dp),
        enter = slideInVertically { -it } + fadeIn(), exit = slideOutVertically { -it } + fadeOut()
    ) {
        GlassBox(Modifier.padding(horizontal = 24.dp), shape = RoundedCornerShape(50), strong = true) {
            Text(
                Toast.msg ?: "", color = Color.White, fontSize = 14.sp,
                modifier = Modifier.background(Color(0x99000000)).padding(horizontal = 18.dp, vertical = 10.dp)
            )
        }
    }
}

@Composable
private fun BottomBar() {
    GlassBox(Modifier.fillMaxWidth().height(64.dp), shape = RoundedCornerShape(26.dp), strong = true) {
        Row(Modifier.fillMaxSize(), horizontalArrangement = Arrangement.SpaceEvenly, verticalAlignment = Alignment.CenterVertically) {
            NavItem(Ic.library, "Biblioteka", Nav.tab == Screen.Library) { Nav.go(Screen.Library) }
            NavItem(Ic.search, "Traži", Nav.tab == Screen.Search) { Nav.go(Screen.Search) }
            NavItem(Ic.settings, "Postavke", Nav.tab == Screen.Settings, dot = com.basa.bashtonal.data.Updater.available != null || com.basa.bashtonal.data.News.unread) { Nav.go(Screen.Settings) }
        }
    }
}

@Composable
private fun NavItem(icon: androidx.compose.ui.graphics.vector.ImageVector, label: String, active: Boolean, dot: Boolean = false, onClick: () -> Unit) {
    Column(
        Modifier.clip(RoundedCornerShape(18.dp)).tap(onClick).padding(horizontal = 18.dp, vertical = 6.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Box {
            Icon(icon, null, tint = if (active) Color.White else C.faint, modifier = Modifier.size(24.dp))
            if (dot) Box(Modifier.align(Alignment.TopEnd).size(8.dp).clip(RoundedCornerShape(50)).background(C.pink))
        }
        Text(label, color = if (active) Color.White else C.faint, fontSize = 11.sp,
            fontWeight = if (active) FontWeight.SemiBold else FontWeight.Normal)
    }
}

@Composable
private fun MiniPlayer() {
    val item = PlayerHub.current ?: return
    val md = item.mediaMetadata
    var progress by remember { mutableFloatStateOf(0f) }
    LaunchedEffect(item.mediaId, PlayerHub.isPlaying) {
        while (true) {
            val d = PlayerHub.duration
            progress = if (d > 0) (PlayerHub.position().toFloat() / d).coerceIn(0f, 1f) else 0f
            delay(500)
        }
    }
    GlassBox(Modifier.fillMaxWidth().tap { Nav.playerOpen = true }, shape = RoundedCornerShape(22.dp), strong = true) {
        Column {
            Row(Modifier.padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
                AsyncImage(
                    model = md.artworkUri?.toString()?.let(::smallThumb), contentDescription = null, contentScale = ContentScale.Crop,
                    modifier = Modifier.size(46.dp).clip(RoundedCornerShape(12.dp)).background(C.glassHi)
                )
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) {
                    Text(md.title?.toString() ?: "", color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.SemiBold,
                        maxLines = 1, overflow = TextOverflow.Ellipsis)
                    Text(
                        if (PlayerHub.buffering) "Učitava se…" else md.artist?.toString() ?: "",
                        color = C.dim, fontSize = 13.sp, maxLines = 1, overflow = TextOverflow.Ellipsis
                    )
                }
                Icon(
                    if (PlayerHub.isPlaying) Ic.pause else Ic.play, null, tint = Color.White,
                    modifier = Modifier.size(44.dp).clip(RoundedCornerShape(50)).tap { PlayerHub.toggle() }.padding(10.dp)
                )
                Icon(
                    Ic.next, null, tint = Color.White,
                    modifier = Modifier.size(44.dp).clip(RoundedCornerShape(50)).tap { PlayerHub.next() }.padding(10.dp)
                )
            }
            Box(Modifier.fillMaxWidth().padding(horizontal = 14.dp).height(2.dp).clip(RoundedCornerShape(2.dp)).background(Color(0x22FFFFFF))) {
                Box(Modifier.fillMaxWidth(progress).height(2.dp).background(Color.White))
            }
            Spacer(Modifier.height(6.dp))
        }
    }
}
