import { useState } from 'react';
import { ArrowRight, CheckCircle2, HelpCircle, RotateCcw, SearchCheck, ShieldAlert, XCircle } from 'lucide-react';
import type { EvaluatorLab, EvaluatorRecord, HabitQuizRecord, HabitScenario } from '../types';
import { computeHabitAccuracy } from '../utils/analytics';
import { VerifyView } from './VerifyView';

interface HabitsViewProps {
  scenarios: HabitScenario[];
  records: HabitQuizRecord[];
  onRecordAnswer: (record: HabitQuizRecord) => void;
  onResetHabits: () => void;
  labs?: EvaluatorLab[];
  evaluatorRecords?: EvaluatorRecord[];
  shieldActive?: boolean;
  onBlockedAttempt?: (name: string) => void;
  onAddLab?: (lab: EvaluatorLab) => void;
  onSaveEvaluatorRecord?: (record: EvaluatorRecord) => void;
}

const CHOICE_META: Array<{
  value: HabitScenario['appropriate'];
  label: string;
  helper: string;
}> = [
  { value: 'avoid', label: 'Think Solo', helper: 'Skip AI first' },
  { value: 'guided', label: 'Use Guided', helper: 'Hint or critique' },
  { value: 'appropriate', label: 'Good Fit', helper: 'Helpful AI role' },
];

const USAGE_CLASSIFICATIONS = [
  {
    name: 'Replacement',
    tone: 'border-rose-200 bg-rose-50/50 dark:border-rose-900/70 dark:bg-rose-950/25',
    text: 'text-rose-800 dark:text-rose-300',
    desc: 'AI finishes the work instead of you thinking it through. Move away from this.',
  },
  {
    name: 'Dependency',
    tone: 'border-amber-200 bg-amber-50/50 dark:border-amber-900/70 dark:bg-amber-950/25',
    text: 'text-amber-800 dark:text-amber-300',
    desc: 'Asking AI before trying yourself or struggling to start tasks without it.',
  },
  {
    name: 'Assistance',
    tone: 'border-sky-200 bg-sky-50/50 dark:border-sky-900/70 dark:bg-sky-950/25',
    text: 'text-sky-800 dark:text-sky-300',
    desc: 'Using hints, explanations, or feedback after making your own real attempt.',
  },
  {
    name: 'Enhancement',
    tone: 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/70 dark:bg-emerald-950/25',
    text: 'text-emerald-800 dark:text-emerald-300',
    desc: 'Having AI challenge your reasoning, test recall, or stretch finished ideas.',
  },
];

function labelForChoice(choice: HabitScenario['appropriate']): string {
  if (choice === 'avoid') return 'Think Solo';
  if (choice === 'guided') return 'Use Guided';
  return 'Good Fit';
}

