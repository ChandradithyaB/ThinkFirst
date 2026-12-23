// Secure two-way bridge between ThinkFirst web app and extension storage.
// Strictly verifies exact origin before accepting any state/settings changes.
(() => {
  const STORAGE_KEY = 'tf_blocker_v2';
  const EXT_VERSION = '2.6.0';
  const BRIDGE_GUARD_ATTR = 'data-thinkfirst-bridge-id';

  const TRUSTED_ORIGINS = new Set([
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'https://ais-pre-lfnrxhnn6lg4vo5g5rcwpk-86897600373.us-east1.run.app',
  ]);

  function hasLiveRuntime() {
    try {
      return Boolean(typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id);
    } catch {
      return false;
    }
  }

  if (!hasLiveRuntime()) return;

  function normalizeOrigin(origin) {
    return String(origin || '').replace(/\/+$/, '').toLowerCase();
  }

  function isTrustedOrigin(origin, st) {
    const normalized = normalizeOrigin(origin);
    if (!normalized || normalized === 'null') return false;
    if (TRUSTED_ORIGINS.has(normalized)) return true;
    if (st && st.trustedWebOrigin && normalized === normalizeOrigin(st.trustedWebOrigin)) {
      return true;
    }
    if (st && Array.isArray(st.trustedWebOrigins)) {
      for (const extra of st.trustedWebOrigins) {
        if (normalized === normalizeOrigin(extra)) return true;
      }
    }
    return false;
  }

  const pageOrigin = window.location.origin;

  // Quick exit if already running a LIVE bridge for this exact extension runtime id
  const myRuntimeId = chrome.runtime.id;
  if (
    window.__thinkfirstBridgeRuntimeId === myRuntimeId &&
    window.__thinkfirstBridgeVersion === EXT_VERSION &&
    typeof window.__thinkfirstPublishStatus === 'function'
  ) {
    window.__thinkfirstPublishStatus();
    return;
  }

  function checkAndInit() {
    if (!hasLiveRuntime()) return;
    if (isTrustedOrigin(pageOrigin, null)) {
      initBridge(pageOrigin);
      return;
    }
    try {
      chrome.storage.local.get(STORAGE_KEY, (data) => {
        if (chrome.runtime.lastError) return;
        const st = data?.[STORAGE_KEY] || null;
        if (isTrustedOrigin(pageOrigin, st)) {
          initBridge(pageOrigin);
        }
      });
    } catch {
      // Ignore
    }
  }

  checkAndInit();

  function initBridge(verifiedOrigin) {
    if (!hasLiveRuntime()) return;

    if (typeof window.__thinkfirstBridgeCleanup === 'function') {
      try {
        window.__thinkfirstBridgeCleanup();
      } catch {
        // Ignore
      }
    }

    window.__thinkfirstBridgeRuntimeId = chrome.runtime.id;
    window.__thinkfirstBridgeVersion = EXT_VERSION;

    const cleanPatternList = (list) => {
      if (!Array.isArray(list)) return [];
      const seen = new Set();
      const out = [];
      for (const item of list.slice(0, 100)) {
        let c = String(item || '').toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '');
        c = c.split('?')[0].split('#')[0].replace(/\/+$/, '').trim();
        if (!c) continue;
        const slashIdx = c.indexOf('/');
        const norm =
          slashIdx === -1
            ? c.replace(/:\d+$/, '').replace(/\.+$/, '')
            : `${c.slice(0, slashIdx).replace(/:\d+$/, '').replace(/\.+$/, '')}${c.slice(slashIdx)}`;
        if (norm && !seen.has(norm)) {
          seen.add(norm);
          out.push(norm);
        }
      }
      return out;
    };

    const cleanExactHosts = (list) => {
      if (!Array.isArray(list)) return [];
      return Array.from(
        new Set(
          list
            .slice(0, 100)
            .map((d) =>
              String(d)
                .toLowerCase()
                .replace(/^https?:\/\//, '')
                .replace(/^www\./, '')
                .split('/')[0]
                .split('?')[0]
                .split('#')[0]
                .replace(/:\d+$/, '')
                .replace(/\.+$/, '')
                .trim()
            )
            .filter(Boolean)
        )
      );
    };

    // Custom blocked hosts (website + popup) ALWAYS win over unblockedHosts exceptions
    const mergeBlockedLists = (webBlocked, popupBlocked) => {
      return Array.from(new Set([...(webBlocked || []), ...(popupBlocked || [])]));
    };

    let lastPingNonce = null;

    function buildPayload(st) {
      const webBlockedHosts = cleanPatternList(st.webBlockedHosts);
      const popupBlockedHosts = cleanPatternList(st.popupBlockedHosts);
      const unblockedHosts = cleanExactHosts(st.unblockedHosts);
      const focusLockActive = Boolean(st.focusLockActive);
      const customBlockedHosts = mergeBlockedLists(webBlockedHosts, popupBlockedHosts);

      return {
        version: EXT_VERSION,
        bridgeOrigin: verifiedOrigin,
        nonce: lastPingNonce,
        blockerEnabled: st.blockerEnabled !== false,
        strictMode: Boolean(st.strictMode),
        focusLockActive,
        blockedToday: Number(st.blockedToday || 0),
        passesToday: Number(st.passesToday || 0),
        siteCountsToday: st.siteCountsToday && typeof st.siteCountsToday === 'object' ? st.siteCountsToday : {},
        webBlockedHosts,
        popupBlockedHosts,
        customBlockedHosts,
        unblockedHosts,
        lastSyncedAt: typeof st.lastSyncedAt === 'number' ? st.lastSyncedAt : null,
      };
    }

    function writeDataset(payload) {
      try {
        if (document.documentElement) {
          document.documentElement.dataset.thinkfirstExtension = EXT_VERSION;
          document.documentElement.dataset.thinkfirstExtStatus = JSON.stringify(payload);
          document.documentElement.setAttribute(BRIDGE_GUARD_ATTR, myRuntimeId);
        }
      } catch {
        // Ignore before documentElement exists
      }
    }

    function publishStatus(nonce) {
      if (!hasLiveRuntime()) {
        cleanup();
        return;
      }
      if (nonce) lastPingNonce = String(nonce);
      try {
        chrome.storage.local.get(STORAGE_KEY, (data) => {
          if (!hasLiveRuntime() || chrome.runtime.lastError) return;
          const st = data?.[STORAGE_KEY] || {};
          const payload = buildPayload(st);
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
        cleanup();
      }
    }

    window.__thinkfirstPublishStatus = publishStatus;

    function recordActiveUrl() {
      if (!hasLiveRuntime()) return;
      try {
        chrome.storage.local.get(STORAGE_KEY, (data) => {
          if (!hasLiveRuntime() || chrome.runtime.lastError) return;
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
      if (!hasLiveRuntime()) {
        cleanup();
        return;
      }
      if (type === 'THINKFIRST_PING') {
        recordActiveUrl();
        publishStatus(payload && payload.nonce ? payload.nonce : null);
        return;
      }

      if (type === 'THINKFIRST_SYNC_FROM_WEB' && payload && typeof payload === 'object') {
        try {
          chrome.storage.local.get(STORAGE_KEY, (data) => {
            if (!hasLiveRuntime() || chrome.runtime.lastError) return;
            const prev = data?.[STORAGE_KEY] || {};
            if (!isTrustedOrigin(window.location.origin, prev)) {
              return;
            }
            const next = {
              ...prev,
              lastWebAppUrl: verifiedOrigin,
              lastConnectedAt: Date.now(),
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
              next.webBlockedHosts = cleanPatternList(payload.customBlockedHosts);
            }
            if (Array.isArray(payload.unblockedHosts)) {
              next.unblockedHosts = cleanExactHosts(payload.unblockedHosts);
            }
            if (Array.isArray(payload.removePopupHosts)) {
              const removeSet = new Set(cleanPatternList(payload.removePopupHosts));
              next.popupBlockedHosts = cleanPatternList(prev.popupBlockedHosts).filter((h) => !removeSet.has(h));
            }

            // Explicit custom blocks always stay intact over default unblocked hosts
            next.customBlockedHosts = mergeBlockedLists(
              cleanPatternList(next.webBlockedHosts),
              cleanPatternList(next.popupBlockedHosts)
            );

            chrome.storage.local.set({ [STORAGE_KEY]: next }, () => {
              publishStatus(payload && payload.nonce ? payload.nonce : null);
            });
          });
        } catch {
          cleanup();
        }
      }
    }

    const onWebCustomEvent = (e) => {
      if (!hasLiveRuntime()) {
        cleanup();
        return;
      }
      try {
        const msg = typeof e.detail === 'string' ? JSON.parse(e.detail) : e.detail;
        if (!msg || !msg.type) return;
        if (isTrustedOrigin(window.location.origin, null)) {
          handleWebCommand(msg.type, msg.payload);
          return;
        }
        chrome.storage.local.get(STORAGE_KEY, (data) => {
          if (!hasLiveRuntime() || chrome.runtime.lastError) return;
          if (!isTrustedOrigin(window.location.origin, data?.[STORAGE_KEY] || null)) return;
          handleWebCommand(msg.type, msg.payload);
        });
      } catch {
        // Ignore malformed payloads
      }
    };

    const onWindowMessage = (event) => {
      if (!hasLiveRuntime()) {
        cleanup();
        return;
      }
      if (event.source !== window) return;
      if (!event.data || event.data.source !== 'thinkfirst-web') return;
      if (normalizeOrigin(event.origin) !== normalizeOrigin(verifiedOrigin)) return;
      handleWebCommand(event.data.type, event.data.payload);
    };

    // Respond honestly to live popup active-tab pings so popup only reports "Connected" within 10s
    const onRuntimeMessage = (msg, _sender, sendResponse) => {
      if (msg && msg.type === 'THINKFIRST_ACTIVE_PING') {
        sendResponse({
          ok: true,
          origin: verifiedOrigin,
          version: EXT_VERSION,
          timestamp: Date.now(),
        });
        return false;
      }
      return false;
    };

    const onStorageChanged = (changes, areaName) => {
      if (!hasLiveRuntime()) {
        cleanup();
        return;
      }
      if (areaName === 'local' && changes[STORAGE_KEY]) {
        publishStatus();
      }
    };

    const onDomReady = () => {
      recordActiveUrl();
      publishStatus();
    };

    function cleanup() {
      document.removeEventListener('thinkfirst-web-event', onWebCustomEvent);
      window.removeEventListener('message', onWindowMessage);
      document.removeEventListener('DOMContentLoaded', onDomReady);
      window.removeEventListener('load', onDomReady);
      try {
        chrome.runtime.onMessage.removeListener(onRuntimeMessage);
        chrome.storage.onChanged.removeListener(onStorageChanged);
      } catch {
        // Ignore
      }
    }

    window.__thinkfirstBridgeCleanup = cleanup;

    try {
      if (document.documentElement) {
        document.documentElement.dataset.thinkfirstExtension = EXT_VERSION;
        document.documentElement.setAttribute(BRIDGE_GUARD_ATTR, myRuntimeId);
      }
    } catch {
      // Ignore
    }

    document.addEventListener('thinkfirst-web-event', onWebCustomEvent);
    window.addEventListener('message', onWindowMessage);
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', onDomReady);
    }
    window.addEventListener('load', onDomReady);
    try {
      chrome.runtime.onMessage.addListener(onRuntimeMessage);
      chrome.storage.onChanged.addListener(onStorageChanged);
    } catch {
      // Ignore
    }

    recordActiveUrl();
    publishStatus();
  }
})();
