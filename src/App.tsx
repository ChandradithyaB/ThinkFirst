import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  Compass,
  Flame,
  Heart,
  ShieldBan,
  ShieldCheck,
  SlidersHorizontal,
  Snowflake,
  User as UserIcon,
  Zap,
} from 'lucide-react';
import type {
  AppState,
  CognitiveAssessmentRecord,
  DependencyAssessmentRecord,
  EducationLevel,
  EvaluatorLab,
  EvaluatorRecord,
  Exercise,
  GamificationState,
  HabitQuizRecord,
  LocalAccount,
  RecoveryEvent,
  RecoveryReason,
  SessionRecord,
  ShieldEvent,
  ShieldState,
  StudentProfile,
} from './types';
import {
  buildSampleHistory,
  createDefaultShieldState,
  HABIT_SCENARIOS,
  STARTER_EVALUATOR_LABS,
  STARTER_EXERCISES,
} from './data/seedContent';
import { computeAutonomyLevel, toLocalDateKey } from './utils/analytics';
import {
  computeAiFreeStreak,
  previewRecoveryStreakImpact,
} from './utils/streak';
import {
  computeRankFromXp,
  createDefaultGamification,
} from './utils/gamification';
import { auth, googleProvider } from './firebase';
import {
  deleteAllCloudHabits,
  deleteAllCloudUserData,
  ensureUserSettingsDoc,
  fetchCloudState,
  saveCloudEvaluatorRecord,
  saveCloudExercise,
  saveCloudHabitRecord,
  saveCloudLab,
  saveCloudSession,
  updateCloudSettings,
} from './utils/cloudSync';
import { ExerciseWorkspace } from './components/ExerciseWorkspace';
import { PracticeView } from './components/PracticeView';
import { ShieldView } from './components/ShieldView';
import { HabitsView } from './components/HabitsView';
import { AssessmentsView } from './components/AssessmentsView';
import { ProgressView } from './components/ProgressView';
import { BlockedOverlayModal } from './components/BlockedOverlayModal';
import { PrivacyModal } from './components/PrivacyModal';
import { PWAInstallSheet } from './components/PWAInstallSheet';
import { OfflineBanner } from './components/OfflineBanner';
import { XpToast, type XpToastData } from './components/XpToast';
import { RecoveryModal } from './components/RecoveryModal';
import { useExtensionBridge } from './hooks/useExtensionBridge';

type TabKey = 'learn' | 'shield' | 'me' | 'assess' | 'habits';

const STORAGE_KEY = 'thinkfirst_state_v1';
const TAB_STORAGE_KEY = 'thinkfirst_active_tab';
const VALID_TABS: TabKey[] = ['learn', 'shield', 'me', 'assess', 'habits'];

function normalizeLegacyTab(raw: string | null | undefined): TabKey | null {
  if (!raw) return null;
  if (raw === 'practice') return 'learn';
  if (raw === 'progress') return 'me';
  return VALID_TABS.includes(raw as TabKey) ? (raw as TabKey) : null;
}

