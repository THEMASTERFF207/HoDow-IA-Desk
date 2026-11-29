import React, { useEffect, useRef, useState } from 'react';
import {
  Plus,
  ArrowUp,
  Mic,
  Square,
  X,
  FileText,
  ArrowDown,
  Copy,
  ThumbsUp,
  ThumbsDown,
  Volume2,
  Share2,
  RefreshCw,
} from 'lucide-react';
import { AppLanguage, AttachedDocument, ChatMessage } from '../types';
import { extractImagePrompt, parseUserMessage } from '../utils/messageParser';
import { getTranslations } from '../utils/i18n';
import { MarkdownRenderer } from './MarkdownRenderer';
import { ImageBubble } from './ImageBubble';
import { PlusActionMenu } from './Dialogs';
import { Tooltip } from './Tooltip';

interface ChatAreaProps {
  userName: string;
  appLanguage?: AppLanguage;
  messages: ChatMessage[];
  latestModelMessageId: number | null;
  isGenerating: boolean;
  speakingMessageId: number | null;
  feedbackMap: Record<number, number>;
  voiceDictationEnabled: boolean;
  dictationLanguage: string;
  studioVersionTick: number;
  onSendMessage: (
    text: string,
    attachedImagePath?: string | null,
    attachedDoc?: AttachedDocument | null
  ) => void;
  onRetry: () => void;
  onToggleFeedback: (messageId: number, value: number) => void;
  onToggleSpeak: (messageId: number, rawText: string) => void;
  onOpenPhoto: (dataUrl: string) => void;
  onOpenStudio: (projectId: string) => void;
  onToast: (msg: string) => void;
}

const AsyncLocalImage: React.FC<{
  filePath: string;
  alt: string;
  className?: string;
  onClick?: (dataUrl: string) => void;
}> = ({ filePath, alt, className, onClick }) => {
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    window.hodowApi.image.readDataUrl(filePath).then((url) => {
      if (mounted) setDataUrl(url);
    });
    return () => {
      mounted = false;
    };
  }, [filePath]);

  if (!dataUrl) return null;
  return (
    <img
      src={dataUrl}
      alt={alt}
      onClick={() => onClick?.(dataUrl)}
      className={className}
    />
  );
};

const ImageGenEntry: React.FC<{
  message: ChatMessage;
  isLatest: boolean;
  studioVersionTick: number;
  onOpenStudio: (projectId: string) => void;
  onToast: (msg: string) => void;
}> = ({ message, isLatest, studioVersionTick, onOpenStudio, onToast }) => {
  const idx = message.text.indexOf('IMAGE_GEN:');
  const beforeText = idx > 0 ? message.text.slice(0, idx).trim() : '';
  const imgPrompt = extractImagePrompt(message.text);
  const [projectId, setProjectId] = useState<string | null>(null);

  useEffect(() => {
    window.hodowApi.image.projectIdFor(imgPrompt).then(setProjectId);
  }, [imgPrompt]);

  return (
    <div className="space-y-3">
      {beforeText && <MarkdownRenderer text={beforeText} isStreaming={isLatest} onToast={onToast} />}
      {projectId && (
        <ImageBubble
          projectId={projectId}
          prompt={imgPrompt}
          onOpenStudio={onOpenStudio}
          onToast={onToast}
          studioVersionTick={studioVersionTick}
        />
      )}
    </div>
  );
};

const ImageEditEntry: React.FC<{
  message: ChatMessage;
  studioVersionTick: number;
  onOpenStudio: (projectId: string) => void;
  onToast: (msg: string) => void;
}> = ({ message, studioVersionTick, onOpenStudio, onToast }) => {
  const payload = message.text.slice('IMAGE_EDIT:'.length);
  const srcPath = payload.slice(0, payload.indexOf('|'));
  const editPrompt = payload.slice(payload.indexOf('|') + 1) || 'Mejora visual';
  const [projectId, setProjectId] = useState<string | null>(null);

  useEffect(() => {
    window.hodowApi.image
      .projectIdFor(`edit_${message.id}_${editPrompt}`)
      .then(setProjectId);
  }, [message.id, editPrompt]);

  if (!projectId) return null;
  return (
    <ImageBubble
      projectId={projectId}
      prompt={editPrompt}
      sourceImagePath={srcPath}
      onOpenStudio={onOpenStudio}
      onToast={onToast}
      studioVersionTick={studioVersionTick}
    />
  );
};

