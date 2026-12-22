package com.basa.bashtonal.ui

import android.os.Build
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.basicMarquee
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.media3.common.Player
import coil.compose.AsyncImage
import com.basa.bashtonal.data.Library
import com.basa.bashtonal.dl.DownloadService
import com.basa.bashtonal.play.Items
import com.basa.bashtonal.play.PlayerHub
import com.basa.bashtonal.play.SleepTimer
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import kotlinx.coroutines.delay

@OptIn(ExperimentalFoundationApi::class, ExperimentalMaterial3Api::class)
@Composable
fun NowPlayingScreen() {
    val ctx = LocalContext.current
    val item = PlayerHub.current
    val md = item?.mediaMetadata
    val art = md?.artworkUri
    val key = PlayerHub.currentKey
    val ver by Library.version.collectAsState()
    val dls by DownloadService.state.collectAsState()
    val track = remember(key, ver) { key?.let { Library.track(it) } }
    var showQueue by remember { mutableStateOf(false) }
    var showLyrics by remember { mutableStateOf(false) }
    var timerMenu by remember { mutableStateOf(false) }

    var pos by remember { mutableLongStateOf(0L) }
    var dragging by remember { mutableStateOf(false) }
    var dragVal by remember { mutableFloatStateOf(0f) }
    LaunchedEffect(key) {
        while (true) {
            if (!dragging) pos = PlayerHub.position()
            delay(250)
        }
    }
    val dur = PlayerHub.duration
    val artScale by animateFloatAsState(if (PlayerHub.isPlaying) 1f else 0.86f, spring(dampingRatio = 0.6f, stiffness = 300f), label = "art")

    Box(Modifier.fillMaxSize().background(C.bg).tap { }) {
        // zamućen omot kao pozadina (Apple Music stil)
        AsyncImage(
            model = art, contentDescription = null, contentScale = ContentScale.Crop,
            modifier = Modifier.fillMaxSize().scale(1.4f)
                .then(if (Build.VERSION.SDK_INT >= 31) Modifier.blur(70.dp) else Modifier)
        )
        Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color(0x66000000), Color(0x99000000), Color(0xE6000000)))))

        Column(
            Modifier.fillMaxSize().statusBarsPadding().navigationBarsPadding().padding(horizontal = 24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Row(Modifier.fillMaxWidth().padding(top = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                RoundIcon(Ic.down) { Nav.playerOpen = false }
                Column(Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally) {
                    Text("SADA SVIRA", color = C.dim, fontSize = 11.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.5.sp)
                    Text(
                        if (SleepTimer.active) "Spavanje: ${SleepTimer.remainingLabel()}"
                        else if (PlayerHub.queue.isNotEmpty()) "${PlayerHub.index + 1} od ${PlayerHub.queue.size}" else "",
                        color = if (SleepTimer.active) C.mint else Color.White, fontSize = 13.sp
                    )
                }
                Box {
                    RoundIcon(Ic.moon, tint = if (SleepTimer.active) C.mint else Color.White) { timerMenu = true }
                    DropdownMenu(expanded = timerMenu, onDismissRequest = { timerMenu = false }) {
                        listOf(15, 30, 45, 60, 90).forEach { m ->
                            DropdownMenuItem(text = { Text("$m minuta") }, onClick = {
                                timerMenu = false; SleepTimer.start(ctx, m); Toast.show("Muzika staje za $m min")
                            })
                        }
                        DropdownMenuItem(text = { Text("Na kraju pjesme") }, onClick = {
                            timerMenu = false; SleepTimer.atEndOfTrack(); Toast.show("Muzika staje na kraju ove pjesme")
                        })
                        if (SleepTimer.active) DropdownMenuItem(text = { Text("Isključi tajmer") }, onClick = {
                            timerMenu = false; SleepTimer.cancel()
                        })
                    }
                }
                Spacer(Modifier.width(8.dp))
                RoundIcon(Ic.lyrics, tint = if (showLyrics) C.mint else Color.White) { showLyrics = !showLyrics; showQueue = false }
                Spacer(Modifier.width(8.dp))
                RoundIcon(Ic.queue, tint = if (showQueue) C.mint else Color.White) { showQueue = !showQueue; showLyrics = false }
            }

            Spacer(Modifier.height(20.dp))

            Box(Modifier.weight(1f).fillMaxWidth(), contentAlignment = Alignment.Center) {
                if (showQueue) {
                    QueueList()
                } else if (showLyrics) {
                    LyricsView(track, pos)
                } else {
                    Box(
                        Modifier.fillMaxWidth().aspectRatio(1f).scale(artScale)
                            .shadow(30.dp, RoundedCornerShape(28.dp), ambientColor = Color.Black, spotColor = Color.Black)
                            .clip(RoundedCornerShape(28.dp)).background(C.glassHi)
                    ) {
                        Cover(art?.toString() ?: "", Modifier.fillMaxSize())
                        if (PlayerHub.buffering) Box(Modifier.fillMaxSize().background(Color(0x55000000)), contentAlignment = Alignment.Center) {
                            CircularProgressIndicator(color = Color.White, strokeWidth = 2.dp)
                        }
                    }
                }
            }

            Spacer(Modifier.height(24.dp))

            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text(md?.title?.toString() ?: "Ništa ne svira", color = Color.White, fontSize = 22.sp,
                        fontWeight = FontWeight.Bold, maxLines = 1, modifier = Modifier.basicMarquee())
                    Text(md?.artist?.toString() ?: "", color = C.dim, fontSize = 16.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    track?.let { tr ->
                        if (tr.quality.isNotEmpty()) {
                            Spacer(Modifier.height(6.dp))
                            QualityChip(tr.quality, tr.hifi)
                        }
                    }
                }
                val sv by com.basa.bashtonal.data.Stats.version.collectAsState()
                if (key != null) {
                    val fav = remember(key, sv) { com.basa.bashtonal.data.Stats.isFav(key) }
                    RoundIcon(Ic.heart, size = 40.dp, iconSize = 20.dp, tint = if (fav) C.pink else Color.White) {
                        com.basa.bashtonal.data.Stats.setFav(key, !fav)
                    }
                    Spacer(Modifier.width(8.dp))
                }
                val t = track
                val d = t?.let { DownloadService.stateOf(it.key).value }
                when {
                    t == null -> Unit
                    t.downloaded -> Icon(Ic.check, null, tint = C.mint, modifier = Modifier.size(40.dp).glass(CircleShape).padding(10.dp))
                    d != null && d.error == null -> Box(Modifier.size(40.dp), contentAlignment = Alignment.Center) {
                        CircularProgressIndicator(progress = { d.progress.coerceAtLeast(0f) }, modifier = Modifier.size(24.dp),
                            color = C.mint, strokeWidth = 2.5.dp, trackColor = Color(0x22FFFFFF))
                    }
                    else -> RoundIcon(Ic.download, size = 40.dp, iconSize = 20.dp) {
                        if (!Library.tracks.containsKey(t.key)) Library.addToMySongs(listOf(t))
                        val pl = Library.playlists.value.firstOrNull { it.keys.contains(t.key) }?.id ?: Library.MY_SONGS
                        DownloadService.enqueue(ctx, listOf(t.key), pl)
                        Toast.show("Skidam pjesmu…")
                    }
                }
            }

            Spacer(Modifier.height(14.dp))

            val frac = if (dur > 0) (pos.toFloat() / dur).coerceIn(0f, 1f) else 0f
            Slider(
                value = if (dragging) dragVal else frac,
                onValueChange = { dragging = true; dragVal = it },
                onValueChangeFinished = { PlayerHub.seek((dragVal * dur).toLong()); pos = (dragVal * dur).toLong(); dragging = false },
                colors = SliderDefaults.colors(
                    thumbColor = Color.White, activeTrackColor = Color.White, inactiveTrackColor = Color(0x33FFFFFF),
                ),
                modifier = Modifier.fillMaxWidth().height(28.dp),
            )
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(fmtMs(if (dragging) (dragVal * dur).toLong() else pos), color = C.dim, fontSize = 12.sp)
                Text(if (dur > 0) "-" + fmtMs(dur - pos) else "", color = C.dim, fontSize = 12.sp)
            }

            Spacer(Modifier.height(18.dp))

            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Icon(Ic.shuffle, null, tint = if (PlayerHub.shuffle) C.mint else C.dim,
                    modifier = Modifier.size(44.dp).clip(CircleShape).tap { PlayerHub.toggleShuffle() }.padding(10.dp))
                Icon(Ic.prev, null, tint = Color.White,
                    modifier = Modifier.size(60.dp).clip(CircleShape).tap { PlayerHub.prev() }.padding(12.dp))
                Box(
                    Modifier.size(78.dp).clip(CircleShape).background(Color.White).tap { PlayerHub.toggle() },
                    contentAlignment = Alignment.Center
                ) {
                    Icon(if (PlayerHub.isPlaying) Ic.pause else Ic.play, null, tint = Color.Black, modifier = Modifier.size(38.dp))
                }
                Icon(Ic.next, null, tint = Color.White,
                    modifier = Modifier.size(60.dp).clip(CircleShape).tap { PlayerHub.next() }.padding(12.dp))
                Icon(if (PlayerHub.repeat == Player.REPEAT_MODE_ONE) Ic.repeatOne else Ic.repeat, null,
                    tint = if (PlayerHub.repeat != Player.REPEAT_MODE_OFF) C.mint else C.dim,
                    modifier = Modifier.size(44.dp).clip(CircleShape).tap { PlayerHub.cycleRepeat() }.padding(10.dp))
            }

            PlayerHub.error?.let {
                Spacer(Modifier.height(8.dp))
                Text(it, color = C.pink, fontSize = 12.sp, maxLines = 2)
            }
            Spacer(Modifier.height(28.dp))
        }
    }
}

