import type { GameDlcMetadata } from '../../platform/models.js';
import type { CardTier, GemColor, GemCostMap } from './cards.js';

export const SPLENDOR_DLC_IDS = ['cities', 'trading_posts', 'orient', 'strongholds'] as const;
export type SplendorDlcId = (typeof SPLENDOR_DLC_IDS)[number];

export const SPLENDOR_DLCS: readonly GameDlcMetadata[] = [
  {
    dlcId: 'cities',
    name: '繁华之城（Cities）',
    description: '用 3 张城市板块取代贵族，达成指定声望与宝石组合即可夺城并触发终局。',
    defaultEnabled: false,
  },
  {
    dlcId: 'trading_posts',
    name: '贸易之路（Trading Posts）',
    description: '新增 5 项公会贸易站被动特权（购卡送宝石、双倍黄金、+5分、纹章计分等）。',
    defaultEnabled: false,
  },
  {
    dlcId: 'orient',
    name: '东方商路（The Orient）',
    description: '每级新增 2 张东方明牌（共 30 张）：双倍黄金、百搭袋、双红利、弃卡拿高分与连环白嫖。',
    defaultEnabled: false,
  },
  {
    dlcId: 'strongholds',
    name: '城堡要塞（Strongholds）',
    description: '每人 3 座要塞：购卡后放置或拆除要塞锁定市场卡牌，集齐 3 座可额外免费行动购买！',
    defaultEnabled: false,
  },
] as const;

export interface CityTile {
  id: string;
  tileGroup: number;
  side: 'A' | 'B';
  name: string;
  minPoints: number;
  requirements: Partial<GemCostMap>;
  /** Requires at least this many bonuses of ANY single color (distinct from fixed requirements if any) */
  anySameColorCount?: number;
}

function city(
  tileGroup: number,
  side: 'A' | 'B',
  name: string,
  minPoints: number,
  requirements: Partial<GemCostMap>,
  anySameColorCount?: number,
): CityTile {
  return {
    id: `s_city_${tileGroup}_${side}`,
    tileGroup,
    side,
    name,
    minPoints,
    requirements,
    anySameColorCount,
  };
}

/**
 * 7 double-sided City tiles (14 configurations total).
 */
export const SPLENDOR_CITY_TILES: readonly CityTile[] = [
  city(1, 'A', '布鲁日（A面）', 11, { white: 3, blue: 3, black: 3 }),
  city(1, 'B', '布鲁日（B面）', 13, { blue: 4, green: 3 }),
  city(2, 'A', '里昂（A面）', 13, { red: 4, black: 3 }),
  city(2, 'B', '里昂（B面）', 14, { green: 4 }, 4),
  city(3, 'A', '里斯本（A面）', 13, { white: 4, red: 3 }),
  city(3, 'B', '里斯本（B面）', 15, {}, 5),
  city(4, 'A', '塞维利亚（A面）', 13, { green: 4, black: 3 }),
  city(4, 'B', '塞维利亚（B面）', 12, { white: 2, blue: 2, green: 2, red: 2, black: 2 }),
  city(5, 'A', '威尼斯（A面）', 14, { blue: 4, white: 4 }),
  city(5, 'B', '威尼斯（B面）', 16, { red: 4 }, 3),
  city(6, 'A', '佛罗伦萨（A面）', 14, { white: 3, green: 3, red: 3 }),
  city(6, 'B', '佛罗伦萨（B面）', 17, {}),
  city(7, 'A', '比萨（A面）', 13, { black: 4, blue: 3 }),
  city(7, 'B', '比萨（B面）', 14, { red: 3, green: 3, black: 3 }),
] as const;

export const SPLENDOR_CITY_BY_ID: Readonly<Record<string, CityTile>> = Object.fromEntries(
  SPLENDOR_CITY_TILES.map((c) => [c.id, c]),
);

export type TradingPostId =
  | 'tp_extra_gem_on_buy'
  | 'tp_bonus_gem_on_same'
  | 'tp_double_gold'
  | 'tp_five_points'
  | 'tp_coat_of_arms_points';

