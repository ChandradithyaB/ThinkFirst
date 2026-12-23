import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  CheckCircle2,
  Compass,
  Heart,
  HelpCircle,
  Lightbulb,
  Lock,
  MessageSquareText,
  RefreshCw,
  Scale,
  ShieldCheck,
  Sparkles,
  Unlock,
  WifiOff,
} from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import type {
  AttemptFeedback,
  AutonomyLevelInfo,
  Exercise,
  MentorMessage,
  MentorMode,
  SessionRecord,
} from '../types';
import { countWords } from '../utils/analytics';
import {
  evaluateAttemptOffline,
  getOfflineMentorHint,
  MIN_SOLO_SUBMIT_WORDS,
} from '../utils/offlineCoach';

interface ExerciseWorkspaceProps {
  exercise: Exercise;
  autonomyLevel: AutonomyLevelInfo;
  hearts: number;
  maxHearts: number;
  shieldActive: boolean;
  onBlockedAttempt: (targetName: string) => void;
  onBack: () => void;
  onOpenDashboard?: () => void;
  onSaveSession: (record: SessionRecord) => void;
}

const MODE_OPTIONS: Array<{
  mode: MentorMode;
  label: string;
  icon: typeof Lightbulb;
}> = [
  { mode: 'hint', label: 'Hint', icon: Lightbulb },
  { mode: 'explain', label: 'Explain idea', icon: HelpCircle },
  { mode: 'critique', label: 'Critique draft', icon: MessageSquareText },
  { mode: 'logic_check', label: 'Check logic', icon: Scale },
];

