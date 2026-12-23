import { useState } from 'react';
import {
  Award,
  BookOpenCheck,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Flame,
  HeartHandshake,
  Lock,
  RotateCcw,
  SlidersHorizontal,
  Snowflake,
} from 'lucide-react';
import type {
  AutonomyLevelInfo,
  CognitiveAssessmentRecord,
  DependencyAssessmentRecord,
  EvaluatorRecord,
  HabitQuizRecord,
  RecoveryEvent,
  SessionRecord,
  ThinkingDomain,
} from '../types';
import { computeDailyActivityMap, computeDomainMetrics } from '../utils/analytics';
import { computeILI } from '../utils/adaptiveEngine';
import type { AiFreeStreakResult } from '../utils/streak';
import { MILESTONE_DAYS } from '../utils/streak';
import { ThinkReportCard } from './ThinkReportCard';

interface ProgressViewProps {
  sessions: SessionRecord[];
  recoveryEvents?: RecoveryEvent[];
  streakInfo: AiFreeStreakResult;
  habitRecords: HabitQuizRecord[];
  evaluatorRecords: EvaluatorRecord[];
  cognitiveAssessments: CognitiveAssessmentRecord[];
  dependencyAssessments: DependencyAssessmentRecord[];
  autonomyLevel: AutonomyLevelInfo;
  blockedAttemptsToday: number;
  usingSampleData: boolean;
  onLoadSampleData: () => void;
  onLogAiUsed: () => void;
  onStartPractice: (domain?: ThinkingDomain) => void;
  onOpenAssessments: () => void;
  onOpenHabits: () => void;
  onOpenPrivacy: () => void;
  onOpenSettings: () => void;
}

