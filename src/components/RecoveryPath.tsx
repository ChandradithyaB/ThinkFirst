import { Brain, Check, Lightbulb, Lock, Pencil, RefreshCw, ShieldCheck, Star } from 'lucide-react';
import type { Exercise, SessionRecord } from '../types';

interface RecoveryPathProps {
  exercises: Exercise[];
  sessions: SessionRecord[];
  onStartExercise: (exercise: Exercise) => void;
  onRetryLoad?: () => void;
}

function getDomainIcon(domain: Exercise['domain']) {
  switch (domain) {
    case 'Critical Reasoning':
      return Brain;
    case 'Problem Solving':
      return ShieldCheck;
    case 'Creative Ideation':
      return Lightbulb;
    case 'Memory & Recall':
      return Star;
    case 'Independent Writing':
      return Pencil;
  }
}

const OFFSETS = ['translate-x-0', 'translate-x-7 sm:translate-x-10', 'translate-x-0', '-translate-x-7 sm:-translate-x-10'];

export function RecoveryPath({ exercises, sessions, onStartExercise, onRetryLoad }: RecoveryPathProps) {
  if (exercises.length === 0) {
    return (
      <section
        aria-label="Lesson path"
        className="rounded-3xl border-2 border-slate-200 bg-white p-6 text-center sm:p-8 dark:border-slate-800 dark:bg-[#16222F]"
      >
        <p className="font-display text-base font-bold text-slate-900 dark:text-white">
          No lessons loaded yet
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Lessons work offline from this device. Tap below to restore the lesson path.
        </p>
        {onRetryLoad && (
          <button
            type="button"
            onClick={onRetryLoad}
            className="btn-duo btn-duo-teal mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-2xl px-4 py-2 text-xs font-bold"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reload lessons</span>
          </button>
        )}
      </section>
    );
  }

  const completedIds = new Set(sessions.map((s) => s.exerciseId));
  const completedCount = exercises.filter((ex) => completedIds.has(ex.id)).length;
  const firstIncompleteIdx = exercises.findIndex((e) => !completedIds.has(e.id));
  const activeIdx = firstIncompleteIdx >= 0 ? firstIncompleteIdx : -1;

  return (
    <section
      aria-label="Lesson path"
      className="rounded-3xl border-2 border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-[#16222F]"
    >
      <div className="mb-6 flex items-center justify-between gap-2">
        <h2 className="font-display text-lg font-black text-slate-900 dark:text-white">
          Your lesson path
        </h2>
        <span className="font-mono text-xs font-bold text-slate-500 dark:text-slate-400">
          {completedCount}/{exercises.length} done
        </span>
      </div>

      <div className="flex flex-col items-center gap-5 py-2">
        {exercises.map((ex, idx) => {
          const done = completedIds.has(ex.id);
          const isCurrent = idx === activeIdx;
          const locked = !done && !isCurrent && activeIdx >= 0 && idx > activeIdx;
          const Icon = done ? Check : locked ? Lock : getDomainIcon(ex.domain);
          const offsetClass = OFFSETS[idx % OFFSETS.length];

          const nodeStyle = isCurrent
            ? 'btn-duo-teal animate-node-bob ring-4 ring-teal-600/20 ring-offset-2 dark:ring-offset-[#16222F]'
            : done
            ? 'bg-teal-100 border-b-4 border-teal-300 text-teal-800 dark:bg-teal-950/80 dark:border-teal-800 dark:text-teal-200'
            : locked
            ? 'cursor-not-allowed bg-slate-100 border-b-4 border-slate-200 text-slate-400 opacity-75 dark:bg-slate-800/70 dark:border-slate-900 dark:text-slate-500'
            : 'btn-duo-surface text-teal-700 dark:text-teal-300';

          return (
            <div key={ex.id} className={`flex flex-col items-center ${offsetClass}`}>
              {isCurrent && (
                <span className="mb-2 rounded-lg bg-teal-700 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">
                  {ex.estimatedMinutes <= 1 ? 'Quick start · Today' : 'Next lesson'}
                </span>
              )}
              <button
                type="button"
                disabled={locked}
                aria-disabled={locked}
                onClick={() => {
                  if (!locked) onStartExercise(ex);
                }}
                aria-label={
                  locked
                    ? `${ex.title} — locked until you finish the current lesson`
                    : `${ex.title} (${ex.estimatedMinutes} min)`
                }
                title={locked ? 'Finish your current lesson to unlock' : `${ex.title} (${ex.domain})`}
                className={`btn-duo relative flex h-18 w-18 items-center justify-center rounded-full sm:h-20 sm:w-20 ${nodeStyle}`}
              >
                <Icon className="h-7 w-7" strokeWidth={2.5} aria-hidden="true" />
              </button>
              <span
                className={`mt-2 max-w-[190px] truncate text-center font-display text-xs font-extrabold ${
                  locked
                    ? 'text-slate-400 dark:text-slate-500'
                    : 'text-slate-800 dark:text-slate-100'
                }`}
              >
                {ex.title}
              </span>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {done
                  ? `Completed · ${ex.domain}`
                  : locked
                  ? `Locked · ${ex.domain}`
                  : `${ex.estimatedMinutes} min · ${ex.domain}`}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
