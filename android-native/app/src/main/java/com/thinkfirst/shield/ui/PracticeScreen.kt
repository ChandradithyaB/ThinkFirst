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
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.Bolt
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Lightbulb
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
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
import com.thinkfirst.shield.data.RankInfo
import com.thinkfirst.shield.data.RecoveryContent
import com.thinkfirst.shield.data.RecoveryQuest

@Composable
fun PracticeScreen(
    userName: String,
    rank: RankInfo,
    xpEarnedToday: Int,
    dailyXpGoal: Int,
    soloToday: Int,
    habitsToday: Int,
    resistedToday: Int,
    completedIds: Set<String>,
    onCompleteQuest: (questId: String, solo: Boolean) -> Unit
) {
    var activeQuest by remember { mutableStateOf<RecoveryQuest?>(null) }

    val selected = activeQuest
    if (selected != null) {
        QuestExerciseView(
            quest = selected,
            onBack = { activeQuest = null },
            onSubmit = { usedHint ->
                onCompleteQuest(selected.id, !usedHint)
                activeQuest = null
            }
        )
        return
    }

    val nextQuest = RecoveryContent.quests.firstOrNull { !completedIds.contains(it.id) }
        ?: RecoveryContent.quests.first()
    val dailyPct = (xpEarnedToday.toFloat() / dailyXpGoal.coerceAtLeast(1).toFloat()).coerceIn(0f, 1f)

    LazyColumn(
        verticalArrangement = Arrangement.spacedBy(12.dp),
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp)
    ) {
        item { Spacer(modifier = Modifier.height(6.dp)) }

        // Hero Greeting & XP Card
        item {
            DuoCard(
                containerColor = Color.White,
                borderColor = DuoColors.BorderLight
            ) {
                Text(
                    text = "HEY ${userName.uppercase()} · LV ${rank.level}: ${rank.title.uppercase()}",
                    fontSize = 11.sp,
                    fontWeight = FontWeight.ExtraBold,
                    color = DuoColors.GreenLip,
                    letterSpacing = 0.6.sp
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = "Rebuild your solo thinking.",
                    fontSize = 24.sp,
                    fontWeight = FontWeight.Black,
                    color = DuoColors.Ink
                )
                Spacer(modifier = Modifier.height(8.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(
                        text = "Daily XP Goal",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = DuoColors.Muted
                    )
                    Text(
                        text = "$xpEarnedToday / $dailyXpGoal XP",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = DuoColors.AmberText
                    )
                }
                Spacer(modifier = Modifier.height(6.dp))
                DuoProgressBar(progress = dailyPct, fillColor = DuoColors.Amber)
                Spacer(modifier = Modifier.height(14.dp))
                DuoButton(
                    text = "START NEXT QUEST (+50 XP)",
                    onClick = { activeQuest = nextQuest },
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }

        // Daily Quests Card
        item {
            DuoCard {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Icon(Icons.Default.Bolt, contentDescription = null, tint = DuoColors.Amber, modifier = Modifier.size(18.dp))
                    Text("Daily Quests", fontSize = 16.sp, fontWeight = FontWeight.Black, color = DuoColors.Ink)
                }
                Spacer(modifier = Modifier.height(10.dp))
                QuestProgressRow("Earn $dailyXpGoal XP today", xpEarnedToday, dailyXpGoal)
                Spacer(modifier = Modifier.height(8.dp))
                QuestProgressRow("Finish 1 quest solo (no hint)", soloToday, 1)
                Spacer(modifier = Modifier.height(8.dp))
                QuestProgressRow("Answer 2 AI habit scenarios", habitsToday, 2)
                Spacer(modifier = Modifier.height(8.dp))
                QuestProgressRow("Block or pause 1 AI temptation", resistedToday, 1)
            }
        }

        // Winding Recovery Path Header
        item {
            DuoCard(
                containerColor = DuoColors.Green,
                borderColor = DuoColors.GreenLip
            ) {
                Text(
                    text = "UNIT 1 · RECOVERY SPRINT",
                    fontSize = 11.sp,
                    fontWeight = FontWeight.ExtraBold,
                    color = Color.White.copy(alpha = 0.85f),
                    letterSpacing = 0.8.sp
                )
                Spacer(modifier = Modifier.height(2.dp))
                Text(
                    text = "Tap the green node to train your brain solo",
                    fontSize = 15.sp,
                    fontWeight = FontWeight.Black,
                    color = Color.White
                )
            }
        }

        // Winding Path Nodes
        item {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 6.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                val offsets = listOf(0.dp, 46.dp, 0.dp, (-46).dp, 0.dp, 46.dp)
                RecoveryContent.quests.forEachIndexed { idx, quest ->
                    val completed = completedIds.contains(quest.id)
                    val isCurrent = quest.id == nextQuest.id && !completed
                    val offsetDp = offsets[idx % offsets.size]

                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(start = if (offsetDp > 0.dp) offsetDp * 2 else 0.dp, end = if (offsetDp < 0.dp) (-offsetDp) * 2 else 0.dp),
                        horizontalArrangement = Arrangement.Center,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            modifier = Modifier.clickable { activeQuest = quest }
                        ) {
                            val circleBg = when {
                                completed -> DuoColors.Amber
                                isCurrent -> DuoColors.Green
                                else -> DuoColors.Blue
                            }
                            val circleLip = when {
                                completed -> DuoColors.AmberLip
                                isCurrent -> DuoColors.GreenLip
                                else -> DuoColors.BlueLip
                            }
                            Box(
                                modifier = Modifier
                                    .size(if (isCurrent) 72.dp else 62.dp)
                                    .clip(CircleShape)
                                    .background(circleLip)
                                    .padding(bottom = 5.dp)
                                    .clip(CircleShape)
                                    .background(circleBg),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(
                                    imageVector = if (completed) Icons.Default.Check else Icons.Default.PlayArrow,
                                    contentDescription = quest.title,
                                    tint = if (completed) DuoColors.AmberText else Color.White,
                                    modifier = Modifier.size(30.dp)
                                )
                            }
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(
                                text = quest.title,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.ExtraBold,
                                color = DuoColors.Ink
                            )
                            Text(
                                text = when {
                                    completed -> "Completed · Replay"
                                    isCurrent -> "START · +50 XP"
                                    else -> quest.domain
                                },
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                color = when {
                                    completed -> DuoColors.AmberText
                                    isCurrent -> DuoColors.GreenLip
                                    else -> DuoColors.Muted
                                }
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
private fun QuestProgressRow(label: String, current: Int, target: Int) {
    val done = current >= target
    val pct = (current.toFloat() / target.coerceAtLeast(1).toFloat()).coerceIn(0f, 1f)
    Column {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text(
                text = label,
                fontSize = 12.sp,
                fontWeight = FontWeight.Bold,
                color = if (done) DuoColors.GreenLip else DuoColors.Ink
            )
            Text(
                text = if (done) "DONE" else "$current/$target",
                fontSize = 11.sp,
                fontWeight = FontWeight.ExtraBold,
                color = if (done) DuoColors.GreenLip else DuoColors.Muted
            )
        }
        Spacer(modifier = Modifier.height(4.dp))
        DuoProgressBar(
            progress = pct,
            fillColor = if (done) DuoColors.Green else DuoColors.Blue,
            height = 7.dp
        )
    }
}

@Composable
private fun QuestExerciseView(
    quest: RecoveryQuest,
    onBack: () -> Unit,
    onSubmit: (usedHint: Boolean) -> Unit
) {
    var draft by remember { mutableStateOf("") }
    var showHint by remember { mutableStateOf(false) }

    val words = draft.trim().split(Regex("\\s+")).count { it.isNotBlank() }
    val ready = words >= quest.soloTargetWords

    LazyColumn(
        verticalArrangement = Arrangement.spacedBy(12.dp),
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp)
    ) {
        item {
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onBack) {
                    Icon(Icons.Default.ArrowBack, contentDescription = "Back", tint = DuoColors.Ink)
                }
                Column {
                    Text(quest.domain.uppercase(), fontSize = 10.sp, fontWeight = FontWeight.ExtraBold, color = DuoColors.BlueLip)
                    Text(quest.title, fontSize = 18.sp, fontWeight = FontWeight.Black, color = DuoColors.Ink)
                }
            }
        }

        item {
            DuoCard(containerColor = DuoColors.BlueSoft, borderColor = DuoColors.Blue) {
                Text("YOUR CHALLENGE", fontSize = 11.sp, fontWeight = FontWeight.ExtraBold, color = DuoColors.BlueLip)
                Spacer(modifier = Modifier.height(6.dp))
                Text(quest.prompt, fontSize = 15.sp, lineHeight = 22.sp, fontWeight = FontWeight.Bold, color = DuoColors.Ink)
            }
        }

        item {
            DuoCard {
                OutlinedTextField(
                    value = draft,
                    onValueChange = { draft = it },
                    placeholder = { Text("Write your own thinking first — no AI!") },
                    modifier = Modifier.fillMaxWidth(),
                    minLines = 6,
                    shape = RoundedCornerShape(14.dp)
                )
                Spacer(modifier = Modifier.height(8.dp))
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(
                        text = "$words / ${quest.soloTargetWords} words",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = if (ready) DuoColors.GreenLip else DuoColors.Muted
                    )
                    Text(
                        text = if (showHint) "Guided (+25 XP)" else "Solo Bonus (+50 XP + 1 Heart)",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = if (showHint) DuoColors.AmberText else DuoColors.GreenLip
                    )
                }
            }
        }

        item {
            if (showHint) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .background(DuoColors.AmberSoft)
                        .border(2.dp, DuoColors.Amber, RoundedCornerShape(16.dp))
                        .padding(14.dp)
                ) {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.Top) {
                        Icon(Icons.Default.Lightbulb, contentDescription = null, tint = DuoColors.AmberLip, modifier = Modifier.size(18.dp))
                        Text(quest.hintText, fontSize = 13.sp, lineHeight = 19.sp, color = DuoColors.Ink)
                    }
                }
            } else {
                OutlinedButton(
                    onClick = { showHint = true },
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Icon(Icons.Default.Lightbulb, contentDescription = null, tint = DuoColors.AmberLip, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.size(6.dp))
                    Text("Need a tiny nudge? (reduces bonus to +25 XP)", fontSize = 12.sp, color = DuoColors.Ink)
                }
            }
        }

        item {
            DuoButton(
                text = if (ready) {
                    if (showHint) "COMPLETE QUEST (+25 XP)" else "COMPLETE SOLO (+50 XP)"
                } else {
                    "WRITE ${quest.soloTargetWords - words} MORE WORDS"
                },
                onClick = { onSubmit(showHint) },
                enabled = ready,
                modifier = Modifier.fillMaxWidth()
            )
            Spacer(modifier = Modifier.height(24.dp))
        }
    }
}
