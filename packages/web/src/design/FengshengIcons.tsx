import { Eye, Flame, Lock, Mail, Repeat, Search, ShieldAlert, Shuffle, Skull, Zap } from 'lucide-react';
import {
  FENGSHENG_ACTION_META,
  type FengshengActionKind,
  type FengshengCard,
  type FengshengDelivery,
  type FengshengFaction,
  type FengshengIntelColor,
} from '@deskgame/shared';

export const FENGSHENG_ACTION_ART: Record<FengshengActionKind, string> = {
  probe: '/assets/fengsheng/art_probe.jpg',
  lock: '/assets/fengsheng/art_lock.jpg',
  divert: '/assets/fengsheng/art_divert.jpg',
  burn: '/assets/fengsheng/art_burn.jpg',
  decrypt: '/assets/fengsheng/art_decrypt.jpg',
  intercept: '/assets/fengsheng/art_intercept.jpg',
  transfer: '/assets/fengsheng/art_transfer.jpg',
};

export const FENGSHENG_CARD_BACK_ART = '/assets/fengsheng/card_back.jpg';

export const FENGSHENG_COLOR_META: Record<
  FengshengIntelColor,
  {
    label: string;
    short: string;
    frameBorder: string;
    ribbonBg: string;
    sealBg: string;
    glow: string;
    accentHex: string;
  }
> = {
  red: {
    label: '红色真情报',
    short: '红情报',
    frameBorder: 'border-rose-500',
    ribbonBg: 'from-rose-900/95 via-rose-800/95 to-rose-950/95',
    sealBg: 'bg-rose-600 border-rose-200 text-amber-100',
    glow: 'shadow-[0_0_22px_rgba(244,63,94,0.5)]',
    accentHex: '#F43F5E',
  },
  blue: {
    label: '蓝色真情报',
    short: '蓝情报',
    frameBorder: 'border-sky-400',
    ribbonBg: 'from-sky-900/95 via-blue-900/95 to-slate-950/95',
    sealBg: 'bg-sky-600 border-sky-200 text-white',
    glow: 'shadow-[0_0_22px_rgba(56,189,248,0.5)]',
    accentHex: '#38BDF8',
  },
  black: {
    label: '黑色假情报',
    short: '黑情报',
    frameBorder: 'border-stone-400',
    ribbonBg: 'from-stone-900/95 via-stone-950/98 to-black/98',
    sealBg: 'bg-stone-900 border-stone-300 text-rose-300',
    glow: 'shadow-[0_0_20px_rgba(168,162,158,0.4)]',
    accentHex: '#A8A29E',
  },
};

export const FENGSHENG_DELIVERY_META: Record<
  FengshengDelivery,
  { label: string; short: string; desc: string }
> = {
  doc: {
    label: '暗文文本',
    short: '暗传',
    desc: '扣置沿顺时针依次传递，经过的玩家可选择接收或放行。',
  },
  telegraph: {
    label: '加急直达',
    short: '直达',
    desc: '扣置直接发送给指定一名玩家，对方若放行则立刻弹回发报人！',
  },
  open: {
    label: '明文公开',
    short: '明文',
    desc: '正面朝上顺时针传递，全桌一眼看穿其真实颜色！',
  },
};

export function FengshengDeliveryIcon({
  delivery,
  className = 'h-3.5 w-3.5',
}: {
  delivery: FengshengDelivery;
  className?: string;
}) {
  if (delivery === 'telegraph') return <Zap className={className} />;
  if (delivery === 'open') return <Eye className={className} />;
  return <Mail className={className} />;
}

export function FengshengActionIcon({
  action,
  className = 'h-4 w-4',
}: {
  action: FengshengActionKind;
  className?: string;
}) {
  switch (action) {
    case 'probe':
      return <Search className={className} />;
    case 'lock':
      return <Lock className={className} />;
    case 'divert':
      return <Shuffle className={className} />;
    case 'burn':
      return <Flame className={className} />;
    case 'decrypt':
      return <Eye className={className} />;
    case 'intercept':
      return <ShieldAlert className={className} />;
    case 'transfer':
      return <Repeat className={className} />;
  }
}

