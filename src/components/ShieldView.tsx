import { useEffect, useState } from 'react';
import {
  Ban,
  Clock,
  Download,
  HeartHandshake,
  Lock,
  Plus,
  ShieldCheck,
  ShieldOff,
  Trash2,
  Unlock,
  WifiOff,
} from 'lucide-react';
import type { BlockedAIApp, ShieldEvent, ShieldState } from '../types';
import type { ExtensionStatus } from '../hooks/useExtensionBridge';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface ShieldViewProps {
  shield: ShieldState;
  remainingSeconds: number;
  monitoringEnabled: boolean;
  onToggleMonitoring: () => void;
  onStartFocus: (minutes: number) => void;
  onEndFocusEarly: (reason: string) => void;
  onToggleAppBlock: (appId: string) => void;
  onUpdateAppLimit: (appId: string, minutes: number) => void;
  onLogAppUsage: (appId: string, minutesDelta: number) => void;
  onAttemptOpenApp: (appId: string) => void;
  onAddCustomApp: (name: string, domain: string, limitMinutes: number) => void;
  onRemoveApp: (appId: string) => void;
  onUpdateDailyCap: (minutes: number) => void;
  onClearEvents: () => void;
  onInterceptSite: (domain: string) => void;
  extensionStatus: ExtensionStatus;
  onSetExtBlocker: (enabled: boolean) => void;
  onSetExtStrict: (strict: boolean) => void;
  onReconnectExt?: () => void;
  onRequestRecovery: (mode: 'pass' | 'self_report', siteOrTask: string) => void;
}

const DURATION_PRESETS = [15, 25, 45, 60];
const LIMIT_STEPS = [0, 10, 20, 30];

