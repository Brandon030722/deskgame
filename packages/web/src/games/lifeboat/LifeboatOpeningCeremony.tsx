import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Anchor,
  Compass,
  FastForward,
  Heart,
  Package,
  Skull,
  Sparkles,
  Star,
  Swords,
  Users,
} from 'lucide-react';
import {
  LIFEBOAT_CHARACTER_BY_ID,
  resolveUserAvatar,
  type CharacterId,
  type LifeboatCharacterPublicView,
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
  WaterDropIcon,
} from '../../design/NauticalIcons';
import { OjoButton } from '../../design/OjoControls';
import { HeaterShieldBadge, OrnateCornerBrackets } from '../../design/TactilePrimitives';
import { modalRevealVariants, OJO_SPRING } from '../../design/ojoMotion';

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

function ProvisionCardGlyph({
  kind,
  size = 34,
}: {
  kind: ProvisionCard['kind'];
  size?: number;
}) {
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
    case 'oar':
      return <OarsIcon size={size} className="text-sky-800" />;
    default:
      return <BoatHookIcon size={size} className="text-sky-800" />;
  }
}

function getSeatLabel(index: number, total: number): string {
  if (index === 0) return '船头 #1';
  if (index === total - 1) return `船尾舵手 #${total}`;
  return `第 ${index + 1} 座`;
}

