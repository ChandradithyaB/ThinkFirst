package com.thinkfirst.shield

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.text.TextUtils
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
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
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.BarChart
import androidx.compose.material.icons.filled.Bolt
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Explore
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.LocalFireDepartment
import androidx.compose.material.icons.filled.Logout
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.thinkfirst.shield.data.AiAppCatalog
import com.thinkfirst.shield.data.AiTarget
import com.thinkfirst.shield.data.BlockEventRecord
import com.thinkfirst.shield.data.ShieldPreferences
import com.thinkfirst.shield.service.AiBlockerAccessibilityService
import com.thinkfirst.shield.tracking.AiUsageTracker
import com.thinkfirst.shield.ui.DuoButton
import com.thinkfirst.shield.ui.DuoCard
import com.thinkfirst.shield.ui.DuoColors
import com.thinkfirst.shield.ui.HabitsScreen
import com.thinkfirst.shield.ui.PracticeScreen
import com.thinkfirst.shield.ui.ProgressScreen
import com.thinkfirst.shield.ui.SignInScreen
import kotlinx.coroutines.delay
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private const val WEB_APP_URL = "https://ais-pre-lfnrxhnn6lg4vo5g5rcwpk-86897600373.us-east1.run.app"

private enum class AppTab(val label: String, val icon: ImageVector) {
    PRACTICE("Practice", Icons.Default.Explore),
    SHIELD("Shield", Icons.Default.Shield),
    HABITS("Habits", Icons.Default.MenuBook),
    PROGRESS("Progress", Icons.Default.BarChart)
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme {
                ThinkFirstAppRoot()
            }
        }
    }
}

private fun isAccessibilityEnabled(context: Context): Boolean {
    val serviceId = "${context.packageName}/${AiBlockerAccessibilityService::class.java.canonicalName}"
    val enabled = Settings.Secure.getInt(
        context.contentResolver,
        Settings.Secure.ACCESSIBILITY_ENABLED,
        0
    )
    if (enabled != 1) return false
    val setting = Settings.Secure.getString(
        context.contentResolver,
        Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
    ) ?: return false
    val splitter = TextUtils.SimpleStringSplitter(':')
    splitter.setString(setting)
    while (splitter.hasNext()) {
        if (splitter.next().equals(serviceId, ignoreCase = true)) return true
    }
    return false
}

