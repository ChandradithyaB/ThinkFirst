package com.thinkfirst.shield.data

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

data class BlockEventRecord(
    val targetName: String,
    val reason: String,
    val timestampMillis: Long
)

data class RankInfo(
    val level: Int,
    val title: String,
    val minXp: Int,
    val nextXp: Int,
    val progressPct: Int
)

class ShieldPreferences(context: Context) {
    private val prefs: SharedPreferences =
        context.getSharedPreferences("thinkfirst_shield_prefs", Context.MODE_PRIVATE)

    private fun todayKey(): String =
        SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

    private fun yesterdayKey(): String {
        val cal = Calendar.getInstance()
        cal.add(Calendar.DAY_OF_YEAR, -1)
        return SimpleDateFormat("yyyy-MM-dd", Locale.US).format(cal.time)
    }

    private fun ensureTodayCounters() {
        val savedDate = prefs.getString("last_reset_date", null)
        val current = todayKey()
        if (savedDate != current) {
            prefs.edit()
                .putString("last_reset_date", current)
                .putInt("blocked_count_today", 0)
                .putInt("xp_earned_today", 0)
                .putInt("resisted_ai_today", 0)
                .putInt("hearts", getMaxHearts())
                .putInt("solo_today", 0)
                .putInt("habits_today", 0)
                .putString("events_json", "[]")
                .apply()
        }
    }

    // --- Account / Sign-In ---
    fun isSignedIn(): Boolean = !prefs.getString("user_name", null).isNullOrBlank()

    fun getUserName(): String = prefs.getString("user_name", "") ?: ""

    fun getUserEmail(): String = prefs.getString("user_email", "") ?: ""

    fun getEducationLevel(): String = prefs.getString("user_level", "High School") ?: "High School"

    fun saveAccount(name: String, email: String, educationLevel: String) {
        val isNew = !isSignedIn()
        prefs.edit()
            .putString("user_name", name.trim())
            .putString("user_email", email.trim())
            .putString("user_level", educationLevel)
            .apply()
        if (isNew) {
            awardXp(25, 0)
        }
    }

    fun signOut() {
        prefs.edit()
            .remove("user_name")
            .remove("user_email")
            .apply()
    }

    // --- Master Shield Switch ---
    fun isBlockerEnabled(): Boolean = prefs.getBoolean("blocker_enabled", true)

    fun setBlockerEnabled(enabled: Boolean) {
        prefs.edit().putBoolean("blocker_enabled", enabled).apply()
    }

    // --- Gamification (Duolingo-style XP, Hearts, Streaks, Ranks) ---
    fun getXp(): Int = prefs.getInt("xp_total", 0)

    fun getXpEarnedToday(): Int {
        ensureTodayCounters()
        return prefs.getInt("xp_earned_today", 0)
    }

    fun getDailyXpGoal(): Int = prefs.getInt("daily_xp_goal", 100)

    fun getHearts(): Int {
        ensureTodayCounters()
        return prefs.getInt("hearts", 5)
    }

    fun getMaxHearts(): Int = 5

    fun getStreakDays(): Int = prefs.getInt("streak_days", 0)

    fun getSoloToday(): Int {
        ensureTodayCounters()
        return prefs.getInt("solo_today", 0)
    }

    fun getHabitsToday(): Int {
        ensureTodayCounters()
        return prefs.getInt("habits_today", 0)
    }

    fun getResistedToday(): Int {
        ensureTodayCounters()
        return prefs.getInt("resisted_ai_today", 0)
    }

    fun getTotalFocusMinutes(): Int = prefs.getInt("focus_minutes_total", 0)

    fun awardXp(amount: Int, heartDelta: Int = 0, resistedAi: Boolean = false) {
        ensureTodayCounters()
        val nextXp = (prefs.getInt("xp_total", 0) + amount).coerceAtLeast(0)
        val nextToday = (prefs.getInt("xp_earned_today", 0) + amount).coerceAtLeast(0)
        val nextHearts = (prefs.getInt("hearts", 5) + heartDelta).coerceIn(0, getMaxHearts())
        val nextResisted = prefs.getInt("resisted_ai_today", 0) + if (resistedAi) 1 else 0
        prefs.edit()
            .putInt("xp_total", nextXp)
            .putInt("xp_earned_today", nextToday)
            .putInt("hearts", nextHearts)
            .putInt("resisted_ai_today", nextResisted)
            .apply()
    }

    private fun bumpStreak() {
        val lastActive = prefs.getString("last_streak_date", null)
        val today = todayKey()
        if (lastActive == today) return
        val current = prefs.getInt("streak_days", 0)
        val next = if (lastActive == yesterdayKey()) current + 1 else 1
        prefs.edit()
            .putInt("streak_days", next)
            .putString("last_streak_date", today)
            .apply()
    }

