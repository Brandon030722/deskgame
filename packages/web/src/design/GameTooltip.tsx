import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';

export type TooltipTheme =
  | 'walnut'
  | 'splendor'
  | 'lifeboat'
  | 'avalon'
  | 'uno'
  | 'catan'
  | 'fengsheng';

export interface TipAttrs {
  'data-tip-title': string;
  'data-tip-desc': string;
  'data-tip-badge'?: string;
  'data-tip-theme'?: TooltipTheme;
  'aria-label': string;
}

/**
 * Helper to attach zero-wrapper custom tabletop tooltips onto any button, box, card, or token.
 */
export function tip(
  title: string,
  desc: string,
  badge?: string,
  theme?: TooltipTheme,
): TipAttrs {
  return {
    'data-tip-title': title,
    'data-tip-desc': desc,
    ...(badge ? { 'data-tip-badge': badge } : {}),
    ...(theme ? { 'data-tip-theme': theme } : {}),
    'aria-label': title,
  };
}

interface ActiveTip {
  el: HTMLElement;
  title: string;
  desc: string;
  badge?: string;
  theme: TooltipTheme;
  rect: DOMRect;
}

export function GameTooltipLayer() {
  const [active, setActive] = useState<ActiveTip | null>(null);
  const [coords, setCoords] = useState<{ left: number; top: number; placeBelow: boolean; arrowOffset: number }>({
    left: 0,
    top: 0,
    placeBelow: false,
    arrowOffset: 0,
  });

  const openTimerRef = useRef<number | null>(null);
  const activeElRef = useRef<HTMLElement | null>(null);
  const tipBoxRef = useRef<HTMLDivElement | null>(null);

  const clearTimers = () => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
  };

  useEffect(() => {
    const readTipData = (el: HTMLElement): ActiveTip | null => {
      const title = el.getAttribute('data-tip-title');
      if (!title) return null;
      return {
        el,
        title,
        desc: el.getAttribute('data-tip-desc') ?? '',
        badge: el.getAttribute('data-tip-badge') ?? undefined,
        theme: (el.getAttribute('data-tip-theme') as TooltipTheme | null) ?? 'walnut',
        rect: el.getBoundingClientRect(),
      };
    };

    const showTarget = (el: HTMLElement, immediate: boolean) => {
      clearTimers();
      const apply = () => {
        if (!el.isConnected) return;
        const parsed = readTipData(el);
        if (!parsed) return;
        activeElRef.current = el;
        setActive(parsed);
      };
      if (immediate) {
        apply();
      } else {
        openTimerRef.current = window.setTimeout(apply, 75);
      }
    };

    const hideAll = () => {
      clearTimers();
      activeElRef.current = null;
      setActive(null);
    };

    const handlePointerOver = (e: PointerEvent) => {
      const target = (e.target as HTMLElement | null)?.closest?.('[data-tip-title]') as HTMLElement | null;
      if (!target) {
        hideAll();
        return;
      }
      if (target === activeElRef.current) return;
      showTarget(target, activeElRef.current !== null);
    };

    const handlePointerOut = (e: PointerEvent) => {
      const related = (e.relatedTarget as HTMLElement | null)?.closest?.('[data-tip-title]') as HTMLElement | null;
      if (!related) {
        hideAll();
      }
    };

    const handleFocusIn = (e: FocusEvent) => {
      const target = (e.target as HTMLElement | null)?.closest?.('[data-tip-title]') as HTMLElement | null;
      if (target) showTarget(target, true);
    };

    const handleFocusOut = () => {
      hideAll();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') hideAll();
    };

    document.addEventListener('pointerover', handlePointerOver);
    document.addEventListener('pointerout', handlePointerOut);
    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);
    document.addEventListener('pointerdown', hideAll, true);
    window.addEventListener('scroll', hideAll, true);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      clearTimers();
      document.removeEventListener('pointerover', handlePointerOver);
      document.removeEventListener('pointerout', handlePointerOut);
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
      document.removeEventListener('pointerdown', hideAll, true);
      window.removeEventListener('scroll', hideAll, true);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useLayoutEffect(() => {
    if (!active) return;
    const rect = active.el.getBoundingClientRect();
    const boxWidth = tipBoxRef.current?.offsetWidth ?? 250;
    const placeBelow = rect.top < 126;
    const idealCenter = rect.left + rect.width / 2;
    const margin = 14 + boxWidth / 2;
    const clampedLeft = Math.max(margin, Math.min(window.innerWidth - margin, idealCenter));
    const arrowOffset = Math.max(-boxWidth / 2 + 18, Math.min(boxWidth / 2 - 18, idealCenter - clampedLeft));

    setCoords({
      left: clampedLeft,
      top: placeBelow ? rect.bottom + 11 : rect.top - 11,
      placeBelow,
      arrowOffset,
    });
  }, [active]);

  if (typeof document === 'undefined') return null;

  const isLifeboat = active?.theme === 'lifeboat';
  const isAvalon = active?.theme === 'avalon';

  return createPortal(
    <div
      style={{
        left: coords.left,
        top: coords.top,
        transform: coords.placeBelow ? 'translate(-50%, 0%)' : 'translate(-50%, -100%)',
      }}
      className="pointer-events-none fixed z-[999]"
    >
      <AnimatePresence>
        {active && (
          <motion.div
            key={active.title + active.desc}
            ref={tipBoxRef}
            initial={{ opacity: 0, y: coords.placeBelow ? -5 : 5, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.14, ease: 'easeOut' }}
            style={{
              filter: isLifeboat
                ? 'drop-shadow(0 14px 24px rgba(2, 16, 34, 0.82))'
                : isAvalon
                  ? 'drop-shadow(0 16px 26px rgba(4, 10, 32, 0.9))'
                  : 'drop-shadow(0 16px 26px rgba(0, 0, 0, 0.9))',
            }}
            className="relative max-w-[340px] min-w-[210px]"
          >
            {/* Custom Diamond Pointer Arrow */}
            <div
              style={{ left: `calc(50% + ${coords.arrowOffset}px)` }}
              className={`absolute h-3 w-3 -translate-x-1/2 rotate-45 ${
                coords.placeBelow ? '-top-1.5 border-l border-t' : '-bottom-1.5 border-b border-r'
              } ${
                isLifeboat
                  ? 'border-sky-200/80 bg-[#082d52]'
                  : isAvalon
                    ? 'border-amber-300/85 bg-[#121f45]'
                    : 'border-amber-400/75 bg-[#20120a]'
              }`}
            />

            {/* Chamfered Octagonal Plaque Surface + Overlaid Double SVG Frame */}
            <div
              className="relative px-3.5 py-2.5"
              style={{
                clipPath:
                  'polygon(9px 0%, calc(100% - 9px) 0%, 100% 9px, 100% calc(100% - 9px), calc(100% - 9px) 100%, 9px 100%, 0% calc(100% - 9px), 0% 9px)',
                background: isLifeboat
                  ? 'linear-gradient(180deg, #0c3d6e 0%, #06213d 100%)'
                  : isAvalon
                    ? 'linear-gradient(180deg, #172554 0%, #09122c 100%)'
                    : 'linear-gradient(180deg, #2a180d 0%, #150b06 100%)',
              }}
            >
              {/* Custom Metallic Beveled SVG Frame */}
              <svg
                className="pointer-events-none absolute inset-0 h-full w-full"
                viewBox="0 0 200 100"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <polygon
                  points="6,1 194,1 199,10 199,90 194,99 6,99 1,90 1,10"
                  fill="none"
                  stroke={isLifeboat ? '#BAE6FD' : isAvalon ? '#FBBF24' : '#F59E0B'}
                  strokeOpacity="0.85"
                  strokeWidth="1.6"
                  vectorEffect="non-scaling-stroke"
                />
                <polygon
                  points="9,4 191,4 195,11 195,89 191,96 9,96 5,89 5,11"
                  fill="none"
                  stroke={isLifeboat ? '#38BDF8' : isAvalon ? '#93C5FD' : '#FDE68A'}
                  strokeOpacity="0.32"
                  strokeWidth="0.9"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>

              <div className="relative z-10">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-sm font-black tracking-wide ${
                      isLifeboat ? 'text-white' : isAvalon ? 'text-amber-100' : 'text-amber-200'
                    }`}
                  >
                    {active.title}
                  </span>
                  {active.badge && (
                    <span
                      className={`shrink-0 rounded-sm px-2 py-0.5 text-xs font-black ${
                        isLifeboat
                          ? 'bg-white text-sky-950'
                          : isAvalon
                            ? 'border border-amber-300/60 bg-indigo-900/80 text-amber-200'
                            : 'border border-amber-400/45 bg-amber-400/25 text-amber-200'
                      }`}
                    >
                      {active.badge}
                    </span>
                  )}
                </div>
                {active.desc && (
                  <p
                    className={`mt-1.5 text-xs leading-relaxed ${
                      isLifeboat ? 'text-sky-100/95' : isAvalon ? 'text-indigo-100/95' : 'text-amber-50/90'
                    }`}
                  >
                    {active.desc}
                  </p>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body,
  );
}