@Composable
private fun QueueList() {
    val st = rememberLazyListState(initialFirstVisibleItemIndex = maxOf(0, PlayerHub.index - 1))
    GlassBox(Modifier.fillMaxSize(), shape = RoundedCornerShape(24.dp)) {
        LazyColumn(state = st, contentPadding = PaddingValues(8.dp)) {
            itemsIndexed(PlayerHub.queue) { i, mi ->
                val now = i == PlayerHub.index
                Row(
                    Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp))
                        .background(if (now) Color(0x22FFFFFF) else Color.Transparent)
                        .tap { PlayerHub.jump(i) }.padding(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    AsyncImage(mi.mediaMetadata.artworkUri?.toString()?.let(::smallThumb), null, contentScale = ContentScale.Crop,
                        modifier = Modifier.size(42.dp).clip(RoundedCornerShape(10.dp)).background(C.glassHi))
                    Spacer(Modifier.width(10.dp))
                    Column(Modifier.weight(1f)) {
                        Text(mi.mediaMetadata.title?.toString() ?: "", color = if (now) C.mint else Color.White, fontSize = 14.sp,
                            maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text(mi.mediaMetadata.artist?.toString() ?: "", color = C.dim, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                    if (Library.track(Items.trackKey(mi.mediaId))?.downloaded == true)
                        Icon(Ic.download, null, tint = C.mint, modifier = Modifier.size(14.dp))
                }
            }
        }
    }
}


/** Tekst pjesme: trenutni red je bijel i velik, lista sama prati pjesmu. Dodir na red premota tamo. */
@Composable
private fun LyricsView(track: com.basa.bashtonal.data.Track?, pos: Long) {
    var res by remember(track?.key) { mutableStateOf<com.basa.bashtonal.data.Lyrics.Result?>(null) }
    var loading by remember(track?.key) { mutableStateOf(true) }
    LaunchedEffect(track?.key) {
        loading = true
        res = track?.let { com.basa.bashtonal.data.Lyrics.get(it) }
        loading = false
    }
    GlassBox(Modifier.fillMaxSize(), shape = RoundedCornerShape(24.dp)) {
        val r = res
        when {
            loading -> Column(Modifier.align(Alignment.Center), horizontalAlignment = Alignment.CenterHorizontally) {
                TonalLoader(40.dp)
                Spacer(Modifier.height(10.dp))
                Text("Tražim tekst…", color = C.dim, fontSize = 13.sp)
            }
            r == null || r.empty -> Text("Nema teksta za ovu pjesmu", color = C.dim, fontSize = 14.sp,
                modifier = Modifier.align(Alignment.Center))
            r.synced.isNotEmpty() -> {
                val lines = r.synced
                val cur = lines.indexOfLast { it.ms <= pos + 300 }.coerceAtLeast(0)
                val st = rememberLazyListState()
                LaunchedEffect(cur) { st.animateScrollToItem(maxOf(0, cur - 2)) }
                LazyColumn(state = st, contentPadding = PaddingValues(vertical = 120.dp, horizontal = 18.dp)) {
                    itemsIndexed(lines) { i, l ->
                        val now = i == cur
                        Text(
                            l.text.ifBlank { "♪" },
                            color = if (now) Color.White else if (i < cur) C.faint else C.dim,
                            fontSize = if (now) 24.sp else 19.sp,
                            fontWeight = if (now) FontWeight.Bold else FontWeight.SemiBold,
                            lineHeight = if (now) 30.sp else 25.sp,
                            modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(10.dp))
                                .tap { PlayerHub.seek(l.ms) }.padding(vertical = 7.dp)
                        )
                    }
                }
            }
            else -> Text(
                r.plain, color = Color.White, fontSize = 17.sp, lineHeight = 25.sp,
                modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp)
            )
        }
    }
}
