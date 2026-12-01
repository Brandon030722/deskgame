import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  Bookmark,
  Check,
  Crown,
  Gem,
  Shield,
  Sparkles,
  X,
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
  type SplendorCommand,
  type SplendorPlayerView,
  type TokenColor,
} from '@deskgame/shared';
import { tip } from '../../design/GameTooltip';
import { FacetedGemIcon, GEM_META, GemCoinToken, StrongholdTowerIcon } from '../../design/GemIcons';
import { OjoButton } from '../../design/OjoControls';
import {
  BrassPlaqueButton,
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

function getCardArtUrl(tier: CardTier, deckType: 'BASE' | 'ORIENT'): string {
  if (deckType === 'ORIENT') return '/assets/splendor/orient_ship.jpg';
  if (tier === 1) return '/assets/splendor/tier1_mine.jpg';
  if (tier === 2) return '/assets/splendor/tier2_artisan.jpg';
  return '/assets/splendor/tier3_palace.jpg';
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
  const myPlayer = useMemo(
    () => view.players.find((p) => p.id === myPlayerId) ?? view.players[0],
    [view.players, myPlayerId],
  );
  const turnPlayer = useMemo(
    () => view.players.find((p) => p.id === view.currentTurnPlayerId),
    [view.players, view.currentTurnPlayerId],
  );

  const describeCost = (cost: Record<GemColor, number>) =>
    GEM_COLORS.filter((c) => cost[c] > 0)
      .map((c) => `${GEM_META[c].label}×${cost[c]}`)
      .join('、') || '免费';

  const handleTapBankGem = (color: GemColor) => {
    if (!isMyTurn || !avail || view.phase !== 'MAIN_ACTION' || commandPending) return;

    // Double-tap same color -> Take 2 Same directly when allowed by server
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

  return (
    <div
      className="relative flex min-h-screen flex-col justify-between bg-[#120b07] bg-cover bg-center text-amber-50 select-none"
      style={{ backgroundImage: "url('/assets/splendor/table_bg.jpg')" }}
    >
      <div className="pointer-events-none absolute inset-0 bg-black/32" />

      {/* Top Bar: Swallowtail Back + Nobles/Cities + Opponent Crests */}
      <header className="relative z-20 border-b border-amber-500/25 bg-[#160d07]/90 px-4 py-2.5 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <SwallowtailButton
              theme="splendor"
              onClick={onBackToShelf}
              icon={<ArrowLeft className="h-3.5 w-3.5" />}
              tipTitle="返回藏书阁大厅"
              tipDesc="离开当前牌桌界面返回实木书架，牌局快照保留在服务端，随时可重连回来。"
            >
              书架
            </SwallowtailButton>

            {/* Active Turn / Toast Indicator */}
            <div
              {...tip(
                `第 ${view.round} 轮 · ${turnPlayer?.name ?? ''}`,
                isMyTurn ? '现在轮到你行动！' : `等待 ${turnPlayer?.name ?? '其他玩家'} 操作中...`,
                `SEQ ${view.seq}`,
                'splendor',
              )}
              className={`ticket-notch flex items-center gap-2 border px-3 py-1 text-xs font-black ${
                isMyTurn
                  ? 'border-emerald-300 bg-emerald-500/25 text-emerald-200'
                  : 'border-amber-500/40 bg-black/45 text-amber-200'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  isMyTurn ? 'animate-pulse bg-emerald-400' : 'bg-amber-400'
                }`}
              />
              <span>{activeToast || (isMyTurn ? '你的回合' : `等待 ${turnPlayer?.name ?? ''}`)}</span>
            </div>
          </div>

          {/* Center: Live Nobles or Cities from Server */}
          <div className="flex flex-wrap items-center justify-center gap-2">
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
                      className="ticket-notch relative flex h-13 cursor-default items-center gap-1.5 border border-amber-400/70 bg-[#2a190e] pr-2 shadow-lg"
                    >
                      <img
                        src="/assets/splendor/tier3_palace.jpg"
                        alt={city.name}
                        className="h-full w-12 object-cover"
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
                      className="ticket-notch relative h-13 w-22 cursor-default border border-amber-400/65 bg-[#26160c] shadow-lg"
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
                              className="flex h-4.5 w-3.5 items-center justify-center rounded-[2px] border border-white/50 font-mono text-[10px] font-black"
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

          {/* Right: Opponents Compact Status Crests */}
          <div className="flex flex-wrap items-center gap-2">
            {view.players
              .filter((p) => p.id !== myPlayer?.id)
              .map((opp) => {
                const isOppTurn = view.pendingInteraction.expectedActors.includes(opp.id);
                const oppTokens = TOKEN_COLORS.map((c) => `${GEM_META[c].label}${opp.tokens[c]}`).join(' ');
                const oppBonuses = GEM_COLORS.map((c) => `${GEM_META[c].label}+${opp.bonuses[c]}`).join(' ');
                return (
                  <BrassPlaqueButton
                    key={opp.id}
                    theme="splendor"
                    active={isOppTurn}
                    tipTitle={`${opp.name}（${opp.points} 分）`}
                    tipDesc={`筹码：${oppTokens} ｜ 折扣：${oppBonuses} ｜ 保留卡 ${opp.reservedCards.length} 张 ｜ 已购 ${opp.purchasedCards.length} 张`}
                    tipBadge={isOppTurn ? '行动中' : `${opp.points}分`}
                  >
                    <img
                      src={resolveUserAvatar(playerAvatars?.[opp.id], opp.id)}
                      alt={opp.name}
                      className="h-5 w-5 rounded-full border border-amber-200/80 object-cover"
                    />
                    <span>{opp.name}</span>
                    <span className="ml-1 font-mono text-amber-300">{opp.points}★</span>
                  </BrassPlaqueButton>
                );
              })}
          </div>
        </div>
      </header>

      {/* Main Jeweler Tabletop */}
      <main className="relative z-10 mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 items-center gap-4 px-4 py-4 lg:grid-cols-12">
        {/* Left Coffer: 6 Octagonal Bank Gems + Recessed Draft Tray + Trading Posts */}
        <aside className="relative flex flex-col items-center gap-3 rounded-2xl border-2 border-amber-500/45 bg-[#1b1008]/92 p-4 shadow-2xl backdrop-blur-sm lg:col-span-3">
          <OrnateCornerBrackets variant="brass" size={20} />

          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6 lg:grid-cols-2">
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
                ? `点选 ${avail.requiredDifferentCount} 枚不同色宝石（或连点同一宝石 2 次直拿 2 枚同色），随后点绿色图标确认。`
                : '点选银行切面宝石后在此确认拿取。',
              `${draftDiff.length}/${avail?.requiredDifferentCount ?? 3}`,
              'splendor',
            )}
            className="velvet-tray-recess mt-1 flex w-full items-center justify-between gap-2 rounded-xl border border-amber-500/35 bg-[#0e0804]/95 px-3 py-2.5"
          >
            <div className="flex min-h-[34px] flex-1 items-center gap-1.5">
              {draftDiff.map((c, i) => (
                <motion.div
                  key={`${c}-${i}`}
                  initial={{ scale: 0.4, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={OJO_SPRING.thunk}
                >
                  <FacetedGemIcon color={c} size={28} />
                </motion.div>
              ))}
            </div>
            {draftDiff.length > 0 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setDraftDiff([])}
                  {...tip('清空托盘', '放回暂选的宝石。', undefined, 'splendor')}
                  className="ticket-notch flex h-9 w-9 items-center justify-center border border-white/20 bg-black/55 text-amber-200 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  onClick={handleConfirmTakeDiff}
                  {...tip('确认拿取', '向服务端提交拿取宝石指令。', '确认', 'splendor')}
                  className="ticket-notch flex h-9 w-9 items-center justify-center border border-emerald-200 bg-emerald-500 text-stone-950 shadow-[0_0_14px_rgba(16,185,129,0.65)]"
                >
                  <Check className="h-5 w-5" />
                </motion.button>
              </div>
            )}
          </div>

          {/* Trading Posts Heraldic Shields (Live Owners) */}
          {view.enabledDlcs.includes('trading_posts') && (
            <div className="flex w-full items-center justify-between gap-1.5 rounded-xl border border-amber-500/35 bg-black/45 p-2">
              {SPLENDOR_TRADING_POSTS.map((tp) => {
                const owners = view.tradingPostOwners[tp.id] ?? [];
                const mine = Boolean(myPlayer && owners.includes(myPlayer.id));
                return (
                  <div
                    key={tp.id}
                    {...tip(
                      `贸易公会：${tp.name}`,
                      `${tp.description}（当前已有 ${owners.length} 位玩家解锁）`,
                      mine ? '你已解锁' : `${owners.length}人拥有`,
                      'splendor',
                    )}
                    className="flex flex-1 cursor-default justify-center"
                  >
                    <HeaterShieldBadge
                      variant={mine ? 'gold' : 'navy'}
                      className={`h-10 w-9 ${mine ? '' : 'opacity-65'}`}
                    >
                      <Sparkles className="h-4 w-4" />
                    </HeaterShieldBadge>
                  </div>
                );
              })}
            </div>
          )}

          {isMyTurn && avail?.canPass && view.phase === 'MAIN_ACTION' && (
            <OjoButton
              theme="walnut"
              disabled={commandPending}
              onClick={() => void dispatchCommand({ type: 'PASS_TURN' })}
              tipTitle="跳过本回合"
              tipDesc="当银行与卡池无合法动作时跳过当前行动。"
              className="w-full py-1.5 text-xs"
            >
              跳过回合
            </OjoButton>
          )}
        </aside>

        {/* Center/Right: 3-Tier Live Development Cards */}
        <section className="space-y-3 lg:col-span-9">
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
                className={`grid grid-cols-3 gap-2.5 sm:grid-cols-5 ${
                  hasOrient ? 'lg:grid-cols-8' : 'lg:grid-cols-5'
                }`}
              >
                {/* Base Tier Deck Back (Click to Blind Reserve) */}
                <button
                  type="button"
                  onClick={() => handleReserveDeckTop(tier, 'BASE')}
                  {...tip(
                    `第 ${tier} 级牌库（余 ${tierRow.deckRemainingCount} 张）`,
                    '点击可直接盲保该牌堆顶牌并获赠 1 枚黄金筹码（他人看不到牌面细节）。',
                    `余${tierRow.deckRemainingCount}`,
                    'splendor',
                  )}
                  className="relative hidden h-32 flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-amber-500/50 bg-[#20120a] shadow-lg transition hover:-translate-y-1 lg:flex"
                >
                  <OrnateCornerBrackets variant="brass" size={10} />
                  <img
                    src={getCardArtUrl(tier, 'BASE')}
                    alt={`T${tier}`}
                    className="absolute inset-0 h-full w-full object-cover opacity-35"
                  />
                  <div className="relative z-10 flex gap-1.5">
                    {Array.from({ length: tier }).map((_, i) => (
                      <span key={i} className="h-3 w-3 rotate-45 border border-amber-100 bg-amber-400 shadow" />
                    ))}
                  </div>
                  <span className="relative z-10 mt-2 font-mono text-xs font-black text-amber-200">
                    ×{tierRow.deckRemainingCount}
                  </span>
                </button>

                {cards.map((card) => {
                  const isOrient = card.deckType === 'ORIENT';
                  const affordable = Boolean(avail?.purchasableMarketCardIds.includes(card.id));
                  const sh = view.strongholdsOnMarket[card.id];
                  const artUrl = getCardArtUrl(card.tier, card.deckType);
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
                      whileHover={{ y: -5, scale: 1.03 }}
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
                          ? 'drop-shadow(0 8px 16px rgba(251,191,36,0.4))'
                          : 'drop-shadow(0 8px 14px rgba(0,0,0,0.75))',
                      }}
                      className={`group relative h-32 overflow-hidden rounded-xl border-2 text-left transition ${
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
                            className="bg-gradient-to-r from-[#2c1709]/95 to-[#1b0e05]/85 py-0.5 pl-2 pr-3 font-mono text-base font-black leading-none text-amber-200 shadow"
                            style={{ clipPath: 'polygon(0 0, 100% 0, 82% 100%, 0 100%)' }}
                          >
                            {card.points}
                          </span>
                        ) : (
                          <span />
                        )}

                        <span className="flex h-7 w-7 items-center justify-center rounded-md border border-amber-300/60 bg-[#1a0f08]/85 shadow">
                          {card.bonus ? (
                            <FacetedGemIcon color={card.bonus} size={20} />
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
                              className="flex h-5 w-5 items-center justify-center font-mono text-[11px] font-black shadow"
                            >
                              {cost}
                            </span>
                          );
                        })}
                      </div>

                      {sh && sh.count > 0 && (
                        <div className="ticket-notch absolute bottom-8 right-1.5 z-10 flex items-center gap-0.5 border border-amber-300 bg-black/85 px-1.5 py-0.5 shadow">
                          <StrongholdTowerIcon
                            size={14}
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
                    className="relative hidden h-32 flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-rose-400/55 bg-[#2a0c0e] shadow-lg transition hover:-translate-y-1 lg:flex"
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
        </section>
      </main>

      {/* Bottom Personal Mat */}
      <footer className="relative z-20 border-t border-amber-500/35 bg-[#170e08]/95 px-4 py-2.5 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src={resolveUserAvatar(playerAvatars?.[myPlayer?.id ?? myPlayerId], myPlayer?.id ?? myPlayerId)}
              alt={myPlayer?.name ?? ''}
              className="h-11 w-11 rounded-full border-2 border-amber-300 object-cover shadow"
            />
            <span className="text-sm font-black text-amber-100">{myPlayer?.name ?? '我'}</span>
            <div
              {...tip(
                '当前个人声望',
                `你当前拥有 ${myPlayer?.points ?? 0} 点声望与 ${myPlayer?.purchasedCards.length ?? 0} 张已购发展卡（率先 15 分触发终局）。`,
                `${myPlayer?.points ?? 0}分`,
                'splendor',
              )}
              className="cursor-default"
            >
              <HeaterShieldBadge variant="gold" className="h-10 w-12 text-xs">
                <Crown className="mr-0.5 h-3.5 w-3.5" /> {myPlayer?.points ?? 0}
              </HeaterShieldBadge>
            </div>
            {view.enabledDlcs.includes('strongholds') && (
              <div
                {...tip(
                  `剩余城堡要塞（${myPlayer?.remainingStrongholds ?? 0}）`,
                  '购买任意发展卡后可放置 1 座己方要塞锁定市场牌，或拆除对手要塞。',
                  '要塞DLC',
                  'splendor',
                )}
                className="ticket-notch flex cursor-default items-center gap-1 border border-amber-400/50 bg-black/50 px-2 py-1 text-xs font-black text-amber-200"
              >
                <StrongholdTowerIcon size={15} /> ×{myPlayer?.remainingStrongholds ?? 0}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {TOKEN_COLORS.map((c) => {
              const count = myPlayer?.tokens[c] ?? 0;
              const bonus = c !== 'gold' ? (myPlayer?.bonuses[c] ?? 0) : 0;
              return (
                <div
                  key={c}
                  {...tip(
                    `我的 ${GEM_META[c].label}`,
                    c === 'gold'
                      ? `手持 ${count} 枚黄金百搭筹码。`
                      : `手持筹码 ${count} 枚，发展卡永久折扣 +${bonus}。`,
                    bonus > 0 ? `+${bonus}折扣` : undefined,
                    'splendor',
                  )}
                  className="ticket-notch flex cursor-default items-center gap-1.5 border border-amber-500/35 bg-black/50 px-2.5 py-1.5"
                >
                  <FacetedGemIcon color={c} size={20} />
                  <span className="font-mono text-xs font-black text-amber-100">{count}</span>
                  {bonus > 0 && (
                    <span
                      style={{ backgroundColor: GEM_META[c].primary, color: GEM_META[c].textColor }}
                      className="rounded-sm px-1.5 py-0.5 font-mono text-[10px] font-black"
                    >
                      +{bonus}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* 3 Interactive Reserved Card Slots */}
          <div className="flex items-center gap-1.5">
            {[0, 1, 2].map((slot) => {
              const res = myPlayer?.reservedCards[slot];
              if (!res) {
                return (
                  <div
                    key={slot}
                    {...tip(`保留槽 #${slot + 1}`, '空位：点击市场牌或牌堆可保留至此（最多 3 张）。', '空槽', 'splendor')}
                    className="ticket-notch flex h-10 w-8 cursor-default items-center justify-center border border-amber-500/25 bg-black/40 text-amber-500/35"
                  >
                    <Bookmark className="h-3.5 w-3.5" />
                  </div>
                );
              }
              const purchasable = Boolean(
                !res.masked && avail?.purchasableReservedCardIds.includes(res.card.id),
              );
              return (
                <button
                  key={slot}
                  type="button"
                  onClick={() => {
                    if (!res.masked) {
                      setSelectedCard({ card: res.card, source: 'RESERVED' });
                    }
                  }}
                  {...tip(
                    res.masked ? '盲保保留卡' : `已保留：${res.card.points}分发展卡`,
                    res.masked
                      ? '牌堆顶保留卡详情已为你加密保存。'
                      : `费用：${describeCost(res.card.cost)}。点击可确认是否立即买下！`,
                    purchasable ? '可购买' : '已保留',
                    'splendor',
                  )}
                  className={`ticket-notch flex h-10 w-9 items-center justify-center border ${
                    purchasable
                      ? 'border-emerald-300 bg-emerald-500/25 text-emerald-200'
                      : 'border-amber-300 bg-amber-400/25 text-amber-200'
                  }`}
                >
                  {!res.masked && res.card.bonus ? (
                    <FacetedGemIcon color={res.card.bonus} size={18} />
                  ) : (
                    <Bookmark className="h-4 w-4" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </footer>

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
                  src={getCardArtUrl(selectedCard.card.tier, selectedCard.card.deckType)}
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

              {/* 2. CHOOSE_NOBLE / CHOOSE_CITY / RESERVE_NOBLE */}
              {(view.phase === 'CHOOSE_NOBLE' || view.phase === 'RESERVE_NOBLE') && (
                <div>
                  <h3 className="text-base font-black text-amber-200">
                    {view.phase === 'CHOOSE_NOBLE' ? '多位贵族同时满足条件：请选择 1 位' : '选择要保留的贵族'}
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
                  <h3 className="text-base font-black text-amber-200">东方商路级联：免费获得 1 张低级卡</h3>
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
