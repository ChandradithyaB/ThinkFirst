import { useCallback, useEffect, useRef, useState } from 'react';

export interface ExtensionStatus {
  connected: boolean;
  version: string | null;
  blockerEnabled: boolean;
  strictMode: boolean;
  blockedToday: number;
  passesToday: number;
  siteCountsToday: Record<string, number>;
  popupBlockedHosts: string[];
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
  popupBlockedHosts: [],
  unblockedHosts: [],
  lastSyncedAt: null,
  isInIframe: typeof window !== 'undefined' ? window.self !== window.top : false,
};

function parsePayload(raw: unknown): (Omit<ExtensionStatus, 'isInIframe'> & { nonce?: string | null }) | null {
  try {
    const p = (typeof raw === 'string' ? JSON.parse(raw) : raw) as Record<string, unknown> | null;
    if (!p || typeof p !== 'object') return null;
    return {
      connected: true,
      version: typeof p.version === 'string' ? p.version : '2.6.0',
      blockerEnabled: p.blockerEnabled !== false,
      strictMode: Boolean(p.strictMode),
      blockedToday: Number(p.blockedToday || 0),
      passesToday: Number(p.passesToday || 0),
      siteCountsToday:
        p.siteCountsToday && typeof p.siteCountsToday === 'object'
          ? (p.siteCountsToday as Record<string, number>)
          : {},
      popupBlockedHosts: Array.isArray(p.popupBlockedHosts)
        ? p.popupBlockedHosts.map((h) => String(h).trim().toLowerCase()).filter(Boolean)
        : [],
      unblockedHosts: Array.isArray(p.unblockedHosts)
        ? p.unblockedHosts.map((h) => String(h).trim().toLowerCase()).filter(Boolean)
        : [],
      lastSyncedAt: typeof p.lastSyncedAt === 'number' ? p.lastSyncedAt : null,
      nonce: typeof p.nonce === 'string' ? p.nonce : null,
    };
  } catch {
    return null;
  }
}

