import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppSettings, AttachedDocument, ChatMessage, ChatSession } from './types';
import { TitleBar } from './components/TitleBar';
import { Sidebar } from './components/Sidebar';
import { ChatArea } from './components/ChatArea';
import { SettingsModal } from './components/SettingsModal';
import { ImageStudioModal } from './components/ImageStudioModal';
import { SplashScreen } from './components/SplashScreen';
import { LoginScreen } from './components/LoginScreen';
import {
  AttachedImageViewerModal,
  RenameChatDialog,
  ShortcutsModal,
} from './components/Dialogs';
import { detectImageRequest, extractImagePrompt } from './utils/messageParser';
import { speakText, stopTtsAudio } from './utils/tts';
import { getTranslations } from './utils/i18n';

export function App() {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [feedbackMap, setFeedbackMap] = useState<Record<number, number>>({});
  const [isGenerating, setIsGenerating] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<number | null>(null);

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [sessionToRename, setSessionToRename] = useState<ChatSession | null>(null);
  const [fullscreenPhotoUrl, setFullscreenPhotoUrl] = useState<string | null>(null);
  const [activeStudioProjectId, setActiveStudioProjectId] = useState<string | null>(null);
  const [studioVersionTick, setStudioVersionTick] = useState(0);
  const [toastText, setToastText] = useState<string | null>(null);
  const [minSplashDone, setMinSplashDone] = useState(false);
  const [splashExiting, setSplashExiting] = useState(false);
  const [splashVisible, setSplashVisible] = useState(true);

  const toastTimerRef = useRef<number | null>(null);
  const lastFailedRef = useRef<{
    text: string;
    attachedImagePath: string | null;
    attachedDoc: AttachedDocument | null;
  } | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastText(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastText(null), 2600);
  }, []);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const ctrl = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      if (e.key === 'Escape') {
        if (showShortcuts) {
          setShowShortcuts(false);
          return;
        }
        if (showSettings) {
          setShowSettings(false);
          return;
        }
        if (sessionToRename) {
          setSessionToRename(null);
          return;
        }
        if (fullscreenPhotoUrl) {
          setFullscreenPhotoUrl(null);
          return;
        }
        if (activeStudioProjectId) {
          setActiveStudioProjectId(null);
          return;
        }
      }

      if (!ctrl) return;

      if (key === 'n' && !e.shiftKey) {
        e.preventDefault();
        setActiveSessionId(null);
        window.dispatchEvent(new CustomEvent('hodow:focus-input'));
      } else if ((key === 'b' || e.key === '\\') && !e.shiftKey) {
        e.preventDefault();
        setSidebarOpen((v) => !v);
      } else if (key === 'k' && !e.shiftKey) {
        e.preventDefault();
        setSidebarOpen(true);
        setTimeout(() => window.dispatchEvent(new CustomEvent('hodow:open-search')), 30);
      } else if (key === ',' && !e.shiftKey) {
        e.preventDefault();
        setShowSettings((v) => !v);
      } else if ((e.key === '/' || e.key === '?') && !e.shiftKey) {
        e.preventDefault();
        setShowShortcuts((v) => !v);
      } else if (key === 'l' && !e.shiftKey) {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('hodow:focus-input'));
      } else if (key === 'm' && e.shiftKey) {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('hodow:toggle-mic'));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showShortcuts, showSettings, sessionToRename, fullscreenPhotoUrl, activeStudioProjectId]);

  useEffect(() => {
    const timer = window.setTimeout(() => setMinSplashDone(true), 1350);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!settings || !minSplashDone || splashExiting) return;
    setSplashExiting(true);
    const hideTimer = window.setTimeout(() => setSplashVisible(false), 560);
    return () => window.clearTimeout(hideTimer);
  }, [settings, minSplashDone, splashExiting]);

  useEffect(() => {
    Promise.all([
      window.hodowApi.settings.get(),
      window.hodowApi.db.getSessions(),
      window.hodowApi.db.getFeedback(),
    ]).then(([cfg, sess, fb]) => {
      setSettings(cfg.staySignedIn ? cfg : { ...cfg, isLoggedIn: false });
      setSessions(sess);
      setFeedbackMap(fb);
    });
  }, []);

  useEffect(() => {
    if (activeSessionId === null) {
      setMessages([]);
      return;
    }
    window.hodowApi.db.getMessages(activeSessionId).then(setMessages);
  }, [activeSessionId]);

  const latestModelMessageId = useMemo(() => {
    const modelMsgs = messages.filter((m) => m.role === 'model');
    return modelMsgs.length > 0 ? modelMsgs[modelMsgs.length - 1].id : null;
  }, [messages]);

  const refreshSessionsAndMessages = async (sessionId: number) => {
    const [sess, msgs] = await Promise.all([
      window.hodowApi.db.getSessions(),
      window.hodowApi.db.getMessages(sessionId),
    ]);
    setSessions(sess);
    setMessages(msgs);
  };

  const triggerAiTitleIfNeeded = async (
    sessionId: number,
    userText: string,
    aiContext: string
  ) => {
    const sess = (await window.hodowApi.db.getSessions()).find((s) => s.id === sessionId);
    if (!sess || (sess.title !== 'Nuevo chat' && !sess.title.endsWith('...'))) return;
    await window.hodowApi.ai.generateTitle(sessionId, userText, aiContext);
    setSessions(await window.hodowApi.db.getSessions());
  };

  const handleSendMessage = async (
    text: string,
    attachedImagePath: string | null = null,
    attachedDoc: AttachedDocument | null = null,
    isRetry = false
  ) => {
    if (!text.trim() && !attachedImagePath && !attachedDoc) return;

    lastFailedRef.current = { text, attachedImagePath, attachedDoc };
    setIsGenerating(true);

    let sessionId = activeSessionId;
    try {
      if (sessionId === null) {
        const created = await window.hodowApi.db.createSession('Nuevo chat');
        sessionId = created.id;
        setActiveSessionId(sessionId);
        setSessions(await window.hodowApi.db.getSessions());
      }

      if (!isRetry) {
        const parts: string[] = [];
        if (attachedImagePath) parts.push(`[IMAGE_ATTACHED:${attachedImagePath}]`);
        if (attachedDoc) {
          parts.push(`[DOC_ATTACHED:${attachedDoc.fileName}]`);
          if (attachedDoc.filePath) {
            parts.push(`[DOC_URI:${attachedDoc.filePath}|${attachedDoc.mimeType}]`);
          }
          parts.push(`[DOC_CONTENT]${attachedDoc.extractedText}[/DOC_CONTENT]`);
        }
        if (text.trim()) parts.push(text.trim());
        else if (attachedDoc) parts.push('Analiza y resume este documento.');

        await window.hodowApi.db.insertMessage(sessionId, 'user', parts.join(' '));
        await refreshSessionsAndMessages(sessionId);
      }

      const cleanText = text.toLowerCase().trim();
      const currentMsgs = await window.hodowApi.db.getMessages(sessionId);
      const latestGenImgMsg = [...currentMsgs]
        .reverse()
        .find((m) => m.role === 'model' && m.text.includes('IMAGE_GEN:'));

      // 1. Revert generated image request
      const isRevert =
        latestGenImgMsg &&
        (cleanText.includes('revierte') ||
          cleanText.includes('revertir') ||
          cleanText.includes('deshacer') ||
          cleanText.includes('versión anterior') ||
          cleanText.includes('version anterior') ||
          cleanText.includes('imagen anterior'));

      if (isRevert && latestGenImgMsg) {
        const promptPart = extractImagePrompt(latestGenImgMsg.text);
        const projId = await window.hodowApi.image.projectIdFor(promptPart);
        const res = await window.hodowApi.image.undo(projId);
        const replyMsg = res.ok
          ? 'Listo, revertí la imagen a la versión anterior.'
          : 'Esta imagen ya está en su versión inicial, no hay cambios anteriores que revertir.';
        await window.hodowApi.db.insertMessage(sessionId, 'model', replyMsg);
        setStudioVersionTick((t) => t + 1);
        await refreshSessionsAndMessages(sessionId);
        setIsGenerating(false);
        return;
      }

      // 2. Direct image-to-image edit when user attached a photo
      if (
        attachedImagePath &&
        /(edita|mejora|modifica|cambia|transforma|ajusta|ponle|quítale|quitale|estilo|filtro)/.test(
          cleanText
        )
      ) {
        const editPrompt = text.trim() || 'mejora la iluminación y calidad visual';
        await window.hodowApi.db.insertMessage(
          sessionId,
          'model',
          `IMAGE_EDIT:${attachedImagePath}|${editPrompt}`
        );
        await refreshSessionsAndMessages(sessionId);
        await triggerAiTitleIfNeeded(sessionId, text, `Imagen editada: ${editPrompt}`);
        setIsGenerating(false);
        return;
      }

      // 3. Follow-up edit on latest generated image
      const isFollowUpEdit =
        !attachedImagePath &&
        latestGenImgMsg &&
        /^(edita la imagen|edítala|editala|cámbiale|cambiale|ponle|quítale|quitale|hazla|hazlo)/.test(
          cleanText
        ) &&
        /(edita|cambia|ponle|quita|estilo|fondo|color|oscuro|claro)/.test(cleanText);

      if (isFollowUpEdit && latestGenImgMsg) {
        const promptPart = extractImagePrompt(latestGenImgMsg.text);
        const projId = await window.hodowApi.image.projectIdFor(promptPart);
        await window.hodowApi.image.edit(projId, text.trim());
        await window.hodowApi.db.insertMessage(sessionId, 'model', `IMAGE_GEN:${promptPart}`);
        setStudioVersionTick((t) => t + 1);
        await refreshSessionsAndMessages(sessionId);
        setIsGenerating(false);
        return;
      }

      // 4. Video / Image generation intent detection
      const isImageEditOrMultimodal =
        Boolean(attachedImagePath) ||
        /(edita|mejora|modifica|cambia|transforma|ajusta|filtro)/.test(cleanText);
      const isVideoRequest = /(video|animacion|animación|animar|clip)/.test(cleanText);

      if (isVideoRequest && !isImageEditOrMultimodal) {
        let prompt = text.trim();
        const prefixes = [
          'genera un video de',
          'crea un video de',
          'haz un video de',
          'generar video de',
          'crear video de',
          'video de',
          'animacion de',
          'animación de',
          'generate a video of',
          'create a video of',
          'make a video of',
        ];
        for (const p of prefixes) {
          if (prompt.toLowerCase().startsWith(p)) {
            prompt = prompt.slice(p.length).trim();
            break;
          }
        }
        const finalPrompt =
          prompt || 'a futuristic cyberpunk city with flying vehicles, 8 seconds smooth animation';
        await window.hodowApi.db.insertMessage(sessionId, 'model', `VIDEO_GEN:${finalPrompt}`);
        await refreshSessionsAndMessages(sessionId);
        await triggerAiTitleIfNeeded(sessionId, text, `Video generado: ${finalPrompt}`);
        setIsGenerating(false);
        return;
      }

      const detectedImgPrompt = detectImageRequest(
        cleanText,
        isImageEditOrMultimodal,
        isVideoRequest
      );
      if (detectedImgPrompt) {
        await window.hodowApi.db.insertMessage(
          sessionId,
          'model',
          `IMAGE_GEN:${detectedImgPrompt}`
        );
        await refreshSessionsAndMessages(sessionId);
        await triggerAiTitleIfNeeded(sessionId, text, `Imagen generada: ${detectedImgPrompt}`);
        setIsGenerating(false);
        return;
      }

      // 5. Standard AI query pipeline (Cohere + Gemini fallback)
      const reply = await window.hodowApi.ai.query(sessionId);
      await window.hodowApi.db.insertMessage(sessionId, 'model', reply);
      await refreshSessionsAndMessages(sessionId);

      if (!reply.startsWith('ERROR_DIAGNOSTIC:')) {
        lastFailedRef.current = null;
        await triggerAiTitleIfNeeded(sessionId, text, reply);
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRetry = async () => {
    const last = lastFailedRef.current;
    if (!last || activeSessionId === null) return;
    const msgs = await window.hodowApi.db.getMessages(activeSessionId);
    const lastMsg = msgs[msgs.length - 1];
    if (lastMsg && lastMsg.role === 'model' && lastMsg.text.startsWith('ERROR_DIAGNOSTIC:')) {
      await window.hodowApi.db.deleteMessage(lastMsg.id);
    }
    await handleSendMessage(last.text, last.attachedImagePath, last.attachedDoc, true);
  };

  const handleToggleSpeak = async (messageId: number, rawText: string) => {
    if (!settings) return;
    if (speakingMessageId === messageId) {
      stopTtsAudio();
      setSpeakingMessageId(null);
      return;
    }
    setSpeakingMessageId(messageId);
    await speakText(
      rawText,
      settings.selectedVoiceId,
      settings.voiceSpeedMultiplier,
      () => setSpeakingMessageId(messageId),
      () => setSpeakingMessageId((curr) => (curr === messageId ? null : curr))
    );
  };

  if (!settings) {
    return (
      <div className="w-full h-full bg-[#121212]">
        <SplashScreen exiting={false} />
      </div>
    );
  }

  const t = getTranslations(settings.appLanguage);

  return (
    <div className="w-full h-full relative bg-[#171717] overflow-hidden">
      {splashVisible && <SplashScreen exiting={splashExiting} />}
      <div
        className={`w-full h-full flex flex-col bg-[#171717] text-[#F3F3F3] overflow-hidden transition-all duration-[550ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          splashExiting || !splashVisible ? 'opacity-100 scale-100' : 'opacity-0 scale-[0.985]'
        }`}
      >
      <TitleBar
        sidebarOpen={sidebarOpen}
        appLanguage={settings.appLanguage}
        onToggleSidebar={() => setSidebarOpen((v) => !v)}
        onNewChat={() => setActiveSessionId(null)}
        onOpenSettings={() => setShowSettings(true)}
        onOpenShortcuts={() => setShowShortcuts(true)}
        onSignOut={async () => {
          const next = await window.hodowApi.auth.logout();
          setSettings(next);
          showToast(t.signedOutToast);
        }}
      />

      <div
        className={`flex-1 flex min-h-0 relative pr-2.5 pb-2.5 pt-0.5 transition-[padding] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          sidebarOpen ? 'pl-0' : 'pl-2.5'
        }`}
      >
        <Sidebar
          open={sidebarOpen}
          appLanguage={settings.appLanguage}
          sessions={sessions}
          activeSessionId={activeSessionId}
          onSelectSession={(id) => setActiveSessionId(id)}
          onRenameSession={(sess) => setSessionToRename(sess)}
          onDeleteSession={async (sess) => {
            const updated = await window.hodowApi.db.deleteSession(sess.id);
            setSessions(updated);
            if (activeSessionId === sess.id) setActiveSessionId(null);
            showToast(t.chatDeletedToast);
          }}
          onNewChat={() => setActiveSessionId(null)}
          onOpenSettings={() => setShowSettings(true)}
        />

        <ChatArea
          userName={settings.userName}
          appLanguage={settings.appLanguage}
          messages={messages}
          latestModelMessageId={latestModelMessageId}
          isGenerating={isGenerating}
          speakingMessageId={speakingMessageId}
          feedbackMap={feedbackMap}
          voiceDictationEnabled={settings.voiceDictationEnabled}
          dictationLanguage={settings.dictationLanguage}
          studioVersionTick={studioVersionTick}
          onSendMessage={(t, img, doc) => handleSendMessage(t, img, doc)}
          onRetry={handleRetry}
          onToggleFeedback={async (id, val) => {
            const fb = await window.hodowApi.db.toggleFeedback(id, val);
            setFeedbackMap(fb);
          }}
          onToggleSpeak={handleToggleSpeak}
          onOpenPhoto={(url) => setFullscreenPhotoUrl(url)}
          onOpenStudio={(projId) => setActiveStudioProjectId(projId)}
          onToast={showToast}
        />
      </div>

      {/* Floating Toast Pill */}
      {toastText && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-[70] px-4 py-2 rounded-full bg-[#202024] border border-white/[0.12] shadow-xl text-[13px] font-medium text-white animate-modal-in">
          {toastText}
        </div>
      )}

      {/* Login / Workspace Gate */}
      {(!settings.isLoggedIn || !settings.userName.trim()) && (
        <LoginScreen
          settings={settings}
          onLoginSuccess={(next) => {
            setSettings(next);
            showToast(getTranslations(next.appLanguage).welcomeToast(next.userName));
          }}
          onChangeLanguage={async (lang) => {
            const next = await window.hodowApi.settings.update({ appLanguage: lang });
            setSettings(next);
          }}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={settings}
          sessionCount={sessions.length}
          onUpdateSettings={async (partial) => {
            const next = await window.hodowApi.settings.update(partial);
            setSettings(next);
          }}
          onClearAllChats={async () => {
            const empty = await window.hodowApi.db.clearAllSessions();
            setSessions(empty);
            setActiveSessionId(null);
            setMessages([]);
            showToast(t.historyClearedToast);
          }}
          onLogout={async () => {
            const next = await window.hodowApi.auth.logout();
            setSettings(next);
            setShowSettings(false);
            showToast(t.signedOutToast);
          }}
          onClose={() => setShowSettings(false)}
          onToast={showToast}
        />
      )}

      {sessionToRename && (
        <RenameChatDialog
          initialTitle={sessionToRename.title}
          appLanguage={settings.appLanguage}
          onSave={async (newTitle) => {
            const updated = await window.hodowApi.db.renameSession(sessionToRename.id, newTitle);
            setSessions(updated);
            setSessionToRename(null);
            showToast(t.chatRenamedToast);
          }}
          onDismiss={() => setSessionToRename(null)}
        />
      )}

      {fullscreenPhotoUrl && (
        <AttachedImageViewerModal
          dataUrl={fullscreenPhotoUrl}
          onClose={() => setFullscreenPhotoUrl(null)}
        />
      )}

      {activeStudioProjectId && (
        <ImageStudioModal
          projectId={activeStudioProjectId}
          onClose={() => setActiveStudioProjectId(null)}
          onUpdated={() => setStudioVersionTick((t) => t + 1)}
          onToast={showToast}
        />
      )}

      {showShortcuts && (
        <ShortcutsModal
          appLanguage={settings.appLanguage}
          onClose={() => setShowShortcuts(false)}
        />
      )}
      </div>
    </div>
  );
}

export default App;
