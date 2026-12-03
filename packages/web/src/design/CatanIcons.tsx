import type {
  CatanDevCardKind,
  CatanPlayerColor,
  CatanResource,
  CatanTerrain,
} from '@deskgame/shared';

export const CATAN_RESOURCE_META: Record<
  CatanResource,
  {
    name: string;
    short: string;
    bg: string;
    border: string;
    hex: string;
    darkHex: string;
  }
> = {
  wood: {
    name: '木材',
    short: '木',
    bg: 'from-emerald-700 via-green-800 to-emerald-950',
    border: 'border-emerald-400/75',
    hex: '#15803D',
    darkHex: '#052E16',
  },
  brick: {
    name: '砖块',
    short: '砖',
    bg: 'from-orange-600 via-red-700 to-red-950',
    border: 'border-orange-400/75',
    hex: '#C2410C',
    darkHex: '#431407',
  },
  sheep: {
    name: '羊毛',
    short: '羊',
    bg: 'from-lime-500 via-green-600 to-green-900',
    border: 'border-lime-300/75',
    hex: '#65A30D',
    darkHex: '#1A2E05',
  },
  wheat: {
    name: '小麦',
    short: '麦',
    bg: 'from-amber-400 via-yellow-500 to-amber-800',
    border: 'border-amber-200/85',
    hex: '#D97706',
    darkHex: '#451A03',
  },
  ore: {
    name: '矿石',
    short: '矿',
    bg: 'from-slate-500 via-slate-600 to-slate-900',
    border: 'border-slate-300/75',
    hex: '#475569',
    darkHex: '#0F172A',
  },
};

export const CATAN_TERRAIN_VISUAL: Record<
  CatanTerrain,
  { label: string; fillTop: string; fillMid: string; fillBot: string; stroke: string }
> = {
  forest: {
    label: '森林',
    fillTop: '#227447',
    fillMid: '#165B33',
    fillBot: '#0D3B20',
    stroke: '#86EFAC',
  },
  hills: {
    label: '丘陵',
    fillTop: '#D96B38',
    fillMid: '#B84A24',
    fillBot: '#7C2D12',
    stroke: '#FDBA74',
  },
  pasture: {
    label: '牧场',
    fillTop: '#84CC16',
    fillMid: '#4D9E24',
    fillBot: '#2D6A1A',
    stroke: '#BEF264',
  },
  fields: {
    label: '农田',
    fillTop: '#FACC15',
    fillMid: '#D99B16',
    fillBot: '#92600B',
    stroke: '#FEF08A',
  },
  mountains: {
    label: '矿山',
    fillTop: '#7C8BA1',
    fillMid: '#4B5563',
    fillBot: '#1F2937',
    stroke: '#CBD5E1',
  },
  desert: {
    label: '沙漠',
    fillTop: '#EED6A1',
    fillMid: '#CFA766',
    fillBot: '#9C7338',
    stroke: '#FDE68A',
  },
};

export const CATAN_TERRAIN_TILE_IMG: Record<CatanTerrain, string> = {
  forest: '/assets/catan/tile_forest.jpg',
  hills: '/assets/catan/tile_hills.jpg',
  pasture: '/assets/catan/tile_pasture.jpg',
  fields: '/assets/catan/tile_fields.jpg',
  mountains: '/assets/catan/tile_mountains.jpg',
  desert: '/assets/catan/tile_desert.jpg',
};

export const CATAN_RESOURCE_CARD_ART: Record<CatanResource, string> = {
  wood: '/assets/catan/tile_forest.jpg',
  brick: '/assets/catan/tile_hills.jpg',
  sheep: '/assets/catan/tile_pasture.jpg',
  wheat: '/assets/catan/tile_fields.jpg',
  ore: '/assets/catan/tile_mountains.jpg',
};

