import { AppLanguage } from '../types';

export const APP_LANGUAGES: { id: AppLanguage; name: string; nativeName: string; sub: string }[] = [
  { id: 'es', name: 'Español', nativeName: 'Español', sub: 'Spanish' },
  { id: 'en', name: 'English', nativeName: 'English', sub: 'Inglés' },
  { id: 'zh', name: '中文', nativeName: '中文 (简体)', sub: 'Chino / Chinese' },
  { id: 'ko', name: '한국어', nativeName: '한국어', sub: 'Coreano / Korean' },
];

export function getLanguageLabel(lang: AppLanguage | undefined): string {
  const found = APP_LANGUAGES.find((l) => l.id === lang);
  return found ? found.nativeName : 'Español';
}

export interface Translations {
  // TitleBar
  hideSidebar: string;
  showSidebar: string;
  newChat: string;
  options: string;
  conversations: string;
  settings: string;
  minimize: string;
  restore: string;
  maximize: string;
  close: string;

  // Sidebar
  searchChats: string;
  searchChatsPlaceholder: string;
  recent: string;
  noResults: string;
  noConversations: string;
  rename: string;
  delete: string;
  chatBtn: string;

  // ChatArea
  helloName: (name: string) => string;
  howCanIHelp: string;
  replyPlaceholder: string;
  listeningPlaceholder: string;
  transcribingPlaceholder: string;
  attachTooltip: string;
  sendTooltip: string;
  stopRecordingTooltip: string;
  voiceDictationTooltip: string;
  transcribingTooltip: string;
  scrollToBottom: string;
  rightClickCopy: string;
  attachedImage: string;
  copyMessageToast: string;
  shareToast: string;
  micPermissionToast: string;
  couldNotHearToast: string;
  transcribeErrorToast: string;
  errorPrefix: string;
  retry: string;
  copyAction: string;
  likeAction: string;
  dislikeAction: string;
  listenAction: string;
  stopListenAction: string;
  shareAction: string;
  copiedToast: string;

  // Shortcuts modal
  shortcutsTitle: string;
  shortcutNewChat: string;
  shortcutToggleSidebar: string;
  shortcutSearchChats: string;
  shortcutFocusInput: string;
  shortcutToggleMic: string;
  shortcutSettings: string;
  shortcutHelp: string;
  shortcutCloseModal: string;
  shortcutSend: string;
  shortcutNewLine: string;

  // Dialogs
  welcomeTitle: string;
  welcomeDesc: string;
  yourNamePlaceholder: string;
  continueBtn: string;
  signOut: string;
  signedOutToast: string;
  loginHeadline: string;
  loginSubheadline: string;
  loginTabAccount: string;
  loginTabQuick: string;
  loginNameLabel: string;
  loginEmailLabel: string;
  loginEmailPlaceholder: string;
  loginPasswordLabel: string;
  loginPasswordPlaceholder: string;
  loginRememberMe: string;
  loginEnterBtn: string;
  loginQuickBtn: string;
  loginQuickDesc: string;
  loginContinueAs: (name: string) => string;
  loginSwitchAccount: string;
  loginInvalidPassword: string;
  loginHelpLink: string;
  loginHelpText: string;
  renameChatTitle: string;
  cancel: string;
  save: string;
  photosAndGallery: string;
  photosDesc: string;
  documents: string;
  documentsDesc: string;

  // Settings
  settingsTitle: string;
  personalizeTitle: string;
  personalizeSub: (tone: string) => string;
  generalTitle: string;
  generalSub: string;
  voiceTitle: string;
  voiceSub: string;
  assistantVoiceTitle: string;
  assistantVoiceSub: string;
  storageTitle: string;
  storageSub: string;
  historyTitle: string;
  historySub: string;
  aboutTitle: string;
  aboutSub: string;
  searchSettingsPlaceholder: string;

  // Personalize
  selectTonePrompt: string;
  toneFriendly: string;
  toneFriendlyDesc: string;
  tonePro: string;
  toneProDesc: string;
  toneSerious: string;
  toneSeriousDesc: string;
  toneCreative: string;
  toneCreativeDesc: string;
  customInstructionsLabel: string;
  customInstructionsPlaceholder: string;
  savePreferences: string;
  personalityUpdated: string;

  // General
  hapticTitle: string;
  hapticDesc: string;
  apiKeyTitle: string;
  apiKeyConfigured: string;
  apiKeyDefault: string;
  themeLabel: string;
  themeValue: string;
  languageLabel: string;
  selectLanguageTitle: string;
  languageUpdated: string;
  mainEngineLabel: string;
  visualEngineLabel: string;

  // API Key
  apiKeyDesc: string;
  hide: string;
  show: string;
  clearField: string;
  saveApiKey: string;
  apiKeySaved: string;

  // Voice
  voiceAndAudioTitle: string;
  voiceDictationTitle: string;
  voiceDictationOn: string;
  voiceDictationOff: string;
  ttsVoiceTitle: string;
  dictationLangTitle: string;
  readingSpeedTitle: string;
  voiceUpdated: string;
  dictationLangUpdated: string;
  kokoroNote: string;

  // Storage & History
  localDbLabel: string;
  localDbValue: string;
  storedChatsLabel: string;
  oneConversation: string;
  nConversations: (n: number) => string;
  freeHistoryBtn: string;
  storageNote: string;
  savedConversationsLabel: string;
  oneLocalChat: string;
  nLocalChats: (n: number) => string;
  storageLabel: string;
  localOnDevice: string;
  deleteHistoryBtn: string;
  deleteHistorySub: string;
  historyNote: string;
  clearModalTitle: string;
  clearModalDesc: string;
  clearModalConfirm: string;

