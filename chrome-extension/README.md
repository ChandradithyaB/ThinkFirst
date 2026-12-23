# ThinkFirst Chrome Extension (v2.6.0)

Automatically pauses ChatGPT, Claude, Gemini, Perplexity, Copilot, DeepSeek, Grok, any `*.ai` website, and your custom blocked sites — and syncs two-way with ThinkFirst.

## 4-Step Install Guide

1. **Unzip** `ThinkFirst-Chrome-Extension.zip` (downloaded from **Shield** or **Me → More → Settings** in ThinkFirst).
2. **Open `chrome://extensions`** in Chrome, Brave, or Edge and toggle **Developer mode** ON (top right).
3. **Click Load unpacked** and choose the extracted **`ThinkFirst-Chrome-Extension`** folder. _(If updating, click the **Reload** icon on the card.)_
4. **Open ThinkFirst** and click **Connect & Sync** inside the extension popup.

## How Connection & Custom Blocking Work
- **Honest live connection status:** The popup shows **Connected** only when the active tab's bridge responds to a live ping within the last **10 seconds**. Otherwise it displays **Not connected** with a one-click **Connect & Sync** button.
- **Persistent origin registration:** Clicking **Connect & Sync** on a trusted or custom non-AI web app origin registers the bridge script persistently via `chrome.scripting.registerContentScripts` so reloads stay synced. Trusted web app origins are excluded from blocking even if they start with `chat.` or end in `.ai`.
- **Custom block priority & exact allow exceptions:** Sites in **Blocked sites (custom)** always block (and override any allowed entry). Entries in **Allowed** apply strictly to that exact hostname, never subdomains or custom-blocked hosts.
- **Open tab scan & passes:** Adding/removing blocked sites or ending a pass early immediately scans open tabs and redirects matching ones to the **30s Urge Pause** screen (`blocked.html`).
- **Separated popup lists & Debug panel:** View **Blocked sites (custom)**, **Passes (active)** with live countdown + **End early**, **Allowed**, and toggle **Debug info** (`connectedOrigin`, `blockerEnabled`, `effectiveBlocked`, `activePasses`).

## Permissions & Privacy

No browsing history is sent anywhere. Only blocked-site counts, passes, and your block list are stored locally inside your browser.

| Permission | Why it is needed |
| --- | --- |
| `storage` | Saves your block list, passes, Focus Mode status, and local counts on your device. |
| `tabs` | Checks open and active tab URLs so blocked AI/custom sites redirect to the 30s Urge Pause screen. |
| `scripting` | Registers and injects the sync bridge into your ThinkFirst web app tab. |
| `<all_urls>` | Chrome cannot match dynamic `*.ai` or user-added custom domains with narrower manifest patterns. |

## Trusted Origins
Settings messages are accepted **only** from exact trusted ThinkFirst origins (never AI sites):
- `https://ais-pre-lfnrxhnn6lg4vo5g5rcwpk-86897600373.us-east1.run.app`
- `http://localhost:3000`
- `http://127.0.0.1:3000`
- Plus any non-AI origin you explicitly approve using **Connect & Sync**.
