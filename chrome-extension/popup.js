const DEFAULT_STATE = {
  blockerEnabled: true,
  strictMode: false,
  focusLockActive: false,
  monitoringEnabled: true,
  allowlistUntil: {},
  customBlockedHosts: [],
  unblockedHosts: [],
  todayKey: new Date().toISOString().slice(0, 10),
  blockedToday: 0,
  passesToday: 0,
  siteCountsToday: {},
  lastWebAppUrl: null,
  lastSyncedAt: null,
};

async function loadState() {
  const data = await chrome.storage.local.get('tf_blocker_v2');
  return { ...DEFAULT_STATE, ...(data.tf_blocker_v2 || {}) };
}

async function saveState(st) {
  await chrome.storage.local.set({ tf_blocker_v2: st });
}

function formatSyncTime(ts) {
  if (!ts) return 'Not synced with website yet — open ThinkFirst tab to connect';
  const diffSec = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (diffSec < 60) return `Synced with website ${diffSec}s ago`;
  const diffMin = Math.round(diffSec / 60);
  return `Synced with website ${diffMin}m ago`;
}

async function render() {
  const st = await loadState();
  document.getElementById('blockerToggle').checked = Boolean(st.blockerEnabled);
  document.getElementById('strictToggle').checked = Boolean(st.strictMode);
  document.getElementById('blockedTotal').textContent = String(st.blockedToday || 0);
  document.getElementById('passesTotal').textContent = String(st.passesToday || 0);

  const customList = document.getElementById('customList');
  const parts = [formatSyncTime(st.lastSyncedAt)];
  if (st.focusLockActive) {
    parts.push('Focus Lock ON');
  }
  if (st.unblockedHosts && st.unblockedHosts.length > 0) {
    parts.push(`Unblocked: ${st.unblockedHosts.join(', ')}`);
  }
  if (st.customBlockedHosts && st.customBlockedHosts.length > 0) {
    parts.push(`Blocked: ${st.customBlockedHosts.length} synced sites`);
  }
  customList.textContent = parts.join(' · ');
}

document.getElementById('blockerToggle').addEventListener('change', async (e) => {
  const st = await loadState();
  st.blockerEnabled = e.target.checked;
  await saveState(st);
});

document.getElementById('strictToggle').addEventListener('change', async (e) => {
  const st = await loadState();
  st.strictMode = e.target.checked;
  await saveState(st);
});

document.getElementById('addSiteForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const input = document.getElementById('siteInput');
  const raw = input.value.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
  if (!raw) return;
  const st = await loadState();
  const list = Array.isArray(st.customBlockedHosts) ? st.customBlockedHosts : [];
  if (!list.includes(raw)) {
    list.push(raw);
    st.customBlockedHosts = list;
  }
  if (Array.isArray(st.unblockedHosts)) {
    st.unblockedHosts = st.unblockedHosts.filter((h) => h !== raw);
  }
  await saveState(st);
  input.value = '';
  render();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.tf_blocker_v2) {
    render();
  }
});

render();
