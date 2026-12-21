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

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '100kb' }));

// Lightweight in-memory rate limiter for AI endpoints (protects API key quota from abuse)
const RATE_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const MAX_REQUESTS_PER_WINDOW = 20;
const BURST_WINDOW_MS = 60 * 1000; // 1 minute
const MAX_REQUESTS_PER_BURST = 6;
const ipHits = new Map<string, number[]>();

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

function aiGuard(req: express.Request, res: express.Response, next: express.NextFunction) {
  if (!isAllowedOrigin(req)) {
    res.status(403).json({ error: 'Cross-site requests to AI coaching routes are not allowed.' });
    return;
  }
  const now = Date.now();
  const key = req.ip || req.socket.remoteAddress || 'unknown';
  const prev = (ipHits.get(key) ?? []).filter((ts) => now - ts < RATE_WINDOW_MS);
  const recentBurst = prev.filter((ts) => now - ts < BURST_WINDOW_MS);

  if (recentBurst.length >= MAX_REQUESTS_PER_BURST) {
    res.setHeader('Retry-After', '60');
    res.status(429).json({ error: 'Please wait a minute before sending another AI coaching request.' });
    return;
  }
  if (prev.length >= MAX_REQUESTS_PER_WINDOW) {
    res.setHeader('Retry-After', '600');
    res.status(429).json({ error: 'AI coaching limit reached for this session. Try again in a few minutes.' });
    return;
  }
  prev.push(now);
  ipHits.set(key, prev);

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

app.post('/api/mentor', aiGuard, async (req, res) => {
  try {
    const { exerciseTitle, exercisePrompt, domain, studentAttempt, mode, previousGuidance } = req.body ?? {};
    if (!exercisePrompt || !studentAttempt || typeof studentAttempt !== 'string' || studentAttempt.trim().length < 5) {
      res.status(400).json({ error: 'Please write your own initial attempt before asking for guidance.' });
      return;
    }
    const validModes = new Set(['hint', 'explain', 'critique', 'logic_check']);
    const safeMode = validModes.has(mode) ? mode : 'hint';
    const result = await runSocraticMentor({
      exerciseTitle: clampString(exerciseTitle, 'Independent Exercise', 140),
      exercisePrompt: clampString(exercisePrompt, '', 2000),
      domain: clampString(domain, 'Critical Reasoning', 60),
      studentAttempt: clampString(studentAttempt, '', 4000),
      mode: safeMode,
      previousGuidance: Array.isArray(previousGuidance)
        ? previousGuidance.slice(-5).map((g) => clampString(g, '', 800)).filter(Boolean)
        : [],
    });
    res.json(result);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/evaluate-attempt', aiGuard, async (req, res) => {
  try {
    const { exerciseTitle, exercisePrompt, domain, studentAttempt, hintsUsed, confidenceBefore, confidenceAfter } =
      req.body ?? {};
    if (!exercisePrompt || !studentAttempt || typeof studentAttempt !== 'string' || studentAttempt.trim().length < 5) {
      res.status(400).json({ error: 'Please write your response before submitting for feedback.' });
      return;
    }
    const result = await evaluateStudentAttempt({
      exerciseTitle: clampString(exerciseTitle, 'Independent Exercise', 140),
      exercisePrompt: clampString(exercisePrompt, '', 2000),
      domain: clampString(domain, 'Critical Reasoning', 60),
      studentAttempt: clampString(studentAttempt, '', 4000),
      hintsUsed: clampNumber(hintsUsed, 0, 0, 50),
      confidenceBefore: clampNumber(confidenceBefore, 3, 1, 5),
      confidenceAfter: clampNumber(confidenceAfter, 3, 1, 5),
    });
    res.json(result);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/generate-exercise', aiGuard, async (req, res) => {
  try {
    const { weakestDomain, autonomyLevel, pastTitles } = req.body ?? {};
    const result = await generateTargetedExercise({
      weakestDomain: clampString(weakestDomain, 'Critical Reasoning', 60),
      autonomyLevel: clampString(autonomyLevel, 'Balanced', 60),
      pastTitles: Array.isArray(pastTitles)
        ? pastTitles.slice(-15).map((t) => clampString(t, '', 140)).filter(Boolean)
        : [],
    });
    res.json(result);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/generate-evaluator-lab', aiGuard, async (req, res) => {
  try {
    const { topic } = req.body ?? {};
    const result = await generateEvaluatorLab(clampString(topic, 'everyday reasoning and study skills', 150));
    res.json(result);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/download-android-source', (_req, res) => {
  const androidDir = path.resolve(__dirname, 'android-native');
  if (!fs.existsSync(androidDir)) {
    res.status(404).json({ error: 'Native Android project folder not found.' });
    return;
  }
  try {
    const zipBuffer = buildDirectoryZip(androidDir, 'ThinkFirst-Android-Shield');
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="ThinkFirst-Android-Shield.zip"');
    res.setHeader('Content-Length', String(zipBuffer.length));
    res.send(zipBuffer);
  } catch (err) {
    console.error('Failed to build Android source zip:', err);
    res.status(500).json({ error: 'Could not package Android project.' });
  }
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
    res.setHeader('Content-Length', String(zipBuffer.length));
    res.send(zipBuffer);
  } catch (err) {
    console.error('Failed to build Chrome extension zip:', err);
    res.status(500).json({ error: 'Could not package Chrome extension.' });
  }
});

app.get('/api/download-full-app', (_req, res) => {
  const rootDir = __dirname;
  const skippedDirs = new Set(['node_modules', 'dist', 'dev-dist', '.git', '.aistudio']);
  try {
    const zipBuffer = buildDirectoryZip(rootDir, 'ThinkFirst-Complete-App', (relPath, isDir, name) => {
      if (isDir && (skippedDirs.has(name) || relPath === 'public/assets/aistudio')) {
        return true;
      }
      if (!isDir) {
        if (name === '.env' || (name.startsWith('.env.') && name !== '.env.example')) {
          return true;
        }
        if (name.endsWith('.log') || name.endsWith('.tmp') || name === '.DS_Store') {
          return true;
        }
      }
      return false;
    });
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="ThinkFirst-Complete-App.zip"');
    res.setHeader('Content-Length', String(zipBuffer.length));
    res.send(zipBuffer);
  } catch (err) {
    console.error('Failed to build complete app zip:', err);
    res.status(500).json({ error: 'Could not package complete app.' });
  }
});

async function startServer() {
  const port = Number(process.env.PORT ?? 3000);
  const distPath = path.resolve(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distPath);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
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
