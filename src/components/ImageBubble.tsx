import React, { useEffect, useState } from 'react';
import { Pencil, Undo2, Redo2, Download, RefreshCw } from 'lucide-react';
import { ImageProjectState } from '../types';
import { Tooltip } from './Tooltip';

interface ImageBubbleProps {
  projectId: string;
  prompt: string;
  sourceImagePath?: string;
  onOpenStudio: (projectId: string) => void;
  onToast: (msg: string) => void;
  studioVersionTick?: number;
}

export const ImageBubble: React.FC<ImageBubbleProps> = ({
  projectId,
  prompt,
  sourceImagePath,
  onOpenStudio,
  onToast,
  studioVersionTick = 0,
}) => {
  const [state, setState] = useState<ImageProjectState | null>(null);
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadCurrentImage = async (proj: ImageProjectState) => {
    const ver = proj.versions[proj.currentIndex];
    if (ver?.filePath) {
      const url = await window.hodowApi.image.readDataUrl(ver.filePath);
      setDataUrl(url);
    } else {
      setDataUrl(null);
    }
  };

  const runGeneration = async () => {
    setLoading(true);
    const existing = await window.hodowApi.image.getState(projectId);
    setState(existing);
    if (existing.versions[existing.currentIndex]?.filePath) {
      await loadCurrentImage(existing);
      setLoading(false);
      return;
    }
    const generated = await window.hodowApi.image.ensureGenerated(projectId, prompt, sourceImagePath);
    setState(generated);
    await loadCurrentImage(generated);
    setLoading(false);
  };

  useEffect(() => {
    runGeneration();
  }, [projectId, prompt, sourceImagePath, studioVersionTick]);

  const currentVersion = state?.versions[state.currentIndex];
  const canUndo = (state?.currentIndex ?? 0) > 0 && !loading;
  const canRedo = state ? state.currentIndex < state.versions.length - 1 && !loading : false;
  const isReady = Boolean(dataUrl) && !loading;

  return (
    <div className="w-[300px] sm:w-[330px] select-none">
      <div
        onClick={() => {
          if (isReady) onOpenStudio(projectId);
        }}
        className={`relative aspect-square w-full rounded-[22px] overflow-hidden bg-[#121214] border border-white/10 ${
          isReady ? 'cursor-pointer group' : ''
        }`}
      >
        {dataUrl && (
          <img
            src={dataUrl}
            alt={prompt}
            className={`w-full h-full object-cover transition-all duration-500 ${
              isReady ? 'opacity-100 scale-100' : 'opacity-20 blur-md scale-95'
            }`}
          />
        )}

        {/* Exclusive Crystal-Blur "HoDow IA" Watermark */}
        {isReady && (
          <div className="absolute bottom-2.5 right-2.5 px-3 py-1 rounded-full backdrop-blur-md bg-white/15 border border-white/25 shadow-lg">
            <span className="text-[11px] font-bold tracking-wide text-white drop-shadow">
              HoDow IA
            </span>
          </div>
        )}

        {loading && (
          <div className="absolute inset-0 animate-calm-shimmer flex items-center justify-center">
            <span className="text-[13px] font-medium text-white/70">
              {sourceImagePath ? 'Editando...' : 'Creando imagen...'}
            </span>
          </div>
        )}

        {!loading && state?.errorMessage && !dataUrl && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              runGeneration();
            }}
            className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 p-5 text-center hover:bg-white/[0.03] cursor-pointer"
          >
            <RefreshCw className="w-6 h-6 text-white/80" />
            <span className="text-[13px] text-[#A0A0A6]">{state.errorMessage}</span>
          </button>
        )}
      </div>

      {/* Controls outside the frame */}
      {isReady && currentVersion && (
        <div className="flex items-center gap-2 pt-2 pl-0.5">
          <Tooltip label="Editar imagen" side="top">
            <button
              onClick={() => onOpenStudio(projectId)}
              className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center text-[#B4B4BA] hover:text-white transition-colors cursor-pointer"
            >
              <Pencil className="w-4 h-4" />
            </button>
          </Tooltip>
          {canUndo && (
            <Tooltip label="Revertir cambio" side="top">
              <button
                onClick={async () => {
                  const res = await window.hodowApi.image.undo(projectId);
                  if (res.ok) {
                    setState(res.state);
                    await loadCurrentImage(res.state);
                    onToast('Cambio revertido');
                  }
                }}
                className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center text-[#B4B4BA] hover:text-white transition-colors cursor-pointer"
              >
                <Undo2 className="w-4 h-4" />
              </button>
            </Tooltip>
          )}
          {canRedo && (
            <Tooltip label="Rehacer cambio" side="top">
              <button
                onClick={async () => {
                  const res = await window.hodowApi.image.redo(projectId);
                  if (res.ok) {
                    setState(res.state);
                    await loadCurrentImage(res.state);
                  }
                }}
                className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center text-[#B4B4BA] hover:text-white transition-colors cursor-pointer"
              >
                <Redo2 className="w-4 h-4" />
              </button>
            </Tooltip>
          )}
          <Tooltip label="Guardar imagen" side="top">
            <button
              onClick={async () => {
                const res = await window.hodowApi.image.saveAs(
                  currentVersion.filePath,
                  `${projectId}_v${currentVersion.versionIndex}`,
                  currentVersion.prompt
                );
                if (res.saved) onToast('Imagen guardada con marca de agua HoDow IA');
              }}
              className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center text-[#B4B4BA] hover:text-white transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
            </button>
          </Tooltip>
        </div>
      )}
    </div>
  );
};
