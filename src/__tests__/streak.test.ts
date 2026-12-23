import { describe, expect, it } from 'vitest';
import type { RecoveryEvent, SessionRecord } from '../types';
import { buildThinkReport, formatThinkReportText } from '../utils/offlineCoach';
import {
  buildWeeklyReasonCounts,
  computeAiFreeStreak,
  MAX_STREAK_FREEZES,
  previewRecoveryStreakImpact,
} from '../utils/streak';

function localDayIso(baseDate: Date, deltaDays: number, hour = 12): string {
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + deltaDays, hour, 0, 0, 0);
  return d.toISOString();
}

function makeSoloSession(baseDate: Date, deltaDays: number, overrides: Partial<SessionRecord> = {}): SessionRecord {
  return {
    id: `solo-${deltaDays}-${Math.random().toString(36).slice(2)}`,
    exerciseId: 'ex-1',
    exerciseTitle: 'Solo Lesson',
    domain: 'Critical Reasoning',
    completedAt: localDayIso(baseDate, deltaDays),
    durationSeconds: 150,
    draftText: 'Because correlation is not causation, we need a control group before drawing conclusions.',
    wordCount: 35,
    wordsBeforeFirstHint: 35,
    hintsUsed: 0,
    modesUsed: [],
    completedSolo: true,
    confidenceBefore: 2,
    confidenceAfter: 4,
    recallNote: 'Check control group first',
    ...overrides,
  };
}

function makeRecoveryEvent(
  baseDate: Date,
  deltaDays: number,
  reason: RecoveryEvent['reason'] = 'stuck'
): RecoveryEvent {
  return {
    id: `rec-${deltaDays}-${Math.random().toString(36).slice(2)}`,
    timestamp: localDayIso(baseDate, deltaDays, 15),
    source: 'self_report',
    siteOrTask: 'Essay outline',
    activity: 'Drafting thesis',
    triedFirst: 'Wrote 2 bullets',
    reason,
    freezeUsed: false,
  };
}

