export type FengshengFaction = 'red' | 'blue' | 'green';
export type FengshengIntelColor = 'red' | 'blue' | 'black';
export type FengshengDelivery = 'doc' | 'telegraph' | 'open';

export type FengshengActionKind =
  | 'probe'
  | 'lock'
  | 'divert'
  | 'burn'
  | 'decrypt'
  | 'intercept'
  | 'transfer';

export type FengshengCharacterId =
  | 'lao_gui'
  | 'gu_xiaomeng'
  | 'wu_da'
  | 'jin_shenghuo'
  | 'li_ningyu'
  | 'bai_xiaonian'
  | 'wang_tianxiang'
  | 'liu_ye';

export interface FengshengCharacterDef {
  id: FengshengCharacterId;
  name: string;
  codename: string;
  skillName: string;
  skillDesc: string;
  blackDeathLimit: number;
  drawPerTurn: number;
}

export const FENGSHENG_CHARACTERS: readonly FengshengCharacterDef[] = [
  {
    id: 'lao_gui',
    name: '老鬼',
    codename: '绝密潜伏者',
    skillName: '深谋远虑',
    skillDesc: '每回合摸牌阶段额外多摸 1 张牌（共摸 3 张），源源不断掌控情报流向。',
    blackDeathLimit: 3,
    drawPerTurn: 3,
  },
  {
    id: 'gu_xiaomeng',
    name: '译电员',
    codename: '密码天才',
    skillName: '电波窃听',
    skillDesc: '任何暗传密电到达你面前时，你可直接透视该密电的真实颜色与功能！',
    blackDeathLimit: 3,
    drawPerTurn: 2,
  },
  {
    id: 'wu_da',
    name: '行动队长',
    codename: '铁血追缉',
    skillName: '步步紧逼',
    skillDesc: '每当你打出一张「锁定」控制对手，立即额外摸 1 张牌补充手牌！',
    blackDeathLimit: 3,
    drawPerTurn: 2,
  },
  {
    id: 'jin_shenghuo',
    name: '审讯官',
    codename: '心理专家',
    skillName: '洞察秋毫',
    skillDesc: '每当你打出一张「试探」查明他人阵营，立即额外摸 1 张牌！',
    blackDeathLimit: 3,
    drawPerTurn: 2,
  },
  {
    id: 'li_ningyu',
    name: '破译专家',
    codename: '密文圣手',
    skillName: '见微知著',
    skillDesc: '每当你打出「破译」查验传递中的密电，立即额外摸 1 张牌！',
    blackDeathLimit: 3,
    drawPerTurn: 2,
  },
  {
    id: 'bai_xiaonian',
    name: '机要秘书',
    codename: '幕后耳目',
    skillName: '左右逢源',
    skillDesc: '每当你接收一张红色或蓝色真情报时，立即额外摸 1 张牌！',
    blackDeathLimit: 3,
    drawPerTurn: 2,
  },
  {
    id: 'wang_tianxiang',
    name: '特派员',
    codename: '铁壁硬汉',
    skillName: '绝处逢生',
    skillDesc: '你的阵亡底线提升至 4 张黑情报（比普通人多扛 1 张致命假情报）！',
    blackDeathLimit: 4,
    drawPerTurn: 2,
  },
  {
    id: 'liu_ye',
    name: '黑市掮客',
    codename: '双面线人',
    skillName: '八面玲珑',
    skillDesc: '每当你接收任意颜色（含黑情报）的情报时，立即摸 1 张手牌！',
    blackDeathLimit: 3,
    drawPerTurn: 2,
  },
] as const;

export const FENGSHENG_CHARACTER_BY_ID: Record<FengshengCharacterId, FengshengCharacterDef> =
  Object.fromEntries(FENGSHENG_CHARACTERS.map((c) => [c.id, c])) as Record<
    FengshengCharacterId,
    FengshengCharacterDef
  >;

export const FENGSHENG_FACTION_META: Record<
  FengshengFaction,
  { name: string; goal: string }
> = {
  red: {
    name: '潜伏战线（红方）',
    goal: '任意红方特工面前集齐 3 张红色真情报，全体红方胜利！',
  },
  blue: {
    name: '军情处（蓝方）',
    goal: '任意蓝方特工面前集齐 3 张蓝色真情报，全体蓝方胜利！',
  },
  green: {
    name: '机密独狼（绿方）',
    goal: '独立完成个人机密任务：集齐 4 张红蓝真情报，或存活并见证 2 名玩家阵亡！',
  },
};

export const FENGSHENG_ACTION_META: Record<
  FengshengActionKind,
  { name: string; timing: 'ACTION' | 'TRANSIT'; desc: string }
