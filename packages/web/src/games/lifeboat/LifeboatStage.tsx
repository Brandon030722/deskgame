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
  Layers,
  Package,
  Shield,
  Skull,
  Sun,
  Swords,
  X,
  Zap,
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
  QUARTERMASTER_PICK: '物资分派',
  ACTION_TURN: '行动阶段',
  TRADE_RESPONSE: '以物易物',
  ROW_CHOOSE: '划船密选',
  DEMAND_RESPONSE: '换座/抢劫',
  CANNIBALISM_OBJECTION: '人吃人表决',
  COMBAT_ALIGNMENT: '群架站队',
  COMBAT_WEAPONS: '群架亮武器',
  NAVIGATION_SELECT: '舵手航行',
  OVERBOARD_RESPONSE: '落水救援',
  THIRST_RESPONSE: '口渴喝水',
  FINISHED: '终点结算',
};

function PhaseGlyph({ phase, size = 14 }: { phase: string; size?: number }) {
  switch (phase) {
    case 'QUARTERMASTER_PICK':
      return <Package style={{ width: size, height: size }} />;
    case 'ROW_CHOOSE':
      return <OarsIcon size={size} />;
    case 'DEMAND_RESPONSE':
    case 'COMBAT_ALIGNMENT':
    case 'COMBAT_WEAPONS':
      return <Swords style={{ width: size, height: size }} />;
    case 'NAVIGATION_SELECT':
      return <Compass style={{ width: size, height: size }} />;
    case 'THIRST_RESPONSE':
      return <WaterDropIcon size={size} />;
    case 'OVERBOARD_RESPONSE':
      return <LifePreserverIcon size={size} />;
    default:
      return <Zap style={{ width: size, height: size }} />;
  }
}

function getProvisionArtUrl(kind: ProvisionCard['kind']): string {
  switch (kind) {
    case 'water':
      return '/assets/lifeboat/prov_water.jpg';
    case 'medical_kit':
      return '/assets/lifeboat/prov_medkit.jpg';
    case 'parasol':
      return '/assets/lifeboat/prov_parasol.jpg';
    case 'life_preserver':
      return '/assets/lifeboat/prov_preserver.jpg';
    case 'liquid_courage':
      return '/assets/lifeboat/prov_rum.jpg';
    case 'cash':
    case 'painting':
    case 'jewel':
      return '/assets/lifeboat/prov_treasure.jpg';
    case 'flare_gun':
    case 'bucket_of_chum':
    case 'cannibalism':
      return '/assets/lifeboat/prov_flare.jpg';
    case 'compass':
      return '/assets/lifeboat/card_nav.jpg';
    default:
      return '/assets/lifeboat/prov_weapon.jpg';
  }
}

function LifeboatProvisionCard({
  card,
  size = 'md',
  highlighted = false,
}: {
  card: ProvisionCard;
  size?: 'sm' | 'md' | 'lg';
  highlighted?: boolean;
}) {
  const dim =
    size === 'sm'
      ? 'h-20 w-15 rounded-lg'
      : size === 'lg'
        ? 'h-36 w-26 rounded-xl'
        : 'h-26 w-19 rounded-xl';

  return (
    <div
      className={`group relative overflow-hidden border-2 bg-[#061e36] shadow-[0_8px_18px_rgba(0,0,0,0.65)] transition ${
        highlighted
          ? 'border-amber-300 ring-2 ring-amber-300/75 shadow-[0_0_16px_rgba(251,191,36,0.6)]'
          : 'border-sky-200/70'
      } ${dim}`}
    >
      <img
        src={getProvisionArtUrl(card.kind)}
        alt={card.name}
        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#031324]/95 via-[#031324]/65 to-transparent" />

      {/* Top-Left Stat Medallion (Combat Bonus or Treasure Points) */}
      {card.combatBonus > 0 && (
        <span className="absolute left-1 top-1 z-10 inline-flex items-center gap-0.5 rounded-full border border-rose-200 bg-rose-600/95 px-1.5 py-0.5 font-mono text-[9px] font-black text-white shadow">
          ⚔+{card.combatBonus}
        </span>
      )}
      {card.treasurePoints > 0 && (
        <span className="absolute left-1 top-1 z-10 inline-flex items-center gap-0.5 rounded-full border border-amber-200 bg-amber-500/95 px-1.5 py-0.5 font-mono text-[9px] font-black text-stone-950 shadow">
          ★{card.treasurePoints}
        </span>
      )}

      {/* Bottom Compact Title Strip */}
      <div className="absolute inset-x-0 bottom-0 z-10 truncate px-1 py-0.5 text-center text-[10px] font-black tracking-wide text-white drop-shadow">
        {card.name.replace(/（.*?）/g, '')}
      </div>
    </div>
  );
}

function ProvisionIcon({ kind, size = 20 }: { kind: ProvisionCard['kind']; size?: number }) {
  switch (kind) {
    case 'water':
      return <WaterDropIcon size={size} />;
    case 'medical_kit':
      return <MedkitIcon size={size} />;
    case 'parasol':
      return <ParasolIcon size={size} className="text-sky-700" />;
    case 'life_preserver':
      return <LifePreserverIcon size={size} />;
    case 'liquid_courage':
      return <RumBottleIcon size={size} />;
    case 'cannibalism':
      return <Flame style={{ width: size, height: size }} className="text-rose-600" />;
    case 'oar':
      return <OarsIcon size={size} className="text-sky-800" />;
    default:
      return <BoatHookIcon size={size} className="text-sky-800" />;
  }
}

