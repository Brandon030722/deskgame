import type { GameDlcMetadata } from '../../platform/models.js';
import type {
  CharacterAbility,
  CharacterId,
  LifeboatCharacterDef,
  NavigationCard,
  ProvisionCard,
} from './cards.js';

export const LIFEBOAT_DLC_IDS = [
  'cannibalism',
  'liquid_courage',
  'weather_deck',
  'sharks_variant',
] as const;

export type LifeboatDlcId = (typeof LIFEBOAT_DLC_IDS)[number];

export const LIFEBOAT_DLCS: readonly GameDlcMetadata[] = [
  {
    dlcId: 'cannibalism',
    name: '食人扩展（Cannibalism）',
    description: '新增第 7 名角色哈特医生（医疗包可重复使用）、人吃人分食卡牌及专属航行牌，人数上限 +1。',
    defaultEnabled: false,
    maxPlayersDelta: 1,
  },
  {
    dlcId: 'liquid_courage',
    name: '借酒壮胆（Liquid Courage）',
    description: '新增第 8 名角色黄夫人（蹭水蹭酒）、3 张烈酒（战力 +3 但日终必渴）及专属航行牌，人数上限 +1。',
    defaultEnabled: false,
    maxPlayersDelta: 1,
  },
  {
    dlcId: 'weather_deck',
    name: '天气甲板（Weather Deck）',
    description: '新增 10 张每日海洋天气牌，动态改变当天落水、口渴、交易与战斗规则。',
    defaultEnabled: false,
  },
  {
    dlcId: 'sharks_variant',
    name: '嗜血狂鲨变体（Sharks Rule）',
    description: '有人落海死亡或打出鲨鱼饵会在海域留下鲨鱼标记，直至见鸟驶离前每次落水都会遭鲨鱼围攻！',
    defaultEnabled: false,
  },
] as const;

export interface LifeboatDlcCharacterDef extends LifeboatCharacterDef {
  dlcId: LifeboatDlcId;
}

export const LIFEBOAT_DLC_CHARACTERS: readonly LifeboatDlcCharacterDef[] = [
  {
    id: 'madame_wong',
    name: '黄夫人',
    englishName: 'Madame Wong',
    size: 3,
    survivalPoints: 9,
    seatOrder: 1, // Sits near bow
    ability: 'SHARED_DRINK' as CharacterAbility,
    abilityDescription: '借花献佛：他人喝水时若口渴同步免费解渴；他人喝酒时可免费蹭酒获得 +3 战力与宿醉',
    dlcId: 'liquid_courage',
  },
  {
    id: 'dr_harter',
    name: '哈特医生',
    englishName: 'Dr. Harter',
    size: 4,
    survivalPoints: 8,
    seatOrder: 3,
    ability: 'REUSABLE_MEDKIT' as CharacterAbility,
    abilityDescription: '妙手回春：自己使用医疗包治疗后不弃置，而是保留在面前可重复使用',
    dlcId: 'cannibalism',
  },
] as const;

export const LIFEBOAT_CANNIBALISM_PROVISIONS: readonly ProvisionCard[] = [
  {
    id: 'lb_p_dlc_can_01',
    kind: 'cannibalism',
    name: '人吃人',
    combatBonus: 0,
    treasurePoints: 0,
    canEquip: false,
    singleUseInCombat: false,
    description: '消耗行动分食船上一具尸体：所有清醒角色恢复 1 点伤害（任何清醒者可发起战斗阻止）',
  },
  {
    id: 'lb_p_dlc_can_02',
    kind: 'medical_kit',
    name: '医疗包（扩展）',
    combatBonus: 0,
    treasurePoints: 0,
    canEquip: true,
    singleUseInCombat: false,
    description: '特殊行动：使用后弃置（哈特医生除外），为任一存活角色恢复 1 点伤害',
  },
] as const;

export const LIFEBOAT_LIQUID_COURAGE_PROVISIONS: readonly ProvisionCard[] = [
  {
    id: 'lb_p_dlc_lc_01',
    kind: 'liquid_courage',
    name: '借酒壮胆（朗姆酒）',
    combatBonus: 0,
    treasurePoints: 0,
    canEquip: true,
    singleUseInCombat: false,
    description: '每回合限喝一次：本回合战斗战力临时 +3，但航行阶段必定额外产生 1 点口渴',
  },
  {
    id: 'lb_p_dlc_lc_02',
    kind: 'liquid_courage',
    name: '借酒壮胆（威士忌）',
    combatBonus: 0,
    treasurePoints: 0,
    canEquip: true,
    singleUseInCombat: false,
    description: '每回合限喝一次：本回合战斗战力临时 +3，但航行阶段必定额外产生 1 点口渴',
  },
  {
    id: 'lb_p_dlc_lc_03',
    kind: 'liquid_courage',
    name: '借酒壮胆（白兰地）',
    combatBonus: 0,
    treasurePoints: 0,
    canEquip: true,
    singleUseInCombat: false,
    description: '每回合限喝一次：本回合战斗战力临时 +3，但航行阶段必定额外产生 1 点口渴',
  },
] as const;

