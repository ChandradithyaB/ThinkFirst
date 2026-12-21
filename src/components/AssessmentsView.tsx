import { useState } from 'react';
import {
  ArrowRight,
  Brain,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  HelpCircle,
  Info,
  RotateCcw,
  Scale,
} from 'lucide-react';
import type {
  CognitiveAssessmentRecord,
  DependencyAssessmentRecord,
  EducationLevel,
  SessionRecord,
  ShieldState,
  StudentProfile,
} from '../types';
import { COGNITIVE_SKILLS, RELIANCE_CATEGORIES } from '../types';
import {
  COGNITIVE_ASSESSMENT_V1,
  COGNITIVE_REASSESSMENT_V2,
  DEPENDENCY_COMPARISON_TASKS,
  DEPENDENCY_SELF_REPORT_QUESTIONS,
} from '../data/assessmentBank';
import {
  DEPENDENCY_LEVEL_LABELS,
  INDEPENDENCE_STAGE_INFO,
  scoreCognitiveAssessment,
  scoreDependencyAssessment,
} from '../utils/adaptiveEngine';

interface AssessmentsViewProps {
  profile: StudentProfile;
  cognitiveAssessments: CognitiveAssessmentRecord[];
  dependencyAssessments: DependencyAssessmentRecord[];
  sessions: SessionRecord[];
  shield: ShieldState;
  onSaveProfile: (profile: StudentProfile) => void;
  onSaveCognitive: (record: CognitiveAssessmentRecord) => void;
  onSaveDependency: (record: DependencyAssessmentRecord) => void;
  onGoToPractice: () => void;
  onGoToDashboard: () => void;
}

type AssessmentMode = 'hub' | 'cognitive' | 'dependency';

const EDUCATION_LEVELS: EducationLevel[] = ['Middle School', 'High School', 'College', 'Self-Learner'];

