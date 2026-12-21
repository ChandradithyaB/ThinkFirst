import { useState } from 'react';
import { Flame, Heart, ShieldCheck, Trophy, Zap } from 'lucide-react';
import type { EducationLevel } from '../types';

const HERO_IMG = '/src/assets/images/hero_independent_study_1797614929760.jpg';
const LEVELS: EducationLevel[] = ['Middle School', 'High School', 'College', 'Self-Learner'];

interface SignInPageProps {
  authLoading: boolean;
  authError: string | null;
  onGoogleSignIn: () => void;
  onLocalSignIn: (payload: { name: string; email: string; educationLevel: EducationLevel }) => void;
  onTryDemo: () => void;
}

export function SignInPage({
  authLoading,
  authError,
  onGoogleSignIn,
  onLocalSignIn,
  onTryDemo,
}: SignInPageProps) {
  const [mode, setMode] = useState<'signup' | 'signin'>('signup');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [educationLevel, setEducationLevel] = useState<EducationLevel>('High School');
  const [formError, setFormError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = name.trim();
    if (cleanedName.length < 2) {
      setFormError('Please enter your first name (at least 2 letters).');
      return;
    }
    setFormError(null);
    onLocalSignIn({
      name: cleanedName,
      email: email.trim(),
      educationLevel,
    });
  };

  return (
    <div className="min-h-screen bg-[#F7F9FB] text-[#0F172A] dark:bg-[#0D151E] dark:text-[#F1F5F9]">
      {/* Clean Website Header */}
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#58CC02] border-b-[3px] border-[#46A302] text-white">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <span className="font-display text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            ThinkFirst
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMode(mode === 'signup' ? 'signin' : 'signup')}
          className="btn-duo btn-duo-surface min-h-[40px] rounded-xl px-4 py-1.5 text-xs font-extrabold uppercase tracking-wide"
        >
          {mode === 'signup' ? 'I have an account' : 'Create account'}
        </button>
      </header>

      {/* Main Split Hero + Sign-In Card */}
      <main className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 py-8 sm:px-6 lg:grid-cols-12 lg:py-14">
        {/* Left Story Column */}
        <section className="space-y-6 lg:col-span-7">
          <p className="font-display text-sm font-extrabold uppercase tracking-wider text-[#46A302] dark:text-[#7DE02E]">
            Most AI tools give you the answer. ThinkFirst makes you think first.
          </p>
          <h1 className="font-display text-4xl font-black leading-[1.08] text-slate-900 sm:text-5xl lg:text-[56px] dark:text-white text-balance">
            The fun, daily way to think for yourself again.
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
            Get stopped before opening ChatGPT, write your own attempt, earn a Socratic hint instead of an answer,
            and watch your independence estimate grow.
          </p>

          {/* Compact Value Strip (no pill clutter) */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border-2 border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-[#16222F]">
              <Zap className="h-5 w-5 text-[#FFC800]" aria-hidden="true" />
              <p className="mt-1.5 font-display text-sm font-extrabold text-slate-900 dark:text-white">Earn XP</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">+50 solo reps</p>
            </div>
            <div className="rounded-2xl border-2 border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-[#16222F]">
              <Flame className="h-5 w-5 text-[#FF9600]" aria-hidden="true" />
              <p className="mt-1.5 font-display text-sm font-extrabold text-slate-900 dark:text-white">Streaks</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Daily momentum</p>
            </div>
            <div className="rounded-2xl border-2 border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-[#16222F]">
              <Heart className="h-5 w-5 text-[#FF4B4B]" aria-hidden="true" />
              <p className="mt-1.5 font-display text-sm font-extrabold text-slate-900 dark:text-white">5 Hearts</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Protect focus</p>
            </div>
            <div className="rounded-2xl border-2 border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-[#16222F]">
              <Trophy className="h-5 w-5 text-[#1CB0F6]" aria-hidden="true" />
              <p className="mt-1.5 font-display text-sm font-extrabold text-slate-900 dark:text-white">Rank Up</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">7 mastery levels</p>
            </div>
          </div>

          {!imgFailed && (
            <div className="hidden overflow-hidden rounded-3xl border-2 border-slate-200 bg-slate-200 sm:block dark:border-slate-800 dark:bg-slate-900">
              <img
                src={HERO_IMG}
                alt="Focused student workspace with graph paper notebook and pencil mind map"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-48 w-full object-cover"
              />
            </div>
          )}
        </section>

        {/* Right Sign-In / Sign-Up Card */}
        <section className="lg:col-span-5">
          <div className="rounded-3xl border-2 border-slate-200 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-[#16222F]">
            <h2 className="font-display text-2xl font-black text-slate-900 dark:text-white">
              {mode === 'signup' ? 'Create your ThinkFirst profile' : 'Welcome back, thinker!'}
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Sign in to unlock your XP path, AI blocker, assessments, and progress tracker.
            </p>

            {/* Primary Google Sign-In */}
            <button
              type="button"
              disabled={authLoading}
              onClick={onGoogleSignIn}
              className="btn-duo btn-duo-surface mt-5 flex min-h-[50px] w-full items-center justify-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-extrabold disabled:opacity-60"
            >
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              <span>{authLoading ? 'Signing in...' : 'Continue with Google'}</span>
            </button>

            <button
              type="button"
              onClick={onTryDemo}
              className="btn-duo btn-duo-blue mt-3 flex min-h-[48px] w-full items-center justify-center rounded-2xl px-4 py-2.5 text-sm font-extrabold uppercase tracking-wide"
            >
              Try Demo (Sample Data)
            </button>

            <div className="my-5 flex items-center gap-3 text-xs font-bold uppercase tracking-wider text-slate-400">
              <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
              <span>or quick local account</span>
              <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="signin-name"
                  className="block text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300"
                >
                  Your Name
                </label>
                <input
                  id="signin-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Jordan"
                  required
                  className="mt-1.5 min-h-[48px] w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 text-sm font-medium text-slate-900 focus:border-[#1CB0F6] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label
                  htmlFor="signin-email"
                  className="block text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300"
                >
                  Email <span className="font-normal normal-case text-slate-400">(optional)</span>
                </label>
                <input
                  id="signin-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@school.edu"
                  className="mt-1.5 min-h-[48px] w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 text-sm font-medium text-slate-900 focus:border-[#1CB0F6] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>

              {mode === 'signup' && (
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                    Education Level
                  </p>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    {LEVELS.map((lvl) => {
                      const active = educationLevel === lvl;
                      return (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setEducationLevel(lvl)}
                          className={`min-h-[40px] rounded-xl border-2 px-2.5 text-xs font-bold transition-colors ${
                            active
                              ? 'border-[#1CB0F6] bg-[#E8F7FE] text-[#0E7490] dark:border-[#1CB0F6] dark:bg-sky-950/60 dark:text-sky-200'
                              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                          }`}
                        >
                          {lvl}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {(formError || authError) && (
                <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                  {formError || authError}
                </p>
              )}

              <button
                type="submit"
                className="btn-duo btn-duo-green min-h-[52px] w-full rounded-2xl px-6 py-3 text-base font-extrabold uppercase tracking-wide"
              >
                {mode === 'signup' ? 'Start Learning Free (+25 XP)' : 'Sign In & Continue'}
              </button>
            </form>

            <p className="mt-4 text-center text-[11px] leading-relaxed text-slate-400">
              Google Sign-In syncs progress to the cloud. Local accounts save privately right on this device.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