> = {
  probe: {
    name: '试探',
    timing: 'ACTION',
    desc: '行动阶段使用：指定一名存活玩家，秘密查明其真实阵营（红 / 蓝 / 绿）！',
  },
  lock: {
    name: '锁定',
    timing: 'ACTION',
    desc: '行动阶段使用：给一名存活玩家贴上锁定标记，下一张传到他面前的密电他必须接收！',
  },
  divert: {
    name: '调虎离山',
    timing: 'ACTION',
    desc: '行动阶段使用：让一名玩家被下一张传递的密电直接跳过（无法接收）！',
  },
  burn: {
    name: '烧毁',
    timing: 'ACTION',
    desc: '行动阶段使用：销毁任意一名玩家面前已接收的 1 张黑色假情报！',
  },
  decrypt: {
    name: '破译',
    timing: 'TRANSIT',
    desc: '传情报时使用：立即秘密偷看当前正在传递的暗文密电真实颜色与功能！',
  },
  intercept: {
    name: '截获',
    timing: 'TRANSIT',
    desc: '传情报时使用：无视顺位立刻强行拦截并接收当前正在传递的情报！',
  },
  transfer: {
    name: '转移',
    timing: 'TRANSIT',
    desc: '情报到达你面前时使用：立刻将该情报改道传给另一名指定的存活玩家！',
  },
};

export interface FengshengCard {
  id: string;
  color: FengshengIntelColor;
  delivery: FengshengDelivery;
  action: FengshengActionKind;
}

/**
 * Generates a balanced 72-card official-style Fengsheng espionage deck:
 * - 24 Red Intel, 24 Blue Intel, 24 Black Intel (plus optional urgent_telegraph extras)
 * - Balanced across doc (文本暗传), telegraph (直达单人), open (明文公开)
 * - Balanced across all 7 iconic spy action skills
 */
export function createFengshengDeck(urgentTelegraph = false): FengshengCard[] {
  const deck: FengshengCard[] = [];
  let seq = 1;

  const pushSpec = (
    color: FengshengIntelColor,
    delivery: FengshengDelivery,
    action: FengshengActionKind,
    count: number,
  ) => {
    for (let i = 0; i < count; i += 1) {
      deck.push({
        id: `fs_${color}_${delivery}_${action}_${seq}`,
        color,
        delivery,
        action,
      });
      seq += 1;
    }
  };

  // Red Intel (24 cards)
  pushSpec('red', 'doc', 'probe', 3);
  pushSpec('red', 'doc', 'lock', 3);
  pushSpec('red', 'doc', 'divert', 2);
  pushSpec('red', 'doc', 'decrypt', 2);
  pushSpec('red', 'telegraph', 'intercept', 3);
  pushSpec('red', 'telegraph', 'transfer', 3);
  pushSpec('red', 'telegraph', 'burn', 2);
  pushSpec('red', 'open', 'probe', 2);
  pushSpec('red', 'open', 'lock', 2);
  pushSpec('red', 'open', 'burn', 2);

  // Blue Intel (24 cards)
  pushSpec('blue', 'doc', 'probe', 3);
  pushSpec('blue', 'doc', 'lock', 3);
  pushSpec('blue', 'doc', 'divert', 2);
  pushSpec('blue', 'doc', 'decrypt', 2);
  pushSpec('blue', 'telegraph', 'intercept', 3);
  pushSpec('blue', 'telegraph', 'transfer', 3);
  pushSpec('blue', 'telegraph', 'burn', 2);
  pushSpec('blue', 'open', 'probe', 2);
  pushSpec('blue', 'open', 'lock', 2);
  pushSpec('blue', 'open', 'burn', 2);

  // Black Intel (24 cards — lethal traps!)
  pushSpec('black', 'doc', 'lock', 4);
  pushSpec('black', 'doc', 'divert', 3);
  pushSpec('black', 'doc', 'probe', 3);
  pushSpec('black', 'doc', 'decrypt', 2);
  pushSpec('black', 'telegraph', 'transfer', 3);
  pushSpec('black', 'telegraph', 'intercept', 3);
  pushSpec('black', 'telegraph', 'burn', 2);
  pushSpec('black', 'open', 'lock', 2);
  pushSpec('black', 'open', 'divert', 2);

  if (urgentTelegraph) {
    // Urgent Telegraph DLC: adds 6 high-tension extra lethal & counter cards
    pushSpec('black', 'telegraph', 'lock', 2);
    pushSpec('black', 'open', 'transfer', 2);
    pushSpec('red', 'telegraph', 'burn', 1);
    pushSpec('blue', 'telegraph', 'burn', 1);
  }

  return deck;
}

export function getFengshengFactionsForPlayerCount(
  playerCount: number,
  doubleAgentDlc = false,
): FengshengFaction[] {
  switch (playerCount) {
    case 4:
      return doubleAgentDlc
        ? ['red', 'red', 'blue', 'green']
        : ['red', 'red', 'blue', 'blue'];
    case 5:
      return ['red', 'red', 'blue', 'blue', 'green'];
    case 6:
      return ['red', 'red', 'blue', 'blue', 'green', 'green'];
    case 7:
      return ['red', 'red', 'red', 'blue', 'blue', 'blue', 'green'];
    default:
      return ['red', 'red', 'red', 'blue', 'blue', 'blue', 'green', 'green'];
  }
}
