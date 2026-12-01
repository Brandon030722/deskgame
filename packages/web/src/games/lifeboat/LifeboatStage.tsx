import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Anchor,
  ArrowLeft,
  CloudLightning,
  CloudRain,
  Compass,
  Flame,
  HandHeart,
  Heart,
  Package,
  Shield,
  Skull,
  Sun,
  Swords,
  X,
} from 'lucide-react';
import {
  LIFEBOAT_CHARACTERS,
  LIFEBOAT_DLC_CHARACTERS,
  resolveUserAvatar,
  type LifeboatCharacterPublicView,
  type LifeboatCommand,
  type LifeboatPlayerView,
  type ProvisionCard,
} from '@deskgame/shared';
import { tip } from '../../design/GameTooltip';
import {
  BoatHookIcon,
  LifePreserverIcon,
  MedkitIcon,
  OarsIcon,
  ParasolIcon,
  RumBottleIcon,
  SeagullIcon,
  SharkFinIcon,
  WaterDropIcon,
} from '../../design/NauticalIcons';
import { OjoButton } from '../../design/OjoControls';
import {
  CompassLugMedallion,
  HeaterShieldBadge,
  OrnateCornerBrackets,
  SwallowtailButton,
} from '../../design/TactilePrimitives';
import { modalRevealVariants, OJO_SPRING } from '../../design/ojoMotion';
import { useEventQueueStore } from '../../stores/useEventQueueStore';
import { useUiDraftStore } from '../../stores/useUiDraftStore';
import type { GameStageProps } from '../types';

const PORTRAIT_MAP: Record<string, string> = {
  lady_lauren: '/assets/chars/lady_lauren.jpg',
  sir_stephen: '/assets/chars/sir_stephen.jpg',
  captain: '/assets/chars/captain.jpg',
  first_mate: '/assets/chars/first_mate.jpg',
  frenchy: '/assets/chars/frenchy.jpg',
  kid: '/assets/chars/kid.jpg',
  dr_harter: '/assets/chars/dr_harter.jpg',
  madame_wong: '/assets/chars/madame_wong.jpg',
};

const CHAR_DESC_MAP: Record<string, { name: string; ability: string }> = (() => {
  const map: Record<string, { name: string; ability: string }> = {};
  for (const def of LIFEBOAT_CHARACTERS) {
    map[def.id] = { name: def.name, ability: def.abilityDescription };
  }
  for (const def of LIFEBOAT_DLC_CHARACTERS) {
    map[def.id] = { name: def.name, ability: def.abilityDescription };
  }
  return map;
})();

const PHASE_LABEL: Record<string, string> = {
  QUARTERMASTER_PICK: '物资分派阶段',
  ACTION_TURN: '行动阶段',
  TRADE_RESPONSE: '以物易物响应',
  ROW_CHOOSE: '划船密选航行卡',
  DEMAND_RESPONSE: '换座/抢劫谈判',
  CANNIBALISM_OBJECTION: '人吃人表决',
  COMBAT_ALIGNMENT: '群架站队阶段',
  COMBAT_WEAPONS: '群架亮武器',
  NAVIGATION_SELECT: '舵手航行结算',
  OVERBOARD_RESPONSE: '落水救援响应',
  THIRST_RESPONSE: '航行口渴喝水',
  FINISHED: '航程终点结算',
};

function ProvisionIcon({ kind }: { kind: ProvisionCard['kind'] }) {
  switch (kind) {
    case 'water':
      return <WaterDropIcon size={22} />;
    case 'medical_kit':
      return <MedkitIcon size={22} />;
    case 'parasol':
      return <ParasolIcon size={22} className="text-sky-700" />;
    case 'life_preserver':
      return <LifePreserverIcon size={22} />;
    case 'liquid_courage':
      return <RumBottleIcon size={22} />;
    case 'cannibalism':
      return <Flame className="h-5 w-5 text-rose-600" />;
    case 'oar':
      return <OarsIcon size={22} className="text-sky-800" />;
    default:
      return <BoatHookIcon size={22} className="text-sky-800" />;
  }
}

