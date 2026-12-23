import type { Exercise, RecoveryEvent, RecoveryReason, SessionRecord, ThinkingDomain } from '../types';
import { THINKING_DOMAINS } from '../types';
import { computeDomainMetrics } from './analytics';
import { OFFLINE_EXERCISE_BANK } from './offlineBank';
import { buildWeeklyReasonCounts, computeAiFreeStreak } from './streak';

export {
  evaluateAttemptOffline,
  getOfflineExercise,
  getOfflineMentorHint,
  MAX_ATTEMPT_CHARS,
  MIN_ATTEMPT_CHARS,
  MIN_SOLO_SUBMIT_WORDS,
  OFFLINE_COACH_NOTICE,
  OFFLINE_EXERCISE_BANK,
  validateAttemptInput,
} from './offlineBank';

export interface ThinkReportSummary {
  periodLabel: string;
  generatedDate: string;
  totalAttempts: number;
  attemptsAlone: number;
  assistedAttempts: number;
  soloRatePct: number;
  hintsUsed: number;
  streakDays: number;
  aiFreeDaysThisWeek: number;
  freezesRemaining: number;
  avgConfidenceGain: number;
  strongestSkill: string | null;
  weakestSkill: string | null;
  reasonCounts: Record<RecoveryReason, number>;
  reasonTotal: number;
  suggestedNextStep: string;
  isSampleData: boolean;
}

export function buildThinkReport(
  sessions: SessionRecord[],
  isSampleData: boolean,
  now: Date = new Date(),
  recoveryEvents: RecoveryEvent[] = []
): ThinkReportSummary {
  const sevenDaysAgo = now.getTime() - 7 * 24 * 60 * 60 * 1000;
  const recent = sessions.filter((s) => {
    const t = new Date(s.completedAt).getTime();
    return Number.isFinite(t) && t >= sevenDaysAgo;
  });
  // If no sessions occurred in the last 7 days, summarize logged sessions honestly with an explicit label
  const usingAllWindow = recent.length === 0 && sessions.length > 0;
  const scope = usingAllWindow ? sessions : recent;

  const attemptsAlone = scope.filter((s) => s.completedSolo).length;
  const assistedAttempts = scope.length - attemptsAlone;
  const hintsUsed = scope.reduce((sum, s) => sum + s.hintsUsed, 0);
  const soloRatePct = scope.length > 0 ? Math.round((attemptsAlone / scope.length) * 100) : 0;

  const aiFreeStreak = computeAiFreeStreak(sessions, recoveryEvents, now);
  const reasons = buildWeeklyReasonCounts(recoveryEvents, now);

  const avgConfidenceGain =
    scope.length > 0
      ? Number(
          (scope.reduce((sum, s) => sum + (s.confidenceAfter - s.confidenceBefore), 0) / scope.length).toFixed(1)
        )
      : 0;

  const metrics = computeDomainMetrics(scope).filter((m) => m.sessions > 0);
  let strongestSkill: string | null = null;
  let weakestSkill: string | null = null;

  if (metrics.length > 0) {
    const byStrength = [...metrics].sort((a, b) => b.soloRate - a.soloRate || b.sessions - a.sessions);
    strongestSkill = byStrength[0].domain;
    if (metrics.length > 1) {
      const byNeed = [...metrics].sort((a, b) => a.soloRate - b.soloRate || b.avgHints - a.avgHints);
      weakestSkill = byNeed[0].domain;
    } else if (byStrength[0].soloRate < 100) {
      weakestSkill = byStrength[0].domain;
    }
  }

  let suggestedNextStep = 'Complete one 2-minute solo lesson today before opening any AI tool.';
  if (reasons.total > 0) {
    const topReason = (Object.entries(reasons.counts) as Array<[RecoveryReason, number]>).sort(
      (a, b) => b[1] - a[1]
    )[0][0];
    if (topReason === 'stuck') {
      suggestedNextStep = 'Next time you feel stuck, write 2 quick questions on paper for 2 minutes before asking for a hint.';
    } else if (topReason === 'rushed') {
      suggestedNextStep = 'Start homework 15 minutes earlier in short 2-minute drafts so time pressure does not push you to AI.';
    } else if (topReason === 'habit') {
      suggestedNextStep = 'Keep Shield on during study blocks so an automatic AI click pauses you first.';
    } else {
      suggestedNextStep = 'Finish your own quick version first, then compare ideas afterward instead of peeking early.';
    }
  } else if (weakestSkill) {
    suggestedNextStep = `Try one short ${weakestSkill} lesson solo without hints, then compare your confidence before and after.`;
  } else if (scope.length > 0 && attemptsAlone === scope.length) {
    suggestedNextStep = 'Keep going: do one quick solo lesson each day to earn your next streak freeze at day 7.';
  }

  return {
    periodLabel: usingAllWindow ? 'Recent logged lessons' : 'Past 7 days',
    generatedDate: now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
    totalAttempts: scope.length,
    attemptsAlone,
    assistedAttempts,
    soloRatePct,
    hintsUsed,
    streakDays: aiFreeStreak.currentStreak,
    aiFreeDaysThisWeek: aiFreeStreak.aiFreeDaysThisWeek,
    freezesRemaining: aiFreeStreak.freezesRemaining,
    avgConfidenceGain,
    strongestSkill,
    weakestSkill,
    reasonCounts: reasons.counts,
    reasonTotal: reasons.total,
    suggestedNextStep,
    isSampleData,
  };
}

