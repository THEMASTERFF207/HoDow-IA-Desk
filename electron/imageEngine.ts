import { app } from 'electron';
import * as fs from 'fs';
import * as path from 'path';
import Jimp from 'jimp';
import { loadSettings } from './config';
import { callGeminiApi, callImagenApi, hasAiAccess } from './backendClient';
import { buildSignedManifest, embedDctWatermark, injectProvenanceIntoJpeg } from './imageProvenance';

export interface ImageAdjustments {
  brightness: number; // -0.35 .. 0.35
  contrast: number; // 0.65 .. 1.45
  saturation: number; // 0 .. 1.8
  warmth: number; // -0.5 .. 0.5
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

interface VisionAuditResult {
  hasExternalWatermark: boolean;
  adherenceScore: number;
  refinementHint?: string;
  summary: string;
}

const projectCache = new Map<string, ImageProjectState>();

export function defaultAdjustments(): ImageAdjustments {
  return { brightness: 0, contrast: 1, saturation: 1, warmth: 0, rotationDegrees: 0 };
}

export function isIdentityAdjustments(adj: ImageAdjustments): boolean {
  return (
    adj.brightness === 0 &&
    adj.contrast === 1 &&
    adj.saturation === 1 &&
    adj.warmth === 0 &&
    adj.rotationDegrees % 360 === 0
  );
}

export function projectIdFor(seedKey: string): string {
  const clean = seedKey.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 36);
  let hash = 0;
  for (let i = 0; i < seedKey.length; i++) {
    hash = (hash * 31 + seedKey.charCodeAt(i)) | 0;
  }
  return `${clean}_${Math.abs(hash).toString(16)}`;
}

function getProjectsRoot(): string {
  const dir = path.join(app.getPath('userData'), 'hodow_vision');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function getProjectDir(projectId: string): string {
  const dir = path.join(getProjectsRoot(), projectId);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function loadManifest(projectId: string): ImageProjectState | null {
  const manifestPath = path.join(getProjectDir(projectId), 'manifest.json');
  if (!fs.existsSync(manifestPath)) return null;
  try {
    const raw = fs.readFileSync(manifestPath, 'utf-8');
    const parsed = JSON.parse(raw) as ImageProjectState;
    if (!Array.isArray(parsed.versions)) return null;
    return { ...parsed, isProcessing: false };
  } catch {
    return null;
  }
}

function persistManifest(state: ImageProjectState): void {
  const manifestPath = path.join(getProjectDir(state.projectId), 'manifest.json');
  const toSave = { ...state, isProcessing: false };
  fs.writeFileSync(manifestPath, JSON.stringify(toSave, null, 2), 'utf-8');
}

export function getProjectState(projectId: string): ImageProjectState {
  const cached = projectCache.get(projectId);
  if (cached) return cached;
  const loaded = loadManifest(projectId) ?? {
    projectId,
    versions: [],
    currentIndex: -1,
    isProcessing: false,
    errorMessage: null,
  };
  projectCache.set(projectId, loaded);
  return loaded;
}

function isKeyUsable(key: string): boolean {
  const k = key.trim();
  return k.length > 10 && k !== 'MY_GEMINI_API_KEY' && k !== 'PLACEHOLDER_KEY_FOR_BUILD';
}

function translateCommonTerms(input: string): string {
  const dict: Array<[RegExp, string]> = [
    [/\bun carro\b/gi, 'a car'],
    [/\bun coche\b/gi, 'a car'],
    [/\bun perro\b/gi, 'a dog'],
    [/\bun gato\b/gi, 'a cat'],
    [/\buna mujer\b/gi, 'a woman'],
    [/\bun hombre\b/gi, 'a man'],
    [/\bbosque\b/gi, 'forest'],
    [/\batardecer\b/gi, 'sunset'],
    [/\bplaya\b/gi, 'beach'],
    [/\bfuturista\b/gi, 'futuristic'],
    [/\bciudad\b/gi, 'city'],
    [/\bmontaña\b/gi, 'mountain'],
  ];
  let out = input;
  for (const [rx, en] of dict) {
    out = out.replace(rx, en);
  }
  return out;
}

async function buildFaithfulNaturalPrompt(rawPrompt: string, customApiKey: string): Promise<string> {
  const cleaned = rawPrompt.trim();
  if (hasAiAccess(customApiKey)) {
    try {
      const json = (await callGeminiApi(
        'gemini-2.5-flash',
        {
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text:
                    `Rewrite this image request as a clear, natural-language English visual description ` +
                    `for an image generator (max 55 words). Preserve EVERY requested object, count, action, ` +
                    `color, background, quoted text, and exact art style (do NOT add 'photorealistic' or '8k' ` +
                    `unless the user asked for a photo/realistic look). Output ONLY the prompt:\n${cleaned}`,
                },
              ],
            },
          ],
        },
        customApiKey
      )) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
      const result = json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (result) return result.slice(0, 340);
    } catch {
      // fallback
    }
  }
  return translateCommonTerms(cleaned);
}