export function ShieldView({
  shield,
  remainingSeconds,
  monitoringEnabled,
  onToggleMonitoring,
  onStartFocus,
  onEndFocusEarly,
  onToggleAppBlock,
  onUpdateAppLimit,
  onLogAppUsage,
  onAttemptOpenApp,
  onAddCustomApp,
  onRemoveApp,
  onUpdateDailyCap,
  onClearEvents,
  onInterceptSite,
  extensionStatus,
  onSetExtBlocker,
  onSetExtStrict,
  onReconnectExt,
  onRequestRecovery,
}: ShieldViewProps) {
  const [selectedDuration, setSelectedDuration] = useState<number>(shield.focusDurationMinutes || 25);
  const [testUrl, setTestUrl] = useState('');
  const [newName, setNewName] = useState('');
  const [newDomain, setNewDomain] = useState('');
  const [newLimit, setNewLimit] = useState<number>(0);
  const [addedBanner, setAddedBanner] = useState<string | null>(null);
  const [addError, setAddError] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const isOnline = useOnlineStatus();

  const focusActive = remainingSeconds > 0 || shield.strictFocusActive;

  const totalUsedToday = shield.apps.reduce((sum, a) => sum + a.usedMinutesToday, 0);
  const totalBlockedToday = shield.apps.reduce((sum, a) => sum + a.blockedAttemptsToday, 0);
  const budgetPct =
    shield.dailyAiCapMinutes > 0
      ? Math.min(100, Math.round((totalUsedToday / shield.dailyAiCapMinutes) * 100))
      : 100;

  const formatCountdown = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const handleAddAppSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAddError(null);
    const raw = newName.trim();
    if (!raw) {
      setAddError('Enter a site name or domain like quizlet.com first.');
      return;
    }
    const looksLikeDomain = raw.includes('.') && !raw.includes(' ');
    const displayName = looksLikeDomain
      ? raw.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0]
      : raw;
    const cleanedDomain = (
      newDomain.trim().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0] ||
      (looksLikeDomain ? displayName.toLowerCase() : `${raw.toLowerCase().replace(/\s+/g, '')}.com`)
    ).trim();
    if (!cleanedDomain || !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(cleanedDomain)) {
      setAddError('Please enter a valid domain such as quizlet.com or grok.com.');
      return;
    }
    onAddCustomApp(displayName, cleanedDomain, newLimit);
    setAddedBanner(`${displayName} (${cleanedDomain}) added & synced to Chrome!`);
    window.setTimeout(() => setAddedBanner(null), 3200);
    setNewName('');
    setNewDomain('');
    setNewLimit(0);
    setShowAddForm(false);
  };

  const maxChartMin = Math.max(
    shield.dailyAiCapMinutes || 20,
    ...shield.apps.map((a) => Math.max(a.usedMinutesToday, a.dailyLimitMinutes)),
    20
  );

  return (
    <div className="space-y-6 pb-24">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
            Shield
          </p>
          <h1 className="mt-1 font-display text-3xl font-black text-slate-900 dark:text-white text-balance">
            Pause AI tabs so you think first
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            ThinkFirst slows you down and helps you recover.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
          <button
            type="button"
            onClick={() => onRequestRecovery('self_report', 'AI chat')}
            className="btn-duo btn-duo-surface flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold"
          >
            <HeartHandshake className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <span>I used AI</span>
          </button>
          {focusActive ? (
            <span className="inline-flex items-center gap-1.5 text-rose-700 dark:text-rose-400">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Shield Active · {formatCountdown(remainingSeconds)}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <ShieldCheck className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              {shield.apps.filter((a) => a.blocked).length} of {shield.apps.length} blocked
            </span>
          )}
        </div>
      </header>

      {/* Live AI Website Stop Gate */}
      <section className="rounded-2xl border border-teal-200 bg-gradient-to-br from-teal-50/70 to-white p-5 sm:p-6 dark:border-teal-900/70 dark:from-teal-950/35 dark:to-[#141C24]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-xl">
            <p className="text-xs font-semibold text-teal-800 dark:text-teal-300">
              AI Website Interceptor
            </p>
            <h2 className="mt-1 font-display text-xl font-semibold text-slate-900 dark:text-white">
              Stop yourself before opening any AI website
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Try opening any AI site below to preview the <strong>Think First</strong> pause gate (simulated inside
              this web page). For <em>real</em> automatic blocking across Chrome, Brave, or Edge tabs (30+ sites &amp;
              all <code>*.ai</code> domains), install the companion v2.6 Chrome extension.
            </p>
          </div>
          <a
            href="/api/download-chrome-extension"
            download="ThinkFirst-Chrome-Extension.zip"
            className="flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{extensionStatus.connected ? 'Update Extension (.zip)' : 'Install Browser Blocker (.zip)'}</span>
          </a>
        </div>

        {/* Live Connected Chrome Extension Bar */}
        <div
          className={`mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs ${
            extensionStatus.connected
              ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900 dark:bg-emerald-950/35'
              : 'border-slate-200 bg-white/80 dark:border-slate-800 dark:bg-slate-900/60'
          }`}
        >
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-slate-900 dark:text-white">
              {extensionStatus.connected ? (
                <span className="text-emerald-800 dark:text-emerald-300">
                  Connected to Chrome Extension v{extensionStatus.version}
                </span>
              ) : (
                <span className="text-slate-700 dark:text-slate-300">
                  Extension not connected — update/reload in chrome://extensions, then click the toolbar icon →
                  <strong> Connect &amp; Sync This Tab</strong>
                </span>
              )}
            </p>
            {extensionStatus.connected && (
              <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                <span className="font-mono font-semibold">{extensionStatus.blockedToday}</span> AI visits stopped in
                Chrome today · <span className="font-mono">{extensionStatus.passesToday}</span> 10m passes used
                {extensionStatus.lastSyncedAt && (
                  <>
                    {' '}· Synced{' '}
                    {new Date(extensionStatus.lastSyncedAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </>
                )}
              </p>
            )}
          </div>

          {extensionStatus.connected ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onSetExtBlocker(!extensionStatus.blockerEnabled)}
                className={`min-h-[34px] rounded-lg px-3 font-semibold transition-colors ${
                  extensionStatus.blockerEnabled
                    ? 'bg-emerald-700 text-white'
                    : 'border border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                {extensionStatus.blockerEnabled ? 'Blocker On' : 'Blocker Off'}
              </button>
              <button
                type="button"
                onClick={() => onSetExtStrict(!extensionStatus.strictMode)}
                className={`min-h-[34px] rounded-lg px-3 font-semibold transition-colors ${
                  extensionStatus.strictMode
                    ? 'bg-rose-700 text-white'
                    : 'border border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                {extensionStatus.strictMode ? 'Strict On' : 'Strict Off'}
              </button>
              {onReconnectExt && (
                <button
                  type="button"
                  onClick={onReconnectExt}
                  className="min-h-[34px] rounded-lg border border-emerald-300 bg-white px-3 font-semibold text-emerald-800 transition-colors hover:bg-emerald-50 dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-300"
                >
                  Sync Now
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {extensionStatus.isInIframe && (
                <a
                  href={typeof window !== 'undefined' ? window.location.href : '/'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[34px] shrink-0 items-center rounded-lg border border-teal-300 bg-teal-50 px-3 font-semibold text-teal-800 transition-colors hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-200"
                >
                  Open in Tab
                </a>
              )}
              {onReconnectExt && (
                <button
                  type="button"
                  onClick={onReconnectExt}
                  className="min-h-[34px] shrink-0 rounded-lg border border-slate-300 bg-white px-3 font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  Reconnect
                </button>
              )}
            </div>
          )}
        </div>

        {!isOnline && (
          <p className="mt-3 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
            <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              You are offline. Local site rules and Chrome extension blocking still work; reconnect to download the .zip bundle.
            </span>
          </p>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const cleaned = testUrl
              .trim()
              .toLowerCase()
              .replace(/^https?:\/\//, '')
              .replace(/^www\./, '')
              .split('/')[0];
            if (!cleaned) return;
            onInterceptSite(cleaned);
            setTestUrl('');
          }}
          className="mt-4 flex flex-col gap-2 sm:flex-row"
        >
          <input
            type="text"
            value={testUrl}
            onChange={(e) => setTestUrl(e.target.value)}
            placeholder="Enter any AI website (e.g., chatgpt.com, claude.ai, grok.com)"
            className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
          <button
            type="submit"
            className="min-h-[44px] shrink-0 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-rose-700 dark:hover:bg-rose-800"
          >
            Open Website
          </button>
        </form>

        <div className="mt-3 flex flex-wrap gap-2">
          {['chatgpt.com', 'claude.ai', 'gemini.google.com', 'perplexity.ai', 'deepseek.com', 'grok.com'].map(
            (site) => (
              <button
                key={site}
                type="button"
                onClick={() => onInterceptSite(site)}
                className="min-h-[34px] rounded-lg border border-slate-200 bg-white px-3 font-mono text-[11px] font-medium text-slate-700 hover:border-rose-300 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-rose-700 dark:hover:text-rose-300"
              >
                {site}
              </button>
            )
          )}
        </div>
      </section>

      {/* Always-Visible Quick Add AI App or Website Text Bar */}
      <section className="rounded-3xl border-2 border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#16222F]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-display text-xs font-extrabold uppercase tracking-wider text-teal-700 dark:text-teal-400">
              Add Custom Website to Block
            </p>
            <h2 className="mt-0.5 font-display text-xl font-black text-slate-900 dark:text-white">
              Add any website to pause in Chrome
            </h2>
          </div>
        </div>

        <form onSubmit={handleAddAppSubmit} className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-12">
          <input
            type="text"
            value={newName}
            onChange={(e) => {
              setNewName(e.target.value);
              if (addError) setAddError(null);
            }}
            placeholder="Type app or domain (e.g. quizlet.com, grok.com)"
            required
            className="min-h-[48px] rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 text-sm font-medium text-slate-900 focus:border-teal-700 focus:bg-white focus:outline-none sm:col-span-5 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
          <input
            type="text"
            value={newDomain}
            onChange={(e) => {
              setNewDomain(e.target.value);
              if (addError) setAddError(null);
            }}
            placeholder="Domain (optional)"
            className="min-h-[48px] rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 text-sm font-medium text-slate-900 focus:border-teal-700 focus:bg-white focus:outline-none sm:col-span-3 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
          <select
            value={newLimit}
            onChange={(e) => setNewLimit(Number(e.target.value))}
            aria-label="Daily limit"
            className="min-h-[48px] rounded-2xl border-2 border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-900 focus:border-teal-700 focus:outline-none sm:col-span-2 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            <option value={0}>Block now</option>
            <option value={10}>10m / day</option>
            <option value={20}>20m / day</option>
            <option value={30}>30m / day</option>
          </select>
          <button
            type="submit"
            className="btn-duo btn-duo-teal min-h-[48px] rounded-2xl px-4 text-sm font-extrabold uppercase tracking-wide sm:col-span-2"
          >
            + Block
          </button>
        </form>

        {addError && (
          <p
            role="alert"
            className="mt-3 rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
          >
            {addError}
          </p>
        )}

        {addedBanner && (
          <p className="mt-3 rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
            {addedBanner}
          </p>
        )}
      </section>

      {/* Active Focus Lock Card */}
      <section
        className={`rounded-2xl border p-6 transition-colors ${
          focusActive
            ? 'border-rose-300 bg-rose-50/70 dark:border-rose-900 dark:bg-rose-950/35'
            : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-[#141C24]'
        }`}
      >
        {focusActive ? (
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-semibold text-rose-700 dark:text-rose-400">
                Deep Solo Lock Active
              </p>
              <p className="mt-1 font-mono text-4xl font-semibold text-slate-900 dark:text-white">
                {formatCountdown(remainingSeconds)}
              </p>
              <p className="mt-2 max-w-lg text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                All in-app AI coaching, AI review, and tracked AI apps are immediately blocked until this timer
                finishes. Stick with your own thoughts first.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onRequestRecovery('pass', 'Focus Shield Lock')}
              className="flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl border border-rose-300 bg-white px-5 py-2.5 text-sm font-semibold text-rose-800 transition-colors hover:bg-rose-50 dark:border-rose-800 dark:bg-slate-900 dark:text-rose-300"
            >
              <Unlock className="h-4 w-4" aria-hidden="true" />
              <span>Unlock Pass (30s Pause)</span>
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="max-w-xl">
                <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                  Start an AI-free focus block
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  Immediately locks all in-app AI mentors and triggers a block screen on any tracked AI tool you try
                  to open.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onStartFocus(selectedDuration)}
                className="flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-700 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-800 active:scale-[0.99]"
              >
                <Lock className="h-4 w-4" aria-hidden="true" />
                <span>Lock AI ({selectedDuration}m)</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {DURATION_PRESETS.map((min) => (
                <button
                  key={min}
                  type="button"
                  onClick={() => setSelectedDuration(min)}
                  className={`min-h-[40px] rounded-lg px-4 py-1.5 font-mono text-xs font-semibold transition-colors ${
                    selectedDuration === min
                      ? 'bg-slate-900 text-white dark:bg-teal-700'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {min} min
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 4-column Screen Time Summary Strip */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#141C24]">
          <p className="text-xs text-slate-500 dark:text-slate-400">AI Time Today</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 dark:text-white">
            {totalUsedToday}m
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {budgetPct}% of daily cap
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#141C24]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Daily AI Cap</p>
          <div className="mt-1 flex items-center justify-between">
            <span className="font-mono text-2xl font-semibold text-slate-900 dark:text-white">
              {shield.dailyAiCapMinutes}m
            </span>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => onUpdateDailyCap(Math.max(0, shield.dailyAiCapMinutes - 5))}
                aria-label="Decrease daily AI cap"
                className="h-7 w-7 rounded-md bg-slate-100 font-mono text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
              >
                -
              </button>
              <button
                type="button"
                onClick={() => onUpdateDailyCap(Math.min(120, shield.dailyAiCapMinutes + 5))}
                aria-label="Increase daily AI cap"
                className="h-7 w-7 rounded-md bg-slate-100 font-mono text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
              >
                +
              </button>
            </div>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#141C24]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Blocked Attempts</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-rose-700 dark:text-rose-400">
            {totalBlockedToday}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">Stopped immediately</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#141C24]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Protected Solo</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-emerald-700 dark:text-emerald-400">
            {shield.protectedMinutesTotal}m
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {shield.focusSessionsCompleted} focus {shield.focusSessionsCompleted === 1 ? 'block' : 'blocks'}
          </p>
        </div>
      </section>

      {/* Tracked AI Apps & Blocking Controls */}
      <section className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#141C24]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
              AI App Limits &amp; Block List
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Any app toggled to Blocked or exceeding its daily cap triggers an immediate lock screen.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add AI App</span>
          </button>
        </div>

        {showAddForm && (
          <form
            onSubmit={handleAddAppSubmit}
            className="grid grid-cols-1 gap-3 border-b border-slate-100 bg-slate-50 p-4 sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-900/50"
          >
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="App name (e.g., Character.AI)"
              required
              className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <input
              type="text"
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value)}
              placeholder="Domain (optional)"
              className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <select
              value={newLimit}
              onChange={(e) => setNewLimit(Number(e.target.value))}
              className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value={0}>0 min (Always block)</option>
              <option value={10}>10 min daily cap</option>
              <option value={20}>20 min daily cap</option>
              <option value={30}>30 min daily cap</option>
            </select>
            <button
              type="submit"
              className="min-h-[42px] rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800"
            >
              Save Rule
            </button>
          </form>
        )}

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {shield.apps.map((app: BlockedAIApp) => {
            const overCap = app.dailyLimitMinutes > 0 && app.usedMinutesToday >= app.dailyLimitMinutes;
            const effectiveBlocked = app.blocked || focusActive || overCap;
            const barWidth = Math.min(100, Math.round((app.usedMinutesToday / maxChartMin) * 100));

            return (
              <div key={app.id} className="space-y-3 p-4 sm:px-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">{app.name}</span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {app.category} · {app.domain}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs">
                      {effectiveBlocked ? (
                        <span className="inline-flex items-center gap-1 font-medium text-rose-700 dark:text-rose-400">
                          <Ban className="h-3 w-3" aria-hidden="true" />
                          {focusActive
                            ? 'Blocked by Focus Shield'
                            : app.blocked
                            ? 'Always blocked'
                            : 'Daily limit reached'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          <span className="font-mono">{app.usedMinutesToday}m</span> / {app.dailyLimitMinutes}m allowed
                        </span>
                      )}
                      {app.blockedAttemptsToday > 0 && (
                        <span className="ml-2 text-slate-500 dark:text-slate-400">
                          · <span className="font-mono">{app.blockedAttemptsToday}</span> blocked today
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleAppBlock(app.id)}
                      className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                        app.blocked
                          ? 'bg-rose-700 text-white hover:bg-rose-800'
                          : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                      }`}
                    >
                      {app.blocked ? 'Blocked' : 'Block Now'}
                    </button>

                    <button
                      type="button"
                      onClick={() => onAttemptOpenApp(app.id)}
                      className="min-h-[38px] rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      {effectiveBlocked ? 'Test Block' : 'Check Access'}
                    </button>

                    {!app.blocked && !focusActive && (
                      <button
                        type="button"
                        onClick={() => onLogAppUsage(app.id, 5)}
                        className="min-h-[38px] rounded-lg bg-slate-100 px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
                      >
                        +5m
                      </button>
                    )}

                    {app.category === 'Custom' && (
                      <button
                        type="button"
                        onClick={() => onRemoveApp(app.id)}
                        aria-label={`Remove ${app.name}`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Usage bar + limit selector */}
                <div className="flex flex-wrap items-center gap-3">
                  <div className="h-1.5 min-w-[120px] flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-transform origin-left ${
                        effectiveBlocked ? 'bg-rose-600' : 'bg-teal-700'
                      }`}
                      style={{ transform: `scaleX(${Math.max(app.usedMinutesToday > 0 ? 0.03 : 0, barWidth / 100)})` }}
                    />
                  </div>
                  <div className="flex items-center gap-1">
                    {LIMIT_STEPS.map((limitMin) => (
                      <button
                        key={limitMin}
                        type="button"
                        onClick={() => onUpdateAppLimit(app.id, limitMin)}
                        className={`rounded-md px-2 py-1 font-mono text-[11px] font-medium transition-colors ${
                          app.dailyLimitMinutes === limitMin
                            ? 'bg-slate-900 text-white dark:bg-teal-700'
                            : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
                        }`}
                      >
                        {limitMin === 0 ? '0m' : `${limitMin}m`}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Blocked Event Log + Chrome Extension Setup */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-[#141C24]">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Blocked Attempts Log
            </h2>
            {shield.events.length > 0 && (
              <button
                type="button"
                onClick={onClearEvents}
                className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              >
                Clear
              </button>
            )}
          </div>
          {shield.events.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <ShieldOff className="h-8 w-8 text-slate-300 dark:text-slate-600" aria-hidden="true" />
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                No blocked attempts recorded yet. Tap “Test Block” on any app or start a Focus Lock.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {shield.events.slice(0, 10).map((ev: ShieldEvent) => (
                <li key={ev.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div>
                    <p className="font-medium text-slate-900 dark:text-white">{ev.targetName}</p>
                    <p className="text-xs text-rose-700 dark:text-rose-400">{ev.reason}</p>
                  </div>
                  <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                    {new Date(ev.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {shield.unlockReasons && shield.unlockReasons.length > 0 && (
            <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Early-Unlock Reflections
              </p>
              <ul className="mt-2 space-y-1.5">
                {shield.unlockReasons.slice(0, 5).map((entry) => (
                  <li
                    key={entry.id}
                    className="rounded-lg bg-amber-50/70 px-3 py-2 text-xs text-slate-700 dark:bg-amber-950/30 dark:text-slate-200"
                  >
                    <p>{entry.reason}</p>
                    <p className="mt-0.5 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                      {new Date(entry.timestamp).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-[#141C24]">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <ShieldCheck className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <span>Chrome Extension (Manifest V3)</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            Syncs live with this website to stop ChatGPT, Claude, Gemini, Perplexity, Copilot, DeepSeek, Grok, and all{' '}
            <code>*.ai</code> sites. Never reads prompts, keystrokes, or unrelated browsing history.
          </p>

          <a
            href="/api/download-chrome-extension"
            download="ThinkFirst-Chrome-Extension.zip"
            className="mt-4 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Download Chrome Extension (.zip)</span>
          </a>

          <ol className="mt-4 space-y-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
            <li>
              <strong>1. Unzip &amp; open Extensions:</strong> Go to <code>chrome://extensions</code> in Chrome, Brave,
              or Edge and turn on <strong>Developer mode</strong>.
            </li>
            <li>
              <strong>2. Load unpacked:</strong> Select the extracted <strong>ThinkFirst-Chrome-Extension</strong>{' '}
              folder.
            </li>
            <li>
              <strong>3. Refresh this page:</strong> Any site you block or unblock here automatically syncs to your
              browser.
            </li>
          </ol>

          <div className="mt-5 flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-900/70">
            <div>
              <p className="text-xs font-semibold text-slate-900 dark:text-white">Monitoring Consent</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {monitoringEnabled
                  ? 'Active for supported AI events only.'
                  : 'Paused — missing data is never treated as zero AI use.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleMonitoring}
              className={`min-h-[36px] shrink-0 rounded-lg px-3 text-xs font-semibold transition-colors ${
                monitoringEnabled
                  ? 'bg-teal-700 text-white'
                  : 'border border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              {monitoringEnabled ? 'Enabled' : 'Enable'}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
