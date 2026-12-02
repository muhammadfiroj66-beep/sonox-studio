import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '25mb' }));

const ALLOWED_FAL_ENDPOINTS = new Set([
  'fal-ai/ace-step',
  'fal-ai/ace-step/audio-to-audio',
  'fal-ai/stable-audio-25/text-to-audio',
  'fal-ai/minimax/video-01',
  'fal-ai/kling-video/v3/pro/text-to-video',
  'fal-ai/ltx-video',
]);

// Server-side registry of queue.fal.run status/response URLs keyed by request_id (SSRF-safe)
const falJobRegistry = new Map<string, { statusUrl: string; responseUrl: string; endpoint: string }>();

function registerFalJob(requestId: string, statusUrl: string, responseUrl: string, endpoint: string) {
  if (falJobRegistry.size >= 500) {
    const oldestKey = falJobRegistry.keys().next().value;
    if (oldestKey) falJobRegistry.delete(oldestKey);
  }
  falJobRegistry.set(requestId, { statusUrl, responseUrl, endpoint });
}

function isSafeFalQueueUrl(rawUrl: unknown): rawUrl is string {
  if (typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' && parsed.hostname === 'queue.fal.run';
  } catch {
    return false;
  }
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getFalKey(req: express.Request): string {
  const headerKey = req.header('x-fal-key')?.trim();
  if (headerKey) return headerKey;
  const envKey = process.env.FAL_KEY?.trim();
  if (envKey) return envKey;
  return '';
}

app.post('/api/fal/submit', async (req, res) => {
  try {
    const falKey = getFalKey(req);
    if (!falKey) {
      return res.status(401).json({
        error: 'No fal.ai API key found. Open Settings (gear icon) and save your fal.ai API key.',
      });
    }

    const { endpoint, input } = req.body ?? {};
    if (typeof endpoint !== 'string' || !ALLOWED_FAL_ENDPOINTS.has(endpoint)) {
      return res.status(400).json({ error: 'Unsupported fal.ai model endpoint.' });
    }
    if (!input || typeof input !== 'object') {
      return res.status(400).json({ error: 'Invalid fal.ai request payload.' });
    }

    const falRes = await fetch(`https://queue.fal.run/${endpoint}`, {
      method: 'POST',
      headers: {
        Authorization: `Key ${falKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(input),
    });

    const data = (await falRes.json().catch(() => ({}))) as {
      request_id?: string;
      status?: string;
      queue_position?: number;
      status_url?: string;
      response_url?: string;
      detail?: string;
      message?: string;
      error?: string;
    };

    if (!falRes.ok) {
      const detail =
        data.detail || data.message || data.error || `fal.ai returned HTTP ${falRes.status}`;
      return res.status(falRes.status).json({ error: detail });
    }

    if (
      data.request_id &&
      isSafeFalQueueUrl(data.status_url) &&
      isSafeFalQueueUrl(data.response_url)
    ) {
      registerFalJob(data.request_id, data.status_url, data.response_url, endpoint);
    }

    return res.json({
      request_id: data.request_id,
      status: data.status,
      queue_position: data.queue_position,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to submit fal.ai generation job.';
    return res.status(500).json({ error: message });
  }
});

app.get('/api/fal/status', async (req, res) => {
  try {
    const falKey = getFalKey(req);
    if (!falKey) {
      return res.status(401).json({
        error: 'No fal.ai API key found. Open Settings and save your fal.ai API key.',
      });
    }

    const endpoint = typeof req.query.endpoint === 'string' ? req.query.endpoint : '';
    const requestId = typeof req.query.requestId === 'string' ? req.query.requestId : '';

    if (!ALLOWED_FAL_ENDPOINTS.has(endpoint)) {
      return res.status(400).json({ error: 'Unsupported fal.ai model endpoint.' });
    }
    if (!/^[a-zA-Z0-9_-]{8,128}$/.test(requestId)) {
      return res.status(400).json({ error: 'Invalid requestId.' });
    }

    const job = falJobRegistry.get(requestId);
    const baseModelPath = endpoint.split('/').slice(0, 2).join('/');
    const statusUrl =
      job && job.endpoint === endpoint
        ? job.statusUrl
        : `https://queue.fal.run/${baseModelPath}/requests/${requestId}/status`;
    const resultUrl =
      job && job.endpoint === endpoint
        ? job.responseUrl
        : `https://queue.fal.run/${baseModelPath}/requests/${requestId}`;

    const statusRes = await fetch(statusUrl, {
      headers: { Authorization: `Key ${falKey}` },
    });
    const statusData = (await statusRes.json().catch(() => ({}))) as {
      status?: string;
      detail?: string;
      error?: string;
      queue_position?: number;
    };

    if (!statusRes.ok) {
      return res.status(statusRes.status).json({
        error: statusData.detail || statusData.error || `fal.ai status check failed (${statusRes.status})`,
      });
    }

    if (statusData.status === 'COMPLETED') {
      const resultRes = await fetch(resultUrl, {
        headers: { Authorization: `Key ${falKey}` },
      });
      const resultData = await resultRes.json().catch(() => ({}));
      if (!resultRes.ok) {
        return res.status(resultRes.status).json({
          error:
            (resultData as { detail?: string; error?: string }).detail ||
            (resultData as { error?: string }).error ||
            'Failed to fetch completed fal.ai output.',
        });
      }
      falJobRegistry.delete(requestId);
      return res.json({ status: 'COMPLETED', data: resultData });
    }

    return res.json(statusData);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to poll fal.ai job.';
    return res.status(500).json({ error: message });
  }
});

app.post('/api/generate-scene', async (req, res) => {
  try {
    const { prompt, sceneTitle, sceneDesc, dialogueText, format } = req.body ?? {};
    const ai = getAiClient();

    const userContext = [
      `Production Format: ${format || 'Movie'}`,
      sceneTitle ? `Working Title: ${sceneTitle}` : '',
      sceneDesc ? `Setting: ${sceneDesc}` : '',
      dialogueText ? `Anchor Dialogue: ${dialogueText}` : '',
      prompt ? `Creative Prompt: ${prompt}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Develop a production-ready scene breakdown based on these inputs:\n${userContext}`,
      config: {
        systemInstruction:
          'You are a seasoned film director and dialogue writer fluent in Hindi, Hinglish, and English cinema. Create grounded, emotionally resonant scene breakdowns with natural dialogue (preserving the user language/Hinglish tone if provided), crisp camera direction, lighting mood, a background score cue, and 3 to 4 structured shots.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            sceneTitle: { type: Type.STRING },
            setting: { type: Type.STRING },
            cameraDirection: { type: Type.STRING },
            lightingMood: { type: Type.STRING },
            scoreCue: { type: Type.STRING },
            dialogueLines: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  character: { type: Type.STRING },
                  line: { type: Type.STRING },
                  emotion: { type: Type.STRING },
                },
                required: ['character', 'line', 'emotion'],
              },
            },
            shots: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  shotNumber: { type: Type.INTEGER },
                  framing: { type: Type.STRING },
                  movement: { type: Type.STRING },
                  durationSec: { type: Type.INTEGER },
                  visualNote: { type: Type.STRING },
                },
                required: ['shotNumber', 'framing', 'movement', 'durationSec', 'visualNote'],
              },
            },
          },
          required: [
            'sceneTitle',
            'setting',
            'cameraDirection',
            'lightingMood',
            'scoreCue',
            'dialogueLines',
            'shots',
          ],
        },
      },
    });

    const text = response.text?.trim();
    if (!text) {
      return res.status(502).json({ error: 'Empty response returned from Gemini.' });
    }
    return res.json(JSON.parse(text));
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to generate scene breakdown.';
    console.error('Error in /api/generate-scene:', err);
    return res.status(500).json({ error: message });
  }
});

