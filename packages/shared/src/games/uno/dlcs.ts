import type { GameDlcMetadata } from '../../platform/models.js';

export type UnoDlcId = 'stacking' | 'seven_zero' | 'jump_in' | 'no_mercy';

export const UNO_DLCS: GameDlcMetadata[] = [
  {
    dlcId: 'stacking',
    name: '火力叠加（+2 / +4 叠伤）',
    description:
      '遭遇 +2 时可打出 +2 或 +4 累加传给下家，遭遇 +4 时可打出 +4 继续加码，引爆全场尖叫！',
    defaultEnabled: true,
  },
  {
    dlcId: 'seven_zero',
    name: '7-0 换牌风暴（Seven-O）',
    description:
      '打出数字 7 指定一名对手互换全部手牌；打出数字 0 全桌手牌沿当前出牌方向整体顺移！',
    defaultEnabled: false,
  },
  {
    dlcId: 'jump_in',
    name: '极速抢打（Jump-In）',
    description:
      '非你回合也能随时抢打与牌桌顶牌“颜色和图案完全一致”的手牌，回合立刻跳到你身后继续！',
    defaultEnabled: false,
  },
  {
    dlcId: 'no_mercy',
    name: '无情摸到底（含 25 张爆牌）',
    description:
      '无牌可出时将连续抽牌直到摸出可打的牌（单次上限 5 张），手牌累计达到 25 张即爆牌出局！',
    defaultEnabled: false,
  },
];

export const UNO_DLC_BY_ID: Record<UnoDlcId, GameDlcMetadata> = Object.fromEntries(
  UNO_DLCS.map((d) => [d.dlcId, d]),
) as Record<UnoDlcId, GameDlcMetadata>;
