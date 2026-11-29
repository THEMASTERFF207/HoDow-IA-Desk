import * as fs from 'fs';
import * as path from 'path';
import { ApiConfig, buildSystemInstruction, loadSettings } from './config';
import { callCohereApi, callGeminiApi, hasAiAccess } from './backendClient';
import { ChatMessage, getDb } from './db';
import { searchWikipediaSource } from './wikipedia';

function getCohereModel(): string {
  const raw = ApiConfig.COHERE_MODEL.trim();
  const lower = raw.toLowerCase();
  if (lower === 'north mini code' || lower === 'north-mini-code' || lower === 'north-mini-code-1.0') {
    return 'north-mini-code-1.0';
  }
  return raw || 'north-mini-code-1.0';
}

function fileToBase64Resized(filePath: string): { mimeType: string; data: string } | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    const ext = path.extname(filePath).toLowerCase();
    const mimeType =
      ext === '.png'
        ? 'image/png'
        : ext === '.webp'
        ? 'image/webp'
        : ext === '.gif'
        ? 'image/gif'
        : 'image/jpeg';
    const bytes = fs.readFileSync(filePath);
    return { mimeType, data: bytes.toString('base64') };
  } catch {
    return null;
  }
}

async function callGemini(
  model: string,
  customApiKey: string,
  body: Record<string, unknown>
): Promise<string | null> {
  const json = (await callGeminiApi(model, body, customApiKey)) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
  return text && text.trim() ? text : null;
}

async function analyzeDocumentWithGemini(
  filePath: string,
  mimeType: string,
  fileName: string,
  apiKey: string
): Promise<string | null> {
  try {
    if (!fs.existsSync(filePath)) return null;
    const bytes = fs.readFileSync(filePath);
    if (bytes.length > 15 * 1024 * 1024) return null;

    if (mimeType !== 'application/pdf' && !mimeType.startsWith('text/')) {
      return null;
    }

    const prompt =
      `Lee y analiza completamente el documento '${fileName}'. ` +
      `Extrae y detalla absolutamente todo su contenido: texto íntegro o fiel, títulos, secciones, tablas, datos numéricos, fechas, nombres y cualquier elemento visual relevante, ` +
      `para que el asistente principal pueda responder con total precisión al usuario.`;

    const models = Array.from(new Set([ApiConfig.GEMINI_MODEL, 'gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash']));
    const base64 = bytes.toString('base64');

    for (const m of models) {
      try {
        const out = await callGemini(m, apiKey, {
          contents: [
            {
              role: 'user',
              parts: [{ inlineData: { mimeType, data: base64 } }, { text: prompt }],
            },
          ],
        });
        if (out) return out;
      } catch {
        // try next model
      }
    }
    return null;
  } catch {
    return null;
  }
}

