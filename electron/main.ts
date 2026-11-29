import { app, BrowserWindow, clipboard, dialog, ipcMain, session, shell } from 'electron';
import { autoUpdater } from 'electron-updater';
import * as fs from 'fs';
import * as path from 'path';
import {
  authenticateLocalAccount,
  loadSettings,
  logoutLocalAccount,
  saveSettings,
  AppSettings,
} from './config';
import { hasAiAccess } from './backendClient';
import { cancelGoogleOAuthFlow, startGoogleOAuthFlow } from './googleAuth';
import { getDb } from './db';
import { extractDocument } from './docExtractor';
import { generateSessionTitle, getDiagnosticMessage, queryAiPipeline, transcribeAudio } from './aiService';
import {
  commitAdjustments,
  ensureGenerated,
  editWithPrompt,
  exportWatermarkedJpeg,
  getProjectState,
  ImageAdjustments,
  projectIdFor,
  redoImage,
  revertToVersion,
  undoImage,
} from './imageEngine';

let mainWindow: BrowserWindow | null = null;

function getAssetPath(...parts: string[]): string {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'assets', ...parts);
  }
  return path.join(__dirname, '..', 'assets', ...parts);
}

function createWindow(): void {
  const iconPath = fs.existsSync(getAssetPath('icon.ico'))
    ? getAssetPath('icon.ico')
    : getAssetPath('hodow_logo.png');

  mainWindow = new BrowserWindow({
    width: 1220,
    height: 820,
    minWidth: 780,
    minHeight: 580,
    title: 'HoDow IA Desk',
    icon: iconPath,
    backgroundColor: '#121212',
    frame: false,
    titleBarStyle: 'hidden',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.setOpacity(0);
    mainWindow.show();

    const durationMs = 360;
    const startTime = Date.now();
    const fadeTimer = setInterval(() => {
      if (!mainWindow || mainWindow.isDestroyed()) {
        clearInterval(fadeTimer);
        return;
      }
      const progress = Math.min(1, (Date.now() - startTime) / durationMs);
      // Ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      mainWindow.setOpacity(eased);
      if (progress >= 1) {
        clearInterval(fadeTimer);
      }
    }, 16);
  });

  mainWindow.on('maximize', () => {
    mainWindow?.webContents.send('window:maximized-changed', true);
  });
  mainWindow.on('unmaximize', () => {
    mainWindow?.webContents.send('window:maximized-changed', false);
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else if (!app.isPackaged && process.argv.includes('--dev')) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

function formatUpdaterError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('latest.yml') || raw.includes('404')) {
    return 'No hay una actualización disponible en este momento.';
  }
  if (raw.includes('ENOTFOUND') || raw.includes('ERR_INTERNET_DISCONNECTED') || raw.includes('net::')) {
    return 'Sin conexión a internet para buscar actualizaciones.';
  }
  return raw.split('\n')[0].slice(0, 140);
}

function setupAutoUpdater(): void {
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;

  const sendStatus = (payload: Record<string, unknown>) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('app:update-status', payload);
    }
  };

  autoUpdater.on('checking-for-update', () => sendStatus({ state: 'checking' }));
  autoUpdater.on('update-available', (info) =>
    sendStatus({ state: 'available', version: info.version })
  );
  autoUpdater.on('update-not-available', () =>
    sendStatus({ state: 'not-available', version: app.getVersion() })
  );
  autoUpdater.on('download-progress', (progress) =>
    sendStatus({ state: 'downloading', percent: Math.round(progress.percent) })
  );
  autoUpdater.on('update-downloaded', (info) =>
    sendStatus({ state: 'downloaded', version: info.version })
  );
  autoUpdater.on('error', (err) =>
    sendStatus({ state: 'error', message: formatUpdaterError(err) })
  );
}

const activeAiQueries = new Set<number>();

