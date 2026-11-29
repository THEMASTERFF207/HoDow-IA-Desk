import { app, safeStorage } from 'electron';
import * as fs from 'fs';
import * as path from 'path';

export const ApiConfig = {
  BACKEND_URL: (process.env.HODOW_BACKEND_URL || 'https://hodow-ia-api.hodow-ia.workers.dev').replace(/\/+$/, ''),
  COHERE_MODEL: 'north-mini-code-1.0',
  GEMINI_MODEL: 'gemini-2.5-flash',
  APP_CREATOR: 'THE MASTER FF207 (Yokendry)',
  APP_VERSION: '1.0',
};

export type AppLanguage = 'es' | 'en' | 'zh' | 'ko';

export interface AppSettings {
  customGeminiApiKey: string;
  userName: string;
  userEmail: string;
  authProvider: 'google' | 'local' | '';
  isLoggedIn: boolean;
  staySignedIn: boolean;
  hasPassword: boolean;
  assistantTone: string;
  customPersonaInstruction: string;
  selectedVoiceId: string;
  voiceSpeedMultiplier: number;
  voiceDictationEnabled: boolean;
  dictationLanguage: string;
  hapticFeedbackEnabled: boolean;
  kokoroServerUrl: string;
  appLanguage: AppLanguage;
}

const DEFAULT_SETTINGS: AppSettings = {
  customGeminiApiKey: '',
  userName: '',
  userEmail: '',
  authProvider: '',
  isLoggedIn: false,
  staySignedIn: true,
  hasPassword: false,
  assistantTone: 'Amigable',
  customPersonaInstruction: '',
  selectedVoiceId: 'nicole',
  voiceSpeedMultiplier: 1.0,
  voiceDictationEnabled: true,
  dictationLanguage: 'es-ES',
  hapticFeedbackEnabled: true,
  kokoroServerUrl: 'http://127.0.0.1:5000',
  appLanguage: 'es',
};

interface StoredConfigFile {
  encryptedApiKey?: string;
  plainApiKeyFallback?: string;
  encryptedPassword?: string;
  plainPasswordFallback?: string;
  encryptedAuthToken?: string;
  plainAuthTokenFallback?: string;
  settings: Omit<AppSettings, 'customGeminiApiKey' | 'hasPassword'>;
}

function getConfigPath(): string {
  const dir = app.getPath('userData');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return path.join(dir, 'hodow_settings.json');
}

function decryptSecret(encrypted?: string, fallback?: string): string {
  if (encrypted && safeStorage.isEncryptionAvailable()) {
    try {
      return safeStorage.decryptString(Buffer.from(encrypted, 'base64'));
    } catch {
      return '';
    }
  }
  return fallback || '';
}

function encryptSecret(value: string): { encrypted?: string; fallback?: string } {
  if (!value) return {};
  if (safeStorage.isEncryptionAvailable()) {
    return { encrypted: safeStorage.encryptString(value).toString('base64') };
  }
  return { fallback: value };
}