@Composable
private fun ThinkFirstAppRoot() {
    val context = LocalContext.current
    val prefs = remember { ShieldPreferences(context) }

    var signedIn by remember { mutableStateOf(prefs.isSignedIn()) }
    var activeTab by remember { mutableStateOf(AppTab.PRACTICE) }
    var refreshKey by remember { mutableIntStateOf(0) }
    var xpToastMessage by remember { mutableStateOf<String?>(null) }
    var accountDialogOpen by remember { mutableStateOf(false) }

    fun showToast(msg: String) {
        xpToastMessage = msg
    }

    LaunchedEffect(xpToastMessage) {
        if (xpToastMessage != null) {
            delay(2300L)
            xpToastMessage = null
        }
    }

    if (!signedIn) {
        SignInScreen(
            onCreateAccount = { name, email, level ->
                prefs.saveAccount(name, email, level)
                signedIn = true
                refreshKey += 1
                showToast("+25 XP · Welcome, $name!")
            }
        )
        return
    }

    val userName = remember(refreshKey) { prefs.getUserName().ifBlank { "Thinker" }.substringBefore(" ") }
    val xp = remember(refreshKey) { prefs.getXp() }
    val xpToday = remember(refreshKey) { prefs.getXpEarnedToday() }
    val dailyXpGoal = remember(refreshKey) { prefs.getDailyXpGoal() }
    val hearts = remember(refreshKey) { prefs.getHearts() }
    val streak = remember(refreshKey) { prefs.getStreakDays() }
    val rank = remember(refreshKey) { prefs.computeRank() }
    val soloToday = remember(refreshKey) { prefs.getSoloToday() }
    val habitsToday = remember(refreshKey) { prefs.getHabitsToday() }
    val resistedToday = remember(refreshKey) { prefs.getResistedToday() }
    val completedIds = remember(refreshKey) { prefs.getCompletedExerciseIds() }
    val habitMap = remember(refreshKey) { prefs.getHabitCorrectMap() }
    val blockedToday = remember(refreshKey) { prefs.getBlockedCountToday() }
    val focusMinutesTotal = remember(refreshKey) { prefs.getTotalFocusMinutes() }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(DuoColors.CanvasBg)
    ) {
        Column(modifier = Modifier.fillMaxSize()) {
            // Top Gamified HUD Bar
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(Color.White)
                    .statusBarsPadding()
                    .padding(horizontal = 14.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.clickable { activeTab = AppTab.PRACTICE }
                ) {
                    Box(
                        modifier = Modifier
                            .size(30.dp)
                            .clip(RoundedCornerShape(9.dp))
                            .background(DuoColors.GreenLip)
                            .padding(bottom = 2.dp)
                            .clip(RoundedCornerShape(8.dp))
                            .background(DuoColors.Green),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(Icons.Default.Shield, contentDescription = null, tint = Color.White, modifier = Modifier.size(16.dp))
                    }
                    Text("ThinkFirst", fontSize = 18.sp, fontWeight = FontWeight.Black, color = DuoColors.Ink)
                }

                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    HudCounter(Icons.Default.LocalFireDepartment, DuoColors.Orange, "$streak")
                    HudCounter(Icons.Default.Bolt, DuoColors.AmberLip, "$xp")
                    HudCounter(Icons.Default.Favorite, DuoColors.Red, "$hearts")
                    IconButton(
                        onClick = { accountDialogOpen = true },
                        modifier = Modifier.size(34.dp)
                    ) {
                        Icon(Icons.Default.Person, contentDescription = "Account", tint = DuoColors.Muted)
                    }
                }
            }
            Box(modifier = Modifier.fillMaxWidth().height(2.dp).background(DuoColors.BorderLight))

            // Main Tab Content
            Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
                when (activeTab) {
                    AppTab.PRACTICE -> PracticeScreen(
                        userName = userName,
                        rank = rank,
                        xpEarnedToday = xpToday,
                        dailyXpGoal = dailyXpGoal,
                        soloToday = soloToday,
                        habitsToday = habitsToday,
                        resistedToday = resistedToday,
                        completedIds = completedIds,
                        onCompleteQuest = { id, solo ->
                            prefs.markExerciseCompleted(id, solo)
                            refreshKey += 1
                            showToast(if (solo) "+50 XP · Solo thinking!" else "+25 XP · Quest complete!")
                        }
                    )

                    AppTab.SHIELD -> ShieldScreen(
                        prefs = prefs,
                        refreshKey = refreshKey,
                        onChanged = { msg ->
                            refreshKey += 1
                            if (msg != null) showToast(msg)
                        }
                    )

                    AppTab.HABITS -> HabitsScreen(
                        answeredMap = habitMap,
                        onAnswerScenario = { id, correct ->
                            prefs.recordHabitAnswer(id, correct)
                            refreshKey += 1
                            showToast(if (correct) "+15 XP · Smart AI habit!" else "+5 XP · Good reflection!")
                        }
                    )

                    AppTab.PROGRESS -> ProgressScreen(
                        xp = xp,
                        streakDays = streak,
                        rank = rank,
                        blockedToday = blockedToday,
                        focusMinutesTotal = focusMinutesTotal,
                        completedQuestsCount = completedIds.size,
                        habitCorrectCount = habitMap.values.count { it },
                        habitTotalCount = habitMap.size
                    )
                }
            }

            // Bottom Navigation Bar
            Box(modifier = Modifier.fillMaxWidth().height(2.dp).background(DuoColors.BorderLight))
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(Color.White)
                    .navigationBarsPadding()
                    .padding(vertical = 8.dp, horizontal = 6.dp),
                horizontalArrangement = Arrangement.SpaceEvenly
            ) {
                AppTab.entries.forEach { tab ->
                    val selected = tab == activeTab
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(14.dp))
                            .background(if (selected) DuoColors.BlueSoft else Color.Transparent)
                            .border(
                                width = if (selected) 2.dp else 0.dp,
                                color = if (selected) DuoColors.Blue else Color.Transparent,
                                shape = RoundedCornerShape(14.dp)
                            )
                            .clickable { activeTab = tab }
                            .padding(vertical = 6.dp)
                    ) {
                        Icon(
                            imageVector = tab.icon,
                            contentDescription = tab.label,
                            tint = if (selected) DuoColors.BlueLip else DuoColors.Muted,
                            modifier = Modifier.size(22.dp)
                        )
                        Text(
                            text = tab.label,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = if (selected) DuoColors.BlueLip else DuoColors.Muted
                        )
                    }
                }
            }
        }

        // Celebratory XP Toast
        val toast = xpToastMessage
        if (toast != null) {
            Box(
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .statusBarsPadding()
                    .padding(top = 62.dp)
                    .clip(RoundedCornerShape(16.dp))
                    .background(DuoColors.Amber)
                    .border(2.dp, DuoColors.AmberLip, RoundedCornerShape(16.dp))
                    .padding(horizontal = 18.dp, vertical = 9.dp)
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Icon(Icons.Default.Bolt, contentDescription = null, tint = Color(0xFF3D2800), modifier = Modifier.size(16.dp))
                    Text(toast, fontSize = 13.sp, fontWeight = FontWeight.Black, color = Color(0xFF3D2800))
                }
            }
        }
    }

    if (accountDialogOpen) {
        AlertDialog(
            onDismissRequest = { accountDialogOpen = false },
            title = { Text(prefs.getUserName().ifBlank { "ThinkFirst Account" }, fontWeight = FontWeight.Black) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = "${prefs.getEducationLevel()} · Lv ${rank.level} ${rank.title} ($xp XP)",
                        fontSize = 13.sp,
                        color = DuoColors.Muted
                    )
                    if (prefs.getUserEmail().isNotBlank()) {
                        Text(prefs.getUserEmail(), fontSize = 12.sp, color = DuoColors.Muted)
                    }
                    OutlinedButton(
                        onClick = {
                            accountDialogOpen = false
                            val browser = Intent(Intent.ACTION_VIEW, Uri.parse(WEB_APP_URL))
                            context.startActivity(browser)
                        },
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("Open Full Web App")
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { accountDialogOpen = false }) {
                    Text("Close", fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(
                    onClick = {
                        prefs.signOut()
                        accountDialogOpen = false
                        signedIn = false
                    }
                ) {
                    Icon(Icons.Default.Logout, contentDescription = null, tint = DuoColors.Red, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.size(4.dp))
                    Text("Sign Out", color = DuoColors.Red, fontWeight = FontWeight.Bold)
                }
            }
        )
    }
}