    fun computeRank(): RankInfo {
        val xp = getXp()
        val ranks = listOf(
            Triple(1, "Seedling", 0 to 100),
            Triple(2, "Thinker", 100 to 250),
            Triple(3, "Explorer", 250 to 450),
            Triple(4, "Builder", 450 to 700),
            Triple(5, "Scholar", 700 to 1050),
            Triple(6, "Strategist", 1050 to 1500),
            Triple(7, "Independent Master", 1500 to 2500)
        )
        var current = ranks.first()
        for (r in ranks) {
            if (xp >= r.third.first) current = r
        }
        val minXp = current.third.first
        val nextXp = current.third.second
        val span = (nextXp - minXp).coerceAtLeast(1)
        val pct = (((xp - minXp) * 100) / span).coerceIn(0, 100)
        return RankInfo(current.first, current.second, minXp, nextXp, pct)
    }

    // --- Completed Exercises & Habit Scenarios ---
    fun getCompletedExerciseIds(): Set<String> {
        val raw = prefs.getString("completed_exercises_json", "[]") ?: "[]"
        val arr = try { JSONArray(raw) } catch (_: Exception) { JSONArray() }
        val set = mutableSetOf<String>()
        for (i in 0 until arr.length()) set.add(arr.optString(i))
        return set
    }

    fun markExerciseCompleted(id: String, solo: Boolean) {
        ensureTodayCounters()
        val set = getCompletedExerciseIds().toMutableSet()
        set.add(id)
        val arr = JSONArray()
        set.forEach { arr.put(it) }
        prefs.edit()
            .putString("completed_exercises_json", arr.toString())
            .putInt("solo_today", prefs.getInt("solo_today", 0) + if (solo) 1 else 0)
            .apply()
        bumpStreak()
        awardXp(if (solo) 50 else 25, if (solo) 1 else 0)
    }

    fun getHabitCorrectMap(): Map<String, Boolean> {
        val raw = prefs.getString("habit_answers_json", "{}") ?: "{}"
        val obj = try { JSONObject(raw) } catch (_: Exception) { JSONObject() }
        val map = mutableMapOf<String, Boolean>()
        val keys = obj.keys()
        while (keys.hasNext()) {
            val k = keys.next()
            map[k] = obj.optBoolean(k, false)
        }
        return map
    }

    fun recordHabitAnswer(scenarioId: String, isCorrect: Boolean) {
        ensureTodayCounters()
        val map = getHabitCorrectMap().toMutableMap()
        val alreadyAnswered = map.containsKey(scenarioId)
        if (!alreadyAnswered) {
            map[scenarioId] = isCorrect
            val obj = JSONObject()
            map.forEach { (k, v) -> obj.put(k, v) }
            prefs.edit()
                .putString("habit_answers_json", obj.toString())
                .putInt("habits_today", prefs.getInt("habits_today", 0) + 1)
                .apply()
            bumpStreak()
            awardXp(if (isCorrect) 15 else 5, 0)
        }
    }

    // --- Custom Blocked Apps & Websites (added via text bar) ---
    fun getCustomTargets(): List<AiTarget> {
        val raw = prefs.getString("custom_targets_json", "[]") ?: "[]"
        val arr = try { JSONArray(raw) } catch (_: Exception) { JSONArray() }
        val list = mutableListOf<AiTarget>()
        for (i in 0 until arr.length()) {
            val obj = arr.optJSONObject(i) ?: continue
            list.add(
                AiTarget(
                    id = obj.optString("id", "custom-$i"),
                    name = obj.optString("name", "Custom AI"),
                    packageName = obj.optString("packageName", ""),
                    domain = obj.optString("domain", ""),
                    defaultBlocked = obj.optInt("limit", 0) == 0,
                    defaultDailyLimitMinutes = obj.optInt("limit", 0),
                    isCustom = true
                )
            )
        }
        return list
    }

