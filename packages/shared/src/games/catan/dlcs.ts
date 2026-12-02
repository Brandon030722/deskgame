import type { GameDlcMetadata } from '../../platform/models.js';

export type CatanDlcId = 'friendly_robber' | 'harbormaster' | 'welfare';

export const CATAN_DLCS: GameDlcMetadata[] = [
  {
    dlcId: 'friendly_robber',
    name: '友善强盗（开局新手保护）',
    description:
      '官方温和开局变体：强盗不能放置在仅有 2 分的玩家的相邻地块上（若全桌其他玩家皆为 2 分，则可将强盗放回沙漠），防止开局就被卡死！',
    defaultEnabled: true,
  },
  {
    dlcId: 'harbormaster',
    name: '港口霸主（《商人与蛮族》+2 分奖杯）',
    description:
      '沿海贸易扩展：在港口顶点建造村庄记 1 点港口分、升级城市记 2 点；率先达到 3 点港口分的玩家赢得【港口霸主 +2 胜利点】（被超越时易主）！',
    defaultEnabled: false,
  },
  {
    dlcId: 'welfare',
    name: '卡坦福利（官方非酋保底金币）',
    description:
      '官方《商人与蛮族》温和机制：任意非 7 掷骰轮次若你颗粒无收（产出为 0），自动获得 1 枚福利金币；自己回合内可随时消耗 2 枚金币兑换 1 张任意资源！',
    defaultEnabled: false,
  },
];

export const CATAN_DLC_BY_ID: Record<CatanDlcId, GameDlcMetadata> = Object.fromEntries(
  CATAN_DLCS.map((d) => [d.dlcId, d]),
) as Record<CatanDlcId, GameDlcMetadata>;
