export const BASE_CHARACTER_IDS = [
  'lady_lauren',
  'sir_stephen',
  'captain',
  'first_mate',
  'frenchy',
  'kid',
] as const;

export const CHARACTER_IDS = [
  'lady_lauren',
  'sir_stephen',
  'captain',
  'first_mate',
  'frenchy',
  'kid',
  'dr_harter',
  'madame_wong',
] as const;

export type CharacterId = (typeof CHARACTER_IDS)[number];

export type CharacterAbility =
  | 'DOUBLE_JEWELS'
  | 'DOUBLE_PAINTINGS'
  | 'DOUBLE_CASH'
  | 'NONE'
  | 'EXPERT_SWIMMER'
  | 'PICKPOCKET'
  | 'REUSABLE_MEDKIT'
  | 'SHARED_DRINK';

export interface LifeboatCharacterDef {
  id: CharacterId;
  name: string;
  englishName: string;
  size: number;
  survivalPoints: number;
  /** Standard relative seating order from bow (0) to stern (5) */
  seatOrder: number;
  ability: CharacterAbility;
  abilityDescription: string;
}

export const LIFEBOAT_CHARACTERS: readonly LifeboatCharacterDef[] = [
  {
    id: 'lady_lauren',
    name: '劳伦夫人',
    englishName: 'Lady Lauren',
    size: 4,
    survivalPoints: 8,
    seatOrder: 0,
    ability: 'DOUBLE_JEWELS',
    abilityDescription: '终局计分时持有的珠宝得分翻倍',
  },
  {
    id: 'sir_stephen',
    name: '史蒂芬爵士',
    englishName: 'Sir Stephen',
    size: 5,
    survivalPoints: 7,
    seatOrder: 1,
    ability: 'DOUBLE_PAINTINGS',
    abilityDescription: '终局计分时持有的名画得分翻倍',
  },
  {
    id: 'captain',
    name: '船长',
    englishName: 'Captain',
    size: 7,
    survivalPoints: 5,
    seatOrder: 2,
    ability: 'DOUBLE_CASH',
    abilityDescription: '终局计分时持有的现金得分翻倍',
  },
  {
    id: 'first_mate',
    name: '大副',
    englishName: 'First Mate',
    size: 8,
    survivalPoints: 4,
    seatOrder: 3,
    ability: 'NONE',
    abilityDescription: '体型最壮硕（8点战力与血量上限），无额外技能',
  },
  {
    id: 'frenchy',
    name: '法国佬',
    englishName: 'Frenchy',
    size: 6,
    survivalPoints: 6,
    seatOrder: 4,
    ability: 'EXPERT_SWIMMER',
    abilityDescription: '游泳健将：常规落水不受到溺水伤害（鲨鱼饵除外）',
  },
  {
    id: 'kid',
    name: '小孩',
    englishName: 'The Kid',
    size: 3,
    survivalPoints: 9,
    seatOrder: 5,
    ability: 'PICKPOCKET',
    abilityDescription: '妙手空空：盲偷他人手牌时，对方无法拒绝且不引发战斗',
  },
] as const;

export const LIFEBOAT_CHARACTER_BY_ID: Readonly<Record<CharacterId, LifeboatCharacterDef>> = {
  lady_lauren: LIFEBOAT_CHARACTERS[0],
  sir_stephen: LIFEBOAT_CHARACTERS[1],
  captain: LIFEBOAT_CHARACTERS[2],
  first_mate: LIFEBOAT_CHARACTERS[3],
  frenchy: LIFEBOAT_CHARACTERS[4],
  kid: LIFEBOAT_CHARACTERS[5],
  dr_harter: {
    id: 'dr_harter',
    name: '哈特医生',
    englishName: 'Dr. Harter',
    size: 4,
    survivalPoints: 8,
    seatOrder: 3,
    ability: 'REUSABLE_MEDKIT',
    abilityDescription: '妙手回春：自己使用医疗包治疗后不弃置，而是保留在面前可重复使用',
  },
  madame_wong: {
    id: 'madame_wong',
    name: '黄夫人',
    englishName: 'Madame Wong',
    size: 3,
    survivalPoints: 9,
    seatOrder: 1,
    ability: 'SHARED_DRINK',
    abilityDescription: '借花献佛：他人喝水时若口渴同步免费解渴；他人喝酒时可免费蹭酒获得 +3 战力与宿醉',
  },
};

export const PROVISION_KINDS = [
  'water',
  'cash',
  'painting',
  'jewel',
  'medical_kit',
  'parasol',
  'oar',
  'blackjack',
  'knife',
  'gaffing_hook',
  'flare_gun',
  'life_preserver',
  'bucket_of_chum',
  'compass',
  'cannibalism',
  'liquid_courage',
] as const;

export type ProvisionKind = (typeof PROVISION_KINDS)[number];

export interface ProvisionCard {
  id: string;
  kind: ProvisionKind;
  name: string;
  /** Combat bonus when equipped/used in combat */
  combatBonus: number;
  /** Direct base treasure points (jewels use set scoring 1/4/8) */
  treasurePoints: number;
  /** Whether the card can be kept face-up in front of character */
  canEquip: boolean;
  /** Whether using it in combat discards it after resolution */
  singleUseInCombat: boolean;
  description: string;
}