  // About
  versionWindows: string;
  creatorLabel: string;
  personallyLabel: string;
  aboutDescription: string;

  // App toasts
  welcomeToast: (name: string) => string;
  chatDeletedToast: string;
  chatRenamedToast: string;
  historyClearedToast: string;
  settingsUpdatedToast: string;
}

const ES: Translations = {
  hideSidebar: 'Ocultar barra lateral',
  showSidebar: 'Mostrar barra lateral',
  newChat: 'Nuevo chat',
  options: 'Opciones',
  conversations: 'Conversaciones',
  settings: 'Configuración',
  minimize: 'Minimizar',
  restore: 'Restaurar',
  maximize: 'Maximizar',
  close: 'Cerrar',

  searchChats: 'Buscar chats',
  searchChatsPlaceholder: 'Buscar chats...',
  recent: 'Recientes',
  noResults: 'Sin resultados',
  noConversations: 'Sin conversaciones',
  rename: 'Renombrar',
  delete: 'Eliminar',
  chatBtn: 'Chat',

  helloName: (name) => `Hola, ${name}. ¿En qué te ayudo?`,
  howCanIHelp: '¿En qué te puedo ayudar?',
  replyPlaceholder: 'Responder a HoDow IA Desk',
  listeningPlaceholder: 'Escuchando... habla ahora',
  transcribingPlaceholder: 'Transcribiendo tu voz...',
  attachTooltip: 'Adjuntar imagen o documento',
  sendTooltip: 'Enviar',
  stopRecordingTooltip: 'Detener grabación',
  voiceDictationTooltip: 'Dictado de voz',
  transcribingTooltip: 'Transcribiendo...',
  scrollToBottom: 'Ir al final',
  rightClickCopy: 'Clic derecho para copiar',
  attachedImage: 'Imagen adjunta',
  copyMessageToast: 'Mensaje copiado',
  shareToast: 'Respuesta lista para compartir (copiada)',
  micPermissionToast: 'Permiso de micrófono necesario para dictar',
  couldNotHearToast: 'No te escuché bien, intenta de nuevo',
  transcribeErrorToast: 'Error al transcribir el audio',
  errorPrefix: 'Error',
  retry: 'Reintentar',
  copyAction: 'Copiar',
  likeAction: 'Me gusta',
  dislikeAction: 'No me gusta',
  listenAction: 'Escuchar',
  stopListenAction: 'Detener lectura',
  shareAction: 'Compartir',
  copiedToast: 'Copiado al portapapeles',

  shortcutsTitle: 'Atajos de teclado',
  shortcutNewChat: 'Nuevo chat',
  shortcutToggleSidebar: 'Mostrar / ocultar barra lateral',
  shortcutSearchChats: 'Buscar conversaciones',
  shortcutFocusInput: 'Enfocar campo de mensaje',
  shortcutToggleMic: 'Dictado de voz',
  shortcutSettings: 'Configuración',
  shortcutHelp: 'Ver atajos de teclado',
  shortcutCloseModal: 'Cerrar ventana o menú',
  shortcutSend: 'Enviar mensaje',
  shortcutNewLine: 'Salto de línea',

  welcomeTitle: 'Bienvenido a HoDow IA Desk',
  welcomeDesc: '¿Cómo te llamas? La IA usará tu nombre para saludarte y conversar contigo.',
  yourNamePlaceholder: 'Tu nombre...',
  continueBtn: 'Continuar',
  signOut: 'Cerrar sesión',
  signedOutToast: 'Sesión cerrada',
  loginHeadline: 'Tu espacio de trabajo con IA',
  loginSubheadline: 'Inicia sesión en tu perfil local para sincronizar tu voz, historial y estudio visual.',
  loginTabAccount: 'Perfil local',
  loginTabQuick: 'Acceso rápido',
  loginNameLabel: 'Nombre o alias',
  loginEmailLabel: 'Correo (opcional)',
  loginEmailPlaceholder: 'tu@correo.com',
  loginPasswordLabel: 'Contraseña local (opcional)',
  loginPasswordPlaceholder: 'Dejar vacío para entrar sin clave',
  loginRememberMe: 'Mantener sesión iniciada',
  loginEnterBtn: 'Entrar al Workspace',
  loginQuickBtn: 'Entrar como Invitado',
  loginQuickDesc: 'Accede al instante sin guardar contraseña. Podrás personalizar tu perfil más tarde desde Ajustes.',
  loginContinueAs: (name: string) => `Continuar como ${name}`,
  loginSwitchAccount: 'Cambiar de perfil o crear uno nuevo',
  loginInvalidPassword: 'La contraseña local no coincide.',
  loginHelpLink: '¿Necesitas ayuda para entrar?',
  loginHelpText: 'Tus datos se guardan cifrados localmente en este equipo. Si olvidaste tu clave, usa Acceso rápido para restablecerla.',
  renameChatTitle: 'Renombrar chat',
  cancel: 'Cancelar',
  save: 'Guardar',
  photosAndGallery: 'Fotos y galería',
  photosDesc: 'Adjunta una imagen para analizar o editar',
  documents: 'Documentos',
  documentsDesc: 'Word, PDF, Excel, texto y más',

  settingsTitle: 'Configuración',
  personalizeTitle: 'Personalizar HoDow IA Desk',
  personalizeSub: (tone) => `Personalidad, tono (${tone}) y más`,
  generalTitle: 'General',
  generalSub: 'Preferencias, idioma, respuesta visual y Clave API',
  voiceTitle: 'Voz',
  voiceSub: 'Dictado, velocidad y síntesis neural',
  assistantVoiceTitle: 'Voz del asistente',
  assistantVoiceSub: 'Elegir voz para lectura en voz alta',
  storageTitle: 'Almacenamiento',
  storageSub: 'Uso local y limpieza de datos',
  historyTitle: 'Historial y datos',
  historySub: 'Administrar o vaciar conversaciones',
  aboutTitle: 'Acerca de HoDow IA Desk',
  aboutSub: 'Versión 1.0 • THE MASTER FF207 (Yokendry)',
  searchSettingsPlaceholder: 'Buscar en Configuración',

  selectTonePrompt: 'Selecciona el tono de respuesta preferido:',
  toneFriendly: 'Amigable',
  toneFriendlyDesc: 'Cercano, empático y coloquial',
  tonePro: 'Profesional',
  toneProDesc: 'Claro, conciso y estructurado',
  toneSerious: 'Serio',
  toneSeriousDesc: 'Directo, formal y analítico',
  toneCreative: 'Creativo',
  toneCreativeDesc: 'Expresivo, imaginativo y detallado',
  customInstructionsLabel: 'Instrucciones personalizadas:',
  customInstructionsPlaceholder: 'Ej: Sé directo, usa ejemplos de código limpios...',
  savePreferences: 'Guardar preferencias',
  personalityUpdated: 'Personalidad actualizada',

  hapticTitle: 'Respuesta háptica / visual',
  hapticDesc: 'Micro-animaciones y confirmación al interactuar',
  apiKeyTitle: 'Clave API (Gemini)',
  apiKeyConfigured: 'Configurada y cifrada en Windows',
  apiKeyDefault: 'Usando clave integrada por defecto',
  themeLabel: 'Tema',
  themeValue: 'OLED Oscuro',
  languageLabel: 'Idioma',
  selectLanguageTitle: 'Idioma de la aplicación',
  languageUpdated: 'Idioma actualizado',
  mainEngineLabel: 'Motor principal',
  visualEngineLabel: 'Motor visual',

  apiKeyDesc:
    'Ingresa tu clave API de Google Gemini para usar funciones visuales y modelos avanzados. Se guarda cifrada en tu dispositivo mediante Windows DPAPI.',
  hide: 'Ocultar',
  show: 'Ver',
  clearField: 'Limpiar campo',
  saveApiKey: 'Guardar clave API',
  apiKeySaved: 'Clave API guardada',

  voiceAndAudioTitle: 'Voz y Audio',
  voiceDictationTitle: 'Dictado de voz',
  voiceDictationOn: 'Activado en el botón de micrófono',
  voiceDictationOff: 'Desactivado',
  ttsVoiceTitle: 'Voz de lectura (TTS)',
  dictationLangTitle: 'Idioma de dictado',
  readingSpeedTitle: 'Velocidad de lectura',
  voiceUpdated: 'Voz actualizada',
  dictationLangUpdated: 'Idioma de dictado actualizado',
  kokoroNote:
    'La voz neural de HoDow IA Desk usa Kokoro TTS si está activo localmente o las voces neurales de Windows como respaldo automático.',

  localDbLabel: 'Base de datos local',
  localDbValue: 'Almacenamiento Windows',
  storedChatsLabel: 'Chats almacenados',
  oneConversation: '1 conversación',
  nConversations: (n) => `${n} conversaciones`,
  freeHistoryBtn: 'Liberar historial de chats',
  storageNote: 'Todo tu historial y configuración se guardan localmente en tu PC.',
  savedConversationsLabel: 'Conversaciones guardadas',
  oneLocalChat: '1 chat local',
  nLocalChats: (n) => `${n} chats locales`,
  storageLabel: 'Almacenamiento',
  localOnDevice: 'Local en dispositivo',
  deleteHistoryBtn: 'Borrar historial de chats',
  deleteHistorySub: 'Elimina todas las conversaciones guardadas',
  historyNote:
    'Los datos de conversación se almacenan únicamente en tu equipo y no se comparten con ningún servidor externo.',
  clearModalTitle: 'Borrar el historial del chat',
  clearModalDesc:
    'Se borrarán todos los chats del historial. Esto no se puede deshacer. Se retendrá cualquier memoria creada.',
  clearModalConfirm: 'Borrar el historial del chat',

  versionWindows: 'Versión 1.0 • Windows',
  creatorLabel: 'Creador',
  personallyLabel: 'Personalmente',
  aboutDescription:
    'HoDow IA Desk es una plataforma de inteligencia artificial avanzada para Windows con visión multimodal, gráficas interactivas y arquitectura multi-modelo diseñada para ofrecer la mejor experiencia conversacional.',

  welcomeToast: (name) => `¡Bienvenido, ${name}!`,
  chatDeletedToast: 'Conversación eliminada',
  chatRenamedToast: 'Chat renombrado',
  historyClearedToast: 'Historial eliminado',
  settingsUpdatedToast: 'Configuración actualizada',
};

