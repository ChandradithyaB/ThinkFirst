import type {
  AutonomyLevelInfo,
  EvaluatorRecord,
  HabitQuizRecord,
  MentorMode,
  SessionRecord,
  ThinkingDomain,
} from '../types';
import { THINKING_DOMAINS } from '../types';

export interface DomainMetric {
  domain: ThinkingDomain;
  sessions: number;
  soloCount: number;
  soloRate: number;
  avgHints: number;
  avgWordsBeforeHint: number;
  avgConfidenceGain: number;
  relianceStatus: 'Low' | 'Moderate' | 'High' | 'Unpracticed';
}

export interface DailyActivityCell {
  dateKey: string;
  label: string;
  dayNum: number;
  soloCount: number;
  assistedCount: number;
  status: 'solo' | 'mixed' | 'assisted' | 'empty';
}

export interface WeeklyBarBucket {
  label: string;
  solo: number;
  assisted: number;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

export function computeAutonomyLevel(sessions: SessionRecord[]): AutonomyLevelInfo {
  const total = sessions.length;
  const soloCount = sessions.filter((s) => s.completedSolo).length;
  const soloRate = total > 0 ? Math.round((soloCount / total) * 100) : 0;

  if (total >= 15 && soloRate >= 85) {
    return {
      level: 5,
      label: 'Self-Reliant',
      description: 'You consistently develop and verify strong ideas independently.',
      soloWordTarget: 60,
      maxRecommendedHints: 0,
      nextCriteria: null,
      progressPct: 100,
    };
  }
  if (total >= 10 && soloRate >= 70) {
    return {
      level: 4,
      label: 'Independent',
      description: 'Most tasks are completed without hints, using AI selectively for critique.',
      soloWordTarget: 50,
      maxRecommendedHints: 1,
      nextCriteria: `${Math.max(0, 15 - total)} more sessions & 85% solo rate`,
      progressPct: Math.min(99, Math.round(((total / 15) * 0.5 + (soloRate / 85) * 0.5) * 100)),
    };
  }
  if (total >= 6 && soloRate >= 55) {
    return {
      level: 3,
      label: 'Balanced',
      description: 'You draft your own ideas reliably before consulting Socratic guidance.',
      soloWordTarget: 40,
      maxRecommendedHints: 1,
      nextCriteria: `${Math.max(0, 10 - total)} more sessions & 70% solo rate`,
      progressPct: Math.min(99, Math.round(((total / 10) * 0.5 + (soloRate / 70) * 0.5) * 100)),
    };
  }
  if (total >= 3 && soloRate >= 33) {
    return {
      level: 2,
      label: 'Guided',
      description: 'Building the habit of attempting problems before unlocking hints.',
      soloWordTarget: 30,
      maxRecommendedHints: 2,
      nextCriteria: `${Math.max(0, 6 - total)} more sessions & 55% solo rate`,
      progressPct: Math.min(99, Math.round(((total / 6) * 0.5 + (soloRate / 55) * 0.5) * 100)),
    };
  }
  return {
    level: 1,
    label: 'First Steps',
    description: 'Start with short independent drafts before asking for a single nudge.',
    soloWordTarget: 20,
    maxRecommendedHints: 2,
    nextCriteria: `${Math.max(0, 3 - total)} more sessions & 33% solo rate`,
    progressPct: Math.min(99, Math.round(((total / 3) * 0.6 + (soloRate / 33) * 0.4) * 100)),
  };
}

export function computeDependencyScore(
  sessions: SessionRecord[],
  targetWords: number
): { score: number; band: 'Low' | 'Moderate' | 'Elevated' | 'High' } {
  if (sessions.length === 0) return { score: 0, band: 'Low' };
  const assistedRatio = sessions.filter((s) => !s.completedSolo).length / sessions.length;
  const avgHints = sessions.reduce((acc, s) => acc + s.hintsUsed, 0) / sessions.length;
  const hintFactor = Math.min(1, avgHints / 3);
  const avgWordsBefore =
    sessions.reduce((acc, s) => acc + s.wordsBeforeFirstHint, 0) / sessions.length;
  const wordGapFactor = Math.max(0, 1 - avgWordsBefore / Math.max(20, targetWords));

  const score = Math.round(
    Math.min(100, Math.max(0, (assistedRatio * 0.45 + hintFactor * 0.35 + wordGapFactor * 0.2) * 100))
  );
  let band: 'Low' | 'Moderate' | 'Elevated' | 'High' = 'Low';
  if (score >= 70) band = 'High';
  else if (score >= 48) band = 'Elevated';
  else if (score >= 25) band = 'Moderate';
  return { score, band };
}

export function computeDomainMetrics(sessions: SessionRecord[]): DomainMetric[] {
  return THINKING_DOMAINS.map((domain) => {
    const items = sessions.filter((s) => s.domain === domain);
    if (items.length === 0) {
      return {
        domain,
        sessions: 0,
        soloCount: 0,
        soloRate: 0,
        avgHints: 0,
        avgWordsBeforeHint: 0,
        avgConfidenceGain: 0,
        relianceStatus: 'Unpracticed',
      };
    }
    const soloCount = items.filter((s) => s.completedSolo).length;
    const soloRate = Math.round((soloCount / items.length) * 100);
    const avgHints = Number((items.reduce((acc, s) => acc + s.hintsUsed, 0) / items.length).toFixed(1));
    const avgWordsBeforeHint = Math.round(
      items.reduce((acc, s) => acc + s.wordsBeforeFirstHint, 0) / items.length
    );
    const avgConfidenceGain = Number(
      (items.reduce((acc, s) => acc + (s.confidenceAfter - s.confidenceBefore), 0) / items.length).toFixed(1)
    );

    let relianceStatus: DomainMetric['relianceStatus'] = 'Low';
    if (avgHints >= 1.5 || soloRate < 35) relianceStatus = 'High';
    else if (avgHints >= 0.7 || soloRate < 65) relianceStatus = 'Moderate';

    return {
      domain,
      sessions: items.length,
      soloCount,
      soloRate,
      avgHints,
      avgWordsBeforeHint,
      avgConfidenceGain,
      relianceStatus,
    };
  });
}

export function getHighRelianceDomains(sessions: SessionRecord[]): DomainMetric[] {
  return computeDomainMetrics(sessions)
    .filter((m) => m.sessions > 0 && (m.relianceStatus === 'High' || m.relianceStatus === 'Moderate'))
    .sort((a, b) => {
      if (b.avgHints !== a.avgHints) return b.avgHints - a.avgHints;
      return a.soloRate - b.soloRate;
    })
    .slice(0, 3);
}

export function detectWeakestDomain(sessions: SessionRecord[]): {
  domain: ThinkingDomain;
  reason: string;
} {
  const metrics = computeDomainMetrics(sessions);
  const practiced = metrics.filter((m) => m.sessions > 0);
  if (practiced.length === 0) {
    return {
      domain: 'Critical Reasoning',
      reason: 'Great foundational starting point for independent thinking.',
    };
  }
  const sorted = [...practiced].sort((a, b) => {
    if (b.avgHints !== a.avgHints) return b.avgHints - a.avgHints;
    return a.soloRate - b.soloRate;
  });
  const top = sorted[0];
  if (top.avgHints > 0) {
    return {
      domain: top.domain,
      reason: `Highest AI reliance (${top.avgHints} avg hints · ${top.soloRate}% solo across ${top.sessions} ${top.sessions === 1 ? 'session' : 'sessions'}).`,
    };
  }
  const unpracticed = metrics.find((m) => m.sessions === 0);
  if (unpracticed) {
    return {
      domain: unpracticed.domain,
      reason: 'Not practiced yet — try a solo round to round out your skills.',
    };
  }
  return {
    domain: top.domain,
    reason: `Strong solo record (${top.soloRate}%) — stretch further with a fresh drill.`,
  };
}

export function computeModeCounts(sessions: SessionRecord[]): Record<MentorMode, number> {
  const counts: Record<MentorMode, number> = {
    hint: 0,
    explain: 0,
    critique: 0,
    logic_check: 0,
  };
  sessions.forEach((s) => {
    s.modesUsed.forEach((m) => {
      counts[m] += 1;
    });
  });
  return counts;
}

export function shouldShowDependencyNudge(sessions: SessionRecord[]): boolean {
  if (sessions.length < 3) return false;
  const recent = [...sessions]
    .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime())
    .slice(0, 3);
  const assistedCount = recent.filter((s) => s.hintsUsed >= 2).length;
  return assistedCount >= 2;
}

