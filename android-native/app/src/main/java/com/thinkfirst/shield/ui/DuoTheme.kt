package com.thinkfirst.shield.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

object DuoColors {
    val CanvasBg = Color(0xFFF7F9FB)
    val CardWhite = Color(0xFFFFFFFF)
    val BorderLight = Color(0xFFE2E8F0)
    val Ink = Color(0xFF0F172A)
    val Muted = Color(0xFF64748B)

    val Green = Color(0xFF58CC02)
    val GreenLip = Color(0xFF46A302)
    val GreenSoft = Color(0xFFEFFAE3)

    val Blue = Color(0xFF1CB0F6)
    val BlueLip = Color(0xFF1899D6)
    val BlueSoft = Color(0xFFE8F7FE)

    val Amber = Color(0xFFFFC800)
    val AmberLip = Color(0xFFD9A400)
    val AmberText = Color(0xFF8C6200)
    val AmberSoft = Color(0xFFFFF8DC)

    val Orange = Color(0xFFFF9600)
    val OrangeSoft = Color(0xFFFFF3E0)

    val Red = Color(0xFFFF4B4B)
    val RedLip = Color(0xFFEA2B2B)
    val RedSoft = Color(0xFFFFEFEF)
}

@Composable
fun DuoButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    containerColor: Color = DuoColors.Green,
    lipColor: Color = DuoColors.GreenLip,
    contentColor: Color = Color.White,
    enabled: Boolean = true,
    height: Dp = 50.dp
) {
    val bg = if (enabled) containerColor else Color(0xFFE2E8F0)
    val lip = if (enabled) lipColor else Color(0xFFCBD5E1)
    val txt = if (enabled) contentColor else Color(0xFF94A3B8)

    Box(
        modifier = modifier
            .height(height)
            .clip(RoundedCornerShape(16.dp))
            .background(lip)
            .clickable(
                enabled = enabled,
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
                onClick = onClick
            )
            .padding(bottom = 4.dp)
            .clip(RoundedCornerShape(14.dp))
            .background(bg),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = text,
            color = txt,
            fontSize = 14.sp,
            fontWeight = FontWeight.ExtraBold,
            letterSpacing = 0.4.sp
        )
    }
}

@Composable
fun DuoCard(
    modifier: Modifier = Modifier,
    containerColor: Color = DuoColors.CardWhite,
    borderColor: Color = DuoColors.BorderLight,
    cornerRadius: Dp = 20.dp,
    content: @Composable ColumnScope.() -> Unit
) {
    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(cornerRadius),
        color = containerColor,
        border = BorderStroke(2.dp, borderColor),
        shadowElevation = 0.dp
    ) {
        Column(modifier = Modifier.padding(16.dp), content = content)
    }
}

@Composable
fun DuoProgressBar(
    progress: Float,
    modifier: Modifier = Modifier,
    fillColor: Color = DuoColors.Green,
    trackColor: Color = Color(0xFFE2E8F0),
    height: Dp = 10.dp
) {
    val clamped = progress.coerceIn(0f, 1f)
    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(height)
            .clip(RoundedCornerShape(50))
            .background(trackColor)
    ) {
        if (clamped > 0f) {
            Box(
                modifier = Modifier
                    .fillMaxWidth(clamped)
                    .fillMaxHeight()
                    .clip(RoundedCornerShape(50))
                    .background(fillColor)
            )
        }
    }
}
