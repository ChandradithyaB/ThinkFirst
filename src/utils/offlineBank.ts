// Zero-dependency offline Socratic coach bank & input validator.
// Kept free of runtime imports so both Node (`server.ts`) and Vite/Vitest can import it directly.

export type CoachDomain =
  | 'Critical Reasoning'
  | 'Problem Solving'
  | 'Creative Ideation'
  | 'Memory & Recall'
  | 'Independent Writing';

export type CoachMode = 'hint' | 'explain' | 'critique' | 'logic_check';

export const COACH_DOMAINS: CoachDomain[] = [
  'Critical Reasoning',
  'Problem Solving',
  'Creative Ideation',
  'Memory & Recall',
  'Independent Writing',
];

export interface OfflineMentorReply {
  guidance: string;
  guidingQuestion: string;
  conceptFocus: string;
  habitNote: string;
  offlineCoach: true;
  notice: string;
}

export interface OfflineEvaluationReply {
  reasoningScore: number;
  strengths: string[];
  blindSpots: string[];
  retentionQuestion: string;
  encouragement: string;
  offlineCoach: true;
  notice: string;
}

export interface OfflineExerciseReply {
  title: string;
  domain: CoachDomain;
  prompt: string;
  thinkingGoal: string;
  soloTargetWords: number;
  estimatedMinutes: number;
  recallPrompt: string;
  difficulty: 'Foundational' | 'Intermediate' | 'Stretch';
  offlineCoach: true;
  notice: string;
}

export const OFFLINE_COACH_NOTICE =
  'Coach is taking a break — showing an offline Socratic hint so you can keep thinking.';

export const MIN_ATTEMPT_CHARS = 5;
export const MAX_ATTEMPT_CHARS = 4000;
export const MIN_SOLO_SUBMIT_WORDS = 8;

const VALID_MODES = new Set<CoachMode>(['hint', 'explain', 'critique', 'logic_check']);

export function validateAttemptInput(input: {
  exercisePrompt?: unknown;
  studentAttempt?: unknown;
  mode?: unknown;
  minChars?: number;
}): { ok: true; prompt: string; attempt: string; mode: CoachMode } | { ok: false; error: string } {
  const prompt = typeof input.exercisePrompt === 'string' ? input.exercisePrompt.trim().slice(0, 2000) : '';
  const attempt =
    typeof input.studentAttempt === 'string' ? input.studentAttempt.trim().slice(0, MAX_ATTEMPT_CHARS) : '';
  const minChars = typeof input.minChars === 'number' ? input.minChars : MIN_ATTEMPT_CHARS;

  if (!prompt) {
    return { ok: false, error: 'Missing exercise prompt. Please reopen the exercise and try again.' };
  }
  if (attempt.length < minChars) {
    return { ok: false, error: 'Please write your own initial attempt before asking for guidance.' };
  }
  const mode =
    typeof input.mode === 'string' && VALID_MODES.has(input.mode as CoachMode)
      ? (input.mode as CoachMode)
      : 'hint';

  return { ok: true, prompt, attempt, mode };
}

function countWordsSimple(text: string): number {
  const cleaned = text.trim();
  return cleaned ? cleaned.split(/\s+/).length : 0;
}

const DOMAIN_HINTS: Record<
  CoachDomain,
  Record<CoachMode, { guidance: string; guidingQuestion: string; conceptFocus: string; habitNote: string }>