export function LifeboatStage({
  view,
  isSpectator,
  commandPending,
  playerAvatars,
  dispatchCommand,
  onBackToShelf,
}: GameStageProps<LifeboatPlayerView, LifeboatCommand>) {
  const actionMode = useUiDraftStore((s) => s.lifeboatActionMode);
  const setActionMode = useUiDraftStore((s) => s.setLifeboatActionMode);
  const activeToast = useEventQueueStore((s) => s.activeToast);

  const [peekingSecrets, setPeekingSecrets] = useState(false);
  const [selectedHandCard, setSelectedHandCard] = useState<ProvisionCard | null>(null);
  const [mugTarget, setMugTarget] = useState<LifeboatCharacterPublicView | null>(null);

  const avail = view.availableActions;
  const isMyActionTurn = Boolean(!isSpectator && avail);
  const myChar = useMemo(
    () => view.characters.find((c) => c.characterId === view.myCharacterId) ?? null,
    [view.characters, view.myCharacterId],
  );

  // Order boat seats strictly by view.boatSeats (Bow -> Stern), followed by lost at sea
  const orderedSeats = useMemo(() => {
    const map = new Map(view.characters.map((c) => [c.characterId, c]));
    const inBoat = view.boatSeats
      .map((id) => map.get(id))
      .filter((c): c is LifeboatCharacterPublicView => Boolean(c));
    const overboard = view.lostAtSeaCharacters
      .map((id) => map.get(id))
      .filter((c): c is LifeboatCharacterPublicView => Boolean(c));
    return [...inBoat, ...overboard];
  }, [view.characters, view.boatSeats, view.lostAtSeaCharacters]);

  const loveInfo = myChar?.loveTarget ? CHAR_DESC_MAP[myChar.loveTarget] : null;
  const hateInfo = myChar?.hateTarget ? CHAR_DESC_MAP[myChar.hateTarget] : null;

  const handleSeatClick = (seat: LifeboatCharacterPublicView) => {
    if (!isMyActionTurn || !avail || commandPending) return;
    if (actionMode === 'SWAP') {
      if (!avail.changeableSeatTargets.includes(seat.characterId)) {
        useEventQueueStore.getState().setToast('只能与合法目标角色发起换座');
        return;
      }
      setActionMode('NONE');
      void dispatchCommand({
        type: 'REQUEST_SEAT_CHANGE',
        targetCharacterId: seat.characterId,
      });
      return;
    }

    if (actionMode === 'MUG') {
      const m = avail.muggableTargets.find((t) => t.characterId === seat.characterId);
      if (!m) {
        useEventQueueStore.getState().setToast('该角色当前无目标可抢或状态不符');
        return;
      }
      setActionMode('NONE');
      setMugTarget(seat);
    }
  };

  const expectedNames = useMemo(() => {
    return view.pendingInteraction.expectedActors
      .map((pid) => view.characters.find((c) => c.playerId === pid)?.name ?? '')
      .filter(Boolean)
      .join('、');
  }, [view.pendingInteraction.expectedActors, view.characters]);

  return (
    <div
      className="relative flex min-h-screen flex-col justify-between bg-[#061c33] bg-cover bg-center text-white select-none"
      style={{ backgroundImage: "url('/assets/lifeboat/ocean_bg.jpg')" }}
    >
      <div className="pointer-events-none absolute inset-0 bg-[#04182e]/35" />

      {/* ======================== TOP OCEAN HORIZON BAR ======================== */}
      <header className="relative z-20 border-b border-white/25 bg-[#052240]/85 px-4 py-2.5 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <SwallowtailButton
              theme="lifeboat"
              onClick={onBackToShelf}
              icon={<ArrowLeft className="h-3.5 w-3.5" />}
              tipTitle="返回藏书阁书架"
              tipDesc="离开救生艇桌面返回书架，服务端会保留你的全部秘密底牌与进度。"
            >
              书架
            </SwallowtailButton>

            <div
              {...tip(
                `第 ${view.day} 天 · ${PHASE_LABEL[view.phase] ?? view.phase}`,
                isMyActionTurn
                  ? '当前正等待你的操作或响应！'
                  : `当前正等待：${expectedNames || '其他玩家'}`,
                `SEQ ${view.seq}`,
                'lifeboat',
              )}
              className={`ticket-notch flex items-center gap-2 border px-3 py-1 text-xs font-black ${
                isMyActionTurn
                  ? 'border-amber-300 bg-white text-sky-950 shadow'
                  : 'border-white/30 bg-[#08345e]/80 text-sky-100'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  isMyActionTurn ? 'animate-pulse bg-emerald-500' : 'bg-sky-300'
                }`}
              />
              <span>
                {activeToast ||
                  `D${view.day} · ${PHASE_LABEL[view.phase] ?? view.phase}${
                    !isMyActionTurn && expectedNames ? ` (${expectedNames})` : ''
                  }`}
              </span>
            </div>
          </div>

          {/* Center Horizon Medallions: 4 Seagulls + Weather + Sharks */}
          <div className="flex flex-wrap items-center gap-3">
            <div
              {...tip(
                `靠岸海鸥进度（${view.birds}/4）`,
                '集齐 4 只海鸥立刻靠岸结算终局！存活角色、携带财宝、秘密挚爱/死敌共同决定胜负。',
                `${view.birds}/4`,
                'lifeboat',
              )}
              className="ticket-notch flex cursor-default items-center gap-1.5 border border-white/40 bg-[#08345e]/90 px-3.5 py-1.5 shadow-lg"
            >
              {[1, 2, 3, 4].map((n) => (
                <SeagullIcon key={n} size={20} active={n <= view.birds} />
              ))}
              <Anchor className="ml-1 h-4 w-4 text-sky-200" />
            </div>

            {view.currentWeather && (
              <div
                {...tip(
                  `天气甲板：${view.currentWeather.name}`,
                  view.currentWeather.description,
                  '天气DLC',
                  'lifeboat',
                )}
                className="flex cursor-default items-center gap-2 rounded-full border-2 border-amber-300 bg-white px-3.5 py-1 text-xs font-black text-sky-950 shadow-[0_3px_0_#075985]"
              >
                {view.currentWeather.id.includes('storm') ? (
                  <CloudLightning className="h-4 w-4 text-sky-700" />
                ) : view.currentWeather.id.includes('rain') ? (
                  <CloudRain className="h-4 w-4 text-sky-600" />
                ) : (
                  <Sun className="h-4 w-4 text-amber-500" />
                )}
                <span>{view.currentWeather.name}</span>
              </div>
            )}

            {view.enabledDlcs.includes('sharks_variant') && (
              <div
                {...tip(
                  `狂鲨警戒（×${view.sharkMarkers}）`,
                  '嗜血狂鲨变体：船边积累的狂鲨标记将对落水角色造成额外咬伤！',
                  '狂鲨DLC',
                  'lifeboat',
                )}
                className="ticket-notch flex cursor-default items-center gap-1.5 border border-sky-200/70 bg-[#0a3c6b] px-3 py-1.5 font-mono text-xs font-black text-white shadow-lg"
              >
                <SharkFinIcon size={18} />
                <span>×{view.sharkMarkers}</span>
              </div>
            )}
          </div>

          {/* Right: Active DLC Tags */}
          <div className="flex flex-wrap items-center gap-1.5">
            {view.enabledDlcs.map((dlc) => (
              <span
                key={dlc}
                {...tip(`本局已启扩展：${dlc}`, '本房间开局时由房主配置并激活此官方 DLC。', '已启用', 'lifeboat')}
                className="ticket-notch cursor-default border border-white/60 bg-white px-2.5 py-1 text-[11px] font-black text-sky-950"
              >
                {dlc === 'cannibalism'
                  ? '人吃人'
                  : dlc === 'liquid_courage'
                    ? '借酒壮胆'
                    : dlc === 'weather_deck'
                      ? '天气甲板'
                      : '狂鲨变体'}
              </span>
            ))}
          </div>
        </div>
      </header>

      {/* ======================== CENTER: TRUE POINTED WOODEN LIFEBOAT HULL ======================== */}
      <main className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col justify-center px-3 py-4 sm:px-6">
        <div
          style={{ filter: 'drop-shadow(0 28px 48px rgba(2,14,32,0.92))' }}
          className="relative"
        >
          <div
            className="boat-hull-clip relative overflow-hidden rounded-[2rem] bg-[#07294a] bg-cover bg-center px-4 py-6 sm:px-8 lg:rounded-none lg:px-14 lg:py-7"
            style={{ backgroundImage: "url('/assets/lifeboat/hull_topdown.jpg')" }}
          >
            <div className="pointer-events-none absolute inset-0 bg-[#041a30]/28" />

            <svg
              className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block"
              viewBox="0 0 1200 340"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <polygon
                points="2,170 66,37 156,7 1122,12 1194,75 1194,265 1122,328 156,333 66,303"
                fill="none"
                stroke="#F8FAFC"
                strokeWidth="5"
                strokeOpacity="0.9"
              />
              <polygon
                points="14,170 74,45 160,16 1118,21 1184,81 1184,259 1118,319 160,324 74,295"
                fill="none"
                stroke="#F59E0B"
                strokeOpacity="0.7"
                strokeWidth="2"
              />
              {[260, 480, 720, 940].map((x) => (
                <g key={x}>
                  <circle cx={x} cy="15" r="4" fill="#FBBF24" stroke="#451A03" strokeWidth="1.2" />
                  <circle cx={x} cy="324" r="4" fill="#FBBF24" stroke="#451A03" strokeWidth="1.2" />
                </g>
              ))}
            </svg>

            <div className="relative z-10 flex flex-col items-stretch gap-3 lg:flex-row lg:items-center">
              {/* BOW: Supply Deck Count */}
              <div
                {...tip(
                  `船头补给牌库（余 ${view.provisionsRemainingCount} 张）`,
                  `弃牌堆已有 ${view.discardCount} 张；物资阶段由船头优先摸取并挑选。`,
                  `余${view.provisionsRemainingCount}`,
                  'lifeboat',
                )}
                className="ticket-notch hidden h-44 w-22 shrink-0 cursor-default flex-col items-center justify-center gap-2 border-2 border-sky-800/40 bg-gradient-to-b from-white to-sky-100 p-2 text-sky-950 shadow-xl lg:flex"
              >
                <Package className="h-7 w-7 text-sky-700" />
                <span className="font-mono text-sm font-black">×{view.provisionsRemainingCount}</span>
              </div>

              {/* CENTER PLANKS: Live Seated Characters */}
              <div
                className={`grid flex-1 grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 ${
                  orderedSeats.length <= 6 ? 'xl:grid-cols-6' : 'xl:grid-cols-8'
                }`}
              >
                {orderedSeats.map((seat, idx) => {
                  const isMe = seat.characterId === view.myCharacterId;
                  const isTargetable = Boolean(
                    isMyActionTurn &&
                      ((actionMode === 'SWAP' &&
                        avail?.changeableSeatTargets.includes(seat.characterId)) ||
                        (actionMode === 'MUG' &&
                          avail?.muggableTargets.some((t) => t.characterId === seat.characterId))),
                  );
                  const isActiveActor = view.pendingInteraction.expectedActors.includes(seat.playerId);
                  const totalStrength =
                    seat.size +
                    (seat.drankThisTurn ? 3 : 0) +
                    seat.equippedCards.reduce((s, c) => s + c.combatBonus, 0);
                  const aliveHearts = Math.max(0, seat.size - seat.wounds);
                  const ability = CHAR_DESC_MAP[seat.characterId]?.ability ?? '';
                  const seatTag = !seat.inBoat
                    ? '已落海'
                    : idx === 0
                      ? '船头'
                      : idx === view.boatSeats.length - 1
                        ? '舵手'
                        : `#${idx + 1}`;

                  return (
                    <motion.button
                      key={seat.characterId}
                      layout
                      transition={OJO_SPRING.slide}
                      type="button"
                      onClick={() => handleSeatClick(seat)}
                      whileHover={isTargetable ? { y: -8, scale: 1.04 } : { y: -2 }}
                      {...tip(
                        `${seat.name}（${seat.playerName} · ${seatTag}）`,
                        `天赋：${ability} ｜ 战力 ${totalStrength} ｜ 体力 ${aliveHearts}/${seat.size} ｜ 生存分 ${seat.survivalPoints} ｜ 状态：${
                          seat.status === 'DEAD' ? '阵亡' : seat.status === 'UNCONSCIOUS' ? '昏迷' : '清醒'
                        }${isTargetable ? ` ｜ 点击立即向${seat.name}发起「${actionMode === 'SWAP' ? '换座' : '抢劫'}」` : ''}`,
                        isMe ? '你的角色' : isActiveActor ? '当前行动' : seatTag,
                        'lifeboat',
                      )}
                      style={{
                        filter: isTargetable
                          ? 'drop-shadow(0 0 14px rgba(251,191,36,0.85))'
                          : isActiveActor
                            ? 'drop-shadow(0 0 12px rgba(52,211,153,0.7))'
                            : 'drop-shadow(0 8px 14px rgba(0,0,0,0.6))',
                      }}
                      className={`ticket-notch relative flex flex-col overflow-hidden border-2 bg-gradient-to-b from-white to-sky-50 text-left text-sky-950 transition ${
                        !seat.inBoat || seat.status === 'DEAD' ? 'opacity-65 grayscale-[0.4]' : ''
                      } ${
                        isTargetable
                          ? 'cursor-pointer border-amber-400'
                          : isActiveActor
                            ? 'border-emerald-400'
                            : isMe
                              ? 'border-amber-300'
                              : 'border-white'
                      }`}
                    >
                      <div className="relative aspect-square w-full overflow-hidden bg-sky-100">
                        <img
                          src={PORTRAIT_MAP[seat.characterId] ?? '/assets/chars/captain.jpg'}
                          alt={seat.name}
                          className="h-full w-full object-cover"
                        />

                        <div className="absolute left-1 top-1 z-20">
                          <HeaterShieldBadge
                            variant={seat.drankThisTurn ? 'gold' : 'navy'}
                            className="h-7 w-6 text-[11px]"
                          >
                            {totalStrength}
                          </HeaterShieldBadge>
                        </div>

                        <span className="ticket-notch absolute right-1 top-1 inline-flex items-center gap-0.5 border border-sky-200 bg-white/95 px-1.5 py-0.5 font-mono text-[10px] font-black text-sky-950 shadow">
                          ★{seat.survivalPoints}
                        </span>

                        <span className="ticket-notch absolute bottom-1 left-1 bg-[#072a4d]/85 px-1.5 py-0.5 font-mono text-[9px] font-black text-white">
                          {seatTag}
                        </span>

                        {isMe && (
                          <span className="ticket-notch absolute bottom-1 right-1 inline-flex items-center gap-0.5 bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-stone-950 shadow">
                            <Anchor className="h-2.5 w-2.5" /> 你
                          </span>
                        )}
                      </div>

                      <div className="flex flex-1 flex-col justify-between p-2">
                        <div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate text-xs font-black text-sky-950">{seat.name}</span>
                            <span className="font-mono text-[10px] font-bold text-sky-700">
                              牌×{seat.handCount}
                            </span>
                          </div>
                          <div className="mt-0.5 flex items-center gap-1">
                            <img
                              src={resolveUserAvatar(playerAvatars?.[seat.playerId], seat.playerId)}
                              alt={seat.playerName}
                              className="h-4 w-4 shrink-0 rounded-full border border-sky-400 object-cover"
                            />
                            <span className="truncate text-[10px] font-semibold text-sky-700">
                              {seat.playerName}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center gap-0.5">
                            {Array.from({ length: seat.size }).map((_, hIdx) => (
                              <Heart
                                key={hIdx}
                                className={`h-3 w-3 ${
                                  hIdx < aliveHearts
                                    ? 'fill-rose-500 text-rose-500'
                                    : 'fill-slate-200 text-slate-300'
                                }`}
                              />
                            ))}
                          </div>
                        </div>

                        {seat.equippedCards.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1 border-t border-sky-100 pt-1">
                            {seat.equippedCards.map((eq) => (
                              <span
                                key={eq.id}
                                className="ticket-notch bg-sky-700 px-1.5 py-0.5 text-[9px] font-black text-white"
                              >
                                {eq.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </motion.button>
                  );
                })}
              </div>

              {/* STERN: Navigation & Row Stack */}
              <div
                {...tip(
                  `船尾航行堆（划船堆 ${view.rowStackCount} 张 · 牌库 ${view.navigationRemainingCount} 张）`,
                  '本轮无人划船则由船尾舵手补抽；有人划船则舵手从划船堆挑一张结算航行与落水！',
                  `划船堆${view.rowStackCount}`,
                  'lifeboat',
                )}
                className="ticket-notch relative hidden h-44 w-22 shrink-0 cursor-default overflow-hidden border-2 border-amber-300/80 bg-[#0a365f] shadow-xl lg:block"
              >
                <img
                  src="/assets/lifeboat/card_nav.jpg"
                  alt="航行堆"
                  className="h-full w-full object-cover opacity-90"
                />
                <div className="absolute inset-x-0 bottom-2 flex justify-center">
                  <span className="ticket-notch inline-flex items-center gap-1 border border-sky-700/30 bg-white px-2 py-0.5 text-[10px] font-black text-sky-950 shadow">
                    <Compass className="h-3 w-3" /> 堆×{view.rowStackCount}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* ======================== BOTTOM BRIDGE: REAL HOLD-TO-PEEK LOCKET + REAL HAND + COMPASS TOOLS ======================== */}
      <footer className="relative z-20 border-t border-white/25 bg-[#05203b]/92 px-4 py-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          {/* LEFT: Hold-to-Peek Real Server-Dealt Love & Hate Cards */}
          <motion.button
            type="button"
            onMouseDown={() => setPeekingSecrets(true)}
            onMouseUp={() => setPeekingSecrets(false)}
            onMouseLeave={() => setPeekingSecrets(false)}
            onTouchStart={() => setPeekingSecrets(true)}
            onTouchEnd={() => setPeekingSecrets(false)}
            whileTap={{ scale: 0.96 }}
            {...tip(
              '防窥秘密怀表（服务端隔离下发）',
              '按住鼠标不放查看服务端只派发给你的秘密「挚爱」与「死敌」；他人抓包也看不到你的底牌！',
              '按住查看',
              'lifeboat',
            )}
            className="ticket-notch relative flex items-center gap-3 border-2 border-amber-300/80 bg-gradient-to-b from-white to-sky-50 px-3.5 py-2 text-sky-950 shadow-xl"
          >
            {peekingSecrets && myChar?.loveTarget && myChar?.hateTarget ? (
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 rounded-xl bg-rose-50 p-1.5 ring-1 ring-rose-200">
                  <img
                    src={PORTRAIT_MAP[myChar.loveTarget] ?? '/assets/chars/lady_lauren.jpg'}
                    alt={loveInfo?.name ?? ''}
                    className="h-10 w-10 rounded-lg object-cover"
                  />
                  <div className="text-left">
                    <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500" />
                    <div className="text-[11px] font-black text-rose-950">
                      {loveInfo?.name ?? myChar.loveTarget}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 rounded-xl bg-slate-100 p-1.5 ring-1 ring-slate-300">
                  <img
                    src={PORTRAIT_MAP[myChar.hateTarget] ?? '/assets/chars/first_mate.jpg'}
                    alt={hateInfo?.name ?? ''}
                    className="h-10 w-10 rounded-lg object-cover"
                  />
                  <div className="text-left">
                    <Skull className="h-3.5 w-3.5 text-slate-700" />
                    <div className="text-[11px] font-black text-slate-900">
                      {hateInfo?.name ?? myChar.hateTarget}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2.5 pr-1">
                <img
                  src="/assets/lifeboat/locket.jpg"
                  alt="秘密底牌"
                  className="h-12 w-12 rounded-xl border border-amber-400/80 object-cover shadow"
                />
                <div className="flex flex-col items-start">
                  <div className="flex items-center gap-1 text-rose-600">
                    <Heart className="h-3.5 w-3.5 fill-rose-500" />
                    <Skull className="h-3.5 w-3.5 text-slate-700" />
                  </div>
                  <span className="mt-0.5 text-[11px] font-black text-sky-950">按住看底牌</span>
                </div>
              </div>
            )}
          </motion.button>

          {/* CENTER: Real Provision Hand Fan */}
          <div className="flex flex-wrap items-center gap-2">
            {(myChar?.hand ?? []).map((card) => {
              const canEquip = Boolean(isMyActionTurn && avail?.canEquipCardIds.includes(card.id));
              const special = avail?.usableSpecialCards.find((s) => s.cardId === card.id);
              const canDrink = Boolean(
                isMyActionTurn && avail?.drinkableLiquidCourageIds.includes(card.id),
              );
              const actionable = canEquip || Boolean(special) || canDrink;

              return (
                <motion.button
                  key={card.id}
                  type="button"
                  onClick={() => {
                    if (!actionable || commandPending) return;
                    setSelectedHandCard(card);
                  }}
                  whileHover={{ y: -8, scale: 1.06 }}
                  whileTap={{ scale: 0.94 }}
                  transition={OJO_SPRING.click}
                  {...tip(
                    card.name,
                    `${card.description}${actionable ? '（点击可装备或立即打出使用）' : ''}`,
                    actionable ? '可使用' : '手牌',
                    'lifeboat',
                  )}
                  className={`ticket-notch relative flex h-16 w-15 flex-col items-center justify-center gap-1 border-2 bg-gradient-to-b from-white to-sky-50 text-sky-950 shadow-lg ${
                    actionable ? 'border-amber-400' : 'border-sky-700/45 opacity-90'
                  }`}
                >
                  <ProvisionIcon kind={card.kind} />
                  <span className="max-w-full truncate px-1 text-[10px] font-black">
                    {card.name}
                  </span>
                </motion.button>
              );
            })}
            {(myChar?.hand?.length ?? 0) === 0 && (
              <span className="text-xs font-bold text-sky-200/70">暂无手牌</span>
            )}
          </div>

          {/* RIGHT: 8-Lugged Brass Compass Tools (Driven by availableActions) */}
          <div className="flex items-center gap-2.5">
            {view.phase === 'ACTION_TURN' && isMyActionTurn && avail && (
              <>
                {avail.canStartRow && (
                  <CompassLugMedallion
                    icon={<OarsIcon size={21} />}
                    label="划船"
                    onClick={() => void dispatchCommand({ type: 'START_ROW' })}
                    tipTitle="双桨 · 划船行动"
                    tipDesc="从航行牌堆秘密看 2 张，选留放回划船堆。"
                    tipBadge="主要行动"
                  />
                )}
                {avail.changeableSeatTargets.length > 0 && (
                  <CompassLugMedallion
                    icon={<Anchor className="h-5 w-5" />}
                    label="换座"
                    active={actionMode === 'SWAP'}
                    onClick={() => setActionMode(actionMode === 'SWAP' ? 'NONE' : 'SWAP')}
                    tipTitle="船锚 · 申请/强行换座"
                    tipDesc="点击激活后再点击救生艇上的任意目标船员发起换座谈判！"
                    tipBadge={actionMode === 'SWAP' ? '点选目标' : '主要行动'}
                  />
                )}
                {avail.muggableTargets.length > 0 && (
                  <CompassLugMedallion
                    icon={<Swords className="h-5 w-5" />}
                    label="抢劫"
                    active={actionMode === 'MUG'}
                    onClick={() => setActionMode(actionMode === 'MUG' ? 'NONE' : 'MUG')}
                    tipTitle="船钩 · 强抢物资"
                    tipDesc="点击激活后再点击目标船员，抢夺其手牌或明牌装备！"
                    tipBadge={actionMode === 'MUG' ? '点选目标' : '主要行动'}
                  />
                )}
                {avail.canShareLiquidCourage && (
                  <CompassLugMedallion
                    icon={<RumBottleIcon size={21} />}
                    label="蹭酒"
                    accent="amber"
                    onClick={() => void dispatchCommand({ type: 'SHARE_LIQUID_COURAGE' })}
                    tipTitle="黄夫人特技 · 免费蹭酒"
                    tipDesc="借花献佛免费蹭一口烈酒，本回合战力 +3 且带宿醉。"
                    tipBadge="黄夫人"
                  />
                )}
                {avail.canDoNothing && (
                  <CompassLugMedallion
                    icon={<HandHeart className="h-5 w-5" />}
                    label="跳过"
                    onClick={() => void dispatchCommand({ type: 'DO_NOTHING' })}
                    tipTitle="休息等待（不行动）"
                    tipDesc="本行动回合什么也不做，安全跳过进入下一位行动。"
                    tipBadge="省体力"
                  />
                )}
              </>
            )}
          </div>
        </div>
      </footer>

      {/* ======================== HAND CARD ACTION POPOVER ======================== */}
      <AnimatePresence>
        {selectedHandCard && isMyActionTurn && avail && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
            <motion.div
              variants={modalRevealVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="relative w-full max-w-xs rounded-2xl border-2 border-white bg-[#0a335c] p-5 text-white shadow-2xl"
            >
              <OrnateCornerBrackets variant="nautical" size={18} />
              <div className="flex items-center justify-between">
                <span className="text-base font-black">{selectedHandCard.name}</span>
                <button
                  type="button"
                  onClick={() => setSelectedHandCard(null)}
                  {...tip('取消', '合上手牌弹窗。', undefined, 'lifeboat')}
                  className="rounded-xl p-1 hover:bg-white/15"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-2 text-xs text-sky-100/85">{selectedHandCard.description}</p>

              <div className="mt-4 flex flex-col gap-2">
                {avail.canEquipCardIds.includes(selectedHandCard.id) && (
                  <OjoButton
                    theme="lifeboat"
                    disabled={commandPending}
                    onClick={() => {
                      void dispatchCommand({ type: 'EQUIP_CARD', cardId: selectedHandCard.id });
                      setSelectedHandCard(null);
                    }}
                    tipTitle="明牌装备到身前"
                    tipDesc="立刻公开装备此卡生效（不占用或消耗行动）。"
                  >
                    明牌装备
                  </OjoButton>
                )}

                {avail.drinkableLiquidCourageIds.includes(selectedHandCard.id) && (
                  <OjoButton
                    theme="walnut"
                    disabled={commandPending}
                    onClick={() => {
                      void dispatchCommand({
                        type: 'DRINK_LIQUID_COURAGE',
                        cardId: selectedHandCard.id,
                      });
                      setSelectedHandCard(null);
                    }}
                    tipTitle="饮下借酒壮胆 (+3 战力)"
                    tipDesc="本回合搏斗战力 +3，航行阶段将口渴。"
                  >
                    饮下烈酒 (+3 战力)
                  </OjoButton>
                )}

                {(() => {
                  const sp = avail.usableSpecialCards.find((s) => s.cardId === selectedHandCard.id);
                  if (!sp) return null;
                  if (sp.validTargets.length === 0) {
                    return (
                      <OjoButton
                        theme="lifeboat"
                        disabled={commandPending}
                        onClick={() => {
                          void dispatchCommand({
                            type: 'USE_SPECIAL_CARD',
                            cardId: selectedHandCard.id,
                          });
                          setSelectedHandCard(null);
                        }}
                        tipTitle={`使用 ${selectedHandCard.name}`}
                        tipDesc={selectedHandCard.description}
                      >
                        立即使用
                      </OjoButton>
                    );
                  }
                  return sp.validTargets.map((tid) => {
                    const targetChar = view.characters.find((c) => c.characterId === tid);
                    return (
                      <OjoButton
                        key={tid}
                        theme="lifeboat"
                        disabled={commandPending}
                        onClick={() => {
                          void dispatchCommand({
                            type: 'USE_SPECIAL_CARD',
                            cardId: selectedHandCard.id,
                            targetCharacterId: tid,
                          });
                          setSelectedHandCard(null);
                        }}
                        tipTitle={`对 ${targetChar?.name ?? tid} 使用 ${selectedHandCard.name}`}
                        tipDesc="指定目标角色立即结算此卡效果。"
                      >
                        对「{targetChar?.name ?? tid}」使用
                      </OjoButton>
                    );
                  });
                })()}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ======================== MUG TARGET SELECTION MODAL ======================== */}
      <AnimatePresence>
        {mugTarget && isMyActionTurn && avail && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
            <motion.div
              variants={modalRevealVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="relative w-full max-w-xs rounded-2xl border-2 border-white bg-[#0a335c] p-5 text-white shadow-2xl"
            >
              <OrnateCornerBrackets variant="nautical" size={18} />
              <div className="flex items-center justify-between">
                <span className="text-base font-black">抢劫 {mugTarget.name}</span>
                <button
                  type="button"
                  onClick={() => setMugTarget(null)}
                  {...tip('取消抢劫', '返回行动选择。', undefined, 'lifeboat')}
                  className="rounded-xl p-1 hover:bg-white/15"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {(() => {
                const m = avail.muggableTargets.find((t) => t.characterId === mugTarget.characterId);
                return (
                  <div className="mt-4 flex flex-col gap-2">
                    {m?.canStealHand && (
                      <OjoButton
                        theme="lifeboat"
                        disabled={commandPending}
                        onClick={() => {
                          void dispatchCommand({
                            type: 'REQUEST_MUG',
                            targetCharacterId: mugTarget.characterId,
                            targetSource: 'HAND',
                          });
                          setMugTarget(null);
                        }}
                        tipTitle="抽抢 1 张暗手牌"
                        tipDesc="随机夺取对方 1 张未公开手牌（对方若拒绝将爆发动武群架）。"
                      >
                        抢夺随机手牌
                      </OjoButton>
                    )}
                    {m?.stealableEquippedIds.map((eqId) => {
                      const card = mugTarget.equippedCards.find((e) => e.id === eqId);
                      return (
                        <OjoButton
                          key={eqId}
                          theme="walnut"
                          disabled={commandPending}
                          onClick={() => {
                            void dispatchCommand({
                              type: 'REQUEST_MUG',
                              targetCharacterId: mugTarget.characterId,
                              targetSource: 'EQUIPPED',
                              equippedCardId: eqId,
                            });
                            setMugTarget(null);
                          }}
                          tipTitle={`抢夺明牌：${card?.name ?? eqId}`}
                          tipDesc="指定抢夺对方桌前的这件装备（对方可选择同意交出或开打保卫）。"
                        >
                          抢夺装备「{card?.name ?? eqId}」
                        </OjoButton>
                      );
                    })}
                  </div>
                );
              })()}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ======================== ALL INTERRUPT & MULTI-STEP SERVER MODALS ======================== */}
      <AnimatePresence>
        {isMyActionTurn && avail && view.phase !== 'ACTION_TURN' && view.phase !== 'FINISHED' && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
            <motion.div
              variants={modalRevealVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="relative w-full max-w-lg rounded-2xl border-2 border-white bg-gradient-to-b from-[#0e4577] to-[#06223e] p-5 text-white shadow-2xl"
            >
              <OrnateCornerBrackets variant="nautical" size={20} />

              {/* 1. QUARTERMASTER_PICK */}
              {view.phase === 'QUARTERMASTER_PICK' && view.quartermasterPool && (
                <div>
                  <h3 className="flex items-center gap-2 text-base font-black">
                    <Package className="h-5 w-5 text-amber-300" />
                    轮到你挑选 1 张船头补给物资
                  </h3>
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {view.quartermasterPool.map((card) => (
                      <button
                        key={card.id}
                        type="button"
                        disabled={commandPending}
                        onClick={() => void dispatchCommand({ type: 'PICK_PROVISION', cardId: card.id })}
                        {...tip(card.name, `${card.description} 点击立即收入囊中并将余牌传给后座船员。`, '点击挑走', 'lifeboat')}
                        className="ticket-notch flex flex-col items-center gap-1.5 border-2 border-white bg-white p-3 text-sky-950 shadow-lg transition hover:-translate-y-1"
                      >
                        <ProvisionIcon kind={card.kind} />
                        <span className="text-xs font-black">{card.name}</span>
                        <span className="line-clamp-2 text-center text-[10px] text-sky-700">
                          {card.description}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 2. ROW_CHOOSE */}
              {view.phase === 'ROW_CHOOSE' && view.pendingRowCards && (
                <div>
                  <h3 className="flex items-center gap-2 text-base font-black">
                    <OarsIcon size={20} /> 秘密选留 1 张航行卡进入划船堆
                  </h3>
                  <div className="mt-4 grid grid-cols-2 gap-3.5">
                    {view.pendingRowCards.map((nav) => (
                      <button
                        key={nav.id}
                        type="button"
                        disabled={commandPending}
                        onClick={() =>
                          void dispatchCommand({
                            type: 'RESOLVE_ROW_CHOICE',
                            keepInRowStackIds: [nav.id],
                          })
                        }
                        {...tip(
                          nav.title,
                          `飞鸟 +${nav.birdDelta} · 落水目标 ${nav.overboard.length} 人 · 指定口渴 ${nav.thirstyCharacters.length} 人。点击秘密留入船尾划船堆！`,
                          `飞鸟+${nav.birdDelta}`,
                          'lifeboat',
                        )}
                        className="ticket-notch overflow-hidden border-2 border-white bg-white text-left text-sky-950 shadow-xl transition hover:-translate-y-1"
                      >
                        <div className="relative h-24 w-full">
                          <img
                            src="/assets/lifeboat/card_nav.jpg"
                            alt={nav.title}
                            className="h-full w-full object-cover"
                          />
                          {nav.birdDelta > 0 && (
                            <span className="ticket-notch absolute right-2 top-2 inline-flex items-center gap-1 bg-sky-700 px-2 py-0.5 text-xs font-black text-white">
                              <SeagullIcon size={14} /> +{nav.birdDelta}
                            </span>
                          )}
                        </div>
                        <div className="p-2.5 text-xs font-black">{nav.title}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 3. DEMAND_RESPONSE / TRADE_RESPONSE / CANNIBALISM_OBJECTION */}
              {view.phase === 'DEMAND_RESPONSE' && (
                <div>
                  <h3 className="flex items-center gap-2 text-base font-black">
                    <Swords className="h-5 w-5 text-amber-300" /> 有船员向你提出强行换座 / 抢劫要求！
                  </h3>
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <OjoButton
                      theme="lifeboat"
                      disabled={commandPending}
                      onClick={() => void dispatchCommand({ type: 'RESPOND_DEMAND', decision: 'ACCEPT' })}
                      tipTitle="和平同意要求"
                      tipDesc="不发生群架流血，直接让出座位或交出目标牌。"
                    >
                      和平同意
                    </OjoButton>
                    <OjoButton
                      theme="walnut"
                      disabled={commandPending}
                      onClick={() => void dispatchCommand({ type: 'RESPOND_DEMAND', decision: 'FIGHT' })}
                      tipTitle="拒绝并开打！"
                      tipDesc="立即开启全船群架站队（守方平局获胜！）。"
                    >
                      拒绝 · 开打！
                    </OjoButton>
                  </div>
                </div>
              )}

              {view.phase === 'TRADE_RESPONSE' && (
                <div>
                  <h3 className="text-base font-black">有船员提议与你秘密交换手牌</h3>
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <OjoButton
                      theme="lifeboat"
                      disabled={commandPending}
                      onClick={() => void dispatchCommand({ type: 'RESPOND_TRADE', accept: true })}
                      tipTitle="成交"
                      tipDesc="完成此次秘密物物交换。"
                    >
                      同意交换
                    </OjoButton>
                    <OjoButton
                      theme="walnut"
                      disabled={commandPending}
                      onClick={() => void dispatchCommand({ type: 'RESPOND_TRADE', accept: false })}
                      tipTitle="婉拒"
                      tipDesc="拒绝此交换提议。"
                    >
                      拒绝
                    </OjoButton>
                  </div>
                </div>
              )}

              {view.phase === 'CANNIBALISM_OBJECTION' && (
                <div>
                  <h3 className="text-base font-black text-rose-200">有人提议分食阵亡船员尸骸！</h3>
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <OjoButton
                      theme="lifeboat"
                      disabled={commandPending}
                      onClick={() =>
                        void dispatchCommand({ type: 'RESPOND_CANNIBALISM', decision: 'ALLOW' })
                      }
                      tipTitle="默许分食"
                      tipDesc="不加阻拦，允许此次人吃人回血。"
                    >
                      默许
                    </OjoButton>
                    <OjoButton
                      theme="walnut"
                      disabled={commandPending}
                      onClick={() =>
                        void dispatchCommand({ type: 'RESPOND_CANNIBALISM', decision: 'FIGHT' })
                      }
                      tipTitle="阻止并开战"
                      tipDesc="捍卫同伴尊严，发起群架阻拦！"
                    >
                      阻止 · 开战
                    </OjoButton>
                  </div>
                </div>
              )}

              {/* 4. COMBAT_ALIGNMENT & COMBAT_WEAPONS */}
              {(view.phase === 'COMBAT_ALIGNMENT' || view.phase === 'COMBAT_WEAPONS') &&
                view.activeCombat && (
                  <div>
                    <h3 className="flex items-center gap-2 text-base font-black">
                      <Swords className="h-5 w-5 text-amber-300" />
                      {view.phase === 'COMBAT_ALIGNMENT' ? '海上群架 · 请选择你的阵营站队' : '双方亮出一次性暗武器'}
                    </h3>
                    <div className="mt-3 flex items-center justify-between gap-3">
                      <div className="ticket-notch flex flex-1 flex-col items-center border-2 border-white bg-white p-3 text-sky-950">
                        <img
                          src={PORTRAIT_MAP[view.activeCombat.attackerId] ?? '/assets/chars/captain.jpg'}
                          alt="攻方"
                          className="h-14 w-14 rounded-xl object-cover"
                        />
                        <span className="mt-1 text-xs font-black">
                          攻方 ({CHAR_DESC_MAP[view.activeCombat.attackerId]?.name})
                        </span>
                        <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-sky-800 px-2 py-0.5 font-mono text-xs font-black text-white">
                          <Shield className="h-3 w-3" /> {view.activeCombat.attackerTotalStrength}
                        </span>
                      </div>

                      <span className="font-mono text-lg font-black text-amber-300">VS</span>

                      <div className="ticket-notch flex flex-1 flex-col items-center border-2 border-white/70 bg-sky-950/80 p-3 text-white">
                        <img
                          src={PORTRAIT_MAP[view.activeCombat.defenderId] ?? '/assets/chars/sir_stephen.jpg'}
                          alt="守方"
                          className="h-14 w-14 rounded-xl object-cover"
                        />
                        <span className="mt-1 text-xs font-black">
                          守方 ({CHAR_DESC_MAP[view.activeCombat.defenderId]?.name})
                        </span>
                        <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 font-mono text-xs font-black text-sky-950">
                          <Shield className="h-3 w-3" /> {view.activeCombat.defenderTotalStrength}
                        </span>
                      </div>
                    </div>

                    {view.phase === 'COMBAT_ALIGNMENT' && (
                      <div className="mt-4 grid grid-cols-3 gap-2.5">
                        <OjoButton
                          theme="splendor"
                          disabled={commandPending}
                          onClick={() =>
                            void dispatchCommand({ type: 'DECLARE_COMBAT_SIDE', side: 'ATTACKER' })
                          }
                          tipTitle="支持攻方"
                          tipDesc="把你的战力加入攻方阵营（若落败也会受伤且口渴）。"
                        >
                          帮攻方
                        </OjoButton>
                        <OjoButton
                          theme="walnut"
                          disabled={commandPending}
                          onClick={() =>
                            void dispatchCommand({ type: 'DECLARE_COMBAT_SIDE', side: 'NEUTRAL' })
                          }
                          tipTitle="保持中立"
                          tipDesc="两不相帮，绝不参与本场群架也不受战败连累。"
                        >
                          中立观望
                        </OjoButton>
                        <OjoButton
                          theme="lifeboat"
                          disabled={commandPending}
                          onClick={() =>
                            void dispatchCommand({ type: 'DECLARE_COMBAT_SIDE', side: 'DEFENDER' })
                          }
                          tipTitle="支持守方"
                          tipDesc="协助守方防守（平局守方获胜）。"
                        >
                          帮守方
                        </OjoButton>
                      </div>
                    )}

                    {view.phase === 'COMBAT_WEAPONS' && (
                      <div className="mt-4 flex flex-wrap gap-2">
                        {avail.playableCombatWeaponIds.map((wid) => {
                          const wCard = myChar?.hand?.find((h) => h.id === wid);
                          return (
                            <OjoButton
                              key={wid}
                              theme="walnut"
                              disabled={commandPending}
                              onClick={() =>
                                void dispatchCommand({ type: 'PLAY_COMBAT_WEAPON', cardId: wid })
                              }
                              tipTitle={`亮出武器：${wCard?.name ?? wid}`}
                              tipDesc="打出一次性武器为己方叠加额外战力！"
                            >
                              打出 {wCard?.name ?? wid}
                            </OjoButton>
                          );
                        })}
                        {avail.canPassCombatWeapon && (
                          <OjoButton
                            theme="lifeboat"
                            disabled={commandPending}
                            onClick={() =>
                              void dispatchCommand({ type: 'PLAY_COMBAT_WEAPON', cardId: null })
                            }
                            tipTitle="不再出牌"
                            tipDesc="跳过亮武器，直接比拼双方总战力结算胜负！"
                          >
                            不出牌直接结算
                          </OjoButton>
                        )}
                      </div>
                    )}
                  </div>
                )}

              {/* 5. NAVIGATION_SELECT */}
              {view.phase === 'NAVIGATION_SELECT' && view.helmsmanRowStack && (
                <div>
                  <h3 className="flex items-center gap-2 text-base font-black">
                    <Compass className="h-5 w-5 text-amber-300" />
                    舵手掌舵：从 {view.helmsmanRowStack.length} 张航行卡选 1 张结算
                  </h3>
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    {view.helmsmanRowStack.map((nav) => (
                      <button
                        key={nav.id}
                        type="button"
                        disabled={commandPending}
                        onClick={() =>
                          void dispatchCommand({
                            type: 'SELECT_NAVIGATION_CARD',
                            cardId: nav.id,
                          })
                        }
                        {...tip(
                          nav.title,
                          `飞鸟 +${nav.birdDelta} · 落水目标 ${nav.overboard.length} 人 · 指定口渴 ${nav.thirstyCharacters.length} 人。`,
                          `飞鸟+${nav.birdDelta}`,
                          'lifeboat',
                        )}
                        className="ticket-notch overflow-hidden border-2 border-white bg-white text-left text-sky-950 shadow-xl transition hover:-translate-y-1"
                      >
                        <div className="relative h-22 w-full">
                          <img
                            src="/assets/lifeboat/card_nav.jpg"
                            alt={nav.title}
                            className="h-full w-full object-cover"
                          />
                          {nav.birdDelta > 0 && (
                            <span className="ticket-notch absolute right-2 top-2 inline-flex items-center gap-1 bg-sky-700 px-2 py-0.5 text-xs font-black text-white">
                              <SeagullIcon size={14} /> +{nav.birdDelta}
                            </span>
                          )}
                        </div>
                        <div className="p-2 text-xs font-black">{nav.title}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 6. OVERBOARD_RESPONSE */}
              {view.phase === 'OVERBOARD_RESPONSE' && (
                <div>
                  <h3 className="text-base font-black">落水救援与丢诱饵响应窗口</h3>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {avail.canThrowLifePreserverTargets.map((tid) => (
                      <OjoButton
                        key={tid}
                        theme="lifeboat"
                        disabled={commandPending}
                        onClick={() =>
                          void dispatchCommand({
                            type: 'RESPOND_OVERBOARD',
                            action: 'THROW_LIFE_PRESERVER',
                            targetCharacterId: tid,
                          })
                        }
                        tipTitle={`向 ${CHAR_DESC_MAP[tid]?.name} 抛救生圈`}
                        tipDesc="挽救落水角色免受海浪与鲨鱼伤害。"
                      >
                        救起 {CHAR_DESC_MAP[tid]?.name}
                      </OjoButton>
                    ))}
                    {avail.playableChumCardIds.map((cid) => (
                      <OjoButton
                        key={cid}
                        theme="walnut"
                        disabled={commandPending}
                        onClick={() =>
                          void dispatchCommand({
                            type: 'RESPOND_OVERBOARD',
                            action: 'PLAY_CHUM',
                            cardId: cid,
                          })
                        }
                        tipTitle="抛出腥臭诱饵！"
                        tipDesc="吸引嗜血鲨鱼咬伤所有落水者！"
                      >
                        扔鱼饵诱鲨
                      </OjoButton>
                    ))}
                    {avail.canPassOverboard && (
                      <OjoButton
                        theme="lifeboat"
                        disabled={commandPending}
                        onClick={() =>
                          void dispatchCommand({ type: 'RESPOND_OVERBOARD', action: 'PASS' })
                        }
                        tipTitle="跳过落水响应"
                        tipDesc="不使用救生圈或诱饵，直接进入口渴阶段。"
                      >
                        跳过进入喝水阶段
                      </OjoButton>
                    )}
                  </div>
                </div>
              )}

              {/* 7. THIRST_RESPONSE */}
              {view.phase === 'THIRST_RESPONSE' && (
                <div>
                  <h3 className="flex items-center gap-2 text-base font-black">
                    <WaterDropIcon size={20} /> 航行口渴：是否打出手中的「淡水」？
                  </h3>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {avail.usableWaterCardIds.length > 0 &&
                      avail.thirstyTargets.map((t) => (
                        <OjoButton
                          key={t.characterId}
                          theme="lifeboat"
                          disabled={commandPending}
                          onClick={() =>
                            void dispatchCommand({
                              type: 'RESPOND_THIRST',
                              action: 'USE_WATER',
                              cardId: avail.usableWaterCardIds[0],
                              targetCharacterId: t.characterId,
                            })
                          }
                          tipTitle={`给 ${CHAR_DESC_MAP[t.characterId]?.name} 喝 1 份淡水`}
                          tipDesc={`抵消该角色 1 点口渴伤害（剩余口渴 ${t.remainingThirst}）。`}
                        >
                          喝水救 {CHAR_DESC_MAP[t.characterId]?.name}
                        </OjoButton>
                      ))}
                    {avail.canPassThirst && (
                      <OjoButton
                        theme="walnut"
                        disabled={commandPending}
                        onClick={() =>
                          void dispatchCommand({ type: 'RESPOND_THIRST', action: 'PASS' })
                        }
                        tipTitle="忍渴不喝"
                        tipDesc="不喝水直接承受剩余口渴伤害并推进至下一天！"
                      >
                        忍渴进入下一天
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
