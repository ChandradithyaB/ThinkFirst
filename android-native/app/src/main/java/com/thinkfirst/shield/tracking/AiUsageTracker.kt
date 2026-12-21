package com.thinkfirst.shield.tracking

import android.app.AppOpsManager
import android.app.usage.UsageStatsManager
import android.content.Context
import android.os.Process
import com.thinkfirst.shield.data.AiAppCatalog
import com.thinkfirst.shield.data.AiTarget
import java.util.Calendar

object AiUsageTracker {
    fun hasUsageStatsPermission(context: Context): Boolean {
        val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
        val mode = appOps.unsafeCheckOpNoThrow(
            AppOpsManager.OPSTR_GET_USAGE_STATS,
            Process.myUid(),
            context.packageName
        )
        return mode == AppOpsManager.MODE_ALLOWED
    }

    fun getTodayUsageMinutesMap(
        context: Context,
        customTargets: List<AiTarget> = emptyList()
    ): Map<String, Int> {
        if (!hasUsageStatsPermission(context)) return emptyMap()
        val manager = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
        val cal = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, 0)
            set(Calendar.MINUTE, 0)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }
        val startMillis = cal.timeInMillis
        val endMillis = System.currentTimeMillis()
        val stats = manager.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, startMillis, endMillis)
            ?: return emptyMap()

        val totals = mutableMapOf<String, Long>()
        for (entry in stats) {
            if (AiAppCatalog.findByPackage(entry.packageName, customTargets) != null) {
                totals[entry.packageName] = (totals[entry.packageName] ?: 0L) + entry.totalTimeInForeground
            }
        }
        return totals.mapValues { (_, ms) -> (ms / 60_000L).toInt() }
    }

    fun getTodayMinutesForPackage(
        context: Context,
        packageName: String,
        customTargets: List<AiTarget> = emptyList()
    ): Int = getTodayUsageMinutesMap(context, customTargets)[packageName] ?: 0
}
