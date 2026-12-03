import type { UnoCard, UnoColor, UnoDirection } from '@deskgame/shared';

export const UNO_COLOR_META: Record<
  UnoColor,
  {
    name: string;
    hex: string;
    darkHex: string;
    lightHex: string;
    glow: string;
    ringClass: string;
    bgClass: string;
    textClass: string;
  }
> = {
  red: {
    name: '红',
    hex: '#E11D48',
    darkHex: '#881337',
    lightHex: '#FB7185',
    glow: 'rgba(244,63,94,0.65)',
    ringClass: 'ring-rose-400 border-rose-400',
    bgClass: 'bg-rose-600',
    textClass: 'text-rose-300',
  },
  yellow: {
    name: '黄',
    hex: '#EAB308',
    darkHex: '#854D0E',
    lightHex: '#FEF08A',
    glow: 'rgba(250,204,21,0.65)',
    ringClass: 'ring-amber-300 border-amber-300',
    bgClass: 'bg-amber-400',
    textClass: 'text-amber-300',
  },
  green: {
    name: '绿',
    hex: '#16A34A',
    darkHex: '#14532D',
    lightHex: '#4ADE80',
    glow: 'rgba(34,197,94,0.65)',
    ringClass: 'ring-emerald-400 border-emerald-400',
    bgClass: 'bg-emerald-600',
    textClass: 'text-emerald-300',
  },
  blue: {
    name: '蓝',
    hex: '#2563EB',
    darkHex: '#1E3A8A',
    lightHex: '#60A5FA',
    glow: 'rgba(59,130,246,0.65)',
    ringClass: 'ring-blue-400 border-blue-400',
    bgClass: 'bg-blue-600',
    textClass: 'text-blue-300',
  },
};

export function unoCardShortSymbol(card: UnoCard): string {
  switch (card.kind) {
    case 'number':
      return String(card.value ?? 0);
    case 'skip':
      return '⊘';
    case 'reverse':
      return '⇄';
    case 'draw_two':
      return '+2';
    case 'wild':
      return '✦';
    case 'wild_draw_four':
      return '+4';
  }
}

export function unoCardTitle(card: UnoCard): string {
  const colorName = card.color === 'wild' ? '万能' : UNO_COLOR_META[card.color].name;
  switch (card.kind) {
    case 'number':
      return `${colorName} ${card.value}`;
    case 'skip':
      return `${colorName} 跳过`;
    case 'reverse':
      return `${colorName} 反转`;
    case 'draw_two':
      return `${colorName} 罚摸 +2`;
    case 'wild':
      return '万能变色牌';
    case 'wild_draw_four':
      return '万能变色 +4';
  }
}

export function unoCardDescription(card: UnoCard): string {
  switch (card.kind) {
    case 'number':
      return `同色或同数字 ${card.value} 均可打出（结算分值 ${card.points} 分）。`;
    case 'skip':
      return '跳过下一名玩家的出牌回合（结算 20 分）。';
    case 'reverse':
      return '反转出牌顺序；2 人对局时等价于「跳过」（结算 20 分）。';
    case 'draw_two':
      return '令下家罚摸 2 张并跳过回合；开启火力叠加扩展时可继续叠 +2/+4（结算 20 分）。';
    case 'wild':
      return '任意颜色下皆可打出，并自由指定牌桌新的主色调（结算 50 分）。';
    case 'wild_draw_four':
      return '任意颜色下皆可打出，指定新颜色并令下家罚摸 4 张；下家可发起官方质疑（结算 50 分）。';
  }
}

const SIZE_DIMS = {
  xs: { w: 'w-11', h: 'h-16', corner: 'text-[10px]', center: 'text-lg', pad: 'p-1' },
  sm: { w: 'w-16', h: 'h-24', corner: 'text-xs', center: 'text-2xl', pad: 'p-1.5' },
  md: { w: 'w-20 sm:w-24', h: 'h-30 sm:h-36', corner: 'text-sm', center: 'text-4xl', pad: 'p-1.5' },
  lg: { w: 'w-28 sm:w-32', h: 'h-42 sm:h-48', corner: 'text-base', center: 'text-5xl', pad: 'p-2' },
};

/**
 * Glossy Casino-Grade UNO Card Graphic Component
 */
