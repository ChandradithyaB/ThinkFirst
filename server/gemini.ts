import { GoogleGenAI } from '@google/genai';

const MODEL = 'gemini-helium';

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured. Please check your key in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function parseJsonSafe<T>(raw: string | undefined, fallbackLabel: string): T {
  const cleaned = (raw ?? '').trim();
  if (!cleaned) {
    throw new Error(`Empty response received from model while generating ${fallbackLabel}.`);
  }
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    throw new Error(`Could not parse structured response for ${fallbackLabel}. Please retry.`);
  }
}

export interface MentorRequestBody {
  exerciseTitle: string;
  exercisePrompt: string;
  domain: string;
  studentAttempt: string;
  mode: 'hint' | 'explain' | 'critique' | 'logic_check';
  previousGuidance?: string[];
}

export interface MentorResponseBody {
  guidance: string;
  guidingQuestion: string;
  conceptFocus: string;
  habitNote: string;
}

export async function runSocraticMentor(body: MentorRequestBody): Promise<MentorResponseBody> {
  const ai = getClient();

  const modeInstructions: Record<MentorRequestBody['mode'], string> = {
    hint: 'Give ONE concise nudge pointing toward the next thinking step or overlooked angle. Never reveal the answer, conclusion, or full outline.',
    explain: 'Briefly unpack the core underlying concept or mental model relevant to this problem, then hand control back to the student to apply it themselves.',
    critique: 'Identify one genuine strength in the student draft and one specific gap or weak assumption they can revise on their own.',
    logic_check: 'Check the student reasoning chain for leaps, missing evidence, contradictions, or alternative explanations without rewriting their argument.',
  };

  const priorContext =
    body.previousGuidance && body.previousGuidance.length > 0
      ? `Prior mentor notes already given:\n${body.previousGuidance.map((g, i) => `${i + 1}. ${g}`).join('\n')}`
      : 'This is the student’s first consultation on this exercise.';

  const interaction = await ai.interactions.create({
    model: MODEL,
    store: false,
    system_instruction:
      'You are a Socratic learning coach inside ThinkFirst, an app that rebuilds independent thinking and reduces AI dependency. ' +
      'ABSOLUTE RULE: Never give the final answer, write the finished solution, or complete the task for the student. ' +
      'Always respond warmly, concisely, and respectfully to the student’s own effort. Keep each field crisp for a mobile screen (1–3 short sentences). ' +
      modeInstructions[body.mode],
    input: [
      `Domain: ${body.domain}`,
      `Exercise Title: ${body.exerciseTitle}`,
      `Exercise Prompt: ${body.exercisePrompt}`,
      `Mode Requested: ${body.mode}`,
      priorContext,
      `Student's Own Draft Attempt:\n"""${body.studentAttempt}"""`,
      'Respond with JSON matching the schema.',
    ].join('\n\n'),
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          guidance: {
            type: 'string',
            description: 'Supportive Socratic guidance tailored directly to the student attempt without giving away the answer.',
          },
          guidingQuestion: {
            type: 'string',
            description: 'One sharp question the student should answer in their own words next.',
          },
          conceptFocus: {
            type: 'string',
            description: 'Short 2–5 word name of the reasoning skill or mental model being practiced.',
          },
          habitNote: {
            type: 'string',
            description: 'One brief sentence reinforcing healthy AI use (e.g., why checking logic beats asking for an answer).',
          },
        },
        required: ['guidance', 'guidingQuestion', 'conceptFocus', 'habitNote'],
      },
    },
  });

  return parseJsonSafe<MentorResponseBody>(interaction.output_text, 'mentor guidance');
}

export interface EvaluateAttemptRequestBody {
  exerciseTitle: string;
  exercisePrompt: string;
  domain: string;
  studentAttempt: string;
  hintsUsed: number;
  confidenceBefore: number;
  confidenceAfter: number;
}

export interface EvaluateAttemptResponseBody {
  reasoningScore: number;
  strengths: string[];
  blindSpots: string[];
  retentionQuestion: string;
  encouragement: string;
}

export async function evaluateStudentAttempt(
  body: EvaluateAttemptRequestBody
): Promise<EvaluateAttemptResponseBody> {
  const ai = getClient();

  const interaction = await ai.interactions.create({
    model: MODEL,
    store: false,
    system_instruction:
      'You evaluate a student’s independent thinking submission in ThinkFirst. ' +
      'Assess clarity of logic, originality, completeness, and independent effort—not perfection. ' +
      'Keep feedback concise, specific, and mobile-friendly. Score reasoningScore as an integer from 1 to 100 based strictly on reasoning quality in the draft.',
    input: [
      `Domain: ${body.domain}`,
      `Exercise: ${body.exerciseTitle}`,
      `Prompt: ${body.exercisePrompt}`,
      `Hints Consulted: ${body.hintsUsed}`,
      `Self-Confidence: ${body.confidenceBefore}/5 before -> ${body.confidenceAfter}/5 after`,
      `Student Submission:\n"""${body.studentAttempt}"""`,
      'Return structured JSON feedback including one active-recall retentionQuestion the student could answer from memory tomorrow.',
    ].join('\n\n'),
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          reasoningScore: { type: 'integer', description: 'Score from 1 to 100 evaluating independent reasoning quality.' },
          strengths: {
            type: 'array',
            items: { type: 'string' },
            description: '2 concise specific strengths found in the student draft.',
          },
          blindSpots: {
            type: 'array',
            items: { type: 'string' },
            description: '1–2 specific areas to sharpen next time.',
          },
          retentionQuestion: {
            type: 'string',
            description: 'One short active-recall question to revisit later without notes or AI.',
          },
          encouragement: {
            type: 'string',
            description: 'One grounded, authentic sentence acknowledging the student’s independent effort.',
          },
        },
        required: ['reasoningScore', 'strengths', 'blindSpots', 'retentionQuestion', 'encouragement'],
      },
    },
  });

  return parseJsonSafe<EvaluateAttemptResponseBody>(interaction.output_text, 'attempt feedback');
}

