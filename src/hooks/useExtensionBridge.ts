import { useCallback, useEffect, useRef, useState } from 'react';

export interface ExtensionStatus {
  connected: boolean;
  version: string | null;
  blockerEnabled: boolean;
  strictMode: boolean;
  blockedToday: number;
  passesToday: number;
  siteCountsToday: Record<string, number>;
  unblockedHosts: string[];
  lastSyncedAt: number | null;
  isInIframe: boolean;
}

const INITIAL_STATUS: ExtensionStatus = {
  connected: false,
  version: null,
  blockerEnabled: true,
  strictMode: false,
  blockedToday: 0,
  passesToday: 0,
  siteCountsToday: {},
  unblockedHosts: [],
  lastSyncedAt: null,
  isInIframe: typeof window !== 'undefined' ? window.self !== window.top : false,
};

function parsePayload(raw: unknown): Omit<ExtensionStatus, 'isInIframe'> | null {
  try {
    const p = (typeof raw === 'string' ? JSON.parse(raw) : raw) as Record<string, unknown> | null;
    if (!p || typeof p !== 'object') return null;
    return {
      connected: true,
      version: typeof p.version === 'string' ? p.version : '2.5.0',
      blockerEnabled: p.blockerEnabled !== false,
      strictMode: Boolean(p.strictMode),
      blockedToday: Number(p.blockedToday || 0),
      passesToday: Number(p.passesToday || 0),
      siteCountsToday:
        p.siteCountsToday && typeof p.siteCountsToday === 'object'
          ? (p.siteCountsToday as Record<string, number>)
          : {},
      unblockedHosts: Array.isArray(p.unblockedHosts) ? (p.unblockedHosts as string[]) : [],
      lastSyncedAt: typeof p.lastSyncedAt === 'number' ? p.lastSyncedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

function sendToExtension(type: string, payload?: Record<string, unknown>) {
  // Channel 1: Shared DOM CustomEvent (safe across Chrome isolated worlds on verified origins)
  try {
    document.dispatchEvent(
      new CustomEvent('thinkfirst-web-event', {
        detail: JSON.stringify({ type, payload }),
      })
    );
  } catch {
    // Ignore
  }
  // Channel 2: window.postMessage scoped strictly to the current exact origin
  try {
    const targetOrigin =
      typeof window !== 'undefined' && window.location.origin && window.location.origin !== 'null'
        ? window.location.origin
        : '';
    if (targetOrigin) {
      window.postMessage({ source: 'thinkfirst-web', type, payload }, targetOrigin);
    }
  } catch {
    // Ignore
  }
}

export function useExtensionBridge(
  blockedDomains: string[],
  unblockedDomains: string[],
  focusActive: boolean
) {
  const [status, setStatus] = useState<ExtensionStatus>(INITIAL_STATUS);
  const connectedRef = useRef(false);
  connectedRef.current = status.connected;

  const applyPayload = useCallback((raw: unknown) => {
    const parsed = parsePayload(raw);
    if (!parsed) return;
    setStatus((prev) => ({
      ...parsed,
      isInIframe: prev.isInIframe,
    }));
  }, []);

  const checkDatasetAndPing = useCallback(() => {
    try {
      const ds = document.documentElement?.dataset;
      if (ds?.thinkfirstExtStatus) {
        applyPayload(ds.thinkfirstExtStatus);
      } else if (ds?.thinkfirstExtension) {
        // Bridge is definitely injected — ping it for full state immediately
        setStatus((prev) => ({
          ...prev,
          connected: true,
          version: ds.thinkfirstExtension || prev.version || '2.4.0',
        }));
      }
    } catch {
      // Ignore
    }
    sendToExtension('THINKFIRST_PING');
  }, [applyPayload]);

  useEffect(() => {
    const handleCustomEvent = (e: Event) => {
      const detail = (e as CustomEvent<unknown>).detail;
      applyPayload(detail);
    };

    const handleMessage = (event: MessageEvent) => {
      if (!event.data || event.data.source !== 'thinkfirst-extension') {
        return;
      }
      if (event.data.type === 'THINKFIRST_EXTENSION_STATUS' && event.data.payload) {
        applyPayload(event.data.payload);
      }
    };

    const handleFocusOrVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkDatasetAndPing();
      }
    };

    document.addEventListener('thinkfirst-extension-status', handleCustomEvent);
    window.addEventListener('message', handleMessage);
    window.addEventListener('focus', handleFocusOrVisibility);
    document.addEventListener('visibilitychange', handleFocusOrVisibility);

    // Check immediately + retry + gentle poll while disconnected
    checkDatasetAndPing();
    const quickRetry = window.setTimeout(checkDatasetAndPing, 450);
    const poll = window.setInterval(() => {
      if (!connectedRef.current) {
        checkDatasetAndPing();
      }
    }, 1500);

    return () => {
      document.removeEventListener('thinkfirst-extension-status', handleCustomEvent);
      window.removeEventListener('message', handleMessage);
      window.removeEventListener('focus', handleFocusOrVisibility);
      document.removeEventListener('visibilitychange', handleFocusOrVisibility);
      window.clearTimeout(quickRetry);
      window.clearInterval(poll);
    };
  }, [applyPayload, checkDatasetAndPing]);

  // Automatically sync blocked, unblocked, and Focus Lock state to the connected extension
  useEffect(() => {
    if (!status.connected) return;
    sendToExtension('THINKFIRST_SYNC_FROM_WEB', {
      customBlockedHosts: blockedDomains,
      unblockedHosts: unblockedDomains,
      focusLockActive: focusActive,
    });
  }, [status.connected, blockedDomains, unblockedDomains, focusActive]);

  const setBlockerEnabled = useCallback((enabled: boolean) => {
    sendToExtension('THINKFIRST_SYNC_FROM_WEB', { blockerEnabled: enabled });
  }, []);

  const setStrictMode = useCallback((strict: boolean) => {
    sendToExtension('THINKFIRST_SYNC_FROM_WEB', { strictMode: strict });
  }, []);

  return {
    extensionStatus: status,
    setBlockerEnabled,
    setStrictMode,
    reconnect: checkDatasetAndPing,
  };
}
