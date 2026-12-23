import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AppState,
  EvaluatorLab,
  EvaluatorRecord,
  Exercise,
  HabitQuizRecord,
  MentorMode,
  SessionRecord,
  ThinkingDomain,
} from '../types';
import { THINKING_DOMAINS } from '../types';

const VALID_MODES = new Set<MentorMode>(['hint', 'explain', 'critique', 'logic_check']);

function safeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned || `id-${Date.now()}`;
}

function clampInt(val: number, min: number, max: number): number {
  const n = Math.round(Number(val) || 0);
  return Math.max(min, Math.min(max, n));
}

function sanitizeDomain(domain: string): ThinkingDomain {
  return THINKING_DOMAINS.includes(domain as ThinkingDomain)
    ? (domain as ThinkingDomain)
    : 'Critical Reasoning';
}

export async function ensureUserSettingsDoc(
  uid: string,
  displayName: string,
  dailyGoal: number,
  theme: 'light' | 'dark'
): Promise<{ dailyGoal: number; theme: 'light' | 'dark' }> {
  if (!db) return { dailyGoal, theme };
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        dailyGoal: clampInt(data.dailyGoal ?? dailyGoal, 1, 6),
        theme: data.theme === 'dark' ? 'dark' : 'light',
      };
    }
    await setDoc(ref, {
      ownerId: uid,
      displayName: displayName.slice(0, 80),
      dailyGoal: clampInt(dailyGoal, 1, 6),
      theme,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { dailyGoal, theme };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateCloudSettings(
  uid: string,
  updates: { dailyGoal?: number; theme?: 'light' | 'dark' }
): Promise<void> {
  if (!db) return;
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (typeof updates.dailyGoal === 'number') {
      payload.dailyGoal = clampInt(updates.dailyGoal, 1, 6);
    }
    if (updates.theme === 'light' || updates.theme === 'dark') {
      payload.theme = updates.theme;
    }
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchCloudState(uid: string): Promise<Partial<AppState>> {
  const result: Partial<AppState> = {};
  if (!db) return result;

  try {
    const sessionsRef = collection(db, 'users', uid, 'sessions');
    const sessionsSnap = await getDocs(query(sessionsRef, where('ownerId', '==', uid), limit(100)));
    result.sessions = sessionsSnap.docs
      .map((d) => {
        const x = d.data();
        return {
          id: d.id,
          exerciseId: String(x.exerciseId ?? 'ex-cr-01'),
          exerciseTitle: String(x.exerciseTitle ?? 'Exercise'),
          domain: sanitizeDomain(String(x.domain ?? 'Critical Reasoning')),
          completedAt: String(x.completedAt ?? new Date().toISOString()),
          durationSeconds: clampInt(x.durationSeconds, 0, 86400),
          draftText: String(x.draftText ?? ''),
          wordCount: clampInt(x.wordCount, 0, 5000),
          wordsBeforeFirstHint: clampInt(x.wordsBeforeFirstHint, 0, 5000),
          hintsUsed: clampInt(x.hintsUsed, 0, 20),
          modesUsed: Array.isArray(x.modesUsed)
            ? x.modesUsed.filter((m: unknown): m is MentorMode => VALID_MODES.has(m as MentorMode))
            : [],
          completedSolo: Boolean(x.completedSolo),
          confidenceBefore: clampInt(x.confidenceBefore, 1, 5),
          confidenceAfter: clampInt(x.confidenceAfter, 1, 5),
          recallNote: String(x.recallNote ?? ''),
          feedback:
            typeof x.reasoningScore === 'number'
              ? {
                  reasoningScore: x.reasoningScore,
                  strengths: [],
                  blindSpots: [],
                  retentionQuestion: '',
                  encouragement: '',
                }
              : undefined,
        } satisfies SessionRecord;
      })
      .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/sessions`);
  }

  try {
    const exRef = collection(db, 'users', uid, 'customExercises');
    const exSnap = await getDocs(query(exRef, where('ownerId', '==', uid), limit(50)));
    result.customExercises = exSnap.docs.map((d) => {
      const x = d.data();
      return {
        id: d.id,
        title: String(x.title ?? 'Targeted Drill'),
        domain: sanitizeDomain(String(x.domain ?? 'Critical Reasoning')),
        prompt: String(x.prompt ?? ''),
        thinkingGoal: String(x.thinkingGoal ?? ''),
        soloTargetWords: clampInt(x.soloTargetWords, 10, 200),
        estimatedMinutes: clampInt(x.estimatedMinutes, 1, 60),
        recallPrompt: String(x.recallPrompt ?? ''),
        difficulty:
          x.difficulty === 'Intermediate' || x.difficulty === 'Stretch' ? x.difficulty : 'Foundational',
        isPersonalized: Boolean(x.isPersonalized),
      } satisfies Exercise;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/customExercises`);
  }

  try {
    const labRef = collection(db, 'users', uid, 'customLabs');
    const labSnap = await getDocs(query(labRef, where('ownerId', '==', uid), limit(30)));
    result.customLabs = labSnap.docs.map((d) => {
      const x = d.data();
      return {
        id: d.id,
        title: String(x.title ?? 'Verification Lab'),
        topic: String(x.topic ?? 'General'),
        questionAsked: String(x.questionAsked ?? ''),
        aiResponseSentences: Array.isArray(x.aiResponseSentences) ? x.aiResponseSentences.map(String) : [],
        flawedIndices: Array.isArray(x.flawedIndices) ? x.flawedIndices.map(Number) : [],
        flawExplanations: Array.isArray(x.flawExplanations) ? x.flawExplanations : [],
        lessonSummary: String(x.lessonSummary ?? ''),
        isGenerated: true,
      } satisfies EvaluatorLab;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/customLabs`);
  }

  try {
    const habRef = collection(db, 'users', uid, 'habitRecords');
    const habSnap = await getDocs(query(habRef, where('ownerId', '==', uid), limit(50)));
    result.habitRecords = habSnap.docs.map((d) => {
      const x = d.data();
      return {
        scenarioId: String(x.scenarioId ?? d.id),
        chosen:
          x.chosen === 'avoid' || x.chosen === 'guided' || x.chosen === 'appropriate' ? x.chosen : 'guided',
        isCorrect: Boolean(x.isCorrect),
        answeredAt: String(x.answeredAt ?? new Date().toISOString()),
      } satisfies HabitQuizRecord;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/habitRecords`);
  }

  try {
    const evalRef = collection(db, 'users', uid, 'evaluatorRecords');
    const evalSnap = await getDocs(query(evalRef, where('ownerId', '==', uid), limit(50)));
    result.evaluatorRecords = evalSnap.docs.map((d) => {
      const x = d.data();
      return {
        id: d.id,
        labId: String(x.labId ?? 'lab-01'),
        labTitle: String(x.labTitle ?? 'Lab'),
        completedAt: String(x.completedAt ?? new Date().toISOString()),
        selectedIndices: Array.isArray(x.selectedIndices) ? x.selectedIndices.map(Number) : [],
        correctCaught: clampInt(x.correctCaught, 0, 10),
        totalFlaws: clampInt(x.totalFlaws, 1, 10),
        falsePositives: clampInt(x.falsePositives, 0, 10),
        studentNote: String(x.studentNote ?? ''),
      } satisfies EvaluatorRecord;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/evaluatorRecords`);
  }

  return result;
}

export async function saveCloudSession(uid: string, record: SessionRecord): Promise<void> {
  if (!db || !auth?.currentUser) return;
  const sessionId = safeId(record.id);
  const path = `users/${uid}/sessions/${sessionId}`;
  try {
    const payload: Record<string, unknown> = {
      ownerId: uid,
      exerciseId: safeId(record.exerciseId),
      exerciseTitle: record.exerciseTitle.slice(0, 140),
      domain: sanitizeDomain(record.domain),
      completedAt: record.completedAt.slice(0, 40),
      durationSeconds: clampInt(record.durationSeconds, 0, 86400),
      draftText: record.draftText.slice(0, 4000),
      wordCount: clampInt(record.wordCount, 0, 5000),
      wordsBeforeFirstHint: clampInt(record.wordsBeforeFirstHint, 0, 5000),
      hintsUsed: clampInt(record.hintsUsed, 0, 20),
      modesUsed: record.modesUsed.filter((m) => VALID_MODES.has(m)).slice(0, 12),
      completedSolo: Boolean(record.completedSolo),
      confidenceBefore: clampInt(record.confidenceBefore, 1, 5),
      confidenceAfter: clampInt(record.confidenceAfter, 1, 5),
      recallNote: record.recallNote.slice(0, 600),
      createdAt: serverTimestamp(),
    };
    if (record.feedback && typeof record.feedback.reasoningScore === 'number') {
      payload.reasoningScore = clampInt(record.feedback.reasoningScore, 0, 100);
    }
    await setDoc(doc(db, 'users', uid, 'sessions', sessionId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveCloudExercise(uid: string, exercise: Exercise): Promise<void> {
  if (!db || !auth?.currentUser) return;
  const exId = safeId(exercise.id);
  const path = `users/${uid}/customExercises/${exId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'customExercises', exId), {
      ownerId: uid,
      title: exercise.title.slice(0, 140),
      domain: sanitizeDomain(exercise.domain),
      prompt: exercise.prompt.slice(0, 2000),
      thinkingGoal: exercise.thinkingGoal.slice(0, 300),
      soloTargetWords: clampInt(exercise.soloTargetWords, 10, 200),
      estimatedMinutes: clampInt(exercise.estimatedMinutes, 1, 60),
      recallPrompt: exercise.recallPrompt.slice(0, 400),
      difficulty:
        exercise.difficulty === 'Intermediate' || exercise.difficulty === 'Stretch'
          ? exercise.difficulty
          : 'Foundational',
      isPersonalized: Boolean(exercise.isPersonalized),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveCloudLab(uid: string, lab: EvaluatorLab): Promise<void> {
  if (!db || !auth?.currentUser) return;
  const labId = safeId(lab.id);
  const path = `users/${uid}/customLabs/${labId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'customLabs', labId), {
      ownerId: uid,
      title: lab.title.slice(0, 140),
      topic: lab.topic.slice(0, 80),
      questionAsked: lab.questionAsked.slice(0, 500),
      aiResponseSentences: lab.aiResponseSentences.slice(0, 8).map((s) => String(s).slice(0, 600)),
      flawedIndices: lab.flawedIndices.slice(0, 4).map((n) => clampInt(n, 0, 7)),
      flawExplanations: lab.flawExplanations.slice(0, 4).map((item) => ({
        index: clampInt(item.index, 0, 7),
        issueType: String(item.issueType ?? 'Logic issue').slice(0, 80),
        explanation: String(item.explanation ?? '').slice(0, 500),
      })),
      lessonSummary: lab.lessonSummary.slice(0, 500),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveCloudHabitRecord(uid: string, record: HabitQuizRecord): Promise<void> {
  if (!db || !auth?.currentUser) return;
  const scenId = safeId(record.scenarioId);
  const path = `users/${uid}/habitRecords/${scenId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'habitRecords', scenId), {
      ownerId: uid,
      scenarioId: scenId,
      chosen: record.chosen,
      isCorrect: Boolean(record.isCorrect),
      answeredAt: record.answeredAt.slice(0, 40),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveCloudEvaluatorRecord(uid: string, record: EvaluatorRecord): Promise<void> {
  if (!db || !auth?.currentUser) return;
  const recId = safeId(record.id);
  const path = `users/${uid}/evaluatorRecords/${recId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'evaluatorRecords', recId), {
      ownerId: uid,
      labId: safeId(record.labId),
      labTitle: record.labTitle.slice(0, 140),
      completedAt: record.completedAt.slice(0, 40),
      selectedIndices: record.selectedIndices.slice(0, 8).map((n) => clampInt(n, 0, 7)),
      correctCaught: clampInt(record.correctCaught, 0, 10),
      totalFlaws: clampInt(record.totalFlaws, 1, 10),
      falsePositives: clampInt(record.falsePositives, 0, 10),
      studentNote: record.studentNote.slice(0, 800),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteAllCloudHabits(uid: string, scenarioIds: string[]): Promise<void> {
  if (!db) return;
  for (const rawId of scenarioIds) {
    const scenId = safeId(rawId);
    const path = `users/${uid}/habitRecords/${scenId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'habitRecords', scenId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}

export async function deleteAllCloudUserData(uid: string, state: AppState): Promise<void> {
  if (!db) return;
  for (const s of state.sessions) {
    if (s.id.startsWith('sample-')) continue;
    try {
      await deleteDoc(doc(db, 'users', uid, 'sessions', safeId(s.id)));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${uid}/sessions/${safeId(s.id)}`);
    }
  }
  for (const e of state.customExercises) {
    try {
      await deleteDoc(doc(db, 'users', uid, 'customExercises', safeId(e.id)));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${uid}/customExercises/${safeId(e.id)}`);
    }
  }
  for (const l of state.customLabs) {
    try {
      await deleteDoc(doc(db, 'users', uid, 'customLabs', safeId(l.id)));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${uid}/customLabs/${safeId(l.id)}`);
    }
  }
  await deleteAllCloudHabits(
    uid,
    state.habitRecords.map((h) => h.scenarioId)
  );
  for (const r of state.evaluatorRecords) {
    try {
      await deleteDoc(doc(db, 'users', uid, 'evaluatorRecords', safeId(r.id)));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${uid}/evaluatorRecords/${safeId(r.id)}`);
    }
  }
}
