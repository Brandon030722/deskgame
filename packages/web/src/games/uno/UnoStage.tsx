import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeftRight,
  BellRing,
  Flame,
  Hand,
  RotateCcw,
  RotateCw,
  ShieldAlert,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  pickDeterministicChibiAvatar,
  UNO_COLORS,
  UNO_DLC_BY_ID,
  type UnoCard,
  type UnoColor,
  type UnoCommand,
  type UnoPlayerPublicSeat,
  type UnoPlayerView,
} from '@deskgame/shared';
import { tip } from '../../design/GameTooltip';
import {
  UNO_COLOR_META,
  UnoCardBack,
  UnoCardFace,
  UnoDirectionOrb,
  UnoMiniFan,
  unoCardDescription,
  unoCardTitle,
} from '../../design/UnoIcons';
import type { GameStageProps } from '../types';

const COLOR_SORT_ORDER: Record<UnoCard['color'], number> = {
  red: 0,
  yellow: 1,
  green: 2,
  blue: 3,
  wild: 4,
};

const KIND_SORT_ORDER: Record<UnoCard['kind'], number> = {
  number: 0,
  skip: 10,
  reverse: 11,
  draw_two: 12,
  wild: 20,
  wild_draw_four: 21,
};

function sortUnoHand(hand: UnoCard[]): UnoCard[] {
  return [...hand].sort((a, b) => {
    const cDiff = COLOR_SORT_ORDER[a.color] - COLOR_SORT_ORDER[b.color];
    if (cDiff !== 0) return cDiff;
    const kDiff = KIND_SORT_ORDER[a.kind] - KIND_SORT_ORDER[b.kind];
    if (kDiff !== 0) return kDiff;
    return (a.value ?? 0) - (b.value ?? 0);
  });
}

function splitOpponentsAroundTable(opponents: UnoPlayerPublicSeat[]): {
  left: UnoPlayerPublicSeat[];
  top: UnoPlayerPublicSeat[];
  right: UnoPlayerPublicSeat[];
} {
  const n = opponents.length;
  if (n === 0) return { left: [], top: [], right: [] };
  if (n === 1) return { left: [], top: [opponents[0]], right: [] };
  if (n === 2) return { left: [opponents[0]], top: [], right: [opponents[1]] };
  if (n === 3) {
    // Classic 4-player clockwise seat ring: Left (next) -> Top (across) -> Right (prev)
    return { left: [opponents[0]], top: [opponents[1]], right: [opponents[2]] };
  }
  if (n === 4) {
    return { left: [opponents[0]], top: [opponents[1], opponents[2]], right: [opponents[3]] };
  }
  if (n === 5) {
    return {
      left: [opponents[0], opponents[1]],
      top: [opponents[2]],
      right: [opponents[4], opponents[3]],
    };
  }
  if (n === 6) {
    return {
      left: [opponents[0], opponents[1]],
      top: [opponents[2], opponents[3]],
      right: [opponents[5], opponents[4]],
    };
  }
  return {
    left: [opponents[0], opponents[1]],
    top: [opponents[2], opponents[3], opponents[4]],
    right: [opponents[6], opponents[5]],
  };
}

