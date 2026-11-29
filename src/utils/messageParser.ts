export interface ParsedUserMessage {
  attachedImagePath: string | null;
  attachedDocName: string | null;
  bodyText: string;
}

function stripTagBlock(input: string, startTag: string, endTag: string): string {
  let current = input;
  while (true) {
    const startIdx = current.indexOf(startTag);
    if (startIdx === -1) break;
    const endIdx = current.indexOf(endTag, startIdx + startTag.length);
    if (endIdx === -1) break;
    let afterStart = endIdx + endTag.length;
    while (afterStart < current.length && /\s/.test(current[afterStart])) {
      afterStart++;
    }
    current = current.slice(0, startIdx) + current.slice(afterStart);
  }
  return current;
}

export function parseUserMessage(rawText: string): ParsedUserMessage {
  let attachedImagePath: string | null = null;
  let cleaned = rawText;

  if (cleaned.startsWith('[IMAGE_ATTACHED:')) {
    const closeIdx = cleaned.indexOf(']');
    if (closeIdx !== -1) {
      attachedImagePath = cleaned.slice('[IMAGE_ATTACHED:'.length, closeIdx);
      cleaned = cleaned.slice(closeIdx + 1).trim();
    }
  }

  if (cleaned.includes('[DOC_URI:')) {
    cleaned = stripTagBlock(cleaned, '[DOC_URI:', ']');
  }
  if (cleaned.includes('[DOC_CONTENT]')) {
    cleaned = stripTagBlock(cleaned, '[DOC_CONTENT]', '[/DOC_CONTENT]');
  }

  let attachedDocName: string | null = null;
  const docPrefix = '[DOC_ATTACHED:';
  if (cleaned.startsWith(docPrefix)) {
    const closeIdx = cleaned.indexOf(']', docPrefix.length);
    if (closeIdx !== -1) {
      attachedDocName = cleaned.slice(docPrefix.length, closeIdx);
      cleaned = cleaned.slice(closeIdx + 1).trim();
    }
  }

  return {
    attachedImagePath,
    attachedDocName,
    bodyText: cleaned.trim(),
  };
}

export function extractImagePrompt(rawText: string): string {
  const idx = rawText.indexOf('IMAGE_GEN:');
  if (idx !== -1) {
    return rawText.slice(idx + 'IMAGE_GEN:'.length).trim();
  }
  return rawText.trim();
}

export function detectImageRequest(cleanText: string, isImageEditOrMultimodal: boolean, isVideoRequest: boolean): string | null {
  if (isImageEditOrMultimodal || isVideoRequest) return null;

  const triggers = [
    cleanText.startsWith('genera'),
    cleanText.startsWith('crea'),
    cleanText.startsWith('dibuja'),
    cleanText.startsWith('haz'),
    cleanText.startsWith('draw'),
    cleanText.startsWith('generate'),
    cleanText.startsWith('create'),
    cleanText.startsWith('make'),
    cleanText.startsWith('paint'),
    cleanText.startsWith('pinta'),
    cleanText.startsWith('ilustra'),
    cleanText.startsWith('dibujo de'),
    cleanText.startsWith('imagen de'),
    cleanText.startsWith('foto de'),
    cleanText.startsWith('retrato de'),
    cleanText.startsWith('ilustracion de'),
    cleanText.startsWith('ilustración de'),
    cleanText.includes('generame una imagen'),
    cleanText.includes('genérame una imagen'),
    cleanText.includes('creame una imagen'),
    cleanText.includes('créame una imagen'),
    cleanText.includes('hazme un dibujo'),
    cleanText.includes('haz un dibujo'),
    cleanText.includes('genera un dibujo'),
    cleanText.includes('dibuja un'),
    cleanText.includes('dibuja una'),
    cleanText.includes('dibujame'),
    cleanText.includes('dibújame'),
    cleanText.includes('generar imagen'),
    cleanText.includes('generar una imagen'),
    cleanText.includes('crear una imagen'),
    cleanText.includes('crear imagen'),
    cleanText.includes('image of'),
    cleanText.includes('picture of'),
    cleanText.includes('photo of'),
    cleanText.includes('painting of'),
    cleanText.includes('drawing of'),
    cleanText.includes('illustration of'),
  ];

  if (!triggers.some(Boolean)) return null;

  const leadingVerbs = [
    'genérame una imagen de ',
    'generame una imagen de ',
    'genera una imagen de ',
    'créame una imagen de ',
    'creame una imagen de ',
    'crea una imagen de ',
    'hazme un dibujo de ',
    'hazme una imagen de ',
    'haz una imagen de ',
    'dibújame ',
    'dibujame ',
    'dibuja ',
    'genera ',
    'crea ',
    'pinta ',
    'ilustra ',
    'generate an image of ',
    'create an image of ',
    'draw ',
    'generate ',
    'create ',
  ];

  let prompt = cleanText;
  for (const prefix of leadingVerbs) {
    if (prompt.startsWith(prefix)) {
      const candidate = prompt.slice(prefix.length).trim();
      if (candidate.length >= 4) prompt = candidate;
      break;
    }
  }
  return prompt || 'a vivid artistic scene';
}