function loadInitialTab(): TabKey {
  try {
    const hash = normalizeLegacyTab(window.location.hash.replace(/^#/, '').trim());
    if (hash) return hash;
    const saved = normalizeLegacyTab(window.localStorage.getItem(TAB_STORAGE_KEY));
    if (saved) return saved;
  } catch {
    // Ignore storage/hash access errors
  }
  return 'learn';
}

const DEFAULT_PROFILE: StudentProfile = {
  educationLevel: 'High School',
  preferredSubjects: [],
  learningGoal: '',
  monitoringEnabled: false,
  consentUpdatedAt: null,
};

function createGuestAccount(level: EducationLevel = 'High School'): LocalAccount {
  return {
    id: 'guest-local',
    name: 'Guest',
    email: '',
    educationLevel: level,
    signedInAt: new Date().toISOString(),
  };
}

function createDefaultState(): AppState {
  return {
    sessions: [],
    customExercises: [],
    customLabs: [],
    habitRecords: [],
    evaluatorRecords: [],
    shield: createDefaultShieldState(),
    profile: DEFAULT_PROFILE,
    cognitiveAssessments: [],
    dependencyAssessments: [],
    localAccount: createGuestAccount(),
    gamification: createDefaultGamification(),
    dailyGoal: 2,
    theme: 'light',
    onboardingDismissed: false,
    usingSampleData: false,
    recoveryEvents: [],
  };
}

function loadInitialState(): AppState {
  const defaults = createDefaultState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const todayKey = toLocalDateKey(new Date());
    const incomingShield: ShieldState = parsed.shield
      ? {
          ...defaults.shield,
          ...parsed.shield,
          apps: Array.isArray(parsed.shield.apps) ? parsed.shield.apps : defaults.shield.apps,
          events: Array.isArray(parsed.shield.events) ? parsed.shield.events : [],
          unlockReasons: Array.isArray(parsed.shield.unlockReasons) ? parsed.shield.unlockReasons : [],
        }
      : defaults.shield;

    // Reset daily AI usage counters on a new local day
    const shield: ShieldState =
      incomingShield.lastResetDate !== todayKey
        ? {
            ...incomingShield,
            lastResetDate: todayKey,
            apps: incomingShield.apps.map((a) => ({
              ...a,
              usedMinutesToday: 0,
              blockedAttemptsToday: 0,
            })),
          }
        : incomingShield;

    const incomingGam: GamificationState = parsed.gamification
      ? {
          ...defaults.gamification,
          ...parsed.gamification,
          questsClaimedIds: Array.isArray(parsed.gamification.questsClaimedIds)
            ? parsed.gamification.questsClaimedIds
            : [],
        }
      : defaults.gamification;

    const gamification: GamificationState =
      incomingGam.lastXpDate !== todayKey
        ? {
            ...incomingGam,
            lastXpDate: todayKey,
            xpEarnedToday: 0,
            aiBlockedResistedToday: 0,
            questsClaimedIds: [],
            hearts: incomingGam.maxHearts,
          }
        : incomingGam;

    return {
      ...defaults,
      ...parsed,
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      customExercises: Array.isArray(parsed.customExercises) ? parsed.customExercises : [],
      customLabs: Array.isArray(parsed.customLabs) ? parsed.customLabs : [],
      habitRecords: Array.isArray(parsed.habitRecords) ? parsed.habitRecords : [],
      evaluatorRecords: Array.isArray(parsed.evaluatorRecords) ? parsed.evaluatorRecords : [],
      shield,
      profile: parsed.profile ? { ...DEFAULT_PROFILE, ...parsed.profile } : DEFAULT_PROFILE,
      cognitiveAssessments: Array.isArray(parsed.cognitiveAssessments) ? parsed.cognitiveAssessments : [],
      dependencyAssessments: Array.isArray(parsed.dependencyAssessments) ? parsed.dependencyAssessments : [],
      localAccount:
        parsed.localAccount && typeof parsed.localAccount.name === 'string'
          ? parsed.localAccount
          : createGuestAccount(),
      gamification,
      dailyGoal: typeof parsed.dailyGoal === 'number' ? parsed.dailyGoal : 2,
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
      recoveryEvents: Array.isArray(parsed.recoveryEvents) ? parsed.recoveryEvents : [],
    };
  } catch {
    return defaults;
  }
}

const PRIMARY_NAV_ITEMS: Array<{ key: 'learn' | 'shield' | 'me'; label: string; icon: typeof Compass }> = [
  { key: 'learn', label: 'Learn', icon: Compass },
  { key: 'shield', label: 'Shield', icon: ShieldBan },
  { key: 'me', label: 'Me', icon: UserIcon },
];

export default function App() {
  const [state, setState] = useState<AppState>(() => loadInitialState());
  const [activeTab, setActiveTab] = useState<TabKey>(() => loadInitialTab());
  const [activeExercise, setActiveExercise] = useState<Exercise | null>(null);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [privacyOpen, setPrivacyOpen] = useState<boolean>(false);
  const [blockedModalEvent, setBlockedModalEvent] = useState<ShieldEvent | null>(null);
  const [recoveryModal, setRecoveryModal] = useState<{
    open: boolean;
    mode: 'pass' | 'self_report';
    siteOrTask: string;
  }>({ open: false, mode: 'self_report', siteOrTask: 'AI chat' });
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [xpToast, setXpToast] = useState<XpToastData | null>(null);

  const [authReady, setAuthReady] = useState<boolean>(false);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [cloudSessionIds, setCloudSessionIds] = useState<Set<string>>(new Set());
  const [localDayKey, setLocalDayKey] = useState<string>(() => toLocalDateKey(new Date()));

  // Reset daily counters smoothly if the user keeps the tab open past midnight
  useEffect(() => {
    const checkDayRollover = () => {
      const currentKey = toLocalDateKey(new Date());
      setLocalDayKey((prevKey) => {
        if (prevKey === currentKey) return prevKey;
        setState((prev) => ({
          ...prev,
          shield:
            prev.shield.lastResetDate !== currentKey
              ? {
                  ...prev.shield,
                  lastResetDate: currentKey,
                  apps: prev.shield.apps.map((a) => ({
                    ...a,
                    usedMinutesToday: 0,
                    blockedAttemptsToday: 0,
                  })),
                }
              : prev.shield,
          gamification:
            prev.gamification.lastXpDate !== currentKey
              ? {
                  ...prev.gamification,
                  lastXpDate: currentKey,
                  xpEarnedToday: 0,
                  aiBlockedResistedToday: 0,
                  questsClaimedIds: [],
                  hearts: prev.gamification.maxHearts,
                }
              : prev.gamification,
        }));
        return currentKey;
      });
    };

    const id = window.setInterval(checkDayRollover, 60_000);
    window.addEventListener('visibilitychange', checkDayRollover);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('visibilitychange', checkDayRollover);
    };
  }, []);

  // Auto-dismiss celebratory XP toast
  useEffect(() => {
    if (!xpToast) return;
    const t = window.setTimeout(() => setXpToast(null), 2400);
    return () => window.clearTimeout(t);
  }, [xpToast?.id]);

  const awardXp = (
    amount: number,
    reason: string,
    options?: { heartDelta?: number; resistedAi?: boolean }
  ) => {
    const todayKey = toLocalDateKey(new Date());
    setState((prev) => {
      const base =
        prev.gamification.lastXpDate !== todayKey
          ? {
              ...prev.gamification,
              lastXpDate: todayKey,
              xpEarnedToday: 0,
              aiBlockedResistedToday: 0,
              questsClaimedIds: [],
              hearts: prev.gamification.maxHearts,
            }
          : prev.gamification;
      const nextHearts = Math.max(
        0,
        Math.min(base.maxHearts, base.hearts + (options?.heartDelta ?? 0))
      );
      return {
        ...prev,
        gamification: {
          ...base,
          xp: base.xp + amount,
          xpEarnedToday: base.xpEarnedToday + amount,
          hearts: nextHearts,
          aiBlockedResistedToday:
            base.aiBlockedResistedToday + (options?.resistedAi ? 1 : 0),
        },
      };
    });
    setXpToast({ id: Date.now() + Math.random(), amount, reason });
  };

  // Persist locally for offline-first web UX
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  // Sync Tailwind v4 class-based dark mode on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', state.theme === 'dark');
  }, [state.theme]);

  // Local Focus Shield countdown timer (no Firestore writes per tick)
  useEffect(() => {
    const computeRemaining = () => {
      if (!state.shield.focusEndsAt) return 0;
      return Math.max(0, Math.floor((new Date(state.shield.focusEndsAt).getTime() - Date.now()) / 1000));
    };

    const initial = computeRemaining();
    setRemainingSeconds(initial);
    if (!state.shield.focusEndsAt) return;

    const id = window.setInterval(() => {
      const rem = computeRemaining();
      setRemainingSeconds(rem);
      if (rem <= 0) {
        setState((prev) => ({
          ...prev,
          shield: {
            ...prev.shield,
            strictFocusActive: false,
            focusEndsAt: null,
            protectedMinutesTotal: prev.shield.protectedMinutesTotal + prev.shield.focusDurationMinutes,
            focusSessionsCompleted: prev.shield.focusSessionsCompleted + 1,
          },
        }));
        window.clearInterval(id);
      }
    }, 1000);

    return () => window.clearInterval(id);
  }, [state.shield.focusEndsAt]);

  const shieldActive = remainingSeconds > 0 || state.shield.strictFocusActive;

  // Custom-blocked domains come strictly from explicit Custom entries; default unblocked apps become exact-host exceptions
  const blockedDomains = useMemo(
    () => state.shield.apps.filter((a) => a.category === 'Custom' && a.blocked).map((a) => a.domain),
    [state.shield.apps]
  );

  const unblockedDomains = useMemo(
    () => state.shield.apps.filter((a) => a.category !== 'Custom' && !a.blocked).map((a) => a.domain),
    [state.shield.apps]
  );

  const handlePopupSitesReceived = (hosts: string[]) => {
    setState((prev) => {
      const existing = new Set(prev.shield.apps.map((a) => a.domain.toLowerCase()));
      const additions = hosts
        .map((h) => h.trim().toLowerCase())
        .filter((h) => h && !existing.has(h));
      if (additions.length === 0) return prev;
      return {
        ...prev,
        shield: {
          ...prev.shield,
          apps: [
            ...additions.map((domain, idx) => ({
              id: `ai-ext-${Date.now()}-${idx}`,
              name: domain,
              domain,
              category: 'Custom' as const,
              blocked: true,
              dailyLimitMinutes: 0,
              usedMinutesToday: 0,
              blockedAttemptsToday: 0,
            })),
            ...prev.shield.apps,
          ],
        },
      };
    });
  };

  const {
    extensionStatus,
    setBlockerEnabled,
    setStrictMode,
    removePopupHost,
    reconnect: reconnectExtension,
  } = useExtensionBridge(blockedDomains, unblockedDomains, shieldActive, handlePopupSitesReceived);

  const blockedCountToday =
    state.shield.apps.reduce((sum, a) => sum + a.blockedAttemptsToday, 0) +
    (extensionStatus.connected ? extensionStatus.blockedToday : 0);

  // Firebase Auth readiness gate
  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load scoped Firestore data once authenticated
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid || !user) {
      setCloudSessionIds(new Set());
      return;
    }

    let cancelled = false;
    (async () => {
      setSyncError(null);
      try {
        const settings = await ensureUserSettingsDoc(
          uid,
          user.displayName || 'Student',
          state.dailyGoal,
          state.theme
        );
        const cloud = await fetchCloudState(uid);
        if (cancelled) return;
        const cSessions = cloud.sessions ?? [];
        const cSessionIds = new Set(cSessions.map((s) => s.id));
        const localSessionsToSync = (state.usingSampleData ? [] : state.sessions).filter(
          (s) => !s.id.startsWith('sample-') && !cSessionIds.has(s.id)
        );
        const cExerciseIds = new Set((cloud.customExercises ?? []).map((e) => e.id));
        const localExercisesToSync = state.customExercises.filter((e) => !cExerciseIds.has(e.id));
        const cLabIds = new Set((cloud.customLabs ?? []).map((l) => l.id));
        const localLabsToSync = state.customLabs.filter((l) => !cLabIds.has(l.id));
        const cHabitIds = new Set((cloud.habitRecords ?? []).map((h) => h.scenarioId));
        const localHabitsToSync = state.habitRecords.filter((h) => !cHabitIds.has(h.scenarioId));
        const cEvalIds = new Set((cloud.evaluatorRecords ?? []).map((r) => r.id));
        const localEvalsToSync = state.evaluatorRecords.filter((r) => !cEvalIds.has(r.id));

        for (const s of localSessionsToSync) {
          await saveCloudSession(uid, s);
          cSessionIds.add(s.id);
        }
        for (const e of localExercisesToSync) await saveCloudExercise(uid, e);
        for (const l of localLabsToSync) await saveCloudLab(uid, l);
        for (const h of localHabitsToSync) await saveCloudHabitRecord(uid, h);
        for (const r of localEvalsToSync) await saveCloudEvaluatorRecord(uid, r);

        if (cancelled) return;
        setCloudSessionIds(cSessionIds);
        setState((prev) => ({
          ...prev,
          dailyGoal: settings.dailyGoal,
          theme: settings.theme,
          sessions: mergeById(cSessions, prev.usingSampleData ? [] : prev.sessions),
          customExercises: mergeById(cloud.customExercises ?? [], prev.customExercises),
          customLabs: mergeById(cloud.customLabs ?? [], prev.customLabs),
          habitRecords: mergeHabits(cloud.habitRecords ?? [], prev.habitRecords),
          evaluatorRecords: mergeById(cloud.evaluatorRecords ?? [], prev.evaluatorRecords),
          usingSampleData: cSessions.length > 0 ? false : prev.usingSampleData,
        }));
      } catch (err) {
        if (!cancelled) {
          setSyncError(
            err instanceof Error ? 'Unable to sync with cloud right now. Working locally.' : 'Cloud sync error.'
          );
        }
      }
    })();

    return () => {
      cancelled = true;
    };
    // Only re-fetch when authenticated user changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, uid]);

  const localOnlyCount = useMemo(() => {
    if (!uid) return 0;
    return state.sessions.filter((s) => !s.id.startsWith('sample-') && !cloudSessionIds.has(s.id)).length;
  }, [uid, state.sessions, cloudSessionIds]);

  const allExercises = useMemo(
    () => [...state.customExercises, ...STARTER_EXERCISES],
    [state.customExercises]
  );

  const allLabs = useMemo(
    () => [...state.customLabs, ...STARTER_EVALUATOR_LABS],
    [state.customLabs]
  );

  const autonomyLevel = useMemo(
    () => computeAutonomyLevel(state.sessions),
    [state.sessions]
  );

  const aiStreak = useMemo(
    () => computeAiFreeStreak(state.sessions, state.recoveryEvents ?? []),
    [state.sessions, state.recoveryEvents, localDayKey]
  );

  const rank = useMemo(
    () => computeRankFromXp(state.gamification.xp),
    [state.gamification.xp]
  );

  const formatRemainingLabel = (sec: number): string | null => {
    if (sec <= 0) return null;
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // Shield handlers
  const recordBlockedEvent = (targetName: string, reason: ShieldEvent['reason'], appId?: string) => {
    const ev: ShieldEvent = {
      id: `blk-${Date.now()}`,
      targetName,
      reason,
      timestamp: new Date().toISOString(),
    };
    const alreadyRewarded = state.gamification.aiBlockedResistedToday >= 3;
    setState((prev) => ({
      ...prev,
      shield: {
        ...prev.shield,
        events: [ev, ...prev.shield.events].slice(0, 50),
        apps: appId
          ? prev.shield.apps.map((a) =>
              a.id === appId ? { ...a, blockedAttemptsToday: a.blockedAttemptsToday + 1 } : a
            )
          : prev.shield.apps,
      },
    }));
    setBlockedModalEvent(ev);
    if (!alreadyRewarded) {
      awardXp(10, 'Paused AI temptation', { resistedAi: true });
    } else {
      // Still increment resisted counter without granting extra farmable XP
      setState((prev) => ({
        ...prev,
        gamification: {
          ...prev.gamification,
          aiBlockedResistedToday: prev.gamification.aiBlockedResistedToday + 1,
        },
      }));
    }
  };

  const handleStartFocus = (minutes: number) => {
    const endsAt = new Date(Date.now() + minutes * 60000).toISOString();
    setState((prev) => ({
      ...prev,
      shield: {
        ...prev.shield,
        strictFocusActive: true,
        focusDurationMinutes: minutes,
        focusEndsAt: endsAt,
      },
    }));
    setRemainingSeconds(minutes * 60);
    awardXp(20, 'Focus Shield activated');
  };

  const handleEndFocusEarly = (reason: string) => {
    const trimmed = reason.trim().slice(0, 280);
    setState((prev) => ({
      ...prev,
      shield: {
        ...prev.shield,
        strictFocusActive: false,
        focusEndsAt: null,
        unlockReasons: trimmed
          ? [
              { id: `unl-${Date.now()}`, reason: trimmed, timestamp: new Date().toISOString() },
              ...(prev.shield.unlockReasons ?? []),
            ].slice(0, 20)
          : prev.shield.unlockReasons ?? [],
      },
      gamification: {
        ...prev.gamification,
        hearts: Math.max(0, prev.gamification.hearts - 1),
      },
    }));
    setRemainingSeconds(0);
    setXpToast({ id: Date.now() + Math.random(), amount: 0, reason: 'Unlocked early · -1 heart' });
  };

  const handleToggleAppBlock = (appId: string) => {
    setState((prev) => ({
      ...prev,
      shield: {
        ...prev.shield,
        apps: prev.shield.apps.map((a) => (a.id === appId ? { ...a, blocked: !a.blocked } : a)),
      },
    }));
  };

  const handleUpdateAppLimit = (appId: string, minutes: number) => {
    setState((prev) => ({
      ...prev,
      shield: {
        ...prev.shield,
        apps: prev.shield.apps.map((a) =>
          a.id === appId
            ? {
                ...a,
                dailyLimitMinutes: minutes,
                blocked: minutes === 0 ? true : a.blocked,
              }
            : a
        ),
      },
    }));
  };

  const handleLogAppUsage = (appId: string, minutesDelta: number) => {
    let blockedInfo: { name: string; id: string } | null = null;
    setState((prev) => {
      const nextApps = prev.shield.apps.map((a) => {
        if (a.id !== appId) return a;
        const nextUsed = a.usedMinutesToday + minutesDelta;
        if (a.dailyLimitMinutes > 0 && nextUsed >= a.dailyLimitMinutes) {
          blockedInfo = { name: a.name, id: a.id };
        }
        return { ...a, usedMinutesToday: nextUsed };
      });
      return {
        ...prev,
        shield: {
          ...prev.shield,
          apps: nextApps,
        },
      };
    });
    if (blockedInfo) {
      recordBlockedEvent((blockedInfo as { name: string; id: string }).name, 'Daily Limit Reached', (blockedInfo as { name: string; id: string }).id);
    }
  };

  const handleAttemptOpenApp = (appId: string) => {
    const target = state.shield.apps.find((a) => a.id === appId);
    if (!target) return;
    if (shieldActive) {
      recordBlockedEvent(target.name, 'Focus Shield Active', target.id);
      return;
    }
    if (target.blocked) {
      recordBlockedEvent(target.name, 'Always Blocked', target.id);
      return;
    }
    if (target.dailyLimitMinutes > 0 && target.usedMinutesToday >= target.dailyLimitMinutes) {
      recordBlockedEvent(target.name, 'Daily Limit Reached', target.id);
      return;
    }
    handleLogAppUsage(target.id, 5);
  };

  const handleAddCustomApp = (name: string, domain: string, limitMinutes: number) => {
    const cleanDomain = domain.trim().toLowerCase();
    const existingApp = state.shield.apps.find((a) => a.domain.toLowerCase() === cleanDomain);
    if (existingApp) {
      // Explicit custom block always wins over a previously unblocked default entry
      setState((prev) => ({
        ...prev,
        shield: {
          ...prev.shield,
          apps: prev.shield.apps.map((a) =>
            a.id === existingApp.id
              ? { ...a, category: 'Custom', blocked: limitMinutes === 0, dailyLimitMinutes: limitMinutes }
              : a
          ),
        },
      }));
      return;
    }
    const customCount = state.shield.apps.filter((a) => a.category === 'Custom').length;
    setState((prev) => ({
      ...prev,
      shield: {
        ...prev.shield,
        apps: [
          {
            id: `ai-custom-${Date.now()}`,
            name,
            domain: cleanDomain,
            category: 'Custom',
            blocked: limitMinutes === 0,
            dailyLimitMinutes: limitMinutes,
            usedMinutesToday: 0,
            blockedAttemptsToday: 0,
          },
          ...prev.shield.apps,
        ],
      },
    }));
    if (customCount < 2) {
      awardXp(10, 'Custom block added');
    }
  };

  const handleRemoveApp = (appId: string) => {
    const removed = state.shield.apps.find((a) => a.id === appId);
    setState((prev) => ({
      ...prev,
      shield: {
        ...prev.shield,
        apps: prev.shield.apps.filter((a) => a.id !== appId),
      },
    }));
    if (removed?.domain) {
      removePopupHost(removed.domain);
    }
  };

  const handleUpdateDailyCap = (minutes: number) => {
    setState((prev) => ({
      ...prev,
      shield: { ...prev.shield, dailyAiCapMinutes: minutes },
    }));
  };

  const handleClearShieldEvents = () => {
    setState((prev) => ({
      ...prev,
      shield: { ...prev.shield, events: [] },
    }));
  };

  const handleSaveProfile = (profile: StudentProfile) => {
    setState((prev) => ({ ...prev, profile }));
  };

  const handleToggleMonitoring = () => {
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        monitoringEnabled: !prev.profile.monitoringEnabled,
        consentUpdatedAt: new Date().toISOString(),
      },
    }));
  };

  const handleSaveCognitive = (record: CognitiveAssessmentRecord) => {
    setState((prev) => ({
      ...prev,
      cognitiveAssessments: [record, ...prev.cognitiveAssessments].slice(0, 20),
    }));
    awardXp(75, 'Thinking check complete');
  };

  const handleSaveDependency = (record: DependencyAssessmentRecord) => {
    setState((prev) => ({
      ...prev,
      dependencyAssessments: [record, ...prev.dependencyAssessments].slice(0, 20),
    }));
    awardXp(75, 'Dependency check done');
  };

  // Auth & data handlers
  const handleSignIn = async () => {
    if (!auth) {
      setSyncError('Cloud backup requires VITE_FIREBASE_* values in your .env file.');
      return;
    }
    setAuthLoading(true);
    setSyncError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Google sign-in was canceled or blocked.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleCompleteRecovery = (payload: {
    activity: string;
    triedFirst: string;
    reason: RecoveryReason;
    source: 'pass' | 'self_report';
  }): { freezeUsed: boolean; newStreak: number } => {
    const preview = previewRecoveryStreakImpact(state.sessions, state.recoveryEvents ?? []);
    const event: RecoveryEvent = {
      id: `rec-${Date.now()}`,
      timestamp: new Date().toISOString(),
      source: payload.source,
      siteOrTask: recoveryModal.siteOrTask,
      activity: payload.activity,
      triedFirst: payload.triedFirst,
      reason: payload.reason,
      freezeUsed: preview.freezeWillBeUsed,
    };

    if (payload.source === 'pass' && shieldActive) {
      handleEndFocusEarly(payload.triedFirst || payload.activity);
    }

    setState((prev) => ({
      ...prev,
      recoveryEvents: [event, ...(prev.recoveryEvents ?? [])].slice(0, 60),
      gamification: {
        ...prev.gamification,
        hearts:
          payload.source === 'pass' && shieldActive
            ? prev.gamification.hearts // handleEndFocusEarly already deducts 1 heart
            : Math.max(0, prev.gamification.hearts - 1),
      },
    }));

    setXpToast({
      id: Date.now() + Math.random(),
      amount: 0,
      reason: preview.freezeWillBeUsed ? 'Streak freeze saved your streak! · -1 heart' : 'Logged · -1 heart',
    });

    return { freezeUsed: preview.freezeWillBeUsed, newStreak: preview.streakAfter };
  };

  const handleStartTwoMinuteRedo = (activity: string) => {
    setRecoveryModal((prev) => ({ ...prev, open: false }));
    const template = STARTER_EXERCISES[0];
    const redoExercise: Exercise = {
      id: `redo-${Date.now()}`,
      title: activity && activity !== 'AI chat' ? `2-Min Redo: ${activity}` : '2-Minute Solo Redo',
      domain: template?.domain ?? 'Problem Solving',
      prompt:
        activity && activity !== 'AI chat' && activity !== 'Focus Shield Lock'
          ? `Close AI and write your own 2-minute explanation or next step for "${activity}". Explain the main idea in your own words.`
          : 'Without looking at AI, summarize the core idea and write your own first step from memory.',
      thinkingGoal: 'Rebuild ownership of the idea in 2 focused minutes.',
      soloTargetWords: 20,
      estimatedMinutes: 2,
      recallPrompt: 'Write 1 sentence you can remember tomorrow without AI.',
      difficulty: 'Foundational',
      twoMinuteRedo: true,
    };
    setActiveTab('learn');
    setActiveExercise(redoExercise);
  };

  const buildSampleRecoveryEvents = (): RecoveryEvent[] => {
    const now = Date.now();
    return [
      {
        id: 'sample-rec-1',
        timestamp: new Date(now - 5 * 86400000).toISOString(),
        source: 'pass',
        siteOrTask: 'chatgpt.com',
        activity: 'AP Bio cellular respiration',
        triedFirst: 'Outlined glycolysis and the citric acid cycle before checking.',
        reason: 'stuck',
        freezeUsed: false,
      },
      {
        id: 'sample-rec-2',
        timestamp: new Date(now - 4 * 86400000).toISOString(),
        source: 'self_report',
        siteOrTask: 'AI chat',
        activity: 'History thesis draft',
        triedFirst: 'Listed two primary sources first.',
        reason: 'rushed',
        freezeUsed: false,
      },
    ];
  };

  const handleSignOut = async () => {
    setSyncError(null);
    setSettingsOpen(false);
    setState((prev) => ({ ...prev, localAccount: createGuestAccount(prev.profile.educationLevel) }));
    if (auth?.currentUser) {
      await signOut(auth);
    }
  };

  const handleUploadLocal = async () => {
    if (!uid) return;
    setAuthLoading(true);
    setSyncError(null);
    try {
      const toUpload = state.sessions.filter((s) => !s.id.startsWith('sample-') && !cloudSessionIds.has(s.id));
      for (const s of toUpload) {
        await saveCloudSession(uid, s);
      }
      setCloudSessionIds((prev) => {
        const next = new Set(prev);
        toUpload.forEach((s) => next.add(s.id));
        return next;
      });
    } catch {
      setSyncError('Could not upload local sessions. Please retry while online.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSaveSession = (record: SessionRecord) => {
    setState((prev) => ({
      ...prev,
      sessions: [record, ...prev.sessions],
    }));
    if (record.completedSolo) {
      awardXp(50, 'Solo thinking quest!', { heartDelta: 1 });
    } else {
      awardXp(25, 'Guided practice done');
    }
    if (uid) {
      void saveCloudSession(uid, record)
        .then(() => {
          setCloudSessionIds((prev) => new Set(prev).add(record.id));
        })
        .catch(() => {
          setSyncError('Saved locally — cloud sync will retry when online.');
        });
    }
  };

  const handleAddExercise = (exercise: Exercise) => {
    setState((prev) => ({
      ...prev,
      customExercises: [exercise, ...prev.customExercises],
    }));
    if (uid) {
      void saveCloudExercise(uid, exercise).catch(() => {
        setSyncError('Drill saved locally.');
      });
    }
  };

  const handleAddLab = (lab: EvaluatorLab) => {
    setState((prev) => ({
      ...prev,
      customLabs: [lab, ...prev.customLabs],
    }));
    if (uid) {
      void saveCloudLab(uid, lab).catch(() => {
        setSyncError('Verification lab saved locally.');
      });
    }
  };

  const handleSaveHabitRecord = (record: HabitQuizRecord) => {
    const alreadyExists = state.habitRecords.some((r) => r.scenarioId === record.scenarioId);
    setState((prev) => {
      const exists = prev.habitRecords.some((r) => r.scenarioId === record.scenarioId);
      if (exists) return prev;
      return { ...prev, habitRecords: [...prev.habitRecords, record] };
    });
    if (!alreadyExists) {
      if (record.isCorrect) {
        awardXp(15, 'Smart AI habit');
      } else {
        awardXp(5, 'Good reflection');
      }
    }
    if (uid) {
      void saveCloudHabitRecord(uid, record).catch(() => {
        setSyncError('Habit check saved locally.');
      });
    }
  };

  const handleSaveEvaluatorRecord = (record: EvaluatorRecord) => {
    setState((prev) => ({
      ...prev,
      evaluatorRecords: [record, ...prev.evaluatorRecords],
    }));
    awardXp(Math.max(15, 20 + record.correctCaught * 10), 'Caught flawed AI');
    if (uid) {
      void saveCloudEvaluatorRecord(uid, record).catch(() => {
        setSyncError('Evaluation saved locally.');
      });
    }
  };

  const handleToggleTheme = () => {
    const next = state.theme === 'light' ? 'dark' : 'light';
    setState((prev) => ({ ...prev, theme: next }));
    if (uid) {
      void updateCloudSettings(uid, { theme: next }).catch(() => {});
    }
  };

  const handleChangeDailyGoal = (dailyGoal: number) => {
    setState((prev) => ({ ...prev, dailyGoal }));
    if (uid) {
      void updateCloudSettings(uid, { dailyGoal }).catch(() => {});
    }
  };

  const handleResetHabits = () => {
    const ids = state.habitRecords.map((h) => h.scenarioId);
    setState((prev) => ({ ...prev, habitRecords: [] }));
    if (uid && ids.length > 0) {
      void deleteAllCloudHabits(uid, ids).catch(() => {});
    }
  };

  const handleLoadSampleData = () => {
    const todayKey = toLocalDateKey(new Date());
    setState((prev) => ({
      ...prev,
      sessions: buildSampleHistory(),
      recoveryEvents: buildSampleRecoveryEvents(),
      usingSampleData: true,
      gamification: {
        ...prev.gamification,
        xp: Math.max(prev.gamification.xp, 280),
        xpEarnedToday: Math.max(prev.gamification.xpEarnedToday, 50),
        lastXpDate: todayKey,
        hearts: 4,
      },
    }));
    setXpToast({ id: Date.now(), amount: 0, reason: 'Sample data loaded' });
  };

  const handleResetAll = () => {
    const snapshot = state;
    setActiveExercise(null);
    setState((prev) => ({
      ...createDefaultState(),
      localAccount: prev.localAccount,
      theme: prev.theme,
      dailyGoal: prev.dailyGoal,
    }));
    if (uid) {
      void deleteAllCloudUserData(uid, snapshot)
        .then(() => setCloudSessionIds(new Set()))
        .catch(() => {});
    }
  };

  const handleExportData = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `thinkfirst-progress-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    try {
      window.localStorage.setItem(TAB_STORAGE_KEY, activeTab);
      if (window.location.hash !== `#${activeTab}`) {
        window.history.replaceState(null, '', `#${activeTab}`);
      }
    } catch {
      // Ignore history/storage restrictions in sandboxed frames
    }
  }, [activeTab]);

  useEffect(() => {
    const onHashChange = () => {
      const hash = normalizeLegacyTab(window.location.hash.replace(/^#/, '').trim());
      if (hash) {
        setActiveTab(hash);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const switchTab = (tab: TabKey) => {
    setActiveExercise(null);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#F7F9FB] text-[#0F172A] dark:bg-[#0D151E] dark:text-[#F1F5F9]">
      {/* Mobile Compact Top App Bar (56px sticky) with HUD */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b-2 border-slate-200/80 bg-white/95 px-3 backdrop-blur-md lg:hidden pt-safe dark:border-slate-800 dark:bg-[#0D151E]/95">
        <button
          type="button"
          onClick={() => switchTab('learn')}
          className="flex items-center gap-2 font-display text-lg font-black tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-white"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-lg border-b-2 border-[#115E59] bg-teal-700 text-white">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </span>
          <span>ThinkFirst</span>
        </button>
        <div className="flex items-center gap-1.5">
          <span
            className="flex items-center gap-1 rounded-xl px-1.5 py-1 font-mono text-xs font-extrabold text-amber-600 dark:text-amber-400"
            title="AI-free streak"
          >
            <Flame className="h-4 w-4" aria-hidden="true" />
            <span>{aiStreak.currentStreak}</span>
          </span>
          {aiStreak.freezesRemaining > 0 && (
            <span
              className="flex items-center gap-0.5 rounded-xl px-1 py-1 font-mono text-xs font-extrabold text-teal-700 dark:text-teal-300"
              title="Streak freezes"
            >
              <Snowflake className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{aiStreak.freezesRemaining}</span>
            </span>
          )}
          <span
            className="flex items-center gap-1 rounded-xl px-1.5 py-1 font-mono text-xs font-extrabold text-teal-700 dark:text-teal-300"
            title="Total XP"
          >
            <Zap className="h-4 w-4" aria-hidden="true" />
            <span>{state.gamification.xp}</span>
          </span>
          <span
            className="flex items-center gap-1 rounded-xl px-1.5 py-1 font-mono text-xs font-extrabold text-rose-600 dark:text-rose-400"
            title="Hearts"
          >
            <Heart className="h-4 w-4" aria-hidden="true" />
            <span>{state.gamification.hearts}</span>
          </span>
          {shieldActive && (
            <button
              type="button"
              onClick={() => switchTab('shield')}
              className="rounded-lg bg-rose-50 px-2 py-1 font-mono text-[10px] font-bold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
            >
              {formatRemainingLabel(remainingSeconds) ?? 'ON'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Open app install, account, and settings"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <SlidersHorizontal className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Desktop Rail + Main Responsive Layout */}
      <div className="mx-auto flex max-w-7xl">
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col justify-between border-r-2 border-slate-200 bg-white px-4 py-6 lg:flex dark:border-slate-800 dark:bg-[#131C26]">
          <div className="space-y-6">
            <button
              type="button"
              onClick={() => switchTab('learn')}
              className="flex items-center gap-2.5 px-2 text-left font-display text-2xl font-black tracking-tight text-slate-900 whitespace-nowrap dark:text-white"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border-b-[3px] border-[#115E59] bg-teal-700 text-white">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <span>ThinkFirst</span>
            </button>

            {/* Gamified HUD Card */}
            <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-[#16222F]">
              <div className="grid grid-cols-3 gap-1 text-center">
                <div>
                  <Flame className="mx-auto h-4 w-4 text-amber-500" aria-hidden="true" />
                  <p className="mt-0.5 font-mono text-xs font-black text-slate-900 dark:text-white">
                    {aiStreak.currentStreak}d
                  </p>
                </div>
                <div>
                  <Zap className="mx-auto h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                  <p className="mt-0.5 font-mono text-xs font-black text-slate-900 dark:text-white">
                    {state.gamification.xp}
                  </p>
                </div>
                <div>
                  <Heart className="mx-auto h-4 w-4 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                  <p className="mt-0.5 font-mono text-xs font-black text-slate-900 dark:text-white">
                    {state.gamification.hearts}/{state.gamification.maxHearts}
                  </p>
                </div>
              </div>
              <div className="mt-2.5">
                <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  <span>Brain Power Lv {rank.level}</span>
                  <span className="font-mono">{aiStreak.freezesRemaining}/{aiStreak.maxFreezes} freezes</span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                  <div
                    className="h-full rounded-full bg-teal-700 transition-all duration-300 dark:bg-teal-500"
                    style={{ width: `${Math.max(5, rank.progressPct)}%` }}
                  />
                </div>
              </div>
            </div>

            <nav className="space-y-1.5" aria-label="Main navigation">
              {PRIMARY_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active =
                  (activeTab === item.key || (item.key === 'me' && (activeTab === 'assess' || activeTab === 'habits'))) &&
                  !activeExercise;
                return (
                  <button
                    key={item.key}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => switchTab(item.key)}
                    className={`flex min-h-[46px] w-full items-center justify-between gap-3 rounded-2xl border-2 px-3.5 py-2 text-sm font-extrabold uppercase tracking-wide transition-colors whitespace-nowrap ${
                      active
                        ? 'border-teal-600 bg-teal-50 text-teal-800 dark:border-teal-500 dark:bg-teal-950/50 dark:text-teal-200'
                        : 'border-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </span>
                    {item.key === 'shield' && shieldActive && (
                      <span className="font-mono text-[11px] font-bold text-rose-700 dark:text-rose-400">
                        {formatRemainingLabel(remainingSeconds) ?? 'ON'}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="space-y-3 border-t-2 border-slate-100 pt-4 dark:border-slate-800">
            <div className="px-2">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                {user ? user.displayName || 'Synced Account' : state.localAccount?.name || 'Learner'}
              </p>
              <p className="mt-0.5 text-sm font-extrabold text-slate-900 dark:text-white">
                {autonomyLevel.level}. {autonomyLevel.label}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="btn-duo btn-duo-surface flex min-h-[44px] w-full items-center gap-2.5 rounded-2xl px-3.5 py-2 text-xs font-extrabold uppercase tracking-wide"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              <span>Account &amp; Settings</span>
            </button>
          </div>
        </aside>

        {/* Main Content Stage */}
        <main className="min-w-0 flex-1 px-4 pt-5 sm:px-6 lg:px-10 lg:py-8">
          {state.usingSampleData && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#FFC800] bg-[#FFF8DC] px-4 py-2.5 text-xs font-bold text-[#664600] dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200">
              <span>Sample data preview — scores and history below are example records for demoing.</span>
              <button
                type="button"
                onClick={handleResetAll}
                className="rounded-lg border border-[#D9A400] bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#664600] hover:bg-amber-50 dark:border-amber-600 dark:bg-amber-900/60 dark:text-amber-100"
              >
                Clear Sample
              </button>
            </div>
          )}
          {activeExercise ? (
            <ExerciseWorkspace
              exercise={activeExercise}
              autonomyLevel={autonomyLevel}
              hearts={state.gamification.hearts}
              maxHearts={state.gamification.maxHearts}
              shieldActive={shieldActive}
              onBlockedAttempt={(name) => recordBlockedEvent(name, 'Focus Shield Active')}
              onBack={() => setActiveExercise(null)}
              onOpenDashboard={() => switchTab('me')}
              onSaveSession={handleSaveSession}
            />
          ) : activeTab === 'learn' ? (
            <PracticeView
              exercises={allExercises}
              sessions={state.sessions}
              streakInfo={aiStreak}
              hearts={state.gamification.hearts}
              maxHearts={state.gamification.maxHearts}
              xp={state.gamification.xp}
              rank={rank}
              usingSampleData={state.usingSampleData}
              onLoadSampleData={handleLoadSampleData}
              onStartExercise={setActiveExercise}
            />
          ) : activeTab === 'assess' ? (
            <AssessmentsView
              profile={state.profile}
              cognitiveAssessments={state.cognitiveAssessments}
              dependencyAssessments={state.dependencyAssessments}
              sessions={state.sessions}
              shield={state.shield}
              onSaveProfile={handleSaveProfile}
              onSaveCognitive={handleSaveCognitive}
              onSaveDependency={handleSaveDependency}
              onGoToPractice={() => switchTab('learn')}
              onGoToDashboard={() => switchTab('me')}
            />
          ) : activeTab === 'shield' ? (
            <ShieldView
              shield={state.shield}
              remainingSeconds={remainingSeconds}
              monitoringEnabled={state.profile.monitoringEnabled}
              onToggleMonitoring={handleToggleMonitoring}
              onStartFocus={handleStartFocus}
              onEndFocusEarly={handleEndFocusEarly}
              onToggleAppBlock={handleToggleAppBlock}
              onUpdateAppLimit={handleUpdateAppLimit}
              onLogAppUsage={handleLogAppUsage}
              onAttemptOpenApp={handleAttemptOpenApp}
              onAddCustomApp={handleAddCustomApp}
              onRemoveApp={handleRemoveApp}
              onUpdateDailyCap={handleUpdateDailyCap}
              onClearEvents={handleClearShieldEvents}
              onInterceptSite={(domain) => {
                const clean = domain.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
                const match = state.shield.apps.find(
                  (a) =>
                    clean === a.domain.toLowerCase() ||
                    clean.endsWith('.' + a.domain.toLowerCase()) ||
                    a.domain.toLowerCase().startsWith(clean)
                );
                if (shieldActive) {
                  recordBlockedEvent(clean, 'Focus Shield Active', match?.id);
                  return;
                }
                if (match && !match.blocked) {
                  const overCap =
                    match.dailyLimitMinutes > 0 && match.usedMinutesToday >= match.dailyLimitMinutes;
                  if (!overCap) {
                    handleLogAppUsage(match.id, 5);
                    return;
                  }
                  recordBlockedEvent(match.name, 'Daily Limit Reached', match.id);
                  return;
                }
                recordBlockedEvent(match ? match.name : clean, 'Always Blocked', match?.id);
              }}
              extensionStatus={extensionStatus}
              onSetExtBlocker={setBlockerEnabled}
              onSetExtStrict={setStrictMode}
              onReconnectExt={reconnectExtension}
              onRequestRecovery={(mode, siteOrTask) =>
                setRecoveryModal({ open: true, mode, siteOrTask })
              }
            />
          ) : activeTab === 'habits' ? (
            <HabitsView
              scenarios={HABIT_SCENARIOS}
              records={state.habitRecords}
              onRecordAnswer={handleSaveHabitRecord}
              onResetHabits={handleResetHabits}
              labs={allLabs}
              evaluatorRecords={state.evaluatorRecords}
              shieldActive={shieldActive}
              onBlockedAttempt={(name) => recordBlockedEvent(name, 'Focus Shield Active')}
              onAddLab={handleAddLab}
              onSaveEvaluatorRecord={handleSaveEvaluatorRecord}
            />
          ) : (
            <ProgressView
              sessions={state.sessions}
              recoveryEvents={state.recoveryEvents ?? []}
              streakInfo={aiStreak}
              habitRecords={state.habitRecords}
              evaluatorRecords={state.evaluatorRecords}
              cognitiveAssessments={state.cognitiveAssessments}
              dependencyAssessments={state.dependencyAssessments}
              autonomyLevel={autonomyLevel}
              blockedAttemptsToday={blockedCountToday}
              usingSampleData={state.usingSampleData}
              onLoadSampleData={handleLoadSampleData}
              onLogAiUsed={() =>
                setRecoveryModal({ open: true, mode: 'self_report', siteOrTask: 'AI chat' })
              }
              onStartPractice={() => switchTab('learn')}
              onOpenAssessments={() => switchTab('assess')}
              onOpenHabits={() => switchTab('habits')}
              onOpenPrivacy={() => setPrivacyOpen(true)}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar (3 tabs: Learn, Shield, Me) */}
      <nav
        aria-label="Mobile navigation"
        className="print:hidden fixed bottom-0 left-0 right-0 z-40 grid h-16 grid-cols-3 items-center border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe lg:hidden dark:border-slate-800 dark:bg-[#10161D]/95"
      >
        {PRIMARY_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            (activeTab === item.key || (item.key === 'me' && (activeTab === 'assess' || activeTab === 'habits'))) &&
            !activeExercise;
          return (
            <button
              key={item.key}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => switchTab(item.key)}
              className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 transition-colors ${
                active
                  ? item.key === 'shield' && shieldActive
                    ? 'text-rose-700 dark:text-rose-400'
                    : 'text-teal-700 dark:text-teal-400'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="h-5 w-5" strokeWidth={active ? 2.25 : 1.75} aria-hidden="true" />
              <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <RecoveryModal
        open={recoveryModal.open}
        mode={recoveryModal.mode}
        siteOrTask={recoveryModal.siteOrTask}
        streakBefore={aiStreak.currentStreak}
        freezesAvailable={aiStreak.freezesRemaining}
        onClose={() => setRecoveryModal((prev) => ({ ...prev, open: false }))}
        onCompleteRecovery={handleCompleteRecovery}
        onStartTwoMinuteRedo={(activity) => handleStartTwoMinuteRedo(activity)}
      />

      <BlockedOverlayModal
        event={blockedModalEvent}
        remainingLabel={formatRemainingLabel(remainingSeconds)}
        blockedCountToday={blockedCountToday}
        onDismiss={() => setBlockedModalEvent(null)}
        onGoPractice={() => {
          setBlockedModalEvent(null);
          switchTab('learn');
        }}
      />

      <OfflineBanner />
      <XpToast toast={xpToast} />

      <PrivacyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} />

      <PWAInstallSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onOpenPrivacy={() => setPrivacyOpen(true)}
        theme={state.theme}
        onToggleTheme={handleToggleTheme}
        dailyGoal={state.dailyGoal}
        onChangeDailyGoal={handleChangeDailyGoal}
        onExportData={handleExportData}
        onLoadSampleData={handleLoadSampleData}
        onResetAll={handleResetAll}
        hasSessions={state.sessions.length > 0}
        usingSampleData={state.usingSampleData}
        authUser={user ? { displayName: user.displayName, email: user.email } : null}
        localAccount={state.localAccount ? { name: state.localAccount.name, email: state.localAccount.email } : null}
        authLoading={authLoading}
        syncError={syncError}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onUploadLocal={handleUploadLocal}
        localOnlyCount={localOnlyCount}
      />
    </div>
  );
}

function mergeById<T extends { id: string }>(primary: T[], secondary: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of primary) map.set(item.id, item);
  for (const item of secondary) {
    if (!map.has(item.id)) map.set(item.id, item);
  }
  return Array.from(map.values());
}

function mergeHabits(primary: HabitQuizRecord[], secondary: HabitQuizRecord[]): HabitQuizRecord[] {
  const map = new Map<string, HabitQuizRecord>();
  for (const item of primary) map.set(item.scenarioId, item);
  for (const item of secondary) {
    if (!map.has(item.scenarioId)) map.set(item.scenarioId, item);
  }
  return Array.from(map.values());
}
