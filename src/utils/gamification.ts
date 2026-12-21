import type { GamificationState, HabitQuizRecord, SessionRecord } from '../types';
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

export interface DailyQuest {
  id: string;
  title: string;
  current: number;
  target: number;
  rewardXp: number;
  completed: boolean;
}

export function buildDailyQuests(params: {
  sessions: SessionRecord[];
  habitRecords: HabitQuizRecord[];
  aiBlockedResistedToday: number;
  xpEarnedToday: number;
  dailyXpGoal: number;
}): DailyQuest[] {
  const todayKey = toLocalDateKey(new Date());
  const soloToday = params.sessions.filter(
    (s) => s.completedSolo && toLocalDateKey(new Date(s.completedAt)) === todayKey
  ).length;
  const habitsToday = params.habitRecords.filter(
    (h) => toLocalDateKey(new Date(h.answeredAt)) === todayKey
  ).length;

  return [
    {
      id: 'quest-xp',
      title: `Earn ${params.dailyXpGoal} XP today`,
      current: Math.min(params.dailyXpGoal, params.xpEarnedToday),
      target: params.dailyXpGoal,
      rewardXp: 20,
      completed: params.xpEarnedToday >= params.dailyXpGoal,
    },
    {
      id: 'quest-solo',
      title: 'Finish 1 exercise solo (no hints)',
      current: Math.min(1, soloToday),
      target: 1,
      rewardXp: 35,
      completed: soloToday >= 1,
    },
    {
      id: 'quest-habits',
      title: 'Answer 2 AI habit scenarios',
      current: Math.min(2, habitsToday),
      target: 2,
      rewardXp: 20,
      completed: habitsToday >= 2,
    },
    {
      id: 'quest-shield',
      title: 'Pause or block 1 AI temptation',
      current: Math.min(1, params.aiBlockedResistedToday),
      target: 1,
      rewardXp: 15,
      completed: params.aiBlockedResistedToday >= 1,
    },
  ];
}
