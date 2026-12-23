importScripts('hostMatcher.js');

const STORAGE_KEY = 'tf_blocker_v2';

const {
  TRUSTED_WEB_ORIGINS,
  normalizeHost,
  normalizeOrigin,
  stableScriptId,
  cleanPatternList,
  cleanExactHostList,
  computeEffectiveBlocked,
  matchesAiSite,
} = globalThis.ThinkFirstHostMatcher;

const DEFAULT_STATE = {
  blockerEnabled: true,
  strictMode: false,
  focusLockActive: false,
  monitoringEnabled: true,
  allowlistUntil: {},
  webBlockedHosts: [],
  popupBlockedHosts: [],
  customBlockedHosts: [],
  unblockedHosts: [],
  trustedWebOrigins: [],
  todayKey: new Date().toISOString().slice(0, 10),
  blockedToday: 0,
  passesToday: 0,
  siteCountsToday: {},
  lastWebAppUrl: null,
  lastSyncedAt: null,
  lastConnectedAt: null,
};

async function getState() {
  const data = await chrome.storage.local.get(STORAGE_KEY);
  const todayKey = new Date().toISOString().slice(0, 10);
  const st = { ...DEFAULT_STATE, ...(data[STORAGE_KEY] || {}) };
  st.webBlockedHosts = cleanPatternList(st.webBlockedHosts);
  st.popupBlockedHosts = cleanPatternList(st.popupBlockedHosts);
  st.unblockedHosts = cleanExactHostList(st.unblockedHosts);
  st.trustedWebOrigins = Array.isArray(st.trustedWebOrigins)
    ? Array.from(new Set(st.trustedWebOrigins.map(normalizeOrigin).filter(Boolean)))
    : [];
  st.allowlistUntil =
    st.allowlistUntil && typeof st.allowlistUntil === 'object' ? st.allowlistUntil : {};

  if (st.todayKey !== todayKey) {
    st.todayKey = todayKey;
    st.blockedToday = 0;
    st.passesToday = 0;
    st.siteCountsToday = {};
    await chrome.storage.local.set({ [STORAGE_KEY]: st });
  }
  return st;
}

function isAiOrigin(origin) {
  const norm = normalizeOrigin(origin);
  if (!norm) return true;
  // Pass empty trustedWebOrigins so newly tested origin cannot bypass AI site detection
  return Boolean(matchesAiSite(`${norm}/`, [], [], true, []));
}

async function registerTrustedBridgeScripts(extraOrigins = []) {
  if (!chrome.scripting || typeof chrome.scripting.registerContentScripts !== 'function') {
    return 0;
  }
  let registeredCount = 0;
  try {
    const st = await getState();
    const candidates = Array.from(
      new Set([
        ...TRUSTED_WEB_ORIGINS,
        ...st.trustedWebOrigins,
        ...(st.trustedWebOrigin ? [st.trustedWebOrigin] : []),
        ...(Array.isArray(extraOrigins) ? extraOrigins : []),
      ])
    )
      .map(normalizeOrigin)
      .filter((o) => /^https?:\/\/[^/]+$/i.test(o));

    // Only register dynamic scripts for origins not already hardcoded or all non-AI origins with unique tf_bridge_* IDs
    const staticSet = new Set(TRUSTED_WEB_ORIGINS.map(normalizeOrigin));
    const safeOrigins = candidates.filter((origin) => {
      if (staticSet.has(origin)) return true;
      return !isAiOrigin(origin);
    });

    if (safeOrigins.length === 0) return 0;

    const existing = await chrome.scripting.getRegisteredContentScripts();
    const existingIds = new Set(existing.map((s) => s.id));

    for (const origin of safeOrigins) {
      // Static manifest content_scripts already injects on TRUSTED_WEB_ORIGINS; register extra or re-ensure dynamic entries cleanly
      if (staticSet.has(origin)) {
        registeredCount += 1;
        continue;
      }
      const id = stableScriptId(origin);
      const spec = {
        id,
        matches: [`${origin}/*`],
        js: ['content_bridge.js'],
        runAt: 'document_start',
        allFrames: true,
        matchOriginAsFallback: true,
        persistAcrossSessions: true,
      };
      try {
        if (existingIds.has(id)) {
          await chrome.scripting.updateContentScripts([spec]);
        } else {
          await chrome.scripting.registerContentScripts([spec]);
        }
        registeredCount += 1;
      } catch {
        // Ignore invalid/restricted match pattern
      }
    }
  } catch {
    // Ignore scripting registration errors
  }
  return registeredCount;
}

