import { describe, expect, it } from 'vitest';
import '../../chrome-extension/hostMatcher.js';

interface HostMatcherApi {
  TRUSTED_WEB_ORIGINS: string[];
  normalizeOrigin: (value: string) => string;
  normalizeHost: (value: string) => string;
  normalizePattern: (value: string) => string;
  stableScriptId: (origin: string) => string;
  hostMatchesPattern: (host: string, hostPath: string, pattern: string) => boolean;
  computeEffectiveBlocked: (state: {
    webBlockedHosts?: string[];
    popupBlockedHosts?: string[];
    customBlockedHosts?: string[];
    unblockedHosts?: string[];
  }) => string[];
  isTrustedWebOrigin: (urlOrOrigin: string, extraTrustedOrigins?: string[]) => boolean;
  matchesAiSite: (
    urlString: string,
    customBlockedHosts?: string[],
    unblockedHosts?: string[],
    focusLockActive?: boolean,
    trustedWebOrigins?: string[]
  ) => string | null;
  getActivePasses: (
    allowlistUntil?: Record<string, number>,
    nowMs?: number
  ) => Array<{ host: string; expiresAt: number; remainingMs: number }>;
}

const matcher = (globalThis as unknown as { ThinkFirstHostMatcher: HostMatcherApi }).ThinkFirstHostMatcher;

describe('Chrome Extension hostMatcher', () => {
  it('excludes built-in and custom trusted web origins from blocking even with .ai or chat. domains', () => {
    const publicUrl = 'https://ais-pre-lfnrxhnn6lg4vo5g5rcwpk-86897600373.us-east1.run.app';
    expect(matcher.isTrustedWebOrigin(publicUrl)).toBe(true);
    expect(matcher.matchesAiSite(`${publicUrl}/#shield`, [], [], false)).toBeNull();

    // Even if a user hosts ThinkFirst on a custom origin starting with chat. or ending in .ai
    const customTrusted = 'https://chat.thinkfirst.ai';
    expect(matcher.matchesAiSite(`${customTrusted}/practice`, [], [], false, [customTrusted])).toBeNull();
    // Without trusting it, chat.thinkfirst.ai would be blocked
    expect(matcher.matchesAiSite(`${customTrusted}/practice`, [], [], false, [])).toBe('chat.thinkfirst.ai');
  });

  it('gives explicit custom blocks priority over unblockedHosts exceptions', () => {
    const state = {
      popupBlockedHosts: ['claude.ai', 'reddit.com'],
      webBlockedHosts: ['custom-study.example.com'],
      unblockedHosts: ['claude.ai', 'reddit.com', 'perplexity.ai'],
    };

    const effectiveBlocked = matcher.computeEffectiveBlocked(state);
    expect(effectiveBlocked).toContain('claude.ai');
    expect(effectiveBlocked).toContain('reddit.com');
    expect(effectiveBlocked).toContain('custom-study.example.com');

    expect(matcher.matchesAiSite('https://claude.ai/chats', effectiveBlocked, state.unblockedHosts, false)).toBe(
      'claude.ai'
    );
    expect(matcher.matchesAiSite('https://www.reddit.com/r/all', effectiveBlocked, state.unblockedHosts, false)).toBe(
      'reddit.com'
    );
    expect(matcher.matchesAiSite('https://perplexity.ai/search', effectiveBlocked, state.unblockedHosts, false)).toBeNull();
  });

  it('applies unblockedHosts strictly to the exact normalized host, never subdomains', () => {
    const unblockedHosts = ['openai.com'];

    // Exact host openai.com (or www.openai.com normalized) matches unblockedHosts
    expect(matcher.matchesAiSite('https://openai.com/pricing', [], unblockedHosts, false)).toBeNull();
    expect(matcher.matchesAiSite('https://www.openai.com/pricing', [], unblockedHosts, false)).toBeNull();

    // Subdomain chat.openai.com must still be blocked
    expect(matcher.matchesAiSite('https://chat.openai.com/', [], unblockedHosts, false)).toBe('chat.openai.com');
  });

  it('supports custom domains, subdomains, path patterns, Focus Lock override, and active passes', () => {
    const customBlocked = ['example.com'];
    const unblockedHosts = ['perplexity.ai'];

    // Custom block matches apex and subdomains
    expect(matcher.matchesAiSite('https://sub.example.com/page', customBlocked, unblockedHosts, false)).toBe(
      'sub.example.com'
    );

    // Built-in path match
    expect(matcher.matchesAiSite('https://github.com/features/copilot', customBlocked, unblockedHosts, false)).toBe(
      'github.com'
    );
    expect(matcher.matchesAiSite('https://github.com/torvalds/linux', customBlocked, unblockedHosts, false)).toBeNull();

    // Focus Lock overrides unblockedHosts exceptions
    expect(matcher.matchesAiSite('https://perplexity.ai/', customBlocked, unblockedHosts, true)).toBe('perplexity.ai');

    // Active passes sorted by earliest expiry; expired filtered out
    const now = 1_700_000_000_000;
    const activePasses = matcher.getActivePasses(
      {
        'perplexity.ai': now + 240_000,
        'chatgpt.com': now + 120_000,
        'expired.ai': now - 5_000,
      },
      now
    );
    expect(activePasses.map((p) => p.host)).toEqual(['chatgpt.com', 'perplexity.ai']);
    expect(activePasses[0].remainingMs).toBe(120_000);
  });

  it('generates stable script IDs per origin', () => {
    const id1 = matcher.stableScriptId('https://App.Example.com/path');
    const id2 = matcher.stableScriptId('https://app.example.com');
    const id3 = matcher.stableScriptId('https://other.example.com');
    expect(id1).toBe(id2);
    expect(id1).not.toBe(id3);
    expect(id1.startsWith('tf_bridge_')).toBe(true);
  });
});
