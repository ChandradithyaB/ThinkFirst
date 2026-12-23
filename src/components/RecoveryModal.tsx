import { useEffect, useState } from 'react';
import { ArrowRight, Clock, Heart, RefreshCw, ShieldAlert, Snowflake, X } from 'lucide-react';
import type { RecoveryReason } from '../types';
import { RECOVERY_REASON_LABELS } from '../utils/streak';

interface RecoveryModalProps {
  open: boolean;
  mode: 'pass' | 'self_report';
  siteOrTask: string;
  streakBefore: number;
  freezesAvailable: number;
  onClose: () => void;
  onCompleteRecovery: (payload: {
    activity: string;
    triedFirst: string;
    reason: RecoveryReason;
    source: 'pass' | 'self_report';
  }) => { freezeUsed: boolean; newStreak: number };
  onStartTwoMinuteRedo: (activity: string, reason: RecoveryReason) => void;
}

const REASONS: RecoveryReason[] = ['stuck', 'rushed', 'curious', 'habit'];

function countWords(raw: string): number {
  const t = raw.trim();
  return t ? t.split(/\s+/).filter(Boolean).length : 0;
}

export function RecoveryModal({
  open,
  mode,
  siteOrTask,
  streakBefore,
  freezesAvailable,
  onClose,
  onCompleteRecovery,
  onStartTwoMinuteRedo,
}: RecoveryModalProps) {
  const [stage, setStage] = useState<'pause' | 'reflect' | 'done'>('pause');
  const [countdown, setCountdown] = useState<number>(30);
  const [triedFirst, setTriedFirst] = useState<string>('');
  const [activity, setActivity] = useState<string>('');
  const [reason, setReason] = useState<RecoveryReason | null>(null);
  const [resultInfo, setResultInfo] = useState<{ freezeUsed: boolean; newStreak: number } | null>(null);

  useEffect(() => {
    if (!open) return;
    setStage(mode === 'pass' ? 'pause' : 'reflect');
    setCountdown(30);
    setTriedFirst('');
    setActivity('');
    setReason(null);
    setResultInfo(null);
  }, [open, mode]);

  useEffect(() => {
    if (!open || stage !== 'pause' || countdown <= 0) return;
    const t = window.setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [open, stage, countdown]);

  if (!open) return null;

  const triedWords = countWords(triedFirst);
  const pauseReady = countdown <= 0 && triedWords >= 4;
  const wouldUseFreeze = streakBefore > 0 && freezesAvailable > 0;

  const handleSubmitReflection = () => {
    if (!reason) return;
    const outcome = onCompleteRecovery({
      activity: activity.trim() || siteOrTask,
      triedFirst: triedFirst.trim(),
      reason,
      source: mode,
    });
    setResultInfo(outcome);
    setStage('done');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="recovery-modal-title"
    >
      <div className="w-full max-w-md rounded-3xl border-2 border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-[#16222F]">
        <div className="flex items-start justify-between gap-3">
          <p className="text-xs font-extrabold uppercase tracking-wider text-teal-700 dark:text-teal-400">
            {stage === 'pause'
              ? '30-second Urge Pause'
              : stage === 'reflect'
              ? 'Quick check-in · No shame'
              : 'Bounce back right now'}
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* STAGE 1: 30s Urge Pause */}
        {stage === 'pause' && (
          <div className="mt-2 space-y-4">
            <h2 id="recovery-modal-title" className="font-display text-2xl font-black text-slate-900 dark:text-white">
              Take 30 seconds before unlocking {siteOrTask}
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              ThinkFirst slows you down and helps you recover. Wait out the pause and jot what you already tried.
            </p>

            <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900/70">
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <Clock className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                {countdown > 0 ? 'Pause countdown' : 'Countdown complete'}
              </span>
              <span className="font-mono text-2xl font-black text-teal-700 dark:text-teal-400">
                {countdown > 0 ? `${countdown}s` : 'Ready'}
              </span>
            </div>

            <div>
              <label htmlFor="urge-tried-input" className="mb-1.5 block text-xs font-bold text-slate-800 dark:text-slate-100">
                What have you tried so far?
              </label>
              <textarea
                id="urge-tried-input"
                rows={3}
                value={triedFirst}
                onChange={(e) => setTriedFirst(e.target.value)}
                placeholder="Write at least 4 words about what you already tried on your own..."
                className="w-full rounded-2xl border-2 border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 focus:border-teal-700 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900/70 dark:text-white"
              />
              <p className="mt-1 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                {triedWords} / 4 words minimum
              </p>
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="btn-duo btn-duo-teal min-h-[50px] w-full rounded-2xl px-4 text-sm font-extrabold"
              >
                Never mind — back to thinking
              </button>
              <button
                type="button"
                disabled={!pauseReady}
                onClick={() => setStage('reflect')}
                className="btn-duo btn-duo-surface min-h-[46px] w-full rounded-2xl px-4 text-xs font-bold disabled:opacity-45"
              >
                {countdown > 0
                  ? `Wait ${countdown}s…`
                  : triedWords < 4
                  ? `Write ${4 - triedWords} more word${4 - triedWords === 1 ? '' : 's'}`
                  : 'Continue to unlock pass'}
              </button>
            </div>
          </div>
        )}

        {/* STAGE 2: What were you doing & why? */}
        {stage === 'reflect' && (
          <div className="mt-2 space-y-4">
            <h2 id="recovery-modal-title" className="font-display text-2xl font-black text-slate-900 dark:text-white">
              What pulled you toward AI?
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Honest tracking helps spot patterns. ThinkFirst slows you down and helps you recover — no judgment here.
            </p>

            <div>
              <label htmlFor="recovery-activity" className="mb-1.5 block text-xs font-bold text-slate-800 dark:text-slate-100">
                What were you working on? (optional)
              </label>
              <input
                id="recovery-activity"
                type="text"
                value={activity}
                onChange={(e) => setActivity(e.target.value)}
                placeholder="e.g., Math homework, history outline, debugging..."
                className="min-h-[44px] w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-teal-700 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900/70 dark:text-white"
              />
            </div>

            <div>
              <p className="mb-2 text-xs font-bold text-slate-800 dark:text-slate-100">Why did you open AI?</p>
              <div className="grid grid-cols-2 gap-2.5">
                {REASONS.map((r) => {
                  const info = RECOVERY_REASON_LABELS[r];
                  const selected = reason === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setReason(r)}
                      className={`btn-duo flex min-h-[60px] flex-col items-start justify-center rounded-2xl px-3.5 py-2.5 text-left ${
                        selected ? 'btn-duo-teal' : 'btn-duo-surface'
                      }`}
                    >
                      <span className="text-sm font-extrabold">{info.label}</span>
                      <span className={`text-[11px] leading-tight ${selected ? 'text-teal-100' : 'text-slate-500 dark:text-slate-400'}`}>
                        {info.promptHint}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-200">
              <div className="flex items-center gap-2 font-semibold">
                <Heart className="h-4 w-4 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                <span>Costs 1 heart</span>
              </div>
              <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                {wouldUseFreeze ? (
                  <>
                    <Snowflake className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                    <span>A streak freeze will automatically protect your {streakBefore}-day streak!</span>
                  </>
                ) : streakBefore > 0 ? (
                  <>
                    <ShieldAlert className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                    <span>Your {streakBefore}-day AI-free streak will reset to 0 (no freezes left).</span>
                  </>
                ) : (
                  <span>You can start rebuilding an AI-free streak right after this.</span>
                )}
              </div>
            </div>

            <button
              type="button"
              disabled={!reason}
              onClick={handleSubmitReflection}
              className="btn-duo btn-duo-teal min-h-[52px] w-full rounded-2xl px-4 text-sm font-extrabold uppercase tracking-wide disabled:opacity-45"
            >
              {mode === 'pass' ? 'Unlock Pass & Log' : 'Save Check-In'}
            </button>
          </div>
        )}

        {/* STAGE 3: Encouraging Redo in 2 Minutes CTA */}
        {stage === 'done' && (
          <div className="mt-2 space-y-4">
            <h2 id="recovery-modal-title" className="font-display text-2xl font-black text-slate-900 dark:text-white">
              Logged — ready for a quick comeback?
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Using AI happens. The best move next is trying one quick version on your own while it&apos;s fresh.
            </p>

            {resultInfo && (
              <div className="rounded-2xl border border-teal-200 bg-teal-50/70 p-3.5 text-xs font-semibold text-teal-900 dark:border-teal-900 dark:bg-teal-950/50 dark:text-teal-200">
                {resultInfo.freezeUsed
                  ? `Streak freeze used automatically! Your ${resultInfo.newStreak}-day AI-free streak stayed intact.`
                  : streakBefore > 0
                  ? 'Streak reset to 0 and 1 heart used. Earn a solo day today to bounce back.'
                  : '1 heart used. Complete 1 solo lesson today to start your AI-free streak.'}
              </div>
            )}

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={() => onStartTwoMinuteRedo(activity.trim() || siteOrTask, reason ?? 'stuck')}
                className="btn-duo btn-duo-teal flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl px-5 text-sm font-extrabold"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Redo it yourself in 2 minutes</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="btn-duo btn-duo-surface min-h-[46px] w-full rounded-2xl px-4 text-xs font-bold"
              >
                Maybe later
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
