# ThinkFirst — Complete App

ThinkFirst helps students rebuild independent thinking, practice healthy AI habits, and measure & reduce unhealthy AI dependency.

## What's Inside
- **Main Web / PWA App** (`src/`, `server.ts`, `server/`): React 19 + TypeScript + Tailwind CSS v4 + Express + Gemini API + Firebase Firestore/Auth.
  - **Practice**: Solo-first writing/reasoning workspace, Socratic mentor (never gives answers directly), **Adaptive Training Engine** separating *Content Difficulty* from *Independence Stage (1–4)*, and targeted weakness drills.
  - **Assess**: Form A/B Independent Thinking Assessments (6 cognitive skills) + 4-part AI Dependency Assessment (self-report, independent vs. guided comparison, 8 indicators, per-category reliance levels, student profile).
  - **Shield**: Focus Mode lock timer with reflection-gated early unlock, AI app limits/block list, immediate block screen, transparent monitoring-consent toggle, and blocked attempts log.
  - **Habits & Verify**: 4-way AI usage classification (`Replacement`, `Dependency`, `Assistance`, `Enhancement`), 3-tier decision guide, scenario quiz, and flaw-spotting AI claim verification labs.
  - **Dashboard**: Weighted **Independent Learning Index (ILI)**, AI Dependency Index & Report, solo/active/best streaks, 28-day calendar heatmap, weekly solo vs. assisted chart, running solo trend, autonomy ladder, and session log.
- **`chrome-extension/`**: Privacy-first Manifest V3 Chrome extension for supported AI website monitoring and optional Focus Mode blocking.
- **`android-native/`**: Native Kotlin + Jetpack Compose Android project with `UsageStatsManager` tracking, `AccessibilityService` blocking, and a GitHub Actions workflow to build `app-debug.apk`.

## Run the Main App Locally
1. Install Node.js 20+.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Copy `.env.example` to `.env` and add your Gemini API key (optional — core assessments, adaptive training, Focus Shield, habits, and dashboard all work without it):
   ```bash
   cp .env.example .env
   ```
4. Start the app:
   ```bash
   npm run dev
   ```
5. Open `http://localhost:3000`.

## Load the Chrome Extension
1. Open `chrome://extensions` in Chrome, Brave, or Edge.
2. Enable **Developer mode**.
3. Click **Load unpacked** and choose the `chrome-extension/` folder.

## Build the Native Android Blocker APK
Open `android-native/` in **Android Studio** (**Build → Build APK**) or push `android-native/` to GitHub and run the **Build ThinkFirst Shield APK** workflow.
