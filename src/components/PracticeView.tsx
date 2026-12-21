import { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Compass,
  Flame,
  PlusCircle,
  ShieldCheck,
  Target,
  Zap,
} from 'lucide-react';
import type { AdaptiveTrainingPlan, AutonomyLevelInfo, Exercise, SessionRecord, ThinkingDomain } from '../types';
import { THINKING_DOMAINS } from '../types';
import {
  computeStreakDays,
  detectWeakestDomain,
  shouldShowDependencyNudge,
  todaySessionCount,
} from '../utils/analytics';
import type { DailyQuest, RankInfo } from '../utils/gamification';
import { RecoveryPath } from './RecoveryPath';

const HERO_IMG = '/src/assets/images/hero_independent_study_1797614929760.jpg';

interface PracticeViewProps {
  exercises: Exercise[];
  sessions: SessionRecord[];
  dailyGoal: number;
  autonomyLevel: AutonomyLevelInfo;
  adaptivePlan: AdaptiveTrainingPlan;
  hasAssessments: boolean;
  userName: string;
  xp: number;
  xpEarnedToday: number;
  dailyXpGoal: number;
  rank: RankInfo;
  dailyQuests: DailyQuest[];
  initialDomain?: 'All' | ThinkingDomain;
  shieldActive: boolean;
  onBlockedAttempt: (targetName: string) => void;
  onStartExercise: (exercise: Exercise) => void;
  onAddPersonalizedExercise: (exercise: Exercise) => void;
  onOpenSettings: () => void;
  onOpenAssessments: () => void;
}

