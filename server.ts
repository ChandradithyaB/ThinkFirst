import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  evaluateStudentAttempt,
  formatGeminiError,
  generateEvaluatorLab,
  generateTargetedExercise,
  runSocraticMentor,
} from './server/gemini.ts';
import { buildDirectoryZip } from './server/zip.ts';
import {
  evaluateAttemptOffline,
  getOfflineExercise,
  getOfflineMentorHint,
  validateAttemptInput,
} from './src/utils/offlineBank.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '100kb' }));

// Lightweight in-memory rate limiter + global daily cap (protects API key quota for public guest access)
const RATE_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const MAX_REQUESTS_PER_WINDOW = 20;
const BURST_WINDOW_MS = 60 * 1000; // 1 minute
const MAX_REQUESTS_PER_BURST = 6;
const MAX_GLOBAL_GEMINI_CALLS_PER_DAY = Math.max(1, Number(process.env.GEMINI_DAILY_CAP) || 150);
const GEMINI_TIMEOUT_MS = 12000;
const ipHits = new Map<string, number[]>();

let dailyCapDate = new Date().toISOString().slice(0, 10);
let dailyGeminiCalls = 0;

function checkAndIncrementDailyCap(): boolean {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== dailyCapDate) {
    dailyCapDate = today;
    dailyGeminiCalls = 0;
  }
  if (dailyGeminiCalls >= MAX_GLOBAL_GEMINI_CALLS_PER_DAY) {
    return false;
  }
  dailyGeminiCalls += 1;
  return true;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Coach response timed out.')), ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

