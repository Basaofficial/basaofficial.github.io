package com.basa.bashtonal.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import kotlinx.coroutines.launch
import com.basa.bashtonal.data.Library
import com.basa.bashtonal.data.Playlist
import com.basa.bashtonal.data.Stats
import com.basa.bashtonal.data.Track
import com.basa.bashtonal.dl.DlState
import com.basa.bashtonal.dl.DownloadService
import com.basa.bashtonal.play.PlayerHub

@Composable
fun LibraryScreen() {
    val pls by Library.playlists.collectAsState()
    val ver by Library.version.collectAsState()
    val all = remember(ver, pls) { Library.allTracks() }
    val downloaded = all.count { it.downloaded }

    LazyVerticalGrid(
        columns = GridCells.Fixed(2),
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 16.dp),
        horizontalArrangement = Arrangement.spacedBy(14.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        item(span = { GridItemSpan(2) }) {
            Column(Modifier.statusBarsPadding().padding(top = 18.dp)) {
                Text("Bash Tonal", color = Color.White, fontSize = 34.sp, fontWeight = FontWeight.Bold)
                Text(
                    if (all.isEmpty()) "Tvoja muzika, i u autu" else "${all.size} pjesama · $downloaded skinuto",
                    color = C.dim, fontSize = 15.sp
                )
            }
        }
        if (all.isNotEmpty()) {
            item(span = { GridItemSpan(2) }) {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    GlassButton("Pusti sve", Ic.play, filled = true) { PlayerHub.play(all) }
                    GlassButton("Nasumično", Ic.shuffle) { PlayerHub.play(all, shuffled = true) }
                }
            }
        }
        if (all.isNotEmpty()) item(span = { GridItemSpan(2) }) { SmartChips(ver) }
        if (pls.isEmpty()) {
            item(span = { GridItemSpan(2) }) { EmptyLibrary() }
        }
        items(pls, key = { it.id }) { pl -> PlaylistCard(pl, ver) }
        item(span = { GridItemSpan(2) }) { Spacer(Modifier.height(8.dp)) }
    }
}

/** Omiljene, Najslušanije, Nedavno i Duple: samo one koje nešto sadrže. */
@Composable
private fun SmartChips(ver: Long) {
    val sv by Stats.version.collectAsState()
    val list = remember(ver, sv) { Stats.kinds.map { (id, n) -> Triple(id, n, Stats.list(id).size) }.filter { it.third > 0 } }
    if (list.isEmpty()) return
    Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        list.forEach { (id, n, c) ->
            GlassButton("$n · $c", when (id) { Stats.FAV -> Ic.heart; Stats.TOP -> Ic.top; Stats.RECENT -> Ic.history; else -> Ic.copy }) {
                Nav.push(Screen.Smart(id))
            }
        }
    }
}

