export type ThinkingDomain =
  | 'Critical Reasoning'
  | 'Problem Solving'
  | 'Creative Ideation'
  | 'Memory & Recall'
  | 'Independent Writing';

export const THINKING_DOMAINS: ThinkingDomain[] = [
  'Critical Reasoning',
  'Problem Solving',
  'Creative Ideation',
  'Memory & Recall',
  'Independent Writing',
];

export type MentorMode = 'hint' | 'explain' | 'critique' | 'logic_check';

export type ExerciseDifficulty = 'Foundational' | 'Intermediate' | 'Stretch';

export type RecoveryReason = 'stuck' | 'rushed' | 'curious' | 'habit';

export interface RecoveryEvent {
  id: string;
  timestamp: string; // ISO
  source: 'pass' | 'self_report';
  siteOrTask: string;
  activity: string;
  triedFirst: string;
  reason: RecoveryReason;
  freezeUsed: boolean;
}

export interface Exercise {
  id: string;
  title: string;
  domain: ThinkingDomain;
  prompt: string;
  thinkingGoal: string;
  soloTargetWords: number;
  estimatedMinutes: number;
  recallPrompt: string;
  difficulty: ExerciseDifficulty;
  isPersonalized?: boolean;
  twoMinuteRedo?: boolean;
}

export interface MentorMessage {
  id: string;
  mode: MentorMode;
  guidance: string;
  guidingQuestion: string;
  conceptFocus: string;
  habitNote: string;
  timestamp: string;
  offlineCoach?: boolean;
  notice?: string;
}

export interface AttemptFeedback {
  reasoningScore: number;
  strengths: string[];
  blindSpots: string[];
  retentionQuestion: string;
  encouragement: string;
  offlineCoach?: boolean;
  notice?: string;
}

export interface SessionRecord {
  id: string;
  exerciseId: string;
  exerciseTitle: string;
  domain: ThinkingDomain;
  completedAt: string; // ISO
  durationSeconds: number;
  draftText: string;
  wordCount: number;
  wordsBeforeFirstHint: number;
  hintsUsed: number;
  modesUsed: MentorMode[];
  completedSolo: boolean;
  confidenceBefore: number; // 1-5
  confidenceAfter: number; // 1-5
  recallNote: string;
  feedback?: AttemptFeedback;
}

export interface HabitScenario {
  id: string;
  situation: string;
  subject: string;
  appropriate: 'avoid' | 'guided' | 'appropriate';
  recommendedApproach: string;
  whyItMatters: string;
}

export interface EvaluatorLab {
  id: string;
  title: string;
  topic: string;
  questionAsked: string;
  aiResponseSentences: string[];
  flawedIndices: number[];
  flawExplanations: Array<{
    index: number;
    issueType: string;
    explanation: string;
  }>;
  lessonSummary: string;
  isGenerated?: boolean;
}

export interface EvaluatorRecord {
  id: string;
  labId: string;
  labTitle: string;
  completedAt: string;
  selectedIndices: number[];
  correctCaught: number;
  totalFlaws: number;
  falsePositives: number;
  studentNote: string;
}

export interface HabitQuizRecord {
  scenarioId: string;
  chosen: 'avoid' | 'guided' | 'appropriate';
  isCorrect: boolean;
  answeredAt: string;
}

export interface BlockedAIApp {
  id: string;
  name: string;
  domain: string;
  category: 'Chatbot' | 'Search AI' | 'Writing AI' | 'Code AI' | 'Custom';
  blocked: boolean;
  dailyLimitMinutes: number; // 0 = strictly blocked immediately
  usedMinutesToday: number;
  blockedAttemptsToday: number;
}

export interface ShieldEvent {
  id: string;
  targetName: string;
  reason: 'Focus Shield Active' | 'Always Blocked' | 'Daily Limit Reached';
  timestamp: string;
}

export interface UnlockReflection {
  id: string;
  reason: string;
  timestamp: string;
}

export interface ShieldState {
  dailyAiCapMinutes: number;
  strictFocusActive: boolean;
  focusEndsAt: string | null;
  focusDurationMinutes: number;
  protectedMinutesTotal: number;
  focusSessionsCompleted: number;
  apps: BlockedAIApp[];
  events: ShieldEvent[];
  unlockReasons?: UnlockReflection[];
  lastResetDate: string; // YYYY-MM-DD
}

export interface AutonomyLevelInfo {
  level: number;
  label: string;
  description: string;
  soloWordTarget: number;
  maxRecommendedHints: number;
  nextCriteria: string | null;
  progressPct: number;
}

export type EducationLevel = 'Middle School' | 'High School' | 'College' | 'Self-Learner';

export type CognitiveSkill =
  | 'Logical Reasoning'
  | 'Critical Thinking'
  | 'Creativity'
  | 'Memory & Retention'
  | 'Problem-Solving'
  | 'Independent Learning';

export const COGNITIVE_SKILLS: CognitiveSkill[] = [
  'Logical Reasoning',
  'Critical Thinking',
  'Creativity',
  'Memory & Retention',
  'Problem-Solving',
  'Independent Learning',
];