async function tryGeminiImageGeneration(
  prompt: string,
  referenceImage: Jimp | null,
  customApiKey: string
): Promise<Jimp | null> {
  if (!hasAiAccess(customApiKey)) return null;
  const models = ['gemini-2.5-flash-image', 'gemini-2.0-flash-exp-image-generation'];
  const parts: Array<Record<string, unknown>> = [];

  if (referenceImage) {
    const resized = referenceImage.clone().scaleToFit(1024, 1024);
    const buf = await resized.quality(85).getBufferAsync(Jimp.MIME_JPEG);
    parts.push({ inlineData: { mimeType: 'image/jpeg', data: buf.toString('base64') } });
  }
  parts.push({ text: prompt });

  for (const model of models) {
    try {
      const json = (await callGeminiApi(
        model,
        {
          contents: [{ role: 'user', parts }],
          generationConfig: { responseModalities: ['TEXT', 'IMAGE'] },
        },
        customApiKey
      )) as {
        candidates?: Array<{
          content?: { parts?: Array<{ inlineData?: { data?: string } }> };
        }>;
      };
      const respParts = json?.candidates?.[0]?.content?.parts ?? [];
      for (const p of respParts) {
        const b64 = p.inlineData?.data;
        if (b64) {
          const buf = Buffer.from(b64, 'base64');
          return await Jimp.read(buf);
        }
      }
    } catch {
      // next model
    }
  }
  return null;
}

async function tryImagen3Generation(prompt: string, customApiKey: string): Promise<Jimp | null> {
  if (!hasAiAccess(customApiKey)) return null;
  try {
    const json = (await callImagenApi(prompt, customApiKey)) as {
      predictions?: Array<{ bytesBase64Encoded?: string }>;
    } | null;
    const b64 = json?.predictions?.[0]?.bytesBase64Encoded;
    if (!b64) return null;
    return await Jimp.read(Buffer.from(b64, 'base64'));
  } catch {
    return null;
  }
}

async function tryAiHordeGeneration(prompt: string): Promise<Jimp | null> {
  try {
    const submitResp = await fetch('https://stablehorde.net/api/v2/generate/async', {
      method: 'POST',
      headers: {
        apikey: '0000000000',
        'Client-Agent': 'HoDowIA:1.0:hodow',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prompt,
        params: {
          sampler_name: 'k_euler_a',
          steps: 22,
          width: 768,
          height: 768,
          cfg_scale: 7.0,
          n: 1,
        },
        nsfw: false,
        censor_nsfw: true,
        models: ['AlbedoBase XL (SDXL)', "ICBINP - I Can't Believe It's Not Photography", 'stable_diffusion'],
        r2: true,
      }),
    });
    if (!submitResp.ok) return null;
    const submitJson = (await submitResp.json()) as { id?: string };
    const jobId = submitJson.id;
    if (!jobId) return null;

    let isDone = false;
    for (let i = 0; i < 10; i++) {
      await new Promise((r) => setTimeout(r, 2000));
      const checkResp = await fetch(`https://stablehorde.net/api/v2/generate/check/${jobId}`, {
        headers: { 'Client-Agent': 'HoDowIA:1.0:hodow' },
      });
      if (checkResp.ok) {
        const obj = (await checkResp.json()) as {
          done?: boolean;
          wait_time?: number;
          queue_position?: number;
        };
        if (obj.done) {
          isDone = true;
          break;
        }
        if ((obj.wait_time ?? 0) > 35 && (obj.queue_position ?? 0) > 15) {
          return null;
        }
      }
    }
    if (!isDone) return null;

    const statusResp = await fetch(`https://stablehorde.net/api/v2/generate/status/${jobId}`, {
      headers: { 'Client-Agent': 'HoDowIA:1.0:hodow' },
    });
    if (!statusResp.ok) return null;
    const statusJson = (await statusResp.json()) as {
      generations?: Array<{ img?: string }>;
    };
    const img = statusJson.generations?.[0]?.img;
    if (!img) return null;

    if (img.startsWith('http')) {
      const imgResp = await fetch(img);
      if (!imgResp.ok) return null;
      const arr = Buffer.from(await imgResp.arrayBuffer());
      return await Jimp.read(arr);
    }
    return await Jimp.read(Buffer.from(img, 'base64'));
  } catch {
    return null;
  }
}