export function FengshengWaxSeal({
  faction,
  size = 34,
}: {
  faction: FengshengFaction | 'unknown';
  size?: number;
}) {
  const palette =
    faction === 'red'
      ? { outer: '#9F1239', inner: '#E11D48', stroke: '#FDA4AF', glyph: '★' }
      : faction === 'blue'
        ? { outer: '#1E3A8A', inner: '#2563EB', stroke: '#93C5FD', glyph: '❖' }
        : faction === 'green'
          ? { outer: '#065F46', inner: '#059669', stroke: '#6EE7B7', glyph: '◆' }
          : { outer: '#44403C', inner: '#292524', stroke: '#D6D3D1', glyph: '?' };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      className="shrink-0 drop-shadow-[0_3px_6px_rgba(0,0,0,0.75)]"
      aria-hidden="true"
    >
      <path
        d="M20 2 C24 2 27 4 30 5 C33 6 36 9 37 13 C38 17 38 22 36 26 C35 30 32 34 28 36 C24 38 19 39 15 37 C11 36 7 33 5 29 C3 25 2 20 4 15 C5 10 8 6 12 4 C15 3 17 2 20 2 Z"
        fill={palette.outer}
        stroke={palette.stroke}
        strokeOpacity="0.7"
        strokeWidth="1.2"
      />
      <circle
        cx="20"
        cy="20"
        r="12.5"
        fill={palette.inner}
        stroke={palette.stroke}
        strokeWidth="1.2"
        strokeDasharray="2 1.5"
      />
      <text x="20" y="24.5" textAnchor="middle" fontSize="13" fontWeight="900" fill="#FEF3C7">
        {palette.glyph}
      </text>
    </svg>
  );
}

/**
 * Illustrated Oil-Painted 1940s Noir Espionage Card Face
 * Full-bleed painterly artwork + high-contrast color frame + iconic seals (minimal text!)
 */
export function FengshengIntelCardFace({
  card,
  size = 'md',
  highlighted = false,
}: {
  card: FengshengCard;
  size?: 'sm' | 'md' | 'lg';
  highlighted?: boolean;
}) {
  const colorMeta = FENGSHENG_COLOR_META[card.color];
  const actionMeta = FENGSHENG_ACTION_META[card.action];
  const artSrc = FENGSHENG_ACTION_ART[card.action];

  const dim =
    size === 'sm'
      ? 'h-26 w-19 rounded-lg'
      : size === 'lg'
        ? 'h-48 w-34 rounded-xl'
        : 'h-38 w-27 rounded-xl';

  const badgeSize = size === 'sm' ? 'h-5 w-5 text-[10px]' : size === 'lg' ? 'h-7 w-7 text-xs' : 'h-6 w-6 text-[11px]';

  return (
    <div
      className={`group relative overflow-hidden border-[2.5px] bg-[#140e0a] shadow-[0_10px_24px_rgba(0,0,0,0.82)] transition ${colorMeta.frameBorder} ${dim} ${
        highlighted ? `ring-2 ring-amber-300/90 ${colorMeta.glow}` : ''
      }`}
    >
      {/* Full-bleed Painterly Noir Oil Artwork */}
      <img
        src={artSrc}
        alt={actionMeta.name}
        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
      />

      {/* Rich Color-Tinted Atmospheric Vignette & Inner Brass Frame */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          boxShadow: `inset 0 0 0 2px ${colorMeta.accentHex}88, inset 0 0 22px rgba(0,0,0,0.72)`,
        }}
      />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-black/80 via-black/30 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/95 via-black/65 to-transparent" />

      {/* Top-Left: Bold Color Wax Emblem (Red Star / Blue Diamond / Black Skull) */}
      <div
        className={`absolute left-1.5 top-1.5 z-10 flex items-center justify-center rounded-full border-2 font-black shadow-md ${colorMeta.sealBg} ${badgeSize}`}
      >
        {card.color === 'red' ? (
          <span>★</span>
        ) : card.color === 'blue' ? (
          <span>❖</span>
        ) : (
          <Skull className={size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
        )}
      </div>

      {/* Top-Right: Brass Delivery Stamp Medallion (Mail / Zap / Eye) */}
      <div
        className={`absolute right-1.5 top-1.5 z-10 flex items-center justify-center rounded-full border border-amber-300/85 bg-[#1b1209]/92 text-amber-200 shadow-md ${badgeSize}`}
      >
        <FengshengDeliveryIcon
          delivery={card.delivery}
          className={size === 'sm' ? 'h-2.5 w-2.5' : 'h-3.5 w-3.5'}
        />
      </div>

      {/* Bottom Sculpted Color Nameplate (ONLY crisp 2–4 char action name + timing dot) */}
      <div
        className={`absolute inset-x-1 bottom-1 z-10 flex items-center justify-between rounded-md border border-amber-200/35 bg-gradient-to-r px-1.5 py-0.5 shadow ${colorMeta.ribbonBg}`}
      >
        <span
          className={`h-2 w-2 shrink-0 rounded-full ${
            actionMeta.timing === 'ACTION'
              ? 'bg-amber-300 shadow-[0_0_6px_#fcd34d]'
              : 'bg-emerald-400 shadow-[0_0_6px_#34d399]'
          }`}
        />
        <span
          className={`truncate font-black tracking-wider text-amber-50 ${
            size === 'sm' ? 'text-[10px]' : size === 'lg' ? 'text-sm' : 'text-xs'
          }`}
        >
          {actionMeta.name}
        </span>
        <span className="h-2 w-2 shrink-0 opacity-0" />
      </div>
    </div>
  );
}

