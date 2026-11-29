import React, { useEffect, useMemo, useState } from 'react';
import { Copy, Check, Activity } from 'lucide-react';

interface MarkdownRendererProps {
  text: string;
  isStreaming?: boolean;
  onPollSubmit?: (answer: string) => void;
  onToast?: (msg: string) => void;
}

interface ChartItem {
  label: string;
  value: number;
  displayValue: string;
}

function parseChartCode(code: string, isPoll: boolean): { title: string; items: ChartItem[] } {
  const lines = code
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  let title = isPoll ? 'Encuesta' : 'Estadísticas';
  const items: ChartItem[] = [];

  for (const raw of lines) {
    const line = raw
      .replace(/^[-*•]\s+/, '')
      .replace(/^\d+[.)]\s+/, '')
      .trim();
    if (!line) continue;

    const lower = line.toLowerCase();
    if (lower.startsWith('title:') || lower.startsWith('titulo:') || lower.startsWith('título:')) {
      const parsed = line.slice(line.indexOf(':') + 1).trim();
      if (parsed) title = parsed;
      continue;
    }

    if (line.includes(':')) {
      const label = line.slice(0, line.indexOf(':')).trim();
      const after = line.slice(line.indexOf(':') + 1).trim();
      const hasPercent = after.includes('%');
      const numStr = after
        .replace('%', '')
        .replace(',', '.')
        .trim()
        .match(/^-?\d+(?:\.\d+)?/)?.[0];
      const num = numStr ? parseFloat(numStr) : 0;
      if (label) {
        items.push({
          label,
          value: Number.isNaN(num) ? 0 : num,
          displayValue: hasPercent ? `${numStr || '0'}%` : after,
        });
      }
    } else if (isPoll && line.length > 1) {
      items.push({ label: line, value: 0, displayValue: '' });
    }
  }

  if (items.length === 0) {
    items.push({ label: 'Opción 1', value: 50, displayValue: '50%' });
    items.push({ label: 'Opción 2', value: 50, displayValue: '50%' });
  }
  return { title, items };
}