export async function queryAiPipeline(sessionId: number): Promise<string> {
  const db = getDb();
  const settings = loadSettings();
  const systemInstruction = buildSystemInstruction(
    settings.assistantTone,
    settings.customPersonaInstruction,
    settings.userName
  );
  const allMessages = db.getMessagesForSession(sessionId);
  const messages = allMessages.slice(-40);
  const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user');

  const customGeminiKey = settings.customGeminiApiKey.trim();
  const canUseAi = hasAiAccess(customGeminiKey);
  let imageVisionSummary: string | null = null;
  let documentAiSummary: string | null = null;

  // 1. Vision pre-pass if latest user message has an attached image
  if (lastUserMsg && lastUserMsg.text.startsWith('[IMAGE_ATTACHED:')) {
    const closeIdx = lastUserMsg.text.indexOf(']');
    if (closeIdx !== -1 && canUseAi) {
      const filePath = lastUserMsg.text.slice('[IMAGE_ATTACHED:'.length, closeIdx);
      const imgData = fileToBase64Resized(filePath);
      if (imgData) {
        const visionModels = Array.from(
          new Set([ApiConfig.GEMINI_MODEL, 'gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'])
        );
        for (const vm of visionModels) {
          try {
            const summary = await callGemini(vm, customGeminiKey, {
              contents: [
                {
                  role: 'user',
                  parts: [
                    { inlineData: { mimeType: imgData.mimeType, data: imgData.data } },
                    {
                      text: 'Describe en detalle el contenido de esta imagen, qué se ve, texto visible, objetos y colores principales para que el asistente pueda responder con precisión.',
                    },
                  ],
                },
              ],
            });
            if (summary) {
              imageVisionSummary = summary;
              break;
            }
          } catch {
            // non-fatal
          }
        }
      }
    }
  }

  // 2. Document AI pre-pass for PDFs or unreadable binary docs
  if (lastUserMsg && canUseAi) {
    const docUriMatch = /\[DOC_URI:([^|\]]+)\|([^\]]*)\]/.exec(lastUserMsg.text);
    const docNameMatch = /\[DOC_ATTACHED:([^\]]+)\]/.exec(lastUserMsg.text);
    if (docUriMatch) {
      const docPath = docUriMatch[1];
      const mimeType = docUriMatch[2] || 'application/pdf';
      const fileName = docNameMatch?.[1] || 'documento';
      const contentMatch = /\[DOC_CONTENT\]([\s\S]*?)\[\/DOC_CONTENT\]/.exec(lastUserMsg.text);
      const extractedText = contentMatch?.[1] || '';

      const needsAiExtraction =
        mimeType === 'application/pdf' ||
        fileName.toLowerCase().endsWith('.pdf') ||
        !extractedText.trim() ||
        extractedText.includes('no se pudo extraer texto legible') ||
        extractedText.includes('Parece un PDF escaneado') ||
        extractedText.includes('formato binario no contiene texto plano');

      if (needsAiExtraction) {
        documentAiSummary = await analyzeDocumentWithGemini(docPath, mimeType, fileName, customGeminiKey);
      }
    }
  }

  // 3. Primary AI Provider: Cohere v2 (via secure backend proxy)
  if (canUseAi && !customGeminiKey) {
    try {
      const cohereMessages: Array<{ role: string; content: string }> = [
        { role: 'system', content: systemInstruction },
      ];

      for (const msg of messages) {
        let text = msg.text;
        if (msg.role === 'user' && text.startsWith('[IMAGE_ATTACHED:')) {
          const closeIdx = text.indexOf(']');
          const promptBody = closeIdx !== -1 ? text.slice(closeIdx + 1).trim() : text;
          text =
            imageVisionSummary && msg.id === lastUserMsg?.id
              ? `[Visión de imagen analizada por Google AI Studio: ${imageVisionSummary}]\n${promptBody}`
              : promptBody;
        }
        if (msg.role === 'user' && text.includes('[DOC_ATTACHED:')) {
          const docName = /\[DOC_ATTACHED:([^\]]+)\]/.exec(text)?.[1] || 'documento';
          const extracted = /\[DOC_CONTENT\]([\s\S]*?)\[\/DOC_CONTENT\]/.exec(text)?.[1]?.trim() || '';
          const cleanedUserPrompt = text
            .replace(/\[DOC_ATTACHED:[^\]]+\]/g, '')
            .replace(/\[DOC_URI:[^\]]+\]/g, '')
            .replace(/\[DOC_CONTENT\][\s\S]*?\[\/DOC_CONTENT\]\s*/g, '')
            .trim();

          let docBody: string;
          if (documentAiSummary && msg.id === lastUserMsg?.id) {
            docBody = `[Documento '${docName}' analizado por Google AI Studio:\n${documentAiSummary}\n]`;
          } else if (extracted) {
            docBody = `[Documento adjunto '${docName}' — Contenido extraído:\n${extracted}\n]`;
          } else {
            docBody = `[Documento adjunto: ${docName}]`;
          }
          text = cleanedUserPrompt ? `${docBody}\n${cleanedUserPrompt}` : docBody;
        }

        const role = msg.role === 'user' ? 'user' : 'assistant';
        if (text.trim()) {
          cohereMessages.push({ role, content: text });
        }
      }

      const data = (await callCohereApi(getCohereModel(), cohereMessages)) as {
        message?: { content?: Array<{ type?: string; text?: string }> };
      } | null;

      if (data) {
        const textParts = data.message?.content?.filter((c) => c.type === 'text' && c.text).map((c) => c.text!);
        const reply =
          textParts && textParts.length > 0
            ? textParts.join('\n')
            : data.message?.content?.find((c) => c.text?.trim())?.text;
        if (reply && reply.trim()) {
          return await resolveWikiSource(reply);
        }
      }
    } catch {
      // Seamless fallback to Gemini
    }
  }

  // 4. Fallback AI Provider: Google AI Studio (Gemini via backend or user key)
  const geminiReply = await queryGeminiFallback(messages, customGeminiKey, systemInstruction);
  return await resolveWikiSource(geminiReply);
}

