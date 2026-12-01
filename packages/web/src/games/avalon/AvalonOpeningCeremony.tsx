import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Crown,
  Eye,
  EyeOff,
  FastForward,
  Shield,
  Sparkles,
  Swords,
  Users,
} from 'lucide-react';
import {
  AVALON_ROLE_BY_ID,
  resolveUserAvatar,
  type AvalonDlcId,
  type AvalonPlayerPublicSeat,
  type AvalonPlayerView,
  type AvalonRoleId,
  type AvalonVisionEntry,
} from '@deskgame/shared';
import {
  AssassinDaggerIcon,
  ExcaliburSwordIcon,
  HolyGrailIcon,
  LadyOfLakeIcon,
  MerlinEyeIcon,
  WaxVoteSealIcon,
} from '../../design/AvalonIcons';
import { tip } from '../../design/GameTooltip';
import { OjoButton } from '../../design/OjoControls';
import { HeaterShieldBadge, OrnateCornerBrackets } from '../../design/TactilePrimitives';
import { modalRevealVariants, OJO_SPRING } from '../../design/ojoMotion';

const DLC_LABEL: Record<AvalonDlcId, string> = {
  percival_morgana: '派西维尔与莫甘娜',
  mordred_oberon: '莫德雷德与奥伯伦',
  lady_of_the_lake: '湖上夫人',
  excalibur: '王者之剑',
};

