import { randomToken, SessionClaims, signJwt, verifyJwt } from './crypto';

export interface Env {
  APP_NAME: string;
  GEMINI_DEFAULT_MODEL: string;
  COHERE_DEFAULT_MODEL: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GEMINI_API_KEY?: string;
  COHERE_API_KEY?: string;
  SESSION_SECRET?: string;
}

interface OAuthStatePayload {
  clientState: string;
  callbackPort: number;
  nonce: string;
  exp: number;
}

const ALLOWED_GEMINI_MODELS = new Set([
  'gemini-2.5-flash',
  'gemini-2.0-flash',
  'gemini-1.5-flash',
  'gemini-2.5-flash-image',
  'gemini-2.0-flash-exp-image-generation',
]);

const ALLOWED_COHERE_MODELS = new Set(['north-mini-code-1.0']);

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const existing = rateBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    if (rateBuckets.size > 5000) rateBuckets.clear();
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (existing.count >= maxRequests) return false;
  existing.count += 1;
  return true;
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function htmlResponse(html: string, status = 200): Response {
  return new Response(html, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
    },
  });
}

function getClientIp(request: Request): string {
  return request.headers.get('cf-connecting-ip') || 'unknown';
}

async function authenticateRequest(request: Request, env: Env): Promise<SessionClaims | null> {
  const secret = env.SESSION_SECRET?.trim();
  if (!secret) return null;
  const authHeader = request.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;
  return verifyJwt<SessionClaims>(token, secret);
}

