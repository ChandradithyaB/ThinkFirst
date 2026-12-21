import { Brain, Check, Lightbulb, Lock, Pencil, ShieldCheck, Star } from 'lucide-react';
import type { Exercise, SessionRecord } from '../types';

interface RecoveryPathProps {
  exercises: Exercise[];
  sessions: SessionRecord[];
  onStartExercise: (exercise: Exercise) => void;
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

const OFFSETS = ['translate-x-0', 'translate-x-8 sm:translate-x-12', 'translate-x-0', '-translate-x-8 sm:-translate-x-12'];

export function RecoveryPath({ exercises, sessions, onStartExercise }: RecoveryPathProps) {
  const completedIds = new Set(sessions.map((s) => s.exerciseId));
  const firstIncompleteIdx = exercises.findIndex((e) => !completedIds.has(e.id));
  const activeIdx = firstIncompleteIdx >= 0 ? firstIncompleteIdx : 0;

  return (
    <section className="rounded-3xl border-2 border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#16222F]">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b-2 border-slate-100 pb-4 dark:border-slate-800">
        <div>
          <p className="font-display text-xs font-extrabold uppercase tracking-wider text-[#1CB0F6]">
            Interactive Recovery Path
          </p>
          <h2 className="mt-0.5 font-display text-2xl font-black text-slate-900 dark:text-white">
            Level up your independent mind
          </h2>
        </div>
        <span className="font-mono text-xs font-bold text-slate-500 dark:text-slate-400">
          {completedIds.size}/{exercises.length} mastered
        </span>
      </div>

      {/* Unit Banner */}
      <div className="mb-6 flex items-center justify-between gap-3 rounded-2xl border-b-4 border-[#46A302] bg-[#58CC02] px-5 py-4 text-white">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider opacity-90">Unit 1 · Recovery Sprint</p>
          <p className="font-display text-lg font-black">Think solo before touching AI</p>
        </div>
        <button
          type="button"
          onClick={() => onStartExercise(exercises[activeIdx] ?? exercises[0])}
          className="btn-duo shrink-0 rounded-xl border-2 border-white/40 bg-white/15 px-4 py-2 text-xs font-extrabold uppercase tracking-wide text-white hover:bg-white/25"
        >
          Play Next
        </button>
      </div>

      {/* Winding Duolingo-Style Nodes */}
      <div className="flex flex-col items-center gap-5 py-2">
        {exercises.slice(0, 8).map((ex, idx) => {
          const done = completedIds.has(ex.id);
          const isCurrent = idx === activeIdx;
          const Icon = done ? Check : isCurrent ? getDomainIcon(ex.domain) : idx > activeIdx + 2 ? Lock : getDomainIcon(ex.domain);
          const offsetClass = OFFSETS[idx % OFFSETS.length];

          const nodeColor = done
            ? 'btn-duo-amber'
            : isCurrent
            ? 'btn-duo-green animate-node-bob'
            : idx <= activeIdx + 2
            ? 'btn-duo-blue'
            : 'bg-slate-200 border-b-4 border-slate-300 text-slate-500 dark:bg-slate-800 dark:border-slate-950 dark:text-slate-500';

          return (
            <div key={ex.id} className={`flex flex-col items-center ${offsetClass}`}>
              {isCurrent && (
                <span className="mb-2 rounded-lg bg-slate-900 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-white dark:bg-white dark:text-slate-900">
                  Start · +50 XP
                </span>
              )}
              <button
                type="button"
                onClick={() => onStartExercise(ex)}
                aria-label={`${ex.title} (${ex.domain})`}
                className={`btn-duo relative flex h-18 w-18 items-center justify-center rounded-full sm:h-20 sm:w-20 ${nodeColor} ${
                  isCurrent ? 'ring-4 ring-[#58CC02]/30 ring-offset-2 dark:ring-offset-[#16222F]' : ''
                }`}
              >
                <Icon className="h-7 w-7" strokeWidth={2.5} aria-hidden="true" />
              </button>
              <span className="mt-1.5 max-w-[160px] truncate text-center font-display text-xs font-extrabold text-slate-800 dark:text-slate-200">
                {ex.title}
              </span>
              <span className="text-[11px] font-medium text-slate-400">
                {done ? 'Completed' : `${ex.estimatedMinutes}m · ${ex.domain}`}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
