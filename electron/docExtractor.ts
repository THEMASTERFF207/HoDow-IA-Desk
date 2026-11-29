import * as fs from 'fs';
import * as path from 'path';
import * as zlib from 'zlib';
import AdmZip from 'adm-zip';

export interface AttachedDocument {
  fileName: string;
  extension: string;
  extractedText: string;
  isReadableText: boolean;
  filePath: string;
  mimeType: string;
}

const MAX_EXTRACTED_CHARS = 14_000;

function getMimeType(ext: string): string {
  switch (ext) {
    case 'pdf':
      return 'application/pdf';
    case 'txt':
    case 'md':
    case 'log':
      return 'text/plain';
    case 'csv':
      return 'text/csv';
    case 'json':
      return 'application/json';
    case 'docx':
      return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    case 'doc':
      return 'application/msword';
    case 'xlsx':
      return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    default:
      return 'application/octet-stream';
  }
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function extractDocxText(filePath: string): string {
  const zip = new AdmZip(filePath);
  const entry = zip.getEntry('word/document.xml');
  if (!entry) return '';
  const xml = entry.getData().toString('utf-8');
  // Replace paragraphs with newlines, tabs, breaks, and extract <w:t> / <t>
  const withBreaks = xml
    .replace(/<\/(?:w:)?p>/g, '\n')
    .replace(/<(?:w:)?tab\b[^>]*\/>/g, '\t')
    .replace(/<(?:w:)?br\b[^>]*\/>/g, '\n');

  const chunks: string[] = [];
  const textTagRegex = /<(?:w:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:w:)?t>|(\n|\t)/g;
  let match: RegExpExecArray | null;
  let totalLen = 0;

  while ((match = textTagRegex.exec(withBreaks)) !== null && totalLen < MAX_EXTRACTED_CHARS) {
    const piece = match[1] !== undefined ? decodeXmlEntities(match[1]) : match[2];
    chunks.push(piece);
    totalLen += piece.length;
  }

  return chunks.join('').replace(/\n{3,}/g, '\n\n').trim();
}

function extractXlsxText(filePath: string): string {
  const zip = new AdmZip(filePath);
  const sharedStrings: string[] = [];

  const ssEntry = zip.getEntry('xl/sharedStrings.xml');
  if (ssEntry) {
    const ssXml = ssEntry.getData().toString('utf-8');
    const siRegex = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
    let siMatch: RegExpExecArray | null;
    while ((siMatch = siRegex.exec(ssXml)) !== null) {
      const inner = siMatch[1];
      const tRegex = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g;
      let tMatch: RegExpExecArray | null;
      let combined = '';
      while ((tMatch = tRegex.exec(inner)) !== null) {
        combined += decodeXmlEntities(tMatch[1]);
      }
      sharedStrings.push(combined);
    }
  }

  const sheetEntries = zip
    .getEntries()
    .filter((e) => e.entryName.startsWith('xl/worksheets/sheet') && e.entryName.endsWith('.xml'))
    .sort((a, b) => a.entryName.localeCompare(b.entryName));

  const outLines: string[] = [];
  sheetEntries.forEach((entry, idx) => {
    if (sheetEntries.length > 1) {
      outLines.push(`--- Hoja ${idx + 1} ---`);
    }
    const xml = entry.getData().toString('utf-8');
    const rowRegex = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
    let rowMatch: RegExpExecArray | null;
    while ((rowMatch = rowRegex.exec(xml)) !== null) {
      const rowXml = rowMatch[1];
      const cellRegex = /<c\b([^>]*)>([\s\S]*?)<\/c>/g;
      let cellMatch: RegExpExecArray | null;
      const rowVals: string[] = [];

      while ((cellMatch = cellRegex.exec(rowXml)) !== null) {
        const attrs = cellMatch[1];
        const cellBody = cellMatch[2];
        const typeMatch = /\bt="([^"]+)"/.exec(attrs);
        const cellType = typeMatch ? typeMatch[1] : '';

        const vMatch = /<v>([\s\S]*?)<\/v>/.exec(cellBody);
        const tMatch = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/.exec(cellBody);
        if (vMatch) {
          const raw = vMatch[1].trim();
          if (cellType === 's') {
            const strIdx = parseInt(raw, 10);
            const resolved = !Number.isNaN(strIdx) ? sharedStrings[strIdx] ?? raw : raw;
            if (resolved.trim()) rowVals.push(resolved.trim());
          } else if (raw) {
            rowVals.push(raw);
          }
        } else if (tMatch) {
          const inline = decodeXmlEntities(tMatch[1]).trim();
          if (inline) rowVals.push(inline);
        }
      }

      if (rowVals.length > 0) {
        outLines.push(rowVals.join(' | '));
      }
    }
  });

  return outLines.join('\n').slice(0, MAX_EXTRACTED_CHARS);
}

