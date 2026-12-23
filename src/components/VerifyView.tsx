import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  PlusCircle,
  SearchCheck,
  XCircle,
} from 'lucide-react';
import type { EvaluatorLab, EvaluatorRecord } from '../types';
import { computeEvaluatorAccuracy } from '../utils/analytics';

const VERIFY_IMG = '/src/assets/images/verify_critical_lens_1797614929569.jpg';

interface VerifyViewProps {
  labs: EvaluatorLab[];
  records: EvaluatorRecord[];
  shieldActive: boolean;
  onBlockedAttempt: (targetName: string) => void;
  onAddLab: (lab: EvaluatorLab) => void;
  onSaveRecord: (record: EvaluatorRecord) => void;
}

export function VerifyView({
  labs,
  records,
  shieldActive,
  onBlockedAttempt,
  onAddLab,
  onSaveRecord,
}: VerifyViewProps) {
  const [activeLabId, setActiveLabId] = useState<string>(labs[0]?.id ?? '');
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [studentNote, setStudentNote] = useState<string>('');
  const [submitted, setSubmitted] = useState<boolean>(false);
  const [topicInput, setTopicInput] = useState<string>('');
  const [generating, setGenerating] = useState<boolean>(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState<boolean>(false);

  const activeLab = labs.find((l) => l.id === activeLabId) ?? labs[0];
  const accuracy = computeEvaluatorAccuracy(records);

  const toggleIndex = (idx: number) => {
    if (submitted) return;
    setSelectedIndices((prev) =>
      prev.includes(idx) ? prev.filter((item) => item !== idx) : [...prev, idx].sort((a, b) => a - b)
    );
  };

  const selectLab = (labId: string) => {
    setActiveLabId(labId);
    setSelectedIndices([]);
    setStudentNote('');
    setSubmitted(false);
  };

  const handleSubmit = () => {
    if (!activeLab || selectedIndices.length === 0) return;
    const flawSet = new Set(activeLab.flawedIndices);
    const correctCaught = selectedIndices.filter((idx) => flawSet.has(idx)).length;
    const falsePositives = selectedIndices.filter((idx) => !flawSet.has(idx)).length;

    onSaveRecord({
      id: `eval-${Date.now()}`,
      labId: activeLab.id,
      labTitle: activeLab.title,
      completedAt: new Date().toISOString(),
      selectedIndices,
      correctCaught,
      totalFlaws: activeLab.flawedIndices.length,
      falsePositives,
      studentNote: studentNote.trim(),
    });
    setSubmitted(true);
  };

  const handleGenerateLab = async () => {
    if (shieldActive) {
      onBlockedAttempt('AI Verification Lab Generator');
      return;
    }
    setGenerating(true);
    setGenError(null);
    try {
      const res = await fetch('/api/generate-evaluator-lab', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: topicInput.trim() || 'everyday science, history, or statistics' }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate a fresh verification lab.');
      }
      const nextLab: EvaluatorLab = {
        id: `lab-gen-${Date.now()}`,
        title: data.title,
        topic: data.topic,
        questionAsked: data.questionAsked,
        aiResponseSentences: data.aiResponseSentences,
        flawedIndices: data.flawedIndices,
        flawExplanations: data.flawExplanations,
        lessonSummary: data.lessonSummary,
        isGenerated: true,
      };
      onAddLab(nextLab);
      setActiveLabId(nextLab.id);
      setSelectedIndices([]);
      setStudentNote('');
      setSubmitted(false);
      setTopicInput('');
    } catch (err) {
      setGenError(
        err instanceof Error ? err.message : 'Unable to create a fresh lab right now. Please retry online.'
      );
    } finally {
      setGenerating(false);
    }
  };

  const flawSet = new Set(activeLab.flawedIndices);
  const caughtCount = selectedIndices.filter((i) => flawSet.has(i)).length;

  return (
    <div className="space-y-6 pb-24">
      {/* Header Split */}
      <section className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-8 dark:border-slate-800 dark:bg-[#141C24]">
          <div>
            <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
              AI Evaluator Lab
              {records.length > 0 && (
                <span className="ml-2 text-slate-500 dark:text-slate-400">
                  · <span className="font-mono">{accuracy}%</span> flaws caught ({records.length} checks)
                </span>
              )}
            </p>
            <h1 className="mt-1.5 font-display text-3xl font-semibold text-slate-900 dark:text-white text-balance">
              Evaluate AI answers instead of trusting them blindly
            </h1>
            <p className="mt-2 text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
              Every answer below sounds confident—but hides <strong>2 flawed claims</strong>. Tap the sentences you
              would double-check or challenge.
            </p>
          </div>

          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={topicInput}
              onChange={(e) => setTopicInput(e.target.value)}
              placeholder="Custom topic (e.g., climate, finance, nutrition)..."
              className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-100"
            />
            <button
              type="button"
              disabled={generating}
              onClick={handleGenerateLab}
              className="flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 dark:bg-teal-700 dark:hover:bg-teal-800"
            >
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              <span>{generating ? 'Generating...' : 'New Lab'}</span>
            </button>
          </div>
          {genError && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-rose-50 p-3 text-xs text-rose-800 dark:bg-rose-950/60 dark:text-rose-200">
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{genError}</span>
              </div>
              <button
                type="button"
                disabled={generating}
                onClick={handleGenerateLab}
                className="rounded-lg border border-rose-300 bg-white px-2.5 py-1 font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-700 dark:bg-slate-900 dark:text-rose-200"
              >
                Retry
              </button>
            </div>
          )}
        </div>

        <div className="relative min-h-[160px] overflow-hidden rounded-2xl border border-slate-200 bg-slate-200 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
          {!imgFailed ? (
            <img
              src={VERIFY_IMG}
              alt="Optical magnifying glass beside printed graphs and pencil on cool gray desk"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover lg:h-full"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-200 to-teal-100 p-6 text-center dark:from-slate-800 dark:to-teal-950">
              <SearchCheck className="h-10 w-10 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            </div>
          )}
        </div>
      </section>

      {/* Lab Picker */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {labs.map((lab) => {
          const active = lab.id === activeLab.id;
          return (
            <button
              key={lab.id}
              type="button"
              onClick={() => selectLab(lab.id)}
              className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-teal-700 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:text-slate-900 dark:border-slate-700 dark:bg-[#141C24] dark:text-slate-300'
              }`}
            >
              {lab.topic}: {lab.title}
            </button>
          );
        })}
      </div>

      {/* Active Sentence Verification Stage */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#141C24]">
        <div className="border-b border-slate-100 pb-4 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Student asked · {activeLab.topic}
          </p>
          <h2 className="mt-1 font-display text-xl font-semibold text-slate-900 dark:text-white">
            “{activeLab.questionAsked}”
          </h2>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Selected <span className="font-mono font-semibold text-slate-800 dark:text-slate-100">{selectedIndices.length}</span>{' '}
            claim{selectedIndices.length === 1 ? '' : 's'} to question (target: {activeLab.flawedIndices.length})
          </p>
        </div>

        <div className="mt-4 space-y-2.5">
          {activeLab.aiResponseSentences.map((sentence, idx) => {
            const isSelected = selectedIndices.includes(idx);
            const isFlaw = flawSet.has(idx);
            const explanationObj = activeLab.flawExplanations.find((e) => e.index === idx);

            let cardStyle =
              'border-slate-200 bg-slate-50/70 hover:border-teal-700 dark:border-slate-800 dark:bg-slate-900/40 dark:hover:border-teal-500';
            if (!submitted && isSelected) {
              cardStyle =
                'border-teal-700 bg-teal-50/70 dark:border-teal-500 dark:bg-teal-950/40';
            } else if (submitted) {
              if (isFlaw && isSelected) {
                cardStyle = 'border-emerald-600 bg-emerald-50/70 dark:border-emerald-500 dark:bg-emerald-950/40';
              } else if (isFlaw && !isSelected) {
                cardStyle = 'border-amber-500 bg-amber-50/70 dark:border-amber-500 dark:bg-amber-950/40';
              } else if (!isFlaw && isSelected) {
                cardStyle = 'border-rose-400 bg-rose-50/60 dark:border-rose-500 dark:bg-rose-950/30';
              } else {
                cardStyle = 'border-slate-100 bg-white opacity-80 dark:border-slate-800 dark:bg-transparent';
              }
            }

            return (
              <div key={idx} className={`rounded-xl border transition-colors ${cardStyle}`}>
                <button
                  type="button"
                  onClick={() => toggleIndex(idx)}
                  disabled={submitted}
                  className="flex min-h-[56px] w-full items-start gap-3 p-4 text-left"
                >
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white font-mono text-xs font-semibold text-slate-600 border border-slate-200 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300">
                    {idx + 1}
                  </span>
                  <div className="flex-1 space-y-1.5">
                    <p className="text-[15px] leading-relaxed text-slate-900 dark:text-slate-100">{sentence}</p>
                    {submitted && (
                      <div className="text-xs font-semibold">
                        {isFlaw && isSelected && (
                          <span className="inline-flex items-center gap-1 text-emerald-800 dark:text-emerald-300">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Flaw caught · {explanationObj?.issueType}
                          </span>
                        )}
                        {isFlaw && !isSelected && (
                          <span className="inline-flex items-center gap-1 text-amber-800 dark:text-amber-300">
                            <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            Missed flaw · {explanationObj?.issueType}
                          </span>
                        )}
                        {!isFlaw && isSelected && (
                          <span className="inline-flex items-center gap-1 text-rose-800 dark:text-rose-300">
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            Reasonably accurate claim
                          </span>
                        )}
                      </div>
                    )}
                    {submitted && isFlaw && explanationObj && (
                      <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                        {explanationObj.explanation}
                      </p>
                    )}
                  </div>
                </button>
              </div>
            );
          })}
        </div>

        {!submitted ? (
          <div className="mt-5 space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <label htmlFor="verify-note" className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Why do you question those claims? (optional note before revealing)
            </label>
            <textarea
              id="verify-note"
              rows={2}
              value={studentNote}
              onChange={(e) => setStudentNote(e.target.value)}
              placeholder="Write what sounds suspicious, exaggerated, or mathematically off..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-100"
            />
            <button
              type="button"
              disabled={selectedIndices.length === 0}
              onClick={handleSubmit}
              className="min-h-[48px] w-full rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-50 sm:w-auto"
            >
              Check My Evaluation
            </button>
          </div>
        ) : (
          <div className="mt-5 space-y-3 rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-900/70">
            <p className="font-semibold text-slate-900 dark:text-white">
              You caught <span className="font-mono">{caughtCount}/{activeLab.flawedIndices.length}</span> flawed
              claims.
            </p>
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              <strong>Takeaway:</strong> {activeLab.lessonSummary}
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedIndices([]);
                setStudentNote('');
                setSubmitted(false);
              }}
              className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              Try Again
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