app.post('/api/remix-plan', async (req, res) => {
  try {
    const { style, trackMode, fileName, prompt } = req.body ?? {};
    const ai = getAiClient();

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Design a ${trackMode || '4-Track'} audio mix and arrangement plan.\nStyle: ${style || 'Bollywood DJ Remix'}\nSource Audio: ${fileName || 'Vocal Recording'}\nArtist Notes: ${prompt || 'Modern punchy vocal-forward mix with rich low end.'}`,
      config: {
        systemInstruction:
          'You are an experienced music producer and mastering engineer. Return a practical mix arrangement with realistic BPM (between 72 and 140), musical key, concise producer mix notes, and 6 integer track gain levels (between 30 and 95) corresponding to: 1) Clean Vocals/Rap, 2) Beat/DJ Groove, 3) Bass & Tabla, 4) Synth & FX, 5) Backing Harmony, 6) Mastering & Echo.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            bpm: { type: Type.INTEGER },
            musicalKey: { type: Type.STRING },
            producerNotes: { type: Type.STRING },
            trackLevels: {
              type: Type.ARRAY,
              items: { type: Type.INTEGER },
            },
          },
          required: ['title', 'bpm', 'musicalKey', 'producerNotes', 'trackLevels'],
        },
      },
    });

    const text = response.text?.trim();
    if (!text) {
      return res.status(502).json({ error: 'Empty response returned from Gemini.' });
    }
    const parsed = JSON.parse(text);
    return res.json({
      ...parsed,
      groovePreset: style || 'Bollywood DJ Remix',
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to generate remix plan.';
    console.error('Error in /api/remix-plan:', err);
    return res.status(500).json({ error: message });
  }
});

app.post('/api/agent-chat', async (req, res) => {
  try {
    const { messages, context } = req.body ?? {};
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'Messages array is required.' });
    }

    const ai = getAiClient();
    const historyPrompt = messages
      .map((m: { role: string; text: string }) => `${m.role === 'user' ? 'Creator' : 'Director'}: ${m.text}`)
      .join('\n\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Current Studio Context:\n${context || 'None'}\n\nConversation:\n${historyPrompt}\n\nDirector:`,
      config: {
        systemInstruction:
          'You are the Creative Director inside SONOX Studio—helping independent musicians, rappers, and filmmakers craft Hindi, Hinglish, and English song lyrics, rap hooks, film dialogues, ad scripts, and 4-track/6-track mix ideas. Be concise, practical, and production-focused. Avoid fluff or robotic disclaimers. When writing lyrics or dialogue, format clearly so the creator can immediately copy or send it to the Film or Audio studio.',
      },
    });

    const reply = response.text?.trim();
    if (!reply) {
      return res.status(502).json({ error: 'Empty response returned from Gemini.' });
    }
    return res.json({ reply });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to reach AI Director.';
    console.error('Error in /api/agent-chat:', err);
    return res.status(500).json({ error: message });
  }
});

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SONOX Studio server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
