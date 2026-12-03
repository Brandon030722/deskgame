import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Lock,
  Radio,
  Repeat,
  ShieldAlert,
  Shuffle,
  Skull,
  X,
} from 'lucide-react';
import {
  FENGSHENG_ACTION_META,
  FENGSHENG_CHARACTER_BY_ID,
  FENGSHENG_DLC_BY_ID,
  FENGSHENG_FACTION_META,
  resolveUserAvatar,
  type FengshengCard,
  type FengshengCommand,
  type FengshengPlayerPublicView,
  type FengshengPlayerView,
} from '@deskgame/shared';
import {
  FENGSHENG_COLOR_META,
  FENGSHENG_DELIVERY_META,
  FengshengActionIcon,
  FengshengDeckStack,
  FengshengDeliveryIcon,
  FengshengHandFanMini,
  FengshengIntelCardBack,
  FengshengIntelCardFace,
  FengshengIntelSlotTrack,
  FengshengWaxSeal,
} from '../../design/FengshengIcons';
import { tip } from '../../design/GameTooltip';
import { OrnateCornerBrackets } from '../../design/TactilePrimitives';
import { modalRevealVariants, OJO_SPRING } from '../../design/ojoMotion';
import type { GameStageProps } from '../types';

type CardModalState =
  | { kind: 'hand_card'; card: FengshengCard }
  | { kind: 'transfer'; cardId: string };