const InteractiveChartCard: React.FC<{
  code: string;
  type: string;
  onPollSubmit?: (answer: string) => void;
}> = ({ code, type, onPollSubmit }) => {
  const isPoll = type.includes('poll') || type.includes('encuesta');
  const { title, items } = useMemo(() => parseChartCode(code, isPoll), [code, isPoll]);
  const [selectedIdx, setSelectedIdx] = useState(-1);
  const [submitted, setSubmitted] = useState(false);

  const maxVal = useMemo(() => {
    const rawMax = Math.max(...items.map((i) => i.value), 0);
    if (rawMax <= 0) return 100;
    if (rawMax <= 100 && items.some((i) => i.displayValue.includes('%'))) return 100;
    return rawMax;
  }, [items]);

  return (
    <div className="my-3 rounded-[22px] bg-[#131316] border border-white/[0.12] p-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-full bg-white/[0.08] flex items-center justify-center text-white/90">
            {isPoll ? <Check className="w-3.5 h-3.5" /> : <Activity className="w-3.5 h-3.5" />}
          </div>
          <span className="text-[15px] font-semibold text-white">{title}</span>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-white/[0.07] text-[11px] font-medium text-white/70">
          {isPoll ? 'Encuesta' : 'Gráfica'}
        </span>
      </div>

      <div className="space-y-2">
        {items.map((item, idx) => {
          const isSelected = selectedIdx === idx;
          const hasVote = selectedIdx !== -1;
          const progress = isPoll
            ? submitted && hasVote
              ? isSelected
                ? 0.65
                : 0.35 / Math.max(1, items.length - 1)
              : 0
            : Math.max(0, Math.min(1, item.value / maxVal));

          const rightLabel = isPoll
            ? submitted
              ? `${Math.round(progress * 100)}%`
              : isSelected
              ? 'Elegido'
              : ''
            : item.displayValue || `${Math.round(progress * 100)}%`;

          return (
            <div
              key={idx}
              onClick={() => {
                if (isPoll && !submitted) setSelectedIdx(idx);
              }}
              className={`relative overflow-hidden rounded-[14px] border transition-all ${
                isPoll && !submitted ? 'cursor-pointer' : ''
              } ${
                isSelected
                  ? 'bg-[#1F2229] border-white/55'
                  : 'bg-[#1B1B20] border-white/[0.06] hover:border-white/15'
              }`}
            >
              {progress > 0 && (
                <div
                  className="absolute inset-y-0 left-0 transition-all duration-500 ease-out"
                  style={{
                    width: `${progress * 100}%`,
                    background:
                      isSelected || !isPoll
                        ? 'linear-gradient(90deg, rgba(56,189,248,0.22), rgba(56,189,248,0.38))'
                        : 'rgba(255,255,255,0.07)',
                  }}
                />
              )}
              <div className="relative flex items-center justify-between px-3.5 py-2.5 gap-3">
                <div className="flex items-center gap-2.5">
                  {isPoll && (
                    <div
                      className={`w-[18px] h-[18px] rounded-full flex items-center justify-center ${
                        isSelected ? 'bg-white text-black' : 'bg-white/12'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                  )}
                  <span
                    className={`text-[14px] ${
                      isSelected ? 'text-white font-semibold' : 'text-white/90'
                    }`}
                  >
                    {item.label}
                  </span>
                </div>
                {rightLabel && (
                  <span
                    className={`text-[13px] font-semibold ${
                      isSelected ? 'text-white' : 'text-white/70'
                    }`}
                  >
                    {rightLabel}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {isPoll && selectedIdx !== -1 && (
        <button
          disabled={submitted}
          onClick={() => {
            const chosen = items[selectedIdx];
            if (!chosen || submitted) return;
            setSubmitted(true);
            onPollSubmit?.(`He elegido "${chosen.label}" en la encuesta "${title}".`);
          }}
          className={`w-full h-10 rounded-full text-[13.5px] font-bold transition-all cursor-pointer ${
            submitted
              ? 'bg-[#232329] text-white/65 cursor-default'
              : 'bg-white text-black hover:bg-white/90 active:scale-[0.98]'
          }`}
        >
          {submitted ? 'Respuesta enviada' : 'Confirmar respuesta'}
        </button>
      )}
    </div>
  );
};

function renderInline(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*|__)(.*?)\1|(\*|_)(.*?)\3|`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    if (match[1]) {
      parts.push(
        <strong key={key++} className="font-semibold text-white">
          {match[2]}
        </strong>
      );
    } else if (match[3]) {
      parts.push(
        <em key={key++} className="italic text-[#F3F3F3]">
          {match[4]}
        </em>
      );
    } else if (match[5] !== undefined) {
      parts.push(
        <code
          key={key++}
          className="px-1.5 py-0.5 rounded bg-white/10 text-[#38BDF8] font-mono text-[13px]"
        >
          {match[5]}
        </code>
      );
    } else if (match[6] && match[7]) {
      const url = match[7];
      parts.push(
        <button
          key={key++}
          onClick={() => window.hodowApi.util.openExternal(url)}
          className="text-[#38BDF8] underline underline-offset-2 hover:text-[#7DD3FC] cursor-pointer"
        >
          {match[6]}
        </button>
      );
    }
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

const CHART_LANGS = new Set([
  'chart',
  'graph',
  'bar',
  'poll',
  'encuesta',
  'percent',
  'porcentaje',
  'progreso',
]);

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({
  text,
  isStreaming = false,
  onPollSubmit,
  onToast,
}) => {
  const [visibleLength, setVisibleLength] = useState(isStreaming ? 0 : text.length);

  useEffect(() => {
    if (!isStreaming) {
      setVisibleLength(text.length);
      return;
    }
    if (visibleLength >= text.length) return;
    const step = Math.max(4, Math.ceil((text.length - visibleLength) / 18));
    const timer = setTimeout(() => {
      setVisibleLength((v) => Math.min(text.length, v + step));
    }, 18);
    return () => clearTimeout(timer);
  }, [text, isStreaming, visibleLength]);

  const displayed = isStreaming ? text.slice(0, visibleLength) : text;

  const blocks = useMemo(() => {
    const lines = displayed.split('\n');
    const out: Array<
      | { type: 'code'; lang: string; content: string }
      | { type: 'chart'; lang: string; content: string }
      | { type: 'wiki'; title: string; url: string }
      | { type: 'h'; level: number; content: string }
      | { type: 'bullet'; content: string }
      | { type: 'numbered'; num: string; content: string }
      | { type: 'p'; content: string }
    > = [];

    let i = 0;
    while (i < lines.length) {
      const line = lines[i];

      if (line.trim().startsWith('```')) {
        const lang = line.trim().slice(3).trim().toLowerCase();
        const codeLines: string[] = [];
        i++;
        while (i < lines.length && !lines[i].trim().startsWith('```')) {
          codeLines.push(lines[i]);
          i++;
        }
        const content = codeLines.join('\n');
        if (CHART_LANGS.has(lang)) {
          out.push({ type: 'chart', lang, content });
        } else {
          out.push({ type: 'code', lang: lang || 'código', content });
        }
        i++;
        continue;
      }

      const wikiMatch = /^\[WIKI_LINK:([^|\]]+)\|([^\]]+)\]$/.exec(line.trim());
      if (wikiMatch) {
        out.push({ type: 'wiki', title: wikiMatch[1], url: wikiMatch[2] });
        i++;
        continue;
      }

      const hMatch = /^(#{1,3})\s+(.+)$/.exec(line.trim());
      if (hMatch) {
        out.push({ type: 'h', level: hMatch[1].length, content: hMatch[2] });
        i++;
        continue;
      }

      const bulletMatch = /^\s*[-*•]\s+(.+)$/.exec(line);
      if (bulletMatch) {
        out.push({ type: 'bullet', content: bulletMatch[1] });
        i++;
        continue;
      }

      const numMatch = /^\s*(\d+)\.\s+(.+)$/.exec(line);
      if (numMatch) {
        out.push({ type: 'numbered', num: numMatch[1], content: numMatch[2] });
        i++;
        continue;
      }

      if (line.trim()) {
        out.push({ type: 'p', content: line });
      }
      i++;
    }
    return out;
  }, [displayed]);

  return (
    <div className="space-y-2 text-[15px] leading-[1.6] text-[#F3F3F3]/95 select-text">
      {blocks.map((b, idx) => {
        if (b.type === 'h') {
          const cls =
            b.level === 1
              ? 'text-[20px] font-bold text-white pt-2'
              : b.level === 2
              ? 'text-[17.5px] font-semibold text-white pt-1.5'
              : 'text-[15.5px] font-semibold text-white pt-1';
          return (
            <div key={idx} className={cls}>
              {renderInline(b.content)}
            </div>
          );
        }
        if (b.type === 'bullet') {
          return (
            <div key={idx} className="flex gap-2.5 pl-1.5">
              <span className="text-white/70 font-bold">•</span>
              <span className="flex-1">{renderInline(b.content)}</span>
            </div>
          );
        }
        if (b.type === 'numbered') {
          return (
            <div key={idx} className="flex gap-2 pl-1">
              <span className="text-white/80 font-semibold">{b.num}.</span>
              <span className="flex-1">{renderInline(b.content)}</span>
            </div>
          );
        }
        if (b.type === 'code') {
          return (
            <div
              key={idx}
              className="my-2.5 rounded-xl bg-[#0D0D10] border border-[#2A2A2E] overflow-hidden"
            >
              <div className="flex items-center justify-between px-3.5 py-2 bg-[#16161A] border-b border-[#2A2A2E]">
                <span className="text-[11.5px] font-mono text-[#A0A0A6] uppercase">
                  {b.lang}
                </span>
                <button
                  onClick={() => {
                    window.hodowApi.util.copyText(b.content);
                    onToast?.('Código copiado');
                  }}
                  className="flex items-center gap-1 text-[11.5px] text-[#A0A0A6] hover:text-white cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar</span>
                </button>
              </div>
              <pre className="p-3.5 overflow-x-auto text-[13px] font-mono text-[#E5E7EB] leading-relaxed">
                <code>{b.content}</code>
              </pre>
            </div>
          );
        }
        if (b.type === 'chart') {
          return (
            <InteractiveChartCard
              key={idx}
              code={b.content}
              type={b.lang}
              onPollSubmit={onPollSubmit}
            />
          );
        }
        if (b.type === 'wiki') {
          return (
            <button
              key={idx}
              onClick={() => window.hodowApi.util.openExternal(b.url)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1A1A1F] border border-white/[0.14] hover:border-white/30 text-[12px] transition-colors cursor-pointer"
            >
              <span className="font-semibold text-white">Wikipedia</span>
              <span className="text-white/65">· {b.title}</span>
            </button>
          );
        }
        return <p key={idx}>{renderInline(b.content)}</p>;
      })}
    </div>
  );
};