async function checkAndIntercept(tabId, urlString) {
  if (!urlString) return false;
  const extPrefix = chrome.runtime.getURL('');
  if (urlString.startsWith(extPrefix)) return false;

  const st = await getState();
  if (!st.blockerEnabled) return false;

  const customBlocked = computeEffectiveBlocked(st);
  const host = matchesAiSite(
    urlString,
    customBlocked,
    st.unblockedHosts,
    Boolean(st.focusLockActive),
    st.trustedWebOrigins
  );
  if (!host) return false;

  const effectiveStrict = Boolean(st.strictMode || st.focusLockActive);
  const passUntil = st.allowlistUntil && st.allowlistUntil[host];
  if (!effectiveStrict && passUntil && Date.now() < passUntil) {
    return false;
  }

  st.blockedToday = (st.blockedToday || 0) + 1;
  st.siteCountsToday[host] = (st.siteCountsToday[host] || 0) + 1;
  await chrome.storage.local.set({ [STORAGE_KEY]: st });

  const gateUrl = chrome.runtime.getURL(
    `blocked.html?site=${encodeURIComponent(host)}&target=${encodeURIComponent(urlString)}&strict=${effectiveStrict ? '1' : '0'}`
  );
  try {
    await chrome.tabs.update(tabId, { url: gateUrl });
    return true;
  } catch {
    return false;
  }
}