export const CATAN_DEV_CARD_ART: Record<CatanDevCardKind, string> = {
  knight: '/assets/catan/dev_knight.jpg',
  victory_point: '/assets/catan/dev_victory.jpg',
  road_building: '/assets/catan/dev_road_building.jpg',
  year_of_plenty: '/assets/catan/dev_year_of_plenty.jpg',
  monopoly: '/assets/catan/dev_monopoly.jpg',
};

export const CATAN_PLAYER_COLOR_META: Record<
  CatanPlayerColor,
  { name: string; fill: string; darkFill: string; lightFill: string; stroke: string; badgeBg: string; ring: string }
> = {
  red: {
    name: '赤红',
    fill: '#EF4444',
    darkFill: '#991B1B',
    lightFill: '#FCA5A5',
    stroke: '#FEF2F2',
    badgeBg: 'bg-red-600 text-white',
    ring: 'border-red-400',
  },
  blue: {
    name: '蔚蓝',
    fill: '#3B82F6',
    darkFill: '#1E40AF',
    lightFill: '#93C5FD',
    stroke: '#EFF6FF',
    badgeBg: 'bg-blue-600 text-white',
    ring: 'border-blue-400',
  },
  orange: {
    name: '琥珀',
    fill: '#F97316',
    darkFill: '#9A3412',
    lightFill: '#FDBA74',
    stroke: '#FFF7ED',
    badgeBg: 'bg-orange-500 text-stone-950',
    ring: 'border-orange-400',
  },
  white: {
    name: '象牙',
    fill: '#F8FAFC',
    darkFill: '#94A3B8',
    lightFill: '#FFFFFF',
    stroke: '#1E293B',
    badgeBg: 'bg-slate-100 text-slate-900',
    ring: 'border-slate-200',
  },
};

export const CATAN_DEV_CARD_META: Record<
  CatanDevCardKind,
  { title: string; short: string; desc: string; colorClass: string }
> = {
  knight: {
    title: '骑士卡',
    short: '骑士',
    desc: '移动强盗并顺手抢劫 1 张资源；累计打出 3 张即可争夺【最大骑士军 +2 胜利点】！',
    colorClass: 'border-rose-400/75 bg-rose-950/80 text-rose-100',
  },
  victory_point: {
    title: '胜利点卡',
    short: '+1 VP',
    desc: '隐秘 +1 胜利点，自动计入你的秘密总分，凑满 10 分时直接揭晓夺冠！',
    colorClass: 'border-amber-300/80 bg-amber-900/75 text-amber-100',
  },
  road_building: {
    title: '道路建设',
    short: '免费2路',
    desc: '立刻在岛上免费修建最多 2 条合法道路，冲击【最长道路 +2 分】神卡！',
    colorClass: 'border-emerald-400/75 bg-emerald-950/80 text-emerald-100',
  },
  year_of_plenty: {
    title: '丰收之年',
    short: '任选2源',
    desc: '直接从银行任选 2 份任意资源加入手牌！',
    colorClass: 'border-amber-400/75 bg-yellow-950/80 text-amber-100',
  },
  monopoly: {
    title: '垄断',
    short: '全岛垄断',
    desc: '指定 1 种资源，把全岛所有对手手中的该种资源全部收归己有！',
    colorClass: 'border-purple-400/75 bg-purple-950/80 text-purple-100',
  },
};

