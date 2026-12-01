export type AvalonAlignment = 'GOOD' | 'EVIL';

export type AvalonRoleId =
  | 'merlin'
  | 'percival'
  | 'loyal_servant'
  | 'assassin'
  | 'morgana'
  | 'mordred'
  | 'oberon'
  | 'minion';

export interface AvalonRoleDefinition {
  id: AvalonRoleId;
  name: string;
  englishName: string;
  alignment: AvalonAlignment;
  abilitySummary: string;
  nightVisionHint: string;
  portrait: string;
}

export const AVALON_ROLES: AvalonRoleDefinition[] = [
  {
    id: 'merlin',
    name: '梅林',
    englishName: 'Merlin',
    alignment: 'GOOD',
    abilitySummary: '蓝方核心先知。暗夜睁眼看见除莫德雷德之外的全部红方爪牙，需暗中引导好人又不被刺客识破！',
    nightVisionHint: '可见红方爪牙（莫德雷德对梅林隐身）',
    portrait: '/assets/avalon/merlin.jpg',
  },
  {
    id: 'percival',
    name: '派西维尔',
    englishName: 'Percival',
    alignment: 'GOOD',
    abilitySummary: '蓝方圣杯护卫。暗夜中同时看见梅林与莫甘娜的身影，必须透过发言与带队分辨真假梅林并护驾。',
    nightVisionHint: '同时看见梅林与莫甘娜（不知真伪）',
    portrait: '/assets/avalon/percival.jpg',
  },
  {
    id: 'loyal_servant',
    name: '亚瑟的忠臣',
    englishName: 'Loyal Servant of Arthur',
    alignment: 'GOOD',
    abilitySummary: '蓝方圆桌骑士。暗夜闭眼无特殊视野，凭借逻辑推理、投票轨迹与发言辨别奸邪，守卫圣杯成功。',
    nightVisionHint: '无特殊暗夜视野',
    portrait: '/assets/avalon/loyal_servant.jpg',
  },
  {
    id: 'assassin',
    name: '刺客',
    englishName: 'Assassin',
    alignment: 'EVIL',
    abilitySummary: '红方致命利刃。若蓝方率先完成 3 次圣杯任务，刺客可于终局现身行刺 1 名玩家，若命中梅林则红方反败为胜！',
    nightVisionHint: '与非奥伯伦红方同伴互认',
    portrait: '/assets/avalon/assassin.jpg',
  },
  {
    id: 'morgana',
    name: '莫甘娜',
    englishName: 'Morgana',
    alignment: 'EVIL',
    abilitySummary: '红方幻术女巫。在派西维尔眼中呈现为“疑似梅林”干扰蓝方视听；在无独立刺客席位时同时执掌刺杀权。',
    nightVisionHint: '与非奥伯伦红方同伴互认，并会迷惑派西维尔',
    portrait: '/assets/avalon/morgana.jpg',
  },
  {
    id: 'mordred',
    name: '莫德雷德',
    englishName: 'Mordred',
    alignment: 'EVIL',
    abilitySummary: '红方黑暗首领。完美隐藏于梅林的天眼之外，是最难被好人察觉的终极深水坏人。',
    nightVisionHint: '与非奥伯伦红方同伴互认，且对梅林隐身',
    portrait: '/assets/avalon/mordred.jpg',
  },
  {
    id: 'oberon',
    name: '奥伯伦',
    englishName: 'Oberon',
    alignment: 'EVIL',
    abilitySummary: '红方迷雾行者。孤立行动：既不认识其他红方同伴，也不会在红方互认阶段暴露给同伴，但仍会被梅林看见。',
    nightVisionHint: '完全孤立：看不见红方同伴，同伴也看不见你',
    portrait: '/assets/avalon/oberon.jpg',
  },
  {
    id: 'minion',
    name: '莫德雷德的爪牙',
    englishName: 'Minion of Mordred',
    alignment: 'EVIL',
    abilitySummary: '红方圆桌叛徒。暗夜与同阵营同伴互认（奥伯伦除外），需掩护同伙上车并伺机投出任务失败牌。',
    nightVisionHint: '与非奥伯伦红方同伴互认',
    portrait: '/assets/avalon/minion.jpg',
  },
];

export const AVALON_ROLE_BY_ID: Record<AvalonRoleId, AvalonRoleDefinition> =
  AVALON_ROLES.reduce(
    (acc, role) => {
      acc[role.id] = role;
      return acc;
    },
    {} as Record<AvalonRoleId, AvalonRoleDefinition>,
  );

export interface AvalonBalanceSpec {
  good: number;
  evil: number;
  questTeamSizes: [number, number, number, number, number];
  quest4RequiresTwoFails: boolean;
}

export const AVALON_BALANCE_TABLE: Record<number, AvalonBalanceSpec> = {
  5: {
    good: 3,
    evil: 2,
    questTeamSizes: [2, 3, 2, 3, 3],
    quest4RequiresTwoFails: false,
  },
  6: {
    good: 4,
    evil: 2,
    questTeamSizes: [2, 3, 4, 3, 4],
    quest4RequiresTwoFails: false,
  },
  7: {
    good: 4,
    evil: 3,
    questTeamSizes: [2, 3, 3, 4, 4],
    quest4RequiresTwoFails: true,
  },
  8: {
    good: 5,
    evil: 3,
    questTeamSizes: [3, 4, 4, 5, 5],
    quest4RequiresTwoFails: true,
  },
  9: {
    good: 6,
    evil: 3,
    questTeamSizes: [3, 4, 4, 5, 5],
    quest4RequiresTwoFails: true,
  },
  10: {
    good: 6,
    evil: 4,
    questTeamSizes: [3, 4, 4, 5, 5],
    quest4RequiresTwoFails: true,
  },
};
