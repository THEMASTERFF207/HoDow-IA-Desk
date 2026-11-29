import React, { useState } from 'react';
import { X, Pencil, Image as ImageIcon, FileText, Keyboard } from 'lucide-react';
import { AppLanguage } from '../types';
import { getTranslations } from '../utils/i18n';

export const WelcomeNameDialog: React.FC<{
  appLanguage?: AppLanguage;
  onSaveName: (name: string) => void;
}> = ({ appLanguage, onSaveName }) => {
  const t = getTranslations(appLanguage);
  const [nameInput, setNameInput] = useState('');

  return (
    <div className="fixed inset-0 z-50 bg-black flex items-center justify-center p-6 animate-modal-in">
      <div className="w-full max-w-[400px] flex flex-col items-center text-center space-y-4">
        <div className="relative flex items-center justify-center">
          <div className="absolute w-24 h-24 rounded-full bg-white/[0.14] blur-xl pointer-events-none" />
          <img
            src="./hodow_logo.png"
            alt="HoDow IA Desk"
            className="relative w-20 h-auto object-contain drop-shadow-[0_0_12px_rgba(255,255,255,0.16)]"
          />
        </div>
        <h1 className="text-[24px] font-bold text-white">{t.welcomeTitle}</h1>
        <p className="text-[14px] text-[#A0A0A6] leading-relaxed">
          {t.welcomeDesc}
        </p>
        <input
          type="text"
          autoFocus
          value={nameInput}
          onChange={(e) => setNameInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && nameInput.trim()) {
              onSaveName(nameInput.trim());
            }
          }}
          placeholder={t.yourNamePlaceholder}
          className="w-full px-4 py-3.5 rounded-[18px] bg-[#141418] border border-[#2A2A2E] focus:border-white/45 text-[15px] text-white placeholder-[#A0A0A6]/60 outline-none"
        />
        <button
          disabled={!nameInput.trim()}
          onClick={() => nameInput.trim() && onSaveName(nameInput.trim())}
          className={`w-full h-[50px] rounded-full font-bold text-[15px] transition-colors cursor-pointer ${
            nameInput.trim()
              ? 'bg-white text-black hover:bg-white/90'
              : 'bg-[#26262A] text-[#A0A0A6] cursor-not-allowed'
          }`}
        >
          {t.continueBtn}
        </button>
      </div>
    </div>
  );
};

export const RenameChatDialog: React.FC<{
  initialTitle: string;
  appLanguage?: AppLanguage;
  onSave: (title: string) => void;
  onDismiss: () => void;
}> = ({ initialTitle, appLanguage, onSave, onDismiss }) => {
  const t = getTranslations(appLanguage);
  const [titleInput, setTitleInput] = useState(initialTitle);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
      onClick={onDismiss}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[390px] rounded-[26px] bg-[#17171A] border border-white/10 p-6 space-y-4 animate-modal-in"
      >
        <div className="flex items-center gap-2.5 text-white font-bold text-[18px]">
          <Pencil className="w-[18px] h-[18px]" />
          <span>{t.renameChatTitle}</span>
        </div>
        <input
          type="text"
          autoFocus
          value={titleInput}
          onChange={(e) => setTitleInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && titleInput.trim()) onSave(titleInput.trim());
          }}
          className="w-full px-3.5 py-2.5 rounded-2xl bg-[#0E0E10] border border-[#2A2A2E] focus:border-white/35 text-[14px] text-white outline-none"
        />
        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            onClick={onDismiss}
            className="px-4 py-2 rounded-full text-[13.5px] text-[#A0A0A6] hover:text-white cursor-pointer"
          >
            {t.cancel}
          </button>
          <button
            disabled={!titleInput.trim()}
            onClick={() => titleInput.trim() && onSave(titleInput.trim())}
            className="px-5 py-2 rounded-full bg-white text-black font-semibold text-[13.5px] hover:bg-white/90 cursor-pointer"
          >
            {t.save}
          </button>
        </div>
      </div>
    </div>
  );
};