async function readBoundedJson<T>(request: Request, maxBytes: number): Promise<T | null> {
  const contentLength = Number(request.headers.get('content-length') || '0');
  if (contentLength > maxBytes) return null;
  const text = await request.text();
  if (text.length > maxBytes) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;
    const ip = getClientIp(request);

    // ── Health ──────────────────────────────────────────────────────────────
    if (request.method === 'GET' && path === '/health') {
      return jsonResponse({
        ok: true,
        service: 'hodow-ia-api',
        googleOAuthConfigured: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
        geminiConfigured: Boolean(env.GEMINI_API_KEY),
        cohereConfigured: Boolean(env.COHERE_API_KEY),
      });
    }

    // ── 1. OAuth Start ───────────────────────────────────────────────────────
    // Genera la URL de Google con redirect_uri = http://127.0.0.1:PORT/callback
    // Google acepta loopback en cualquier cliente OAuth sin necesidad de registrar el puerto exacto.
    if (request.method === 'GET' && path === '/auth/google/start') {
      if (!checkRateLimit(`oauth-start:${ip}`, 20, 60_000)) {
        return htmlResponse('<h1>Demasiadas solicitudes</h1><p>Espera un minuto e intenta de nuevo.</p>', 429);
      }

      const clientId = env.GOOGLE_CLIENT_ID?.trim();
      const sessionSecret = env.SESSION_SECRET?.trim();
      if (!clientId || !env.GOOGLE_CLIENT_SECRET?.trim() || !sessionSecret) {
        return jsonResponse({ ok: false, error: 'OAUTH_NOT_CONFIGURED' }, 503);
      }

      const callbackPort = Number(url.searchParams.get('callback_port') || '0');
      const clientState = (url.searchParams.get('state') || '').trim();
      if (!Number.isInteger(callbackPort) || callbackPort < 1024 || callbackPort > 65535 || !clientState) {
        return jsonResponse({ ok: false, error: 'INVALID_CALLBACK_PARAMS' }, 400);
      }

      // Firmamos el state para que /auth/google/exchange lo pueda verificar
      const signedState = await signJwt<OAuthStatePayload>(
        {
          clientState,
          callbackPort,
          nonce: randomToken(12),
          exp: Math.floor(Date.now() / 1000) + 600,
        },
        sessionSecret
      );

      // redirect_uri = loopback directo — Google lo acepta sin registrarlo
      const redirectUri = `http://127.0.0.1:${callbackPort}/callback`;

      const googleAuthUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      googleAuthUrl.searchParams.set('client_id', clientId);
      googleAuthUrl.searchParams.set('redirect_uri', redirectUri);
      googleAuthUrl.searchParams.set('response_type', 'code');
      googleAuthUrl.searchParams.set('scope', 'openid email profile');
      googleAuthUrl.searchParams.set('state', signedState);
      googleAuthUrl.searchParams.set('prompt', 'select_account');

      return Response.redirect(googleAuthUrl.toString(), 302);
    }

    // ── 2. OAuth Exchange ────────────────────────────────────────────────────
    // Electron recibe el code de Google directamente y llama este endpoint
    // para intercambiarlo por un JWT de sesión (client_secret nunca sale del Worker).
    if (request.method === 'POST' && path === '/auth/google/exchange') {
      if (!checkRateLimit(`oauth-exchange:${ip}`, 10, 60_000)) {
        return jsonResponse({ ok: false, error: 'RATE_LIMITED' }, 429);
      }

      const sessionSecret = env.SESSION_SECRET?.trim();
      const clientId = env.GOOGLE_CLIENT_ID?.trim();
      const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim();
      if (!sessionSecret || !clientId || !clientSecret) {
        return jsonResponse({ ok: false, error: 'OAUTH_NOT_CONFIGURED' }, 503);
      }

      const body = await readBoundedJson<{
        code?: string;
        state?: string;
        port?: number;
      }>(request, 8_000);

      if (!body?.code || !body?.state || !body?.port) {
        return jsonResponse({ ok: false, error: 'MISSING_PARAMS' }, 400);
      }

      // Verificar state firmado
      const statePayload = await verifyJwt<OAuthStatePayload>(body.state, sessionSecret);
      if (!statePayload) {
        return jsonResponse({ ok: false, error: 'INVALID_STATE' }, 400);
      }

      const redirectUri = `http://127.0.0.1:${body.port}/callback`;

      // Intercambiar code por access_token (client_secret solo en el Worker)
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          code: body.code,
          grant_type: 'authorization_code',
          redirect_uri: redirectUri,
        }).toString(),
      });

      if (!tokenRes.ok) {
        return jsonResponse({ ok: false, error: 'TOKEN_EXCHANGE_FAILED', status: tokenRes.status }, 502);
      }

      const tokenJson = (await tokenRes.json()) as { access_token?: string };
      if (!tokenJson.access_token) {
        return jsonResponse({ ok: false, error: 'MISSING_ACCESS_TOKEN' }, 502);
      }

      // Obtener info del usuario
      const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${tokenJson.access_token}` },
      });
      if (!userRes.ok) {
        return jsonResponse({ ok: false, error: 'USERINFO_FAILED' }, 502);
      }

      const userInfo = (await userRes.json()) as { sub?: string; email?: string; name?: string };

      const now = Math.floor(Date.now() / 1000);
      const sessionToken = await signJwt<SessionClaims>(
        {
          sub: userInfo.sub || userInfo.email || randomToken(8),
          email: userInfo.email || '',
          name: userInfo.name || (userInfo.email ? userInfo.email.split('@')[0] : 'Google User'),
          provider: 'google',
          iat: now,
          exp: now + 60 * 60 * 24 * 30, // 30 días
        },
        sessionSecret
      );

      return jsonResponse({
        ok: true,
        token: sessionToken,
        name: userInfo.name || '',
        email: userInfo.email || '',
      });
    }

    // ── 3. Protected AI Endpoints ────────────────────────────────────────────
    if (request.method === 'POST' && path.startsWith('/api/ai/')) {
      const session = await authenticateRequest(request, env);
      if (!session) {
        return jsonResponse(
          { ok: false, error: 'UNAUTHORIZED', message: 'Inicia sesión con Google para usar los modelos IA.' },
          401
        );
      }

      const rateKey = `ai:${session.sub}:${ip}`;
      if (!checkRateLimit(rateKey, 35, 60_000)) {
        return jsonResponse(
          { ok: false, error: 'RATE_LIMITED', message: 'Límite de peticiones alcanzado. Espera un momento.' },
          429
        );
      }

      // 3a. Cohere Chat Proxy
      if (path === '/api/ai/cohere') {
        const cohereKey = env.COHERE_API_KEY?.trim();
        if (!cohereKey) return jsonResponse({ ok: false, error: 'COHERE_NOT_CONFIGURED' }, 503);

        const body = await readBoundedJson<{
          model?: string;
          messages?: Array<{ role: string; content: string }>;
        }>(request, 250_000);

        if (!body || !Array.isArray(body.messages) || body.messages.length === 0 || body.messages.length > 50) {
          return jsonResponse({ ok: false, error: 'INVALID_PAYLOAD' }, 400);
        }

        const model = ALLOWED_COHERE_MODELS.has(body.model || '')
          ? body.model!
          : env.COHERE_DEFAULT_MODEL || 'north-mini-code-1.0';

        const resp = await fetch('https://api.cohere.com/v2/chat', {
          method: 'POST',
          headers: { Authorization: `Bearer ${cohereKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ model, messages: body.messages }),
        });

        if (!resp.ok) return jsonResponse({ ok: false, error: 'UPSTREAM_ERROR', status: resp.status }, resp.status);
        return jsonResponse({ ok: true, data: await resp.json() });
      }

      // 3b. Gemini generateContent Proxy
      if (path === '/api/ai/gemini') {
        const geminiKey = env.GEMINI_API_KEY?.trim();
        if (!geminiKey) return jsonResponse({ ok: false, error: 'GEMINI_NOT_CONFIGURED' }, 503);

        const body = await readBoundedJson<{
          model?: string;
          payload?: Record<string, unknown>;
        }>(request, 18 * 1024 * 1024);

        if (!body || !body.payload || typeof body.payload !== 'object') {
          return jsonResponse({ ok: false, error: 'INVALID_PAYLOAD' }, 400);
        }

        const model = ALLOWED_GEMINI_MODELS.has(body.model || '')
          ? body.model!
          : env.GEMINI_DEFAULT_MODEL || 'gemini-2.5-flash';

        const upstreamUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`;
        const resp = await fetch(upstreamUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body.payload),
        });

        if (!resp.ok) return jsonResponse({ ok: false, error: 'UPSTREAM_ERROR', status: resp.status }, resp.status);
        return jsonResponse({ ok: true, data: await resp.json() });
      }

      // 3c. Imagen 3 Proxy
      if (path === '/api/ai/imagen') {
        const geminiKey = env.GEMINI_API_KEY?.trim();
        if (!geminiKey) return jsonResponse({ ok: false, error: 'GEMINI_NOT_CONFIGURED' }, 503);

        const body = await readBoundedJson<{ prompt?: string }>(request, 10_000);
        const prompt = body?.prompt?.trim();
        if (!prompt || prompt.length > 1000) {
          return jsonResponse({ ok: false, error: 'INVALID_PROMPT' }, 400);
        }

        const upstreamUrl = `https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict?key=${encodeURIComponent(geminiKey)}`;
        const resp = await fetch(upstreamUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ instances: [{ prompt }], parameters: { sampleCount: 1, aspectRatio: '1:1' } }),
        });

        if (!resp.ok) return jsonResponse({ ok: false, error: 'UPSTREAM_ERROR', status: resp.status }, resp.status);
        return jsonResponse({ ok: true, data: await resp.json() });
      }
    }

    return jsonResponse({ ok: false, error: 'NOT_FOUND' }, 404);
  },
};
