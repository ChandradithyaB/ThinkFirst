package com.thinkfirst.shield.service

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import com.thinkfirst.shield.data.AiAppCatalog
import com.thinkfirst.shield.data.AiTarget
import com.thinkfirst.shield.data.ShieldPreferences
import com.thinkfirst.shield.tracking.AiUsageTracker
import com.thinkfirst.shield.ui.BlockedActivity

class AiBlockerAccessibilityService : AccessibilityService() {

    private var prefs: ShieldPreferences? = null
    private val mainHandler = Handler(Looper.getMainLooper())
    private var lastBlockTimestamp: Long = 0L
    private var lastBlockedTargetId: String = ""

    private fun ensurePrefs(): ShieldPreferences {
        val existing = prefs
        if (existing != null) return existing
        val created = ShieldPreferences(applicationContext)
        prefs = created
        return created
    }

    override fun onServiceConnected() {
        super.onServiceConnected()
        ensurePrefs()
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event == null) return
        val store = ensurePrefs()
        if (!store.isBlockerEnabled()) return

        val customTargets = store.getCustomTargets()
        val myPkg = applicationContext.packageName

        val pkg = event.packageName?.toString()
            ?: rootInActiveWindow?.packageName?.toString()
            ?: return

        // Never block ourselves or the Android System UI launcher controls
        if (pkg == myPkg || pkg == "com.android.systemui") return

        // 1. Direct native AI app check (ChatGPT, Claude, Gemini stub, Perplexity, Grok, DeepSeek, etc.)
        val directTarget = AiAppCatalog.findByPackage(pkg, customTargets)
        if (directTarget != null) {
            checkAndBlock(store, directTarget)
            return
        }

        // 2. CRITICAL FIX FOR SAMSUNG / ANDROID:
        //    Gemini actually runs its live UI and floating overlay inside Google app
        //    ("com.google.android.googlequicksearchbox"), codenamed "robin", NOT inside apps.bard!
        if (pkg == AiAppCatalog.GOOGLE_APP_PACKAGE || isGeminiHostedWindow(event)) {
            val geminiTarget = AiAppCatalog.findByPackage("com.google.android.apps.bard", customTargets)
                ?: AiAppCatalog.defaultTargets.first { it.id == "gemini" }
            if (isGeminiActive(event, pkg)) {
                checkAndBlock(store, geminiTarget)
                return
            }
        }

        // 3. Check floating overlay windows on top of other apps (e.g. Samsung Power-Button Gemini overlay)
        try {
            val activeWindows = windows
            if (activeWindows != null) {
                for (win in activeWindows) {
                    val winRoot = win.root ?: continue
                    val winPkg = winRoot.packageName?.toString() ?: continue
                    if (winPkg == myPkg) continue
                    val winTarget = AiAppCatalog.findByPackage(winPkg, customTargets)
                    if (winTarget != null) {
                        checkAndBlock(store, winTarget)
                        return
                    }
                    if (winPkg == AiAppCatalog.GOOGLE_APP_PACKAGE && hasGeminiUiMarkers(winRoot, 0, intArrayOf(0))) {
                        val geminiTarget = AiAppCatalog.findByPackage("com.google.android.apps.bard", customTargets)
                            ?: AiAppCatalog.defaultTargets.first { it.id == "gemini" }
                        checkAndBlock(store, geminiTarget)
                        return
                    }
                }
            }
        } catch (_: Exception) {
            // Ignore window inspection security/state race errors
        }

