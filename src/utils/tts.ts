import { VoicePersonality, VoiceSpeedOption } from '../types';

export const VOICE_SPEEDS: VoiceSpeedOption[] = [
  { id: 'LENTA', label: 'Lenta', multiplier: 0.88 },
  { id: 'NORMAL', label: 'Normal', multiplier: 1.0 },
  { id: 'RAPIDA', label: 'Rápida', multiplier: 1.16 },
];

export const VOICE_PERSONALITIES: VoicePersonality[] = [
  {
    id: 'nicole',
    name: 'Nicole',
    tag: '🇺🇸 EN-US - Nicole',
    description: 'Voz femenina americana suave, íntima, estilo headphone. Kokoro 82M.',
    gender: 'Femenina',
    localeTag: 'en-US',
    kokoroVoiceKey: 'nicole',
    baseRate: 0.98,
    previewPhrase: "Hi there, I'm Nicole. My voice is soft, intimate and designed to feel like a real conversation.",
  },
  {
    id: 'sarah',
    name: 'Sarah',
    tag: '🇺🇸 EN-US - Sarah',
    description: 'Voz femenina americana clara, expresiva, profesional. Kokoro 82M.',
    gender: 'Femenina',
    localeTag: 'en-US',
    kokoroVoiceKey: 'sarah',
    baseRate: 1.0,
    previewPhrase: "Hello, I'm Sarah. I speak with clear articulation and a warm professional tone.",
  },
  {
    id: 'elena',
    name: 'Elena',
    tag: '🇦🇷 es-AR - Elena',
    description: 'Voz femenina argentina natural, cálida y melodiosa. Microsoft Neural TTS.',
    gender: 'Femenina',
    localeTag: 'es-AR',
    kokoroVoiceKey: 'elena',
    baseRate: 1.0,
    previewPhrase: 'Hola, soy Elena. Hablo con acento argentino, una voz cálida, natural y muy fluida.',
  },
];

export function getVoiceById(id: string): VoicePersonality {
  return VOICE_PERSONALITIES.find((v) => v.id === id) ?? VOICE_PERSONALITIES[0];
}

export function getSpeedByMultiplier(mult: number): VoiceSpeedOption {
  return VOICE_SPEEDS.reduce((prev, curr) =>
    Math.abs(curr.multiplier - mult) < Math.abs(prev.multiplier - mult) ? curr : prev
  );
}

export function cleanTextForNaturalTTS(input: string): string {
  if (!input.trim()) return '';
  return input
    .replace(/```[a-zA-Z]*\n[\s\S]*?```/g, ' fragmento de código ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*|\*|_|~~/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\[WIKI_LINK:([^|\]]+)\|[^\]]+\]/g, '$1')
    .replace(/https?:\/\/\S+/g, 'enlace web')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/!{2,}/g, '!')
    .replace(/\?{2,}/g, '?')
    .replace(/\.{4,}/g, '...')
    .replace(/ - /g, ', ')
    .replace(/ — /g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
}

let activeAudio: HTMLAudioElement | null = null;

export function stopTtsAudio(): void {
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.src = '';
    activeAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export async function speakText(
  rawText: string,
  voiceId: string,
  speedMultiplier: number,
  onStart: () => void,
  onEnd: () => void
): Promise<void> {
  stopTtsAudio();
  const cleanText = cleanTextForNaturalTTS(rawText);
  if (!cleanText) {
    onEnd();
    return;
  }

  const personality = getVoiceById(voiceId);
  const effectiveSpeed = personality.baseRate * speedMultiplier;

  // 1. Try Kokoro TTS local backend first
  try {
    const audioDataUrl = await window.hodowApi.tts.kokoroSpeak(
      cleanText,
      personality.kokoroVoiceKey,
      effectiveSpeed
    );
    if (audioDataUrl) {
      const audio = new Audio(audioDataUrl);
      activeAudio = audio;
      audio.onplay = onStart;
      audio.onended = () => {
        activeAudio = null;
        onEnd();
      };
      audio.onerror = () => {
        activeAudio = null;
        onEnd();
      };
      await audio.play();
      return;
    }
  } catch {
    // Fallback to Windows Web Speech Synthesis
  }

  // 2. Graceful fallback: Windows built-in SpeechSynthesis (Neural/SAPI voices)
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    const utterance = new SpeechSynthesisUtterance(cleanText);
    const voices = window.speechSynthesis.getVoices();
    const langPrefix = personality.localeTag.split('-')[0].toLowerCase();

    const preferred =
      voices.find(
        (v) =>
          v.lang.toLowerCase() === personality.localeTag.toLowerCase() &&
          /elena|sabina|helena|aria|jenny|zira|natural|neural/i.test(v.name)
      ) ??
      voices.find(
        (v) =>
          v.lang.toLowerCase().startsWith(langPrefix) &&
          /elena|sabina|helena|aria|jenny|zira|female|natural|neural/i.test(v.name)
      ) ??
      voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));

    if (preferred) {
      utterance.voice = preferred;
      utterance.lang = preferred.lang;
    } else {
      utterance.lang = personality.localeTag;
    }

    utterance.rate = Math.max(0.5, Math.min(2.0, effectiveSpeed));
    utterance.pitch = 1.05;
    utterance.onstart = onStart;
    utterance.onend = onEnd;
    utterance.onerror = onEnd;

    window.speechSynthesis.speak(utterance);
  } else {
    onEnd();
  }
}
