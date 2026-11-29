import React, { useEffect, useState } from 'react';
import { X, Undo2, Redo2, Download, ArrowUp, RotateCw, ZoomIn, ZoomOut } from 'lucide-react';
import { ImageAdjustments, ImageProjectState } from '../types';
import { Tooltip } from './Tooltip';

interface ImageStudioModalProps {
  projectId: string;
  onClose: () => void;
  onUpdated: () => void;
  onToast: (msg: string) => void;
}

const DEFAULT_ADJ: ImageAdjustments = {
  brightness: 0,
  contrast: 1,
  saturation: 1,
  warmth: 0,
  rotationDegrees: 0,
};

export const ImageStudioModal: React.FC<ImageStudioModalProps> = ({
  projectId,
  onClose,
  onUpdated,
  onToast,
}) => {
  const [state, setState] = useState<ImageProjectState | null>(null);
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<0 | 1 | 2>(0);
  const [editPrompt, setEditPrompt] = useState('');
  const [adjustments, setAdjustments] = useState<ImageAdjustments>(DEFAULT_ADJ);
  const [zoom, setZoom] = useState(1);
  const [processing, setProcessing] = useState(false);

  const refreshState = async (proj?: ImageProjectState) => {
    const s = proj ?? (await window.hodowApi.image.getState(projectId));
    setState(s);
    const ver = s.versions[s.currentIndex];
    if (ver?.filePath) {
      const url = await window.hodowApi.image.readDataUrl(ver.filePath);
      setDataUrl(url);
    }
  };

  useEffect(() => {
    refreshState();
  }, [projectId]);

  const currentVersion = state?.versions[state.currentIndex];
  const canUndo = (state?.currentIndex ?? 0) > 0 && !processing;
  const canRedo = state ? state.currentIndex < state.versions.length - 1 && !processing : false;
  const isIdentity =
    adjustments.brightness === 0 &&
    adjustments.contrast === 1 &&
    adjustments.saturation === 1 &&
    adjustments.rotationDegrees % 360 === 0;

  const handleAiEdit = async () => {
    const instr = editPrompt.trim();
    if (!instr || processing) return;
    setEditPrompt('');
    setProcessing(true);
    const res = await window.hodowApi.image.edit(projectId, instr);
    setProcessing(false);
    await refreshState(res.state);
    onUpdated();
    if (!res.ok && res.error) onToast(res.error);
  };

  const handleApplyAdjustments = async () => {
    if (isIdentity || processing) return;
    setProcessing(true);
    const res = await window.hodowApi.image.adjust(projectId, adjustments);
    setProcessing(false);
    if (res.ok) {
      setAdjustments(DEFAULT_ADJ);
      await refreshState(res.state);
      onUpdated();
      onToast('Ajustes guardados como nueva versión');
    }
  };

  const cssFilter = `brightness(${1 + adjustments.brightness}) contrast(${adjustments.contrast}) saturate(${adjustments.saturation})`;

  return (
    <div className="fixed inset-0 z-50 bg-black/95 flex flex-col animate-modal-in">
      {/* Top toolbar */}
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/[0.06]">
        <button
          onClick={onClose}
          className="w-10 h-10 rounded-full bg-[#212121] border border-white/10 hover:bg-[#2E2E2E] flex items-center justify-center text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[#212121] border border-white/10">
          <Tooltip label="Alejar" side="bottom">
            <button
              onClick={() => setZoom((z) => Math.max(1, +(z - 0.35).toFixed(2)))}
              className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center text-white cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
          </Tooltip>
          <span className="text-[12px] text-white/75 px-1 min-w-[42px] text-center">
            {Math.round(zoom * 100)}%
          </span>
          <Tooltip label="Acercar" side="bottom">
            <button
              onClick={() => setZoom((z) => Math.min(4, +(z + 0.35).toFixed(2)))}
              className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center text-white cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </Tooltip>

          {canUndo && (
            <Tooltip label="Revertir" side="bottom">
              <button
                onClick={async () => {
                  const res = await window.hodowApi.image.undo(projectId);
                  await refreshState(res.state);
                  onUpdated();
                }}
                className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center text-white cursor-pointer"
              >
                <Undo2 className="w-4 h-4" />
              </button>
            </Tooltip>
          )}
          {canRedo && (
            <Tooltip label="Rehacer" side="bottom">
              <button
                onClick={async () => {
                  const res = await window.hodowApi.image.redo(projectId);
                  await refreshState(res.state);
                  onUpdated();
                }}
                className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center text-white cursor-pointer"
              >
                <Redo2 className="w-4 h-4" />
              </button>
            </Tooltip>
          )}
          {currentVersion && (
            <Tooltip label="Guardar imagen" side="bottom">
              <button
                onClick={async () => {
                  const res = await window.hodowApi.image.saveAs(
                    currentVersion.filePath,
                    `${projectId}_v${currentVersion.versionIndex}`,
                    currentVersion.prompt
                  );
                  if (res.saved) onToast('Imagen guardada con marca de agua HoDow IA');
                }}
                className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center text-white cursor-pointer"
              >
                <Download className="w-4 h-4" />
              </button>
            </Tooltip>
          )}
        </div>
      </div>

      {/* Canvas */}
      <div className="flex-1 flex items-center justify-center p-6 overflow-hidden relative">
        {dataUrl && (
          <div
            className="relative max-w-full max-h-full rounded-[24px] overflow-hidden border border-white/10 transition-transform duration-200"
            style={{
              transform: `scale(${zoom}) rotate(${adjustments.rotationDegrees}deg)`,
            }}
          >
            <img
              src={dataUrl}
              alt={currentVersion?.prompt || 'Imagen'}
              className="max-h-[54vh] w-auto object-contain select-none"
              style={{ filter: cssFilter }}
              onDoubleClick={() => setZoom((z) => (z > 1 ? 1 : 2.2))}
            />
            <div className="absolute bottom-3 right-3 px-3 py-1 rounded-full backdrop-blur-md bg-white/15 border border-white/25 shadow-lg">
              <span className="text-[11px] font-bold tracking-wide text-white">HoDow IA</span>
            </div>
          </div>
        )}

        {processing && (
          <div className="absolute inset-0 bg-black/55 flex items-center justify-center">
            <div className="px-5 py-3 rounded-full bg-[#18181A] border border-white/15 text-[14px] font-medium text-white">
              Aplicando edición...
            </div>
          </div>
        )}
      </div>

      {/* Bottom Studio Panel */}
      <div className="w-full max-w-2xl mx-auto px-4 pb-5">
        <div className="rounded-[26px] bg-[#18181A] border border-white/10 p-4 space-y-3">
          {/* Tabs */}
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 0 as const, label: 'Editar con IA' },
              { id: 1 as const, label: 'Ajustes' },
              { id: 2 as const, label: `Historial (${state?.versions.length ?? 0})` },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`py-2 rounded-full text-[13px] font-semibold transition-colors cursor-pointer ${
                  activeTab === t.id
                    ? 'bg-white text-black'
                    : 'bg-[#26262A] text-white/75 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {activeTab === 0 && (
            <div className="flex items-center gap-2 rounded-3xl bg-[#242428] px-4 py-2">
              <input
                type="text"
                value={editPrompt}
                onChange={(e) => setEditPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAiEdit();
                }}
                placeholder="Ej: Cambia el fondo a atardecer..."
                className="flex-1 bg-transparent text-[14.5px] text-white placeholder-[#A0A0A6] outline-none"
              />
              <button
                disabled={!editPrompt.trim() || processing}
                onClick={handleAiEdit}
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  editPrompt.trim() && !processing
                    ? 'bg-white text-black hover:bg-white/90'
                    : 'bg-white/15 text-white/40 cursor-not-allowed'
                }`}
              >
                <ArrowUp className="w-4 h-4" />
              </button>
            </div>
          )}

          {activeTab === 1 && (
            <div className="space-y-2.5">
              {[
                {
                  label: 'Brillo',
                  value: adjustments.brightness,
                  min: -0.35,
                  max: 0.35,
                  step: 0.01,
                  onChange: (v: number) => setAdjustments((a) => ({ ...a, brightness: v })),
                },
                {
                  label: 'Contraste',
                  value: adjustments.contrast,
                  min: 0.65,
                  max: 1.45,
                  step: 0.01,
                  onChange: (v: number) => setAdjustments((a) => ({ ...a, contrast: v })),
                },
                {
                  label: 'Saturación',
                  value: adjustments.saturation,
                  min: 0,
                  max: 1.8,
                  step: 0.02,
                  onChange: (v: number) => setAdjustments((a) => ({ ...a, saturation: v })),
                },
              ].map((s) => (
                <div key={s.label} className="flex items-center gap-3">
                  <span className="w-20 text-[12.5px] text-white/80">{s.label}</span>
                  <input
                    type="range"
                    min={s.min}
                    max={s.max}
                    step={s.step}
                    value={s.value}
                    onChange={(e) => s.onChange(parseFloat(e.target.value))}
                    className="flex-1 accent-[#38BDF8] cursor-pointer"
                  />
                </div>
              ))}

              <div className="flex items-center justify-between pt-1">
                <button
                  onClick={() =>
                    setAdjustments((a) => ({
                      ...a,
                      rotationDegrees: (a.rotationDegrees + 90) % 360,
                    }))
                  }
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#28282C] hover:bg-[#323238] text-[13px] font-medium text-white cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Rotar 90°</span>
                </button>

                <button
                  disabled={isIdentity || processing}
                  onClick={handleApplyAdjustments}
                  className={`px-5 py-2 rounded-full text-[13px] font-semibold cursor-pointer ${
                    !isIdentity && !processing
                      ? 'bg-white text-black hover:bg-white/90'
                      : 'bg-white/15 text-white/40 cursor-not-allowed'
                  }`}
                >
                  Aplicar
                </button>
              </div>
            </div>
          )}

          {activeTab === 2 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {state?.versions.map((v, idx) => {
                const isCurrent = idx === state.currentIndex;
                return (
                  <button
                    key={v.versionIndex}
                    onClick={async () => {
                      const res = await window.hodowApi.image.revert(projectId, idx);
                      await refreshState(res.state);
                      onUpdated();
                    }}
                    className={`shrink-0 text-left px-3.5 py-2.5 rounded-2xl transition-colors cursor-pointer ${
                      isCurrent ? 'bg-white text-black' : 'bg-[#26262A] text-white hover:bg-[#303036]'
                    }`}
                  >
                    <div className="text-[13px] font-bold">v{idx + 1}</div>
                    <div
                      className={`text-[11px] max-w-[140px] truncate ${
                        isCurrent ? 'text-black/70' : 'text-[#A0A0A6]'
                      }`}
                    >
                      {v.editInstruction || 'Inicial'}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