export function PracticeView({
  exercises,
  sessions,
  dailyGoal,
  autonomyLevel,
  adaptivePlan,
  hasAssessments,
  userName,
  xp,
  xpEarnedToday,
  dailyXpGoal,
  rank,
  dailyQuests,
  initialDomain = 'All',
  shieldActive,
  onBlockedAttempt,
  onStartExercise,
  onAddPersonalizedExercise,
  onOpenSettings,
  onOpenAssessments,
}: PracticeViewProps) {
  const [selectedDomain, setSelectedDomain] = useState<'All' | ThinkingDomain>(initialDomain);
  useEffect(() => {
    setSelectedDomain(initialDomain);
  }, [initialDomain]);
  const [drillLoading, setDrillLoading] = useState(false);
  const [drillError, setDrillError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const todayCount = todaySessionCount(sessions);
  const streak = computeStreakDays(sessions);
  const soloCount = sessions.filter((s) => s.completedSolo).length;
  const soloRate = sessions.length > 0 ? Math.round((soloCount / sessions.length) * 100) : 0;
  const weakest = detectWeakestDomain(sessions);
  const dependencyNudge = shouldShowDependencyNudge(sessions);

  const completedIds = new Set(sessions.map((s) => s.exerciseId));
  const filteredExercises =
    selectedDomain === 'All' ? exercises : exercises.filter((e) => e.domain === selectedDomain);

  const handleGenerateDrill = async () => {
    if (shieldActive) {
      onBlockedAttempt('AI Drill Generator');
      return;
    }
    setDrillLoading(true);
    setDrillError(null);
    try {
      const res = await fetch('/api/generate-exercise', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          weakestDomain: weakest.domain,
          autonomyLevel: autonomyLevel.label,
          pastTitles: exercises.map((e) => e.title),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate a personalized drill.');
      }
      const nextExercise: Exercise = {
        id: `custom-${Date.now()}`,
        title: data.title,
        domain: THINKING_DOMAINS.includes(data.domain) ? data.domain : weakest.domain,
        prompt: data.prompt,
        thinkingGoal: data.thinkingGoal,
        soloTargetWords: Math.max(25, Math.min(85, Number(data.soloTargetWords) || autonomyLevel.soloWordTarget)),
        estimatedMinutes: Math.max(3, Math.min(10, Number(data.estimatedMinutes) || 5)),
        recallPrompt: data.recallPrompt,
        difficulty: data.difficulty === 'Intermediate' || data.difficulty === 'Stretch' ? data.difficulty : 'Foundational',
        isPersonalized: true,
      };
      onAddPersonalizedExercise(nextExercise);
      onStartExercise(nextExercise);
    } catch (err) {
      setDrillError(
        err instanceof Error ? err.message : 'Unable to generate a drill right now. Please try again online.'
      );
    } finally {
      setDrillLoading(false);
    }
  };

  return (
    <div className="space-y-6 pb-24">
      {/* Joyful Hero Split */}
      <section className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
        <div className="flex flex-col justify-between rounded-3xl border-2 border-slate-200 bg-white p-6 sm:p-7 lg:col-span-7 dark:border-slate-800 dark:bg-[#16222F]">
          <div>
            <p className="font-display text-xs font-extrabold uppercase tracking-wider text-[#58CC02]">
              Hey {userName}! · Rank {rank.level}: {rank.title}
            </p>
            <h1 className="mt-2 font-display text-3xl font-black leading-tight text-slate-900 sm:text-4xl dark:text-white text-balance">
              Think it through before you ask AI
            </h1>
            <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
              Earn <strong className="text-slate-900 dark:text-white">+50 XP</strong> for every solo exercise by
              drafting at least{' '}
              <span className="font-mono font-bold text-[#1CB0F6]">
                {autonomyLevel.soloWordTarget} words
              </span>{' '}
              of your own reasoning first.
            </p>

            {/* Rank XP Progress Bar */}
            <div className="mt-4 max-w-md">
              <div className="mb-1 flex items-center justify-between text-xs font-bold">
                <span className="text-slate-600 dark:text-slate-300">
                  <span className="font-mono text-slate-900 dark:text-white">{xp} XP</span> total
                </span>
                <span className="font-mono text-slate-400">Next rank: {rank.nextXp} XP</span>
              </div>
              <div className="h-3.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-[#FFC800] transition-all duration-500"
                  style={{ width: `${Math.max(4, rank.progressPct)}%` }}
                />
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onStartExercise(filteredExercises[0] ?? exercises[0])}
              className="btn-duo btn-duo-green flex min-h-[50px] items-center justify-center gap-2 rounded-2xl px-6 py-3 text-sm font-extrabold uppercase tracking-wide"
            >
              <span>Start Next Quest</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="btn-duo btn-duo-surface flex min-h-[50px] items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Extension &amp; Settings</span>
            </button>
          </div>
        </div>

        {/* Daily Quests Card */}
        <div className="flex flex-col justify-between rounded-3xl border-2 border-slate-200 bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-[#16222F]">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Target className="h-5 w-5 text-[#1CB0F6]" aria-hidden="true" />
                <h2 className="font-display text-lg font-black text-slate-900 dark:text-white">Daily Quests</h2>
              </div>
              <span className="font-mono text-xs font-bold text-[#FFC800]">
                {xpEarnedToday}/{dailyXpGoal} XP
              </span>
            </div>

            <div className="mt-4 space-y-3.5">
              {dailyQuests.map((q) => {
                const pct = Math.min(100, Math.round((q.current / Math.max(1, q.target)) * 100));
                return (
                  <div key={q.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-slate-800 dark:text-slate-100">{q.title}</span>
                      <span
                        className={`font-mono ${
                          q.completed ? 'text-[#58CC02]' : 'text-slate-400'
                        }`}
                      >
                        {q.completed ? 'Done!' : `${q.current}/${q.target}`}
                      </span>
                    </div>
                    <div className="h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          q.completed ? 'bg-[#58CC02]' : 'bg-[#1CB0F6]'
                        }`}
                        style={{ width: `${Math.max(q.current > 0 ? 10 : 0, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between border-t-2 border-slate-100 pt-3.5 text-xs font-bold dark:border-slate-800">
            <span className="inline-flex items-center gap-1.5 text-[#FF9600]">
              <Flame className="h-4 w-4" aria-hidden="true" />
              {streak} day streak
            </span>
            <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
              <Zap className="h-3.5 w-3.5 text-[#FFC800]" aria-hidden="true" />
              {soloRate}% solo rate
            </span>
          </div>
        </div>
      </section>

      {/* Interactive Duolingo-Style Recovery Path */}
      <RecoveryPath exercises={exercises} sessions={sessions} onStartExercise={onStartExercise} />

      {/* 4-column summary strip */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#141C24]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Today’s Goal</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 dark:text-white">
            {todayCount}/{dailyGoal}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#141C24]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Solo Rate</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 dark:text-white">
            {sessions.length > 0 ? `${soloRate}%` : '—'}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#141C24]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Current Streak</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 dark:text-white">
            {streak} {streak === 1 ? 'day' : 'days'}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#141C24]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Solo Target</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 dark:text-white">
            {autonomyLevel.soloWordTarget}w
          </p>
        </div>
      </section>

      {/* Dependency Check-In (only when recent hints spike) */}
      {dependencyNudge && (
        <section className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-100">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
          <div>
            <p className="font-semibold">Recent AI reliance check-in</p>
            <p className="mt-0.5 text-xs leading-relaxed">
              You used multiple hints on most of your recent sessions. Try completing just one foundational exercise
              fully solo today to rebuild momentum.
            </p>
          </div>
        </section>
      )}

      {/* Adaptive Training Plan: SEPARATE Content vs Independence Difficulty */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#141C24]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
              Adaptive Training Engine
            </p>
            <h2 className="mt-1 font-display text-xl font-semibold text-slate-900 dark:text-white">
              Your calibrated difficulty &amp; independence goals
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenAssessments}
            className="min-h-[40px] rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            {hasAssessments ? 'Reassess Baseline' : 'Take Calibration Assessment'}
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-teal-200 bg-teal-50/40 p-4 dark:border-teal-900/70 dark:bg-teal-950/25">
            <p className="text-[11px] font-semibold text-teal-800 dark:text-teal-300">
              Content Difficulty (Academic Rigor)
            </p>
            <p className="mt-1 font-display text-lg font-semibold text-slate-900 dark:text-white">
              {adaptivePlan.contentDifficulty}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {adaptivePlan.contentReason}
            </p>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 dark:border-amber-900/70 dark:bg-amber-950/25">
            <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">
              Independence Difficulty (Solo Requirement)
            </p>
            <p className="mt-1 font-display text-lg font-semibold text-slate-900 dark:text-white">
              {adaptivePlan.independenceLabel}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {adaptivePlan.independenceReason}
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 dark:border-slate-800">
          <div>
            <p className="text-xs font-semibold text-slate-900 dark:text-white">Personal Independence Goals</p>
            <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {adaptivePlan.goals.slice(0, 3).map((g, i) => (
                <li key={i}>• {g}</li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-900 dark:text-white">Recommended Next Up</p>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {adaptivePlan.recommendedExercises.slice(0, 2).map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => onStartExercise(ex)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <span className="truncate max-w-[180px]">{ex.title}</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Targeted Weakness Drill */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#141C24]">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="max-w-xl">
            <p className="text-xs font-medium text-teal-700 dark:text-teal-400">Targeted Drill · {weakest.domain}</p>
            <h2 className="mt-1 font-display text-xl font-semibold text-slate-900 dark:text-white">
              Practice your highest-support area
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{weakest.reason}</p>
          </div>
          <button
            type="button"
            disabled={drillLoading}
            onClick={handleGenerateDrill}
            className="flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 dark:bg-teal-700 dark:hover:bg-teal-800"
          >
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            <span>{drillLoading ? 'Creating Drill...' : 'Generate Drill'}</span>
          </button>
        </div>
        {drillError && (
          <div className="mt-3 flex items-start gap-2 rounded-xl bg-rose-50 p-3 text-xs text-rose-800 dark:bg-rose-950/60 dark:text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{drillError}</span>
          </div>
        )}
      </section>

      {/* Domain Filter + Exercise Library */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">Thinking Library</h2>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {(['All', ...THINKING_DOMAINS] as const).map((domain) => {
            const active = selectedDomain === domain;
            return (
              <button
                key={domain}
                type="button"
                onClick={() => setSelectedDomain(domain)}
                className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-teal-700 text-white'
                    : 'bg-white text-slate-600 border border-slate-200 hover:text-slate-900 dark:border-slate-700 dark:bg-[#141C24] dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {domain}
              </button>
            );
          })}
        </div>

        <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-[#141C24]">
          {filteredExercises.map((ex) => {
            const done = completedIds.has(ex.id);
            return (
              <button
                key={ex.id}
                type="button"
                onClick={() => onStartExercise(ex)}
                className="flex min-h-[76px] w-full items-center justify-between gap-4 p-4 text-left transition-colors hover:bg-slate-50 active:bg-slate-100 sm:px-5 dark:hover:bg-slate-800/40 dark:active:bg-slate-800/70"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>{ex.domain}</span>
                    <span aria-hidden="true">·</span>
                    <span>{ex.estimatedMinutes} min</span>
                    <span aria-hidden="true">·</span>
                    <span>{ex.difficulty}</span>
                    {ex.isPersonalized && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-teal-700 dark:text-teal-400">Tailored</span>
                      </>
                    )}
                    {done && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Practiced
                        </span>
                      </>
                    )}
                  </div>
                  <h3 className="mt-1 truncate text-base font-semibold text-slate-900 dark:text-white">{ex.title}</h3>
                  <p className="mt-0.5 line-clamp-1 text-sm text-slate-600 dark:text-slate-300">{ex.thinkingGoal}</p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
