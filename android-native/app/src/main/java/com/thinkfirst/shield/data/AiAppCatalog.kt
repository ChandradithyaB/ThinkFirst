package com.thinkfirst.shield.data

data class AiTarget(
    val id: String,
    val name: String,
    val packageName: String,
    val domain: String,
    val defaultBlocked: Boolean = true,
    val defaultDailyLimitMinutes: Int = 0,
    val extraPackages: List<String> = emptyList(),
    val extraDomains: List<String> = emptyList(),
    val isCustom: Boolean = false
)

object AiAppCatalog {
    // Package for the Google app, which hosts Gemini's actual UI and floating overlay on Samsung/Android
    const val GOOGLE_APP_PACKAGE = "com.google.android.googlequicksearchbox"

    val geminiActivityHints = listOf(
        "robin",
        "bard",
        "gemini",
        "assistant.ui",
        "voiceinteraction"
    )

    val geminiTextHints = listOf(
        "ask gemini",
        "chat with gemini",
        "talk to gemini",
        "gemini live",
        "hello, i'm gemini",
        "how can i help you today?",
        "type, talk, or share a photo"
    )

    val defaultTargets: List<AiTarget> = listOf(
        AiTarget(
            id = "gemini",
            name = "Gemini",
            packageName = "com.google.android.apps.bard",
            domain = "gemini.google.com",
            defaultBlocked = true,
            defaultDailyLimitMinutes = 0,
            extraPackages = listOf("com.google.android.apps.bard"),
            extraDomains = listOf("bard.google.com", "aistudio.google.com")
        ),
        AiTarget(
            id = "chatgpt",
            name = "ChatGPT",
            packageName = "com.openai.chatgpt",
            domain = "chatgpt.com",
            defaultBlocked = true,
            defaultDailyLimitMinutes = 0,
            extraDomains = listOf("chat.openai.com", "openai.com")
        ),
        AiTarget(
            id = "claude",
            name = "Claude",
            packageName = "com.anthropic.claude",
            domain = "claude.ai",
            defaultBlocked = true,
            defaultDailyLimitMinutes = 0
        ),
        AiTarget(
            id = "perplexity",
            name = "Perplexity",
            packageName = "ai.perplexity.app.android",
            domain = "perplexity.ai",
            defaultBlocked = true,
            defaultDailyLimitMinutes = 0
        ),
        AiTarget(
            id = "copilot",
            name = "Microsoft Copilot",
            packageName = "com.microsoft.copilot",
            domain = "copilot.microsoft.com",
            defaultBlocked = true,
            defaultDailyLimitMinutes = 0,
            extraPackages = listOf("com.bing.android", "com.microsoft.bing")
        ),
        AiTarget(
            id = "deepseek",
            name = "DeepSeek",
            packageName = "com.deepseek.chat",
            domain = "deepseek.com",
            defaultBlocked = true,
            defaultDailyLimitMinutes = 0,
            extraDomains = listOf("chat.deepseek.com")
        ),
        AiTarget(
            id = "grok",
            name = "Grok",
            packageName = "ai.x.grok",
            domain = "grok.com",
            defaultBlocked = true,
            defaultDailyLimitMinutes = 0
        ),
        AiTarget(
            id = "poe",
            name = "Poe",
            packageName = "com.quora.poe",
            domain = "poe.com",
            defaultBlocked = true,
            defaultDailyLimitMinutes = 0
        ),
        AiTarget(
            id = "characterai",
            name = "Character.AI",
            packageName = "ai.character.app",
            domain = "character.ai",
            defaultBlocked = true,
            defaultDailyLimitMinutes = 0
        ),
        AiTarget(
            id = "notebooklm",
            name = "NotebookLM",
            packageName = "com.google.android.apps.labs.language.tailwind",
            domain = "notebooklm.google.com",
            defaultBlocked = false,
            defaultDailyLimitMinutes = 15
        ),
        AiTarget(
            id = "quillbot",
            name = "QuillBot",
            packageName = "com.quillbot.android",
            domain = "quillbot.com",
            defaultBlocked = true,
            defaultDailyLimitMinutes = 0
        ),
        AiTarget(
            id = "metaai",
            name = "Meta AI",
            packageName = "com.meta.ai",
            domain = "meta.ai",
            defaultBlocked = true,
            defaultDailyLimitMinutes = 0
        ),
        AiTarget(
            id = "mistral",
            name = "Le Chat (Mistral)",
            packageName = "ai.mistral.chat",
            domain = "chat.mistral.ai",
            defaultBlocked = true,
            defaultDailyLimitMinutes = 0
        ),
        AiTarget(
            id = "pi",
            name = "Pi AI",
            packageName = "ai.inflection.pi",
            domain = "pi.ai",
            defaultBlocked = true,
            defaultDailyLimitMinutes = 0
        ),
        AiTarget(
            id = "photomath",
            name = "Photomath",
            packageName = "com.microblink.photomath",
            domain = "photomath.com",
            defaultBlocked = false,
            defaultDailyLimitMinutes = 10
        ),
        AiTarget(
            id = "gauth",
            name = "Gauth AI",
            packageName = "com.education.android.h.intelligence",
            domain = "gauthmath.com",
            defaultBlocked = true,
            defaultDailyLimitMinutes = 0
        ),
        AiTarget(
            id = "brainly",
            name = "Brainly",
            packageName = "co.brainly",
            domain = "brainly.com",
            defaultBlocked = false,
            defaultDailyLimitMinutes = 15
        ),
        AiTarget(
            id = "grammarly",
            name = "Grammarly AI",
            packageName = "com.grammarly.android.keyboard",
            domain = "grammarly.com",
            defaultBlocked = false,
            defaultDailyLimitMinutes = 15
        )
    )

