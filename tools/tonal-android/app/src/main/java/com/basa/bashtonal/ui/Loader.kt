package com.basa.bashtonal.ui

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.addPathNodes
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/** bashlab logo (tikvica s ">_"), iste putanje kao na sajtu. */
val BashlabLogo: ImageVector by lazy {
    ImageVector.Builder(defaultWidth = 64.dp, defaultHeight = 64.dp, viewportWidth = 64f, viewportHeight = 64f)
        .addPath(
            pathData = addPathNodes("M19 4h26a15 15 0 0 1 15 15v26a15 15 0 0 1-15 15H19A15 15 0 0 1 4 45V19A15 15 0 0 1 19 4z"),
            fill = null, stroke = SolidColor(Color(0xFFF5F5F7)), strokeLineWidth = 3.2f,
            strokeLineCap = StrokeCap.Round, strokeLineJoin = StrokeJoin.Round,
        )
        .addPath(
            pathData = addPathNodes("M29 20v9L19.5 46.5Q17.6 52 23 52H41Q46.4 52 44.5 46.5L35 29v-9M26.5 20H37.5"),
            fill = null, stroke = SolidColor(Color(0xFFF5F5F7)), strokeLineWidth = 3.2f,
            strokeLineCap = StrokeCap.Round, strokeLineJoin = StrokeJoin.Round,
        )
        .addPath(
            pathData = addPathNodes("M25.5 39.5l4 3-4 3M31 45.3h7"),
            fill = null, stroke = SolidColor(Color(0xFF30D985)), strokeLineWidth = 3.2f,
            strokeLineCap = StrokeCap.Round, strokeLineJoin = StrokeJoin.Round,
        )
        .build()
}

/** Loader: bashlab logo koji se vrti (koristi se i za pretragu). */
@Composable
fun TonalLoader(size: Dp) {
    val tr = rememberInfiniteTransition(label = "loader")
    val rot by tr.animateFloat(0f, 360f, infiniteRepeatable(tween(1400, easing = FastOutSlowInEasing)), label = "rot")
    val pulse by tr.animateFloat(0.9f, 1.05f, infiniteRepeatable(tween(700, easing = LinearEasing), RepeatMode.Reverse), label = "p")
    Image(
        BashlabLogo, contentDescription = null,
        modifier = Modifier.size(size).graphicsLayer { rotationZ = rot; scaleX = pulse; scaleY = pulse }
    )
}

/** Početni ekran: logo se zavrti, ispod "Tonal" i "bashlab". */
@OptIn(androidx.compose.ui.text.ExperimentalTextApi::class)
@Composable
fun Splash(onDone: () -> Unit) {
    val appear = remember { Animatable(0f) }
    val spin = remember { Animatable(0f) }
    LaunchedEffect(Unit) {
        appear.animateTo(1f, tween(450, easing = FastOutSlowInEasing))
        spin.animateTo(360f, tween(900, easing = FastOutSlowInEasing))
        kotlinx.coroutines.delay(150)
        onDone()
    }
    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Image(
                BashlabLogo, contentDescription = null,
                modifier = Modifier.size(96.dp).graphicsLayer {
                    rotationZ = spin.value
                    alpha = appear.value
                    scaleX = 0.6f + 0.4f * appear.value
                    scaleY = 0.6f + 0.4f * appear.value
                }
            )
            Spacer(Modifier.height(22.dp))
            Text(
                "Tonal",
                style = TextStyle(brush = Brush.linearGradient(listOf(C.violet, C.mint)), fontSize = 44.sp, fontWeight = FontWeight.Bold),
                modifier = Modifier.graphicsLayer { alpha = appear.value; translationY = (1f - appear.value) * 30f }
            )
            Text(
                "bashlab", color = C.dim, fontSize = 14.sp, letterSpacing = 3.sp,
                modifier = Modifier.graphicsLayer { alpha = appear.value }
            )
        }
    }
}
