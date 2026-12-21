# ThinkFirst Chrome Extension (v2.5.0)

Automatically stops you before opening ChatGPT, Claude, Gemini, Perplexity, Copilot, DeepSeek, Grok, and any `*.ai` website — and connects **only to ThinkFirst's exact origins** so third-party websites can never turn blocking off.

## Install or Update
1. Unzip `ThinkFirst-Chrome-Extension.zip`.
2. Open **`chrome://extensions`** in Chrome, Brave, or Edge.
3. Turn on **Developer mode** (top-right).
4. Click **Load unpacked** and select the extracted **`ThinkFirst-Chrome-Extension`** folder. *(If updating, replace the old folder and click the **Reload** icon.)*
5. Refresh your ThinkFirst tab — the Shield tab will show **Connected to Chrome Extension v2.5.0**.

## Security Notes
- Settings commands (`blockerEnabled`, `strictMode`, `focusLockActive`, `customBlockedHosts`, `unblockedHosts`) are accepted **only** from ThinkFirst's exact allowlisted origins (`localhost:3000`, `127.0.0.1:3000`, and the official ThinkFirst `run.app` origins).
- 100% local in your browser. Never sends prompts, keystrokes, or unrelated browsing history.