    // Multiple possible URL bar resource IDs per browser (especially Samsung Internet & Chrome variants)
    val browserUrlBarIds: Map<String, List<String>> = mapOf(
        "com.android.chrome" to listOf("com.android.chrome:id/url_bar"),
        "com.chrome.beta" to listOf("com.chrome.beta:id/url_bar"),
        "com.chrome.dev" to listOf("com.chrome.dev:id/url_bar"),
        "com.chrome.canary" to listOf("com.chrome.canary:id/url_bar"),
        "com.sec.android.app.sbrowser" to listOf(
            "com.sec.android.app.sbrowser:id/location_bar_edit_text",
            "com.sec.android.app.sbrowser:id/location_bar_url_text"
        ),
        "com.brave.browser" to listOf("com.brave.browser:id/url_bar"),
        "com.microsoft.emmx" to listOf("com.microsoft.emmx:id/url_bar"),
        "org.mozilla.firefox" to listOf("org.mozilla.firefox:id/mozac_browser_toolbar_url_view"),
        "org.mozilla.fenix" to listOf("org.mozilla.fenix:id/mozac_browser_toolbar_url_view"),
        "com.opera.browser" to listOf("com.opera.browser:id/url_field"),
        "com.opera.mini.native" to listOf("com.opera.mini.native:id/url_field"),
        "com.duckduckgo.mobile.android" to listOf("com.duckduckgo.mobile.android:id/omnibarTextInput"),
        "com.vivaldi.browser" to listOf("com.vivaldi.browser:id/url_bar"),
        "com.kiwibrowser.browser" to listOf("com.kiwibrowser.browser:id/url_bar"),
        "com.mises.browser" to listOf("com.mises.browser:id/url_bar")
    )

    fun allTargets(customTargets: List<AiTarget>): List<AiTarget> =
        customTargets + defaultTargets

    fun findByPackage(packageName: String, customTargets: List<AiTarget> = emptyList()): AiTarget? {
        val lower = packageName.lowercase()
        return allTargets(customTargets).firstOrNull { target ->
            target.packageName.isNotBlank() &&
                (target.packageName.equals(lower, ignoreCase = true) ||
                    target.extraPackages.any { it.equals(lower, ignoreCase = true) })
        }
    }

    fun findByUrl(rawUrl: String, customTargets: List<AiTarget> = emptyList()): AiTarget? {
        val lower = rawUrl.lowercase().trim()
        if (lower.isEmpty()) return null

        val match = allTargets(customTargets).firstOrNull { target ->
            val dom = target.domain.lowercase()
            (dom.isNotBlank() && lower.contains(dom)) ||
                target.extraDomains.any { it.isNotBlank() && lower.contains(it.lowercase()) }
        }
        if (match != null) return match

        // Catch any *.ai website automatically (matches Chrome Extension v2.2.0)
        val cleaned = lower
            .removePrefix("https://")
            .removePrefix("http://")
            .removePrefix("www.")
            .substringBefore("/")
            .substringBefore("?")
            .substringBefore(":")
        if (cleaned.endsWith(".ai") && cleaned.length > 4) {
            return AiTarget(
                id = "auto-ai-$cleaned",
                name = cleaned,
                packageName = "",
                domain = cleaned,
                defaultBlocked = true,
                defaultDailyLimitMinutes = 0
            )
        }
        return null
    }
}