export function CatanResourceIcon({
  resource,
  size = 24,
  className = '',
}: {
  resource: CatanResource;
  size?: number;
  className?: string;
}) {
  switch (resource) {
    case 'wood':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M16 4L7 17h5l-4 8h16l-4-8h5L16 4z" fill="#4ADE80" stroke="#052E16" strokeWidth="2" strokeLinejoin="round" />
          <rect x="13.5" y="24" width="5" height="5" rx="1" fill="#92400E" stroke="#451A03" strokeWidth="1.5" />
        </svg>
      );
    case 'brick':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true">
          <rect x="4" y="8" width="11" height="7" rx="1.5" fill="#FB923C" stroke="#7C2D12" strokeWidth="1.8" />
          <rect x="17" y="8" width="11" height="7" rx="1.5" fill="#EA580C" stroke="#7C2D12" strokeWidth="1.8" />
          <rect x="9" y="17" width="14" height="7" rx="1.5" fill="#F97316" stroke="#7C2D12" strokeWidth="1.8" />
        </svg>
      );
    case 'sheep':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="12" cy="14" r="5" fill="#F8FAFC" />
          <circle cx="18" cy="12" r="5.5" fill="#FFFFFF" />
          <circle cx="22" cy="16" r="4.5" fill="#F1F5F9" />
          <circle cx="14" cy="19" r="5" fill="#FFFFFF" />
          <ellipse cx="9" cy="16" rx="3.2" ry="2.6" fill="#334155" />
          <line x1="13" y1="23" x2="13" y2="27" stroke="#334155" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="20" y1="22" x2="20" y2="27" stroke="#334155" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'wheat':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M16 28V7" stroke="#FEF08A" strokeWidth="2.4" strokeLinecap="round" />
          <ellipse cx="12" cy="12" rx="3.5" ry="2" transform="rotate(-35 12 12)" fill="#FDE047" stroke="#854D0E" strokeWidth="1.2" />
          <ellipse cx="20" cy="12" rx="3.5" ry="2" transform="rotate(35 20 12)" fill="#FDE047" stroke="#854D0E" strokeWidth="1.2" />
          <ellipse cx="11.5" cy="18" rx="3.8" ry="2.1" transform="rotate(-35 11.5 18)" fill="#FACC15" stroke="#854D0E" strokeWidth="1.2" />
          <ellipse cx="20.5" cy="18" rx="3.8" ry="2.1" transform="rotate(35 20.5 18)" fill="#FACC15" stroke="#854D0E" strokeWidth="1.2" />
          <ellipse cx="16" cy="7" rx="2.5" ry="3.5" fill="#FEF08A" stroke="#854D0E" strokeWidth="1.2" />
        </svg>
      );
    case 'ore':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true">
          <polygon points="16,4 27,13 23,27 9,27 5,13" fill="#94A3B8" stroke="#0F172A" strokeWidth="2" strokeLinejoin="round" />
          <polygon points="16,4 27,13 16,16" fill="#E2E8F0" />
          <polygon points="16,4 5,13 16,16" fill="#64748B" />
        </svg>
      );
  }
}

export function CatanDiceFace({ value, size = 38 }: { value: number; size?: number }) {
  const pips: Record<number, Array<[number, number]>> = {
    1: [[16, 16]],
    2: [[9, 9], [23, 23]],
    3: [[9, 9], [16, 16], [23, 23]],
    4: [[9, 9], [23, 9], [9, 23], [23, 23]],
    5: [[9, 9], [23, 9], [16, 16], [9, 23], [23, 23]],
    6: [[9, 8], [23, 8], [9, 16], [23, 16], [9, 24], [23, 24]],
  };
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" className="drop-shadow-md" aria-hidden="true">
      <rect x="2" y="2" width="28" height="28" rx="6" fill="#FEFCE8" stroke="#D97706" strokeWidth="2.2" />
      {(pips[value] ?? pips[1]).map(([cx, cy], i) => (
        <circle
          key={i}
          cx={cx}
          cy={cy}
          r={value === 1 ? 3.4 : 2.6}
          fill={value === 1 ? '#DC2626' : '#1E293B'}
        />
      ))}
    </svg>
  );
}

/**
 * Pure SVG Harbor Sail / Resource Emblem rendered inside the board SVG
 */
