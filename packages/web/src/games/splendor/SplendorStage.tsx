import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  Bookmark,
  Check,
  Crown,
  Gem,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import {
  GEM_COLORS,
  resolveUserAvatar,
  SPLENDOR_TRADING_POSTS,
  TOKEN_COLORS,
  type CardTier,
  type DevelopmentCard,
  type GemColor,
  type OrientCard,
  type SplendorCardAny,
  type SplendorCommand,
  type SplendorPlayerPublicView,
  type SplendorPlayerView,
  type TokenColor,
} from '@deskgame/shared';
import { tip } from '../../design/GameTooltip';
import { FacetedGemIcon, GEM_META, GemCoinToken, StrongholdTowerIcon } from '../../design/GemIcons';
import { OjoButton } from '../../design/OjoControls';
import {
  HeaterShieldBadge,
  OrnateCornerBrackets,
  SwallowtailButton,
} from '../../design/TactilePrimitives';
import { modalRevealVariants, OJO_SPRING } from '../../design/ojoMotion';
import { useEventQueueStore } from '../../stores/useEventQueueStore';
import { useUiDraftStore } from '../../stores/useUiDraftStore';
import type { GameStageProps } from '../types';

type MarketOrReservedCard =
  | ({ deckType: 'BASE' } & DevelopmentCard)
  | ({ deckType: 'ORIENT' } & OrientCard);

const SPLENDOR_GEM_ART: Record<GemColor, string> = {
  white: '/assets/splendor/art_white.jpg',
  blue: '/assets/splendor/art_blue.jpg',
  green: '/assets/splendor/art_green.jpg',
  red: '/assets/splendor/art_red.jpg',
  black: '/assets/splendor/art_black.jpg',
};

function getCardArtUrl(
  tier: CardTier,
  deckType: 'BASE' | 'ORIENT',
  bonus?: GemColor | null,
): string {
  if (deckType === 'ORIENT') return '/assets/splendor/orient_ship.jpg';
  if (bonus && SPLENDOR_GEM_ART[bonus]) return SPLENDOR_GEM_ART[bonus];
  if (tier === 1) return '/assets/splendor/tier1_mine.jpg';
  if (tier === 2) return '/assets/splendor/tier2_artisan.jpg';
  return '/assets/splendor/tier3_palace.jpg';
}

function describeCost(cost: Record<GemColor, number>): string {
  return (
    GEM_COLORS.filter((c) => cost[c] > 0)
      .map((c) => `${GEM_META[c].label}×${cost[c]}`)
      .join('、') || '免费'
  );
}

/**
 * Graphic Player Mat (used for EVERY player in the 4-corner UNO/斗地主 layout):
 * Displays avatar, big prestige crown, stacked physical development card columns per gem color,
 * gem chip row, reserved card miniatures, nobles/cities, and bright turn spotlight.
 */
