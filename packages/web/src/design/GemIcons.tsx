import { useId } from 'react';
import type { TokenColor } from '@deskgame/shared';
import { tip } from './GameTooltip';

export const GEM_META: Record<
  TokenColor,
  {
    label: string;
    primary: string;
    highlight: string;
    shadow: string;
    rim: string;
    glow: string;
    textColor: string;
  }
> = {
  white: {
    label: '钻石',
    primary: '#E2E8F0',
    highlight: '#FFFFFF',
    shadow: '#64748B',
    rim: '#F8FAFC',
    glow: 'rgba(248, 250, 252, 0.55)',
    textColor: '#0F172A',
  },
  blue: {
    label: '蓝宝石',
    primary: '#2563EB',
    highlight: '#93C5FD',
    shadow: '#172554',
    rim: '#60A5FA',
    glow: 'rgba(59, 130, 246, 0.55)',
    textColor: '#EFF6FF',
  },
  green: {
    label: '祖母绿',
    primary: '#10B981',
    highlight: '#A7F3D0',
    shadow: '#064E3B',
    rim: '#34D399',
    glow: 'rgba(16, 185, 129, 0.55)',
    textColor: '#ECFDF5',
  },
  red: {
    label: '红宝石',
    primary: '#E11D48',
    highlight: '#FECDD3',
    shadow: '#4C0519',
    rim: '#FB7185',
    glow: 'rgba(244, 63, 94, 0.55)',
    textColor: '#FFF1F2',
  },
  black: {
    label: '黑玛瑙',
    primary: '#334155',
    highlight: '#CBD5E1',
    shadow: '#020617',
    rim: '#94A3B8',
    glow: 'rgba(148, 163, 184, 0.45)',
    textColor: '#F8FAFC',
  },
  gold: {
    label: '黄金',
    primary: '#F59E0B',
    highlight: '#FEF08A',
    shadow: '#78350F',
    rim: '#FCD34D',
    glow: 'rgba(251, 191, 36, 0.6)',
    textColor: '#451A03',
  },
};

