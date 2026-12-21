import type {
  AdaptiveTrainingPlan,
  AIUsageClassification,
  CognitiveAssessmentRecord,
  CognitiveSkill,
  DependencyAssessmentRecord,
  DependencyIndicators,
  DependencyLevelNumber,
  Exercise,
  ExerciseDifficulty,
  ILIScoreBreakdown,
  IndependenceStage,
  MentorMode,
  RelianceCategory,
  SessionRecord,
  ShieldState,
  ThinkingDomain,
} from '../types';
import { COGNITIVE_SKILLS, RELIANCE_CATEGORIES, THINKING_DOMAINS } from '../types';
import {
  COGNITIVE_ASSESSMENT_V1,
  DEPENDENCY_COMPARISON_TASKS,
  DEPENDENCY_SELF_REPORT_QUESTIONS,
} from '../data/assessmentBank';

export const DEPENDENCY_LEVEL_LABELS: Record<DependencyLevelNumber, string> = {
  1: 'Low AI Reliance',
  2: 'Moderate AI Reliance',
  3: 'Elevated AI Reliance',
  4: 'High AI Reliance',
};

export const INDEPENDENCE_STAGE_INFO: Record<
  IndependenceStage,
  { label: string; description: string; soloWordTarget: number; maxHints: number }
> = {
  1: {
    label: 'Stage 1 · Guided Assistance',
    description: 'Strong initial scaffolding and structured prompts to build solo starting momentum.',
    soloWordTarget: 20,
    maxHints: 3,
  },
  2: {
    label: 'Stage 2 · Reduced Assistance',
    description: 'Draft more steps on your own before requesting concise, less detailed hints.',
    soloWordTarget: 35,
    maxHints: 2,
  },
  3: {
    label: 'Stage 3 · Independent Problem-Solving',
    description: 'Complete full attempts independently first; use AI selectively for critique after submission.',
    soloWordTarget: 50,
    maxHints: 1,
  },
  4: {
    label: 'Stage 4 · Independent Transfer',
    description: 'Tackle unfamiliar, multi-step problems solo and transfer skills to new contexts.',
    soloWordTarget: 65,
    maxHints: 0,
  },
};

export function classifyAIInteraction(params: {
  hintsUsed: number;
  wordsBeforeFirstHint: number;
  targetWords: number;
  modesUsed: MentorMode[];
  completedSolo: boolean;
}): AIUsageClassification {
  const { hintsUsed, wordsBeforeFirstHint, targetWords, modesUsed, completedSolo } = params;
  if (completedSolo || (hintsUsed === 0 && wordsBeforeFirstHint >= Math.min(20, targetWords))) {
    return 'Enhancement';
  }
  if (hintsUsed >= 2 && wordsBeforeFirstHint < Math.max(12, Math.round(targetWords * 0.45))) {
    return 'Replacement';
  }
  if (hintsUsed >= 2 || wordsBeforeFirstHint < Math.round(targetWords * 0.6)) {
    return 'Dependency';
  }
  if (modesUsed.includes('critique') || modesUsed.includes('logic_check')) {
    return 'Enhancement';
  }
  return 'Assistance';
}

export function scoreCognitiveAssessment(
  answers: Record<string, number>,
  questions = COGNITIVE_ASSESSMENT_V1,
  durationSeconds = 0,
  version = 'v1'
): CognitiveAssessmentRecord {
  const totals: Record<CognitiveSkill, { correct: number; total: number }> = {
    'Logical Reasoning': { correct: 0, total: 0 },
    'Critical Thinking': { correct: 0, total: 0 },
    Creativity: { correct: 0, total: 0 },
    'Memory & Retention': { correct: 0, total: 0 },
    'Problem-Solving': { correct: 0, total: 0 },
    'Independent Learning': { correct: 0, total: 0 },
  };

  for (const q of questions) {
    totals[q.skill].total += 1;
    if (answers[q.id] === q.correctIndex) {
      totals[q.skill].correct += 1;
    }
  }

  const skillScores = {} as Record<CognitiveSkill, number>;
  let sum = 0;
  for (const skill of COGNITIVE_SKILLS) {
    const t = totals[skill];
    const pct = t.total > 0 ? Math.round((t.correct / t.total) * 100) : 0;
    skillScores[skill] = pct;
    sum += pct;
  }

  const overallScore = Math.round(sum / COGNITIVE_SKILLS.length);
  const ranked = [...COGNITIVE_SKILLS].sort((a, b) => skillScores[b] - skillScores[a]);
  const strengths = ranked.filter((s) => skillScores[s] >= 75).slice(0, 2);
  const weaknesses = [...ranked].reverse().filter((s) => skillScores[s] < 75).slice(0, 2);

  return {
    id: `cog-att-${Date.now()}`,
    completedAt: new Date().toISOString(),
    version,
    skillScores,
    overallScore,
    strengths: strengths.length > 0 ? strengths : [ranked[0]],
    weaknesses: weaknesses.length > 0 ? weaknesses : [ranked[ranked.length - 1]],
    durationSeconds,
    answers,
  };
}