export function AssessmentsView({
  profile,
  cognitiveAssessments,
  dependencyAssessments,
  sessions,
  shield,
  onSaveProfile,
  onSaveCognitive,
  onSaveDependency,
  onGoToPractice,
  onGoToDashboard,
}: AssessmentsViewProps) {
  const [mode, setMode] = useState<AssessmentMode>('hub');

  // Cognitive assessment state
  const useFormB = cognitiveAssessments.length % 2 === 1;
  const activeCogQuestions = useFormB ? COGNITIVE_REASSESSMENT_V2 : COGNITIVE_ASSESSMENT_V1;
  const [cogAnswers, setCogAnswers] = useState<Record<string, number>>({});
  const [cogStartTime, setCogStartTime] = useState<number>(Date.now());
  const [cogResult, setCogResult] = useState<CognitiveAssessmentRecord | null>(null);

  // Dependency assessment state (Part A: Self-report -> Part B: Independent -> Part C: Assisted)
  const [depStep, setDepStep] = useState<'self' | 'independent' | 'assisted' | 'result'>('self');
  const [selfAnswers, setSelfAnswers] = useState<Record<string, number>>({});
  const [cmpAnswers, setCmpAnswers] = useState<Record<string, number>>({});
  const [revealedHints, setRevealedHints] = useState<Record<string, boolean>>({});
  const [depResult, setDepResult] = useState<DependencyAssessmentRecord | null>(null);

  const latestCog = cognitiveAssessments[0];
  const prevCog = cognitiveAssessments[1];
  const latestDep = dependencyAssessments[0];
  const prevDep = dependencyAssessments[1];

  const startCognitive = () => {
    setCogAnswers({});
    setCogResult(null);
    setCogStartTime(Date.now());
    setMode('cognitive');
  };

  const submitCognitive = () => {
    const durationSeconds = Math.max(10, Math.round((Date.now() - cogStartTime) / 1000));
    const rec = scoreCognitiveAssessment(
      cogAnswers,
      activeCogQuestions,
      durationSeconds,
      useFormB ? 'Form B' : 'Form A'
    );
    setCogResult(rec);
    onSaveCognitive(rec);
  };

  const startDependency = () => {
    setSelfAnswers({});
    setCmpAnswers({});
    setRevealedHints({});
    setDepResult(null);
    setDepStep('self');
    setMode('dependency');
  };

  const submitDependency = () => {
    const hintsUsed = Object.values(revealedHints).filter(Boolean).length;
    const rec = scoreDependencyAssessment({
      selfReportAnswers: selfAnswers,
      comparisonAnswers: cmpAnswers,
      assistedHintsUsed: hintsUsed,
      sessions,
      shield,
    });
    setDepResult(rec);
    setDepStep('result');
    onSaveDependency(rec);
  };

  const indTasks = DEPENDENCY_COMPARISON_TASKS.filter((t) => t.condition === 'independent');
  const astTasks = DEPENDENCY_COMPARISON_TASKS.filter((t) => t.condition === 'assisted');

  const cogComplete = activeCogQuestions.every((q) => typeof cogAnswers[q.id] === 'number');
  const selfComplete = DEPENDENCY_SELF_REPORT_QUESTIONS.every((q) => typeof selfAnswers[q.id] === 'number');
  const indComplete = indTasks.every((t) => typeof cmpAnswers[t.id] === 'number');
  const astComplete = astTasks.every((t) => typeof cmpAnswers[t.id] === 'number');

  if (mode === 'cognitive') {
    return (
      <div className="space-y-6 pb-24">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
              Independent Thinking Assessment · {useFormB ? 'Reassessment Form B' : 'Baseline Form A'}
            </p>
            <h1 className="mt-1 font-display text-2xl font-semibold text-slate-900 dark:text-white">
              {cogResult ? 'Your cognitive skill profile' : 'Solve solo—no hints or AI'}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => setMode('hub')}
            className="min-h-[40px] rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Back to Hub
          </button>
        </div>

        {cogResult ? (
          <div className="space-y-5">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#141C24]">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Overall Independent Score</p>
                  <p className="mt-1 font-mono text-4xl font-semibold text-teal-700 dark:text-teal-400">
                    {cogResult.overallScore}%
                  </p>
                </div>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {cogResult.version} · Completed in {Math.round(cogResult.durationSeconds / 60)}m{' '}
                  {cogResult.durationSeconds % 60}s
                </span>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {COGNITIVE_SKILLS.map((skill) => {
                  const val = cogResult.skillScores[skill];
                  return (
                    <div key={skill} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-slate-800 dark:text-slate-200">{skill}</span>
                        <span className="font-mono font-semibold text-slate-900 dark:text-white">{val}%</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className={`h-full rounded-full ${
                            val >= 80 ? 'bg-emerald-600' : val >= 50 ? 'bg-teal-700' : 'bg-amber-600'
                          }`}
                          style={{ width: `${Math.max(4, val)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-5 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 text-sm sm:grid-cols-2 dark:border-slate-800">
                <div>
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">Strengths</p>
                  <p className="mt-1 text-slate-800 dark:text-slate-200">{cogResult.strengths.join(', ')}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">Priority Growth Areas</p>
                  <p className="mt-1 text-slate-800 dark:text-slate-200">{cogResult.weaknesses.join(', ')}</p>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={startDependency}
                  className="flex min-h-[44px] items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
                >
                  <span>Next: AI Dependency Assessment</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onGoToPractice}
                  className="min-h-[44px] rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  View Personalized Plan
                </button>
              </div>
            </section>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-3.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-[#141C24] dark:text-slate-300">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <span>
                Answer all {activeCogQuestions.length} questions without AI. Scoring runs locally in code—no external
                API required.
              </span>
            </div>

            {activeCogQuestions.map((q, idx) => (
              <div
                key={q.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#141C24]"
              >
                <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
                  <span className="font-mono">{idx + 1}/{activeCogQuestions.length}</span> · {q.skill} ·{' '}
                  {q.difficulty}
                </p>
                <p className="mt-1.5 text-sm font-semibold leading-relaxed text-slate-900 dark:text-white">
                  {q.prompt}
                </p>
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {q.options.map((opt, optIdx) => {
                    const selected = cogAnswers[q.id] === optIdx;
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() => setCogAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                        className={`min-h-[44px] rounded-xl border px-3.5 py-2.5 text-left text-xs leading-relaxed transition-colors ${
                          selected
                            ? 'border-teal-700 bg-teal-50 font-semibold text-teal-950 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-100'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-200'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            <button
              type="button"
              disabled={!cogComplete}
              onClick={submitCognitive}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-45"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>
                {cogComplete
                  ? 'Score Independent Thinking Assessment'
                  : `Answer all questions (${Object.keys(cogAnswers).length}/${activeCogQuestions.length})`}
              </span>
            </button>
          </div>
        )}
      </div>
    );
  }

  if (mode === 'dependency') {
    return (
      <div className="space-y-6 pb-24">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
              AI Dependency Assessment · 4-Component Model
            </p>
            <h1 className="mt-1 font-display text-2xl font-semibold text-slate-900 dark:text-white">
              {depStep === 'self' && 'Part 1 of 3 · Self-Reported AI Habits'}
              {depStep === 'independent' && 'Part 2 of 3 · Independent Performance (No AI)'}
              {depStep === 'assisted' && 'Part 3 of 3 · Comparable Guided Comparison'}
              {depStep === 'result' && 'Your Personalized AI Reliance Report'}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => setMode('hub')}
            className="min-h-[40px] rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Back to Hub
          </button>
        </div>

        {depStep === 'self' && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Honest answers calibrate your starting independence stage—not your academic difficulty. Educational
              estimates are never permanent labels.
            </p>
            {DEPENDENCY_SELF_REPORT_QUESTIONS.map((q, idx) => (
              <div
                key={q.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#141C24]"
              >
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  <span className="font-mono">{idx + 1}/{DEPENDENCY_SELF_REPORT_QUESTIONS.length}</span> · {q.category}
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">{q.prompt}</p>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {q.labels.map((label, i) => {
                    const value = i + 1;
                    const active = selfAnswers[q.id] === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setSelfAnswers((prev) => ({ ...prev, [q.id]: value }))}
                        className={`min-h-[44px] rounded-xl border px-2 py-2 text-center text-xs font-medium transition-colors ${
                          active
                            ? 'border-teal-700 bg-teal-700 text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-200'
                        }`}
                      >
                        <span className="block font-mono text-[10px] opacity-80">{value}</span>
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            <button
              type="button"
              disabled={!selfComplete}
              onClick={() => setDepStep('independent')}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-6 py-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-45"
            >
              <span>Continue to Independent Tasks</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {depStep === 'independent' && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Complete these two tasks completely solo (hints are disabled) so we can compare independent vs. guided
              performance.
            </p>
            {indTasks.map((t) => (
              <div
                key={t.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#141C24]"
              >
                <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
                  Independent · {t.category}
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">{t.prompt}</p>
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {t.options.map((opt, optIdx) => {
                    const selected = cmpAnswers[t.id] === optIdx;
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() => setCmpAnswers((prev) => ({ ...prev, [t.id]: optIdx }))}
                        className={`min-h-[44px] rounded-xl border px-3.5 py-2.5 text-left text-xs transition-colors ${
                          selected
                            ? 'border-teal-700 bg-teal-50 font-semibold text-teal-950 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-100'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-200'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            <button
              type="button"
              disabled={!indComplete}
              onClick={() => setDepStep('assisted')}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-6 py-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-45"
            >
              <span>Continue to Guided Comparison</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {depStep === 'assisted' && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Parallel difficulty tasks. An optional guided hint is available—only open it if you want coaching.
            </p>
            {astTasks.map((t) => {
              const hintOpen = Boolean(revealedHints[t.id]);
              return (
                <div
                  key={t.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#141C24]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                      Guided Condition · {t.category}
                    </p>
                    <button
                      type="button"
                      onClick={() => setRevealedHints((prev) => ({ ...prev, [t.id]: true }))}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
                    >
                      <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{hintOpen ? 'Hint Shown' : 'Request Guided Hint'}</span>
                    </button>
                  </div>
                  <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">{t.prompt}</p>
                  {hintOpen && (
                    <p className="mt-2 rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-950 dark:bg-amber-950/40 dark:text-amber-100">
                      <strong>Coach hint:</strong> {t.hintText}
                    </p>
                  )}
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {t.options.map((opt, optIdx) => {
                      const selected = cmpAnswers[t.id] === optIdx;
                      return (
                        <button
                          key={optIdx}
                          type="button"
                          onClick={() => setCmpAnswers((prev) => ({ ...prev, [t.id]: optIdx }))}
                          className={`min-h-[44px] rounded-xl border px-3.5 py-2.5 text-left text-xs transition-colors ${
                            selected
                              ? 'border-teal-700 bg-teal-50 font-semibold text-teal-950 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-100'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-200'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
            <button
              type="button"
              disabled={!astComplete}
              onClick={submitDependency}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-6 py-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-45"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Generate AI Dependency Report</span>
            </button>
          </div>
        )}

        {depStep === 'result' && depResult && (
          <div className="space-y-5">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#141C24]">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Estimated Educational Classification
              </p>
              <h2 className="mt-1 font-display text-3xl font-semibold text-slate-900 dark:text-white">
                Level {depResult.estimatedLevel} · {depResult.levelLabel}
              </h2>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                This is a self-reflection estimate for guiding practice (not a validated scientific measurement or
                clinical diagnosis). It blends self-report, independent vs. guided tasks, and{' '}
                {depResult.dataSources.observedAppSessions} observed practice sessions.
              </p>

              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-4 dark:border-teal-900 dark:bg-teal-950/30">
                  <p className="text-xs font-semibold text-teal-800 dark:text-teal-300">
                    Starting Content Difficulty
                  </p>
                  <p className="mt-1 font-display text-xl font-semibold text-slate-900 dark:text-white">
                    {depResult.startingContentDifficulty}
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    Set by your independent score ({depResult.independentScore}%), never lowered just for AI reliance.
                  </p>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 dark:border-amber-900 dark:bg-amber-950/30">
                  <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                    Starting Independence Difficulty
                  </p>
                  <p className="mt-1 font-display text-xl font-semibold text-slate-900 dark:text-white">
                    {INDEPENDENCE_STAGE_INFO[depResult.startingIndependenceStage].label}
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    {INDEPENDENCE_STAGE_INFO[depResult.startingIndependenceStage].description}
                  </p>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {RELIANCE_CATEGORIES.map((cat) => (
                  <div
                    key={cat}
                    className="rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900/50"
                  >
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{cat}</p>
                    <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">
                      L{depResult.categoryReliance[cat]} · {DEPENDENCY_LEVEL_LABELS[depResult.categoryReliance[cat]].replace(' AI Reliance', '')}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={onGoToPractice}
                  className="flex min-h-[44px] items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
                >
                  <span>Open Adapted Training Plan</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onGoToDashboard}
                  className="min-h-[44px] rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  Full Dependency Report
                </button>
              </div>
            </section>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-24">
      <header>
        <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
          Assessments &amp; Calibration
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold text-slate-900 dark:text-white text-balance">
          Measure independent thinking &amp; AI reliance
        </h1>
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
          Your results feed directly into the adaptive engine—setting academic rigor and independence difficulty
          separately so strong thinkers never get watered-down problems.
        </p>
      </header>

      {/* Two Core Assessments */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#141C24]">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-teal-700 dark:text-teal-400">
              <Brain className="h-4 w-4" aria-hidden="true" />
              <span>1. Independent Thinking Assessment</span>
            </div>
            <h2 className="mt-2 font-display text-xl font-semibold text-slate-900 dark:text-white">
              Baseline &amp; reassessment across 6 skills
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Evaluates Logical Reasoning, Critical Thinking, Creativity, Memory &amp; Retention, Problem-Solving, and
              Independent Learning. Reassessments swap to Form B questions to avoid memorization.
            </p>
            {latestCog && (
              <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-900/60">
                <span className="font-mono font-semibold text-slate-900 dark:text-white">
                  Latest: {latestCog.overallScore}%
                </span>
                {prevCog && (
                  <span className="ml-2 font-mono text-emerald-700 dark:text-emerald-400">
                    ({latestCog.overallScore - prevCog.overallScore >= 0 ? '+' : ''}
                    {latestCog.overallScore - prevCog.overallScore}% vs previous)
                  </span>
                )}
                <p className="mt-1 text-slate-600 dark:text-slate-300">
                  Focus areas: {latestCog.weaknesses.join(', ')}
                </p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={startCognitive}
            className="mt-5 flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
          >
            {latestCog ? <RotateCcw className="h-4 w-4" aria-hidden="true" /> : <ClipboardCheck className="h-4 w-4" aria-hidden="true" />}
            <span>{latestCog ? `Retake (${useFormB ? 'Form B' : 'Form A'})` : 'Start Baseline Assessment'}</span>
          </button>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#141C24]">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-amber-700 dark:text-amber-400">
              <Scale className="h-4 w-4" aria-hidden="true" />
              <span>2. AI Dependency Assessment</span>
            </div>
            <h2 className="mt-2 font-display text-xl font-semibold text-slate-900 dark:text-white">
              Self-report + independent vs. guided tasks
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Scores 8 self-reflection indicators to estimate your reliance level (1 Low to 4 High) across Math,
              Writing, Reading, and Study habits—not a validated diagnosis.
            </p>
            {latestDep && (
              <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-900/60">
                <span className="font-semibold text-slate-900 dark:text-white">
                  Latest: Level {latestDep.estimatedLevel} · {latestDep.levelLabel}
                </span>
                {prevDep && (
                  <span className="ml-2 text-slate-500 dark:text-slate-400">
                    (prev: L{prevDep.estimatedLevel})
                  </span>
                )}
                <p className="mt-1 text-slate-600 dark:text-slate-300">
                  Independent {latestDep.independentScore}% vs. Guided {latestDep.assistedScore}% · Starting{' '}
                  {latestDep.startingContentDifficulty} / Stage {latestDep.startingIndependenceStage}
                </p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={startDependency}
            className="mt-5 flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-amber-700 dark:hover:bg-amber-800"
          >
            {latestDep ? <RotateCcw className="h-4 w-4" aria-hidden="true" /> : <Scale className="h-4 w-4" aria-hidden="true" />}
            <span>{latestDep ? 'Reassess AI Dependency' : 'Start Dependency Check'}</span>
          </button>
        </div>
      </section>

      {/* Student Profile / Education Level */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#141C24]">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
          <GraduationCap className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
          <span>Student Profile &amp; Learning Goal</span>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Education Level</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {EDUCATION_LEVELS.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => onSaveProfile({ ...profile, educationLevel: lvl })}
                  className={`min-h-[40px] rounded-xl border px-3 text-xs font-semibold transition-colors ${
                    profile.educationLevel === lvl
                      ? 'border-teal-700 bg-teal-700 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-200'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="learning-goal-input" className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Personal Independent-Thinking Goal
            </label>
            <input
              id="learning-goal-input"
              type="text"
              value={profile.learningGoal}
              onChange={(e) => onSaveProfile({ ...profile, learningGoal: e.target.value })}
              placeholder="e.g., Outline essays solo before asking for feedback"
              className="mt-2 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-teal-700 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
