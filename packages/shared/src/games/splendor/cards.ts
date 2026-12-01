export const GEM_COLORS = ['white', 'blue', 'green', 'red', 'black'] as const;
export type GemColor = (typeof GEM_COLORS)[number];

export const TOKEN_COLORS = ['white', 'blue', 'green', 'red', 'black', 'gold'] as const;
export type TokenColor = (typeof TOKEN_COLORS)[number];

export type CardTier = 1 | 2 | 3;

export type GemCostMap = Record<GemColor, number>;
export type TokenBag = Record<TokenColor, number>;

export interface DevelopmentCard {
  id: string;
  tier: CardTier;
  bonus: GemColor;
  points: number;
  cost: GemCostMap;
}

export interface NobleTile {
  id: string;
  name: string;
  points: number;
  requirements: GemCostMap;
}

function card(
  num: number,
  tier: CardTier,
  bonus: GemColor,
  points: number,
  black: number,
  blue: number,
  green: number,
  red: number,
  white: number,
): DevelopmentCard {
  return {
    id: `s_c_${String(num).padStart(2, '0')}`,
    tier,
    bonus,
    points,
    cost: { white, blue, green, red, black },
  };
}

function noble(
  num: number,
  name: string,
  white: number,
  blue: number,
  green: number,
  red: number,
  black: number,
): NobleTile {
  return {
    id: `s_n_${String(num).padStart(2, '0')}`,
    name,
    points: 3,
    requirements: { white, blue, green, red, black },
  };
}

/**
 * Official Splendor Base Game: 90 Development Cards (40 Tier 1, 30 Tier 2, 20 Tier 3)
 * Each gem color has exactly 18 cards (8 Tier 1, 6 Tier 2, 4 Tier 3).
 */
