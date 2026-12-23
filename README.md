# ThinkFirst

> *"Most AI tools give you the answer. ThinkFirst slows you down and helps you recover."*

Built for **Cosmo Hacks 2026** (*Tech for Student & Community Life*).

- **Live link:** `https://ais-pre-lfnrxhnn6lg4vo5g5rcwpk-86897600373.us-east1.run.app`
- **Preview:** _[Screenshot / GIF placeholder: AI pause screen (30s Urge Pause) → step-by-step solo lesson → Socratic hint → completion & AI-free streak → Think Report]_

## What ThinkFirst Does
Students often reach for AI chatbots automatically whenever homework feels slow or stuck. **ThinkFirst** pairs a Duolingo-style solo thinking app with a Chrome extension shield across **3 simple tabs**:

1. **Learn:** Shows your **AI-free streak** flame, freezes earned (`1` per `7` AI-free days, max `2`), milestone badges (`3, 7, 14, 30` days), hearts, XP bar, one primary button (**Start today's lesson**), and your step-by-step path.
2. **Shield:** Manage blocked AI sites (`ChatGPT`, `Claude`, `Gemini`, `Perplexity`, `Copilot`, `DeepSeek`, `Grok`, `*.ai`, plus custom domains), sync with the Chrome extension, unlock a timed pass after a **30-second Urge Pause** (*"What have you tried so far?"*), or tap **I used AI** for a non-shaming recovery check-in + **Redo it yourself in 2 minutes**.
3. **Me:** View **Brain Power**, **Try Demo (Sample Data)**, the shareable weekly **Think Report** (`Print / Save as PDF` or `Copy summary`) with a **My reasons** breakdown (`Stuck`, `Rushed`, `Curious`, `Habit`), a 28-day activity grid, and a small **More** drawer housing `Assess`, `Habits & Verify`, `Privacy`, and `Settings`.

> **Honesty note:** *ThinkFirst slows you down and helps you recover.* Scores in ThinkFirst are **self-reflection estimates**, not validated clinical measurements.

## How It Works (Architecture)

```mermaid
flowchart LR
  U[Student in Browser] -->|Opens ChatGPT / Claude / *.ai / custom site| E[Chrome Extension MV3]
  E -->|Shows 30s Urge Pause screen| U
  E <-->|Exact-origin live ping & sync| W[ThinkFirst Web App]
  W -->|Saves guest progress locally| L[(localStorage)]
  W -->|POST /api/mentor & /api/evaluate-attempt| S[Express Server]
  S -->|Rate limit + daily cap + 12s timeout| G[Gemini API]
  S -->|Fallback on error / limit / offline| O[Offline Socratic Bank]
  W -.->|Optional Google backup| F[(Firebase Auth & Firestore)]
```

## Key Safeguards & Reliability
- **Step-by-step lessons with Socratic hints only:** Every lesson walks through one screen at a time with a **Check** button, instant feedback, and a **Never gives answers** coach protected against prompt-injection attempts.
- **Offline coach fallback:** If Gemini fails, times out, or hits rate/daily limits, pre-written Socratic hints and heuristics take over cleanly with an offline notice.
- **AI-free streak & recovery:** Days with at least one solo lesson and zero AI passes/uses build your streak; freezes automatically protect streaks on missed days or urges; logging AI use resets the streak unless a freeze covers it and immediately offers a 2-minute solo redo.
- **Strict Chrome extension sync & custom blocking:** Shows **Connected** only when the active tab's bridge answers a live ping within 10 seconds, keeps explicit custom blocks ahead of unblocked exceptions, enforces exact-host allow exceptions, scans already-open tabs when rules change, and includes a popup Debug toggle.

## Run Locally
1. Node.js 20+ installed.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Copy `.env.example` to `.env` and set `GEMINI_API_KEY` (optional — offline coach works even without a key) and optional `VITE_FIREBASE_*` keys for Google Sign-In/Firestore backup. `.env` and `firebase-applet-config.json` are both listed in `.gitignore` so keys are never pushed to GitHub. Optionally set `GEMINI_DAILY_CAP` (default `150`).
4. Start dev server:
   ```bash
   npm run dev
   ```
5. Open `http://localhost:3000`.

### Scripts
- `npm run dev` — Run Express + Vite dev server
- `npm run lint` — TypeScript check (`tsc --noEmit`)
- `npm test` — Run automated Vitest tests (lessons, offline coach, streak guards, extension matching)
- `npm run build` — Production Vite build

To verify everything locally after changes, run:
```bash
npm test && npm run lint && npm run build
```

## Chrome Extension & Privacy
See [`chrome-extension/README.md`](chrome-extension/README.md) for the 4-step unpacked install guide and permissions breakdown (`storage`, `tabs`, `scripting`, `<all_urls>`). No browsing history leaves your browser; only local counts, passes, and your block list are stored locally.

## What Existed Before Cosmo Hacks
[What existed before Cosmo Hacks — replace this bracketed placeholder with what your team had built prior to the hackathon vs. what you built or refined during Cosmo Hacks 2026.]

## AI Use Disclosure
[AI Use Disclosure — replace this bracketed placeholder with which AI tools/models were used during development, what they helped generate or check, and what your team designed, tested, and verified manually.]