export function ExerciseWorkspace({
  exercise,
  autonomyLevel,
  hearts,
  maxHearts,
  shieldActive,
  onBlockedAttempt,
  onBack,
  onOpenDashboard,
  onSaveSession,
}: ExerciseWorkspaceProps) {
  const isQuickWin = Boolean(exercise.twoMinuteRedo || exercise.estimatedMinutes <= 1);
  const effectiveSoloTarget = isQuickWin
    ? Math.min(15, exercise.soloTargetWords || 15)
    : Math.max(20, Math.min(40, Math.min(exercise.soloTargetWords, autonomyLevel.soloWordTarget)));

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [confidenceBefore, setConfidenceBefore] = useState<number>(3);
  const [confidenceAfter, setConfidenceAfter] = useState<number>(4);
  const [draft, setDraft] = useState<string>('');
  const [recallNote, setRecallNote] = useState<string>('');
  const [secondsElapsed, setSecondsElapsed] = useState<number>(0);

  const [checkFeedback, setCheckFeedback] = useState<{ kind: 'ok' | 'nudge'; text: string } | null>(null);
  const [mentorMessages, setMentorMessages] = useState<MentorMessage[]>([]);
  const [wordsBeforeFirstHint, setWordsBeforeFirstHint] = useState<number | null>(null);
  const [mentorLoading, setMentorLoading] = useState<boolean>(false);
  const [mentorError, setMentorError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [completedRecord, setCompletedRecord] = useState<SessionRecord | null>(null);

  const isOnline = useOnlineStatus();
  const words = countWords(draft);
  const mentorUnlocked = words >= effectiveSoloTarget;
  const wordsRemaining = Math.max(0, effectiveSoloTarget - words);
  const usedOfflineHint = mentorMessages.some((m) => m.offlineCoach);

  useEffect(() => {
    if (completedRecord) return;
    const id = window.setInterval(() => setSecondsElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [completedRecord]);

  const formatTimer = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const requestGuidance = async (mode: MentorMode) => {
    if (shieldActive) {
      onBlockedAttempt(`In-App Coach (${mode.replace('_', ' ')})`);
      return;
    }
    if (!mentorUnlocked) return;
    setMentorLoading(true);
    setMentorError(null);

    if (wordsBeforeFirstHint === null) {
      setWordsBeforeFirstHint(words);
    }

    try {
      const res = await fetch('/api/mentor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          exerciseTitle: exercise.title,
          exercisePrompt: exercise.prompt,
          domain: exercise.domain,
          studentAttempt: draft,
          mode,
          previousGuidance: mentorMessages.map((m) => m.guidance),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not reach coach.');
      }
      const nextMsg: MentorMessage = {
        id: `m-${Date.now()}`,
        mode,
        guidance: data.guidance,
        guidingQuestion: data.guidingQuestion,
        conceptFocus: data.conceptFocus,
        habitNote: data.habitNote,
        timestamp: new Date().toISOString(),
        offlineCoach: Boolean(data.offlineCoach),
        notice: typeof data.notice === 'string' ? data.notice : undefined,
      };
      setMentorMessages((prev) => [...prev, nextMsg]);
    } catch {
      const fallback = getOfflineMentorHint(
        exercise.domain,
        mode,
        'Offline coach: serving a built-in Socratic hint.'
      );
      setMentorMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}`,
          mode,
          guidance: fallback.guidance,
          guidingQuestion: fallback.guidingQuestion,
          conceptFocus: fallback.conceptFocus,
          habitNote: fallback.habitNote,
          timestamp: new Date().toISOString(),
          offlineCoach: true,
          notice: fallback.notice,
        },
      ]);
      setMentorError(null);
    } finally {
      setMentorLoading(false);
    }
  };

  const handleStep2Check = () => {
    setSubmitError(null);
    if (words < MIN_SOLO_SUBMIT_WORDS) {
      setCheckFeedback({
        kind: 'nudge',
        text: `Write ${MIN_SOLO_SUBMIT_WORDS - words} more word${MIN_SOLO_SUBMIT_WORDS - words === 1 ? '' : 's'} of your own idea first!`,
      });
      return;
    }
    if (words < effectiveSoloTarget) {
      setCheckFeedback({
        kind: 'ok',
        text: `Nice start! Add ${wordsRemaining} more words if you want a Socratic hint, or continue to finish.`,
      });
    } else {
      setCheckFeedback({
        kind: 'ok',
        text: 'Strong solo draft! You unlocked Socratic hints (optional) and can revise next.',
      });
    }
    setStep(3);
  };

  const finishSession = async (withAiFeedback: boolean) => {
    if (withAiFeedback && shieldActive) {
      onBlockedAttempt('In-App Review');
      return;
    }
    if (words < MIN_SOLO_SUBMIT_WORDS) {
      setSubmitError(`Write at least ${MIN_SOLO_SUBMIT_WORDS} words before finishing.`);
      return;
    }
    setSubmitError(null);
    setSubmitting(true);

    let feedback: AttemptFeedback | undefined;
    if (withAiFeedback) {
      try {
        const res = await fetch('/api/evaluate-attempt', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            exerciseTitle: exercise.title,
            exercisePrompt: exercise.prompt,
            domain: exercise.domain,
            studentAttempt: draft,
            hintsUsed: mentorMessages.length,
            confidenceBefore,
            confidenceAfter,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Feedback unavailable.');
        feedback = data as AttemptFeedback;
      } catch {
        feedback = evaluateAttemptOffline({
          studentAttempt: draft,
          hintsUsed: mentorMessages.length,
          confidenceBefore,
          confidenceAfter,
          notice: 'Offline review shown because the live coach is unreachable.',
        });
      }
    }

    const record: SessionRecord = {
      id: `sess-${Date.now()}`,
      exerciseId: exercise.id,
      exerciseTitle: exercise.title,
      domain: exercise.domain,
      completedAt: new Date().toISOString(),
      durationSeconds: secondsElapsed,
      draftText: draft.trim(),
      wordCount: words,
      wordsBeforeFirstHint: wordsBeforeFirstHint ?? words,
      hintsUsed: mentorMessages.length,
      modesUsed: mentorMessages.map((m) => m.mode),
      completedSolo: mentorMessages.length === 0,
      confidenceBefore,
      confidenceAfter,
      recallNote: recallNote.trim(),
      feedback,
    };

    onSaveSession(record);
    setCompletedRecord(record);
    setSubmitting(false);
  };

  if (completedRecord) {
    const gain = completedRecord.confidenceAfter - completedRecord.confidenceBefore;
    return (
      <div className="mx-auto max-w-xl space-y-5 pb-28">
        <div className="animate-celebrate rounded-3xl border-2 border-teal-200 bg-white p-6 sm:p-8 dark:border-teal-900 dark:bg-[#16222F]">
          <div className="flex items-center gap-2 text-sm font-extrabold text-teal-700 dark:text-teal-400">
            {isQuickWin ? (
              <Sparkles className="h-5 w-5 text-amber-500" aria-hidden="true" />
            ) : (
              <Award className="h-5 w-5" aria-hidden="true" />
            )}
            <span>
              {isQuickWin
                ? 'Quick win complete!'
                : completedRecord.completedSolo
                ? 'Lesson complete — solo!'
                : 'Lesson complete!'}
            </span>
          </div>
          <h1 className="mt-2 font-display text-2xl font-black text-slate-900 dark:text-white text-balance">
            {isQuickWin
              ? 'Quick win! Starting solo is the hardest step.'
              : 'Nice work thinking it through first.'}
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {exercise.title} · {formatTimer(completedRecord.durationSeconds)} · {completedRecord.wordCount} words · Added to your streak &amp; XP
          </p>

          <div className="mt-5 grid grid-cols-3 gap-3 rounded-2xl bg-slate-50 p-4 dark:bg-slate-900/70">
            <div>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Confidence</p>
              <p className="mt-0.5 font-mono text-lg font-black text-slate-900 dark:text-white">
                {completedRecord.confidenceBefore} → {completedRecord.confidenceAfter}
                {gain > 0 ? <span className="ml-1 text-xs text-teal-700 dark:text-teal-400">+{gain}</span> : null}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Hints</p>
              <p className="mt-0.5 font-mono text-lg font-black text-slate-900 dark:text-white">
                {completedRecord.hintsUsed}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Solo words</p>
              <p className="mt-0.5 font-mono text-lg font-black text-slate-900 dark:text-white">
                {completedRecord.wordsBeforeFirstHint}w
              </p>
            </div>
          </div>

          {completedRecord.feedback && (
            <div className="mt-5 space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-sm dark:border-slate-800 dark:bg-slate-900/50">
              {completedRecord.feedback.offlineCoach && (
                <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                  Offline coach: {completedRecord.feedback.notice}
                </p>
              )}
              <p className="text-xs font-bold text-teal-700 dark:text-teal-400">
                Brain Power check (self-reflection): {completedRecord.feedback.reasoningScore}/100
              </p>
              <p className="text-slate-700 dark:text-slate-200">{completedRecord.feedback.encouragement}</p>
              {completedRecord.feedback.strengths[0] && (
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  <strong>Worked well:</strong> {completedRecord.feedback.strengths[0]}
                </p>
              )}
            </div>
          )}

          <div className="mt-6 space-y-2.5">
            <button
              type="button"
              onClick={onBack}
              className="btn-duo btn-duo-teal min-h-[52px] w-full rounded-2xl px-5 py-3 text-sm font-extrabold uppercase tracking-wide"
            >
              Back to Learn
            </button>
            {onOpenDashboard && (
              <button
                type="button"
                onClick={onOpenDashboard}
                className="btn-duo btn-duo-surface min-h-[48px] w-full rounded-2xl px-5 py-3 text-sm font-bold"
              >
                See My Progress &amp; Think Report
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const stepProgressPct = step === 1 ? 33 : step === 2 ? 66 : 100;

  return (
    <div className="mx-auto max-w-xl pb-28">
      {/* Top Lesson Progress Bar */}
      <div className="mb-5 flex items-center gap-3">
        <button
          type="button"
          onClick={() => (step > 1 ? setStep((s) => (s - 1) as 1 | 2 | 3) : onBack())}
          aria-label={step > 1 ? 'Previous step' : 'Exit lesson'}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="flex-1">
          <div className="h-3 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-teal-700 transition-all duration-200 dark:bg-teal-500"
              style={{ width: `${stepProgressPct}%` }}
            />
          </div>
        </div>

        <span className="inline-flex items-center gap-1 font-mono text-xs font-extrabold text-rose-600 dark:text-rose-400">
          <Heart className="h-4 w-4" aria-hidden="true" />
          {hearts}/{maxHearts}
        </span>
      </div>

      {/* Guarantee Pill Row */}
      <div className="mb-4 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1 font-semibold text-teal-800 dark:text-teal-300">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          Never gives answers · {exercise.twoMinuteRedo ? '2-min solo redo' : `${exercise.estimatedMinutes} min`}
        </span>
        <span className="font-mono">{formatTimer(secondsElapsed)}</span>
      </div>

      {/* STEP 1: Confidence Check-In */}
      {step === 1 && (
        <div className="rounded-3xl border-2 border-slate-200 bg-white p-6 sm:p-7 dark:border-slate-800 dark:bg-[#16222F]">
          <p className="text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
            Step 1 of 3 · {exercise.domain}
          </p>
          <h1 className="mt-1.5 font-display text-2xl font-black text-slate-900 dark:text-white text-balance">
            {exercise.title}
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Before opening the prompt, how confident do you feel solving this on your own?
          </p>

          <div className="mt-6 grid grid-cols-5 gap-2" role="group" aria-label="Confidence before starting">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={confidenceBefore === n}
                onClick={() => setConfidenceBefore(n)}
                className={`btn-duo min-h-[52px] rounded-2xl font-mono text-base font-black ${
                  confidenceBefore === n ? 'btn-duo-teal' : 'btn-duo-surface'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <span>Not sure</span>
            <span>Ready to try</span>
          </div>

          <button
            type="button"
            onClick={() => setStep(2)}
            className="btn-duo btn-duo-teal mt-7 min-h-[52px] w-full rounded-2xl px-5 py-3 text-sm font-extrabold uppercase tracking-wide"
          >
            Continue
          </button>
        </div>
      )}

      {/* STEP 2: Single Prompt + First Thought */}
      {step === 2 && (
        <div className="rounded-3xl border-2 border-slate-200 bg-white p-6 sm:p-7 dark:border-slate-800 dark:bg-[#16222F]">
          <p className="text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
            Step 2 of 3 · Try first
          </p>
          <h2 className="mt-1.5 font-display text-xl font-black text-slate-900 dark:text-white text-balance">
            {exercise.prompt}
          </h2>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Goal: {exercise.thinkingGoal}
          </p>

          <div className="mt-4">
            <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
              <label htmlFor="first-thought-input" className="text-slate-700 dark:text-slate-200">
                Your own draft
              </label>
              <span className="font-mono text-teal-700 dark:text-teal-400">
                {words} / {effectiveSoloTarget} words
              </span>
            </div>
            <textarea
              id="first-thought-input"
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                if (checkFeedback) setCheckFeedback(null);
              }}
              rows={6}
              placeholder="Write your rough idea first — even messy thinking counts..."
              className="w-full resize-y rounded-2xl border-2 border-slate-200 bg-slate-50 p-4 text-[15px] leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900/70 dark:text-white"
            />
          </div>

          {checkFeedback && (
            <div
              className={`mt-4 flex items-start gap-2 rounded-2xl p-3.5 text-xs font-semibold ${
                checkFeedback.kind === 'nudge'
                  ? 'border border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200'
                  : 'border border-teal-300 bg-teal-50 text-teal-900 dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-200'
              }`}
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{checkFeedback.text}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleStep2Check}
            className="btn-duo btn-duo-teal mt-6 min-h-[52px] w-full rounded-2xl px-5 py-3 text-sm font-extrabold uppercase tracking-wide"
          >
            Check
          </button>
        </div>
      )}

      {/* STEP 3: Optional Socratic Hint + Polish & Finish */}
      {step === 3 && (
        <div className="space-y-4">
          {checkFeedback && checkFeedback.kind === 'ok' && (
            <div className="flex items-start gap-2 rounded-2xl border border-teal-300 bg-teal-50 px-4 py-3 text-xs font-bold text-teal-900 dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-200">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{checkFeedback.text}</span>
            </div>
          )}

          <div className="rounded-3xl border-2 border-slate-200 bg-white p-6 sm:p-7 dark:border-slate-800 dark:bg-[#16222F]">
            <p className="text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
              Step 3 of 3 · Polish &amp; wrap up
            </p>

            {/* Optional Socratic Coach (Never gives answers) */}
            <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/60">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                  {mentorUnlocked ? (
                    <Unlock className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                  ) : (
                    <Lock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  )}
                  Socratic Coach (optional)
                </span>
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  {mentorMessages.length} hints used
                </span>
              </div>

              {shieldActive ? (
                <p className="mt-2 text-xs text-rose-700 dark:text-rose-300">
                  Focus Shield is active — coach hints stay paused until your block ends.
                </p>
              ) : !mentorUnlocked ? (
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                  Add <span className="font-mono font-bold">{wordsRemaining}</span> more words above to unlock hints,
                  or finish solo for full credit.
                </p>
              ) : (
                <div className="mt-3 space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    {MODE_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      return (
                        <button
                          key={opt.mode}
                          type="button"
                          disabled={mentorLoading}
                          onClick={() => requestGuidance(opt.mode)}
                          className="flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-800 hover:border-teal-600 disabled:opacity-50 dark:border-slate-700 dark:bg-[#16222F] dark:text-slate-100"
                        >
                          <Icon className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  {!isOnline && (
                    <p className="flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
                      <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>You&apos;re offline — built-in Socratic hints work offline without internet.</span>
                    </p>
                  )}
                  {mentorLoading && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">Thinking of a helpful question...</p>
                  )}
                  {mentorError && (
                    <button
                      type="button"
                      onClick={() => requestGuidance('hint')}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-800 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
                    >
                      <RefreshCw className="h-3 w-3" aria-hidden="true" />
                      Retry hint
                    </button>
                  )}
                  {mentorMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className="space-y-1.5 rounded-xl bg-white p-3 text-xs dark:bg-[#16222F]"
                    >
                      <p className="leading-relaxed text-slate-800 dark:text-slate-200">{msg.guidance}</p>
                      <p className="flex items-start gap-1.5 font-semibold text-teal-800 dark:text-teal-300">
                        <Compass className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{msg.guidingQuestion}</span>
                      </p>
                      {msg.offlineCoach && (
                        <p className="text-[11px] text-amber-700 dark:text-amber-300">
                          Built-in offline coach · {msg.notice || 'Live coach paused'}
                        </p>
                      )}
                    </div>
                  ))}
                  {usedOfflineHint && isOnline && !mentorLoading && (
                    <button
                      type="button"
                      onClick={() => requestGuidance('hint')}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <RefreshCw className="h-3 w-3" aria-hidden="true" />
                      Retry live coach
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="mt-4">
              <label htmlFor="polish-draft" className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200">
                Revise your draft (optional)
              </label>
              <textarea
                id="polish-draft"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={4}
                className="w-full resize-y rounded-2xl border-2 border-slate-200 bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-900 focus:border-teal-700 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900/70 dark:text-white"
              />
            </div>

            <div className="mt-4">
              <label htmlFor="recall-input" className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200">
                {exercise.recallPrompt}
              </label>
              <input
                id="recall-input"
                type="text"
                value={recallNote}
                onChange={(e) => setRecallNote(e.target.value)}
                placeholder="One sentence you want to remember tomorrow..."
                className="min-h-[44px] w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-teal-700 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900/70 dark:text-white"
              />
            </div>

            <div className="mt-5">
              <p className="mb-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                How confident do you feel now?
              </p>
              <div className="grid grid-cols-5 gap-2" role="group" aria-label="Confidence after lesson">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={confidenceAfter === n}
                    onClick={() => setConfidenceAfter(n)}
                    className={`btn-duo min-h-[46px] rounded-2xl font-mono text-sm font-black ${
                      confidenceAfter === n ? 'btn-duo-teal' : 'btn-duo-surface'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            {submitError && (
              <div className="mt-4 flex items-start gap-2 rounded-xl bg-rose-50 p-3 text-xs text-rose-800 dark:bg-rose-950/60 dark:text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{submitError}</span>
              </div>
            )}

            <div className="mt-6 space-y-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => finishSession(false)}
                className="btn-duo btn-duo-teal min-h-[52px] w-full rounded-2xl px-5 py-3 text-sm font-extrabold uppercase tracking-wide disabled:opacity-60"
              >
                {submitting ? 'Saving...' : mentorMessages.length === 0 ? 'Check & Finish Solo' : 'Finish Lesson'}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => finishSession(true)}
                className="btn-duo btn-duo-surface min-h-[46px] w-full rounded-2xl px-4 py-2.5 text-xs font-bold disabled:opacity-60"
              >
                {submitting ? 'Checking...' : 'Finish + Get Self-Reflection Review'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
