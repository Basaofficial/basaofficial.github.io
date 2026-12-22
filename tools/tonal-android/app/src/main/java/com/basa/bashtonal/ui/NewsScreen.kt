package com.basa.bashtonal.ui

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.basa.bashtonal.data.News
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** Poruke koje je autor poslao iz Bash Dev-a. */
@Composable
internal fun NewsScreen() {
    val ctx = LocalContext.current
    val list = News.list
    LaunchedEffect(list) { News.markRead() }
    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).statusBarsPadding()
            .padding(start = 16.dp, end = 16.dp, top = 18.dp, bottom = 16.dp)
    ) {
        Text("Obavijesti", color = Color.White, fontSize = 34.sp, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(16.dp))
        if (!News.enabled) Text("Obavijesti su isključene. Uključi ih u Postavkama.", color = C.dim, fontSize = 14.sp)
        else if (list.isEmpty()) Text("Nema obavijesti.", color = C.dim, fontSize = 14.sp)
        else list.forEach { m ->
            GlassBox(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(16.dp)) {
                    if (m.kind == "warn") Text("Važno", color = C.pink, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                    Text(m.title, color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
                    if (m.body.isNotEmpty()) Text(m.body, color = C.dim, fontSize = 14.sp, lineHeight = 20.sp)
                    Spacer(Modifier.height(6.dp))
                    Text(SimpleDateFormat("d. M. yyyy. HH:mm", Locale.getDefault()).format(Date(m.at)), color = C.faint, fontSize = 12.sp)
                    if (m.url.isNotEmpty()) {
                        Spacer(Modifier.height(10.dp))
                        GlassButton("Otvori", Ic.link) { runCatching { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(m.url))) } }
                    } else if (m.kind == "update") {
                        Spacer(Modifier.height(10.dp))
                        GlassButton("Ažuriraj", Ic.download) { Nav.go(Screen.Settings) }
                    }
                }
            }
            Spacer(Modifier.height(10.dp))
        }
    }
}
