// Secure bridge between ThinkFirst web app and extension storage.
// Strictly verifies exact origin before accepting any state/settings changes.
(() => {
  const STORAGE_KEY = 'tf_blocker_v2';
  const EXT_VERSION = '2.5.0';

  const TRUSTED_ORIGINS = new Set([
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'https://ais-dev-lfnrxhnn6lg4vo5g5rcwpk-86897600373.us-east1.run.app',
    'https://ais-pre-lfnrxhnn6lg4vo5g5rcwpk-86897600373.us-east1.run.app',
  ]);

  function isTrustedOrigin(origin, extraTrustedOrigin) {
    if (!origin || origin === 'null') return false;
    const normalized = String(origin).replace(/\/+$/, '');
    if (TRUSTED_ORIGINS.has(normalized)) return true;
    if (extraTrustedOrigin && normalized === String(extraTrustedOrigin).replace(/\/+$/, '')) {
      return true;
    }
    return false;
  }

  // Bail out immediately if somehow injected into an untrusted origin
  const pageOrigin = window.location.origin;
  if (!isTrustedOrigin(pageOrigin, null)) {
    // Allow only if the user explicitly trusted this origin in extension storage
    try {
      chrome.storage.local.get(STORAGE_KEY, (data) => {
        if (chrome.runtime.lastError) return;
        const trusted = data?.[STORAGE_KEY]?.trustedWebOrigin || null;
        if (isTrustedOrigin(pageOrigin, trusted)) {
          initBridge(pageOrigin);
        }
      });
    } catch {
      // Ignore
    }
    return;
  }

  initBridge(pageOrigin);

  function initBridge(verifiedOrigin) {
    if (window.__thinkfirstBridgeVersion === EXT_VERSION) {
      if (typeof window.__thinkfirstPublishStatus === 'function') {
        window.__thinkfirstPublishStatus();
      }
      return;
    }
    window.__thinkfirstBridgeVersion = EXT_VERSION;

    function cleanList(list) {
      if (!Array.isArray(list)) return [];
      return Array.from(
        new Set(
          list
            .slice(0, 100)
            .map((d) => String(d).toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0].trim())
            .filter(Boolean)
        )
      );
    }

    function writeDataset(payload) {
      try {
        if (document.documentElement) {
          document.documentElement.dataset.thinkfirstExtension = EXT_VERSION;
          document.documentElement.dataset.thinkfirstExtStatus = JSON.stringify(payload);
        }
      } catch {
        // Ignore before documentElement exists
      }
    }

    function publishStatus() {
      try {
        chrome.storage.local.get(STORAGE_KEY, (data) => {
          if (chrome.runtime.lastError) return;
          const st = data?.[STORAGE_KEY] || {};
          const payload = {
            version: EXT_VERSION,
            blockerEnabled: st.blockerEnabled !== false,
            strictMode: Boolean(st.strictMode),
            focusLockActive: Boolean(st.focusLockActive),
            blockedToday: Number(st.blockedToday || 0),
            passesToday: Number(st.passesToday || 0),
            siteCountsToday: st.siteCountsToday || {},
            customBlockedHosts: Array.isArray(st.customBlockedHosts) ? st.customBlockedHosts : [],
            unblockedHosts: Array.isArray(st.unblockedHosts) ? st.unblockedHosts : [],
            lastSyncedAt: typeof st.lastSyncedAt === 'number' ? st.lastSyncedAt : Date.now(),
          };

          writeDataset(payload);

          try {
            document.dispatchEvent(
              new CustomEvent('thinkfirst-extension-status', {
                detail: JSON.stringify(payload),
              })
            );
          } catch {
            // Ignore
          }

          try {
            window.postMessage(
              {
                source: 'thinkfirst-extension',
                type: 'THINKFIRST_EXTENSION_STATUS',
                payload,
              },
              verifiedOrigin
            );
          } catch {
            // Ignore
          }
        });
      } catch {
        // Extension context invalidated after reload
      }
    }

    window.__thinkfirstPublishStatus = publishStatus;

    function recordActiveUrl() {
      try {
        chrome.storage.local.get(STORAGE_KEY, (data) => {
          if (chrome.runtime.lastError) return;
          const st = data?.[STORAGE_KEY] || {};
          chrome.storage.local.set({
            [STORAGE_KEY]: {
              ...st,
              lastWebAppUrl: verifiedOrigin,
              lastConnectedAt: Date.now(),
            },
          });
        });
      } catch {
        // Ignore
      }
    }

    function handleWebCommand(type, payload) {
      if (type === 'THINKFIRST_PING') {
        recordActiveUrl();
        publishStatus();
        return;
      }

      if (type === 'THINKFIRST_SYNC_FROM_WEB' && payload && typeof payload === 'object') {
        try {
          chrome.storage.local.get(STORAGE_KEY, (data) => {
            if (chrome.runtime.lastError) return;
            const prev = data?.[STORAGE_KEY] || {};
            if (!isTrustedOrigin(window.location.origin, prev.trustedWebOrigin || null)) {
              return;
            }
            const next = {
              ...prev,
              lastWebAppUrl: verifiedOrigin,
              lastSyncedAt: Date.now(),
            };
            if (typeof payload.blockerEnabled === 'boolean') {
              next.blockerEnabled = payload.blockerEnabled;
            }
            if (typeof payload.strictMode === 'boolean') {
              next.strictMode = payload.strictMode;
            }
            if (typeof payload.focusLockActive === 'boolean') {
              next.focusLockActive = payload.focusLockActive;
            }
            if (Array.isArray(payload.customBlockedHosts)) {
              next.customBlockedHosts = cleanList(payload.customBlockedHosts);
            }
            if (Array.isArray(payload.unblockedHosts)) {
              next.unblockedHosts = cleanList(payload.unblockedHosts);
            }
            chrome.storage.local.set({ [STORAGE_KEY]: next }, publishStatus);
          });
        } catch {
          // Ignore invalidated context
        }
      }
    }

    try {
      if (document.documentElement) {
        document.documentElement.dataset.thinkfirstExtension = EXT_VERSION;
      }
    } catch {
      // Ignore
    }

    recordActiveUrl();
    publishStatus();

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        recordActiveUrl();
        publishStatus();
      });
    }
    window.addEventListener('load', () => {
      recordActiveUrl();
      publishStatus();
    });

    // Channel 1: Shared DOM CustomEvent (safe because initBridge only runs on verified exact origins)
    document.addEventListener('thinkfirst-web-event', (e) => {
      try {
        if (!isTrustedOrigin(window.location.origin, null)) {
          chrome.storage.local.get(STORAGE_KEY, (data) => {
            if (chrome.runtime.lastError) return;
            if (!isTrustedOrigin(window.location.origin, data?.[STORAGE_KEY]?.trustedWebOrigin || null)) return;
            const msg = typeof e.detail === 'string' ? JSON.parse(e.detail) : e.detail;
            if (msg && msg.type) handleWebCommand(msg.type, msg.payload);
          });
          return;
        }
        const msg = typeof e.detail === 'string' ? JSON.parse(e.detail) : e.detail;
        if (msg && msg.type) {
          handleWebCommand(msg.type, msg.payload);
        }
      } catch {
        // Ignore malformed payloads
      }
    });

    // Channel 2: window.postMessage — strictly verify same window AND exact origin
    window.addEventListener('message', (event) => {
      if (event.source !== window) return;
      if (!event.data || event.data.source !== 'thinkfirst-web') return;
      if (event.origin !== verifiedOrigin) return;
      handleWebCommand(event.data.type, event.data.payload);
    });

    try {
      chrome.storage.onChanged.addListener((changes, areaName) => {
        if (areaName === 'local' && changes[STORAGE_KEY]) {
          publishStatus();
        }
      });
    } catch {
      // Ignore
    }
  }
})();