function extractPdfTextOperators(content: string, out: string[]): void {
  const btEtRegex = /BT([\s\S]*?)ET/g;
  const parenRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)/g;
  let block: RegExpExecArray | null;
  while ((block = btEtRegex.exec(content)) !== null) {
    const inner = block[1];
    let appendedAny = false;
    let m: RegExpExecArray | null;
    while ((m = parenRegex.exec(inner)) !== null) {
      const decoded = m[1]
        .replace(/\\n/g, '\n')
        .replace(/\\r/g, '')
        .replace(/\\t/g, ' ')
        .replace(/\\\(/g, '(')
        .replace(/\\\)/g, ')')
        .replace(/\\\\/g, '\\');
      if (/[a-zA-Z0-9áéíóúÁÉÍÓÚñÑ]/.test(decoded)) {
        out.push(decoded);
        appendedAny = true;
      }
    }
    if (appendedAny) out.push(' ');
  }
}

function extractPdfText(filePath: string): string {
  const buf = fs.readFileSync(filePath);
  const rawLatin = buf.toString('latin1');
  const out: string[] = [];

  extractPdfTextOperators(rawLatin, out);

  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match: RegExpExecArray | null;
  while ((match = streamRegex.exec(rawLatin)) !== null && out.join('').length < MAX_EXTRACTED_CHARS) {
    const streamBytes = Buffer.from(match[1], 'latin1');
    try {
      const inflated = zlib.inflateSync(streamBytes).toString('utf-8');
      extractPdfTextOperators(inflated, out);
    } catch {
      // Not a FlateDecode stream
    }
  }

  return out
    .join('')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractPlainText(filePath: string): string {
  const raw = fs.readFileSync(filePath, 'utf-8');
  return raw.slice(0, MAX_EXTRACTED_CHARS);
}

export function extractDocument(filePath: string): AttachedDocument {
  const fileName = path.basename(filePath) || 'documento';
  const ext = path.extname(fileName).replace('.', '').toLowerCase();
  const mimeType = getMimeType(ext);

  let rawText = '';
  try {
    if (ext === 'docx') {
      rawText = extractDocxText(filePath);
    } else if (ext === 'xlsx') {
      rawText = extractXlsxText(filePath);
    } else if (ext === 'pdf') {
      rawText = extractPdfText(filePath);
    } else {
      rawText = extractPlainText(filePath);
    }
  } catch {
    rawText = '';
  }

  rawText = rawText.trim();
  const hasContent = rawText.length > 0;

  let finalContent: string;
  if (hasContent) {
    finalContent =
      rawText.length > MAX_EXTRACTED_CHARS
        ? rawText.slice(0, MAX_EXTRACTED_CHARS) + '\n\n[...contenido recortado por longitud...]'
        : rawText;
  } else if (ext === 'pdf') {
    finalContent = `Archivo PDF '${fileName}'. Parece un PDF escaneado o basado en imágenes sin texto seleccionable.`;
  } else {
    finalContent = `Archivo '${fileName}' adjuntado, pero su formato binario no contiene texto plano legible directamente.`;
  }

  return {
    fileName,
    extension: ext,
    extractedText: finalContent,
    isReadableText: hasContent,
    filePath,
    mimeType,
  };
}
