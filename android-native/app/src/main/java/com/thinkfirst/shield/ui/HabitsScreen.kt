package com.thinkfirst.shield.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.thinkfirst.shield.data.RecoveryContent

@Composable
fun HabitsScreen(
    answeredMap: Map<String, Boolean>,
    onAnswerScenario: (scenarioId: String, isCorrect: Boolean) -> Unit
) {
    val options = listOf(
        Triple("avoid", "Avoid AI", "Think & do it solo"),
        Triple("guided", "Guided AI", "Try first, then get critique"),
        Triple("appropriate", "Good Use", "Supports learning safely")
    )

    LazyColumn(
        verticalArrangement = Arrangement.spacedBy(12.dp),
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp)
    ) {
        item { Spacer(modifier = Modifier.height(6.dp)) }

        item {
            DuoCard(containerColor = DuoColors.BlueSoft, borderColor = DuoColors.Blue) {
                Text("AI HABIT CHECK", fontSize = 11.sp, fontWeight = FontWeight.ExtraBold, color = DuoColors.BlueLip)
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = "Know when to skip AI vs. use it wisely",
                    fontSize = 20.sp,
                    fontWeight = FontWeight.Black,
                    color = DuoColors.Ink
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = "Earn +15 XP for every smart call (+5 XP for reflecting).",
                    fontSize = 12.sp,
                    color = DuoColors.Muted
                )
            }
        }

        items(RecoveryContent.habitScenarios, key = { it.id }) { item ->
            val savedCorrect = answeredMap[item.id]
            var localPicked by remember(item.id) { mutableStateOf<String?>(null) }
            val answered = savedCorrect != null || localPicked != null
            val wasCorrect = savedCorrect ?: (localPicked == item.bestChoice)

            DuoCard {
                Text(
                    text = item.subject.uppercase(),
                    fontSize = 10.sp,
                    fontWeight = FontWeight.ExtraBold,
                    color = DuoColors.BlueLip
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = item.situation,
                    fontSize = 14.sp,
                    lineHeight = 20.sp,
                    fontWeight = FontWeight.Bold,
                    color = DuoColors.Ink
                )
                Spacer(modifier = Modifier.height(10.dp))

                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    options.forEach { (key, title, subtitle) ->
                        val isBest = answered && key == item.bestChoice
                        val isWrongPick = answered && localPicked == key && key != item.bestChoice
                        val bg = when {
                            isBest -> DuoColors.GreenSoft
                            isWrongPick -> DuoColors.RedSoft
                            else -> Color.White
                        }
                        val border = when {
                            isBest -> DuoColors.Green
                            isWrongPick -> DuoColors.Red
                            else -> DuoColors.BorderLight
                        }

                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(14.dp))
                                .background(bg)
                                .border(2.dp, border, RoundedCornerShape(14.dp))
                                .clickable(enabled = !answered) {
                                    localPicked = key
                                    onAnswerScenario(item.id, key == item.bestChoice)
                                }
                                .padding(horizontal = 12.dp, vertical = 10.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text(title, fontSize = 13.sp, fontWeight = FontWeight.ExtraBold, color = DuoColors.Ink)
                                Text(subtitle, fontSize = 11.sp, color = DuoColors.Muted)
                            }
                        }
                    }
                }

                if (answered) {
                    Spacer(modifier = Modifier.height(10.dp))
                    Text(
                        text = if (wasCorrect) "Smart call! (+15 XP)" else "Good reflection! (+5 XP)",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = if (wasCorrect) DuoColors.GreenLip else DuoColors.AmberText
                    )
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = item.explanation,
                        fontSize = 12.sp,
                        lineHeight = 17.sp,
                        color = DuoColors.Muted
                    )
                }
            }
        }

        item { Spacer(modifier = Modifier.height(24.dp)) }
    }
}