async function auditCandidateWithVision(
  image: Jimp,
  userRequest: string,
  customApiKey: string
): Promise<VisionAuditResult | null> {
  if (!hasAiAccess(customApiKey)) return null;
  try {
    const thumb = image.clone().scaleToFit(640, 640);
    const buf = await thumb.quality(80).getBufferAsync(Jimp.MIME_JPEG);
    const json = (await callGeminiApi(
      'gemini-2.5-flash',
      {
        contents: [
          {
            role: 'user',
            parts: [
              { inlineData: { mimeType: 'image/jpeg', data: buf.toString('base64') } },
              {
                text:
                  `Inspect this generated image for two things relative to the user's request: "${userRequest}".\n` +
                  `1) Does it contain any corner logo, URL, or watermark text like 'pollinations.ai'?\n` +
                  `2) Rate 1 to 10 how accurately it matches what the user requested.\n` +
                  `Respond strictly as JSON: {"watermark": false, "score": 8, "fix": "", "summary": "short spanish summary"}`,
              },
            ],
          },
        ],
      },
      customApiKey
    )) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    const jsonMatch = /\{[\s\S]*\}/.exec(rawText);
    if (!jsonMatch) return null;
    const parsed = JSON.parse(jsonMatch[0]) as {
      watermark?: boolean;
      score?: number;
      fix?: string;
      summary?: string;
    };
    return {
      hasExternalWatermark: Boolean(parsed.watermark),
      adherenceScore: Number(parsed.score ?? 8),
      refinementHint: parsed.fix || undefined,
      summary: parsed.summary || 'Creado por HoDow Vision',
    };
  } catch {
    return null;
  }
}

async function generateFaithfulImage(
  rawPrompt: string,
  apiKey: string
): Promise<{ image: Jimp; note: string } | null> {
  let currentPrompt = await buildFaithfulNaturalPrompt(rawPrompt, apiKey);

  // 1. Gemini Native Image Gen / Imagen 3
  if (isKeyUsable(apiKey)) {
    const geminiImg =
      (await tryGeminiImageGeneration(currentPrompt, null, apiKey)) ??
      (await tryImagen3Generation(currentPrompt, apiKey));
    if (geminiImg && geminiImg.bitmap.width >= 64) {
      const audit = await auditCandidateWithVision(geminiImg, rawPrompt, apiKey);
      if (!audit || (!audit.hasExternalWatermark && audit.adherenceScore >= 6)) {
        return { image: geminiImg, note: audit?.summary || 'Creado por HoDow Vision' };
      }
      if (audit.refinementHint) {
        currentPrompt = `${currentPrompt}. Make sure: ${audit.refinementHint}`;
        const refined = await tryGeminiImageGeneration(currentPrompt, null, apiKey);
        if (refined && refined.bitmap.width >= 64) {
          return { image: refined, note: 'Verificado por HoDow Vision' };
        }
      }
    }
  }

  // 2. AI Horde
  const hordeImg = await tryAiHordeGeneration(currentPrompt);
  if (hordeImg && hordeImg.bitmap.width >= 64) {
    const audit = await auditCandidateWithVision(hordeImg, rawPrompt, apiKey);
    if (!audit || (!audit.hasExternalWatermark && audit.adherenceScore >= 6)) {
      return { image: hordeImg, note: audit?.summary || 'Creado por HoDow Vision' };
    }
    if (audit.refinementHint) {
      currentPrompt = `${currentPrompt}. Crucial detail: ${audit.refinementHint}`;
    } else {
      return { image: hordeImg, note: audit.summary };
    }
  }

  // 3. Clean FLUX Fallback (Pollinations)
  let baseSeed = 0;
  for (let i = 0; i < rawPrompt.length; i++) {
    baseSeed = (baseSeed * 31 + rawPrompt.charCodeAt(i)) | 0;
  }
  baseSeed = Math.abs(baseSeed);

  for (let attempt = 0; attempt <= 1; attempt++) {
    const seed = baseSeed + attempt * 47;
    const url =
      `https://image.pollinations.ai/prompt/${encodeURIComponent(currentPrompt)}` +
      `?model=flux&width=1024&height=1024&nologo=true&private=true&nofeed=true&seed=${seed}`;
    try {
      const resp = await fetch(url);
      if (!resp.ok) continue;
      const arr = Buffer.from(await resp.arrayBuffer());
      const rawImg = await Jimp.read(arr);
      if (rawImg.bitmap.width < 64) continue;

      const audit = await auditCandidateWithVision(rawImg, rawPrompt, apiKey);
      if (audit && audit.hasExternalWatermark) {
        if (audit.adherenceScore >= 7) {
          const cropH = Math.floor(rawImg.bitmap.height * 0.94);
          const cleaned = rawImg.clone().crop(0, 0, rawImg.bitmap.width, cropH);
          const recheck = await auditCandidateWithVision(cleaned, rawPrompt, apiKey);
          if (!recheck || !recheck.hasExternalWatermark) {
            return { image: cleaned, note: recheck?.summary || 'Verificado sin marcas externas' };
          }
        }
        continue;
      }
      if (audit && audit.adherenceScore < 6 && attempt === 0 && audit.refinementHint) {
        currentPrompt = `${currentPrompt}. Ensure: ${audit.refinementHint}`;
        continue;
      }
      const safeH = Math.floor(rawImg.bitmap.height * 0.95);
      const safeImg = rawImg.clone().crop(0, 0, rawImg.bitmap.width, safeH);
      return { image: safeImg, note: audit?.summary || 'Creado por HoDow Vision' };
    } catch {
      // next attempt
    }
  }

  return null;
}