function buildProvisions(): readonly ProvisionCard[] {
  const cards: ProvisionCard[] = [];
  let seq = 1;
  const pushMany = (
    count: number,
    template: Omit<ProvisionCard, 'id'>,
  ): void => {
    for (let i = 0; i < count; i += 1) {
      cards.push({
        id: `lb_p_${String(seq).padStart(2, '0')}`,
        ...template,
      });
      seq += 1;
    }
  };

  // 16 Water
  pushMany(16, {
    kind: 'water',
    name: '淡水',
    combatBonus: 0,
    treasurePoints: 0,
    canEquip: true,
    singleUseInCombat: false,
    description: '航行阶段口渴时打出并弃置，抵消 1 点口渴伤害',
  });

  // 6 Cash
  pushMany(6, {
    kind: 'cash',
    name: '现金',
    combatBonus: 0,
    treasurePoints: 1,
    canEquip: true,
    singleUseInCombat: false,
    description: '财宝卡：每张值 1 分（船长持有翻倍）',
  });

  // 3 Paintings (2, 3, 3)
  cards.push({
    id: `lb_p_${String(seq++).padStart(2, '0')}`,
    kind: 'painting',
    name: '名画（小幅）',
    combatBonus: 0,
    treasurePoints: 2,
    canEquip: true,
    singleUseInCombat: false,
    description: '财宝卡：值 2 分（史蒂芬爵士持有翻倍）',
  });
  pushMany(2, {
    kind: 'painting',
    name: '名画（珍藏）',
    combatBonus: 0,
    treasurePoints: 3,
    canEquip: true,
    singleUseInCombat: false,
    description: '财宝卡：值 3 分（史蒂芬爵士持有翻倍）',
  });

  // 3 Jewels (set scoring 1 / 4 / 8)
  pushMany(3, {
    kind: 'jewel',
    name: '珠宝',
    combatBonus: 0,
    treasurePoints: 0,
    canEquip: true,
    singleUseInCombat: false,
    description: '财宝卡：收集 1/2/3 张共得 1/4/8 分（劳伦夫人持有翻倍）',
  });

  // 3 Medical Kits
  pushMany(3, {
    kind: 'medical_kit',
    name: '医疗包',
    combatBonus: 0,
    treasurePoints: 0,
    canEquip: true,
    singleUseInCombat: false,
    description: '特殊行动：使用后弃置，为任一存活角色恢复 1 点伤害（可唤醒昏迷）',
  });

  // 1 Parasol
  pushMany(1, {
    kind: 'parasol',
    name: '遮阳伞',
    combatBonus: 0,
    treasurePoints: 0,
    canEquip: false,
    singleUseInCombat: false,
    description: '特殊行动：打开并置于面前，每轮航行减免 1 点口渴伤害，直到落水丢失',
  });

  // 2 Oars
  pushMany(2, {
    kind: 'oar',
    name: '船桨',
    combatBonus: 1,
    treasurePoints: 0,
    canEquip: true,
    singleUseInCombat: false,
    description: '武器 +1；划船时面前每有 1 把船桨可额外多抽 1 张航行卡',
  });

  // 1 Blackjack
  pushMany(1, {
    kind: 'blackjack',
    name: '短棍',
    combatBonus: 2,
    treasurePoints: 0,
    canEquip: true,
    singleUseInCombat: false,
    description: '武器：战斗时提供 +2 战力（置于面前直到落水或被抢）',
  });

  // 1 Knife
  pushMany(1, {
    kind: 'knife',
    name: '匕首',
    combatBonus: 3,
    treasurePoints: 0,
    canEquip: true,
    singleUseInCombat: false,
    description: '武器：战斗时提供 +3 战力（置于面前直到落水或被抢）',
  });

  // 1 Gaffing Hook
  pushMany(1, {
    kind: 'gaffing_hook',
    name: '船钩',
    combatBonus: 4,
    treasurePoints: 0,
    canEquip: true,
    singleUseInCombat: false,
    description: '武器：战斗时提供 +4 战力（置于面前直到落水或被抢）',
  });

  // 1 Flare Gun
  pushMany(1, {
    kind: 'flare_gun',
    name: '信号枪',
    combatBonus: 8,
    treasurePoints: 0,
    canEquip: true,
    singleUseInCombat: true,
    description: '战斗时提供 +8 战力后弃置；或作为特殊行动翻开 3 张航行卡仅结算飞鸟后弃置',
  });

  // 1 Life Preserver
  pushMany(1, {
    kind: 'life_preserver',
    name: '救生圈',
    combatBonus: 0,
    treasurePoints: 0,
    canEquip: true,
    singleUseInCombat: false,
    description: '落水免伤且保护昏迷角色免死；落水时不丢失；可于落水时丢给他人',
  });

  // 2 Buckets of Chum
  pushMany(2, {
    kind: 'bucket_of_chum',
    name: '鲨鱼饵',
    combatBonus: 0,
    treasurePoints: 0,
    canEquip: true,
    singleUseInCombat: false,
    description: '有人落水时打出并弃置（或落水者面前已摆出），水中全员立即受 1 点鲨鱼伤害',
  });

  // 1 Compass
  pushMany(1, {
    kind: 'compass',
    name: '指南针',
    combatBonus: 0,
    treasurePoints: 0,
    canEquip: true,
    singleUseInCombat: false,
    description: '置于清醒角色面前时，航行阶段自动从航行牌堆顶额外加入 1 张牌供舵手选择',
  });

  return cards;
}

