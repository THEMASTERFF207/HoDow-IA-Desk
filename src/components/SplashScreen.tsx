import React, { useEffect, useState } from 'react';
import { Minus, Square, Copy, X } from 'lucide-react';

interface SplashScreenProps {
  exiting: boolean;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ exiting }) => {
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    window.hodowApi?.window?.isMaximized().then(setIsMaximized).catch(() => {});
    const off = window.hodowApi?.window?.onMaximizedChanged?.(setIsMaximized);
    return () => {
      off?.();
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[100] bg-[#121212] flex flex-col select-none transition-all duration-[550ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        exiting ? 'opacity-0 scale-[1.03] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Top draggable bar with minimalist Windows controls */}
      <div className="titlebar-drag h-11 w-full flex items-center justify-end px-3 shrink-0">
        <div className="titlebar-no-drag flex items-center gap-0.5 text-[#8E8E93]">
          <button
            type="button"
            tabIndex={-1}
            onClick={() => window.hodowApi?.window?.minimize()}
            className="w-8 h-8 rounded-md hover:bg-white/[0.07] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={async () => {
              const next = await window.hodowApi?.window?.toggleMaximize();
              if (typeof next === 'boolean') setIsMaximized(next);
            }}
            className="w-8 h-8 rounded-md hover:bg-white/[0.07] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            {isMaximized ? (
              <Copy className="w-3 h-3" />
            ) : (
              <Square className="w-3 h-3" />
            )}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={() => window.hodowApi?.window?.close()}
            className="w-8 h-8 rounded-md hover:bg-red-500/80 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Centered HD+i matte charcoal logo with soft ambient halo */}
      <div className="flex-1 flex items-center justify-center pb-10">
        <div className="relative flex items-center justify-center animate-splash-logo">
          <div className="absolute w-44 h-44 rounded-full bg-white/[0.15] blur-2xl pointer-events-none" />
          <img
            src="./hodow_logo.png"
            alt="HoDow IA Desk"
            draggable={false}
            className="relative w-28 h-auto object-contain drop-shadow-[0_0_18px_rgba(255,255,255,0.16)]"
          />
        </div>
      </div>
    </div>
  );
};