export function CatanSvgHarborGlyph({
  type,
}: {
  type: 'generic' | CatanResource;
}) {
  switch (type) {
    case 'generic':
      return (
        <g transform="translate(-10, -13) scale(0.62)">
          {/* Classic wooden caravel sailboat */}
          <path d="M16 3 L16 20 L27 18 Z" fill="#FEFCE8" stroke="#92400E" strokeWidth="1.4" />
          <path d="M14 6 L14 20 L6 18 Z" fill="#FDE68A" stroke="#92400E" strokeWidth="1.4" />
          <path d="M4 21 L28 21 L24 27 L8 27 Z" fill="#B45309" stroke="#FEF3C7" strokeWidth="1.4" />
        </g>
      );
    case 'wood':
      return (
        <g transform="translate(-10, -13) scale(0.62)">
          <path d="M16 3 L7 16 H12 L8 24 H24 L20 16 H25 Z" fill="#4ADE80" stroke="#052E16" strokeWidth="2" strokeLinejoin="round" />
          <rect x="13.5" y="23.5" width="5" height="5" rx="1" fill="#92400E" />
        </g>
      );
    case 'brick':
      return (
        <g transform="translate(-10, -13) scale(0.62)">
          <rect x="4" y="8" width="11" height="7" rx="1.5" fill="#FB923C" stroke="#431407" strokeWidth="2" />
          <rect x="17" y="8" width="11" height="7" rx="1.5" fill="#EA580C" stroke="#431407" strokeWidth="2" />
          <rect x="9" y="17" width="14" height="7" rx="1.5" fill="#F97316" stroke="#431407" strokeWidth="2" />
        </g>
      );
    case 'sheep':
      return (
        <g transform="translate(-10, -13) scale(0.62)">
          <circle cx="12" cy="14" r="5" fill="#FFFFFF" />
          <circle cx="18" cy="12" r="5.5" fill="#FFFFFF" />
          <circle cx="22" cy="16" r="4.5" fill="#F1F5F9" />
          <circle cx="15" cy="19" r="5" fill="#FFFFFF" />
          <ellipse cx="9" cy="16" rx="3.2" ry="2.6" fill="#1E293B" />
        </g>
      );
    case 'wheat':
      return (
        <g transform="translate(-10, -13) scale(0.62)">
          <path d="M16 27 V7" stroke="#FEF08A" strokeWidth="2.5" strokeLinecap="round" />
          <ellipse cx="11.5" cy="12" rx="3.8" ry="2" transform="rotate(-35 11.5 12)" fill="#FDE047" stroke="#713F12" strokeWidth="1.2" />
          <ellipse cx="20.5" cy="12" rx="3.8" ry="2" transform="rotate(35 20.5 12)" fill="#FDE047" stroke="#713F12" strokeWidth="1.2" />
          <ellipse cx="11.5" cy="18.5" rx="4" ry="2.2" transform="rotate(-35 11.5 18.5)" fill="#FACC15" stroke="#713F12" strokeWidth="1.2" />
          <ellipse cx="20.5" cy="18.5" rx="4" ry="2.2" transform="rotate(35 20.5 18.5)" fill="#FACC15" stroke="#713F12" strokeWidth="1.2" />
        </g>
      );
    case 'ore':
      return (
        <g transform="translate(-10, -13) scale(0.62)">
          <polygon points="16,4 27,13 23,27 9,27 5,13" fill="#94A3B8" stroke="#0F172A" strokeWidth="2" />
          <polygon points="16,4 27,13 16,16" fill="#F1F5F9" />
          <polygon points="16,4 5,13 16,16" fill="#64748B" />
        </g>
      );
  }
}

/**
 * 3D-Shaded Wooden Settlement Miniature for the SVG Board
 */