export function ProgressView({
  sessions,
  recoveryEvents = [],
  streakInfo,
  cognitiveAssessments,
  blockedAttemptsToday,
  usingSampleData,
  onLoadSampleData,
  onLogAiUsed,
  onStartPractice,
  onOpenAssessments,
  onOpenHabits,
  onOpenPrivacy,
  onOpenSettings,
}: ProgressViewProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState<boolean>(false);

  const soloCount = sessions.filter((s) => s.completedSolo).length;
  const soloRate = sessions.length > 0 ? Math.round((soloCount / sessions.length) * 100) : 0;
  const brainPower = computeILI(sessions, cognitiveAssessments[0]);
  const domainMetrics = computeDomainMetrics(sessions);
  const activityCells = computeDailyActivityMap(sessions, 28);
  const recentOrdered = [...sessions].sort(
    (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-28">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
            Me {usingSampleData ? '· Sample data' : ''}
          </p>
          <h1 className="mt-1 font-display text-3xl font-black text-slate-900 dark:text-white text-balance">
            Your progress &amp; recovery
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            ThinkFirst slows you down and helps you recover. Scores are self-reflection estimates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onLogAiUsed}
            className="btn-duo btn-duo-surface flex min-h-[44px] items-center gap-2 rounded-2xl px-4 py-2 text-xs font-bold"
          >
            <HeartHandshake className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <span>I used AI</span>
          </button>
          {!usingSampleData && (
            <button
              type="button"
              onClick={onLoadSampleData}
              className="flex min-h-[44px] items-center gap-1.5 rounded-2xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Try Demo (Sample Data)</span>
            </button>
          )}
        </div>
      </header>

      {/* AI-Free Streak, Freezes & Brain Power Overview */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-3xl border-2 border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#16222F]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
              AI-free streak
            </span>
            <Flame className="h-4 w-4 text-amber-500" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-4xl font-black text-slate-900 dark:text-white">
              {streakInfo.currentStreak}
            </span>
            <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">
              {streakInfo.currentStreak === 1 ? 'AI-free day' : 'AI-free days'}
            </span>
          </div>
          <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 dark:text-teal-300">
            <Snowflake className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {streakInfo.freezesRemaining}/{streakInfo.maxFreezes} streak freezes saved (1 earned every 7 AI-free days)
            </span>
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Milestones:</span>
            {MILESTONE_DAYS.map((m) => {
              const unlocked = streakInfo.unlockedMilestones.includes(m);
              return (
                <span
                  key={m}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 font-mono text-[11px] font-bold ${
                    unlocked
                      ? 'bg-teal-700 text-white dark:bg-teal-600'
                      : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  <Award className="h-3 w-3" aria-hidden="true" />
                  {m}d
                </span>
              );
            })}
          </div>
        </div>

        <div className="rounded-3xl border-2 border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#16222F]">
          <p className="text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
            Brain Power (self-reflection estimate)
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-4xl font-black text-slate-900 dark:text-white">
              {sessions.length > 0 ? brainPower.score : '—'}
            </span>
            {sessions.length > 0 && (
              <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">/ 100</span>
            )}
          </div>
          <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">
            {sessions.length > 0
              ? `${soloRate}% of your ${sessions.length} lessons completed solo · ${blockedAttemptsToday} AI stops today`
              : 'Finish your first solo lesson to calculate your Brain Power estimate.'}
          </p>
          <div className="mt-4">
            <button
              type="button"
              onClick={() => onStartPractice()}
              className="btn-duo btn-duo-teal min-h-[44px] w-full rounded-2xl px-4 text-xs font-extrabold uppercase tracking-wide"
            >
              Do a quick solo lesson
            </button>
          </div>
        </div>
      </section>

      {/* Weekly Think Report with My Reasons */}
      <ThinkReportCard
        sessions={sessions}
        recoveryEvents={recoveryEvents}
        usingSampleData={usingSampleData}
      />

      {/* 28-Day AI-Free & Solo Calendar */}
      {sessions.length > 0 && (
        <section className="rounded-3xl border-2 border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#16222F]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Last 28 days
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Green squares are solo lessons.
              </p>
            </div>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
              Best streak: {streakInfo.longestStreak}d
            </span>
          </div>

          <div className="mt-4 grid grid-cols-7 gap-2 sm:grid-cols-14">
            {activityCells.map((cell) => {
              const colorClass =
                cell.status === 'solo'
                  ? 'bg-teal-700 text-white'
                  : cell.status === 'mixed'
                  ? 'bg-teal-500 text-white'
                  : cell.status === 'assisted'
                  ? 'bg-amber-500 text-white'
                  : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400';
              return (
                <div
                  key={cell.dateKey}
                  title={`${cell.label}: ${cell.soloCount} solo, ${cell.assistedCount} with hints`}
                  className={`flex h-9 items-center justify-center rounded-lg font-mono text-[11px] font-semibold ${colorClass}`}
                >
                  {cell.dayNum}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Skills + Recent Lessons */}
      {sessions.length > 0 && (
        <section className="rounded-3xl border-2 border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#16222F]">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">Skill areas</h2>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {domainMetrics
              .filter((m) => m.sessions > 0)
              .map((m) => (
                <div
                  key={m.domain}
                  className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3 text-xs dark:bg-slate-900/70"
                >
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">{m.domain}</p>
                    <p className="text-slate-500 dark:text-slate-400">{m.sessions} lessons</p>
                  </div>
                  <span className="font-mono font-bold text-teal-700 dark:text-teal-400">
                    {m.soloRate}% solo
                  </span>
                </div>
              ))}
          </div>

          <h3 className="mt-6 font-display text-sm font-bold text-slate-900 dark:text-white">
            Recent lessons
          </h3>
          <div className="mt-2 divide-y divide-slate-100 rounded-2xl border border-slate-100 dark:divide-slate-800 dark:border-slate-800">
            {recentOrdered.slice(0, 6).map((s) => {
              const expanded = expandedId === s.id;
              return (
                <div key={s.id}>
                  <button
                    type="button"
                    onClick={() => setExpandedId(expanded ? null : s.id)}
                    className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {s.exerciseTitle}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {s.completedSolo ? 'Solo' : `${s.hintsUsed} hints`} · {s.wordsBeforeFirstHint}w ·{' '}
                        {s.confidenceBefore}→{s.confidenceAfter} confidence
                      </p>
                    </div>
                    {expanded ? (
                      <ChevronUp className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    )}
                  </button>
                  {expanded && (
                    <div className="bg-slate-50 px-4 py-3 text-xs text-slate-700 dark:bg-slate-900/50 dark:text-slate-300">
                      <p className="leading-relaxed">{s.draftText}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Subtle "More" Link for Assess / Habits & Verify / Privacy / Settings */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#16222F]">
        <button
          type="button"
          aria-expanded={moreOpen}
          onClick={() => setMoreOpen((v) => !v)}
          className="flex min-h-[44px] w-full items-center justify-between text-left text-xs font-bold uppercase tracking-wider text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
        >
          <span>More tools (Assess, Habits &amp; Verify, Settings)</span>
          {moreOpen ? (
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          )}
        </button>

        {moreOpen && (
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={onOpenAssessments}
              className="flex min-h-[46px] items-center gap-2.5 rounded-xl border border-slate-200 px-3.5 py-2 text-left text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <ClipboardCheck className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <span>Assess (Self-reflection checks)</span>
            </button>
            <button
              type="button"
              onClick={onOpenHabits}
              className="flex min-h-[46px] items-center gap-2.5 rounded-xl border border-slate-200 px-3.5 py-2 text-left text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <BookOpenCheck className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <span>Habits &amp; Verify AI output</span>
            </button>
            <button
              type="button"
              onClick={onOpenPrivacy}
              className="flex min-h-[46px] items-center gap-2.5 rounded-xl border border-slate-200 px-3.5 py-2 text-left text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <Lock className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <span>Privacy &amp; Chrome Permissions</span>
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="flex min-h-[46px] items-center gap-2.5 rounded-xl border border-slate-200 px-3.5 py-2 text-left text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <SlidersHorizontal className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <span>Account, Backup &amp; Theme</span>
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
