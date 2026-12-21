import { useEffect, useState } from 'react';
import { ShieldBan } from 'lucide-react';
import type { ShieldEvent } from '../types';

interface BlockedOverlayModalProps {
  event: ShieldEvent | null;
  remainingLabel: string | null;
  blockedCountToday: number;
  onDismiss: () => void;
  onGoPractice: () => void;
}

function countWords(str: string): number {
  const trimmed = str.trim();
  return trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
}

export function BlockedOverlayModal({
  event,
  remainingLabel,
  blockedCountToday,
  onDismiss,
  onGoPractice,
}: BlockedOverlayModalProps) {
  const [pauseSeconds, setPauseSeconds] = useState(10);
  const [firstThought, setFirstThought] = useState('');

  useEffect(() => {
    if (!event) return;
    setPauseSeconds(10);
    setFirstThought('');
  }, [event?.id]);

  useEffect(() => {
    if (!event || pauseSeconds <= 0) return;
    const t = window.setTimeout(() => setPauseSeconds((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [event, pauseSeconds]);

  if (!event) return null;

  const words = countWords(firstThought);
  const canDismiss = pauseSeconds <= 0 && words >= 6;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-md"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="blocked-overlay-title"
    >
      <div className="w-full max-w-lg rounded-3xl border border-slate-700/80 bg-[#141C24] p-7 text-left text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-teal-400">
            <ShieldBan className="h-5 w-5" aria-hidden="true" />
            <span className="text-xs font-semibold tracking-wider uppercase">ThinkFirst Intercept Gate</span>
          </div>
          <span className="rounded-lg bg-rose-950/70 px-2.5 py-1 text-[11px] font-semibold text-rose-300">
            {event.reason}
          </span>
        </div>

        <h2
          id="blocked-overlay-title"
          className="mt-4 font-display text-3xl font-semibold leading-tight text-white text-balance"
        >
          Hold on — <span className="text-rose-300">{event.targetName}</span> is paused.
        </h2>
        <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
          Take a quick breath and try the problem in your own words before opening AI. A short pause builds stronger
          memory and independent reasoning.
        </p>

        <div className="mt-5 flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-950/60 px-4 py-3">
          <div>
            <p className="text-xs text-slate-400">
              {pauseSeconds > 0 ? 'Required thinking pause' : 'Pause complete — draft your first thought'}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {blockedCountToday} AI {blockedCountToday === 1 ? 'visit' : 'visits'} stopped today
              {remainingLabel ? ` · Focus lock ${remainingLabel}` : ''}
            </p>
          </div>
          <span className="font-mono text-2xl font-semibold text-teal-400">
            {pauseSeconds > 0 ? `${pauseSeconds}s` : 'Ready'}
          </span>
        </div>

        <div className="mt-5">
          <label htmlFor="intercept-thought" className="block text-xs font-semibold text-slate-200">
            What have you already tried—or what is your own first idea?
          </label>
          <textarea
            id="intercept-thought"
            rows={3}
            value={firstThought}
            onChange={(e) => setFirstThought(e.target.value)}
            placeholder="Write at least 6 words before closing this gate..."
            className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950/70 p-3 text-sm text-white placeholder:text-slate-500 focus:border-teal-500 focus:outline-none"
          />
          <p className="mt-1 text-[11px] text-slate-400">
            <span className="font-mono">{words}</span> / 6 words drafted locally
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={onGoPractice}
            className="min-h-[48px] rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-600"
          >
            Back to Independent Work
          </button>
          <button
            type="button"
            disabled={!canDismiss}
            onClick={onDismiss}
            className="min-h-[48px] rounded-xl border border-slate-700 px-5 py-3 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-800 disabled:opacity-40"
          >
            {pauseSeconds > 0
              ? `Wait ${pauseSeconds}s…`
              : words < 6
              ? `Write ${6 - words} more word${6 - words === 1 ? '' : 's'}`
              : 'Dismiss Gate'}
          </button>
        </div>
      </div>
    </div>
  );
}