> = {
  'Critical Reasoning': {
    hint: {
      guidance:
        'Pick the single strongest claim in your draft and test it against the opposite point of view. Look for any assumption you treated as obvious without stating it.',
      guidingQuestion: 'What evidence would make someone who disagrees with you pause and reconsider?',
      conceptFocus: 'Assumption Testing',
      habitNote: 'Stress-testing your own claim first keeps you in charge of the argument.',
    },
    explain: {
      guidance:
        'Strong reasoning separates correlation (two things appearing together) from causation (one directly driving the other). Check which kind of link your draft uses.',
      guidingQuestion: 'Which step in your reasoning could be caused by a third factor you did not mention?',
      conceptFocus: 'Cause vs. Correlation',
      habitNote: 'Naming the mental model yourself builds deeper transfer than reading a summary.',
    },
    critique: {
      guidance:
        'You have a clear starting claim, which is the hardest part. Notice where a reader might ask "why?" or "how do we know?" and sharpen that sentence first.',
      guidingQuestion: 'Which sentence in your draft relies the most on opinion rather than specific support?',
      conceptFocus: 'Evidence Density',
      habitNote: 'Revising one weak link yourself beats letting an AI rewrite the paragraph.',
    },
    logic_check: {
      guidance:
        'Trace your draft as "Claim -> Reason -> Conclusion." Check whether your conclusion is broader than what your reasons actually prove.',
      guidingQuestion: 'If your main reason turned out to be only half true, would your conclusion still hold?',
      conceptFocus: 'Scope Check',
      habitNote: 'Catching your own logical leaps trains critical reading everywhere.',
    },
  },
  'Problem Solving': {
    hint: {
      guidance:
        'Break the problem into the smallest piece you already know how to solve, and list what constraints cannot move. Often one ignored constraint reveals the next step.',
      guidingQuestion: 'What is the one variable or constraint that limits your options most right now?',
      conceptFocus: 'Constraint Mapping',
      habitNote: 'Sketching constraints on your own prevents jumping to generic AI templates.',
    },
    explain: {
      guidance:
        'Working backward helps when the forward path feels crowded: picture a finished, workable outcome and identify the immediate step right before it.',
      guidingQuestion: 'If the problem were already solved cleanly, what would the very last step have been?',
      conceptFocus: 'Backward Planning',
      habitNote: 'Practicing decomposition makes tough assignments feel manageable solo.',
    },
    critique: {
      guidance:
        'Your approach aims straight at the goal. Check whether you tested at least one alternative option or edge case where your plan might break.',
      guidingQuestion: 'What is the most realistic failure point in your current plan, and how would you catch it early?',
      conceptFocus: 'Failure-Mode Review',
      habitNote: 'Spotting edge cases yourself builds real judgment.',
    },
    logic_check: {
      guidance:
        'Verify that each step in your sequence uses only information you actually have at that moment, without skipping hidden setup work.',
      guidingQuestion: 'Which step in your plan assumes something that is not yet guaranteed?',
      conceptFocus: 'Step Dependencies',
      habitNote: 'Checking dependencies helps you verify AI plans instead of trusting them blindly.',
    },
  },
  'Creative Ideation': {
    hint: {
      guidance:
        'Your first idea is usually the most familiar one — keep it, then force a quick twist by changing one rule, audience, or constraint.',
      guidingQuestion: 'What happens if you keep the core goal but flip your main constraint completely?',
      conceptFocus: 'Constraint Flip',
      habitNote: 'Original angles stick better when they come from your own curiosity first.',
    },
    explain: {
      guidance:
        'Fresh ideas often blend two familiar worlds: take a pattern from a hobby, sport, or everyday place you know well and test it inside this prompt.',
      guidingQuestion: 'How would someone from a completely different field solve this exact situation?',
      conceptFocus: 'Cross-Domain Analogy',
      habitNote: 'Borrowing analogies from your own life gives your work a voice no AI owns.',
    },
    critique: {
      guidance:
        'You have real momentum in your draft. Circle the single most concrete, specific detail — readers remember concrete images far more than broad themes.',
      guidingQuestion: 'Which phrase sounds safest or most familiar, and how could you swap it for something specific?',
      conceptFocus: 'Concrete Specificity',
      habitNote: 'Editing out safe clichés sharpens your personal style.',
    },
    logic_check: {
      guidance:
        'Creativity still needs a clear through-line. Check whether a stranger reading your idea would understand who it helps and why it feels different.',
      guidingQuestion: 'In one plain sentence, what makes your idea noticeably different from the obvious option?',
      conceptFocus: 'Clarity of Hook',
      habitNote: 'Explaining your angle in one sentence proves you actually own the idea.',
    },
  },
  'Memory & Recall': {
    hint: {
      guidance:
        'Before checking notes, pull one anchor fact, date, or mechanism from memory and build outward by asking what comes right before and after it.',
      guidingQuestion: 'What is the one core term or rule you are surest about right now?',
      conceptFocus: 'Anchor Retrieval',
      habitNote: 'Effortful recall strengthens memory far more than re-reading an AI explanation.',
    },
    explain: {
      guidance:
        'Active recall works because retrieving a half-remembered idea forces your brain to rebuild the pathway. Even an imperfect guess boosts later retention.',
      guidingQuestion: 'How would you explain this concept to a younger student using zero jargon?',
      conceptFocus: 'Plain-Language Recall',
      habitNote: 'Testing yourself first makes studying faster in the long run.',
    },
    critique: {
      guidance:
        'Good job getting your recalled version down first. Spot the exact gap where your memory went fuzzy — that gap is your highest-value study target.',
      guidingQuestion: 'Which specific link between ideas felt fuzziest as you wrote that draft?',
      conceptFocus: 'Gap Detection',
      habitNote: 'Targeting fuzzy gaps beats reviewing everything evenly.',
    },
    logic_check: {
      guidance:
        'Check whether your recalled explanation actually connects cause and effect, or just lists terms side by side without linking them.',
      guidingQuestion: 'Pick two key ideas in your draft: what exact arrow connects the first to the second?',
      conceptFocus: 'Relational Linking',
      habitNote: 'Linking terms in your own words stops memorization from fading overnight.',
    },
  },
  'Independent Writing': {
    hint: {
      guidance:
        'Read your opening sentence alone and ask what promise it makes to the reader. Keep every remaining line pointing directly back to that promise.',
      guidingQuestion: 'If you had to cut your draft down to its single strongest sentence, which one stays?',
      conceptFocus: 'Focus & Thesis',
      habitNote: 'Drafting your own opening protects your voice and clarity.',
    },
    explain: {
      guidance:
        'Strong writing follows a simple rhythm: state a clear point, show a concrete example, then briefly explain why that example matters.',
      guidingQuestion: 'Where in your draft would one short real-world example make your point instantly clear?',
      conceptFocus: 'Point-Example-Why',
      habitNote: 'Using your own examples makes your writing noticeably more authentic.',
    },
    critique: {
      guidance:
        'Your draft already moves forward cleanly. Look for long sentences doing two jobs at once and try splitting one to add punch and clarity.',
      guidingQuestion: 'Which sentence made you stumble slightly when reading it back in your head?',
      conceptFocus: 'Sentence Clarity',
      habitNote: 'Trimming your own sentences teaches rhythm faster than AI paraphrasing.',
    },
    logic_check: {
      guidance:
        'Check your transitions: does each new sentence clearly follow from the one right before it, or is there a jump the reader has to guess?',
      guidingQuestion: 'What single connecting word or idea bridges your first half to your second half?',
      conceptFocus: 'Flow & Transitions',
      habitNote: 'Smoothing transitions yourself keeps the argument unmistakably yours.',
    },
  },
};

