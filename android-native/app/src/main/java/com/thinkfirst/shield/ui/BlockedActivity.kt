package com.thinkfirst.shield.ui

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.thinkfirst.shield.MainActivity
import kotlinx.coroutines.delay

class BlockedActivity : ComponentActivity() {
    companion object {
        const val EXTRA_TARGET_NAME = "target_name"
        const val EXTRA_REASON = "reason"
        const val EXTRA_BLOCKED_TODAY = "blocked_today"
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val targetName = intent.getStringExtra(EXTRA_TARGET_NAME) ?: "AI App"
        val reason = intent.getStringExtra(EXTRA_REASON) ?: "Blocked by ThinkFirst Shield"
        val blockedToday = intent.getIntExtra(EXTRA_BLOCKED_TODAY, 1)

        setContent {
            MaterialTheme {
                BlockedScreen(
                    targetName = targetName,
                    reason = reason,
                    blockedToday = blockedToday,
                    onReturnToApp = {
                        val back = Intent(this, MainActivity::class.java).apply {
                            addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
                        }
                        startActivity(back)
                        finish()
                    },
                    onGoHome = {
                        val home = Intent(Intent.ACTION_MAIN).apply {
                            addCategory(Intent.CATEGORY_HOME)
                            flags = Intent.FLAG_ACTIVITY_NEW_TASK
                        }
                        startActivity(home)
                        finish()
                    }
                )
            }
        }
    }
}

@Composable
private fun BlockedScreen(
    targetName: String,
    reason: String,
    blockedToday: Int,
    onReturnToApp: () -> Unit,
    onGoHome: () -> Unit
) {
    var secondsLeft by remember { mutableIntStateOf(10) }
    var reflection by remember { mutableStateOf("") }

    LaunchedEffect(Unit) {
        while (secondsLeft > 0) {
            delay(1000L)
            secondsLeft -= 1
        }
    }

    val wordCount = reflection.trim().split(Regex("\\s+")).count { it.isNotBlank() }
    val readyToReturn = secondsLeft == 0 && wordCount >= 6

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(DuoColors.CanvasBg)
            .verticalScroll(rememberScrollState())
            .padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Box(
            modifier = Modifier
                .size(76.dp)
                .clip(CircleShape)
                .background(DuoColors.RedSoft),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = Icons.Default.Shield,
                contentDescription = null,
                tint = DuoColors.Red,
                modifier = Modifier.size(40.dp)
            )
        }

        Spacer(modifier = Modifier.height(14.dp))
        Text(
            text = reason.uppercase(),
            color = DuoColors.Red,
            fontSize = 12.sp,
            fontWeight = FontWeight.ExtraBold,
            letterSpacing = 0.8.sp
        )
        Spacer(modifier = Modifier.height(6.dp))
        Text(
            text = "Pause! $targetName is blocked",
            color = DuoColors.Ink,
            fontSize = 26.sp,
            fontWeight = FontWeight.Black,
            textAlign = TextAlign.Center
        )
        Spacer(modifier = Modifier.height(8.dp))
        Text(
            text = "Think for yourself first before reaching for AI. You already earned +10 XP for pausing this temptation!",
            color = DuoColors.Muted,
            fontSize = 14.sp,
            textAlign = TextAlign.Center,
            lineHeight = 20.sp
        )

        Spacer(modifier = Modifier.height(16.dp))
        DuoCard(
            containerColor = DuoColors.AmberSoft,
            borderColor = DuoColors.Amber
        ) {
            Column(
                modifier = Modifier.fillMaxWidth(),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Text(
                    text = "+10 XP · $blockedToday blocked today",
                    color = DuoColors.AmberText,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.ExtraBold
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = if (secondsLeft > 0) "Pause countdown: ${secondsLeft}s remaining" else "Pause complete! Write your first thought below.",
                    color = DuoColors.Ink,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold
                )
            }
        }

        Spacer(modifier = Modifier.height(16.dp))
        DuoCard {
            Text(
                text = "Your First Thought (at least 6 words)",
                color = DuoColors.Ink,
                fontSize = 13.sp,
                fontWeight = FontWeight.ExtraBold
            )
            Spacer(modifier = Modifier.height(6.dp))
            OutlinedTextField(
                value = reflection,
                onValueChange = { reflection = it },
                placeholder = { Text("What are you trying to solve yourself first?") },
                modifier = Modifier.fillMaxWidth(),
                minLines = 3,
                shape = RoundedCornerShape(14.dp)
            )
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = "$wordCount / 6 words",
                color = if (wordCount >= 6) DuoColors.GreenLip else DuoColors.Muted,
                fontSize = 12.sp,
                fontWeight = FontWeight.Bold
            )
        }

        Spacer(modifier = Modifier.height(20.dp))
        DuoButton(
            text = if (readyToReturn) "BACK TO MY OWN THINKING" else if (secondsLeft > 0) "WAIT ${secondsLeft}S..." else "WRITE ${6 - wordCount} MORE WORDS",
            onClick = onReturnToApp,
            enabled = readyToReturn,
            containerColor = DuoColors.Green,
            lipColor = DuoColors.GreenLip,
            modifier = Modifier.fillMaxWidth()
        )
        Spacer(modifier = Modifier.height(10.dp))
        OutlinedButton(
            onClick = onGoHome,
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier
                .fillMaxWidth()
                .height(46.dp)
        ) {
            Text(
                text = "Go to Home Screen",
                fontWeight = FontWeight.Bold,
                color = DuoColors.Muted
            )
        }
    }
}