@Composable
fun SmartScreen(id: String) {
    val ctx = LocalContext.current
    val ver by Library.version.collectAsState()
    val sv by Stats.version.collectAsState()
    val tracks = remember(ver, sv, id) { Stats.list(id) }
    LazyColumn(Modifier.fillMaxSize().statusBarsPadding(), contentPadding = PaddingValues(bottom = 16.dp)) {
        item {
            Column(Modifier.padding(horizontal = 16.dp, vertical = 12.dp)) {
                RoundIcon(Ic.back) { Nav.pop() }
                Spacer(Modifier.height(14.dp))
                Text(Stats.title(id), color = Color.White, fontSize = 30.sp, fontWeight = FontWeight.Bold)
                Text(if (id == Stats.DUP) "Ista pjesma više puta. Višak možeš obrisati ovdje." else "${tracks.size} pjesama", color = C.dim, fontSize = 14.sp)
                Spacer(Modifier.height(14.dp))
                if (tracks.isEmpty()) Text("Još nema pjesama", color = C.dim, fontSize = 14.sp)
                else if (id != Stats.DUP) Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    GlassButton("Pusti", Ic.play, filled = true) { PlayerHub.play(tracks) }
                    GlassButton("Nasumično", Ic.shuffle) { PlayerHub.play(tracks, shuffled = true) }
                }
            }
        }
        itemsIndexed(tracks, key = { _, t -> t.key }) { i, t ->
            Box(Modifier.padding(horizontal = 8.dp)) {
                TrackRow(t, i, DownloadService.stateOf(t.key).value, onClick = { PlayerHub.play(tracks, i) }) {
                    if (id == Stats.DUP) {
                        var ask by remember(t.key) { mutableStateOf(false) }
                        Text(if (ask) "Obriši?" else "", color = C.pink, fontSize = 12.sp)
                        Icon(Ic.delete, "Obriši", tint = if (ask) C.pink else C.dim, modifier = Modifier.size(40.dp).clip(CircleShape).tap {
                            if (!ask) ask = true else { Library.removeTrack(ctx, t.key); Toast.show("Obrisano") }
                        }.padding(9.dp))
                    } else Icon(Ic.heart, "Omiljena", tint = if (Stats.isFav(t.key)) C.pink else C.faint,
                        modifier = Modifier.size(40.dp).clip(CircleShape).tap { Stats.setFav(t.key, !Stats.isFav(t.key)) }.padding(9.dp))
                }
            }
        }
    }
}

