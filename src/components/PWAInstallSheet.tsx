import { Cloud, Download, LogIn, LogOut, Moon, RotateCcw, Sun, Trash2, X } from 'lucide-react';

interface PWAInstallSheetProps {
  open: boolean;
  onClose: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  dailyGoal: number;
  onChangeDailyGoal: (goal: number) => void;
  onExportData: () => void;
  onLoadSampleData: () => void;
  onResetAll: () => void;
  hasSessions: boolean;
  usingSampleData: boolean;
  authUser: { displayName: string | null; email: string | null } | null;
  localAccount?: { name: string; email: string } | null;
  authLoading: boolean;
  syncError: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onUploadLocal: () => void;
  localOnlyCount: number;
}

export function PWAInstallSheet({
  open,
  onClose,
  theme,
  onToggleTheme,
  dailyGoal,
  onChangeDailyGoal,
  onExportData,
  onLoadSampleData,
  onResetAll,
  hasSessions,
  usingSampleData,
  authUser,
  localAccount,
  authLoading,
  syncError,
  onSignIn,
  onSignOut,
  onUploadLocal,
  localOnlyCount,
}: PWAInstallSheetProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 backdrop-blur-xs lg:items-center lg:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-sheet-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-6 shadow-xl lg:rounded-2xl dark:bg-[#141C24] dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-slate-200 lg:hidden dark:bg-slate-700" />

        <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
          <h2 id="settings-sheet-title" className="font-display text-xl font-semibold text-slate-900 dark:text-white">
            App &amp; Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-teal-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {/* Cloud Sync / Google Sign-In */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2">
              <Cloud className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Cloud Sync</h3>
            </div>
            {authUser ? (
              <div className="space-y-2.5 rounded-xl bg-slate-50 p-3.5 text-sm dark:bg-slate-900/70">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {authUser.displayName || 'Signed-in student'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{authUser.email}</p>
                </div>
                {localOnlyCount > 0 && !usingSampleData && (
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={onUploadLocal}
                    className="flex min-h-[40px] w-full items-center justify-center rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                  >
                    Upload {localOnlyCount} Local {localOnlyCount === 1 ? 'Session' : 'Sessions'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onSignOut}
                  className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : localAccount ? (
              <div className="space-y-2.5 rounded-xl bg-slate-50 p-3.5 text-sm dark:bg-slate-900/70">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">{localAccount.name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {localAccount.email || 'Local device account'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={onSignIn}
                  className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-teal-700 dark:hover:bg-teal-800"
                >
                  <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{authLoading ? 'Signing in...' : 'Connect Google Cloud Sync'}</span>
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  Sign in with Google to save your sessions, drills, and AI habit history across your devices.
                </p>
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={onSignIn}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 dark:bg-teal-700 dark:hover:bg-teal-800"
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  <span>{authLoading ? 'Signing in...' : 'Sign In With Google'}</span>
                </button>
              </div>
            )}
            {syncError && (
              <p className="text-xs text-rose-700 dark:text-rose-400">{syncError}</p>
            )}
          </section>

          {/* Browser Extension & Website Downloads */}
          <section className="space-y-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Browser Extension &amp; Downloads</h3>
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Install the Chrome extension to automatically pause AI websites in Chrome, Brave, or Edge and sync live
              with ThinkFirst.
            </p>
            <a
              href="/api/download-chrome-extension"
              download="ThinkFirst-Chrome-Extension.zip"
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Download Chrome Extension (.zip)</span>
            </a>
            <a
              href="/api/download-full-app"
              download="ThinkFirst-Complete-App.zip"
              className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <span>Download Complete Website (.zip)</span>
            </a>
          </section>

          {/* Theme toggle */}
          <section className="flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Appearance</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Switch between daylight and dark themes</p>
            </div>
            <button
              type="button"
              onClick={onToggleTheme}
              className="flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              <span>{theme === 'light' ? 'Dark' : 'Light'}</span>
            </button>
          </section>

          {/* Daily goal */}
          <section className="border-t border-slate-100 pt-4 dark:border-slate-800">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Daily practice goal</p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Short daily reps rebuild independent fluency steadily
            </p>
            <div className="mt-3 grid grid-cols-4 gap-2">
              {[1, 2, 3, 4].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => onChangeDailyGoal(num)}
                  className={`min-h-[44px] rounded-xl text-sm font-semibold font-mono transition-colors ${
                    dailyGoal === num
                      ? 'bg-teal-700 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {num}/day
                </button>
              ))}
            </div>
          </section>

          {/* Data management */}
          <section className="space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Progress data</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {authUser
                ? 'Backed up securely to your account and cached locally for offline use.'
                : 'Stored privately on this device so you can practice offline.'}
            </p>
            <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
              <button
                type="button"
                onClick={onExportData}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                <Download className="h-4 w-4" />
                <span>Export JSON</span>
              </button>
              {!hasSessions ? (
                <button
                  type="button"
                  onClick={() => {
                    onLoadSampleData();
                    onClose();
                  }}
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Load Sample Data</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onResetAll();
                    onClose();
                  }}
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-rose-200 px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50 dark:border-rose-900/70 dark:text-rose-400 dark:hover:bg-rose-950/50"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>{usingSampleData ? 'Clear Sample' : 'Reset Data'}</span>
                </button>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