export interface GeneratedExerciseBody {
  title: string;
  domain: string;
  prompt: string;
  thinkingGoal: string;
  soloTargetWords: number;
  estimatedMinutes: number;
  recallPrompt: string;
  difficulty: 'Foundational' | 'Intermediate' | 'Stretch';
}

export async function generateTargetedExercise(params: {
  weakestDomain: string;
  autonomyLevel: string;
  pastTitles: string[];
}): Promise<GeneratedExerciseBody> {
  const ai = getClient();

  const interaction = await ai.interactions.create({
    model: MODEL,
    store: false,
    system_instruction:
      'You design realistic, engaging, bite-sized independent thinking exercises for students using ThinkFirst on Android. ' +
      'Make the prompt concrete, relatable to everyday study or life, and solvable purely through reasoning without needing web search or AI. ' +
      'Avoid duplicating any past exercise titles.',
    input: [
      `Target Weakest Domain: ${params.weakestDomain}`,
      `Current Autonomy Level: ${params.autonomyLevel}`,
      `Avoid repeating these titles: ${params.pastTitles.slice(-10).join(', ') || 'None yet'}`,
      'Create one personalized drill that builds confidence in doing this skill independently before consulting AI.',
    ].join('\n\n'),
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Short, inviting 3–6 word exercise title.' },
          domain: { type: 'string', description: 'Exact domain name provided.' },
          prompt: { type: 'string', description: 'Clear 2–4 sentence scenario or challenge for the student to think through.' },
          thinkingGoal: { type: 'string', description: 'One short line stating the exact reasoning habit being rebuilt.' },
          soloTargetWords: { type: 'integer', description: 'Suggested solo draft word target between 30 and 85.' },
          estimatedMinutes: { type: 'integer', description: 'Estimated duration in minutes between 3 and 8.' },
          recallPrompt: { type: 'string', description: 'One sentence prompting the student to summarize their key takeaway from memory.' },
          difficulty: {
            type: 'string',
            enum: ['Foundational', 'Intermediate', 'Stretch'],
            description: 'Appropriate difficulty for the autonomy level.',
          },
        },
        required: [
          'title',
          'domain',
          'prompt',
          'thinkingGoal',
          'soloTargetWords',
          'estimatedMinutes',
          'recallPrompt',
          'difficulty',
        ],
      },
    },
  });

  return parseJsonSafe<GeneratedExerciseBody>(interaction.output_text, 'personalized drill');
}

export interface GeneratedEvaluatorLabBody {
  title: string;
  topic: string;
  questionAsked: string;
  aiResponseSentences: string[];
  flawedIndices: number[];
  flawExplanations: Array<{
    index: number;
    issueType: string;
    explanation: string;
  }>;
  lessonSummary: string;
}

export async function generateEvaluatorLab(topic: string): Promise<GeneratedEvaluatorLabBody> {
  const ai = getClient();

  const interaction = await ai.interactions.create({
    model: MODEL,
    store: false,
    system_instruction:
      'You create "Spot the Flaw" critical verification exercises that teach students NOT to blindly trust AI-generated text. ' +
      'Write a realistic, confident-sounding 5-sentence AI answer to a student question, intentionally embedding EXACTLY 2 subtle but genuinely flawed sentences ' +
      '(such as a false cause-effect leap, an overgeneralization, a subtle math/logic slip, or an unsupported statistic). ' +
      'Do NOT make the flaws cartoonishly obvious—make them feel like real plausible AI mistakes students actually encounter. ' +
      'Keep flawedIndices strictly matching the 0-based indices inside aiResponseSentences.',
    input: `Create a fresh critical verification lab about: ${topic || 'science, history, study skills, or everyday statistics'}.`,
    generation_config: { thinking_level: 'medium' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Short 3–6 word title.' },
          topic: { type: 'string', description: 'Subject area label (1–2 words).' },
          questionAsked: { type: 'string', description: 'The question a student asked an AI tool.' },
          aiResponseSentences: {
            type: 'array',
            items: { type: 'string' },
            description: 'Exactly 5 distinct clear sentences forming the AI-generated answer.',
          },
          flawedIndices: {
            type: 'array',
            items: { type: 'integer' },
            description: 'Exactly 2 zero-based indices referencing the flawed sentences.',
          },
          flawExplanations: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                index: { type: 'integer' },
                issueType: { type: 'string', description: 'e.g. Logical leap, Unsupported claim, Calculation slip, False equivalence' },
                explanation: { type: 'string', description: 'Concise explanation of why a student should question or verify this sentence.' },
              },
              required: ['index', 'issueType', 'explanation'],
            },
          },
          lessonSummary: { type: 'string', description: 'One concise takeaway about evaluating AI claims.' },
        },
        required: [
          'title',
          'topic',
          'questionAsked',
          'aiResponseSentences',
          'flawedIndices',
          'flawExplanations',
          'lessonSummary',
        ],
      },
    },
  });

  return parseJsonSafe<GeneratedEvaluatorLabBody>(interaction.output_text, 'verification lab');
}

export function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (lower.includes('api_key') || lower.includes('permission_denied') || lower.includes('403') || lower.includes('not configured')) {
    return {
      status: 403,
      message: 'Please check that your Gemini API key is configured in Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message: 'AI mentor quota is temporarily reached. Please retry in a moment or check Settings > Secrets.',
    };
  }
  return {
    status: 500,
    message: raw || 'Unable to reach the Socratic mentor right now.',
  };
}