export function getOfflineMentorHint(
  domain: string,
  mode: CoachMode = 'hint',
  notice = OFFLINE_COACH_NOTICE
): OfflineMentorReply {
  const safeDomain: CoachDomain = COACH_DOMAINS.includes(domain as CoachDomain)
    ? (domain as CoachDomain)
    : 'Critical Reasoning';
  const safeMode: CoachMode = VALID_MODES.has(mode) ? mode : 'hint';
  const entry = DOMAIN_HINTS[safeDomain][safeMode];
  return {
    ...entry,
    offlineCoach: true,
    notice,
  };
}

export function evaluateAttemptOffline(params: {
  studentAttempt: string;
  hintsUsed: number;
  confidenceBefore: number;
  confidenceAfter: number;
  notice?: string;
}): OfflineEvaluationReply {
  const words = countWordsSimple(params.studentAttempt);
  const sentenceCount = params.studentAttempt
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter(Boolean).length;
  const hasReasoningMarkers = /\b(because|therefore|however|although|evidence|for example|first|next|if)\b/i.test(
    params.studentAttempt
  );

  // Deterministic self-reflection heuristic (capped 35-92, clearly labeled offline estimate)
  let score = 48;
  if (words >= 20) score += 10;
  if (words >= 40) score += 10;
  if (words >= 60) score += 6;
  if (sentenceCount >= 2) score += 6;
  if (hasReasoningMarkers) score += 8;
  if (params.hintsUsed === 0) score += 6;
  else score -= Math.min(12, params.hintsUsed * 3);
  score = Math.max(35, Math.min(92, Math.round(score)));

  const strengths: string[] = [
    `You drafted ${words} words of your own reasoning before saving.`,
  ];
  if (hasReasoningMarkers) {
    strengths.push('You used connecting language (such as reasons, contrasts, or examples) to link ideas.');
  } else if (params.hintsUsed === 0) {
    strengths.push('You completed this attempt independently without requesting coaching hints.');
  } else {
    strengths.push('You engaged with guiding questions instead of asking for a finished answer.');
  }

  const blindSpots: string[] = [];
  if (words < 35) {
    blindSpots.push('Add one concrete example or counter-point to push your reasoning past a quick summary.');
  } else {
    blindSpots.push('Double-check one assumption a skeptical classmate might challenge first.');
  }
  if (!hasReasoningMarkers) {
    blindSpots.push('Try linking claims explicitly with "because", "however", or "for example".');
  }

  return {
    reasoningScore: score,
    strengths,
    blindSpots,
    retentionQuestion: 'Without looking back at your draft, what was the main reason supporting your conclusion?',
    encouragement:
      'Self-reflection estimate generated offline — your effort drafting first is saved on this device.',
    offlineCoach: true,
    notice: params.notice ?? 'Offline review shown because the coach is taking a break right now.',
  };
}

