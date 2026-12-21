import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  ChevronDown,
  ChevronUp,
  Flame,
  RotateCcw,
} from 'lucide-react';
import type {
  AIUsageClassification,
  AutonomyLevelInfo,
  CognitiveAssessmentRecord,
  DependencyAssessmentRecord,
  EvaluatorRecord,
  HabitQuizRecord,
  SessionRecord,
  ThinkingDomain,
} from '../types';
import { RELIANCE_CATEGORIES } from '../types';
import {
  buildTrendPoints,
  computeDailyActivityMap,
  computeDependencyScore,
  computeDomainMetrics,
  computeEvaluatorAccuracy,
  computeHabitAccuracy,
  computeLongestStreak,
  computeModeCounts,
  computeSoloStreakDays,
  computeStreakDays,
  computeWeeklySoloVsAssisted,
  getHighRelianceDomains,
} from '../utils/analytics';
import {
  classifyAIInteraction,
  computeILI,
  DEPENDENCY_LEVEL_LABELS,
} from '../utils/adaptiveEngine';

interface ProgressViewProps {
  sessions: SessionRecord[];
  habitRecords: HabitQuizRecord[];
  evaluatorRecords: EvaluatorRecord[];
  cognitiveAssessments: CognitiveAssessmentRecord[];
  dependencyAssessments: DependencyAssessmentRecord[];
  autonomyLevel: AutonomyLevelInfo;
  blockedAttemptsToday: number;
  protectedMinutesTotal: number;
  usingSampleData: boolean;
  onLoadSampleData: () => void;
  onStartPractice: (domain?: ThinkingDomain) => void;
  onOpenShield: () => void;
  onOpenAssessments: () => void;
}

const LADDER = [
  { level: 1, label: 'First Steps', target: '20w solo' },
  { level: 2, label: 'Guided', target: '30w solo' },
  { level: 3, label: 'Balanced', target: '40w solo' },
  { level: 4, label: 'Independent', target: '50w solo' },
  { level: 5, label: 'Self-Reliant', target: '60w solo' },
];