async function generateEditedImage(
  sourceImage: Jimp,
  editInstruction: string,
  apiKey: string,
  basePrompt: string = ''
): Promise<{ image: Jimp; note: string } | null> {
  if (isKeyUsable(apiKey)) {
    const geminiEdited = await tryGeminiImageGeneration(
      `Edit the provided image faithfully according to this instruction while preserving the main subject and composition: ${editInstruction}`,
      sourceImage,
      apiKey
    );
    if (geminiEdited && geminiEdited.bitmap.width >= 64) {
      const audit = await auditCandidateWithVision(geminiEdited, editInstruction, apiKey);
      if (!audit || !audit.hasExternalWatermark) {
        return { image: geminiEdited, note: audit?.summary || 'Editado por HoDow Vision' };
      }
    }
  }
  const combined = basePrompt ? `${basePrompt}, modified so that: ${editInstruction}` : editInstruction;
  return await generateFaithfulImage(combined, apiKey);
}

async function saveVersionImage(projectId: string, versionIndex: number, image: Jimp): Promise<string> {
  const dir = getProjectDir(projectId);
  const filePath = path.join(dir, `v${versionIndex}.png`);
  await image.writeAsync(filePath);
  return filePath;
}

export async function ensureGenerated(
  projectId: string,
  rawPrompt: string,
  sourceImagePath?: string
): Promise<ImageProjectState> {
  const state = getProjectState(projectId);
  const existingFile = state.versions[state.currentIndex]?.filePath;
  if (existingFile && fs.existsSync(existingFile) && fs.statSync(existingFile).size > 1024) {
    return state;
  }

  if (state.isProcessing) return state;

  const processingState: ImageProjectState = { ...state, isProcessing: true, errorMessage: null };
  projectCache.set(projectId, processingState);

  try {
    const settings = loadSettings();
    const apiKey = settings.customGeminiApiKey.trim();

    let result: { image: Jimp; note: string } | null = null;
    if (sourceImagePath && fs.existsSync(sourceImagePath)) {
      const srcImg = await Jimp.read(sourceImagePath);
      result = await generateEditedImage(srcImg, rawPrompt, apiKey);
    } else {
      result = await generateFaithfulImage(rawPrompt, apiKey);
    }

    if (!result) {
      const errState: ImageProjectState = {
        ...processingState,
        isProcessing: false,
        errorMessage: 'No se pudo crear la imagen. Haz clic para reintentar.',
      };
      projectCache.set(projectId, errState);
      return errState;
    }

    const watermarked = embedDctWatermark(result.image, `${projectId}_v0`);
    const filePath = await saveVersionImage(projectId, 0, watermarked);
    const firstVersion: ImageVersion = {
      versionIndex: 0,
      filePath,
      prompt: rawPrompt.trim(),
      editInstruction: sourceImagePath ? rawPrompt.trim() : 'Creación inicial',
      adjustments: defaultAdjustments(),
      inspectionNote: result.note,
      timestamp: Date.now(),
    };

    const doneState: ImageProjectState = {
      projectId,
      versions: [firstVersion],
      currentIndex: 0,
      isProcessing: false,
      errorMessage: null,
    };
    projectCache.set(projectId, doneState);
    persistManifest(doneState);
    return doneState;
  } catch {
    const errState: ImageProjectState = {
      ...processingState,
      isProcessing: false,
      errorMessage: 'No se pudo completar la creación. Haz clic para reintentar.',
    };
    projectCache.set(projectId, errState);
    return errState;
  }
}

