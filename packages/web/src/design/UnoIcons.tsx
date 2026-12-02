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

        {/* Center Graphic Emblem */}
        <div className="relative z-10 flex flex-col items-center justify-center">
          {card.kind === 'draw_two' ? (
            <div className="relative flex items-center justify-center">
              <span
                className={`font-black italic tracking-tighter text-white drop-shadow-[0_4px_4px_rgba(0,0,0,0.88)] ${dims.center}`}
                style={{ WebkitTextStroke: '1.5px rgba(0,0,0,0.45)' }}
              >
                +2
              </span>
            </div>
          ) : card.kind === 'wild_draw_four' ? (
            <span
              className={`rounded-lg bg-black/55 px-2 py-0.5 font-black italic tracking-tighter text-white shadow-lg ring-1 ring-white/50 ${dims.center}`}
            >
              +4
            </span>
          ) : card.kind === 'wild' ? (
            <span
              className={`rounded-full bg-black/50 px-2.5 py-0.5 font-black text-amber-200 shadow-lg ring-1 ring-white/50 ${
                size === 'lg' ? 'text-2xl' : size === 'md' ? 'text-xl' : 'text-sm'
              }`}
            >
              WILD
            </span>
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
              className="mt-1 rounded-full border border-white/80 px-2 py-0.5 text-[11px] font-black text-white shadow"
              style={{ backgroundColor: UNO_COLOR_META[activeWildColor].hex }}
            >
              {UNO_COLOR_META[activeWildColor].name}色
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
