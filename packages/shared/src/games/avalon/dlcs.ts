import type { GameDlcMetadata } from '../../platform/models.js';

export type AvalonDlcId =
  | 'percival_morgana'
  | 'mordred_oberon'
  | 'lady_of_the_lake'
  | 'excalibur';

export const AVALON_DLCS: GameDlcMetadata[] = [
  {
    dlcId: 'percival_morgana',
    name: '派西维尔与莫甘娜（真假梅林）',
    description:
      '蓝方加入可见梅林与莫甘娜双影的【派西维尔】，红方加入伪装成梅林干扰视听的【莫甘娜】。',
    defaultEnabled: false,
  },
  {
    dlcId: 'mordred_oberon',
    name: '莫德雷德与奥伯伦（暗影迷雾）',
    description:
      '红方首领【莫德雷德】对梅林完全隐身；7 人及以上（或特定组合）加入孤立潜伏的【奥伯伦】，敌我双方均互不认识。',
    defaultEnabled: false,
  },
  {
    dlcId: 'lady_of_the_lake',
    name: '湖上夫人（阵营查验）',
    description:
      '自第 2/3/4 轮圣杯任务结束后（未分胜负时），持有湖上夫人的玩家可秘密查验 1 名尚未持过该信物的玩家阵营，随后将信物移交给他。',
    defaultEnabled: false,
  },
  {
    dlcId: 'excalibur',
    name: '王者之剑（圣剑改票）',
    description:
      '每次发车时队长须将王者之剑授予另一名出征队员；任务牌收齐后持剑者可秘密偷看并反转其中 1 名队友的圣杯任务结果！',
    defaultEnabled: false,
  },
];
