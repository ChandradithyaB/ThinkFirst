const STORAGE_KEY = 'tf_blocker_v2';

const {
  normalizeHost,
  normalizePattern,
  normalizeOrigin,
  cleanPatternList,
  cleanExactHostList,
  computeEffectiveBlocked,
  getActivePasses,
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

// Live bridge probe tracking: ONLY connected when active tab's bridge answers a ping within 10s
let lastBridgeReplyAt = 0;
let liveConnectedOrigin = null;
let debugOpen = false;

async function loadState() {
  const data = await chrome.storage.local.get(STORAGE_KEY);
  const st = { ...DEFAULT_STATE, ...(data[STORAGE_KEY] || {}) };
  st.webBlockedHosts = cleanPatternList(st.webBlockedHosts);
  st.popupBlockedHosts = cleanPatternList(st.popupBlockedHosts);
  st.unblockedHosts = cleanExactHostList(st.unblockedHosts);
  st.trustedWebOrigins = Array.isArray(st.trustedWebOrigins)
    ? Array.from(new Set(st.trustedWebOrigins.map(normalizeOrigin).filter(Boolean)))
    : [];
  st.allowlistUntil =
    st.allowlistUntil && typeof st.allowlistUntil === 'object' ? st.allowlistUntil : {};
  return st;
}

// IMPORTANT: Never update `lastSyncedAt` for local popup changes.
async function saveLocalState(st) {
  st.customBlockedHosts = computeEffectiveBlocked(st);
  await chrome.storage.local.set({ [STORAGE_KEY]: st });
}

function formatSyncTime(ts) {
  if (!ts) return 'Website sync pending';
  const diffSec = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (diffSec < 60) return `Website synced ${diffSec}s ago`;
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `Website synced ${diffMin}m ago`;
  return `Website synced ${Math.round(diffMin / 60)}h ago`;
}

function formatCountdown(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

async function probeActiveTabBridge() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.id || !tab.url || !/^https?:\/\//i.test(tab.url)) {
      lastBridgeReplyAt = 0;
      liveConnectedOrigin = null;
      return false;
    }

    const res = await new Promise((resolve) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve(null);
        }
      }, 650);

      chrome.tabs.sendMessage(tab.id, { type: 'THINKFIRST_ACTIVE_PING' }, (reply) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (chrome.runtime.lastError) {
          resolve(null);
          return;
        }
        resolve(reply);
      });
    });

    if (res && res.ok && res.origin) {
      lastBridgeReplyAt = Date.now();
      liveConnectedOrigin = normalizeOrigin(res.origin);
      return true;
    }
  } catch {
    // Ignore restricted/closed tab
  }
  return false;
}

