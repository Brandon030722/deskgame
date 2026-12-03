import { lazy, type ComponentType } from 'react';
import type { GameClientPlugin, GameStageProps } from './types';

const SplendorStageLazy = lazy(async () => {
  const m = await import('./splendor/SplendorStage');
  return { default: m.SplendorStage };
}) as unknown as ComponentType<GameStageProps<unknown, unknown>>;

const LifeboatStageLazy = lazy(async () => {
  const m = await import('./lifeboat/LifeboatStage');
  return { default: m.LifeboatStage };
}) as unknown as ComponentType<GameStageProps<unknown, unknown>>;

const AvalonStageLazy = lazy(async () => {
  const m = await import('./avalon/AvalonStage');
  return { default: m.AvalonStage };
}) as unknown as ComponentType<GameStageProps<unknown, unknown>>;

const UnoStageLazy = lazy(async () => {
  const m = await import('./uno/UnoStage');
  return { default: m.UnoStage };
}) as unknown as ComponentType<GameStageProps<unknown, unknown>>;

const CatanStageLazy = lazy(async () => {
  const m = await import('./catan/CatanStage');
  return { default: m.CatanStage };
}) as unknown as ComponentType<GameStageProps<unknown, unknown>>;

const FengshengStageLazy = lazy(async () => {
  const m = await import('./fengsheng/FengshengStage');
  return { default: m.FengshengStage };
}) as unknown as ComponentType<GameStageProps<unknown, unknown>>;

export const GAME_CLIENT_REGISTRY: Record<string, GameClientPlugin> = {
  splendor: {
    gameId: 'splendor',
    displayName: '宝石商人',
    StageComponent: SplendorStageLazy,
    quickPhrases: ['手下留情别抢那张卡！', '这回合先把贵族抢走～', '谁敢在我头上放要塞！'],
  },
  lifeboat: {
    gameId: 'lifeboat',
    displayName: '怒海求生',
    StageComponent: LifeboatStageLazy,
    quickPhrases: ['给一口水喝求求了！', '别抢我，我是好人！', '大家一起把船头掀翻！', '让个座行不行～'],
  },
  avalon: {
    gameId: 'avalon',
    displayName: '阿瓦隆',
    StageComponent: AvalonStageLazy,
    quickPhrases: [
      '我是铁好人，请把圣杯交给我！',
      '刚才那车绝对有鬼，谁投的赞成？',
      '派西维尔保驾，别让真梅林暴露！',
      '王者之剑慎重挥出，小心被坏人带节奏！',
    ],
  },
  uno: {
    gameId: 'uno',
    displayName: 'UNO! 优诺',
    StageComponent: UnoStageLazy,
    quickPhrases: [
      'UNO! 别抓我呀！',
      '吃我一记 +4 变色大礼包！',
      '求求别再叠 +2 了！！',
      '反转反转，回旋镖来咯～',
    ],
  },
  catan: {
    gameId: 'catan',
    displayName: '卡坦岛',
    StageComponent: CatanStageLazy,
    quickPhrases: [
      '谁有多余的小麦或矿石？换换！',
      '别把强盗放我家 6 号地块求求了！',
      '这波最长道路我志在必得！',
      '1 羊换 1 砖，童叟无欺～',
    ],
  },
  fengsheng: {
    gameId: 'fengsheng',
    displayName: '风声',
    StageComponent: FengshengStageLazy,
    quickPhrases: [
      '这份暗电绝对是好东西，信我别放行！',
      '谁敢锁定我，小心我手里攥着转移！',
      '刚试探过，他十有八九是老鬼！',
      '黑情报满天飞，有人要收尸啦～',
    ],
  },
};