export const SPLENDOR_DEVELOPMENT_CARDS: readonly DevelopmentCard[] = [
  // ======================== Tier 1 (40 Cards) ========================
  // Black bonus (8)
  card(1, 1, 'black', 0, 0, 1, 1, 1, 1),
  card(2, 1, 'black', 0, 0, 2, 1, 1, 1),
  card(3, 1, 'black', 0, 0, 2, 0, 1, 2),
  card(4, 1, 'black', 0, 1, 0, 1, 3, 0),
  card(5, 1, 'black', 0, 0, 0, 2, 1, 0),
  card(6, 1, 'black', 0, 0, 0, 2, 0, 2),
  card(7, 1, 'black', 0, 0, 0, 3, 0, 0),
  card(8, 1, 'black', 1, 0, 4, 0, 0, 0),
  // Blue bonus (8)
  card(9, 1, 'blue', 0, 1, 0, 1, 1, 1),
  card(10, 1, 'blue', 0, 1, 0, 1, 2, 1),
  card(11, 1, 'blue', 0, 0, 0, 2, 2, 1),
  card(12, 1, 'blue', 0, 0, 1, 3, 1, 0),
  card(13, 1, 'blue', 0, 2, 0, 0, 0, 1),
  card(14, 1, 'blue', 0, 2, 0, 2, 0, 0),
  card(15, 1, 'blue', 0, 3, 0, 0, 0, 0),
  card(16, 1, 'blue', 1, 0, 0, 0, 4, 0),
  // White bonus (8)
  card(17, 1, 'white', 0, 1, 1, 1, 1, 0),
  card(18, 1, 'white', 0, 1, 1, 2, 1, 0),
  card(19, 1, 'white', 0, 1, 2, 2, 0, 0),
  card(20, 1, 'white', 0, 1, 1, 0, 0, 3),
  card(21, 1, 'white', 0, 1, 0, 0, 2, 0),
  card(22, 1, 'white', 0, 2, 2, 0, 0, 0),
  card(23, 1, 'white', 0, 0, 3, 0, 0, 0),
  card(24, 1, 'white', 1, 0, 0, 4, 0, 0),
  // Green bonus (8)
  card(25, 1, 'green', 0, 1, 1, 0, 1, 1),
  card(26, 1, 'green', 0, 2, 1, 0, 1, 1),
  card(27, 1, 'green', 0, 2, 1, 0, 2, 0),
  card(28, 1, 'green', 0, 0, 3, 1, 0, 1),
  card(29, 1, 'green', 0, 0, 1, 0, 0, 2),
  card(30, 1, 'green', 0, 0, 2, 0, 2, 0),
  card(31, 1, 'green', 0, 0, 0, 0, 3, 0),
  card(32, 1, 'green', 1, 4, 0, 0, 0, 0),
  // Red bonus (8)
  card(33, 1, 'red', 0, 1, 1, 1, 0, 1),
  card(34, 1, 'red', 0, 1, 1, 1, 0, 2),
  card(35, 1, 'red', 0, 2, 0, 1, 0, 2),
  card(36, 1, 'red', 0, 3, 0, 0, 1, 1),
  card(37, 1, 'red', 0, 0, 2, 1, 0, 0),
  card(38, 1, 'red', 0, 0, 0, 0, 2, 2),
  card(39, 1, 'red', 0, 0, 0, 0, 0, 3),
  card(40, 1, 'red', 1, 0, 0, 0, 0, 4),

  // ======================== Tier 2 (30 Cards) ========================
  // Black bonus (6)
  card(41, 2, 'black', 1, 0, 2, 2, 0, 3),
  card(42, 2, 'black', 1, 2, 0, 3, 0, 3),
  card(43, 2, 'black', 2, 0, 1, 4, 2, 0),
  card(44, 2, 'black', 2, 0, 0, 5, 3, 0),
  card(45, 2, 'black', 2, 0, 0, 0, 0, 5),
  card(46, 2, 'black', 3, 6, 0, 0, 0, 0),
  // Blue bonus (6)
  card(47, 2, 'blue', 1, 0, 2, 2, 3, 0),
  card(48, 2, 'blue', 1, 3, 2, 3, 0, 0),
  card(49, 2, 'blue', 2, 0, 3, 0, 0, 5),
  card(50, 2, 'blue', 2, 4, 0, 0, 1, 2),
  card(51, 2, 'blue', 2, 0, 5, 0, 0, 0),
  card(52, 2, 'blue', 3, 0, 6, 0, 0, 0),
  // White bonus (6)
  card(53, 2, 'white', 1, 2, 0, 3, 2, 0),
  card(54, 2, 'white', 1, 0, 3, 0, 3, 2),
  card(55, 2, 'white', 2, 2, 0, 1, 4, 0),
  card(56, 2, 'white', 2, 3, 0, 0, 5, 0),
  card(57, 2, 'white', 2, 0, 0, 0, 5, 0),
  card(58, 2, 'white', 3, 0, 0, 0, 0, 6),
  // Green bonus (6)
  card(59, 2, 'green', 1, 0, 0, 2, 3, 3),
  card(60, 2, 'green', 1, 2, 3, 0, 0, 2),
  card(61, 2, 'green', 2, 1, 2, 0, 0, 4),
  card(62, 2, 'green', 2, 0, 5, 3, 0, 0),
  card(63, 2, 'green', 2, 0, 0, 5, 0, 0),
  card(64, 2, 'green', 3, 0, 0, 6, 0, 0),
  // Red bonus (6)
  card(65, 2, 'red', 1, 3, 0, 0, 2, 2),
  card(66, 2, 'red', 1, 3, 3, 0, 2, 0),
  card(67, 2, 'red', 2, 0, 4, 2, 0, 1),
  card(68, 2, 'red', 2, 5, 0, 0, 0, 3),
  card(69, 2, 'red', 2, 5, 0, 0, 0, 0),
  card(70, 2, 'red', 3, 0, 0, 0, 6, 0),

  // ======================== Tier 3 (20 Cards) ========================
  // Black bonus (4)
  card(71, 3, 'black', 3, 0, 3, 5, 3, 3),
  card(72, 3, 'black', 4, 0, 0, 0, 7, 0),
  card(73, 3, 'black', 4, 3, 0, 3, 6, 0),
  card(74, 3, 'black', 5, 3, 0, 0, 7, 0),
  // Blue bonus (4)
  card(75, 3, 'blue', 3, 5, 0, 3, 3, 3),
  card(76, 3, 'blue', 4, 0, 0, 0, 0, 7),
  card(77, 3, 'blue', 4, 3, 3, 0, 0, 6),
  card(78, 3, 'blue', 5, 0, 3, 0, 0, 7),
  // White bonus (4)
  card(79, 3, 'white', 3, 3, 3, 3, 5, 0),
  card(80, 3, 'white', 4, 7, 0, 0, 0, 0),
  card(81, 3, 'white', 4, 6, 0, 0, 3, 3),
  card(82, 3, 'white', 5, 7, 0, 0, 0, 3),
  // Green bonus (4)
  card(83, 3, 'green', 3, 3, 3, 0, 3, 5),
  card(84, 3, 'green', 4, 0, 7, 0, 0, 0),
  card(85, 3, 'green', 4, 0, 6, 3, 0, 3),
  card(86, 3, 'green', 5, 0, 7, 3, 0, 0),
  // Red bonus (4)
  card(87, 3, 'red', 3, 3, 5, 3, 0, 3),
  card(88, 3, 'red', 4, 0, 0, 7, 0, 0),
  card(89, 3, 'red', 4, 0, 3, 6, 3, 0),
  card(90, 3, 'red', 5, 0, 0, 7, 3, 0),
] as const;

export const SPLENDOR_CARD_BY_ID: Readonly<Record<string, DevelopmentCard>> = Object.fromEntries(
  SPLENDOR_DEVELOPMENT_CARDS.map((c) => [c.id, c]),
);

/**
 * Official Splendor Base Game: 10 Noble Tiles (each worth 3 Prestige Points).
 */
export const SPLENDOR_NOBLES: readonly NobleTile[] = [
  noble(1, '伊丽莎白女王', 3, 3, 0, 0, 3),
  noble(2, '查理五世', 0, 3, 3, 3, 0),
  noble(3, '麦哲伦贵族', 3, 0, 0, 3, 3),
  noble(4, '苏莱曼一世', 0, 0, 4, 4, 0),
  noble(5, '伊莎贝拉一世', 0, 4, 4, 0, 0),
  noble(6, '亨利八世', 0, 0, 0, 4, 4),
  noble(7, '弗朗索瓦一世', 4, 0, 0, 0, 4),
  noble(8, '卡特琳娜公主', 3, 3, 3, 0, 0),
  noble(9, '安妮女王', 0, 0, 3, 3, 3),
  noble(10, '玛丽斯图亚特', 4, 4, 0, 0, 0),
] as const;

export const SPLENDOR_NOBLE_BY_ID: Readonly<Record<string, NobleTile>> = Object.fromEntries(
  SPLENDOR_NOBLES.map((n) => [n.id, n]),
);