async function render() {
  const st = await loadState();
  const now = Date.now();

  document.getElementById('blockerToggle').checked = Boolean(st.blockerEnabled);
  document.getElementById('strictToggle').checked = Boolean(st.strictMode);
  document.getElementById('blockedTotal').textContent = String(st.blockedToday || 0);
  document.getElementById('passesTotal').textContent = String(st.passesToday || 0);

  const syncBox = document.getElementById('syncBox');
  const syncStatus = document.getElementById('syncStatus');
  const syncSub = document.getElementById('syncSub');
  const connectBtn = document.getElementById('connectBtn');

  const isConnected = lastBridgeReplyAt > 0 && now - lastBridgeReplyAt <= 10000 && Boolean(liveConnectedOrigin);
  if (isConnected) {
    syncBox.className = 'sync-box ok';
    const extras = [formatSyncTime(st.lastSyncedAt)];
    if (st.focusLockActive) extras.push('Focus Lock ON');
    syncStatus.textContent = `Connected (${liveConnectedOrigin})`;
    syncSub.textContent = extras.join(' · ');
    connectBtn.textContent = 'Re-sync Active Tab';
  } else {
    syncBox.className = 'sync-box warn';
    syncStatus.textContent = 'Not connected';
    syncSub.textContent = 'No ThinkFirst bridge ping in the last 10s on this tab.';
    connectBtn.textContent = 'Connect & Sync This Tab';
  }

  // 1. Blocked sites (custom)
  const customBlockedEl = document.getElementById('customBlockedList');
  customBlockedEl.innerHTML = '';
  const customEntries = [];
  for (const h of st.popupBlockedHosts) {
    customEntries.push({ host: h, source: 'popup' });
  }
  for (const h of st.webBlockedHosts) {
    if (!st.popupBlockedHosts.includes(h)) {
      customEntries.push({ host: h, source: 'web' });
    }
  }
  if (customEntries.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty-hint';
    empty.textContent = 'None added yet. Built-in AI sites remain paused.';
    customBlockedEl.appendChild(empty);
  } else {
    for (const item of customEntries) {
      const chip = document.createElement('span');
      chip.className = 'chip';
      const label = document.createElement('span');
      label.textContent = `${item.host}`;
      const src = document.createElement('small');
      src.style.opacity = '0.65';
      src.textContent = item.source === 'web' ? '(site)' : '';
      const rm = document.createElement('button');
      rm.type = 'button';
      rm.textContent = '×';
      rm.title = `Remove ${item.host}`;
      rm.addEventListener('click', async () => {
        const latest = await loadState();
        latest.popupBlockedHosts = latest.popupBlockedHosts.filter((h) => h !== item.host);
        latest.webBlockedHosts = latest.webBlockedHosts.filter((h) => h !== item.host);
        await saveLocalState(latest);
        await chrome.runtime.sendMessage({ type: 'SCAN_OPEN_TABS' }).catch(() => {});
        render();
      });
      chip.appendChild(label);
      if (src.textContent) chip.appendChild(src);
      chip.appendChild(rm);
      customBlockedEl.appendChild(chip);
    }
  }

  // 2. Passes (active)
  const passesEl = document.getElementById('activePassesList');
  passesEl.innerHTML = '';
  const activePasses = getActivePasses(st.allowlistUntil, now);
  if (activePasses.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty-hint';
    empty.textContent = 'No active temporary passes.';
    passesEl.appendChild(empty);
  } else {
    for (const pass of activePasses) {
      const row = document.createElement('div');
      row.className = 'pass-row';
      const left = document.createElement('div');
      const strong = document.createElement('strong');
      strong.textContent = pass.host;
      const timer = document.createElement('span');
      timer.style.marginLeft = '6px';
      timer.textContent = `${formatCountdown(pass.remainingMs)} left`;
      left.appendChild(strong);
      left.appendChild(timer);

      const endBtn = document.createElement('button');
      endBtn.type = 'button';
      endBtn.className = 'end-pass-btn';
      endBtn.textContent = 'End early';
      endBtn.addEventListener('click', async () => {
        endBtn.disabled = true;
        await chrome.runtime.sendMessage({ type: 'END_PASS_EARLY', site: pass.host }).catch(() => {});
        render();
      });
      row.appendChild(left);
      row.appendChild(endBtn);
      passesEl.appendChild(row);
    }
  }

  // 3. Allowed (exact host exceptions)
  const allowedEl = document.getElementById('allowedList');
  allowedEl.innerHTML = '';
  if (st.unblockedHosts.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty-hint';
    empty.textContent = 'No unblocked default hosts.';
    allowedEl.appendChild(empty);
  } else {
    for (const host of st.unblockedHosts) {
      const chip = document.createElement('span');
      chip.className = 'chip allowed';
      const label = document.createElement('span');
      label.textContent = host;
      const rm = document.createElement('button');
      rm.type = 'button';
      rm.textContent = '×';
      rm.title = `Stop allowing ${host}`;
      rm.addEventListener('click', async () => {
        const latest = await loadState();
        latest.unblockedHosts = latest.unblockedHosts.filter((h) => h !== host);
        await saveLocalState(latest);
        await chrome.runtime.sendMessage({ type: 'SCAN_OPEN_TABS' }).catch(() => {});
        render();
      });
      chip.appendChild(label);
      chip.appendChild(rm);
      allowedEl.appendChild(chip);
    }
  }

  // 4. Debug panel
  const debugPanel = document.getElementById('debugPanel');
  if (debugOpen) {
    debugPanel.classList.add('open');
    debugPanel.textContent = JSON.stringify(
      {
        connectedOrigin: isConnected ? liveConnectedOrigin : null,
        blockerEnabled: Boolean(st.blockerEnabled),
        effectiveBlocked: computeEffectiveBlocked(st),
        activePasses: activePasses.map((p) => ({
          host: p.host,
          remainingSec: Math.ceil(p.remainingMs / 1000),
        })),
      },
      null,
      2
    );
  } else {
    debugPanel.classList.remove('open');
  }
}