export interface TradingPostDef {
  id: TradingPostId;
  name: string;
  description: string;
  requirements: Partial<GemCostMap>;
  requiresNobleOrCity: boolean;
}

export const SPLENDOR_TRADING_POSTS: readonly TradingPostDef[] = [
  {
    id: 'tp_extra_gem_on_buy',
    name: '宝石贸易站',
    description: '需要 3 红 + 1 白红利：每次购买发展卡后免费拿取 1 枚任意普通宝石',
    requirements: { red: 3, white: 1 },
    requiresNobleOrCity: false,
  },
  {
    id: 'tp_bonus_gem_on_same',
    name: '双色配给站',
    description: '需要 2 白红利：执行“拿 2 枚同色宝石”时可额外拿取 1 枚异色普通宝石',
    requirements: { white: 2 },
    requiresNobleOrCity: false,
  },
  {
    id: 'tp_double_gold',
    name: '黄金公会',
    description: '需要 3 蓝 + 1 黑红利：购卡时每 1 枚黄金筹码可当做同色 2 枚宝石使用',
    requirements: { blue: 3, black: 1 },
    requiresNobleOrCity: false,
  },
  {
    id: 'tp_five_points',
    name: '皇家特许站',
    description: '需要 5 绿红利 + 至少 1 位贵族或城市：立即并永久获得 +5 声望分',
    requirements: { green: 5 },
    requiresNobleOrCity: true,
  },
  {
    id: 'tp_coat_of_arms_points',
    name: '纹章议会',
    description: '需要 3 黑红利：你已放置的每个贸易站纹章（含本处）额外提供 +1 声望分',
    requirements: { black: 3 },
    requiresNobleOrCity: false,
  },
] as const;

export type OrientEffect =
  | 'DOUBLE_GOLD'
  | 'SATCHEL'
  | 'DOUBLE_BONUS'
  | 'RESERVE_NOBLE'
  | 'SATCHEL_CASCADE_1'
  | 'DISCARD_BONUSES'
  | 'CASCADE_2';

export interface OrientCard {
  id: string;
  tier: CardTier;
  bonus: GemColor | null;
  bonusCount: number;
  points: number;
  cost: GemCostMap;
  effect: OrientEffect;
  /** For DISCARD_BONUSES: must sacrifice 2 permanent bonuses of this color instead of paying gems */
  discardColor?: GemColor;
  discardCount?: number;
}

function orient(
  num: number,
  tier: CardTier,
  bonus: GemColor | null,
  bonusCount: number,
  points: number,
  cost: Partial<GemCostMap>,
  effect: OrientEffect,
  discardColor?: GemColor,
  discardCount?: number,
): OrientCard {
  return {
    id: `s_o_${String(num).padStart(2, '0')}`,
    tier,
    bonus,
    bonusCount,
    points,
    cost: {
      white: cost.white ?? 0,
      blue: cost.blue ?? 0,
      green: cost.green ?? 0,
      red: cost.red ?? 0,
      black: cost.black ?? 0,
    },
    effect,
    discardColor,
    discardCount,
  };
}

/**
 * Complete 30 Orient Expansion Cards (10 Tier 1, 10 Tier 2, 10 Tier 3).
 */
