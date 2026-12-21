package com.thinkfirst.shield.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.thinkfirst.shield.data.RankInfo
import com.thinkfirst.shield.data.RecoveryContent

@Composable
fun ProgressScreen(
    xp: Int,
    streakDays: Int,
    rank: RankInfo,
    blockedToday: Int,
    focusMinutesTotal: Int,
    completedQuestsCount: Int,
    habitCorrectCount: Int,
    habitTotalCount: Int
) {
    val accuracyPct = if (habitTotalCount > 0) (habitCorrectCount * 100) / habitTotalCount else 0

    LazyColumn(
        verticalArrangement = Arrangement.spacedBy(12.dp),
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp)
    ) {
        item { Spacer(modifier = Modifier.height(6.dp)) }

        item {
            DuoCard(containerColor = Color.White, borderColor = DuoColors.BorderLight) {
                Text(
                    text = "LEVEL ${rank.level} · ${rank.title.uppercase()}",
                    fontSize = 11.sp,
                    fontWeight = FontWeight.ExtraBold,
                    color = DuoColors.GreenLip
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = "$xp Total XP",
                    fontSize = 28.sp,
                    fontWeight = FontWeight.Black,
                    color = DuoColors.Ink
                )
                Spacer(modifier = Modifier.height(6.dp))
                DuoProgressBar(progress = rank.progressPct / 100f, fillColor = DuoColors.Green, height = 12.dp)
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = "${rank.nextXp - xp.coerceAtMost(rank.nextXp)} XP to next rank",
                    fontSize = 12.sp,
                    color = DuoColors.Muted,
                    fontWeight = FontWeight.SemiBold
                )
            }
        }

        item {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                MetricBox("Streak", "${streakDays}d", DuoColors.Orange, Modifier.weight(1f))
                MetricBox("Blocked Today", "$blockedToday", DuoColors.Red, Modifier.weight(1f))
            }
        }

        item {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                MetricBox("Focus Time", "${focusMinutesTotal}m", DuoColors.BlueLip, Modifier.weight(1f))
                MetricBox("Quests Done", "$completedQuestsCount/${RecoveryContent.quests.size}", DuoColors.GreenLip, Modifier.weight(1f))
            }
        }

        item {
            DuoCard {
                Text("AI Habit Judgment Accuracy", fontSize = 15.sp, fontWeight = FontWeight.Black, color = DuoColors.Ink)
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = if (habitTotalCount == 0) "Answer scenarios in the Habits tab to measure your judgment." else "$accuracyPct% smart calls ($habitCorrectCount / $habitTotalCount scenarios)",
                    fontSize = 13.sp,
                    color = DuoColors.Muted
                )
                if (habitTotalCount > 0) {
                    Spacer(modifier = Modifier.height(8.dp))
                    DuoProgressBar(progress = accuracyPct / 100f, fillColor = DuoColors.Blue)
                }
            }
        }

        item {
            DuoCard(containerColor = DuoColors.GreenSoft, borderColor = DuoColors.Green) {
                Text("Independence Ranks", fontSize = 15.sp, fontWeight = FontWeight.Black, color = DuoColors.Ink)
                Spacer(modifier = Modifier.height(8.dp))
                val ranks = listOf(
                    1 to "Seedling (0 XP)",
                    2 to "Thinker (100 XP)",
                    3 to "Explorer (250 XP)",
                    4 to "Builder (450 XP)",
                    5 to "Scholar (700 XP)",
                    6 to "Strategist (1050 XP)",
                    7 to "Independent Master (1500 XP)"
                )
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    ranks.forEach { (lvl, label) ->
                        val unlocked = rank.level >= lvl
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text(
                                text = "Lv $lvl · $label",
                                fontSize = 12.sp,
                                fontWeight = if (unlocked) FontWeight.ExtraBold else FontWeight.Medium,
                                color = if (unlocked) DuoColors.GreenLip else DuoColors.Muted
                            )
                            Text(
                                text = if (lvl == rank.level) "CURRENT" else if (unlocked) "UNLOCKED" else "LOCKED",
                                fontSize = 10.sp,
                                fontWeight = FontWeight.ExtraBold,
                                color = if (lvl == rank.level) DuoColors.GreenLip else if (unlocked) DuoColors.AmberText else DuoColors.Muted
                            )
                        }
                    }
                }
            }
        }

        item { Spacer(modifier = Modifier.height(24.dp)) }
    }
}

@Composable
private fun MetricBox(
    label: String,
    value: String,
    valueColor: Color,
    modifier: Modifier = Modifier
) {
    DuoCard(modifier = modifier) {
        Text(label, fontSize = 12.sp, fontWeight = FontWeight.Bold, color = DuoColors.Muted)
        Spacer(modifier = Modifier.height(4.dp))
        Text(value, fontSize = 26.sp, fontWeight = FontWeight.Black, color = valueColor)
    }
}