const EN: Translations = {
  hideSidebar: 'Hide sidebar',
  showSidebar: 'Show sidebar',
  newChat: 'New chat',
  options: 'Options',
  conversations: 'Conversations',
  settings: 'Settings',
  minimize: 'Minimize',
  restore: 'Restore',
  maximize: 'Maximize',
  close: 'Close',

  searchChats: 'Search chats',
  searchChatsPlaceholder: 'Search chats...',
  recent: 'Recent',
  noResults: 'No results',
  noConversations: 'No conversations',
  rename: 'Rename',
  delete: 'Delete',
  chatBtn: 'Chat',

  helloName: (name) => `Hi, ${name}. How can I help?`,
  howCanIHelp: 'How can I help you?',
  replyPlaceholder: 'Message HoDow IA Desk',
  listeningPlaceholder: 'Listening... speak now',
  transcribingPlaceholder: 'Transcribing your voice...',
  attachTooltip: 'Attach image or document',
  sendTooltip: 'Send',
  stopRecordingTooltip: 'Stop recording',
  voiceDictationTooltip: 'Voice dictation',
  transcribingTooltip: 'Transcribing...',
  scrollToBottom: 'Scroll to bottom',
  rightClickCopy: 'Right click to copy',
  attachedImage: 'Attached image',
  copyMessageToast: 'Message copied',
  shareToast: 'Response ready to share (copied)',
  micPermissionToast: 'Microphone permission required for dictation',
  couldNotHearToast: 'Could not hear clearly, please try again',
  transcribeErrorToast: 'Error transcribing audio',
  errorPrefix: 'Error',
  retry: 'Retry',
  copyAction: 'Copy',
  likeAction: 'Like',
  dislikeAction: 'Dislike',
  listenAction: 'Read aloud',
  stopListenAction: 'Stop reading',
  shareAction: 'Share',
  copiedToast: 'Copied to clipboard',

  shortcutsTitle: 'Keyboard shortcuts',
  shortcutNewChat: 'New chat',
  shortcutToggleSidebar: 'Toggle sidebar',
  shortcutSearchChats: 'Search conversations',
  shortcutFocusInput: 'Focus message input',
  shortcutToggleMic: 'Voice dictation',
  shortcutSettings: 'Settings',
  shortcutHelp: 'Show keyboard shortcuts',
  shortcutCloseModal: 'Close modal or menu',
  shortcutSend: 'Send message',
  shortcutNewLine: 'New line',

  welcomeTitle: 'Welcome to HoDow IA Desk',
  welcomeDesc: 'What is your name? The AI will use your name to greet and chat with you.',
  yourNamePlaceholder: 'Your name...',
  continueBtn: 'Continue',
  signOut: 'Sign out',
  signedOutToast: 'Signed out',
  loginHeadline: 'Your AI desktop workspace',
  loginSubheadline: 'Sign in to your local profile to keep your voice, chat history, and visual studio ready.',
  loginTabAccount: 'Local profile',
  loginTabQuick: 'Quick access',
  loginNameLabel: 'Name or alias',
  loginEmailLabel: 'Email (optional)',
  loginEmailPlaceholder: 'you@domain.com',
  loginPasswordLabel: 'Local password (optional)',
  loginPasswordPlaceholder: 'Leave blank to enter without a password',
  loginRememberMe: 'Keep me signed in',
  loginEnterBtn: 'Enter Workspace',
  loginQuickBtn: 'Continue as Guest',
  loginQuickDesc: 'Jump straight in without setting a password. You can customize your profile anytime in Settings.',
  loginContinueAs: (name: string) => `Continue as ${name}`,
  loginSwitchAccount: 'Switch profile or create a new one',
  loginInvalidPassword: 'Incorrect local password.',
  loginHelpLink: 'Need help signing in?',
  loginHelpText: 'Your profile stays encrypted locally on this PC. If you forgot your password, use Quick access to reset it.',
  renameChatTitle: 'Rename chat',
  cancel: 'Cancel',
  save: 'Save',
  photosAndGallery: 'Photos & gallery',
  photosDesc: 'Attach an image to analyze or edit',
  documents: 'Documents',
  documentsDesc: 'Word, PDF, Excel, text and more',

  settingsTitle: 'Settings',
  personalizeTitle: 'Personalize HoDow IA Desk',
  personalizeSub: (tone) => `Personality, tone (${tone}) & more`,
  generalTitle: 'General',
  generalSub: 'Preferences, language, visual feedback & API Key',
  voiceTitle: 'Voice',
  voiceSub: 'Dictation, speed & neural synthesis',
  assistantVoiceTitle: 'Assistant voice',
  assistantVoiceSub: 'Choose voice for read aloud',
  storageTitle: 'Storage',
  storageSub: 'Local usage and data cleanup',
  historyTitle: 'History & data',
  historySub: 'Manage or clear conversations',
  aboutTitle: 'About HoDow IA Desk',
  aboutSub: 'Version 1.0 • THE MASTER FF207 (Yokendry)',
  searchSettingsPlaceholder: 'Search Settings',

  selectTonePrompt: 'Select preferred response tone:',
  toneFriendly: 'Friendly',
  toneFriendlyDesc: 'Warm, empathetic and conversational',
  tonePro: 'Professional',
  toneProDesc: 'Clear, concise and structured',
  toneSerious: 'Serious',
  toneSeriousDesc: 'Direct, formal and analytical',
  toneCreative: 'Creative',
  toneCreativeDesc: 'Expressive, imaginative and detailed',
  customInstructionsLabel: 'Custom instructions:',
  customInstructionsPlaceholder: 'E.g.: Be direct, use clean code examples...',
  savePreferences: 'Save preferences',
  personalityUpdated: 'Personality updated',

  hapticTitle: 'Haptic / visual feedback',
  hapticDesc: 'Micro-animations and interaction confirmation',
  apiKeyTitle: 'API Key (Gemini)',
  apiKeyConfigured: 'Configured and encrypted on Windows',
  apiKeyDefault: 'Using built-in default key',
  themeLabel: 'Theme',
  themeValue: 'OLED Dark',
  languageLabel: 'Language',
  selectLanguageTitle: 'App language',
  languageUpdated: 'Language updated',
  mainEngineLabel: 'Main engine',
  visualEngineLabel: 'Visual engine',

  apiKeyDesc:
    'Enter your Google Gemini API key to use visual features and advanced models. It is stored encrypted on your device via Windows DPAPI.',
  hide: 'Hide',
  show: 'Show',
  clearField: 'Clear field',
  saveApiKey: 'Save API key',
  apiKeySaved: 'API key saved',

  voiceAndAudioTitle: 'Voice & Audio',
  voiceDictationTitle: 'Voice dictation',
  voiceDictationOn: 'Enabled on microphone button',
  voiceDictationOff: 'Disabled',
  ttsVoiceTitle: 'Read aloud voice (TTS)',
  dictationLangTitle: 'Dictation language',
  readingSpeedTitle: 'Reading speed',
  voiceUpdated: 'Voice updated',
  dictationLangUpdated: 'Dictation language updated',
  kokoroNote:
    'HoDow IA Desk neural voice uses Kokoro TTS if active locally or Windows neural voices as automatic fallback.',

  localDbLabel: 'Local database',
  localDbValue: 'Windows Storage',
  storedChatsLabel: 'Stored chats',
  oneConversation: '1 conversation',
  nConversations: (n) => `${n} conversations`,
  freeHistoryBtn: 'Clear chat history',
  storageNote: 'All your history and settings are stored locally on your PC.',
  savedConversationsLabel: 'Saved conversations',
  oneLocalChat: '1 local chat',
  nLocalChats: (n) => `${n} local chats`,
  storageLabel: 'Storage',
  localOnDevice: 'Local on device',
  deleteHistoryBtn: 'Delete chat history',
  deleteHistorySub: 'Deletes all saved conversations',
  historyNote:
    'Conversation data is stored solely on your computer and is not shared with any external server.',
  clearModalTitle: 'Delete chat history',
  clearModalDesc:
    'All chats in history will be deleted. This cannot be undone. Any created memories will be retained.',
  clearModalConfirm: 'Delete chat history',

  versionWindows: 'Version 1.0 • Windows',
  creatorLabel: 'Creator',
  personallyLabel: 'Personally',
  aboutDescription:
    'HoDow IA Desk is an advanced AI platform for Windows with multimodal vision, interactive charts and multi-model architecture designed to deliver the best conversational experience.',

  welcomeToast: (name) => `Welcome, ${name}!`,
  chatDeletedToast: 'Conversation deleted',
  chatRenamedToast: 'Chat renamed',
  historyClearedToast: 'History cleared',
  settingsUpdatedToast: 'Settings updated',
};

