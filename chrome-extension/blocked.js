const params = new URLSearchParams(window.location.search);
const site = params.get('site') || 'this AI site';
const target = params.get('target') || `https://${site}`;
const isStrict = params.get('strict') === '1';

document.getElementById('site').textContent = site;

const countdownEl = document.getElementById('countdown');
const timerLabelEl = document.getElementById('timerLabel');
const unlockBtn = document.getElementById('unlockBtn');
const thoughtInput = document.getElementById('thoughtInput');
const wordCountEl = document.getElementById('wordCount');
const strictBanner = document.getElementById('strictBanner');
const reflectionWrap = document.getElementById('reflectionWrap');
const closeBtn = document.getElementById('closeBtn');

let remaining = 30;

function countWords(str) {
  return str.trim() ? str.trim().split(/\s+/).filter(Boolean).length : 0;
}

function safeTargetUrl(rawUrl) {
  try {
    const u = new URL(rawUrl);
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.href;
  } catch {
    // Fallback below
  }
  return `https://${String(site).replace(/[^a-z0-9.-]/gi, '')}`;
}

function syncUnlockButton() {
  if (isStrict) {
    unlockBtn.style.display = 'none';
    strictBanner.style.display = 'block';
    reflectionWrap.style.display = 'none';
    countdownEl.textContent = 'Locked';
    timerLabelEl.textContent = 'Strict Focus Mode active';
    return;
  }
  const words = countWords(thoughtInput.value);
  wordCountEl.textContent = `${words} / 8 words drafted locally (never sent anywhere)`;
  const ready = remaining <= 0 && words >= 8;
  unlockBtn.disabled = !ready;
  if (remaining > 0) {
    unlockBtn.textContent = `Wait ${remaining}s…`;
  } else if (words < 8) {
    unlockBtn.textContent = `Write ${8 - words} more word${8 - words === 1 ? '' : 's'}`;
  } else {
    unlockBtn.textContent = 'Allow 10m Pass';
  }
}

if (!isStrict) {
  const iv = setInterval(() => {
    remaining = Math.max(0, remaining - 1);
    countdownEl.textContent = remaining > 0 ? `${remaining}s` : 'Ready';
    if (remaining === 0) {
      timerLabelEl.textContent = 'Pause complete — write your first thought';
      clearInterval(iv);
    }
    syncUnlockButton();
  }, 1000);
  thoughtInput.addEventListener('input', syncUnlockButton);
}
syncUnlockButton();

closeBtn.addEventListener('click', () => {
  chrome.storage.local.get('tf_blocker_v2', (data) => {
    const appUrl = data?.tf_blocker_v2?.lastWebAppUrl;
    if (appUrl && /^https?:\/\//i.test(appUrl)) {
      window.location.href = appUrl;
    } else if (history.length > 1) {
      history.back();
    } else {
      window.close();
    }
  });
});

unlockBtn.addEventListener('click', () => {
  if (unlockBtn.disabled || isStrict) return;
  chrome.runtime.sendMessage({ type: 'GRANT_TEMP_PASS', site, minutes: 10 }, (res) => {
    if (res && res.ok) {
      window.location.href = safeTargetUrl(target);
    }
  });
});

chrome.storage.local.get('tf_blocker_v2', (data) => {
  const count = data?.tf_blocker_v2?.blockedToday || 1;
  document.getElementById('blockedStat').textContent = `${count} AI visit${count === 1 ? '' : 's'} stopped today`;
});