function registerIpcHandlers(): void {
  setupAutoUpdater();

  // Window controls
  ipcMain.handle('window:minimize', () => mainWindow?.minimize());
  ipcMain.handle('window:maximize-toggle', () => {
    if (!mainWindow) return false;
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
      return false;
    }
    mainWindow.maximize();
    return true;
  });
  ipcMain.handle('window:is-maximized', () => mainWindow?.isMaximized() ?? false);
  ipcMain.handle('window:close', () => mainWindow?.close());

  // App & Auto-Updater
  ipcMain.handle('app:getVersion', () => app.getVersion());
  ipcMain.handle('app:checkUpdate', async () => {
    if (!app.isPackaged) {
      return { ok: true, devMode: true, currentVersion: app.getVersion() };
    }
    try {
      const res = await autoUpdater.checkForUpdates();
      return {
        ok: true,
        currentVersion: app.getVersion(),
        latestVersion: res?.updateInfo?.version ?? app.getVersion(),
      };
    } catch (e) {
      return { ok: false, error: formatUpdaterError(e) };
    }
  });
  ipcMain.handle('app:downloadUpdate', async () => {
    if (!app.isPackaged) return { ok: false, error: 'Solo disponible en versión instalada.' };
    try {
      await autoUpdater.downloadUpdate();
      return { ok: true };
    } catch (e) {
      return { ok: false, error: formatUpdaterError(e) };
    }
  });
  ipcMain.handle('app:installUpdate', () => {
    if (app.isPackaged) {
      autoUpdater.quitAndInstall();
    }
  });

  // Settings & Auth
  ipcMain.handle('settings:get', () => loadSettings());
  ipcMain.handle('settings:update', (_e, partial: Partial<AppSettings>) => saveSettings(partial));
  ipcMain.handle(
    'auth:login',
    (
      _e,
      payload: {
        userName: string;
        userEmail?: string;
        password?: string;
        staySignedIn?: boolean;
        authProvider?: 'google' | 'local';
        mode: 'signin' | 'quick' | 'resume';
      }
    ) => authenticateLocalAccount(payload)
  );
  ipcMain.handle('auth:google-oauth', () => startGoogleOAuthFlow(mainWindow));
  ipcMain.handle('auth:cancel-google-oauth', () => cancelGoogleOAuthFlow());
  ipcMain.handle('auth:logout', () => logoutLocalAccount());

  // Sessions & Messages
  ipcMain.handle('db:get-sessions', () => getDb().getAllSessions());
  ipcMain.handle('db:get-messages', (_e, sessionId: number) => getDb().getMessagesForSession(sessionId));
  ipcMain.handle('db:create-session', (_e, title: string) => getDb().createSession(title));
  ipcMain.handle('db:rename-session', (_e, sessionId: number, title: string) => {
    getDb().updateSessionTitle(sessionId, title);
    return getDb().getAllSessions();
  });
  ipcMain.handle('db:delete-session', (_e, sessionId: number) => {
    getDb().deleteSession(sessionId);
    return getDb().getAllSessions();
  });
  ipcMain.handle('db:clear-all-sessions', () => {
    getDb().clearAllSessions();
    return [];
  });
  ipcMain.handle('db:insert-message', (_e, sessionId: number, role: 'user' | 'model', text: string) =>
    getDb().insertMessage(sessionId, role, text)
  );
  ipcMain.handle('db:delete-message', (_e, messageId: number) => {
    getDb().deleteMessage(messageId);
  });
  ipcMain.handle('db:get-feedback', () => getDb().getFeedback());
  ipcMain.handle('db:toggle-feedback', (_e, messageId: number, value: number) =>
    getDb().toggleFeedback(messageId, value)
  );

  // AI Pipeline (Protected by backend session JWT or user's own Gemini key, with in-flight deduplication)
  ipcMain.handle('ai:query', async (_e, sessionId: number) => {
    if (activeAiQueries.has(sessionId)) {
      return `ERROR_DIAGNOSTIC:ratelimit|Ya hay una consulta en progreso para esta conversación. Espera un momento.`;
    }

    const settings = loadSettings();
    if (!hasAiAccess(settings.customGeminiApiKey)) {
      return (
        `### Sesión con Google o API Requerida\n\n` +
        `Para proteger las claves y evitar usos no autorizados, inicia sesión con tu **cuenta real de Google** o coloca tu **Clave API personal de Gemini** en **Configuración → General → Clave API (Gemini)**.`
      );
    }

    activeAiQueries.add(sessionId);
    try {
      let attempt = 1;
      const maxAttempts = 2;
      while (attempt <= maxAttempts) {
        try {
          return await queryAiPipeline(sessionId);
        } catch (err) {
          const status = (err as { status?: number })?.status;
          const retriable = status !== 400 && status !== 401 && status !== 403 && status !== 429;
          if (retriable && attempt < maxAttempts) {
            await new Promise((r) => setTimeout(r, 1200));
            attempt++;
          } else {
            const diag = getDiagnosticMessage(err);
            return `ERROR_DIAGNOSTIC:${diag}`;
          }
        }
      }
      return `ERROR_DIAGNOSTIC:general|No pude completar esa solicitud. Ocurrió un inconveniente inesperado. Intentemos nuevamente.`;
    } finally {
      activeAiQueries.delete(sessionId);
    }
  });

  ipcMain.handle('ai:generate-title', async (_e, sessionId: number, userText: string, aiContext: string) => {
    try {
      const title = await generateSessionTitle(userText || 'imagen o archivo adjunto', aiContext);
      getDb().updateSessionTitle(sessionId, title);
      return title;
    } catch {
      const fallback = (userText || 'Chat').trim().slice(0, 30);
      getDb().updateSessionTitle(sessionId, fallback || 'Chat');
      return fallback || 'Chat';
    }
  });

  // File Pickers & Document Extraction
  ipcMain.handle('dialog:pick-image', async () => {
    if (!mainWindow) return null;
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Seleccionar imagen',
      properties: ['openFile'],
      filters: [{ name: 'Imágenes', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'] }],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    return res.filePaths[0];
  });

  ipcMain.handle('dialog:pick-document', async () => {
    if (!mainWindow) return null;
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Seleccionar documento',
      properties: ['openFile'],
      filters: [
        { name: 'Documentos', extensions: ['pdf', 'docx', 'doc', 'xlsx', 'txt', 'md', 'csv', 'json', 'log'] },
        { name: 'Todos los archivos', extensions: ['*'] },
      ],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    return extractDocument(res.filePaths[0]);
  });

  // Image Engine & Studio
  ipcMain.handle('image:project-id', (_e, seedKey: string) => projectIdFor(seedKey));
  ipcMain.handle('image:get-state', (_e, projectId: string) => getProjectState(projectId));
  ipcMain.handle('image:ensure-generated', (_e, projectId: string, prompt: string, sourcePath?: string) =>
    ensureGenerated(projectId, prompt, sourcePath)
  );
  ipcMain.handle('image:edit', (_e, projectId: string, instruction: string) =>
    editWithPrompt(projectId, instruction)
  );
  ipcMain.handle('image:adjust', (_e, projectId: string, adjustments: ImageAdjustments) =>
    commitAdjustments(projectId, adjustments)
  );
  ipcMain.handle('image:undo', (_e, projectId: string) => undoImage(projectId));
  ipcMain.handle('image:redo', (_e, projectId: string) => redoImage(projectId));
  ipcMain.handle('image:revert', (_e, projectId: string, versionIndex: number) =>
    revertToVersion(projectId, versionIndex)
  );
  ipcMain.handle('image:read-data-url', (_e, filePath: string) => {
    if (!filePath || !fs.existsSync(filePath)) return null;
    const ext = path.extname(filePath).toLowerCase();
    const mime =
      ext === '.png'
        ? 'image/png'
        : ext === '.webp'
        ? 'image/webp'
        : ext === '.gif'
        ? 'image/gif'
        : 'image/jpeg';
    const b64 = fs.readFileSync(filePath).toString('base64');
    return `data:${mime};base64,${b64}`;
  });
  ipcMain.handle('image:save-as', async (_e, filePath: string, generationId: string, prompt: string) => {
    if (!mainWindow || !fs.existsSync(filePath)) return { saved: false };
    const defaultName = `HoDow_IA_${Date.now()}.jpg`;
    const res = await dialog.showSaveDialog(mainWindow, {
      title: 'Guardar imagen de HoDow IA',
      defaultPath: path.join(app.getPath('pictures'), defaultName),
      filters: [{ name: 'JPEG Image', extensions: ['jpg', 'jpeg'] }],
    });
    if (res.canceled || !res.filePath) return { saved: false };
    const jpegBuf = await exportWatermarkedJpeg(filePath, generationId, prompt);
    fs.writeFileSync(res.filePath, jpegBuf);
    return { saved: true, path: res.filePath };
  });

  // Kokoro TTS Proxy (avoids CORS / allows local server check)
  ipcMain.handle('tts:kokoro-speak', async (_e, text: string, voiceKey: string, speed: number) => {
    const settings = loadSettings();
    const baseUrl = (settings.kokoroServerUrl || 'http://127.0.0.1:5000').replace(/\/$/, '');
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const resp = await fetch(`${baseUrl}/api/tts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, voice: voiceKey, speed }),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (!resp.ok) return null;
      const buf = Buffer.from(await resp.arrayBuffer());
      return `data:audio/wav;base64,${buf.toString('base64')}`;
    } catch {
      return null;
    }
  });

  // Clipboard & External URLs
  ipcMain.handle('util:copy-text', (_e, text: string) => {
    clipboard.writeText(text);
  });
  ipcMain.handle('util:open-external', (_e, url: string) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      shell.openExternal(url);
    }
  });

  // Voice Dictation Transcription
  ipcMain.handle(
    'voice:transcribe',
    async (_e, audioBase64: string, mimeType: string, language: string) => {
      return await transcribeAudio(audioBase64, mimeType, language);
    }
  );
}

app.setName('HoDow IA Desk');

app.whenReady().then(() => {
  session.defaultSession.setPermissionCheckHandler((_wc, permission) => {
    if (permission === 'media') return true;
    return false;
  });
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
    callback(permission === 'media');
  });

  registerIpcHandlers();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