let tabScanInFlight = false;
async function scanOpenTabsAndRedirect() {
  if (tabScanInFlight) return 0;
  tabScanInFlight = true;
  let redirected = 0;
  try {
    const st = await getState();
    if (!st.blockerEnabled) return 0;
    const tabs = await chrome.tabs.query({ url: ['http://*/*', 'https://*/*'] });
    for (const tab of tabs) {
      if (!tab.id || !tab.url) continue;
      const didRedirect = await checkAndIntercept(tab.id, tab.url);
      if (didRedirect) redirected += 1;
    }
  } catch {
    // Ignore tab query/update errors on closed tabs
  } finally {
    tabScanInFlight = false;
  }
  return redirected;
}

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.url) {
    checkAndIntercept(tabId, changeInfo.url);
  } else if (changeInfo.status === 'loading' && tab.url) {
    checkAndIntercept(tabId, tab.url);
  }
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== 'local' || !changes[STORAGE_KEY]) return;
  const oldVal = changes[STORAGE_KEY].oldValue || {};
  const newVal = changes[STORAGE_KEY].newValue || {};

  const ruleKeys = [
    'blockerEnabled',
    'strictMode',
    'focusLockActive',
    'webBlockedHosts',
    'popupBlockedHosts',
    'customBlockedHosts',
    'unblockedHosts',
    'allowlistUntil',
  ];
  const rulesChanged = ruleKeys.some(
    (k) => JSON.stringify(oldVal[k] ?? null) !== JSON.stringify(newVal[k] ?? null)
  );
  if (rulesChanged && newVal.blockerEnabled !== false) {
    scanOpenTabsAndRedirect();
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
      const host = normalizeHost(msg.site) || String(msg.site);
      const minutes = Math.max(1, Math.min(30, Number(msg.minutes) || 10));
      st.allowlistUntil = {
        ...(st.allowlistUntil || {}),
        [host]: Date.now() + minutes * 60000,
      };
      st.passesToday = (st.passesToday || 0) + 1;
      await chrome.storage.local.set({ [STORAGE_KEY]: st });
      sendResponse({ ok: true });
    })();
    return true;
  }

  if (msg && msg.type === 'END_PASS_EARLY' && msg.site) {
    (async () => {
      const st = await getState();
      const targetHost = normalizeHost(msg.site);
      const nextPasses = { ...(st.allowlistUntil || {}) };
      delete nextPasses[msg.site];
      if (targetHost) {
        for (const key of Object.keys(nextPasses)) {
          if (normalizeHost(key) === targetHost) {
            delete nextPasses[key];
          }
        }
      }
      st.allowlistUntil = nextPasses;
      // Do NOT touch lastSyncedAt for local popup changes
      await chrome.storage.local.set({ [STORAGE_KEY]: st });
      const redirected = await scanOpenTabsAndRedirect();
      sendResponse({ ok: true, redirected });
    })();
    return true;
  }

  if (msg && msg.type === 'SCAN_OPEN_TABS') {
    (async () => {
      const redirected = await scanOpenTabsAndRedirect();
      sendResponse({ ok: true, redirected });
    })();
    return true;
  }

  if (msg && msg.type === 'IS_AI_HOST' && msg.url) {
    (async () => {
      const st = await getState();
      const matched = matchesAiSite(
        msg.url,
        computeEffectiveBlocked(st),
        [],
        true,
        []
      );
      sendResponse({ isAi: Boolean(matched), host: matched });
    })();
    return true;
  }

  if (msg && msg.type === 'REGISTER_BRIDGE_ORIGINS') {
    (async () => {
      const origins = Array.isArray(msg.origins) ? msg.origins : [];
      const count = await registerTrustedBridgeScripts(origins);
      sendResponse({ ok: true, count });
    })();
    return true;
  }

  if (msg && msg.type === 'INJECT_OPEN_TABS') {
    (async () => {
      const extra = Array.isArray(msg.extraOrigins) ? msg.extraOrigins : [];
      await registerTrustedBridgeScripts(extra);
      const count = await injectBridgeIntoOpenTabs(extra);
      sendResponse({ ok: true, count });
    })();
    return true;
  }

  return false;
});

async function injectBridgeIntoOpenTabs(extraOrigins = []) {
  if (!chrome.scripting) return 0;
  let injected = 0;
  try {
    const st = await getState();
    const allOrigins = Array.from(
      new Set([
        ...TRUSTED_WEB_ORIGINS,
        ...st.trustedWebOrigins,
        ...(st.trustedWebOrigin ? [st.trustedWebOrigin] : []),
        ...extraOrigins,
      ])
    )
      .map(normalizeOrigin)
      .filter((o) => /^https?:\/\/[^/]+$/i.test(o) && (TRUSTED_WEB_ORIGINS.includes(o) || !isAiOrigin(o)));

    const matchPatterns = allOrigins.map((o) => `${o}/*`);
    matchPatterns.push('https://aistudio.google.com/apps/*');

    const tabs = await chrome.tabs.query({ url: matchPatterns });
    for (const tab of tabs) {
      if (!tab.id) continue;
      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id, allFrames: true },
          files: ['content_bridge.js'],
        });
        injected += 1;
      } catch {
        // Ignore restricted frames
      }
    }
  } catch {
    // Ignore tabs where scripting isn't allowed
  }
  return injected;
}

chrome.runtime.onInstalled.addListener(async () => {
  await getState();
  await registerTrustedBridgeScripts();
  await injectBridgeIntoOpenTabs();
  await scanOpenTabsAndRedirect();
});

chrome.runtime.onStartup.addListener(async () => {
  await getState();
  await registerTrustedBridgeScripts();
  await injectBridgeIntoOpenTabs();
});