export function FengshengStage({
  view,
  myPlayerId,
  isSpectator,
  commandPending,
  playerAvatars = {},
  dispatchCommand,
  onBackToShelf,
}: GameStageProps<FengshengPlayerView, FengshengCommand>) {
  const [peekSecret, setPeekSecret] = useState(false);
  const [modal, setModal] = useState<CardModalState | null>(null);
  const [selectedTargetId, setSelectedTargetId] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState('');

  const me = view.players.find((p) => p.playerId === myPlayerId) ?? null;
  const actions = view.availableActions;

  const opponents = useMemo(() => {
    if (!me) return view.players;
    const myIdx = view.players.findIndex((p) => p.playerId === me.playerId);
    const ordered: FengshengPlayerPublicView[] = [];
    for (let offset = 1; offset < view.players.length; offset += 1) {
      ordered.push(view.players[(myIdx + offset) % view.players.length]);
    }
    return ordered;
  }, [view.players, me]);

  const sendCommand = async (cmd: FengshengCommand) => {
    if (commandPending) return;
    setErrorMsg('');
    const ack = await dispatchCommand(cmd);
    if (!ack.ok && ack.errorMessage) {
      setErrorMsg(ack.errorMessage);
      window.setTimeout(() => setErrorMsg(''), 2800);
    } else {
      setModal(null);
      setSelectedTargetId('');
    }
  };

  const myHand = me?.hand ?? [];
  const myCharDef = me?.characterId ? FENGSHENG_CHARACTER_BY_ID[me.characterId] : null;
  const myBlackLimit =
    me?.characterId === 'wang_tianxiang' && me.characterRevealed ? 4 : 3;

  const isMyActionTurn =
    view.phase === 'ACTION_PHASE' && view.currentTurnPlayerId === myPlayerId && !isSpectator;
  const isCurrentHolder =
    view.phase === 'INTEL_PASSING' &&
    view.inTransit?.currentHolderId === myPlayerId &&
    !isSpectator;

  const transitSender = view.inTransit
    ? view.players.find((p) => p.playerId === view.inTransit!.senderId)
    : null;
  const transitHolder = view.inTransit
    ? view.players.find((p) => p.playerId === view.inTransit!.currentHolderId)
    : null;
  const activeTurnPlayer = view.players.find((p) => p.playerId === view.currentTurnPlayerId);

  const openHandCardModal = (card: FengshengCard) => {
    if (!isMyActionTurn || !actions) return;
    setModal({ kind: 'hand_card', card });
    const defaultTarget =
      card.action === 'burn'
        ? (actions.burnTargetIds[0] ?? '')
        : (actions.aliveTargetIds[0] ?? '');
    setSelectedTargetId(defaultTarget);
  };

  const probedEntries = Object.entries(view.probedFactions);

  return (
    <div className="relative flex h-screen w-full flex-col justify-between overflow-hidden bg-[#0c110e] text-amber-50 select-none">
      {/* 1940s Noir Mahogany & Emerald Leather Desk Background */}
      <div
        className="pointer-events-none absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: "url('/assets/fengsheng/table_bg.jpg')" }}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/60" />

      {/* ==================== SLIM TOP BRASS INSTRUMENTS ==================== */}
      <header className="relative z-20 flex items-center justify-between gap-2 px-4 pt-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBackToShelf}
            {...tip(
              '离开牌桌返回书架',
              '退出当前《风声》对局并回到桌游工作台首页。',
              undefined,
              'fengsheng',
            )}
            className="ticket-notch inline-flex items-center gap-1.5 border border-amber-400/65 bg-[#1b1209]/92 px-3 py-1.5 text-xs font-black text-amber-100 shadow-lg hover:bg-amber-500/20"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>书架</span>
          </button>

          <div
            {...tip(
              `第 ${view.turnCount} 轮暗战`,
              `牌库余 ${view.deckCount} 张 · 弃牌堆 ${view.discardCount} 张 · 已阵亡 ${view.eliminatedCount} 人`,
              '战局仪',
              'fengsheng',
            )}
            className="ticket-notch inline-flex items-center gap-2 border border-amber-400/50 bg-[#121c16]/92 px-3 py-1.5 font-mono text-xs font-black text-amber-100 shadow"
          >
            <Radio className="h-3.5 w-3.5 text-emerald-400" />
            <span>R{view.turnCount}</span>
            {view.eliminatedCount > 0 && (
              <span className="inline-flex items-center gap-0.5 rounded bg-rose-600/40 px-1.5 py-0.5 text-[10px] text-rose-200">
                <Skull className="h-3 w-3" /> {view.eliminatedCount}
              </span>
            )}
          </div>
        </div>

        {/* Minimal Floating Event Toast (compact single line, zero clutter) */}
        <div className="hidden max-w-md truncate rounded-full border border-amber-400/35 bg-black/55 px-4 py-1 text-[11px] font-bold text-amber-100/90 backdrop-blur-sm md:block">
          {errorMsg ? <span className="text-rose-300">⚠ {errorMsg}</span> : view.lastActionNote}
        </div>

        {/* Enabled DLC Medals */}
        <div className="flex items-center gap-1.5">
          {view.enabledDlcs.map((dlcId) => (
            <span
              key={dlcId}
              {...tip(
                FENGSHENG_DLC_BY_ID[dlcId]?.name ?? dlcId,
                FENGSHENG_DLC_BY_ID[dlcId]?.description ?? '',
                '已启扩展',
                'fengsheng',
              )}
              className="rounded-md border border-amber-400/45 bg-[#19120a]/88 px-2 py-1 text-[10px] font-black text-amber-200"
            >
              {FENGSHENG_DLC_BY_ID[dlcId]?.name.split('（')[0] ?? dlcId}
            </span>
          ))}
        </div>
      </header>

      {/* ==================== GRAPHIC OPPONENT DOSSIER SEATS ==================== */}
      <section
        data-tour="fengsheng-opponents"
        className="relative z-10 mx-auto mt-2 grid w-full max-w-6xl gap-3 px-4 sm:px-6"
        style={{
          gridTemplateColumns: `repeat(${Math.min(opponents.length, 4)}, minmax(0, 1fr))`,
        }}
      >
        {opponents.map((opp) => {
          const isTurn =
            view.phase === 'ACTION_PHASE' && view.currentTurnPlayerId === opp.playerId;
          const isHolder =
            view.phase === 'INTEL_PASSING' && view.inTransit?.currentHolderId === opp.playerId;
          const highlighted = isTurn || isHolder;
          const charDef = opp.characterId ? FENGSHENG_CHARACTER_BY_ID[opp.characterId] : null;
          const deathLimit =
            opp.characterId === 'wang_tianxiang' && opp.characterRevealed ? 4 : 3;

          return (
            <div
              key={opp.playerId}
              {...tip(
                `${opp.name}${charDef ? ` · ${charDef.name}` : ''}`,
                charDef
                  ? `技能【${charDef.skillName}】：${charDef.skillDesc}`
                  : '特工角色尚未亮明。',
                opp.alive
                  ? `红${opp.redIntel.length} 蓝${opp.blueIntel.length} 黑${opp.blackIntel.length}/${deathLimit}`
                  : '已阵亡',
                'fengsheng',
              )}
              className={`relative flex flex-col justify-between rounded-2xl border-2 px-3 py-2.5 backdrop-blur-md transition ${
                !opp.alive
                  ? 'border-stone-600/60 bg-stone-950/75 opacity-60 grayscale'
                  : highlighted
                    ? 'turn-spotlight-gold border-amber-300 bg-[#1a251c]/95 shadow-[0_0_26px_rgba(251,191,36,0.48)]'
                    : 'border-amber-500/35 bg-[#101813]/88 shadow-xl'
              }`}
            >
              {/* Top Row: Portrait + Name/Role + Wax Seal / Hand Fan */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="relative shrink-0">
                    <img
                      src={resolveUserAvatar(playerAvatars[opp.playerId], opp.playerId)}
                      alt={opp.name}
                      className={`h-11 w-11 rounded-full border-2 object-cover shadow-md ${
                        highlighted ? 'border-amber-300' : 'border-amber-500/55'
                      }`}
                    />
                    {!opp.alive && (
                      <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-rose-700 text-white shadow">
                        <Skull className="h-3 w-3" />
                      </span>
                    )}
                    {opp.locked && opp.alive && (
                      <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full border border-rose-200 bg-rose-600 text-white shadow">
                        <Lock className="h-3 w-3" />
                      </span>
                    )}
                    {opp.diverted && opp.alive && (
                      <span className="absolute -left-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full border border-indigo-200 bg-indigo-600 text-white shadow">
                        <Shuffle className="h-3 w-3" />
                      </span>
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="truncate text-xs font-black text-amber-50">{opp.name}</div>
                    <div className="mt-0.5 inline-flex items-center gap-1 rounded bg-black/45 px-1.5 py-0.5 text-[10px] font-black text-amber-200/90">
                      {charDef ? charDef.name : '暗置特工'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {opp.faction && <FengshengWaxSeal faction={opp.faction} size={30} />}
                  <FengshengHandFanMini count={opp.handCount} />
                </div>
              </div>

              {/* Bottom Row: Physical Visual Red / Blue / Black Mini Intel Card Slots */}
              <div className="mt-2.5 flex items-center justify-between border-t border-white/10 pt-2">
                <FengshengIntelSlotTrack
                  redCount={opp.redIntel.length}
                  blueCount={opp.blueIntel.length}
                  blackCount={opp.blackIntel.length}
                  blackLimit={deathLimit}
                  compact
                />
                {highlighted && (
                  <span className="h-2.5 w-2.5 animate-ping rounded-full bg-amber-300" />
                )}
              </div>
            </div>
          );
        })}
      </section>

      {/* ==================== CENTER TELEGRAPH TABLE & PHYSICAL DECKS ==================== */}
      <main
        data-tour="fengsheng-center"
        className="relative z-10 mx-auto my-auto flex w-full max-w-6xl items-center justify-between gap-4 px-6 py-2"
      >
        {/* Left: Physical 3D Stacked Draw Pile */}
        <div
          {...tip(
            '情报密电牌库',
            `牌库剩余 ${view.deckCount} 张密电牌；牌库摸空后会自动重洗弃牌堆。`,
            `${view.deckCount}张`,
            'fengsheng',
          )}
          className="hidden shrink-0 lg:block"
        >
          <FengshengDeckStack count={view.deckCount} label="牌库" />
        </div>

        {/* Center: Live Visual Telegraph Rail OR Active Turn Beacon */}
        <div className="flex flex-1 flex-col items-center justify-center">
          {view.phase === 'INTEL_PASSING' && view.inTransit ? (
            <motion.div
              key={`transit-${view.inTransit.currentHolderId}-${Boolean(view.inTransit.revealedCard)}`}
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={OJO_SPRING.slide}
              className="flex flex-col items-center gap-4"
            >
              {/* Visual Avatar-to-Avatar Telegraph Wire */}
              <div className="flex items-center gap-4">
                {/* Sender Portrait */}
                {transitSender && (
                  <div className="flex flex-col items-center gap-1">
                    <img
                      src={resolveUserAvatar(
                        playerAvatars[transitSender.playerId],
                        transitSender.playerId,
                      )}
                      alt={transitSender.name}
                      className="h-12 w-12 rounded-full border-2 border-amber-400/80 object-cover shadow-xl"
                    />
                    <span className="rounded bg-black/65 px-2 py-0.5 text-[10px] font-black text-amber-200">
                      {transitSender.name}
                    </span>
                  </div>
                )}

                {/* Animated Glowing Brass Wire + Floating Illustrated Card */}
                <div className="relative flex items-center gap-3">
                  <div className="h-[3px] w-10 rounded-full bg-gradient-to-r from-amber-500/40 via-amber-300 to-amber-400 shadow-[0_0_10px_#fbbf24]" />

                  <motion.div
                    animate={{ y: [0, -5, 0] }}
                    transition={{ repeat: Infinity, duration: 2.6, ease: 'easeInOut' }}
                    className="relative"
                  >
                    {view.inTransit.revealedCard ? (
                      <FengshengIntelCardFace
                        card={view.inTransit.revealedCard}
                        size="lg"
                        highlighted
                      />
                    ) : (
                      <FengshengIntelCardBack delivery={view.inTransit.delivery} size="lg" />
                    )}

                    {/* Compact Visual Delivery / Bounce Badge */}
                    <div className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-amber-300 bg-[#1a1109]/95 px-2.5 py-0.5 text-[10px] font-black text-amber-200 shadow-lg">
                      {view.inTransit.returnedToSender
                        ? '↩ 已退回'
                        : FENGSHENG_DELIVERY_META[view.inTransit.delivery].short}
                    </div>
                  </motion.div>

                  <div className="flex items-center">
                    <div className="h-[3px] w-10 rounded-full bg-gradient-to-r from-amber-400 via-amber-300 to-emerald-400 shadow-[0_0_10px_#fbbf24]" />
                    <ArrowRight className="-ml-1.5 h-5 w-5 text-amber-300" />
                  </div>
                </div>

                {/* Current Holder Portrait */}
                {transitHolder && (
                  <div className="flex flex-col items-center gap-1">
                    <div className="relative">
                      <img
                        src={resolveUserAvatar(
                          playerAvatars[transitHolder.playerId],
                          transitHolder.playerId,
                        )}
                        alt={transitHolder.name}
                        className="h-14 w-14 rounded-full border-[3px] border-amber-300 object-cover shadow-[0_0_24px_rgba(251,191,36,0.7)]"
                      />
                      {transitHolder.locked && (
                        <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full border border-rose-200 bg-rose-600 text-white shadow">
                          <Lock className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </div>
                    <span className="rounded bg-amber-400 px-2 py-0.5 text-[10px] font-black text-stone-950 shadow">
                      {transitHolder.name}
                    </span>
                  </div>
                )}
              </div>

              {/* Crisp Icon-First Decision Stamps */}
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                {isCurrentHolder && actions?.canReceiveIntel && (
                  <motion.button
                    type="button"
                    whileHover={{ y: -2, scale: 1.03 }}
                    whileTap={{ scale: 0.96 }}
                    disabled={commandPending}
                    onClick={() => void sendCommand({ type: 'RECEIVE_INTEL' })}
                    {...tip(
                      '接收此密电',
                      '将当前传递到你面前的密电公开收进你的桌面情报区（注意：集满 3 张黑情报将阵亡！）。',
                      '接收',
                      'fengsheng',
                    )}
                    className="ticket-notch inline-flex items-center gap-1.5 border-2 border-emerald-200 bg-gradient-to-b from-emerald-400 to-emerald-600 px-5 py-2 text-sm font-black text-stone-950 shadow-[0_8px_22px_rgba(16,185,129,0.5)] hover:from-emerald-300 hover:to-emerald-500 disabled:opacity-50"
                  >
                    <Check className="h-4 w-4" />
                    <span>接收</span>
                  </motion.button>
                )}

                {isCurrentHolder && actions?.canPassIntel && (
                  <motion.button
                    type="button"
                    whileHover={{ y: -2, scale: 1.03 }}
                    whileTap={{ scale: 0.96 }}
                    disabled={commandPending}
                    onClick={() => void sendCommand({ type: 'PASS_INTEL' })}
                    {...tip(
                      '放行传给下家',
                      '不接收这份密电，让它继续传给下一位存活特工（若全员放行则会退回发报人）。',
                      '放行',
                      'fengsheng',
                    )}
                    className="ticket-notch inline-flex items-center gap-1.5 border-2 border-amber-300/85 bg-[#25180d]/95 px-5 py-2 text-sm font-black text-amber-100 shadow-lg hover:bg-[#3a2614] disabled:opacity-50"
                  >
                    <ArrowRight className="h-4 w-4" />
                    <span>放行</span>
                  </motion.button>
                )}

                {actions && actions.decryptCardIds.length > 0 && (
                  <motion.button
                    type="button"
                    whileHover={{ y: -2, scale: 1.03 }}
                    whileTap={{ scale: 0.96 }}
                    disabled={commandPending}
                    onClick={() =>
                      void sendCommand({
                        type: 'DECRYPT_INTEL',
                        cardId: actions.decryptCardIds[0],
                      })
                    }
                    {...tip(
                      '打出「破译」偷看密电',
                      '消耗手牌中 1 张【破译】牌，立刻秘密查看这份暗传密电的真实颜色！',
                      `×${actions.decryptCardIds.length}`,
                      'fengsheng',
                    )}
                    className="ticket-notch inline-flex items-center gap-1.5 border-2 border-sky-300 bg-sky-600 px-4 py-2 text-xs font-black text-white shadow-lg hover:bg-sky-500 disabled:opacity-50"
                  >
                    <Eye className="h-4 w-4" />
                    <span>破译</span>
                  </motion.button>
                )}

                {actions && actions.transferCardIds.length > 0 && (
                  <motion.button
                    type="button"
                    whileHover={{ y: -2, scale: 1.03 }}
                    whileTap={{ scale: 0.96 }}
                    disabled={commandPending}
                    onClick={() => {
                      setSelectedTargetId(actions.transferTargetIds[0] ?? '');
                      setModal({ kind: 'transfer', cardId: actions.transferCardIds[0] });
                    }}
                    {...tip(
                      '打出「转移」强行改道',
                      '消耗 1 张【转移】牌，无视锁定或退回限制，立刻把这份密电甩给任意存活玩家！',
                      `×${actions.transferCardIds.length}`,
                      'fengsheng',
                    )}
                    className="ticket-notch inline-flex items-center gap-1.5 border-2 border-purple-300 bg-purple-700 px-4 py-2 text-xs font-black text-white shadow-lg hover:bg-purple-600 disabled:opacity-50"
                  >
                    <Repeat className="h-4 w-4" />
                    <span>转移</span>
                  </motion.button>
                )}

                {actions && actions.interceptCardIds.length > 0 && (
                  <motion.button
                    type="button"
                    whileHover={{ y: -2, scale: 1.03 }}
                    whileTap={{ scale: 0.96 }}
                    disabled={commandPending}
                    onClick={() =>
                      void sendCommand({
                        type: 'INTERCEPT_INTEL',
                        cardId: actions.interceptCardIds[0],
                      })
                    }
                    {...tip(
                      '打出「截获」抢收情报',
                      '消耗手牌中 1 张【截获】牌，无视当前传递顺序，立刻强行抢走并接收这份密电！',
                      `×${actions.interceptCardIds.length}`,
                      'fengsheng',
                    )}
                    className="ticket-notch inline-flex items-center gap-1.5 border-2 border-rose-300 bg-rose-700 px-4 py-2 text-xs font-black text-white shadow-lg hover:bg-rose-600 disabled:opacity-50"
                  >
                    <ShieldAlert className="h-4 w-4" />
                    <span>截获</span>
                  </motion.button>
                )}
              </div>
            </motion.div>
          ) : (
            /* ACTION_PHASE: Sleek Visual Active Spy Medallion (zero text wall!) */
            <div className="flex flex-col items-center gap-2.5">
              {activeTurnPlayer && (
                <div className="relative">
                  <span className="absolute -inset-2 animate-pulse rounded-full border-2 border-amber-300/60" />
                  <img
                    src={resolveUserAvatar(
                      playerAvatars[activeTurnPlayer.playerId],
                      activeTurnPlayer.playerId,
                    )}
                    alt={activeTurnPlayer.name}
                    className="relative h-16 w-16 rounded-full border-[3px] border-amber-300 object-cover shadow-[0_0_28px_rgba(251,191,36,0.55)]"
                  />
                </div>
              )}
              <div className="ticket-notch border border-amber-300/75 bg-[#162018]/92 px-5 py-1.5 text-xs font-black tracking-wide text-amber-100 shadow-xl backdrop-blur-sm">
                {isMyActionTurn
                  ? '点击下方手牌 · 发动功能或发出密电'
                  : `${activeTurnPlayer?.name ?? ''} 正在筹划密电…`}
              </div>
            </div>
          )}
        </div>

        {/* Right: Physical Discard Tray */}
        <div
          {...tip(
            '弃牌堆',
            `已打出或销毁的功能牌 / 阵亡遗牌共 ${view.discardCount} 张。`,
            `${view.discardCount}张`,
            'fengsheng',
          )}
          className="hidden shrink-0 lg:flex lg:flex-col lg:items-center"
        >
          <div className="flex h-28 w-20 flex-col items-center justify-center rounded-lg border-2 border-dashed border-amber-400/35 bg-black/35 shadow-inner">
            <span className="font-mono text-lg font-black text-amber-200/80">
              {view.discardCount}
            </span>
            <span className="mt-0.5 text-[10px] font-black text-amber-200/55">弃牌</span>
          </div>
        </div>
      </main>

      {/* ==================== BOTTOM PERSONAL SPY DESK (0px OVERLAP WITH BOTTOM-RIGHT CONTROLS) ==================== */}
      {me && (
        <section
          data-tour="fengsheng-my-desk"
          className="relative z-20 mx-auto w-full max-w-[700px] px-3 pb-14 sm:pb-3"
        >
          <div
            className={`relative rounded-2xl border-2 bg-[#101813]/92 px-3.5 pb-2.5 pt-2.5 shadow-[0_-12px_34px_rgba(0,0,0,0.88)] backdrop-blur-md ${
              isMyActionTurn || isCurrentHolder
                ? 'turn-spotlight-gold border-amber-300'
                : 'border-amber-500/45'
            }`}
          >
            {/* Compact Visual Control Strip: Anti-Peep Locket + Role Chip + Physical Intel Slots */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-tour="fengsheng-dossier"
                  onPointerDown={() => setPeekSecret(true)}
                  onPointerUp={() => setPeekSecret(false)}
                  onPointerLeave={() => setPeekSecret(false)}
                  onPointerCancel={() => setPeekSecret(false)}
                  {...tip(
                    '按住查看绝密阵营与试探档案',
                    '长按不放即可查看你的真实阵营（红/蓝/绿）、获胜条件以及所有试探结果，松手立即防窥上锁！',
                    '防窥密卷',
                    'fengsheng',
                  )}
                  className={`ticket-notch inline-flex items-center gap-1.5 border-2 px-3 py-1 text-xs font-black shadow transition ${
                    peekSecret
                      ? 'border-amber-200 bg-amber-400 text-stone-950'
                      : 'border-amber-400/75 bg-[#25180c] text-amber-100 hover:bg-[#382513]'
                  }`}
                >
                  {peekSecret ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  <span>
                    {peekSecret && me.faction
                      ? FENGSHENG_FACTION_META[me.faction].name.split('（')[0]
                      : '按住看阵营'}
                  </span>
                </button>

                {myCharDef && (
                  <div
                    {...tip(
                      `${myCharDef.name}（${myCharDef.codename}）· ${myCharDef.skillName}`,
                      myCharDef.skillDesc,
                      me.characterRevealed ? '已亮明' : '暗置中',
                      'fengsheng',
                    )}
                    className="rounded-lg border border-amber-400/40 bg-black/50 px-2.5 py-1 text-xs font-black text-amber-200"
                  >
                    {myCharDef.name}
                  </div>
                )}

                {actions?.canRevealCharacter && (
                  <button
                    type="button"
                    disabled={commandPending}
                    onClick={() => void sendCommand({ type: 'REVEAL_CHARACTER' })}
                    {...tip(
                      '亮明特工角色',
                      '公开你的特工身份，立刻激活你的专属技能效果！',
                      '潜伏角色',
                      'fengsheng',
                    )}
                    className="ticket-notch border border-amber-300 bg-amber-400 px-2.5 py-1 text-[11px] font-black text-stone-950 hover:bg-amber-300"
                  >
                    亮明
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <FengshengIntelSlotTrack
                  redCount={me.redIntel.length}
                  blueCount={me.blueIntel.length}
                  blackCount={me.blackIntel.length}
                  blackLimit={myBlackLimit}
                />
                {me.locked && (
                  <span
                    {...tip('已被锁定', '下一份传到你面前的密电必须接收（或使用转移牌改道）。', undefined, 'fengsheng')}
                    className="flex h-6 w-6 items-center justify-center rounded-full bg-rose-600 text-white shadow"
                  >
                    <Lock className="h-3.5 w-3.5" />
                  </span>
                )}
                {me.diverted && (
                  <span
                    {...tip('调虎离山中', '下一份传递的密电将直接跳过你。', undefined, 'fengsheng')}
                    className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-white shadow"
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                  </span>
                )}
              </div>
            </div>

            {/* Hold-to-Peek Floating Wax-Sealed Secret Faction Overlay */}
            <AnimatePresence>
              {peekSecret && me.faction && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  className="pointer-events-none absolute -top-28 left-3 right-3 z-30 flex items-center gap-3 rounded-2xl border-2 border-amber-300 bg-[#140e08]/96 p-3.5 shadow-2xl"
                >
                  <FengshengWaxSeal faction={me.faction} size={46} />
                  <div className="min-w-0 flex-1 text-left">
                    <div className="text-xs font-black text-amber-200">
                      {FENGSHENG_FACTION_META[me.faction].name}
                    </div>
                    <div className="mt-0.5 text-[11px] text-amber-50/90">
                      {FENGSHENG_FACTION_META[me.faction].goal}
                    </div>
                    {probedEntries.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1.5 text-[10px] font-bold text-emerald-300">
                        {probedEntries.map(([pid, f]) => {
                          const pName =
                            view.players.find((p) => p.playerId === pid)?.name ?? pid;
                          return (
                            <span key={pid} className="rounded bg-white/10 px-1.5 py-0.5">
                              {pName} = {f === 'red' ? '红' : f === 'blue' ? '蓝' : '绿'}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Fanned Oil-Painted Hand Cards */}
            <div className="mt-2 flex items-end justify-center gap-1.5 overflow-x-auto px-2 pb-1.5 pt-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {!me.alive ? (
                <div className="flex items-center gap-2 py-5 text-xs font-black text-rose-300">
                  <Skull className="h-4 w-4" />
                  <span>已阵亡 · 观战中</span>
                </div>
              ) : myHand.length === 0 ? (
                <div className="py-5 text-xs font-bold text-amber-200/60">空手</div>
              ) : (
                myHand.map((card, idx) => {
                  const canAct = Boolean(
                    isMyActionTurn &&
                      actions &&
                      (actions.sendableIntelCardIds.includes(card.id) ||
                        actions.playableActionCardIds.includes(card.id)),
                  );
                  const actionMeta = FENGSHENG_ACTION_META[card.action];
                  const colorMeta = FENGSHENG_COLOR_META[card.color];
                  const deliveryMeta = FENGSHENG_DELIVERY_META[card.delivery];
                  const fanAngle = (idx - (myHand.length - 1) / 2) * 2.2;
                  return (
                    <motion.button
                      key={card.id}
                      type="button"
                      disabled={!canAct || commandPending}
                      onClick={() => openHandCardModal(card)}
                      style={{ rotate: fanAngle }}
                      whileHover={canAct ? { y: -14, scale: 1.07, rotate: 0, zIndex: 20 } : undefined}
                      whileTap={canAct ? { scale: 0.96 } : undefined}
                      transition={OJO_SPRING.click}
                      {...tip(
                        `${colorMeta.short} · ${deliveryMeta.label} · 【${actionMeta.name}】`,
                        `${deliveryMeta.desc} 功能：${actionMeta.desc}`,
                        canAct ? '点击出牌' : '等待时机',
                        'fengsheng',
                      )}
                      className={`relative shrink-0 focus-visible:outline-none ${
                        canAct ? 'cursor-pointer' : 'cursor-default opacity-80'
                      }`}
                    >
                      <FengshengIntelCardFace card={card} size="md" highlighted={canAct} />
                    </motion.button>
                  );
                })
              )}
            </div>
          </div>
        </section>
      )}

      {/* ==================== STREAMLINED VISUAL ACTION POPUP MODAL ==================== */}
      <AnimatePresence>
        {modal && actions && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
            <motion.div
              variants={modalRevealVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="relative w-full max-w-md rounded-2xl border-2 border-amber-400/80 bg-gradient-to-b from-[#19231c] to-[#0c120e] p-5 text-amber-50 shadow-2xl"
            >
              <OrnateCornerBrackets variant="brass" size={20} />

              {modal.kind === 'hand_card' && (() => {
                const card = modal.card;
                const canPlayAction = actions.playableActionCardIds.includes(card.id);
                const actionMeta = FENGSHENG_ACTION_META[card.action];
                const deliveryMeta = FENGSHENG_DELIVERY_META[card.delivery];
                const colorMeta = FENGSHENG_COLOR_META[card.color];
                const needsTargetForSend = card.delivery === 'telegraph';
                const targetIds =
                  card.action === 'burn' && canPlayAction
                    ? actions.burnTargetIds
                    : actions.aliveTargetIds;

                return (
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-4">
                        <FengshengIntelCardFace card={card} size="md" highlighted />
                        <div className="space-y-1.5">
                          <div className="text-base font-black text-amber-100">
                            {actionMeta.name}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            <span className="rounded bg-black/50 px-2 py-0.5 text-[11px] font-black text-amber-200">
                              {colorMeta.short}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded bg-black/50 px-2 py-0.5 text-[11px] font-black text-amber-200">
                              <FengshengDeliveryIcon delivery={card.delivery} className="h-3 w-3" />
                              {deliveryMeta.short}
                            </span>
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setModal(null)}
                        {...tip('关闭弹窗', '取消选牌操作。', undefined, 'fengsheng')}
                        className="rounded-lg p-1 hover:bg-white/10"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    {(canPlayAction || needsTargetForSend) && targetIds.length > 0 && (
                      <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                        {targetIds.map((pid) => {
                          const p = view.players.find((pl) => pl.playerId === pid);
                          const active = selectedTargetId === pid;
                          return (
                            <button
                              key={pid}
                              type="button"
                              onClick={() => setSelectedTargetId(pid)}
                              {...tip(
                                `目标：${p?.name ?? pid}`,
                                '点击选中该特工作为发报或功能牌目标。',
                                active ? '已选中' : undefined,
                                'fengsheng',
                              )}
                              className={`flex flex-col items-center gap-1 rounded-xl border-2 px-2.5 py-2 transition ${
                                active
                                  ? 'border-amber-300 bg-amber-400/20 shadow-[0_0_16px_rgba(251,191,36,0.4)]'
                                  : 'border-white/15 bg-black/35 opacity-80 hover:opacity-100'
                              }`}
                            >
                              <img
                                src={resolveUserAvatar(playerAvatars[pid], pid)}
                                alt={p?.name ?? pid}
                                className="h-10 w-10 rounded-full border-2 border-amber-300/75 object-cover"
                              />
                              <span className="max-w-[64px] truncate text-[11px] font-black text-amber-100">
                                {p?.name ?? pid}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <div className="mt-5 flex flex-col gap-2">
                      <button
                        type="button"
                        disabled={commandPending || (needsTargetForSend && !selectedTargetId)}
                        onClick={() =>
                          void sendCommand({
                            type: 'SEND_INTEL',
                            cardId: card.id,
                            ...(needsTargetForSend ? { targetPlayerId: selectedTargetId } : {}),
                          })
                        }
                        {...tip(
                          `作为${deliveryMeta.label}发出`,
                          deliveryMeta.desc,
                          '发密电',
                          'fengsheng',
                        )}
                        className="ticket-notch flex w-full items-center justify-center gap-2 border-2 border-amber-300 bg-amber-400 px-4 py-2.5 text-sm font-black text-stone-950 shadow-lg hover:bg-amber-300 disabled:opacity-50"
                      >
                        <FengshengDeliveryIcon delivery={card.delivery} className="h-4 w-4" />
                        <span>
                          {deliveryMeta.short}发出
                          {needsTargetForSend && selectedTargetId
                            ? ` → ${view.players.find((p) => p.playerId === selectedTargetId)?.name}`
                            : ''}
                        </span>
                      </button>

                      {canPlayAction && (
                        <button
                          type="button"
                          disabled={commandPending || !selectedTargetId}
                          onClick={() =>
                            void sendCommand({
                              type: 'PLAY_ACTION_CARD',
                              cardId: card.id,
                              targetPlayerId: selectedTargetId,
                            })
                          }
                          {...tip(
                            `发动【${actionMeta.name}】`,
                            actionMeta.desc,
                            '行动功能',
                            'fengsheng',
                          )}
                          className="ticket-notch flex w-full items-center justify-center gap-2 border-2 border-emerald-400/80 bg-emerald-800/90 px-4 py-2 text-xs font-black text-emerald-50 hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <FengshengActionIcon action={card.action} className="h-4 w-4" />
                          <span>
                            发动【{actionMeta.name}】→{' '}
                            {view.players.find((p) => p.playerId === selectedTargetId)?.name ?? ''}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })()}

              {modal.kind === 'transfer' && (
                <div>
                  <div className="flex items-center justify-between border-b border-white/15 pb-3">
                    <div className="flex items-center gap-2 text-sm font-black text-amber-100">
                      <Repeat className="h-4 w-4 text-purple-300" />
                      <span>转移改道</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setModal(null)}
                      {...tip('取消转移', '关闭目标选择弹窗。', undefined, 'fengsheng')}
                      className="rounded-lg p-1 hover:bg-white/10"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                    {actions.transferTargetIds.map((pid) => {
                      const p = view.players.find((pl) => pl.playerId === pid);
                      const active = selectedTargetId === pid;
                      return (
                        <button
                          key={pid}
                          type="button"
                          onClick={() => setSelectedTargetId(pid)}
                          {...tip(
                            `转移给 ${p?.name ?? pid}`,
                            '点击选中此特工接收转交的密电。',
                            active ? '已选中' : undefined,
                            'fengsheng',
                          )}
                          className={`flex flex-col items-center gap-1 rounded-xl border-2 px-2.5 py-2 transition ${
                            active
                              ? 'border-purple-300 bg-purple-500/25 shadow-[0_0_16px_rgba(168,85,247,0.45)]'
                              : 'border-white/15 bg-black/35 opacity-80 hover:opacity-100'
                          }`}
                        >
                          <img
                            src={resolveUserAvatar(playerAvatars[pid], pid)}
                            alt={p?.name ?? pid}
                            className="h-10 w-10 rounded-full border-2 border-purple-300/75 object-cover"
                          />
                          <span className="max-w-[64px] truncate text-[11px] font-black text-amber-100">
                            {p?.name ?? pid}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    disabled={commandPending || !selectedTargetId}
                    onClick={() =>
                      void sendCommand({
                        type: 'TRANSFER_INTEL',
                        cardId: modal.cardId,
                        targetPlayerId: selectedTargetId,
                      })
                    }
                    {...tip('确认转移', '立刻打出转移牌并改道传给目标。', undefined, 'fengsheng')}
                    className="ticket-notch mt-5 flex w-full items-center justify-center gap-2 border-2 border-purple-300 bg-purple-600 px-4 py-2.5 text-sm font-black text-white shadow-lg hover:bg-purple-500 disabled:opacity-50"
                  >
                    <Repeat className="h-4 w-4" />
                    <span>确认转移</span>
                  </button>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