export function formatThinkReportText(report: ThinkReportSummary): string {
  const sampleTag = report.isSampleData ? ' [SAMPLE DATA]' : '';
  const confLabel = report.avgConfidenceGain >= 0 ? `+${report.avgConfidenceGain}` : String(report.avgConfidenceGain);
  return [
    `ThinkFirst Weekly Think Report${sampleTag}`,
    `Period: ${report.periodLabel} (${report.generatedDate})`,
    `Note: Scores are self-reflection estimates saved on this device. ThinkFirst slows you down and helps you recover.`,
    ``,
    `- Solo lessons: ${report.attemptsAlone} of ${report.totalAttempts} (${report.soloRatePct}%)`,
    `- AI-free days: ${report.aiFreeDaysThisWeek} this week (current streak: ${report.streakDays}d, freezes: ${report.freezesRemaining}/2)`,
    `- Hints used: ${report.hintsUsed}`,
    `- Confidence shift: ${confLabel} / 5`,
    `- Strongest skill: ${report.strongestSkill ?? 'Not enough lessons yet'}`,
    `- Area to practice next: ${report.weakestSkill ?? 'Keep practicing across topics'}`,
    `- My reasons (AI urges/uses): Stuck ${report.reasonCounts.stuck} · Rushed ${report.reasonCounts.rushed} · Curious ${report.reasonCounts.curious} · Habit ${report.reasonCounts.habit}`,
    `- Suggested next step: ${report.suggestedNextStep}`,
  ].join('\n');
}

export function toExerciseFromResponse(
  data: Partial<Exercise> & { domain?: string },
  fallbackDomain: ThinkingDomain,
  fallbackTargetWords: number
): Exercise {
  return {
    id: `custom-${Date.now()}`,
    title: typeof data.title === 'string' && data.title.trim() ? data.title.trim() : 'Independent Practice Drill',
    domain: THINKING_DOMAINS.includes(data.domain as ThinkingDomain)
      ? (data.domain as ThinkingDomain)
      : fallbackDomain,
    prompt:
      typeof data.prompt === 'string' && data.prompt.trim()
        ? data.prompt.trim()
        : OFFLINE_EXERCISE_BANK[fallbackDomain].prompt,
    thinkingGoal:
      typeof data.thinkingGoal === 'string' && data.thinkingGoal.trim()
        ? data.thinkingGoal.trim()
        : OFFLINE_EXERCISE_BANK[fallbackDomain].thinkingGoal,
    soloTargetWords: Math.max(20, Math.min(85, Number(data.soloTargetWords) || fallbackTargetWords)),
    estimatedMinutes: Math.max(2, Math.min(10, Number(data.estimatedMinutes) || 3)),
    recallPrompt:
      typeof data.recallPrompt === 'string' && data.recallPrompt.trim()
        ? data.recallPrompt.trim()
        : OFFLINE_EXERCISE_BANK[fallbackDomain].recallPrompt,
    difficulty:
      data.difficulty === 'Intermediate' || data.difficulty === 'Stretch' ? data.difficulty : 'Foundational',
    isPersonalized: true,
  };
}