async function queryGeminiFallback(
  messages: ChatMessage[],
  apiKey: string,
  systemInstruction: string
): Promise<string> {
  const contents = messages
    .filter((m) => m.role === 'user' || m.role === 'model')
    .map((msg) => {
      const text = msg.text;
      if (msg.role === 'user' && text.startsWith('[IMAGE_ATTACHED:')) {
        const closeIdx = text.indexOf(']');
        if (closeIdx !== -1) {
          const filePath = text.slice('[IMAGE_ATTACHED:'.length, closeIdx);
          const restText = text.slice(closeIdx + 1).trim();
          const imgData = fileToBase64Resized(filePath);
          if (imgData) {
            const parts: Array<Record<string, unknown>> = [
              { inlineData: { mimeType: imgData.mimeType, data: imgData.data } },
            ];
            if (restText) parts.push({ text: restText });
            return { role: 'user', parts };
          }
          return { role: 'user', parts: [{ text: restText || 'Imagen adjunta' }] };
        }
      }
      return { role: msg.role, parts: [{ text }] };
    });

  if (contents.length === 0) {
    throw new Error('No message history to send.');
  }

  const candidateModels = Array.from(
    new Set([ApiConfig.GEMINI_MODEL, 'gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'])
  );
  let lastEx: unknown = null;

  for (const m of candidateModels) {
    try {
      const result = await callGemini(m, apiKey, {
        contents,
        systemInstruction: { parts: [{ text: systemInstruction }] },
      });
      if (result) return result;
    } catch (e) {
      lastEx = e;
    }
  }
  throw lastEx instanceof Error ? lastEx : new Error('No se recibió respuesta de HoDow IA.');
}

async function resolveWikiSource(reply: string): Promise<string> {
  const wikiRegex = /^WIKI_SOURCE:\s*(.+)$/im;
  const match = wikiRegex.exec(reply);
  if (!match) return reply;

  const query = match[1].trim().replace(/^\[|\]$/g, '');
  const source = await searchWikipediaSource(query);
  const stripped = reply.replace(wikiRegex, '').trim();
  if (source) {
    return `${stripped}\n\n[WIKI_LINK:${source.title}|${source.url}]`;
  }
  return stripped;
}

