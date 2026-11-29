import { ApiConfig, getAuthToken } from './config';

function isUsableCustomKey(key?: string): boolean {
  const k = (key || '').trim();
  return k.length > 10 && k !== 'MY_GEMINI_API_KEY' && k !== 'PLACEHOLDER_KEY_FOR_BUILD';
}

export function hasAiAccess(customGeminiApiKey?: string): boolean {
  return Boolean(getAuthToken()) || isUsableCustomKey(customGeminiApiKey);
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 45_000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function createHttpError(status: number, message: string): Error & { status?: number } {
  const err = new Error(message) as Error & { status?: number };
  err.status = status;
  return err;
}

export async function callGeminiApi(
  model: string,
  payload: Record<string, unknown>,
  customGeminiApiKey?: string
): Promise<unknown> {
  if (isUsableCustomKey(customGeminiApiKey)) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(customGeminiApiKey!.trim())}`;
    const resp = await fetchWithTimeout(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!resp.ok) throw createHttpError(resp.status, `HTTP ${resp.status}`);
    return resp.json();
  }

  const token = getAuthToken();
  if (!token) {
    throw createHttpError(401, 'Inicia sesión con Google para usar HoDow IA.');
  }

  const resp = await fetchWithTimeout(`${ApiConfig.BACKEND_URL}/api/ai/gemini`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ model, payload }),
  });

  if (!resp.ok) {
    throw createHttpError(resp.status, `HTTP ${resp.status}`);
  }
  const envelope = (await resp.json()) as { ok?: boolean; data?: unknown };
  return envelope.data;
}

export async function callCohereApi(
  model: string,
  messages: Array<{ role: string; content: string }>
): Promise<unknown | null> {
  const token = getAuthToken();
  if (!token) return null;

  const resp = await fetchWithTimeout(`${ApiConfig.BACKEND_URL}/api/ai/cohere`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ model, messages }),
  });

  if (!resp.ok) {
    return null;
  }
  const envelope = (await resp.json()) as { ok?: boolean; data?: unknown };
  return envelope.data ?? null;
}

export async function callImagenApi(
  prompt: string,
  customGeminiApiKey?: string
): Promise<unknown | null> {
  if (isUsableCustomKey(customGeminiApiKey)) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict?key=${encodeURIComponent(customGeminiApiKey!.trim())}`;
    const resp = await fetchWithTimeout(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        instances: [{ prompt }],
        parameters: { sampleCount: 1, aspectRatio: '1:1' },
      }),
    });
    if (!resp.ok) return null;
    return resp.json();
  }

  const token = getAuthToken();
  if (!token) return null;

  const resp = await fetchWithTimeout(`${ApiConfig.BACKEND_URL}/api/ai/imagen`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ prompt }),
  });

  if (!resp.ok) return null;
  const envelope = (await resp.json()) as { ok?: boolean; data?: unknown };
  return envelope.data ?? null;
}
