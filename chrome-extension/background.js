const AI_DOMAINS = [
  'chatgpt.com',
  'chat.openai.com',
  'openai.com',
  'claude.ai',
  'anthropic.com',
  'gemini.google.com',
  'aistudio.google.com',
  'notebooklm.google.com',
  'perplexity.ai',
  'copilot.microsoft.com',
  'bing.com/chat',
  'poe.com',
  'deepseek.com',
  'chat.deepseek.com',
  'character.ai',
  'grok.com',
  'x.ai',
  'meta.ai',
  'mistral.ai',
  'chat.mistral.ai',
  'cohere.com',
  'pi.ai',
  'phind.com',
  'you.com',
  'huggingface.co/chat',
  'quillbot.com',
  'grammarly.com',
  'jasper.ai',
  'writesonic.com',
  'blackbox.ai',
  'v0.dev',
  'bolt.new',
  'lovable.dev',
];

const DEFAULT_STATE = {
  blockerEnabled: true, // Always-on pause gate by default
  strictMode: false, // When true, disables temporary 10-min passes
  focusLockActive: false, // Synced from website Focus Lock timer
  monitoringEnabled: true, // Counts blocked/visited AI sites only (local storage only)
  allowlistUntil: {}, // { hostname: epochMs }
  customBlockedHosts: [],
  unblockedHosts: [], // Domains explicitly unblocked on the ThinkFirst website
  todayKey: new Date().toISOString().slice(0, 10),
  blockedToday: 0,
  passesToday: 0,
  siteCountsToday: {},
  lastWebAppUrl: null,
  lastSyncedAt: null,
};

function normalizeHost(raw) {
  return String(raw || '')
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split('/')[0]
    .trim();
}

function hostMatchesPattern(host, hostPath, pattern) {
  const cleaned = String(pattern || '').toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').trim();
  if (!cleaned) return false;
  if (cleaned.includes('/')) {
    return hostPath.startsWith(cleaned);
  }
  return host === cleaned || host.endsWith('.' + cleaned);
}

function matchesAiSite(urlString, customHosts = [], unblockedHosts = [], focusLockActive = false) {
  try {
    const u = new URL(urlString);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    const host = normalizeHost(u.hostname);
    const hostPath = `${host}${u.pathname.toLowerCase()}`;

    // Skip ThinkFirst itself (and AI Studio app builder preview URLs hosting ThinkFirst)
    if (
      host.includes('localhost') ||
      host.includes('127.0.0.1') ||
      host.includes('ais-dev-') ||
      host.includes('ais-pre-') ||
      (host === 'aistudio.google.com' && u.pathname.includes('/apps'))
    ) {
      return null;
    }

    // If explicitly unblocked on the website (and Focus Lock isn't currently active), let it open immediately!
    if (!focusLockActive && Array.isArray(unblockedHosts)) {
      for (const allowed of unblockedHosts) {
        if (hostMatchesPattern(host, hostPath, allowed)) {
          return null;
        }
      }
    }

    // Explicit AI domains & custom user list
    const combined = [...AI_DOMAINS, ...(Array.isArray(customHosts) ? customHosts : [])];
    for (const pattern of combined) {
      if (hostMatchesPattern(host, hostPath, pattern)) {
        return host;
      }
    }

    // Catch any *.ai website automatically
    if (host.endsWith('.ai')) {
      return host;
    }
    // Catch obvious chat/ai subdomains (e.g. chat.example.com)
    if (host.startsWith('chat.') && !host.includes('twitch') && !host.includes('whatsapp') && !host.includes('google')) {
      return host;
    }
    return null;
  } catch {
    return null;
  }
}

async function getState() {
  const data = await chrome.storage.local.get('tf_blocker_v2');
  const todayKey = new Date().toISOString().slice(0, 10);
  const st = { ...DEFAULT_STATE, ...(data.tf_blocker_v2 || {}) };
  if (st.todayKey !== todayKey) {
    st.todayKey = todayKey;
    st.blockedToday = 0;
    st.passesToday = 0;
    st.siteCountsToday = {};
    await chrome.storage.local.set({ tf_blocker_v2: st });
  }
  return st;
}

async function checkAndIntercept(tabId, urlString) {
  if (!urlString) return;
  const extPrefix = chrome.runtime.getURL('');
  if (urlString.startsWith(extPrefix)) return;

  const st = await getState();
  if (!st.blockerEnabled) return;

  const host = matchesAiSite(
    urlString,
    st.customBlockedHosts,
    st.unblockedHosts,
    Boolean(st.focusLockActive)
  );
  if (!host) return;

  const effectiveStrict = Boolean(st.strictMode || st.focusLockActive);

  // Check temporary pass (only allowed if strict/focus mode is OFF)
  const passUntil = st.allowlistUntil && st.allowlistUntil[host];
  if (!effectiveStrict && passUntil && Date.now() < passUntil) {
    return;
  }

  st.blockedToday = (st.blockedToday || 0) + 1;
  st.siteCountsToday[host] = (st.siteCountsToday[host] || 0) + 1;
  await chrome.storage.local.set({ tf_blocker_v2: st });

  const gateUrl = chrome.runtime.getURL(
    `blocked.html?site=${encodeURIComponent(host)}&target=${encodeURIComponent(urlString)}&strict=${effectiveStrict ? '1' : '0'}`
  );
  chrome.tabs.update(tabId, { url: gateUrl });
}

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.url) {
    checkAndIntercept(tabId, changeInfo.url);
  } else if (changeInfo.status === 'loading' && tab.url) {
    checkAndIntercept(tabId, tab.url);
  }
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg && msg.type === 'GRANT_TEMP_PASS' && msg.site) {
    (async () => {
      const st = await getState();
      if (st.strictMode || st.focusLockActive) {
        sendResponse({ ok: false, error: 'Strict or Focus Lock mode is enabled.' });
        return;
      }
      const minutes = Math.max(1, Math.min(30, Number(msg.minutes) || 10));
      st.allowlistUntil = {
        ...(st.allowlistUntil || {}),
        [msg.site]: Date.now() + minutes * 60000,
      };
      st.passesToday = (st.passesToday || 0) + 1;
      await chrome.storage.local.set({ tf_blocker_v2: st });
      sendResponse({ ok: true });
    })();
    return true;
  }
  return false;
});

async function injectBridgeIntoOpenTabs() {
  if (!chrome.scripting) return;
  try {
    const tabs = await chrome.tabs.query({
      url: [
        'http://localhost:3000/*',
        'http://127.0.0.1:3000/*',
        'https://ais-dev-lfnrxhnn6lg4vo5g5rcwpk-86897600373.us-east1.run.app/*',
        'https://ais-pre-lfnrxhnn6lg4vo5g5rcwpk-86897600373.us-east1.run.app/*',
      ],
    });
    for (const tab of tabs) {
      if (!tab.id) continue;
      chrome.scripting
        .executeScript({
          target: { tabId: tab.id, allFrames: true },
          files: ['content_bridge.js'],
        })
        .catch(() => {});
    }
  } catch {
    // Ignore tabs where scripting isn't allowed
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  await getState();
  await injectBridgeIntoOpenTabs();
});

chrome.runtime.onStartup.addListener(async () => {
  await injectBridgeIntoOpenTabs();
});
