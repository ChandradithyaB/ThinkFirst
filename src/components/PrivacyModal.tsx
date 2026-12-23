import { Lock, ShieldCheck, X } from 'lucide-react';

interface PrivacyModalProps {
  open: boolean;
  onClose: () => void;
}

const PERMISSIONS = [
  {
    name: 'storage',
    why: 'Saves your block list, Focus Mode status, and local blocked-site counts inside your browser.',
  },
  {
    name: 'tabs',
    why: 'Checks the website address of the active tab so known AI sites can show the pause screen.',
  },
  {
    name: 'scripting',
    why: 'Reconnects the ThinkFirst tab automatically after installing or reloading the extension.',
  },
  {
    name: 'Host access (<all_urls>)',
    why: 'Needed because Chrome does not allow matching dynamic *.ai domains with narrower wildcard rules, and so "Connect & Sync This Tab" works on your ThinkFirst site.',
  },
];

export function PrivacyModal({ open, onClose }: PrivacyModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 backdrop-blur-xs lg:items-center lg:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-modal-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-6 shadow-xl lg:rounded-2xl dark:bg-[#141C24] dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <h2 id="privacy-modal-title" className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Privacy &amp; Extension Permissions
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close privacy details"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          <div className="flex items-start gap-2.5 rounded-xl bg-emerald-50 p-3.5 text-emerald-950 dark:bg-emerald-950/40 dark:text-emerald-200">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
            <p className="text-xs leading-relaxed">
              <strong>Plain promise:</strong> No browsing history is sent anywhere. Only blocked-site counts and your
              block list are stored locally in your browser.
            </p>
          </div>

          <p className="text-xs">
            As a guest, your progress is saved on this device in local browser storage. Google sign-in in Settings is
            completely optional for backing up and syncing your own sessions across devices.
          </p>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-900 dark:text-white">
              Why the Chrome Extension asks for each permission
            </h3>
            <ul className="mt-2.5 space-y-2.5">
              {PERMISSIONS.map((perm) => (
                <li
                  key={perm.name}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900/60"
                >
                  <p className="font-mono text-xs font-semibold text-teal-800 dark:text-teal-300">{perm.name}</p>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{perm.why}</p>
                </li>
              ))}
            </ul>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            Extension settings messages are accepted only from ThinkFirst&apos;s exact allowlisted origins (plus any tab
            you explicitly click &ldquo;Connect &amp; Sync This Tab&rdquo; on). Known AI websites are never allowed to
            change extension settings.
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 min-h-[44px] w-full rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
        >
          Got it
        </button>
      </div>
    </div>
  );
}