const ZH: Translations = {
  hideSidebar: '隐藏侧边栏',
  showSidebar: '显示侧边栏',
  newChat: '新对话',
  options: '选项',
  conversations: '对话列表',
  settings: '设置',
  minimize: '最小化',
  restore: '还原',
  maximize: '最大化',
  close: '关闭',

  searchChats: '搜索对话',
  searchChatsPlaceholder: '搜索对话...',
  recent: '最近',
  noResults: '无结果',
  noConversations: '暂无对话',
  rename: '重命名',
  delete: '删除',
  chatBtn: '新对话',

  helloName: (name) => `你好，${name}。有什么可以帮你的？`,
  howCanIHelp: '有什么我可以帮你的吗？',
  replyPlaceholder: '给 HoDow IA Desk 发送消息',
  listeningPlaceholder: '正在聆听... 请说话',
  transcribingPlaceholder: '正在转录语音...',
  attachTooltip: '添加图片或文档',
  sendTooltip: '发送',
  stopRecordingTooltip: '停止录音',
  voiceDictationTooltip: '语音输入',
  transcribingTooltip: '转录中...',
  scrollToBottom: '回到底部',
  rightClickCopy: '右键复制',
  attachedImage: '已附加图片',
  copyMessageToast: '消息已复制',
  shareToast: '内容已复制，可分享',
  micPermissionToast: '需要麦克风权限以进行语音输入',
  couldNotHearToast: '没有听清，请重试',
  transcribeErrorToast: '音频转录出错',
  errorPrefix: '错误',
  retry: '重试',
  copyAction: '复制',
  likeAction: '赞',
  dislikeAction: '踩',
  listenAction: '朗读',
  stopListenAction: '停止朗读',
  shareAction: '分享',
  copiedToast: '已复制到剪贴板',

  shortcutsTitle: '键盘快捷键',
  shortcutNewChat: '新对话',
  shortcutToggleSidebar: '显示 / 隐藏侧边栏',
  shortcutSearchChats: '搜索对话',
  shortcutFocusInput: '聚焦输入框',
  shortcutToggleMic: '语音输入',
  shortcutSettings: '设置',
  shortcutHelp: '查看快捷键',
  shortcutCloseModal: '关闭弹窗或菜单',
  shortcutSend: '发送消息',
  shortcutNewLine: '换行',

  welcomeTitle: '欢迎使用 HoDow IA Desk',
  welcomeDesc: '怎么称呼你？AI 将使用你的名字来问候和交流。',
  yourNamePlaceholder: '你的名字...',
  continueBtn: '继续',
  signOut: '退出登录',
  signedOutToast: '已退出登录',
  loginHeadline: '你的桌面 AI 工作区',
  loginSubheadline: '登录本地配置文件，保存你的语音偏好、对话记录与视觉工作室。',
  loginTabAccount: '本地账户',
  loginTabQuick: '快速进入',
  loginNameLabel: '名称或昵称',
  loginEmailLabel: '邮箱（可选）',
  loginEmailPlaceholder: 'you@domain.com',
  loginPasswordLabel: '本地密码（可选）',
  loginPasswordPlaceholder: '留空则无需密码直接进入',
  loginRememberMe: '保持登录状态',
  loginEnterBtn: '进入工作区',
  loginQuickBtn: '以访客身份进入',
  loginQuickDesc: '无需设置密码即可立即体验，之后随时可在设置中修改资料。',
  loginContinueAs: (name: string) => `以 ${name} 身份继续`,
  loginSwitchAccount: '切换或新建配置文件',
  loginInvalidPassword: '本地密码不正确。',
  loginHelpLink: '登录遇到问题？',
  loginHelpText: '你的资料会加密保存在本地电脑上。如果忘记密码，可使用快速进入重置。',
  renameChatTitle: '重命名对话',
  cancel: '取消',
  save: '保存',
  photosAndGallery: '照片与图库',
  photosDesc: '附加图片进行分析或编辑',
  documents: '文档',
  documentsDesc: 'Word、PDF、Excel、文本等',

  settingsTitle: '设置',
  personalizeTitle: '个性化 HoDow IA Desk',
  personalizeSub: (tone) => `个性、语气 (${tone}) 等`,
  generalTitle: '通用',
  generalSub: '偏好设置、语言、视觉反馈和 API 密钥',
  voiceTitle: '语音',
  voiceSub: '听写、语速与神经语音合成',
  assistantVoiceTitle: '助手语音',
  assistantVoiceSub: '选择朗读语音',
  storageTitle: '存储',
  storageSub: '本地使用情况与数据清理',
  historyTitle: '历史记录与数据',
  historySub: '管理或清空对话',
  aboutTitle: '关于 HoDow IA Desk',
  aboutSub: '版本 1.0 • THE MASTER FF207 (Yokendry)',
  searchSettingsPlaceholder: '搜索设置',

  selectTonePrompt: '选择偏好的回复语气：',
  toneFriendly: '友好',
  toneFriendlyDesc: '亲切、富有同理心且自然',
  tonePro: '专业',
  toneProDesc: '清晰、简洁且有条理',
  toneSerious: '严谨',
  toneSeriousDesc: '直接、正式且注重分析',
  toneCreative: '创意',
  toneCreativeDesc: '富有表现力、想象力与细节',
  customInstructionsLabel: '自定义指令：',
  customInstructionsPlaceholder: '例如：直接回答，使用清晰的代码示例...',
  savePreferences: '保存偏好',
  personalityUpdated: '个性化设置已更新',

  hapticTitle: '触觉 / 视觉反馈',
  hapticDesc: '交互时的微动画与确认提示',
  apiKeyTitle: 'API 密钥 (Gemini)',
  apiKeyConfigured: '已在 Windows 上加密配置',
  apiKeyDefault: '使用内置默认密钥',
  themeLabel: '主题',
  themeValue: 'OLED 深色',
  languageLabel: '语言',
  selectLanguageTitle: '应用语言',
  languageUpdated: '语言已更新',
  mainEngineLabel: '主引擎',
  visualEngineLabel: '视觉引擎',

  apiKeyDesc:
    '输入你的 Google Gemini API 密钥以使用视觉功能和高级模型。密钥将通过 Windows DPAPI 加密保存在本地设备。',
  hide: '隐藏',
  show: '显示',
  clearField: '清空',
  saveApiKey: '保存 API 密钥',
  apiKeySaved: 'API 密钥已保存',

  voiceAndAudioTitle: '语音与音频',
  voiceDictationTitle: '语音听写',
  voiceDictationOn: '麦克风按钮已启用',
  voiceDictationOff: '已禁用',
  ttsVoiceTitle: '朗读语音 (TTS)',
  dictationLangTitle: '听写语言',
  readingSpeedTitle: '朗读速度',
  voiceUpdated: '语音已更新',
  dictationLangUpdated: '听写语言已更新',
  kokoroNote:
    'HoDow IA Desk 神经语音在本地运行 Kokoro TTS（若启用），或自动回退至 Windows 神经语音。',

  localDbLabel: '本地数据库',
  localDbValue: 'Windows 本地存储',
  storedChatsLabel: '已存储对话',
  oneConversation: '1 个对话',
  nConversations: (n) => `${n} 个对话`,
  freeHistoryBtn: '清理对话历史',
  storageNote: '所有历史记录和设置均保存在本地电脑上。',
  savedConversationsLabel: '已保存对话',
  oneLocalChat: '1 个本地对话',
  nLocalChats: (n) => `${n} 个本地对话`,
  storageLabel: '存储方式',
  localOnDevice: '设备本地',
  deleteHistoryBtn: '删除所有对话历史',
  deleteHistorySub: '删除所有已保存的对话',
  historyNote: '对话数据仅存储在你的电脑上，不会分享给任何外部服务器。',
  clearModalTitle: '删除对话历史',
  clearModalDesc: '历史记录中的所有对话将被删除，此操作无法撤销。已创建的记忆将保留。',
  clearModalConfirm: '删除对话历史',

  versionWindows: '版本 1.0 • Windows',
  creatorLabel: '创建者',
  personallyLabel: '开发者',
  aboutDescription:
    'HoDow IA Desk 是一款适用于 Windows 的高级人工智能平台，具备多模态视觉、交互式图表与多模型架构，旨在提供最佳的对话体验。',

  welcomeToast: (name) => `欢迎，${name}！`,
  chatDeletedToast: '对话已删除',
  chatRenamedToast: '对话已重命名',
  historyClearedToast: '历史记录已清空',
  settingsUpdatedToast: '设置已更新',
};