@Composable
private fun EmptyLibrary() {
    GlassBox(Modifier.fillMaxWidth().padding(top = 8.dp)) {
        Column(Modifier.padding(22.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Box(Modifier.size(64.dp).clip(CircleShape).background(C.accent), contentAlignment = Alignment.Center) {
                Icon(Ic.note, null, tint = Color.White, modifier = Modifier.size(32.dp))
            }
            Spacer(Modifier.height(14.dp))
            Text("Biblioteka je prazna", color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.SemiBold)
            Spacer(Modifier.height(6.dp))
            Text(
                "Potraži pjesmu ili zalijepi link YouTube, YouTube Music ili Spotify playliste. " +
                    "Možeš i podijeliti link iz YouTube aplikacije direktno u Bash Tonal.",
                color = C.dim, fontSize = 14.sp, lineHeight = 20.sp,
                textAlign = androidx.compose.ui.text.style.TextAlign.Center,
            )
            Spacer(Modifier.height(16.dp))
            GlassButton("Traži muziku", Ic.search, filled = true) { Nav.go(Screen.Search) }
        }
    }
}

@Composable
private fun PlaylistCard(pl: Playlist, ver: Long) {
    val tracks = remember(pl, ver) { Library.tracksOf(pl) }
    val dl = tracks.count { it.downloaded }
    Column(Modifier.tap { Nav.push(Screen.Playlist(pl.id)) }) {
        Box(Modifier.fillMaxWidth().aspectRatio(1f).glass(RoundedCornerShape(24.dp))) {
            Cover(pl.cover.ifEmpty { tracks.firstOrNull()?.thumb ?: "" }, Modifier.fillMaxSize())
            Box(
                Modifier.align(Alignment.BottomEnd).padding(10.dp).size(40.dp).clip(CircleShape)
                    .background(Color.White).tap { PlayerHub.play(tracks) },
                contentAlignment = Alignment.Center
            ) { Icon(Ic.play, null, tint = Color.Black, modifier = Modifier.size(22.dp)) }
        }
        Spacer(Modifier.height(8.dp))
        Text(pl.name, color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
        Text(
            "${tracks.size} pjesama" + if (dl > 0) " · ${if (dl == tracks.size) "skinuto" else "$dl skinuto"}" else "",
            color = C.dim, fontSize = 12.sp, maxLines = 1
        )
    }
}

@Composable
fun Cover(url: String, modifier: Modifier) {
    if (url.isEmpty()) {
        Box(modifier.background(Brush.linearGradient(listOf(C.violet, C.mint))), contentAlignment = Alignment.Center) {
            Icon(Ic.note, null, tint = Color.White.copy(alpha = 0.8f), modifier = Modifier.size(40.dp))
        }
    } else {
        AsyncImage(model = url, contentDescription = null, contentScale = ContentScale.Crop, modifier = modifier)
    }
}

/** Red s pjesmom (biblioteka, playlista, pretraga). */
@Composable
fun TrackRow(
    t: Track,
    index: Int? = null,
    dl: DlState? = null,
    onClick: () -> Unit,
    qualityOverride: String? = null,
    qualityHifi: Boolean? = null,
    trailing: @Composable (() -> Unit)? = null,
) {
    val playing = PlayerHub.currentKey == t.key
    Row(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp))
            .background(if (playing) Color(0x1FFFFFFF) else Color.Transparent)
            .tap(onClick).padding(horizontal = 8.dp, vertical = 7.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.size(50.dp)) {
            AsyncImage(
                model = if (com.basa.bashtonal.data.Covers.has(t.key)) com.basa.bashtonal.data.Covers.file(t.key) else smallThumb(t.thumb), contentDescription = null, contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxSize().clip(RoundedCornerShape(12.dp)).background(C.glassHi)
            )
            if (playing) {
                Box(Modifier.fillMaxSize().clip(RoundedCornerShape(12.dp)).background(Color(0x88000000)), contentAlignment = Alignment.Center) {
                    Icon(if (PlayerHub.isPlaying) Ic.pause else Ic.play, null, tint = Color.White, modifier = Modifier.size(20.dp))
                }
            }
        }
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(t.title, color = if (playing) C.mint else Color.White, fontSize = 15.sp, fontWeight = FontWeight.Medium,
                    maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f, fill = false).widthIn(min = 90.dp))
                val q = qualityOverride ?: t.qualityShort
                if (q.isNotEmpty()) {
                    Spacer(Modifier.width(6.dp))
                    QualityChip(q, hifi = qualityHifi ?: t.hifi)
                }
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                if (t.downloaded) {
                    Icon(Ic.download, null, tint = C.mint, modifier = Modifier.size(13.dp))
                    Spacer(Modifier.width(4.dp))
                }
                Text(
                    listOf(t.artist, t.duration).filter { it.isNotBlank() }.joinToString(" · "),
                    color = C.dim, fontSize = 13.sp, maxLines = 1, overflow = TextOverflow.Ellipsis
                )
            }
            if (t.isSoundCloud) Text("SoundCloud", color = Color(0xFFFF7A1A), fontSize = 10.sp, fontWeight = FontWeight.SemiBold, letterSpacing = 0.3.sp)
            if (dl?.error != null) Text(dl.error, color = C.pink, fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        when {
            dl?.error != null -> {
                val ctx = LocalContext.current
                Box(Modifier.size(40.dp).clip(CircleShape).tap {
                    DownloadService.enqueue(ctx, listOf(t.key), "")
                    Toast.show("Pokušavam ponovo…")
                }, contentAlignment = Alignment.Center) {
                    Icon(Ic.retry, null, tint = C.pink, modifier = Modifier.size(22.dp))
                }
            }
            dl != null && dl.error == null -> Box(Modifier.size(40.dp), contentAlignment = Alignment.Center) {
                if (dl.progress < 0f) CircularProgressIndicator(Modifier.size(20.dp), color = C.dim, strokeWidth = 2.dp)
                else CircularProgressIndicator(progress = { dl.progress }, modifier = Modifier.size(22.dp), color = C.mint,
                    strokeWidth = 2.5.dp, trackColor = Color(0x22FFFFFF))
            }
            trailing != null -> trailing()
        }
    }
}