function isAllowedOrigin(req: express.Request): boolean {
  const origin = req.get('origin');
  if (!origin) return true; // Non-browser clients / same-origin requests without Origin header
  try {
    const parsed = new URL(origin);
    const reqHost = (req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
    if (reqHost && parsed.host === reqHost) return true;
    if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') return true;
    return false;
  } catch {
    return false;
  }
}

interface GuardedRequest extends express.Request {
  coachFallbackNotice?: string;
}

function aiGuard(req: GuardedRequest, res: express.Response, next: express.NextFunction) {
  if (!isAllowedOrigin(req)) {
    res.status(403).json({ error: 'Cross-site requests to AI coaching routes are not allowed.' });
    return;
  }
  const now = Date.now();
  const key = req.ip || req.socket.remoteAddress || 'unknown';
  const prev = (ipHits.get(key) ?? []).filter((ts) => now - ts < RATE_WINDOW_MS);
  const recentBurst = prev.filter((ts) => now - ts < BURST_WINDOW_MS);

  if (recentBurst.length >= MAX_REQUESTS_PER_BURST || prev.length >= MAX_REQUESTS_PER_WINDOW) {
    res.setHeader('Retry-After', '60');
    req.coachFallbackNotice = 'Coach is taking a break, try again in a minute — showing an offline Socratic hint.';
    next();
    return;
  }

  prev.push(now);
  ipHits.set(key, prev);

  if (!checkAndIncrementDailyCap()) {
    req.coachFallbackNotice = 'Daily live coach quota reached — using the built-in offline coach for today.';
    next();
    return;
  }

  // Periodically prune stale IP buckets
  if (ipHits.size > 500) {
    for (const [ip, hits] of ipHits.entries()) {
      const fresh = hits.filter((ts) => now - ts < RATE_WINDOW_MS);
      if (fresh.length === 0) ipHits.delete(ip);
      else ipHits.set(ip, fresh);
    }
  }
  next();
}

function clampString(val: unknown, fallback: string, maxLen: number): string {
  const s = typeof val === 'string' ? val.trim() : '';
  return (s || fallback).slice(0, maxLen);
}

function clampNumber(val: unknown, fallback: number, min: number, max: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

app.post('/api/mentor', aiGuard, async (req: GuardedRequest, res) => {
  const { exerciseTitle, exercisePrompt, domain, studentAttempt, mode, previousGuidance } = req.body ?? {};
  const validated = validateAttemptInput({ exercisePrompt, studentAttempt, mode });
  if (!validated.ok) {
    res.status(400).json({ error: validated.error });
    return;
  }
  const safeDomain = clampString(domain, 'Critical Reasoning', 60);

  if (req.coachFallbackNotice) {
    res.json(getOfflineMentorHint(safeDomain, validated.mode, req.coachFallbackNotice));
    return;
  }

  try {
    const result = await withTimeout(
      runSocraticMentor({
        exerciseTitle: clampString(exerciseTitle, 'Independent Exercise', 140),
        exercisePrompt: validated.prompt,
        domain: safeDomain,
        studentAttempt: validated.attempt,
        mode: validated.mode,
        previousGuidance: Array.isArray(previousGuidance)
          ? previousGuidance.slice(-5).map((g) => clampString(g, '', 800)).filter(Boolean)
          : [],
      }),
      GEMINI_TIMEOUT_MS
    );
    res.json(result);
  } catch (err) {
    const formatted = formatGeminiError(err);
    const notice =
      formatted.status === 429
        ? 'Coach is taking a break, try again in a minute — showing an offline Socratic hint.'
        : 'Live coach is unavailable right now — showing an offline Socratic hint.';
    res.json(getOfflineMentorHint(safeDomain, validated.mode, notice));
  }
});

app.post('/api/evaluate-attempt', aiGuard, async (req: GuardedRequest, res) => {
  const { exerciseTitle, exercisePrompt, domain, studentAttempt, hintsUsed, confidenceBefore, confidenceAfter } =
    req.body ?? {};
  const validated = validateAttemptInput({ exercisePrompt, studentAttempt });
  if (!validated.ok) {
    res.status(400).json({ error: 'Please write your response before submitting for feedback.' });
    return;
  }
  const safeDomain = clampString(domain, 'Critical Reasoning', 60);
  const safeHints = clampNumber(hintsUsed, 0, 0, 50);
  const safeConfBefore = clampNumber(confidenceBefore, 3, 1, 5);
  const safeConfAfter = clampNumber(confidenceAfter, 3, 1, 5);

  if (req.coachFallbackNotice) {
    res.json(
      evaluateAttemptOffline({
        studentAttempt: validated.attempt,
        hintsUsed: safeHints,
        confidenceBefore: safeConfBefore,
        confidenceAfter: safeConfAfter,
        notice: req.coachFallbackNotice,
      })
    );
    return;
  }

  try {
    const result = await withTimeout(
      evaluateStudentAttempt({
        exerciseTitle: clampString(exerciseTitle, 'Independent Exercise', 140),
        exercisePrompt: validated.prompt,
        domain: safeDomain,
        studentAttempt: validated.attempt,
        hintsUsed: safeHints,
        confidenceBefore: safeConfBefore,
        confidenceAfter: safeConfAfter,
      }),
      GEMINI_TIMEOUT_MS
    );
    res.json(result);
  } catch (err) {
    const formatted = formatGeminiError(err);
    const notice =
      formatted.status === 429
        ? 'Coach is taking a break, try again in a minute — showing an offline self-reflection estimate.'
        : 'Live coach is unavailable right now — showing an offline self-reflection estimate.';
    res.json(
      evaluateAttemptOffline({
        studentAttempt: validated.attempt,
        hintsUsed: safeHints,
        confidenceBefore: safeConfBefore,
        confidenceAfter: safeConfAfter,
        notice,
      })
    );
  }
});

app.post('/api/generate-exercise', aiGuard, async (req: GuardedRequest, res) => {
  const { weakestDomain, autonomyLevel, pastTitles } = req.body ?? {};
  const safeDomain = clampString(weakestDomain, 'Critical Reasoning', 60);

  if (req.coachFallbackNotice) {
    res.json(getOfflineExercise(safeDomain, req.coachFallbackNotice));
    return;
  }

  try {
    const result = await withTimeout(
      generateTargetedExercise({
        weakestDomain: safeDomain,
        autonomyLevel: clampString(autonomyLevel, 'Balanced', 60),
        pastTitles: Array.isArray(pastTitles)
          ? pastTitles.slice(-15).map((t) => clampString(t, '', 140)).filter(Boolean)
          : [],
      }),
      GEMINI_TIMEOUT_MS
    );
    res.json(result);
  } catch (err) {
    const formatted = formatGeminiError(err);
    const notice =
      formatted.status === 429
        ? 'Coach is taking a break, try again in a minute — loaded a drill from the offline bank.'
        : 'Live coach is unavailable right now — loaded a drill from the offline bank.';
    res.json(getOfflineExercise(safeDomain, notice));
  }
});

app.post('/api/generate-evaluator-lab', aiGuard, async (req: GuardedRequest, res) => {
  if (req.coachFallbackNotice) {
    res.status(429).json({
      error: 'Coach is taking a break, try again in a minute. Meanwhile, practice the built-in labs below!',
    });
    return;
  }
  try {
    const { topic } = req.body ?? {};
    const result = await withTimeout(
      generateEvaluatorLab(clampString(topic, 'everyday reasoning and study skills', 150)),
      GEMINI_TIMEOUT_MS
    );
    res.json(result);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/download-chrome-extension', (_req, res) => {
  const extDir = path.resolve(__dirname, 'chrome-extension');
  if (!fs.existsSync(extDir)) {
    res.status(404).json({ error: 'Chrome extension folder not found.' });
    return;
  }
  try {
    const zipBuffer = buildDirectoryZip(extDir, 'ThinkFirst-Chrome-Extension');
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="ThinkFirst-Chrome-Extension.zip"');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Length', String(zipBuffer.length));
    res.send(zipBuffer);
  } catch (err) {
    console.error('Failed to build Chrome extension zip:', err);
    res.status(500).json({ error: 'Could not package Chrome extension.' });
  }
});

async function startServer() {
  const port = Number(process.env.PORT ?? 3000);
  const distPath = path.resolve(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distPath);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use((req, res, next) => {
      if (req.path !== '/@vite/client') {
        next();
        return;
      }
      const origEnd = res.end.bind(res);
      res.end = ((chunk?: unknown, encoding?: BufferEncoding, cb?: () => void) => {
        if (typeof chunk === 'string' || Buffer.isBuffer(chunk)) {
          const text = typeof chunk === 'string' ? chunk : chunk.toString('utf-8');
          const patched = text.replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR disabled in hosted preview */'
          );
          if (patched !== text) {
            res.setHeader('Content-Length', String(Buffer.byteLength(patched, 'utf-8')));
            return origEnd(patched, 'utf-8', cb);
          }
        }
        return origEnd(chunk as string, encoding as BufferEncoding, cb);
      }) as typeof res.end;
      next();
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`ThinkFirst server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
