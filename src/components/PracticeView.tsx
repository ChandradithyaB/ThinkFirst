import { ArrowRight, Award, Flame, Heart, RotateCcw, Snowflake, Zap } from 'lucide-react';
import type { Exercise, SessionRecord } from '../types';
import type { RankInfo } from '../utils/gamification';
import type { AiFreeStreakResult } from '../utils/streak';
import { MILESTONE_DAYS } from '../utils/streak';
import { RecoveryPath } from './RecoveryPath';

interface PracticeViewProps {
  exercises: Exercise[];
  sessions: SessionRecord[];
  streakInfo: AiFreeStreakResult;
  hearts: number;
  maxHearts: number;
  xp: number;
  rank: RankInfo;
  usingSampleData: boolean;
  onLoadSampleData: () => void;
  onStartExercise: (exercise: Exercise) => void;
}

export function PracticeView({
  exercises,
  sessions,
  streakInfo,
  hearts,
  maxHearts,
  xp,
  rank,
  usingSampleData,
  onLoadSampleData,
  onStartExercise,
}: PracticeViewProps) {
  const completedIds = new Set(sessions.map((s) => s.exerciseId));
  const nextLesson = exercises.find((e) => !completedIds.has(e.id)) ?? exercises[0];

  return (
    <div className="mx-auto max-w-xl space-y-6 pb-28">
      {/* Compact HUD: AI-Free Streak Flame, Hearts, XP Bar */}
      <section
        aria-label="Your daily status"
        className="rounded-3xl border-2 border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#16222F]"
      >
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl bg-slate-50 p-3 text-center dark:bg-slate-900/70">
            <div className="flex items-center justify-center gap-1.5 text-amber-600 dark:text-amber-400">
              <Flame className="h-5 w-5" aria-hidden="true" />
              <span className="font-mono text-2xl font-black text-slate-900 dark:text-white">
                {streakInfo.currentStreak}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
              AI-free {streakInfo.currentStreak === 1 ? 'day' : 'days'}
            </p>
            <p className="mt-0.5 inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-teal-700 dark:text-teal-300">
              <Snowflake className="h-3 w-3" aria-hidden="true" />
              {streakInfo.freezesRemaining}/{streakInfo.maxFreezes} freezes
            </p>
          </div>

          <div className="rounded-2xl bg-slate-50 p-3 text-center dark:bg-slate-900/70">
            <div className="flex items-center justify-center gap-1.5 text-rose-600 dark:text-rose-400">
              <Heart className="h-5 w-5" aria-hidden="true" />
              <span className="font-mono text-2xl font-black text-slate-900 dark:text-white">
                {hearts}/{maxHearts}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">Hearts</p>
            <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">Solo builds +1</p>
          </div>

          <div className="rounded-2xl bg-slate-50 p-3 text-center dark:bg-slate-900/70">
            <div className="flex items-center justify-center gap-1.5 text-teal-700 dark:text-teal-400">
              <Zap className="h-5 w-5" aria-hidden="true" />
              <span className="font-mono text-2xl font-black text-slate-900 dark:text-white">{xp}</span>
            </div>
            <p className="mt-0.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">Total XP</p>
            <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">Lv {rank.level}</p>
          </div>
        </div>

        {/* XP Bar */}
        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-300">
            <span>Brain Power Lv {rank.level}</span>
            <span className="font-mono text-teal-700 dark:text-teal-400">{xp} / {rank.nextXp} XP</span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-teal-700 transition-all duration-200 dark:bg-teal-500"
              style={{ width: `${Math.max(5, rank.progressPct)}%` }}
            />
          </div>
        </div>

        {/* Milestone celebration / badge row */}
        {streakInfo.justHitMilestone && (
          <div className="mt-4 flex items-center gap-2.5 rounded-2xl border border-teal-300 bg-teal-50 px-4 py-3 text-xs font-bold text-teal-900 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-200">
            <Award className="h-5 w-5 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <span>
              Milestone reached: {streakInfo.justHitMilestone} AI-free days in a row! Keep thinking solo.
            </span>
          </div>
        )}

        <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <span>Milestones:</span>
          <div className="flex items-center gap-1.5 font-mono">
            {MILESTONE_DAYS.map((m) => {
              const unlocked = streakInfo.unlockedMilestones.includes(m);
              return (
                <span
                  key={m}
                  className={`rounded-md px-2 py-0.5 font-bold ${
                    unlocked
                      ? 'bg-teal-700 text-white dark:bg-teal-600'
                      : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  {m}d
                </span>
              );
            })}
          </div>
        </div>
      </section>

      {/* Today's Lesson + ONE Big Primary CTA Button */}
      {nextLesson ? (
        <div className="space-y-2.5">
          <div className="rounded-2xl border border-teal-200 bg-teal-50/70 px-4 py-3 dark:border-teal-900/70 dark:bg-teal-950/35">
            <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold uppercase tracking-wider text-teal-800 dark:text-teal-300">
              <span>Today&apos;s lesson · {nextLesson.domain}</span>
              <span className="font-mono">
                {nextLesson.estimatedMinutes <= 1 ? '< 1 min quick win' : `${nextLesson.estimatedMinutes} min`}
              </span>
            </div>
            <p className="mt-0.5 font-display text-base font-black text-slate-900 dark:text-white">
              {nextLesson.title}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onStartExercise(nextLesson)}
            className="btn-duo btn-duo-teal flex min-h-[60px] w-full items-center justify-center gap-2.5 rounded-2xl px-6 py-4 font-display text-lg font-black tracking-wide shadow-sm"
          >
            <span>Start today&apos;s lesson</span>
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </button>

          {sessions.length === 0 && !usingSampleData && (
            <div className="flex justify-center pt-0.5">
              <button
                type="button"
                onClick={onLoadSampleData}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Try Demo (Sample Data)</span>
              </button>
            </div>
          )}
        </div>
      ) : null}

      {/* Lesson Path */}
      <RecoveryPath
        exercises={exercises}
        sessions={sessions}
        onStartExercise={onStartExercise}
        onRetryLoad={onLoadSampleData}
      />
    </div>
  );
}