export function UnoCardFace({
  card,
  size = 'md',
  activeWildColor,
  highlighted = false,
  dimmed = false,
  className = '',
}: {
  card: UnoCard;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  activeWildColor?: UnoColor;
  highlighted?: boolean;
  dimmed?: boolean;
  className?: string;
}) {
  const dims = SIZE_DIMS[size];
  const isWild = card.color === 'wild';
  const meta = card.color === 'wild' ? null : UNO_COLOR_META[card.color];
  const sym = unoCardShortSymbol(card);
  const needsUnderline = card.kind === 'number' && (card.value === 6 || card.value === 9);

  const bodyBg = isWild
    ? 'radial-gradient(circle at 30% 25%, #27272A 0%, #09090B 82%)'
    : `linear-gradient(155deg, ${meta!.lightHex} 0%, ${meta!.hex} 46%, ${meta!.darkHex} 100%)`;

  return (
    <div
      className={`relative select-none overflow-hidden rounded-xl bg-white shadow-[0_10px_24px_rgba(0,0,0,0.6)] transition-all ${dims.w} ${dims.h} ${dims.pad} ${
        highlighted
          ? 'ring-3 ring-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.75)]'
          : 'ring-1 ring-white/40'
      } ${dimmed ? 'brightness-[0.62] saturate-[0.72]' : ''} ${className}`}
    >
      <div
        className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-lg"
        style={{ background: bodyBg }}
      >
        {/* Subtle glossy sheen */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-1/2 opacity-30"
          style={{
            background: 'linear-gradient(180deg, rgba(255,255,255,0.65) 0%, rgba(255,255,255,0) 100%)',
          }}
        />

        {/* Tilted UNO Inner Oval */}
        {isWild ? (
          <div className="pointer-events-none absolute h-[74%] w-[92%] -rotate-[28deg] overflow-hidden rounded-full border-2 border-white/85 shadow-inner">
            <div className="grid h-full w-full grid-cols-2 grid-rows-2">
              <div className="bg-[#E11D48]" />
              <div className="bg-[#2563EB]" />
              <div className="bg-[#EAB308]" />
              <div className="bg-[#16A34A]" />
            </div>
          </div>
        ) : (
          <div
            className="pointer-events-none absolute h-[74%] w-[92%] -rotate-[28deg] rounded-full border-2 border-white/90 bg-white/16 shadow-inner"
          />
        )}

        {/* Top-left corner index */}
        <span
          className={`pointer-events-none absolute left-1.5 top-1 font-black leading-none text-white drop-shadow-[0_2px_2px_rgba(0,0,0,0.85)] ${dims.corner}`}
        >
          {sym}
        </span>

        {/* Bottom-right corner index */}
        <span
          className={`pointer-events-none absolute bottom-1 right-1.5 rotate-180 font-black leading-none text-white drop-shadow-[0_2px_2px_rgba(0,0,0,0.85)] ${dims.corner}`}
        >
          {sym}
        </span>

        {/* Center Graphic Emblem (Pure Casino Iconography, Zero Clutter Text!) */}
        <div className="relative z-10 flex flex-col items-center justify-center">
          {card.kind === 'draw_two' ? (
            <svg
              viewBox="0 0 64 64"
              className={size === 'lg' ? 'h-16 w-16' : size === 'md' ? 'h-12 w-12' : size === 'sm' ? 'h-9 w-9' : 'h-6 w-6'}
              aria-hidden="true"
            >
              {/* Back overlapping miniature card */}
              <rect
                x="13"
                y="18"
                width="24"
                height="34"
                rx="4"
                transform="rotate(-12 25 35)"
                fill="#FFFFFF"
                stroke="#0F172A"
                strokeWidth="2.5"
              />
              <rect
                x="16.5"
                y="21.5"
                width="17"
                height="27"
                rx="2"
                transform="rotate(-12 25 35)"
                fill={meta?.hex ?? '#E11D48'}
              />
              {/* Front overlapping miniature card */}
              <rect
                x="28"
                y="10"
                width="24"
                height="34"
                rx="4"
                transform="rotate(10 40 27)"
                fill="#FFFFFF"
                stroke="#0F172A"
                strokeWidth="2.5"
              />
              <rect
                x="31.5"
                y="13.5"
                width="17"
                height="27"
                rx="2"
                transform="rotate(10 40 27)"
                fill={meta?.lightHex ?? '#FB7185'}
              />
            </svg>
          ) : card.kind === 'wild_draw_four' ? (
            <svg
              viewBox="0 0 72 64"
              className={size === 'lg' ? 'h-18 w-20' : size === 'md' ? 'h-13 w-15' : size === 'sm' ? 'h-9 w-10' : 'h-6 w-7'}
              aria-hidden="true"
            >
              {/* 4-color fanned miniature cards */}
              {[
                { x: 8, y: 20, rot: -18, fill: '#E11D48' },
                { x: 20, y: 12, rot: -6, fill: '#2563EB' },
                { x: 32, y: 12, rot: 7, fill: '#EAB308' },
                { x: 43, y: 20, rot: 19, fill: '#16A34A' },
              ].map((c, idx) => (
                <g key={idx} transform={`rotate(${c.rot} ${c.x + 10} ${c.y + 15})`}>
                  <rect
                    x={c.x}
                    y={c.y}
                    width="20"
                    height="30"
                    rx="3.5"
                    fill="#FFFFFF"
                    stroke="#09090B"
                    strokeWidth="2.2"
                  />
                  <rect x={c.x + 2.8} y={c.y + 2.8} width="14.4" height="24.4" rx="1.8" fill={c.fill} />
                </g>
              ))}
            </svg>
          ) : card.kind === 'wild' ? (
            <svg
              viewBox="0 0 60 60"
              className={size === 'lg' ? 'h-16 w-16' : size === 'md' ? 'h-12 w-12' : size === 'sm' ? 'h-8 w-8' : 'h-5 w-5'}
              aria-hidden="true"
            >
              <circle cx="30" cy="30" r="24" fill="#FFFFFF" stroke="#09090B" strokeWidth="2.5" />
              <path d="M30 8 A22 22 0 0 1 52 30 L30 30 Z" fill="#2563EB" />
              <path d="M52 30 A22 22 0 0 1 30 52 L30 30 Z" fill="#16A34A" />
              <path d="M30 52 A22 22 0 0 1 8 30 L30 30 Z" fill="#EAB308" />
              <path d="M8 30 A22 22 0 0 1 30 8 L30 30 Z" fill="#E11D48" />
              <circle cx="30" cy="30" r="8" fill="#18181B" stroke="#FEF08A" strokeWidth="2" />
              <path d="M30 24 L32 28 L36 30 L32 32 L30 36 L28 32 L24 30 L28 28 Z" fill="#FEF08A" />
            </svg>
          ) : card.kind === 'skip' ? (
            <svg
              viewBox="0 0 56 56"
              className={size === 'lg' ? 'h-15 w-15' : size === 'md' ? 'h-11 w-11' : size === 'sm' ? 'h-8 w-8' : 'h-5 w-5'}
              aria-hidden="true"
            >
              <circle cx="28" cy="28" r="19" fill="none" stroke="#FFFFFF" strokeWidth="6" />
              <line x1="15" y1="15" x2="41" y2="41" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" />
            </svg>
          ) : card.kind === 'reverse' ? (
            <svg
              viewBox="0 0 56 56"
              className={size === 'lg' ? 'h-15 w-15' : size === 'md' ? 'h-11 w-11' : size === 'sm' ? 'h-8 w-8' : 'h-5 w-5'}
              aria-hidden="true"
            >
              <path
                d="M17 24 C17 16 24 12 33 14 L31 8 L43 16 L32 24 L33 19 C27 18 22 20 22 24 Z"
                fill="#FFFFFF"
                stroke="rgba(0,0,0,0.35)"
                strokeWidth="1.2"
              />
              <path
                d="M39 32 C39 40 32 44 23 42 L25 48 L13 40 L24 32 L23 37 C29 38 34 36 34 32 Z"
                fill="#FFFFFF"
                stroke="rgba(0,0,0,0.35)"
                strokeWidth="1.2"
              />
            </svg>
          ) : (
            <span
              className={`font-black italic tracking-tight text-white drop-shadow-[0_4px_5px_rgba(0,0,0,0.85)] ${dims.center} ${
                needsUnderline ? 'underline decoration-white/90 decoration-2 underline-offset-2' : ''
              }`}
              style={{ WebkitTextStroke: '1.2px rgba(0,0,0,0.4)' }}
            >
              {sym}
            </span>
          )}

          {/* Chosen active wild color dot if shown on center discard pile */}
          {isWild && activeWildColor && (
            <span
              className="mt-1 flex items-center gap-1 rounded-full border border-white/90 px-2 py-0.5 text-[10px] font-black text-white shadow"
              style={{ backgroundColor: UNO_COLOR_META[activeWildColor].hex }}
            >
              <span className="h-2 w-2 rounded-full bg-white" />
              {UNO_COLOR_META[activeWildColor].name}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Classic Dark Obsidian UNO Card Back
 */
export function UnoCardBack({
  size = 'md',
  className = '',
}: {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const dims = SIZE_DIMS[size];
  return (
    <div
      className={`relative select-none overflow-hidden rounded-xl bg-white shadow-[0_8px_20px_rgba(0,0,0,0.65)] ring-1 ring-white/40 ${dims.w} ${dims.h} ${dims.pad} ${className}`}
    >
      <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-lg bg-gradient-to-br from-zinc-800 via-zinc-950 to-black">
        <div className="pointer-events-none absolute h-[74%] w-[90%] -rotate-[28deg] rounded-full border-2 border-amber-300/80 bg-gradient-to-br from-rose-600 via-red-600 to-rose-900 shadow-inner" />
        <span
          className={`relative z-10 -rotate-[18deg] font-black italic tracking-tighter text-amber-300 drop-shadow-[0_3px_4px_rgba(0,0,0,0.95)] ${
            size === 'lg'
              ? 'text-3xl'
              : size === 'md'
                ? 'text-2xl'
                : size === 'sm'
                  ? 'text-base'
                  : 'text-[10px]'
          }`}
        >
          UNO
        </span>
      </div>
    </div>
  );
}

/**
 * Compact Graphic Card-Back Fan for Opponent Corner Mats
 */
export function UnoMiniFan({ count }: { count: number }) {
  const visible = Math.min(Math.max(count, 0), 7);
  return (
    <div className="flex items-center gap-2">
      <div className="relative flex h-11 items-center" style={{ width: `${Math.max(26, visible * 9 + 18)}px` }}>
        {Array.from({ length: visible }).map((_, i) => {
          const mid = (visible - 1) / 2;
          const deg = (i - mid) * 7;
          return (
            <div
              key={i}
              style={{
                left: `${i * 8}px`,
                transform: `rotate(${deg}deg)`,
                zIndex: i,
              }}
              className="absolute h-10 w-7 rounded-[5px] border border-white/85 bg-gradient-to-br from-zinc-800 to-black shadow-md"
            >
              <div className="mx-auto mt-2 h-5 w-4 -rotate-[25deg] rounded-full bg-rose-600/90" />
            </div>
          );
        })}
      </div>
      <span
        className={`inline-flex min-w-[2.4rem] items-center justify-center rounded-lg px-2 py-0.5 text-base font-black shadow ${
          count <= 1
            ? 'animate-pulse bg-rose-600 text-amber-200 ring-2 ring-amber-300'
            : count <= 3
              ? 'bg-amber-500/90 text-stone-950'
              : 'bg-black/65 text-amber-100 ring-1 ring-amber-400/35'
        }`}
      >
        ×{count}
      </span>
    </div>
  );
}

/**
 * Luminous Active-Color & Turn-Direction Orbital Ring for Center Table
 */
export function UnoDirectionOrb({
  activeColor,
  direction,
}: {
  activeColor: UnoColor;
  direction: UnoDirection;
}) {
  const meta = UNO_COLOR_META[activeColor];
  return (
    <div
      className="pointer-events-none absolute inset-0 flex items-center justify-center"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 360 240"
        className="h-full w-full opacity-80"
        style={{ filter: `drop-shadow(0 0 18px ${meta.glow})` }}
      >
        <defs>
          <linearGradient id={`unoRing-${activeColor}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={meta.lightHex} stopOpacity="0.95" />
            <stop offset="50%" stopColor={meta.hex} stopOpacity="0.55" />
            <stop offset="100%" stopColor={meta.lightHex} stopOpacity="0.95" />
          </linearGradient>
        </defs>
        <ellipse
          cx="180"
          cy="120"
          rx="168"
          ry="104"
          fill="none"
          stroke={`url(#unoRing-${activeColor})`}
          strokeWidth="3.5"
          strokeDasharray="16 10"
          className={direction === 1 ? 'origin-center' : 'origin-center'}
        />
        {/* Direction arrowheads */}
        {direction === 1 ? (
          <>
            <polygon points="196,12 180,4 184,22" fill={meta.lightHex} />
            <polygon points="164,228 180,236 176,218" fill={meta.lightHex} />
          </>
        ) : (
          <>
            <polygon points="164,12 180,4 176,22" fill={meta.lightHex} />
            <polygon points="196,228 180,236 184,218" fill={meta.lightHex} />
          </>
        )}
      </svg>
    </div>
  );
}