function toPct1to5(val: number): number {
  const clamped = Math.max(1, Math.min(5, val || 3));
  return Math.round(((clamped - 1) / 4) * 100);
}

export function scoreDependencyAssessment(params: {
  selfReportAnswers: Record<string, number>;
  comparisonAnswers: Record<string, number>;
  assistedHintsUsed: number;
  sessions: SessionRecord[];
  shield: ShieldState;
}): DependencyAssessmentRecord {
  const { selfReportAnswers, comparisonAnswers, assistedHintsUsed, sessions, shield } = params;

  // Group self-report scores by indicator
  const buckets: Partial<Record<keyof DependencyIndicators, number[]>> = {};
  const categoryScores: Record<RelianceCategory, number[]> = {
    'Math & Logic': [],
    Writing: [],
    'Reading & Analysis': [],
    'Memory & Study': [],
  };

  for (const q of DEPENDENCY_SELF_REPORT_QUESTIONS) {
    const raw = selfReportAnswers[q.id] ?? 3;
    const pct = toPct1to5(raw);
    const list = buckets[q.indicator] ?? [];
    list.push(pct);
    buckets[q.indicator] = list;

    // For reliance level per category, convert to "reliance severity" (higher = more dependent)
    const reliancePct = q.inverted ? 100 - pct : pct;
    categoryScores[q.category].push(reliancePct);
  }

  const avg = (arr: number[] | undefined, fallback = 50) =>
    arr && arr.length > 0 ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : fallback;

  // Performance comparison scoring
  const indTasks = DEPENDENCY_COMPARISON_TASKS.filter((t) => t.condition === 'independent');
  const astTasks = DEPENDENCY_COMPARISON_TASKS.filter((t) => t.condition === 'assisted');
  const indCorrect = indTasks.filter((t) => comparisonAnswers[t.id] === t.correctIndex).length;
  const astCorrect = astTasks.filter((t) => comparisonAnswers[t.id] === t.correctIndex).length;
  const independentScore = Math.round((indCorrect / Math.max(1, indTasks.length)) * 100);
  const assistedScore = Math.round((astCorrect / Math.max(1, astTasks.length)) * 100);

  // Gap = how much better assisted performed vs independent (clamped 0..100)
  const assistedPerformanceGap = Math.max(
    0,
    Math.min(100, assistedScore - independentScore + (assistedHintsUsed > 0 ? 15 : 0))
  );

  // Blend in observed app sessions when available (transparently never treating missing as zero usage)
  let observedPremature = avg(buckets.prematureAiReliance, 50);
  if (sessions.length > 0) {
    const earlyAskRate =
      (sessions.filter((s) => !s.completedSolo && s.wordsBeforeFirstHint < 25).length / sessions.length) * 100;
    observedPremature = Math.round(observedPremature * 0.65 + earlyAskRate * 0.35);
  }

  const indicators: DependencyIndicators = {
    prematureAiReliance: observedPremature,
    answerReplacement: avg(buckets.answerReplacement, 50),
    independentPerformance: independentScore,
    assistedPerformanceGap,
    verificationHabits: avg(buckets.verificationHabits, 50),
    independentConfidence: avg(buckets.independentConfidence, 50),
    knowledgeTransfer: avg(buckets.knowledgeTransfer, 50),
    independentTaskInitiation: avg(buckets.independentTaskInitiation, 50),
  };

  // Weighted educational reliance composite (higher = heavier reliance)
  const relianceComposite = Math.round(
    indicators.prematureAiReliance * 0.2 +
      indicators.answerReplacement * 0.18 +
      (100 - indicators.independentPerformance) * 0.16 +
      indicators.assistedPerformanceGap * 0.12 +
      (100 - indicators.verificationHabits) * 0.1 +
      (100 - indicators.independentConfidence) * 0.08 +
      (100 - indicators.knowledgeTransfer) * 0.08 +
      (100 - indicators.independentTaskInitiation) * 0.08
  );

  const levelFromScore = (score: number): DependencyLevelNumber => {
    if (score >= 70) return 4;
    if (score >= 50) return 3;
    if (score >= 28) return 2;
    return 1;
  };

  const estimatedLevel = levelFromScore(relianceComposite);

  // Adjust category reliance with comparison gap for Math/Reading
  const categoryReliance = {} as Record<RelianceCategory, DependencyLevelNumber>;
  for (const cat of RELIANCE_CATEGORIES) {
    let base = avg(categoryScores[cat], 50);
    if (cat === 'Math & Logic' || cat === 'Reading & Analysis') {
      base = Math.round(base * 0.7 + assistedPerformanceGap * 0.3);
    }
    categoryReliance[cat] = levelFromScore(base);
  }

  // SEPARATE Content Difficulty vs Independence Difficulty!
  // Academic/content difficulty comes from independent performance — never dumbed down by AI reliance.
  const startingContentDifficulty: ExerciseDifficulty =
    independentScore >= 85 ? 'Stretch' : independentScore >= 50 ? 'Intermediate' : 'Foundational';

  // Independence stage starts lower for higher reliance (Level 4 -> Stage 1, Level 1 -> Stage 4)
  const startingIndependenceStage: IndependenceStage =
    estimatedLevel === 4 ? 1 : estimatedLevel === 3 ? 2 : estimatedLevel === 2 ? 3 : 4;

  const recommendedGoals: string[] = [];
  if (indicators.prematureAiReliance >= 50) {
    recommendedGoals.push('Draft at least 25 words of your own reasoning before unlocking a single AI hint.');
  }
  if (indicators.answerReplacement >= 50) {
    recommendedGoals.push('Complete one outline and thesis completely solo before asking AI for critique.');
  }
  if (indicators.verificationHabits < 65) {
    recommendedGoals.push('Complete two Verify AI flaw-spotting labs to sharpen fact-checking habits.');
  }
  if (indicators.knowledgeTransfer < 65) {
    recommendedGoals.push('Use the recall prompt at the end of every session to summarize without peeking.');
  }
  if (recommendedGoals.length === 0) {
    recommendedGoals.push('Maintain your strong solo momentum on Stretch problems and unfamiliar scenarios.');
  }

  return {
    id: `dep-att-${Date.now()}`,
    completedAt: new Date().toISOString(),
    selfReportAnswers,
    independentScore,
    assistedScore,
    assistedHintsUsed,
    indicators,
    estimatedLevel,
    levelLabel: DEPENDENCY_LEVEL_LABELS[estimatedLevel],
    categoryReliance,
    startingContentDifficulty,
    startingIndependenceStage,
    recommendedGoals,
    dataSources: {
      selfReport: true,
      performanceComparison: true,
      observedAppSessions: sessions.length,
      shieldMonitoringActive: shield.events.length > 0 || shield.focusSessionsCompleted > 0,
    },
  };
}

