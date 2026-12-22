package com.basa.bashtonal

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.ui.graphics.Color
import com.basa.bashtonal.data.Yt
import com.basa.bashtonal.play.PlayerHub
import com.basa.bashtonal.ui.Nav
import com.basa.bashtonal.ui.Screen
import com.basa.bashtonal.ui.TonalRoot

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(android.graphics.Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.dark(android.graphics.Color.TRANSPARENT),
        )
        if (Build.VERSION.SDK_INT >= 33 &&
            checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
        }
        handleShare(intent)
        setContent {
            MaterialTheme(
                colorScheme = darkColorScheme(
                    primary = Color(0xFF22D3A6),
                    surface = Color(0xFF1C1C22),
                    onSurface = Color.White,
                    surfaceContainer = Color(0xFF1C1C22),
                )
            ) {
                TonalRoot()
            }
        }
    }

    override fun onStart() {
        super.onStart()
        PlayerHub.connect(applicationContext, this)
        com.basa.bashtonal.data.News.onAppOpen(applicationContext)
        if (!resumed) {
            resumed = true
            // nastavi prekinuto skidanje i dopuni omote za auto
            runCatching { com.basa.bashtonal.dl.DownloadService.resumePending(applicationContext) }
            com.basa.bashtonal.data.Library.fillMissingCovers()
            com.basa.bashtonal.data.Follow.onAppOpen(applicationContext)
        }
    }

    companion object { private var resumed = false }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleShare(intent)
    }

    private fun handleShare(i: Intent?) {
        if (i?.action == "news") {      // dodir na obavijest od autora
            i.action = null
            Nav.playerOpen = false
            Nav.go(Screen.Settings)
            Nav.push(Screen.News)
            return
        }
        val u = i?.data
        if (i?.action == Intent.ACTION_VIEW && u?.scheme == "bashtonal") {
            i.data = null       // da se ne otvori ponovo kad se ekran okrene
            if (com.basa.bashtonal.data.Transfer.open(u)) { Nav.playerOpen = false; Nav.go(Screen.Library); Nav.push(Screen.Transfer) }
            return
        }
        if (i?.action != Intent.ACTION_SEND) return
        val text = i.getStringExtra(Intent.EXTRA_TEXT) ?: return
        val link = Yt.extractLink(text) ?: return
        Nav.go(Screen.Search)
        Nav.pendingLink = link
    }

    override fun onDestroy() {
        if (isFinishing) PlayerHub.release(this)
        super.onDestroy()
    }
}

object BuildConfigInfo {
    fun version(ctx: Context): String = runCatching {
        ctx.packageManager.getPackageInfo(ctx.packageName, 0).versionName ?: ""
    }.getOrDefault("")
}
