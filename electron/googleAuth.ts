import * as crypto from 'crypto';
import * as http from 'http';
import { BrowserWindow, shell } from 'electron';
import { ApiConfig, AppSettings, authenticateLocalAccount } from './config';

export interface GoogleOAuthResult {
  ok: boolean;
  needsManualFallback?: boolean;
  error?: string;
  settings?: AppSettings;
}

function base64UrlEncode(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const CALLBACK_SUCCESS_HTML = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>HoDow IA Desk — Google Auth</title>
  <style>
    body { margin:0; height:100vh; display:flex; align-items:center; justify-content:center;
      background:#09090B; color:#F3F3F3; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif; }
    .card { text-align:center; padding:32px 36px; border-radius:20px; background:#141519;
      border:1px solid rgba(255,255,255,0.08); box-shadow:0 24px 64px rgba(0,0,0,0.6); max-width:380px; }
    h1 { font-size:18px; margin:0 0 8px; }
    p { font-size:13.5px; color:#A0A0A6; margin:0; line-height:1.5; }
  </style>
</head>
<body>
  <div class="card">
    <h1>✅ Sesión iniciada con Google</h1>
    <p>Ya puedes cerrar esta pestaña y volver a HoDow IA Desk.</p>
  </div>
</body>
</html>`;

const CALLBACK_ERROR_HTML = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>HoDow IA Desk — Error</title>
  <style>
    body { margin:0; height:100vh; display:flex; align-items:center; justify-content:center;
      background:#09090B; color:#F3F3F3; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif; }
    .card { text-align:center; padding:32px 36px; border-radius:20px; background:#141519;
      border:1px solid rgba(255,255,255,0.08); box-shadow:0 24px 64px rgba(0,0,0,0.6); max-width:380px; }
    h1 { font-size:18px; margin:0 0 8px; color:#F87171; }
    p { font-size:13.5px; color:#A0A0A6; margin:0; line-height:1.5; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Error de autenticación</h1>
    <p>Cierra esta pestaña y vuelve a HoDow IA Desk para intentarlo de nuevo.</p>
  </div>
</body>
</html>`;

let activeCancelFn: ((reason?: string) => void) | null = null;

export function cancelGoogleOAuthFlow(): void {
  if (activeCancelFn) {
    activeCancelFn('AUTH_CANCELLED');
  }
}

export async function startGoogleOAuthFlow(
  mainWindow?: BrowserWindow | null
): Promise<GoogleOAuthResult> {
  const backendUrl = ApiConfig.BACKEND_URL.trim();
  if (!backendUrl) return { ok: false, error: 'BACKEND_URL_NOT_CONFIGURED' };

  if (activeCancelFn) {
    activeCancelFn('AUTH_SUPERSEDED');
  }

  const localState = base64UrlEncode(crypto.randomBytes(24));

  return new Promise<GoogleOAuthResult>((resolve) => {
    let settled = false;
    let callbackReceived = false;
    let openedAt = 0;
    let timeoutHandle: NodeJS.Timeout | null = null;
    let focusCancelTimer: NodeJS.Timeout | null = null;

    const onWindowFocus = () => {
      if (callbackReceived || settled) return;
      if (openedAt && Date.now() - openedAt > 2000) {
        if (focusCancelTimer) clearTimeout(focusCancelTimer);
        focusCancelTimer = setTimeout(() => {
          if (!callbackReceived && !settled) {
            finish({ ok: false, error: 'AUTH_WINDOW_CLOSED' });
          }
        }, 1200);
      }
    };

    const finish = (result: GoogleOAuthResult) => {
      if (settled) return;
      settled = true;
      if (activeCancelFn === cancelHandler) {
        activeCancelFn = null;
      }
      if (timeoutHandle) clearTimeout(timeoutHandle);
      if (focusCancelTimer) clearTimeout(focusCancelTimer);
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.off('focus', onWindowFocus);
      }
      try {
        server.close();
      } catch {
        // ignore
      }
      resolve(result);
    };

    const cancelHandler = (reason = 'AUTH_CANCELLED') => {
      finish({ ok: false, error: reason });
    };
    activeCancelFn = cancelHandler;

    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.on('focus', onWindowFocus);
    }

    const server = http.createServer(async (req, res) => {
      try {
        const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
        if (reqUrl.pathname !== '/callback') {
          res.writeHead(404);
          res.end('Not found');
          return;
        }

        callbackReceived = true;
        if (focusCancelTimer) {
          clearTimeout(focusCancelTimer);
          focusCancelTimer = null;
        }

        const oauthError = reqUrl.searchParams.get('error');
        const code = reqUrl.searchParams.get('code') || '';
        const returnedState = reqUrl.searchParams.get('state') || '';

        if (oauthError || !code) {
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(CALLBACK_ERROR_HTML);
          finish({ ok: false, error: oauthError || 'AUTH_CANCELLED' });
          return;
        }

        const address = server.address();
        const port = address && typeof address !== 'string' ? address.port : 0;

        const exchangeRes = await fetch(`${backendUrl}/auth/google/exchange`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code, state: returnedState, port }),
        });

        if (!exchangeRes.ok) {
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(CALLBACK_ERROR_HTML);
          finish({ ok: false, error: 'EXCHANGE_FAILED' });
          return;
        }

        const exchangeJson = (await exchangeRes.json()) as {
          ok: boolean;
          token?: string;
          name?: string;
          email?: string;
          error?: string;
        };

        if (!exchangeJson.ok || !exchangeJson.token) {
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(CALLBACK_ERROR_HTML);
          finish({ ok: false, error: exchangeJson.error || 'NO_TOKEN' });
          return;
        }

        const authRes = authenticateLocalAccount({
          userName:
            exchangeJson.name ||
            (exchangeJson.email ? exchangeJson.email.split('@')[0] : 'Google User'),
          userEmail: exchangeJson.email || '',
          authToken: exchangeJson.token,
          authProvider: 'google',
          staySignedIn: true,
          mode: 'signin',
        });

        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(CALLBACK_SUCCESS_HTML);
        finish({ ok: authRes.ok, settings: authRes.settings, error: authRes.error });
      } catch (err) {
        res.writeHead(500);
        res.end('OAuth error');
        finish({ ok: false, error: err instanceof Error ? err.message : 'OAUTH_ERROR' });
      }
    });

    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        finish({ ok: false, error: 'SERVER_LISTEN_FAILED' });
        return;
      }

      const authStartUrl = new URL(`${backendUrl}/auth/google/start`);
      authStartUrl.searchParams.set('callback_port', String(address.port));
      authStartUrl.searchParams.set('state', localState);

      timeoutHandle = setTimeout(() => {
        finish({ ok: false, error: 'AUTH_TIMEOUT' });
      }, 180_000);

      openedAt = Date.now();
      shell.openExternal(authStartUrl.toString()).catch((err) => {
        finish({ ok: false, error: err instanceof Error ? err.message : 'OPEN_BROWSER_FAILED' });
      });
    });
  });
}
