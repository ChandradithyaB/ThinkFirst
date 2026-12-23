import type { RecoveryEvent, RecoveryReason, SessionRecord } from '../types';
import { toLocalDateKey } from './analytics';

export const MILESTONE_DAYS = [3, 7, 14, 30] as const;
export const MAX_STREAK_FREEZES = 2;
export const FREEZE_EARN_INTERVAL = 7;

export interface AiFreeStreakResult {
  currentStreak: number;
  longestStreak: number;
  totalAiFreeDays: number;
  aiFreeDaysThisWeek: number;
  freezesRemaining: number;
  maxFreezes: number;
  freezesUsed: number;
  unlockedMilestones: number[];
  nextMilestone: number | null;
  justHitMilestone: number | null;
  usedFreezeToday: boolean;
  brokeToday: boolean;
  completedSoloToday: boolean;
}

export const RECOVERY_REASON_LABELS: Record<RecoveryReason, { label: string; promptHint: string }> = {
  stuck: { label: 'Stuck', promptHint: 'Hit a hard step and felt blocked' },
  rushed: { label: 'Rushed', promptHint: 'Short on time or deadline approaching' },
  curious: { label: 'Curious', promptHint: 'Wanted to see how AI would handle it' },
  habit: { label: 'Habit', promptHint: 'Opened AI automatically without pausing' },
};

function parseLocalDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

function addLocalDays(date: Date, deltaDays: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + deltaDays, 12, 0, 0, 0);
  return next;
}

function parseValidDate(raw: string): Date | null {
  if (!raw || typeof raw !== 'string') return null;
  const d = new Date(raw);
  return Number.isFinite(d.getTime()) ? d : null;
}

/**
 * Pure chronological evaluator for ThinkFirst's AI-free streak.
 *
 * Rules:
 * - Uses local calendar dates (`toLocalDateKey`).
 * - Ignores invalid timestamps and future-dated records (`key > todayKey`) to prevent corrupted/impossible streaks.
 * - A day counts as AI-free when the student completes >= 1 solo lesson (`completedSolo`)
 *   and logs 0 AI passes / "I used AI" recovery events on that same local day.
 * - Earn 1 streak freeze per 7 consecutive AI-free days (up to MAX_STREAK_FREEZES = 2 stored).
 * - Freezes are consumed automatically to protect an active streak on a missed day OR on a day
 *   an AI pass / "I used AI" event is logged (saving the streak without incrementing it for that day).
 * - If 0 freezes remain when missing a past day or logging AI use, the active streak resets to 0.
 */