export async function editWithPrompt(
  projectId: string,
  editInstruction: string
): Promise<{ ok: boolean; state: ImageProjectState; error?: string }> {
  const cleanEdit = editInstruction.trim();
  const state = getProjectState(projectId);
  if (!cleanEdit || state.isProcessing) {
    return { ok: false, state };
  }
  const activeVersion = state.versions[state.currentIndex];
  if (!activeVersion || !fs.existsSync(activeVersion.filePath)) {
    return { ok: false, state, error: 'Imagen no encontrada.' };
  }

  const processing: ImageProjectState = { ...state, isProcessing: true, errorMessage: null };
  projectCache.set(projectId, processing);

  try {
    const settings = loadSettings();
    const apiKey = settings.customGeminiApiKey.trim();
    const srcImg = await Jimp.read(activeVersion.filePath);
    const edited = await generateEditedImage(srcImg, cleanEdit, apiKey, activeVersion.prompt);

    if (!edited) {
      const reverted: ImageProjectState = {
        ...state,
        isProcessing: false,
        errorMessage: 'No se pudo aplicar la edición; se conservó tu versión actual.',
      };
      projectCache.set(projectId, reverted);
      return { ok: false, state: reverted, error: reverted.errorMessage ?? undefined };
    }

    const baseList = state.versions.slice(0, state.currentIndex + 1);
    const nextIdx = baseList.length;
    const watermarked = embedDctWatermark(edited.image, `${projectId}_v${nextIdx}`);
    const filePath = await saveVersionImage(projectId, nextIdx, watermarked);

    const newVersion: ImageVersion = {
      versionIndex: nextIdx,
      filePath,
      prompt: `${activeVersion.prompt}, ${cleanEdit}`,
      editInstruction: cleanEdit,
      adjustments: defaultAdjustments(),
      inspectionNote: edited.note,
      timestamp: Date.now(),
    };

    const updated: ImageProjectState = {
      projectId,
      versions: [...baseList, newVersion],
      currentIndex: nextIdx,
      isProcessing: false,
      errorMessage: null,
    };
    projectCache.set(projectId, updated);
    persistManifest(updated);
    return { ok: true, state: updated };
  } catch {
    const errState: ImageProjectState = {
      ...state,
      isProcessing: false,
      errorMessage: 'No se pudo editar la imagen; versión anterior intacta.',
    };
    projectCache.set(projectId, errState);
    return { ok: false, state: errState, error: errState.errorMessage ?? undefined };
  }
}