export const AttachedImageViewerModal: React.FC<{
  dataUrl: string;
  onClose: () => void;
}> = ({ dataUrl, onClose }) => {
  const [zoom, setZoom] = useState(1);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-6 animate-modal-in"
      onClick={onClose}
    >
      <button
        onClick={onClose}
        className="absolute top-5 left-5 w-10 h-10 rounded-full bg-[#212121] hover:bg-[#2E2E2E] flex items-center justify-center text-white cursor-pointer"
      >
        <X className="w-5 h-5" />
      </button>
      <img
        src={dataUrl}
        alt="Vista ampliada"
        onClick={(e) => {
          e.stopPropagation();
          setZoom((z) => (z > 1 ? 1 : 1.8));
        }}
        style={{ transform: `scale(${zoom})` }}
        className="max-w-full max-h-full rounded-[22px] object-contain transition-transform duration-200 cursor-zoom-in"
      />
    </div>
  );
};

export const PlusActionMenu: React.FC<{
  open: boolean;
  appLanguage?: AppLanguage;
  onClose: () => void;
  onPickImage: () => void;
  onPickDocument: () => void;
}> = ({ open, appLanguage, onClose, onPickImage, onPickDocument }) => {
  if (!open) return null;
  const t = getTranslations(appLanguage);

  return (
    <>
      <div className="fixed inset-0 z-30" onClick={onClose} />
      <div className="absolute bottom-20 left-0 w-[310px] rounded-[24px] bg-[#1C1C1F] border border-white/10 shadow-2xl p-2 z-40 animate-modal-in">
        <button
          onClick={() => {
            onClose();
            onPickImage();
          }}
          className="w-full flex items-center gap-3 p-2.5 rounded-[18px] hover:bg-white/[0.06] text-left transition-colors cursor-pointer"
        >
          <div className="w-10 h-10 rounded-full bg-white/[0.08] flex items-center justify-center text-white shrink-0">
            <ImageIcon className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[14.5px] font-medium text-white">{t.photosAndGallery}</div>
            <div className="text-[12px] text-[#A0A0A6]">
              {t.photosDesc}
            </div>
          </div>
        </button>

        <button
          onClick={() => {
            onClose();
            onPickDocument();
          }}
          className="w-full flex items-center gap-3 p-2.5 rounded-[18px] hover:bg-white/[0.06] text-left transition-colors cursor-pointer"
        >
          <div className="w-10 h-10 rounded-full bg-white/[0.08] flex items-center justify-center text-white shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <span className="text-[14.5px] font-medium text-white">{t.documents}</span>
              <span className="px-2 py-0.5 rounded-full bg-[#2A2A30] border border-white/15 text-[10px] font-bold text-[#38BDF8]">
                Beta
              </span>
            </div>
            <div className="text-[12px] text-[#A0A0A6]">{t.documentsDesc}</div>
          </div>
        </button>
      </div>
    </>
  );
};

export const ShortcutsModal: React.FC<{
  appLanguage?: AppLanguage;
  onClose: () => void;
}> = ({ appLanguage, onClose }) => {
  const t = getTranslations(appLanguage);

  const items: [string, string[]][] = [
    [t.shortcutNewChat, ['Ctrl', 'N']],
    [t.shortcutToggleSidebar, ['Ctrl', 'B']],
    [t.shortcutSearchChats, ['Ctrl', 'K']],
    [t.shortcutFocusInput, ['Ctrl', 'L']],
    [t.shortcutToggleMic, ['Ctrl', 'Shift', 'M']],
    [t.shortcutSend, ['Enter']],
    [t.shortcutNewLine, ['Shift', 'Enter']],
    [t.shortcutSettings, ['Ctrl', ',']],
    [t.shortcutHelp, ['Ctrl', '/']],
    [t.shortcutCloseModal, ['Esc']],
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-modal-in"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[440px] rounded-[26px] bg-[#161618] border border-white/[0.1] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
          <div className="flex items-center gap-2.5 text-white font-semibold text-[16px]">
            <Keyboard className="w-4 h-4 text-[#38BDF8]" />
            <span>{t.shortcutsTitle}</span>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/[0.07] hover:bg-white/[0.14] flex items-center justify-center text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 divide-y divide-white/[0.05] max-h-[70vh] overflow-y-auto">
          {items.map(([label, keys]) => (
            <div key={label} className="flex items-center justify-between px-2.5 py-2.5">
              <span className="text-[13.5px] text-white/90">{label}</span>
              <div className="flex items-center gap-1">
                {keys.map((k) => (
                  <kbd
                    key={k}
                    className="px-2 py-0.5 rounded-[7px] bg-[#232328] border border-white/[0.1] text-[11px] font-mono font-medium text-[#E4E4E7]"
                  >
                    {k}
                  </kbd>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
