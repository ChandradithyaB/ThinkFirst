import { describe, expect, it } from 'vitest';
import { STARTER_EXERCISES } from '../data/seedContent';
import { THINKING_DOMAINS, type MentorMode, type SessionRecord } from '../types';
import {
  computeAutonomyLevel,
  computeDependencyScore,
  computeLongestStreak,
  computeStreakDays,
  countWords,
} from '../utils/analytics';
import {
  buildThinkReport,
  evaluateAttemptOffline,
  formatThinkReportText,
  getOfflineExercise,
  getOfflineMentorHint,
  validateAttemptInput,
} from '../utils/offlineCoach';

function makeSession(overrides: Partial<SessionRecord> = {}): SessionRecord {
  return {
    id: overrides.id ?? `s-${Math.random().toString(36).slice(2)}`,
    exerciseId: 'ex-1',
    exerciseTitle: 'Test Prompt',
    domain: 'Critical Reasoning',
    completedAt: new Date().toISOString(),
    durationSeconds: 180,
    draftText: 'Because evidence matters, I tested the main assumption against a counterexample first.',
    wordCount: 45,
    wordsBeforeFirstHint: 45,
    hintsUsed: 0,
    modesUsed: [],
    completedSolo: true,
    confidenceBefore: 2,
    confidenceAfter: 4,
    recallNote: 'Test assumptions first',
    ...overrides,
  };
}

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - days);
  return d.toISOString();
}

describe('Analytics & Scoring Helpers', () => {
  it('counts words accurately across extra whitespace', () => {
    expect(countWords('')).toBe(0);
    expect(countWords('   one   two\nthree\tfour  ')).toBe(4);
  });

  it('starts at Level 1 with zero sessions and advances with solo completions', () => {
    expect(computeAutonomyLevel([]).level).toBe(1);
    const sessions = Array.from({ length: 6 }, (_, i) =>
      makeSession({ id: `solo-${i}`, completedSolo: true, wordsBeforeFirstHint: 60, hintsUsed: 0 })
    );
    expect(computeAutonomyLevel(sessions).level).toBeGreaterThanOrEqual(2);
  });

  it('gives a lower dependency estimate for solo work than heavily assisted work', () => {
    const solo = [makeSession({ completedSolo: true, hintsUsed: 0, wordsBeforeFirstHint: 50 })];
    const assisted = [makeSession({ completedSolo: false, hintsUsed: 4, wordsBeforeFirstHint: 10 })];
    expect(computeDependencyScore(solo, 40).score).toBeLessThan(computeDependencyScore(assisted, 40).score);
  });

  it('computes current and longest streaks accurately', () => {
    const sessions = [
      makeSession({ completedAt: isoDaysAgo(0) }),
      makeSession({ completedAt: isoDaysAgo(1) }),
      makeSession({ completedAt: isoDaysAgo(2) }),
      makeSession({ completedAt: isoDaysAgo(5) }),
    ];
    expect(computeStreakDays(sessions)).toBe(3);
    expect(computeLongestStreak(sessions)).toBe(3);
  });
});

describe('Input Validation & Offline Socratic Coach Fallback', () => {
  it('rejects missing prompt or too-short student attempts', () => {
    expect(validateAttemptInput({ exercisePrompt: '', studentAttempt: 'my draft' }).ok).toBe(false);
    expect(validateAttemptInput({ exercisePrompt: 'Why?', studentAttempt: 'hi' }).ok).toBe(false);
  });

  it('accepts valid attempts and coerces unknown coach modes safely to hint', () => {
    const result = validateAttemptInput({
      exercisePrompt: 'Explain why this claim might fail.',
      studentAttempt: 'I think the claim overlooks a third factor such as study time.',
      mode: 'give_me_the_answer',
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.mode).toBe('hint');
    }
  });

  it('returns guiding Socratic hints without code blocks for unknown or valid domains', () => {
    const hint = getOfflineMentorHint('Critical Reasoning', 'hint');
    expect(hint.offlineCoach).toBe(true);
    expect(hint.guidingQuestion.endsWith('?')).toBe(true);
    expect(hint.guidance).not.toContain('```');

    const fallback = getOfflineMentorHint('Nonexistent Domain', 'logic_check');
    expect(fallback.offlineCoach).toBe(true);
    expect(fallback.guidance.length).toBeGreaterThan(20);
  });

  it('evaluates drafts offline with bounded scores and returns offline drills', () => {
    const evalRes = evaluateAttemptOffline({
      studentAttempt:
        'Because students with higher sleep habits also study more regularly, the correlation does not prove causation. For example, a randomized test could isolate the variable.',
      hintsUsed: 0,
      confidenceBefore: 2,
      confidenceAfter: 4,
    });
    expect(evalRes.offlineCoach).toBe(true);
    expect(evalRes.reasoningScore).toBeGreaterThanOrEqual(35);
    expect(evalRes.reasoningScore).toBeLessThanOrEqual(92);

    const drill = getOfflineExercise('Problem Solving');
    expect(drill.offlineCoach).toBe(true);
    expect(drill.domain).toBe('Problem Solving');
    expect(drill.prompt.length).toBeGreaterThan(20);
  });
});

