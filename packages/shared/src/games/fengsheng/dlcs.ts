import type { GameDlcMetadata } from '../../platform/models.js';

export type FengshengDlcId = 'urgent_telegraph' | 'secret_character' | 'double_agent';

export const FENGSHENG_DLCS: GameDlcMetadata[] = [
  {
    dlcId: 'urgent_telegraph',
    name: '加急电报（高能暗杀包）',
    description:
      '牌库额外加入高危黑色直达/明文密电与救命烧毁牌；每当你的密电导致一名对手集满黑情报阵亡时，你额外摸 2 张手牌！',
    defaultEnabled: true,
  },
  {
    dlcId: 'secret_character',
    name: '潜伏角色（暗置技能）',
    description:
      '进阶谍战模式：所有特工角色开局背面潜伏隐藏，你可以选择在关键时刻主动「亮明角色」发动专属特工技能！',
    defaultEnabled: false,
  },
  {
    dlcId: 'double_agent',
    name: '双面密令（4人局独狼变体）',
    description:
      '4 人局也可启用神秘「绿方机密独狼」（2 红 1 蓝 1 绿变阵），让小人数局同样充满猜忌与反水博弈！',
    defaultEnabled: false,
  },
];

export const FENGSHENG_DLC_BY_ID: Record<FengshengDlcId, GameDlcMetadata> = Object.fromEntries(
  FENGSHENG_DLCS.map((d) => [d.dlcId, d]),
) as Record<FengshengDlcId, GameDlcMetadata>;
