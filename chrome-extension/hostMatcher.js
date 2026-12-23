// Shared pure host-matching and effective-blocklist logic for ThinkFirst MV3 extension
// Supports Chrome service worker (`importScripts`), extension popup (`<script>`), and Node/Vitest (`require` / `createRequire`).

(function initThinkFirstHostMatcher(root) {
  const TRUSTED_WEB_ORIGINS = [
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'https://ais-pre-lfnrxhnn6lg4vo5g5rcwpk-86897600373.us-east1.run.app',
  ];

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
    'github.com/features/copilot',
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

  function normalizeOrigin(raw) {
    const str = String(raw || '').trim();
    if (!str) return '';
    try {
      const u = new URL(str);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
      return u.origin.toLowerCase();
    } catch {
      return str.replace(/\/+$/, '').toLowerCase();
    }
  }

  function normalizeHost(raw) {
    let cleaned = String(raw || '').trim().toLowerCase();
    if (!cleaned) return '';
    cleaned = cleaned.replace(/^https?:\/\//, '').replace(/^www\./, '');
    // Strip path, query, fragment, and trailing port
    cleaned = cleaned.split('/')[0].split('?')[0].split('#')[0];
    cleaned = cleaned.replace(/:\d+$/, '').replace(/\.+$/, '').trim();
    return cleaned;
  }

  function normalizePattern(raw) {
    let cleaned = String(raw || '').trim().toLowerCase();
    if (!cleaned) return '';
    cleaned = cleaned.replace(/^https?:\/\//, '').replace(/^www\./, '');
    cleaned = cleaned.split('?')[0].split('#')[0].replace(/\/+$/, '').trim();
    if (!cleaned) return '';
    const slashIdx = cleaned.indexOf('/');
    if (slashIdx === -1) {
      return cleaned.replace(/:\d+$/, '').replace(/\.+$/, '').trim();
    }
    const hostPart = cleaned.slice(0, slashIdx).replace(/:\d+$/, '').replace(/\.+$/, '');
    const pathPart = cleaned.slice(slashIdx);
    return hostPart ? `${hostPart}${pathPart}` : '';
  }

  function stableScriptId(origin) {
    const norm = normalizeOrigin(origin);
    let hash = 2166136261;
    for (let i = 0; i < norm.length; i += 1) {
      hash ^= norm.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const slug = norm
      .replace(/^https?:\/\//, '')
      .replace(/[^a-z0-9]+/gi, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 32);
    return `tf_bridge_${slug}_${(hash >>> 0).toString(36)}`;
  }

  function hostMatchesPattern(host, hostPath, pattern) {
    const cleaned = normalizePattern(pattern);
    if (!cleaned) return false;
    if (cleaned.includes('/')) {
      return hostPath === cleaned || hostPath.startsWith(`${cleaned}/`) || hostPath.startsWith(cleaned);
    }
    return host === cleaned || host.endsWith(`.${cleaned}`);
  }

  function cleanPatternList(list) {
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    const out = [];
    for (const item of list) {
      const p = normalizePattern(item);
      if (p && !seen.has(p)) {
        seen.add(p);
        out.push(p);
      }
    }
    return out;
  }

  function cleanExactHostList(list) {
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    const out = [];
    for (const item of list) {
      const h = normalizeHost(item);
      if (h && !seen.has(h)) {
        seen.add(h);
        out.push(h);
      }
    }
    return out;
  }

  /**
   * Returns explicit custom blocked patterns from website & popup.
   * Explicit custom blocks ALWAYS survive unblockedHosts entries (custom wins over default allow).
   */
  function computeEffectiveBlocked(state) {
    const st = state || {};
    const web = Array.isArray(st.webBlockedHosts) ? st.webBlockedHosts : [];
    const popup = Array.isArray(st.popupBlockedHosts) ? st.popupBlockedHosts : [];
    // Include legacy customBlockedHosts only if neither separated list has entries
    const legacy =
      web.length === 0 && popup.length === 0 && Array.isArray(st.customBlockedHosts)
        ? st.customBlockedHosts
        : [];
    return cleanPatternList([...web, ...popup, ...legacy]);
  }

  function isTrustedWebOrigin(urlOrOrigin, extraTrustedOrigins) {
    const targetOrigin = normalizeOrigin(urlOrOrigin);
    if (!targetOrigin || targetOrigin === 'null') return false;
    const allTrusted = new Set(
      [...TRUSTED_WEB_ORIGINS, ...(Array.isArray(extraTrustedOrigins) ? extraTrustedOrigins : [])]
        .map(normalizeOrigin)
        .filter(Boolean)
    );
    return allTrusted.has(targetOrigin);
  }

  /**
   * Determines whether a URL should be paused by ThinkFirst.
   * Precedence:
   *  1. Trusted ThinkFirst web origins (and localhost/127.0.0.1/AI Studio /apps iframe) -> NEVER blocked (even *.ai or chat.*)
   *  2. Explicit custom blocked sites (webBlockedHosts + popupBlockedHosts) -> ALWAYS blocked (wins over unblockedHosts!)
   *  3. Exact-host unblocked exceptions (`unblockedHosts`) when Focus Lock is OFF -> allowed ONLY for that exact host
   *  4. Default AI_DOMAINS, `*.ai`, and `chat.*` heuristics -> blocked
   */
  function matchesAiSite(
    urlString,
    customBlockedHosts = [],
    unblockedHosts = [],
    focusLockActive = false,
    trustedWebOrigins = []
  ) {
    try {
      const u = new URL(urlString);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;

      // 1. Exclude trusted ThinkFirst web app origins even if domain ends in .ai or starts with chat.
      if (isTrustedWebOrigin(u.origin, trustedWebOrigins)) {
        return null;
      }

      const host = normalizeHost(u.hostname);
      const pathname = u.pathname.toLowerCase();
      const hostPath = `${host}${pathname}`;

      if (
        host === 'localhost' ||
        host === '127.0.0.1' ||
        (host === 'aistudio.google.com' && pathname.includes('/apps'))
      ) {
        return null;
      }

      // 2. Explicit custom blocks always win over default-app unblocked exceptions
      const customPatterns = cleanPatternList(customBlockedHosts);
      for (const pattern of customPatterns) {
        if (hostMatchesPattern(host, hostPath, pattern)) {
          return host;
        }
      }

      // 3. Unblock exceptions apply ONLY to that exact host (never subdomains, never custom-blocked hosts)
      if (!focusLockActive) {
        const exactAllowed = cleanExactHostList(unblockedHosts);
        for (const allowedHost of exactAllowed) {
          if (host === allowedHost) {
            return null;
          }
        }
      }

      // 4. Built-in AI site heuristics
      for (const pattern of AI_DOMAINS) {
        if (hostMatchesPattern(host, hostPath, pattern)) {
          return host;
        }
      }

      if (host.endsWith('.ai')) {
        return host;
      }
      if (
        host.startsWith('chat.') &&
        !host.includes('twitch') &&
        !host.includes('whatsapp') &&
        !host.includes('google')
      ) {
        return host;
      }
      return null;
    } catch {
      return null;
    }
  }

  function getActivePasses(allowlistUntil, nowMs = Date.now()) {
    if (!allowlistUntil || typeof allowlistUntil !== 'object') return [];
    const active = [];
    for (const [host, until] of Object.entries(allowlistUntil)) {
      const expiresAt = Number(until);
      if (Number.isFinite(expiresAt) && expiresAt > nowMs) {
        active.push({
          host: normalizeHost(host) || host,
          expiresAt,
          remainingMs: expiresAt - nowMs,
        });
      }
    }
    active.sort((a, b) => a.expiresAt - b.expiresAt);
    return active;
  }

  const api = {
    TRUSTED_WEB_ORIGINS,
    AI_DOMAINS,
    normalizeOrigin,
    normalizeHost,
    normalizePattern,
    stableScriptId,
    hostMatchesPattern,
    cleanPatternList,
    cleanExactHostList,
    computeEffectiveBlocked,
    isTrustedWebOrigin,
    matchesAiSite,
    getActivePasses,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.ThinkFirstHostMatcher = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