export function HabitsView({
  scenarios,
  records,
  onRecordAnswer,
  onResetHabits,
  labs,
  evaluatorRecords,
  shieldActive = false,
  onBlockedAttempt,
  onAddLab,
  onSaveEvaluatorRecord,
}: HabitsViewProps) {
  const [section, setSection] = useState<'habits' | 'verify'>('habits');
  const answeredIds = new Set(records.map((r) => r.scenarioId));
  const initialIndex = scenarios.findIndex((s) => !answeredIds.has(s.id));
  const [currentIndex, setCurrentIndex] = useState(initialIndex >= 0 ? initialIndex : 0);
  const [selectedChoice, setSelectedChoice] = useState<HabitScenario['appropriate'] | null>(null);

  const accuracy = computeHabitAccuracy(records);
  const current = scenarios[currentIndex] ?? scenarios[0];
  const existingRecord = records.find((r) => r.scenarioId === current.id);
  const activeChoice = selectedChoice ?? existingRecord?.chosen ?? null;
  const isAnswered = Boolean(activeChoice);
  const isCorrect = activeChoice === current.appropriate;

  const handleSelect = (choice: HabitScenario['appropriate']) => {
    setSelectedChoice(choice);
    if (!existingRecord) {
      onRecordAnswer({
        scenarioId: current.id,
        chosen: choice,
        isCorrect: choice === current.appropriate,
        answeredAt: new Date().toISOString(),
      });
    }
  };

  const handleNext = () => {
    setSelectedChoice(null);
    setCurrentIndex((i) => (i + 1) % scenarios.length);
  };

  const hasVerify = Boolean(labs && evaluatorRecords && onBlockedAttempt && onAddLab && onSaveEvaluatorRecord);

  if (section === 'verify' && hasVerify && labs && evaluatorRecords && onBlockedAttempt && onAddLab && onSaveEvaluatorRecord) {
    return (
      <div className="space-y-5">
        <div className="flex gap-2 rounded-xl border border-slate-200 bg-white p-1.5 sm:inline-flex dark:border-slate-800 dark:bg-[#141C24]">
          <button
            type="button"
            onClick={() => setSection('habits')}
            className="min-h-[38px] flex-1 rounded-lg px-4 text-xs font-semibold text-slate-600 hover:bg-slate-100 sm:flex-none dark:text-slate-300 dark:hover:bg-slate-800"
          >
            AI Habits &amp; Quiz
          </button>
          <button
            type="button"
            onClick={() => setSection('verify')}
            className="flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-4 text-xs font-semibold text-white sm:flex-none"
          >
            <SearchCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Verify AI Claims</span>
          </button>
        </div>
        <VerifyView
          labs={labs}
          records={evaluatorRecords}
          shieldActive={shieldActive}
          onBlockedAttempt={onBlockedAttempt}
          onAddLab={onAddLab}
          onSaveRecord={onSaveEvaluatorRecord}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-24">
      {hasVerify && (
        <div className="flex gap-2 rounded-xl border border-slate-200 bg-white p-1.5 sm:inline-flex dark:border-slate-800 dark:bg-[#141C24]">
          <button
            type="button"
            onClick={() => setSection('habits')}
            className="min-h-[38px] flex-1 rounded-lg bg-teal-700 px-4 text-xs font-semibold text-white sm:flex-none"
          >
            AI Habits &amp; Quiz
          </button>
          <button
            type="button"
            onClick={() => setSection('verify')}
            className="flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg px-4 text-xs font-semibold text-slate-600 hover:bg-slate-100 sm:flex-none dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <SearchCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Verify AI Claims</span>
          </button>
        </div>
      )}

      <header>
        <p className="text-xs font-medium text-teal-700 dark:text-teal-400">Healthy AI Habits</p>
        <h1 className="mt-1 font-display text-3xl font-semibold text-slate-900 dark:text-white text-balance">
          Know when AI helps—and when it weakens thinking
        </h1>
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
          Goal: shift interactions away from <strong>Replacement</strong> and <strong>Dependency</strong> toward{' '}
          <strong>Assistance</strong> and <strong>Enhancement</strong>.
        </p>
      </header>

      {/* 4-Way AI Usage Classification */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {USAGE_CLASSIFICATIONS.map((item) => (
          <div key={item.name} className={`rounded-2xl border p-4 ${item.tone}`}>
            <p className={`text-sm font-semibold ${item.text}`}>{item.name}</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">{item.desc}</p>
          </div>
        ))}
      </section>

      {/* 3-Column Decision Framework */}
      <section className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#141C24]">
          <div className="flex items-center gap-2 text-sm font-semibold text-rose-800 dark:text-rose-400">
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            <span>Think Solo First</span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            First drafts, outlining, initial hypotheses, active recall quizzing, and reading error messages before
            copy-pasting.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#141C24]">
          <div className="flex items-center gap-2 text-sm font-semibold text-amber-800 dark:text-amber-400">
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
            <span>Use as a Coach</span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Asking for one guiding hint after a real attempt, finding where logic slipped, or stretching your own list
            of ideas.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#141C24]">
          <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>Great Fit for AI</span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Unpacking dense jargon with analogies, raising counterarguments to your completed draft, and generating
            practice quizzes.
          </p>
        </div>
      </section>

      {/* Interactive Scenario Trainer */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#141C24]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
              Scenario Judgment Check
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Scenario <span className="font-mono">{currentIndex + 1}/{scenarios.length}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              {current.subject}
              {records.length > 0 && (
                <>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span className="font-mono font-medium text-slate-700 dark:text-slate-200">
                    {accuracy}% accurate ({records.length} answered)
                  </span>
                </>
              )}
            </p>
          </div>
          {records.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onResetHabits();
                setSelectedChoice(null);
                setCurrentIndex(0);
              }}
              className="flex min-h-[40px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Restart</span>
            </button>
          )}
        </div>

        <p className="mt-5 text-base leading-relaxed text-slate-900 dark:text-slate-100">{current.situation}</p>

        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {CHOICE_META.map((opt) => {
            const picked = activeChoice === opt.value;
            const correctTarget = opt.value === current.appropriate;
            let stateClasses =
              'border-slate-200 bg-white text-slate-900 hover:border-teal-700 hover:bg-teal-50/40 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-100 dark:hover:border-teal-500';
            if (isAnswered) {
              if (correctTarget) {
                stateClasses =
                  'border-emerald-600 bg-emerald-50 text-emerald-950 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-100';
              } else if (picked && !correctTarget) {
                stateClasses =
                  'border-rose-500 bg-rose-50 text-rose-950 dark:border-rose-500 dark:bg-rose-950/60 dark:text-rose-100';
              } else {
                stateClasses =
                  'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-900/20 dark:text-slate-400';
              }
            }

            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => handleSelect(opt.value)}
                className={`flex min-h-[60px] flex-col items-start justify-center rounded-xl border px-4 py-3 text-left transition-colors ${stateClasses}`}
              >
                <span className="text-sm font-semibold">{opt.label}</span>
                <span className="text-xs opacity-80">{opt.helper}</span>
              </button>
            );
          })}
        </div>

        {isAnswered && (
          <div className="mt-5 space-y-3 rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-900/70">
            <div className="flex items-center gap-2 font-semibold">
              {isCorrect ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                  <span className="text-emerald-800 dark:text-emerald-300">
                    Spot on — {labelForChoice(current.appropriate)}
                  </span>
                </>
              ) : (
                <>
                  <XCircle className="h-4 w-4 text-rose-700 dark:text-rose-400" aria-hidden="true" />
                  <span className="text-rose-800 dark:text-rose-300">
                    Better habit: {labelForChoice(current.appropriate)}
                  </span>
                </>
              )}
            </div>
            <p className="leading-relaxed text-slate-800 dark:text-slate-200">
              <strong>Try this instead:</strong> {current.recommendedApproach}
            </p>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">{current.whyItMatters}</p>
            <div className="pt-2">
              <button
                type="button"
                onClick={handleNext}
                className="flex min-h-[44px] items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
              >
                <span>Next Scenario</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Scenario Switcher List */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Jump to any scenario</h3>
        <div className="flex flex-wrap gap-2">
          {scenarios.map((sc, idx) => {
            const rec = records.find((r) => r.scenarioId === sc.id);
            const active = idx === currentIndex;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => {
                  setSelectedChoice(null);
                  setCurrentIndex(idx);
                }}
                className={`min-h-[40px] rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'border-teal-700 bg-teal-700 text-white'
                    : rec
                    ? rec.isCorrect
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                      : 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#141C24] dark:text-slate-300'
                }`}
              >
                <span className="font-mono">{idx + 1}</span> · {sc.subject}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