/**
 * Illustrated Vintage Wax-Sealed Envelope Card Back
 */
export function FengshengIntelCardBack({
  delivery,
  size = 'lg',
}: {
  delivery?: FengshengDelivery;
  size?: 'sm' | 'md' | 'lg';
}) {
  const dim =
    size === 'sm'
      ? 'h-26 w-19 rounded-lg'
      : size === 'lg'
        ? 'h-48 w-34 rounded-xl'
        : 'h-38 w-27 rounded-xl';

  return (
    <div
      className={`relative overflow-hidden border-[2.5px] border-amber-400/80 bg-[#140e0a] shadow-[0_12px_28px_rgba(0,0,0,0.85)] ${dim}`}
    >
      <img
        src={FENGSHENG_CARD_BACK_ART}
        alt="绝密电文"
        className="h-full w-full object-cover"
      />
      <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_16px_rgba(0,0,0,0.6)]" />
      {delivery && (
        <div className="absolute right-1.5 top-1.5 z-10 flex h-7 w-7 items-center justify-center rounded-full border-2 border-amber-300 bg-[#1c1209]/95 text-amber-200 shadow-lg">
          <FengshengDeliveryIcon delivery={delivery} className="h-3.5 w-3.5" />
        </div>
      )}
    </div>
  );
}

/**
 * Physical Tactile Miniature Dossier Card Slots (Replaces text pills "红×0/3")
 * Visually fills crimson / cobalt / obsidian-skull mini cards as intel is collected!
 */