export type RelianceCategory = 'Math & Logic' | 'Writing' | 'Reading & Analysis' | 'Memory & Study';

export const RELIANCE_CATEGORIES: RelianceCategory[] = [
  'Math & Logic',
  'Writing',
  'Reading & Analysis',
  'Memory & Study',
];

export type AIUsageClassification = 'Replacement' | 'Dependency' | 'Assistance' | 'Enhancement';

export type DependencyLevelNumber = 1 | 2 | 3 | 4;

export type IndependenceStage = 1 | 2 | 3 | 4;

export interface StudentProfile {
  educationLevel: EducationLevel;
  preferredSubjects: string[];
  learningGoal: string;
  monitoringEnabled: boolean;
  consentUpdatedAt: string | null;
}

export interface CognitiveQuestion {
  id: string;
  skill: CognitiveSkill;
  difficulty: ExerciseDifficulty;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface CognitiveAssessmentRecord {
  id: string;
  completedAt: string;
  version: string;
  skillScores: Record<CognitiveSkill, number>; // 0-100
  overallScore: number; // 0-100
  strengths: CognitiveSkill[];
  weaknesses: CognitiveSkill[];
  durationSeconds: number;
  answers: Record<string, number>;
}

export interface DependencySelfReportQuestion {
  id: string;
  prompt: string;
  indicator: keyof DependencyIndicators;
  category: RelianceCategory;
  inverted?: boolean; // true when higher answer means LOWER dependency
  labels: [string, string, string, string, string];
}

export interface DependencyComparisonTask {
  id: string;
  condition: 'independent' | 'assisted';
  category: RelianceCategory;
  title: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  hintText: string;
  explanation: string;
}

export interface DependencyIndicators {
  prematureAiReliance: number; // 0-100 (higher = stronger reliance)
  answerReplacement: number; // 0-100 (higher = stronger reliance)
  independentPerformance: number; // 0-100 (higher = stronger ability)
  assistedPerformanceGap: number; // 0-100 (higher = bigger reliance gap)
  verificationHabits: number; // 0-100 (higher = healthier habit)
  independentConfidence: number; // 0-100 (higher = stronger confidence)
  knowledgeTransfer: number; // 0-100 (higher = stronger transfer)
  independentTaskInitiation: number; // 0-100 (higher = stronger initiation)
}

export interface DependencyAssessmentRecord {
  id: string;
  completedAt: string;
  selfReportAnswers: Record<string, number>; // 1-5
  independentScore: number; // 0-100
  assistedScore: number; // 0-100
  assistedHintsUsed: number;
  indicators: DependencyIndicators;
  estimatedLevel: DependencyLevelNumber; // 1 Low .. 4 High
  levelLabel: string;
  categoryReliance: Record<RelianceCategory, DependencyLevelNumber>;
  startingContentDifficulty: ExerciseDifficulty;
  startingIndependenceStage: IndependenceStage;
  recommendedGoals: string[];
  dataSources: {
    selfReport: boolean;
    performanceComparison: boolean;
    observedAppSessions: number;
    shieldMonitoringActive: boolean;
  };
}

export interface ILIScoreBreakdown {
  score: number; // 0-100
  criticalThinking: number; // weight 25%
  problemSolving: number; // weight 25%
  creativity: number; // weight 20%
  memory: number; // weight 15%
  independentLearning: number; // weight 15%
  source: 'assessment_and_practice' | 'practice_only' | 'assessment_only' | 'none';
}

export interface AdaptiveTrainingPlan {
  contentDifficulty: ExerciseDifficulty;
  contentReason: string;
  independenceStage: IndependenceStage;
  independenceLabel: string;
  independenceReason: string;
  targetSoloWords: number;
  maxHintsAllowed: number;
  prioritySkills: CognitiveSkill[];
  priorityDomains: ThinkingDomain[];
  goals: string[];
  recommendedExercises: Exercise[];
}

export interface LocalAccount {
  id: string;
  name: string;
  email: string;
  educationLevel: EducationLevel;
  signedInAt: string;
}

export interface GamificationState {
  xp: number;
  hearts: number; // 0-5 focus shields
  maxHearts: number;
  dailyXpGoal: number;
  xpEarnedToday: number;
  lastXpDate: string; // YYYY-MM-DD
  questsClaimedIds: string[];
  aiBlockedResistedToday: number;
}

export interface AppState {
  sessions: SessionRecord[];
  customExercises: Exercise[];
  customLabs: EvaluatorLab[];
  habitRecords: HabitQuizRecord[];
  evaluatorRecords: EvaluatorRecord[];
  shield: ShieldState;
  profile: StudentProfile;
  cognitiveAssessments: CognitiveAssessmentRecord[];
  dependencyAssessments: DependencyAssessmentRecord[];
  localAccount: LocalAccount | null;
  gamification: GamificationState;
  dailyGoal: number;
  theme: 'light' | 'dark';
  onboardingDismissed: boolean;
  usingSampleData: boolean;
  recoveryEvents?: RecoveryEvent[];
}

