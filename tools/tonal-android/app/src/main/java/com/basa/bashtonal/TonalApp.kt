package com.basa.bashtonal

import android.app.Application
import com.basa.bashtonal.data.Library
import com.basa.bashtonal.data.Settings
import com.basa.bashtonal.data.Yt

class TonalApp : Application() {
    override fun onCreate() {
        super.onCreate()
        Settings.init(this)
        com.basa.bashtonal.data.Covers.init(this)
        com.basa.bashtonal.data.Lyrics.init(this)
        Library.init(this)
        com.basa.bashtonal.data.Stats.init(this)
        Yt.init()
        com.basa.bashtonal.data.News.init(this)
        Library.verifyFiles(this)
    }
}
