import type { GamificationState } from '../types';
import { toLocalDateKey } from './analytics';

export function createDefaultGamification(): GamificationState {
  return {
    xp: 0,
    hearts: 5,
    maxHearts: 5,
    dailyXpGoal: 100,
    xpEarnedToday: 0,
    lastXpDate: toLocalDateKey(new Date()),
    questsClaimedIds: [],
    aiBlockedResistedToday: 0,
  };
}

export interface RankInfo {
  level: number;
  title: string;
  minXp: number;
  nextXp: number;
  progressPct: number;
}

const RANKS = [
  { level: 1, title: 'Seedling', minXp: 0, nextXp: 100 },
  { level: 2, title: 'Thinker', minXp: 100, nextXp: 250 },
  { level: 3, title: 'Explorer', minXp: 250, nextXp: 450 },
  { level: 4, title: 'Builder', minXp: 450, nextXp: 700 },
  { level: 5, title: 'Scholar', minXp: 700, nextXp: 1050 },
  { level: 6, title: 'Strategist', minXp: 1050, nextXp: 1500 },
  { level: 7, title: 'Independent Master', minXp: 1500, nextXp: 2500 },
];

export function computeRankFromXp(xp: number): RankInfo {
  const safeXp = Math.max(0, Math.round(xp));
  let current = RANKS[0];
  for (const r of RANKS) {
    if (safeXp >= r.minXp) current = r;
  }
  const span = Math.max(1, current.nextXp - current.minXp);
  const progressPct = Math.min(100, Math.round(((safeXp - current.minXp) / span) * 100));
  return {
    ...current,
    progressPct,
  };
}
