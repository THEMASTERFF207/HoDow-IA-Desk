import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('hodowApi', {
  window: {
    minimize: () => ipcRenderer.invoke('window:minimize'),
    toggleMaximize: () => ipcRenderer.invoke('window:maximize-toggle'),
    isMaximized: () => ipcRenderer.invoke('window:is-maximized'),
    close: () => ipcRenderer.invoke('window:close'),
    onMaximizedChanged: (cb: (isMax: boolean) => void) => {
      const listener = (_e: Electron.IpcRendererEvent, isMax: boolean) => cb(isMax);
      ipcRenderer.on('window:maximized-changed', listener);
      return () => ipcRenderer.removeListener('window:maximized-changed', listener);
    },
  },
  settings: {
    get: () => ipcRenderer.invoke('settings:get'),
    update: (partial: Record<string, unknown>) => ipcRenderer.invoke('settings:update', partial),
  },
  app: {
    getVersion: () => ipcRenderer.invoke('app:getVersion'),
    checkUpdate: () => ipcRenderer.invoke('app:checkUpdate'),
    downloadUpdate: () => ipcRenderer.invoke('app:downloadUpdate'),
    installUpdate: () => ipcRenderer.invoke('app:installUpdate'),
    onUpdateStatus: (cb: (status: Record<string, unknown>) => void) => {
      const listener = (_e: Electron.IpcRendererEvent, status: Record<string, unknown>) => cb(status);
      ipcRenderer.on('app:update-status', listener);
      return () => ipcRenderer.removeListener('app:update-status', listener);
    },
  },
  auth: {
    login: (payload: Record<string, unknown>) => ipcRenderer.invoke('auth:login', payload),
    googleOAuth: () => ipcRenderer.invoke('auth:google-oauth'),
    cancelGoogleOAuth: () => ipcRenderer.invoke('auth:cancel-google-oauth'),
    logout: () => ipcRenderer.invoke('auth:logout'),
  },
  db: {
    getSessions: () => ipcRenderer.invoke('db:get-sessions'),
    getMessages: (sessionId: number) => ipcRenderer.invoke('db:get-messages', sessionId),
    createSession: (title: string) => ipcRenderer.invoke('db:create-session', title),
    renameSession: (sessionId: number, title: string) =>
      ipcRenderer.invoke('db:rename-session', sessionId, title),
    deleteSession: (sessionId: number) => ipcRenderer.invoke('db:delete-session', sessionId),
    clearAllSessions: () => ipcRenderer.invoke('db:clear-all-sessions'),
    insertMessage: (sessionId: number, role: 'user' | 'model', text: string) =>
      ipcRenderer.invoke('db:insert-message', sessionId, role, text),
    deleteMessage: (messageId: number) => ipcRenderer.invoke('db:delete-message', messageId),
    getFeedback: () => ipcRenderer.invoke('db:get-feedback'),
    toggleFeedback: (messageId: number, value: number) =>
      ipcRenderer.invoke('db:toggle-feedback', messageId, value),
  },
  ai: {
    query: (sessionId: number) => ipcRenderer.invoke('ai:query', sessionId),
    generateTitle: (sessionId: number, userText: string, aiContext: string) =>
      ipcRenderer.invoke('ai:generate-title', sessionId, userText, aiContext),
  },
  dialog: {
    pickImage: () => ipcRenderer.invoke('dialog:pick-image'),
    pickDocument: () => ipcRenderer.invoke('dialog:pick-document'),
  },
  image: {
    projectIdFor: (seedKey: string) => ipcRenderer.invoke('image:project-id', seedKey),
    getState: (projectId: string) => ipcRenderer.invoke('image:get-state', projectId),
    ensureGenerated: (projectId: string, prompt: string, sourcePath?: string) =>
      ipcRenderer.invoke('image:ensure-generated', projectId, prompt, sourcePath),
    edit: (projectId: string, instruction: string) =>
      ipcRenderer.invoke('image:edit', projectId, instruction),
    adjust: (projectId: string, adjustments: Record<string, unknown>) =>
      ipcRenderer.invoke('image:adjust', projectId, adjustments),
    undo: (projectId: string) => ipcRenderer.invoke('image:undo', projectId),
    redo: (projectId: string) => ipcRenderer.invoke('image:redo', projectId),
    revert: (projectId: string, versionIndex: number) =>
      ipcRenderer.invoke('image:revert', projectId, versionIndex),
    readDataUrl: (filePath: string) => ipcRenderer.invoke('image:read-data-url', filePath),
    saveAs: (filePath: string, generationId: string, prompt: string) =>
      ipcRenderer.invoke('image:save-as', filePath, generationId, prompt),
  },
  tts: {
    kokoroSpeak: (text: string, voiceKey: string, speed: number) =>
      ipcRenderer.invoke('tts:kokoro-speak', text, voiceKey, speed),
  },
  voice: {
    transcribe: (audioBase64: string, mimeType: string, language: string) =>
      ipcRenderer.invoke('voice:transcribe', audioBase64, mimeType, language),
  },
  util: {
    copyText: (text: string) => ipcRenderer.invoke('util:copy-text', text),
    openExternal: (url: string) => ipcRenderer.invoke('util:open-external', url),
  },
});