    fun addCustomTarget(rawInput: String, limitMinutes: Int): AiTarget? {
        val cleaned = rawInput.trim()
        if (cleaned.isEmpty()) return null
        val lower = cleaned.lowercase()
            .removePrefix("https://")
            .removePrefix("http://")
            .removePrefix("www.")
            .substringBefore("/")
            .substringBefore("?")
            .trim()
        if (lower.isEmpty()) return null

        val isPackage = lower.count { it == '.' } >= 2 && !lower.contains(" ")
        val isDomain = !isPackage && lower.contains(".") && !lower.contains(" ")
        val domain = when {
            isDomain -> lower
            isPackage -> ""
            else -> "$lower.com"
        }
        val pkg = if (isPackage) lower else ""
        val displayName = cleaned
            .removePrefix("https://")
            .removePrefix("http://")
            .removePrefix("www.")
            .substringBefore("/")
            .replaceFirstChar { if (it.isLowerCase()) it.titlecase(Locale.getDefault()) else it.toString() }

        val id = "custom-${System.currentTimeMillis()}"
        val target = AiTarget(
            id = id,
            name = displayName,
            packageName = pkg,
            domain = domain,
            defaultBlocked = limitMinutes == 0,
            defaultDailyLimitMinutes = limitMinutes,
            isCustom = true
        )

        val current = prefs.getString("custom_targets_json", "[]") ?: "[]"
        val arr = try { JSONArray(current) } catch (_: Exception) { JSONArray() }
        val updated = JSONArray()
        updated.put(
            JSONObject()
                .put("id", target.id)
                .put("name", target.name)
                .put("packageName", target.packageName)
                .put("domain", target.domain)
                .put("limit", limitMinutes)
        )
        for (i in 0 until arr.length()) {
            updated.put(arr.getJSONObject(i))
        }
        prefs.edit()
            .putString("custom_targets_json", updated.toString())
            .putBoolean("blocked_${target.id}", limitMinutes == 0)
            .putInt("limit_${target.id}", limitMinutes)
            .apply()
        awardXp(10, 0)
        return target
    }

    fun removeCustomTarget(id: String) {
        val current = prefs.getString("custom_targets_json", "[]") ?: "[]"
        val arr = try { JSONArray(current) } catch (_: Exception) { JSONArray() }
        val updated = JSONArray()
        for (i in 0 until arr.length()) {
            val obj = arr.optJSONObject(i) ?: continue
            if (obj.optString("id") != id) updated.put(obj)
        }
        prefs.edit()
            .putString("custom_targets_json", updated.toString())
            .remove("blocked_$id")
            .remove("limit_$id")
            .apply()
    }

    // --- Per-Target Rules ---
    fun isBlocked(target: AiTarget): Boolean =
        prefs.getBoolean("blocked_${target.id}", target.defaultBlocked)

    fun setBlocked(targetId: String, blocked: Boolean) {
        prefs.edit().putBoolean("blocked_$targetId", blocked).apply()
    }

    fun getDailyLimitMinutes(target: AiTarget): Int =
        prefs.getInt("limit_${target.id}", target.defaultDailyLimitMinutes)

    fun setDailyLimitMinutes(targetId: String, minutes: Int) {
        prefs.edit().putInt("limit_$targetId", minutes).apply()
    }

    // --- Focus Shield Timer ---
    fun getFocusEndsAt(): Long = prefs.getLong("focus_ends_at", 0L)

    fun isFocusActive(): Boolean = getFocusEndsAt() > System.currentTimeMillis()

    fun startFocusLock(durationMinutes: Int) {
        val endsAt = System.currentTimeMillis() + durationMinutes * 60_000L
        prefs.edit()
            .putLong("focus_ends_at", endsAt)
            .putInt("focus_duration_min", durationMinutes)
            .putInt("focus_minutes_total", prefs.getInt("focus_minutes_total", 0) + durationMinutes)
            .apply()
        awardXp(20, 0)
    }

    fun clearFocusLock() {
        prefs.edit().putLong("focus_ends_at", 0L).apply()
    }

    // --- Block Logs ---
    fun getBlockedCountToday(): Int {
        ensureTodayCounters()
        return prefs.getInt("blocked_count_today", 0)
    }

    fun recordBlockedEvent(targetName: String, reason: String) {
        ensureTodayCounters()
        val count = prefs.getInt("blocked_count_today", 0) + 1
        val existing = try {
            JSONArray(prefs.getString("events_json", "[]") ?: "[]")
        } catch (_: Exception) {
            JSONArray()
        }
        val updated = JSONArray()
        updated.put(
            JSONObject()
                .put("targetName", targetName)
                .put("reason", reason)
                .put("timestampMillis", System.currentTimeMillis())
        )
        val maxKeep = minOf(existing.length(), 49)
        for (i in 0 until maxKeep) {
            updated.put(existing.getJSONObject(i))
        }
        prefs.edit()
            .putInt("blocked_count_today", count)
            .putString("events_json", updated.toString())
            .apply()
        awardXp(10, 0, resistedAi = true)
    }

    fun getRecentEvents(): List<BlockEventRecord> {
        ensureTodayCounters()
        val arr = try {
            JSONArray(prefs.getString("events_json", "[]") ?: "[]")
        } catch (_: Exception) {
            JSONArray()
        }
        val list = mutableListOf<BlockEventRecord>()
        for (i in 0 until arr.length()) {
            val obj = arr.optJSONObject(i) ?: continue
            list.add(
                BlockEventRecord(
                    targetName = obj.optString("targetName", "AI App"),
                    reason = obj.optString("reason", "Blocked"),
                    timestampMillis = obj.optLong("timestampMillis", 0L)
                )
            )
        }
        return list
    }

    fun clearEvents() {
        prefs.edit().putString("events_json", "[]").apply()
    }
}