export const SPLENDOR_ORIENT_CARDS: readonly OrientCard[] = [
  // ======================== Tier 1 Orient (10 Cards) ========================
  // 5 Double-Gold cards (0 pts, cost 3 of one gem, worth 2 wild gems once)
  orient(1, 1, null, 0, 0, { black: 3 }, 'DOUBLE_GOLD'),
  orient(2, 1, null, 0, 0, { white: 3 }, 'DOUBLE_GOLD'),
  orient(3, 1, null, 0, 0, { blue: 3 }, 'DOUBLE_GOLD'),
  orient(4, 1, null, 0, 0, { green: 3 }, 'DOUBLE_GOLD'),
  orient(5, 1, null, 0, 0, { red: 3 }, 'DOUBLE_GOLD'),
  // 5 Satchel cards (0 pts, attach to existing gem bonus color +1)
  orient(6, 1, null, 1, 0, { green: 2, red: 1 }, 'SATCHEL'),
  orient(7, 1, null, 1, 0, { white: 2, blue: 1 }, 'SATCHEL'),
  orient(8, 1, null, 1, 0, { blue: 2, black: 1 }, 'SATCHEL'),
  orient(9, 1, null, 1, 0, { red: 2, white: 1 }, 'SATCHEL'),
  orient(10, 1, null, 1, 0, { black: 2, green: 1 }, 'SATCHEL'),

  // ======================== Tier 2 Orient (10 Cards) ========================
  // 5 Double-Bonus cards (0 pts, +2 permanent bonus of one color)
  orient(11, 2, 'white', 2, 0, { blue: 4, red: 3 }, 'DOUBLE_BONUS'),
  orient(12, 2, 'blue', 2, 0, { green: 4, black: 3 }, 'DOUBLE_BONUS'),
  orient(13, 2, 'green', 2, 0, { red: 4, white: 3 }, 'DOUBLE_BONUS'),
  orient(14, 2, 'red', 2, 0, { black: 4, blue: 3 }, 'DOUBLE_BONUS'),
  orient(15, 2, 'black', 2, 0, { white: 4, green: 3 }, 'DOUBLE_BONUS'),
  // 3 Reserve-Noble cards (1 pt, +1 bonus, reserve 1 noble from board)
  orient(16, 2, 'blue', 1, 1, { white: 2, green: 2, black: 2 }, 'RESERVE_NOBLE'),
  orient(17, 2, 'red', 1, 1, { white: 2, blue: 2, green: 2 }, 'RESERVE_NOBLE'),
  orient(18, 2, 'green', 1, 1, { blue: 2, red: 2, black: 2 }, 'RESERVE_NOBLE'),
  // 2 Satchel + Cascade Tier 1 (0 pts, attach to existing bonus + free Tier 1 card)
  orient(19, 2, null, 1, 0, { white: 3, black: 2, blue: 1 }, 'SATCHEL_CASCADE_1'),
  orient(20, 2, null, 1, 0, { green: 3, red: 2, white: 1 }, 'SATCHEL_CASCADE_1'),

  // ======================== Tier 3 Orient (10 Cards) ========================
  // 5 Discard-Bonuses cards (3 pts, +1 bonus, pay by sacrificing 2 bonuses of discardColor)
  orient(21, 3, 'white', 1, 3, {}, 'DISCARD_BONUSES', 'black', 2),
  orient(22, 3, 'blue', 1, 3, {}, 'DISCARD_BONUSES', 'white', 2),
  orient(23, 3, 'green', 1, 3, {}, 'DISCARD_BONUSES', 'blue', 2),
  orient(24, 3, 'red', 1, 3, {}, 'DISCARD_BONUSES', 'green', 2),
  orient(25, 3, 'black', 1, 3, {}, 'DISCARD_BONUSES', 'red', 2),
  // 5 Cascade Tier 2 cards (0 pts, +1 bonus, take a free Tier 2 card)
  orient(26, 3, 'white', 1, 0, { red: 6, green: 3, black: 1 }, 'CASCADE_2'),
  orient(27, 3, 'blue', 1, 0, { black: 6, white: 3, red: 1 }, 'CASCADE_2'),
  orient(28, 3, 'green', 1, 0, { white: 6, blue: 3, black: 1 }, 'CASCADE_2'),
  orient(29, 3, 'red', 1, 0, { blue: 6, green: 3, white: 1 }, 'CASCADE_2'),
  orient(30, 3, 'black', 1, 0, { green: 6, red: 3, blue: 1 }, 'CASCADE_2'),
] as const;

export const SPLENDOR_ORIENT_BY_ID: Readonly<Record<string, OrientCard>> = Object.fromEntries(
  SPLENDOR_ORIENT_CARDS.map((c) => [c.id, c]),
);