export const OFFLINE_EXERCISE_BANK: Record<CoachDomain, Omit<OfflineExerciseReply, 'offlineCoach' | 'notice'>> = {
  'Critical Reasoning': {
    title: 'Headlines vs. Real Causes',
    domain: 'Critical Reasoning',
    prompt:
      'A school newsletter reports that students who carry reusable water bottles score 9% higher on math quizzes and recommends giving free bottles to raise grades. Explain what else could explain this link and how you would test whether bottles actually help.',
    thinkingGoal: 'Separate correlation from causation and propose a simple fair test.',
    soloTargetWords: 40,
    estimatedMinutes: 4,
    recallPrompt: 'In one sentence, what third factor could explain both habits?',
    difficulty: 'Foundational',
  },
  'Problem Solving': {
    title: 'Plan a 3-Day Study Sprint',
    domain: 'Problem Solving',
    prompt:
      'You have two big quizzes in 72 hours, one club meeting tomorrow, and only 90 free minutes each evening. Outline your exact plan for what to study first, what to skip, and how you will check whether you are ready.',
    thinkingGoal: 'Prioritize under real time constraints without over-planning.',
    soloTargetWords: 45,
    estimatedMinutes: 4,
    recallPrompt: 'What rule helped you decide which topic goes first?',
    difficulty: 'Foundational',
  },
  'Creative Ideation': {
    title: 'Fix a Boring Group Project',
    domain: 'Creative Ideation',
    prompt:
      'Your class has to present the history of a neighborhood landmark, and every group usually reads bullet points from slides. Sketch one fresh format that gets classmates participating in under 3 minutes with zero budget.',
    thinkingGoal: 'Generate an original format by working inside tight constraints.',
    soloTargetWords: 40,
    estimatedMinutes: 4,
    recallPrompt: 'What makes your format memorable compared to regular slides?',
    difficulty: 'Foundational',
  },
  'Memory & Recall': {
    title: 'Teach It Without Notes',
    domain: 'Memory & Recall',
    prompt:
      'Pick one concept you learned in class this week (any subject). Explain it from memory as if texting a friend who missed class, including one simple example and one common mistake to avoid.',
    thinkingGoal: 'Retrieve and organize a real idea cleanly without notes or AI.',
    soloTargetWords: 45,
    estimatedMinutes: 4,
    recallPrompt: 'Which part felt fuzziest when explaining it from memory?',
    difficulty: 'Intermediate',
  },
  'Independent Writing': {
    title: 'One Sharp Paragraph',
    domain: 'Independent Writing',
    prompt:
      'Should schools keep a strict phone-free hour during lunch or let students decide? Write one tight paragraph taking a clear stance, backing it up with one concrete reason, and addressing one objection fairly.',
    thinkingGoal: 'Write a focused claim, reason, and counterclaim in your own voice.',
    soloTargetWords: 45,
    estimatedMinutes: 5,
    recallPrompt: 'What objection did you address, and how did you answer it?',
    difficulty: 'Intermediate',
  },
};

export function getOfflineExercise(
  weakestDomain: string,
  notice = 'Loaded a ready-to-go drill from the offline bank while the coach takes a break.'
): OfflineExerciseReply {
  const safeDomain: CoachDomain = COACH_DOMAINS.includes(weakestDomain as CoachDomain)
    ? (weakestDomain as CoachDomain)
    : 'Critical Reasoning';
  return {
    ...OFFLINE_EXERCISE_BANK[safeDomain],
    offlineCoach: true,
    notice,
  };
}
