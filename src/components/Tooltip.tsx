import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export type TooltipSide = 'top' | 'bottom' | 'left' | 'right';

interface TooltipProps {
  label: string;
  shortcut?: string;
  side?: TooltipSide;
  delayMs?: number;
  disabled?: boolean;
  children: React.ReactElement;
}

export const Tooltip: React.FC<TooltipProps> = ({
  label,
  shortcut,
  side = 'bottom',
  delayMs = 180,
  disabled = false,
  children,
}) => {
  const [visible, setVisible] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLSpanElement>(null);
  const timerRef = useRef<number | null>(null);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => () => clearTimer(), []);

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const gap = 8;

    let top = rect.bottom + gap;
    let left = rect.left + rect.width / 2;

    if (side === 'top') {
      top = rect.top - gap;
    } else if (side === 'left') {
      top = rect.top + rect.height / 2;
      left = rect.left - gap;
    } else if (side === 'right') {
      top = rect.top + rect.height / 2;
      left = rect.right + gap;
    }

    // Clamp horizontally for top/bottom tooltips so they never clip at window edges
    if (side === 'top' || side === 'bottom') {
      const margin = 76;
      left = Math.max(margin, Math.min(window.innerWidth - margin, left));
    }

    setCoords({ top, left });
  };

  const handleEnter = () => {
    if (disabled || !label) return;
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      updatePosition();
      setVisible(true);
    }, delayMs);
  };

  const handleLeave = () => {
    clearTimer();
    setVisible(false);
  };

  const transformClass =
    side === 'top'
      ? '-translate-x-1/2 -translate-y-full'
      : side === 'left'
      ? '-translate-x-full -translate-y-1/2'
      : side === 'right'
      ? '-translate-y-1/2'
      : '-translate-x-1/2';

  return (
    <>
      <span
        ref={triggerRef}
        onMouseEnter={handleEnter}
        onMouseLeave={handleLeave}
        onMouseDown={handleLeave}
        className="inline-flex items-center justify-center"
      >
        {children}
      </span>

      {visible &&
        createPortal(
          <div
            role="tooltip"
            style={{ top: coords.top, left: coords.left }}
            className={`pointer-events-none fixed z-[100] ${transformClass} flex items-center gap-2 px-2.5 py-1.5 rounded-[10px] bg-[#18181B]/95 backdrop-blur-md border border-white/[0.11] shadow-[0_8px_24px_rgba(0,0,0,0.55)] whitespace-nowrap animate-modal-in`}
          >
            <span className="text-[11.5px] font-medium tracking-tight text-[#F4F4F5]">
              {label}
            </span>
            {shortcut && (
              <kbd className="px-1.5 py-0.5 rounded-[6px] bg-white/[0.08] border border-white/[0.08] text-[10px] font-mono font-medium text-[#A1A1AA]">
                {shortcut}
              </kbd>
            )}
          </div>,
          document.body
        )}
    </>
  );
};