        // 4. Supported browser URL bar check for AI websites (Chrome, Samsung Internet, Brave, Edge, Firefox, etc.)
        val urlBarIds = AiAppCatalog.browserUrlBarIds[pkg] ?: return
        val root = rootInActiveWindow ?: return
        for (viewId in urlBarIds) {
            val urlNodes = try {
                root.findAccessibilityNodeInfosByViewId(viewId)
            } catch (_: Exception) {
                null
            }
            val urlText = urlNodes?.firstOrNull()?.let { extractNodeText(it) }
            if (!urlText.isNullOrBlank()) {
                val webTarget = AiAppCatalog.findByUrl(urlText, customTargets)
                if (webTarget != null) {
                    checkAndBlock(store, webTarget)
                    return
                }
            }
        }
    }

    private fun isGeminiHostedWindow(event: AccessibilityEvent): Boolean {
        val cls = event.className?.toString()?.lowercase() ?: ""
        return AiAppCatalog.geminiActivityHints.any { cls.contains(it) }
    }

    private fun isGeminiActive(event: AccessibilityEvent, pkg: String): Boolean {
        val cls = event.className?.toString()?.lowercase() ?: ""
        // Fast path: Google's Gemini activity/fragment class names contain "robin", "bard", or "gemini"
        if (AiAppCatalog.geminiActivityHints.any { cls.contains(it) }) {
            return true
        }
        // Check event text directly
        for (ch in event.text) {
            val t = ch?.toString()?.lowercase() ?: continue
            if (AiAppCatalog.geminiTextHints.any { t.contains(it) }) {
                return true
            }
        }
        // Inspect the active Google app node tree for Gemini markers (bounded so it stays fast & safe)
        if (pkg == AiAppCatalog.GOOGLE_APP_PACKAGE) {
            val root = rootInActiveWindow ?: event.source ?: return false
            if (hasGeminiUiMarkers(root, 0, intArrayOf(0))) {
                return true
            }
        }
        return false
    }

    private fun hasGeminiUiMarkers(
        node: AccessibilityNodeInfo?,
        depth: Int,
        visitedCount: IntArray
    ): Boolean {
        if (node == null || depth > 7 || visitedCount[0] > 90) return false
        visitedCount[0] += 1

        val viewId = node.viewIdResourceName?.lowercase() ?: ""
        if (viewId.contains("robin") || viewId.contains("bard") || viewId.contains("gemini")) {
            return true
        }

        val combined = buildString {
            node.text?.let { append(it).append(' ') }
            node.contentDescription?.let { append(it) }
        }.lowercase()

        if (combined.isNotEmpty()) {
            if (AiAppCatalog.geminiTextHints.any { combined.contains(it) }) {
                return true
            }
            if (combined.trim() == "gemini" || combined.contains("gemini live") || combined.contains("switch to gemini")) {
                return true
            }
        }

        val count = node.childCount
        for (i in 0 until count) {
            val child = try {
                node.getChild(i)
            } catch (_: Exception) {
                null
            }
            if (hasGeminiUiMarkers(child, depth + 1, visitedCount)) {
                return true
            }
        }
        return false
    }

    private fun extractNodeText(node: AccessibilityNodeInfo): String =
        node.text?.toString() ?: node.contentDescription?.toString() ?: ""

    private fun checkAndBlock(store: ShieldPreferences, target: AiTarget) {
        val now = System.currentTimeMillis()
        // Smart debounce: 1.5s for the exact same target, instant if switching to another AI app
        if (target.id == lastBlockedTargetId && now - lastBlockTimestamp < 1500L) return

        val focusActive = store.isFocusActive()
        val alwaysBlocked = store.isBlocked(target)
        val limitMinutes = store.getDailyLimitMinutes(target)
        val usedMinutes = if (target.packageName.isNotBlank()) {
            AiUsageTracker.getTodayMinutesForPackage(applicationContext, target.packageName, store.getCustomTargets())
        } else {
            0
        }
        val overLimit = limitMinutes > 0 && usedMinutes >= limitMinutes

        val reason = when {
            focusActive -> "Focus Shield Active"
            alwaysBlocked -> "Always Blocked"
            overLimit -> "Daily Limit Reached ($usedMinutes/$limitMinutes min)"
            else -> return
        }

        lastBlockTimestamp = now
        lastBlockedTargetId = target.id
        store.recordBlockedEvent(target.name, reason)

        // Dismiss Gemini overlay or AI app immediately
        performGlobalAction(GLOBAL_ACTION_HOME)

        // Small delay prevents Samsung One UI Home launcher from canceling the BlockedActivity launch
        val blockIntent = Intent(applicationContext, BlockedActivity::class.java).apply {
            addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK or
                    Intent.FLAG_ACTIVITY_CLEAR_TOP or
                    Intent.FLAG_ACTIVITY_SINGLE_TOP
            )
            putExtra(BlockedActivity.EXTRA_TARGET_NAME, target.name)
            putExtra(BlockedActivity.EXTRA_REASON, reason)
            putExtra(BlockedActivity.EXTRA_BLOCKED_TODAY, store.getBlockedCountToday())
        }
        mainHandler.postDelayed({
            try {
                startActivity(blockIntent)
            } catch (_: Exception) {
                // Retry once without delay side effects
                try {
                    startActivity(blockIntent)
                } catch (_: Exception) {
                    // Already sent user home
                }
            }
        }, 120L)
    }

    override fun onInterrupt() {
        // No-op
    }
}
