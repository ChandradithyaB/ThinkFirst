import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Compass,
  HelpCircle,
  Lightbulb,
  Lock,
  MessageSquareText,
  Scale,
  Unlock,
} from 'lucide-react';
import type {
  AttemptFeedback,
  AutonomyLevelInfo,
  Exercise,
  MentorMessage,
  MentorMode,
  SessionRecord,
} from '../types';
import { countWords } from '../utils/analytics';

interface ExerciseWorkspaceProps {
  exercise: Exercise;
  autonomyLevel: AutonomyLevelInfo;
  shieldActive: boolean;
  onBlockedAttempt: (targetName: string) => void;
  onBack: () => void;
  onSaveSession: (record: SessionRecord) => void;
}

const MODE_OPTIONS: Array<{
  mode: MentorMode;
  label: string;
  helper: string;
  icon: typeof Lightbulb;
}> = [
  { mode: 'hint', label: 'Hint', helper: 'One small nudge', icon: Lightbulb },
  { mode: 'explain', label: 'Explain', helper: 'Unpack the idea', icon: HelpCircle },
  { mode: 'critique', label: 'Critique', helper: 'Review my draft', icon: MessageSquareText },
  { mode: 'logic_check', label: 'Check Logic', helper: 'Spot weak links', icon: Scale },
];

