package com.basa.bashtonal.ui

import android.annotation.SuppressLint
import android.webkit.CookieManager
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import com.basa.bashtonal.data.SoundCloud
import kotlinx.coroutines.delay

/** Prijava na SoundCloudovoj stranici. Čim se pojavi njihov kolačić prijave, ekran se zatvori. */
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun ScLoginScreen() {
    LaunchedEffect(Unit) {
        while (!SoundCloud.refreshLogin()) delay(1000)
        CookieManager.getInstance().flush()
        Toast.show("Prijavljen na SoundCloud")
        if (Nav.top == Screen.ScLogin) Nav.pop()
    }
    Column(Modifier.fillMaxSize().statusBarsPadding()) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
            Icon(Ic.back, null, tint = Color.White, modifier = Modifier.size(40.dp).clip(CircleShape).tap { Nav.pop() }.padding(8.dp))
            Spacer(Modifier.width(8.dp))
            Column {
                Text("Prijava na SoundCloud", color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Bold)
                Text("Koristi e-mail i lozinku. Google ne dozvoljava prijavu unutar aplikacija.", color = C.dim, fontSize = 12.sp)
            }
        }
        AndroidView(
            modifier = Modifier.fillMaxSize().padding(horizontal = 8.dp).clip(RoundedCornerShape(18.dp)),
            factory = { ctx ->
                WebView(ctx).apply {
                    settings.javaScriptEnabled = true
                    settings.domStorageEnabled = true
                    CookieManager.getInstance().setAcceptThirdPartyCookies(this, true)
                    webViewClient = object : WebViewClient() {
                        // samo web stranice; ne otvaraj SoundCloud aplikaciju i slične linkove
                        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = request.url.scheme != "https"
                    }
                    loadUrl("https://soundcloud.com/signin")
                }
            },
            onRelease = { it.destroy() },
        )
    }
}
