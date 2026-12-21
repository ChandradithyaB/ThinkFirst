# ThinkFirst Shield v2.0 — Native Android AI Blocker

This is a real, native **Android (Kotlin + Jetpack Compose)** project rebuilt to match the full ThinkFirst website experience AND specifically fixed to stop **Google Gemini** on Samsung One UI and Android phones.

## What's New in v2.0
- **Fixed Gemini Bypass on Samsung/Android:** Gemini runs its actual UI and floating overlay inside the **Google app** (`com.google.android.googlequicksearchbox`, codenamed `robin`), not just `com.google.android.apps.bard`. `AiBlockerAccessibilityService` now detects Gemini activities, overlay windows (`typeWindowsChanged`), and Gemini UI markers inside the Google app — while leaving normal Google Search working.
- **Samsung-Safe Blocking:** Uses a small delayed transition after dismissing the AI app and adds optional **Display over other apps** (`SYSTEM_ALERT_WINDOW`) permission guidance so One UI won't cancel the block screen.
- **18 Built-In AI Apps + All `*.ai` Websites:** Covers Gemini, ChatGPT, Claude, Perplexity, Copilot, DeepSeek, Grok, Poe, Character.AI, NotebookLM, QuillBot, Meta AI, Mistral Le Chat, Pi, Photomath, Gauth, Brainly, Grammarly, plus Samsung Internet, Chrome, Brave, Edge, Firefox, Opera, DuckDuckGo, Vivaldi, Kiwi, and Mises browsers.
- **Full Website-Level Features (Duolingo-Style):**
  - **Sign-In / Profile Screen** (`+25 XP` welcome bonus, local private storage)
  - **XP, Streaks, 5 Focus Hearts, 7 Ranks, Daily Quests, and celebratory `+XP` banners**
  - **Winding Recovery Path** with 6 interactive solo-thinking exercises (`+50 XP` solo / `+25 XP` with hint)
  - **AI Habit Check Quiz** with instant feedback (`+15 XP` smart call)
  - **Progress Dashboard** showing XP ladder, streak, blocked attempts, focus time, and habit accuracy
  - **Always-Visible Quick Add Text Bar** in Shield to block any app name, website domain, or Android package (`+10 XP`)
  - **Full-Screen Stop & Think Gate (`BlockedActivity`)** with 10s countdown and required 6-word first-thought reflection

## Option 1: Build the APK in the Cloud with GitHub Actions (No Android Studio Needed)
1. Upload the extracted folder to a new **GitHub** repository (keep `.github/workflows/build-apk.yml`).
2. Open **Actions** → **Build ThinkFirst Shield APK** → click **Run workflow**.
3. Download the **ThinkFirst-Shield-APK** artifact (`app-debug.apk`) and install it on your phone.

## Option 2: Build the APK in Android Studio
1. Extract `ThinkFirst-Android-Shield.zip` and open the folder in **Android Studio**.
2. Wait for Gradle sync to finish.
3. Click **Build → Build Bundle(s) / APK(s) → Build APK(s)**.

## First Launch Setup on Samsung / Android
1. Create your profile on the Sign-In screen (`+25 XP`).
2. Open the **Shield** tab and grant all 3 permissions:
   - **1. Usage Access** (tracks real daily AI minutes)
   - **2. Accessibility Service** *(Samsung: first go to Settings → Apps → ThinkFirst → ⋮ → Allow restricted settings)*
   - **3. Display Over Other Apps** (prevents Gemini overlay / One UI from slipping past the block screen)