const KO: Translations = {
  hideSidebar: '사이드바 숨기기',
  showSidebar: '사이드바 보기',
  newChat: '새 채팅',
  options: '옵션',
  conversations: '대화 목록',
  settings: '설정',
  minimize: '최소화',
  restore: '이전 크기로',
  maximize: '최대화',
  close: '닫기',

  searchChats: '채팅 검색',
  searchChatsPlaceholder: '채팅 검색...',
  recent: '최근 항목',
  noResults: '결과 없음',
  noConversations: '대화 없음',
  rename: '이름 바꾸기',
  delete: '삭제',
  chatBtn: '채팅',

  helloName: (name) => `안녕하세요, ${name}님. 무엇을 도와드릴까요?`,
  howCanIHelp: '무엇을 도와드릴까요?',
  replyPlaceholder: 'HoDow IA Desk에 메시지 보내기',
  listeningPlaceholder: '듣고 있습니다... 말씀하세요',
  transcribingPlaceholder: '음성을 변환하는 중...',
  attachTooltip: '이미지 또는 문서 첨부',
  sendTooltip: '보내기',
  stopRecordingTooltip: '녹음 중지',
  voiceDictationTooltip: '음성 입력',
  transcribingTooltip: '변환 중...',
  scrollToBottom: '맨 아래로',
  rightClickCopy: '우클릭하여 복사',
  attachedImage: '첨부된 이미지',
  copyMessageToast: '메시지가 복사되었습니다',
  shareToast: '공유할 수 있도록 복사되었습니다',
  micPermissionToast: '음성 입력을 위해 마이크 권한이 필요합니다',
  couldNotHearToast: '잘 들리지 않았습니다. 다시 시도해 주세요',
  transcribeErrorToast: '오디오 변환 중 오류가 발생했습니다',
  errorPrefix: '오류',
  retry: '다시 시도',
  copyAction: '복사',
  likeAction: '좋아요',
  dislikeAction: '싫어요',
  listenAction: '소리 내어 읽기',
  stopListenAction: '읽기 중지',
  shareAction: '공유',
  copiedToast: '클립보드에 복사되었습니다',

  shortcutsTitle: '키보드 단축키',
  shortcutNewChat: '새 채팅',
  shortcutToggleSidebar: '사이드바 열기 / 닫기',
  shortcutSearchChats: '대화 검색',
  shortcutFocusInput: '메시지 입력창 포커스',
  shortcutToggleMic: '음성 입력',
  shortcutSettings: '설정',
  shortcutHelp: '단축키 보기',
  shortcutCloseModal: '창 또는 메뉴 닫기',
  shortcutSend: '메시지 보내기',
  shortcutNewLine: '줄 바꿈',

  welcomeTitle: 'HoDow IA Desk에 오신 것을 환영합니다',
  welcomeDesc: '성함이 어떻게 되시나요? AI가 회원님의 이름으로 인사하고 대화합니다.',
  yourNamePlaceholder: '이름 입력...',
  continueBtn: '계속',
  signOut: '로그아웃',
  signedOutToast: '로그아웃되었습니다',
  loginHeadline: '나만의 AI 데스크톱 워크스페이스',
  loginSubheadline: '로컬 프로필로 로그인하여 음성, 대화 기록 및 비주얼 스튜디오를 이어가세요.',
  loginTabAccount: '로컬 프로필',
  loginTabQuick: '빠른 접속',
  loginNameLabel: '이름 또는 별칭',
  loginEmailLabel: '이메일 (선택)',
  loginEmailPlaceholder: 'you@domain.com',
  loginPasswordLabel: '로컬 비밀번호 (선택)',
  loginPasswordPlaceholder: '비워 두면 비밀번호 없이 접속',
  loginRememberMe: '로그인 상태 유지',
  loginEnterBtn: '워크스페이스 입장',
  loginQuickBtn: '게스트로 계속하기',
  loginQuickDesc: '비밀번호 없이 바로 시작하세요. 설정에서 언제든 프로필을 변경할 수 있습니다.',
  loginContinueAs: (name: string) => `${name}님으로 계속하기`,
  loginSwitchAccount: '다른 프로필 전환 또는 새로 만들기',
  loginInvalidPassword: '로컬 비밀번호가 일치하지 않습니다.',
  loginHelpLink: '로그인에 문제가 있나요?',
  loginHelpText: '프로필은 이 PC에 암호화되어 저장됩니다. 비밀번호를 잊은 경우 빠른 접속으로 재설정할 수 있습니다.',
  renameChatTitle: '채팅 이름 바꾸기',
  cancel: '취소',
  save: '저장',
  photosAndGallery: '사진 및 갤러리',
  photosDesc: '분석하거나 편집할 이미지 첨부',
  documents: '문서',
  documentsDesc: 'Word, PDF, Excel, 텍스트 등',

  settingsTitle: '설정',
  personalizeTitle: 'HoDow IA Desk 맞춤 설정',
  personalizeSub: (tone) => `성격, 말투 (${tone}) 등`,
  generalTitle: '일반',
  generalSub: '기본 설정, 언어, 시각적 피드백 및 API 키',
  voiceTitle: '음성',
  voiceSub: '받아쓰기, 속도 및 신경망 음성 합성',
  assistantVoiceTitle: '어시스턴트 음성',
  assistantVoiceSub: '소리 내어 읽기 음성 선택',
  storageTitle: '저장소',
  storageSub: '로컬 사용량 및 데이터 정리',
  historyTitle: '기록 및 데이터',
  historySub: '대화 관리 또는 삭제',
  aboutTitle: 'HoDow IA Desk 정보',
  aboutSub: '버전 1.0 • THE MASTER FF207 (Yokendry)',
  searchSettingsPlaceholder: '설정 검색',

  selectTonePrompt: '원하는 응답 말투를 선택하세요:',
  toneFriendly: '친근함',
  toneFriendlyDesc: '다정하고 공감하며 자연스러운 말투',
  tonePro: '전문적',
  toneProDesc: '명확하고 간결하며 체계적인 말투',
  toneSerious: '진지함',
  toneSeriousDesc: '직접적이고 격식 있으며 분석적인 말투',
  toneCreative: '창의적',
  toneCreativeDesc: '표현력이 풍부하고 상상력이 넘치는 말투',
  customInstructionsLabel: '사용자 지정 지침:',
  customInstructionsPlaceholder: '예: 핵심만 말하고 깔끔한 코드 예시를 보여주세요...',
  savePreferences: '설정 저장',
  personalityUpdated: '맞춤 설정이 업데이트되었습니다',

  hapticTitle: '촉각 / 시각적 피드백',
  hapticDesc: '상호작용 시 미세 애니메이션 및 확인',
  apiKeyTitle: 'API 키 (Gemini)',
  apiKeyConfigured: 'Windows에 암호화되어 설정됨',
  apiKeyDefault: '기본 내장 키 사용 중',
  themeLabel: '테마',
  themeValue: 'OLED 다크',
  languageLabel: '언어',
  selectLanguageTitle: '앱 언어',
  languageUpdated: '언어가 업데이트되었습니다',
  mainEngineLabel: '메인 엔진',
  visualEngineLabel: '비주얼 엔진',

  apiKeyDesc:
    '시각적 기능과 고급 모델을 사용하려면 Google Gemini API 키를 입력하세요. Windows DPAPI를 통해 기기에 암호화되어 저장됩니다.',
  hide: '숨기기',
  show: '보기',
  clearField: '지우기',
  saveApiKey: 'API 키 저장',
  apiKeySaved: 'API 키가 저장되었습니다',

  voiceAndAudioTitle: '음성 및 오디오',
  voiceDictationTitle: '음성 받아쓰기',
  voiceDictationOn: '마이크 버튼에서 활성화됨',
  voiceDictationOff: '비활성화됨',
  ttsVoiceTitle: '읽기 음성 (TTS)',
  dictationLangTitle: '받아쓰기 언어',
  readingSpeedTitle: '읽기 속도',
  voiceUpdated: '음성이 업데이트되었습니다',
  dictationLangUpdated: '받아쓰기 언어가 업데이트되었습니다',
  kokoroNote:
    'HoDow IA Desk 신경망 음성은 로컬에서 Kokoro TTS가 활성화된 경우 이를 사용하며, 그렇지 않으면 Windows 신경망 음성을 자동으로 사용합니다.',

  localDbLabel: '로컬 데이터베이스',
  localDbValue: 'Windows 저장소',
  storedChatsLabel: '저장된 채팅',
  oneConversation: '대화 1개',
  nConversations: (n) => `대화 ${n}개`,
  freeHistoryBtn: '채팅 기록 비우기',
  storageNote: '모든 기록과 설정은 PC에 로컬로 저장됩니다.',
  savedConversationsLabel: '저장된 대화',
  oneLocalChat: '로컬 채팅 1개',
  nLocalChats: (n) => `로컬 채팅 ${n}개`,
  storageLabel: '저장 위치',
  localOnDevice: '기기에 로컬 저장',
  deleteHistoryBtn: '채팅 기록 삭제',
  deleteHistorySub: '저장된 모든 대화를 삭제합니다',
  historyNote: '대화 데이터는 컴퓨터에만 저장되며 외부 서버와 공유되지 않습니다.',
  clearModalTitle: '채팅 기록 삭제',
  clearModalDesc: '기록의 모든 채팅이 삭제됩니다. 이 작업은 취소할 수 없습니다. 생성된 메모리는 유지됩니다.',
  clearModalConfirm: '채팅 기록 삭제',

  versionWindows: '버전 1.0 • Windows',
  creatorLabel: '제작자',
  personallyLabel: '개발자',
  aboutDescription:
    'HoDow IA Desk는 멀티모달 비전, 대화형 차트 및 멀티 모델 아키텍처를 갖춘 Windows용 고급 AI 플랫폼으로 최상의 대화 경험을 제공합니다.',

  welcomeToast: (name) => `환영합니다, ${name}님!`,
  chatDeletedToast: '대화가 삭제되었습니다',
  chatRenamedToast: '채팅 이름이 변경되었습니다',
  historyClearedToast: '기록이 삭제되었습니다',
  settingsUpdatedToast: '설정이 업데이트되었습니다',
};

const DICTIONARIES: Record<AppLanguage, Translations> = {
  es: ES,
  en: EN,
  zh: ZH,
  ko: KO,
};

export function getTranslations(lang?: AppLanguage): Translations {
  return DICTIONARIES[lang || 'es'] || ES;
}