/**
 * Computes the Independent Learning Index (ILI) using exact weights from §13.1:
 * Critical Thinking (25%) + Problem-Solving (25%) + Creativity (20%)
 * + Memory & Retention (15%) + Independent Learning (15%)
 */
export function computeILI(
  sessions: SessionRecord[],
  latestCognitive?: CognitiveAssessmentRecord
): ILIScoreBreakdown {
  const domainSolo = (domain: ThinkingDomain): number | null => {
    const items = sessions.filter((s) => s.domain === domain);
    if (items.length === 0) return null;
    const soloPct = (items.filter((s) => s.completedSolo).length / items.length) * 100;
    const avgConf = (items.reduce((a, s) => a + s.confidenceAfter, 0) / items.length / 5) * 100;
    return Math.round(soloPct * 0.7 + avgConf * 0.3);
  };

  const blend = (cogSkill: CognitiveSkill, practiceDomain: ThinkingDomain | null): number => {
    const cogVal = latestCognitive ? latestCognitive.skillScores[cogSkill] : null;
    const pracVal = practiceDomain ? domainSolo(practiceDomain) : null;
    if (cogVal !== null && pracVal !== null) return Math.round(cogVal * 0.6 + pracVal * 0.4);
    if (cogVal !== null) return cogVal;
    if (pracVal !== null) return pracVal;
    return 0;
  };

  const overallPracticeSolo =
    sessions.length > 0
      ? Math.round((sessions.filter((s) => s.completedSolo).length / sessions.length) * 100)
      : null;

  const criticalThinking = latestCognitive
    ? blend('Critical Thinking', 'Critical Reasoning')
    : domainSolo('Critical Reasoning') ?? 0;
  const problemSolving = latestCognitive
    ? blend('Problem-Solving', 'Problem Solving')
    : domainSolo('Problem Solving') ?? 0;
  const creativity = latestCognitive
    ? blend('Creativity', 'Creative Ideation')
    : domainSolo('Creative Ideation') ?? 0;
  const memory = latestCognitive
    ? blend('Memory & Retention', 'Memory & Recall')
    : domainSolo('Memory & Recall') ?? 0;
  const independentLearning =
    latestCognitive && overallPracticeSolo !== null
      ? Math.round(latestCognitive.skillScores['Independent Learning'] * 0.6 + overallPracticeSolo * 0.4)
      : latestCognitive
      ? latestCognitive.skillScores['Independent Learning']
      : domainSolo('Independent Writing') ?? overallPracticeSolo ?? 0;

  const score = Math.round(
    criticalThinking * 0.25 +
      problemSolving * 0.25 +
      creativity * 0.2 +
      memory * 0.15 +
      independentLearning * 0.15
  );

  let source: ILIScoreBreakdown['source'] = 'none';
  if (latestCognitive && sessions.length > 0) source = 'assessment_and_practice';
  else if (latestCognitive) source = 'assessment_only';
  else if (sessions.length > 0) source = 'practice_only';

  return {
    score,
    criticalThinking,
    problemSolving,
    creativity,
    memory,
    independentLearning,
    source,
  };
}