export function ExerciseWorkspace({
  exercise,
  autonomyLevel,
  shieldActive,
  onBlockedAttempt,
  onBack,
  onSaveSession,
}: ExerciseWorkspaceProps) {
  const effectiveSoloTarget = Math.max(exercise.soloTargetWords, autonomyLevel.soloWordTarget);

  const [confidenceBefore, setConfidenceBefore] = useState<number>(3);
  const [confidenceAfter, setConfidenceAfter] = useState<number>(4);
  const [draft, setDraft] = useState<string>('');
  const [recallNote, setRecallNote] = useState<string>('');
  const [secondsElapsed, setSecondsElapsed] = useState<number>(0);

  const [mentorOpen, setMentorOpen] = useState<boolean>(false);
  const [mentorMessages, setMentorMessages] = useState<MentorMessage[]>([]);
  const [wordsBeforeFirstHint, setWordsBeforeFirstHint] = useState<number | null>(null);
  const [mentorLoading, setMentorLoading] = useState<boolean>(false);
  const [mentorError, setMentorError] = useState<string | null>(null);
  const [showPauseConfirm, setShowPauseConfirm] = useState<MentorMode | null>(null);

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [completedRecord, setCompletedRecord] = useState<SessionRecord | null>(null);

  const words = countWords(draft);
  const mentorUnlocked = words >= effectiveSoloTarget;
  const wordsRemaining = Math.max(0, effectiveSoloTarget - words);
  const progressPct = Math.min(100, Math.round((words / effectiveSoloTarget) * 100));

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

  const requestGuidance = async (mode: MentorMode, bypassPause = false) => {
    if (shieldActive) {
      onBlockedAttempt(`In-App AI Coach (${mode.replace('_', ' ')})`);
      return;
    }
    if (!mentorUnlocked) return;
    if (mentorMessages.length >= autonomyLevel.maxRecommendedHints && !bypassPause) {
      setShowPauseConfirm(mode);
      return;
    }
    setShowPauseConfirm(null);
    setMentorLoading(true);
    setMentorError(null);
    setMentorOpen(true);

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
        throw new Error(data.error || 'Could not reach mentor.');
      }
      const nextMsg: MentorMessage = {
        id: `m-${Date.now()}`,
        mode,
        guidance: data.guidance,
        guidingQuestion: data.guidingQuestion,
        conceptFocus: data.conceptFocus,
        habitNote: data.habitNote,
        timestamp: new Date().toISOString(),
      };
      setMentorMessages((prev) => [...prev, nextMsg]);
    } catch (err) {
      setMentorError(
        err instanceof Error ? err.message : 'Unable to reach Socratic mentor. Check connection and try again.'
      );
    } finally {
      setMentorLoading(false);
    }
  };

  const finishSession = async (withAiFeedback: boolean) => {
    if (withAiFeedback && shieldActive) {
      onBlockedAttempt('In-App AI Review');
      return;
    }
    if (words < 8) {
      setSubmitError('Write at least a brief thought (8+ words) before completing.');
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
        if (!res.ok) {
          throw new Error(data.error || 'Feedback could not be generated.');
        }
        feedback = data as AttemptFeedback;
      } catch (err) {
        setSubmitting(false);
        setSubmitError(
          err instanceof Error
            ? `${err.message} You can still tap "Finish Solo (Offline)" to save your work.`
            : 'Feedback failed. You can still save locally.'
        );
        return;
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
      <div className="mx-auto max-w-2xl space-y-6 pb-24">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#141C24]">
          <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            <span>{completedRecord.completedSolo ? 'Completed Independently' : 'Completed With Guidance'}</span>
          </div>
          <h2 className="mt-2 font-display text-2xl font-semibold text-slate-900 dark:text-white text-balance">
            {exercise.title}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {exercise.domain} · {formatTimer(completedRecord.durationSeconds)} · {completedRecord.wordCount} words
          </p>

          <div className="mt-6 grid grid-cols-3 gap-4 border-y border-slate-100 py-4 dark:border-slate-800">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Words Before AI</p>
              <p className="mt-1 font-mono text-xl font-semibold text-slate-900 dark:text-white">
                {completedRecord.wordsBeforeFirstHint}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Hints Used</p>
              <p className="mt-1 font-mono text-xl font-semibold text-slate-900 dark:text-white">
                {completedRecord.hintsUsed}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Confidence</p>
              <p className="mt-1 font-mono text-xl font-semibold text-slate-900 dark:text-white">
                {completedRecord.confidenceBefore} → {completedRecord.confidenceAfter}
                {gain > 0 ? <span className="ml-1 text-xs text-emerald-700 dark:text-emerald-400">(+{gain})</span> : null}
              </p>
            </div>
          </div>

          {completedRecord.feedback ? (
            <div className="mt-6 space-y-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">Independent Reasoning Review</p>
                <span className="font-mono text-sm font-semibold text-teal-700 dark:text-teal-400">
                  {completedRecord.feedback.reasoningScore}/100
                </span>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300">{completedRecord.feedback.encouragement}</p>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-400">What worked well</p>
                <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-200">
                  {completedRecord.feedback.strengths.map((st, idx) => (
                    <li key={idx} className="leading-relaxed">
                      • {st}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-amber-800 dark:text-amber-400">Sharpen next time</p>
                <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-200">
                  {completedRecord.feedback.blindSpots.map((bp, idx) => (
                    <li key={idx} className="leading-relaxed">
                      • {bp}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-900/70">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Tomorrow’s recall prompt</p>
                <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                  {completedRecord.feedback.retentionQuestion}
                </p>
              </div>
            </div>
          ) : (
            <div className="mt-5 rounded-xl bg-slate-50 p-4 dark:bg-slate-900/70">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Saved locally without AI review</p>
              <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
                {completedRecord.recallNote || exercise.recallPrompt}
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={onBack}
            className="mt-6 min-h-[48px] w-full rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
          >
            Back to Practice
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl pb-24">
      {/* Compact Workspace Header */}
      <div className="mb-4 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="flex min-h-[44px] items-center gap-1.5 rounded-xl px-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back</span>
        </button>

        <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span>{exercise.domain}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono font-medium text-slate-700 dark:text-slate-200">
            {formatTimer(secondsElapsed)}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Main Solo Stage */}
        <div className="space-y-5 lg:col-span-7">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#141C24]">
            <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
              {exercise.difficulty} · {exercise.estimatedMinutes} min
              {exercise.isPersonalized ? ' · Personalized for you' : ''}
            </p>
            <h1 className="mt-1.5 font-display text-2xl font-semibold text-slate-900 dark:text-white text-balance">
              {exercise.title}
            </h1>
            <p className="mt-3 text-[15px] leading-relaxed text-slate-700 dark:text-slate-200">{exercise.prompt}</p>
            <p className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              Goal: {exercise.thinkingGoal}
            </p>
          </div>

          {/* Confidence Before */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#141C24]">
            <div className="flex items-center justify-between gap-2">
              <label className="text-sm font-semibold text-slate-900 dark:text-white">
                Confidence solving this solo right now
              </label>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400">{confidenceBefore}/5</span>
            </div>
            <div className="mt-3 grid grid-cols-5 gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setConfidenceBefore(n)}
                  className={`min-h-[44px] rounded-xl font-mono text-sm font-semibold transition-colors ${
                    confidenceBefore === n
                      ? 'bg-slate-900 text-white dark:bg-teal-700'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          {/* First-Thought Workspace */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#141C24]">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Your First Thought
              </h2>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                {words} / {effectiveSoloTarget} words
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className={`h-full transition-transform duration-300 origin-left ${
                  mentorUnlocked ? 'bg-emerald-600' : 'bg-teal-700'
                }`}
                style={{ transform: `scaleX(${progressPct / 100})` }}
              />
            </div>

            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={7}
              placeholder="Write your own rough reasoning, hypothesis, or outline before asking for any hints..."
              className="mt-4 w-full resize-y rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-[15px] leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-900"
            />

            <div className="mt-4 space-y-2">
              <label
                htmlFor="recall-input"
                className="block text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Memory takeaway: {exercise.recallPrompt}
              </label>
              <input
                id="recall-input"
                type="text"
                value={recallNote}
                onChange={(e) => setRecallNote(e.target.value)}
                placeholder="Optional 1-sentence cue to remember tomorrow..."
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>

            {/* Confidence After */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Confidence after attempting
              </span>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setConfidenceAfter(n)}
                    className={`h-10 w-10 rounded-lg font-mono text-xs font-semibold transition-colors ${
                      confidenceAfter === n
                        ? 'bg-emerald-700 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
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

            <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => finishSession(false)}
                className="min-h-[48px] rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-60"
              >
                {mentorMessages.length === 0 ? 'Finish Solo' : 'Finish & Save'}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => finishSession(true)}
                className="min-h-[48px] rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-transparent dark:text-slate-100 dark:hover:bg-slate-800"
              >
                {submitting ? 'Reviewing...' : 'Save With AI Review'}
              </button>
            </div>
          </div>
        </div>

        {/* Socratic Mentor Deck */}
        <aside className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#141C24]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                  {mentorUnlocked ? (
                    <Unlock className="h-4 w-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                  ) : (
                    <Lock className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  )}
                  <span>Socratic Coach</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  Gives hints, concepts, and critique—never the finished answer.
                </p>
              </div>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400 shrink-0">
                {mentorMessages.length} used
              </span>
            </div>

            {shieldActive ? (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200">
                <p className="font-semibold">Blocked by Focus Shield</p>
                <p className="mt-1 text-xs leading-relaxed">
                  All in-app AI coaching is locked during your active solo session. Complete your draft and tap{' '}
                  <strong>Finish Solo</strong>.
                </p>
              </div>
            ) : !mentorUnlocked ? (
              <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600 dark:bg-slate-900/70 dark:text-slate-300">
                <p className="font-medium text-slate-800 dark:text-slate-100">First-thought lock active</p>
                <p className="mt-1 text-xs leading-relaxed">
                  Write <span className="font-mono font-semibold">{wordsRemaining}</span> more{' '}
                  {wordsRemaining === 1 ? 'word' : 'words'} of your own thinking to unlock coaching. Your{' '}
                  {autonomyLevel.label} target is {effectiveSoloTarget} words.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  {MODE_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    return (
                      <button
                        key={opt.mode}
                        type="button"
                        disabled={mentorLoading}
                        onClick={() => requestGuidance(opt.mode)}
                        className="flex min-h-[52px] flex-col items-start justify-center rounded-xl border border-slate-200 px-3 py-2 text-left transition-colors hover:border-teal-700 hover:bg-teal-50/40 disabled:opacity-50 dark:border-slate-700 dark:hover:border-teal-500 dark:hover:bg-teal-950/30"
                      >
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                          <Icon className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                          <span>{opt.label}</span>
                        </span>
                        <span className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{opt.helper}</span>
                      </button>
                    );
                  })}
                </div>

                {showPauseConfirm && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-100">
                    <p className="font-semibold">Quick habit check</p>
                    <p className="mt-1 leading-relaxed">
                      You have already used {mentorMessages.length} hints on this task (recommended limit for{' '}
                      {autonomyLevel.label}: {autonomyLevel.maxRecommendedHints}). Try extending your own draft for 60
                      seconds first—or continue if truly stuck.
                    </p>
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        onClick={() => setShowPauseConfirm(null)}
                        className="min-h-[38px] flex-1 rounded-lg bg-white px-3 font-semibold text-amber-950 border border-amber-200 dark:bg-amber-900 dark:border-amber-700 dark:text-amber-50"
                      >
                        Keep Thinking
                      </button>
                      <button
                        type="button"
                        onClick={() => requestGuidance(showPauseConfirm, true)}
                        className="min-h-[38px] flex-1 rounded-lg bg-amber-700 px-3 font-semibold text-white"
                      >
                        Ask Anyway
                      </button>
                    </div>
                  </div>
                )}

                {mentorLoading && (
                  <div className="rounded-xl bg-slate-50 p-4 text-xs text-slate-600 dark:bg-slate-900/70 dark:text-slate-300">
                    Preparing a guiding question based on your draft...
                  </div>
                )}

                {mentorError && (
                  <div className="flex items-start gap-2 rounded-xl bg-rose-50 p-3 text-xs text-rose-800 dark:bg-rose-950/60 dark:text-rose-200">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{mentorError}</span>
                  </div>
                )}

                {mentorOpen && mentorMessages.length > 0 && (
                  <div className="space-y-3 pt-1">
                    {mentorMessages.map((msg, i) => (
                      <div
                        key={msg.id}
                        className="space-y-2 rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-900/70"
                      >
                        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-semibold capitalize text-teal-800 dark:text-teal-400">
                            {msg.mode.replace('_', ' ')} #{i + 1} · {msg.conceptFocus}
                          </span>
                        </div>
                        <p className="leading-relaxed text-slate-800 dark:text-slate-200">{msg.guidance}</p>
                        <p className="flex items-start gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                          <Compass className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-400" />
                          <span>{msg.guidingQuestion}</span>
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{msg.habitNote}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