export function computeAiFreeStreak(
  sessions: SessionRecord[],
  recoveryEvents: RecoveryEvent[] = [],
  now: Date = new Date()
): AiFreeStreakResult {
  const safeNow = Number.isFinite(now.getTime()) ? now : new Date();
  const todayKey = toLocalDateKey(safeNow);
  const soloByDay = new Map<string, number>();
  const recoveryByDay = new Map<string, number>();

  for (const s of sessions) {
    if (!s || !s.completedSolo) continue;
    const parsed = parseValidDate(s.completedAt);
    if (!parsed) continue;
    const key = toLocalDateKey(parsed);
    if (key > todayKey) continue;
    soloByDay.set(key, (soloByDay.get(key) || 0) + 1);
  }

  for (const r of recoveryEvents) {
    if (!r) continue;
    const parsed = parseValidDate(r.timestamp);
    if (!parsed) continue;
    const key = toLocalDateKey(parsed);
    if (key > todayKey) continue;
    recoveryByDay.set(key, (recoveryByDay.get(key) || 0) + 1);
  }

  const allKeys = Array.from(new Set([...soloByDay.keys(), ...recoveryByDay.keys()])).sort();
  if (allKeys.length === 0) {
    return {
      currentStreak: 0,
      longestStreak: 0,
      totalAiFreeDays: 0,
      aiFreeDaysThisWeek: 0,
      freezesRemaining: 0,
      maxFreezes: MAX_STREAK_FREEZES,
      freezesUsed: 0,
      unlockedMilestones: [],
      nextMilestone: MILESTONE_DAYS[0],
      justHitMilestone: null,
      usedFreezeToday: false,
      brokeToday: false,
      completedSoloToday: false,
    };
  }

  const earliestKey = allKeys[0] < todayKey ? allKeys[0] : todayKey;
  let cursor = parseLocalDateKey(earliestKey);
  const endDate = parseLocalDateKey(todayKey);

  // Guard against extreme clock skew or ancient bogus timestamps (cap walk at 3650 days ~10y)
  const minCursor = addLocalDays(endDate, -3650);
  if (cursor.getTime() < minCursor.getTime()) {
    cursor = minCursor;
  }

  let currentStreak = 0;
  let longestStreak = 0;
  let totalAiFreeDays = 0;
  let freezesRemaining = 0;
  let freezesUsed = 0;
  let usedFreezeToday = false;
  let brokeToday = false;

  const weekAgoKey = toLocalDateKey(addLocalDays(endDate, -6));
  let aiFreeDaysThisWeek = 0;

  while (cursor.getTime() <= endDate.getTime()) {
    const key = toLocalDateKey(cursor);
    const hasSolo = (soloByDay.get(key) || 0) >= 1;
    const hasAiUse = (recoveryByDay.get(key) || 0) >= 1;

    if (hasSolo && !hasAiUse) {
      currentStreak += 1;
      totalAiFreeDays += 1;
      if (key >= weekAgoKey && key <= todayKey) {
        aiFreeDaysThisWeek += 1;
      }
      if (currentStreak > longestStreak) {
        longestStreak = currentStreak;
      }
      if (currentStreak > 0 && currentStreak % FREEZE_EARN_INTERVAL === 0) {
        freezesRemaining = Math.min(MAX_STREAK_FREEZES, freezesRemaining + 1);
      }
    } else if (hasAiUse) {
      if (currentStreak > 0 && freezesRemaining > 0) {
        freezesRemaining = Math.max(0, freezesRemaining - 1);
        freezesUsed += 1;
        if (key === todayKey) {
          usedFreezeToday = true;
        }
      } else {
        if (key === todayKey && currentStreak > 0) {
          brokeToday = true;
        }
        currentStreak = 0;
      }
    } else if (key < todayKey && currentStreak > 0) {
      // Missed past day: automatically consume 1 freeze if available
      if (freezesRemaining > 0) {
        freezesRemaining = Math.max(0, freezesRemaining - 1);
        freezesUsed += 1;
      } else {
        currentStreak = 0;
      }
    }

    cursor = addLocalDays(cursor, 1);
  }

  const safeCurrent = Math.max(0, currentStreak);
  const safeLongest = Math.max(safeCurrent, longestStreak);
  const safeTotalDays = Math.max(0, totalAiFreeDays);
  const safeWeekDays = Math.max(0, Math.min(7, aiFreeDaysThisWeek));
  const safeFreezesRemaining = Math.max(0, Math.min(MAX_STREAK_FREEZES, freezesRemaining));
  const safeFreezesUsed = Math.max(0, freezesUsed);

  const unlockedMilestones = MILESTONE_DAYS.filter((m) => safeLongest >= m);
  const nextMilestone = MILESTONE_DAYS.find((m) => m > safeCurrent) ?? null;
  const completedSoloToday = (soloByDay.get(todayKey) || 0) >= 1 && (recoveryByDay.get(todayKey) || 0) === 0;
  const justHitMilestone =
    completedSoloToday && (MILESTONE_DAYS as readonly number[]).includes(safeCurrent)
      ? safeCurrent
      : null;

  return {
    currentStreak: safeCurrent,
    longestStreak: safeLongest,
    totalAiFreeDays: safeTotalDays,
    aiFreeDaysThisWeek: safeWeekDays,
    freezesRemaining: safeFreezesRemaining,
    maxFreezes: MAX_STREAK_FREEZES,
    freezesUsed: safeFreezesUsed,
    unlockedMilestones,
    nextMilestone,
    justHitMilestone,
    usedFreezeToday,
    brokeToday,
    completedSoloToday,
  };
}

export function buildWeeklyReasonCounts(
  recoveryEvents: RecoveryEvent[] = [],
  now: Date = new Date()
): { counts: Record<RecoveryReason, number>; total: number } {
  const counts: Record<RecoveryReason, number> = {
    stuck: 0,
    rushed: 0,
    curious: 0,
    habit: 0,
  };
  const cutoffMs = now.getTime() - 7 * 24 * 60 * 60 * 1000;
  const recent = recoveryEvents.filter((ev) => {
    const t = new Date(ev.timestamp).getTime();
    return Number.isFinite(t) && t >= cutoffMs;
  });
  const scope = recent.length > 0 ? recent : recoveryEvents;
  for (const ev of scope) {
    if (ev.reason in counts) {
      counts[ev.reason] += 1;
    }
  }
  const total = counts.stuck + counts.rushed + counts.curious + counts.habit;
  return { counts, total };
}

/**
 * Simulates whether logging an AI pass / "I used AI" event right now would use a streak freeze
 * or reset the active AI-free streak.
 */
export function previewRecoveryStreakImpact(
  sessions: SessionRecord[],
  recoveryEvents: RecoveryEvent[] = [],
  now: Date = new Date()
): { hadActiveStreak: boolean; freezeAvailable: boolean; freezeWillBeUsed: boolean; streakBefore: number; streakAfter: number } {
  const before = computeAiFreeStreak(sessions, recoveryEvents, now);
  const simulatedEvent: RecoveryEvent = {
    id: 'sim-preview',
    timestamp: now.toISOString(),
    source: 'self_report',
    siteOrTask: 'preview',
    activity: '',
    triedFirst: '',
    reason: 'stuck',
    freezeUsed: false,
  };
  const after = computeAiFreeStreak(sessions, [simulatedEvent, ...recoveryEvents], now);
  return {
    hadActiveStreak: before.currentStreak > 0,
    freezeAvailable: before.freezesRemaining > 0,
    freezeWillBeUsed: before.currentStreak > 0 && before.freezesRemaining > 0 && after.currentStreak === before.currentStreak,
    streakBefore: before.currentStreak,
    streakAfter: after.currentStreak,
  };
}