/**
 * 42 Provisions cards matching official Lifeboat counts.
 */
export const LIFEBOAT_PROVISIONS: readonly ProvisionCard[] = buildProvisions();

export const LIFEBOAT_PROVISION_BY_ID: Readonly<Record<string, ProvisionCard>> = Object.fromEntries(
  LIFEBOAT_PROVISIONS.map((c) => [c.id, c]),
);

export interface NavigationCard {
  id: string;
  title: string;
  birdDelta: -1 | 0 | 1;
  overboard: readonly CharacterId[];
  thirstyCharacters: readonly CharacterId[];
  rowerThirst: boolean;
  fighterThirst: boolean;
}

function nav(
  num: number,
  title: string,
  birdDelta: -1 | 0 | 1,
  overboard: readonly CharacterId[],
  thirstyCharacters: readonly CharacterId[],
  rowerThirst: boolean,
  fighterThirst: boolean,
): NavigationCard {
  return {
    id: `lb_nav_${String(num).padStart(2, '0')}`,
    title,
    birdDelta,
    overboard,
    thirstyCharacters,
    rowerThirst,
    fighterThirst,
  };
}

/**
 * 24 Navigation Cards:
 * - 12 cards with +1 Bird, 2 cards with -1 Bird, 10 cards with 0 Birds
 * - Weighted overboard risk on heavier characters (First Mate / Captain) and thirst on lighter characters
 */
export const LIFEBOAT_NAVIGATION_CARDS: readonly NavigationCard[] = [
  nav(1, '风平浪静与海鸥', 1, [], ['kid'], false, false),
  nav(2, '顺风航行', 1, [], ['lady_lauren'], false, false),
  nav(3, '信风与烈日', 1, ['first_mate'], ['kid', 'lady_lauren'], true, false),
  nav(4, '海鸟掠过船舷', 1, ['captain'], ['sir_stephen'], false, true),
  nav(5, '突袭侧浪', 1, ['first_mate', 'captain'], ['kid'], true, true),
  nav(6, '远方海岸微光', 1, ['sir_stephen'], ['frenchy'], true, false),
  nav(7, '暗流涌动', 1, ['frenchy'], ['captain'], false, true),
  nav(8, '炙热正午', 1, ['captain'], ['lady_lauren', 'sir_stephen', 'kid'], true, false),
  nav(9, '海豚伴游', 1, [], ['frenchy', 'first_mate'], false, false),
  nav(10, '巨浪拍击', 1, ['first_mate', 'frenchy'], [], true, true),
  nav(11, '礁石险滩', 1, ['lady_lauren'], ['first_mate', 'captain'], false, true),
  nav(12, '群鸥归巢', 1, ['sir_stephen', 'first_mate'], ['kid'], true, false),
  nav(13, '迷雾散失方向', -1, ['captain'], ['lady_lauren', 'kid'], true, true),
  nav(14, '逆风骤雨', -1, ['first_mate'], ['sir_stephen', 'frenchy'], false, true),
  nav(15, '赤道无风带', 0, [], ['lady_lauren', 'sir_stephen', 'captain', 'first_mate', 'frenchy', 'kid'], true, true),
  nav(16, '疯狂涌浪', 0, ['first_mate', 'captain', 'sir_stephen'], [], true, false),
  nav(17, '船体倾覆危机', 0, ['captain', 'frenchy'], ['lady_lauren', 'kid'], false, true),
  nav(18, '烈日炙烤', 0, [], ['kid', 'lady_lauren', 'sir_stephen'], true, true),
  nav(19, '夜间寒流', 0, ['kid', 'lady_lauren'], ['captain', 'first_mate'], false, false),
  nav(20, '大副失足', 0, ['first_mate'], ['kid', 'frenchy'], true, true),
  nav(21, '船长坠海', 0, ['captain'], ['sir_stephen', 'first_mate'], true, false),
  nav(22, '漩涡逼近', 0, ['sir_stephen', 'frenchy'], ['lady_lauren'], false, true),
  nav(23, '漫长漂流', 0, [], ['captain', 'kid'], true, true),
  nav(24, '暴风雨前夕', 0, ['first_mate', 'kid'], ['lady_lauren', 'sir_stephen'], true, true),
] as const;

export const LIFEBOAT_NAVIGATION_BY_ID: Readonly<Record<string, NavigationCard>> = Object.fromEntries(
  LIFEBOAT_NAVIGATION_CARDS.map((c) => [c.id, c]),
);

export const JEWEL_SET_POINTS: readonly number[] = [0, 1, 4, 8];