function mapSkillToDomain(skill: CognitiveSkill): ThinkingDomain {
  switch (skill) {
    case 'Logical Reasoning':
    case 'Critical Thinking':
      return 'Critical Reasoning';
    case 'Problem-Solving':
      return 'Problem Solving';
    case 'Creativity':
      return 'Creative Ideation';
    case 'Memory & Retention':
      return 'Memory & Recall';
    case 'Independent Learning':
      return 'Independent Writing';
  }
}

/**
 * Deterministic Python-style Adaptive Training Engine (§9):
 * Separates Content Difficulty (academic rigor) from Independence Difficulty (how much solo work is required).
 */
export function buildAdaptiveTrainingPlan(params: {
  exercises: Exercise[];
  sessions: SessionRecord[];
  latestCognitive?: CognitiveAssessmentRecord;
  latestDependency?: DependencyAssessmentRecord;
}): AdaptiveTrainingPlan {
  const { exercises, sessions, latestCognitive, latestDependency } = params;

  // 1. Determine Content Difficulty independently from AI dependency
  let contentDifficulty: ExerciseDifficulty = 'Foundational';
  let contentReason = 'Starting with foundational prompts until your baseline assessment is complete.';
  if (latestCognitive) {
    if (latestCognitive.overallScore >= 80) {
      contentDifficulty = 'Stretch';
      contentReason = `Baseline cognitive score (${latestCognitive.overallScore}%) supports challenging Stretch problems regardless of AI reliance.`;
    } else if (latestCognitive.overallScore >= 55) {
      contentDifficulty = 'Intermediate';
      contentReason = `Baseline cognitive score (${latestCognitive.overallScore}%) matches Intermediate academic rigor.`;
    } else {
      contentDifficulty = 'Foundational';
      contentReason = `Baseline cognitive score (${latestCognitive.overallScore}%) recommends Foundational mastery first.`;
    }
  } else if (sessions.length >= 4) {
    const avgConf = sessions.reduce((a, s) => a + s.confidenceAfter, 0) / sessions.length;
    contentDifficulty = avgConf >= 4.2 ? 'Stretch' : avgConf >= 3.3 ? 'Intermediate' : 'Foundational';
    contentReason = `Inferred from your recent post-session confidence (${avgConf.toFixed(1)}/5). Take the Cognitive Assessment for a calibrated baseline.`;
  }

  // 2. Determine Independence Stage from AI Dependency Level + demonstrated solo performance
  let independenceStage: IndependenceStage = 2;
  let independenceReason = 'Defaulting to Stage 2 until you complete the AI Dependency Assessment.';
  if (latestDependency) {
    independenceStage = latestDependency.startingIndependenceStage;
    independenceReason = `Calibrated to Level ${latestDependency.estimatedLevel} (${latestDependency.levelLabel}) from your AI Dependency Assessment.`;
    // Progressive advancement based on demonstrated solo performance!
    const recent = [...sessions]
      .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime())
      .slice(0, 4);
    const recentSoloRate =
      recent.length >= 3 ? recent.filter((s) => s.completedSolo).length / recent.length : 0;
    if (recent.length >= 3 && recentSoloRate >= 0.75 && independenceStage < 4) {
      independenceStage = (independenceStage + 1) as IndependenceStage;
      independenceReason = `Upgraded to Stage ${independenceStage} because you completed ${Math.round(
        recentSoloRate * 100
      )}% of your recent sessions fully solo!`;
    }
  } else if (sessions.length >= 3) {
    const soloRate = sessions.filter((s) => s.completedSolo).length / sessions.length;
    independenceStage = soloRate >= 0.8 ? 4 : soloRate >= 0.6 ? 3 : soloRate >= 0.35 ? 2 : 1;
    independenceReason = `Based on your ${Math.round(soloRate * 100)}% observed solo completion rate across ${sessions.length} sessions.`;
  }

  const stageInfo = INDEPENDENCE_STAGE_INFO[independenceStage];

  // 3. Identify Priority Skills & Domains
  const prioritySkills: CognitiveSkill[] = latestCognitive
    ? latestCognitive.weaknesses
    : ['Critical Thinking', 'Problem-Solving'];
  const priorityDomains = Array.from(new Set(prioritySkills.map(mapSkillToDomain)));

  // 4. Rank Exercises matching priority domains + content difficulty
  const completedIds = new Set(sessions.map((s) => s.exerciseId));
  const recommendedExercises = [...exercises]
    .sort((a, b) => {
      const score = (ex: Exercise) => {
        let pts = 0;
        if (priorityDomains.includes(ex.domain)) pts += 4;
        if (ex.difficulty === contentDifficulty) pts += 3;
        if (!completedIds.has(ex.id)) pts += 2;
        if (ex.isPersonalized) pts += 2;
        return pts;
      };
      return score(b) - score(a);
    })
    .slice(0, 3);

  const goals = latestDependency?.recommendedGoals ?? [
    `Write at least ${stageInfo.soloWordTarget} words solo before unlocking hints.`,
    `Complete one exercise in ${priorityDomains[0] ?? THINKING_DOMAINS[0]} with zero hints.`,
    'Take the AI Dependency Assessment to personalize your starting independence stage.',
  ];

  return {
    contentDifficulty,
    contentReason,
    independenceStage,
    independenceLabel: stageInfo.label,
    independenceReason,
    targetSoloWords: stageInfo.soloWordTarget,
    maxHintsAllowed: stageInfo.maxHints,
    prioritySkills,
    priorityDomains,
    goals,
    recommendedExercises,
  };
}