export function computeHabitAccuracy(records: HabitQuizRecord[]): number {
  if (records.length === 0) return 0;
  const correct = records.filter((r) => r.isCorrect).length;
  return Math.round((correct / records.length) * 100);
}

export function computeEvaluatorAccuracy(records: EvaluatorRecord[]): number {
  if (records.length === 0) return 0;
  const totalCaught = records.reduce((a, r) => a + r.correctCaught, 0);
  const totalFlaws = records.reduce((a, r) => a + r.totalFlaws, 0);
  if (totalFlaws === 0) return 0;
  return Math.round((totalCaught / totalFlaws) * 100);
}

export function toLocalDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`;
}

export function computeStreakDays(sessions: SessionRecord[]): number {
  if (sessions.length === 0) return 0;
  const dayKeys = new Set(sessions.map((s) => toLocalDateKey(new Date(s.completedAt))));
  let streak = 0;
  const cursor = new Date();
  for (let i = 0; i < 60; i++) {
    const key = toLocalDateKey(cursor);
    if (dayKeys.has(key)) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else if (i === 0) {
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

export function computeSoloStreakDays(sessions: SessionRecord[]): number {
  const soloSessions = sessions.filter((s) => s.completedSolo);
  return computeStreakDays(soloSessions);
}

export function computeLongestStreak(sessions: SessionRecord[]): number {
  if (sessions.length === 0) return 0;
  const sortedKeys = Array.from(
    new Set(sessions.map((s) => toLocalDateKey(new Date(s.completedAt))))
  ).sort();
  let best = 0;
  let current = 0;
  let prevTime: number | null = null;
  for (const key of sortedKeys) {
    const t = new Date(`${key}T12:00:00`).getTime();
    if (prevTime !== null && Math.round((t - prevTime) / 86400000) === 1) {
      current += 1;
    } else {
      current = 1;
    }
    if (current > best) best = current;
    prevTime = t;
  }
  return best;
}

export function computeDailyActivityMap(sessions: SessionRecord[], days = 28): DailyActivityCell[] {
  const byDay = new Map<string, { solo: number; assisted: number }>();
  sessions.forEach((s) => {
    const k = toLocalDateKey(new Date(s.completedAt));
    const entry = byDay.get(k) ?? { solo: 0, assisted: 0 };
    if (s.completedSolo) entry.solo += 1;
    else entry.assisted += 1;
    byDay.set(k, entry);
  });

  const cells: DailyActivityCell[] = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = toLocalDateKey(d);
    const counts = byDay.get(key) ?? { solo: 0, assisted: 0 };
    let status: DailyActivityCell['status'] = 'empty';
    if (counts.solo > 0 && counts.assisted === 0) status = 'solo';
    else if (counts.solo > 0 && counts.assisted > 0) status = 'mixed';
    else if (counts.assisted > 0) status = 'assisted';
    cells.push({
      dateKey: key,
      label: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      dayNum: d.getDate(),
      soloCount: counts.solo,
      assistedCount: counts.assisted,
      status,
    });
  }
  return cells;
}

export function computeWeeklySoloVsAssisted(sessions: SessionRecord[]): WeeklyBarBucket[] {
  const now = new Date();
  const buckets: WeeklyBarBucket[] = [
    { label: '3 wks ago', solo: 0, assisted: 0 },
    { label: '2 wks ago', solo: 0, assisted: 0 },
    { label: 'Last wk', solo: 0, assisted: 0 },
    { label: 'This wk', solo: 0, assisted: 0 },
  ];
  sessions.forEach((s) => {
    const diffDays = Math.floor((now.getTime() - new Date(s.completedAt).getTime()) / 86400000);
    if (diffDays < 0 || diffDays >= 28) return;
    const bucketIdx = 3 - Math.floor(diffDays / 7);
    if (bucketIdx >= 0 && bucketIdx < 4) {
      if (s.completedSolo) buckets[bucketIdx].solo += 1;
      else buckets[bucketIdx].assisted += 1;
    }
  });
  return buckets;
}

export function buildTrendPoints(sessions: SessionRecord[]): Array<{
  label: string;
  soloRate: number;
  hints: number;
  confidenceAfter: number;
}> {
  const ordered = [...sessions].sort(
    (a, b) => new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime()
  );
  let runningSolo = 0;
  return ordered.map((s, idx) => {
    if (s.completedSolo) runningSolo += 1;
    const d = new Date(s.completedAt);
    const label = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    return {
      label,
      soloRate: Math.round((runningSolo / (idx + 1)) * 100),
      hints: s.hintsUsed,
      confidenceAfter: s.confidenceAfter,
    };
  });
}

export function todaySessionCount(sessions: SessionRecord[]): number {
  const key = toLocalDateKey(new Date());
  return sessions.filter((s) => toLocalDateKey(new Date(s.completedAt)) === key).length;
}