export function CatanSvgSettlement({ color }: { color: CatanPlayerColor }) {
  const c = CATAN_PLAYER_COLOR_META[color];
  return (
    <g>
      {/* Ground drop shadow */}
      <ellipse cx="1.5" cy="9.5" rx="11.5" ry="4.5" fill="rgba(0,0,0,0.52)" />
      {/* Shaded right wall */}
      <polygon points="2,-3 11,0 11,9 2,10" fill={c.darkFill} stroke={c.stroke} strokeWidth="1.4" strokeLinejoin="round" />
      {/* Sunlit front wall */}
      <polygon points="-10,-1 2,-3 2,10 -10,8" fill={c.fill} stroke={c.stroke} strokeWidth="1.5" strokeLinejoin="round" />
      {/* Sunlit left roof pitch */}
      <polygon points="-12,-1 -3,-12 4,-10 2,-2" fill={c.lightFill} stroke={c.stroke} strokeWidth="1.5" strokeLinejoin="round" />
      {/* Shaded right roof pitch */}
      <polygon points="4,-10 12,0 2,-2" fill={c.fill} stroke={c.stroke} strokeWidth="1.4" strokeLinejoin="round" />
      {/* Warm lit doorway */}
      <rect x="-5.5" y="2.5" width="3.6" height="5.2" rx="1.2" fill="#FEF08A" stroke="#78350F" strokeWidth="0.9" />
    </g>
  );
}

/**
 * 3D-Shaded Medieval Stone Citadel / City Miniature for the SVG Board
 */
export function CatanSvgCity({ color }: { color: CatanPlayerColor }) {
  const c = CATAN_PLAYER_COLOR_META[color];
  return (
    <g>
      {/* Ground drop shadow */}
      <ellipse cx="1.5" cy="11.5" rx="14.5" ry="5.5" fill="rgba(0,0,0,0.58)" />
      {/* Lower guild hall */}
      <polygon points="-13,1 2,1 2,11 -13,10" fill={c.fill} stroke={c.stroke} strokeWidth="1.5" strokeLinejoin="round" />
      <polygon points="-14,1 -6,-5 4,-5 2,1" fill={c.lightFill} stroke={c.stroke} strokeWidth="1.4" strokeLinejoin="round" />
      {/* Tall citadel tower */}
      <polygon points="0,-12 9,-12 9,11 0,11" fill={c.fill} stroke={c.stroke} strokeWidth="1.5" strokeLinejoin="round" />
      <polygon points="9,-12 14,-9 14,10 9,11" fill={c.darkFill} stroke={c.stroke} strokeWidth="1.4" strokeLinejoin="round" />
      {/* Tower spire / crown */}
      <polygon points="-1,-12 5,-19 14,-10 9,-12" fill={c.lightFill} stroke={c.stroke} strokeWidth="1.5" strokeLinejoin="round" />
      {/* Glowing citadel windows */}
      <rect x="3" y="-7.5" width="3.2" height="4.5" rx="1.3" fill="#FEF08A" stroke="#78350F" strokeWidth="0.8" />
      <rect x="-8.5" y="4" width="3" height="3.8" rx="0.9" fill="#FEF08A" stroke="#78350F" strokeWidth="0.8" />
      <rect x="-3.5" y="4" width="3" height="3.8" rx="0.9" fill="#FEF08A" stroke="#78350F" strokeWidth="0.8" />
    </g>
  );
}

/**
 * Sculpted Hooded Robber Figurine (Pure Graphic, Zero Text!)
 */
export function CatanSvgRobber() {
  return (
    <g>
      <ellipse cx="1" cy="14" rx="12" ry="4.5" fill="rgba(0,0,0,0.62)" />
      {/* Cloak body */}
      <path
        d="M-10 13 C-10 2, -6 -4, 0 -4 C6 -4, 10 2, 10 13 Z"
        fill="#18181B"
        stroke="#F43F5E"
        strokeWidth="2"
      />
      {/* Crimson bandit sash */}
      <path d="M-7 6 Q0 9 7 6" fill="none" stroke="#E11D48" strokeWidth="2.4" strokeLinecap="round" />
      {/* Hooded head */}
      <circle cx="0" cy="-9" r="7.5" fill="#27272A" stroke="#F43F5E" strokeWidth="2" />
      {/* Glowing eyes under hood */}
      <circle cx="-2.4" cy="-9" r="1.3" fill="#FDA4AF" />
      <circle cx="2.4" cy="-9" r="1.3" fill="#FDA4AF" />
    </g>
  );
}
