import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import { GoogleGenAI, ThinkingLevel, type Content } from '@google/genai';
import { generateLocalFallbackNpcReply } from './src/game/npcAi';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

interface RawHistoryTurn {
  role?: unknown;
  text?: unknown;
}

interface NpcChatRequestBody {
  npcId?: unknown;
  npcName?: unknown;
  systemInstruction?: unknown;
  message?: unknown;
  speedMode?: unknown;
  history?: unknown;
}

function isTransientApiError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const status = (err as { status?: number }).status;
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  const msg = err instanceof Error ? err.message : String(err);
  return /429|503|rate limit|high demand|temporarily unavailable|ECONNRESET|ETIMEDOUT/i.test(msg);
}

function sanitizeHistory(raw: unknown): Content[] {
  if (!Array.isArray(raw)) return [];
  const trimmed = raw.slice(-18);
  const out: Content[] = [];

  for (const item of trimmed) {
    if (!item || typeof item !== 'object') continue;
    const turn = item as RawHistoryTurn;
    if (turn.role !== 'user' && turn.role !== 'model') continue;
    if (typeof turn.text !== 'string') continue;
    const text = turn.text.trim().slice(0, 2500);
    if (!text) continue;

    if (out.length === 0 && turn.role !== 'user') continue;

    const prev = out[out.length - 1];
    if (prev && prev.role === turn.role && prev.parts?.[0]?.text) {
      prev.parts[0].text = `${prev.parts[0].text}\n${text}`;
    } else {
      out.push({ role: turn.role, parts: [{ text }] });
    }
  }

  if (out.length > 0 && out[out.length - 1].role === 'user') {
    out.pop();
  }

  return out;
}

async function generateNpcReplyWithRetry(params: {
  apiKey: string;
  model: string;
  thinkingLevel: ThinkingLevel;
  systemInstruction: string;
  history: Content[];
  message: string;
}): Promise<string> {
  const ai = new GoogleGenAI({
    apiKey: params.apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const maxAttempts = 2;
  let lastError: unknown;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const chat = ai.chats.create({
        model: params.model,
        history: params.history,
        config: {
          systemInstruction: params.systemInstruction,
          thinkingConfig: { thinkingLevel: params.thinkingLevel },
        },
      });
      const response = await chat.sendMessage({ message: params.message });
      const text = response.text?.trim() ?? '';
      if (!text) {
        throw new Error('Model returned an empty reply.');
      }
      return text;
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts - 1 && isTransientApiError(err)) {
        await new Promise((resolve) => setTimeout(resolve, 350));
        continue;
      }
      throw err;
    }
  }

  throw lastError instanceof Error ? lastError : new Error('NPC chat request failed.');
}

function formatUpstreamErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string } };
    if (parsed?.error?.message) {
      return parsed.error.message.slice(0, 220);
    }
  } catch {
    // raw is plain text
  }
  return raw ? raw.slice(0, 220) : 'Unable to reach Gemini NPC service right now.';
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
    res.json({ ok: true, geminiConfigured });
  });

  app.post('/api/npc-chat', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as NpcChatRequestBody;

    const npcName = typeof body.npcName === 'string' ? body.npcName.trim() : '';
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    const systemInstruction =
      typeof body.systemInstruction === 'string' ? body.systemInstruction.trim() : '';
    const speedMode = body.speedMode === 'fast' ? 'fast' : 'standard';

    if (!npcName || npcName.length > 80) {
      res.status(400).json({ error: 'Invalid NPC target name.', code: 'INVALID_INPUT' });
      return;
    }
    if (!message || message.length > 1200) {
      res.status(400).json({
        error: 'Message must be between 1 and 1200 characters.',
        code: 'INVALID_INPUT',
      });
      return;
    }
    if (!systemInstruction || systemInstruction.length > 4000) {
      res.status(400).json({
        error: 'Invalid NPC persona instruction.',
        code: 'INVALID_INPUT',
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim() ?? '';
    if (!apiKey) {
      const reply = generateLocalFallbackNpcReply(npcName, systemInstruction, message);
      res.json({ reply, model: 'local-sf-engine' });
      return;
    }

    const primaryModel = speedMode === 'fast' ? 'gemini-3.1-flash-lite' : 'gemini-4-hydrogen';
    const primaryThinking =
      speedMode === 'fast' ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW;
    const history = sanitizeHistory(body.history);

    try {
      const reply = await generateNpcReplyWithRetry({
        apiKey,
        model: primaryModel,
        thinkingLevel: primaryThinking,
        systemInstruction,
        history,
        message,
      });

      res.json({ reply, model: primaryModel });
    } catch (primaryErr) {
      // Fall back to gemini-3.1-flash-lite if Standard Hydrogen hits transient capacity spikes
      if (primaryModel !== 'gemini-3.1-flash-lite' && isTransientApiError(primaryErr)) {
        try {
          const fallbackReply = await generateNpcReplyWithRetry({
            apiKey,
            model: 'gemini-3.1-flash-lite',
            thinkingLevel: ThinkingLevel.MINIMAL,
            systemInstruction,
            history,
            message,
          });
          res.json({ reply: fallbackReply, model: 'gemini-3.1-flash-lite' });
          return;
        } catch {
          // Fall through to deterministic local NPC reply
        }
      }

      if (isTransientApiError(primaryErr)) {
        const localReply = generateLocalFallbackNpcReply(npcName, systemInstruction, message);
        res.json({ reply: localReply, model: 'local-sf-engine' });
        return;
      }

      const status =
        primaryErr &&
        typeof primaryErr === 'object' &&
        typeof (primaryErr as { status?: number }).status === 'number'
          ? (primaryErr as { status: number }).status
          : 502;
      const safeStatus = status >= 400 && status < 600 ? status : 502;
      const errMessage = formatUpstreamErrorMessage(primaryErr);

      res.status(safeStatus).json({
        error: `Local NPC comms error: ${errMessage}`,
        code: 'UPSTREAM_ERROR',
      });
    }
  });

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.use(async (req: Request, res: Response, next) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      try {
        const indexPath = path.resolve(__dirname, 'index.html');
        const template = await fs.readFile(indexPath, 'utf-8');
        const html = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Bayline: San Francisco server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Bayline server:', err);
  process.exit(1);
});