@Composable
private fun HudCounter(icon: ImageVector, tint: Color, value: String) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(2.dp)) {
        Icon(icon, contentDescription = null, tint = tint, modifier = Modifier.size(17.dp))
        Text(value, fontSize = 12.sp, fontWeight = FontWeight.Black, color = DuoColors.Ink)
    }
}

@Composable
private fun ShieldScreen(
    prefs: ShieldPreferences,
    refreshKey: Int,
    onChanged: (toast: String?) -> Unit
) {
    val context = LocalContext.current

    var usageGranted by remember { mutableStateOf(AiUsageTracker.hasUsageStatsPermission(context)) }
    var blockerAccessibility by remember { mutableStateOf(isAccessibilityEnabled(context)) }
    var overlayGranted by remember { mutableStateOf(Settings.canDrawOverlays(context)) }
    var blockerOn by remember(refreshKey) { mutableStateOf(prefs.isBlockerEnabled()) }
    var customTargets by remember(refreshKey) { mutableStateOf(prefs.getCustomTargets()) }
    var usageMap by remember { mutableStateOf(AiUsageTracker.getTodayUsageMinutesMap(context, customTargets)) }
    var focusEndsAt by remember { mutableLongStateOf(prefs.getFocusEndsAt()) }
    var remainingSec by remember { mutableIntStateOf(0) }
    var blockedToday by remember { mutableIntStateOf(prefs.getBlockedCountToday()) }
    var events by remember { mutableStateOf<List<BlockEventRecord>>(prefs.getRecentEvents()) }

    // Quick Add text bar state
    var newAppInput by remember { mutableStateOf("") }
    var newAppLimit by remember { mutableStateOf("0") }
    var addStatus by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(focusEndsAt, refreshKey) {
        while (true) {
            usageGranted = AiUsageTracker.hasUsageStatsPermission(context)
            blockerAccessibility = isAccessibilityEnabled(context)
            overlayGranted = Settings.canDrawOverlays(context)
            customTargets = prefs.getCustomTargets()
            usageMap = AiUsageTracker.getTodayUsageMinutesMap(context, customTargets)
            blockedToday = prefs.getBlockedCountToday()
            events = prefs.getRecentEvents()
            remainingSec = ((focusEndsAt - System.currentTimeMillis()) / 1000L).toInt().coerceAtLeast(0)
            delay(2000L)
        }
    }

    val allTargets: List<AiTarget> = AiAppCatalog.allTargets(customTargets)
    val totalMinutesToday = usageMap.values.sum()
    val focusActive = remainingSec > 0

    LazyColumn(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item { Spacer(modifier = Modifier.height(6.dp)) }

        // Master On/Off + Status Summary
        item {
            DuoCard(
                containerColor = if (blockerOn && blockerAccessibility) DuoColors.GreenSoft else DuoColors.AmberSoft,
                borderColor = if (blockerOn && blockerAccessibility) DuoColors.Green else DuoColors.Amber
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = if (blockerOn && blockerAccessibility) "SHIELD PROTECTION ACTIVE" else "ACTION NEEDED",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = if (blockerOn && blockerAccessibility) DuoColors.GreenLip else DuoColors.AmberText
                        )
                        Text(
                            text = if (blockerOn) "Blocking AI apps & Gemini overlay" else "Shield paused by you",
                            fontSize = 15.sp,
                            fontWeight = FontWeight.Black,
                            color = DuoColors.Ink
                        )
                    }
                    Switch(
                        checked = blockerOn,
                        onCheckedChange = {
                            blockerOn = it
                            prefs.setBlockerEnabled(it)
                            onChanged(if (it) "Shield turned ON" else "Shield paused")
                        },
                        colors = SwitchDefaults.colors(checkedTrackColor = DuoColors.Green)
                    )
                }
            }
        }

        // Permissions Checklist (with Samsung One UI Overlay Fix!)
        if (!usageGranted || !blockerAccessibility || !overlayGranted) {
            item {
                DuoCard(containerColor = Color.White, borderColor = DuoColors.Amber) {
                    Text(
                        text = "Android & Samsung Permissions",
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Black,
                        color = DuoColors.Ink
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = "Grant all 3 so Gemini (including its Google app overlay) cannot bypass the blocker on Samsung phones.",
                        fontSize = 12.sp,
                        color = DuoColors.Muted,
                        lineHeight = 17.sp
                    )
                    Spacer(modifier = Modifier.height(10.dp))
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        if (!usageGranted) {
                            OutlinedButton(
                                onClick = { context.startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)) },
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text("1. Grant Usage Access (Track AI Time)", fontWeight = FontWeight.Bold)
                            }
                        }
                        if (!blockerAccessibility) {
                            OutlinedButton(
                                onClick = { context.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) },
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text("2. Turn On Accessibility Service", fontWeight = FontWeight.Bold)
                            }
                            Text(
                                text = "Samsung tip: Settings → Apps → ThinkFirst → ⋮ → Allow restricted settings first.",
                                fontSize = 11.sp,
                                color = DuoColors.AmberText
                            )
                        }
                        if (!overlayGranted) {
                            OutlinedButton(
                                onClick = {
                                    val intent = Intent(
                                        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                                        Uri.parse("package:${context.packageName}")
                                    )
                                    context.startActivity(intent)
                                },
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text("3. Allow Display Over Other Apps (Stops Gemini)", fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                }
            }
        }

        // Always-Visible Quick Add AI App or Website Text Bar (+10 XP)
        item {
            DuoCard {
                Text(
                    text = "Quick Add AI App or Website (+10 XP)",
                    fontSize = 15.sp,
                    fontWeight = FontWeight.Black,
                    color = DuoColors.Ink
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = "Type a site (grok.com), name (DeepSeek), or Android package (com.openai.chatgpt).",
                    fontSize = 11.sp,
                    color = DuoColors.Muted
                )
                Spacer(modifier = Modifier.height(8.dp))
                OutlinedTextField(
                    value = newAppInput,
                    onValueChange = { newAppInput = it; addStatus = null },
                    placeholder = { Text("e.g., grok.com or you.com") },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(modifier = Modifier.height(8.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    OutlinedTextField(
                        value = newAppLimit,
                        onValueChange = { newAppLimit = it.filter { ch -> ch.isDigit() }.take(3) },
                        label = { Text("Limit min (0=block)") },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.weight(1f)
                    )
                    DuoButton(
                        text = "+ BLOCK",
                        onClick = {
                            val limit = newAppLimit.toIntOrNull() ?: 0
                            val added = prefs.addCustomTarget(newAppInput, limit)
                            if (added != null) {
                                newAppInput = ""
                                newAppLimit = "0"
                                addStatus = "Added ${added.name}!"
                                onChanged("+10 XP · Blocked ${added.name}!")
                            } else {
                                addStatus = "Enter an app name or domain first."
                            }
                        },
                        height = 52.dp,
                        modifier = Modifier.weight(0.85f)
                    )
                }
                if (addStatus != null) {
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(addStatus ?: "", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = DuoColors.GreenLip)
                }
            }
        }

        // Daily Stats Row
        item {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                DuoCard(modifier = Modifier.weight(1f)) {
                    Text("AI Time Today", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = DuoColors.Muted)
                    Spacer(modifier = Modifier.height(2.dp))
                    Text("${totalMinutesToday}m", fontSize = 24.sp, fontWeight = FontWeight.Black, color = DuoColors.Ink)
                }
                DuoCard(modifier = Modifier.weight(1f)) {
                    Text("Blocked Today", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = DuoColors.Muted)
                    Spacer(modifier = Modifier.height(2.dp))
                    Text("$blockedToday", fontSize = 24.sp, fontWeight = FontWeight.Black, color = DuoColors.Red)
                }
            }
        }

        // Focus Lock Timer
        item {
            DuoCard(
                containerColor = if (focusActive) DuoColors.RedSoft else Color.White,
                borderColor = if (focusActive) DuoColors.Red else DuoColors.BorderLight
            ) {
                if (focusActive) {
                    val mins = remainingSec / 60
                    val secs = remainingSec % 60
                    Text("DEEP SOLO LOCK ACTIVE", fontSize = 11.sp, fontWeight = FontWeight.ExtraBold, color = DuoColors.Red)
                    Text("%02d:%02d".format(mins, secs), fontSize = 34.sp, fontWeight = FontWeight.Black, color = DuoColors.Ink)
                    Spacer(modifier = Modifier.height(8.dp))
                    OutlinedButton(
                        onClick = {
                            prefs.clearFocusLock()
                            focusEndsAt = 0L
                            onChanged(null)
                        },
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("End Focus Lock", fontWeight = FontWeight.Bold, color = DuoColors.Red)
                    }
                } else {
                    Text("Start AI-Free Focus Session (+20 XP)", fontSize = 15.sp, fontWeight = FontWeight.Black, color = DuoColors.Ink)
                    Spacer(modifier = Modifier.height(10.dp))
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf(15, 25, 45).forEach { minutes ->
                            DuoButton(
                                text = "${minutes}m",
                                containerColor = DuoColors.Blue,
                                lipColor = DuoColors.BlueLip,
                                onClick = {
                                    prefs.startFocusLock(minutes)
                                    focusEndsAt = prefs.getFocusEndsAt()
                                    onChanged("+20 XP · ${minutes}m Focus Lock started!")
                                },
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                }
            }
        }

        item {
            Text(
                text = "Monitored AI Apps & Websites (${allTargets.size})",
                fontSize = 15.sp,
                fontWeight = FontWeight.Black,
                color = DuoColors.Ink,
                modifier = Modifier.padding(top = 4.dp)
            )
        }

        items(allTargets, key = { it.id }) { target ->
            var isBlocked by remember(refreshKey, target.id) { mutableStateOf(prefs.isBlocked(target)) }
            val usedMin = if (target.packageName.isNotBlank()) usageMap[target.packageName] ?: 0 else 0
            val limitMin = prefs.getDailyLimitMinutes(target)

            DuoCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(target.name, fontSize = 14.sp, fontWeight = FontWeight.ExtraBold, color = DuoColors.Ink)
                        val subtitle = buildString {
                            if (target.domain.isNotBlank()) append(target.domain)
                            if (target.id == "gemini") append(" + Google app overlay")
                            else if (target.packageName.isNotBlank() && target.domain.isBlank()) append(target.packageName)
                            append(" · ")
                            append(if (limitMin > 0) "${usedMin}/${limitMin}m" else if (isBlocked) "Blocked" else "Allowed")
                        }
                        Text(
                            text = subtitle,
                            fontSize = 11.sp,
                            color = if (isBlocked || focusActive) DuoColors.Red else DuoColors.Muted
                        )
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        if (target.isCustom) {
                            IconButton(
                                onClick = {
                                    prefs.removeCustomTarget(target.id)
                                    onChanged("Removed ${target.name}")
                                },
                                modifier = Modifier.size(34.dp)
                            ) {
                                Icon(Icons.Default.Delete, contentDescription = "Remove", tint = DuoColors.Muted, modifier = Modifier.size(18.dp))
                            }
                        }
                        Switch(
                            checked = isBlocked,
                            onCheckedChange = { checked ->
                                isBlocked = checked
                                prefs.setBlocked(target.id, checked)
                                onChanged(null)
                            },
                            colors = SwitchDefaults.colors(checkedTrackColor = DuoColors.Red)
                        )
                    }
                }
            }
        }

        // Blocked Attempts Log
        item {
            Text(
                text = "Recent Blocked Attempts",
                fontSize = 15.sp,
                fontWeight = FontWeight.Black,
                color = DuoColors.Ink,
                modifier = Modifier.padding(top = 6.dp)
            )
        }

        if (events.isEmpty()) {
            item {
                DuoCard {
                    Text(
                        text = "No blocked attempts logged yet today.",
                        color = DuoColors.Muted,
                        fontSize = 13.sp
                    )
                }
            }
        } else {
            val fmt = SimpleDateFormat("HH:mm", Locale.getDefault())
            items(events.take(12)) { ev ->
                DuoCard {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column {
                            Text(ev.targetName, fontWeight = FontWeight.ExtraBold, fontSize = 13.sp, color = DuoColors.Ink)
                            Text(ev.reason, fontSize = 11.sp, color = DuoColors.Red, fontWeight = FontWeight.Bold)
                        }
                        Text(fmt.format(Date(ev.timestampMillis)), fontSize = 11.sp, color = DuoColors.Muted)
                    }
                }
            }
        }

        item { Spacer(modifier = Modifier.height(24.dp)) }
    }
}
