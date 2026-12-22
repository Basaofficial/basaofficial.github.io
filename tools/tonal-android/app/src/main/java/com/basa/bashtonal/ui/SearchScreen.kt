package com.basa.bashtonal.ui

import androidx.compose.foundation.background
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
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.basa.bashtonal.data.Library
import com.basa.bashtonal.data.PlItem
import com.basa.bashtonal.data.Resolved
import com.basa.bashtonal.data.SoundCloud
import com.basa.bashtonal.data.Track
import com.basa.bashtonal.data.Yt
import com.basa.bashtonal.dl.DownloadService
import com.basa.bashtonal.play.PlayerHub
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.async
import kotlinx.coroutines.launch

/** Stanje pretrage ostaje i kad pređeš na drugi tab. */
private object S {
    var query by mutableStateOf("")
    var mode by mutableStateOf(0) // 0 pjesme, 1 playliste, 2 SoundCloud Hi-Fi
    var loading by mutableStateOf(false)
    var progress by mutableStateOf(0)
    var songs by mutableStateOf<List<Track>>(emptyList())
    var scSongs by mutableStateOf<List<Track>>(emptyList())
    var scChecking by mutableStateOf(false)
    var lists by mutableStateOf<List<PlItem>>(emptyList())
    /** Sljedeće stranice (null / prazno = nema više). */
    var searched = ""
    var ytNext by mutableStateOf<org.schabi.newpipe.extractor.Page?>(null)
    var scNext = ""
    var loadingMore by mutableStateOf(false)
    var moreFailed by mutableStateOf(false)
    var resolved by mutableStateOf<Resolved?>(null)
    var error by mutableStateOf<String?>(null)
    var job: Job? = null
    var moreJob: Job? = null
    var suggest by mutableStateOf<List<String>>(emptyList())
    var focused by mutableStateOf(false)
}

private fun runSearch(scope: CoroutineScope) {
    val q = S.query.trim()
    if (q.isEmpty()) return
    com.basa.bashtonal.data.Settings.addHistory(q)
    S.suggest = emptyList()
    S.job?.cancel()
    S.moreJob?.cancel()
    S.error = null
    S.loading = true
    S.progress = 0
    S.searched = q
    S.ytNext = null
    S.scNext = ""
    S.loadingMore = false
    S.moreFailed = false
    S.scChecking = false
    S.job = scope.launch {
        try {
            if (Yt.isLink(q) && SoundCloud.isLink(q)) {
                val r = SoundCloud.resolve(Yt.extractLink(q) ?: q)
                S.resolved = r
                S.loading = false
                SoundCloud.checkAll(r.tracks)
            } else if (Yt.isLink(q)) {
                S.resolved = Yt.resolve(Yt.extractLink(q) ?: q) { n -> S.progress = n }
            } else {
                S.resolved = null
                if (S.mode == 1) Yt.searchPlaylists(q).let { (l, n) -> S.lists = l; S.ytNext = n }
                else {
                    // YouTube i SoundCloud se traže istovremeno; sa SoundClouda ostaju samo lossless originali
                    S.scSongs = emptyList()
                    val login = SoundCloud.refreshLogin()
                    S.scChecking = login
                    val sc = async { if (login) runCatching { SoundCloud.search(q) }.getOrNull() else null }
                    val yt = runCatching { Yt.searchSongs(q) }
                    S.songs = yt.getOrNull()?.first ?: emptyList()
                    S.ytNext = yt.getOrNull()?.second
                    S.loading = false
                    Library.putTemp(S.songs.take(2))
                    Yt.prefetch(S.songs.take(2))
                    try {
                        sc.await()?.let { (list, n) ->
                            S.scSongs = list
                            S.scNext = n
                            SoundCloud.checkAll(list)
                        }
                    } finally {
                        S.scChecking = false
                    }
                    if (yt.isFailure && S.scSongs.none { SoundCloud.checks[it.key]?.state == SoundCloud.State.LOSSLESS })
                        throw yt.exceptionOrNull()!!
                }
            }
        } catch (e: kotlinx.coroutines.CancellationException) {
            throw e
        } catch (e: Exception) {
            S.error = friendly(e)
        } finally {
            S.loading = false
        }
    }
}