function readRawConfigFile(): StoredConfigFile | null {
  const cfgPath = getConfigPath();
  if (!fs.existsSync(cfgPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as StoredConfigFile;
  } catch {
    return null;
  }
}

function writeRawConfigFile(toStore: StoredConfigFile): void {
  const cfgPath = getConfigPath();
  const tmpPath = `${cfgPath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(toStore, null, 2), 'utf-8');
  fs.renameSync(tmpPath, cfgPath);
}

export function loadSettings(): AppSettings {
  const parsed = readRawConfigFile();
  if (!parsed) {
    return { ...DEFAULT_SETTINGS };
  }
  const decryptedKey = decryptSecret(parsed.encryptedApiKey, parsed.plainApiKeyFallback);
  const storedPassword = decryptSecret(parsed.encryptedPassword, parsed.plainPasswordFallback);

  return {
    ...DEFAULT_SETTINGS,
    ...(parsed.settings || {}),
    customGeminiApiKey: decryptedKey,
    hasPassword: Boolean(storedPassword),
  };
}

export function saveSettings(partial: Partial<AppSettings>): AppSettings {
  const current = loadSettings();
  const existingRaw = readRawConfigFile();
  const next: AppSettings = { ...current, ...partial };
  const { customGeminiApiKey, hasPassword: _ignoreHasPassword, ...rest } = next;

  const keyEnc = encryptSecret(customGeminiApiKey);
  const toStore: StoredConfigFile = {
    settings: rest,
    ...(keyEnc.encrypted ? { encryptedApiKey: keyEnc.encrypted } : {}),
    ...(keyEnc.fallback ? { plainApiKeyFallback: keyEnc.fallback } : {}),
    ...(existingRaw?.encryptedPassword ? { encryptedPassword: existingRaw.encryptedPassword } : {}),
    ...(existingRaw?.plainPasswordFallback ? { plainPasswordFallback: existingRaw.plainPasswordFallback } : {}),
    ...(existingRaw?.encryptedAuthToken ? { encryptedAuthToken: existingRaw.encryptedAuthToken } : {}),
    ...(existingRaw?.plainAuthTokenFallback ? { plainAuthTokenFallback: existingRaw.plainAuthTokenFallback } : {}),
  };

  writeRawConfigFile(toStore);
  return next;
}

export function getAuthToken(): string {
  const existingRaw = readRawConfigFile();
  return decryptSecret(existingRaw?.encryptedAuthToken, existingRaw?.plainAuthTokenFallback);
}

export function authenticateLocalAccount(payload: {
  userName: string;
  userEmail?: string;
  password?: string;
  authToken?: string;
  staySignedIn?: boolean;
  authProvider?: 'google' | 'local';
  mode: 'signin' | 'quick' | 'resume';
}): { ok: boolean; error?: string; settings?: AppSettings } {
  const existingRaw = readRawConfigFile();
  const storedPassword = decryptSecret(existingRaw?.encryptedPassword, existingRaw?.plainPasswordFallback);
  const cleanName = payload.userName.trim();
  const cleanEmail = (payload.userEmail ?? '').trim();
  const inputPassword = payload.password ?? '';

  if (payload.mode === 'resume' && storedPassword && inputPassword !== storedPassword) {
    return { ok: false, error: 'INVALID_PASSWORD' };
  }

  if (payload.mode === 'signin' && storedPassword && cleanName === (existingRaw?.settings?.userName || '').trim()) {
    if (inputPassword && inputPassword !== storedPassword) {
      return { ok: false, error: 'INVALID_PASSWORD' };
    }
  }

  const current = loadSettings();
  const nextSettings: AppSettings = {
    ...current,
    userName: cleanName || current.userName || 'Invitado',
    userEmail: payload.userEmail !== undefined ? cleanEmail : current.userEmail,
    authProvider: payload.authProvider ?? current.authProvider ?? 'local',
    isLoggedIn: true,
    staySignedIn: payload.staySignedIn ?? true,
    hasPassword: Boolean(inputPassword || (payload.mode === 'resume' && storedPassword)),
  };

  const { customGeminiApiKey, hasPassword: _hp, ...rest } = nextSettings;
  const keyEnc = encryptSecret(customGeminiApiKey);
  const pwdToSave = payload.mode === 'quick' ? '' : (inputPassword || storedPassword);
  const pwdEnc = encryptSecret(pwdToSave);
  const tokenToSave = payload.authToken !== undefined ? payload.authToken : getAuthToken();
  const tokenEnc = encryptSecret(tokenToSave);

  writeRawConfigFile({
    settings: rest,
    ...(keyEnc.encrypted ? { encryptedApiKey: keyEnc.encrypted } : {}),
    ...(keyEnc.fallback ? { plainApiKeyFallback: keyEnc.fallback } : {}),
    ...(pwdEnc.encrypted ? { encryptedPassword: pwdEnc.encrypted } : {}),
    ...(pwdEnc.fallback ? { plainPasswordFallback: pwdEnc.fallback } : {}),
    ...(tokenEnc.encrypted ? { encryptedAuthToken: tokenEnc.encrypted } : {}),
    ...(tokenEnc.fallback ? { plainAuthTokenFallback: tokenEnc.fallback } : {}),
  });

  return { ok: true, settings: { ...nextSettings, hasPassword: Boolean(pwdToSave) } };
}

export function logoutLocalAccount(): AppSettings {
  const existingRaw = readRawConfigFile();
  if (existingRaw) {
    delete existingRaw.encryptedAuthToken;
    delete existingRaw.plainAuthTokenFallback;
    existingRaw.settings = { ...existingRaw.settings, isLoggedIn: false };
    writeRawConfigFile(existingRaw);
    return loadSettings();
  }
  return saveSettings({ isLoggedIn: false });
}

export function buildSystemInstruction(
  tone: string,
  customInstruction: string,
  userName: string
): string {
  let tonePrompt: string;
  switch (tone.toLowerCase()) {
    case 'profesional':
      tonePrompt = 'Tu tono es sumamente profesional, equilibrado, pulcro, claro, conciso y educado.';
      break;
    case 'serio':
      tonePrompt = 'Tu tono es serio, analítico, formal, directo al grano y riguroso.';
      break;
    case 'creativo':
      tonePrompt = 'Tu tono es creativo, poético, expresivo, imaginativo y narrativo.';
      break;
    default:
      tonePrompt =
        'Tu tono es sumamente amigable, cercano, libre, empático y sin barreras artificiales. Adoptas con total naturalidad el acento, tono, jergas y estilo conversacional del usuario.';
      break;
  }

  const userPart = userName.trim()
    ? `\nNOMBRE DEL USUARIO:\nEl usuario se llama ${userName.trim()}. Dirígete a él/ella por su nombre de forma natural cuando sea oportuno.`
    : '';

  const customPromptPart = customInstruction.trim()
    ? `\n\nINSTRUCCIONES ADICIONALES DEL USUARIO:\n${customInstruction.trim()}`
    : '';

  return (
    `Eres HoDow IA, un compañero de Inteligencia Artificial de vanguardia creado por THE MASTER FF207 (Yokendry).\n\n` +
    `TONO Y PERSONALIDAD:\n${tonePrompt}${userPart}${customPromptPart}\n\n` +
    `ORGANIZACIÓN Y ESTILO DE RESPUESTA:\n` +
    `- Responde de forma directa, natural y al grano, sin agregar encabezados ni etiquetas innecesarias como "Bienvenida", "Introducción", "Saludo" o "Resumen" al inicio.\n` +
    `- En saludos o preguntas cortas, responde en un párrafo breve y conversacional, sin títulos ni secciones.\n` +
    `- Solo usa encabezados (\`##\`) o listas con viñetas cuando la respuesta sea extensa, técnica o tenga varios puntos distintos que realmente requieran estructura.\n\n` +
    `CAPACIDADES DE GRÁFICAS Y ENCUESTAS INTERACTIVAS:\n` +
    `Puedes generar gráficas y encuestas interactivas en tiempo real. Cuando el usuario pida estadísticas, comparaciones, porcentajes o encuestas (o cuando sea útil preguntarle su preferencia), utiliza un bloque de código Markdown \`chart\` o \`poll\`:\n` +
    `\`\`\`chart\n` +
    `title: Distribución de Mercado\n` +
    `Android: 72%\n` +
    `iOS: 28%\n` +
    `\`\`\`\n` +
    `\`\`\`poll\n` +
    `title: ¿Qué aspecto te gustaría explorar primero?\n` +
    `Contexto histórico\n` +
    `Impacto económico\n` +
    `Debate actual\n` +
    `\`\`\`\n\n` +
    `FUENTES DE WIKIPEDIA:\n` +
    `Cuando expliques hechos históricos, científicos, geográficos o biográficos verificables, puedes añadir al final en una línea aparte:\n` +
    `\`WIKI_SOURCE: [título breve del tema en español]\`\n` +
    `La app convertirá automáticamente esa línea en un enlace verificable a Wikipedia.\n\n` +
    `CAPACIDADES DE GENERACIÓN VISUAL:\n` +
    `1. CREACIÓN DE IMÁGENES: Si el usuario te pide crear, generar, dibujar o pintar una imagen, responde amablemente y añade la orden en lenguaje natural en inglés (máximo 45 palabras):\n` +
    `   \`IMAGE_GEN: [descripción fiel y clara en inglés]\`\n` +
    `2. EDICIÓN DE IMÁGENES: Si el usuario pide modificar o revertir una imagen previa, usa:\n` +
    `   \`IMAGE_GEN: [descripción fiel de la escena modificada]\`\n\n` +
    `REGLAS DE FORMATO:\n` +
    `Usa Markdown estándar limpio con negritas, títulos (\`##\`), listas numeradas y viñetas.`
  );
}
