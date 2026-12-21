package com.thinkfirst.shield.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.EmojiEvents
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.LocalFireDepartment
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.Bolt
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@Composable
fun SignInScreen(
    onCreateAccount: (name: String, email: String, educationLevel: String) -> Unit
) {
    val levels = listOf("Middle School", "High School", "College", "Self-Learner")
    var name by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var selectedLevel by remember { mutableStateOf("High School") }
    var error by remember { mutableStateOf<String?>(null) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(DuoColors.CanvasBg)
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Spacer(modifier = Modifier.height(8.dp))

        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Box(
                modifier = Modifier
                    .size(44.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(DuoColors.GreenLip)
                    .padding(bottom = 3.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(DuoColors.Green),
                contentAlignment = Alignment.Center
            ) {
                Icon(Icons.Default.Shield, contentDescription = null, tint = Color.White, modifier = Modifier.size(24.dp))
            }
            Text(
                text = "ThinkFirst",
                fontSize = 26.sp,
                fontWeight = FontWeight.Black,
                color = DuoColors.Ink
            )
        }

        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(
                text = "STOP OVER-RELYING ON AI",
                fontSize = 12.sp,
                fontWeight = FontWeight.ExtraBold,
                color = DuoColors.GreenLip,
                letterSpacing = 0.8.sp
            )
            Text(
                text = "The fun, daily way to think for yourself again.",
                fontSize = 30.sp,
                lineHeight = 34.sp,
                fontWeight = FontWeight.Black,
                color = DuoColors.Ink
            )
            Text(
                text = "Block Gemini, ChatGPT & AI sites right on your phone, complete solo quests, and earn XP every day.",
                fontSize = 14.sp,
                lineHeight = 20.sp,
                color = DuoColors.Muted
            )
        }

        // Value Strip
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            MiniValueTile(Icons.Default.Bolt, DuoColors.Amber, "Earn XP", "+50 solo", Modifier.weight(1f))
            MiniValueTile(Icons.Default.LocalFireDepartment, DuoColors.Orange, "Streaks", "Daily", Modifier.weight(1f))
            MiniValueTile(Icons.Default.Favorite, DuoColors.Red, "5 Hearts", "Focus", Modifier.weight(1f))
            MiniValueTile(Icons.Default.EmojiEvents, DuoColors.Blue, "7 Ranks", "Level up", Modifier.weight(1f))
        }

        DuoCard {
            Text(
                text = "Create your ThinkFirst profile",
                fontSize = 19.sp,
                fontWeight = FontWeight.Black,
                color = DuoColors.Ink
            )
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = "Saved privately on your phone — no password required.",
                fontSize = 12.sp,
                color = DuoColors.Muted
            )

            Spacer(modifier = Modifier.height(14.dp))
            Text("YOUR NAME", fontSize = 11.sp, fontWeight = FontWeight.ExtraBold, color = DuoColors.Muted)
            Spacer(modifier = Modifier.height(4.dp))
            OutlinedTextField(
                value = name,
                onValueChange = { name = it; error = null },
                placeholder = { Text("e.g., Jordan") },
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth()
            )

            Spacer(modifier = Modifier.height(12.dp))
            Text("EMAIL (OPTIONAL)", fontSize = 11.sp, fontWeight = FontWeight.ExtraBold, color = DuoColors.Muted)
            Spacer(modifier = Modifier.height(4.dp))
            OutlinedTextField(
                value = email,
                onValueChange = { email = it },
                placeholder = { Text("student@school.edu") },
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth()
            )

            Spacer(modifier = Modifier.height(12.dp))
            Text("EDUCATION LEVEL", fontSize = 11.sp, fontWeight = FontWeight.ExtraBold, color = DuoColors.Muted)
            Spacer(modifier = Modifier.height(6.dp))
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                levels.chunked(2).forEach { pair ->
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        pair.forEach { lvl ->
                            val active = selectedLevel == lvl
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(if (active) DuoColors.BlueSoft else Color.White)
                                    .border(
                                        width = 2.dp,
                                        color = if (active) DuoColors.Blue else DuoColors.BorderLight,
                                        shape = RoundedCornerShape(12.dp)
                                    )
                                    .clickable { selectedLevel = lvl }
                                    .padding(vertical = 10.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = lvl,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = if (active) DuoColors.BlueLip else DuoColors.Ink
                                )
                            }
                        }
                    }
                }
            }

            if (error != null) {
                Spacer(modifier = Modifier.height(10.dp))
                Text(
                    text = error ?: "",
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold,
                    color = DuoColors.Red
                )
            }

            Spacer(modifier = Modifier.height(16.dp))
            DuoButton(
                text = "START LEARNING FREE (+25 XP)",
                onClick = {
                    val cleaned = name.trim()
                    if (cleaned.length < 2) {
                        error = "Please enter your name (at least 2 letters)."
                    } else {
                        onCreateAccount(cleaned, email.trim(), selectedLevel)
                    }
                },
                modifier = Modifier.fillMaxWidth()
            )
        }

        Spacer(modifier = Modifier.height(20.dp))
    }
}

@Composable
private fun MiniValueTile(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    tint: Color,
    title: String,
    subtitle: String,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(14.dp))
            .background(Color.White)
            .border(2.dp, DuoColors.BorderLight, RoundedCornerShape(14.dp))
            .padding(vertical = 10.dp, horizontal = 6.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Icon(icon, contentDescription = null, tint = tint, modifier = Modifier.size(18.dp))
        Spacer(modifier = Modifier.height(4.dp))
        Text(title, fontSize = 11.sp, fontWeight = FontWeight.ExtraBold, color = DuoColors.Ink)
        Text(subtitle, fontSize = 10.sp, color = DuoColors.Muted)
    }
}