export function UnoStage({
  view,
  myPlayerId,
  isSpectator,
  commandPending,
  playerAvatars,
  dispatchCommand,
}: GameStageProps<UnoPlayerView, UnoCommand>) {
  const [wildChoiceTarget, setWildChoiceTarget] = useState<
    | { mode: 'PLAY_CARD'; card: UnoCard }
    | { mode: 'PLAY_DRAWN_CARD'; card: UnoCard }
    | null
  >(null);

  const actions = view.availableActions;
  const activeMeta = UNO_COLOR_META[view.activeColor];

  // Rotate player ring so my seat is anchored at Bottom Center
  const { mySeat, opponents } = useMemo(() => {
    const idx = isSpectator
      ? 0
      : Math.max(
          0,
          view.players.findIndex((p) => p.playerId === myPlayerId),
        );
    const rotated = [...view.players.slice(idx), ...view.players.slice(0, idx)];
    return {
      mySeat: rotated[0],
      opponents: rotated.slice(1),
    };
  }, [view.players, myPlayerId, isSpectator]);

  const { left: leftOpps, top: topOpps, right: rightOpps } = useMemo(
    () => splitOpponentsAroundTable(opponents),
    [opponents],
  );

  const myHand = useMemo(
    () => sortUnoHand(mySeat?.hand ?? []),
    [mySeat?.hand],
  );

  const isMyTurn = !isSpectator && view.currentTurnPlayerId === myPlayerId;
  const playableSet = useMemo(() => new Set(actions?.playableCardIds ?? []), [actions]);
  const stackableSet = useMemo(() => new Set(actions?.stackableCardIds ?? []), [actions]);
  const jumpInSet = useMemo(() => new Set(actions?.jumpInCardIds ?? []), [actions]);
  const catchableSet = useMemo(() => new Set(actions?.catchableUnoTargetIds ?? []), [actions]);
  const swapTargetSet = useMemo(() => new Set(actions?.swapTargetIds ?? []), [actions]);

  const resolveAvatar = (playerId: string) =>
    playerAvatars?.[playerId] || pickDeterministicChibiAvatar(playerId);

  const handleCardClick = (card: UnoCard) => {
    if (commandPending || isSpectator) return;

    // Out-of-turn Jump-In (DLC)
    if (!isMyTurn && jumpInSet.has(card.id)) {
      void dispatchCommand({
        type: 'JUMP_IN',
        cardId: card.id,
        declareUno: mySeat.saidUno,
      });
      return;
    }

    if (!isMyTurn) return;

    // Drawn playable card direct click
    if (view.phase === 'DRAWN_PLAY_OR_PASS' && actions?.canPlayDrawnCard && view.drawnCardId === card.id) {
      if (card.color === 'wild') {
        setWildChoiceTarget({ mode: 'PLAY_DRAWN_CARD', card });
      } else {
        void dispatchCommand({
          type: 'PLAY_DRAWN_CARD',
          declareUno: mySeat.saidUno,
        });
      }
      return;
    }

    const canPlay =
      (view.phase === 'PLAY_TURN' && playableSet.has(card.id)) ||
      (view.phase === 'PENALTY_RESPONSE' && stackableSet.has(card.id));
    if (!canPlay) return;

    if (card.color === 'wild') {
      setWildChoiceTarget({ mode: 'PLAY_CARD', card });
      return;
    }

    void dispatchCommand({
      type: 'PLAY_CARD',
      cardId: card.id,
      declareUno: mySeat.saidUno,
    });
  };

  const handleWildColorPick = (color: UnoColor) => {
    if (!wildChoiceTarget || commandPending) return;
    const target = wildChoiceTarget;
    setWildChoiceTarget(null);
    if (target.mode === 'PLAY_DRAWN_CARD') {
      void dispatchCommand({
        type: 'PLAY_DRAWN_CARD',
        chosenColor: color,
        declareUno: mySeat.saidUno,
      });
    } else {
      void dispatchCommand({
        type: 'PLAY_CARD',
        cardId: target.card.id,
        chosenColor: color,
        declareUno: mySeat.saidUno,
      });
    }
  };

  const renderOpponentMat = (seat: UnoPlayerPublicSeat) => {
    const isActiveTurn = view.currentTurnPlayerId === seat.playerId && view.phase !== 'FINISHED';
    const isCatchable = catchableSet.has(seat.playerId);
    const isSwapTarget = view.phase === 'CHOOSE_SWAP_TARGET' && swapTargetSet.has(seat.playerId);

    const cardContent = (
      <div
        className={`relative flex flex-col gap-2 rounded-2xl border-2 px-3.5 py-2.5 backdrop-blur-md transition-all ${
          seat.eliminated
            ? 'border-stone-700/60 bg-stone-950/70 opacity-55 grayscale'
            : isActiveTurn
              ? 'turn-spotlight-gold border-amber-300 bg-[#23120d]/92'
              : isSwapTarget
                ? 'border-amber-300 bg-amber-950/80 ring-2 ring-amber-300/80 shadow-[0_0_24px_rgba(251,191,36,0.55)]'
                : 'border-amber-400/25 bg-[#140a0e]/82 shadow-[0_10px_28px_rgba(0,0,0,0.65)]'
        }`}
      >
        {/* Active Turn Halo Pill */}
        {isActiveTurn && (
          <span className="absolute -top-3.5 left-1/2 z-20 inline-flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full border border-amber-200 bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 px-3 py-0.5 text-xs font-black text-stone-950 shadow-[0_0_16px_rgba(251,191,36,0.8)]">
            <Zap className="h-3.5 w-3.5 fill-stone-950" />
            行动中
          </span>
        )}

        <div className="flex items-center gap-2.5">
          <div className="relative shrink-0">
            <img
              src={resolveAvatar(seat.playerId)}
              alt={seat.name}
              className={`h-13 w-13 rounded-2xl border-2 object-cover shadow-md ${
                isActiveTurn ? 'border-amber-300' : 'border-amber-400/45'
              }`}
            />
            {seat.saidUno && seat.handCount === 1 && !seat.eliminated && (
              <span className="absolute -bottom-1.5 -right-1.5 rounded-full border border-amber-200 bg-gradient-to-r from-rose-600 to-red-600 px-1.5 py-0.5 text-[10px] font-black italic text-amber-200 shadow">
                UNO!
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-base font-black text-amber-50">{seat.name}</span>
              {seat.eliminated && (
                <span className="rounded bg-rose-900/90 px-1.5 py-0.5 text-[11px] font-black text-rose-200">
                  爆牌出局
                </span>
              )}
            </div>
            <div className="mt-1">
              <UnoMiniFan count={seat.handCount} />
            </div>
          </div>
        </div>

        {/* Catch UNO +2 Button */}
        {isCatchable && (
          <button
            type="button"
            disabled={commandPending}
            onClick={(e) => {
              e.stopPropagation();
              void dispatchCommand({ type: 'CATCH_UNO', targetPlayerId: seat.playerId });
            }}
            {...tip('抓漏 +2！', `${seat.name} 仅剩 1 张牌却忘喊 UNO，立刻举报令其罚摸 2 张！`, '抓漏', 'uno')}
            className="inline-flex w-full animate-pulse items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-gradient-to-r from-rose-600 to-red-600 px-3 py-1.5 text-sm font-black text-white shadow-lg transition hover:brightness-110"
          >
            <BellRing className="h-4 w-4" />
            抓漏罚摸 +2!
          </button>
        )}

        {/* 7-0 DLC Swap Target Action */}
        {isSwapTarget && (
          <button
            type="button"
            disabled={commandPending}
            onClick={() =>
              void dispatchCommand({ type: 'CHOOSE_SWAP_TARGET', targetPlayerId: seat.playerId })
            }
            {...tip('互换全部手牌', `与 ${seat.name}（当前 ${seat.handCount} 张）互换手牌！`, '7号换牌', 'uno')}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-gradient-to-r from-amber-400 to-yellow-400 px-3 py-1.5 text-sm font-black text-stone-950 shadow-lg transition hover:brightness-110"
          >
            <ArrowLeftRight className="h-4 w-4" />
            点击互换手牌 ({seat.handCount}张)
          </button>
        )}
      </div>
    );

    return (
      <div key={seat.playerId} className="w-56 sm:w-60">
        {cardContent}
      </div>
    );
  };

  const canClickDrawPile =
    !commandPending &&
    isMyTurn &&
    ((view.phase === 'PLAY_TURN' && Boolean(actions?.canDraw)) ||
      (view.phase === 'PENALTY_RESPONSE' && Boolean(actions?.canAcceptPenalty)));

  const handleDrawPileClick = () => {
    if (!canClickDrawPile) return;
    if (view.phase === 'PENALTY_RESPONSE' && actions?.canAcceptPenalty) {
      void dispatchCommand({ type: 'ACCEPT_PENALTY' });
    } else if (view.phase === 'PLAY_TURN' && actions?.canDraw) {
      void dispatchCommand({ type: 'DRAW_CARD' });
    }
  };

  const drawnCard = view.drawnCardId
    ? myHand.find((c) => c.id === view.drawnCardId) ?? null
    : null;

  return (
    <div
      className="relative flex h-full w-full flex-col justify-between overflow-hidden px-3 pb-12 pt-4 sm:px-5"
      style={{
        backgroundImage: 'url(/assets/uno/table_bg.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      {/* Dynamic Ambient Color Glow matching current activeColor */}
      <div
        className="pointer-events-none absolute inset-0 transition-all duration-700"
        style={{
          background: `radial-gradient(circle at 50% 45%, ${activeMeta.glow.replace('0.65', '0.22')} 0%, rgba(10,6,9,0.52) 60%, rgba(7,4,6,0.82) 100%)`,
        }}
      />

      {/* Minimal Top Status Bar (DLC tags + last action ticker) */}
      <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-wrap items-center justify-center gap-2">
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-black/65 px-4 py-1 text-sm font-black text-amber-100 backdrop-blur-md">
          <span
            className="h-3 w-3 rounded-full ring-2 ring-white/80"
            style={{ backgroundColor: activeMeta.hex }}
          />
          <span>{view.lastActionNote}</span>
        </div>
        {view.enabledDlcs.map((dlcId) => (
          <span
            key={dlcId}
            className="rounded-full border border-amber-300/35 bg-rose-950/70 px-2.5 py-0.5 text-xs font-black text-amber-200 backdrop-blur-sm"
          >
            ✦ {UNO_DLC_BY_ID[dlcId]?.name.split('（')[0] ?? dlcId}
          </span>
        ))}
      </div>

      {/* Main Corner-Surrounded Tabletop Grid */}
      <div className="relative z-10 flex min-h-0 flex-1 flex-col justify-between gap-2 py-2">
        {/* TOP OPPONENTS ROW */}
        <div
          data-tour="uno-opponents"
          className="flex flex-wrap items-start justify-center gap-3 px-4"
        >
          {topOpps.map(renderOpponentMat)}
        </div>

        {/* MIDDLE ROW: LEFT OPPONENTS | CENTER UNO ARENA | RIGHT OPPONENTS */}
        <div className="flex min-h-0 flex-1 items-center justify-between gap-3 px-1 sm:px-3">
          {/* Left Corner Column */}
          <div className="flex flex-col items-start justify-center gap-3">
            {leftOpps.map(renderOpponentMat)}
          </div>

          {/* CENTER PARTY TABLE ARENA */}
          <div
            data-tour="uno-center"
            className="relative mx-auto flex flex-col items-center justify-center px-6 py-4"
          >
            {/* Glowing Color + Direction Orbital Ring */}
            <div className="relative flex min-h-[220px] min-w-[330px] flex-col items-center justify-center sm:min-h-[250px] sm:min-w-[400px]">
              <UnoDirectionOrb activeColor={view.activeColor} direction={view.direction} />

              {/* Direction & Active Color Badge at top of ring */}
              <div className="relative z-10 mb-3 flex items-center gap-2.5">
                <span
                  className="inline-flex items-center gap-1.5 rounded-full border-2 border-white/80 px-3.5 py-1 text-sm font-black text-white shadow-lg"
                  style={{
                    backgroundColor: activeMeta.hex,
                    boxShadow: `0 0 18px ${activeMeta.glow}`,
                  }}
                >
                  当前花色：{activeMeta.name}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/45 bg-black/75 px-3 py-1 text-sm font-black text-amber-200 shadow">
                  {view.direction === 1 ? (
                    <>
                      <RotateCw className="h-4 w-4 text-amber-300" /> 顺时针
                    </>
                  ) : (
                    <>
                      <RotateCcw className="h-4 w-4 text-amber-300" /> 逆时针
                    </>
                  )}
                </span>
              </div>

              {/* Draw Pile + Discard Pile Side-by-Side */}
              <div className="relative z-10 flex items-center justify-center gap-7 sm:gap-10">
                {/* Interactive Draw Pile */}
                <button
                  type="button"
                  disabled={!canClickDrawPile}
                  onClick={handleDrawPileClick}
                  {...tip(
                    view.phase === 'PENALTY_RESPONSE'
                      ? `领罚摸 ${view.pendingDrawCount} 张`
                      : '牌库摸牌',
                    view.phase === 'PENALTY_RESPONSE'
                      ? `接受累计罚摸 ${view.pendingDrawCount} 张牌并结束本回合。`
                      : `从剩余 ${view.drawPileCount} 张牌库中摸牌；若摸到可出的牌可选择立即打出！`,
                    `余 ${view.drawPileCount} 张`,
                    'uno',
                  )}
                  className={`group relative flex flex-col items-center transition ${
                    canClickDrawPile
                      ? 'cursor-pointer hover:-translate-y-1.5 active:translate-y-0'
                      : 'cursor-default opacity-90'
                  }`}
                >
                  {/* Stack depth illusion */}
                  <div className="relative">
                    <div className="pointer-events-none absolute -left-1.5 top-1.5 h-full w-full rounded-xl bg-zinc-900/90 ring-1 ring-white/25" />
                    <div className="pointer-events-none absolute -left-0.5 top-0.5 h-full w-full rounded-xl bg-zinc-950/95 ring-1 ring-white/30" />
                    <UnoCardBack
                      size="lg"
                      className={
                        canClickDrawPile
                          ? view.phase === 'PENALTY_RESPONSE'
                            ? 'ring-4 ring-rose-400 shadow-[0_0_28px_rgba(244,63,94,0.85)]'
                            : 'ring-4 ring-amber-300 shadow-[0_0_26px_rgba(251,191,36,0.75)]'
                          : ''
                      }
                    />
                    <span className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-amber-300/60 bg-black/90 px-3 py-0.5 text-sm font-black text-amber-200 shadow-lg">
                      牌库 ×{view.drawPileCount}
                    </span>
                  </div>
                </button>

                {/* Discard Pile with recent trail */}
                <div className="relative flex flex-col items-center">
                  <div className="relative">
                    {view.recentDiscards.slice(0, -1).map((c, idx) => (
                      <div
                        key={c.id}
                        style={{
                          transform: `rotate(${(idx - 1.5) * 11}deg) translate(${(idx - 1) * 5}px, 2px)`,
                        }}
                        className="pointer-events-none absolute inset-0 opacity-65"
                      >
                        <UnoCardFace card={c} size="lg" />
                      </div>
                    ))}
                    <motion.div
                      key={view.topDiscard.id}
                      initial={{ scale: 1.18, y: -18, rotate: -8, opacity: 0.7 }}
                      animate={{ scale: 1, y: 0, rotate: 0, opacity: 1 }}
                      transition={{ type: 'spring', stiffness: 320, damping: 22 }}
                      className="relative z-10"
                    >
                      <UnoCardFace
                        card={view.topDiscard}
                        size="lg"
                        activeWildColor={view.topDiscard.color === 'wild' ? view.activeColor : undefined}
                        highlighted
                      />
                    </motion.div>
                  </div>
                </div>
              </div>
            </div>

            {/* Contextual Center Action Strip (Penalty / Drawn Card / 7-Swap) */}
            <div className="relative z-20 mt-2 flex flex-wrap items-center justify-center gap-2.5">
              {view.phase === 'PENALTY_RESPONSE' && view.pendingDrawCount > 0 && (
                <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border-2 border-rose-400/80 bg-rose-950/90 px-4 py-2 shadow-[0_0_28px_rgba(244,63,94,0.55)]">
                  <span className="inline-flex items-center gap-1.5 text-base font-black text-amber-200">
                    <Flame className="h-5 w-5 text-rose-400" />
                    待罚摸 +{view.pendingDrawCount} 张
                  </span>
                  {isMyTurn && actions?.canAcceptPenalty && (
                    <button
                      type="button"
                      disabled={commandPending}
                      onClick={() => void dispatchCommand({ type: 'ACCEPT_PENALTY' })}
                      {...tip('领罚摸牌', `乖乖摸 ${view.pendingDrawCount} 张牌并结束本回合`, '领罚', 'uno')}
                      className="rounded-xl border border-amber-200 bg-rose-600 px-3.5 py-1.5 text-sm font-black text-white shadow transition hover:bg-rose-500"
                    >
                      领罚摸 {view.pendingDrawCount} 张
                    </button>
                  )}
                  {isMyTurn && actions?.canChallengeWild4 && (
                    <button
                      type="button"
                      disabled={commandPending}
                      onClick={() => void dispatchCommand({ type: 'CHALLENGE_WILD4' })}
                      {...tip(
                        '质疑 +4 偷出！',
                        '检查上家打 +4 时是否仍有同色手牌：质疑成功则上家罚摸 4 张；失败则你改摸 6 张！',
                        '官方质疑',
                        'uno',
                      )}
                      className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-400 px-3.5 py-1.5 text-sm font-black text-stone-950 shadow transition hover:bg-amber-300"
                    >
                      <ShieldAlert className="h-4 w-4" />
                      质疑 +4！
                    </button>
                  )}
                  {isMyTurn && (actions?.stackableCardIds.length ?? 0) > 0 && (
                    <span className="rounded-lg bg-amber-400/20 px-2.5 py-1 text-xs font-black text-amber-200">
                      ⚡ 点手中高亮 +2/+4 可继续叠伤！
                    </span>
                  )}
                </div>
              )}

              {isMyTurn && view.phase === 'DRAWN_PLAY_OR_PASS' && drawnCard && (
                <div className="flex flex-wrap items-center justify-center gap-2.5 rounded-2xl border-2 border-amber-300/80 bg-[#24130b]/95 px-4 py-2 shadow-xl">
                  <span className="text-sm font-black text-amber-100">
                    刚摸到【{unoCardTitle(drawnCard)}】可立即打出！
                  </span>
                  <button
                    type="button"
                    disabled={commandPending}
                    onClick={() => handleCardClick(drawnCard)}
                    {...tip('立即打出刚摸的牌', `直接将刚摸到的 ${unoCardTitle(drawnCard)} 打到桌面`, '立即出牌', 'uno')}
                    className="rounded-xl border border-amber-200 bg-gradient-to-r from-emerald-500 to-green-600 px-4 py-1.5 text-sm font-black text-white shadow transition hover:brightness-110"
                  >
                    立即打出
                  </button>
                  <button
                    type="button"
                    disabled={commandPending}
                    onClick={() => void dispatchCommand({ type: 'PASS_AFTER_DRAW' })}
                    {...tip('保留手牌并跳过', '将刚摸到的牌留在手中，轮到下一位玩家', '保留', 'uno')}
                    className="rounded-xl border border-amber-400/45 bg-stone-800 px-4 py-1.5 text-sm font-black text-amber-100 shadow transition hover:bg-stone-700"
                  >
                    保留跳过
                  </button>
                </div>
              )}

              {isMyTurn && view.phase === 'CHOOSE_SWAP_TARGET' && (
                <div className="inline-flex items-center gap-2 rounded-2xl border-2 border-amber-300 bg-amber-500/20 px-5 py-2 text-base font-black text-amber-100 shadow-[0_0_24px_rgba(251,191,36,0.45)]">
                  <ArrowLeftRight className="h-5 w-5 text-amber-300" />
                  打出数字 7！请点击任意一位对手的「互换手牌」按钮
                </div>
              )}
            </div>
          </div>

          {/* Right Corner Column */}
          <div className="flex flex-col items-end justify-center gap-3">
            {rightOpps.map(renderOpponentMat)}
          </div>
        </div>

        {/* BOTTOM PERSONAL MAT & HAND FAN (max-w-[700px] centered + pb-12 -> zero overlap with bottom-right shell buttons!) */}
        {mySeat && (
          <div
            data-tour="uno-my-hand"
            className={`relative mx-auto w-full max-w-[700px] rounded-3xl border-2 px-4 pb-3 pt-3 backdrop-blur-md transition-all ${
              isMyTurn && view.phase !== 'FINISHED'
                ? 'turn-spotlight-gold border-amber-300 bg-[#21100d]/92'
                : 'border-amber-400/30 bg-[#140a0e]/88 shadow-[0_14px_36px_rgba(0,0,0,0.78)]'
            }`}
          >
            {/* Active Turn Floating Badge on My Mat */}
            {isMyTurn && view.phase !== 'FINISHED' && (
              <span className="absolute -top-3.5 left-6 z-20 inline-flex items-center gap-1 rounded-full border border-amber-200 bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 px-3.5 py-0.5 text-xs font-black text-stone-950 shadow-[0_0_18px_rgba(251,191,36,0.85)]">
                <Zap className="h-3.5 w-3.5 fill-stone-950" />
                轮到你行动
              </span>
            )}

            {/* Compact My Identity & Action Controls Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
              <div className="flex items-center gap-2.5">
                <img
                  src={resolveAvatar(mySeat.playerId)}
                  alt={mySeat.name}
                  className={`h-11 w-11 rounded-2xl border-2 object-cover ${
                    isMyTurn ? 'border-amber-300' : 'border-amber-400/45'
                  }`}
                />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-base font-black text-amber-50">
                      {mySeat.name}
                      {!isSpectator ? '（你）' : '（观战视角）'}
                    </span>
                    <span className="rounded-lg bg-black/60 px-2 py-0.5 text-sm font-black text-amber-200 ring-1 ring-amber-400/35">
                      手牌 ×{mySeat.handCount}
                    </span>
                    {mySeat.saidUno && mySeat.handCount <= 2 && (
                      <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-xs font-black italic text-amber-200 ring-1 ring-amber-300">
                        已喊 UNO!
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Right Controls: Quick Draw + Dedicated UNO! Shout Button */}
              <div className="flex items-center gap-2">
                {isMyTurn && view.phase === 'PLAY_TURN' && actions?.canDraw && (
                  <button
                    type="button"
                    disabled={commandPending}
                    onClick={() => void dispatchCommand({ type: 'DRAW_CARD' })}
                    {...tip('摸一张牌', '无牌可出或策略保留时，从牌库摸牌', '摸牌', 'uno')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/65 bg-amber-500/20 px-3.5 py-1.5 text-sm font-black text-amber-100 transition hover:bg-amber-500/35"
                  >
                    <Hand className="h-4 w-4 text-amber-300" />
                    摸牌
                  </button>
                )}

                <button
                  type="button"
                  data-tour="uno-call-btn"
                  disabled={commandPending || isSpectator || !actions?.canCallUno}
                  onClick={() => void dispatchCommand({ type: 'CALL_UNO' })}
                  {...tip(
                    '高喊 UNO！',
                    actions?.canCallUno
                      ? '立即大喊 UNO！保护自己不被对手抓漏罚摸 2 张！'
                      : '当你手牌仅剩 2 张准备出牌、或刚打出剩 1 张时，点此高喊 UNO！',
                    actions?.canCallUno ? '快喊！' : 'UNO',
                    'uno',
                  )}
                  className={`inline-flex items-center gap-1.5 rounded-xl border-2 px-4 py-1.5 text-base font-black italic tracking-wide transition ${
                    actions?.canCallUno
                      ? 'animate-bounce border-amber-200 bg-gradient-to-r from-rose-500 via-red-600 to-amber-500 text-white shadow-[0_0_24px_rgba(244,63,94,0.9)] hover:brightness-110'
                      : 'cursor-not-allowed border-amber-400/25 bg-black/45 text-amber-200/45'
                  }`}
                >
                  <Sparkles className="h-4 w-4" />
                  UNO!
                </button>
              </div>
            </div>

            {/* Hand Fan Cards */}
            {isSpectator ? (
              <div className="flex h-28 items-center justify-center rounded-2xl border border-dashed border-amber-400/25 bg-black/35 text-sm font-bold text-amber-200/70">
                观战模式下双方手牌保持保密，仅展示牌桌公开信息
              </div>
            ) : (
              <div className="flex items-end justify-center overflow-x-auto pb-1 pt-4">
                <div className="flex items-end justify-center px-3">
                  {myHand.map((card, idx) => {
                    const isPlayable = isMyTurn && view.phase === 'PLAY_TURN' && playableSet.has(card.id);
                    const isStackable =
                      isMyTurn && view.phase === 'PENALTY_RESPONSE' && stackableSet.has(card.id);
                    const isDrawnPlayable =
                      isMyTurn &&
                      view.phase === 'DRAWN_PLAY_OR_PASS' &&
                      actions?.canPlayDrawnCard &&
                      view.drawnCardId === card.id;
                    const isJumpIn = !isMyTurn && jumpInSet.has(card.id);
                    const actionable = isPlayable || isStackable || isDrawnPlayable || isJumpIn;

                    const badgeText = isJumpIn
                      ? '抢打!'
                      : isStackable
                        ? '叠伤!'
                        : isDrawnPlayable
                          ? '刚摸可出'
                          : undefined;

                    const overlapMargin =
                      myHand.length > 10
                        ? '-ml-9 sm:-ml-8'
                        : myHand.length > 7
                          ? '-ml-6 sm:-ml-5'
                          : '-ml-3 sm:-ml-2';

                    return (
                      <motion.button
                        key={card.id}
                        type="button"
                        disabled={!actionable || commandPending}
                        onClick={() => handleCardClick(card)}
                        whileHover={actionable ? { y: -18, scale: 1.07, zIndex: 40 } : undefined}
                        whileTap={actionable ? { scale: 0.96 } : undefined}
                        {...tip(
                          unoCardTitle(card),
                          actionable
                            ? `${unoCardDescription(card)}（点击立即打出）`
                            : `${unoCardDescription(card)}（当前回合不可打出）`,
                          badgeText ?? (actionable ? '可打出' : `${card.points}分`),
                          'uno',
                        )}
                        className={`relative transition-transform focus:outline-none ${
                          idx === 0 ? '' : overlapMargin
                        } ${actionable ? '-translate-y-3 cursor-pointer' : 'translate-y-1 cursor-not-allowed'}`}
                        style={{ zIndex: idx + 1 }}
                      >
                        {badgeText && (
                          <span className="pointer-events-none absolute -top-6 left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded-full border border-amber-200 bg-rose-600 px-2 py-0.5 text-[11px] font-black text-amber-100 shadow-lg">
                            {badgeText}
                          </span>
                        )}
                        <UnoCardFace
                          card={card}
                          size="md"
                          highlighted={actionable}
                          dimmed={!actionable}
                        />
                      </motion.button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 4-COLOR WILD PICKER MODAL */}
      <AnimatePresence>
        {wildChoiceTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.9, y: 16 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 12 }}
              className="w-full max-w-md rounded-3xl border-2 border-amber-300/70 bg-[#1a0d12] p-6 text-center shadow-[0_24px_70px_rgba(0,0,0,0.9)]"
            >
              <div className="flex flex-col items-center">
                <UnoCardFace card={wildChoiceTarget.card} size="sm" highlighted />
                <h3 className="mt-3 text-xl font-black text-amber-100">选择牌桌新颜色</h3>
                <p className="mt-1 text-xs text-amber-200/75">
                  下家必须按你指定的新颜色继续出牌
                </p>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3">
                {UNO_COLORS.map((color) => {
                  const meta = UNO_COLOR_META[color];
                  return (
                    <button
                      key={color}
                      type="button"
                      disabled={commandPending}
                      onClick={() => handleWildColorPick(color)}
                      {...tip(`变为${meta.name}色`, `将牌桌当前花色切换为${meta.name}色`, `${meta.name}色`, 'uno')}
                      style={{
                        background: `linear-gradient(145deg, ${meta.lightHex} 0%, ${meta.hex} 55%, ${meta.darkHex} 100%)`,
                        boxShadow: `0 8px 22px ${meta.glow}`,
                      }}
                      className="flex items-center justify-center gap-2 rounded-2xl border-2 border-white/85 py-4 text-xl font-black text-white transition hover:scale-[1.03] active:scale-95"
                    >
                      {meta.name}色
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setWildChoiceTarget(null)}
                {...tip('取消选色', '暂不打出这张万能牌，返回手牌区', '取消', 'uno')}
                className="mt-4 inline-flex items-center gap-1 rounded-xl border border-amber-400/35 bg-black/50 px-5 py-2 text-sm font-black text-amber-200 transition hover:bg-black/75"
              >
                <AlertTriangle className="h-4 w-4" />
                取消出牌
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
