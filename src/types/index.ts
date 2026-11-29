export interface ChatSession {
  id: number;
  title: string;
  timestamp: number;
}

export interface ChatMessage {
  id: number;
  sessionId: number;
  role: 'user' | 'model';
  text: string;
  timestamp: number;
}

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

export interface AttachedDocument {
  fileName: string;
  extension: string;
  extractedText: string;
  isReadableText: boolean;
  filePath: string;
  mimeType: string;
}

export interface ImageAdjustments {
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
  rotationDegrees: number;
}

export interface ImageVersion {
  versionIndex: number;
  filePath: string;
  prompt: string;
  editInstruction: string;
  adjustments: ImageAdjustments;
  inspectionNote?: string;
  timestamp: number;
}

export interface ImageProjectState {
  projectId: string;
  versions: ImageVersion[];
  currentIndex: number;
  isProcessing: boolean;
  errorMessage?: string | null;
}

export interface VoiceSpeedOption {
  id: 'LENTA' | 'NORMAL' | 'RAPIDA';
  label: string;
  multiplier: number;
}

export interface VoicePersonality {
  id: string;
  name: string;
  tag: string;
  description: string;
  gender: string;
  localeTag: string;
  kokoroVoiceKey: string;
  baseRate: number;
  previewPhrase: string;
}

export type AppUpdateStatus =
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'available'; version: string }
  | { state: 'not-available'; version: string }
  | { state: 'downloading'; percent: number }
  | { state: 'downloaded'; version: string }
  | { state: 'error'; message: string };

export interface HodowDesktopApi {
  app: {
    getVersion: () => Promise<string>;
    checkUpdate: () => Promise<{
      ok: boolean;
      devMode?: boolean;
      currentVersion?: string;
      latestVersion?: string;
      error?: string;
    }>;
    downloadUpdate: () => Promise<{ ok: boolean; error?: string }>;
    installUpdate: () => Promise<void>;
    onUpdateStatus: (cb: (status: AppUpdateStatus) => void) => () => void;
  };
  window: {
    minimize: () => Promise<void>;
    toggleMaximize: () => Promise<boolean>;
    isMaximized: () => Promise<boolean>;
    close: () => Promise<void>;
    onMaximizedChanged: (cb: (isMax: boolean) => void) => () => void;
  };
  settings: {
    get: () => Promise<AppSettings>;
    update: (partial: Partial<AppSettings>) => Promise<AppSettings>;
  };
  auth: {
    login: (payload: {
      userName: string;
      userEmail?: string;
      password?: string;
      staySignedIn?: boolean;
      authProvider?: 'google' | 'local';
      mode: 'signin' | 'quick' | 'resume';
    }) => Promise<{ ok: boolean; error?: string; settings?: AppSettings }>;
    googleOAuth: () => Promise<{
      ok: boolean;
      needsManualFallback?: boolean;
      error?: string;
      settings?: AppSettings;
    }>;
    cancelGoogleOAuth?: () => Promise<void>;
    logout: () => Promise<AppSettings>;
  };
  db: {
    getSessions: () => Promise<ChatSession[]>;
    getMessages: (sessionId: number) => Promise<ChatMessage[]>;
    createSession: (title: string) => Promise<ChatSession>;
    renameSession: (sessionId: number, title: string) => Promise<ChatSession[]>;
    deleteSession: (sessionId: number) => Promise<ChatSession[]>;
    clearAllSessions: () => Promise<ChatSession[]>;
    insertMessage: (sessionId: number, role: 'user' | 'model', text: string) => Promise<ChatMessage>;
    deleteMessage: (messageId: number) => Promise<void>;
    getFeedback: () => Promise<Record<number, number>>;
    toggleFeedback: (messageId: number, value: number) => Promise<Record<number, number>>;
  };
  ai: {
    query: (sessionId: number) => Promise<string>;
    generateTitle: (sessionId: number, userText: string, aiContext: string) => Promise<string>;
  };
  dialog: {
    pickImage: () => Promise<string | null>;
    pickDocument: () => Promise<AttachedDocument | null>;
  };
  image: {
    projectIdFor: (seedKey: string) => Promise<string>;
    getState: (projectId: string) => Promise<ImageProjectState>;
    ensureGenerated: (projectId: string, prompt: string, sourcePath?: string) => Promise<ImageProjectState>;
    edit: (projectId: string, instruction: string) => Promise<{ ok: boolean; state: ImageProjectState; error?: string }>;
    adjust: (projectId: string, adjustments: ImageAdjustments) => Promise<{ ok: boolean; state: ImageProjectState }>;
    undo: (projectId: string) => Promise<{ ok: boolean; state: ImageProjectState }>;
    redo: (projectId: string) => Promise<{ ok: boolean; state: ImageProjectState }>;
    revert: (projectId: string, versionIndex: number) => Promise<{ ok: boolean; state: ImageProjectState }>;
    readDataUrl: (filePath: string) => Promise<string | null>;
    saveAs: (filePath: string, generationId: string, prompt: string) => Promise<{ saved: boolean; path?: string }>;
  };
  tts: {
    kokoroSpeak: (text: string, voiceKey: string, speed: number) => Promise<string | null>;
  };
  voice: {
    transcribe: (audioBase64: string, mimeType: string, language: string) => Promise<string>;
  };
  util: {
    copyText: (text: string) => Promise<void>;
    openExternal: (url: string) => Promise<void>;
  };
}

declare global {
  interface Window {
    hodowApi: HodowDesktopApi;
  }
}