/**
 * Corner Player Card (Graphic-first, low-text, strong turn spotlight):
 * Placed around the 4 corners / sides of the ocean tabletop based on player count.
 */
function LifeboatCornerSeat({
  seat,
  seatIndexInBoat,
  totalInBoat,
  avatarUrl,
  isActiveActor,
  isTargetable,
  actionMode,
  phase,
  onClick,
}: {
  seat: LifeboatCharacterPublicView;
  seatIndexInBoat: number;
  totalInBoat: number;
  avatarUrl: string;
  isActiveActor: boolean;
  isTargetable: boolean;
  actionMode: string;
  phase: string;
  onClick: () => void;
}) {
  const totalStrength =
    seat.size +
    (seat.drankThisTurn ? 3 : 0) +
    seat.equippedCards.reduce((s, c) => s + c.combatBonus, 0);
  const aliveHearts = Math.max(0, seat.size - seat.wounds);
  const ability = CHAR_DESC_MAP[seat.characterId]?.ability ?? '';
  const seatTag = !seat.inBoat
    ? '落海'
    : seatIndexInBoat === 0
      ? '船头'
      : seatIndexInBoat === totalInBoat - 1
        ? '舵手'
        : `#${seatIndexInBoat + 1}`;

  return (
    <motion.button
      layout
      type="button"
      onClick={onClick}
      whileHover={isTargetable ? { y: -5, scale: 1.04 } : { y: -2 }}
      whileTap={isTargetable ? { scale: 0.96 } : undefined}
      transition={OJO_SPRING.click}
      {...tip(
        `${seat.name}（${seat.playerName} · ${seatTag}）`,
        `天赋：${ability} ｜ 战力 ${totalStrength} ｜ 体力 ${aliveHearts}/${seat.size} ｜ 手牌 ${seat.handCount} ｜ 生存分 ${seat.survivalPoints} ｜ 状态：${
          seat.status === 'DEAD' ? '阵亡' : seat.status === 'UNCONSCIOUS' ? '昏迷' : '清醒'
        }${
          seat.equippedCards.length > 0
            ? ` ｜ 装备：${seat.equippedCards.map((e) => e.name).join('、')}`
            : ''
        }${
          isTargetable
            ? ` ｜ 点击立即向 ${seat.name} 发起「${actionMode === 'SWAP' ? '换座' : '抢劫'}」`
            : ''
        }`,
        isTargetable ? '点击目标' : isActiveActor ? '当前行动' : seatTag,
        'lifeboat',
      )}
      className={`relative flex w-full flex-col rounded-2xl border-2 p-2.5 text-left backdrop-blur-md transition-all ${
        !seat.inBoat || seat.status === 'DEAD' ? 'opacity-65 grayscale-[0.45]' : ''
      } ${
        isTargetable
          ? 'turn-spotlight-gold z-20 cursor-pointer border-amber-300 bg-gradient-to-b from-[#1a4f86]/95 to-[#0b2b4d]/95 text-white'
          : isActiveActor
            ? 'turn-spotlight-ocean z-20 border-sky-300 bg-gradient-to-b from-[#134e84]/95 to-[#082848]/95 text-white'
            : 'border-white/30 bg-[#06223e]/85 text-sky-50 shadow-xl hover:border-sky-300/60'
      }`}
    >
      <OrnateCornerBrackets variant="nautical" size={11} />

      {/* Active Turn / Action Floating Icon Pill */}
      {isActiveActor && (
        <span className="absolute -top-3 right-3 z-30 flex items-center gap-1 rounded-full border-2 border-white bg-gradient-to-r from-amber-300 to-yellow-400 px-2.5 py-0.5 text-xs font-black text-sky-950 shadow-[0_0_14px_rgba(251,191,36,0.95)]">
          <PhaseGlyph phase={phase} size={13} />
          <span>行动中</span>
        </span>
      )}

      <div className="flex items-center gap-3">
        {/* Character Portrait + Q-Avatar Overlay */}
        <div className="relative h-16 w-16 shrink-0">
          <img
            src={PORTRAIT_MAP[seat.characterId] ?? '/assets/chars/captain.jpg'}
            alt={seat.name}
            className={`h-full w-full rounded-xl border-2 object-cover shadow ${
              isActiveActor ? 'border-amber-300' : 'border-white/60'
            }`}
          />
          <img
            src={avatarUrl}
            alt={seat.playerName}
            className="absolute -bottom-1.5 -right-1.5 h-7 w-7 rounded-full border-2 border-white object-cover shadow"
          />
          {/* Seat Rank Badge */}
          <span className="absolute -left-1.5 -top-1.5 rounded-md border border-sky-200/70 bg-[#041d36] px-1.5 py-0.5 font-mono text-xs font-black text-amber-300 shadow">
            {!seat.inBoat ? '🌊' : seatIndexInBoat === 0 ? '⚓1' : seatIndexInBoat === totalInBoat - 1 ? '🧭尾' : `#${seatIndexInBoat + 1}`}
          </span>
          {seat.status === 'DEAD' && (
            <span className="absolute inset-0 flex items-center justify-center rounded-xl bg-black/60">
              <Skull className="h-7 w-7 text-rose-400" />
            </span>
          )}
        </div>

        {/* Graphic Stats Block */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1.5">
            <span className="truncate text-sm font-black text-white">{seat.playerName}</span>
            <div className="flex shrink-0 items-center gap-1.5">
              <HeaterShieldBadge
                variant={seat.drankThisTurn ? 'gold' : 'navy'}
                className="h-7 w-7 text-xs"
              >
                {totalStrength}
              </HeaterShieldBadge>
              <span className="rounded bg-amber-400/20 px-1.5 py-0.5 font-mono text-xs font-black text-amber-200">
                ★{seat.survivalPoints}
              </span>
            </div>
          </div>

          {/* Graphic Hearts Row */}
          <div className="mt-1.5 flex items-center gap-1">
            {Array.from({ length: seat.size }).map((_, hIdx) => (
              <Heart
                key={hIdx}
                className={`h-4 w-4 ${
                  hIdx < aliveHearts
                    ? 'fill-rose-500 text-rose-400 drop-shadow-[0_0_4px_rgba(244,63,94,0.6)]'
                    : 'fill-slate-800/80 text-slate-600'
                }`}
              />
            ))}
          </div>

          {/* Graphic Hand Count + Status Glyphs + Equipped Icons (NO verbose text!) */}
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-md bg-white/15 px-2 py-0.5 font-mono text-xs font-black text-sky-100">
              <Layers className="h-3.5 w-3.5 text-amber-300" />
              {seat.handCount}
            </span>

            {seat.rowedThisTurn && (
              <span className="inline-flex items-center rounded-md bg-sky-400/25 p-1">
                <OarsIcon size={15} className="text-sky-200" />
              </span>
            )}
            {seat.foughtThisTurn && (
              <span className="inline-flex items-center rounded-md bg-rose-500/30 p-1">
                <Swords className="h-3.5 w-3.5 text-rose-200" />
              </span>
            )}
            {seat.drankThisTurn && (
              <span className="inline-flex items-center rounded-md bg-amber-400/25 p-1">
                <RumBottleIcon size={15} />
              </span>
            )}
            {seat.status === 'UNCONSCIOUS' && (
              <span className="rounded bg-rose-500/80 px-1.5 py-0.5 text-xs font-black text-white">
                💫
              </span>
            )}

            {/* Graphic Equipped Items */}
            {seat.equippedCards.map((eq) => (
              <span
                key={eq.id}
                className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-sky-200/70 bg-white/95 shadow-sm"
              >
                <ProvisionIcon kind={eq.kind} size={15} />
              </span>
            ))}
          </div>
        </div>
      </div>
    </motion.button>
  );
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

  // Distribute opponents around top + left + right corners depending on player count (4P - 8P)
  const { leftSeats, topSeats, rightSeats } = useMemo(() => {
    const opps = orderedSeats.filter((s) => s.characterId !== view.myCharacterId);
    const n = opps.length;
    if (n <= 3) {
      return {
        leftSeats: opps.slice(0, 1),
        topSeats: opps.slice(1, Math.max(1, n - 1)),
        rightSeats: n >= 2 ? opps.slice(n - 1) : [],
      };
    }
    if (n === 4) {
      return { leftSeats: [opps[0]], topSeats: [opps[1], opps[2]], rightSeats: [opps[3]] };
    }
    if (n === 5) {
      return { leftSeats: [opps[0]], topSeats: [opps[1], opps[2], opps[3]], rightSeats: [opps[4]] };
    }
    if (n === 6) {
      return {
        leftSeats: [opps[0], opps[1]],
        topSeats: [opps[2], opps[3]],
        rightSeats: [opps[4], opps[5]],
      };
    }
    return {
      leftSeats: [opps[0], opps[1]],
      topSeats: [opps[2], opps[3], opps[4]],
      rightSeats: opps.slice(5),
    };
  }, [orderedSeats, view.myCharacterId]);

  const loveInfo = myChar?.loveTarget ? CHAR_DESC_MAP[myChar.loveTarget] : null;
  const hateInfo = myChar?.hateTarget ? CHAR_DESC_MAP[myChar.hateTarget] : null;

  const isSeatTargetable = (seat: LifeboatCharacterPublicView): boolean =>
    Boolean(
      isMyActionTurn &&
        ((actionMode === 'SWAP' && avail?.changeableSeatTargets.includes(seat.characterId)) ||
          (actionMode === 'MUG' &&
            avail?.muggableTargets.some((t) => t.characterId === seat.characterId))),
    );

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

  const myBoatIdx = myChar ? view.boatSeats.indexOf(myChar.characterId) : -1;
  const myAliveHearts = myChar ? Math.max(0, myChar.size - myChar.wounds) : 0;
  const myTotalStrength = myChar
    ? myChar.size +
      (myChar.drankThisTurn ? 3 : 0) +
      myChar.equippedCards.reduce((s, c) => s + c.combatBonus, 0)
    : 0;
  const isMySeatGlowing = Boolean(
    myChar && view.pendingInteraction.expectedActors.includes(myChar.playerId),
  );

  return (
    <div
      className="relative flex min-h-screen flex-col justify-between bg-[#061c33] bg-cover bg-center text-white select-none"
      style={{ backgroundImage: "url('/assets/lifeboat/ocean_bg.jpg')" }}
    >
      <div className="pointer-events-none absolute inset-0 bg-[#04182e]/38" />

      {/* ======================== COMPACT GRAPHIC TOP HORIZON BAR ======================== */}
      <header className="relative z-20 border-b border-white/25 bg-[#052240]/85 px-3 py-2 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1480px] flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <SwallowtailButton
              theme="lifeboat"
              onClick={onBackToShelf}
              icon={<ArrowLeft className="h-3.5 w-3.5" />}
              tipTitle="返回桌游工作台"
              tipDesc="离开救生艇桌面返回桌游工作台，服务端会保留你的全部秘密底牌与进度。"
            >
              工作台
            </SwallowtailButton>

            <div
              {...tip(
                `第 ${view.day} 天 · ${PHASE_LABEL[view.phase] ?? view.phase}`,
                isMyActionTurn
                  ? '当前正等待你的操作或响应！'
                  : `当前正等待：${expectedNames || '其他玩家'}`,
                `D${view.day}`,
                'lifeboat',
              )}
              className={`ticket-notch flex items-center gap-1.5 border px-2.5 py-1 text-xs font-black ${
                isMyActionTurn
                  ? 'border-amber-300 bg-amber-300 text-sky-950 shadow'
                  : 'border-white/30 bg-[#08345e]/85 text-sky-100'
              }`}
            >
              <PhaseGlyph phase={view.phase} size={14} />
              <span className="font-mono">D{view.day}</span>
              <span>{activeToast || (PHASE_LABEL[view.phase] ?? view.phase)}</span>
            </div>
          </div>

          {/* Center Horizon Icons: 4 Seagulls + Weather + Sharks */}
          <div data-tour="lifeboat-horizon" className="flex flex-wrap items-center gap-2.5">
            <div
              {...tip(
                `靠岸海鸥进度（${view.birds}/4）`,
                '集齐 4 只海鸥立刻靠岸结算终局！存活角色、携带财宝、秘密挚爱/死敌共同决定胜负。',
                `${view.birds}/4`,
                'lifeboat',
              )}
              className="ticket-notch flex cursor-default items-center gap-1.5 border border-white/40 bg-[#08345e]/90 px-3 py-1 shadow-lg"
            >
              {[1, 2, 3, 4].map((n) => (
                <SeagullIcon key={n} size={19} active={n <= view.birds} />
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
                className="flex cursor-default items-center gap-1.5 rounded-full border-2 border-amber-300 bg-white px-3 py-1 text-xs font-black text-sky-950 shadow"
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
                className="ticket-notch flex cursor-default items-center gap-1 border border-sky-200/70 bg-[#0a3c6b] px-2.5 py-1 font-mono text-xs font-black text-white shadow-lg"
              >
                <SharkFinIcon size={17} />
                <span>×{view.sharkMarkers}</span>
              </div>
            )}
          </div>

          {/* Right: Compact DLC Icon Badges */}
          <div className="flex items-center gap-1.5">
            {view.enabledDlcs.map((dlc) => (
              <span
                key={dlc}
                {...tip(
                  `已启扩展：${
                    dlc === 'cannibalism'
                      ? '人吃人'
                      : dlc === 'liquid_courage'
                        ? '借酒壮胆'
                        : dlc === 'weather_deck'
                          ? '天气甲板'
                          : '嗜血狂鲨'
                  }`,
                  '本局已启用该官方 DLC 扩展规则。',
                  'DLC',
                  'lifeboat',
                )}
                className="flex h-7 w-7 cursor-default items-center justify-center rounded-lg border border-white/50 bg-white/95 text-sky-950 shadow"
              >
                {dlc === 'cannibalism' ? (
                  <Flame className="h-4 w-4 text-rose-600" />
                ) : dlc === 'liquid_courage' ? (
                  <RumBottleIcon size={15} />
                ) : dlc === 'weather_deck' ? (
                  <CloudLightning className="h-4 w-4 text-sky-700" />
                ) : (
                  <SharkFinIcon size={15} />
                )}
              </span>
            ))}
          </div>
        </div>
      </header>

      {/* ======================== CORNER-SURROUNDED OCEAN TABLETOP ======================== */}
      <main className="relative z-10 mx-auto flex w-full max-w-[1480px] flex-1 flex-col justify-between gap-3 px-3 pb-16 pt-3">
        {/* TOP CORNERS ROW */}
        {topSeats.length > 0 && (
          <section
            data-tour="lifeboat-corners"
            className={`mx-auto grid w-full gap-3 ${
              topSeats.length === 1
                ? 'max-w-sm grid-cols-1'
                : topSeats.length === 2
                  ? 'max-w-3xl grid-cols-1 sm:grid-cols-2'
                  : 'max-w-5xl grid-cols-1 sm:grid-cols-3'
            }`}
          >
            {topSeats.map((seat) => (
              <LifeboatCornerSeat
                key={seat.characterId}
                seat={seat}
                seatIndexInBoat={view.boatSeats.indexOf(seat.characterId)}
                totalInBoat={view.boatSeats.length}
                avatarUrl={resolveUserAvatar(playerAvatars?.[seat.playerId], seat.playerId)}
                isActiveActor={view.pendingInteraction.expectedActors.includes(seat.playerId)}
                isTargetable={isSeatTargetable(seat)}
                actionMode={actionMode}
                phase={view.phase}
                onClick={() => handleSeatClick(seat)}
              />
            ))}
          </section>
        )}

        {/* MIDDLE ROW: LEFT WING CORNERS + CENTER WOODEN LIFEBOAT HULL + RIGHT WING CORNERS */}
        <section className="grid grid-cols-1 items-center gap-3 lg:grid-cols-12">
          {/* Left Wing Corner Seats */}
          <div className="flex flex-col gap-3 lg:col-span-3">
            {leftSeats.map((seat) => (
              <LifeboatCornerSeat
                key={seat.characterId}
                seat={seat}
                seatIndexInBoat={view.boatSeats.indexOf(seat.characterId)}
                totalInBoat={view.boatSeats.length}
                avatarUrl={resolveUserAvatar(playerAvatars?.[seat.playerId], seat.playerId)}
                isActiveActor={view.pendingInteraction.expectedActors.includes(seat.playerId)}
                isTargetable={isSeatTargetable(seat)}
                actionMode={actionMode}
                phase={view.phase}
                onClick={() => handleSeatClick(seat)}
              />
            ))}
          </div>

          {/* Center Pointed Wooden Lifeboat Hull: Bow Supply -> Graphic Seat Order Tokens -> Stern Nav Stack */}
          <div
            data-tour="lifeboat-hull"
            style={{ filter: 'drop-shadow(0 24px 44px rgba(2,14,32,0.9))' }}
            className="relative lg:col-span-6"
          >
            <div
              className="boat-hull-clip relative overflow-hidden rounded-[2rem] bg-[#07294a] bg-cover bg-center px-5 py-6 lg:rounded-none lg:px-12 lg:py-7"
              style={{ backgroundImage: "url('/assets/lifeboat/hull_topdown.jpg')" }}
            >
              <div className="pointer-events-none absolute inset-0 bg-[#041a30]/32" />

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
                  strokeWidth="6"
                  strokeOpacity="0.92"
                />
                <polygon
                  points="14,170 74,45 160,16 1118,21 1184,81 1184,259 1118,319 160,324 74,295"
                  fill="none"
                  stroke="#F59E0B"
                  strokeOpacity="0.72"
                  strokeWidth="2.5"
                />
              </svg>

              <div className="relative z-10 flex items-center justify-between gap-3">
                {/* Bow Supply Deck Icon */}
                <div
                  {...tip(
                    `船头补给箱（余 ${view.provisionsRemainingCount} 张）`,
                    `弃牌堆 ${view.discardCount} 张；物资阶段由船头 #1 开始依次挑牌传后座。`,
                    `×${view.provisionsRemainingCount}`,
                    'lifeboat',
                  )}
                  className="ticket-notch relative h-24 w-16 shrink-0 cursor-default overflow-hidden border-2 border-amber-300/85 bg-[#061e36] shadow-xl"
                >
                  <img
                    src="/assets/lifeboat/prov_treasure.jpg"
                    alt="船头补给箱"
                    className="h-full w-full object-cover opacity-90"
                  />
                  <div className="absolute inset-x-0 bottom-1.5 flex justify-center">
                    <span className="inline-flex items-center gap-0.5 rounded bg-white/95 px-1.5 py-0.5 font-mono text-[10px] font-black text-sky-950 shadow">
                      <Package className="h-3 w-3" />
                      {view.provisionsRemainingCount}
                    </span>
                  </div>
                </div>

                {/* Physical Bow -> Stern Seat Sequence Tokens */}
                <div className="flex flex-1 flex-wrap items-center justify-center gap-2 py-2">
                  {orderedSeats.map((seat, idx) => {
                    const isMe = seat.characterId === view.myCharacterId;
                    const isActive = view.pendingInteraction.expectedActors.includes(seat.playerId);
                    const targetable = isSeatTargetable(seat);
                    const seatLabel = !seat.inBoat
                      ? '🌊'
                      : idx === 0
                        ? '⚓1'
                        : idx === view.boatSeats.length - 1
                          ? '🧭尾'
                          : `#${idx + 1}`;
                    return (
                      <motion.button
                        key={seat.characterId}
                        layout
                        type="button"
                        onClick={() => handleSeatClick(seat)}
                        whileHover={targetable ? { scale: 1.14, y: -4 } : { scale: 1.06 }}
                        whileTap={{ scale: 0.94 }}
                        {...tip(
                          `${seat.name}（${seat.playerName} · ${!seat.inBoat ? '已落海' : `船位 #${idx + 1}`}）`,
                          targetable
                            ? `点击立即向 ${seat.name} 发起「${actionMode === 'SWAP' ? '换座' : '抢劫'}」！`
                            : '救生艇上的实时物理座次（从左船头到右船尾）。',
                          isActive ? '行动中' : seatLabel,
                          'lifeboat',
                        )}
                        className={`relative flex flex-col items-center rounded-xl border-2 p-1 transition ${
                          !seat.inBoat || seat.status === 'DEAD' ? 'opacity-55 grayscale' : ''
                        } ${
                          targetable
                            ? 'turn-spotlight-gold border-amber-300 bg-amber-400/30'
                            : isActive
                              ? 'turn-spotlight-ocean border-sky-200 bg-sky-400/30'
                              : isMe
                                ? 'border-amber-300 bg-amber-400/20'
                                : 'border-white/55 bg-[#06223e]/80'
                        }`}
                      >
                        <img
                          src={PORTRAIT_MAP[seat.characterId] ?? '/assets/chars/captain.jpg'}
                          alt={seat.name}
                          className="h-11 w-11 rounded-lg object-cover"
                        />
                        <span className="mt-0.5 font-mono text-[10px] font-black text-amber-200">
                          {seatLabel}
                        </span>
                        {isActive && (
                          <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-300 text-sky-950 shadow">
                            <Zap className="h-2.5 w-2.5 fill-sky-950" />
                          </span>
                        )}
                      </motion.button>
                    );
                  })}
                </div>

                {/* Stern Navigation Stack Icon */}
                <div
                  {...tip(
                    `船尾航行堆（划船堆 ${view.rowStackCount} 张 · 牌库 ${view.navigationRemainingCount} 张）`,
                    '行动结束后由船尾舵手从划船堆选 1 张结算航行、海鸥与落水！',
                    `堆×${view.rowStackCount}`,
                    'lifeboat',
                  )}
                  className="ticket-notch relative h-24 w-16 shrink-0 cursor-default overflow-hidden border-2 border-amber-300/85 bg-[#0a365f] shadow-xl"
                >
                  <img
                    src="/assets/lifeboat/card_nav.jpg"
                    alt="航行堆"
                    className="h-full w-full object-cover opacity-85"
                  />
                  <div className="absolute inset-x-0 bottom-1.5 flex justify-center">
                    <span className="inline-flex items-center gap-0.5 rounded bg-white/95 px-1.5 py-0.5 font-mono text-[10px] font-black text-sky-950 shadow">
                      <Compass className="h-3 w-3" />
                      {view.rowStackCount}
                    </span>
                  </div>
                </div>
              </div>

              {/* Active Combat Graphic Banner Inside Hull */}
              {view.activeCombat && (
                <div className="relative z-10 mt-2 flex items-center justify-center gap-4 rounded-xl border border-amber-300/70 bg-[#051b33]/90 px-4 py-1.5 shadow-lg">
                  <span className="flex items-center gap-1 text-xs font-black text-rose-300">
                    <Swords className="h-4 w-4" />
                    {CHAR_DESC_MAP[view.activeCombat.attackerId]?.name} ({view.activeCombat.attackerTotalStrength})
                  </span>
                  <span className="font-mono text-xs font-black text-amber-300">VS</span>
                  <span className="flex items-center gap-1 text-xs font-black text-sky-200">
                    <Shield className="h-4 w-4" />
                    {CHAR_DESC_MAP[view.activeCombat.defenderId]?.name} ({view.activeCombat.defenderTotalStrength})
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Right Wing Corner Seats */}
          <div className="flex flex-col gap-3 lg:col-span-3">
            {rightSeats.map((seat) => (
              <LifeboatCornerSeat
                key={seat.characterId}
                seat={seat}
                seatIndexInBoat={view.boatSeats.indexOf(seat.characterId)}
                totalInBoat={view.boatSeats.length}
                avatarUrl={resolveUserAvatar(playerAvatars?.[seat.playerId], seat.playerId)}
                isActiveActor={view.pendingInteraction.expectedActors.includes(seat.playerId)}
                isTargetable={isSeatTargetable(seat)}
                actionMode={actionMode}
                phase={view.phase}
                onClick={() => handleSeatClick(seat)}
              />
            ))}
          </div>
        </section>

        {/* ======================== BOTTOM MAIN SEAT: MY DECK + LOCKET + HAND + COMPASS TOOLS ======================== */}
        <section
          className={`relative rounded-2xl border-2 px-4 py-3 backdrop-blur-md transition-all ${
            isMySeatGlowing
              ? 'turn-spotlight-ocean border-amber-300 bg-[#0a3660]/95'
              : 'border-white/30 bg-[#05203b]/92 shadow-2xl'
          }`}
        >
          <OrnateCornerBrackets variant="nautical" size={16} />

          {isMySeatGlowing && (
            <div className="absolute -top-3.5 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1 rounded-full border-2 border-white bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 px-3.5 py-0.5 text-xs font-black text-sky-950 shadow-[0_0_16px_rgba(251,191,36,0.95)]">
              <PhaseGlyph phase={view.phase} size={13} />
              <span>你的回合</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* LEFT: My Character Graphic Badge + Hold-to-Peek Locket */}
            <div className="flex flex-wrap items-center gap-3">
              {myChar && (
                <div
                  {...tip(
                    `我的角色：${myChar.name}（${myChar.playerName}）`,
                    `天赋：${CHAR_DESC_MAP[myChar.characterId]?.ability ?? ''} ｜ 战力 ${myTotalStrength} ｜ 体力 ${myAliveHearts}/${myChar.size} ｜ 生存分 ${myChar.survivalPoints}`,
                    myBoatIdx >= 0 ? `#${myBoatIdx + 1}` : '落海',
                    'lifeboat',
                  )}
                  className="flex cursor-default items-center gap-2.5 rounded-xl border border-amber-300/60 bg-[#082c50]/90 px-3 py-2"
                >
                  <div className="relative h-12 w-12 shrink-0">
                    <img
                      src={PORTRAIT_MAP[myChar.characterId] ?? '/assets/chars/captain.jpg'}
                      alt={myChar.name}
                      className="h-full w-full rounded-xl border-2 border-amber-300 object-cover"
                    />
                    <img
                      src={resolveUserAvatar(playerAvatars?.[myChar.playerId], myChar.playerId)}
                      alt={myChar.playerName}
                      className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full border border-white object-cover"
                    />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-black text-white">{myChar.name}</span>
                      <HeaterShieldBadge
                        variant={myChar.drankThisTurn ? 'gold' : 'navy'}
                        className="h-6 w-6 text-[10px]"
                      >
                        {myTotalStrength}
                      </HeaterShieldBadge>
                      <span className="font-mono text-[10px] font-black text-amber-300">
                        ★{myChar.survivalPoints}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-0.5">
                      {Array.from({ length: myChar.size }).map((_, hIdx) => (
                        <Heart
                          key={hIdx}
                          className={`h-3.5 w-3.5 ${
                            hIdx < myAliveHearts
                              ? 'fill-rose-500 text-rose-400'
                              : 'fill-slate-800 text-slate-600'
                          }`}
                        />
                      ))}
                      {myChar.equippedCards.map((eq) => (
                        <span
                          key={eq.id}
                          {...tip(eq.name, eq.description, '已装备', 'lifeboat')}
                          className="ml-1 inline-flex h-6 w-5 overflow-hidden rounded border border-amber-300/85 bg-[#061e36] shadow"
                        >
                          <img
                            src={getProvisionArtUrl(eq.kind)}
                            alt={eq.name}
                            className="h-full w-full object-cover"
                          />
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Hold-to-Peek Real Server-Dealt Love & Hate Locket */}
              <motion.button
                type="button"
                data-tour="lifeboat-locket"
                onMouseDown={() => setPeekingSecrets(true)}
                onMouseUp={() => setPeekingSecrets(false)}
                onMouseLeave={() => setPeekingSecrets(false)}
                onTouchStart={() => setPeekingSecrets(true)}
                onTouchEnd={() => setPeekingSecrets(false)}
                whileTap={{ scale: 0.96 }}
                {...tip(
                  '防窥秘密怀表（按住查看挚爱/死敌）',
                  '按住不放查看服务端只派发给你的秘密「挚爱」与「死敌」；松手立即收起防窥！',
                  '按住看底牌',
                  'lifeboat',
                )}
                className="ticket-notch relative flex items-center gap-2.5 border-2 border-amber-300/80 bg-gradient-to-b from-white to-sky-50 px-3 py-1.5 text-sky-950 shadow-xl"
              >
                {peekingSecrets && myChar?.loveTarget && myChar?.hateTarget ? (
                  <div className="flex items-center gap-2.5">
                    <div className="flex items-center gap-1.5 rounded-lg bg-rose-50 p-1 ring-1 ring-rose-200">
                      <img
                        src={PORTRAIT_MAP[myChar.loveTarget] ?? '/assets/chars/lady_lauren.jpg'}
                        alt={loveInfo?.name ?? ''}
                        className="h-9 w-9 rounded-md object-cover"
                      />
                      <Heart className="h-4 w-4 fill-rose-500 text-rose-500" />
                    </div>
                    <div className="flex items-center gap-1.5 rounded-lg bg-slate-100 p-1 ring-1 ring-slate-300">
                      <img
                        src={PORTRAIT_MAP[myChar.hateTarget] ?? '/assets/chars/first_mate.jpg'}
                        alt={hateInfo?.name ?? ''}
                        className="h-9 w-9 rounded-md object-cover"
                      />
                      <Skull className="h-4 w-4 text-slate-700" />
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <img
                      src="/assets/lifeboat/locket.jpg"
                      alt="秘密底牌"
                      className="h-10 w-10 rounded-lg border border-amber-400/80 object-cover shadow"
                    />
                    <div className="flex flex-col items-center gap-0.5">
                      <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500" />
                      <Skull className="h-3.5 w-3.5 text-slate-700" />
                    </div>
                  </div>
                )}
              </motion.button>
            </div>

            {/* CENTER: Graphic Hand Fan */}
            <div data-tour="lifeboat-hand" className="flex flex-wrap items-center gap-2">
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
                    whileHover={{ y: -10, scale: 1.07 }}
                    whileTap={{ scale: 0.94 }}
                    transition={OJO_SPRING.click}
                    {...tip(
                      card.name,
                      `${card.description}${actionable ? '（点击可装备或立即使用）' : ''}`,
                      actionable ? '可使用' : '手牌',
                      'lifeboat',
                    )}
                    className={`focus-visible:outline-none ${actionable ? 'cursor-pointer' : 'opacity-85'}`}
                  >
                    <LifeboatProvisionCard card={card} size="md" highlighted={actionable} />
                  </motion.button>
                );
              })}
              {(myChar?.hand?.length ?? 0) === 0 && (
                <span className="rounded-lg border border-white/15 bg-black/25 px-3 py-2 text-xs font-bold text-sky-200/60">
                  空手
                </span>
              )}
            </div>

            {/* RIGHT: 8-Lugged Brass Compass Action Buttons */}
            <div className="flex items-center gap-2">
              {view.phase === 'ACTION_TURN' && isMyActionTurn && avail && (
                <>
                  {avail.canStartRow && (
                    <CompassLugMedallion
                      icon={<OarsIcon size={21} />}
                      label="划船"
                      onClick={() => void dispatchCommand({ type: 'START_ROW' })}
                      tipTitle="双桨 · 划船行动"
                      tipDesc="从航行牌堆秘密看 2 张，选留放回划船堆。"
                      tipBadge="行动"
                    />
                  )}
                  {avail.changeableSeatTargets.length > 0 && (
                    <CompassLugMedallion
                      icon={<Anchor className="h-5 w-5" />}
                      label="换座"
                      active={actionMode === 'SWAP'}
                      onClick={() => setActionMode(actionMode === 'SWAP' ? 'NONE' : 'SWAP')}
                      tipTitle="船锚 · 换座"
                      tipDesc="点亮后点击任意目标船员角落卡或船身头像发起换座谈判！"
                      tipBadge={actionMode === 'SWAP' ? '选目标' : '行动'}
                    />
                  )}
                  {avail.muggableTargets.length > 0 && (
                    <CompassLugMedallion
                      icon={<Swords className="h-5 w-5" />}
                      label="抢劫"
                      active={actionMode === 'MUG'}
                      onClick={() => setActionMode(actionMode === 'MUG' ? 'NONE' : 'MUG')}
                      tipTitle="船钩 · 强抢物资"
                      tipDesc="点亮后点击任意目标船员角落卡或船身头像强抢手牌/装备！"
                      tipBadge={actionMode === 'MUG' ? '选目标' : '行动'}
                    />
                  )}
                  {avail.canShareLiquidCourage && (
                    <CompassLugMedallion
                      icon={<RumBottleIcon size={21} />}
                      label="蹭酒"
                      accent="amber"
                      onClick={() => void dispatchCommand({ type: 'SHARE_LIQUID_COURAGE' })}
                      tipTitle="黄夫人特技 · 免费蹭酒"
                      tipDesc="免费蹭一口烈酒，本回合战力 +3。"
                      tipBadge="黄夫人"
                    />
                  )}
                  {avail.canDoNothing && (
                    <CompassLugMedallion
                      icon={<HandHeart className="h-5 w-5" />}
                      label="跳过"
                      onClick={() => void dispatchCommand({ type: 'DO_NOTHING' })}
                      tipTitle="休息等待（不行动）"
                      tipDesc="本回合跳过行动进入下一位。"
                      tipBadge="省体力"
                    />
                  )}
                </>
              )}
            </div>
          </div>
        </section>
      </main>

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
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <LifeboatProvisionCard card={selectedHandCard} size="md" highlighted />
                  <div>
                    <div className="text-base font-black text-white">{selectedHandCard.name}</div>
                    <p className="mt-1 text-xs leading-relaxed text-sky-100/85">
                      {selectedHandCard.description}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedHandCard(null)}
                  {...tip('取消', '合上手牌弹窗。', undefined, 'lifeboat')}
                  className="rounded-xl p-1 hover:bg-white/15"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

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
                    tipDesc="立刻公开装备此卡生效。"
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
                    饮下烈酒 (+3)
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
                          抢夺「{card?.name ?? eqId}」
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
                    挑选 1 张船头补给物资
                  </h3>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                    {view.quartermasterPool.map((card) => (
                      <motion.button
                        key={card.id}
                        type="button"
                        disabled={commandPending}
                        whileHover={{ y: -6, scale: 1.06 }}
                        whileTap={{ scale: 0.95 }}
                        transition={OJO_SPRING.click}
                        onClick={() => void dispatchCommand({ type: 'PICK_PROVISION', cardId: card.id })}
                        {...tip(card.name, `${card.description} 点击立即收入囊中并将余牌传给后座船员。`, '点击挑走', 'lifeboat')}
                        className="focus-visible:outline-none disabled:opacity-50"
                      >
                        <LifeboatProvisionCard card={card} size="lg" highlighted />
                      </motion.button>
                    ))}
                  </div>
                </div>
              )}

              {/* 2. ROW_CHOOSE */}
              {view.phase === 'ROW_CHOOSE' && view.pendingRowCards && (
                <div>
                  <h3 className="flex items-center gap-2 text-base font-black">
                    <OarsIcon size={20} /> 秘密选留 1 张航行卡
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
                          `飞鸟 +${nav.birdDelta} · 落水目标 ${nav.overboard.length} 人 · 指定口渴 ${nav.thirstyCharacters.length} 人。`,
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
                    <Swords className="h-5 w-5 text-amber-300" /> 换座 / 抢劫响应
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
                      拒绝 · 开打
                    </OjoButton>
                  </div>
                </div>
              )}

              {view.phase === 'TRADE_RESPONSE' && (
                <div>
                  <h3 className="text-base font-black">秘密交换手牌</h3>
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <OjoButton
                      theme="lifeboat"
                      disabled={commandPending}
                      onClick={() => void dispatchCommand({ type: 'RESPOND_TRADE', accept: true })}
                      tipTitle="成交"
                      tipDesc="完成此次秘密物物交换。"
                    >
                      同意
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
                  <h3 className="text-base font-black text-rose-200">人吃人表决</h3>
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
                      {view.phase === 'COMBAT_ALIGNMENT' ? '海上群架 · 选择站队' : '亮出一次性暗武器'}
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
                          中立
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
                              {wCard?.name ?? wid}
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
                            直接结算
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
                    舵手选 1 张航行卡结算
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
                  <h3 className="text-base font-black">落水救援响应</h3>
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
                        救 {CHAR_DESC_MAP[tid]?.name}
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
                        扔诱饵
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
                        跳过
                      </OjoButton>
                    )}
                  </div>
                </div>
              )}

              {/* 7. THIRST_RESPONSE */}
              {view.phase === 'THIRST_RESPONSE' && (
                <div>
                  <h3 className="flex items-center gap-2 text-base font-black">
                    <WaterDropIcon size={20} /> 口渴喝水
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
                          喂水给 {CHAR_DESC_MAP[t.characterId]?.name}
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
                        忍渴跳过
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