export const ChatArea: React.FC<ChatAreaProps> = ({
  userName,
  appLanguage,
  messages,
  latestModelMessageId,
  isGenerating,
  speakingMessageId,
  feedbackMap,
  voiceDictationEnabled,
  dictationLanguage,
  studioVersionTick,
  onSendMessage,
  onRetry,
  onToggleFeedback,
  onToggleSpeak,
  onOpenPhoto,
  onOpenStudio,
  onToast,
}) => {
  const t = getTranslations(appLanguage);
  const [inputText, setInputText] = useState('');
  const [attachedImagePath, setAttachedImagePath] = useState<string | null>(null);
  const [attachedImagePreview, setAttachedImagePreview] = useState<string | null>(null);
  const [attachedDoc, setAttachedDoc] = useState<AttachedDocument | null>(null);
  const [showPlusMenu, setShowPlusMenu] = useState(false);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [micLevel, setMicLevel] = useState(0);

  const listRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const vadRafRef = useRef<number | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    if (!attachedImagePath) {
      setAttachedImagePreview(null);
      return;
    }
    window.hodowApi.image.readDataUrl(attachedImagePath).then(setAttachedImagePreview);
  }, [attachedImagePath]);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [messages.length, isGenerating]);

  const handleScroll = () => {
    const el = listRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBottom(distance > 120);
  };

  const handleSend = () => {
    const text = inputText.trim();
    if ((!text && !attachedImagePath && !attachedDoc) || isGenerating) return;
    onSendMessage(text, attachedImagePath, attachedDoc);
    setInputText('');
    setAttachedImagePath(null);
    setAttachedDoc(null);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handlePickImage = async () => {
    const filePath = await window.hodowApi.dialog.pickImage();
    if (filePath) {
      setAttachedImagePath(filePath);
      textareaRef.current?.focus();
    }
  };

  const handlePickDocument = async () => {
    const doc = await window.hodowApi.dialog.pickDocument();
    if (doc) {
      setAttachedDoc(doc);
      onToast(`Documento adjunto: ${doc.fileName}`);
      textareaRef.current?.focus();
    }
  };

  const cleanupAudioCapture = () => {
    if (vadRafRef.current !== null) {
      cancelAnimationFrame(vadRafRef.current);
      vadRafRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    setMicLevel(0);
  };

  useEffect(() => {
    const onFocusInput = () => {
      textareaRef.current?.focus();
    };
    window.addEventListener('hodow:focus-input', onFocusInput);
    return () => {
      window.removeEventListener('hodow:focus-input', onFocusInput);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      cleanupAudioCapture();
    };
  }, []);

  const toggleMicRef = useRef<() => void>(() => {});
  useEffect(() => {
    const onToggleMic = () => toggleMicRef.current();
    window.addEventListener('hodow:toggle-mic', onToggleMic);
    return () => window.removeEventListener('hodow:toggle-mic', onToggleMic);
  }, []);

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsListening(false);
  };

  const toggleMic = async () => {
    if (!voiceDictationEnabled) {
      onToast('Dictado de voz desactivado en Configuración');
      return;
    }

    if (isTranscribing) return;

    if (isListening) {
      stopRecording();
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      onToast('Micrófono no disponible en este equipo');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : '';

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        cleanupAudioCapture();
        setIsListening(false);

        const chunks = audioChunksRef.current;
        audioChunksRef.current = [];
        if (chunks.length === 0) return;

        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size < 800) {
          onToast('No se detectó audio suficiente');
          return;
        }

        setIsTranscribing(true);
        try {
          const arrayBuffer = await blob.arrayBuffer();
          const bytes = new Uint8Array(arrayBuffer);
          let binary = '';
          const chunkSize = 0x8000;
          for (let i = 0; i < bytes.length; i += chunkSize) {
            binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
          }
          const base64 = btoa(binary);
          const cleanMime = (recorder.mimeType || 'audio/webm').split(';')[0];
          const transcript = await window.hodowApi.voice.transcribe(
            base64,
            cleanMime,
            dictationLanguage || 'es-ES'
          );

          if (transcript && transcript.trim()) {
            setInputText((prev) => {
              const next = prev.trim() ? `${prev.trim()} ${transcript.trim()}` : transcript.trim();
              return next;
            });
            setTimeout(() => {
              if (textareaRef.current) {
                textareaRef.current.focus();
                textareaRef.current.style.height = 'auto';
                textareaRef.current.style.height = `${Math.min(
                  textareaRef.current.scrollHeight,
                  140
                )}px`;
              }
            }, 30);
          } else {
            onToast('No te escuché bien, intenta de nuevo');
          }
        } catch {
          onToast('Error al transcribir el audio');
        } finally {
          setIsTranscribing(false);
        }
      };

      // Voice Activity Detection (VAD): waits for user to start speaking, then auto-stops after 1.8s silence
      const audioCtx = new AudioContext();
      audioContextRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);

      const dataArray = new Uint8Array(analyser.fftSize);
      let hasSpoken = false;
      let silenceStart = 0;
      const startTime = performance.now();

      const monitorAudio = () => {
        if (!mediaRecorderRef.current || mediaRecorderRef.current.state !== 'recording') return;
        analyser.getByteTimeDomainData(dataArray);
        let sumSq = 0;
        for (let i = 0; i < dataArray.length; i++) {
          const norm = (dataArray[i] - 128) / 128;
          sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / dataArray.length);
        setMicLevel(Math.min(1, rms * 6));

        const now = performance.now();
        if (rms > 0.022) {
          hasSpoken = true;
          silenceStart = 0;
        } else if (hasSpoken) {
          if (silenceStart === 0) {
            silenceStart = now;
          } else if (now - silenceStart > 1800) {
            stopRecording();
            return;
          }
        } else if (now - startTime > 15000) {
          // Safety cap if user leaves mic open for 15s without speaking
          stopRecording();
          return;
        }

        vadRafRef.current = requestAnimationFrame(monitorAudio);
      };

      recorder.start(250);
      setIsListening(true);
      vadRafRef.current = requestAnimationFrame(monitorAudio);
    } catch {
      cleanupAudioCapture();
      setIsListening(false);
      onToast('Permiso de micrófono necesario para dictar');
    }
  };

  toggleMicRef.current = toggleMic;

  const hasSendable = Boolean(inputText.trim() || attachedImagePath || attachedDoc);

  return (
    <main className="flex-1 min-w-0 h-full flex flex-col bg-[#111111] relative overflow-hidden rounded-[18px] border border-white/[0.06]">
      {/* Message List or Empty State */}
      {messages.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center px-6 pb-20 select-none">
          <div className="relative flex items-center justify-center animate-float-breathe">
            <div className="absolute w-24 h-24 rounded-full bg-white/[0.14] blur-xl pointer-events-none" />
            <img
              src="./hodow_logo.png"
              alt="HoDow IA"
              className="relative w-20 h-auto object-contain drop-shadow-[0_0_12px_rgba(255,255,255,0.16)]"
            />
          </div>
          <h2 className="mt-5 text-[23px] font-semibold tracking-tight text-white text-center">
            {userName.trim()
              ? t.helloName(userName.trim())
              : t.howCanIHelp}
          </h2>
        </div>
      ) : (
        <div
          ref={listRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto px-4 sm:px-8 pt-6 pb-32"
        >
          <div className="max-w-3xl mx-auto space-y-5">
            {messages.map((msg) => {
              if (msg.role === 'user') {
                const parsed = parseUserMessage(msg.text);
                return (
                  <div key={msg.id} className="flex justify-end">
                    <Tooltip label={t.rightClickCopy} side="top">
                      <div
                        onContextMenu={(e) => {
                          e.preventDefault();
                          if (parsed.bodyText) {
                            window.hodowApi.util.copyText(parsed.bodyText);
                            onToast(t.copyMessageToast);
                          }
                        }}
                        className="max-w-[78%] sm:max-w-[440px] rounded-[22px] bg-[#0B1E6B] border border-white/[0.08] px-4 py-2.5 space-y-2"
                      >
                      {parsed.attachedImagePath && (
                        <AsyncLocalImage
                          filePath={parsed.attachedImagePath}
                          alt="Imagen adjunta"
                          onClick={onOpenPhoto}
                          className="w-full max-h-56 object-cover rounded-2xl cursor-pointer hover:opacity-95"
                        />
                      )}
                      {parsed.attachedDocName && (
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-black/25 text-[12px] font-medium text-white">
                          <FileText className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate max-w-[240px]">{parsed.attachedDocName}</span>
                        </div>
                      )}
                      {parsed.bodyText && (
                        <p className="text-[15px] leading-[1.45] text-white whitespace-pre-wrap select-text">
                          {parsed.bodyText}
                        </p>
                      )}
                      </div>
                    </Tooltip>
                  </div>
                );
              }

              // Model message
              const raw = msg.text;

              if (raw.startsWith('ERROR_DIAGNOSTIC:')) {
                const payload = raw.slice('ERROR_DIAGNOSTIC:'.length);
                const errText = payload.includes('|') ? payload.slice(payload.indexOf('|') + 1) : payload;
                return (
                  <div
                    key={msg.id}
                    className="rounded-[18px] bg-[#1A1214] border border-[#472125] p-4 space-y-3"
                  >
                    <p className="text-[14px] text-[#F3DADA] leading-relaxed">{errText}</p>
                    <button
                      onClick={onRetry}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white text-black text-[12px] font-semibold hover:bg-white/90 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{t.retry}</span>
                    </button>
                  </div>
                );
              }

              if (raw.startsWith('IMAGE_EDIT:')) {
                return (
                  <ImageEditEntry
                    key={msg.id}
                    message={msg}
                    studioVersionTick={studioVersionTick}
                    onOpenStudio={onOpenStudio}
                    onToast={onToast}
                  />
                );
              }

              if (raw.startsWith('IMAGE_GEN:') || raw.includes('IMAGE_GEN:')) {
                return (
                  <ImageGenEntry
                    key={msg.id}
                    message={msg}
                    isLatest={msg.id === latestModelMessageId}
                    studioVersionTick={studioVersionTick}
                    onOpenStudio={onOpenStudio}
                    onToast={onToast}
                  />
                );
              }

              if (raw.startsWith('VIDEO_GEN:')) {
                const prompt = raw.slice('VIDEO_GEN:'.length).trim();
                return (
                  <div
                    key={msg.id}
                    className="rounded-[18px] bg-[#141418] border border-white/10 p-4 text-[14px] text-[#F3F3F3]"
                  >
                    <div className="font-semibold text-white mb-1">Solicitud de video</div>
                    <p className="text-[#A0A0A6]">
                      Prompt preparado: <span className="text-white">{prompt}</span>. En HoDow IA Desk
                      puedes generar imágenes en alta calidad o editar escenas desde el Estudio Visual.
                    </p>
                  </div>
                );
              }

              const feedback = feedbackMap[msg.id] ?? 0;
              const isSpeaking = speakingMessageId === msg.id;

              return (
                <div key={msg.id} className="space-y-2.5">
                  <MarkdownRenderer
                    text={raw}
                    isStreaming={msg.id === latestModelMessageId}
                    onPollSubmit={(answer) => {
                      if (!isGenerating) onSendMessage(answer);
                    }}
                    onToast={onToast}
                  />

                  <div className="flex items-center gap-1.5 pt-1">
                    <Tooltip label={t.copyAction} side="top">
                      <button
                        onClick={() => {
                          window.hodowApi.util.copyText(raw);
                          onToast(t.copiedToast);
                        }}
                        className="w-8 h-8 rounded-full hover:bg-white/[0.06] flex items-center justify-center text-[#A8A8B0] hover:text-white transition-colors cursor-pointer"
                      >
                        <Copy className="w-[15px] h-[15px]" />
                      </button>
                    </Tooltip>
                    <Tooltip label={t.likeAction} side="top">
                      <button
                        onClick={() => onToggleFeedback(msg.id, 1)}
                        className={`w-8 h-8 rounded-full hover:bg-white/[0.06] flex items-center justify-center transition-transform cursor-pointer ${
                          feedback === 1 ? 'text-white scale-110' : 'text-[#A8A8B0] hover:text-white'
                        }`}
                      >
                        <ThumbsUp className="w-[15px] h-[15px]" />
                      </button>
                    </Tooltip>
                    <Tooltip label={t.dislikeAction} side="top">
                      <button
                        onClick={() => onToggleFeedback(msg.id, -1)}
                        className={`w-8 h-8 rounded-full hover:bg-white/[0.06] flex items-center justify-center transition-transform cursor-pointer ${
                          feedback === -1 ? 'text-white scale-110' : 'text-[#A8A8B0] hover:text-white'
                        }`}
                      >
                        <ThumbsDown className="w-[15px] h-[15px]" />
                      </button>
                    </Tooltip>
                    <Tooltip label={isSpeaking ? t.stopListenAction : t.listenAction} side="top">
                      <button
                        onClick={() => onToggleSpeak(msg.id, raw)}
                        className={`w-8 h-8 rounded-full hover:bg-white/[0.06] flex items-center justify-center transition-transform cursor-pointer ${
                          isSpeaking ? 'text-[#38BDF8] scale-110' : 'text-[#A8A8B0] hover:text-white'
                        }`}
                      >
                        <Volume2 className="w-[16px] h-[16px]" />
                      </button>
                    </Tooltip>
                    <Tooltip label={t.shareAction} side="top">
                      <button
                        onClick={() => {
                          window.hodowApi.util.copyText(raw);
                          onToast(t.shareToast);
                        }}
                        className="w-8 h-8 rounded-full hover:bg-white/[0.06] flex items-center justify-center text-[#A8A8B0] hover:text-white transition-colors cursor-pointer"
                      >
                        <Share2 className="w-[15px] h-[15px]" />
                      </button>
                    </Tooltip>
                  </div>
                </div>
              );
            })}

            {isGenerating && (
              <div className="flex items-center gap-1.5 py-2 pl-1">
                <span className="w-2 h-2 rounded-full bg-white typing-dot-1" />
                <span className="w-2 h-2 rounded-full bg-white typing-dot-2" />
                <span className="w-2 h-2 rounded-full bg-white typing-dot-3" />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Bottom Composer Overlay */}
      <div className="pointer-events-none absolute bottom-0 inset-x-0 bg-gradient-to-t from-[#111111] via-[#111111]/90 to-transparent pt-8 pb-4 px-4 sm:px-8">
        <div className="max-w-3xl mx-auto relative pointer-events-auto">
          {showScrollBottom && (
            <div className="absolute -top-12 left-1/2 -translate-x-1/2">
              <Tooltip label={t.scrollToBottom} side="top">
                <button
                  onClick={() =>
                    listRef.current?.scrollTo({
                      top: listRef.current.scrollHeight,
                      behavior: 'smooth',
                    })
                  }
                  className="w-9 h-9 rounded-full bg-[#2f2f2f] border border-white/[0.14] flex items-center justify-center text-white shadow-lg hover:bg-[#3a3a3a] cursor-pointer"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
              </Tooltip>
            </div>
          )}

          <PlusActionMenu
            open={showPlusMenu}
            appLanguage={appLanguage}
            onClose={() => setShowPlusMenu(false)}
            onPickImage={handlePickImage}
            onPickDocument={handlePickDocument}
          />

          <div className="rounded-[26px] bg-[#212121] border border-white/[0.11] shadow-2xl px-2 py-1">
            {/* Attached previews */}
            {attachedDoc && (
              <div className="px-2 pb-2">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[14px] bg-[#28282E] border border-white/[0.14]">
                  <FileText className="w-4 h-4 text-[#38BDF8]" />
                  <span className="text-[12.5px] font-medium text-white max-w-[260px] truncate">
                    {attachedDoc.fileName}
                  </span>
                  <button
                    onClick={() => setAttachedDoc(null)}
                    className="w-4 h-4 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white cursor-pointer"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </div>
              </div>
            )}

            {attachedImagePreview && (
              <div className="px-2 pb-2">
                <div className="relative w-14 h-14">
                  <img
                    src={attachedImagePreview}
                    alt="Adjunto"
                    className="w-full h-full object-cover rounded-[14px]"
                  />
                  <button
                    onClick={() => setAttachedImagePath(null)}
                    className="absolute top-1 right-1 w-4 h-4 rounded-full bg-black/80 flex items-center justify-center text-white cursor-pointer"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </div>
              </div>
            )}

            <div className="flex items-end gap-1.5">
              <Tooltip label={t.attachTooltip} side="top" disabled={showPlusMenu}>
                <button
                  onClick={() => setShowPlusMenu((v) => !v)}
                  className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center text-white/90 shrink-0 transition-transform active:scale-90 cursor-pointer"
                >
                  <Plus className="w-[18px] h-[18px]" />
                </button>
              </Tooltip>

              <textarea
                ref={textareaRef}
                rows={1}
                value={inputText}
                onChange={(e) => {
                  setInputText(e.target.value);
                  e.target.style.height = 'auto';
                  e.target.style.height = `${Math.min(e.target.scrollHeight, 140)}px`;
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder={
                  isTranscribing
                    ? t.transcribingPlaceholder
                    : isListening
                    ? t.listeningPlaceholder
                    : t.replyPlaceholder
                }
                className="flex-1 bg-transparent text-[14.5px] leading-[1.35] text-white placeholder-[#A0A0A6]/85 outline-none resize-none py-1 px-1 max-h-[140px]"
              />

              {hasSendable && !isListening ? (
                <Tooltip label={t.sendTooltip} shortcut="Enter" side="top">
                  <button
                    disabled={isGenerating || isTranscribing}
                    onClick={handleSend}
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-transform active:scale-90 cursor-pointer ${
                      !isGenerating && !isTranscribing
                        ? 'bg-white text-black hover:bg-white/90'
                        : 'bg-white/25 text-black/50 cursor-not-allowed'
                    }`}
                  >
                    <ArrowUp className="w-4 h-4 stroke-[2.5]" />
                  </button>
                </Tooltip>
              ) : (
                <Tooltip
                  label={
                    isTranscribing
                      ? t.transcribingTooltip
                      : isListening
                      ? t.stopRecordingTooltip
                      : t.voiceDictationTooltip
                  }
                  shortcut="Ctrl+Shift+M"
                  side="top"
                >
                  <button
                    disabled={isTranscribing}
                    onClick={toggleMic}
                    style={
                      isListening
                        ? { transform: `scale(${1 + micLevel * 0.22})` }
                        : undefined
                    }
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                      isTranscribing
                        ? 'bg-[#38BDF8]/20 text-[#38BDF8] animate-pulse cursor-wait'
                        : isListening
                        ? 'bg-[#38BDF8]/20 text-[#38BDF8] ring-2 ring-[#38BDF8]/50'
                        : 'text-white/90 hover:bg-white/10'
                    }`}
                  >
                    {isListening ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-[18px] h-[18px]" />}
                  </button>
                </Tooltip>
              )}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
};