/** Sljedeća stranica kad skrolanje dođe pred kraj liste. */
private fun loadMore(scope: CoroutineScope) {
    val page = S.ytNext ?: return
    if (S.loadingMore || S.loading) return
    S.loadingMore = true
    S.moreFailed = false
    val q = S.searched
    val lists = S.mode == 1
    S.moreJob = scope.launch {
        try {
            if (lists) {
                val (l, n) = Yt.searchPlaylists(q, page)
                S.lists = (S.lists + l).distinctBy { it.url }
                S.ytNext = n
            } else {
                val (l, n) = Yt.searchSongs(q, page)
                S.songs = (S.songs + l).distinctBy { it.key }
                S.ytNext = n
                S.loadingMore = false
                if (S.scNext.isNotEmpty() && !S.scChecking) runCatching {
                    val (sc, scn) = SoundCloud.search(q, S.scNext)
                    if (q != S.searched) return@runCatching
                    S.scNext = scn
                    SoundCloud.checkAll(sc)
                    // dodaju se na kraj, da se lista ne pomjera pod prstom
                    S.songs = (S.songs + sc.filter { SoundCloud.checks[it.key]?.state == SoundCloud.State.LOSSLESS }).distinctBy { it.key }
                }
            }
        } catch (e: kotlinx.coroutines.CancellationException) {
            throw e
        } catch (e: Exception) {
            S.moreFailed = true
        } finally {
            S.loadingMore = false
        }
    }
}

@Composable
private fun MoreRow(scope: CoroutineScope, count: Int) {
    LaunchedEffect(count, S.ytNext) { if (!S.moreFailed) loadMore(scope) }
    Box(Modifier.fillMaxWidth().padding(16.dp), contentAlignment = Alignment.Center) {
        if (S.moreFailed) GlassButton("Pokušaj ponovo", Ic.down) { loadMore(scope) } else TonalLoader(26.dp)
    }
}

private fun openList(scope: CoroutineScope, p: PlItem) {
    S.job?.cancel()
    S.moreJob?.cancel()
    S.error = null
    S.loading = true
    S.progress = 0
    S.job = scope.launch {
        try {
            S.resolved = Yt.playlistFromItem(p) { n -> S.progress = n }
        } catch (e: kotlinx.coroutines.CancellationException) {
            throw e
        } catch (e: Exception) {
            S.error = friendly(e)
        } finally {
            S.loading = false
        }
    }
}

fun friendly(e: Throwable): String {
    android.util.Log.w("BashTonal", "greška", e)
    val m = e.message ?: e.javaClass.simpleName
    return when {
        e is java.net.UnknownHostException -> "Nema interneta."
        m.contains("429") || e.javaClass.simpleName.contains("ReCaptcha") -> "YouTube privremeno ograničava zahtjeve. Pokušaj za par minuta."
        m.contains("not a bot") -> "YouTube traži provjeru za ovu mrežu. Probaj preko mobilnog interneta ili drugog Wi-Fi-ja."
        m.contains("private", true) -> "Playlista je privatna."
        else -> m.take(160)
    }
}