export function LifeboatOpeningCeremony({
  view,
  playerAvatars,
  onComplete,
}: {
  view: LifeboatPlayerView;
  playerAvatars?: Record<string, string>;
  onComplete: () => void;
}) {
  // Capture initial opening snapshot cleanly so background updates never disrupt ceremony beats
  const snapshotRef = useRef<{
    seats: LifeboatCharacterPublicView[];
    myCharacterId: CharacterId | null;
    myChar: LifeboatCharacterPublicView | null;
    mySeatOrderIndex: number;
    loveChar: LifeboatCharacterPublicView | null;
    hateChar: LifeboatCharacterPublicView | null;
    myInitialCard: ProvisionCard | null;
    enabledDlcs: string[];
    isReplay: boolean;
  } | null>(null);

  if (!snapshotRef.current) {
    const charMap = new Map(view.characters.map((c) => [c.characterId, c]));
    const seats = view.boatSeats
      .map((id) => charMap.get(id))
      .filter((c): c is LifeboatCharacterPublicView => Boolean(c));
    const myChar = view.characters.find((c) => c.characterId === view.myCharacterId) ?? null;
    const mySeatOrderIndex = seats.findIndex((s) => s.characterId === view.myCharacterId);
    const loveChar = myChar?.loveTarget ? (charMap.get(myChar.loveTarget) ?? null) : null;
    const hateChar = myChar?.hateTarget ? (charMap.get(myChar.hateTarget) ?? null) : null;
    snapshotRef.current = {
      seats,
      myCharacterId: view.myCharacterId,
      myChar,
      mySeatOrderIndex,
      loveChar,
      hateChar,
      myInitialCard: myChar?.hand?.[0] ?? null,
      enabledDlcs: [...view.enabledDlcs],
      isReplay: view.seq > 0,
    };
  }

  const snap = snapshotRef.current;
  const charDef = snap.myChar ? LIFEBOAT_CHARACTER_BY_ID[snap.myChar.characterId] : null;

  const [stage, setStage] = useState<'INTRO' | 'ROLE_REVEAL' | 'DEALING'>('INTRO');
  const [rolePhase, setRolePhase] = useState<'SHUFFLE' | 'FLIPPED'>('SHUFFLE');
  const [beat, setBeat] = useState<1 | 2 | 3 | 4>(1);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [dealComplete, setDealComplete] = useState(false);

  // Stage 2 timer: shuffle identity deck briefly, then auto-flip smoothly (or click card to flip early)
  useEffect(() => {
    if (stage !== 'ROLE_REVEAL') return;
    setRolePhase('SHUFFLE');
    const flipTimer = window.setTimeout(() => {
      setRolePhase('FLIPPED');
    }, 1250);
    return () => window.clearTimeout(flipTimer);
  }, [stage]);

  // Stage 3 timer: unhurried 4-beat boarding & provision dealing choreography (never auto-closes)
  useEffect(() => {
    if (stage !== 'DEALING') return;
    setBeat(1);
    setCardFlipped(false);
    setDealComplete(false);

    const t2 = window.setTimeout(() => setBeat(2), 2200);
    const t3 = window.setTimeout(() => setBeat(3), 4300);
    const t4 = window.setTimeout(() => setBeat(4), 6700);
    const tFlip = window.setTimeout(() => setCardFlipped(true), 7350);
    const tDone = window.setTimeout(() => setDealComplete(true), 8100);

    return () => {
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
      window.clearTimeout(tFlip);
      window.clearTimeout(tDone);
    };
  }, [stage]);

  const myHighlightIdx =
    snap.mySeatOrderIndex >= 0
      ? snap.mySeatOrderIndex
      : Math.floor((snap.seats.length - 1) / 2);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[75] flex items-center justify-center overflow-y-auto bg-[#041528]/92 bg-cover bg-center p-4 backdrop-blur-md"
      style={{ backgroundImage: "url('/assets/lifeboat/ocean_bg.jpg')" }}
    >
      <div className="pointer-events-none fixed inset-0 bg-[#031324]/72" />

      {stage === 'INTRO' && (
        /* ======================== STAGE 1: SURVIVAL GUIDE INTRO ======================== */
        <motion.div
          variants={modalRevealVariants}
          initial="hidden"
          animate="visible"
          className="relative z-10 w-full max-w-4xl rounded-2xl border-2 border-white/85 bg-gradient-to-b from-[#0b3863]/95 to-[#051b31]/95 p-6 text-white shadow-2xl"
        >
          <OrnateCornerBrackets variant="nautical" size={26} />

          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-4">
            <div className="flex items-center gap-3">
              <img
                src="/assets/shelf/box_lifeboat.jpg"
                alt="怒海求生"
                className="h-14 w-11 rounded-md border border-white/60 object-cover shadow"
              />
              <div>
                <h2 className="text-xl font-black tracking-wider">《怒海求生》登艇须知</h2>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  {snap.enabledDlcs.length === 0 ? (
                    <span className="ticket-notch bg-white/15 px-2 py-0.5 text-[10px] font-black text-sky-100">
                      经典原版航程
                    </span>
                  ) : (
                    snap.enabledDlcs.map((dlc) => (
                      <span
                        key={dlc}
                        className="ticket-notch bg-white px-2 py-0.5 text-[10px] font-black text-sky-950"
                      >
                        {dlc === 'cannibalism'
                          ? '人吃人'
                          : dlc === 'liquid_courage'
                            ? '借酒壮胆'
                            : dlc === 'weather_deck'
                              ? '天气甲板'
                              : '狂鲨变体'}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onComplete}
              {...tip('跳过开场直接分物资', '跳过登艇介绍、身份抽选与发牌动画，直接进入救生艇桌面。', undefined, 'lifeboat')}
              className="ticket-notch inline-flex items-center gap-1.5 border border-white/35 bg-white/10 px-3 py-1.5 text-xs font-black text-white hover:bg-white/20"
            >
              <FastForward className="h-3.5 w-3.5" /> 跳过开场
            </button>
          </div>

          {/* 3 Visual Survival Rule Panels */}
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...OJO_SPRING.slide, delay: 0.05 }}
              className="ticket-notch flex flex-col items-center border border-white/30 bg-[#06223e]/80 p-5 text-center"
            >
              <div className="flex items-center gap-3">
                <div className="ticket-notch flex h-12 w-12 items-center justify-center bg-white text-sky-900 shadow">
                  <Package className="h-6 w-6" />
                </div>
                <span className="text-sky-200">➔</span>
                <div className="ticket-notch flex h-12 w-12 items-center justify-center border border-amber-300 bg-[#0a365f] text-amber-200 shadow">
                  <Compass className="h-6 w-6" />
                </div>
              </div>
              <div className="mt-4 text-sm font-black text-white">① 船头分物资 · 船尾掌舵</div>
              <p className="mt-1.5 text-xs leading-relaxed text-sky-100/80">
                每日从船头顺次挑补给牌传给后座；航行结束由船尾舵手挑航行卡决定谁口渴落水！
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...OJO_SPRING.slide, delay: 0.12 }}
              className="ticket-notch flex flex-col items-center border border-white/30 bg-[#06223e]/80 p-5 text-center"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-amber-300 bg-white text-sky-950 shadow">
                  <OarsIcon size={22} />
                </span>
                <span className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-amber-300 bg-white text-sky-950 shadow">
                  <Anchor className="h-5 w-5" />
                </span>
                <span className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-amber-300 bg-white text-sky-950 shadow">
                  <Swords className="h-5 w-5" />
                </span>
              </div>
              <div className="mt-4 text-sm font-black text-white">② 划船换座 · 抢劫群架</div>
              <p className="mt-1.5 text-xs leading-relaxed text-sky-100/80">
                划船偷看并控制航行堆；强行换座或抢劫若遭拒绝，全船清醒角色可站队拉偏架！
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...OJO_SPRING.slide, delay: 0.19 }}
              className="ticket-notch flex flex-col items-center border border-white/30 bg-[#06223e]/80 p-5 text-center"
            >
              <div className="flex items-center gap-3">
                <img
                  src="/assets/lifeboat/locket.jpg"
                  alt="秘密怀表"
                  className="h-12 w-12 rounded-xl border border-amber-300 object-cover shadow"
                />
                <div className="flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1.5">
                  <SeagullIcon size={18} active />
                  <SeagullIcon size={18} active />
                  <SeagullIcon size={18} active />
                  <SeagullIcon size={18} active />
                </div>
              </div>
              <div className="mt-4 text-sm font-black text-white">③ 护挚爱除死敌 · 4鸥靠岸</div>
              <p className="mt-1.5 text-xs leading-relaxed text-sky-100/80">
                集满 4 只海鸥立刻靠岸：自己与挚爱生还、送走死敌与收集珠宝现金同台算分！
              </p>
            </motion.div>
          </div>

          <div className="mt-7 flex justify-center">
            <OjoButton
              theme="lifeboat"
              onClick={() => setStage('ROLE_REVEAL')}
              tipTitle="进入角色身份抽选"
              tipDesc="洗切本局幸存者身份牌堆，揭晓你在救生艇上扮演的角色、座次与专属天赋！"
              icon={<Sparkles className="h-4 w-4" />}
              className="px-8 py-3 text-base"
            >
              抽取本局角色身份
            </OjoButton>
          </div>
        </motion.div>
      )}

      {stage === 'ROLE_REVEAL' && (
        /* ======================== STAGE 2: STANDALONE CHARACTER ROLE DRAW & REVEAL ======================== */
        <motion.div
          key="role-reveal-screen"
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="relative z-10 w-full max-w-4xl space-y-5"
        >
          {/* Top Progress Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-1">
            <div className="ticket-notch inline-flex items-center gap-2 border border-amber-300/75 bg-[#08345e]/95 px-4 py-1.5 text-sm font-black text-white shadow-xl">
              <Compass className="h-4 w-4 text-amber-300" />
              <span>
                第 2 幕 · 幸存者身份抽选（{rolePhase === 'SHUFFLE' ? '洗牌抽选中...' : '你的角色已揭晓'}）
              </span>
            </div>

            <button
              type="button"
              onClick={onComplete}
              {...tip('跳过开场直接进入牌桌', '跳过角色展示与发牌仪式，直接进入救生艇桌面。', undefined, 'lifeboat')}
              className="ticket-notch inline-flex items-center gap-1 border border-white/45 bg-white/95 px-3.5 py-1.5 text-xs font-black text-sky-950 shadow-lg"
            >
              <FastForward className="h-3.5 w-3.5" /> 跳过开场
            </button>
          </div>

          {/* Fanned Identity Deck Arc */}
          <div className="flex h-20 items-center justify-center">
            <div className="relative flex items-center justify-center">
              {snap.seats.map((seat, idx) => {
                const offset = idx - (snap.seats.length - 1) / 2;
                const isChosen = idx === myHighlightIdx;
                return (
                  <motion.div
                    key={seat.characterId}
                    initial={{ opacity: 0, y: 20, rotate: 0, x: 0 }}
                    animate={{
                      opacity: 1,
                      x: offset * 34,
                      y: isChosen && rolePhase === 'FLIPPED' ? -14 : Math.abs(offset) * 3,
                      rotate: offset * 6,
                      scale: isChosen && rolePhase === 'FLIPPED' ? 1.12 : 1,
                    }}
                    transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay: idx * 0.06 }}
                    className={`ticket-notch absolute flex h-16 w-12 items-center justify-center border-2 shadow-lg ${
                      isChosen
                        ? 'z-20 border-amber-300 bg-gradient-to-b from-amber-400 to-amber-600 text-stone-950'
                        : 'border-white/60 bg-gradient-to-b from-[#0d467a] to-[#05203b] text-sky-200/80'
                    }`}
                  >
                    <Compass className="h-5 w-5" />
                  </motion.div>
                );
              })}
            </div>
          </div>

          {/* Centerpiece 3D Role Card Flip -> Detailed Role Plaque */}
          <div style={{ perspective: '1400px' }} className="mx-auto w-full">
            {rolePhase === 'SHUFFLE' ? (
              <motion.button
                type="button"
                onClick={() => setRolePhase('FLIPPED')}
                initial={{ opacity: 0, y: 30, scale: 0.88 }}
                animate={{ opacity: 1, y: 0, scale: [0.96, 1.03, 1] }}
                transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                {...tip(
                  '点击立即翻开身份牌',
                  '正在洗切身份牌堆，点击也可立刻翻开你在本局救生艇中抽到的角色。',
                  undefined,
                  'lifeboat',
                )}
                className="ticket-notch mx-auto flex h-80 w-60 flex-col items-center justify-center gap-4 border-4 border-amber-300 bg-gradient-to-b from-[#0e4980] via-[#082c50] to-[#04182d] p-6 text-white shadow-[0_28px_60px_rgba(0,0,0,0.75)]"
              >
                <div className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-amber-300/80 bg-[#05203b] shadow-inner">
                  <Compass className="h-11 w-11 animate-spin text-amber-300" style={{ animationDuration: '3.6s' }} />
                </div>
                <div className="text-center">
                  <div className="text-base font-black tracking-wider text-amber-200">
                    正在抽选你的幸存者
                  </div>
                  <div className="mt-1.5 text-xs font-semibold text-sky-100/80">
                    共 {snap.seats.length} 张身份牌洗牌完毕，即将揭晓...
                  </div>
                </div>
                <span className="rounded-full border border-white/35 bg-white/10 px-3 py-1 text-[11px] font-black text-amber-200">
                  点击提前翻牌
                </span>
              </motion.button>
            ) : (
              <motion.div
                key="flipped-dossier"
                initial={{ opacity: 0, rotateY: 90, scale: 0.9 }}
                animate={{ opacity: 1, rotateY: 0, scale: 1 }}
                transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
                style={{ transformStyle: 'preserve-3d' }}
                className="relative rounded-2xl border-2 border-amber-300/90 bg-gradient-to-b from-[#0a365f]/95 to-[#04192e]/96 p-6 text-white shadow-[0_32px_68px_rgba(2,12,26,0.92)]"
              >
                <OrnateCornerBrackets variant="nautical" size={26} />

                {snap.myChar && charDef ? (
                  <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-12">
                    {/* Left: Framed Portrait + Strength Shield + Seat Order */}
                    <div className="flex flex-col items-center md:col-span-5">
                      <div className="relative w-52 overflow-hidden rounded-2xl border-4 border-amber-300 bg-[#031324] shadow-2xl">
                        <img
                          src={PORTRAIT_MAP[snap.myChar.characterId] ?? '/assets/chars/captain.jpg'}
                          alt={charDef.name}
                          className="h-64 w-full object-cover"
                        />
                        <div className="absolute left-2 top-2 z-20">
                          <HeaterShieldBadge variant="navy" className="h-9 w-8 text-xs">
                            战 {charDef.size}
                          </HeaterShieldBadge>
                        </div>
                        <span className="ticket-notch absolute bottom-2 right-2 z-20 border border-amber-200 bg-amber-400 px-2.5 py-0.5 text-xs font-black text-stone-950 shadow">
                          {getSeatLabel(snap.mySeatOrderIndex, snap.seats.length)}
                        </span>
                      </div>
                    </div>

                    {/* Right: Character Name, Stats & Unique Talent */}
                    <div className="space-y-4 md:col-span-7">
                      <div>
                        <span className="ticket-notch inline-flex items-center gap-1 border border-amber-300/70 bg-amber-400/20 px-2.5 py-0.5 text-xs font-black text-amber-200">
                          <Sparkles className="h-3.5 w-3.5" /> 本局抽中角色身份
                        </span>
                        <div className="mt-2 flex flex-wrap items-baseline gap-3">
                          <h2 className="text-3xl font-black tracking-wide text-white">
                            {charDef.name}
                          </h2>
                          <span className="text-sm font-bold tracking-wider text-sky-200/80">
                            {charDef.englishName}
                          </span>
                        </div>
                      </div>

                      {/* 3 Stat Plaques */}
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                        <div className="ticket-notch border border-white/25 bg-white/10 p-3">
                          <div className="text-[11px] font-bold text-sky-200">体格战力 / 体力上限</div>
                          <div className="mt-1 flex items-center gap-1.5 text-lg font-black text-white">
                            <span>{charDef.size}</span>
                            <span className="flex items-center gap-0.5">
                              {Array.from({ length: Math.min(charDef.size, 6) }).map((_, i) => (
                                <Heart key={i} className="h-3.5 w-3.5 fill-rose-400 text-rose-300" />
                              ))}
                            </span>
                          </div>
                        </div>

                        <div className="ticket-notch border border-white/25 bg-white/10 p-3">
                          <div className="text-[11px] font-bold text-sky-200">靠岸生还分</div>
                          <div className="mt-1 flex items-center gap-1.5 text-lg font-black text-amber-300">
                            <Star className="h-4 w-4 fill-amber-300 text-amber-200" />
                            <span>+{charDef.survivalPoints} 分</span>
                          </div>
                        </div>

                        <div className="ticket-notch border border-white/25 bg-white/10 p-3">
                          <div className="text-[11px] font-bold text-sky-200">初始登艇座次</div>
                          <div className="mt-1 text-base font-black text-white">
                            第 {snap.mySeatOrderIndex + 1} / {snap.seats.length} 座
                          </div>
                        </div>
                      </div>

                      {/* Mini Boat Seat Indicator */}
                      <div className="rounded-xl border border-white/20 bg-[#04192e]/85 px-3 py-2">
                        <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-sky-200">
                          <span>◀ 船头（优先挑物资）</span>
                          <span>船尾舵手（选航向卡） ▶</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {snap.seats.map((seat, idx) => {
                            const isMe = seat.characterId === snap.myCharacterId;
                            return (
                              <div
                                key={seat.characterId}
                                className={`ticket-notch flex-1 min-w-[68px] border px-2 py-1 text-center text-[11px] font-black ${
                                  isMe
                                    ? 'border-amber-200 bg-amber-400 text-stone-950 shadow'
                                    : 'border-white/20 bg-white/10 text-sky-100/80'
                                }`}
                              >
                                {seat.name}
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Character Talent Box */}
                      <div className="ticket-notch border-2 border-amber-300/65 bg-[#052340] p-3.5">
                        <div className="flex items-center gap-1.5 text-xs font-black text-amber-300">
                          <Sparkles className="h-4 w-4" /> 专属角色天赋
                        </div>
                        <p className="mt-1 text-sm font-bold leading-relaxed text-white">
                          {charDef.abilityDescription}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Spectator view fallback */
                  <div className="space-y-4 text-center">
                    <div className="inline-flex items-center gap-2 text-lg font-black text-amber-200">
                      <Users className="h-5 w-5" /> 观战席位总览（共 {snap.seats.length} 名幸存者）
                    </div>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                      {snap.seats.map((seat, idx) => (
                        <div
                          key={seat.characterId}
                          className="ticket-notch border border-white/30 bg-white/10 p-2.5 text-center"
                        >
                          <div className="text-xs font-black text-amber-300">
                            {getSeatLabel(idx, snap.seats.length)}
                          </div>
                          <div className="mt-1 text-sm font-black">{seat.name}</div>
                          <div className="text-[11px] text-sky-200">{seat.playerName}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* User-triggered progression to slow dealing ceremony */}
                <div className="mt-6 flex justify-center border-t border-white/15 pt-5">
                  <OjoButton
                    theme="lifeboat"
                    onClick={() => setStage('DEALING')}
                    tipTitle="登艇并发放底牌与物资卡"
                    tipDesc="按角色座次依次登上救生艇，秘密派发挚爱/死敌怀表与每人 1 张初始物资暗牌。"
                    icon={<Anchor className="h-4 w-4" />}
                    className="px-8 py-3 text-base"
                  >
                    确认身份 · 登艇并发放底牌与物资
                  </OjoButton>
                </div>
              </motion.div>
            )}
          </div>
        </motion.div>
      )}

      {stage === 'DEALING' && (
        /* ======================== STAGE 3: UNHURRIED 4-BEAT BOARDING & CARD DEALING ======================== */
        <div className="relative z-10 w-full max-w-6xl space-y-5">
          {/* 4-Beat Step Pills & Skip */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-2">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { step: 1, label: '① 依次登艇' },
                { step: 2, label: '② 密发爱恨怀表' },
                { step: 3, label: '③ 逐座发物资卡' },
                { step: 4, label: '④ 揭晓你的起手牌' },
              ].map((item) => {
                const active = beat === item.step;
                const passed = beat > item.step || dealComplete;
                return (
                  <span
                    key={item.step}
                    className={`ticket-notch border px-3 py-1 text-xs font-black transition-all ${
                      active
                        ? 'border-amber-200 bg-amber-400 text-stone-950 shadow-lg'
                        : passed
                          ? 'border-emerald-300/70 bg-emerald-500/85 text-white'
                          : 'border-white/30 bg-[#08345e]/80 text-sky-200/75'
                    }`}
                  >
                    {item.label}
                  </span>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onComplete}
              {...tip('跳过发牌动画', '立即结束发牌演示，进入救生艇决策桌面。', undefined, 'lifeboat')}
              className="ticket-notch inline-flex items-center gap-1 border border-white/45 bg-white px-3.5 py-1.5 text-xs font-black text-sky-950 shadow-lg"
            >
              <FastForward className="h-3.5 w-3.5" /> 跳过发牌
            </button>
          </div>

          {/* Current Beat Narration Banner */}
          <div className="px-2">
            <div className="ticket-notch inline-flex items-center gap-2 border border-white/60 bg-[#08345e]/95 px-4 py-1.5 text-sm font-black text-white shadow-xl">
              <Sparkles className="h-4 w-4 text-amber-300" />
              <span>
                {beat === 1
                  ? '① 幸存者正按船头至舵手座次依次登上救生艇...'
                  : beat === 2
                    ? '② 正在秘密派发【挚爱 ❤️】与【死敌 💀】身份底牌并封存怀表...'
                    : beat === 3
                      ? '③ 船头补给箱正按座次依次向每位幸存者派发 1 张初始物资暗牌...'
                      : !cardFlipped
                        ? '④ 你的初始物资暗牌已送到手边，正在翻转揭晓...'
                        : '④ 发牌礼成！请核对你的秘密怀表与起手物资，随时点击开始第 1 天航程。'}
              </span>
            </div>
          </div>

          {/* Pointed Wooden Hull Dealing Stage */}
          <div style={{ filter: 'drop-shadow(0 28px 48px rgba(2,14,32,0.92))' }} className="relative">
            <div
              className="boat-hull-clip relative overflow-hidden rounded-[2rem] bg-[#07294a] bg-cover bg-center px-5 py-6 lg:rounded-none lg:px-14 lg:py-7"
              style={{ backgroundImage: "url('/assets/lifeboat/hull_topdown.jpg')" }}
            >
              <div className="pointer-events-none absolute inset-0 bg-[#041a30]/35" />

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
              </svg>

              <div className="relative z-10 flex items-center gap-3">
                {/* Bow Supply Crate (Dealing Source) */}
                <motion.div
                  animate={beat === 3 ? { scale: [1, 1.07, 1] } : {}}
                  transition={{ repeat: beat === 3 ? 3 : 0, duration: 0.6 }}
                  className="ticket-notch hidden h-44 w-24 shrink-0 flex-col items-center justify-center gap-1.5 border-2 border-sky-800/50 bg-white text-sky-950 shadow-xl lg:flex"
                >
                  <Package className="h-8 w-8 text-sky-700" />
                  <span className="text-[11px] font-black">补给牌库</span>
                  <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold text-sky-800">
                    每座 1 张
                  </span>
                </motion.div>

                {/* Survivor Boarding + Slow Staggered Flying Provision Card Backs */}
                <div
                  className={`grid flex-1 grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 ${
                    snap.seats.length <= 6 ? 'xl:grid-cols-6' : 'xl:grid-cols-8'
                  }`}
                >
                  {snap.seats.map((seat, idx) => {
                    const isMe = seat.characterId === snap.myCharacterId;
                    return (
                      <motion.div
                        key={seat.characterId}
                        initial={{ opacity: 0, y: -56, scale: 0.82 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{
                          duration: 0.65,
                          ease: [0.22, 1, 0.36, 1],
                          delay: idx * 0.32,
                        }}
                        className={`ticket-notch relative flex flex-col overflow-hidden border-2 bg-white text-sky-950 shadow-xl ${
                          isMe ? 'border-amber-300 ring-2 ring-amber-300/70' : 'border-white'
                        }`}
                      >
                        <div className="relative aspect-square w-full overflow-hidden bg-sky-100">
                          <img
                            src={PORTRAIT_MAP[seat.characterId] ?? '/assets/chars/captain.jpg'}
                            alt={seat.name}
                            className="h-full w-full object-cover"
                          />
                          <div className="absolute left-1 top-1 z-10">
                            <HeaterShieldBadge variant="navy" className="h-6 w-5 text-[10px]">
                              {seat.size}
                            </HeaterShieldBadge>
                          </div>
                          {isMe && (
                            <span className="ticket-notch absolute bottom-1 right-1 bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-stone-950">
                              <Anchor className="mr-0.5 inline h-2.5 w-2.5" /> 你
                            </span>
                          )}
                        </div>
                        <div className="p-2 text-center">
                          <div className="truncate text-xs font-black">{seat.name}</div>
                          <div className="mt-0.5 flex items-center justify-center gap-1">
                            <img
                              src={resolveUserAvatar(playerAvatars?.[seat.playerId], seat.playerId)}
                              alt={seat.playerName}
                              className="h-4 w-4 shrink-0 rounded-full border border-sky-400 object-cover"
                            />
                            <span className="truncate text-[10px] font-semibold text-sky-700">
                              {seat.playerName}
                            </span>
                          </div>
                        </div>

                        {/* Beat 3 Slow Flying Provision Card Back Landing One-by-One */}
                        {beat >= 3 && (
                          <motion.div
                            initial={{ opacity: 0, x: -280, y: -32, scale: 1.24, rotate: -16 }}
                            animate={{ opacity: 1, x: 0, y: 0, scale: 1, rotate: 0 }}
                            transition={{
                              duration: 0.75,
                              ease: [0.22, 1, 0.36, 1],
                              delay: idx * 0.38,
                            }}
                            className="mx-2 mb-2 flex items-center justify-center gap-1 rounded-md border border-sky-300 bg-sky-700 py-1 text-[10px] font-black text-white shadow"
                          >
                            <Package className="h-3 w-3" /> 物资暗牌 ×1
                          </motion.div>
                        )}
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Lower Stage: Secret Locket Deal + Starting Card 3D Flip Reveal + Enter Match Button */}
          <div className="flex flex-wrap items-center justify-center gap-6 px-2">
            {/* Beat 2: Love & Hate Cards Gliding into Brass Locket */}
            <motion.div
              initial={{ opacity: 0.55, scale: 0.94 }}
              animate={beat >= 2 ? { opacity: 1, scale: 1 } : { opacity: 0.55, scale: 0.94 }}
              transition={{ duration: 0.65 }}
              className="relative flex items-center gap-3.5 rounded-2xl border-2 border-amber-300/85 bg-white/95 px-5 py-3 text-sky-950 shadow-xl"
            >
              <img
                src="/assets/lifeboat/locket.jpg"
                alt="秘密怀表"
                className="h-14 w-14 rounded-xl border border-amber-400 object-cover shadow"
              />
              <div>
                <div className="text-xs font-black text-sky-950">秘密怀表底牌（仅你可见）</div>
                <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs font-bold">
                  <motion.span
                    initial={{ y: -36, opacity: 0, scale: 1.15 }}
                    animate={beat >= 2 ? { y: 0, opacity: 1, scale: 1 } : { y: -36, opacity: 0 }}
                    transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-1 text-rose-700"
                  >
                    <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500" />
                    挚爱：{snap.loveChar?.name ?? '机密'}
                  </motion.span>
                  <motion.span
                    initial={{ y: -36, opacity: 0, scale: 1.15 }}
                    animate={beat >= 2 ? { y: 0, opacity: 1, scale: 1 } : { y: -36, opacity: 0 }}
                    transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1], delay: 0.35 }}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-slate-800"
                  >
                    <Skull className="h-3.5 w-3.5 text-slate-700" />
                    死敌：{snap.hateChar?.name ?? '机密'}
                  </motion.span>
                </div>
              </div>
            </motion.div>

            {/* Beat 4: 3D Slow Flip Reveal of YOUR Initial Dealt Provision Card */}
            {beat >= 4 && (
              <div style={{ perspective: '1200px' }} className="relative h-44 w-56">
                <motion.div
                  initial={{ y: -80, scale: 0.72, rotateY: 180 }}
                  animate={{ y: 0, scale: 1, rotateY: cardFlipped ? 0 : 180 }}
                  transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                  style={{ transformStyle: 'preserve-3d' }}
                  className="relative h-full w-full"
                >
                  {/* Card Front (Revealed Real Starting Card) */}
                  <div
                    style={{ backfaceVisibility: 'hidden' }}
                    className="ticket-notch absolute inset-0 flex flex-col items-center justify-between border-2 border-amber-300 bg-gradient-to-b from-white to-sky-50 p-3.5 text-sky-950 shadow-2xl"
                  >
                    <span className="rounded bg-amber-400 px-2 py-0.5 text-[10px] font-black text-stone-950">
                      你的起手物资牌
                    </span>
                    <ProvisionCardGlyph kind={snap.myInitialCard?.kind ?? 'water'} size={42} />
                    <div className="text-center">
                      <div className="text-sm font-black text-sky-950">
                        {snap.myInitialCard?.name ?? '救生补给'}
                      </div>
                      {snap.myInitialCard?.description && (
                        <div className="mt-0.5 line-clamp-2 text-[10px] font-semibold text-sky-700">
                          {snap.myInitialCard.description}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Card Back (Ornate Maritime Crest) */}
                  <div
                    style={{
                      backfaceVisibility: 'hidden',
                      transform: 'rotateY(180deg)',
                    }}
                    className="ticket-notch absolute inset-0 flex flex-col items-center justify-center gap-2 border-2 border-white bg-gradient-to-b from-[#0d467a] to-[#05203b] text-white shadow-2xl"
                  >
                    <Compass className="h-10 w-10 text-amber-300" />
                    <span className="text-xs font-black tracking-widest text-sky-100">
                      正在翻开起手物资
                    </span>
                  </div>
                </motion.div>
              </div>
            )}

            {/* Final Explicit Confirmation CTA once Beat 4 starts */}
            {beat >= 4 && (
              <motion.div
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.45, delay: dealComplete ? 0 : 0.6 }}
              >
                <OjoButton
                  theme="lifeboat"
                  onClick={onComplete}
                  tipTitle="收好起手牌并开始航程"
                  tipDesc="完成开局身份揭晓与物资派发，正式进入救生艇桌面！"
                  icon={<Anchor className="h-4 w-4" />}
                  className="px-7 py-3.5 text-base"
                >
                  {snap.isReplay ? '返回救生艇桌面' : '收好手牌 · 正式开启第 1 天'}
                </OjoButton>
              </motion.div>
            )}
          </div>
        </div>
      )}
    </motion.div>
  );
}