export async function commitAdjustments(
  projectId: string,
  adjustments: ImageAdjustments
): Promise<{ ok: boolean; state: ImageProjectState }> {
  const state = getProjectState(projectId);
  if (isIdentityAdjustments(adjustments) || state.isProcessing) {
    return { ok: false, state };
  }
  const activeVersion = state.versions[state.currentIndex];
  if (!activeVersion || !fs.existsSync(activeVersion.filePath)) {
    return { ok: false, state };
  }

  try {
    const img = await Jimp.read(activeVersion.filePath);
    if (adjustments.rotationDegrees % 360 !== 0) {
      img.rotate(-adjustments.rotationDegrees);
    }
    if (adjustments.brightness !== 0) {
      img.brightness(Math.max(-1, Math.min(1, adjustments.brightness)));
    }
    if (adjustments.contrast !== 1) {
      const c = Math.max(-1, Math.min(1, adjustments.contrast - 1));
      img.contrast(c);
    }
    if (adjustments.saturation !== 1) {
      const s = (adjustments.saturation - 1) * 100;
      if (s > 0) img.color([{ apply: 'saturate', params: [s] }]);
      else if (s < 0) img.color([{ apply: 'desaturate', params: [Math.abs(s)] }]);
    }

    const baseList = state.versions.slice(0, state.currentIndex + 1);
    const nextIdx = baseList.length;
    const watermarked = embedDctWatermark(img, `${projectId}_v${nextIdx}`);
    const filePath = await saveVersionImage(projectId, nextIdx, watermarked);

    const newVersion: ImageVersion = {
      versionIndex: nextIdx,
      filePath,
      prompt: activeVersion.prompt,
      editInstruction: 'Ajustes visuales',
      adjustments,
      timestamp: Date.now(),
    };

    const updated: ImageProjectState = {
      projectId,
      versions: [...baseList, newVersion],
      currentIndex: nextIdx,
      isProcessing: false,
      errorMessage: null,
    };
    projectCache.set(projectId, updated);
    persistManifest(updated);
    return { ok: true, state: updated };
  } catch {
    return { ok: false, state };
  }
}

export function undoImage(projectId: string): { ok: boolean; state: ImageProjectState } {
  const state = getProjectState(projectId);
  if (state.currentIndex <= 0 || state.isProcessing) return { ok: false, state };
  const updated: ImageProjectState = { ...state, currentIndex: state.currentIndex - 1, errorMessage: null };
  projectCache.set(projectId, updated);
  persistManifest(updated);
  return { ok: true, state: updated };
}

export function redoImage(projectId: string): { ok: boolean; state: ImageProjectState } {
  const state = getProjectState(projectId);
  if (state.currentIndex >= state.versions.length - 1 || state.isProcessing) return { ok: false, state };
  const updated: ImageProjectState = { ...state, currentIndex: state.currentIndex + 1, errorMessage: null };
  projectCache.set(projectId, updated);
  persistManifest(updated);
  return { ok: true, state: updated };
}

export function revertToVersion(projectId: string, versionIndex: number): { ok: boolean; state: ImageProjectState } {
  const state = getProjectState(projectId);
  if (state.isProcessing || versionIndex < 0 || versionIndex >= state.versions.length) {
    return { ok: false, state };
  }
  const updated: ImageProjectState = { ...state, currentIndex: versionIndex, errorMessage: null };
  projectCache.set(projectId, updated);
  persistManifest(updated);
  return { ok: true, state: updated };
}

export async function exportWatermarkedJpeg(
  filePath: string,
  generationId: string,
  prompt: string
): Promise<Buffer> {
  const img = await Jimp.read(filePath);
  const w = img.bitmap.width;
  const h = img.bitmap.height;

  // Apply Crystal-Blur pill watermark at bottom-right
  const scale = Math.max(0.6, Math.min(2.0, w / 1024));
  const padEdge = Math.round(24 * scale);
  const pillW = Math.round(132 * scale);
  const pillH = Math.round(38 * scale);
  const left = Math.max(padEdge, w - padEdge - pillW);
  const top = Math.max(padEdge, h - padEdge - pillH);

  const region = img.clone().crop(left, top, Math.min(pillW, w - left), Math.min(pillH, h - top));
  region.blur(Math.max(4, Math.round(8 * scale)));
  region.brightness(0.12);
  img.composite(region, left, top);

  const font = await Jimp.loadFont(
    scale >= 1.1 ? Jimp.FONT_SANS_32_WHITE : Jimp.FONT_SANS_16_WHITE
  );
  img.print(
    font,
    left,
    top,
    {
      text: 'HoDow IA',
      alignmentX: Jimp.HORIZONTAL_ALIGN_CENTER,
      alignmentY: Jimp.VERTICAL_ALIGN_MIDDLE,
    },
    pillW,
    pillH
  );

  const dualWatermarked = embedDctWatermark(img, generationId);
  const rawJpeg = await dualWatermarked.quality(96).getBufferAsync(Jimp.MIME_JPEG);
  const manifest = buildSignedManifest(rawJpeg, generationId, prompt, Date.now());
  return injectProvenanceIntoJpeg(rawJpeg, manifest);
}
