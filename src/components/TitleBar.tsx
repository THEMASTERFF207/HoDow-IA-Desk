import React, { useEffect, useState } from 'react';
import {
  Minus,
  Square,
  Copy,
  X,
  PanelLeft,
  SquarePen,
  MoreVertical,
  Settings,
  MessageSquare,
  Keyboard,
  LogOut,
  RefreshCcw,
  Download,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

import { AppLanguage, AppUpdateStatus } from '../types';
import { getTranslations } from '../utils/i18n';
import { Tooltip } from './Tooltip';

interface TitleBarProps {
  sidebarOpen: boolean;
  appLanguage?: AppLanguage;
  onToggleSidebar: () => void;
  onNewChat: () => void;
  onOpenSettings: () => void;
  onOpenShortcuts: () => void;
  onSignOut: () => void;
}

export const TitleBar: React.FC<TitleBarProps> = ({
  sidebarOpen,
  appLanguage,
  onToggleSidebar,
  onNewChat,
  onOpenSettings,
  onOpenShortcuts,
  onSignOut,
}) => {
  const t = getTranslations(appLanguage);
  const isEs = appLanguage !== 'en';
  const [isMaximized, setIsMaximized] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [updateOpen, setUpdateOpen] = useState(false);
  const [appVersion, setAppVersion] = useState('1.0.0');
  const [updateStatus, setUpdateStatus] = useState<AppUpdateStatus>({ state: 'idle' });

  useEffect(() => {
    window.hodowApi.window.isMaximized().then(setIsMaximized);
    window.hodowApi.app.getVersion().then(setAppVersion).catch(() => {});
    const offMax = window.hodowApi.window.onMaximizedChanged(setIsMaximized);
    const offUpd = window.hodowApi.app.onUpdateStatus((status) => {
      setUpdateStatus(status);
      if (status.state === 'available' || status.state === 'downloaded') {
        setUpdateOpen(true);
      }
    });
    return () => {
      offMax();
      offUpd();
    };
  }, []);

  const handleCheckUpdates = async () => {
    setUpdateStatus({ state: 'checking' });
    const res = await window.hodowApi.app.checkUpdate();
    if (!res.ok) {
      setUpdateStatus({
        state: 'error',
        message: res.error || (isEs ? 'No se pudo verificar.' : 'Check failed.'),
      });
      return;
    }
    if (res.devMode) {
      setUpdateStatus({
        state: 'not-available',
        version: res.currentVersion || appVersion,
      });
    }
  };

  return (
    <header className="titlebar-drag h-11 w-full bg-[#171717] flex items-center justify-between px-3 select-none z-40 shrink-0">
      {/* Left: Sidebar toggle + Brand */}
      <div className="titlebar-no-drag flex items-center gap-2">
        <Tooltip label={sidebarOpen ? t.hideSidebar : t.showSidebar} shortcut="Ctrl+B" side="bottom">
          <button
            onClick={onToggleSidebar}
            className="w-8 h-8 rounded-full bg-[#212121] hover:bg-[#2E2E2E] border border-white/[0.08] flex items-center justify-center text-white transition-transform active:scale-95 cursor-pointer"
          >
            <PanelLeft className="w-4 h-4" />
          </button>
        </Tooltip>

        <div className="flex items-center gap-2 pl-1">
          <img
            src="./hodow_logo.png"
            alt="HoDow IA Desk"
            className="w-6 h-5 object-contain drop-shadow-[0_0_6px_rgba(255,255,255,0.22)]"
          />
          <span className="text-[13.5px] font-semibold tracking-tight text-white">
            HoDow IA Desk
          </span>
        </div>
      </div>

      {/* Right: Update pill + Quick pill (New chat + Options) + Windows Controls */}
      <div className="titlebar-no-drag flex items-center gap-2.5">
        {/* Auto-Update Button & Popover */}
        <div className="relative">
          <Tooltip
            label={
              updateStatus.state === 'available'
                ? isEs
                  ? `Nueva versión v${updateStatus.version}`
                  : `New version v${updateStatus.version}`
                : updateStatus.state === 'downloaded'
                ? isEs
                  ? 'Actualización lista para instalar'
                  : 'Update ready to install'
                : isEs
                ? 'Actualizaciones'
                : 'Updates'
            }
            side="bottom"
            disabled={updateOpen}
          >
            <button
              type="button"
              onClick={() => {
                const next = !updateOpen;
                setUpdateOpen(next);
                if (next && updateStatus.state === 'idle') {
                  void handleCheckUpdates();
                }
              }}
              className={`h-8 px-2.5 rounded-full border flex items-center gap-1.5 text-[12px] font-medium transition-all cursor-pointer ${
                updateStatus.state === 'available' || updateStatus.state === 'downloaded'
                  ? 'bg-[#2563EB]/20 border-[#3B82F6]/50 text-[#93C5FD] hover:bg-[#2563EB]/30'
                  : 'bg-[#212121] border-white/[0.08] text-[#C5C7CE] hover:bg-[#2A2A2D] hover:text-white'
              }`}
            >
              {updateStatus.state === 'checking' || updateStatus.state === 'downloading' ? (
                <RefreshCcw className="w-3.5 h-3.5 animate-spin text-[#60A5FA]" />
              ) : updateStatus.state === 'available' || updateStatus.state === 'downloaded' ? (
                <Download className="w-3.5 h-3.5 text-[#60A5FA]" />
              ) : (
                <RefreshCcw className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">
                {updateStatus.state === 'available'
                  ? `v${updateStatus.version}`
                  : updateStatus.state === 'downloading'
                  ? `${updateStatus.percent}%`
                  : updateStatus.state === 'downloaded'
                  ? isEs
                    ? 'Reiniciar'
                    : 'Restart'
                  : `v${appVersion}`}
              </span>
              {(updateStatus.state === 'available' || updateStatus.state === 'downloaded') && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#3B82F6] animate-pulse" />
              )}
            </button>
          </Tooltip>

          {updateOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setUpdateOpen(false)} />
              <div className="absolute right-0 top-10 w-72 rounded-[20px] bg-[#1C1C1F] border border-white/[0.11] shadow-2xl p-3.5 z-50 animate-modal-in">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[13px] font-semibold text-white">
                    {isEs ? 'Actualizaciones de HoDow IA' : 'HoDow IA Updates'}
                  </span>
                  <span className="text-[11px] font-mono text-[#8E929B]">v{appVersion}</span>
                </div>

                {updateStatus.state === 'checking' && (
                  <p className="text-[12.5px] text-[#A0A0A6] flex items-center gap-2 py-2">
                    <RefreshCcw className="w-3.5 h-3.5 animate-spin text-[#60A5FA]" />
                    {isEs ? 'Buscando nuevas versiones…' : 'Checking for updates…'}
                  </p>
                )}

                {updateStatus.state === 'not-available' && (
                  <div className="text-[12.5px] text-[#A0A0A6] flex items-center gap-2 py-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>
                      {isEs
                        ? 'Tienes la última versión instalada.'
                        : 'You are on the latest version.'}
                    </span>
                  </div>
                )}

                {updateStatus.state === 'available' && (
                  <div className="space-y-2.5 py-1">
                    <p className="text-[12.5px] text-[#D4D6DC]">
                      {isEs
                        ? `Nueva versión v${updateStatus.version} disponible.`
                        : `New version v${updateStatus.version} available.`}
                    </p>
                    <button
                      type="button"
                      onClick={() => void window.hodowApi.app.downloadUpdate()}
                      className="w-full h-9 rounded-full bg-[#3574F0] hover:bg-[#4180FA] text-white text-[12.5px] font-medium flex items-center justify-center gap-2 cursor-pointer transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {isEs ? 'Descargar actualización' : 'Download update'}
                    </button>
                  </div>
                )}

                {updateStatus.state === 'downloading' && (
                  <div className="space-y-2 py-2">
                    <div className="flex justify-between text-[12px] text-[#A0A0A6]">
                      <span>{isEs ? 'Descargando…' : 'Downloading…'}</span>
                      <span>{updateStatus.percent}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-[#3574F0] transition-all"
                        style={{ width: `${updateStatus.percent}%` }}
                      />
                    </div>
                  </div>
                )}

                {updateStatus.state === 'downloaded' && (
                  <div className="space-y-2.5 py-1">
                    <p className="text-[12.5px] text-emerald-300">
                      {isEs
                        ? `v${updateStatus.version} lista para instalar.`
                        : `v${updateStatus.version} ready to install.`}
                    </p>
                    <button
                      type="button"
                      onClick={() => void window.hodowApi.app.installUpdate()}
                      className="w-full h-9 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-[12.5px] font-medium flex items-center justify-center gap-2 cursor-pointer transition-colors"
                    >
                      <RefreshCcw className="w-3.5 h-3.5" />
                      {isEs ? 'Reiniciar e instalar' : 'Restart and install'}
                    </button>
                  </div>
                )}

                {updateStatus.state === 'error' && (
                  <div className="text-[12px] text-amber-300 flex items-start gap-2 py-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span className="break-words">{updateStatus.message}</span>
                  </div>
                )}

                {(updateStatus.state === 'idle' ||
                  updateStatus.state === 'not-available' ||
                  updateStatus.state === 'error') && (
                  <button
                    type="button"
                    onClick={() => void handleCheckUpdates()}
                    className="mt-2 w-full h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.11] text-white text-[12px] font-medium transition-colors cursor-pointer"
                  >
                    {isEs ? 'Buscar actualizaciones' : 'Check for updates'}
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        <div className="relative flex items-center h-8 rounded-full bg-[#212121] border border-white/[0.08] px-1 gap-0.5">
          <Tooltip label={t.newChat} shortcut="Ctrl+N" side="bottom">
            <button
              onClick={onNewChat}
              className="w-7 h-7 rounded-full hover:bg-white/10 flex items-center justify-center text-white transition-transform active:scale-90 cursor-pointer"
            >
              <SquarePen className="w-3.5 h-3.5" />
            </button>
          </Tooltip>
          <Tooltip label={t.options} side="bottom" disabled={menuOpen}>
            <button
              onClick={() => setMenuOpen((v) => !v)}
              className="w-7 h-7 rounded-full hover:bg-white/10 flex items-center justify-center text-white transition-transform active:scale-90 cursor-pointer"
            >
              <MoreVertical className="w-3.5 h-3.5" />
            </button>
          </Tooltip>

          {menuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setMenuOpen(false)}
              />
              <div className="absolute right-0 top-10 w-60 rounded-[20px] bg-[#1C1C1F] border border-white/[0.11] shadow-2xl p-1.5 z-50 animate-modal-in">
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onNewChat();
                  }}
                  className="w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-2xl text-[13.5px] font-medium text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <SquarePen className="w-4 h-4" />
                    <span>{t.newChat}</span>
                  </span>
                  <kbd className="text-[10.5px] font-mono text-[#A0A0A6]">Ctrl+N</kbd>
                </button>
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onToggleSidebar();
                  }}
                  className="w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-2xl text-[13.5px] font-medium text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <MessageSquare className="w-4 h-4" />
                    <span>{t.conversations}</span>
                  </span>
                  <kbd className="text-[10.5px] font-mono text-[#A0A0A6]">Ctrl+B</kbd>
                </button>
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenShortcuts();
                  }}
                  className="w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-2xl text-[13.5px] font-medium text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Keyboard className="w-4 h-4" />
                    <span>{t.shortcutsTitle}</span>
                  </span>
                  <kbd className="text-[10.5px] font-mono text-[#A0A0A6]">Ctrl+/</kbd>
                </button>
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenSettings();
                  }}
                  className="w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-2xl text-[13.5px] font-medium text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Settings className="w-4 h-4" />
                    <span>{t.settings}</span>
                  </span>
                  <kbd className="text-[10.5px] font-mono text-[#A0A0A6]">Ctrl+,</kbd>
                </button>
                <div className="my-1 border-t border-white/[0.08]" />
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onSignOut();
                  }}
                  className="w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-2xl text-[13.5px] font-medium text-[#FEB2B2] hover:bg-[#FEB2B2]/10 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <LogOut className="w-4 h-4" />
                    <span>{t.signOut}</span>
                  </span>
                </button>
              </div>
            </>
          )}
        </div>

        {/* Native Windows caption buttons */}
        <div className="flex items-center">
          <Tooltip label={t.minimize} side="bottom">
            <button
              onClick={() => window.hodowApi.window.minimize()}
              className="w-9 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-[#A0A0A6] hover:text-white transition-colors cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
          </Tooltip>
          <Tooltip label={isMaximized ? t.restore : t.maximize} side="bottom">
            <button
              onClick={() => window.hodowApi.window.toggleMaximize()}
              className="w-9 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-[#A0A0A6] hover:text-white transition-colors cursor-pointer"
            >
              {isMaximized ? <Copy className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5" />}
            </button>
          </Tooltip>
          <Tooltip label={t.close} side="bottom">
            <button
              onClick={() => window.hodowApi.window.close()}
              className="w-9 h-8 rounded-lg hover:bg-red-500/80 flex items-center justify-center text-[#A0A0A6] hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </Tooltip>
        </div>
      </div>
    </header>
  );
};