/** Mala oznaka formata i bitratea pored naziva pjesme. */
@Composable
fun QualityChip(text: String, hifi: Boolean) {
    Text(
        text, maxLines = 1, overflow = TextOverflow.Ellipsis, fontSize = 10.sp, fontWeight = FontWeight.SemiBold,
        color = if (hifi) Color(0xFF05060A) else C.dim,
        modifier = Modifier.clip(RoundedCornerShape(6.dp))
            .background(if (hifi) C.accent else Brush.linearGradient(listOf(Color(0x22FFFFFF), Color(0x22FFFFFF))))
            .padding(horizontal = 6.dp, vertical = 2.dp)
    )
}

@Composable
fun PlaylistScreen(id: String) {
    val ctx = LocalContext.current
    val refreshScope = androidx.compose.runtime.rememberCoroutineScope()
    val pls by Library.playlists.collectAsState()
    val ver by Library.version.collectAsState()
    val dls by DownloadService.state.collectAsState()
    val pl = pls.firstOrNull { it.id == id }
    if (pl == null) {
        androidx.compose.runtime.LaunchedEffect(Unit) { Nav.pop() }
        return
    }
    val tracks = remember(pl, ver) { Library.tracksOf(pl) }
    val notDl = tracks.filter { !it.downloaded }
    val dlCount = tracks.size - notDl.size
    val active = tracks.count { dls[it.key]?.error == null && dls.containsKey(it.key) }
    var menu by remember { mutableStateOf(false) }
    var confirmDelete by remember { mutableStateOf(false) }

    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 16.dp)) {
        item {
            Box(Modifier.fillMaxWidth()) {
                // velika slika s prelazom u pozadinu
                Box(Modifier.fillMaxWidth().height(340.dp)) {
                    Cover(pl.cover.ifEmpty { tracks.firstOrNull()?.thumb ?: "" }, Modifier.fillMaxSize())
                    Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color(0x33000000), Color(0x00000000), Color(0xEE05060A)))))
                }
                Row(Modifier.statusBarsPadding().padding(12.dp).fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    RoundIcon(Ic.back) { Nav.pop() }
                    Box {
                        RoundIcon(Ic.more) { menu = true }
                        DropdownMenu(expanded = menu, onDismissRequest = { menu = false }) {
                            if (pl.source.isNotEmpty()) DropdownMenuItem(text = { Text("Osvježi playlistu") }, onClick = {
                                menu = false
                                Toast.show("Provjeravam nove pjesme…")
                                refreshScope.launch {
                                    val n = runCatching { com.basa.bashtonal.data.Refresh.playlist(ctx, pl) }
                                    Toast.show(n.fold({ if (it == 0) "Nema novih pjesama" else "$it novih pjesama, skidam ih" }, { "Ne mogu osvježiti: ${friendly(it)}" }))
                                }
                            })
                            if (pl.source.isNotEmpty()) DropdownMenuItem(text = { Text(if (pl.follow) "Prestani pratiti" else "Prati playlistu") }, onClick = {
                                menu = false
                                Library.setFollow(pl.id, !pl.follow)
                                com.basa.bashtonal.data.Follow.schedule(ctx.applicationContext)
                                Toast.show(if (pl.follow) "Više ne pratiš ovu playlistu" else "Nove pjesme će se same skidati")
                            })
                            if (dlCount > 0) DropdownMenuItem(text = { Text("Obriši skinute fajlove") }, onClick = {
                                menu = false
                                tracks.filter { it.downloaded }.forEach { Library.deleteFile(ctx, it.key) }
                                Toast.show("Fajlovi obrisani, pjesme ostaju u playlisti")
                            })
                            if (active > 0) DropdownMenuItem(text = { Text("Prekini skidanje") }, onClick = {
                                menu = false; DownloadService.cancelAll(ctx)
                            })
                            DropdownMenuItem(text = { Text("Obriši playlistu") }, onClick = { menu = false; confirmDelete = true })
                        }
                    }
                }
                Column(Modifier.align(Alignment.BottomStart).padding(horizontal = 20.dp)) {
                    Text(pl.name, color = Color.White, fontSize = 28.sp, fontWeight = FontWeight.Bold, maxLines = 2, overflow = TextOverflow.Ellipsis)
                    Text(
                        (if (pl.follow) "Pratiš · " else "") + "${tracks.size} pjesama · " + when {
                            active > 0 -> "skidam $active…"
                            dlCount == tracks.size && tracks.isNotEmpty() -> "sve skinuto, radi bez interneta"
                            else -> "$dlCount skinuto"
                        },
                        color = C.dim, fontSize = 14.sp
                    )
                }
            }
        }
        item {
            Row(Modifier.padding(horizontal = 16.dp, vertical = 14.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                GlassButton("Pusti", Ic.play, filled = true) { PlayerHub.play(tracks) }
                GlassButton("Nasumično", Ic.shuffle) { PlayerHub.play(tracks, shuffled = true) }
                if (notDl.isNotEmpty() && active == 0) GlassButton("Skini (${notDl.size})", Ic.download) {
                    DownloadService.enqueue(ctx, notDl.map { it.key }, pl.id)
                    Toast.show("Skidam ${notDl.size} pjesama (${com.basa.bashtonal.data.Settings.format.value.uppercase()}) u Music/Bash Tonal/${pl.name}")
                }
            }
        }
        if (confirmDelete) item {
            GlassBox(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 6.dp), strong = true) {
                Column(Modifier.padding(16.dp)) {
                    Text("Obrisati \"${pl.name}\"?", color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
                    Text("Možeš obrisati i skinute fajlove s telefona.", color = C.dim, fontSize = 13.sp)
                    Spacer(Modifier.height(12.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        GlassButton("Samo playlistu") { Library.deletePlaylist(ctx, pl.id, false); Nav.pop() }
                        GlassButton("I fajlove", filled = true) { Library.deletePlaylist(ctx, pl.id, true); Nav.pop() }
                    }
                    Spacer(Modifier.height(6.dp))
                    Text("Odustani", color = C.dim, fontSize = 13.sp, modifier = Modifier.tap { confirmDelete = false }.padding(6.dp))
                }
            }
        }
        itemsIndexed(tracks, key = { _, t -> t.key }) { i, t ->
            Box(Modifier.padding(horizontal = 8.dp)) {
                var rowMenu by remember { mutableStateOf(false) }
                TrackRow(t, i, DownloadService.stateOf(t.key).value, onClick = { PlayerHub.play(tracks, i) }) {
                    Box {
                        Icon(Ic.more, null, tint = C.dim, modifier = Modifier.size(40.dp).clip(CircleShape).tap { rowMenu = true }.padding(9.dp))
                        DropdownMenu(expanded = rowMenu, onDismissRequest = { rowMenu = false }) {
                            DropdownMenuItem(text = { Text(if (Stats.isFav(t.key)) "Ukloni iz omiljenih" else "Dodaj u omiljene") }, onClick = {
                                rowMenu = false; Stats.setFav(t.key, !Stats.isFav(t.key))
                            })
                            DropdownMenuItem(text = { Text("Pusti sljedeće") }, onClick = { rowMenu = false; PlayerHub.playNext(t); Toast.show("Ide sljedeće") })
                            if (!t.downloaded) DropdownMenuItem(text = { Text("Skini") }, onClick = {
                                rowMenu = false; DownloadService.enqueue(ctx, listOf(t.key), pl.id)
                            })
                            else DropdownMenuItem(text = { Text("Obriši fajl") }, onClick = { rowMenu = false; Library.deleteFile(ctx, t.key) })
                            DropdownMenuItem(text = { Text("Ukloni iz playliste") }, onClick = { rowMenu = false; Library.removeFromPlaylist(pl.id, t.key) })
                        }
                    }
                }
            }
        }
    }
}