export async function generateSessionTitle(userText: string, aiReply: string): Promise<string> {
  const settings = loadSettings();
  const customGeminiKey = settings.customGeminiApiKey.trim();
  if (!hasAiAccess(customGeminiKey)) {
    return (userText || 'Chat').trim().slice(0, 45) || 'Chat';
  }
  const cleanUser = userText.slice(0, 200);
  const cleanReply = aiReply.slice(0, 200);

  const instruction =
    `Genera un título corto y descriptivo de máximo 5 palabras para este chat. ` +
    `El usuario preguntó: '${cleanUser}'. La IA respondió: '${cleanReply}'. ` +
    `Responde ÚNICAMENTE el título, sin comillas, sin puntos, sin explicaciones. ` +
    `Ejemplo de respuesta válida: Imagen de mujer en la playa`;

  let raw = '';
  if (!customGeminiKey) {
    try {
      const data = (await callCohereApi(getCohereModel(), [{ role: 'user', content: instruction }])) as {
        message?: { content?: Array<{ text?: string }> };
      } | null;
      const cand = data?.message?.content?.find((c) => c.text?.trim())?.text;
      if (cand) raw = cand;
    } catch {
      // fallback
    }
  }

  if (!raw) {
    const models = Array.from(
      new Set([ApiConfig.GEMINI_MODEL, 'gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'])
    );
    for (const tm of models) {
      try {
        const cand = await callGemini(tm, customGeminiKey, {
          contents: [{ role: 'user', parts: [{ text: instruction }] }],
        });
        if (cand) {
          raw = cand;
          break;
        }
      } catch {
        // try next
      }
    }
  }

  const title = raw.trim().replace(/^["']+|["']+$/g, '').slice(0, 45);
  return title || 'Chat';
}

export function getDiagnosticMessage(err: unknown): string {
  const status = (err as { status?: number })?.status;
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();

  if (status === 401 || status === 403) {
    return 'apikey|No pude completar esa solicitud. Clave API incorrecta o no autorizada. Verifiquemos tu API Key en los ajustes.';
  }
  if (status === 429) {
    return 'ratelimit|No pude completar esa solicitud en este momento. El servidor está saturado de peticiones. Intentemos nuevamente en unos instantes.';
  }
  if (status === 500 || status === 503 || status === 504) {
    return 'server|No pude completar esa solicitud. Los servidores están experimentando inestabilidad temporal. Intentemos nuevamente.';
  }
  if (msg.includes('timeout') || msg.includes('abort')) {
    return 'timeout|No pude completar esa solicitud. El tiempo de respuesta expiró. Comprobemos la red e intentemos nuevamente.';
  }
  if (msg.includes('fetch failed') || msg.includes('enotfound') || msg.includes('network')) {
    return 'offline|No pude completar esa solicitud. Parece que no tienes conexión a Internet. Conéctate e intentemos nuevamente.';
  }
  return 'general|No pude completar esa solicitud. Ocurrió un inconveniente inesperado. Intentemos nuevamente.';
}

export async function transcribeAudio(
  audioBase64: string,
  mimeType: string,
  language: string
): Promise<string> {
  const settings = loadSettings();
  const customGeminiKey = settings.customGeminiApiKey.trim();
  if (!hasAiAccess(customGeminiKey)) {
    throw new Error('Inicia sesión con Google o configura tu Clave API de Gemini para transcribir audio.');
  }

  const langName =
    language === 'en-US'
      ? 'English (US)'
      : language === 'es-419'
      ? 'Spanish (Latin America)'
      : 'Spanish';

  const prompt =
    `Transcribe verbatim the spoken words in this audio in ${langName}. ` +
    `Add natural punctuation and capitalization. ` +
    `If the audio is silent or has no intelligible speech, return an empty string. ` +
    `Output ONLY the transcribed text, with no quotes, timestamps, or extra commentary.`;

  const models = Array.from(
    new Set([ApiConfig.GEMINI_MODEL, 'gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'])
  );

  let lastErr: unknown = null;
  for (const m of models) {
    try {
      const out = await callGemini(m, customGeminiKey, {
        contents: [
          {
            role: 'user',
            parts: [
              { inlineData: { mimeType: mimeType || 'audio/webm', data: audioBase64 } },
              { text: prompt },
            ],
          },
        ],
        generationConfig: { temperature: 0.1 },
      });
      if (out !== null) {
        return out.trim();
      }
      return '';
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('No se pudo transcribir el audio.');
}