export function AvalonOpeningCeremony({
  view,
  playerAvatars,
  onComplete,
}: {
  view: AvalonPlayerView;
  playerAvatars?: Record<string, string>;
  onComplete: () => void;
}) {
  const snapshotRef = useRef<{
    players: AvalonPlayerPublicSeat[];
    myPlayerId: string | null;
    myRole: AvalonRoleId | null;
    myVision: AvalonVisionEntry[];
    leaderId: string;
    ladyHolderId: string | null;
    rolePool: AvalonRoleId[];
    enabledDlcs: AvalonDlcId[];
    questSizes: number[];
    isReplay: boolean;
  } | null>(null);

  if (!snapshotRef.current) {
    snapshotRef.current = {
      players: [...view.players],
      myPlayerId: view.myPlayerId,
      myRole: view.myRole,
      myVision: [...view.myVision],
      leaderId: view.leaderId,
      ladyHolderId: view.ladyHolderId,
      rolePool: [...view.rolePool],
      enabledDlcs: [...view.enabledDlcs],
      questSizes: view.quests.map((q) => q.requiredTeamSize),
      isReplay: view.seq > 0,
    };
  }

  const snap = snapshotRef.current;
  const roleDef = snap.myRole ? AVALON_ROLE_BY_ID[snap.myRole] : null;
  const mySeatIndex = snap.players.findIndex((p) => p.playerId === snap.myPlayerId);
  const leaderSeat = snap.players.find((p) => p.playerId === snap.leaderId) ?? snap.players[0];
  const ladySeat = snap.ladyHolderId
    ? snap.players.find((p) => p.playerId === snap.ladyHolderId) ?? null
    : null;

  const [stage, setStage] = useState<'INTRO' | 'ROLE_REVEAL' | 'DEALING'>('INTRO');
  const [rolePhase, setRolePhase] = useState<'SHUFFLE' | 'FLIPPED'>('SHUFFLE');
  const [beat, setBeat] = useState<1 | 2 | 3 | 4>(1);
  const [dealComplete, setDealComplete] = useState(false);

  // Stage 2: shuffle secret identities & reveal cleanly on flip
  useEffect(() => {
    if (stage !== 'ROLE_REVEAL') return;
    setRolePhase('SHUFFLE');
    const timer = window.setTimeout(() => {
      setRolePhase('FLIPPED');
    }, 1250);
    return () => window.clearTimeout(timer);
  }, [stage]);

  // Stage 3: unhurried 4-beat Round Table setup ceremony (stays open until user clicks)
  useEffect(() => {
    if (stage !== 'DEALING') return;
    setBeat(1);
    setDealComplete(false);

    const t2 = window.setTimeout(() => setBeat(2), 2050);
    const t3 = window.setTimeout(() => setBeat(3), 4250);
    const t4 = window.setTimeout(() => setBeat(4), 6350);
    const tDone = window.setTimeout(() => setDealComplete(true), 7600);

    return () => {
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
      window.clearTimeout(tDone);
    };
  }, [stage]);

  const highlightIdx =
    mySeatIndex >= 0 ? mySeatIndex : Math.floor((snap.players.length - 1) / 2);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[75] flex items-center justify-center overflow-y-auto bg-[#04091b]/94 bg-cover bg-center p-4 backdrop-blur-md"
      style={{ backgroundImage: "url('/assets/avalon/round_table_bg.jpg')" }}
    >
      <div className="pointer-events-none fixed inset-0 bg-[#040a1e]/76" />

      {stage === 'INTRO' && (
        /* ======================== STAGE 1: ARTHURIAN QUEST GUIDE ======================== */
        <motion.div
          variants={modalRevealVariants}
          initial="hidden"
          animate="visible"
          className="relative z-10 w-full max-w-4xl rounded-2xl border-2 border-amber-400/75 bg-gradient-to-b from-[#172554]/96 to-[#081026]/96 p-6 text-amber-50 shadow-2xl"
        >
          <OrnateCornerBrackets variant="avalon" size={26} />

          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-400/20 pb-4">
            <div className="flex items-center gap-3">
              <img
                src="/assets/shelf/box_avalon.jpg"
                alt="阿瓦隆"
                className="h-14 w-11 rounded-md border border-amber-300/70 object-cover shadow"
              />
              <div>
                <h2 className="text-xl font-black tracking-wider text-amber-100">
                  《阿瓦隆》圆桌誓约导览
                </h2>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  {snap.enabledDlcs.length === 0 ? (
                    <span className="ticket-notch bg-indigo-500/25 px-2.5 py-0.5 text-[10px] font-black text-indigo-100">
                      经典梅林与刺客局（{snap.players.length}人）
                    </span>
                  ) : (
                    snap.enabledDlcs.map((dlc) => (
                      <span
                        key={dlc}
                        className="ticket-notch border border-amber-300/60 bg-amber-400/20 px-2.5 py-0.5 text-[10px] font-black text-amber-100"
                      >
                        {DLC_LABEL[dlc]}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onComplete}
              {...tip('跳过开场进入圆桌', '跳过规则导览、身份翻牌与铺场动画，直接进入阿瓦隆圆桌！', undefined, 'avalon')}
              className="ticket-notch inline-flex items-center gap-1.5 border border-amber-300/45 bg-black/40 px-3 py-1.5 text-xs font-black text-amber-200 hover:bg-amber-400/20"
            >
              <FastForward className="h-3.5 w-3.5" /> 跳过开场
            </button>
          </div>

          {/* 3 Visual Rule Panels */}
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...OJO_SPRING.slide, delay: 0.05 }}
              className="ticket-notch flex flex-col items-center border border-amber-400/35 bg-[#091433]/85 p-5 text-center"
            >
              <div className="flex items-center gap-2.5">
                <Crown className="h-8 w-8 text-amber-300" />
                <WaxVoteSealIcon variant="approve" size={28} />
                <WaxVoteSealIcon variant="reject" size={28} />
              </div>
              <div className="mt-4 text-sm font-black text-amber-100">① 轮流组队 · 全桌火漆表决</div>
              <p className="mt-1.5 text-xs leading-relaxed text-indigo-100/80">
                队长选定出征骑士，全桌同步盖下赞成或否决火漆印；连续否决 5 次将由红方直接夺胜！
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...OJO_SPRING.slide, delay: 0.12 }}
              className="ticket-notch flex flex-col items-center border border-amber-400/35 bg-[#091433]/85 p-5 text-center"
            >
              <div className="flex items-center gap-3">
                <HolyGrailIcon size={34} />
                <span className="text-amber-300">vs</span>
                <ExcaliburSwordIcon size={28} />
              </div>
              <div className="mt-4 text-sm font-black text-amber-100">② 五局圣杯 · 暗投成败</div>
              <p className="mt-1.5 text-xs leading-relaxed text-indigo-100/80">
                蓝方只能投【圣杯成功】，红方可投【暗算失败】；洗混翻开且率先赢得 3 轮的阵营占先！
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...OJO_SPRING.slide, delay: 0.19 }}
              className="ticket-notch flex flex-col items-center border border-amber-400/35 bg-[#091433]/85 p-5 text-center"
            >
              <div className="flex items-center gap-3">
                <MerlinEyeIcon size={30} />
                <span className="text-rose-300">➔</span>
                <AssassinDaggerIcon size={30} />
              </div>
              <div className="mt-4 text-sm font-black text-amber-100">③ 梅林天眼 · 刺客反杀</div>
              <p className="mt-1.5 text-xs leading-relaxed text-indigo-100/80">
                暗夜仅有梅林与特定角色能辨敌我；即使蓝方完成 3 项圣杯，刺客最后刺中梅林仍能逆转！
              </p>
            </motion.div>
          </div>

          <div className="mt-7 flex justify-center">
            <OjoButton
              theme="avalon"
              onClick={() => setStage('ROLE_REVEAL')}
              tipTitle="抽取秘密身份与暗夜视野"
              tipDesc="天黑请闭眼！洗切本局圆桌身份牌堆，独自翻看你的忠诚阵营、角色天赋与暗夜所见目标。"
              icon={<MerlinEyeIcon size={18} />}
              className="px-8 py-3 text-base"
            >
              抽取秘密身份与暗夜视野
            </OjoButton>
          </div>
        </motion.div>
      )}

      {stage === 'ROLE_REVEAL' && (
        /* ======================== STAGE 2: STANDALONE ROLE & NIGHT VISION REVEAL ======================== */
        <motion.div
          key="avalon-role-reveal"
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="relative z-10 w-full max-w-4xl space-y-5"
        >
          {/* Progress Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-1">
            <div className="ticket-notch inline-flex items-center gap-2 border border-amber-300/80 bg-[#172554]/95 px-4 py-1.5 text-sm font-black text-amber-100 shadow-xl">
              <MerlinEyeIcon size={18} />
              <span>
                第 2 幕 暗夜身份抽选（{rolePhase === 'SHUFFLE' ? '天黑闭眼洗牌中...' : '秘密身份与暗夜视野已揭晓'}）
              </span>
            </div>

            <button
              type="button"
              onClick={onComplete}
              {...tip('跳过开场直接入座', '跳过身份揭晓与圆桌铺场，立即进入第 1 轮组队阶段。', undefined, 'avalon')}
              className="ticket-notch inline-flex items-center gap-1 border border-amber-300/45 bg-black/45 px-3.5 py-1.5 text-xs font-black text-amber-200 shadow-lg"
            >
              <FastForward className="h-3.5 w-3.5" /> 跳过开场
            </button>
          </div>

          {/* Fanned Identity Deck Arc */}
          <div className="flex h-20 items-center justify-center">
            <div className="relative flex items-center justify-center">
              {snap.players.map((p, idx) => {
                const offset = idx - (snap.players.length - 1) / 2;
                const isChosen = idx === highlightIdx;
                return (
                  <motion.div
                    key={p.playerId}
                    initial={{ opacity: 0, y: 20, x: 0, rotate: 0 }}
                    animate={{
                      opacity: 1,
                      x: offset * 30,
                      y: isChosen && rolePhase === 'FLIPPED' ? -14 : Math.abs(offset) * 3,
                      rotate: offset * 5.5,
                      scale: isChosen && rolePhase === 'FLIPPED' ? 1.12 : 1,
                    }}
                    transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay: idx * 0.05 }}
                    className={`ticket-notch absolute flex h-16 w-12 items-center justify-center border-2 shadow-lg ${
                      isChosen
                        ? 'z-20 border-amber-300 bg-gradient-to-b from-amber-400 to-amber-600 text-stone-950'
                        : 'border-amber-400/40 bg-gradient-to-b from-[#1e3a8a] to-[#09122c] text-amber-200/80'
                    }`}
                  >
                    <Shield className="h-5 w-5" />
                  </motion.div>
                );
              })}
            </div>
          </div>

          {/* Centerpiece 3D Role Card Flip -> Detailed Role & Night Vision Plaque */}
          <div style={{ perspective: '1400px' }} className="mx-auto w-full">
            {rolePhase === 'SHUFFLE' ? (
              <motion.button
                type="button"
                onClick={() => setRolePhase('FLIPPED')}
                initial={{ opacity: 0, y: 30, scale: 0.88 }}
                animate={{ opacity: 1, y: 0, scale: [0.96, 1.03, 1] }}
                transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                {...tip(
                  '点击立即揭晓秘密身份',
                  '正在为全桌骑士封存密信，点击也可提前翻开你的忠诚阵营与暗夜视野。',
                  undefined,
                  'avalon',
                )}
                className="ticket-notch mx-auto flex h-80 w-60 flex-col items-center justify-center gap-4 border-4 border-amber-300 bg-gradient-to-b from-[#1e3a8a] via-[#0f172a] to-[#04091b] p-6 text-white shadow-[0_28px_60px_rgba(0,0,0,0.8)]"
              >
                <div className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-amber-300/80 bg-[#081026] shadow-inner">
                  <HolyGrailIcon size={44} />
                </div>
                <div className="text-center">
                  <div className="text-base font-black tracking-wider text-amber-200">
                    天黑请闭眼 · 封存密信
                  </div>
                  <div className="mt-1.5 text-xs font-semibold text-indigo-100/80">
                    全桌 {snap.players.length} 名骑士身份即将落定...
                  </div>
                </div>
                <span className="rounded-full border border-amber-300/45 bg-amber-400/15 px-3 py-1 text-[11px] font-black text-amber-200">
                  点击立即翻牌
                </span>
              </motion.button>
            ) : (
              <motion.div
                key="avalon-dossier"
                initial={{ opacity: 0, rotateY: 90, scale: 0.9 }}
                animate={{ opacity: 1, rotateY: 0, scale: 1 }}
                transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
                style={{ transformStyle: 'preserve-3d' }}
                className={`relative rounded-2xl border-2 p-6 text-white shadow-[0_32px_68px_rgba(2,6,23,0.95)] ${
                  roleDef?.alignment === 'EVIL'
                    ? 'border-rose-400/85 bg-gradient-to-b from-[#3b0a17]/96 to-[#16050b]/97'
                    : 'border-amber-300/90 bg-gradient-to-b from-[#172554]/96 to-[#081026]/97'
                }`}
              >
                <OrnateCornerBrackets variant="avalon" size={26} />

                {roleDef ? (
                  <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-12">
                    {/* Left: Portrait + Alignment Shield */}
                    <div className="flex flex-col items-center md:col-span-5">
                      <div
                        className={`relative w-52 overflow-hidden rounded-2xl border-4 bg-[#04091b] shadow-2xl ${
                          roleDef.alignment === 'EVIL' ? 'border-rose-400' : 'border-amber-300'
                        }`}
                      >
                        <img
                          src={roleDef.portrait}
                          alt={roleDef.name}
                          className="h-64 w-full object-cover"
                        />
                        <div className="absolute left-2 top-2 z-20">
                          <HeaterShieldBadge
                            variant={roleDef.alignment === 'EVIL' ? 'crimson' : 'sapphire'}
                            className="h-9 px-2.5 text-[11px]"
                          >
                            {roleDef.alignment === 'EVIL' ? '红方' : '蓝方'}
                          </HeaterShieldBadge>
                        </div>
                        <span className="ticket-notch absolute bottom-2 right-2 z-20 border border-amber-200 bg-amber-400 px-2.5 py-0.5 text-xs font-black text-stone-950 shadow">
                          #{mySeatIndex + 1} 号位
                        </span>
                      </div>
                    </div>

                    {/* Right: Role Ability + Private Night Vision */}
                    <div className="space-y-4 md:col-span-7">
                      <div>
                        <span
                          className={`ticket-notch inline-flex items-center gap-1 border px-2.5 py-0.5 text-xs font-black ${
                            roleDef.alignment === 'EVIL'
                              ? 'border-rose-300/70 bg-rose-500/25 text-rose-100'
                              : 'border-sky-300/70 bg-sky-500/25 text-sky-100'
                          }`}
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          {roleDef.alignment === 'EVIL' ? '莫德雷德邪恶爪牙' : '亚瑟王忠臣'}
                        </span>
                        <div className="mt-2 flex flex-wrap items-baseline gap-3">
                          <h2 className="text-3xl font-black tracking-wide text-white">
                            {roleDef.name}
                          </h2>
                          <span className="text-sm font-bold tracking-wider text-amber-200/80">
                            {roleDef.englishName}
                          </span>
                        </div>
                      </div>

                      {/* Role Skill Plaque */}
                      <div className="ticket-notch border border-white/25 bg-black/35 p-3.5">
                        <div className="flex items-center gap-1.5 text-xs font-black text-amber-300">
                          <Swords className="h-4 w-4" /> 身份能力与胜利职责
                        </div>
                        <p className="mt-1 text-sm font-bold leading-relaxed text-amber-50">
                          {roleDef.abilitySummary}
                        </p>
                      </div>

                      {/* Night Vision Box */}
                      <div className="ticket-notch border-2 border-amber-300/65 bg-[#060f26]/90 p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 text-xs font-black text-amber-300">
                            {snap.myVision.length > 0 ? (
                              <Eye className="h-4 w-4 text-sky-300" />
                            ) : (
                              <EyeOff className="h-4 w-4 text-slate-300" />
                            )}
                            你的暗夜睁眼情报（{roleDef.nightVisionHint}）
                          </span>
                        </div>

                        {snap.myVision.length === 0 ? (
                          <div className="mt-2 rounded-lg bg-white/5 px-3 py-2 text-xs font-bold text-indigo-100/80">
                            你在暗夜阶段全程闭眼，未接收到其他玩家的阵营坐标，请结合发言与投票轨迹判断局势！
                          </div>
                        ) : (
                          <div className="mt-2.5 flex flex-wrap gap-2">
                            {snap.myVision.map((vis) => (
                              <div
                                key={vis.playerId}
                                className={`ticket-notch inline-flex items-center gap-2 border px-3 py-1.5 text-xs font-black ${
                                  vis.tag === 'MYSTIC_PAIR'
                                    ? 'border-sky-300 bg-sky-500/25 text-sky-100'
                                    : 'border-rose-300 bg-rose-500/30 text-rose-100'
                                }`}
                              >
                                <span className="rounded bg-black/45 px-1.5 py-0.5 font-mono text-[10px]">
                                  #{vis.seatIndex + 1}
                                </span>
                                <span>{vis.playerName}</span>
                                <span className="text-[10px] opacity-85">· {vis.label}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4 text-center">
                    <div className="inline-flex items-center gap-2 text-lg font-black text-amber-200">
                      <Users className="h-5 w-5" /> 观战席位总览（共 {snap.players.length} 名骑士）
                    </div>
                    <p className="text-xs text-indigo-100/80">
                      观战模式全程屏蔽双方暗夜底牌与任务暗投，将在终局结算时同步揭晓全部身份！
                    </p>
                  </div>
                )}

                <div className="mt-6 flex justify-center border-t border-white/15 pt-5">
                  <OjoButton
                    theme="avalon"
                    onClick={() => setStage('DEALING')}
                    tipTitle="步入卡美洛圆桌铺场"
                    tipDesc="铭记你的阵营与暗夜视野，按顺序就座圆桌并铺设 5 轮圣杯盾牌与领袖皇冠。"
                    icon={<Crown className="h-4 w-4" />}
                    className="px-8 py-3 text-base"
                  >
                    铭记身份 · 步入卡美洛圆桌铺场
                  </OjoButton>
                </div>
              </motion.div>
            )}
          </div>
        </motion.div>
      )}

      {stage === 'DEALING' && (
        /* ======================== STAGE 3: UNHURRIED 4-BEAT ROUND TABLE SETUP ======================== */
        <div className="relative z-10 w-full max-w-6xl space-y-5">
          {/* 4-Beat Pills & Skip */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-2">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { step: 1, label: '① 骑士入座圆桌' },
                { step: 2, label: '② 铺设五轮圣杯盾牌' },
                { step: 3, label: '③ 册封首任队长与信物' },
                { step: 4, label: '④ 封存暗夜秘卷' },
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
                          ? 'border-sky-300/75 bg-sky-600/85 text-white'
                          : 'border-amber-400/30 bg-[#0b1533]/85 text-indigo-200/75'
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
              {...tip('跳过铺场动画', '立即结束铺场动画，开启第 1 轮圣杯远征！', undefined, 'avalon')}
              className="ticket-notch inline-flex items-center gap-1 border border-amber-300/60 bg-[#172554] px-3.5 py-1.5 text-xs font-black text-amber-100 shadow-lg"
            >
              <FastForward className="h-3.5 w-3.5" /> 跳过铺场
            </button>
          </div>

          <div className="px-2">
            <div className="ticket-notch inline-flex items-center gap-2 border border-amber-300/70 bg-[#172554]/95 px-4 py-1.5 text-sm font-black text-amber-100 shadow-xl">
              <Sparkles className="h-4 w-4 text-amber-300" />
              <span>
                {beat === 1
                  ? '① 圆桌骑士正按席位编号依次落座...'
                  : beat === 2
                    ? '② 正在圆桌中央摆放 5 轮圣杯出征盾徽与 5 格否决锤轨...'
                    : beat === 3
                      ? `③ 首任队长皇冠授予 ${leaderSeat.name}${ladySeat ? `，湖上夫人信物交予 ${ladySeat.name}` : ''}...`
                      : '④ 暗夜密信已收归私人圣匣！圆桌准备就绪，随时可开启第 1 轮组队。'}
              </span>
            </div>
          </div>

          {/* Round Table Dealing Stage */}
          <div className="relative rounded-2xl border-2 border-amber-400/65 bg-[#09132e]/92 p-6 shadow-2xl">
            <OrnateCornerBrackets variant="avalon" size={24} />

            {/* Beat 1: Knights Sitting Around the Table */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {snap.players.map((p, idx) => {
                const isMe = p.playerId === snap.myPlayerId;
                const isLeader = p.playerId === snap.leaderId;
                const hasLady = p.playerId === snap.ladyHolderId;
                return (
                  <motion.div
                    key={p.playerId}
                    initial={{ opacity: 0, y: -42, scale: 0.82 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{
                      duration: 0.6,
                      ease: [0.22, 1, 0.36, 1],
                      delay: idx * 0.18,
                    }}
                    className={`ticket-notch relative flex flex-col items-center gap-1.5 border-2 p-3 text-center shadow-lg ${
                      isMe
                        ? 'border-amber-300 bg-[#1e3a8a]/85 text-white'
                        : 'border-amber-400/35 bg-[#0d193d]/85 text-indigo-100'
                    }`}
                  >
                    <img
                      src={resolveUserAvatar(playerAvatars?.[p.playerId], p.playerId)}
                      alt={p.name}
                      className="h-10 w-10 rounded-full border-2 border-amber-300/80 object-cover shadow"
                    />
                    <span className="font-mono text-[10px] font-black text-amber-300">
                      #{p.seatIndex + 1} 号位 {isMe ? '（你）' : ''}
                    </span>
                    <div className="truncate text-xs font-black">{p.name}</div>
                    <div className="flex min-h-5 items-center gap-1">
                      {beat >= 3 && isLeader && (
                        <motion.span
                          initial={{ scale: 0, y: -16 }}
                          animate={{ scale: 1, y: 0 }}
                          transition={OJO_SPRING.thunk}
                          className="inline-flex items-center gap-0.5 rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-stone-950"
                        >
                          <Crown className="h-3 w-3" /> 队长
                        </motion.span>
                      )}
                      {beat >= 3 && hasLady && (
                        <motion.span
                          initial={{ scale: 0, y: -16 }}
                          animate={{ scale: 1, y: 0 }}
                          transition={{ ...OJO_SPRING.thunk, delay: 0.2 }}
                          className="inline-flex items-center gap-0.5 rounded bg-sky-400 px-1.5 py-0.5 text-[10px] font-black text-sky-950"
                        >
                          <LadyOfLakeIcon size={12} /> 湖上夫人
                        </motion.span>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {/* Beat 2: 5 Quest Shields + 5 Vote Rejection Sockets */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
              {snap.questSizes.map((size, qIdx) => (
                <motion.div
                  key={qIdx}
                  initial={{ opacity: 0, y: -36, scale: 1.2 }}
                  animate={
                    beat >= 2
                      ? { opacity: 1, y: 0, scale: 1 }
                      : { opacity: 0.14, y: -20, scale: 0.9 }
                  }
                  transition={{
                    duration: 0.55,
                    ease: [0.22, 1, 0.36, 1],
                    delay: beat >= 2 ? qIdx * 0.22 : 0,
                  }}
                  className="flex flex-col items-center gap-1"
                >
                  <HeaterShieldBadge
                    variant={qIdx === 0 ? 'gold' : 'sapphire'}
                    className="h-16 w-14 text-lg"
                  >
                    {size}人
                  </HeaterShieldBadge>
                  <span className="text-[10px] font-black text-amber-200/85">
                    第 {qIdx + 1} 轮{qIdx === 3 && snap.players.length >= 7 ? ' (需2败)' : ''}
                  </span>
                </motion.div>
              ))}
            </div>

            {/* Beat 4: Secret Reliquary Summary + Enter Round Table CTA */}
            {beat >= 4 && (
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: dealComplete ? 0 : 0.4 }}
                className="mt-6 flex flex-wrap items-center justify-center gap-5 border-t border-amber-400/20 pt-5"
              >
                {roleDef && (
                  <div className="ticket-notch flex items-center gap-2.5 border border-amber-300/60 bg-[#13224d] px-4 py-2 text-xs font-black text-amber-100">
                    <img
                      src={roleDef.portrait}
                      alt={roleDef.name}
                      className="h-9 w-9 rounded-lg border border-amber-300 object-cover"
                    />
                    <div>
                      <div>你的暗夜身份：{roleDef.name}</div>
                      <div className="text-[10px] text-indigo-200">
                        入局后可在底部「按住开启暗夜秘卷」随时复查
                      </div>
                    </div>
                  </div>
                )}

                <OjoButton
                  theme="avalon"
                  onClick={onComplete}
                  tipTitle="正式开启圣杯远征"
                  tipDesc="卡美洛圆桌已就绪，进入第 1 轮队长组队与全桌投票界面！"
                  icon={<HolyGrailIcon size={18} />}
                  className="px-8 py-3.5 text-base"
                >
                  {snap.isReplay ? '返回阿瓦隆圆桌' : '圆桌就绪 · 开启第 1 轮圣杯远征'}
                </OjoButton>
              </motion.div>
            )}
          </div>
        </div>
      )}
    </motion.div>
  );
}