@Composable
fun SearchScreen() {
    val scope = rememberCoroutineScope()
    val ctx = LocalContext.current
    val focus = LocalFocusManager.current
    val dls by DownloadService.state.collectAsState()
    val ver by Library.version.collectAsState()
    val history by com.basa.bashtonal.data.Settings.history.collectAsState()

    // prijedlozi dok kucaš (pola sekunde poslije zadnjeg slova)
    LaunchedEffect(S.query, S.focused) {
        val q = S.query.trim()
        if (!S.focused || q.length < 2 || Yt.isLink(q)) { S.suggest = emptyList(); return@LaunchedEffect }
        kotlinx.coroutines.delay(250)
        S.suggest = Yt.suggestions(q)
    }

    // link podijeljen iz druge aplikacije
    LaunchedEffect(Nav.pendingLink) {
        Nav.pendingLink?.let {
            S.query = it
            Nav.pendingLink = null
            runSearch(scope)
        }
    }

    Column(Modifier.fillMaxSize()) {
        Column(Modifier.statusBarsPadding().padding(start = 16.dp, end = 16.dp, top = 18.dp)) {
            Text("Traži", color = Color.White, fontSize = 34.sp, fontWeight = FontWeight.Bold)
            Spacer(Modifier.height(12.dp))
            GlassBox(Modifier.fillMaxWidth(), shape = RoundedCornerShape(18.dp), strong = true) {
                Row(Modifier.padding(horizontal = 14.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Icon(if (Yt.isLink(S.query)) Ic.link else Ic.search, null, tint = C.dim, modifier = Modifier.size(20.dp))
                    Spacer(Modifier.width(10.dp))
                    Box(Modifier.weight(1f)) {
                        if (S.query.isEmpty()) Text("Pjesma, izvođač ili link (YouTube, Spotify, SoundCloud)", color = C.faint, fontSize = 15.sp, maxLines = 1)
                        BasicTextField(
                            value = S.query,
                            onValueChange = { S.query = it },
                            singleLine = true,
                            textStyle = TextStyle(color = Color.White, fontSize = 15.sp),
                            cursorBrush = SolidColor(C.mint),
                            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                            keyboardActions = KeyboardActions(onSearch = { focus.clearFocus(); runSearch(scope) }),
                            modifier = Modifier.fillMaxWidth()
                                .onFocusChanged { S.focused = it.isFocused },
                        )
                    }
                    if (S.query.isNotEmpty()) Icon(Ic.close, null, tint = C.dim,
                        modifier = Modifier.size(28.dp).clip(CircleShape).tap { S.query = ""; S.resolved = null }.padding(4.dp))
                }
            }
            Spacer(Modifier.height(10.dp))
            if (!Yt.isLink(S.query)) Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Seg("Pjesme", S.mode == 0) { S.mode = 0; if (S.query.isNotBlank()) runSearch(scope) }
                Seg("Playliste", S.mode == 1) { S.mode = 1; if (S.query.isNotBlank()) runSearch(scope) }
            }
        }

        Box(Modifier.weight(1f).fillMaxWidth()) {
            val res = S.resolved
            val showHistory = S.focused && S.query.isBlank() && history.isNotEmpty()
            val showSuggest = S.focused && S.suggest.isNotEmpty() && !S.loading
            when {
                showHistory || showSuggest -> LazyColumn(contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp)) {
                    if (showHistory) item {
                        Text("ZADNJE PRETRAGE", color = C.dim, fontSize = 11.sp, fontWeight = FontWeight.SemiBold,
                            letterSpacing = 1.sp, modifier = Modifier.padding(8.dp))
                    }
                    items(if (showSuggest) S.suggest else history) { q ->
                        Row(
                            Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp))
                                .tap { S.query = q; focus.clearFocus(); runSearch(scope) }.padding(10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Icon(if (showSuggest) Ic.search else Ic.history, null, tint = C.dim, modifier = Modifier.size(18.dp))
                            Spacer(Modifier.width(12.dp))
                            Text(q, color = Color.White, fontSize = 15.sp, maxLines = 1, overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(1f))
                            if (!showSuggest) Icon(Ic.close, null, tint = C.faint,
                                modifier = Modifier.size(28.dp).clip(CircleShape)
                                    .tap { com.basa.bashtonal.data.Settings.removeHistory(q) }.padding(6.dp))
                            else Icon(Ic.back, null, tint = C.faint, modifier = Modifier.size(16.dp).graphicsLayer { rotationZ = 45f })
                        }
                    }
                }
                S.loading -> Column(Modifier.align(Alignment.Center), horizontalAlignment = Alignment.CenterHorizontally) {
                    TonalLoader(56.dp)
                    Spacer(Modifier.height(10.dp))
                    Text(if (S.progress > 0) "Učitano ${S.progress} pjesama…" else "Tražim…", color = C.dim, fontSize = 14.sp)
                }
                S.error != null -> Text(S.error ?: "", color = C.pink, fontSize = 14.sp,
                    modifier = Modifier.align(Alignment.Center).padding(24.dp))
                res != null -> ResolvedView(res, dls, ver)
                S.mode == 1 && S.lists.isNotEmpty() -> LazyColumn(contentPadding = PaddingValues(12.dp)) {
                    items(S.lists, key = { it.url }) { p -> PlRow(p) { openList(scope, p) } }
                    if (S.ytNext != null) item(key = "more") { MoreRow(scope, S.lists.size) }
                }
                S.mode == 0 && (S.songs.isNotEmpty() || S.scSongs.isNotEmpty() || S.scChecking) -> {
                  // lossless sa SoundClouda idu na vrh, ostalo sa SoundClouda se ne prikazuje
                  val scHits = S.scSongs.filter { SoundCloud.checks[it.key]?.state == SoundCloud.State.LOSSLESS }
                  val all = (scHits + S.songs).distinctBy { it.key }
                  LazyColumn(contentPadding = PaddingValues(8.dp)) {
                    if (!SoundCloud.loggedIn) item(key = "sc-login") {
                        Row(Modifier.fillMaxWidth().tap { Nav.push(Screen.ScLogin) }.padding(horizontal = 10.dp, vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically) {
                            Text("Za lossless originale prijavi se na SoundCloud", color = C.faint, fontSize = 12.sp, modifier = Modifier.weight(1f))
                            Text("Prijavi se", color = Color(0xFFFF7A1A), fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                        }
                    }
                    if (S.scChecking) item(key = "sc-checking") {
                        Row(Modifier.fillMaxWidth().padding(horizontal = 10.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                            TonalLoader(18.dp)
                            Spacer(Modifier.width(8.dp))
                            Text("Tražim lossless originale na SoundCloudu…", color = C.faint, fontSize = 12.sp)
                        }
                    }
                    itemsIndexed(all, key = { _, t -> t.key }) { i, t ->
                        val inLib = Library.tracks[t.key]
                        val chk = if (t.isSoundCloud) SoundCloud.checks[t.key] else null
                        TrackRow(
                            inLib ?: t, i, DownloadService.stateOf(t.key).value, onClick = { PlayerHub.playSearch(all, i) },
                            qualityOverride = if (chk != null && inLib?.downloaded != true) chk.label else null,
                            qualityHifi = if (chk != null) true else null,
                        ) {
                            Row {
                                Icon(Ic.playNext, null, tint = C.dim,
                                    modifier = Modifier.size(40.dp).clip(CircleShape).tap { PlayerHub.playNext(t); Toast.show("Ide sljedeće") }.padding(9.dp))
                                if (inLib == null) Icon(Ic.add, null, tint = Color.White,
                                    modifier = Modifier.size(40.dp).clip(CircleShape).tap {
                                        val pl = Library.addToMySongs(listOf(t))
                                        DownloadService.enqueue(ctx, listOf(t.key), pl)
                                        Toast.show("Dodano u Moje pjesme, skidam…")
                                    }.padding(8.dp))
                                else Icon(Ic.check, null, tint = C.mint, modifier = Modifier.size(40.dp).padding(9.dp))
                            }
                        }
                    }
                    if (S.ytNext != null) item(key = "more") { MoreRow(scope, S.songs.size) }
                  }
                }
                else -> Hints()
            }
        }
    }
}

@Composable
private fun Seg(text: String, active: Boolean, onClick: () -> Unit) {
    Box(
        Modifier.then(if (active) Modifier.clip(RoundedCornerShape(50)).background(Color.White) else Modifier.glass(RoundedCornerShape(50)))
            .tap(onClick).padding(horizontal = 16.dp, vertical = 8.dp)
    ) { Text(text, color = if (active) Color.Black else Color.White, fontSize = 13.sp, fontWeight = FontWeight.SemiBold) }
}

@Composable
private fun Hints() {
    Column(Modifier.padding(16.dp)) {
        GlassBox(Modifier.fillMaxWidth()) {
            Column(Modifier.padding(18.dp)) {
                Text("Šta možeš ovdje", color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
                Spacer(Modifier.height(10.dp))
                listOf(
                    "Upiši naziv pjesme ili izvođača i pusti je odmah",
                    "Zalijepi link YouTube ili YouTube Music playliste i skini je cijelu",
                    "Spotify playliste i albumi: pjesme se nađu i skinu s YouTubea",
                    "Lossless originali sa SoundClouda (WAV/FLAC) se sami pojave na vrhu rezultata",
                    "U YouTube aplikaciji: Podijeli → Bash Tonal",
                ).forEach {
                    Row(Modifier.padding(vertical = 4.dp)) {
                        Box(Modifier.padding(top = 7.dp).size(6.dp).clip(CircleShape).background(C.mint))
                        Spacer(Modifier.width(10.dp))
                        Text(it, color = C.dim, fontSize = 14.sp, lineHeight = 19.sp)
                    }
                }
            }
        }
    }
}

@Composable
private fun PlRow(p: PlItem, onClick: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().padding(vertical = 5.dp).glass(RoundedCornerShape(18.dp)).tap(onClick).padding(8.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        AsyncImage(p.thumb, null, contentScale = ContentScale.Crop,
            modifier = Modifier.size(64.dp).clip(RoundedCornerShape(12.dp)).background(C.glassHi))
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(p.name, color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Medium, maxLines = 2, overflow = TextOverflow.Ellipsis)
            Text(listOf(p.uploader, if (p.count > 0) "${p.count} pjesama" else "").filter { it.isNotBlank() }.joinToString(" · "),
                color = C.dim, fontSize = 13.sp, maxLines = 1)
        }
        Icon(Ic.down, null, tint = C.dim, modifier = Modifier.size(22.dp))
    }
}

@Composable
private fun ScHeader(n: Int, total: Int, checking: Int, onDownload: () -> Unit) {
    GlassBox(Modifier.fillMaxWidth().padding(8.dp), strong = true) {
        Column(Modifier.padding(14.dp)) {
            Text("Samo pravi lossless", color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
            Text(
                "Skida se samo originalni WAV / FLAC / AIFF koji je izvođač dozvolio, bez pretvaranja. " +
                    "Pjesme bez lossless originala se ne skidaju.",
                color = C.dim, fontSize = 12.sp, lineHeight = 16.sp
            )
            Spacer(Modifier.height(10.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                if (n > 0) GlassButton("Skini lossless ($n)", Ic.download, filled = true, onClick = onDownload)
                Spacer(Modifier.width(10.dp))
                Text(
                    if (checking > 0) "Provjeravam originale… $n od $total lossless" else "$n od $total ima lossless original",
                    color = C.faint, fontSize = 12.sp
                )
            }
        }
    }
}

@Composable
private fun ScRow(t: Track, lossless: List<Track>, dls: Map<String, com.basa.bashtonal.dl.DlState>) {
    val ctx = LocalContext.current
    val chk = SoundCloud.checks[t.key]
    val ok = chk?.state == SoundCloud.State.LOSSLESS
    val lib = Library.tracks[t.key]
    Box(Modifier.alpha(if (ok || chk == null || chk.state == SoundCloud.State.CHECKING) 1f else 0.45f)) {
        TrackRow(
            lib ?: t, null, DownloadService.stateOf(t.key).value,
            onClick = {
                if (ok) PlayerHub.playSearch(lossless, lossless.indexOfFirst { it.key == t.key }.coerceAtLeast(0))
                else if (chk?.state == SoundCloud.State.LOGIN) Nav.push(Screen.ScLogin)
                else Toast.show("Ova pjesma nema lossless original")
            },
            qualityOverride = if (lib?.downloaded == true) null else (chk?.label ?: "provjeravam…"),
            qualityHifi = ok,
        ) {
            when {
                lib?.downloaded == true -> Icon(Ic.check, null, tint = C.mint, modifier = Modifier.size(40.dp).padding(9.dp))
                ok -> Icon(Ic.add, null, tint = Color.White, modifier = Modifier.size(40.dp).clip(CircleShape).tap {
                    val pl = Library.addToMySongs(listOf(t))
                    DownloadService.enqueue(ctx, listOf(t.key), pl)
                    Toast.show("Skidam lossless original…")
                }.padding(8.dp))
                chk == null || chk.state == SoundCloud.State.CHECKING ->
                    Box(Modifier.size(40.dp), contentAlignment = Alignment.Center) {
                        CircularProgressIndicator(Modifier.size(16.dp), color = C.dim, strokeWidth = 2.dp)
                    }
                else -> Unit
            }
        }
    }
}

@Composable
private fun ResolvedView(res: Resolved, dls: Map<String, com.basa.bashtonal.dl.DlState>, ver: Long) {
    val ctx = LocalContext.current
    if (res.kind == "soundcloud") { ScResolved(res, dls); return }
    LazyColumn(contentPadding = PaddingValues(start = 8.dp, end = 8.dp, bottom = 12.dp)) {
        item {
            GlassBox(Modifier.fillMaxWidth().padding(8.dp), strong = true) {
                Column(Modifier.padding(14.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Cover(res.cover, Modifier.size(84.dp).clip(RoundedCornerShape(16.dp)))
                        Spacer(Modifier.width(14.dp))
                        Column(Modifier.weight(1f)) {
                            Text(
                                when {
                                    res.kind.startsWith("spotify") -> "SPOTIFY"
                                    res.kind == "playlist" -> "YOUTUBE PLAYLISTA"
                                    else -> "PJESMA"
                                }, color = C.mint, fontSize = 11.sp, fontWeight = FontWeight.Bold
                            )
                            Text(res.title, color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Bold, maxLines = 2, overflow = TextOverflow.Ellipsis)
                            Text(listOf(res.subtitle, "${res.tracks.size} pjesama").filter { it.isNotBlank() }.joinToString(" · "),
                                color = C.dim, fontSize = 13.sp, maxLines = 1)
                        }
                    }
                    if (res.note.isNotEmpty() || res.kind.startsWith("spotify")) {
                        Spacer(Modifier.height(8.dp))
                        Text(
                            (if (res.kind.startsWith("spotify")) "Sa Spotifya se uzima spisak, a svaka pjesma se nađe na YouTubeu. " else "") + res.note,
                            color = C.faint, fontSize = 12.sp
                        )
                    }
                    Spacer(Modifier.height(12.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        GlassButton("Skini sve", Ic.download, filled = true) {
                            val id = if (res.kind == "video") Library.addToMySongs(res.tracks)
                            else Library.savePlaylist(res.title, res.cover, res.source, res.tracks)
                            DownloadService.enqueue(ctx, res.tracks.map { it.key }, id)
                            Toast.show("Sačuvano u biblioteku, skidam ${res.tracks.size} pjesama")
                        }
                        GlassButton("Sačuvaj", Ic.add) {
                            if (res.kind == "video") Library.addToMySongs(res.tracks)
                            else Library.savePlaylist(res.title, res.cover, res.source, res.tracks)
                            Toast.show("Sačuvano u biblioteku")
                        }
                        RoundIcon(Ic.play, filled = true) { if (res.kind == "video") PlayerHub.playSearch(res.tracks, 0) else PlayerHub.play(res.tracks) }
                    }
                }
            }
        }
        itemsIndexed(res.tracks, key = { _, t -> t.key }) { i, t ->
            val lib = Library.tracks[t.key]
            TrackRow(lib ?: t, i, DownloadService.stateOf(t.key).value, onClick = { if (res.kind == "video") PlayerHub.playSearch(res.tracks, i) else PlayerHub.play(res.tracks, i) })
        }
    }
}


@Composable
private fun ScResolved(res: Resolved, dls: Map<String, com.basa.bashtonal.dl.DlState>) {
    val ctx = LocalContext.current
    val lossless = res.tracks.filter { SoundCloud.checks[it.key]?.state == SoundCloud.State.LOSSLESS }
    val checking = res.tracks.count { SoundCloud.checks[it.key]?.state == SoundCloud.State.CHECKING || SoundCloud.checks[it.key] == null }
    LazyColumn(contentPadding = PaddingValues(start = 8.dp, end = 8.dp, bottom = 12.dp)) {
        item {
            GlassBox(Modifier.fillMaxWidth().padding(8.dp), strong = true) {
                Row(Modifier.padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                    Cover(res.cover, Modifier.size(84.dp).clip(RoundedCornerShape(16.dp)))
                    Spacer(Modifier.width(14.dp))
                    Column(Modifier.weight(1f)) {
                        Text("SOUNDCLOUD", color = Color(0xFFFF7A1A), fontSize = 11.sp, fontWeight = FontWeight.Bold)
                        Text(res.title, color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Bold, maxLines = 2, overflow = TextOverflow.Ellipsis)
                        Text(listOf(res.subtitle, "${res.tracks.size} pjesama").filter { it.isNotBlank() }.joinToString(" · "),
                            color = C.dim, fontSize = 13.sp, maxLines = 1)
                    }
                }
            }
        }
        item {
            ScHeader(lossless.size, res.tracks.size, checking) {
                val news = lossless.filter { Library.tracks[it.key]?.downloaded != true }
                if (news.isEmpty()) { Toast.show("Nema novih lossless pjesama"); return@ScHeader }
                val id = if (res.tracks.size == 1) Library.addToMySongs(news)
                else Library.savePlaylist(res.title, res.cover, res.source, news)
                DownloadService.enqueue(ctx, news.map { it.key }, id)
                Toast.show("Skidam ${news.size} lossless originala")
            }
        }
        itemsIndexed(res.tracks, key = { _, t -> t.key }) { _, t -> ScRow(t, lossless, dls) }
    }
}