describe('Weekly Think Report', () => {
  it('summarizes solo attempts, hints, strongest/weakest skills, and sample data badge', () => {
    const now = new Date();
    const sessions: SessionRecord[] = [
      makeSession({ id: '1', domain: 'Critical Reasoning', completedSolo: true, hintsUsed: 0, completedAt: now.toISOString() }),
      makeSession({ id: '2', domain: 'Problem Solving', completedSolo: false, hintsUsed: 2, completedAt: now.toISOString() }),
    ];
    const report = buildThinkReport(sessions, true, now);
    expect(report.totalAttempts).toBe(2);
    expect(report.attemptsAlone).toBe(1);
    expect(report.hintsUsed).toBe(2);
    expect(report.strongestSkill).toBe('Critical Reasoning');
    expect(report.weakestSkill).toBe('Problem Solving');
    expect(report.isSampleData).toBe(true);

    const text = formatThinkReportText(report);
    expect(text).toContain('[SAMPLE DATA]');
    expect(text.toLowerCase()).toContain('self-reflection estimates');
    expect(text).toContain('Solo lessons: 1 of 2 (50%)');
    expect(text).toContain('My reasons');
  });
});

describe('Starter Lessons & Offline Domain Coverage', () => {
  it('provides 24 unique lessons covering all 5 domains with Foundational and Intermediate tiers', () => {
    expect(STARTER_EXERCISES).toHaveLength(24);

    const ids = new Set(STARTER_EXERCISES.map((ex) => ex.id));
    expect(ids.size).toBe(STARTER_EXERCISES.length);

    for (const ex of STARTER_EXERCISES) {
      expect(ex.title.trim().length).toBeGreaterThan(3);
      expect(ex.prompt.trim().length).toBeGreaterThan(20);
      expect(ex.thinkingGoal.trim().length).toBeGreaterThan(10);
      expect(ex.recallPrompt.trim().length).toBeGreaterThan(10);
      expect(ex.soloTargetWords).toBeGreaterThanOrEqual(15);
      expect(ex.estimatedMinutes).toBeGreaterThanOrEqual(1);
      expect(ex.estimatedMinutes).toBeLessThanOrEqual(3);
    }

    // First lesson is a under-60-second quick win
    expect(STARTER_EXERCISES[0].estimatedMinutes).toBe(1);
    expect(STARTER_EXERCISES[0].soloTargetWords).toBeLessThanOrEqual(15);

    const coveredDomains = new Set(STARTER_EXERCISES.map((ex) => ex.domain));
    for (const domain of THINKING_DOMAINS) {
      expect(coveredDomains.has(domain)).toBe(true);
    }

    const difficulties = new Set(STARTER_EXERCISES.map((ex) => ex.difficulty));
    expect(difficulties.has('Foundational')).toBe(true);
    expect(difficulties.has('Intermediate')).toBe(true);
  });

  it('returns useful offline Socratic hints for every domain and coach mode', () => {
    const modes: MentorMode[] = ['hint', 'explain', 'critique', 'logic_check'];
    for (const domain of THINKING_DOMAINS) {
      for (const mode of modes) {
        const res = getOfflineMentorHint(domain, mode);
        expect(res.offlineCoach).toBe(true);
        expect(res.guidance.trim().length).toBeGreaterThan(15);
        expect(res.guidingQuestion.trim().endsWith('?')).toBe(true);
      }
    }
  });
});