describe('AI-Free Streak, Freezes & Milestones', () => {
  const anchor = new Date(2026, 4, 20, 14, 0, 0, 0);

  it('earns 1 streak freeze every 7 consecutive AI-free days up to max 2 and unlocks milestones', () => {
    const sessions = Array.from({ length: 14 }, (_, idx) => makeSoloSession(anchor, -idx));
    const res = computeAiFreeStreak(sessions, [], anchor);

    expect(res.currentStreak).toBe(14);
    expect(res.longestStreak).toBe(14);
    expect(res.freezesRemaining).toBe(MAX_STREAK_FREEZES);
    expect(res.unlockedMilestones).toEqual([3, 7, 14]);
    expect(res.justHitMilestone).toBe(14);
    expect(res.nextMilestone).toBe(30);
    expect(res.aiFreeDaysThisWeek).toBe(7);
  });

  it('automatically uses a freeze on a missed past day without breaking the streak', () => {
    // 7 consecutive days (-8 to -2), missed -1 (yesterday), solo today (0)
    const sessions = [
      makeSoloSession(anchor, -8),
      makeSoloSession(anchor, -7),
      makeSoloSession(anchor, -6),
      makeSoloSession(anchor, -5),
      makeSoloSession(anchor, -4),
      makeSoloSession(anchor, -3),
      makeSoloSession(anchor, -2),
      // skipped -1 -> freeze earned on day -2 covers -1
      makeSoloSession(anchor, 0),
    ];

    const res = computeAiFreeStreak(sessions, [], anchor);
    expect(res.freezesUsed).toBe(1);
    expect(res.freezesRemaining).toBe(0);
    expect(res.currentStreak).toBe(8);
  });

  it('uses a freeze when AI is used on an active streak day, or resets to 0 when no freeze exists', () => {
    // Case 1: 7 days (-7..-1) earned 1 freeze, then logged AI use today (0)
    const sevenDays = Array.from({ length: 7 }, (_, i) => makeSoloSession(anchor, -(i + 1)));
    const usedToday = [makeRecoveryEvent(anchor, 0, 'rushed')];

    const protectedRes = computeAiFreeStreak(sevenDays, usedToday, anchor);
    expect(protectedRes.currentStreak).toBe(7);
    expect(protectedRes.usedFreezeToday).toBe(true);
    expect(protectedRes.freezesRemaining).toBe(0);
    expect(protectedRes.brokeToday).toBe(false);

    // Case 2: 3 days (-3..-1), 0 freezes earned, logged AI use today (0)
    const threeDays = Array.from({ length: 3 }, (_, i) => makeSoloSession(anchor, -(i + 1)));
    const brokenRes = computeAiFreeStreak(threeDays, usedToday, anchor);
    expect(brokenRes.currentStreak).toBe(0);
    expect(brokenRes.longestStreak).toBe(3);
    expect(brokenRes.brokeToday).toBe(true);

    // Preview matches
    const preview = previewRecoveryStreakImpact(threeDays, [], anchor);
    expect(preview.hadActiveStreak).toBe(true);
    expect(preview.freezeWillBeUsed).toBe(false);
    expect(preview.streakAfter).toBe(0);
  });

  it('aggregates weekly recovery reasons into Think Report My reasons section', () => {
    const events: RecoveryEvent[] = [
      makeRecoveryEvent(anchor, -1, 'stuck'),
      makeRecoveryEvent(anchor, -2, 'stuck'),
      makeRecoveryEvent(anchor, -3, 'rushed'),
      makeRecoveryEvent(anchor, -4, 'habit'),
    ];

    const reasonSummary = buildWeeklyReasonCounts(events, anchor);
    expect(reasonSummary.total).toBe(4);
    expect(reasonSummary.counts).toEqual({ stuck: 2, rushed: 1, curious: 0, habit: 1 });

    const report = buildThinkReport([makeSoloSession(anchor, 0)], false, anchor, events);
    expect(report.reasonCounts.stuck).toBe(2);
    expect(report.suggestedNextStep.toLowerCase()).toContain('stuck');

    const text = formatThinkReportText(report);
    expect(text).toContain('My reasons (AI urges/uses): Stuck 2 · Rushed 1 · Curious 0 · Habit 1');
  });

  it('ignores corrupted/future timestamps and keeps streak counters bounded across midnight/DST gaps', () => {
    // 2026 US spring-forward DST weekend (Mar 7 -> Mar 8 -> Mar 9)
    const dstAnchor = new Date(2026, 2, 9, 23, 55, 0, 0);
    const sessions: SessionRecord[] = [
      makeSoloSession(dstAnchor, -2, { completedAt: new Date(2026, 2, 7, 23, 50, 0, 0).toISOString() }),
      makeSoloSession(dstAnchor, -1, { completedAt: new Date(2026, 2, 8, 2, 30, 0, 0).toISOString() }),
      makeSoloSession(dstAnchor, 0, { completedAt: dstAnchor.toISOString() }),
      makeSoloSession(dstAnchor, 0, { completedAt: 'not-a-valid-date' }),
      makeSoloSession(dstAnchor, 5, { completedAt: new Date(2026, 2, 15, 12, 0, 0, 0).toISOString() }),
    ];
    const invalidEvents: RecoveryEvent[] = [
      makeRecoveryEvent(dstAnchor, 0, 'stuck'),
      { ...makeRecoveryEvent(dstAnchor, 0, 'habit'), timestamp: 'bad-timestamp' },
    ];
    // Remove valid today recovery event first to test pure DST continuity with corrupt rows
    const res = computeAiFreeStreak(sessions, [invalidEvents[1]], dstAnchor);
    expect(res.currentStreak).toBe(3);
    expect(res.longestStreak).toBeGreaterThanOrEqual(res.currentStreak);
    expect(res.freezesRemaining).toBeGreaterThanOrEqual(0);
    expect(res.freezesRemaining).toBeLessThanOrEqual(MAX_STREAK_FREEZES);
    expect(res.aiFreeDaysThisWeek).toBeGreaterThanOrEqual(0);
    expect(res.aiFreeDaysThisWeek).toBeLessThanOrEqual(7);
  });
});
