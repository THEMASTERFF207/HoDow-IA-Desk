import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X, Pencil, Trash2, SquarePen, Settings } from 'lucide-react';
import { AppLanguage, ChatSession } from '../types';
import { getTranslations } from '../utils/i18n';
import { Tooltip } from './Tooltip';

interface SidebarProps {
  open: boolean;
  appLanguage?: AppLanguage;
  sessions: ChatSession[];
  activeSessionId: number | null;
  onSelectSession: (id: number) => void;
  onRenameSession: (session: ChatSession) => void;
  onDeleteSession: (session: ChatSession) => void;
  onNewChat: () => void;
  onOpenSettings: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  open,
  appLanguage,
  sessions,
  activeSessionId,
  onSelectSession,
  onRenameSession,
  onDeleteSession,
  onNewChat,
  onOpenSettings,
}) => {
  const t = getTranslations(appLanguage);
  const [isSearching, setIsSearching] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onOpenSearch = () => {
      setIsSearching(true);
      setTimeout(() => searchInputRef.current?.focus(), 40);
    };
    window.addEventListener('hodow:open-search', onOpenSearch);
    return () => window.removeEventListener('hodow:open-search', onOpenSearch);
  }, []);

  const filteredSessions = useMemo(() => {
    if (!searchQuery.trim()) return sessions;
    const q = searchQuery.toLowerCase();
    return sessions.filter((s) => s.title.toLowerCase().includes(q));
  }, [sessions, searchQuery]);

  return (
    <aside
      aria-hidden={!open}
      className={`h-full bg-[#171717] shrink-0 select-none overflow-hidden transition-[width,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        open ? 'w-[290px] opacity-100' : 'w-0 opacity-0 pointer-events-none'
      }`}
    >
      <div
        className={`w-[290px] h-full flex flex-col transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          open ? 'translate-x-0' : '-translate-x-5'
        }`}
      >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-4">
        <span className="text-[19px] font-bold tracking-tight text-white">HoDow IA Desk</span>
        <Tooltip label={t.searchChats} shortcut="Ctrl+K" side="bottom">
          <button
            onClick={() => {
              setIsSearching((v) => !v);
              if (isSearching) setSearchQuery('');
            }}
            className="w-9 h-9 rounded-full bg-white/[0.07] hover:bg-white/[0.12] flex items-center justify-center text-white transition-transform active:scale-95 cursor-pointer"
          >
            {isSearching ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
          </button>
        </Tooltip>
      </div>

      {/* Search bar */}
      {isSearching && (
        <div className="px-4 pb-2">
          <div className="flex items-center gap-2 px-3 py-2 rounded-2xl bg-white/[0.07] border border-white/[0.06]">
            <Search className="w-4 h-4 text-[#A0A0A6] shrink-0" />
            <input
              ref={searchInputRef}
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchChatsPlaceholder}
              className="w-full bg-transparent text-[13.5px] text-white placeholder-[#A0A0A6] outline-none"
            />
          </div>
        </div>
      )}

      <div className="px-5 py-2 text-[12px] font-semibold text-[#A0A0A6]">{t.recent}</div>

      {/* Sessions list */}
      <div className="flex-1 overflow-y-auto px-2.5 space-y-0.5">
        {filteredSessions.length === 0 ? (
          <div className="h-full flex items-center justify-center text-[13px] text-[#A0A0A6]/60 text-center px-4">
            {searchQuery.trim() ? t.noResults : t.noConversations}
          </div>
        ) : (
          filteredSessions.map((session) => {
            const selected = session.id === activeSessionId;
            return (
              <div
                key={session.id}
                onClick={() => onSelectSession(session.id)}
                className={`group flex items-center gap-2 px-3 py-2.5 rounded-[14px] cursor-pointer transition-colors ${
                  selected
                    ? 'bg-white/[0.09] text-white font-medium'
                    : 'text-white/70 hover:bg-white/[0.05] hover:text-white'
                }`}
              >
                <span className="flex-1 truncate text-[13.5px]">{session.title}</span>
                <div
                  className={`flex items-center gap-1.5 ${
                    selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                  } transition-opacity`}
                >
                  <Tooltip label={t.rename} side="top">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onRenameSession(session);
                      }}
                      className="w-6 h-6 rounded-full bg-white/[0.08] hover:bg-white/[0.16] flex items-center justify-center text-white cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                  </Tooltip>
                  <Tooltip label={t.delete} side="top">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteSession(session);
                      }}
                      className="w-6 h-6 rounded-full bg-red-500/15 hover:bg-red-500/25 flex items-center justify-center text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </Tooltip>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Bottom bar */}
      <div className="px-4 py-3.5 border-t border-white/[0.06] flex items-center justify-between">
        <button
          onClick={onNewChat}
          className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-white text-black font-semibold text-[13.5px] hover:bg-white/90 transition-transform active:scale-95 cursor-pointer"
        >
          <SquarePen className="w-4 h-4" />
          <span>{t.chatBtn}</span>
        </button>

        <Tooltip label={t.settings} shortcut="Ctrl+," side="top">
          <button
            onClick={onOpenSettings}
            className="w-10 h-10 rounded-full bg-white/[0.08] hover:bg-white/[0.14] flex items-center justify-center text-white transition-transform active:scale-95 cursor-pointer"
          >
            <Settings className="w-[18px] h-[18px]" />
          </button>
        </Tooltip>
      </div>
      </div>
    </aside>
  );
};