document.getElementById('connectBtn').addEventListener('click', async () => {
  const syncBox = document.getElementById('syncBox');
  const syncStatus = document.getElementById('syncStatus');
  const syncSub = document.getElementById('syncSub');
  const btn = document.getElementById('connectBtn');
  btn.disabled = true;
  syncStatus.textContent = 'Connecting to ThinkFirst tab…';

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.id || !tab.url || !/^https?:\/\//i.test(tab.url)) {
      throw new Error('Open your ThinkFirst website tab first.');
    }

    const frames = await chrome.scripting.executeScript({
      target: { tabId: tab.id, allFrames: true },
      func: () => ({
        origin: window.location.origin,
        title: document.title || '',
        isThinkFirst:
          /thinkfirst/i.test(document.title || '') ||
          Boolean(document.querySelector('[data-thinkfirst-extension], #root')),
      }),
    });

    const candidateOrigins = Array.from(
      new Set(
        frames
          .map((f) => f.result)
          .filter((r) => r && r.origin && /^https?:\/\/[^/]+$/i.test(r.origin) && r.isThinkFirst)
          .map((r) => normalizeOrigin(r.origin))
      )
    );

    const topOrigin = normalizeOrigin(new URL(tab.url).origin);
    const toTrust = candidateOrigins.length > 0 ? candidateOrigins : [topOrigin];

    // Never trust AI sites
    const safeOrigins = [];
    for (const origin of toTrust) {
      const check = await chrome.runtime.sendMessage({ type: 'IS_AI_HOST', url: origin });
      if (!check || !check.isAi) {
        safeOrigins.push(origin);
      }
    }

    if (safeOrigins.length === 0) {
      throw new Error('This looks like an AI site. Switch to your ThinkFirst tab.');
    }

    const st = await loadState();
    st.trustedWebOrigins = Array.from(new Set([...st.trustedWebOrigins, ...safeOrigins]));
    st.lastWebAppUrl = safeOrigins[0];
    st.lastConnectedAt = Date.now();
    await saveLocalState(st);

    // Register persistent content scripts per origin so reload/restart stays connected
    await chrome.runtime.sendMessage({ type: 'REGISTER_BRIDGE_ORIGINS', origins: safeOrigins });

    // Inject fresh bridge immediately into this tab
    await chrome.scripting.executeScript({
      target: { tabId: tab.id, allFrames: true },
      files: ['content_bridge.js'],
    });

    await new Promise((r) => setTimeout(r, 150));
    const answered = await probeActiveTabBridge();
    if (answered) {
      syncBox.className = 'sync-box ok';
      syncStatus.textContent = `Connected (${liveConnectedOrigin})`;
      syncSub.textContent = 'Bridge registered across reloads.';
    } else {
      syncBox.className = 'sync-box warn';
      syncStatus.textContent = 'Registered origin, awaiting tab reply';
      syncSub.textContent = 'Reload the ThinkFirst page once to finish connecting.';
    }
    setTimeout(render, 200);
  } catch (err) {
    syncBox.className = 'sync-box warn';
    syncStatus.textContent = 'Not connected';
    syncSub.textContent = err instanceof Error ? err.message : 'Could not connect to this tab.';
  } finally {
    btn.disabled = false;
  }
});

document.getElementById('blockerToggle').addEventListener('change', async (e) => {
  const st = await loadState();
  st.blockerEnabled = e.target.checked;
  await saveLocalState(st);
  if (st.blockerEnabled) {
    await chrome.runtime.sendMessage({ type: 'SCAN_OPEN_TABS' }).catch(() => {});
  }
  render();
});

document.getElementById('strictToggle').addEventListener('change', async (e) => {
  const st = await loadState();
  st.strictMode = e.target.checked;
  await saveLocalState(st);
  if (st.strictMode) {
    await chrome.runtime.sendMessage({ type: 'SCAN_OPEN_TABS' }).catch(() => {});
  }
  render();
});

document.getElementById('addSiteForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const input = document.getElementById('siteInput');
  const rawPattern = normalizePattern(input.value);
  const rawHost = normalizeHost(input.value);
  if (!rawPattern) return;
  const st = await loadState();
  if (!st.popupBlockedHosts.includes(rawPattern)) {
    st.popupBlockedHosts.push(rawPattern);
  }
  // Remove exact host from unblockedHosts if present; custom blocks also win in matcher
  st.unblockedHosts = st.unblockedHosts.filter((h) => normalizeHost(h) !== rawHost);
  await saveLocalState(st);
  await chrome.runtime.sendMessage({ type: 'SCAN_OPEN_TABS' }).catch(() => {});
  input.value = '';
  render();
});

document.getElementById('debugToggle').addEventListener('click', () => {
  debugOpen = !debugOpen;
  render();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes[STORAGE_KEY]) {
    render();
  }
});

(async () => {
  await probeActiveTabBridge();
  await render();
})();

// Keep pass timers ticking every 1s & re-verify bridge every 2s while popup is open
let tickCount = 0;
setInterval(async () => {
  tickCount += 1;
  if (tickCount % 2 === 0) {
    await probeActiveTabBridge();
  }
  await render();
}, 1000);