export const LIFEBOAT_CANNIBALISM_NAVIGATION: readonly NavigationCard[] = [
  {
    id: 'lb_nav_dlc_can_01',
    title: '医者仁心与海鸥',
    birdDelta: 1,
    overboard: ['dr_harter'],
    thirstyCharacters: ['captain'],
    rowerThirst: true,
    fighterThirst: false,
  },
  {
    id: 'lb_nav_dlc_can_02',
    title: '绝望饥荒',
    birdDelta: 0,
    overboard: ['first_mate'],
    thirstyCharacters: ['dr_harter', 'kid'],
    rowerThirst: true,
    fighterThirst: true,
  },
  {
    id: 'lb_nav_dlc_can_03',
    title: '血色黄昏',
    birdDelta: 1,
    overboard: [],
    thirstyCharacters: ['dr_harter', 'lady_lauren'],
    rowerThirst: false,
    fighterThirst: true,
  },
  {
    id: 'lb_nav_dlc_can_04',
    title: '医疗箱漂流',
    birdDelta: 0,
    overboard: ['dr_harter', 'sir_stephen'],
    thirstyCharacters: ['frenchy'],
    rowerThirst: false,
    fighterThirst: false,
  },
] as const;

export const LIFEBOAT_LIQUID_COURAGE_NAVIGATION: readonly NavigationCard[] = [
  {
    id: 'lb_nav_dlc_lc_01',
    title: '醉卧海面',
    birdDelta: 1,
    overboard: ['madame_wong'],
    thirstyCharacters: ['sir_stephen'],
    rowerThirst: false,
    fighterThirst: true,
  },
  {
    id: 'lb_nav_dlc_lc_02',
    title: '烈酒助兴',
    birdDelta: 0,
    overboard: ['captain'],
    thirstyCharacters: ['madame_wong', 'kid'],
    rowerThirst: true,
    fighterThirst: false,
  },
  {
    id: 'lb_nav_dlc_lc_03',
    title: '东方商船残影',
    birdDelta: 1,
    overboard: [],
    thirstyCharacters: ['madame_wong', 'frenchy'],
    rowerThirst: true,
    fighterThirst: false,
  },
  {
    id: 'lb_nav_dlc_lc_04',
    title: '宿醉风浪',
    birdDelta: 0,
    overboard: ['madame_wong', 'first_mate'],
    thirstyCharacters: ['lady_lauren'],
    rowerThirst: true,
    fighterThirst: true,
  },
] as const;

export type WeatherEffectId =
  | 'BECALMED'
  | 'HEATWAVE'
  | 'RAINSTORM'
  | 'ROUGH_SEAS'
  | 'DENSE_FOG'
  | 'TAILWIND'
  | 'CABIN_FEVER'
  | 'CALM_WATERS'
  | 'ICY_GALE'
  | 'SHARKS_CIRCLING';

export interface WeatherCard {
  id: string;
  effect: WeatherEffectId;
  name: string;
  description: string;
}

export const LIFEBOAT_WEATHER_CARDS: readonly WeatherCard[] = [
  {
    id: 'lb_w_01',
    effect: 'BECALMED',
    name: '赤道无风',
    description: '风浪全无：今日禁止执行“划船”行动。',
  },
  {
    id: 'lb_w_02',
    effect: 'HEATWAVE',
    name: '酷暑热浪',
    description: '烈日炎炎：航行阶段所有在船存活角色额外增加 1 点口渴。',
  },
  {
    id: 'lb_w_03',
    effect: 'RAINSTORM',
    name: '甘霖暴雨',
    description: '天降淡水：航行阶段全员免除所有口渴伤害（含宿醉）。',
  },
  {
    id: 'lb_w_04',
    effect: 'ROUGH_SEAS',
    name: '怒涛骇浪',
    description: '大浪拍击：今日所有执行过“划船”的角色在航行阶段一并判定落水！',
  },
  {
    id: 'lb_w_05',
    effect: 'DENSE_FOG',
    name: '伸手难见浓雾',
    description: '视野受阻：今日禁止交易，且盲抢他人手牌不会触发战斗！',
  },
  {
    id: 'lb_w_06',
    effect: 'TAILWIND',
    name: '顺风扬帆',
    description: '全速前进：划船时多抽 1 张航行卡；若今日航行卡出现飞鸟（+1），额外再记 1 只飞鸟！',
  },
  {
    id: 'lb_w_07',
    effect: 'CABIN_FEVER',
    name: '船舱躁狂',
    description: '群情激愤：今日战斗败方所有人承受 2 点伤害（而非 1 点）。',
  },
  {
    id: 'lb_w_08',
    effect: 'CALM_WATERS',
    name: '风平浪静',
    description: '平稳航行：今日航行阶段忽略所有落水判定。',
  },
  {
    id: 'lb_w_09',
    effect: 'ICY_GALE',
    name: '刺骨寒风',
    description: '严寒刺骨：补给阶段少摸 1 张牌（至少 1 张），且溺水伤害 +1。',
  },
  {
    id: 'lb_w_10',
    effect: 'SHARKS_CIRCLING',
    name: '群鲨环伺',
    description: '背鳍出没：今日凡有人落水，直接视为额外触发 1 次鲨鱼攻击（全员水中额外 +1 伤）。',
  },
] as const;

export const LIFEBOAT_WEATHER_BY_ID: Readonly<Record<string, WeatherCard>> = Object.fromEntries(
  LIFEBOAT_WEATHER_CARDS.map((w) => [w.id, w]),
);

export const ALL_LIFEBOAT_PROVISION_CARDS: readonly ProvisionCard[] = [
  ...LIFEBOAT_CANNIBALISM_PROVISIONS,
  ...LIFEBOAT_LIQUID_COURAGE_PROVISIONS,
];

export type AnyLifeboatCharacterId = CharacterId;