function sendToExtension(type: string, payload?: Record<string, unknown>) {
  // Channel 1: Shared DOM CustomEvent (works across Chrome isolated worlds on verified origins)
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
  focusActive: boolean,
  onPopupSitesReceived?: (hosts: string[]) => void
) {
  const [status, setStatus] = useState<ExtensionStatus>(INITIAL_STATUS);
  const connectedRef = useRef(false);
  const lastLiveReplyRef = useRef<number>(0);
  const blockedRef = useRef<string[]>(blockedDomains);
  const unblockedRef = useRef<string[]>(unblockedDomains);
  const focusRef = useRef<boolean>(focusActive);
  const onPopupSitesRef = useRef(onPopupSitesReceived);
  connectedRef.current = status.connected;
  blockedRef.current = blockedDomains;
  unblockedRef.current = unblockedDomains;
  focusRef.current = focusActive;
  onPopupSitesRef.current = onPopupSitesReceived;

  const applyPayload = useCallback((raw: unknown, isLiveEvent: boolean) => {
    const parsed = parsePayload(raw);
    if (!parsed) return;
    if (isLiveEvent) {
      lastLiveReplyRef.current = Date.now();
    }
    setStatus((prev) => ({
      connected: true,
      version: parsed.version,
      blockerEnabled: parsed.blockerEnabled,
      strictMode: parsed.strictMode,
      blockedToday: parsed.blockedToday,
      passesToday: parsed.passesToday,
      siteCountsToday: parsed.siteCountsToday,
      popupBlockedHosts: parsed.popupBlockedHosts,
      unblockedHosts: parsed.unblockedHosts,
      lastSyncedAt: parsed.lastSyncedAt,
      isInIframe: prev.isInIframe,
    }));
    if (parsed.popupBlockedHosts.length > 0 && onPopupSitesRef.current) {
      onPopupSitesRef.current(parsed.popupBlockedHosts);
    }
  }, []);

  const pingAndSync = useCallback(() => {
    const nonce = `tf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    sendToExtension('THINKFIRST_PING', { nonce });

    // If a live reply arrived recently we're verified connected; otherwise read dataset as fallback
    const hadLiveReply = Date.now() - lastLiveReplyRef.current < 8000;
    if (!hadLiveReply) {
      try {
        const ds = document.documentElement?.dataset;
        if (ds?.thinkfirstExtStatus) {
          // Verify bridge is still alive by checking whether a live reply comes back shortly
          const before = lastLiveReplyRef.current;
          window.setTimeout(() => {
            if (lastLiveReplyRef.current === before) {
              // Stale DOM attribute left over after extension reload — mark disconnected honestly
              setStatus((prev) => (prev.connected ? { ...prev, connected: false } : prev));
            }
          }, 900);
        }
      } catch {
        // Ignore
      }
    }
  }, []);

  const syncNow = useCallback(() => {
    const nonce = `tf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    sendToExtension('THINKFIRST_SYNC_FROM_WEB', {
      nonce,
      customBlockedHosts: blockedRef.current,
      unblockedHosts: unblockedRef.current,
      focusLockActive: focusRef.current,
    });
    pingAndSync();
  }, [pingAndSync]);

  useEffect(() => {
    const handleCustomEvent = (e: Event) => {
      const detail = (e as CustomEvent<unknown>).detail;
      applyPayload(detail, true);
    };

    const handleMessage = (event: MessageEvent) => {
      if (event.source !== window) return;
      if (
        typeof window !== 'undefined' &&
        window.location.origin &&
        window.location.origin !== 'null' &&
        event.origin !== window.location.origin
      ) {
        return;
      }
      if (!event.data || event.data.source !== 'thinkfirst-extension') return;
      if (event.data.type === 'THINKFIRST_EXTENSION_STATUS' && event.data.payload) {
        applyPayload(event.data.payload, true);
      }
    };

    const handleFocusOrVisibility = () => {
      if (document.visibilityState === 'visible') {
        pingAndSync();
      }
    };

    document.addEventListener('thinkfirst-extension-status', handleCustomEvent);
    window.addEventListener('message', handleMessage);
    window.addEventListener('focus', handleFocusOrVisibility);
    document.addEventListener('visibilitychange', handleFocusOrVisibility);

    // Ping immediately + quick retry + gentle poll while disconnected
    pingAndSync();
    const quickRetry = window.setTimeout(pingAndSync, 400);
    const poll = window.setInterval(() => {
      if (!connectedRef.current) {
        pingAndSync();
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
  }, [applyPayload, pingAndSync]);

  // Automatically push blocked, unblocked, and Focus Lock state whenever connected or rules change
  const blockedKey = blockedDomains.join('|');
  const unblockedKey = unblockedDomains.join('|');
  useEffect(() => {
    if (!status.connected) return;
    sendToExtension('THINKFIRST_SYNC_FROM_WEB', {
      customBlockedHosts: blockedDomains,
      unblockedHosts: unblockedDomains,
      focusLockActive: focusActive,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status.connected, blockedKey, unblockedKey, focusActive]);

  const setBlockerEnabled = useCallback((enabled: boolean) => {
    setStatus((prev) => ({ ...prev, blockerEnabled: enabled }));
    sendToExtension('THINKFIRST_SYNC_FROM_WEB', { blockerEnabled: enabled });
  }, []);

  const setStrictMode = useCallback((strict: boolean) => {
    setStatus((prev) => ({ ...prev, strictMode: strict }));
    sendToExtension('THINKFIRST_SYNC_FROM_WEB', { strictMode: strict });
  }, []);

  const removePopupHost = useCallback((domain: string) => {
    sendToExtension('THINKFIRST_SYNC_FROM_WEB', { removePopupHosts: [domain] });
  }, []);

  return {
    extensionStatus: status,
    setBlockerEnabled,
    setStrictMode,
    removePopupHost,
    reconnect: syncNow,
  };
}