export function ProgressView({
  sessions,
  habitRecords,
  evaluatorRecords,
  cognitiveAssessments,
  dependencyAssessments,
  autonomyLevel,
  blockedAttemptsToday,
  protectedMinutesTotal,
  usingSampleData,
  onLoadSampleData,
  onStartPractice,
  onOpenShield,
  onOpenAssessments,
}: ProgressViewProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (sessions.length === 0) {
    return (
      <div className="space-y-6 pb-24">
        <header>
          <p className="text-xs font-medium text-teal-700 dark:text-teal-400">Student Dashboard</p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-slate-900 dark:text-white text-balance">
            Visualize AI dependency and independent streaks
          </h1>
        </header>

        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-[#141C24]">
          <BarChart3 className="mx-auto h-10 w-10 text-slate-400" aria-hidden="true" />
          <h2 className="mt-3 font-display text-xl font-semibold text-slate-900 dark:text-white">
            No completed sessions yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Complete your first exercise in Practice to unlock your AI dependency index, 28-day solo streak calendar,
            and high-reliance spotlights.
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => onStartPractice()}
              className="min-h-[46px] rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
            >
              Start First Exercise
            </button>
            <button
              type="button"
              onClick={onLoadSampleData}
              className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Preview Sample Dashboard</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const soloCount = sessions.filter((s) => s.completedSolo).length;
  const soloRate = Math.round((soloCount / sessions.length) * 100);
  const avgHints = (sessions.reduce((a, s) => a + s.hintsUsed, 0) / sessions.length).toFixed(1);
  const avgWordsBefore = Math.round(
    sessions.reduce((a, s) => a + s.wordsBeforeFirstHint, 0) / sessions.length
  );
  const avgGain = (
    sessions.reduce((a, s) => a + (s.confidenceAfter - s.confidenceBefore), 0) / sessions.length
  ).toFixed(1);

  const dependency = computeDependencyScore(sessions, autonomyLevel.soloWordTarget);
  const highReliance = getHighRelianceDomains(sessions);
  const domainMetrics = computeDomainMetrics(sessions);
  const modeCounts = computeModeCounts(sessions);
  const totalConsults = Object.values(modeCounts).reduce((a, b) => a + b, 0);
  const trendPoints = buildTrendPoints(sessions);
  const weeklyBuckets = computeWeeklySoloVsAssisted(sessions);
  const activityCells = computeDailyActivityMap(sessions, 28);
  const anyStreak = computeStreakDays(sessions);
  const soloStreak = computeSoloStreakDays(sessions);
  const longestStreak = computeLongestStreak(sessions);
  const habitAcc = computeHabitAccuracy(habitRecords);
  const evalAcc = computeEvaluatorAccuracy(evaluatorRecords);
  const latestCog = cognitiveAssessments[0];
  const latestDep = dependencyAssessments[0];
  const ili = computeILI(sessions, latestCog);

  const classCounts: Record<AIUsageClassification, number> = {
    Replacement: 0,
    Dependency: 0,
    Assistance: 0,
    Enhancement: 0,
  };
  sessions.forEach((s) => {
    const cls = classifyAIInteraction({
      hintsUsed: s.hintsUsed,
      wordsBeforeFirstHint: s.wordsBeforeFirstHint,
      targetWords: autonomyLevel.soloWordTarget,
      modesUsed: s.modesUsed,
      completedSolo: s.completedSolo,
    });
    classCounts[cls] += 1;
  });

  // Trend chart SVG math
  const chartW = 560;
  const chartH = 170;
  const padX = 28;
  const padY = 20;
  const innerW = chartW - padX * 2;
  const innerH = chartH - padY * 2;
  const pointsCoords = trendPoints.map((pt, i) => {
    const x = trendPoints.length === 1 ? padX + innerW / 2 : padX + (i / (trendPoints.length - 1)) * innerW;
    const y = padY + innerH - (pt.soloRate / 100) * innerH;
    return { x, y, ...pt };
  });
  const linePath = pointsCoords.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const areaPath =
    pointsCoords.length > 1
      ? `${linePath} L ${pointsCoords[pointsCoords.length - 1].x} ${padY + innerH} L ${pointsCoords[0].x} ${padY + innerH} Z`
      : '';

  const maxWeeklyVal = Math.max(2, ...weeklyBuckets.map((b) => Math.max(b.solo, b.assisted)));

  const recentOrdered = [...sessions].sort(
    (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
  );

  const depBarColor =
    dependency.band === 'High'
      ? 'bg-rose-600'
      : dependency.band === 'Elevated'
      ? 'bg-amber-600'
      : dependency.band === 'Moderate'
      ? 'bg-sky-600'
      : 'bg-emerald-600';

  const depTextColor =
    dependency.band === 'High'
      ? 'text-rose-700 dark:text-rose-400'
      : dependency.band === 'Elevated'
      ? 'text-amber-700 dark:text-amber-400'
      : dependency.band === 'Moderate'
      ? 'text-sky-700 dark:text-sky-400'
      : 'text-emerald-700 dark:text-emerald-400';

  return (
    <div className="space-y-6 pb-24">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
            Student Dashboard
            {usingSampleData ? ' · Sample preview' : ''}
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-slate-900 dark:text-white text-balance">
            AI dependency &amp; independent mastery
          </h1>
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400">
          {sessions.length} {sessions.length === 1 ? 'session' : 'sessions'}
          {habitRecords.length > 0 && ` · ${habitAcc}% habit accuracy`}
          {evaluatorRecords.length > 0 && ` · ${evalAcc}% flaws caught`}
        </div>
      </header>

      {/* Dependency Index + Streak Highlights */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-7 dark:border-slate-800 dark:bg-[#141C24]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                AI Dependency Estimate — for self-reflection (lower means more solo effort)
              </p>
              <div className="mt-1 flex items-baseline gap-2.5">
                <span className="font-mono text-4xl font-semibold text-slate-900 dark:text-white">
                  {dependency.score}%
                </span>
                <span className={`text-sm font-semibold ${depTextColor}`}>
                  {dependency.band} reliance estimate
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                Self-reflection estimate based on logged sessions, not a validated psychometric score.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenShield}
              className="min-h-[40px] shrink-0 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Open AI Shield
            </button>
          </div>

          <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className={`h-full rounded-full transition-transform duration-300 origin-left ${depBarColor}`}
              style={{ transform: `scaleX(${Math.max(0.03, dependency.score / 100)})` }}
            />
          </div>
          <div className="mt-1.5 flex justify-between font-mono text-[10px] text-slate-400">
            <span>0% Independent</span>
            <span>25%</span>
            <span>50%</span>
            <span>75%</span>
            <span>100% Dependent</span>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Avg Hints</p>
              <p className="font-mono text-lg font-semibold text-slate-900 dark:text-white">{avgHints}</p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Words Before AI</p>
              <p className="font-mono text-lg font-semibold text-slate-900 dark:text-white">{avgWordsBefore}</p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Blocked Today</p>
              <p className="font-mono text-lg font-semibold text-slate-900 dark:text-white">
                {blockedAttemptsToday}
              </p>
            </div>
          </div>
        </div>

        {/* Independent Problem-Solving Streaks */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-5 dark:border-slate-800 dark:bg-[#141C24]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Independent Problem-Solving Streaks
            </p>
            <Flame className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
          </div>

          <div className="mt-3 grid grid-cols-3 gap-3">
            <div>
              <p className="font-mono text-3xl font-semibold text-emerald-700 dark:text-emerald-400">
                {soloStreak}d
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">Solo Streak</p>
            </div>
            <div>
              <p className="font-mono text-3xl font-semibold text-slate-900 dark:text-white">{anyStreak}d</p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">Active Days</p>
            </div>
            <div>
              <p className="font-mono text-3xl font-semibold text-slate-900 dark:text-white">
                {longestStreak}d
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">Best Streak</p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-xs dark:border-slate-800">
            <div>
              <span className="text-slate-500 dark:text-slate-400">Solo Rate</span>
              <p className="mt-0.5 font-mono text-base font-semibold text-slate-900 dark:text-white">
                {soloRate}% ({soloCount}/{sessions.length})
              </p>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400">Protected Solo / Gain</span>
              <p className="mt-0.5 font-mono text-base font-semibold text-slate-900 dark:text-white">
                {protectedMinutesTotal}m · {Number(avgGain) >= 0 ? `+${avgGain}` : avgGain} conf
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Independent Learning Index (ILI) + AI Dependency Report */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-5 dark:border-slate-800 dark:bg-[#141C24]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
                Independent Learning Index (ILI)
              </p>
              <p className="mt-1 font-mono text-4xl font-semibold text-slate-900 dark:text-white">
                {ili.score}<span className="text-base font-normal text-slate-400">/100</span>
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenAssessments}
              className="min-h-[36px] rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            >
              {latestCog ? 'Reassess' : 'Calibrate'}
            </button>
          </div>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Self-reflection estimate from your practice &amp; checks — not a validated test or clinical score.
          </p>
          <div className="mt-4 space-y-2.5 text-xs">
            {(
              [
                ['Critical Thinking (25%)', ili.criticalThinking],
                ['Problem-Solving (25%)', ili.problemSolving],
                ['Creativity (20%)', ili.creativity],
                ['Memory & Retention (15%)', ili.memory],
                ['Independent Learning (15%)', ili.independentLearning],
              ] as const
            ).map(([label, val]) => (
              <div key={label} className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-700 dark:text-slate-300">{label}</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-white">{val}%</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div className="h-full rounded-full bg-teal-700" style={{ width: `${Math.max(2, val)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-7 dark:border-slate-800 dark:bg-[#141C24]">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                AI Dependency Estimate (8 Self-Reflection Indicators)
              </p>
              <h2 className="mt-0.5 font-display text-lg font-semibold text-slate-900 dark:text-white">
                {latestDep ? `Level ${latestDep.estimatedLevel} · ${latestDep.levelLabel} (estimate)` : 'Session-Estimated Profile'}
              </h2>
            </div>
            <button
              type="button"
              onClick={onOpenAssessments}
              className="min-h-[36px] rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            >
              {latestDep ? 'Retake Check' : 'Run Assessment'}
            </button>
          </div>

          {latestDep ? (
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {RELIANCE_CATEGORIES.map((cat) => (
                  <div key={cat} className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-900/60">
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">{cat}</p>
                    <p className="mt-0.5 text-xs font-semibold text-slate-900 dark:text-white">
                      L{latestDep.categoryReliance[cat]} ·{' '}
                      {DEPENDENCY_LEVEL_LABELS[latestDep.categoryReliance[cat]].replace(' AI Reliance', '')}
                    </p>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-[11px] sm:grid-cols-4">
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Premature AI</span>
                  <p className="font-mono font-semibold text-slate-900 dark:text-white">
                    {latestDep.indicators.prematureAiReliance}%
                  </p>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Answer Replace</span>
                  <p className="font-mono font-semibold text-slate-900 dark:text-white">
                    {latestDep.indicators.answerReplacement}%
                  </p>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Ind. Performance</span>
                  <p className="font-mono font-semibold text-slate-900 dark:text-white">
                    {latestDep.indicators.independentPerformance}%
                  </p>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Assisted Gap</span>
                  <p className="font-mono font-semibold text-slate-900 dark:text-white">
                    +{latestDep.indicators.assistedPerformanceGap}%
                  </p>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Verification</span>
                  <p className="font-mono font-semibold text-slate-900 dark:text-white">
                    {latestDep.indicators.verificationHabits}%
                  </p>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Confidence</span>
                  <p className="font-mono font-semibold text-slate-900 dark:text-white">
                    {latestDep.indicators.independentConfidence}%
                  </p>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Transfer</span>
                  <p className="font-mono font-semibold text-slate-900 dark:text-white">
                    {latestDep.indicators.knowledgeTransfer}%
                  </p>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Task Initiation</span>
                  <p className="font-mono font-semibold text-slate-900 dark:text-white">
                    {latestDep.indicators.independentTaskInitiation}%
                  </p>
                </div>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Sources: Self-report · Parallel task test · {latestDep.dataSources.observedAppSessions} observed
                sessions. Missing monitoring data is never treated as zero external AI usage.
              </p>
            </div>
          ) : (
            <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Take the 4-part AI Dependency Assessment to unlock all 8 behavioral &amp; performance indicators and
              category-specific reliance levels (Math, Writing, Reading, Study).
            </p>
          )}

          <div className="mt-4 grid grid-cols-4 gap-2 border-t border-slate-100 pt-3 text-center dark:border-slate-800">
            <div>
              <p className="font-mono text-base font-semibold text-rose-700 dark:text-rose-400">
                {classCounts.Replacement}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">Replacement</p>
            </div>
            <div>
              <p className="font-mono text-base font-semibold text-amber-700 dark:text-amber-400">
                {classCounts.Dependency}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">Dependency</p>
            </div>
            <div>
              <p className="font-mono text-base font-semibold text-sky-700 dark:text-sky-400">
                {classCounts.Assistance}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">Assistance</p>
            </div>
            <div>
              <p className="font-mono text-base font-semibold text-emerald-700 dark:text-emerald-400">
                {classCounts.Enhancement}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">Enhancement</p>
            </div>
          </div>
        </div>
      </section>

      {/* High-Reliance Spotlight Cards */}
      {highReliance.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-700 dark:text-amber-400" aria-hidden="true" />
            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
              Areas Leaning Heavily on AI
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {highReliance.map((item) => (
              <div
                key={item.domain}
                className="flex flex-col justify-between rounded-2xl border border-amber-200 bg-amber-50/55 p-4 dark:border-amber-900/70 dark:bg-amber-950/25"
              >
                <div>
                  <p className="text-xs font-semibold text-amber-900 dark:text-amber-300">
                    {item.relianceStatus} reliance · {item.soloRate}% solo
                  </p>
                  <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-white">
                    {item.domain}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    Averaging <span className="font-mono font-semibold">{item.avgHints}</span> hints with{' '}
                    <span className="font-mono font-semibold">{item.avgWordsBeforeHint}w</span> drafted before
                    asking AI.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onStartPractice(item.domain)}
                  className="mt-4 flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-slate-900 border border-amber-200 hover:bg-amber-50 dark:bg-slate-900 dark:text-white dark:border-amber-800"
                >
                  <span>Practice Solo Now</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 28-Day Streak Calendar Heatmap */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#141C24]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              28-Day Problem-Solving Calendar
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Each square tracks whether that day’s tasks were completed solo or with AI hints.
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1">
              <span className="h-3 w-3 rounded-xs bg-emerald-600" aria-hidden="true" />
              Solo
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-3 w-3 rounded-xs bg-teal-500" aria-hidden="true" />
              Mixed
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-3 w-3 rounded-xs bg-amber-500" aria-hidden="true" />
              Assisted
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-3 w-3 rounded-xs bg-slate-100 border border-slate-200 dark:bg-slate-800 dark:border-slate-700" aria-hidden="true" />
              Rest
            </span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-7 gap-2 sm:grid-cols-14">
          {activityCells.map((cell) => {
            const colorClass =
              cell.status === 'solo'
                ? 'bg-emerald-600 text-white'
                : cell.status === 'mixed'
                ? 'bg-teal-500 text-white'
                : cell.status === 'assisted'
                ? 'bg-amber-500 text-white'
                : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400';
            const titleText =
              cell.status === 'empty'
                ? `${cell.label}: No sessions`
                : `${cell.label}: ${cell.soloCount} solo, ${cell.assistedCount} assisted`;
            return (
              <div
                key={cell.dateKey}
                title={titleText}
                aria-label={titleText}
                className={`flex h-9 items-center justify-center rounded-lg font-mono text-[11px] font-medium ${colorClass}`}
              >
                {cell.dayNum}
              </div>
            );
          })}
        </div>
      </section>

      {/* Dual Charts: Weekly Solo vs Assisted + Running Solo Trend */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-5 dark:border-slate-800 dark:bg-[#141C24]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Weekly Solo vs. Assisted
            </h2>
            <div className="flex items-center gap-2.5 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600" aria-hidden="true" />
                Solo
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-xs bg-amber-500" aria-hidden="true" />
                AI-Assisted
              </span>
            </div>
          </div>

          <div className="mt-5 grid h-40 grid-cols-4 items-end gap-3 border-b border-slate-200 pb-2 dark:border-slate-800">
            {weeklyBuckets.map((b) => {
              const soloH = Math.round((b.solo / maxWeeklyVal) * 100);
              const astH = Math.round((b.assisted / maxWeeklyVal) * 100);
              return (
                <div key={b.label} className="flex h-full flex-col items-center justify-end gap-1.5">
                  <div className="flex h-full w-full items-end justify-center gap-1.5">
                    <div className="flex h-full flex-1 flex-col items-center justify-end">
                      {b.solo > 0 && (
                        <span className="mb-1 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                          {b.solo}
                        </span>
                      )}
                      <div
                        className="w-full max-w-[22px] rounded-t-md bg-emerald-600"
                        style={{ height: `${b.solo > 0 ? Math.max(12, soloH) : 2}%`, opacity: b.solo > 0 ? 1 : 0.15 }}
                      />
                    </div>
                    <div className="flex h-full flex-1 flex-col items-center justify-end">
                      {b.assisted > 0 && (
                        <span className="mb-1 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                          {b.assisted}
                        </span>
                      )}
                      <div
                        className="w-full max-w-[22px] rounded-t-md bg-amber-500"
                        style={{
                          height: `${b.assisted > 0 ? Math.max(12, astH) : 2}%`,
                          opacity: b.assisted > 0 ? 1 : 0.15,
                        }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-2 grid grid-cols-4 gap-3 text-center text-[11px] text-slate-500 dark:text-slate-400">
            {weeklyBuckets.map((b) => (
              <span key={b.label}>{b.label}</span>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-7 dark:border-slate-800 dark:bg-[#141C24]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Running Solo Completion Rate
            </h2>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400">0–100%</span>
          </div>
          <div className="mt-4 w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="h-44 w-full min-w-[320px]"
              role="img"
              aria-label="Running solo completion rate trend chart"
            >
              {[0, 50, 100].map((val) => {
                const y = padY + innerH - (val / 100) * innerH;
                return (
                  <g key={val}>
                    <line
                      x1={padX}
                      x2={chartW - padX}
                      y1={y}
                      y2={y}
                      stroke="currentColor"
                      className="text-slate-200 dark:text-slate-800"
                      strokeDasharray={val === 50 ? '4 4' : undefined}
                    />
                    <text x={4} y={y + 4} fontSize="10" className="fill-slate-400 font-mono">
                      {val}
                    </text>
                  </g>
                );
              })}

              {areaPath && <path d={areaPath} className="fill-teal-700/10 dark:fill-teal-400/15" />}
              {pointsCoords.length > 1 && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="#0F766E"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {pointsCoords.map((p, idx) => (
                <g key={idx}>
                  <circle cx={p.x} cy={p.y} r="4" fill="#0F766E" stroke="#FFFFFF" strokeWidth="2" />
                  {(idx === 0 || idx === pointsCoords.length - 1 || idx === Math.floor(pointsCoords.length / 2)) && (
                    <text x={p.x} y={chartH - 2} textAnchor="middle" fontSize="10" className="fill-slate-500 font-mono">
                      {p.label}
                    </text>
                  )}
                </g>
              ))}
            </svg>
          </div>
        </div>
      </section>

      {/* Autonomy Ladder + AI Mode Split */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-8 dark:border-slate-800 dark:bg-[#141C24]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Gradual Autonomy Ladder
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{autonomyLevel.description}</p>
            </div>
            {autonomyLevel.nextCriteria && (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Next: {autonomyLevel.nextCriteria}
              </span>
            )}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
            {LADDER.map((step) => {
              const current = step.level === autonomyLevel.level;
              const passed = step.level < autonomyLevel.level;
              return (
                <div
                  key={step.level}
                  className={`rounded-xl border p-3 ${
                    current
                      ? 'border-teal-700 bg-teal-50/70 dark:border-teal-500 dark:bg-teal-950/40'
                      : passed
                      ? 'border-emerald-200 bg-emerald-50/40 dark:border-emerald-900 dark:bg-emerald-950/20'
                      : 'border-slate-100 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-900/30'
                  }`}
                >
                  <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">Level {step.level}</p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">{step.label}</p>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-600 dark:text-slate-300">{step.target}</p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-4 dark:border-slate-800 dark:bg-[#141C24]">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">How You Use AI</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {totalConsults} total mentor consultations
          </p>
          <div className="mt-4 space-y-3">
            {(
              [
                ['hint', 'Hints'],
                ['explain', 'Explanations'],
                ['critique', 'Draft Critique'],
                ['logic_check', 'Logic Checks'],
              ] as const
            ).map(([key, label]) => {
              const count = modeCounts[key];
              const pct = totalConsults > 0 ? Math.round((count / totalConsults) * 100) : 0;
              return (
                <div key={key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-200">{label}</span>
                    <span className="font-mono text-slate-500 dark:text-slate-400">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-teal-700 transition-transform origin-left"
                      style={{ transform: `scaleX(${pct / 100})` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Domain Breakdown Table */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#141C24]">
        <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            AI Reliance by Thinking Domain
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Domain</th>
                <th className="px-4 py-3 text-right">Sessions</th>
                <th className="px-4 py-3 text-right">Solo Rate</th>
                <th className="px-4 py-3 text-right">Avg Hints</th>
                <th className="px-5 py-3">AI Reliance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {domainMetrics.map((m) => (
                <tr key={m.domain}>
                  <td className="whitespace-nowrap px-5 py-3 font-medium text-slate-900 dark:text-white">
                    {m.domain}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-slate-700 dark:text-slate-300">
                    {m.sessions}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-slate-700 dark:text-slate-300">
                    {m.sessions > 0 ? `${m.soloRate}%` : '—'}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-slate-700 dark:text-slate-300">
                    {m.sessions > 0 ? m.avgHints : '—'}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-xs font-semibold">
                    {m.relianceStatus === 'Low' && (
                      <span className="text-emerald-700 dark:text-emerald-400">Low reliance</span>
                    )}
                    {m.relianceStatus === 'Moderate' && (
                      <span className="text-amber-700 dark:text-amber-400">Moderate reliance</span>
                    )}
                    {m.relianceStatus === 'High' && (
                      <span className="text-rose-700 dark:text-rose-400">High reliance</span>
                    )}
                    {m.relianceStatus === 'Unpracticed' && (
                      <span className="text-slate-400">Not practiced</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Session History Log */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#141C24]">
        <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">Recent Sessions</h2>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {recentOrdered.slice(0, 12).map((s) => {
            const expanded = expandedId === s.id;
            return (
              <div key={s.id}>
                <button
                  type="button"
                  onClick={() => setExpandedId(expanded ? null : s.id)}
                  className="flex min-h-[64px] w-full items-center justify-between gap-4 px-5 py-3 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {s.exerciseTitle}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {s.domain} · {new Date(s.completedAt).toLocaleDateString()} ·{' '}
                      <span className="font-mono">{s.wordsBeforeFirstHint}w</span> before AI ·{' '}
                      {s.completedSolo ? (
                        <span className="font-medium text-emerald-700 dark:text-emerald-400">Solo</span>
                      ) : (
                        <span className="font-medium text-amber-700 dark:text-amber-400">
                          {s.hintsUsed} {s.hintsUsed === 1 ? 'hint' : 'hints'}
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                      {s.confidenceBefore}→{s.confidenceAfter}
                    </span>
                    {expanded ? (
                      <ChevronUp className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    )}
                  </div>
                </button>
                {expanded && (
                  <div className="space-y-2 bg-slate-50 px-5 py-3.5 text-sm text-slate-700 dark:bg-slate-900/50 dark:text-slate-300">
                    <p className="leading-relaxed">{s.draftText}</p>
                    {s.recallNote && (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        <strong>Recall cue:</strong> {s.recallNote}
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