function SplendorPlayerMat({
  player,
  avatarUrl,
  isMe,
  isActiveTurn,
  hasStrongholdsDlc,
  purchasableReservedIds,
  onSelectReservedCard,
  compact = false,
}: {
  player: SplendorPlayerPublicView;
  avatarUrl: string;
  isMe: boolean;
  isActiveTurn: boolean;
  hasStrongholdsDlc: boolean;
  purchasableReservedIds?: string[];
  onSelectReservedCard?: (card: MarketOrReservedCard) => void;
  compact?: boolean;
}) {
  // Group purchased cards by bonus color into physical stacked tabletop columns
  const cardsByColor = useMemo(() => {
    const grouped: Record<GemColor, SplendorCardAny[]> = {
      white: [],
      blue: [],
      green: [],
      red: [],
      black: [],
    };
    for (const card of player.purchasedCards) {
      if (card.bonus && grouped[card.bonus]) {
        grouped[card.bonus].push(card);
      }
    }
    return grouped;
  }, [player.purchasedCards]);

  const tokenSummary = TOKEN_COLORS.map((c) => `${GEM_META[c].label}×${player.tokens[c]}`).join(' ');
  const bonusSummary = GEM_COLORS.map((c) => `${GEM_META[c].label}+${player.bonuses[c]}`).join(' ');
  const totalChips = TOKEN_COLORS.reduce((sum, c) => sum + (player.tokens[c] ?? 0), 0);

  return (
    <motion.div
      layout
      animate={{ scale: isActiveTurn ? 1.015 : 1 }}
      transition={OJO_SPRING.slide}
      {...tip(
        `${player.name}${isMe ? '（你）' : ''} · ${player.points} 声望`,
        `筹码(${totalChips}/10)：${tokenSummary} ｜ 永久折扣：${bonusSummary} ｜ 已购 ${player.purchasedCards.length} 张发展卡 ｜ 保留 ${player.reservedCards.length} 张 ｜ 贵族 ${player.nobles.length} 位`,
        isActiveTurn ? '当前回合' : `${player.points}★`,
        'splendor',
      )}
      className={`relative rounded-2xl border-2 backdrop-blur-md transition-all ${
        isActiveTurn
          ? 'turn-spotlight-gold z-20 border-amber-300 bg-gradient-to-b from-[#341d0e]/95 to-[#1b0e06]/95'
          : isMe
            ? 'border-amber-500/60 bg-gradient-to-b from-[#23140a]/92 to-[#130a05]/94 shadow-xl'
            : 'border-amber-600/40 bg-gradient-to-b from-[#1c1008]/88 to-[#100904]/90 opacity-90 shadow-lg hover:opacity-100'
      } ${compact ? 'p-2.5' : 'px-4 py-3'}`}
    >
      <OrnateCornerBrackets variant="brass" size={compact ? 12 : 16} />

      {/* Active Turn Floating Icon Badge */}
      {isActiveTurn && (
        <motion.div
          initial={{ scale: 0.7, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="absolute -top-3.5 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1 rounded-full border-2 border-amber-100 bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 px-3 py-0.5 text-xs font-black text-stone-950 shadow-[0_0_16px_rgba(251,191,36,0.9)]"
        >
          <Zap className="h-3.5 w-3.5 animate-pulse fill-stone-950" />
          <span>{isMe ? '你的回合' : '行动中'}</span>
        </motion.div>
      )}

      {/* Top Row: Avatar + Name + Big Prestige Shield + Nobles/Cities/Strongholds */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="relative shrink-0">
            <img
              src={avatarUrl}
              alt={player.name}
              className={`rounded-full object-cover shadow-md ${
                isActiveTurn
                  ? 'border-2 border-yellow-200 ring-2 ring-amber-400/80'
                  : 'border-2 border-amber-400/70'
              } ${compact ? 'h-10 w-10' : 'h-12 w-12'}`}
            />
            {isActiveTurn && (
              <span className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 animate-ping rounded-full bg-amber-300" />
            )}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span
                className={`truncate font-black text-amber-50 ${
                  compact ? 'max-w-[120px] text-sm' : 'max-w-[170px] text-base'
                }`}
              >
                {player.name}
              </span>
              {player.nobles.length > 0 && (
                <div className="flex items-center gap-0.5">
                  {player.nobles.map((n) => (
                    <span
                      key={n.id}
                      {...tip(`已获贵族：${n.name}`, `+${n.points} 声望分`, `+${n.points}`, 'splendor')}
                      className="flex h-6 w-6 items-center justify-center rounded border border-amber-300 bg-amber-500/30 font-mono text-xs font-black text-amber-200"
                    >
                      ♛
                    </span>
                  ))}
                </div>
              )}
              {player.cities.length > 0 && (
                <span className="flex h-6 w-6 items-center justify-center rounded border border-yellow-200 bg-yellow-400/30 text-xs">
                  🏰
                </span>
              )}
              {hasStrongholdsDlc && (
                <span
                  {...tip(`剩余要塞：${player.remainingStrongholds}`, '用于锁定市场牌或拆除对手要塞。', undefined, 'splendor')}
                  className="inline-flex items-center gap-0.5 rounded bg-black/50 px-1.5 py-0.5 font-mono text-xs font-black text-amber-200"
                >
                  <StrongholdTowerIcon size={14} />
                  {player.remainingStrongholds}
                </span>
              )}
            </div>

            {/* Graphic Gem Chips Row (6 colored faceted gems + counts) */}
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              {TOKEN_COLORS.map((c) => {
                const count = player.tokens[c] ?? 0;
                return (
                  <div
                    key={c}
                    {...tip(
                      `${player.name} 的${GEM_META[c].label}筹码`,
                      `当前手持 ${count} 枚${GEM_META[c].label}筹码。`,
                      `×${count}`,
                      'splendor',
                    )}
                    className={`flex items-center gap-1 rounded-full border px-2 py-0.5 ${
                      count > 0
                        ? 'border-amber-400/60 bg-black/70 text-amber-50'
                        : 'border-white/15 bg-black/35 opacity-55'
                    }`}
                  >
                    <FacetedGemIcon color={c} size={compact ? 15 : 18} />
                    <span className="font-mono text-xs font-black leading-none">{count}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Big Prestige Crown Score Shield */}
        <HeaterShieldBadge
          variant={isActiveTurn ? 'gold' : 'crimson'}
          className={compact ? 'h-11 w-11 shrink-0 text-sm' : 'h-13 w-13 shrink-0 text-base'}
        >
          <Crown className="mr-0.5 h-3.5 w-3.5" />
          {player.points}
        </HeaterShieldBadge>
      </div>

      {/* Physical Tabletop Area: 5 Stacked Development Card Columns + 3 Reserved Card Slots */}
      <div
        className={`mt-2.5 flex items-end justify-between gap-2 rounded-xl border border-amber-500/25 bg-[#0c0703]/75 px-2.5 py-2 ${
          compact ? 'min-h-[68px]' : 'min-h-[82px]'
        }`}
      >
        {/* 5 Color Columns of Stacked Purchased Development Cards */}
        <div className="flex flex-1 items-end gap-1.5 sm:gap-2">
          {GEM_COLORS.map((color) => {
            const stack = cardsByColor[color];
            const bonusCount = player.bonuses[color] ?? 0;
            const visibleCards = stack.slice(-5); // Show stacked silhouette cleanly up to 5 deep
            const cardHeight = compact ? 34 : 42;
            const stepOffset = compact ? 9 : 11;
            const stackContainerHeight =
              visibleCards.length > 0
                ? cardHeight + (visibleCards.length - 1) * stepOffset
                : cardHeight;

            return (
              <div
                key={color}
                {...tip(
                  `${player.name} 的${GEM_META[color].label}发展卡列`,
                  stack.length > 0
                    ? `共 ${stack.length} 张发展卡（永久折扣 +${bonusCount}）：` +
                      stack
                        .map((c) => `T${c.tier}(${c.points}分)`)
                        .join('、')
                    : `尚未购入${GEM_META[color].label}色发展卡（折扣 +${bonusCount}）。`,
                  `+${bonusCount}`,
                  'splendor',
                )}
                className="flex flex-1 flex-col items-center"
              >
                <div
                  className="relative w-full max-w-[44px]"
                  style={{ height: `${stackContainerHeight}px` }}
                >
                  {visibleCards.length === 0 ? (
                    <div
                      style={{
                        borderColor: `${GEM_META[color].primary}55`,
                        height: `${cardHeight}px`,
                      }}
                      className="flex w-full items-center justify-center rounded-md border border-dashed bg-black/35 opacity-40"
                    >
                      <FacetedGemIcon color={color} size={compact ? 12 : 14} />
                    </div>
                  ) : (
                    visibleCards.map((card, idx) => (
                      <div
                        key={card.id}
                        style={{
                          top: `${idx * stepOffset}px`,
                          height: `${cardHeight}px`,
                          borderColor: GEM_META[color].primary,
                          background: `linear-gradient(155deg, ${GEM_META[color].primary}40 0%, #1a0f08 70%)`,
                          zIndex: idx + 1,
                        }}
                        className="absolute inset-x-0 flex items-start justify-between rounded-md border-2 px-1 pt-0.5 shadow-[0_3px_6px_rgba(0,0,0,0.8)]"
                      >
                        <span className="font-mono text-[10px] font-black leading-none text-amber-100">
                          {card.points > 0 ? card.points : '·'}
                        </span>
                        <FacetedGemIcon color={color} size={compact ? 11 : 13} />
                      </div>
                    ))
                  )}
                </div>

                {/* Bonus Badge Underneath Each Stack */}
                <div
                  style={{
                    backgroundColor: bonusCount > 0 ? GEM_META[color].primary : '#1d120a',
                    color: bonusCount > 0 ? GEM_META[color].textColor : '#a6835c',
                    borderColor: bonusCount > 0 ? 'rgba(255,255,255,0.65)' : 'rgba(245,158,11,0.28)',
                  }}
                  className="mt-1 flex h-5 min-w-[30px] items-center justify-center rounded-sm border px-1.5 font-mono text-xs font-black shadow"
                >
                  +{bonusCount}
                </div>
              </div>
            );
          })}
        </div>

        {/* Right Side of Player Mat: 3 Visual Reserved Card Slots */}
        <div className="flex shrink-0 items-center gap-1 border-l border-amber-500/20 pl-2">
          {[0, 1, 2].map((slot) => {
            const res = player.reservedCards[slot];
            if (!res) {
              return (
                <div
                  key={slot}
                  {...tip(
                    `${player.name} 保留槽 #${slot + 1}`,
                    '空位（每位玩家最多保留 3 张发展卡）。',
                    '空',
                    'splendor',
                  )}
                  className={`flex items-center justify-center rounded-md border border-dashed border-amber-500/25 bg-black/30 text-amber-500/25 ${
                    compact ? 'h-10 w-7' : 'h-12 w-9'
                  }`}
                >
                  <Bookmark className="h-3 w-3" />
                </div>
              );
            }

            const purchasable = Boolean(
              isMe && !res.masked && purchasableReservedIds?.includes(res.card.id),
            );

            if (isMe && !res.masked && onSelectReservedCard) {
              return (
                <motion.button
                  key={slot}
                  type="button"
                  whileHover={{ y: -3, scale: 1.06 }}
                  whileTap={{ scale: 0.94 }}
                  onClick={() => onSelectReservedCard(res.card)}
                  {...tip(
                    `我的保留卡（${res.card.points}分 · ${res.card.bonus ? GEM_META[res.card.bonus].label : '特殊'}）`,
                    `费用：${describeCost(res.card.cost)}。${purchasable ? '当前已满足费用，点击可直接买下！' : '点击可查看详情。'}`,
                    purchasable ? '可购买' : '保留中',
                    'splendor',
                  )}
                  className={`relative flex flex-col items-center justify-between overflow-hidden rounded-md border-2 p-1 shadow-md ${
                    purchasable
                      ? 'border-emerald-300 bg-emerald-900/50 shadow-[0_0_10px_rgba(52,211,153,0.65)]'
                      : 'border-amber-300 bg-[#2a170c]'
                  } ${compact ? 'h-10 w-8' : 'h-12 w-10'}`}
                >
                  <span className="font-mono text-[10px] font-black leading-none text-amber-200">
                    {res.card.points > 0 ? res.card.points : '★'}
                  </span>
                  <FacetedGemIcon color={res.card.bonus ?? 'gold'} size={compact ? 14 : 16} />
                </motion.button>
              );
            }

            // Opponent reserved card (open miniature or mysterious blind card back)
            return (
              <div
                key={slot}
                {...tip(
                  res.masked
                    ? `${player.name} 的盲保卡（T${res.tier}）`
                    : `${player.name} 的明保卡（${res.card.points}分）`,
                  res.masked
                    ? `从第 ${res.tier} 级牌库顶盲保，仅对方自己可见。`
                    : `费用：${describeCost(res.card.cost)}`,
                  res.masked ? `T${res.tier}` : `${res.card.points}分`,
                  'splendor',
                )}
                className={`relative flex flex-col items-center justify-between overflow-hidden rounded-md border p-1 shadow ${
                  res.masked
                    ? 'border-amber-500/60 bg-gradient-to-b from-amber-900/60 to-[#160b05]'
                    : 'border-amber-300/80 bg-[#26140a]'
                } ${compact ? 'h-10 w-7' : 'h-12 w-9'}`}
              >
                {res.masked ? (
                  <>
                    <span className="font-mono text-[9px] font-black text-amber-300">
                      T{res.tier}
                    </span>
                    <Bookmark className="h-3.5 w-3.5 text-amber-400" />
                  </>
                ) : (
                  <>
                    <img
                      src={getCardArtUrl(res.card.tier, res.deckType, res.card.bonus)}
                      alt=""
                      className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-80"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/70 via-transparent to-black/75" />
                    <span className="relative z-10 font-mono text-[9px] font-black leading-none text-amber-200 drop-shadow">
                      {res.card.points > 0 ? res.card.points : '·'}
                    </span>
                    <span className="relative z-10">
                      <FacetedGemIcon color={res.card.bonus ?? 'gold'} size={13} />
                    </span>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}

export function SplendorStage({
  view,
  myPlayerId,
  isSpectator,
  commandPending,
  playerAvatars,
  dispatchCommand,
  onBackToShelf,
}: GameStageProps<SplendorPlayerView, SplendorCommand>) {
  const draftDiff = useUiDraftStore((s) => s.splendorDraftDiff);
  const setDraftDiff = useUiDraftStore((s) => s.setSplendorDraftDiff);
  const activeToast = useEventQueueStore((s) => s.activeToast);

  const [selectedCard, setSelectedCard] = useState<{
    card: MarketOrReservedCard;
    source: 'MARKET' | 'RESERVED';
  } | null>(null);
  const [discardDraft, setDiscardDraft] = useState<Partial<Record<TokenColor, number>>>({});

  const avail = view.availableActions;
  const isMyTurn = Boolean(
    !isSpectator &&
      avail &&
      view.pendingInteraction.expectedActors.includes(myPlayerId),
  );

  // Relative clockwise seating (like UNO / 斗地主): Me at Bottom, opponents in clockwise order
  const { myPlayer, opponents } = useMemo(() => {
    const myIdx = Math.max(
      0,
      view.players.findIndex((p) => p.id === myPlayerId),
    );
    const ordered: SplendorPlayerPublicView[] = [];
    for (let i = 0; i < view.players.length; i += 1) {
      ordered.push(view.players[(myIdx + i) % view.players.length]);
    }
    return {
      myPlayer: ordered[0],
      opponents: ordered.slice(1),
    };
  }, [view.players, myPlayerId]);

  const turnPlayer = useMemo(
    () => view.players.find((p) => p.id === view.currentTurnPlayerId),
    [view.players, view.currentTurnPlayerId],
  );

  const handleTapBankGem = (color: GemColor) => {
    if (!isMyTurn || !avail || view.phase !== 'MAIN_ACTION' || commandPending) return;

    if (draftDiff.length === 1 && draftDiff[0] === color) {
      if (avail.canTakeSameColors.includes(color)) {
        void dispatchCommand({ type: 'TAKE_SAME_GEMS', color });
        setDraftDiff([]);
      } else {
        useEventQueueStore.getState().setToast(`${GEM_META[color].label} 银行不足 4 枚`);
      }
      return;
    }

    if (draftDiff.includes(color)) {
      setDraftDiff(draftDiff.filter((c) => c !== color));
      return;
    }

    if (!avail.canTakeDifferentColors.includes(color)) return;

    if (draftDiff.length < avail.requiredDifferentCount) {
      setDraftDiff([...draftDiff, color]);
    }
  };

  const handleConfirmTakeDiff = () => {
    if (!isMyTurn || !avail || draftDiff.length === 0 || commandPending) return;
    if (draftDiff.length < avail.requiredDifferentCount) {
      useEventQueueStore
        .getState()
        .setToast(`还需再点选 ${avail.requiredDifferentCount - draftDiff.length} 种不同色宝石`);
      return;
    }
    void dispatchCommand({ type: 'TAKE_DIFFERENT_GEMS', colors: draftDiff });
    setDraftDiff([]);
  };

  const handleReserveDeckTop = (tier: CardTier, deckType: 'BASE' | 'ORIENT') => {
    if (!isMyTurn || !avail || commandPending) return;
    const allowed = avail.reservableDeckTiers.some(
      (d) => d.tier === tier && d.deckType === deckType,
    );
    if (!allowed) {
      useEventQueueStore.getState().setToast('当前无法盲保该牌堆顶牌');
      return;
    }
    void dispatchCommand({
      type: 'RESERVE_CARD',
      source: { kind: 'DECK_TOP', tier, deckType },
    });
  };

  const totalDiscardChosen = Object.values(discardDraft).reduce((s, v) => s + (v ?? 0), 0);
  const hasStrongholds = view.enabledDlcs.includes('strongholds');

  return (
    <div
      className="relative flex min-h-screen flex-col justify-between bg-[#120b07] bg-cover bg-center text-amber-50 select-none"
      style={{ backgroundImage: "url('/assets/splendor/table_bg.jpg')" }}
    >
      <div className="pointer-events-none absolute inset-0 bg-black/38" />

      {/* Minimal Graphic Header: Back + Nobles/Cities + Round/Active Avatar Badge */}
      <header className="relative z-20 border-b border-amber-500/25 bg-[#160d07]/88 px-3 py-2 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1480px] flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <SwallowtailButton
              theme="splendor"
              onClick={onBackToShelf}
              icon={<ArrowLeft className="h-3.5 w-3.5" />}
              tipTitle="返回桌游工作台"
              tipDesc="离开当前牌桌界面返回桌游工作台，牌局快照保留在服务端，随时可重连回来。"
            >
              工作台
            </SwallowtailButton>

            {/* Compact Visual Turn Emblem */}
            <div
              {...tip(
                `第 ${view.round} 轮 · ${turnPlayer?.name ?? ''}`,
                activeToast || (isMyTurn ? '现在轮到你行动！拿宝石、买卡或保留卡。' : `正在等待 ${turnPlayer?.name ?? ''} 行动...`),
                `R${view.round}`,
                'splendor',
              )}
              className={`ticket-notch flex items-center gap-2 border px-2.5 py-1 text-xs font-black ${
                isMyTurn
                  ? 'border-amber-300 bg-amber-400/25 text-amber-100 shadow-[0_0_12px_rgba(251,191,36,0.45)]'
                  : 'border-amber-500/35 bg-black/50 text-amber-200'
              }`}
            >
              {turnPlayer && (
                <img
                  src={resolveUserAvatar(playerAvatars?.[turnPlayer.id], turnPlayer.id)}
                  alt={turnPlayer.name}
                  className="h-5 w-5 rounded-full border border-amber-300 object-cover"
                />
              )}
              <span className="font-mono text-amber-300">R{view.round}</span>
              {activeToast && <span className="max-w-[180px] truncate text-[11px]">{activeToast}</span>}
            </div>
          </div>

          {/* Center: Graphic Nobles or Cities Tiles */}
          <div data-tour="splendor-nobles" className="flex flex-wrap items-center justify-center gap-2">
            {view.cities.length > 0
              ? view.cities.map((city) => {
                  const reqText = GEM_COLORS.filter((c) => (city.requirements[c] ?? 0) > 0)
                    .map((c) => `${GEM_META[c].label}折扣×${city.requirements[c]}`)
                    .join('、');
                  return (
                    <div
                      key={city.id}
                      {...tip(
                        `繁华之城：${city.name}`,
                        `达到 ${city.minPoints} 声望并凑齐「${reqText}」折扣即可夺城触发终局。`,
                        `${city.minPoints}分`,
                        'splendor',
                      )}
                      className="ticket-notch relative flex h-12 cursor-default items-center gap-1.5 border border-amber-400/70 bg-[#2a190e] pr-2 shadow-lg"
                    >
                      <img
                        src="/assets/splendor/tier3_palace.jpg"
                        alt={city.name}
                        className="h-full w-10 object-cover"
                      />
                      <HeaterShieldBadge variant="gold" className="h-7 w-6 text-[11px]">
                        {city.minPoints}
                      </HeaterShieldBadge>
                      <div className="flex gap-1">
                        {GEM_COLORS.map((c) => {
                          const req = city.requirements[c] ?? 0;
                          if (!req) return null;
                          return (
                            <span
                              key={c}
                              style={{ backgroundColor: GEM_META[c].primary, color: GEM_META[c].textColor }}
                              className="flex h-5 w-3.5 items-center justify-center rounded-sm border border-white/45 font-mono text-[10px] font-black"
                            >
                              {req}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              : view.nobles.map((noble) => {
                  const reqText = GEM_COLORS.filter((c) => (noble.requirements[c] ?? 0) > 0)
                    .map((c) => `${GEM_META[c].label}×${noble.requirements[c]}`)
                    .join(' + ');
                  return (
                    <div
                      key={noble.id}
                      {...tip(
                        `贵族：${noble.name}`,
                        `集齐永久折扣「${reqText}」自动拜访，赠送 +${noble.points} 声望！`,
                        `+${noble.points}分`,
                        'splendor',
                      )}
                      className="ticket-notch relative h-12 w-20 cursor-default border border-amber-400/65 bg-[#26160c] shadow-lg"
                    >
                      <img
                        src="/assets/splendor/noble_portrait.jpg"
                        alt={noble.name}
                        className="h-full w-full object-cover opacity-90"
                      />
                      <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-transparent to-black/35" />
                      <span
                        className="absolute right-1 top-0 bg-gradient-to-b from-amber-300 to-amber-500 px-1.5 pb-1 pt-0.5 font-mono text-xs font-black text-stone-950"
                        style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 80%, 0 100%)' }}
                      >
                        {noble.points}
                      </span>
                      <div className="absolute bottom-1 left-1 flex gap-0.5">
                        {GEM_COLORS.map((c) => {
                          const req = noble.requirements[c];
                          if (!req) return null;
                          return (
                            <span
                              key={c}
                              style={{ backgroundColor: GEM_META[c].primary, color: GEM_META[c].textColor }}
                              className="flex h-4 w-3.5 items-center justify-center rounded-[2px] border border-white/50 font-mono text-[10px] font-black"
                            >
                              {req}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
          </div>

          {/* Right: Trading Posts Shields (if DLC active) or Final Round Crown */}
          <div className="flex items-center gap-1.5">
            {view.enabledDlcs.includes('trading_posts') &&
              SPLENDOR_TRADING_POSTS.map((tp) => {
                const owners = view.tradingPostOwners[tp.id] ?? [];
                const mine = Boolean(myPlayer && owners.includes(myPlayer.id));
                return (
                  <div
                    key={tp.id}
                    {...tip(
                      `贸易公会：${tp.name}`,
                      `${tp.description}（当前已有 ${owners.length} 位玩家解锁）`,
                      mine ? '已解锁' : `${owners.length}人`,
                      'splendor',
                    )}
                    className="cursor-default"
                  >
                    <HeaterShieldBadge
                      variant={mine ? 'gold' : 'navy'}
                      className={`h-9 w-8 ${mine ? '' : 'opacity-60'}`}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                    </HeaterShieldBadge>
                  </div>
                );
              })}
            {view.finalRoundTriggered && (
              <span
                {...tip('末轮冲刺', '已有玩家达到 15 声望，本轮补齐同回合数后即结算胜负！', 'FINAL', 'splendor')}
                className="ticket-notch animate-pulse border border-rose-300 bg-rose-600 px-2.5 py-1 text-[11px] font-black text-white"
              >
                ★ 末轮
              </span>
            )}
          </div>
        </div>
      </header>

      {/* ==================== 4-CORNER DOUDIZHU / UNO TABLETOP ==================== */}
      <main className="relative z-10 mx-auto flex w-full max-w-[1480px] flex-1 flex-col justify-between gap-3 px-3 py-3">
        {/* TOP CORNERS: Large Opponent Player Mats (1 centered for 2P, Left+Right corners for 3P, 3 corners for 4P) */}
        <section
          data-tour="splendor-opponents"
          className={`grid gap-3 ${
            opponents.length === 1
              ? 'mx-auto w-full max-w-2xl grid-cols-1'
              : opponents.length === 2
                ? 'grid-cols-1 md:grid-cols-2 lg:gap-12'
                : 'grid-cols-1 md:grid-cols-3'
          }`}
        >
          {opponents.map((opp) => (
            <SplendorPlayerMat
              key={opp.id}
              player={opp}
              avatarUrl={resolveUserAvatar(playerAvatars?.[opp.id], opp.id)}
              isMe={false}
              isActiveTurn={view.pendingInteraction.expectedActors.includes(opp.id)}
              hasStrongholdsDlc={hasStrongholds}
              compact
            />
          ))}
        </section>

        {/* CENTER ARENA: Bank Gems Coffer + 3-Tier Market Pyramid */}
        <section className="grid grid-cols-1 items-center gap-3 lg:grid-cols-12">
          {/* Left Coffer: 6 Octagonal Bank Gems + Recessed Velvet Draft Tray */}
          <aside data-tour="splendor-bank" className="relative flex flex-col items-center gap-2.5 rounded-2xl border-2 border-amber-500/45 bg-[#1b1008]/92 p-3 shadow-2xl backdrop-blur-sm lg:col-span-3">
            <OrnateCornerBrackets variant="brass" size={16} />

            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-2">
              {TOKEN_COLORS.map((color) => {
                const isGold = color === 'gold';
                const selectable =
                  isMyTurn &&
                  view.phase === 'MAIN_ACTION' &&
                  !isGold &&
                  Boolean(
                    avail?.canTakeDifferentColors.includes(color) ||
                      (draftDiff.length === 1 &&
                        draftDiff[0] === color &&
                        avail?.canTakeSameColors.includes(color)),
                  );
                return (
                  <GemCoinToken
                    key={color}
                    color={color}
                    count={view.bank[color]}
                    disabled={isGold || (!selectable && !draftDiff.includes(color))}
                    selectedCount={draftDiff.filter((c) => c === color).length}
                    onClick={() => !isGold && handleTapBankGem(color)}
                  />
                );
              })}
            </div>

            {/* Recessed Velvet Selection Tray */}
            <div
              {...tip(
                '宝石拿取托盘',
                avail?.requiredDifferentCount
                  ? `点选 ${avail.requiredDifferentCount} 枚不同色宝石（或连点同色 2 次直拿 2 枚同色），再点绿勾确认。`
                  : '点选上方切面宝石后在此确认。',
                `${draftDiff.length}/${avail?.requiredDifferentCount ?? 3}`,
                'splendor',
              )}
              className="velvet-tray-recess flex w-full items-center justify-between gap-2 rounded-xl border border-amber-500/35 bg-[#0e0804]/95 px-2.5 py-2"
            >
              <div className="flex min-h-[30px] flex-1 items-center gap-1.5">
                {draftDiff.map((c, i) => (
                  <motion.div
                    key={`${c}-${i}`}
                    initial={{ scale: 0.4, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={OJO_SPRING.thunk}
                  >
                    <FacetedGemIcon color={c} size={26} />
                  </motion.div>
                ))}
              </div>
              {draftDiff.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDraftDiff([])}
                    {...tip('清空托盘', '放回暂选的宝石。', undefined, 'splendor')}
                    className="ticket-notch flex h-8 w-8 items-center justify-center border border-white/20 bg-black/55 text-amber-200 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.92 }}
                    onClick={handleConfirmTakeDiff}
                    {...tip('确认拿取', '提交拿取宝石指令。', '确认', 'splendor')}
                    className="ticket-notch flex h-8 w-8 items-center justify-center border border-emerald-200 bg-emerald-500 text-stone-950 shadow-[0_0_14px_rgba(16,185,129,0.65)]"
                  >
                    <Check className="h-4 w-4" />
                  </motion.button>
                </div>
              )}
            </div>

            {isMyTurn && avail?.canPass && view.phase === 'MAIN_ACTION' && (
              <OjoButton
                theme="walnut"
                disabled={commandPending}
                onClick={() => void dispatchCommand({ type: 'PASS_TURN' })}
                tipTitle="跳过本回合"
                tipDesc="当银行与卡池无合法动作时跳过当前行动。"
                className="w-full py-1.5 text-xs"
              >
                跳过
              </OjoButton>
            )}
          </aside>

          {/* Center/Right: 3-Tier Development Cards */}
          <div data-tour="splendor-market" className="space-y-2 lg:col-span-9">
            {([3, 2, 1] as CardTier[]).map((tier) => {
              const tierRow = view.market[tier];
              const hasOrient = view.enabledDlcs.includes('orient');
              const cards: MarketOrReservedCard[] = [
                ...tierRow.visibleCards.map((c) => ({ ...c, deckType: 'BASE' as const })),
                ...tierRow.orientVisibleCards.map((c) => ({ ...c, deckType: 'ORIENT' as const })),
              ];

              return (
                <div
                  key={tier}
                  className={`grid grid-cols-3 gap-2 sm:grid-cols-5 ${
                    hasOrient ? 'lg:grid-cols-8' : 'lg:grid-cols-5'
                  }`}
                >
                  {/* Base Tier Deck Back (Click to Blind Reserve) */}
                  <button
                    type="button"
                    onClick={() => handleReserveDeckTop(tier, 'BASE')}
                    {...tip(
                      `第 ${tier} 级牌库（余 ${tierRow.deckRemainingCount} 张）`,
                      '点击可直接盲保该牌堆顶牌并获赠 1 枚黄金筹码。',
                      `余${tierRow.deckRemainingCount}`,
                      'splendor',
                    )}
                    className="relative hidden h-26 flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-amber-500/50 bg-[#20120a] shadow-lg transition hover:-translate-y-1 lg:flex"
                  >
                    <OrnateCornerBrackets variant="brass" size={9} />
                    <img
                      src={getCardArtUrl(tier, 'BASE')}
                      alt={`T${tier}`}
                      className="absolute inset-0 h-full w-full object-cover opacity-35"
                    />
                    <div className="relative z-10 flex gap-1.5">
                      {Array.from({ length: tier }).map((_, i) => (
                        <span key={i} className="h-2.5 w-2.5 rotate-45 border border-amber-100 bg-amber-400 shadow" />
                      ))}
                    </div>
                    <span className="relative z-10 mt-1.5 font-mono text-xs font-black text-amber-200">
                      ×{tierRow.deckRemainingCount}
                    </span>
                  </button>

                  {cards.map((card) => {
                    const isOrient = card.deckType === 'ORIENT';
                    const affordable = Boolean(avail?.purchasableMarketCardIds.includes(card.id));
                    const sh = view.strongholdsOnMarket[card.id];
                    const artUrl = getCardArtUrl(card.tier, card.deckType, card.bonus);
                    const bonusLabel = card.bonus ? GEM_META[card.bonus].label : '百搭/特殊';
                    const strongText =
                      sh && sh.count > 0
                        ? `已有 ${sh.count} 座要塞${sh.ownerId === myPlayer?.id ? '（己方）' : '（对手锁定）'}。`
                        : '';

                    return (
                      <motion.button
                        key={card.id}
                        type="button"
                        onClick={() => setSelectedCard({ card, source: 'MARKET' })}
                        whileHover={{ y: -4, scale: 1.03 }}
                        whileTap={{ scale: 0.96 }}
                        transition={OJO_SPRING.click}
                        {...tip(
                          `${isOrient ? `东方第${card.tier}级` : `第 ${card.tier} 级发展卡`}（${card.points} 分 · ${bonusLabel}）`,
                          `费用：${describeCost(card.cost)}。${strongText}${affordable ? '当前你的资源已够，点击可直接购买！' : '点击可查看购买/保留详情。'}`,
                          affordable ? '可购买' : isOrient ? '东方DLC' : undefined,
                          'splendor',
                        )}
                        style={{
                          filter: affordable
                            ? 'drop-shadow(0 8px 16px rgba(251,191,36,0.45))'
                            : 'drop-shadow(0 8px 14px rgba(0,0,0,0.75))',
                        }}
                        className={`group relative h-26 overflow-hidden rounded-xl border-2 text-left transition ${
                          isOrient
                            ? 'border-rose-400/80'
                            : affordable
                              ? 'border-amber-300'
                              : 'border-amber-700/60'
                        }`}
                      >
                        <img
                          src={artUrl}
                          alt={card.id}
                          className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-b from-black/65 via-transparent to-black/85" />

                        {affordable && (
                          <span className="absolute bottom-1.5 right-1.5 z-20 flex h-5 w-5 items-center justify-center rounded-full border border-emerald-100 bg-emerald-500 text-stone-950 shadow-[0_0_8px_#34d399]">
                            <Check className="h-3 w-3" />
                          </span>
                        )}

                        <div className="absolute inset-x-0 top-0 z-10 flex items-start justify-between pr-1.5 pt-1">
                          {card.points > 0 ? (
                            <span
                              className="bg-gradient-to-r from-[#2c1709]/95 to-[#1b0e05]/85 py-0.5 pl-2.5 pr-3.5 font-mono text-lg font-black leading-none text-amber-200 shadow"
                              style={{ clipPath: 'polygon(0 0, 100% 0, 82% 100%, 0 100%)' }}
                            >
                              {card.points}
                            </span>
                          ) : (
                            <span />
                          )}

                          <span className="flex h-7 w-7 items-center justify-center rounded-md border border-amber-300/60 bg-[#1a0f08]/85 shadow">
                            {card.bonus ? (
                              <FacetedGemIcon color={card.bonus} size={19} />
                            ) : (
                              <FacetedGemIcon color="gold" size={18} />
                            )}
                          </span>
                        </div>

                        <div className="absolute bottom-1.5 left-1.5 z-10 flex flex-wrap gap-1">
                          {GEM_COLORS.map((c) => {
                            const cost = card.cost[c];
                            if (!cost) return null;
                            return (
                              <span
                                key={c}
                                style={{
                                  backgroundColor: GEM_META[c].primary,
                                  color: GEM_META[c].textColor,
                                  clipPath:
                                    'polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)',
                                }}
                                className="flex h-6 w-6 items-center justify-center font-mono text-xs font-black shadow"
                              >
                                {cost}
                              </span>
                            );
                          })}
                        </div>

                        {sh && sh.count > 0 && (
                          <div className="ticket-notch absolute bottom-7 right-1.5 z-10 flex items-center gap-0.5 border border-amber-300 bg-black/85 px-1.5 py-0.5 shadow">
                            <StrongholdTowerIcon
                              size={13}
                              color={sh.ownerId === myPlayer?.id ? '#FBBF24' : '#FB7185'}
                            />
                            <span className="font-mono text-[10px] font-black text-amber-100">{sh.count}</span>
                          </div>
                        )}
                      </motion.button>
                    );
                  })}

                  {hasOrient && (
                    <button
                      type="button"
                      onClick={() => handleReserveDeckTop(tier, 'ORIENT')}
                      {...tip(
                        `东方第 ${tier} 级牌库（余 ${tierRow.orientDeckRemainingCount} 张）`,
                        '点击可直接盲保东方商路牌堆顶牌并获赠 1 枚黄金。',
                        `东方余${tierRow.orientDeckRemainingCount}`,
                        'splendor',
                      )}
                      className="relative hidden h-26 flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-rose-400/55 bg-[#2a0c0e] shadow-lg transition hover:-translate-y-1 lg:flex"
                    >
                      <img
                        src="/assets/splendor/orient_ship.jpg"
                        alt={`Orient T${tier}`}
                        className="absolute inset-0 h-full w-full object-cover opacity-35"
                      />
                      <span className="relative z-10 font-mono text-xs font-black text-rose-200">
                        东×{tierRow.orientDeckRemainingCount}
                      </span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* BOTTOM MAIN SEAT: My Expanded Personal Tabletop Mat */}
        {myPlayer && (
          <section data-tour="splendor-my-mat" className="mx-auto w-full max-w-3xl">
            <SplendorPlayerMat
              player={myPlayer}
              avatarUrl={resolveUserAvatar(playerAvatars?.[myPlayer.id], myPlayer.id)}
              isMe
              isActiveTurn={view.pendingInteraction.expectedActors.includes(myPlayer.id)}
              hasStrongholdsDlc={hasStrongholds}
              purchasableReservedIds={avail?.purchasableReservedCardIds}
              onSelectReservedCard={(card) => setSelectedCard({ card, source: 'RESERVED' })}
            />
          </section>
        )}
      </main>

      {/* Market / Reserved Card Action Modal */}
      <AnimatePresence>
        {selectedCard && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
            <motion.div
              variants={modalRevealVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="relative w-full max-w-xs rounded-2xl border-2 border-amber-400/65 bg-gradient-to-b from-[#26160c] to-[#130a05] p-5 text-amber-50 shadow-2xl"
            >
              <OrnateCornerBrackets variant="brass" size={20} />

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-2xl font-black text-amber-300">
                    {selectedCard.card.points}
                  </span>
                  <FacetedGemIcon color={selectedCard.card.bonus ?? 'gold'} size={24} />
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCard(null)}
                  {...tip('关闭弹窗', '返回牌桌桌面。', undefined, 'splendor')}
                  className="rounded-xl p-1.5 hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="relative mt-3 h-36 overflow-hidden rounded-xl border border-amber-500/45">
                <img
                  src={getCardArtUrl(
                    selectedCard.card.tier,
                    selectedCard.card.deckType,
                    selectedCard.card.bonus,
                  )}
                  alt={selectedCard.card.id}
                  className="h-full w-full object-cover"
                />
                <div className="absolute bottom-2 left-2 flex gap-1.5">
                  {GEM_COLORS.map((c) => {
                    const cost = selectedCard.card.cost[c];
                    if (!cost) return null;
                    return (
                      <span
                        key={c}
                        style={{
                          backgroundColor: GEM_META[c].primary,
                          color: GEM_META[c].textColor,
                          clipPath: 'polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)',
                        }}
                        className="flex h-7 w-7 items-center justify-center font-mono text-xs font-black shadow"
                      >
                        {cost}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="mt-4 flex flex-col gap-2.5">
                {(() => {
                  const canBuy = Boolean(
                    isMyTurn &&
                      ((selectedCard.source === 'MARKET' &&
                        (avail?.purchasableMarketCardIds.includes(selectedCard.card.id) ||
                          avail?.bonusPurchasableCardIds.includes(selectedCard.card.id))) ||
                        (selectedCard.source === 'RESERVED' &&
                          avail?.purchasableReservedCardIds.includes(selectedCard.card.id))),
                  );
                  const canReserve = Boolean(
                    isMyTurn &&
                      selectedCard.source === 'MARKET' &&
                      avail?.reservableMarketCardIds.includes(selectedCard.card.id),
                  );
                  return (
                    <>
                      <OjoButton
                        theme="splendor"
                        disabled={!canBuy || commandPending}
                        onClick={() => {
                          void dispatchCommand({
                            type: 'PURCHASE_CARD',
                            source: selectedCard.source,
                            cardId: selectedCard.card.id,
                          });
                          setSelectedCard(null);
                        }}
                        tipTitle="购买发展卡"
                        tipDesc={
                          canBuy
                            ? `向服务端提交购买指令，获得 +${selectedCard.card.points} 声望分。`
                            : '当前非你购买时机或筹码折扣尚不足。'
                        }
                        icon={<Gem className="h-4 w-4" />}
                      >
                        购买发展卡
                      </OjoButton>
                      {selectedCard.source === 'MARKET' && (
                        <OjoButton
                          theme="walnut"
                          disabled={!canReserve || commandPending}
                          onClick={() => {
                            void dispatchCommand({
                              type: 'RESERVE_CARD',
                              source: { kind: 'MARKET', cardId: selectedCard.card.id },
                            });
                            setSelectedCard(null);
                          }}
                          tipTitle="保留并拿取 1 枚黄金"
                          tipDesc={
                            canReserve
                              ? '将这张市场牌收入个人保留槽（上限 3 张）并获赠 1 枚黄金。'
                              : '当前不可保留（非你回合或已满 3 张）。'
                          }
                          icon={<Bookmark className="h-4 w-4" />}
                        >
                          保留 (+1 🪙)
                        </OjoButton>
                      )}
                    </>
                  );
                })()}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Authoritative Server Sub-Phase Prompt Modals */}
      <AnimatePresence>
        {isMyTurn && avail && view.phase !== 'MAIN_ACTION' && view.phase !== 'FINISHED' && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
            <motion.div
              variants={modalRevealVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="relative w-full max-w-md rounded-2xl border-2 border-amber-400/75 bg-gradient-to-b from-[#28170d] to-[#140b06] p-5 text-amber-50 shadow-2xl"
            >
              <OrnateCornerBrackets variant="brass" size={20} />

              {/* 1. DISCARD_GEMS (>10 limit) */}
              {view.phase === 'DISCARD_GEMS' && (
                <div>
                  <h3 className="text-base font-black text-amber-200">
                    筹码超 10 枚：退还 {avail.mustDiscardCount} 枚（已选 {totalDiscardChosen}）
                  </h3>
                  <div className="mt-4 grid grid-cols-3 gap-2.5">
                    {TOKEN_COLORS.map((c) => {
                      const have = myPlayer?.tokens[c] ?? 0;
                      const picked = discardDraft[c] ?? 0;
                      if (have <= 0) return null;
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => {
                            if (picked < have && totalDiscardChosen < avail.mustDiscardCount) {
                              setDiscardDraft((d) => ({ ...d, [c]: picked + 1 }));
                            } else if (picked > 0) {
                              setDiscardDraft((d) => ({ ...d, [c]: picked - 1 }));
                            }
                          }}
                          {...tip(`退还 ${GEM_META[c].label}`, `当前持有 ${have} 枚，点击增减退还数量。`, `${picked}/${have}`, 'splendor')}
                          className="ticket-notch flex items-center justify-between border border-amber-400/45 bg-black/45 px-3 py-2"
                        >
                          <FacetedGemIcon color={c} size={22} />
                          <span className="font-mono text-xs font-black">
                            {picked}/{have}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-4 flex justify-end gap-2">
                    <OjoButton
                      theme="splendor"
                      disabled={totalDiscardChosen !== avail.mustDiscardCount || commandPending}
                      onClick={() => {
                        void dispatchCommand({ type: 'DISCARD_GEMS', tokens: discardDraft });
                        setDiscardDraft({});
                      }}
                      tipTitle="确认退还筹码"
                      tipDesc="把选中的多余筹码交回银行。"
                    >
                      确认退还
                    </OjoButton>
                  </div>
                </div>
              )}

              {/* 2. CHOOSE_NOBLE / RESERVE_NOBLE */}
              {(view.phase === 'CHOOSE_NOBLE' || view.phase === 'RESERVE_NOBLE') && (
                <div>
                  <h3 className="text-base font-black text-amber-200">
                    {view.phase === 'CHOOSE_NOBLE' ? '选择 1 位拜访贵族' : '选择 1 位保留贵族'}
                  </h3>
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    {(view.phase === 'CHOOSE_NOBLE'
                      ? avail.selectableNobleIds
                      : avail.reservableNobleIds
                    ).map((nId) => {
                      const noble = view.nobles.find((n) => n.id === nId);
                      return (
                        <OjoButton
                          key={nId}
                          theme="splendor"
                          disabled={commandPending}
                          onClick={() =>
                            void dispatchCommand(
                              view.phase === 'CHOOSE_NOBLE'
                                ? { type: 'CHOOSE_NOBLE', nobleId: nId }
                                : { type: 'RESERVE_NOBLE', nobleId: nId },
                            )
                          }
                          tipTitle={noble?.name ?? nId}
                          tipDesc={`立即选择这位 +${noble?.points ?? 3} 分的贵族。`}
                        >
                          {noble?.name ?? nId} (+{noble?.points ?? 3})
                        </OjoButton>
                      );
                    })}
                  </div>
                </div>
              )}

              {view.phase === 'CHOOSE_CITY' && (
                <div>
                  <h3 className="text-base font-black text-amber-200">选择要夺取的繁华之城</h3>
                  <div className="mt-4 grid grid-cols-1 gap-2.5">
                    {avail.selectableCityIds.map((cId) => {
                      const city = view.cities.find((c) => c.id === cId);
                      return (
                        <OjoButton
                          key={cId}
                          theme="splendor"
                          disabled={commandPending}
                          onClick={() => void dispatchCommand({ type: 'CHOOSE_CITY', cityId: cId })}
                          tipTitle={city?.name ?? cId}
                          tipDesc="立即夺取这座城邦并推进终局结算！"
                        >
                          夺取 {city?.name ?? cId}
                        </OjoButton>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 3. TAKE_BONUS_GEM / CHOOSE_SATCHEL_COLOR */}
              {(view.phase === 'TAKE_BONUS_GEM' || view.phase === 'CHOOSE_SATCHEL_COLOR') && (
                <div>
                  <h3 className="text-base font-black text-amber-200">
                    {view.phase === 'TAKE_BONUS_GEM' ? '贸易特权：免费拿 1 枚宝石' : '东方商路皮袋：选择配对颜色'}
                  </h3>
                  <div className="mt-4 flex flex-wrap justify-center gap-3">
                    {(view.phase === 'TAKE_BONUS_GEM'
                      ? avail.selectableBonusGemColors
                      : avail.selectableSatchelColors
                    ).map((c) => (
                      <GemCoinToken
                        key={c}
                        color={c}
                        count={view.bank[c]}
                        onClick={() =>
                          void dispatchCommand(
                            view.phase === 'TAKE_BONUS_GEM'
                              ? { type: 'TAKE_BONUS_GEM', color: c }
                              : { type: 'CHOOSE_SATCHEL_COLOR', color: c },
                          )
                        }
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* 4. TAKE_FREE_CARD */}
              {view.phase === 'TAKE_FREE_CARD' && (
                <div>
                  <h3 className="text-base font-black text-amber-200">东方级联：免费获得 1 张低级卡</h3>
                  <div className="mt-4 flex flex-col gap-2">
                    {avail.freeTakeCardIds.map((cid) => (
                      <OjoButton
                        key={cid}
                        theme="splendor"
                        disabled={commandPending}
                        onClick={() => void dispatchCommand({ type: 'TAKE_FREE_CARD', cardId: cid })}
                        tipTitle={`免费获得 ${cid}`}
                        tipDesc="东方级联卡特效：立刻免费把这张市场卡收入你的发展区。"
                      >
                        免费取卡 ({cid})
                      </OjoButton>
                    ))}
                  </div>
                </div>
              )}

              {/* 5. STRONGHOLD_ACTION */}
              {view.phase === 'STRONGHOLD_ACTION' && (
                <div>
                  <h3 className="flex items-center gap-2 text-base font-black text-amber-200">
                    <StrongholdTowerIcon size={20} /> 要塞扩展行动
                  </h3>
                  <div className="mt-4 flex flex-col gap-2">
                    {avail.strongholdPlaceableCardIds.slice(0, 4).map((cid) => (
                      <OjoButton
                        key={`p_${cid}`}
                        theme="splendor"
                        disabled={commandPending}
                        onClick={() =>
                          void dispatchCommand({
                            type: 'STRONGHOLD_ACTION',
                            action: 'PLACE',
                            cardId: cid,
                          })
                        }
                        tipTitle={`在 ${cid} 上放置要塞`}
                        tipDesc="放置 1 座己方要塞锁定此卡（集齐 3 座在同卡上可触发免费购买）。"
                      >
                        放置要塞 → {cid}
                      </OjoButton>
                    ))}
                    {avail.strongholdRemovableCardIds.slice(0, 3).map((cid) => (
                      <OjoButton
                        key={`r_${cid}`}
                        theme="walnut"
                        disabled={commandPending}
                        onClick={() =>
                          void dispatchCommand({
                            type: 'STRONGHOLD_ACTION',
                            action: 'REMOVE',
                            cardId: cid,
                          })
                        }
                        tipTitle={`拆除 ${cid} 上的对手要塞`}
                        tipDesc="移除对手 1 座要塞解除该牌锁定。"
                      >
                        拆除要塞 ← {cid}
                      </OjoButton>
                    ))}
                    {avail.canSkipStronghold && (
                      <OjoButton
                        theme="walnut"
                        disabled={commandPending}
                        onClick={() =>
                          void dispatchCommand({ type: 'STRONGHOLD_ACTION', action: 'SKIP' })
                        }
                        tipTitle="跳过要塞行动"
                        tipDesc="本回合不放置或拆除要塞，继续推进回合。"
                      >
                        跳过要塞行动
                      </OjoButton>
                    )}
                  </div>
                </div>
              )}

              {/* 6. BONUS_PURCHASE */}
              {view.phase === 'BONUS_PURCHASE' && (
                <div>
                  <h3 className="text-base font-black text-amber-200">三座要塞特权：额外购买 1 张市场卡</h3>
                  <div className="mt-4 flex flex-col gap-2">
                    {avail.bonusPurchasableCardIds.map((cid) => (
                      <OjoButton
                        key={cid}
                        theme="splendor"
                        disabled={commandPending}
                        onClick={() =>
                          void dispatchCommand({
                            type: 'PURCHASE_CARD',
                            source: 'MARKET',
                            cardId: cid,
                          })
                        }
                        tipTitle={`额外购买 ${cid}`}
                        tipDesc="利用第 3 座要塞特权立刻购入该发展卡。"
                      >
                        购买 {cid}
                      </OjoButton>
                    ))}
                    {avail.canSkipBonusPurchase && (
                      <OjoButton
                        theme="walnut"
                        disabled={commandPending}
                        onClick={() => void dispatchCommand({ type: 'SKIP_BONUS_PURCHASE' })}
                        tipTitle="放弃额外购买"
                        tipDesc="跳过额外购买并结束回合。"
                      >
                        跳过
                      </OjoButton>
                    )}
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
