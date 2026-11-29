import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Info,
  Sparkles,
  Settings,
  Volume2,
  Mic,
  List,
  LogOut,
  Trash2,
  ChevronRight,
  Check,
  Search,
  X,
  KeyRound,
  Activity,
  Image as ImageIcon,
  SquarePen,
  Globe,
  User,
  RefreshCw,
  Download,
} from 'lucide-react';
import { AppSettings, AppUpdateStatus } from '../types';
import { VOICE_PERSONALITIES, VOICE_SPEEDS, getVoiceById, getSpeedByMultiplier } from '../utils/tts';
import { APP_LANGUAGES, getLanguageLabel, getTranslations } from '../utils/i18n';

interface SettingsModalProps {
  settings: AppSettings;
  sessionCount: number;
  onUpdateSettings: (partial: Partial<AppSettings>) => Promise<void>;
  onClearAllChats: () => Promise<void>;
  onLogout: () => Promise<void>;
  onClose: () => void;
  onToast: (msg: string) => void;
}

type SettingsScreen =
  | null
  | 'personalizar'
  | 'general'
  | 'general_idioma'
  | 'apikey'
  | 'voz'
  | 'voz_personalidad'
  | 'voz_idioma'
  | 'almacenamiento'
  | 'historial'
  | 'actualizaciones'
  | 'acerca';

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  sessionCount,
  onUpdateSettings,
  onClearAllChats,
  onLogout,
  onClose,
  onToast,
}) => {
  const t = getTranslations(settings.appLanguage);
  const isEs = settings.appLanguage === 'es';
  const [screen, setScreen] = useState<SettingsScreen>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [toneInput, setToneInput] = useState(settings.assistantTone);
  const [instrInput, setInstrInput] = useState(settings.customPersonaInstruction);
  const [apiKeyInput, setApiKeyInput] = useState(settings.customGeminiApiKey);
  const [showKey, setShowKey] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [appVersion, setAppVersion] = useState('1.0.1');
  const [updateStatus, setUpdateStatus] = useState<AppUpdateStatus | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  useEffect(() => {
    window.hodowApi?.app?.getVersion().then(setAppVersion).catch(() => {});
    const off = window.hodowApi?.app?.onUpdateStatus?.((status) => {
      setUpdateStatus(status);
      if (status.state !== 'checking') {
        setCheckingUpdate(false);
      }
    });
    return () => {
      off?.();
    };
  }, []);

  const navigateBack = () => {
    if (screen === 'apikey' || screen === 'general_idioma') setScreen('general');
    else if (screen === 'voz_personalidad' || screen === 'voz_idioma') setScreen('voz');
    else if (screen !== null) setScreen(null);
    else onClose();
  };

  const currentVoice = getVoiceById(settings.selectedVoiceId);
  const currentSpeed = getSpeedByMultiplier(settings.voiceSpeedMultiplier);

  const searchableItems = useMemo(
    () => [
      {
        key: 'personalizar' as const,
        title: t.personalizeTitle,
        sub: t.personalizeSub(settings.assistantTone),
        icon: Sparkles,
      },
      {
        key: 'general' as const,
        title: t.generalTitle,
        sub: t.generalSub,
        icon: Settings,
      },
      {
        key: 'general_idioma' as const,
        title: t.languageLabel,
        sub: getLanguageLabel(settings.appLanguage),
        icon: Globe,
      },
      {
        key: 'voz' as const,
        title: t.voiceTitle,
        sub: t.voiceSub,
        icon: Volume2,
      },
      {
        key: 'voz_personalidad' as const,
        title: t.assistantVoiceTitle,
        sub: t.assistantVoiceSub,
        icon: Mic,
      },
      {
        key: 'almacenamiento' as const,
        title: t.storageTitle,
        sub: t.storageSub,
        icon: List,
      },
      {
        key: 'historial' as const,
        title: t.historyTitle,
        sub: t.historySub,
        icon: Trash2,
      },
      {
        key: 'actualizaciones' as const,
        title: isEs ? 'Actualizaciones' : 'App Updates',
        sub: isEs ? `Versión actual v${appVersion}` : `Current version v${appVersion}`,
        icon: RefreshCw,
      },
      {
        key: 'acerca' as const,
        title: t.aboutTitle,
        sub: t.aboutSub,
        icon: Info,
      },
    ],
    [settings.assistantTone, settings.appLanguage, t]
  );

  const filteredItems = useMemo(() => {
    if (!searchQuery.trim()) return searchableItems;
    const q = searchQuery.toLowerCase();
    return searchableItems.filter(
      (i) => i.title.toLowerCase().includes(q) || i.sub.toLowerCase().includes(q)
    );
  }, [searchableItems, searchQuery]);

  const TopBar: React.FC<{ title: string; right?: React.ReactNode }> = ({ title, right }) => (
    <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06] shrink-0">
      <button
        onClick={navigateBack}
        className="w-10 h-10 rounded-full bg-[#1E1E22] hover:bg-[#2A2A30] flex items-center justify-center text-white cursor-pointer"
      >
        <ArrowLeft className="w-5 h-5" />
      </button>
      <h2 className="text-[17px] font-bold text-white">{title}</h2>
      {right || <div className="w-10 h-10" />}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 animate-modal-in">
      <div className="w-full max-w-[540px] h-[86vh] max-h-[720px] rounded-[28px] bg-black border border-white/[0.1] shadow-2xl flex flex-col overflow-hidden">
        {screen === null && (
          <>
            <TopBar
              title={t.settingsTitle}
              right={
                <button
                  onClick={() => setScreen('acerca')}
                  className="w-10 h-10 rounded-full bg-[#1E1E22] hover:bg-[#2A2A30] flex items-center justify-center text-white cursor-pointer"
                >
                  <Info className="w-5 h-5" />
                </button>
              }
            />

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {!searchQuery.trim() ? (
                <>
                  {/* ── Account Card ── */}
                  <div className="rounded-[22px] bg-[#1C1C1F] border border-white/[0.08] px-4 py-4 flex items-center gap-3.5">
                    {/* Avatar circle with initials */}
                    <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#3B72F6] to-[#60A5FA] flex items-center justify-center shrink-0 select-none">
                      <span className="text-[16px] font-bold text-white leading-none">
                        {settings.userName?.trim()
                          ? settings.userName.trim()[0].toUpperCase()
                          : <User className="w-5 h-5" />}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[15px] font-semibold text-white truncate">
                        {settings.userName?.trim() || (isEs ? 'Usuario' : 'User')}
                      </div>
                      {settings.userEmail?.trim() ? (
                        <div className="text-[12px] text-[#A0A0A6] truncate">{settings.userEmail}</div>
                      ) : (
                        <div className="text-[12px] text-[#A0A0A6]">
                          {settings.authProvider === 'google' ? 'Google' : isEs ? 'Cuenta local' : 'Local account'}
                        </div>
                      )}
                    </div>
                    <button
                      onClick={onLogout}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.06] hover:bg-red-500/20 hover:text-red-400 text-[12px] text-[#A0A0A6] font-medium transition-colors cursor-pointer shrink-0"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{isEs ? 'Salir' : 'Sign out'}</span>
                    </button>
                  </div>
                  {/* Personalizar featured card */}
                  <button
                    onClick={() => setScreen('personalizar')}
                    className="w-full flex items-center gap-3.5 px-4 py-4 rounded-[22px] bg-[#1C1C1F] border border-white/[0.08] hover:border-white/20 transition-all text-left cursor-pointer"
                  >
                    <div className="w-10 h-10 rounded-full bg-white/[0.08] flex items-center justify-center text-[#38BDF8] shrink-0">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <div className="flex-1">
                      <div className="text-[15px] font-semibold text-white">{t.personalizeTitle}</div>
                      <div className="text-[12px] text-[#A0A0A6]">
                        {t.personalizeSub(settings.assistantTone)}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#A0A0A6]" />
                  </button>

                  {/* Grouped menu */}
                  <div className="rounded-[22px] bg-[#161618] border border-white/[0.08] divide-y divide-white/[0.06] overflow-hidden">
                    {[
                      { icon: Settings, title: t.generalTitle, target: 'general' as const },
                      { icon: Volume2, title: t.voiceTitle, target: 'voz' as const },
                      { icon: List, title: t.storageTitle, target: 'almacenamiento' as const },
                      { icon: Trash2, title: t.historyTitle, target: 'historial' as const },
                      { icon: RefreshCw, title: isEs ? 'Actualizaciones' : 'App Updates', target: 'actualizaciones' as const },
                    ].map((row) => (
                      <button
                        key={row.target}
                        onClick={() => setScreen(row.target)}
                        className="w-full flex items-center gap-3.5 px-4 py-3.5 hover:bg-white/[0.04] transition-colors text-left cursor-pointer"
                      >
                        <row.icon className="w-5 h-5 text-white/85" />
                        <span className="flex-1 text-[15px] font-medium text-white">{row.title}</span>
                        <ChevronRight className="w-4 h-4 text-[#A0A0A6]/60" />
                      </button>
                    ))}
                  </div>
                </>
              ) : filteredItems.length === 0 ? (
                <div className="py-12 text-center text-[14px] text-[#A0A0A6]">{t.noResults}</div>
              ) : (
                <div className="rounded-[22px] bg-[#161618] border border-white/[0.08] divide-y divide-white/[0.06] overflow-hidden">
                  {filteredItems.map((item) => (
                    <button
                      key={item.key}
                      onClick={() => setScreen(item.key)}
                      className="w-full flex items-center gap-3.5 px-4 py-3.5 hover:bg-white/[0.04] transition-colors text-left cursor-pointer"
                    >
                      <item.icon className="w-5 h-5 text-white/85 shrink-0" />
                      <div className="flex-1">
                        <div className="text-[15px] font-medium text-white">{item.title}</div>
                        <div className="text-[11px] text-[#A0A0A6]">{item.sub}</div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#A0A0A6]/60" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Bottom Search Pill */}
            <div className="p-4 border-t border-white/[0.06]">
              <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-full bg-[#1E1E22] border border-white/[0.08] focus-within:border-white/25">
                <Search className="w-4 h-4 text-[#A0A0A6]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.searchSettingsPlaceholder}
                  className="flex-1 bg-transparent text-[14px] text-white placeholder-[#A0A0A6] outline-none"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </>
        )}

        {screen === 'personalizar' && (
          <>
            <TopBar title={t.personalizeTitle} />
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <p className="text-[13px] text-[#A0A0A6]">
                {t.selectTonePrompt}
              </p>
              <div className="space-y-2">
                {[
                  ['Amigable', t.toneFriendly, t.toneFriendlyDesc],
                  ['Profesional', t.tonePro, t.toneProDesc],
                  ['Serio', t.toneSerious, t.toneSeriousDesc],
                  ['Creativo', t.toneCreative, t.toneCreativeDesc],
                ].map(([toneValue, label, desc]) => {
                  const selected = toneInput.toLowerCase() === toneValue.toLowerCase();
                  return (
                    <button
                      key={toneValue}
                      onClick={() => setToneInput(toneValue)}
                      className={`w-full flex items-center justify-between px-4 py-3.5 rounded-[18px] border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'bg-white/[0.12] border-[#38BDF8]'
                          : 'bg-[#1C1C1F] border-white/[0.08] hover:border-white/20'
                      }`}
                    >
                      <div>
                        <div className="text-[14px] font-semibold text-white">{label}</div>
                        <div className="text-[11.5px] text-[#A0A0A6]">{desc}</div>
                      </div>
                      {selected && <Check className="w-4 h-4 text-[#38BDF8]" />}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2">
                <label className="text-[13px] font-semibold text-white block">
                  {t.customInstructionsLabel}
                </label>
                <textarea
                  rows={4}
                  value={instrInput}
                  onChange={(e) => setInstrInput(e.target.value)}
                  placeholder={t.customInstructionsPlaceholder}
                  className="w-full rounded-[18px] bg-[#101013] border border-[#2A2A2E] focus:border-white/35 p-3.5 text-[13.5px] text-white placeholder-[#A0A0A6]/60 outline-none resize-none"
                />
              </div>
            </div>
            <div className="p-4">
              <button
                onClick={async () => {
                  await onUpdateSettings({
                    assistantTone: toneInput,
                    customPersonaInstruction: instrInput.trim(),
                  });
                  onToast(t.personalityUpdated);
                  setScreen(null);
                }}
                className="w-full h-12 rounded-full bg-white text-black font-bold text-[14px] hover:bg-white/90 cursor-pointer"
              >
                {t.savePreferences}
              </button>
            </div>
          </>
        )}

        {screen === 'general' && (
          <>
            <TopBar title={t.generalTitle} />
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <div className="rounded-[22px] bg-[#161618] border border-white/[0.08] divide-y divide-white/[0.06] overflow-hidden">
                <div
                  onClick={() =>
                    onUpdateSettings({ hapticFeedbackEnabled: !settings.hapticFeedbackEnabled })
                  }
                  className="flex items-center justify-between px-4 py-3.5 cursor-pointer hover:bg-white/[0.03]"
                >
                  <div className="flex items-center gap-3.5">
                    <Activity className="w-5 h-5 text-white/85" />
                    <div>
                      <div className="text-[14px] font-medium text-white">{t.hapticTitle}</div>
                      <div className="text-[11px] text-[#A0A0A6]">
                        {t.hapticDesc}
                      </div>
                    </div>
                  </div>
                  <div
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors ${
                      settings.hapticFeedbackEnabled ? 'bg-[#38BDF8]' : 'bg-[#2C2C32]'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full transition-transform ${
                        settings.hapticFeedbackEnabled
                          ? 'translate-x-5 bg-black'
                          : 'translate-x-0 bg-[#B0B0B8]'
                      }`}
                    />
                  </div>
                </div>

                <button
                  onClick={() => setScreen('apikey')}
                  className="w-full flex items-center gap-3.5 px-4 py-3.5 hover:bg-white/[0.04] text-left cursor-pointer"
                >
                  <KeyRound className="w-5 h-5 text-white/85" />
                  <div className="flex-1">
                    <div className="text-[14px] font-medium text-white">{t.apiKeyTitle}</div>
                    <div className="text-[11px] text-[#A0A0A6]">
                      {settings.customGeminiApiKey ? t.apiKeyConfigured : t.apiKeyDefault}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#A0A0A6]/60" />
                </button>
              </div>

              <div className="rounded-[22px] bg-[#161618] border border-white/[0.08] divide-y divide-white/[0.06] overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3.5">
                  <span className="text-[14px] text-white">{t.themeLabel}</span>
                  <span className="text-[13px] font-medium text-[#A0A0A6]">{t.themeValue}</span>
                </div>

                <button
                  onClick={() => setScreen('general_idioma')}
                  className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-white/[0.04] transition-colors text-left cursor-pointer"
                >
                  <span className="text-[14px] text-white">{t.languageLabel}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-medium text-[#38BDF8]">
                      {getLanguageLabel(settings.appLanguage)}
                    </span>
                    <ChevronRight className="w-4 h-4 text-[#A0A0A6]/60" />
                  </div>
                </button>

                <div className="flex items-center justify-between px-4 py-3.5">
                  <span className="text-[14px] text-white">{t.mainEngineLabel}</span>
                  <span className="text-[13px] font-medium text-[#A0A0A6]">North Mini Code</span>
                </div>

                <div className="flex items-center justify-between px-4 py-3.5">
                  <span className="text-[14px] text-white">{t.visualEngineLabel}</span>
                  <span className="text-[13px] font-medium text-[#A0A0A6]">Gemini 2.5 Flash</span>
                </div>
              </div>
            </div>
          </>
        )}

        {screen === 'general_idioma' && (
          <>
            <TopBar title={t.selectLanguageTitle} />
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {APP_LANGUAGES.map((lang) => {
                const selected = (settings.appLanguage || 'es') === lang.id;
                return (
                  <button
                    key={lang.id}
                    onClick={async () => {
                      await onUpdateSettings({ appLanguage: lang.id });
                      const nextT = getTranslations(lang.id);
                      onToast(nextT.languageUpdated);
                      navigateBack();
                    }}
                    className={`w-full flex items-center justify-between px-4 py-3.5 rounded-[18px] border text-left transition-colors cursor-pointer ${
                      selected
                        ? 'bg-white/[0.12] border-[#38BDF8]'
                        : 'bg-[#1C1C1F] border-white/[0.08] hover:border-white/20'
                    }`}
                  >
                    <div>
                      <div className="text-[14.5px] font-semibold text-white">{lang.nativeName}</div>
                      <div className="text-[11.5px] text-[#A0A0A6]">{lang.sub}</div>
                    </div>
                    {selected && <Check className="w-4 h-4 text-[#38BDF8]" />}
                  </button>
                );
              })}
            </div>
          </>
        )}

        {screen === 'apikey' && (
          <>
            <TopBar title={t.apiKeyTitle} />
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <p className="text-[13px] text-[#A0A0A6] leading-relaxed">
                {t.apiKeyDesc}
              </p>
              <div className="flex items-center rounded-[18px] bg-[#101013] border border-[#2A2A2E] focus-within:border-white/35 px-3.5 py-2.5">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  placeholder="AIza..."
                  className="flex-1 bg-transparent text-[13.5px] text-white placeholder-[#A0A0A6]/50 outline-none"
                />
                <button
                  onClick={() => setShowKey((v) => !v)}
                  className="text-[12px] font-semibold text-[#38BDF8] px-2 cursor-pointer"
                >
                  {showKey ? t.hide : t.show}
                </button>
              </div>
              {apiKeyInput && (
                <div className="flex justify-end">
                  <button
                    onClick={() => setApiKeyInput('')}
                    className="text-[12px] text-red-400 hover:underline cursor-pointer"
                  >
                    {t.clearField}
                  </button>
                </div>
              )}
            </div>
            <div className="p-4">
              <button
                onClick={async () => {
                  await onUpdateSettings({ customGeminiApiKey: apiKeyInput.trim() });
                  onToast(t.apiKeySaved);
                  navigateBack();
                }}
                className="w-full h-12 rounded-full bg-white text-black font-bold text-[14px] hover:bg-white/90 cursor-pointer"
              >
                {t.saveApiKey}
              </button>
            </div>
          </>
        )}

        {screen === 'voz' && (
          <>
            <TopBar title={t.voiceAndAudioTitle} />
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <div className="rounded-[22px] bg-[#161618] border border-white/[0.08] divide-y divide-white/[0.06] overflow-hidden">
                <div
                  onClick={() =>
                    onUpdateSettings({ voiceDictationEnabled: !settings.voiceDictationEnabled })
                  }
                  className="flex items-center justify-between px-4 py-3.5 cursor-pointer hover:bg-white/[0.03]"
                >
                  <div className="flex items-center gap-3.5">
                    <Mic className="w-5 h-5 text-white/85" />
                    <div>
                      <div className="text-[14px] font-medium text-white">{t.voiceDictationTitle}</div>
                      <div className="text-[11px] text-[#A0A0A6]">
                        {settings.voiceDictationEnabled ? t.voiceDictationOn : t.voiceDictationOff}
                      </div>
                    </div>
                  </div>
                  <div
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors ${
                      settings.voiceDictationEnabled ? 'bg-[#38BDF8]' : 'bg-[#2C2C32]'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full transition-transform ${
                        settings.voiceDictationEnabled
                          ? 'translate-x-5 bg-black'
                          : 'translate-x-0 bg-[#B0B0B8]'
                      }`}
                    />
                  </div>
                </div>

                <button
                  onClick={() => setScreen('voz_personalidad')}
                  className="w-full flex items-center gap-3.5 px-4 py-3.5 hover:bg-white/[0.04] text-left cursor-pointer"
                >
                  <Volume2 className="w-5 h-5 text-white/85" />
                  <div className="flex-1">
                    <div className="text-[14px] font-medium text-white">{t.ttsVoiceTitle}</div>
                    <div className="text-[11px] text-[#A0A0A6]">
                      {currentVoice.name} • {currentVoice.localeTag}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#A0A0A6]/60" />
                </button>

                <button
                  onClick={() => setScreen('voz_idioma')}
                  className="w-full flex items-center gap-3.5 px-4 py-3.5 hover:bg-white/[0.04] text-left cursor-pointer"
                >
                  <Activity className="w-5 h-5 text-white/85" />
                  <div className="flex-1">
                    <div className="text-[14px] font-medium text-white">{t.dictationLangTitle}</div>
                    <div className="text-[11px] text-[#A0A0A6]">
                      {settings.dictationLanguage === 'es-419'
                        ? 'Español (Latinoamérica)'
                        : settings.dictationLanguage === 'en-US'
                        ? 'English (US)'
                        : settings.dictationLanguage === 'zh-CN'
                        ? '中文 (简体)'
                        : settings.dictationLanguage === 'ko-KR'
                        ? '한국어'
                        : 'Español (es-ES)'}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#A0A0A6]/60" />
                </button>
              </div>

              {/* Speed selector */}
              <div className="rounded-[22px] bg-[#161618] border border-white/[0.08] p-4 space-y-2.5">
                <div className="text-[14px] font-semibold text-white">{t.readingSpeedTitle}</div>
                <div className="grid grid-cols-3 gap-2">
                  {VOICE_SPEEDS.map((sp) => {
                    const selected = sp.id === currentSpeed.id;
                    return (
                      <button
                        key={sp.id}
                        onClick={() => onUpdateSettings({ voiceSpeedMultiplier: sp.multiplier })}
                        className={`h-10 rounded-full text-[13px] font-semibold transition-colors cursor-pointer ${
                          selected
                            ? 'bg-white text-black'
                            : 'bg-[#232327] text-white hover:bg-[#2E2E34]'
                        }`}
                      >
                        {sp.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <p className="text-[12px] text-[#A0A0A6] px-1 leading-relaxed">
                {t.kokoroNote}
              </p>
            </div>
          </>
        )}

        {screen === 'voz_personalidad' && (
          <>
            <TopBar title={t.ttsVoiceTitle} />
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {VOICE_PERSONALITIES.map((voice) => {
                const selected = voice.id === settings.selectedVoiceId;
                return (
                  <button
                    key={voice.id}
                    onClick={async () => {
                      await onUpdateSettings({ selectedVoiceId: voice.id });
                      onToast(t.voiceUpdated);
                      navigateBack();
                    }}
                    className={`w-full flex items-center justify-between px-4 py-3.5 rounded-[18px] border text-left cursor-pointer ${
                      selected
                        ? 'bg-white/[0.12] border-[#38BDF8]'
                        : 'bg-[#1C1C1F] border-white/[0.08] hover:border-white/20'
                    }`}
                  >
                    <div>
                      <div className="text-[14px] font-semibold text-white">{voice.tag}</div>
                      <div className="text-[11.5px] text-[#A0A0A6]">{voice.description}</div>
                    </div>
                    {selected && <Check className="w-4 h-4 text-[#38BDF8]" />}
                  </button>
                );
              })}
            </div>
          </>
        )}

        {screen === 'voz_idioma' && (
          <>
            <TopBar title={t.dictationLangTitle} />
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {[
                ['es-ES', 'Español (España)'],
                ['es-419', 'Español (Latinoamérica)'],
                ['en-US', 'English (United States)'],
                ['zh-CN', '中文 (简体)'],
                ['ko-KR', '한국어'],
              ].map(([tag, label]) => {
                const selected = settings.dictationLanguage === tag;
                return (
                  <button
                    key={tag}
                    onClick={async () => {
                      await onUpdateSettings({ dictationLanguage: tag });
                      onToast(t.dictationLangUpdated);
                      navigateBack();
                    }}
                    className={`w-full flex items-center justify-between px-4 py-3.5 rounded-[18px] border text-left cursor-pointer ${
                      selected
                        ? 'bg-white/[0.12] border-[#38BDF8]'
                        : 'bg-[#1C1C1F] border-white/[0.08] hover:border-white/20'
                    }`}
                  >
                    <div>
                      <div className="text-[14px] font-semibold text-white">{label}</div>
                      <div className="text-[11.5px] text-[#A0A0A6]">{tag}</div>
                    </div>
                    {selected && <Check className="w-4 h-4 text-[#38BDF8]" />}
                  </button>
                );
              })}
            </div>
          </>
        )}

        {screen === 'almacenamiento' && (
          <>
            <TopBar title={t.storageTitle} />
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <div className="rounded-[22px] bg-[#161618] border border-white/[0.08] divide-y divide-white/[0.06] overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3.5">
                  <span className="text-[14px] text-white">{t.localDbLabel}</span>
                  <span className="text-[13px] font-medium text-[#A0A0A6]">{t.localDbValue}</span>
                </div>
                <div className="flex items-center justify-between px-4 py-3.5">
                  <span className="text-[14px] text-white">{t.storedChatsLabel}</span>
                  <span className="text-[13px] font-medium text-[#A0A0A6]">
                    {sessionCount === 1 ? t.oneConversation : t.nConversations(sessionCount)}
                  </span>
                </div>
                <button
                  onClick={() => setShowClearConfirm(true)}
                  className="w-full flex items-center gap-3.5 px-4 py-3.5 hover:bg-red-500/10 text-left cursor-pointer"
                >
                  <Trash2 className="w-5 h-5 text-red-400" />
                  <span className="flex-1 text-[14px] font-medium text-red-400">
                    {t.freeHistoryBtn}
                  </span>
                  <ChevronRight className="w-4 h-4 text-red-400/50" />
                </button>
              </div>
              <p className="text-[12px] text-[#A0A0A6] px-1">
                {t.storageNote}
              </p>
            </div>
          </>
        )}

        {screen === 'historial' && (
          <>
            <TopBar title={t.historyTitle} />
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <div className="rounded-[22px] bg-[#161618] border border-white/[0.08] divide-y divide-white/[0.06] overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3.5">
                  <span className="text-[14px] text-white">{t.savedConversationsLabel}</span>
                  <span className="text-[13px] font-medium text-[#A0A0A6]">
                    {sessionCount === 1 ? t.oneLocalChat : t.nLocalChats(sessionCount)}
                  </span>
                </div>
                <div className="flex items-center justify-between px-4 py-3.5">
                  <span className="text-[14px] text-white">{t.storageLabel}</span>
                  <span className="text-[13px] font-medium text-[#A0A0A6]">{t.localOnDevice}</span>
                </div>
                <button
                  onClick={() => setShowClearConfirm(true)}
                  className="w-full flex items-center gap-3.5 px-4 py-3.5 hover:bg-red-500/10 text-left cursor-pointer"
                >
                  <Trash2 className="w-5 h-5 text-red-400" />
                  <div className="flex-1">
                    <div className="text-[14px] font-medium text-red-400">
                      {t.deleteHistoryBtn}
                    </div>
                    <div className="text-[11px] text-[#A0A0A6]">
                      {t.deleteHistorySub}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-red-400/50" />
                </button>
              </div>
              <p className="text-[12px] text-[#A0A0A6] px-1 leading-relaxed">
                {t.historyNote}
              </p>
            </div>
          </>
        )}

        {screen === 'actualizaciones' && (
          <>
            <TopBar title={isEs ? 'Actualizaciones' : 'App Updates'} />
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <div className="rounded-[22px] bg-[#161618] border border-white/[0.08] p-5 flex flex-col items-center gap-3 text-center">
                <div className="w-12 h-12 rounded-full bg-[#3B72F6]/15 border border-[#3B72F6]/30 flex items-center justify-center text-[#60A5FA]">
                  <RefreshCw className={`w-5 h-5 ${checkingUpdate || updateStatus?.state === 'checking' ? 'animate-spin' : ''}`} />
                </div>
                <div>
                  <div className="text-[16px] font-bold text-white">HoDow IA Desk v{appVersion}</div>
                  <div className="text-[12.5px] text-[#A0A0A6] mt-1">
                    {updateStatus?.state === 'checking' || checkingUpdate
                      ? (isEs ? 'Buscando nuevas versiones...' : 'Checking for updates...')
                      : updateStatus?.state === 'available'
                      ? (isEs ? `¡Nueva versión disponible: v${updateStatus.version}!` : `New version available: v${updateStatus.version}!`)
                      : updateStatus?.state === 'downloading'
                      ? (isEs ? `Descargando actualización... ${updateStatus.percent}%` : `Downloading update... ${updateStatus.percent}%`)
                      : updateStatus?.state === 'downloaded'
                      ? (isEs ? `Versión v${updateStatus.version} lista para instalar.` : `Version v${updateStatus.version} ready to install.`)
                      : updateStatus?.state === 'not-available'
                      ? (isEs ? 'Ya tienes la última versión instalada.' : 'You are on the latest version.')
                      : updateStatus?.state === 'error'
                      ? updateStatus.message
                      : (isEs ? 'Las actualizaciones se descargan automáticamente dentro de la app.' : 'Updates are downloaded automatically inside the app.')}
                  </div>
                </div>

                <div className="w-full pt-2 flex flex-col gap-2">
                  {updateStatus?.state === 'available' && (
                    <button
                      onClick={() => window.hodowApi?.app?.downloadUpdate()}
                      className="w-full h-11 rounded-full bg-[#3B72F6] hover:bg-[#4a7fff] text-white font-semibold text-[14px] flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>{isEs ? 'Descargar actualización' : 'Download update'}</span>
                    </button>
                  )}

                  {updateStatus?.state === 'downloaded' && (
                    <button
                      onClick={() => window.hodowApi?.app?.installUpdate()}
                      className="w-full h-11 rounded-full bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-[14px] cursor-pointer"
                    >
                      {isEs ? 'Instalar y reiniciar ahora' : 'Install & restart now'}
                    </button>
                  )}

                  {updateStatus?.state !== 'downloaded' && updateStatus?.state !== 'downloading' && (
                    <button
                      disabled={checkingUpdate}
                      onClick={async () => {
                        setCheckingUpdate(true);
                        const res = await window.hodowApi?.app?.checkUpdate();
                        if (res && !res.ok && res.error) {
                          setUpdateStatus({ state: 'error', message: res.error });
                          setCheckingUpdate(false);
                        } else if (res?.devMode) {
                          setUpdateStatus({ state: 'not-available', version: res.currentVersion || appVersion });
                          setCheckingUpdate(false);
                        }
                      }}
                      className="w-full h-11 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-white font-semibold text-[14px] cursor-pointer disabled:opacity-60"
                    >
                      {isEs ? 'Buscar actualizaciones' : 'Check for updates'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </>
        )}

        {screen === 'acerca' && (
          <>
            <TopBar title={t.aboutTitle} />
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <div className="rounded-[22px] bg-[#161618] border border-white/[0.08] p-5 flex flex-col items-center gap-2.5">
                <div className="relative flex items-center justify-center">
                  <div className="absolute w-20 h-20 rounded-full bg-white/[0.14] blur-xl pointer-events-none" />
                  <img
                    src="./hodow_logo.png"
                    alt="HoDow IA Desk"
                    className="relative w-16 h-auto object-contain drop-shadow-[0_0_10px_rgba(255,255,255,0.16)]"
                  />
                </div>
                <div className="text-[20px] font-bold text-white">HoDow IA Desk</div>
                <div className="text-[13px] text-[#A0A0A6]">{t.versionWindows}</div>
              </div>

              <div className="rounded-[22px] bg-[#161618] border border-white/[0.08] divide-y divide-white/[0.06] overflow-hidden">
                {[
                  { icon: SquarePen, label: t.creatorLabel, val: 'THE MASTER FF207' },
                  { icon: Info, label: t.personallyLabel, val: 'Yokendry' },
                  { icon: Activity, label: t.mainEngineLabel, val: 'Cohere North Mini Code' },
                  { icon: ImageIcon, label: t.visualEngineLabel, val: 'Google Gemini 2.5 Flash' },
                ].map((r) => (
                  <div key={r.label} className="flex items-center gap-3 px-4 py-3.5">
                    <r.icon className="w-4 h-4 text-white/70" />
                    <span className="flex-1 text-[14px] text-white">{r.label}</span>
                    <span className="text-[13px] font-medium text-[#A0A0A6]">{r.val}</span>
                  </div>
                ))}
              </div>

              <p className="text-[12px] text-[#A0A0A6] text-center leading-relaxed px-2">
                {t.aboutDescription}
              </p>
            </div>
          </>
        )}
      </div>

      {/* Clear History Confirmation */}
      {showClearConfirm && (
        <div className="fixed inset-0 z-[60] bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-[380px] rounded-[28px] bg-[#262626] p-6 space-y-4 animate-modal-in">
            <h3 className="text-[19px] font-bold text-white">{t.clearModalTitle}</h3>
            <p className="text-[14.5px] text-[#B3B3B8] leading-relaxed">
              {t.clearModalDesc}
            </p>
            <div className="space-y-2.5 pt-2">
              <button
                onClick={async () => {
                  await onClearAllChats();
                  setShowClearConfirm(false);
                  setScreen(null);
                }}
                className="w-full h-12 rounded-full bg-[#D91B24] hover:bg-[#B9161E] text-white font-bold text-[14.5px] cursor-pointer"
              >
                {t.clearModalConfirm}
              </button>
              <button
                onClick={() => setShowClearConfirm(false)}
                className="w-full h-12 rounded-full bg-[#3A3A3C] hover:bg-[#48484A] text-white font-semibold text-[14.5px] cursor-pointer"
              >
                {t.cancel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
