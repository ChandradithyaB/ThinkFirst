import { useMemo, useState } from 'react';
import { Check, Copy, FileText, Printer, Share2 } from 'lucide-react';
import type { RecoveryEvent, RecoveryReason, SessionRecord } from '../types';
import { buildThinkReport, formatThinkReportText } from '../utils/offlineCoach';
import { RECOVERY_REASON_LABELS } from '../utils/streak';

interface ThinkReportCardProps {
  sessions: SessionRecord[];
  recoveryEvents?: RecoveryEvent[];
  usingSampleData: boolean;
}

const REASON_ORDER: RecoveryReason[] = ['stuck', 'rushed', 'curious', 'habit'];

export function ThinkReportCard({
  sessions,
  recoveryEvents = [],
  usingSampleData,
}: ThinkReportCardProps) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  const report = useMemo(
    () => buildThinkReport(sessions, usingSampleData, new Date(), recoveryEvents),
    [sessions, usingSampleData, recoveryEvents]
  );

  const handleCopy = async () => {
    setCopyError(null);
    const summary = formatThinkReportText(report);
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopyError('Could not copy automatically. Use Print / Save as PDF instead.');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <section
      id="think-report"
      aria-labelledby="think-report-heading"
      className="think-report-printable rounded-3xl border-2 border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#16222F]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-700 dark:text-teal-400">
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Think Report · {report.periodLabel}</span>
            </span>
            {report.isSampleData && (
              <span className="rounded-md border border-amber-400 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200">
                Sample data
              </span>
            )}
          </div>
          <h2
            id="think-report-heading"
            className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white"
          >
            Weekly thinking summary
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Self-reflection estimates saved on this device. Shared only if you copy or print it.
          </p>
        </div>

        <div className="print:hidden flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{copied ? 'Copied!' : 'Copy summary'}</span>
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Print / Save as PDF</span>
          </button>
        </div>
      </div>

      {copyError && <p className="mt-2 text-xs text-rose-700 dark:text-rose-400">{copyError}</p>}

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-900/70">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Solo lessons</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white">
            {report.attemptsAlone}/{report.totalAttempts}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{report.soloRatePct}% solo</p>
        </div>
        <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-900/70">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">AI-free days</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white">
            {report.aiFreeDaysThisWeek}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Streak: {report.streakDays}d · {report.freezesRemaining}/2 freezes
          </p>
        </div>
        <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-900/70">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Hints used</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white">{report.hintsUsed}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Guiding questions</p>
        </div>
        <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-900/70">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Confidence shift</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white">
            {report.avgConfidenceGain >= 0 ? `+${report.avgConfidenceGain}` : report.avgConfidenceGain}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Before → after (/5)</p>
        </div>
      </div>

      {/* My reasons breakdown */}
      <div className="mt-4 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/40">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold text-slate-900 dark:text-white">My reasons (AI check-ins)</p>
          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
            {report.reasonTotal} logged
          </span>
        </div>
        <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {REASON_ORDER.map((r) => (
            <div key={r} className="rounded-xl bg-white px-3 py-2 dark:bg-[#16222F]">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {RECOVERY_REASON_LABELS[r].label}
              </p>
              <p className="font-mono text-lg font-bold text-slate-900 dark:text-white">
                {report.reasonCounts[r]}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 dark:border-slate-800">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-700 dark:text-teal-400">
            Strongest skill
          </p>
          <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">
            {report.strongestSkill ?? 'Finish 1 lesson to see this'}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Area to practice next
          </p>
          <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">
            {report.weakestSkill ?? 'Keep trying different lessons'}
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-teal-50/80 p-3.5 text-xs text-slate-800 dark:bg-teal-950/35 dark:text-slate-200">
        <Share2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
        <div>
          <p className="font-semibold text-teal-900 dark:text-teal-200">Suggested next step</p>
          <p className="mt-0.5 leading-relaxed">{report.suggestedNextStep}</p>
        </div>
      </div>

      <p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">
        Generated {report.generatedDate} · ThinkFirst slows you down and helps you recover. All scores are
        self-reflection estimates.
      </p>
    </section>
  );
}