export function FacetedGemIcon({
  color,
  size = 24,
  className = '',
}: {
  color: TokenColor;
  size?: number;
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const m = GEM_META[color];

  if (color === 'gold') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        className={`drop-shadow-[0_3px_5px_rgba(0,0,0,0.65)] ${className}`}
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={`gold_${uid}`} cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor={m.highlight} />
            <stop offset="55%" stopColor={m.primary} />
            <stop offset="100%" stopColor={m.shadow} />
          </radialGradient>
        </defs>
        <circle cx="18" cy="18" r="15" fill={`url(#gold_${uid})`} stroke={m.rim} strokeWidth="1.6" />
        <circle cx="18" cy="18" r="11.5" fill="none" stroke={m.highlight} strokeOpacity="0.6" strokeWidth="1" />
        <path
          d="M11 22.5L12.5 13.5L18 17L23.5 13.5L25 22.5H11Z"
          fill={m.highlight}
          stroke={m.shadow}
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      className={`drop-shadow-[0_3px_6px_rgba(0,0,0,0.65)] ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`gem_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={m.highlight} />
          <stop offset="48%" stopColor={m.primary} />
          <stop offset="100%" stopColor={m.shadow} />
        </linearGradient>
      </defs>
      <polygon
        points="18,2 32,12 26,32 10,32 4,12"
        fill={`url(#gem_${uid})`}
        stroke={m.rim}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <polygon points="18,2 32,12 24,15 12,15 4,12" fill={m.highlight} fillOpacity="0.45" />
      <polygon points="12,15 24,15 26,32 10,32" fill={m.shadow} fillOpacity="0.38" />
      <polygon
        points="12.5,14 23.5,14 21,24.5 15,24.5"
        fill={m.highlight}
        fillOpacity="0.36"
        stroke={m.highlight}
        strokeOpacity="0.7"
        strokeWidth="0.8"
      />
      <circle cx="13.5" cy="9.5" r="1.4" fill="#FFFFFF" fillOpacity="0.85" />
    </svg>
  );
}

/**
 * Octagonal Gold-Inlaid Casino Gem Plaque seated inside a Velvet Socket Well.
 * Uses aria-disabled so hovering Gold / depleted piles still shows rule tooltips!
 */
export function GemCoinToken({
  color,
  count,
  selectedCount = 0,
  disabled = false,
  onClick,
}: {
  color: TokenColor;
  count: number;
  selectedCount?: number;
  disabled?: boolean;
  onClick?: () => void;
}) {
  const uid = useId().replace(/:/g, '');
  const m = GEM_META[color];
  const isUnclickable = disabled || count <= 0;

  const tipTitle = `${m.label}筹码（库存 ${count} 枚）`;
  const tipDesc =
    color === 'gold'
      ? '黄金百搭筹码：购买发展卡时可替代任意颜色宝石；不可直接拿取，执行「保留卡牌」时自动获赠 1 枚。'
      : count <= 0
        ? '该色银行筹码已空，暂无可用宝石。'
        : count >= 4
          ? `点击拿取 1 枚${m.label}（可连续拿取 3 枚不同色，或库存 ≥ 4 时连点拿取 2 枚同色）。`
          : `点击拿取 1 枚${m.label}（当前库存不足 4 枚，本回合不可连拿 2 枚同色）。`;
  const tipBadge =
    selectedCount > 0 ? `托盘已选 +${selectedCount}` : color === 'gold' ? '百搭' : count >= 4 ? '可拿2同色' : undefined;

  return (
    <div className="velvet-well flex h-[76px] w-[76px] items-center justify-center rounded-2xl bg-[#100905]/95 p-1">
      <button
        type="button"
        aria-disabled={isUnclickable}
        onClick={() => {
          if (!isUnclickable) onClick?.();
        }}
        {...tip(tipTitle, tipDesc, tipBadge, 'splendor')}
        style={{
          filter:
            selectedCount > 0
              ? `drop-shadow(0 0 12px ${m.glow}) drop-shadow(0 5px 0 ${m.shadow})`
              : `drop-shadow(0 5px 0 ${m.shadow}) drop-shadow(0 8px 14px rgba(0,0,0,0.85))`,
        }}
        className={`group relative flex h-16 w-16 items-center justify-center transition-transform duration-150 focus-visible:outline-none ${
          isUnclickable
            ? 'cursor-not-allowed opacity-60'
            : 'cursor-pointer hover:-translate-y-1 active:translate-y-0.5 active:scale-95'
        } ${selectedCount > 0 ? '-translate-y-1.5 scale-105' : ''}`}
      >
        {/* Sculpted Octagonal Gold Bezel + Sunken Gem Well */}
        <svg viewBox="0 0 64 64" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id={`octRim_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={selectedCount > 0 ? '#FEF08A' : '#FDE68A'} />
              <stop offset="50%" stopColor="#D97706" />
              <stop offset="100%" stopColor="#78350F" />
            </linearGradient>
            <radialGradient id={`octWell_${uid}`} cx="35%" cy="30%" r="72%">
              <stop offset="0%" stopColor={m.highlight} stopOpacity="0.35" />
              <stop offset="55%" stopColor={m.primary} />
              <stop offset="100%" stopColor={m.shadow} />
            </radialGradient>
          </defs>
          {/* Outer Octagon Metallic Plaque */}
          <polygon
            points="20,2 44,2 62,20 62,44 44,62 20,62 2,44 2,20"
            fill={`url(#octRim_${uid})`}
            stroke={selectedCount > 0 ? '#FFFFFF' : '#FCD34D'}
            strokeWidth={selectedCount > 0 ? '2' : '1.2'}
          />
          {/* Inner Octagon Gem Inlay */}
          <polygon
            points="22,6 42,6 58,22 58,42 42,58 22,58 6,42 6,22"
            fill={`url(#octWell_${uid})`}
            stroke="#291509"
            strokeWidth="1.5"
          />
          {/* Corner Studs */}
          <circle cx="21" cy="5.5" r="1.2" fill="#FEF3C7" />
          <circle cx="43" cy="5.5" r="1.2" fill="#FEF3C7" />
          <circle cx="58.5" cy="21" r="1.2" fill="#FEF3C7" />
          <circle cx="58.5" cy="43" r="1.2" fill="#FEF3C7" />
        </svg>

        <span className="relative z-10 flex items-center justify-center">
          <FacetedGemIcon color={color} size={30} />
        </span>

        {/* Octagonal Brass Stack-Count Plaque */}
        <span
          className="absolute -bottom-1 -right-1 z-20 flex h-6 min-w-6 items-center justify-center bg-[#1b1008] px-1.5 font-mono text-xs font-black text-amber-100 shadow"
          style={{
            clipPath: 'polygon(4px 0%, calc(100% - 4px) 0%, 100% 4px, 100% calc(100% - 4px), calc(100% - 4px) 100%, 4px 100%, 0% calc(100% - 4px), 0% 4px)',
            border: '1px solid rgba(251,191,36,0.7)',
          }}
        >
          {count}
        </span>

        {/* Crimson/Gold Wax Seal Draft Counter */}
        {selectedCount > 0 && (
          <span className="absolute -right-1.5 -top-1.5 z-20 flex h-6 w-6 items-center justify-center rounded-full border-2 border-amber-200 bg-rose-600 font-mono text-[11px] font-black text-white shadow-lg">
            +{selectedCount}
          </span>
        )}
      </button>
    </div>
  );
}

export function StrongholdTowerIcon({
  size = 18,
  color = '#FBBF24',
}: {
  size?: number;
  color?: string;
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5 20V10H4V6H7V8H10V6H14V8H17V6H20V10H19V20H5Z"
        fill={color}
        stroke="#2B1A10"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <rect x="10" y="13" width="4" height="7" rx="2" fill="#2B1A10" />
    </svg>
  );
}