export function FengshengIntelSlotTrack({
  redCount,
  blueCount,
  blackCount,
  blackLimit = 3,
  compact = false,
}: {
  redCount: number;
  blueCount: number;
  blackCount: number;
  blackLimit?: number;
  compact?: boolean;
}) {
  const cardCls = compact ? 'h-5 w-3.5 rounded-[3px]' : 'h-6 w-4 rounded-[3px]';

  return (
    <div className="flex items-center gap-2.5">
      {/* Red Intel Slots (3 to win) */}
      <div className="flex items-center gap-0.5" aria-label={`红情报 ${redCount}/3`}>
        {Array.from({ length: 3 }).map((_, idx) => {
          const filled = idx < redCount;
          return (
            <div
              key={`r-${idx}`}
              className={`flex items-center justify-center border transition ${cardCls} ${
                filled
                  ? 'border-rose-300 bg-gradient-to-b from-rose-500 to-rose-800 text-[8px] font-black text-amber-100 shadow-[0_0_8px_rgba(244,63,94,0.65)]'
                  : 'border-rose-500/35 bg-rose-950/35'
              }`}
            >
              {filled ? '★' : ''}
            </div>
          );
        })}
      </div>

      {/* Blue Intel Slots (3 to win) */}
      <div className="flex items-center gap-0.5" aria-label={`蓝情报 ${blueCount}/3`}>
        {Array.from({ length: 3 }).map((_, idx) => {
          const filled = idx < blueCount;
          return (
            <div
              key={`b-${idx}`}
              className={`flex items-center justify-center border transition ${cardCls} ${
                filled
                  ? 'border-sky-200 bg-gradient-to-b from-sky-400 to-blue-700 text-[8px] font-black text-white shadow-[0_0_8px_rgba(56,189,248,0.65)]'
                  : 'border-sky-400/35 bg-sky-950/35'
              }`}
            >
              {filled ? '❖' : ''}
            </div>
          );
        })}
      </div>

      {/* Black Fatal Intel Slots (3 or 4 = elimination) */}
      <div className="flex items-center gap-0.5" aria-label={`黑情报 ${blackCount}/${blackLimit}`}>
        {Array.from({ length: blackLimit }).map((_, idx) => {
          const filled = idx < blackCount;
          return (
            <div
              key={`k-${idx}`}
              className={`flex items-center justify-center border transition ${cardCls} ${
                filled
                  ? 'border-stone-200 bg-gradient-to-b from-stone-700 to-black text-rose-400 shadow-[0_0_8px_rgba(244,63,94,0.5)]'
                  : 'border-stone-500/40 bg-black/45 text-stone-600'
              }`}
            >
              <Skull className={compact ? 'h-2.5 w-2.5' : 'h-3 w-3'} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Physical 3D Stacked Draw Pile Sitting Directly on the Leather Blotter
 */
export function FengshengDeckStack({ count, label }: { count: number; label: string }) {
  return (
    <div className="relative flex flex-col items-center">
      <div className="relative h-28 w-20">
        {count > 6 && (
          <div className="absolute inset-0 translate-x-1.5 translate-y-1.5 rounded-lg border border-amber-500/40 bg-[#1a110a] shadow-lg" />
        )}
        {count > 2 && (
          <div className="absolute inset-0 translate-x-0.5 translate-y-0.5 rounded-lg border border-amber-400/55 bg-[#23170e] shadow-lg" />
        )}
        <div className="relative h-full w-full overflow-hidden rounded-lg border-2 border-amber-400/80 shadow-[0_12px_24px_rgba(0,0,0,0.85)]">
          <img
            src={FENGSHENG_CARD_BACK_ART}
            alt={label}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-x-0 bottom-1 flex justify-center">
            <span className="rounded-full border border-amber-300/80 bg-[#140d07]/92 px-2 py-0.5 font-mono text-[11px] font-black text-amber-200 shadow">
              {count}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Visual Mini Fanned Hand Cards Silhouette for Opponents
 */
export function FengshengHandFanMini({ count }: { count: number }) {
  const shown = Math.min(Math.max(count, 0), 5);
  return (
    <div className="relative flex items-center gap-1">
      <div className="relative flex h-6 w-10 items-center justify-center">
        {Array.from({ length: shown }).map((_, idx) => {
          const offset = (idx - (shown - 1) / 2) * 5;
          const rot = (idx - (shown - 1) / 2) * 9;
          return (
            <img
              key={idx}
              src={FENGSHENG_CARD_BACK_ART}
              alt=""
              style={{
                transform: `translateX(${offset}px) rotate(${rot}deg)`,
              }}
              className="absolute h-5 w-3.5 rounded-[2px] border border-amber-300/70 object-cover shadow"
            />
          );
        })}
      </div>
      <span className="font-mono text-[11px] font-black text-amber-200">{count}</span>
    </div>
  );
}
